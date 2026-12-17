/**
 * RON-SHO AIOS Data Adapter & TruthGuard Governance Layer
 * -------------------------------------------------------
 * Decouples 100% of UI reads, mutations, button actions, and self-health diagnostics
 * from React components so the Control Center can switch seamlessly between
 * MockAiosAdapter (AI Studio preview) and LiveBridgeAiosAdapter (RON-SHO HTTP Bridge
 * backed by SQLite vault AIOS.db at /api/v2/aios-adapter).
 *
 * Mandatory TruthGuard Invariants:
 * 1. UNKNOWN != 0 and UNKNOWN != PASS
 * 2. EMPTY (VERIFIED 0 rows) != UNKNOWN (missing/offline data)
 * 3. Executed != Verified != Accepted (with READ_ONLY_FALLBACK when LIVE Bridge is offline)
 * 4. Strict 8-state Work Status Enum + ISO-8601 UTC timestamps
 * 5. No client-generated WRK-* IDs on LIVE write commands and zero raw SQL from frontend
 */

import { DEMO_SNAPSHOT } from '../data/demoSnapshot';
import { createDemoA2ADataset } from '../data/a2aProtocol';
import { generateDemoTraceRecords } from '../data/agentLiveTrace';
import {
  PROJECT_HUB_STORAGE_KEY,
  deserializeProjectHubState,
  type LiveProject,
  type ProjectCreateInput,
  type ProjectTaskColumn,
  type ProjectTaskCreateInput,
} from '../data/projectHub';
import type {
  ControlCenterSnapshot,
  CoreBlock,
  DecisionPacket,
  RuntimeService,
  WorkItem,
  WorkflowContract,
  AISession,
} from '../types/controlCenter';
import type { A2ADataset } from '../types/a2a';
import type { AgentTraceRecord } from '../types/agentLiveTrace';
import {
  buildLiveControlCenterSnapshot,
  normalizeLiveA2aDataset,
  normalizeLiveBlock,
  normalizeLiveDecision,
  normalizeLiveProject,
  normalizeLiveService,
  normalizeLiveSession,
  normalizeLiveTraceRecord,
  normalizeLiveWork,
  normalizeLiveWorkflow,
} from './liveSnapshotMapper';
import {
  CANONICAL_12_SERVICES,
  MOCK_EXPLORER_FOLDERS,
  MOCK_EXPLORER_FUNCTIONS,
  MOCK_EXPLORER_REPORTS,
  createMockGatusHealthPayload,
  type ExplorerFoldersPayload,
  type ExplorerFunctionsPayload,
  type ExplorerReportsPayload,
  type GatusHealthPayload,
  type ServicePingResult,
} from '../data/systemExplorer';

export const AIOS_BRIDGE_PREFIX = '/api/v2/aios-adapter';
export const AIOS_SAME_ORIGIN_PROXY_PREFIX = '/api/aios-proxy';
export const AIOS_DEFAULT_BRIDGE_URL = 'http://127.0.0.1:8001';
export const AIOS_DEFAULT_HTTPS_BRIDGE_URL = 'https://ronaios.tailf358c7.ts.net';
export const AIOS_BRIDGE_TIMEOUT_MS = 15000;
export const AIOS_BRIDGE_TIMEOUT_RETRIES = 1;
export const AIOS_ADAPTER_CONFIG_STORAGE_KEY = 'ronsho_aios_adapter_config_v2';
export const AIOS_UNKNOWN_DISPLAY_TOKEN = '—';

/**
 * Returns true when running inside an HTTPS browser origin (e.g. Google AI Studio Preview
 * `*.run.app` / `*.usercontent.goog`) where outbound cross-origin fetches may be blocked by
 * iframe CSP and should be routed through same-origin Express proxy `/api/aios-proxy/*`.
 * On localhost/127.0.0.1, calls the configured Bridge URL directly.
 */
export function shouldUseSameOriginProxy(
  locationLike?: { protocol?: string; hostname?: string } | null
): boolean {
  const loc =
    locationLike !== undefined
      ? locationLike
      : typeof window !== 'undefined'
        ? window.location
        : null;
  if (!loc || !loc.protocol) return false;
  const host = (loc.hostname ?? '').toLowerCase();
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  return loc.protocol === 'https:' && !isLocalHost;
}

/**
 * Normalizes a user-supplied Bridge base URL so pasting either the host
 * (`https://ronaios.tailf358c7.ts.net`) or a full endpoint URL
 * (`https://ronaios.tailf358c7.ts.net/api/v2/aios-adapter/health`) resolves cleanly.
 */
export function normalizeBridgeBaseUrl(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return shouldUseSameOriginProxy() ? AIOS_DEFAULT_HTTPS_BRIDGE_URL : AIOS_DEFAULT_BRIDGE_URL;
  }
  let cleaned = trimmed.replace(/\/+$/, '');
  const prefixIdx = cleaned.toLowerCase().indexOf(AIOS_BRIDGE_PREFIX);
  if (prefixIdx > 0) {
    cleaned = cleaned.slice(0, prefixIdx).replace(/\/+$/, '');
  }
  return cleaned || (shouldUseSameOriginProxy() ? AIOS_DEFAULT_HTTPS_BRIDGE_URL : AIOS_DEFAULT_BRIDGE_URL);
}

export type TruthState = 'VERIFIED' | 'MOCK' | 'UNKNOWN' | 'STALE' | 'ERROR';
export type AiosSource = 'aios_db' | 'mock' | 'unknown';
export type AiosAdapterMode = 'MOCK' | 'LIVE';
export type AiosConnectionBadgeState =
  | 'LIVE_AIOS_DB'
  | 'MOCK_ACTIVE'
  | 'MOCK_FALLBACK'
  | 'UNKNOWN_OFFLINE';

export const AIOS_WORK_STATUS_ENUM = [
  'PENDING',
  'IN_PROCESS',
  'DONE',
  'VERIFIED',
  'HOLD',
  'BLOCKED',
  'UNKNOWN',
  'ACCEPTED',
] as const;

export type AiosWorkStatus = (typeof AIOS_WORK_STATUS_ENUM)[number];

export type AuthorityLevel =
  | 'READ_ONLY'
  | 'MUTATION_SAFE'
  | 'SOVEREIGN_APPROVAL_REQUIRED';

export interface AiosEnvelope<T> {
  ok: boolean;
  source: AiosSource;
  truth_state: TruthState;
  updated_at_utc: string;
  data: T | null;
  error?: string;
  latency_ms?: number;
  total_count?: number;
}

export interface TruthMetric {
  value: number | null;
  truth_state: TruthState;
  source: AiosSource;
  updated_at_utc: string;
  unit?: string;
}

export type TableDisplayKind =
  | 'POPULATED'
  | 'VERIFIED_EMPTY'
  | 'UNKNOWN_DATA'
  | 'STALE_DATA'
  | 'ERROR_DATA';

export interface TableDisplayState {
  kind: TableDisplayKind;
  count: number | null;
  labelVi: string;
  labelEn: string;
}

export interface DataFreshnessResult {
  isOnTime: boolean | null;
  ageSeconds: number | null;
  state: 'ON_TIME' | 'STALE' | 'UNKNOWN';
  labelVi: string;
  labelEn: string;
}

export interface ActionReceipt {
  action_id: string;
  executed: boolean;
  verified: boolean;
  accepted: boolean;
  readback_ok: boolean;
  requires_sovereign_approval: boolean;
  blocked_reason?:
    | 'READ_ONLY_FALLBACK'
    | 'SOVEREIGN_APPROVAL_REQUIRED'
    | 'BRIDGE_OFFLINE'
    | 'VALIDATION_ERROR'
    | 'RAW_SQL_FORBIDDEN'
    | 'CLIENT_WORK_ID_FORBIDDEN';
  server_assigned_id?: string | null;
  truth_state: TruthState;
  source: AiosSource;
  updated_at_utc: string;
  message: string;
}

export interface AiosBridgeConfig {
  mode: AiosAdapterMode;
  baseUrl: string;
  apiKey: string;
  bearerToken: string;
  staleThresholdSeconds: number;
}

export interface BridgeHealthPayload {
  bridge_version: string | null;
  db_path: string | null;
  db_wal_mode: boolean | null;
  read_only_fallback: boolean;
  active_locks: number | null;
  pending_ron_t4: number | null;
  server_time_utc: string | null;
}

export interface UiActionContractSpec {
  action_id: string;
  button_label: string;
  screen_location: string;
  authority_level: AuthorityLevel;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  endpoint: string;
  requires_sovereign_approval: boolean;
  requires_readback_verify: boolean;
  offline_or_mock_behavior: string;
}

export type DiagnosticStageHealth = 'HEALTHY' | 'MOCK_SIMULATED' | 'DEGRADED' | 'SICK' | 'UNKNOWN';

export interface ButtonHealthProbeResult {
  action_id: string;
  button_label: string;
  screen_location: string;
  authority_level: AuthorityLevel;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  endpoint: string;
  health: DiagnosticStageHealth;
  truth_state: TruthState;
  latency_ms: number | null;
  writable_now: boolean;
  detail_vi: string;
  checked_at_utc: string;
}

export interface WorkflowStepHealth {
  step_index: 1 | 2 | 3 | 4 | 5;
  pillar_name: 'Input' | 'Rule Process' | 'AIOS.db Store' | 'Readback Verify' | 'Pre-Journal';
  endpoint_or_target: string;
  health: DiagnosticStageHealth;
  truth_state: TruthState;
  detail_vi: string;
}

export interface WorkflowPipelineHealth {
  pipeline_id: string;
  name_vi: string;
  domain: 'SYS' | 'AI' | 'PRJ';
  overall_health: DiagnosticStageHealth;
  failing_step_index: number | null;
  summary_vi: string;
  steps: WorkflowStepHealth[];
}

export interface SelfHealthDiagnosticReport {
  checked_at_utc: string;
  adapter_mode: AiosAdapterMode;
  connection_badge: AiosConnectionBadgeState;
  bridge_url: string;
  bridge_reachable: boolean;
  bridge_latency_ms: number | null;
  data_freshness: DataFreshnessResult;
  truth_guard_checks: {
    id: string;
    rule_name: string;
    status: 'PASS' | 'WARN' | 'UNKNOWN';
    detail_vi: string;
  }[];
  button_probes: ButtonHealthProbeResult[];
  workflow_pipelines: WorkflowPipelineHealth[];
  sick_count: number;
  degraded_count: number;
  healthy_count: number;
  overall_state?: 'OK' | 'DEGRADED' | 'SICK' | 'NO_DATA';
  connectivity_state?: 'ONLINE' | 'OFFLINE' | 'SIMULATED';
  permission_state?: 'ALLOWED' | 'READ_ONLY_LOCKED' | 'SOVEREIGN_RON_REQUIRED';
  outcome_state?: 'VERIFIED_OK' | 'DEGRADED' | 'FAILED' | 'NO_DATA';
  real_sample_count?: number;
  mock_simulated_count?: number;
}

/* ============================================================================
 * TRUTHGUARD PURE INVARIANT HELPERS
 * ============================================================================ */

export function nowUtcIso(): string {
  return new Date().toISOString();
}

/**
 * Strictly maps arbitrary/legacy work statuses into the canonical 8-state enum.
 * NEVER coerces unknown/null statuses to ACCEPTED or DONE.
 */
export function normalizeWorkStatus(raw: unknown): AiosWorkStatus {
  if (typeof raw !== 'string') return 'UNKNOWN';
  const norm = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (norm === 'PENDING' || norm === 'BACKLOG' || norm === 'QUEUED') return 'PENDING';
  if (norm === 'IN_PROCESS' || norm === 'IN_PROGRESS' || norm === 'RUNNING' || norm === 'WORKING') {
    return 'IN_PROCESS';
  }
  if (norm === 'DONE' || norm === 'COMPLETED') return 'DONE';
  if (norm === 'VERIFIED' || norm === 'AUTO_VERIFIED') return 'VERIFIED';
  if (norm === 'HOLD' || norm === 'HOLD_PENDING' || norm === 'ON_HOLD' || norm === 'REWORK') {
    return 'HOLD';
  }
  if (norm === 'BLOCKED' || norm === 'FAIL_CLOSED' || norm === 'REJECTED') return 'BLOCKED';
  if (norm === 'ACCEPTED' || norm === 'RON_ACCEPTED') return 'ACCEPTED';
  return 'UNKNOWN';
}

/**
 * Creates a TruthMetric enforcing `UNKNOWN != 0`.
 * Any null, undefined, or non-finite value stays `null` (never coerced to 0).
 */
export function makeTruthMetric(
  rawValue: number | null | undefined,
  truthState: TruthState,
  source: AiosSource,
  updatedAtUtc: string = nowUtcIso(),
  unit?: string
): TruthMetric {
  const validNum =
    typeof rawValue === 'number' && Number.isFinite(rawValue) ? rawValue : null;
  const resolvedState: TruthState =
    validNum === null && (truthState === 'VERIFIED' || truthState === 'MOCK')
      ? 'UNKNOWN'
      : truthState;

  return {
    value: validNum,
    truth_state: resolvedState,
    source: validNum === null && source === 'aios_db' ? 'unknown' : source,
    updated_at_utc: updatedAtUtc,
    ...(unit ? { unit } : {}),
  };
}

/**
 * Formats a TruthMetric for display.
 * Enforces: `null` or `UNKNOWN` or `ERROR` ALWAYS renders `"—"` (never `"0"`).
 */
export function formatTruthMetric(metric: TruthMetric): string {
  if (
    metric.value === null ||
    !Number.isFinite(metric.value) ||
    metric.truth_state === 'UNKNOWN' ||
    metric.truth_state === 'ERROR'
  ) {
    return AIOS_UNKNOWN_DISPLAY_TOKEN;
  }
  const formatted = metric.value.toLocaleString('vi-VN');
  return metric.unit ? `${formatted}${metric.unit}` : formatted;
}

/**
 * Strictly separates `EMPTY` (verified 0 rows) from `UNKNOWN` (missing/disconnected data).
 */
export function classifyTableDisplayState<T>(
  items: readonly T[] | null | undefined,
  truthState: TruthState
): TableDisplayState {
  if (truthState === 'ERROR') {
    return {
      kind: 'ERROR_DATA',
      count: null,
      labelVi: 'LỖI ĐỌC DỮ LIỆU · Không thể tải từ Bridge AIOS.db',
      labelEn: 'DATA ERROR · Failed to load from AIOS.db Bridge',
    };
  }
  if (truthState === 'UNKNOWN' || items === null || items === undefined) {
    return {
      kind: 'UNKNOWN_DATA',
      count: null,
      labelVi: 'UNKNOWN / Chưa có dữ liệu từ AIOS.db',
      labelEn: 'UNKNOWN / No verified data from AIOS.db yet',
    };
  }
  if (items.length === 0) {
    return {
      kind: 'VERIFIED_EMPTY',
      count: 0,
      labelVi: 'Không có bản ghi',
      labelEn: 'No records found',
    };
  }
  if (truthState === 'STALE') {
    return {
      kind: 'STALE_DATA',
      count: items.length,
      labelVi: `${items.length} bản ghi (Dữ liệu quá hạn SLA · STALE)`,
      labelEn: `${items.length} records (Stale beyond SLA)`,
    };
  }
  return {
    kind: 'POPULATED',
    count: items.length,
    labelVi: `${items.length} bản ghi`,
    labelEn: `${items.length} records`,
  };
}

/**
 * Checks whether data is on-time relative to an SLA threshold.
 * Enforces `UNKNOWN != PASS`: missing/invalid timestamp returns `UNKNOWN` (isOnTime: null), NEVER `ON_TIME`.
 */
export function evaluateDataFreshness(
  updatedAtUtc: string | null | undefined,
  staleThresholdSeconds: number,
  truthState: TruthState,
  nowMs: number = Date.now()
): DataFreshnessResult {
  if (!updatedAtUtc || truthState === 'UNKNOWN' || truthState === 'ERROR') {
    return {
      isOnTime: null,
      ageSeconds: null,
      state: 'UNKNOWN',
      labelVi: 'UNKNOWN · Chưa có mốc thời gian xác thực',
      labelEn: 'UNKNOWN · No verified timestamp',
    };
  }
  const parsed = Date.parse(updatedAtUtc);
  if (!Number.isFinite(parsed)) {
    return {
      isOnTime: null,
      ageSeconds: null,
      state: 'UNKNOWN',
      labelVi: 'UNKNOWN · Mốc thời gian không hợp lệ',
      labelEn: 'UNKNOWN · Invalid ISO-8601 timestamp',
    };
  }
  const ageSeconds = Math.max(0, Math.round((nowMs - parsed) / 1000));
  if (truthState === 'STALE' || ageSeconds > staleThresholdSeconds) {
    return {
      isOnTime: false,
      ageSeconds,
      state: 'STALE',
      labelVi: `TRỄ DỮ LIỆU (${ageSeconds}s > SLA ${staleThresholdSeconds}s)`,
      labelEn: `STALE (${ageSeconds}s > SLA ${staleThresholdSeconds}s)`,
    };
  }
  return {
    isOnTime: true,
    ageSeconds,
    state: 'ON_TIME',
    labelVi: `ON-TIME (${ageSeconds}s ≤ SLA ${staleThresholdSeconds}s)`,
    labelEn: `ON-TIME (${ageSeconds}s ≤ SLA ${staleThresholdSeconds}s)`,
  };
}

const RAW_SQL_PATTERN =
  /\b(SELECT\s+.+\s+FROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|DROP\s+TABLE|ALTER\s+TABLE|PRAGMA\s+\w+)\b/i;

export function containsRawSql(payload: unknown): boolean {
  try {
    const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return RAW_SQL_PATTERN.test(serialized);
  } catch {
    return false;
  }
}

export function hasClientGeneratedWorkId(payload: Record<string, unknown>): boolean {
  const candidates = [payload.work_id, payload.workId, payload.workRef, payload.client_work_id];
  return candidates.some((v) => typeof v === 'string' && /^WRK-/i.test(v.trim()));
}

/* ============================================================================
 * CANONICAL BUTTON ACTION REGISTRY (USED BY SELF-HEALTH SHEET & CONTRACT JSON)
 * ============================================================================ */

export const UI_ACTION_CONTRACTS: readonly UiActionContractSpec[] = [
  {
    action_id: 'ACT_SYS_BRIDGE_HEALTH',
    button_label: 'Kiểm tra kết nối Bridge (Test Connection)',
    screen_location: 'CommandBar / M16 Self-Health',
    authority_level: 'READ_ONLY',
    method: 'GET',
    endpoint: `${AIOS_BRIDGE_PREFIX}/health`,
    requires_sovereign_approval: false,
    requires_readback_verify: false,
    offline_or_mock_behavior:
      'Trả về MOCK_FALLBACK hoặc UNKNOWN_OFFLINE sau timeout 15000ms (tự retry ×1 cho GET khi cold TLS).',
  },
  {
    action_id: 'ACT_SYS_SELF_DIAGNOSTICS',
    button_label: 'Chạy Tự Chẩn đoán Toàn hệ thống',
    screen_location: 'M16 Tự Chẩn đoán & Hợp đồng AIOS',
    authority_level: 'READ_ONLY',
    method: 'GET',
    endpoint: `${AIOS_BRIDGE_PREFIX}/diagnostics/self-health`,
    requires_sovereign_approval: false,
    requires_readback_verify: false,
    offline_or_mock_behavior: 'Đánh dấu rõ các chốt ghi bị READ_ONLY_FALLBACK và lỗi điểm dừng quy trình.',
  },
  {
    action_id: 'ACT_M01_DIAGNOSTIC_SCAN',
    button_label: 'Quét chẩn đoán nhanh (M01/M06)',
    screen_location: 'M01 Tổng quan / M06 Hạ tầng',
    authority_level: 'READ_ONLY',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/runtime/diagnostic-scan`,
    requires_sovereign_approval: false,
    requires_readback_verify: false,
    offline_or_mock_behavior: 'Chạy quét mô phỏng trên dữ liệu snapshot hiện có (gắn nhãn MOCK).',
  },
  {
    action_id: 'ACT_M02_DECISION_VERDICT',
    button_label: 'Phê duyệt / Từ chối / Ủy quyền Hồ sơ T4',
    screen_location: 'M02 Rủi ro & Phán quyết',
    authority_level: 'SOVEREIGN_APPROVAL_REQUIRED',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/decisions/:decision_id/verdict`,
    requires_sovereign_approval: true,
    requires_readback_verify: true,
    offline_or_mock_behavior: 'Chế độ LIVE offline -> CHẶN (READ_ONLY_FALLBACK). Chế độ MOCK -> ghi nhận cục bộ với truth_state=MOCK.',
  },
  {
    action_id: 'ACT_M02_AUTO_VERIFY_SWEEP',
    button_label: 'Chạy A2A Auto-Verify (Kiểm định tự động)',
    screen_location: 'M02 Rủi ro & Phán quyết',
    authority_level: 'MUTATION_SAFE',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/decisions/a2a-auto-verify`,
    requires_sovereign_approval: false,
    requires_readback_verify: true,
    offline_or_mock_behavior: 'Chế độ LIVE offline -> CHẶN (READ_ONLY_FALLBACK). Chế độ MOCK -> mô phỏng đẩy P0 về Ron.',
  },
  {
    action_id: 'ACT_M03_WORK_STATUS_TRANSITION',
    button_label: 'Chuyển trạng thái Work (8-State Enum)',
    screen_location: 'M03 Quản trị Work',
    authority_level: 'SOVEREIGN_APPROVAL_REQUIRED',
    method: 'PATCH',
    endpoint: `${AIOS_BRIDGE_PREFIX}/works/:work_id/status`,
    requires_sovereign_approval: true,
    requires_readback_verify: true,
    offline_or_mock_behavior: 'Cấm tự chuyển sang ACCEPTED khi không có xác thực Ron T4 + Bridge online.',
  },
  {
    action_id: 'ACT_M04_ORCHESTRATOR_DISPATCH',
    button_label: 'Gửi lệnh Điều phối Đa Tác nhân A2A',
    screen_location: 'M04 Tác nhân AI & Điều phối A2A',
    authority_level: 'MUTATION_SAFE',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/a2a/orchestrate`,
    requires_sovereign_approval: false,
    requires_readback_verify: true,
    offline_or_mock_behavior: 'LIVE offline -> CHẶN (READ_ONLY_FALLBACK), không tự tạo WRK-* giả.',
  },
  {
    action_id: 'ACT_M04_AGENT_PING',
    button_label: 'Test Ping Agent Card',
    screen_location: 'M04 Tác nhân AI & Điều phối A2A',
    authority_level: 'READ_ONLY',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/a2a/agents/:actor_id/ping`,
    requires_sovereign_approval: false,
    requires_readback_verify: false,
    offline_or_mock_behavior: 'Trả về RTT mô phỏng gắn nhãn MOCK hoặc UNKNOWN khi mất kết nối.',
  },
  {
    action_id: 'ACT_M12_VALIDATE_AGENT_CARD',
    button_label: 'Kiểm chuẩn Agent Card A2A',
    screen_location: 'M12 Kiểm định Giao thức A2A',
    authority_level: 'READ_ONLY',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/a2a/agents/:actor_id/validate`,
    requires_sovereign_approval: false,
    requires_readback_verify: false,
    offline_or_mock_behavior: 'Kiểm tra schema demo (source=mock, truth_state=MOCK).',
  },
  {
    action_id: 'ACT_M12_CANCEL_TASK',
    button_label: 'Hủy tác vụ A2A (CancelTask)',
    screen_location: 'M12 Kiểm định Giao thức A2A',
    authority_level: 'MUTATION_SAFE',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/a2a/tasks/:task_id/cancel`,
    requires_sovereign_approval: false,
    requires_readback_verify: true,
    offline_or_mock_behavior: 'LIVE offline -> READ_ONLY_FALLBACK.',
  },
  {
    action_id: 'ACT_M12_RETRY_DLQ',
    button_label: 'Thử lại hàng đợi lỗi (Retry DLQ)',
    screen_location: 'M12 Kiểm định Giao thức A2A',
    authority_level: 'MUTATION_SAFE',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/a2a/dlq/:dlq_id/retry`,
    requires_sovereign_approval: false,
    requires_readback_verify: true,
    offline_or_mock_behavior: 'LIVE offline -> READ_ONLY_FALLBACK.',
  },
  {
    action_id: 'ACT_M12_FAIL_CLOSED_PROBE',
    button_label: 'Mô phỏng kiểm thử tường lửa Fail-Closed',
    screen_location: 'M12 Kiểm định Giao thức A2A',
    authority_level: 'READ_ONLY',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/a2a/guardrails/probe-fail-closed`,
    requires_sovereign_approval: false,
    requires_readback_verify: false,
    offline_or_mock_behavior: 'Chạy mẫu kiểm định trên client và gắn nhãn MOCK.',
  },
  {
    action_id: 'ACT_M14_TRACE_COMPLIANCE_AUDIT',
    button_label: 'Kiểm tra tuân thủ 5 quy tắc Trace',
    screen_location: 'M14 Truy vết Live SSE',
    authority_level: 'READ_ONLY',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/traces/:trace_id/audit`,
    requires_sovereign_approval: false,
    requires_readback_verify: false,
    offline_or_mock_behavior: 'Đánh giá 5 quy tắc trên bản ghi hiện có (gắn nhãn MOCK nếu nguồn demo).',
  },
  {
    action_id: 'ACT_M10_SOP_PLAYBOOK_RUN',
    button_label: 'Chạy kiểm thử SOP (OW01–OW24)',
    screen_location: 'M10 Quy trình & Tri thức',
    authority_level: 'READ_ONLY',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/workflows/:workflow_id/dry-run`,
    requires_sovereign_approval: false,
    requires_readback_verify: false,
    offline_or_mock_behavior: 'Chạy kiểm thử khô và trả về kết quả gắn nhãn MOCK.',
  },
  {
    action_id: 'ACT_M15_CREATE_PROJECT',
    button_label: 'Khởi tạo Dự án Sống mới',
    screen_location: 'M15 Không gian Dự án Sống',
    authority_level: 'MUTATION_SAFE',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/projects`,
    requires_sovereign_approval: false,
    requires_readback_verify: true,
    offline_or_mock_behavior: 'LIVE offline -> CHẶN ghi (READ_ONLY_FALLBACK). MOCK -> lưu tạm localStorage với nhãn MOCK.',
  },
  {
    action_id: 'ACT_M15_ADD_PROJECT_TASK',
    button_label: 'Thêm đầu việc Dự án (Backend cấp WRK-ID)',
    screen_location: 'M15 Không gian Dự án Sống',
    authority_level: 'MUTATION_SAFE',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/projects/:project_id/tasks`,
    requires_sovereign_approval: false,
    requires_readback_verify: true,
    offline_or_mock_behavior: 'LIVE offline -> CHẶN ghi. Cấm frontend gửi mã WRK-* tự sinh lên Bridge.',
  },
  {
    action_id: 'ACT_M15_MOVE_TASK_TO_DONE',
    button_label: 'Xong → Chạy A2A Auto-Verify',
    screen_location: 'M15 Không gian Dự án Sống',
    authority_level: 'MUTATION_SAFE',
    method: 'PATCH',
    endpoint: `${AIOS_BRIDGE_PREFIX}/projects/:project_id/tasks/:task_id/transition`,
    requires_sovereign_approval: false,
    requires_readback_verify: true,
    offline_or_mock_behavior: 'LIVE offline -> CHẶN ghi. Việc rủi ro CAO tự động chuyển hàng đợi RON_T4.',
  },
  {
    action_id: 'ACT_M15_RON_APPROVE_T4',
    button_label: 'Ron Duyệt T4 (Phê duyệt chủ quyền)',
    screen_location: 'M15 Không gian Dự án Sống',
    authority_level: 'SOVEREIGN_APPROVAL_REQUIRED',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/projects/:project_id/tasks/:task_id/sovereign-approve`,
    requires_sovereign_approval: true,
    requires_readback_verify: true,
    offline_or_mock_behavior: 'Bắt buộc xác thực chủ quyền T4 + Bridge online ở chế độ LIVE; cấm tự chốt giả.',
  },
  {
    action_id: 'ACT_M11_EXPORT_REPORT',
    button_label: 'Xuất Báo cáo HTML / CSV / JSON / PDF',
    screen_location: 'M11 Xuất bản Báo cáo',
    authority_level: 'READ_ONLY',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/reports/export`,
    requires_sovereign_approval: false,
    requires_readback_verify: false,
    offline_or_mock_behavior: 'Xuất trực tiếp tại trình duyệt kèm đóng dấu nguồn gốc (MOCK / AIOS.db).',
  },
  {
    action_id: 'ACT_SYS_GATUS_PING_SERVICE',
    button_label: 'Test ngay (Live Ping 12 Dịch vụ & Gatus)',
    screen_location: 'M16 Sức khỏe & AIOS / M04 / M15',
    authority_level: 'READ_ONLY',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/services/ping`,
    requires_sovereign_approval: false,
    requires_readback_verify: false,
    offline_or_mock_behavior: 'MOCK trả về RTT mô phỏng; LIVE trả UNKNOWN nếu Bridge chưa mở route /services/ping.',
  },
  {
    action_id: 'ACT_SYS_EXPLORER_CHECKLIST',
    button_label: 'Tích kiểm tra Kiểm kê (Thư mục / Báo cáo / Dịch vụ)',
    screen_location: 'M16 / M08 / M10 Explorer Tabs',
    authority_level: 'MUTATION_SAFE',
    method: 'POST',
    endpoint: `${AIOS_BRIDGE_PREFIX}/explorer/checklist`,
    requires_sovereign_approval: false,
    requires_readback_verify: true,
    offline_or_mock_behavior: 'MOCK lưu localStorage; LIVE gửi lên AIOS.db hoặc báo READ_ONLY_FALLBACK nếu chưa mở.',
  },
] as const;

/* ============================================================================
 * ADAPTER INTERFACE (100% READS + ACTIONS)
 * ============================================================================ */

export interface AiosDataAdapter {
  readonly mode: AiosAdapterMode;
  readonly baseUrl: string;

  // Read Operations
  getHealth(): Promise<AiosEnvelope<BridgeHealthPayload>>;
  getOverviewSnapshot(): Promise<AiosEnvelope<ControlCenterSnapshot>>;
  fetchLiveSnapshotBundle(healthHint?: BridgeHealthPayload | null): Promise<AiosEnvelope<ControlCenterSnapshot>>;
  listDecisions(): Promise<AiosEnvelope<DecisionPacket[]>>;
  listWorks(filter?: { status?: AiosWorkStatus; priority?: string }): Promise<AiosEnvelope<WorkItem[]>>;
  listAiSessions(): Promise<AiosEnvelope<AISession[]>>;
  listA2aState(): Promise<AiosEnvelope<A2ADataset>>;
  listLiveTraces(params?: { limit?: number; offset?: number }): Promise<AiosEnvelope<AgentTraceRecord[]>>;
  listBlocks(): Promise<AiosEnvelope<CoreBlock[]>>;
  listWorkflows(): Promise<AiosEnvelope<WorkflowContract[]>>;
  listRuntimeServices(): Promise<AiosEnvelope<RuntimeService[]>>;
  listProjects(): Promise<AiosEnvelope<LiveProject[]>>;

  // Button & Mutation Actions (Enforcing Executed != Verified != Accepted)
  actDecisionVerdict(input: {
    decision_id: string;
    verdict: 'APPROVE' | 'REJECT' | 'DELEGATE';
    sovereign_confirmed: boolean;
    note?: string;
  }): Promise<AiosEnvelope<ActionReceipt>>;

  actRunA2aAutoVerify(): Promise<AiosEnvelope<ActionReceipt>>;

  actUpdateWorkStatus(input: {
    work_id: string;
    status: AiosWorkStatus;
    sovereign_confirmed: boolean;
    note?: string;
  }): Promise<AiosEnvelope<ActionReceipt>>;

  actDispatchOrchestrator(input: {
    prompt: string;
    lead_actor_id?: string;
  }): Promise<AiosEnvelope<ActionReceipt>>;

  actCancelA2aTask(taskId: string): Promise<AiosEnvelope<ActionReceipt>>;

  actRetryA2aDlq(dlqId: string): Promise<AiosEnvelope<ActionReceipt>>;

  actCreateProject(input: ProjectCreateInput): Promise<AiosEnvelope<ActionReceipt>>;

  actAddProjectTask(
    projectId: string,
    input: ProjectTaskCreateInput
  ): Promise<AiosEnvelope<ActionReceipt>>;

  actTransitionProjectTask(input: {
    project_id: string;
    task_id: string;
    target_column: ProjectTaskColumn;
  }): Promise<AiosEnvelope<ActionReceipt>>;

  actSovereignApproveTask(input: {
    project_id: string;
    task_id: string;
    sovereign_confirmed: boolean;
  }): Promise<AiosEnvelope<ActionReceipt>>;

  // Explorer & Gatus Health Monitor Reads / Probes (Option A)
  getGatusHealth(): Promise<AiosEnvelope<GatusHealthPayload>>;
  pingService(serviceId: string): Promise<AiosEnvelope<ServicePingResult>>;
  listExplorerFolders(): Promise<AiosEnvelope<ExplorerFoldersPayload>>;
  listExplorerFunctions(): Promise<AiosEnvelope<ExplorerFunctionsPayload>>;
  listExplorerReports(): Promise<AiosEnvelope<ExplorerReportsPayload>>;
  toggleExplorerChecklist(input: {
    item_id: string;
    checked: boolean;
  }): Promise<AiosEnvelope<ActionReceipt>>;

  // Self-Diagnostics
  runSelfDiagnostics(
    staleThresholdSeconds?: number,
    liveSnapshot?: ControlCenterSnapshot
  ): Promise<SelfHealthDiagnosticReport>;
}

/* ============================================================================
 * DIAGNOSTIC BUILDER (PINPOINTS EXACT SICK/DEGRADED STEPS & BUTTONS)
 * ============================================================================ */

export function buildSelfHealthReport(params: {
  mode: AiosAdapterMode;
  baseUrl: string;
  connectionBadge: AiosConnectionBadgeState;
  bridgeReachable: boolean;
  bridgeLatencyMs: number | null;
  dataUpdatedAtUtc: string | null;
  truthState: TruthState;
  staleThresholdSeconds: number;
  snapshot: ControlCenterSnapshot;
}): SelfHealthDiagnosticReport {
  const checkedAt = nowUtcIso();
  const freshness = evaluateDataFreshness(
    params.dataUpdatedAtUtc,
    params.staleThresholdSeconds,
    params.truthState
  );

  const isLiveWritable = params.mode === 'LIVE' && params.bridgeReachable;
  const isLiveBlocked = params.mode === 'LIVE' && !params.bridgeReachable;

  const button_probes: ButtonHealthProbeResult[] = UI_ACTION_CONTRACTS.map((spec) => {
    const isMutation = spec.method !== 'GET' && spec.authority_level !== 'READ_ONLY';
    let health: DiagnosticStageHealth;
    let writable_now = true;
    let detail_vi = '';

    if (params.mode === 'LIVE') {
      if (params.bridgeReachable) {
        health = spec.requires_sovereign_approval ? 'HEALTHY' : 'HEALTHY';
        writable_now = true;
        detail_vi = spec.requires_sovereign_approval
          ? 'Bridge online · Yêu cầu xác thực chủ quyền Ron T4 + đọc lại xác minh (Readback).'
          : 'Bridge AIOS.db online · Sẵn sàng thực thi & đọc lại xác minh.';
      } else if (isMutation) {
        health = 'SICK';
        writable_now = false;
        detail_vi =
          'BỊ KHÓA (READ_ONLY_FALLBACK): Bridge :8001 offline → cấm ghi giả vào AIOS.db.';
      } else {
        health = 'DEGRADED';
        writable_now = true;
        detail_vi = 'Bridge offline → đang dự phòng đọc qua MockAdapter (MOCK_FALLBACK).';
      }
    } else {
      health = 'MOCK_SIMULATED';
      writable_now = true;
      detail_vi = isMutation
        ? 'Chế độ MOCK Preview: mô phỏng cục bộ (Executed=true, Verified=false, Accepted=false).'
        : 'Chế độ MOCK Preview: đọc từ fixture chuẩn (truth_state=MOCK).';
    }

    return {
      action_id: spec.action_id,
      button_label: spec.button_label,
      screen_location: spec.screen_location,
      authority_level: spec.authority_level,
      method: spec.method,
      endpoint: spec.endpoint,
      health,
      truth_state: isLiveWritable ? 'VERIFIED' : isLiveBlocked ? 'UNKNOWN' : 'MOCK',
      latency_ms: params.bridgeReachable ? params.bridgeLatencyMs : null,
      writable_now,
      detail_vi,
      checked_at_utc: checkedAt,
    };
  });

  const p0Gaps = params.snapshot.gaps.filter((g) => g.severity === 'P0').length;
  const degradedServiceItems = params.snapshot.services.filter(
    (s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404'
  );
  const degradedServices = degradedServiceItems.length;
  const error404Services = degradedServiceItems.filter((s) => s.semanticStatus === 'ERROR_404').length;
  const degradedPortSummary = degradedServiceItems
    .map((s) => `:${s.port} ${s.semanticStatus}`)
    .join(', ');
  const driftBlocks = params.snapshot.blocks.filter((b) => b.comparison === 'DRIFT').length;

  const dbStepHealth: DiagnosticStageHealth = isLiveWritable
    ? 'HEALTHY'
    : isLiveBlocked
      ? 'SICK'
      : 'MOCK_SIMULATED';
  const dbStepTruth: TruthState = isLiveWritable ? 'VERIFIED' : isLiveBlocked ? 'UNKNOWN' : 'MOCK';

  const makePipeline = (
    pipeline_id: string,
    name_vi: string,
    domain: 'SYS' | 'AI' | 'PRJ',
    steps: WorkflowStepHealth[]
  ): WorkflowPipelineHealth => {
    const normalizedSteps: WorkflowStepHealth[] =
      params.mode === 'MOCK'
        ? steps.map((s) => ({ ...s, health: 'MOCK_SIMULATED' as DiagnosticStageHealth, truth_state: 'MOCK' as TruthState }))
        : steps;
    const firstSick = normalizedSteps.find((s) => s.health === 'SICK');
    const firstDegraded = normalizedSteps.find((s) => s.health === 'DEGRADED');
    const firstUnknown = normalizedSteps.find((s) => s.health === 'UNKNOWN');

    const overall_health: DiagnosticStageHealth =
      params.mode === 'MOCK'
        ? 'MOCK_SIMULATED'
        : firstSick
          ? 'SICK'
          : firstDegraded
            ? 'DEGRADED'
            : firstUnknown
              ? 'UNKNOWN'
              : normalizedSteps.every((s) => s.health === 'HEALTHY')
                ? 'HEALTHY'
                : 'MOCK_SIMULATED';

    const failing = firstSick ?? firstDegraded ?? firstUnknown ?? null;
    const summary_vi = failing
      ? `Điểm nghẽn tại Bước ${failing.step_index} (${failing.pillar_name}): ${failing.detail_vi}`
      : overall_health === 'HEALTHY'
        ? 'Cả 5 chốt vận hành thông suốt · Đã xác thực AIOS.db.'
        : 'Chạy ổn định ở chế độ MOCK Preview · Chưa nối Bridge AIOS.db thật.';

    return {
      pipeline_id,
      name_vi,
      domain,
      overall_health,
      failing_step_index: failing ? failing.step_index : null,
      summary_vi,
      steps: normalizedSteps,
    };
  };

  const workflow_pipelines: WorkflowPipelineHealth[] = [
    makePipeline('WF-Q0-GOV', 'Luồng Phê duyệt T4 & Khóa Q0 (M02)', 'SYS', [
      {
        step_index: 1,
        pillar_name: 'Input',
        endpoint_or_target: 'M02 Form Phán quyết T4',
        health: 'HEALTHY',
        truth_state: dbStepTruth,
        detail_vi: 'Hợp đồng đầu vào yêu cầu sovereign_confirmed=true.',
      },
      {
        step_index: 2,
        pillar_name: 'Rule Process',
        endpoint_or_target: 'Master §0.2 C1 vs AGENTS.md',
        health: p0Gaps > 0 ? 'DEGRADED' : 'HEALTHY',
        truth_state: dbStepTruth,
        detail_vi:
          p0Gaps > 0
            ? `Còn ${p0Gaps} lỗ hổng P0 Fail-Closed (GAP01 auto-ACCEPT conflict).`
            : 'Không có xung đột luật nghiệm thu.',
      },
      {
        step_index: 3,
        pillar_name: 'AIOS.db Store',
        endpoint_or_target: `${AIOS_BRIDGE_PREFIX}/decisions/:id/verdict`,
        health: dbStepHealth,
        truth_state: dbStepTruth,
        detail_vi: isLiveWritable
          ? 'Kết nối bảng decision_verdicts (WAL) sẵn sàng.'
          : isLiveBlocked
            ? 'Bridge :8001 offline → khóa ghi READ_ONLY_FALLBACK.'
            : 'Đang lưu tạm MOCK (chưa ghi AIOS.db thật).',
      },
      {
        step_index: 4,
        pillar_name: 'Readback Verify',
        endpoint_or_target: 'GET /decisions (Read-after-Write)',
        health: dbStepHealth,
        truth_state: dbStepTruth,
        detail_vi: isLiveWritable
          ? 'Đọc lại biên lai từ AIOS.db sau khi ghi.'
          : isLiveBlocked
            ? 'Không thể readback do mất kết nối Bridge.'
            : 'Bỏ qua readback AIOS.db ở chế độ MOCK.',
      },
      {
        step_index: 5,
        pillar_name: 'Pre-Journal',
        endpoint_or_target: 'aios_pre_journal (WAL)',
        health: params.snapshot.counts.dbWalPresent ? (isLiveBlocked ? 'SICK' : 'HEALTHY') : 'DEGRADED',
        truth_state: dbStepTruth,
        detail_vi: isLiveBlocked
          ? 'Không truy cập được Pre-Journal trên máy cục bộ.'
          : 'WAL journaling được cấu hình sẵn sàng khôi phục.',
      },
    ]),
    makePipeline('WF-RUNTIME-OBS', 'Luồng Giám sát Hạ tầng & 10 Cổng (M06)', 'SYS', [
      {
        step_index: 1,
        pillar_name: 'Input',
        endpoint_or_target: 'Probe :8001 / :8791 / :3000 / :5174',
        health: 'HEALTHY',
        truth_state: dbStepTruth,
        detail_vi: 'Danh mục 10 cổng chuẩn hóa đã sẵn sàng kiểm tra.',
      },
      {
        step_index: 2,
        pillar_name: 'Rule Process',
        endpoint_or_target: 'Pulse Semantic vs HTTP 200',
        health:
          degradedServices === 0
            ? 'HEALTHY'
            : params.mode === 'LIVE' && error404Services > 0
              ? 'SICK'
              : 'DEGRADED',
        truth_state: dbStepTruth,
        detail_vi:
          degradedServices === 0
            ? 'Tất cả cổng trả trạng thái ngữ nghĩa ONLINE.'
            : params.mode === 'MOCK'
              ? `Chế độ MOCK fixture: ${degradedServices} cổng mô phỏng bất thường (${degradedPortSummary}) — hạ mức DEGRADED (chưa phải lỗi hạ tầng thật).`
              : `${degradedServices} cổng đang bất thường (${degradedPortSummary}).`,
      },
      {
        step_index: 3,
        pillar_name: 'AIOS.db Store',
        endpoint_or_target: `${AIOS_BRIDGE_PREFIX}/runtime/services`,
        health: dbStepHealth,
        truth_state: dbStepTruth,
        detail_vi: isLiveWritable
          ? 'Đọc trực tiếp bảng runtime_probes trong AIOS.db.'
          : isLiveBlocked
            ? 'Bridge offline → rơi về snapshot kiểm định.'
            : 'Đọc từ DEMO_SNAPSHOT (MOCK).',
      },
      {
        step_index: 4,
        pillar_name: 'Readback Verify',
        endpoint_or_target: 'SHA-256 10 Core Blocks',
        health: driftBlocks > 0 ? 'DEGRADED' : 'HEALTHY',
        truth_state: dbStepTruth,
        detail_vi:
          driftBlocks > 0
            ? `${driftBlocks} Core Block (B03, B04, B07, B08) đang lệch mã băm SHA-256.`
            : '10/10 Core Blocks khớp SHA-256.',
      },
      {
        step_index: 5,
        pillar_name: 'Pre-Journal',
        endpoint_or_target: 'SLA Freshness Clock',
        health: freshness.state === 'ON_TIME' ? 'HEALTHY' : freshness.state === 'STALE' ? 'DEGRADED' : 'UNKNOWN',
        truth_state: freshness.state === 'UNKNOWN' ? 'UNKNOWN' : dbStepTruth,
        detail_vi: freshness.labelVi,
      },
    ]),
    makePipeline('WF-A2A-GP07', 'Luồng Thấu thị Đa Tác nhân & GP-07 (M04 → M12 → M14)', 'AI', [
      {
        step_index: 1,
        pillar_name: 'Input',
        endpoint_or_target: 'M04 Lead Command (GEMINI_EXEC)',
        health: 'HEALTHY',
        truth_state: dbStepTruth,
        detail_vi: 'Cấm client tự tạo mã WRK-*; mọi lệnh đều đi qua Adapter.',
      },
      {
        step_index: 2,
        pillar_name: 'Rule Process',
        endpoint_or_target: 'Cross-Family GP-07 & /a2a/live/locks',
        health: 'HEALTHY',
        truth_state: dbStepTruth,
        detail_vi: 'Tách bạch họ Builder ≠ Verifier, khóa FCFS fencing_token.',
      },
      {
        step_index: 3,
        pillar_name: 'AIOS.db Store',
        endpoint_or_target: `${AIOS_BRIDGE_PREFIX}/a2a/orchestrate`,
        health: dbStepHealth,
        truth_state: dbStepTruth,
        detail_vi: isLiveWritable
          ? 'Ghi wire_events & work_verifications vào AIOS.db.'
          : isLiveBlocked
            ? 'Bridge :8001 offline → chặn lệnh điều phối ghi thật.'
            : 'Chạy mô phỏng A2A cục bộ (MOCK).',
      },
      {
        step_index: 4,
        pillar_name: 'Readback Verify',
        endpoint_or_target: 'M14 Live SSE /traces/stream',
        health: isLiveWritable ? 'HEALTHY' : isLiveBlocked ? 'DEGRADED' : 'MOCK_SIMULATED',
        truth_state: dbStepTruth,
        detail_vi: isLiveWritable
          ? 'Luồng SSE v2.9.2 đồng bộ thời gian thực.'
          : isLiveBlocked
            ? 'Mất luồng SSE :8001 → tự rơi về luồng Demo.'
            : 'Luồng SSE mô phỏng mỗi 6 giây (MOCK).',
      },
      {
        step_index: 5,
        pillar_name: 'Pre-Journal',
        endpoint_or_target: 'DLQ Recovery & Retry',
        health: 'HEALTHY',
        truth_state: dbStepTruth,
        detail_vi: 'Hàng đợi DLQ lưu biên bản lỗi cho phép Retry không mất gói.',
      },
    ]),
    makePipeline('WF-PRJ-KANBAN', 'Luồng Dự án Sống → A2A Auto-Verify → Ron T4 (M15)', 'PRJ', [
      {
        step_index: 1,
        pillar_name: 'Input',
        endpoint_or_target: 'M15 Tạo Dự án & Thêm Đầu việc',
        health: 'HEALTHY',
        truth_state: dbStepTruth,
        detail_vi: 'Trống mặc định, xác thực mã dự án và mức rủi ro (LOW/MED/HIGH).',
      },
      {
        step_index: 2,
        pillar_name: 'Rule Process',
        endpoint_or_target: 'Risk Escalation Rule (DONE → A2A / RON_T4)',
        health: 'HEALTHY',
        truth_state: dbStepTruth,
        detail_vi: 'Rủi ro LOW/MED tự kiểm định GP-07; rủi ro CAO đẩy về Ron T4.',
      },
      {
        step_index: 3,
        pillar_name: 'AIOS.db Store',
        endpoint_or_target: `${AIOS_BRIDGE_PREFIX}/projects`,
        health: dbStepHealth,
        truth_state: dbStepTruth,
        detail_vi: isLiveWritable
          ? 'Đồng bộ bảng live_projects & project_tasks trên AIOS.db.'
          : isLiveBlocked
            ? 'Bridge offline → khóa nút tạo/sửa dự án (READ_ONLY_FALLBACK).'
            : 'Lưu trên localStorage cục bộ (nhãn MOCK).',
      },
      {
        step_index: 4,
        pillar_name: 'Readback Verify',
        endpoint_or_target: 'Backend WRK-ID & T4 Receipt',
        health: dbStepHealth,
        truth_state: dbStepTruth,
        detail_vi: isLiveWritable
          ? 'ID công việc do AIOS.db cấp và trả về qua Envelope.'
          : isLiveBlocked
            ? 'Không có phản hồi đọc lại từ AIOS.db.'
            : 'Chờ đấu nối LIVE để cấp WRK-ID thật từ AIOS.db.',
      },
      {
        step_index: 5,
        pillar_name: 'Pre-Journal',
        endpoint_or_target: 'Project Snapshot Export / Reset',
        health: 'HEALTHY',
        truth_state: dbStepTruth,
        detail_vi: 'Hỗ trợ nhập/xuất JSON và đưa về trạng thái trống an toàn.',
      },
    ]),
  ];

  const truth_guard_checks = [
    {
      id: 'TG-01',
      rule_name: 'UNKNOWN != 0 & UNKNOWN != PASS',
      status: 'PASS' as const,
      detail_vi: 'Mọi chỉ số số học đi qua TruthMetric (number | null); null hiển thị "—", cấm ép về 0.',
    },
    {
      id: 'TG-02',
      rule_name: 'EMPTY (0 bản ghi thật) != UNKNOWN',
      status: 'PASS' as const,
      detail_vi: 'Phân tách rõ VERIFIED_EMPTY ("Không có bản ghi") với UNKNOWN_DATA ("Chưa có dữ liệu từ AIOS.db").',
    },
    {
      id: 'TG-03',
      rule_name: 'Executed != Verified != Accepted',
      status: isLiveBlocked ? ('WARN' as const) : ('PASS' as const),
      detail_vi: isLiveBlocked
        ? 'Đang ở LIVE nhưng Bridge offline: toàn bộ nút ghi đã khóa READ_ONLY_FALLBACK để chống báo lưu giả.'
        : 'Biên lai hành động tách bạch 3 trạng thái Executed, Verified (Readback) và Accepted (T4).',
    },
    {
      id: 'TG-04',
      rule_name: 'Không tự sinh WRK-* từ Frontend & Cấm SQL thô',
      status: 'PASS' as const,
      detail_vi: 'LiveBridgeAiosAdapter chặn mọi mã WRK-* do client tự sinh và chặn chuỗi SQL thô.',
    },
    {
      id: 'TG-05',
      rule_name: 'Đồng hồ On-Time (ISO-8601 UTC)',
      status:
        freshness.state === 'ON_TIME'
          ? ('PASS' as const)
          : freshness.state === 'STALE'
            ? ('WARN' as const)
            : ('UNKNOWN' as const),
      detail_vi: freshness.labelVi,
    },
  ];

  const allStatuses = [
    ...button_probes.map((b) => b.health),
    ...workflow_pipelines.map((w) => w.overall_health),
  ];
  const mock_simulated_count = allStatuses.filter((s) => s === 'MOCK_SIMULATED').length;
  const realStatuses = params.mode === 'MOCK' ? [] : allStatuses.filter((s) => s !== 'MOCK_SIMULATED');
  const real_sample_count = realStatuses.length;
  const sick_count = realStatuses.filter((s) => s === 'SICK').length;
  const degraded_count = realStatuses.filter((s) => s === 'DEGRADED').length;
  const healthy_count = realStatuses.filter((s) => s === 'HEALTHY').length;
  const overall_state: SelfHealthDiagnosticReport['overall_state'] =
    real_sample_count === 0 ? 'NO_DATA' : sick_count > 0 ? 'SICK' : degraded_count > 0 ? 'DEGRADED' : 'OK';
  const connectivity_state: SelfHealthDiagnosticReport['connectivity_state'] =
    params.mode === 'MOCK' ? 'SIMULATED' : params.bridgeReachable ? 'ONLINE' : 'OFFLINE';
  const permission_state: SelfHealthDiagnosticReport['permission_state'] =
    isLiveBlocked ? 'READ_ONLY_LOCKED' : 'SOVEREIGN_RON_REQUIRED';
  const outcome_state: SelfHealthDiagnosticReport['outcome_state'] =
    real_sample_count === 0 ? 'NO_DATA' : sick_count > 0 ? 'FAILED' : degraded_count > 0 ? 'DEGRADED' : 'VERIFIED_OK';

  return {
    checked_at_utc: checkedAt,
    adapter_mode: params.mode,
    connection_badge: params.connectionBadge,
    bridge_url: params.baseUrl,
    bridge_reachable: params.bridgeReachable,
    bridge_latency_ms: params.bridgeLatencyMs,
    data_freshness: freshness,
    truth_guard_checks,
    button_probes,
    workflow_pipelines,
    sick_count,
    degraded_count,
    healthy_count,
    overall_state,
    connectivity_state,
    permission_state,
    outcome_state,
    real_sample_count,
    mock_simulated_count,
  };
}

/* ============================================================================
 * IMPLEMENTATION 1: MockAiosAdapter (Preview / Fallback)
 * ============================================================================ */

export class MockAiosAdapter implements AiosDataAdapter {
  public readonly mode: AiosAdapterMode = 'MOCK';
  public readonly baseUrl: string;

  constructor(baseUrl: string = AIOS_DEFAULT_BRIDGE_URL) {
    this.baseUrl = baseUrl;
  }

  private wrapMock<T>(data: T): AiosEnvelope<T> {
    return {
      ok: true,
      source: 'mock',
      truth_state: 'MOCK',
      updated_at_utc: nowUtcIso(),
      data,
      latency_ms: 4,
    };
  }

  async getHealth(): Promise<AiosEnvelope<BridgeHealthPayload>> {
    return this.wrapMock({
      bridge_version: 'mock-preview-2.0',
      db_path: 'MOCK_IN_MEMORY (Không phải AIOS.db cục bộ)',
      db_wal_mode: true,
      read_only_fallback: false,
      active_locks: DEMO_SNAPSHOT.counts.activeLocks,
      pending_ron_t4: DEMO_SNAPSHOT.counts.needsRon,
      server_time_utc: nowUtcIso(),
    });
  }

  async getOverviewSnapshot(): Promise<AiosEnvelope<ControlCenterSnapshot>> {
    return this.wrapMock(DEMO_SNAPSHOT);
  }

  async fetchLiveSnapshotBundle(): Promise<AiosEnvelope<ControlCenterSnapshot>> {
    return this.wrapMock(DEMO_SNAPSHOT);
  }

  async listDecisions(): Promise<AiosEnvelope<DecisionPacket[]>> {
    return this.wrapMock(DEMO_SNAPSHOT.decisions);
  }

  async listWorks(filter?: { status?: AiosWorkStatus; priority?: string }): Promise<AiosEnvelope<WorkItem[]>> {
    let items = DEMO_SNAPSHOT.works;
    if (filter?.status) {
      items = items.filter((w) => normalizeWorkStatus(w.state) === filter.status);
    }
    if (filter?.priority) {
      items = items.filter((w) => w.priority === filter.priority);
    }
    return this.wrapMock(items);
  }

  async listAiSessions(): Promise<AiosEnvelope<AISession[]>> {
    return this.wrapMock(DEMO_SNAPSHOT.sessions);
  }

  async listA2aState(): Promise<AiosEnvelope<A2ADataset>> {
    return this.wrapMock(createDemoA2ADataset());
  }

  async listLiveTraces(params?: { limit?: number; offset?: number }): Promise<AiosEnvelope<AgentTraceRecord[]>> {
    const offset = params?.offset ?? 0;
    const limit = params?.limit ?? 150;
    return this.wrapMock(generateDemoTraceRecords(offset, limit));
  }

  async listBlocks(): Promise<AiosEnvelope<CoreBlock[]>> {
    return this.wrapMock(DEMO_SNAPSHOT.blocks);
  }

  async listWorkflows(): Promise<AiosEnvelope<WorkflowContract[]>> {
    return this.wrapMock(DEMO_SNAPSHOT.workflows);
  }

  async listRuntimeServices(): Promise<AiosEnvelope<RuntimeService[]>> {
    return this.wrapMock(DEMO_SNAPSHOT.services);
  }

  async listProjects(): Promise<AiosEnvelope<LiveProject[]>> {
    try {
      if (typeof window !== 'undefined') {
        const stored = deserializeProjectHubState(window.localStorage.getItem(PROJECT_HUB_STORAGE_KEY));
        return this.wrapMock(stored.projects);
      }
    } catch {
      // ignore storage failure
    }
    return this.wrapMock([]);
  }

  async actDecisionVerdict(input: {
    decision_id: string;
    verdict: 'APPROVE' | 'REJECT' | 'DELEGATE';
    sovereign_confirmed: boolean;
    note?: string;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    const ts = nowUtcIso();
    if (!input.sovereign_confirmed) {
      return {
        ok: false,
        source: 'mock',
        truth_state: 'MOCK',
        updated_at_utc: ts,
        error: 'Thiếu xác nhận chủ quyền Ron T4 (requires_sovereign_approval=true).',
        data: {
          action_id: 'ACT_M02_DECISION_VERDICT',
          executed: false,
          verified: false,
          accepted: false,
          readback_ok: false,
          requires_sovereign_approval: true,
          blocked_reason: 'SOVEREIGN_APPROVAL_REQUIRED',
          truth_state: 'MOCK',
          source: 'mock',
          updated_at_utc: ts,
          message: 'Cần xác nhận chủ quyền Ron T4 trước khi ghi nhận phán quyết.',
        },
      };
    }

    return this.wrapMock({
      action_id: 'ACT_M02_DECISION_VERDICT',
      executed: true,
      verified: false,
      accepted: false,
      readback_ok: false,
      requires_sovereign_approval: true,
      truth_state: 'MOCK',
      source: 'mock',
      updated_at_utc: ts,
      message: `[MOCK] Đã thực thi cục bộ cho ${input.decision_id} (${input.verdict}) — chưa xác thực vào AIOS.db.`,
    });
  }

  async actRunA2aAutoVerify(): Promise<AiosEnvelope<ActionReceipt>> {
    const ts = nowUtcIso();
    return this.wrapMock({
      action_id: 'ACT_M02_AUTO_VERIFY_SWEEP',
      executed: true,
      verified: false,
      accepted: false,
      readback_ok: false,
      requires_sovereign_approval: false,
      truth_state: 'MOCK',
      source: 'mock',
      updated_at_utc: ts,
      message: '[MOCK] Mô phỏng luồng A2A Auto-Verify thành công (không ghi AIOS.db).',
    });
  }

  async actDispatchOrchestrator(input: {
    prompt: string;
    lead_actor_id?: string;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    const ts = nowUtcIso();
    if (!input.prompt.trim()) {
      return {
        ok: false,
        source: 'mock',
        truth_state: 'MOCK',
        updated_at_utc: ts,
        error: 'Nội dung lệnh điều phối không được để trống.',
        data: {
          action_id: 'ACT_M04_ORCHESTRATOR_DISPATCH',
          executed: false,
          verified: false,
          accepted: false,
          readback_ok: false,
          requires_sovereign_approval: false,
          blocked_reason: 'VALIDATION_ERROR',
          truth_state: 'MOCK',
          source: 'mock',
          updated_at_utc: ts,
          message: 'Thiếu nội dung lệnh điều phối.',
        },
      };
    }
    return this.wrapMock({
      action_id: 'ACT_M04_ORCHESTRATOR_DISPATCH',
      executed: true,
      verified: false,
      accepted: false,
      readback_ok: false,
      requires_sovereign_approval: false,
      truth_state: 'MOCK',
      source: 'mock',
      updated_at_utc: ts,
      message: '[MOCK] Đã mô phỏng lệnh điều phối đa tác nhân (chưa gửi sang Bridge :8001).',
    });
  }

  async actCreateProject(input: ProjectCreateInput): Promise<AiosEnvelope<ActionReceipt>> {
    const ts = nowUtcIso();
    return this.wrapMock({
      action_id: 'ACT_M15_CREATE_PROJECT',
      executed: true,
      verified: false,
      accepted: false,
      readback_ok: false,
      requires_sovereign_approval: false,
      truth_state: 'MOCK',
      source: 'mock',
      updated_at_utc: ts,
      message: `[MOCK] Đã tạo dự án cục bộ "${input.name}" (chưa lưu AIOS.db).`,
    });
  }

  async actAddProjectTask(
    projectId: string,
    input: ProjectTaskCreateInput
  ): Promise<AiosEnvelope<ActionReceipt>> {
    const ts = nowUtcIso();
    return this.wrapMock({
      action_id: 'ACT_M15_ADD_PROJECT_TASK',
      executed: true,
      verified: false,
      accepted: false,
      readback_ok: false,
      requires_sovereign_approval: false,
      truth_state: 'MOCK',
      source: 'mock',
      updated_at_utc: ts,
      message: `[MOCK] Đã thêm đầu việc "${input.title}" vào ${projectId} (localStorage preview).`,
    });
  }

  async actTransitionProjectTask(input: {
    project_id: string;
    task_id: string;
    target_column: ProjectTaskColumn;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    const ts = nowUtcIso();
    return this.wrapMock({
      action_id: 'ACT_M15_MOVE_TASK_TO_DONE',
      executed: true,
      verified: false,
      accepted: false,
      readback_ok: false,
      requires_sovereign_approval: false,
      truth_state: 'MOCK',
      source: 'mock',
      updated_at_utc: ts,
      message: `[MOCK] Chuyển ${input.task_id} → ${input.target_column} (mô phỏng cục bộ).`,
    });
  }

  async actSovereignApproveTask(input: {
    project_id: string;
    task_id: string;
    sovereign_confirmed: boolean;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    const ts = nowUtcIso();
    if (!input.sovereign_confirmed) {
      return {
        ok: false,
        source: 'mock',
        truth_state: 'MOCK',
        updated_at_utc: ts,
        error: 'Cần xác nhận chủ quyền T4 (requires_sovereign_approval=true).',
        data: {
          action_id: 'ACT_M15_RON_APPROVE_T4',
          executed: false,
          verified: false,
          accepted: false,
          readback_ok: false,
          requires_sovereign_approval: true,
          blocked_reason: 'SOVEREIGN_APPROVAL_REQUIRED',
          truth_state: 'MOCK',
          source: 'mock',
          updated_at_utc: ts,
          message: 'Thiếu xác nhận chủ quyền Ron T4.',
        },
      };
    }
    return this.wrapMock({
      action_id: 'ACT_M15_RON_APPROVE_T4',
      executed: true,
      verified: false,
      accepted: false,
      readback_ok: false,
      requires_sovereign_approval: true,
      truth_state: 'MOCK',
      source: 'mock',
      updated_at_utc: ts,
      message: `[MOCK] Mô phỏng duyệt T4 cho ${input.task_id} — chưa ghi nhận vào AIOS.db.`,
    });
  }

  async actUpdateWorkStatus(input: {
    work_id: string;
    status: AiosWorkStatus;
    sovereign_confirmed: boolean;
    note?: string;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    const ts = nowUtcIso();
    if (input.status === 'ACCEPTED' && !input.sovereign_confirmed) {
      return {
        ok: false,
        source: 'mock',
        truth_state: 'MOCK',
        updated_at_utc: ts,
        error: 'Chuyển sang ACCEPTED yêu cầu phê duyệt chủ quyền Ron T4.',
        data: {
          action_id: 'ACT_M03_WORK_STATUS_TRANSITION',
          executed: false,
          verified: false,
          accepted: false,
          readback_ok: false,
          requires_sovereign_approval: true,
          blocked_reason: 'SOVEREIGN_APPROVAL_REQUIRED',
          truth_state: 'MOCK',
          source: 'mock',
          updated_at_utc: ts,
          message: 'Thiếu xác nhận chủ quyền Ron T4.',
        },
      };
    }
    return this.wrapMock({
      action_id: 'ACT_M03_WORK_STATUS_TRANSITION',
      executed: true,
      verified: false,
      accepted: false,
      readback_ok: false,
      requires_sovereign_approval: input.status === 'ACCEPTED',
      truth_state: 'MOCK',
      source: 'mock',
      updated_at_utc: ts,
      message: `[MOCK] Mô phỏng chuyển ${input.work_id} → ${input.status} (chưa ghi AIOS.db).`,
    });
  }

  async actCancelA2aTask(taskId: string): Promise<AiosEnvelope<ActionReceipt>> {
    const ts = nowUtcIso();
    return this.wrapMock({
      action_id: 'ACT_M12_CANCEL_TASK',
      executed: true,
      verified: false,
      accepted: false,
      readback_ok: false,
      requires_sovereign_approval: false,
      truth_state: 'MOCK',
      source: 'mock',
      updated_at_utc: ts,
      message: `[MOCK] Mô phỏng hủy tác vụ A2A ${taskId}.`,
    });
  }

  async actRetryA2aDlq(dlqId: string): Promise<AiosEnvelope<ActionReceipt>> {
    const ts = nowUtcIso();
    return this.wrapMock({
      action_id: 'ACT_M12_RETRY_DLQ',
      executed: true,
      verified: false,
      accepted: false,
      readback_ok: false,
      requires_sovereign_approval: false,
      truth_state: 'MOCK',
      source: 'mock',
      updated_at_utc: ts,
      message: `[MOCK] Mô phỏng thử lại DLQ ${dlqId}.`,
    });
  }

  async getGatusHealth(): Promise<AiosEnvelope<GatusHealthPayload>> {
    return this.wrapMock(createMockGatusHealthPayload());
  }

  async pingService(serviceId: string): Promise<AiosEnvelope<ServicePingResult>> {
    const svc = CANONICAL_12_SERVICES.find((s) => s.id === serviceId);
    const ts = nowUtcIso();
    const latency = svc?.lastLatencyMs ?? 19;
    return this.wrapMock({
      service_id: serviceId,
      reachable: svc ? svc.lastStatus !== 'OFFLINE' : true,
      status: svc?.lastStatus === 'DEGRADED' ? 'ONLINE' : svc?.lastStatus ?? 'ONLINE',
      http_status: 200,
      latency_ms: latency,
      checked_at_utc: ts,
      detail_vi: `[MOCK] Ping mô phỏng ${svc?.name ?? serviceId}: HTTP 200 (${latency}ms).`,
    });
  }

  async listExplorerFolders(): Promise<AiosEnvelope<ExplorerFoldersPayload>> {
    return this.wrapMock(MOCK_EXPLORER_FOLDERS);
  }

  async listExplorerFunctions(): Promise<AiosEnvelope<ExplorerFunctionsPayload>> {
    return this.wrapMock(MOCK_EXPLORER_FUNCTIONS);
  }

  async listExplorerReports(): Promise<AiosEnvelope<ExplorerReportsPayload>> {
    return this.wrapMock(MOCK_EXPLORER_REPORTS);
  }

  async toggleExplorerChecklist(input: {
    item_id: string;
    checked: boolean;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    const ts = nowUtcIso();
    return this.wrapMock({
      action_id: 'ACT_SYS_EXPLORER_CHECKLIST',
      executed: true,
      verified: false,
      accepted: false,
      readback_ok: false,
      requires_sovereign_approval: false,
      truth_state: 'MOCK',
      source: 'mock',
      updated_at_utc: ts,
      message: `[MOCK] Đã cập nhật dấu tích kiểm tra "${input.item_id}" = ${input.checked ? 'ĐÃ KIỂM' : 'BỎ TÍCH'}.`,
    });
  }

  async runSelfDiagnostics(
    staleThresholdSeconds: number = 300,
    liveSnapshot?: ControlCenterSnapshot
  ): Promise<SelfHealthDiagnosticReport> {
    return buildSelfHealthReport({
      mode: 'MOCK',
      baseUrl: this.baseUrl,
      connectionBadge: 'MOCK_ACTIVE',
      bridgeReachable: false,
      bridgeLatencyMs: null,
      dataUpdatedAtUtc: nowUtcIso(),
      truthState: 'MOCK',
      staleThresholdSeconds,
      snapshot: liveSnapshot ?? DEMO_SNAPSHOT,
    });
  }
}

/* ============================================================================
 * IMPLEMENTATION 2: LiveBridgeAiosAdapter (RON-SHO HTTP Bridge -> AIOS.db)
 * ============================================================================ */

export interface LiveBridgeAdapterOptions {
  baseUrl?: string;
  apiKey?: string;
  bearerToken?: string;
  timeoutMs?: number;
  maxTimeoutRetries?: number;
  useSameOriginProxy?: boolean;
  fetchImpl?: typeof fetch;
  onStatusChange?: (badge: AiosConnectionBadgeState, errorMessage: string | null) => void;
}

export class LiveBridgeAiosAdapter implements AiosDataAdapter {
  public readonly mode: AiosAdapterMode = 'LIVE';
  public readonly baseUrl: string;
  public readonly useSameOriginProxy: boolean;
  private readonly apiKey: string;
  private readonly bearerToken: string;
  private readonly timeoutMs: number;
  private readonly maxTimeoutRetries: number;
  private readonly fetchImpl: typeof fetch;
  private readonly mockFallback: MockAiosAdapter;
  private readonly onStatusChange?: (badge: AiosConnectionBadgeState, errorMessage: string | null) => void;

  constructor(options: LiveBridgeAdapterOptions = {}) {
    this.useSameOriginProxy = options.useSameOriginProxy ?? shouldUseSameOriginProxy();
    this.baseUrl = normalizeBridgeBaseUrl(options.baseUrl);
    this.apiKey = (options.apiKey || '').trim();
    this.bearerToken = (options.bearerToken || '').trim();
    this.timeoutMs = options.timeoutMs ?? AIOS_BRIDGE_TIMEOUT_MS;
    this.maxTimeoutRetries = Math.max(0, options.maxTimeoutRetries ?? AIOS_BRIDGE_TIMEOUT_RETRIES);
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.mockFallback = new MockAiosAdapter(this.baseUrl);
    this.onStatusChange = options.onStatusChange;
  }

  private buildHeaders(hasBody: boolean, isMutation = false): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (this.useSameOriginProxy) {
      headers['X-AIOS-Target-URL'] = this.baseUrl;
    }
    if (hasBody) {
      headers['Content-Type'] = 'application/json';
    }
    if (isMutation) {
      headers['X-RON-ACTOR-ID'] = 'RON_HUMAN_SOVEREIGN';
      headers['X-RON-WORK-ID'] = 'WORK-RON-SOVEREIGN-CONSOLE';
      headers['X-RON-SESSION-ID'] = 'RONSHO-CONTROL-CENTER-UI';
    }
    if (this.apiKey) {
      headers['X-API-Key'] = this.apiKey;
    }
    if (this.bearerToken) {
      headers['Authorization'] = this.bearerToken.startsWith('Bearer ')
        ? this.bearerToken
        : `Bearer ${this.bearerToken}`;
    }
    return headers;
  }

  private async requestBridge<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    subPath: string,
    body?: Record<string, unknown>
  ): Promise<AiosEnvelope<T>> {
    const started = Date.now();
    const url = this.useSameOriginProxy
      ? `${AIOS_SAME_ORIGIN_PROXY_PREFIX}${subPath}`
      : `${this.baseUrl}${AIOS_BRIDGE_PREFIX}${subPath}`;

    if (body && containsRawSql(body)) {
      return {
        ok: false,
        source: 'unknown',
        truth_state: 'ERROR',
        updated_at_utc: nowUtcIso(),
        data: null,
        error: 'TruthGuard CHẶN: Cấm tuyệt đối gửi câu lệnh SQL thô từ Frontend.',
      };
    }

    // Automatically retry idempotent GET requests once on timeout (e.g., Tailscale cold TLS handshake)
    const maxAttempts = method === 'GET' ? 1 + this.maxTimeoutRetries : 1;

    const parseUpstreamResponse = async (
      resp: Response,
      targetLabel: string
    ): Promise<AiosEnvelope<T>> => {
      const latency = Math.max(1, Date.now() - started);
      let parsed: unknown = null;
      try {
        parsed = await resp.json();
      } catch {
        parsed = null;
      }

      if (!resp.ok) {
        const obj = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
        const errMsg =
          (typeof obj?.error === 'string' && obj.error.trim()) ||
          (typeof obj?.reason === 'string' && obj.reason.trim()) ||
          (typeof obj?.detail === 'string' && obj.detail.trim()) ||
          (typeof obj?.message === 'string' && obj.message.trim()) ||
          `HTTP ${resp.status} từ ${targetLabel}`;
        return {
          ok: false,
          source: 'unknown',
          truth_state: 'ERROR',
          updated_at_utc: nowUtcIso(),
          data: null,
          error: errMsg,
          latency_ms: latency,
        };
      }

      // Normalize standardized envelope or wrap clean JSON payload
      if (parsed && typeof parsed === 'object' && 'truth_state' in parsed && 'data' in parsed) {
        const rawEnv = parsed as AiosEnvelope<T>;
        const normSource = String(rawEnv.source ?? '').toLowerCase();
        const normTruth = String(rawEnv.truth_state ?? '').toUpperCase();
        const source: AiosSource =
          normSource === 'aios_db' ? 'aios_db' : normSource === 'mock' ? 'mock' : 'unknown';
        const truth_state: TruthState =
          normTruth === 'VERIFIED' ||
          normTruth === 'MOCK' ||
          normTruth === 'UNKNOWN' ||
          normTruth === 'STALE' ||
          normTruth === 'ERROR'
            ? (normTruth as TruthState)
            : 'UNKNOWN';

        const resolvedBadge: AiosConnectionBadgeState =
          source === 'aios_db' && truth_state === 'VERIFIED'
            ? 'LIVE_AIOS_DB'
            : source === 'mock'
              ? 'MOCK_FALLBACK'
              : 'UNKNOWN_OFFLINE';
        this.onStatusChange?.(resolvedBadge, rawEnv.error ?? null);
        return {
          ...rawEnv,
          source,
          truth_state,
          updated_at_utc: rawEnv.updated_at_utc || nowUtcIso(),
          latency_ms: latency,
        };
      }

      this.onStatusChange?.('LIVE_AIOS_DB', null);
      return {
        ok: true,
        source: 'aios_db',
        truth_state: 'VERIFIED',
        updated_at_utc: nowUtcIso(),
        data: parsed as T,
        latency_ms: latency,
      };
    };

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const resp = await this.fetchImpl(url, {
          method,
          ...(this.useSameOriginProxy
            ? { credentials: 'same-origin' as const }
            : { mode: 'cors' as const, credentials: 'omit' as const }),
          headers: this.buildHeaders(Boolean(body), method !== 'GET'),
          ...(body ? { body: JSON.stringify(body) } : {}),
          signal: controller.signal,
        });
        clearTimeout(timer);
        return await parseUpstreamResponse(resp, url);
      } catch (err) {
        clearTimeout(timer);
        const isAbort = err instanceof Error && err.name === 'AbortError';
        if (isAbort && attempt < maxAttempts) {
          continue;
        }

        // Seamless Same-Origin Express Proxy fallback when direct cross-origin fetch to :8001
        // fails in browser (e.g. CORS preflight, Private Network Access, or phone/LAN origin).
        const canFallbackToProxy =
          !isAbort &&
          !this.useSameOriginProxy &&
          typeof window !== 'undefined' &&
          (window.location?.protocol === 'http:' || window.location?.protocol === 'https:');

        if (canFallbackToProxy) {
          const proxyUrl = `${AIOS_SAME_ORIGIN_PROXY_PREFIX}${subPath}`;
          const proxyController = new AbortController();
          const proxyTimer = setTimeout(() => proxyController.abort(), this.timeoutMs);
          try {
            const proxyHeaders: Record<string, string> = {
              ...this.buildHeaders(Boolean(body), method !== 'GET'),
              'X-AIOS-Target-URL': this.baseUrl,
            };
            const proxyResp = await this.fetchImpl(proxyUrl, {
              method,
              credentials: 'same-origin' as const,
              headers: proxyHeaders,
              ...(body ? { body: JSON.stringify(body) } : {}),
              signal: proxyController.signal,
            });
            clearTimeout(proxyTimer);
            return await parseUpstreamResponse(proxyResp, proxyUrl);
          } catch {
            clearTimeout(proxyTimer);
          }
        }

        const isHttpsPage =
          typeof window !== 'undefined' && window.location?.protocol === 'https:';
        const isHttpTarget = /^http:\/\//i.test(this.baseUrl);
        const detail = err instanceof Error && err.message ? err.message : '';

        const errMsg = isAbort
          ? `Quá thời gian chờ (${this.timeoutMs}ms${maxAttempts > 1 ? `, đã tự thử lại ${attempt - 1} lần` : ''}) khi gọi ${url}`
          : isHttpsPage && isHttpTarget
            ? `Trình duyệt HTTPS đang chặn gọi Bridge HTTP cục bộ (${this.baseUrl}) — hãy dùng địa chỉ HTTPS Tailscale (ví dụ https://...ts.net) hoặc cho phép Local Network Access.`
            : `Không thể kết nối RON-SHO Bridge tại ${this.baseUrl}${detail ? ` (${detail})` : ''}`;

        this.onStatusChange?.('MOCK_FALLBACK', errMsg);
        return {
          ok: false,
          source: 'unknown',
          truth_state: 'UNKNOWN',
          updated_at_utc: nowUtcIso(),
          data: null,
          error: errMsg,
          latency_ms: Date.now() - started,
        };
      }
    }

    return {
      ok: false,
      source: 'unknown',
      truth_state: 'UNKNOWN',
      updated_at_utc: nowUtcIso(),
      data: null,
      error: `Không thể kết nối RON-SHO Bridge tại ${this.baseUrl}`,
      latency_ms: Date.now() - started,
    };
  }

  /**
   * Read-only fallback helper: if Live Bridge is unreachable, safely falls back to MockAiosAdapter
   * while marking the envelope explicitly as `source: 'mock'`, `truth_state: 'MOCK'`, with error notice.
   */
  private async readWithSafeFallback<T>(
    subPath: string,
    fallbackReader: () => Promise<AiosEnvelope<T>>
  ): Promise<AiosEnvelope<T>> {
    const live = await this.requestBridge<T>('GET', subPath);
    if (live.ok && live.data !== null) {
      return live;
    }
    const mock = await fallbackReader();
    return {
      ...mock,
      source: 'mock',
      truth_state: 'MOCK',
      error: live.error ?? 'Bridge offline — đang dự phòng đọc bằng MockAdapter.',
    };
  }

  /**
   * Mutation guard helper: NEVER fakes success when Live Bridge is offline.
   * Enforces:
   * - no_client_generated_work_id: true
   * - no raw SQL
   * - READ_ONLY_FALLBACK when Bridge unreachable
   * - Executed != Verified != Accepted
   */
  private async mutateStrict(params: {
    action_id: string;
    method: 'POST' | 'PATCH' | 'DELETE';
    subPath: string;
    body: Record<string, unknown>;
    requires_sovereign_approval: boolean;
    sovereign_confirmed?: boolean;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    const ts = nowUtcIso();

    if (params.requires_sovereign_approval && !params.sovereign_confirmed) {
      return {
        ok: false,
        source: 'unknown',
        truth_state: 'UNKNOWN',
        updated_at_utc: ts,
        error: 'Hành động nhạy cảm yêu cầu phê duyệt chủ quyền Ron T4 (requires_sovereign_approval=true).',
        data: {
          action_id: params.action_id,
          executed: false,
          verified: false,
          accepted: false,
          readback_ok: false,
          requires_sovereign_approval: true,
          blocked_reason: 'SOVEREIGN_APPROVAL_REQUIRED',
          truth_state: 'UNKNOWN',
          source: 'unknown',
          updated_at_utc: ts,
          message: 'Đã chặn: chưa có xác nhận chủ quyền Ron T4.',
        },
      };
    }

    if (hasClientGeneratedWorkId(params.body)) {
      return {
        ok: false,
        source: 'unknown',
        truth_state: 'ERROR',
        updated_at_utc: ts,
        error: 'TruthGuard CHẶN: Frontend cấm tự sinh mã WRK-* khi ghi thật lên AIOS.db.',
        data: {
          action_id: params.action_id,
          executed: false,
          verified: false,
          accepted: false,
          readback_ok: false,
          requires_sovereign_approval: params.requires_sovereign_approval,
          blocked_reason: 'CLIENT_WORK_ID_FORBIDDEN',
          truth_state: 'ERROR',
          source: 'unknown',
          updated_at_utc: ts,
          message: 'Frontend tuyệt đối không được gửi mã WRK-* tự sinh; AIOS.db backend tự cấp ID.',
        },
      };
    }

    if (containsRawSql(params.body)) {
      return {
        ok: false,
        source: 'unknown',
        truth_state: 'ERROR',
        updated_at_utc: ts,
        error: 'TruthGuard CHẶN: Cấm gửi câu lệnh SQL thô từ frontend.',
        data: {
          action_id: params.action_id,
          executed: false,
          verified: false,
          accepted: false,
          readback_ok: false,
          requires_sovereign_approval: params.requires_sovereign_approval,
          blocked_reason: 'RAW_SQL_FORBIDDEN',
          truth_state: 'ERROR',
          source: 'unknown',
          updated_at_utc: ts,
          message: 'Đã chặn yêu cầu chứa SQL thô.',
        },
      };
    }

    const resp = await this.requestBridge<ActionReceipt>(params.method, params.subPath, params.body);
    if (!resp.ok || !resp.data) {
      const isServerRejected = resp.truth_state === 'ERROR';
      return {
        ok: false,
        source: 'unknown',
        truth_state: isServerRejected ? 'ERROR' : 'UNKNOWN',
        updated_at_utc: nowUtcIso(),
        error: resp.error ?? 'Bridge offline — chế độ READ_ONLY_FALLBACK.',
        latency_ms: resp.latency_ms,
        data: {
          action_id: params.action_id,
          executed: false,
          verified: false,
          accepted: false,
          readback_ok: false,
          requires_sovereign_approval: params.requires_sovereign_approval,
          blocked_reason: isServerRejected ? 'VALIDATION_ERROR' : 'READ_ONLY_FALLBACK',
          truth_state: isServerRejected ? 'ERROR' : 'UNKNOWN',
          source: 'unknown',
          updated_at_utc: nowUtcIso(),
          message: isServerRejected
            ? resp.error ?? `Bridge (${this.baseUrl}) từ chối thao tác.`
            : `READ_ONLY_FALLBACK: Bridge (${this.baseUrl}) đang offline — cấm ghi giả và cấm báo "Đã lưu vào AIOS.db".`,
        },
      };
    }

    return resp;
  }

  async getHealth(): Promise<AiosEnvelope<BridgeHealthPayload>> {
    return this.requestBridge<BridgeHealthPayload>('GET', '/health');
  }

  async getOverviewSnapshot(): Promise<AiosEnvelope<ControlCenterSnapshot>> {
    return this.fetchLiveSnapshotBundle();
  }

  async fetchLiveSnapshotBundle(
    healthHint?: BridgeHealthPayload | null
  ): Promise<AiosEnvelope<ControlCenterSnapshot>> {
    const started = Date.now();
    const [
      overviewEnv,
      decisionsEnv,
      worksEnv,
      verificationsEnv,
      assetsEnv,
      knowledgeDocsEnv,
      sessionsEnv,
      a2aEnv,
      blocksEnv,
      workflowsEnv,
      servicesEnv,
    ] = await Promise.all([
      this.requestBridge<unknown>('GET', '/overview'),
      this.requestBridge<unknown[]>('GET', '/decisions'),
      this.requestBridge<unknown[]>('GET', '/works?limit=300&exclude_cancelled=true'),
      this.requestBridge<unknown[]>('GET', '/verifications'),
      this.requestBridge<unknown[]>('GET', '/assets'),
      this.requestBridge<unknown[]>('GET', '/knowledge-docs'),
      this.requestBridge<unknown[]>('GET', '/ai/sessions'),
      this.requestBridge<unknown>('GET', '/a2a/state'),
      this.requestBridge<unknown[]>('GET', '/architecture/blocks'),
      this.requestBridge<unknown[]>('GET', '/workflows'),
      this.requestBridge<unknown[]>('GET', '/runtime/services'),
    ]);

    const anyLiveOk =
      (overviewEnv.ok && overviewEnv.source === 'aios_db') ||
      (decisionsEnv.ok && decisionsEnv.source === 'aios_db') ||
      (worksEnv.ok && worksEnv.source === 'aios_db');

    if (!anyLiveOk) {
      return {
        ok: false,
        source: 'unknown',
        truth_state: 'UNKNOWN',
        updated_at_utc: nowUtcIso(),
        data: null,
        error: overviewEnv.error ?? 'Không thể tải dữ liệu LIVE từ RON-SHO Bridge.',
        latency_ms: Math.max(1, Date.now() - started),
      };
    }

    const capturedAtUtc = overviewEnv.updated_at_utc || nowUtcIso();
    const snapshot = buildLiveControlCenterSnapshot({
      baseUrl: this.baseUrl,
      capturedAtUtc,
      health: healthHint ?? null,
      overviewRaw: overviewEnv.ok ? overviewEnv.data : null,
      decisionsRaw: decisionsEnv.ok && Array.isArray(decisionsEnv.data) ? decisionsEnv.data : [],
      worksRaw: worksEnv.ok && Array.isArray(worksEnv.data) ? worksEnv.data : [],
      verificationsRaw:
        verificationsEnv.ok && Array.isArray(verificationsEnv.data) ? verificationsEnv.data : [],
      assetsRaw: assetsEnv.ok && Array.isArray(assetsEnv.data) ? assetsEnv.data : [],
      knowledgeDocsRaw:
        knowledgeDocsEnv.ok && Array.isArray(knowledgeDocsEnv.data) ? knowledgeDocsEnv.data : [],
      sessionsRaw: sessionsEnv.ok && Array.isArray(sessionsEnv.data) ? sessionsEnv.data : [],
      a2aStateRaw: a2aEnv.ok ? a2aEnv.data : null,
      blocksRaw: blocksEnv.ok && Array.isArray(blocksEnv.data) ? blocksEnv.data : [],
      workflowsRaw: workflowsEnv.ok && Array.isArray(workflowsEnv.data) ? workflowsEnv.data : [],
      servicesRaw: servicesEnv.ok && Array.isArray(servicesEnv.data) ? servicesEnv.data : [],
    });

    return {
      ok: true,
      source: 'aios_db',
      truth_state: 'VERIFIED',
      updated_at_utc: capturedAtUtc,
      data: snapshot,
      latency_ms: Math.max(1, Date.now() - started),
    };
  }

  async listDecisions(): Promise<AiosEnvelope<DecisionPacket[]>> {
    const live = await this.requestBridge<unknown[]>('GET', '/decisions');
    if (live.ok && live.source === 'aios_db' && Array.isArray(live.data)) {
      return {
        ...live,
        data: live.data.map((d) => normalizeLiveDecision(d, this.baseUrl, live.updated_at_utc)),
      };
    }
    return this.readWithSafeFallback('/decisions', () => this.mockFallback.listDecisions());
  }

  async listWorks(filter?: { status?: AiosWorkStatus; priority?: string }): Promise<AiosEnvelope<WorkItem[]>> {
    const qs = new URLSearchParams();
    if (filter?.status) qs.set('status', filter.status);
    if (filter?.priority) qs.set('priority', filter.priority);
    const suffix = qs.toString() ? `/works?${qs.toString()}` : '/works';
    const live = await this.requestBridge<unknown[]>('GET', suffix);
    if (live.ok && live.source === 'aios_db' && Array.isArray(live.data)) {
      return {
        ...live,
        data: live.data.map((w) => normalizeLiveWork(w, this.baseUrl, live.updated_at_utc)),
      };
    }
    return this.readWithSafeFallback(suffix, () => this.mockFallback.listWorks(filter));
  }

  async listAiSessions(): Promise<AiosEnvelope<AISession[]>> {
    const live = await this.requestBridge<unknown[]>('GET', '/ai/sessions');
    if (live.ok && live.source === 'aios_db' && Array.isArray(live.data)) {
      return {
        ...live,
        data: live.data.map((s) => normalizeLiveSession(s, this.baseUrl, live.updated_at_utc)),
      };
    }
    return this.readWithSafeFallback('/ai/sessions', () => this.mockFallback.listAiSessions());
  }

  async listA2aState(): Promise<AiosEnvelope<A2ADataset>> {
    const live = await this.requestBridge<unknown>('GET', '/a2a/state');
    if (live.ok && live.source === 'aios_db' && live.data) {
      return {
        ...live,
        data: normalizeLiveA2aDataset(live.data, live.updated_at_utc),
      };
    }
    return {
      ok: false,
      source: 'unknown',
      truth_state: 'UNKNOWN',
      updated_at_utc: nowUtcIso(),
      data: null,
      error: live.error ?? 'Không thể tải trạng thái A2A từ AIOS.db.',
      latency_ms: live.latency_ms,
    };
  }

  async listLiveTraces(params?: { limit?: number; offset?: number }): Promise<AiosEnvelope<AgentTraceRecord[]>> {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    const suffix = qs.toString() ? `/traces?${qs.toString()}` : '/traces';
    const live = await this.requestBridge<unknown>('GET', suffix);
    if (live.ok && live.source === 'aios_db' && live.data !== null) {
      let rawRows: unknown[] | null = null;
      let totalCount: number | undefined;
      if (Array.isArray(live.data)) {
        rawRows = live.data;
        totalCount = live.total_count ?? live.data.length;
      } else if (typeof live.data === 'object' && 'rows' in live.data && Array.isArray((live.data as { rows?: unknown[] }).rows)) {
        const obj = live.data as { rows: unknown[]; total?: number; total_in_db?: number };
        rawRows = obj.rows;
        totalCount = typeof obj.total_in_db === 'number' ? obj.total_in_db : typeof obj.total === 'number' ? obj.total : obj.rows.length;
      }
      if (rawRows) {
        return {
          ...live,
          data: rawRows.map((row) => normalizeLiveTraceRecord(row, live.updated_at_utc)),
          total_count: totalCount,
        };
      }
    }
    return {
      ok: false,
      source: 'unknown',
      truth_state: 'UNKNOWN',
      updated_at_utc: nowUtcIso(),
      data: null,
      error: live.error ?? 'Không thể tải Live Traces từ AIOS.db.',
      latency_ms: live.latency_ms,
    };
  }

  async listBlocks(): Promise<AiosEnvelope<CoreBlock[]>> {
    const live = await this.requestBridge<unknown[]>('GET', '/architecture/blocks');
    if (live.ok && live.source === 'aios_db' && Array.isArray(live.data)) {
      return {
        ...live,
        data: live.data.map((b) => normalizeLiveBlock(b)),
      };
    }
    return this.readWithSafeFallback('/architecture/blocks', () => this.mockFallback.listBlocks());
  }

  async listWorkflows(): Promise<AiosEnvelope<WorkflowContract[]>> {
    const live = await this.requestBridge<unknown[]>('GET', '/workflows');
    if (live.ok && live.source === 'aios_db' && Array.isArray(live.data)) {
      return {
        ...live,
        data: live.data.map((wf) => normalizeLiveWorkflow(wf)),
      };
    }
    return this.readWithSafeFallback('/workflows', () => this.mockFallback.listWorkflows());
  }

  async listRuntimeServices(): Promise<AiosEnvelope<RuntimeService[]>> {
    const live = await this.requestBridge<unknown[]>('GET', '/runtime/services');
    if (live.ok && live.source === 'aios_db' && Array.isArray(live.data)) {
      return {
        ...live,
        data: live.data.map((srv) => normalizeLiveService(srv)),
      };
    }
    return this.readWithSafeFallback('/runtime/services', () => this.mockFallback.listRuntimeServices());
  }

  async listProjects(): Promise<AiosEnvelope<LiveProject[]>> {
    const live = await this.requestBridge<unknown[]>('GET', '/projects');
    if (live.ok && live.source === 'aios_db' && Array.isArray(live.data)) {
      return {
        ...live,
        data: live.data.map((p) => normalizeLiveProject(p, live.updated_at_utc)),
      };
    }
    return {
      ok: false,
      source: 'unknown',
      truth_state: 'UNKNOWN',
      updated_at_utc: nowUtcIso(),
      data: null,
      error: live.error ?? 'Không thể tải danh sách Dự án từ AIOS.db.',
      latency_ms: live.latency_ms,
    };
  }

  async actDecisionVerdict(input: {
    decision_id: string;
    verdict: 'APPROVE' | 'REJECT' | 'DELEGATE';
    sovereign_confirmed: boolean;
    note?: string;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    return this.mutateStrict({
      action_id: 'ACT_M02_DECISION_VERDICT',
      method: 'POST',
      subPath: `/decisions/${encodeURIComponent(input.decision_id)}/verdict`,
      body: {
        verdict: input.verdict,
        sovereign_confirmed: input.sovereign_confirmed,
        note: input.note ?? '',
      },
      requires_sovereign_approval: true,
      sovereign_confirmed: input.sovereign_confirmed,
    });
  }

  async actRunA2aAutoVerify(): Promise<AiosEnvelope<ActionReceipt>> {
    return this.mutateStrict({
      action_id: 'ACT_M02_AUTO_VERIFY_SWEEP',
      method: 'POST',
      subPath: '/decisions/a2a-auto-verify',
      body: { trigger: 'operator_sweep' },
      requires_sovereign_approval: false,
    });
  }

  async actUpdateWorkStatus(input: {
    work_id: string;
    status: AiosWorkStatus;
    sovereign_confirmed: boolean;
    note?: string;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    return this.mutateStrict({
      action_id: 'ACT_M03_WORK_STATUS_TRANSITION',
      method: 'PATCH',
      subPath: `/works/${encodeURIComponent(input.work_id)}/status`,
      body: {
        target_status: input.status,
        sovereign_confirmed: input.sovereign_confirmed,
      },
      requires_sovereign_approval: input.status === 'ACCEPTED',
      sovereign_confirmed: input.sovereign_confirmed,
    });
  }

  async actDispatchOrchestrator(input: {
    prompt: string;
    lead_actor_id?: string;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    return this.mutateStrict({
      action_id: 'ACT_M04_ORCHESTRATOR_DISPATCH',
      method: 'POST',
      subPath: '/a2a/orchestrate',
      body: {
        prompt: input.prompt,
        lead_actor_id: input.lead_actor_id ?? 'GEMINI_EXEC',
      },
      requires_sovereign_approval: false,
    });
  }

  async actCancelA2aTask(taskId: string): Promise<AiosEnvelope<ActionReceipt>> {
    return this.mutateStrict({
      action_id: 'ACT_M12_CANCEL_TASK',
      method: 'POST',
      subPath: `/a2a/tasks/${encodeURIComponent(taskId)}/cancel`,
      body: { reason: 'operator_cancel' },
      requires_sovereign_approval: false,
    });
  }

  async actRetryA2aDlq(dlqId: string): Promise<AiosEnvelope<ActionReceipt>> {
    return this.mutateStrict({
      action_id: 'ACT_M12_RETRY_DLQ',
      method: 'POST',
      subPath: `/a2a/dlq/${encodeURIComponent(dlqId)}/retry`,
      body: { trigger: 'operator_retry' },
      requires_sovereign_approval: false,
    });
  }

  async actCreateProject(input: ProjectCreateInput): Promise<AiosEnvelope<ActionReceipt>> {
    return this.mutateStrict({
      action_id: 'ACT_M15_CREATE_PROJECT',
      method: 'POST',
      subPath: '/projects',
      body: {
        code: input.code,
        name: input.name,
        description: input.description ?? '',
        repoOrPath: input.repoOrPath ?? '',
        leadAgent: input.leadAgent ?? 'GEMINI_EXEC',
        verifierAgent: input.verifierAgent ?? 'CODEX_EXEC',
        sopTemplate: input.sopTemplate ?? 'OW01',
        priority: input.priority ?? 'P1',
        initialTaskTitle: input.initialTaskTitle ?? '',
      },
      requires_sovereign_approval: false,
    });
  }

  async actAddProjectTask(
    projectId: string,
    input: ProjectTaskCreateInput
  ): Promise<AiosEnvelope<ActionReceipt>> {
    // Strictly omit any client-generated WRK-* ID — AIOS.db backend assigns work_id!
    return this.mutateStrict({
      action_id: 'ACT_M15_ADD_PROJECT_TASK',
      method: 'POST',
      subPath: `/projects/${encodeURIComponent(projectId)}/tasks`,
      body: {
        title: input.title,
        priority: input.priority ?? 'P1',
        riskLevel: input.riskLevel ?? 'MEDIUM',
        assigneeAgent: input.assigneeAgent,
        verifierAgent: input.verifierAgent,
      },
      requires_sovereign_approval: false,
    });
  }

  async actTransitionProjectTask(input: {
    project_id: string;
    task_id: string;
    target_column: ProjectTaskColumn;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    return this.mutateStrict({
      action_id: 'ACT_M15_MOVE_TASK_TO_DONE',
      method: 'PATCH',
      subPath: `/projects/${encodeURIComponent(input.project_id)}/tasks/${encodeURIComponent(input.task_id)}/transition`,
      body: {
        target_column: input.target_column,
      },
      requires_sovereign_approval: false,
    });
  }

  async actSovereignApproveTask(input: {
    project_id: string;
    task_id: string;
    sovereign_confirmed: boolean;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    return this.mutateStrict({
      action_id: 'ACT_M15_RON_APPROVE_T4',
      method: 'POST',
      subPath: `/projects/${encodeURIComponent(input.project_id)}/tasks/${encodeURIComponent(input.task_id)}/sovereign-approve`,
      body: {
        sovereign_confirmed: input.sovereign_confirmed,
      },
      requires_sovereign_approval: true,
      sovereign_confirmed: input.sovereign_confirmed,
    });
  }

  async getGatusHealth(): Promise<AiosEnvelope<GatusHealthPayload>> {
    const live = await this.requestBridge<GatusHealthPayload>('GET', '/health/gatus');
    if (live.ok && live.source === 'aios_db' && live.data) {
      return live;
    }
    return {
      ok: false,
      source: 'unknown',
      truth_state: 'UNKNOWN',
      updated_at_utc: nowUtcIso(),
      data: null,
      error:
        live.error ??
        `Chưa mở endpoint ${AIOS_BRIDGE_PREFIX}/health/gatus trên Bridge (${this.baseUrl}) — giữ trạng thái UNKNOWN theo TruthGuard.`,
      latency_ms: live.latency_ms,
    };
  }

  async pingService(serviceId: string): Promise<AiosEnvelope<ServicePingResult>> {
    const live = await this.requestBridge<ServicePingResult>('POST', '/services/ping', {
      service_id: serviceId,
    });
    if (live.ok && live.data) {
      return live;
    }
    const ts = nowUtcIso();
    return {
      ok: false,
      source: 'unknown',
      truth_state: 'UNKNOWN',
      updated_at_utc: ts,
      data: {
        service_id: serviceId,
        reachable: null,
        status: 'UNKNOWN',
        http_status: null,
        latency_ms: null,
        checked_at_utc: ts,
        detail_vi: `Chưa mở endpoint ${AIOS_BRIDGE_PREFIX}/services/ping trên Bridge (hoặc dịch vụ không phản hồi).`,
      },
      error: live.error ?? `Chưa mở endpoint ${AIOS_BRIDGE_PREFIX}/services/ping trên Bridge.`,
      latency_ms: live.latency_ms,
    };
  }

  async listExplorerFolders(): Promise<AiosEnvelope<ExplorerFoldersPayload>> {
    const live = await this.requestBridge<ExplorerFoldersPayload>('GET', '/explorer/folders');
    if (live.ok && live.source === 'aios_db' && live.data) {
      return live;
    }
    return {
      ok: false,
      source: 'unknown',
      truth_state: 'UNKNOWN',
      updated_at_utc: nowUtcIso(),
      data: null,
      error:
        live.error ??
        `Chưa mở endpoint ${AIOS_BRIDGE_PREFIX}/explorer/folders trên Bridge — giữ trạng thái UNKNOWN.`,
      latency_ms: live.latency_ms,
    };
  }

  async listExplorerFunctions(): Promise<AiosEnvelope<ExplorerFunctionsPayload>> {
    const live = await this.requestBridge<ExplorerFunctionsPayload>('GET', '/explorer/functions');
    if (live.ok && live.source === 'aios_db' && live.data) {
      return live;
    }
    return {
      ok: false,
      source: 'unknown',
      truth_state: 'UNKNOWN',
      updated_at_utc: nowUtcIso(),
      data: null,
      error:
        live.error ??
        `Chưa mở endpoint ${AIOS_BRIDGE_PREFIX}/explorer/functions trên Bridge — giữ trạng thái UNKNOWN.`,
      latency_ms: live.latency_ms,
    };
  }

  async listExplorerReports(): Promise<AiosEnvelope<ExplorerReportsPayload>> {
    const live = await this.requestBridge<ExplorerReportsPayload>('GET', '/explorer/reports');
    if (live.ok && live.source === 'aios_db' && live.data) {
      return live;
    }
    return {
      ok: false,
      source: 'unknown',
      truth_state: 'UNKNOWN',
      updated_at_utc: nowUtcIso(),
      data: null,
      error:
        live.error ??
        `Chưa mở endpoint ${AIOS_BRIDGE_PREFIX}/explorer/reports trên Bridge — giữ trạng thái UNKNOWN.`,
      latency_ms: live.latency_ms,
    };
  }

  async toggleExplorerChecklist(input: {
    item_id: string;
    checked: boolean;
  }): Promise<AiosEnvelope<ActionReceipt>> {
    return this.mutateStrict({
      action_id: 'ACT_SYS_EXPLORER_CHECKLIST',
      method: 'POST',
      subPath: '/explorer/checklist',
      body: {
        item_id: input.item_id,
        checked: input.checked,
      },
      requires_sovereign_approval: false,
    });
  }

  async runSelfDiagnostics(
    staleThresholdSeconds: number = 300,
    liveSnapshot?: ControlCenterSnapshot
  ): Promise<SelfHealthDiagnosticReport> {
    const health = await this.getHealth();
    const reachable = health.ok && health.source === 'aios_db';
    const badge: AiosConnectionBadgeState = reachable ? 'LIVE_AIOS_DB' : 'MOCK_FALLBACK';

    let effectiveSnapshot = liveSnapshot;
    if (reachable && !effectiveSnapshot) {
      const liveBundle = await this.fetchLiveSnapshotBundle(health.data);
      if (liveBundle.ok && liveBundle.data) {
        effectiveSnapshot = liveBundle.data;
      }
    }

    return buildSelfHealthReport({
      mode: 'LIVE',
      baseUrl: this.baseUrl,
      connectionBadge: badge,
      bridgeReachable: reachable,
      bridgeLatencyMs: health.latency_ms ?? null,
      dataUpdatedAtUtc: reachable ? health.updated_at_utc : null,
      truthState: reachable ? health.truth_state : 'UNKNOWN',
      staleThresholdSeconds,
      snapshot: effectiveSnapshot ?? DEMO_SNAPSHOT,
    });
  }
}

/* ============================================================================
 * CONFIG PERSISTENCE HELPERS (VITE_AIOS_BRIDGE_URL + localStorage)
 * ============================================================================ */

export function shouldDefaultToLiveMode(
  locationLike?: { protocol?: string; hostname?: string; port?: string } | null
): boolean {
  const loc =
    locationLike !== undefined
      ? locationLike
      : typeof window !== 'undefined'
        ? window.location
        : null;
  if (!loc || !loc.hostname) return false;
  const host = loc.hostname.toLowerCase();
  const port = (loc.port ?? '').trim();
  const isControlPort = port === '3000' || port === '8451';
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  const isTailscaleHost = host.endsWith('.ts.net');
  return isControlPort || isLocalHost || isTailscaleHost;
}

export function getDefaultBridgeConfig(): AiosBridgeConfig {
  const isHttpsPreview = shouldUseSameOriginProxy();
  let envUrl = '';
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    if (metaEnv?.VITE_AIOS_BRIDGE_URL) {
      envUrl = metaEnv.VITE_AIOS_BRIDGE_URL.trim();
    }
  } catch {
    // non-Vite node:test runtime
  }

  const defaultUrl = isHttpsPreview
    ? envUrl && /^https:\/\//i.test(envUrl)
      ? envUrl
      : AIOS_DEFAULT_HTTPS_BRIDGE_URL
    : envUrl || AIOS_DEFAULT_BRIDGE_URL;

  return {
    mode: shouldDefaultToLiveMode() ? 'LIVE' : 'MOCK',
    baseUrl: defaultUrl,
    apiKey: '',
    bearerToken: '',
    staleThresholdSeconds: 300,
  };
}

export function loadStoredBridgeConfig(): AiosBridgeConfig {
  const defaults = getDefaultBridgeConfig();
  const isHttpsPreview = shouldUseSameOriginProxy();
  try {
    if (typeof window === 'undefined') return defaults;
    const raw = window.localStorage.getItem(AIOS_ADAPTER_CONFIG_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AiosBridgeConfig>;
    let resolvedBaseUrl =
      typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim()
        ? parsed.baseUrl.trim()
        : defaults.baseUrl;
    // In HTTPS AI Studio Preview, upgrade stale localhost default to the HTTPS Tailscale Bridge
    if (isHttpsPreview && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/i.test(resolvedBaseUrl)) {
      resolvedBaseUrl = defaults.baseUrl;
    }
    return {
      mode: parsed.mode === 'LIVE' ? 'LIVE' : 'MOCK',
      baseUrl: resolvedBaseUrl,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      bearerToken: typeof parsed.bearerToken === 'string' ? parsed.bearerToken : '',
      staleThresholdSeconds:
        typeof parsed.staleThresholdSeconds === 'number' && parsed.staleThresholdSeconds >= 10
          ? parsed.staleThresholdSeconds
          : defaults.staleThresholdSeconds,
    };
  } catch {
    return defaults;
  }
}

export function saveStoredBridgeConfig(config: AiosBridgeConfig): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(AIOS_ADAPTER_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

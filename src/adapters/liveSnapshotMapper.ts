/**
 * Pure TruthGuard Normalizers & Live Snapshot Assembler for RON-SHO Bridge v3.0-adapter-v2.
 * -----------------------------------------------------------------------------------------
 * Converts real JSON payloads returned by `/api/v2/aios-adapter/*` (via direct call or
 * same-origin `/api/aios-proxy/*`) into complete, type-safe UI models WITHOUT EVER
 * backfilling missing fields with stale DEMO_SNAPSHOT fixture issues (DEC-001..009,
 * GAP01..05, 170 demo works, or localStorage sample projects).
 */

import type {
  AISession,
  BlockHashComparison,
  CanonicalWorkState,
  ControlCenterCounts,
  ControlCenterSnapshot,
  CoreBlock,
  DecisionPacket,
  EvidenceLevel,
  FileLockRecord,
  HubAsset,
  KnowledgeDoc,
  RuntimeIncident,
  RuntimeService,
  VerificationItem,
  WorkItem,
  WorkflowContract,
} from '../types/controlCenter';
import type {
  A2AAgentCard,
  A2ADataset,
  A2ALiveLock,
  A2AProviderFamily,
} from '../types/a2a';
import type {
  AgentTraceRecord,
  TraceActionKind,
  TraceConcreteAiSource,
  TraceEnvKind,
  TracePermission,
  TraceStatus,
} from '../types/agentLiveTrace';
import type {
  LiveProject,
  ProjectA2AVerdict,
  ProjectPriority,
  ProjectRiskLevel,
  ProjectTask,
  ProjectTaskColumn,
} from '../data/projectHub';
import type { BridgeHealthPayload } from './aiosAdapter';

type UnknownRecord = Record<string, unknown>;

function asRec(val: unknown): UnknownRecord {
  return val && typeof val === 'object' && !Array.isArray(val) ? (val as UnknownRecord) : {};
}

function asStr(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return fallback;
}

function asNum(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

function asNullableNum(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function asBool(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  if (val === 1 || val === '1' || val === 'true') return true;
  if (val === 0 || val === '0' || val === 'false') return false;
  return fallback;
}

function normalizePriority(raw: unknown): 'P0' | 'P1' | 'P2' {
  const s = asStr(raw).toUpperCase();
  if (s === 'P0' || s === 'CRITICAL' || s === 'HIGH' || s === 'URGENT') return 'P0';
  if (s === 'P2' || s === 'LOW') return 'P2';
  return 'P1';
}

function normalizeEvidenceLevel(raw: unknown): EvidenceLevel {
  const s = asStr(raw).toUpperCase();
  if (s === 'E0' || s === 'E1' || s === 'E2' || s === 'E3' || s === 'E4' || s === 'E5') {
    return s;
  }
  return 'E1';
}

function mapCanonicalWorkState(raw: unknown): CanonicalWorkState {
  const s = asStr(raw).toUpperCase().replace(/[\s-]+/g, '_');
  if (s === 'ACCEPTED' || s === 'RON_ACCEPTED') return 'ACCEPTED';
  if (s === 'VERIFIED' || s === 'AUTO_VERIFIED') return 'VERIFIED';
  if (s === 'DONE' || s === 'COMPLETED') return 'DONE';
  return 'HOLD_PENDING';
}

function mapDecisionGroup(raw: unknown): DecisionPacket['group'] {
  const s = asStr(raw).toUpperCase();
  if (s === 'P0_GOVERNANCE_CONFLICT') return 'P0_GOVERNANCE_CONFLICT';
  if (s === 'SOVEREIGN_ACCEPTANCE') return 'SOVEREIGN_ACCEPTANCE';
  return 'OPERATIONAL_ESCALATION';
}

function mapPlatform(raw: unknown): AISession['platform'] {
  const s = asStr(raw).toUpperCase();
  if (s.includes('WEB') || s.includes('BROWSER')) return 'WEB';
  if (s.includes('CLI') || s.includes('KILO') || s.includes('CODEX')) return 'CLI';
  if (s.includes('DAEMON') || s.includes('BRIDGE') || s.includes('SERVICE')) return 'DAEMON';
  return 'APP';
}

function mapSessionStatus(raw: unknown): AISession['status'] {
  const s = asStr(raw).toUpperCase();
  if (s === 'ONLINE' || s === 'ACTIVE' || s === 'RUNNING') return 'ONLINE';
  if (s === 'IDLE' || s === 'PAUSED') return 'IDLE';
  if (s === 'DEGRADED' || s === 'ERROR' || s === 'OFFLINE') return 'DEGRADED';
  return 'UNKNOWN';
}

function mapBlockComparison(raw: unknown): BlockHashComparison {
  const s = asStr(raw).toUpperCase();
  if (s === 'MATCH_PREFIX' || s === 'MATCH') return 'MATCH_PREFIX';
  if (s === 'DRIFT' || s === 'MISMATCH') return 'DRIFT';
  return 'NO_EXPLICIT_PREFIX_FOUND';
}

function mapServiceSemanticStatus(raw: unknown): RuntimeService['semanticStatus'] {
  const s = asStr(raw).toUpperCase();
  if (s === 'ONLINE' || s === 'ONLINE_HEALTHY' || s === 'HEALTHY') return 'ONLINE';
  if (s === 'DEGRADED' || s === 'WARN') return 'DEGRADED';
  if (s === 'ERROR_404' || s === 'ERROR' || s === 'DOWN') return 'ERROR_404';
  if (s === 'SANDBOX_READ_ONLY') return 'SANDBOX_READ_ONLY';
  return 'NOT_OBSERVED';
}

function mapProviderFamily(modelFamily: string, actorId: string): A2AProviderFamily {
  const hay = `${modelFamily} ${actorId}`.toUpperCase();
  if (hay.includes('GEMINI') || hay.includes('ANTIGRAVITY') || hay.includes('GOOGLE')) return 'Google';
  if (hay.includes('GPT') || hay.includes('CODEX') || hay.includes('OPENAI') || hay.includes('CHATGPT')) {
    return 'OpenAI';
  }
  return 'Multi';
}

function mapTraceAiSource(rawSource: unknown, rawActor: unknown): TraceConcreteAiSource {
  const hay = `${asStr(rawSource)} ${asStr(rawActor)}`.toUpperCase();
  if (hay.includes('ANTIGRAVITY') || hay.includes('AGY')) return 'ANTIGRAVITY';
  if (hay.includes('CODEX')) return 'CODEX';
  if (hay.includes('GEMINI')) return 'GEMINI';
  if (hay.includes('CLAUDE')) return 'CLAUDE';
  if (hay.includes('KILO')) return 'KILO';
  if (hay.includes('OPENCLAW')) return 'OPENCLAW';
  if (hay.includes('OPENCODE')) return 'OPENCODE';
  if (hay.includes('GOOSE')) return 'GOOSE';
  if (hay.includes('HERMES')) return 'HERMES';
  if (hay.includes('GPT') || hay.includes('CHATGPT') || hay.includes('OPENAI')) return 'GPT';
  return 'GEMINI';
}

function mapTraceEnv(rawEnv: unknown, rawSource: unknown): TraceEnvKind {
  const envStr = asStr(rawEnv).toUpperCase();
  const srcStr = asStr(rawSource).toUpperCase();
  if (envStr === 'BROWSER' || srcStr.includes('_WEB') || srcStr.includes('BROWSER')) return 'BROWSER';
  if (envStr === 'WEB') return 'WEB';
  if (envStr.includes('CLI') || srcStr.includes('_CLI') || srcStr.includes('CODEX') || srcStr.includes('KILO')) {
    return 'CLI';
  }
  if (envStr.includes('SANDBOX') || srcStr.includes('SANDBOX')) return 'SANDBOX';
  if (envStr.includes('LOCAL') || srcStr.includes('LOCAL')) return 'LOCAL';
  return 'BRIDGE';
}

function mapTracePermission(raw: unknown): TracePermission {
  const s = asStr(raw).toUpperCase();
  if (s.includes('R+W+X') || s.includes('ADMIN') || s.includes('WRITE')) return 'R+W+X';
  if (s.includes('VRF') || s.includes('VERIFY')) return 'R+VRF';
  return 'RO';
}

function mapTraceStatus(raw: unknown): TraceStatus {
  const s = asStr(raw).toUpperCase();
  if (s === 'SUCCESS' || s === 'OK' || s === 'DONE' || s === 'PASS') return 'SUCCESS';
  if (s === 'RUNNING' || s === 'IN_PROCESS' || s === 'PENDING') return 'RUNNING';
  if (s === 'BLOCKED' || s === 'DENIED' || s === 'REJECTED') return 'BLOCKED';
  return 'ERROR';
}

function mapTraceAction(rawAction: unknown, tool: string): TraceActionKind {
  const s = `${asStr(rawAction)} ${tool}`.toUpperCase();
  if (s.includes('VERIFY') || s.includes('GP07') || s.includes('AUDIT')) return 'VERIFY';
  if (s.includes('DOC') || s.includes('LESSON') || s.includes('KNOWLEDGE')) return 'DOC';
  if (s.includes('READ') || s.includes('DISCOVER') || s.includes('LIST') || s.includes('GET')) return 'READ';
  return 'OPS';
}

function formatClockDisplay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/* ============================================================================
 * INDIVIDUAL LIVE ENTITY NORMALIZERS
 * ============================================================================ */

export function normalizeLiveDecision(
  raw: unknown,
  sourceUrl: string,
  fallbackIso: string
): DecisionPacket {
  const r = asRec(raw);
  const id = asStr(r.id, 'DEC-UNKNOWN');
  const workId = asStr(r.workId ?? r.work_id, 'UNKNOWN');
  const group = mapDecisionGroup(r.group);
  const priority = normalizePriority(r.priority);
  const mission = asStr(r.mission, id);
  const problem = asStr(r.problem, 'Bản ghi quyết định từ AIOS.db');
  const authorityRequired = asStr(r.authorityRequired ?? r.authority_required, 'SOVEREIGN_RON');
  const authorityVerified = asBool(r.authorityVerified ?? r.authority_verified, false);
  const capturedAt = asStr(r.capturedAt ?? r.captured_at, fallbackIso);

  const rawOptions = Array.isArray(r.options) ? r.options : [];
  const options =
    rawOptions.length > 0
      ? rawOptions.map((o, idx) => {
          const or = asRec(o);
          return {
            id: asStr(or.id, `OPT-${String.fromCharCode(65 + idx)}`),
            label: asStr(or.label, `Phương án ${idx + 1}`),
            impact: asStr(or.impact, 'Ghi nhận trực tiếp vào AIOS.db qua Bridge.'),
            risk: asStr(or.risk, 'Kiểm soát theo chuẩn TruthGuard Fail-Closed.'),
            reversible: asStr(or.reversible, 'Có thể ghi nhật ký điều chỉnh mới'),
          };
        })
      : [
          {
            id: 'OPT-A',
            label:
              group === 'SOVEREIGN_ACCEPTANCE'
                ? 'Phê duyệt chủ quyền T4 & ghi nhận ACCEPTED vào AIOS.db'
                : 'Chấp thuận & điều phối tác nhân A2A xử lý tiếp',
            impact: `Ghi trực tiếp phán quyết APPROVE cho ${id} (${workId}) xuống AIOS.db.`,
            risk: 'Thấp — yêu cầu xác nhận chủ quyền Ron T4 & đọc lại xác minh (Readback).',
            reversible: 'Ghi nhận lịch sử kiểm toán bất biến trong AIOS.db',
          },
          {
            id: 'OPT-B',
            label: 'Từ chối & giữ khóa Fail-Closed yêu cầu bổ sung bằng chứng',
            impact: `Giữ nguyên trạng thái chặn cho ${workId} để đội AI kiểm tra lại.`,
            risk: 'Không có rủi ro ghi sai dữ liệu chân lý.',
            reversible: 'Có thể mở lại hồ sơ sau khi đủ bằng chứng E3+',
          },
        ];

  const rawEvidence = Array.isArray(r.evidenceRefs)
    ? r.evidenceRefs.map((e) => asStr(e)).filter(Boolean)
    : [];

  return {
    id,
    workId,
    group,
    priority,
    mission,
    problem,
    expected: asStr(
      r.expected,
      `Trạng thái chân lý xác thực (${authorityRequired}) được ghi và đọc lại thành công trên AIOS.db.`
    ),
    actual: asStr(r.actual, `AIOS.db ghi nhận: ${problem} (Work: ${workId}).`),
    options,
    impactSummary: asStr(
      r.impactSummary,
      `Hồ sơ thật từ AIOS.db · Nhóm ${group} · Thẩm quyền ${authorityRequired}.`
    ),
    evidenceRefs: rawEvidence.length > 0 ? rawEvidence : [`AIOS.db::decisions/${id}`, `AIOS.db::works/${workId}`],
    authorityRequired,
    authorityVerified,
    nextAction: asStr(
      r.nextAction,
      priority === 'P0'
        ? 'Ron rà soát & ra phán quyết T4 ghi trực tiếp xuống AIOS.db.'
        : 'Đẩy qua A2A Auto-Verify hoặc giao tác nhân chuyên trách.'
    ),
    sourceRef: asStr(r.sourceRef, `${sourceUrl}/api/v2/aios-adapter/decisions`),
    capturedAt,
  };
}

export function normalizeLiveWork(
  raw: unknown,
  sourceUrl: string,
  fallbackIso: string
): WorkItem {
  const r = asRec(raw);
  const id = asStr(r.id ?? r.work_id, 'WRK-UNKNOWN');
  const title = asStr(r.title, id);
  const rawState = asStr(r.rawState ?? r.raw_state ?? r.state ?? r.status, 'UNKNOWN');
  const state = mapCanonicalWorkState(rawState);
  const needsRon = asBool(r.needsRon ?? r.needs_ron, false);
  const priority = normalizePriority(r.priority);
  const ownerActorId = asStr(r.ownerActorId ?? r.owner_actor_id, 'UNKNOWN');
  const verifierId = asStr(r.verifierId ?? r.verifier_id) || null;
  const workflowId = asStr(r.workflowId ?? r.workflow_id, 'UNASSIGNED');
  const evidenceLevel = normalizeEvidenceLevel(r.evidenceLevel ?? r.evidence_level);
  const updatedAt = asStr(r.updatedAt ?? r.updated_at, fallbackIso);
  const rawBrief = r.executiveBrief && typeof r.executiveBrief === 'object' ? (r.executiveBrief as WorkItem['executiveBrief']) : null;

  return {
    id,
    title,
    executiveBrief: rawBrief,
    mission: asStr(r.mission, rawBrief?.phenomenon || title),
    domain: asStr(r.domain, rawBrief?.categoryLabel || workflowId),
    state,
    rawState,
    needsRon,
    priority,
    ownerActorId,
    sessionId: asStr(r.sessionId ?? r.session_id) || null,
    verifierId,
    workflowId,
    blockIds: Array.isArray(r.blockIds) ? r.blockIds.map((b) => asStr(b)).filter(Boolean) : [],
    expected: asStr(r.expected, rawBrief?.phenomenon || `Xử lý và kiểm chứng kết quả cho "${title}".`),
    actual: asStr(r.actual, rawBrief?.deliveredSummary || `Trạng thái: ${rawBrief?.statusHuman || rawState}.`),
    blocker: asStr(r.blocker) || rawBrief?.keyPoint || null,
    dependencies: Array.isArray(r.dependencies) ? r.dependencies.map((d) => asStr(d)).filter(Boolean) : [],
    checkpoint: asStr(r.checkpoint, `${rawState} · ${evidenceLevel}`),
    evidenceRefs: Array.isArray(r.evidenceRefs) ? r.evidenceRefs.map((e) => asStr(e)).filter(Boolean) : [`AIOS.db::work_register/${id}`],
    evidenceLevel,
    authorityCeiling: asStr(r.authorityCeiling, needsRon ? 'T4 Sovereign' : 'T2 Exec'),
    updatedAt,
    nextAction: asStr(r.nextAction, rawBrief?.recommendedAction || (state === 'VERIFIED' ? 'Sẵn sàng nghiệm thu chốt sổ' : needsRon ? 'Rà soát nút thắt và quyết định hướng xử lý' : 'Theo dõi thực thi trên AIOS.db')),
    provenance: {
      sourceLabel: 'AIOS.db (LIVE)',
      sourceUrlOrPath: `${sourceUrl}/api/v2/aios-adapter/works`,
      capturedAt: fallbackIso,
      mode: 'CONNECTED',
    },
  };
}

function normalizeVerificationVerdict(raw: unknown): VerificationItem['verdict'] {
  const s = asStr(raw).toUpperCase().replace(/[\s-]+/g, '_');
  if (s === 'VERIFIED' || s === 'PASS' || s === 'INDEPENDENT_VERIFICATION_PASSED') return 'VERIFIED';
  if (s === 'HOLD_REWORK' || s === 'FAIL' || s === 'REJECTED' || s === 'HOLD' || s === 'REWORK') {
    return 'HOLD_REWORK';
  }
  if (s === 'BLOCKED') return 'BLOCKED';
  return 'QUEUE_PENDING';
}

function normalizeFamilyCheck(raw: unknown): VerificationItem['independentFamilyCheck'] {
  const s = asStr(raw).toUpperCase();
  if (s === 'PASS') return 'PASS';
  if (s === 'FAIL_SAME_FAMILY') return 'FAIL_SAME_FAMILY';
  return 'UNASSIGNED';
}

function normalizeHumanAcceptance(
  raw: unknown,
  workState: CanonicalWorkState,
  verdict: VerificationItem['verdict']
): VerificationItem['humanAcceptance'] {
  const s = asStr(raw).toUpperCase();
  if (s === 'ACCEPTED' || workState === 'ACCEPTED') return 'ACCEPTED';
  if (s === 'PENDING') return 'PENDING';
  if (s === 'REQUIRED') return 'REQUIRED';
  return verdict === 'VERIFIED' ? 'PENDING' : 'REQUIRED';
}

export function normalizeLiveVerification(raw: unknown, fallbackIso: string): VerificationItem {
  const r = asRec(raw);
  const id = asStr(r.id ?? r.verification_id, 'VRF-UNKNOWN');
  const workId = asStr(r.workId ?? r.work_id, 'UNKNOWN');
  const builderActor = asStr(r.builderActor ?? r.assigned_agent, 'UNKNOWN');
  const verifierActor = asStr(r.verifierActor ?? r.verifier_id, 'UNKNOWN');
  const workState = mapCanonicalWorkState(r.workState ?? r.work_status);
  const verdict = normalizeVerificationVerdict(r.verdict);
  const sha = asStr(r.artifactSha256 ?? r.artifact_sha256) || null;
  const evidenceRefs = Array.isArray(r.evidenceRefs)
    ? r.evidenceRefs.map((e) => asStr(e)).filter(Boolean)
    : [`AIOS.db::work_verifications/${id}`];

  return {
    id,
    workId,
    title: asStr(r.title ?? r.work_title, workId),
    builderActor,
    builderFamily: asStr(r.builderFamily, 'UNKNOWN'),
    verifierActor,
    verifierFamily: asStr(r.verifierFamily, 'UNKNOWN'),
    independentFamilyCheck: normalizeFamilyCheck(r.independentFamilyCheck),
    workState,
    verdict,
    expected: asStr(r.expected, 'Cross-family GP-07 verification PASS with SHA-256 evidence'),
    actual: asStr(r.actual ?? r.evidence, `${verifierActor}: ${verdict}`),
    testResult: asStr(r.testResult, `${verdict} (${id})`),
    artifactSha256: sha,
    reworkCount: asNum(r.reworkCount, 0),
    humanAcceptance: normalizeHumanAcceptance(r.humanAcceptance, workState, verdict),
    evidenceRefs,
    updatedAt: asStr(r.updatedAt ?? r.created_at_utc, fallbackIso),
  };
}

function normalizeAssetCategory(raw: unknown): HubAsset['category'] {
  const s = asStr(raw).toUpperCase();
  if (s === 'HUB_5174' || s === 'SCHEMA' || s === 'GOVERNANCE' || s === 'CONTROL_SOURCE') {
    return s;
  }
  return 'CONTROL_SOURCE';
}

function normalizeHashMatch(raw: unknown): HubAsset['fullReferenceHashMatch'] {
  const s = asStr(raw).toUpperCase();
  if (s === 'VERIFIED' || s === 'MISMATCH') return s;
  return 'UNKNOWN';
}

export function normalizeLiveAsset(raw: unknown): HubAsset {
  const r = asRec(raw);
  const id = asStr(r.id ?? r.asset_id, 'AST-UNKNOWN');
  const fileSha256 = asStr(r.fileSha256 ?? r.evidence_hash, 'UNKNOWN');
  const rawMatch = r.matchPrefix;
  const matchPrefix = typeof rawMatch === 'boolean' ? rawMatch : null;
  const deps = Array.isArray(r.dependencies) ? r.dependencies.map((d) => asStr(d)).filter(Boolean) : [];
  return {
    id,
    path: asStr(r.path ?? r.location_endpoint, id),
    name: asStr(r.name ?? r.name_vi ?? r.name_en, id),
    category: normalizeAssetCategory(r.category),
    bytes: asNullableNum(r.bytes),
    fileSha256,
    httpResponseSha256: asStr(r.httpResponseSha256) || null,
    hubPrefix: asStr(r.hubPrefix) || null,
    matchPrefix,
    fullReferenceHashMatch: normalizeHashMatch(r.fullReferenceHashMatch),
    workId: asStr(r.workId, 'AIOS_DB_LIVE'),
    version: asStr(r.version ?? r.maturity, 'LV1'),
    owner: asStr(r.owner ?? r.owner_raci, 'UNKNOWN'),
    source: asStr(r.source, 'AIOS.db::universal_asset_register'),
    dependencies: deps,
    maturity: asStr(r.maturity, 'UNKNOWN'),
    verification: asStr(r.verification, 'UNKNOWN'),
    acceptance: asStr(r.acceptance, 'UNKNOWN'),
    previewExcerpt: asStr(r.previewExcerpt, ''),
  };
}

function normalizeDocCategory(raw: unknown): KnowledgeDoc['category'] {
  const s = asStr(raw).toUpperCase();
  if (
    s === 'CHARTER' ||
    s === 'SOP' ||
    s === 'PLAYBOOK' ||
    s === 'AI_GUIDANCE' ||
    s === 'BOOTSTRAP' ||
    s === 'DECISION_RULES' ||
    s === 'HANDOVER'
  ) {
    return s;
  }
  return 'SOP';
}

export function normalizeLiveKnowledgeDoc(raw: unknown, fallbackIso: string): KnowledgeDoc {
  const r = asRec(raw);
  const id = asStr(r.id ?? r.note_id ?? r.document_id, 'DOC-UNKNOWN');
  const title = asStr(r.title, id);
  const rawSections = Array.isArray(r.sections) ? r.sections : [];
  const sections = rawSections
    .map((sec) => {
      const s = asRec(sec);
      const heading = asStr(s.heading);
      const body = asStr(s.body);
      return heading || body ? { heading: heading || 'Nội dung', body } : null;
    })
    .filter((x): x is { heading: string; body: string } => x !== null);
  const relatedIds = Array.isArray(r.relatedIds)
    ? r.relatedIds.map((x) => asStr(x)).filter(Boolean)
    : [];
  const summary = asStr(r.summary, title);
  return {
    id,
    category: normalizeDocCategory(r.category),
    title,
    version: asStr(r.version, 'v1'),
    sourcePath: asStr(r.sourcePath ?? r.file_relpath ?? r.path, id),
    sha256: asStr(r.sha256) || null,
    updatedAt: asStr(r.updatedAt, fallbackIso),
    summary,
    sections: sections.length > 0 ? sections : [{ heading: 'Tóm tắt', body: summary }],
    relatedIds,
  };
}

export function normalizeLiveSession(
  raw: unknown,
  sourceUrl: string,
  fallbackIso: string
): AISession {
  const r = asRec(raw);
  const id = asStr(r.id, 'SES-UNKNOWN');
  const actorId = asStr(r.actorId ?? r.actor_id, 'UNKNOWN');
  const rawPlatform = asStr(r.platform, 'APP');
  const rawWorkId = asStr(r.workId ?? r.work_id);
  const workId = rawWorkId && rawWorkId.toUpperCase() !== 'NONE' ? rawWorkId : null;

  return {
    id,
    aiHome: asStr(r.aiHome, rawPlatform),
    platform: mapPlatform(rawPlatform),
    chatId: asStr(r.chatId, id),
    actorId,
    workId,
    turn: asNullableNum(r.turn),
    contextWindow: asNullableNum(r.contextWindow),
    contextPercent: asNullableNum(r.contextPercent ?? r.context_percent),
    checkpoint: asStr(r.checkpoint, workId ? `Đang gắn ${workId}` : 'Sẵn sàng tiếp nhận lệnh'),
    lastTool: asStr(r.lastTool, 'aios_bridge'),
    status: mapSessionStatus(r.status),
    systemEpoch: asStr(r.systemEpoch, 'LIVE_AIOS_DB'),
    hopCount: asNullableNum(r.hopCount),
    bindingVerified: asBool(r.bindingVerified, true),
    handoffTarget: asStr(r.handoffTarget) || null,
    provenance: {
      sourceLabel: 'AIOS.db (LIVE)',
      sourceUrlOrPath: `${sourceUrl}/api/v2/aios-adapter/ai/sessions`,
      capturedAt: fallbackIso,
      mode: 'CONNECTED',
    },
  };
}

export function normalizeLiveBlock(raw: unknown): CoreBlock {
  const r = asRec(raw);
  const id = asStr(r.id, 'B00');
  const layer = asStr(r.layer, 'T1').toUpperCase() === 'T2' ? 'T2' : 'T1';
  return {
    id,
    name: asStr(r.name, id),
    layer,
    facade: asStr(r.facade, `${id} Live Bridge Facade`),
    sha256: asStr(r.sha256, 'UNKNOWN'),
    expectedPrefix: asStr(r.expectedPrefix) || null,
    comparison: mapBlockComparison(r.comparison),
    pythonFiles: asNum(r.pythonFiles ?? r.python_files, 0),
    methods: Array.isArray(r.methods) ? r.methods.map((m) => asStr(m)).filter(Boolean) : [],
    gitTracked: asBool(r.gitTracked, true),
    astParse: asBool(r.astParse, true),
    boxContractPresent: asBool(r.boxContractPresent, true),
    assetCardPresent: asBool(r.assetCardPresent, true),
    dossierFiles: Array.isArray(r.dossierFiles) ? r.dossierFiles.map((d) => asStr(d)).filter(Boolean) : [],
    testThisAudit: asStr(r.testThisAudit, 'LIVE_AIOS_DB'),
    dependsOn: Array.isArray(r.dependsOn) ? r.dependsOn.map((d) => asStr(d)).filter(Boolean) : [],
    responsibility: asStr(r.responsibility, `Khối kiến trúc ${id} đọc trực tiếp từ AIOS.db`),
  };
}

export function normalizeLiveWorkflow(raw: unknown): WorkflowContract {
  const r = asRec(raw);
  const workflowId = asStr(r.workflowId ?? r.workflow_id, 'FLOW-UNKNOWN');
  const name = asStr(r.name, workflowId);
  const workflowState = asStr(r.workflowState ?? r.workflow_state, 'ACTIVE');
  return {
    workflowId,
    macroCycle: asStr(r.macroCycle, 'AIOS_LIVE'),
    phase: asStr(r.phase, 'RUNTIME'),
    priority: normalizePriority(r.priority),
    name,
    responsibleRole: asStr(r.responsibleRole, 'AIOS_ORCHESTRATOR'),
    input: asStr(r.input, 'AIOS.db Event / Operator Request'),
    physicalReuse: asStr(r.physicalReuse, 'RON-SHO Bridge v3.0'),
    interfaceEvidence: asStr(r.interfaceEvidence, 'AIOS.db::workflows'),
    authority: asStr(r.authority, 'T2 Exec / T4 Sovereign'),
    process: asStr(r.process, `Quy trình sống từ AIOS.db (${workflowState}).`),
    output: asStr(r.output, 'Verified Work Receipt'),
    happyTest: asStr(r.happyTest, 'Readback verified on AIOS.db'),
    negativeTest: asStr(r.negativeTest, 'Fail-Closed on missing authority'),
    recovery: asStr(r.recovery, 'WAL Pre-Journal rollback'),
    requiredEvidence: asStr(r.requiredEvidence, normalizeEvidenceLevel(r.auditLevel)),
    auditLevel: normalizeEvidenceLevel(r.auditLevel ?? r.audit_level),
    gap: asStr(r.gap, 'Không ghi nhận lỗ hổng'),
    dependencies: Array.isArray(r.dependencies) ? r.dependencies.map((d) => asStr(d)).filter(Boolean) : [],
    e2eThisAudit: asStr(r.e2eThisAudit, workflowState),
    acceptance: asStr(r.acceptance, 'AIOS.db TruthGuard'),
    workflowState,
    inFirstSlice: asBool(r.inFirstSlice, false),
  };
}

export function normalizeLiveService(raw: unknown): RuntimeService {
  const r = asRec(raw);
  const port = asNum(r.port, 0);
  const name = asStr(r.name, `Service :${port}`);
  const semanticStatus = mapServiceSemanticStatus(r.semanticStatus ?? r.semantic_status);
  const lastHeartbeat = asStr(r.lastHeartbeat ?? r.last_heartbeat);
  return {
    id: asStr(r.id, `SRV-${port}`),
    name,
    port,
    role: asStr(r.role, 'AIOS Service Node'),
    url: asStr(r.url, port > 0 ? `http://127.0.0.1:${port}` : 'AIOS.db'),
    listening: typeof r.listening === 'boolean' ? r.listening : null,
    httpStatus: asNullableNum(r.httpStatus ?? r.http_status),
    semanticStatus,
    localProbe: asStr(r.localProbe, lastHeartbeat ? `Heartbeat: ${lastHeartbeat}` : 'AIOS.db registry'),
    tailscaleProbe: asStr(r.tailscaleProbe, 'Via RON-SHO Bridge'),
    responseSha256: asStr(r.responseSha256 ?? r.response_sha256) || null,
    runtimeVersion: asStr(r.runtimeVersion) || null,
    notes: asStr(r.notes, `Trạng thái gốc AIOS.db: ${asStr(r.semanticStatus, semanticStatus)}`),
  };
}

const RONSHO_INTERNAL_ID_PATTERN = /^(AI-CHAT|AGY-CHAT|GPT-CHAT|CLAUDE-CHAT|CODEX-CHAT|KILO-CHAT|OPENCLAW-CHAT|HERMES-CHAT)-\d+/i;
const PLATFORM_SLUG_PATTERN = /^[a-z0-9]+_(web|cli|app|bridge|daemon|api)$/i;

export function normalizeLiveTraceRecord(raw: unknown, fallbackIso: string): AgentTraceRecord {
  const r = asRec(raw);
  const traceId = asStr(r.trace_id ?? r.id, `trc_${Math.random().toString(36).slice(2, 10)}`);
  const rawAiSource = asStr(r.ai_source ?? r.id_ai, 'gemini');
  const rawActorId = asStr(r.actor_id, 'UNKNOWN');
  const rawIdAi = asStr(r.id_ai, '');

  // Bridge v3.0 currently puts internal session IDs (e.g. "AI-CHAT-100") in `actor_id`
  // and platform slugs (e.g. "gemini_web") in `id_ai`. Normalize so columns match native v2.9.2:
  // - `id_ai` (2. NHÀ RON-SHO) = "AI-CHAT-100"
  // - `actor_id` (1. NHÀ AI) = platform actor hash or "UNKNOWN"
  const actorLooksLikeRonshoId = RONSHO_INTERNAL_ID_PATTERN.test(rawActorId);
  const idAiLooksLikeSlug = !rawIdAi || PLATFORM_SLUG_PATTERN.test(rawIdAi) || rawIdAi.toLowerCase() === rawAiSource.toLowerCase();

  const resolvedIdAi =
    actorLooksLikeRonshoId && idAiLooksLikeSlug
      ? rawActorId
      : rawIdAi || rawActorId || rawAiSource;

  const resolvedActorId =
    actorLooksLikeRonshoId && idAiLooksLikeSlug
      ? asStr(r.platform_actor_id ?? r.real_actor_id ?? r.session_hash, 'UNKNOWN')
      : rawActorId;

  const aiSource = mapTraceAiSource(rawAiSource, `${rawActorId} ${rawIdAi}`);
  const tool = asStr(r.tool, 'execute_command');
  const workId = asStr(r.work_id, 'UNKNOWN');
  const timestampIso = asStr(r.timestamp_iso ?? r.created_at, fallbackIso);
  const status = mapTraceStatus(r.status);
  const durationMs = asNullableNum(r.duration_ms);
  const anomalyCount = asNum(r.anomaly_count, status === 'ERROR' || status === 'BLOCKED' ? 1 : 0);
  const toolsAllowed = Array.isArray(r.tools_allowed)
    ? r.tools_allowed.map((t) => asStr(t)).filter(Boolean)
    : [tool];
  const parsedToolsCount = asNullableNum(r.tools_count);
  const chatName = asStr(r.chat_name, '—') || '—';
  const target = asStr(r.target, '—') || '—';

  return {
    trace_id: traceId,
    ai_source: aiSource,
    env: mapTraceEnv(r.env, rawAiSource),
    actor_id: resolvedActorId,
    chat_name: chatName,
    id_ai: resolvedIdAi,
    permission: mapTracePermission(r.permission),
    tools_allowed: toolsAllowed,
    ...(parsedToolsCount !== null ? { tools_count: parsedToolsCount } : {}),
    status,
    anomaly_count: anomalyCount,
    ...(anomalyCount > 0 ? { anomaly_reason: asStr(r.anomaly_reason, `AIOS.db status: ${status}`) } : {}),
    action: mapTraceAction(r.action, tool),
    tool,
    target,
    work_id: workId,
    work_scope: asStr(r.work_scope, 'LIVE_AIOS_DB'),
    lifecycle_stage: status === 'SUCCESS' ? 3 : status === 'RUNNING' ? 2 : 1,
    duration_ms: durationMs,
    timestamp_iso: timestampIso,
    time_display: formatClockDisplay(timestampIso),
    gateway_label: asStr(r.gateway_label, 'RON-SHO Bridge (LIVE)'),
    unified_diff: asStr(r.unified_diff) || null,
    input_args: asRec(r.input_args),
    output_preview:
      Object.keys(asRec(r.output_preview)).length > 0
        ? asRec(r.output_preview)
        : { source: 'aios_db', trace_id: traceId, tool, status, work_id: workId },
  };
}

function mapProjectTaskColumn(raw: unknown): ProjectTaskColumn {
  const s = asStr(raw).toUpperCase().replace(/[\s-]+/g, '_');
  if (s === 'IN_PROGRESS' || s === 'IN_PROCESS' || s === 'RUNNING') return 'IN_PROGRESS';
  if (s === 'DONE' || s === 'COMPLETED') return 'DONE';
  if (s === 'A2A_VERIFY' || s === 'VERIFIED' || s === 'ACCEPTED') return 'A2A_VERIFY';
  if (s === 'RON_T4' || s === 'NEEDS_RON' || s === 'HOLD') return 'RON_T4';
  return 'BACKLOG';
}

function mapProjectRisk(raw: unknown): ProjectRiskLevel {
  const s = asStr(raw).toUpperCase();
  if (s === 'HIGH' || s === 'P0' || s === 'CRITICAL') return 'HIGH';
  if (s === 'LOW' || s === 'P2') return 'LOW';
  return 'MEDIUM';
}

function mapProjectVerdict(raw: unknown): ProjectA2AVerdict {
  const s = asStr(raw).toUpperCase();
  if (s === 'AUTO_VERIFIED' || s === 'VERIFIED') return 'AUTO_VERIFIED';
  if (s === 'ESCALATED_RISK' || s === 'HOLD') return 'ESCALATED_RISK';
  if (s === 'RON_ACCEPTED' || s === 'ACCEPTED') return 'RON_ACCEPTED';
  return 'PENDING';
}

export function normalizeLiveProject(raw: unknown, fallbackIso: string): LiveProject {
  const r = asRec(raw);
  const id = asStr(r.id, 'PRJ-UNKNOWN');
  const code = asStr(r.code, id.slice(0, 14));
  const name = asStr(r.name, id);
  const leadAgent = asStr(r.leadAgent ?? r.lead_agent, 'GEMINI_EXEC');
  const verifierAgent = asStr(r.verifierAgent ?? r.verifier_agent, 'CODEX_EXEC');
  const rawTasks = Array.isArray(r.tasks) ? r.tasks : [];

  const tasks: ProjectTask[] = rawTasks.map((tk, idx) => {
    const tr = asRec(tk);
    const taskId = asStr(tr.id ?? tr.task_id, `TSK-${idx + 1}`);
    const workRef = asStr(tr.workRef ?? tr.work_ref ?? tr.work_id, taskId);
    const col = mapProjectTaskColumn(tr.column ?? tr.status);
    return {
      id: taskId,
      workRef,
      title: asStr(tr.title, taskId),
      column: col,
      priority: normalizePriority(tr.priority) as ProjectPriority,
      riskLevel: mapProjectRisk(tr.riskLevel ?? tr.risk_level),
      assigneeAgent: asStr(tr.assigneeAgent ?? tr.assignee_agent, leadAgent),
      verifierAgent: asStr(tr.verifierAgent ?? tr.verifier_agent, verifierAgent),
      a2aVerdict: mapProjectVerdict(tr.a2aVerdict ?? tr.a2a_verdict),
      needsRon: asBool(tr.needsRon ?? tr.needs_ron, col === 'RON_T4'),
      updatedAt: asStr(tr.updatedAt ?? tr.updated_at, fallbackIso),
    };
  });

  const rawStatus = asStr(r.status, 'ACTIVE').toUpperCase();
  const status: LiveProject['status'] =
    rawStatus === 'PAUSED' ? 'PAUSED' : rawStatus === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE';

  const servicePort = asStr(r.servicePort ?? r.service_port) || undefined;
  const serviceUrl = asStr(r.serviceUrl ?? r.service_url) || undefined;

  return {
    id,
    code,
    name,
    description: asStr(r.description, `Dự án sống đồng bộ từ AIOS.db (${code})`),
    repoOrPath: asStr(r.repoOrPath ?? r.repo_or_path, 'AIOS.db::projects'),
    ...(servicePort ? { servicePort } : {}),
    ...(serviceUrl ? { serviceUrl } : {}),
    leadAgent,
    verifierAgent,
    sopTemplate: asStr(r.sopTemplate ?? r.sop_template, 'OW01'),
    priority: normalizePriority(r.priority) as ProjectPriority,
    status,
    createdAt: asStr(r.createdAt ?? r.created_at, fallbackIso),
    tasks,
  };
}

export function normalizeLiveA2aDataset(raw: unknown, fallbackIso: string): A2ADataset {
  const r = asRec(raw);
  const rawAgents = Array.isArray(r.agents) ? r.agents : [];
  const rawLocks = Array.isArray(r.locks) ? r.locks : [];
  const messageCount = asNum(r.messageCount ?? r.message_count, 0);

  const agents: A2AAgentCard[] = rawAgents.map((item) => {
    const a = asRec(item);
    const actorId = asStr(a.actor_id ?? a.id, 'UNKNOWN_AGENT');
    const modelFamily = asStr(a.model_family, 'MULTI');
    const providerFamily = mapProviderFamily(modelFamily, actorId);
    const rawStatus = asStr(a.status, 'ACTIVE').toUpperCase();
    const enabled = rawStatus !== 'DISABLED' && rawStatus !== 'REVOKED';
    const status: A2AAgentCard['status'] =
      rawStatus === 'ACTIVE' || rawStatus === 'ONLINE'
        ? 'ONLINE'
        : rawStatus === 'BUSY'
          ? 'BUSY'
          : 'IDLE';
    const endpoint = asStr(a.endpoint, 'http://127.0.0.1:8001/a2a/live');
    const tier = asStr(a.authority_tier, 'T2_EXEC');

    return {
      actor_id: actorId,
      display_name: actorId,
      group_id: asStr(a.group_id, 'AIOS_LIVE_MESH'),
      model_family: modelFamily,
      provider_family: providerFamily,
      transport: endpoint.includes('18789') ? 'A2A_JSONRPC_ASYNC' : 'BRIDGE_HTTP',
      endpoint,
      roles: [tier],
      permissions: tier.includes('T4') ? ['SOVEREIGN_APPROVE'] : ['EXEC_BOUNDED'],
      tools: ['a2a.live'],
      status,
      enabled,
      latency_ms: asNum(a.latency_ms, 0),
      last_ping_at: fallbackIso,
      protocol_version: 'a2a-ronsho-v2',
      agent_card_url: endpoint,
      isolation_contract: {
        task_in_artifact_out_only: true,
        no_shared_internal_tools: true,
        max_hop: 3,
        cross_family_verifier_required: true,
      },
      description_vi: `Tác nhân thật từ AIOS.db · ${modelFamily} · ${tier} (${rawStatus})`,
      description_en: `Live AIOS.db agent · ${modelFamily} · ${tier} (${rawStatus})`,
    };
  });

  const locks: A2ALiveLock[] = rawLocks.map((item, idx) => {
    const l = asRec(item);
    return {
      lock_id: asStr(l.lock_id ?? l.id, `LCK-${idx + 1}`),
      scope_path: asStr(l.scope_path ?? l.scopePath, 'unknown'),
      work_id: asStr(l.work_id ?? l.workId, 'UNKNOWN'),
      owner_actor_id: asStr(l.actor_id ?? l.owner_actor_id, 'UNKNOWN'),
      fencing_token: asStr(l.fencing_token ?? l.fencingToken, '1'),
      fcfs_rank: idx + 1,
      ttl_seconds: asNum(l.ttl_seconds ?? l.ttlSeconds, 0),
      acquired_at: asStr(l.acquired_at, fallbackIso),
      status: 'ACTIVE',
    };
  });

  const activeActorIds = agents.filter((a) => a.enabled).map((a) => a.actor_id);
  const leadActorId = activeActorIds.includes('GEMINI_EXEC')
    ? 'GEMINI_EXEC'
    : activeActorIds[0] || 'GEMINI_EXEC';
  const verifierActorId = activeActorIds.includes('CODEX_EXEC')
    ? 'CODEX_EXEC'
    : activeActorIds.includes('KILO_EXEC')
      ? 'KILO_EXEC'
      : 'CODEX_EXEC';

  return {
    summary: {
      actors: agents.length,
      wire_events: messageCount,
      active_locks: locks.length,
      dlq_items: 0,
      group_id: 'AIOS_LIVE_MESH',
      max_hop: 3,
      lead_actor_id: leadActorId,
      captured_at: fallbackIso,
    },
    group: {
      group_id: 'AIOS_LIVE_MESH',
      name: 'RON-SHO Live A2A Mesh (AIOS.db)',
      max_hop: 3,
      lead_actor_id: leadActorId,
      verifier_actor_id: verifierActorId,
      active_actors: activeActorIds,
    },
    agents,
    tasks: [],
    dlq: [],
    tokenStatus: {
      token_name: 'a2a-ronsho.token',
      masked_preview: 'LIVE_BRIDGE_ACTIVE',
      issuer: 'RON-SHO Bridge',
      status: 'VALID',
      fail_closed_mode: true,
      scopes: ['a2a:read', 'a2a:verify', 'a2a:orchestrate'],
      rotated_at: fallbackIso,
      expires_at: fallbackIso,
    },
    firewallEvents: [],
    locks,
    wireEvents: [],
    verdicts: [],
    artifacts: [],
    traces: [],
  };
}

/* ============================================================================
 * COMPLETE LIVE ControlCenterSnapshot ASSEMBLER (ZERO DEMO ISSUE LEAKAGE)
 * ============================================================================ */

export interface LiveBridgeHydrationBundle {
  baseUrl: string;
  capturedAtUtc: string;
  health?: BridgeHealthPayload | null;
  overviewRaw?: unknown;
  decisionsRaw?: unknown[] | null;
  worksRaw?: unknown[] | null;
  verificationsRaw?: unknown[] | null;
  assetsRaw?: unknown[] | null;
  knowledgeDocsRaw?: unknown[] | null;
  sessionsRaw?: unknown[] | null;
  a2aStateRaw?: unknown;
  blocksRaw?: unknown[] | null;
  workflowsRaw?: unknown[] | null;
  servicesRaw?: unknown[] | null;
}

export function buildLiveControlCenterSnapshot(
  bundle: LiveBridgeHydrationBundle
): ControlCenterSnapshot {
  const capturedAt = bundle.capturedAtUtc || new Date().toISOString();
  const baseUrl = bundle.baseUrl;

  const overviewObj = asRec(bundle.overviewRaw);
  const ovCounts = asRec(overviewObj.counts);

  const decisions = Array.isArray(bundle.decisionsRaw)
    ? bundle.decisionsRaw.map((d) => normalizeLiveDecision(d, baseUrl, capturedAt))
    : [];

  const works = Array.isArray(bundle.worksRaw)
    ? bundle.worksRaw.map((w) => normalizeLiveWork(w, baseUrl, capturedAt))
    : [];

  const verifications = Array.isArray(bundle.verificationsRaw)
    ? bundle.verificationsRaw.map((v) => normalizeLiveVerification(v, capturedAt))
    : [];

  const assets = Array.isArray(bundle.assetsRaw)
    ? bundle.assetsRaw.map((a) => normalizeLiveAsset(a))
    : [];

  const knowledgeDocs = Array.isArray(bundle.knowledgeDocsRaw)
    ? bundle.knowledgeDocsRaw.map((d) => normalizeLiveKnowledgeDoc(d, capturedAt))
    : [];

  const sessions = Array.isArray(bundle.sessionsRaw)
    ? bundle.sessionsRaw.map((s) => normalizeLiveSession(s, baseUrl, capturedAt))
    : [];

  const blocks = Array.isArray(bundle.blocksRaw)
    ? bundle.blocksRaw.map((b) => normalizeLiveBlock(b))
    : [];

  const workflows = Array.isArray(bundle.workflowsRaw)
    ? bundle.workflowsRaw.map((wf) => normalizeLiveWorkflow(wf))
    : [];

  const services = Array.isArray(bundle.servicesRaw)
    ? bundle.servicesRaw.map((srv) => normalizeLiveService(srv))
    : [];

  const a2aRec = asRec(bundle.a2aStateRaw);
  const rawLocks = Array.isArray(a2aRec.locks) ? a2aRec.locks : [];
  const locks: FileLockRecord[] = rawLocks.map((item, idx) => {
    const l = asRec(item);
    return {
      id: asStr(l.lock_id ?? l.id, `LCK-${idx + 1}`),
      scopePath: asStr(l.scope_path ?? l.scopePath, 'unknown'),
      workOwnerId: asStr(l.work_id ?? l.workId, 'UNKNOWN'),
      actorId: asStr(l.actor_id ?? l.owner_actor_id, 'UNKNOWN'),
      fencingToken: asStr(l.fencing_token ?? l.fencingToken, '1'),
      fcfsOrder: idx + 1,
      ttlSeconds: asNullableNum(l.ttl_seconds ?? l.ttlSeconds),
      acquiredAt: asStr(l.acquired_at, capturedAt),
      status: 'ACTIVE',
    };
  });

  // Derive ONLY real runtime incidents from actually degraded/error live services (zero demo incidents)
  const incidents: RuntimeIncident[] = services
    .filter((s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404')
    .map((s) => ({
      id: `INC-LIVE-${s.port}`,
      timestamp: capturedAt,
      severity: 'P1',
      servicePort: s.port,
      title: `${s.name} (:${s.port}) đang ${s.semanticStatus}`,
      rootCause: s.notes,
      semanticImpact: `Dịch vụ cổng :${s.port} báo trạng thái ${s.semanticStatus} trên AIOS.db.`,
      owner: 'KILO_EXEC',
      status: 'OPEN',
    }));

  const totalWorks = asNum(ovCounts.totalWorks, works.length);
  const rawUpper = (w: WorkItem) => (w.rawState ?? w.state ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  const pending = asNum(ovCounts.pending, works.filter((w) => ['PENDING', 'DEMAND', 'READY', 'BACKLOG', 'QUEUED'].includes(rawUpper(w))).length);
  const inProcess = asNum(ovCounts.inProcess, works.filter((w) => ['IN_PROCESS', 'IN_PROGRESS', 'RUNNING', 'WORKING'].includes(rawUpper(w))).length);
  const hold = asNum(ovCounts.hold, works.filter((w) => ['HOLD', 'HOLD_PENDING', 'ON_HOLD', 'REWORK'].includes(rawUpper(w))).length);
  const blocked = asNum(ovCounts.blocked, works.filter((w) => ['BLOCKED', 'FAIL_CLOSED', 'REJECTED'].includes(rawUpper(w))).length);
  const done = asNum(ovCounts.done, works.filter((w) => w.state === 'DONE').length);
  const verified = asNum(ovCounts.verified, works.filter((w) => w.state === 'VERIFIED').length);
  const accepted = asNum(ovCounts.accepted, works.filter((w) => w.state === 'ACCEPTED').length);
  const cancelled = asNum(ovCounts.cancelled, works.filter((w) => ['CANCELLED', 'SUPERSEDED'].includes(rawUpper(w))).length);
  const staleOver24h = asNum(ovCounts.staleOver24h, 0);
  const autoBindCount = asNum(ovCounts.autoBindCount, works.filter((w) => w.title.startsWith('MCP Auto-Bind')).length);
  const holdPending = asNum(ovCounts.holdPending, works.filter((w) => w.state === 'HOLD_PENDING').length);
  const needsRon = asNum(ovCounts.needsRon, decisions.filter((d) => d.priority === 'P0').length);
  const openVerifierQueue = asNum(ovCounts.openVerifierQueue, 0);
  const activeLocks = locks.length > 0 ? locks.length : asNum(ovCounts.activeLocks, 0);
  const dbWalPresent = asBool(
    ovCounts.dbWalPresent ?? bundle.health?.db_wal_mode,
    true
  );
  const killSwitchEnabled = asBool(ovCounts.killSwitchEnabled, false);

  const counts: ControlCenterCounts = {
    totalWorks,
    pending,
    inProcess,
    hold,
    blocked,
    done,
    verified,
    accepted,
    cancelled,
    staleOver24h,
    autoBindCount,
    holdPending,
    needsRon,
    openVerifierQueue,
    sessions: sessions.length,
    activeLocks,
    inFlight: works.filter((w) => w.state === 'HOLD_PENDING').length,
    stuck: 0,
    killSwitchEnabled,
    canonicalTools: 37,
    actualMcpTools: 37,
    skillCardsPhysical: workflows.length,
    skillCardsMasterReported: workflows.length,
    hubAssets: assets.length > 0 ? assets.length : blocks.length,
    coreBlocks: blocks.length,
    pythonFilesInBlocks: blocks.reduce((acc, b) => acc + b.pythonFiles, 0),
    zoneContracts: blocks.length,
    logicalTablesContract: 0,
    dbBytes: 0,
    dbWalPresent,
  };

  return {
    meta: {
      version: bundle.health?.bridge_version || '3.0-adapter-v2',
      baseline: 'LIVE_AIOS_DB',
      baselineVerified: true,
      host: bundle.health?.db_path || baseUrl,
      gitHead: 'LIVE_AIOS_DB',
      auditWindowUtc: capturedAt,
      captureAt: asStr(overviewObj.capturedAt, capturedAt),
      workId: works[0]?.id || 'AIOS_DB_LIVE',
      actorReceipt: 'RON-SHO HTTP Bridge',
      authorityStatus: 'VERIFIED (AIOS.db)',
      scopeNote: `Dữ liệu thật đồng bộ trực tiếp từ AIOS.db qua ${baseUrl}.`,
      limitations: [],
      globalE2ECoverage: `${verified}/${totalWorks}`,
      e2eRunsThisAudit: verified,
      independentVerifiedThisAudit: verified,
      dataMode: 'CONNECTED',
      freshness: 'FRESH',
      lastError: null,
      connectedBaseUrl: baseUrl,
    },
    counts,
    blocks,
    // Strictly empty — NEVER backfill old DEMO_SNAPSHOT GAP01..05 fixture issues into LIVE mode!
    gaps: [],
    works,
    decisions,
    sessions,
    locks,
    conflictLogs: [],
    services,
    incidents,
    verifications,
    assets,
    workflows,
    staticRoutes: [],
    zoneContracts: blocks.map((b) => `${b.id} · ${b.name}`),
    knowledgeDocs,
  };
}

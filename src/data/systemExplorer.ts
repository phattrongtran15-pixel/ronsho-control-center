/**
 * Pure Decoupled System Explorer & Gatus Health Monitor Data Module
 * -----------------------------------------------------------------
 * Consolidates the 4 operational views from RON-SHO `:8809/explorer` + Gatus `:8767`
 * + Function Health API `:8768` so they plug directly into existing 3-Domain modules
 * (SYS-08, SYS-05, SYS-06, AI-01, PRJ-01) under Option A (zero new pages).
 *
 * TruthGuard Policy:
 * - In MOCK mode: exposes deterministic preview catalog matching `:8809/explorer`.
 * - In LIVE mode: hydrates from Bridge `/api/v2/aios-adapter/health/gatus` & `/explorer/*`
 *   when deployed; if Bridge returns 404 / unreachable, marks `truth_state = 'UNKNOWN'`
 *   without ever claiming unverified live metrics.
 */

export type ServicePingState = 'IDLE' | 'PINGING' | 'ONLINE' | 'DEGRADED' | 'OFFLINE' | 'UNKNOWN';
export type ServiceCategory = 'CORE' | 'HEALTH' | 'AI_GATEWAY' | 'PRODUCT' | 'MOBILE_GRAPH';

export interface GatusUptimeTick {
  timestamp_utc: string;
  ok: boolean;
  latency_ms: number | null;
}

export interface LiveServiceItem {
  id: string;
  order: number;
  name: string;
  portLabel: string;
  url: string;
  tailscaleUrl?: string;
  category: ServiceCategory;
  canHttpPing: boolean;
  mobileHintVi?: string;
  uptimePercent: number | null;
  lastStatus: ServicePingState;
  lastLatencyMs: number | null;
  lastCheckedUtc: string | null;
  history: GatusUptimeTick[];
}

export interface FunctionHealthSummary {
  total_functions: number | null;
  healthy_count: number | null;
  degraded_count: number | null;
  failing_count: number | null;
  api_endpoint: string;
  checked_at_utc: string | null;
}

export interface GatusHealthPayload {
  gatus_url: string;
  function_health_summary: FunctionHealthSummary;
  services: LiveServiceItem[];
}

export interface ServicePingResult {
  service_id: string;
  reachable: boolean | null;
  status: ServicePingState;
  http_status: number | null;
  latency_ms: number | null;
  checked_at_utc: string;
  detail_vi: string;
}

export interface ExplorerFolderNode {
  id: string;
  path: string;
  label: string;
  roleVi: string;
  fileCount: number | null;
  sizeMb: number | null;
  sealed: boolean;
  children: {
    name: string;
    kind: 'dir' | 'file';
    tag?: string;
  }[];
}

export interface ExplorerFunctionSymbol {
  line: number;
  kind: 'class' | 'def' | 'async_def';
  name: string;
  health: 'HEALTHY' | 'DEGRADED' | 'FAILING' | 'UNKNOWN';
  callsCount: number | null;
}

export interface ExplorerFunctionFile {
  id: string;
  blockId: string;
  filePath: string;
  runCommand: string;
  symbols: ExplorerFunctionSymbol[];
}

export interface ExplorerReportItem {
  id: string;
  fileName: string;
  relativePath: string;
  category: 'MASTER' | 'ARCHITECTURE' | 'JOURNAL' | 'WORK_BOARD' | 'AUDIT' | 'CASE_STUDY';
  status: 'INTACT' | 'MISSING' | 'DRIFT' | 'UNKNOWN';
  sizeKb: number | null;
  updatedAtIso: string | null;
}

export interface ExplorerFoldersPayload {
  loaded_count: number | null;
  total_expected: number;
  folders: ExplorerFolderNode[];
}

export interface ExplorerFunctionsPayload {
  python_files_count: number | null;
  total_symbols_count: number | null;
  code_graph_url: string;
  function_health_url: string;
  files: ExplorerFunctionFile[];
}

export interface ExplorerReportsPayload {
  intact_count: number | null;
  total_expected: number | null;
  missing_count: number | null;
  reports: ExplorerReportItem[];
}

export interface ExplorerChecklistState {
  checkedIds: string[];
  updatedAtUtc: string | null;
}

export const EXPLORER_CHECKLIST_STORAGE_KEY = 'ronsho_explorer_checklist_v1';

function buildDeterministicTicks(
  seedOffset: number,
  okPattern: boolean[],
  baseLatency: number
): GatusUptimeTick[] {
  const baseMs = Date.parse('2026-12-07T03:00:00.000Z');
  return okPattern.map((ok, idx) => ({
    timestamp_utc: new Date(baseMs - (okPattern.length - idx) * 60_000).toISOString(),
    ok,
    latency_ms: ok ? baseLatency + ((idx * 7 + seedOffset * 13) % 24) : null,
  }));
}

const ALL_GREEN_20 = Array.from({ length: 20 }, () => true);
const MOSTLY_GREEN_20 = Array.from({ length: 20 }, (_, i) => i !== 13);

export const CANONICAL_12_SERVICES: readonly LiveServiceItem[] = [
  {
    id: 'srv-bridge-8001',
    order: 1,
    name: 'Control Tower & MCP Bridge',
    portLabel: ':8001 / Funnel',
    url: 'http://127.0.0.1:8001/health/dashboard?tab=main',
    tailscaleUrl: 'https://ronaios.tailf358c7.ts.net/health/dashboard?tab=main',
    category: 'AI_GATEWAY',
    canHttpPing: true,
    uptimePercent: 99.9,
    lastStatus: 'ONLINE',
    lastLatencyMs: 18,
    lastCheckedUtc: '2026-12-07T03:00:00.000Z',
    history: buildDeterministicTicks(1, ALL_GREEN_20, 14),
  },
  {
    id: 'srv-gatus-8767',
    order: 2,
    name: 'Gatus Health Monitor',
    portLabel: ':8767',
    url: 'http://127.0.0.1:8767/',
    category: 'HEALTH',
    canHttpPing: true,
    uptimePercent: 100,
    lastStatus: 'ONLINE',
    lastLatencyMs: 11,
    lastCheckedUtc: '2026-12-07T03:00:00.000Z',
    history: buildDeterministicTicks(2, ALL_GREEN_20, 9),
  },
  {
    id: 'srv-fn-health-8768',
    order: 3,
    name: 'Function Health API',
    portLabel: ':8768',
    url: 'http://127.0.0.1:8768/api/health/functions',
    category: 'HEALTH',
    canHttpPing: true,
    uptimePercent: 99.5,
    lastStatus: 'ONLINE',
    lastLatencyMs: 24,
    lastCheckedUtc: '2026-12-07T03:00:00.000Z',
    history: buildDeterministicTicks(3, ALL_GREEN_20, 20),
  },
  {
    id: 'srv-exec-router-8788',
    order: 4,
    name: 'Execution Router',
    portLabel: ':8788',
    url: 'http://127.0.0.1:8788/health',
    category: 'AI_GATEWAY',
    canHttpPing: true,
    uptimePercent: 95.0,
    lastStatus: 'DEGRADED',
    lastLatencyMs: 42,
    lastCheckedUtc: '2026-12-07T03:00:00.000Z',
    history: buildDeterministicTicks(4, MOSTLY_GREEN_20, 36),
  },
  {
    id: 'srv-mobile-hub-5174',
    order: 5,
    name: 'Mobile & Artifact Hub',
    portLabel: ':5174 / :8446',
    url: 'http://127.0.0.1:5174/',
    tailscaleUrl: 'https://ronaios.tailf358c7.ts.net:8446/',
    category: 'CORE',
    canHttpPing: true,
    uptimePercent: 99.8,
    lastStatus: 'ONLINE',
    lastLatencyMs: 15,
    lastCheckedUtc: '2026-12-07T03:00:00.000Z',
    history: buildDeterministicTicks(5, ALL_GREEN_20, 12),
  },
  {
    id: 'srv-openclaw-18789',
    order: 6,
    name: 'OpenClaw Gateway (Startup)',
    portLabel: ':18789 / :8445',
    url: 'http://127.0.0.1:18789/',
    tailscaleUrl: 'https://ronaios.tailf358c7.ts.net:8445/',
    category: 'AI_GATEWAY',
    canHttpPing: true,
    uptimePercent: 99.6,
    lastStatus: 'ONLINE',
    lastLatencyMs: 28,
    lastCheckedUtc: '2026-12-07T03:00:00.000Z',
    history: buildDeterministicTicks(6, ALL_GREEN_20, 22),
  },
  {
    id: 'srv-hermes-bg',
    order: 7,
    name: 'Hermes Gateway (Background)',
    portLabel: 'PID 26936',
    url: 'C:\\Users\\phatt\\.hermes',
    category: 'AI_GATEWAY',
    canHttpPing: false,
    mobileHintVi: 'Mở trên điện thoại (Tailscale)',
    uptimePercent: 99.2,
    lastStatus: 'ONLINE',
    lastLatencyMs: null,
    lastCheckedUtc: '2026-12-07T03:00:00.000Z',
    history: buildDeterministicTicks(7, ALL_GREEN_20, 19),
  },
  {
    id: 'srv-mark-5190',
    order: 8,
    name: 'MARK Supply Chain Copilot v2.2',
    portLabel: ':5190 / :8449',
    url: 'http://127.0.0.1:5190/',
    tailscaleUrl: 'https://ronaios.tailf358c7.ts.net:8449/',
    category: 'PRODUCT',
    canHttpPing: true,
    uptimePercent: 99.7,
    lastStatus: 'ONLINE',
    lastLatencyMs: 31,
    lastCheckedUtc: '2026-12-07T03:00:00.000Z',
    history: buildDeterministicTicks(8, ALL_GREEN_20, 27),
  },
  {
    id: 'srv-mark-mobile-8449',
    order: 9,
    name: 'MARK Mobile (Tailscale riêng)',
    portLabel: ':8449 -> :5190',
    url: 'https://ronaios.tailf358c7.ts.net:8449/',
    tailscaleUrl: 'https://ronaios.tailf358c7.ts.net:8449/',
    category: 'PRODUCT',
    canHttpPing: false,
    mobileHintVi: 'Mở trên điện thoại (Tailscale)',
    uptimePercent: 99.7,
    lastStatus: 'ONLINE',
    lastLatencyMs: null,
    lastCheckedUtc: '2026-12-07T03:00:00.000Z',
    history: buildDeterministicTicks(9, ALL_GREEN_20, 44),
  },
  {
    id: 'srv-aios-mobile-8809',
    order: 10,
    name: 'RON AIOS Mobile RC.6 (10 Báo cáo)',
    portLabel: ':8809 / :8448',
    url: 'https://ronaios.tailf358c7.ts.net:8448/',
    tailscaleUrl: 'https://ronaios.tailf358c7.ts.net:8448/',
    category: 'MOBILE_GRAPH',
    canHttpPing: true,
    uptimePercent: 100,
    lastStatus: 'ONLINE',
    lastLatencyMs: 38,
    lastCheckedUtc: '2026-12-07T03:00:00.000Z',
    history: buildDeterministicTicks(10, ALL_GREEN_20, 32),
  },
  {
    id: 'srv-code-graph-5173',
    order: 11,
    name: 'Understand Anything (Code Graph)',
    portLabel: ':5173 / :8447',
    url: 'https://ronaios.tailf358c7.ts.net:8447/',
    tailscaleUrl: 'https://ronaios.tailf358c7.ts.net:8447/',
    category: 'MOBILE_GRAPH',
    canHttpPing: true,
    uptimePercent: 99.4,
    lastStatus: 'ONLINE',
    lastLatencyMs: 41,
    lastCheckedUtc: '2026-12-07T03:00:00.000Z',
    history: buildDeterministicTicks(11, ALL_GREEN_20, 38),
  },
  {
    id: 'srv-lego-8798',
    order: 12,
    name: 'Visual Lego Studio',
    portLabel: ':8798',
    url: 'http://127.0.0.1:8798/',
    category: 'PRODUCT',
    canHttpPing: true,
    uptimePercent: 100,
    lastStatus: 'ONLINE',
    lastLatencyMs: 16,
    lastCheckedUtc: '2026-12-07T03:00:00.000Z',
    history: buildDeterministicTicks(12, ALL_GREEN_20, 14),
  },
];

export const MOCK_EXPLORER_FOLDERS: ExplorerFoldersPayload = {
  loaded_count: 8,
  total_expected: 8,
  folders: [
    {
      id: 'fld-core',
      path: 'core/',
      label: 'core/ (10 Core Blocks B01–B10)',
      roleVi: 'Mã nguồn lõi 10 khối kiến trúc B01..B10 (Bootstrap Soul, Bridge, Memory, Supervisor).',
      fileCount: 209,
      sizeMb: 0.8,
      sealed: true,
      children: [
        { name: 'b01_bootstrap_soul/', kind: 'dir', tag: 'T1' },
        { name: 'b02_bridge_gateway/', kind: 'dir', tag: 'T1' },
        { name: 'b03_policy_firewall/', kind: 'dir', tag: 'DRIFT' },
        { name: 'b04_memory_engine/', kind: 'dir', tag: 'DRIFT' },
        { name: 'b05_work_ledger/', kind: 'dir', tag: 'T1' },
        { name: 'b06_a2a_protocol/', kind: 'dir', tag: 'T2' },
        { name: 'b07_backplane_db/', kind: 'dir', tag: 'DRIFT' },
        { name: 'b08_learning_3am/', kind: 'dir', tag: 'DRIFT' },
        { name: 'b09_vault_seal/', kind: 'dir', tag: 'T2' },
        { name: 'b10_e2e_supervisor/', kind: 'dir', tag: 'T2' },
      ],
    },
    {
      id: 'fld-runtime',
      path: 'runtime/',
      label: 'runtime/ (Cơ sở vận hành sống)',
      roleVi: 'Kho vận hành trực tiếp: AIOS.db, A2A outbox, Bridge, Checkpoints, Router & System Health.',
      fileCount: 39610,
      sizeMb: 273.41,
      sealed: true,
      children: [
        { name: 'a2a_live_outbox/', kind: 'dir', tag: 'A2A' },
        { name: 'bootstrap/', kind: 'dir' },
        { name: 'bridge/', kind: 'dir', tag: ':8001' },
        { name: 'checkpoints/', kind: 'dir' },
        { name: 'logs/', kind: 'dir' },
        { name: 'mcp_skill_gateway/', kind: 'dir', tag: '37 MCP' },
        { name: 'ops/', kind: 'dir' },
        { name: 'ronsho_service/', kind: 'dir' },
        { name: 'router/', kind: 'dir', tag: ':8788' },
        { name: 'system_health/', kind: 'dir', tag: 'Gatus' },
        { name: 'tmp/', kind: 'dir' },
      ],
    },
    {
      id: 'fld-governance',
      path: 'governance/',
      label: 'governance/ (Hiến chương & Hợp đồng niêm phong)',
      roleVi: 'Guardrails, chính sách chủ quyền T4, schemas, zone contracts và sổ đăng ký dịch vụ.',
      fileCount: 39,
      sizeMb: 0.71,
      sealed: true,
      children: [
        { name: 'guardrails/', kind: 'dir', tag: 'Q0' },
        { name: 'policies/', kind: 'dir', tag: 'T4' },
        { name: 'schemas/', kind: 'dir' },
        { name: 'zone_contracts/', kind: 'dir' },
        { name: 'CANONICAL_FOLDER_PLACEMENT_CONTRACT_SEALED_v1.0.json', kind: 'file', tag: 'SEALED' },
        { name: 'MASTER_ASSET_REGISTRY.json', kind: 'file', tag: 'REGISTRY' },
        { name: 'SERVICE_REGISTRY.json', kind: 'file', tag: '12 SRV' },
      ],
    },
    {
      id: 'fld-docs',
      path: 'docs/',
      label: 'docs/ (Báo cáo, Bản vẽ & Sổ cái vận hành)',
      roleVi: 'RONSHO_AIOS_MASTER.md, Bản vẽ 10 Block, Evolution Journal và 1.006 hồ sơ toàn vẹn.',
      fileCount: 1008,
      sizeMb: 18.4,
      sealed: true,
      children: [
        { name: 'RONSHO_AIOS_MASTER.md', kind: 'file', tag: '80.1 KB' },
        { name: 'BAN_VE_KIEN_TRUC_10_BLOCK.md', kind: 'file', tag: '17 KB' },
        { name: 'RONSHO_EVOLUTION_JOURNAL.md', kind: 'file', tag: '12.3 KB' },
        { name: 'WORK_ID_CONTROL_BOARD.md', kind: 'file', tag: '14.6 KB' },
      ],
    },
    {
      id: 'fld-agents',
      path: 'agents/',
      label: 'agents/ (Đội hình AI & Thẻ A2A)',
      roleVi: 'Cấu hình Agent Cards (GEMINI_EXEC, CODEX_EXEC, ANTIGRAVITY, KILO, OPENCLAW, HERMES).',
      fileCount: 64,
      sizeMb: 1.92,
      sealed: true,
      children: [
        { name: 'agent_cards/', kind: 'dir', tag: 'A2A' },
        { name: 'prompts/', kind: 'dir' },
        { name: 'skills_350/', kind: 'dir', tag: '350 Skills' },
      ],
    },
    {
      id: 'fld-products',
      path: 'products/',
      label: 'products/ (Dự án Sống & App vệ tinh)',
      roleVi: 'Visual Lego Studio (:8798), MARK Supply Chain Copilot (:5190) và Mobile RC.6 (:8809).',
      fileCount: 412,
      sizeMb: 52.8,
      sealed: true,
      children: [
        { name: 'visual_lego_studio/', kind: 'dir', tag: ':8798' },
        { name: 'mark_copilot_v2/', kind: 'dir', tag: ':5190' },
        { name: 'ron_aios_mobile_rc6/', kind: 'dir', tag: ':8809' },
      ],
    },
    {
      id: 'fld-tests',
      path: 'tests/',
      label: 'tests/ (Kiểm định GP-07 & E2E Pytest)',
      roleVi: 'Bộ kiểm thử tự động Bridge CORS, TruthGuard, GP-07 cross-family và khôi phục WAL.',
      fileCount: 128,
      sizeMb: 2.35,
      sealed: true,
      children: [
        { name: 'test_bridge_adapter_v2.py', kind: 'file', tag: 'PASS' },
        { name: 'test_gp07_cross_family.py', kind: 'file', tag: 'PASS' },
        { name: 'test_truthguard_invariants.py', kind: 'file', tag: 'PASS' },
      ],
    },
    {
      id: 'fld-tools',
      path: 'tools/',
      label: 'tools/ (Script quét hàm, Gatus & Đồng bộ)',
      roleVi: 'Tiện ích AST scanner (1.358 hàm/class), Gatus config builder và bộ auto-deploy :8001.',
      fileCount: 86,
      sizeMb: 1.44,
      sealed: true,
      children: [
        { name: 'ast_function_scanner.py', kind: 'file', tag: '1358 fn' },
        { name: 'gatus_probe_sync.py', kind: 'file', tag: ':8767' },
        { name: 'verify_reports_integrity.py', kind: 'file', tag: '1006/1008' },
      ],
    },
  ],
};

export const MOCK_EXPLORER_FUNCTIONS: ExplorerFunctionsPayload = {
  python_files_count: 403,
  total_symbols_count: 1358,
  code_graph_url: 'https://ronaios.tailf358c7.ts.net:8447/',
  function_health_url: 'http://127.0.0.1:8768/api/health/functions',
  files: [
    {
      id: 'fn-b01-soul',
      blockId: 'B01',
      filePath: 'core/b01_bootstrap_soul/bootstrap_soul_manager.py',
      runCommand: 'python -m core.b01_bootstrap_soul.bootstrap_soul_manager --self-check',
      symbols: [
        { line: 22, kind: 'class', name: 'BootstrapSoulManager', health: 'HEALTHY', callsCount: 48 },
        { line: 54, kind: 'def', name: 'load_immutable_soul_contract', health: 'HEALTHY', callsCount: 124 },
        { line: 112, kind: 'def', name: 'issue_broker_admission_slip', health: 'HEALTHY', callsCount: 89 },
      ],
    },
    {
      id: 'fn-b01-utf8',
      blockId: 'B01',
      filePath: 'core/b01_bootstrap_soul/s01_utf8_vault_guard.py',
      runCommand: 'python -m core.b01_bootstrap_soul.s01_utf8_vault_guard --verify',
      symbols: [
        { line: 18, kind: 'def', name: 'assert_utf8_vault_encoding', health: 'HEALTHY', callsCount: 312 },
        { line: 61, kind: 'def', name: 'sanitize_control_bytes', health: 'HEALTHY', callsCount: 204 },
      ],
    },
    {
      id: 'fn-b01-pem',
      blockId: 'B01',
      filePath: 'core/b01_bootstrap_soul/s02_pem_crypto_admission.py',
      runCommand: 'python -m core.b01_bootstrap_soul.s02_pem_crypto_admission --verify',
      symbols: [
        { line: 27, kind: 'class', name: 'PemCryptoAdmissionGate', health: 'HEALTHY', callsCount: 73 },
        { line: 84, kind: 'def', name: 'verify_sovereign_signature_t4', health: 'HEALTHY', callsCount: 41 },
      ],
    },
    {
      id: 'fn-b01-six-station',
      blockId: 'B01',
      filePath: 'core/b01_bootstrap_soul/s03_six_station_resolver.py',
      runCommand: 'python -m core.b01_bootstrap_soul.s03_six_station_resolver --status',
      symbols: [
        { line: 19, kind: 'def', name: 'resolve_six_station_topology', health: 'HEALTHY', callsCount: 166 },
        { line: 93, kind: 'def', name: 'validate_station_heartbeat', health: 'DEGRADED', callsCount: 52 },
      ],
    },
    {
      id: 'fn-b02-bridge',
      blockId: 'B02',
      filePath: 'core/b02_bridge_gateway/aios_adapter_router.py',
      runCommand: 'pytest tests/test_bridge_adapter_v2.py -q',
      symbols: [
        { line: 34, kind: 'async_def', name: 'get_adapter_overview', health: 'HEALTHY', callsCount: 920 },
        { line: 118, kind: 'async_def', name: 'post_decision_verdict_t4', health: 'HEALTHY', callsCount: 37 },
        { line: 205, kind: 'async_def', name: 'list_agent_live_traces', health: 'HEALTHY', callsCount: 1480 },
      ],
    },
    {
      id: 'fn-b06-gp07',
      blockId: 'B06',
      filePath: 'core/b06_a2a_protocol/gp07_cross_family_verifier.py',
      runCommand: 'pytest tests/test_gp07_cross_family.py -q',
      symbols: [
        { line: 29, kind: 'class', name: 'Gp07CrossFamilyVerifier', health: 'HEALTHY', callsCount: 215 },
        { line: 76, kind: 'def', name: 'enforce_distinct_model_family', health: 'HEALTHY', callsCount: 215 },
        { line: 141, kind: 'def', name: 'acquire_fcfs_fencing_lock', health: 'HEALTHY', callsCount: 410 },
      ],
    },
    {
      id: 'fn-b07-wal',
      blockId: 'B07',
      filePath: 'core/b07_backplane_db/aios_sqlite_wal_store.py',
      runCommand: 'python -m core.b07_backplane_db.aios_sqlite_wal_store --integrity',
      symbols: [
        { line: 31, kind: 'class', name: 'AiosSqliteWalStore', health: 'HEALTHY', callsCount: 2840 },
        { line: 109, kind: 'def', name: 'commit_with_readback_verify', health: 'HEALTHY', callsCount: 618 },
        { line: 188, kind: 'def', name: 'append_pre_journal_entry', health: 'HEALTHY', callsCount: 618 },
      ],
    },
    {
      id: 'fn-b10-supervisor',
      blockId: 'B10',
      filePath: 'core/b10_e2e_supervisor/function_health_probe.py',
      runCommand: 'curl -s http://127.0.0.1:8768/api/health/functions',
      symbols: [
        { line: 25, kind: 'async_def', name: 'scan_registered_python_functions', health: 'HEALTHY', callsCount: 144 },
        { line: 92, kind: 'def', name: 'compute_gatus_health_rollups', health: 'HEALTHY', callsCount: 144 },
      ],
    },
  ],
};

export const MOCK_EXPLORER_REPORTS: ExplorerReportsPayload = {
  intact_count: 1006,
  total_expected: 1008,
  missing_count: 0,
  reports: [
    {
      id: 'rpt-master',
      fileName: 'RONSHO_AIOS_MASTER.md',
      relativePath: 'docs/RONSHO_AIOS_MASTER.md',
      category: 'MASTER',
      status: 'INTACT',
      sizeKb: 80.1,
      updatedAtIso: '2026-12-07T02:15:00.000Z',
    },
    {
      id: 'rpt-10-block',
      fileName: 'BAN_VE_KIEN_TRUC_10_BLOCK.md',
      relativePath: 'docs/BAN_VE_KIEN_TRUC_10_BLOCK.md',
      category: 'ARCHITECTURE',
      status: 'INTACT',
      sizeKb: 17.0,
      updatedAtIso: '2026-12-07T01:40:00.000Z',
    },
    {
      id: 'rpt-evolution',
      fileName: 'RONSHO_EVOLUTION_JOURNAL.md',
      relativePath: 'docs/RONSHO_EVOLUTION_JOURNAL.md',
      category: 'JOURNAL',
      status: 'INTACT',
      sizeKb: 12.3,
      updatedAtIso: '2026-12-07T02:50:00.000Z',
    },
    {
      id: 'rpt-work-board',
      fileName: 'WORK_ID_CONTROL_BOARD.md',
      relativePath: 'docs/WORK_ID_CONTROL_BOARD.md',
      category: 'WORK_BOARD',
      status: 'INTACT',
      sizeKb: 14.6,
      updatedAtIso: '2026-12-07T02:55:00.000Z',
    },
    {
      id: 'rpt-purge',
      fileName: 'PURGE_CANDIDATES_FOR_RON.md',
      relativePath: 'docs/PURGE_CANDIDATES_FOR_RON.md',
      category: 'AUDIT',
      status: 'INTACT',
      sizeKb: 4.5,
      updatedAtIso: '2026-12-06T22:10:00.000Z',
    },
    {
      id: 'rpt-mark-pack',
      fileName: 'MARK Case Study Demo Pack.md',
      relativePath: 'docs/cases/MARK_CASE_STUDY_DEMO_PACK.md',
      category: 'CASE_STUDY',
      status: 'INTACT',
      sizeKb: 4.5,
      updatedAtIso: '2026-12-06T19:30:00.000Z',
    },
  ],
};

export function createMockGatusHealthPayload(): GatusHealthPayload {
  return {
    gatus_url: 'http://127.0.0.1:8767/',
    function_health_summary: {
      total_functions: 1358,
      healthy_count: 1355,
      degraded_count: 3,
      failing_count: 0,
      api_endpoint: 'http://127.0.0.1:8768/api/health/functions',
      checked_at_utc: new Date().toISOString(),
    },
    services: CANONICAL_12_SERVICES.map((s) => ({
      ...s,
      history: s.history.map((tick) => ({ ...tick })),
    })),
  };
}

/**
 * Computes uptime % from Gatus tick history. Returns `null` (TruthGuard UNKNOWN)
 * when history is empty so UI renders "—" instead of fake 0% or 100%.
 */
export function computeUptimePercent(history: readonly GatusUptimeTick[]): number | null {
  if (!history || history.length === 0) return null;
  const okCount = history.filter((t) => t.ok).length;
  return Math.round((okCount / history.length) * 1000) / 10;
}

/**
 * Pure state transition when a single service Live Ping finishes.
 */
export function applyServicePingResult(
  services: readonly LiveServiceItem[],
  result: ServicePingResult
): LiveServiceItem[] {
  return services.map((srv) => {
    if (srv.id !== result.service_id) return srv;
    const nextHistory: GatusUptimeTick[] =
      result.reachable === null
        ? srv.history
        : [
            ...srv.history.slice(-19),
            {
              timestamp_utc: result.checked_at_utc,
              ok: result.reachable,
              latency_ms: result.latency_ms,
            },
          ];
    return {
      ...srv,
      lastStatus: result.status,
      lastLatencyMs: result.latency_ms,
      lastCheckedUtc: result.checked_at_utc,
      history: nextHistory,
      uptimePercent: computeUptimePercent(nextHistory) ?? srv.uptimePercent,
    };
  });
}

export function filterExplorerFolders(
  folders: readonly ExplorerFolderNode[],
  query: string
): ExplorerFolderNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...folders];
  return folders.filter((f) => {
    const haystack = `${f.path} ${f.label} ${f.roleVi} ${f.children.map((c) => c.name).join(' ')}`.toLowerCase();
    return haystack.includes(q);
  });
}

export function filterExplorerFunctions(
  files: readonly ExplorerFunctionFile[],
  query: string,
  blockFilter: string = 'ALL'
): ExplorerFunctionFile[] {
  const q = query.trim().toLowerCase();
  return files.filter((f) => {
    if (blockFilter !== 'ALL' && f.blockId.toUpperCase() !== blockFilter.toUpperCase()) {
      return false;
    }
    if (!q) return true;
    const haystack = `${f.blockId} ${f.filePath} ${f.runCommand} ${f.symbols.map((s) => `${s.kind} ${s.name} L${s.line}`).join(' ')}`.toLowerCase();
    return haystack.includes(q);
  });
}

export function filterExplorerReports(
  reports: readonly ExplorerReportItem[],
  query: string,
  statusFilter: 'ALL' | ExplorerReportItem['status'] = 'ALL'
): ExplorerReportItem[] {
  const q = query.trim().toLowerCase();
  return reports.filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    if (!q) return true;
    return `${r.fileName} ${r.relativePath} ${r.category}`.toLowerCase().includes(q);
  });
}

export function toggleChecklistItem(
  state: ExplorerChecklistState,
  itemId: string,
  nowIso: string = new Date().toISOString()
): ExplorerChecklistState {
  const exists = state.checkedIds.includes(itemId);
  return {
    checkedIds: exists
      ? state.checkedIds.filter((id) => id !== itemId)
      : [...state.checkedIds, itemId],
    updatedAtUtc: nowIso,
  };
}

export function loadExplorerChecklist(): ExplorerChecklistState {
  try {
    if (typeof window === 'undefined') return { checkedIds: [], updatedAtUtc: null };
    const raw = window.localStorage.getItem(EXPLORER_CHECKLIST_STORAGE_KEY);
    if (!raw) return { checkedIds: [], updatedAtUtc: null };
    const parsed = JSON.parse(raw) as Partial<ExplorerChecklistState>;
    return {
      checkedIds: Array.isArray(parsed.checkedIds)
        ? parsed.checkedIds.filter((x): x is string => typeof x === 'string')
        : [],
      updatedAtUtc: typeof parsed.updatedAtUtc === 'string' ? parsed.updatedAtUtc : null,
    };
  } catch {
    return { checkedIds: [], updatedAtUtc: null };
  }
}

export function saveExplorerChecklist(state: ExplorerChecklistState): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(EXPLORER_CHECKLIST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Matches a LiveProject (e.g. PRJ-VISUAL-LEGO-STUDIO or MARK) to a known local/Tailscale
 * service endpoint so PRJ-01 can display `Mở App` + `Ping sống` controls cleanly.
 */
export function resolveProjectServiceBinding(project: {
  id: string;
  code: string;
  name: string;
  serviceUrl?: string;
  servicePort?: string;
  serviceId?: string;
}): {
  serviceId: string | null;
  portLabel: string | null;
  url: string | null;
  tailscaleUrl: string | null;
} {
  if (project.serviceUrl) {
    return {
      serviceId: project.serviceId ?? null,
      portLabel: project.servicePort ?? null,
      url: project.serviceUrl,
      tailscaleUrl: project.serviceUrl.startsWith('https://') ? project.serviceUrl : null,
    };
  }
  const hay = `${project.id} ${project.code} ${project.name}`.toUpperCase();
  if (hay.includes('LEGO')) {
    const srv = CANONICAL_12_SERVICES.find((s) => s.id === 'srv-lego-8798');
    if (srv) {
      return {
        serviceId: srv.id,
        portLabel: srv.portLabel,
        url: srv.url,
        tailscaleUrl: srv.tailscaleUrl ?? null,
      };
    }
  }
  if (hay.includes('MARK')) {
    const srv = CANONICAL_12_SERVICES.find((s) => s.id === 'srv-mark-5190');
    if (srv) {
      return {
        serviceId: srv.id,
        portLabel: srv.portLabel,
        url: srv.url,
        tailscaleUrl: srv.tailscaleUrl ?? null,
      };
    }
  }
  return { serviceId: null, portLabel: null, url: null, tailscaleUrl: null };
}

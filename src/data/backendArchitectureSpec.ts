/**
 * Pure specification & isolation auditor for the RONSHO-CENTER CONTROL
 * 5-Pillar Modular Backend Architecture and Button-to-API Contract Registry.
 *
 * Every independent backend cluster MUST strictly encapsulate 5 autonomous pillars:
 *   1. INPUT        — Schema validation, auth/actor receipt, idempotency
 *   2. RULE_PROCESS — Pure deterministic business rules, B03 policy gate, fail-closed checks
 *   3. DATABASE     — Owned SQLite WAL tables (no cross-cluster direct table writes)
 *   4. PRE_JOURNAL  — Write-ahead pre-journal intent log & deterministic boot/recovery state
 *   5. OUTPUT       — Typed envelope, provenance metadata, SSE/webhook emission
 */

export type WorkspaceDomainId = 'REPORTS' | 'AI_WORKSPACE' | 'PROJECTS';

export type BackendPillarKey =
  | 'INPUT'
  | 'RULE_PROCESS'
  | 'DATABASE'
  | 'PRE_JOURNAL'
  | 'OUTPUT';

export type ContractBindingStatus =
  | 'BOUND_VERIFIED'
  | 'FALLBACK_DEMO_READY'
  | 'PENDING_REAL_ALLOCATOR';

export interface BackendPillarSpec {
  key: BackendPillarKey;
  titleVi: string;
  titleEn: string;
  ownerModule: string;
  contractSummaryVi: string;
  contractSummaryEn: string;
  artifacts: string[];
  health: 'ISOLATED_OK' | 'NEEDS_SEAL' | 'DEGRADED';
}

export interface BackendClusterSpec {
  id: string;
  code: string;
  domainId: WorkspaceDomainId;
  nameVi: string;
  nameEn: string;
  servicePort: string;
  descriptionVi: string;
  descriptionEn: string;
  ownedTables: string[];
  preJournalFile: string;
  bootStateKey: string;
  isolationStatus: 'ISOLATED' | 'SHARED_READ_ONLY' | 'DRIFT_WARNING';
  pillars: Record<BackendPillarKey, BackendPillarSpec>;
}

export interface ButtonApiContract {
  id: string;
  domainId: WorkspaceDomainId;
  screenCode: string;
  screenNameVi: string;
  buttonLabelVi: string;
  buttonLabelEn: string;
  clusterId: string;
  method: 'GET' | 'POST' | 'SSE';
  endpoint: string;
  inputSchema: string;
  ruleGate: string;
  dbTarget: string;
  preJournalKey: string;
  outputContract: string;
  status: ContractBindingStatus;
}

export interface BackendClusterAuditSummary {
  totalClusters: number;
  fivePillarCompleteCount: number;
  isolatedCount: number;
  sharedTableCollisions: string[];
  totalButtonContracts: number;
  boundVerifiedCount: number;
  fallbackReadyCount: number;
  pendingAllocatorCount: number;
}

export const PILLAR_ORDER: readonly BackendPillarKey[] = [
  'INPUT',
  'RULE_PROCESS',
  'DATABASE',
  'PRE_JOURNAL',
  'OUTPUT',
] as const;

export const BACKEND_CLUSTERS: readonly BackendClusterSpec[] = [
  {
    id: 'CL-01',
    code: 'CL-EXEC',
    domainId: 'REPORTS',
    nameVi: 'Cụm Tổng quan & Đóng gói Snapshot',
    nameEn: 'Executive Snapshot & Publishing Cluster',
    servicePort: ':8814 / :8001',
    descriptionVi: 'Tổng hợp KPI điều hành, đối soát trạng thái 170 Work và xuất bản báo cáo đa định dạng.',
    descriptionEn: 'Aggregates executive KPIs, reconciles 170 Work states, and publishes multi-format reports.',
    ownedTables: ['executive_snapshots', 'report_exports'],
    preJournalFile: 'journal/cl01_exec_boot.wal',
    bootStateKey: 'boot.cl01.last_verified_snapshot_sha',
    isolationStatus: 'ISOLATED',
    pillars: {
      INPUT: {
        key: 'INPUT',
        titleVi: '1. Input (Cổng nhận)',
        titleEn: '1. Input',
        ownerModule: 'exec_input_validator.py',
        contractSummaryVi: 'Kiểm tra tham số query, phiên bản snapshot và chữ ký nguồn JSON.',
        contractSummaryEn: 'Validates query params, snapshot schema version, and source signature.',
        artifacts: ['GET /report.json', 'POST /reports/export'],
        health: 'ISOLATED_OK',
      },
      RULE_PROCESS: {
        key: 'RULE_PROCESS',
        titleVi: '2. Rule Process (Xử lý luật)',
        titleEn: '2. Rule Process',
        ownerModule: 'exec_reconcile_rules.py',
        contractSummaryVi: 'Bất biến tách 4 trạng thái Work (DONE ≠ VERIFIED ≠ ACCEPTED) và cấm ép null thành 0.',
        contractSummaryEn: 'Enforces 4-state Work separation and forbids coercing null metrics to 0.',
        artifacts: ['computeWorkStateMatrix()', 'formatNullableMetric()'],
        health: 'ISOLATED_OK',
      },
      DATABASE: {
        key: 'DATABASE',
        titleVi: '3. Database (Lưu DB)',
        titleEn: '3. Database',
        ownerModule: 'b07_exec_repo.py',
        contractSummaryVi: 'Đọc/ghi độc lập vào bảng executive_snapshots và report_exports trên SQLite WAL.',
        contractSummaryEn: 'Reads/writes exclusively to executive_snapshots & report_exports in SQLite WAL.',
        artifacts: ['aios.db::executive_snapshots', 'aios.db::report_exports'],
        health: 'ISOLATED_OK',
      },
      PRE_JOURNAL: {
        key: 'PRE_JOURNAL',
        titleVi: '4. Pre-Journal & State Boot',
        titleEn: '4. Pre-Journal & Boot',
        ownerModule: 'cl01_prejournal_boot.py',
        contractSummaryVi: 'Ghi nhật ký tiền ghi trước khi niêm phong snapshot và nạp lại trạng thái sạch khi khởi động.',
        contractSummaryEn: 'Writes pre-commit journal before snapshot seal and hydrates clean boot state.',
        artifacts: ['journal/cl01_exec_boot.wal', 'boot.cl01.last_verified_snapshot_sha'],
        health: 'ISOLATED_OK',
      },
      OUTPUT: {
        key: 'OUTPUT',
        titleVi: '5. Output (Đầu ra)',
        titleEn: '5. Output',
        ownerModule: 'exec_output_serializer.py',
        contractSummaryVi: 'Trả JSON có gắn provenance (Demo/Live/Imported), CSV UTF-8 BOM và HTML/PDF.',
        contractSummaryEn: 'Emits provenance-tagged JSON, UTF-8 BOM CSV, and printable HTML/PDF.',
        artifacts: ['ExecutiveSnapshotDTO', 'ExportBundleDTO'],
        health: 'ISOLATED_OK',
      },
    },
  },
  {
    id: 'CL-02',
    code: 'CL-RISK',
    domainId: 'REPORTS',
    nameVi: 'Cụm Auto-Verify A2A & Leo thang Rủi ro',
    nameEn: 'A2A Auto-Verify & Risk Escalation Cluster',
    servicePort: ':8001 / :18789',
    descriptionVi: 'Tự động đẩy hồ sơ kỹ thuật qua pipeline A2A để kiểm định chéo, chỉ leo thang Risk/P0 lên Ron.',
    descriptionEn: 'Auto-dispatches routine checks through A2A verification pipeline; escalates only Risk/P0 to Ron.',
    ownedTables: ['decision_dossiers', 'work_verifications', 'risk_escalations'],
    preJournalFile: 'journal/cl02_verify_intent.wal',
    bootStateKey: 'boot.cl02.pending_t4_risk_cursor',
    isolationStatus: 'ISOLATED',
    pillars: {
      INPUT: {
        key: 'INPUT',
        titleVi: '1. Input (Cổng nhận)',
        titleEn: '1. Input',
        ownerModule: 'verify_input_guard.py',
        contractSummaryVi: 'Nhận Work ID, hồ sơ quyết định, chữ ký T4 và kiểm tra idempotency_key.',
        contractSummaryEn: 'Validates Work ID, decision payload, T4 signature, and idempotency_key.',
        artifacts: ['POST /a2a/v1/verify-pipeline', 'POST /decisions/:id/resolve'],
        health: 'ISOLATED_OK',
      },
      RULE_PROCESS: {
        key: 'RULE_PROCESS',
        titleVi: '2. Rule Process (Xử lý luật)',
        titleEn: '2. Rule Process',
        ownerModule: 'b03_gp07_policy.py',
        contractSummaryVi: 'Luật khác họ mô hình (Builder ≠ Verifier), tự duyệt P1 an toàn, khóa cứng P0 chờ Ron.',
        contractSummaryEn: 'Enforces cross-family GP-07 check, auto-clears safe P1, fail-closes P0 for Ron.',
        artifacts: ['runA2AAutoVerifySweep()', 'Master §0.2 C1'],
        health: 'ISOLATED_OK',
      },
      DATABASE: {
        key: 'DATABASE',
        titleVi: '3. Database (Lưu DB)',
        titleEn: '3. Database',
        ownerModule: 'b07_verdict_repo.py',
        contractSummaryVi: 'Lưu phán quyết T4, biên lai GP-07 và nhật ký leo thang rủi ro tách biệt hoàn toàn.',
        contractSummaryEn: 'Persists T4 rulings, GP-07 receipts, and risk escalation ledger in owned tables.',
        artifacts: ['aios.db::decision_dossiers', 'aios.db::work_verifications'],
        health: 'ISOLATED_OK',
      },
      PRE_JOURNAL: {
        key: 'PRE_JOURNAL',
        titleVi: '4. Pre-Journal & State Boot',
        titleEn: '4. Pre-Journal & Boot',
        ownerModule: 'cl02_prejournal_recovery.py',
        contractSummaryVi: 'Lưu ý định kiểm định trước khi gọi A2A; khôi phục chính xác hàng đợi đang chạy khi sập nguồn.',
        contractSummaryEn: 'Logs verification intent prior to A2A call; resumes in-flight queue cleanly on reboot.',
        artifacts: ['journal/cl02_verify_intent.wal', 'boot.cl02.pending_t4_risk_cursor'],
        health: 'ISOLATED_OK',
      },
      OUTPUT: {
        key: 'OUTPUT',
        titleVi: '5. Output (Đầu ra)',
        titleEn: '5. Output',
        ownerModule: 'verdict_emitter.py',
        contractSummaryVi: 'Xuất biên lai T24/GP-07, danh sách Risk Highlight đẩy về UI và webhook cảnh báo.',
        contractSummaryEn: 'Emits T24/GP-07 receipts, Ron Risk Highlight DTO, and alert webhooks.',
        artifacts: ['A2ASweepResultDTO', 'RiskEscalationAlert'],
        health: 'ISOLATED_OK',
      },
    },
  },
  {
    id: 'CL-03',
    code: 'CL-INFRA',
    domainId: 'REPORTS',
    nameVi: 'Cụm Hạ tầng, Đo lường & Tường lửa B03',
    nameEn: 'Infra Telemetry & B03 Firewall Cluster',
    servicePort: ':8001 / :8788',
    descriptionVi: 'Đo CPU/RAM/Mạng, quét Dual Probe 10 cổng, quản trị 6 chính sách B03 và khóa tệp FCFS.',
    descriptionEn: 'Collects CPU/RAM/Net telemetry, runs 10-port Dual Probes, enforces B03 policies & FCFS locks.',
    ownedTables: ['telemetry_samples', 'service_probes', 'file_locks_fcfs', 'security_incidents'],
    preJournalFile: 'journal/cl03_lock_fencing.wal',
    bootStateKey: 'boot.cl03.fencing_epoch_counter',
    isolationStatus: 'DRIFT_WARNING',
    pillars: {
      INPUT: {
        key: 'INPUT',
        titleVi: '1. Input (Cổng nhận)',
        titleEn: '1. Input',
        ownerModule: 'probe_input_gateway.py',
        contractSummaryVi: 'Nhận yêu cầu quét 10 cổng, khóa tệp kèm fencing_token và đọc cảm biến phần cứng.',
        contractSummaryEn: 'Accepts 10-port probe triggers, lock acquisitions with fencing_token, and host metrics.',
        artifacts: ['GET /health/pulse', 'POST /locks/acquire'],
        health: 'ISOLATED_OK',
      },
      RULE_PROCESS: {
        key: 'RULE_PROCESS',
        titleVi: '2. Rule Process (Xử lý luật)',
        titleEn: '2. Rule Process',
        ownerModule: 'b03_firewall_engine.py',
        contractSummaryVi: 'Chạy 6 luật B03, phát hiện Pulse HTTP 200 nhưng DEGRADED và chặn token cũ (OW09).',
        contractSummaryEn: 'Evaluates 6 B03 rules, detects HTTP 200 DEGRADED semantic state, blocks stale tokens.',
        artifacts: ['evaluate_six_policies()', 'verify_fenced_write()'],
        health: 'DEGRADED',
      },
      DATABASE: {
        key: 'DATABASE',
        titleVi: '3. Database (Lưu DB)',
        titleEn: '3. Database',
        ownerModule: 'b06_lock_telemetry_repo.py',
        contractSummaryVi: 'Lưu lịch sử đo lường, bảng khóa tệp FCFS và 8 lỗ hổng GAP độc lập.',
        contractSummaryEn: 'Stores telemetry rings, FCFS lock table, and GAP incident registry.',
        artifacts: ['aios.db::file_locks_fcfs', 'aios.db::telemetry_samples'],
        health: 'ISOLATED_OK',
      },
      PRE_JOURNAL: {
        key: 'PRE_JOURNAL',
        titleVi: '4. Pre-Journal & State Boot',
        titleEn: '4. Pre-Journal & Boot',
        ownerModule: 'cl03_epoch_boot.py',
        contractSummaryVi: 'Tăng đơn điệu fencing_epoch trong Pre-Journal để chống ghi đè sau khi restart daemon.',
        contractSummaryEn: 'Monotonically increments fencing_epoch in pre-journal to block stale writes after reboot.',
        artifacts: ['journal/cl03_lock_fencing.wal', 'boot.cl03.fencing_epoch_counter'],
        health: 'NEEDS_SEAL',
      },
      OUTPUT: {
        key: 'OUTPUT',
        titleVi: '5. Output (Đầu ra)',
        titleEn: '5. Output',
        ownerModule: 'infra_telemetry_stream.py',
        contractSummaryVi: 'Phát luồng CPU/RAM/Mạng 1.5s, bảng kết quả Dual Probe và bộ đệm Log CSV/JSON.',
        contractSummaryEn: 'Streams 1.5s host telemetry, Dual Probe matrix, and CSV/JSON log buffers.',
        artifacts: ['PulseHealthDTO', 'TelemetryRingDTO'],
        health: 'ISOLATED_OK',
      },
    },
  },
  {
    id: 'CL-04',
    code: 'CL-A2A',
    domainId: 'AI_WORKSPACE',
    nameVi: 'Cụm Tác nhân AI & Điều phối Multi-Agent A2A',
    nameEn: 'AI Agents & A2A Orchestration Cluster',
    servicePort: ':8001/a2a · :18789',
    descriptionVi: 'Quản lý 9 phiên đa bề mặt, danh bạ 6 AI GRP-EXEC-CORE, nối ca OW23 và điều phối Gantt.',
    descriptionEn: 'Manages 9 multi-surface sessions, 6-AI GRP-EXEC-CORE directory, OW23 handoffs & Gantt runs.',
    ownedTables: ['ai_sessions', 'a2a_actors', 'a2a_tasks', 'a2a_dlq'],
    preJournalFile: 'journal/cl04_a2a_dispatch.wal',
    bootStateKey: 'boot.cl04.active_hop_checkpoints',
    isolationStatus: 'ISOLATED',
    pillars: {
      INPUT: {
        key: 'INPUT',
        titleVi: '1. Input (Cổng nhận)',
        titleEn: '1. Input',
        ownerModule: 'a2a_jsonrpc_ingress.py',
        contractSummaryVi: 'Nhận lệnh JSON-RPC A2A, kiểm tra Agent Card và xác thực Actor Receipt.',
        contractSummaryEn: 'Validates A2A JSON-RPC payloads, Agent Card schema, and Actor Receipt.',
        artifacts: ['POST :18789/a2a/v1', 'GET /.well-known/agent-card.json'],
        health: 'ISOLATED_OK',
      },
      RULE_PROCESS: {
        key: 'RULE_PROCESS',
        titleVi: '2. Rule Process (Xử lý luật)',
        titleEn: '2. Rule Process',
        ownerModule: 'a2a_hop_router.py',
        contractSummaryVi: 'Giới hạn max_hop ≤ 4, tự nối ca OW23 khi ngữ cảnh ≥ 80% và tách họ Builder/Verifier.',
        contractSummaryEn: 'Enforces max_hop ≤ 4, triggers OW23 at ≥ 80% context, separates Builder/Verifier.',
        artifacts: ['buildOrchestrationRun()', 'evaluateOW23Handoff()'],
        health: 'ISOLATED_OK',
      },
      DATABASE: {
        key: 'DATABASE',
        titleVi: '3. Database (Lưu DB)',
        titleEn: '3. Database',
        ownerModule: 'b04_a2a_repo.py',
        contractSummaryVi: 'Lưu danh bạ 6 tác nhân, bảng tác vụ bất đồng bộ và hàng đợi lỗi DLQ.',
        contractSummaryEn: 'Persists 6-actor registry, async A2A task ledger, and retryable DLQ queue.',
        artifacts: ['aios.db::a2a_tasks', 'aios.db::a2a_dlq'],
        health: 'ISOLATED_OK',
      },
      PRE_JOURNAL: {
        key: 'PRE_JOURNAL',
        titleVi: '4. Pre-Journal & State Boot',
        titleEn: '4. Pre-Journal & Boot',
        ownerModule: 'cl04_hop_checkpoint_boot.py',
        contractSummaryVi: 'Ghi checkpoint trước mỗi hop A2A để nối lại đúng bước khi AI CLI bị ngắt phiên.',
        contractSummaryEn: 'Journals pre-hop checkpoints so interrupted CLI/Web agents resume at exact hop.',
        artifacts: ['journal/cl04_a2a_dispatch.wal', 'boot.cl04.active_hop_checkpoints'],
        health: 'ISOLATED_OK',
      },
      OUTPUT: {
        key: 'OUTPUT',
        titleVi: '5. Output (Đầu ra)',
        titleEn: '5. Output',
        ownerModule: 'a2a_wire_emitter.py',
        contractSummaryVi: 'Phát timeline Gantt, trạng thái Wire Log, gói bàn giao Appendix C và thông báo đẩy.',
        contractSummaryEn: 'Emits Gantt span payloads, Wire Log frames, Appendix C packets, and push events.',
        artifacts: ['GanttRunDTO', 'WireEventFrame'],
        health: 'ISOLATED_OK',
      },
    },
  },
  {
    id: 'CL-05',
    code: 'CL-TRACE',
    domainId: 'AI_WORKSPACE',
    nameVi: 'Cụm Truy vết Live SSE & Kiểm tra Tuân thủ',
    nameEn: 'Live Trace SSE & Compliance Audit Cluster',
    servicePort: ':8001/traces',
    descriptionVi: 'Đẩy luồng sự kiện công cụ AI thời gian thực (v2.9.2), phân trang lịch sử và đối soát 5 luật.',
    descriptionEn: 'Streams real-time AI tool traces (v2.9.2), paginates history, and evaluates 5 compliance rules.',
    ownedTables: ['agent_traces', 'trace_compliance_checks'],
    preJournalFile: 'journal/cl05_sse_cursor.wal',
    bootStateKey: 'boot.cl05.sse_last_event_id',
    isolationStatus: 'ISOLATED',
    pillars: {
      INPUT: {
        key: 'INPUT',
        titleVi: '1. Input (Cổng nhận)',
        titleEn: '1. Input',
        ownerModule: 'trace_ingest_api.py',
        contractSummaryVi: 'Tiếp nhận sự kiện gọi tool từ 10 nguồn AI, lọc phân trang (limit/offset/since_days).',
        contractSummaryEn: 'Ingests tool telemetry from 10 AI sources and validates pagination query filters.',
        artifacts: ['GET /traces/recent', 'SSE /traces/stream'],
        health: 'ISOLATED_OK',
      },
      RULE_PROCESS: {
        key: 'RULE_PROCESS',
        titleVi: '2. Rule Process (Xử lý luật)',
        titleEn: '2. Rule Process',
        ownerModule: 'trace_compliance_engine.py',
        contractSummaryVi: 'Kiểm tra 5 luật tuân thủ: ACTOR_ID, phạm vi tool, biên lai T24, fencing token, độ trễ P95.',
        contractSummaryEn: 'Evaluates 5 rules: ACTOR_ID, tool allowlist, T24 receipt, fencing token, P95 latency.',
        artifacts: ['evaluateTraceCompliance()', 'buildOperationalExplanationVi()'],
        health: 'ISOLATED_OK',
      },
      DATABASE: {
        key: 'DATABASE',
        titleVi: '3. Database (Lưu DB)',
        titleEn: '3. Database',
        ownerModule: 'trace_ledger_repo.py',
        contractSummaryVi: 'Lưu bảng chỉ mục agent_traces (1.481+ dòng) và biên bản kiểm tra tuân thủ.',
        contractSummaryEn: 'Stores indexed agent_traces ledger (1,481+ rows) and compliance audit reports.',
        artifacts: ['aios.db::agent_traces', 'aios.db::trace_compliance_checks'],
        health: 'ISOLATED_OK',
      },
      PRE_JOURNAL: {
        key: 'PRE_JOURNAL',
        titleVi: '4. Pre-Journal & State Boot',
        titleEn: '4. Pre-Journal & Boot',
        ownerModule: 'cl05_sse_replay_boot.py',
        contractSummaryVi: 'Ghi Last-Event-ID trước khi đẩy SSE giúp client tự nối lại không mất dòng nào.',
        contractSummaryEn: 'Persists Last-Event-ID cursor before SSE push for lossless client reconnect.',
        artifacts: ['journal/cl05_sse_cursor.wal', 'boot.cl05.sse_last_event_id'],
        health: 'ISOLATED_OK',
      },
      OUTPUT: {
        key: 'OUTPUT',
        titleVi: '5. Output (Đầu ra)',
        titleEn: '5. Output',
        ownerModule: 'trace_sse_broadcaster.py',
        contractSummaryVi: 'Phát EventSource SSE, kết quả kiểm tra inline 3 thẻ (Tuân thủ/Diff/JSON) và CSV BOM.',
        contractSummaryEn: 'Broadcasts SSE events, inline 3-card audit payload (Compliance/Diff/JSON), and BOM CSV.',
        artifacts: ['TraceRecordDTO', 'ComplianceReportDTO'],
        health: 'ISOLATED_OK',
      },
    },
  },
  {
    id: 'CL-06',
    code: 'CL-PRJ',
    domainId: 'PROJECTS',
    nameVi: 'Cụm Quản trị Dự án Sống, Work & Tri thức',
    nameEn: 'Live Projects, Work Board & Knowledge Cluster',
    servicePort: ':8001/work · :5174',
    descriptionVi: 'Vận hành các dự án sống, 170 Work chuẩn (Kanban/DAG/Chuyển ca), 24 OW và kho tài sản :5174.',
    descriptionEn: 'Runs live operational projects, 170 canonical Works (Kanban/DAG/Handoff), 24 OWs & :5174 assets.',
    ownedTables: ['live_projects', 'canonical_works', 'shift_handoffs', 'operational_workflows'],
    preJournalFile: 'journal/cl06_work_transition.wal',
    bootStateKey: 'boot.cl06.shift_board_epoch',
    isolationStatus: 'ISOLATED',
    pillars: {
      INPUT: {
        key: 'INPUT',
        titleVi: '1. Input (Cổng nhận)',
        titleEn: '1. Input',
        ownerModule: 'work_command_ingress.py',
        contractSummaryVi: 'Nhận yêu cầu tạo/cập nhật dự án sống, chuyển trạng thái Work và bàn giao ca.',
        contractSummaryEn: 'Validates live project mutations, Work state transitions, and shift handoff packets.',
        artifacts: ['GET /work/shift-board', 'POST /work/handoff'],
        health: 'ISOLATED_OK',
      },
      RULE_PROCESS: {
        key: 'RULE_PROCESS',
        titleVi: '2. Rule Process (Xử lý luật)',
        titleEn: '2. Rule Process',
        ownerModule: 'b02_work_state_machine.py',
        contractSummaryVi: 'Kiểm soát đồ thị phụ thuộc DAG (chặn Q0), ràng buộc bằng chứng E0–E5 và hợp đồng 24 OW.',
        contractSummaryEn: 'Enforces DAG dependency gates (Q0), E0–E5 evidence thresholds, and 24 OW contracts.',
        artifacts: ['validateDagTransition()', 'checkFirstSliceGate()'],
        health: 'ISOLATED_OK',
      },
      DATABASE: {
        key: 'DATABASE',
        titleVi: '3. Database (Lưu DB)',
        titleEn: '3. Database',
        ownerModule: 'b07_work_project_repo.py',
        contractSummaryVi: 'Lưu danh mục dự án sống, sổ 170 Work, biên bản chuyển ca và danh mục 24 OW.',
        contractSummaryEn: 'Persists live projects, 170-Work registry, shift handoffs, and 24 OW catalog.',
        artifacts: ['aios.db::live_projects', 'aios.db::canonical_works'],
        health: 'ISOLATED_OK',
      },
      PRE_JOURNAL: {
        key: 'PRE_JOURNAL',
        titleVi: '4. Pre-Journal & State Boot',
        titleEn: '4. Pre-Journal & Boot',
        ownerModule: 'cl06_shift_boot.py',
        contractSummaryVi: 'Ghi Pre-Journal trước mọi chuyển trạng thái Kanban/Work và khôi phục ca làm việc hiện tại.',
        contractSummaryEn: 'Journals every Work/Kanban state change pre-commit and restores active shift on boot.',
        artifacts: ['journal/cl06_work_transition.wal', 'boot.cl06.shift_board_epoch'],
        health: 'ISOLATED_OK',
      },
      OUTPUT: {
        key: 'OUTPUT',
        titleVi: '5. Output (Đầu ra)',
        titleEn: '5. Output',
        ownerModule: 'project_view_projector.py',
        contractSummaryVi: 'Xuất dữ liệu dự án sống, bảng Kanban, sơ đồ DAG và tài liệu SOP/Freeze Docs.',
        contractSummaryEn: 'Projects live project summaries, Kanban boards, DAG graphs, and SOP/Freeze docs.',
        artifacts: ['ProjectBoardDTO', 'DagGraphDTO'],
        health: 'ISOLATED_OK',
      },
    },
  },
];

export const BUTTON_API_CONTRACTS: readonly ButtonApiContract[] = [
  {
    id: 'BTN-01',
    domainId: 'REPORTS',
    screenCode: 'RPT-01',
    screenNameVi: 'Tổng quan Điều hành',
    buttonLabelVi: 'Xuất CSV (Đo lường & KPI)',
    buttonLabelEn: 'Export CSV (KPI Snapshot)',
    clusterId: 'CL-01',
    method: 'GET',
    endpoint: 'GET :8814/report.json → Client BOM CSV',
    inputSchema: 'SnapshotQuery { mode, captureAt }',
    ruleGate: 'Bất biến không ép null thành 0',
    dbTarget: 'executive_snapshots (RO)',
    preJournalKey: 'boot.cl01.last_verified_snapshot_sha',
    outputContract: 'UTF-8 BOM CSV + provenance header',
    status: 'BOUND_VERIFIED',
  },
  {
    id: 'BTN-02',
    domainId: 'REPORTS',
    screenCode: 'RPT-02',
    screenNameVi: 'Rủi ro & Phán quyết Ron',
    buttonLabelVi: 'Chạy Auto-Verify A2A (50+ hồ sơ)',
    buttonLabelEn: 'Run A2A Auto-Verify Pipeline',
    clusterId: 'CL-02',
    method: 'POST',
    endpoint: 'POST :8001/a2a/v1/verify-pipeline',
    inputSchema: 'AutoVerifyReq { decisionIds[], queueIds[], idempotencyKey }',
    ruleGate: 'GP-07 khác họ (GEMINI → CODEX) · Chỉ leo thang Risk/P0',
    dbTarget: 'work_verifications + risk_escalations',
    preJournalKey: 'journal/cl02_verify_intent.wal',
    outputContract: 'A2ASweepResultDTO { autoCleared, escalatedRisks[] }',
    status: 'FALLBACK_DEMO_READY',
  },
  {
    id: 'BTN-03',
    domainId: 'REPORTS',
    screenCode: 'RPT-02',
    screenNameVi: 'Rủi ro & Phán quyết Ron',
    buttonLabelVi: 'Phê duyệt T4 / Từ chối (Hồ sơ Risk)',
    buttonLabelEn: 'T4 Sovereign Approve / Reject',
    clusterId: 'CL-02',
    method: 'POST',
    endpoint: 'POST :8001/decisions/:id/resolve',
    inputSchema: 'T4RulingReq { decisionId, action, optionId, ronSignature }',
    ruleGate: 'Master §0.2 C1 — Bắt buộc Human Sovereign cho P0',
    dbTarget: 'decision_dossiers',
    preJournalKey: 'boot.cl02.pending_t4_risk_cursor',
    outputContract: 'DecisionReceiptDTO + Audit Event',
    status: 'PENDING_REAL_ALLOCATOR',
  },
  {
    id: 'BTN-04',
    domainId: 'REPORTS',
    screenCode: 'RPT-03',
    screenNameVi: 'Hạ tầng & An ninh',
    buttonLabelVi: 'Quét 10 Cổng (Dual Probe Sweep)',
    buttonLabelEn: 'Run 10-Port Dual Probe Sweep',
    clusterId: 'CL-03',
    method: 'GET',
    endpoint: 'GET :8001/health/pulse + Dual Probe (:5174/:8788/:8814/:18789)',
    inputSchema: 'ProbeSweepReq { ports[], timeoutMs }',
    ruleGate: 'Phát hiện HTTP 200 ≠ Khỏe (Pulse DEGRADED)',
    dbTarget: 'service_probes + telemetry_samples',
    preJournalKey: 'journal/cl03_lock_fencing.wal',
    outputContract: 'DualProbeMatrixDTO { localMs, tailscaleStatus }',
    status: 'FALLBACK_DEMO_READY',
  },
  {
    id: 'BTN-05',
    domainId: 'REPORTS',
    screenCode: 'RPT-03',
    screenNameVi: 'Hạ tầng & An ninh',
    buttonLabelVi: 'Mô phỏng Tranh chấp Khóa FCFS (OW09)',
    buttonLabelEn: 'Simulate FCFS Lock Contention (OW09)',
    clusterId: 'CL-03',
    method: 'POST',
    endpoint: 'POST :8001/locks/simulate-fencing',
    inputSchema: 'LockSimReq { actorA, actorB, tokenEpoch, scopeFile }',
    ruleGate: 'B06.verify_fenced_write — Chặn stale token tuyệt đối',
    dbTarget: 'file_locks_fcfs',
    preJournalKey: 'boot.cl03.fencing_epoch_counter',
    outputContract: 'LockVerdictDTO { allowed, rejectedReason }',
    status: 'BOUND_VERIFIED',
  },
  {
    id: 'BTN-06',
    domainId: 'REPORTS',
    screenCode: 'RPT-04',
    screenNameVi: 'Kiến trúc & Backend 5-Trụ',
    buttonLabelVi: 'Xuất SHA CSV & Kiểm định 5-Trụ',
    buttonLabelEn: 'Export SHA CSV & 5-Pillar Audit',
    clusterId: 'CL-01',
    method: 'GET',
    endpoint: 'GET :5174/manifest.json + /api/architecture/audit',
    inputSchema: 'ArchAuditQuery { includeBlocks, includeAssets }',
    ruleGate: 'Đối chiếu SHA-256 10 Core Blocks (GAP03) & Isolation Check',
    dbTarget: 'executive_snapshots (RO)',
    preJournalKey: 'boot.cl01.last_verified_snapshot_sha',
    outputContract: 'SHAInventoryCSV + ClusterIsolationSummary',
    status: 'BOUND_VERIFIED',
  },
  {
    id: 'BTN-07',
    domainId: 'REPORTS',
    screenCode: 'RPT-05',
    screenNameVi: 'Xuất bản Báo cáo',
    buttonLabelVi: 'Xuất Báo cáo HTML / CSV / JSON / PDF',
    buttonLabelEn: 'Publish HTML / CSV / JSON / PDF',
    clusterId: 'CL-01',
    method: 'POST',
    endpoint: 'POST :8814/reports/export',
    inputSchema: 'PublishReq { modeId, format, viewportPreset }',
    ruleGate: 'Bắt buộc đính nhãn Provenance & Git HEAD',
    dbTarget: 'report_exports',
    preJournalKey: 'journal/cl01_exec_boot.wal',
    outputContract: 'Binary Blob / Printable A4 Stream',
    status: 'BOUND_VERIFIED',
  },
  {
    id: 'BTN-08',
    domainId: 'AI_WORKSPACE',
    screenCode: 'AI-01',
    screenNameVi: 'Tác nhân AI & Điều phối A2A',
    buttonLabelVi: 'Gửi lệnh Điều phối A2A (Multi-Hop Gantt)',
    buttonLabelEn: 'Dispatch A2A Orchestration Run',
    clusterId: 'CL-04',
    method: 'POST',
    endpoint: 'POST :18789/a2a/v1 (JSON-RPC message/send)',
    inputSchema: 'A2ADispatchReq { prompt, leadActor, targetActors[], maxHop<=4 }',
    ruleGate: 'max_hop ≤ 4 · Bắt buộc hop cuối là CODEX_EXEC GP-07',
    dbTarget: 'a2a_tasks + a2a_actors',
    preJournalKey: 'journal/cl04_a2a_dispatch.wal',
    outputContract: 'GanttRunDTO { taskId, spans[], verdict }',
    status: 'FALLBACK_DEMO_READY',
  },
  {
    id: 'BTN-09',
    domainId: 'AI_WORKSPACE',
    screenCode: 'AI-01',
    screenNameVi: 'Tác nhân AI & Điều phối A2A',
    buttonLabelVi: 'Sao chép Gói Chuyển ca OW23 (Context ≥ 80%)',
    buttonLabelEn: 'Generate OW23 Context Handoff Packet',
    clusterId: 'CL-04',
    method: 'POST',
    endpoint: 'POST :8001/a2a/handoff/ow23',
    inputSchema: 'OW23Req { sourceSession, contextPct, hopCount }',
    ruleGate: 'Fail-Closed nếu hop > 3 · Trigger nối ca khi context ≥ 80%',
    dbTarget: 'ai_sessions',
    preJournalKey: 'boot.cl04.active_hop_checkpoints',
    outputContract: 'AppendixCHandoffEnvelope (JSON)',
    status: 'BOUND_VERIFIED',
  },
  {
    id: 'BTN-10',
    domainId: 'AI_WORKSPACE',
    screenCode: 'AI-02',
    screenNameVi: 'Kiểm định Giao thức A2A',
    buttonLabelVi: 'Thử lại DLQ / Hủy Tác vụ A2A',
    buttonLabelEn: 'Retry DLQ / Cancel A2A Task',
    clusterId: 'CL-04',
    method: 'POST',
    endpoint: 'POST :8001/a2a/live/dlq/:id/retry · /tasks/:id/cancel',
    inputSchema: 'TaskMutateReq { taskId, reason, actorId }',
    ruleGate: 'Chặn retry vượt trần B10 · Ghi biên lai Wire Log',
    dbTarget: 'a2a_dlq + a2a_tasks',
    preJournalKey: 'journal/cl04_a2a_dispatch.wal',
    outputContract: 'TaskStateDTO + WireEventFrame',
    status: 'FALLBACK_DEMO_READY',
  },
  {
    id: 'BTN-11',
    domainId: 'AI_WORKSPACE',
    screenCode: 'AI-03',
    screenNameVi: 'Truy vết Live SSE',
    buttonLabelVi: 'Kiểm tra Tuân thủ 5 Luật (Inline Card 3)',
    buttonLabelEn: 'Run 5-Rule Trace Compliance Check',
    clusterId: 'CL-05',
    method: 'POST',
    endpoint: 'POST :8001/traces/:id/compliance-check',
    inputSchema: 'TraceAuditReq { traceId, allowedTools[], fencingToken }',
    ruleGate: '5 luật: ACTOR_ID, Tool Scope, Biên lai T24, Fencing, P95',
    dbTarget: 'trace_compliance_checks',
    preJournalKey: 'boot.cl05.sse_last_event_id',
    outputContract: 'ComplianceReportDTO (Inline Verdict + Diff + JSON)',
    status: 'BOUND_VERIFIED',
  },
  {
    id: 'BTN-12',
    domainId: 'AI_WORKSPACE',
    screenCode: 'AI-03',
    screenNameVi: 'Truy vết Live SSE',
    buttonLabelVi: 'Luồng LIVE SSE / Tải thêm +150 & +500',
    buttonLabelEn: 'LIVE SSE Stream / Paginate +150 & +500',
    clusterId: 'CL-05',
    method: 'SSE',
    endpoint: 'SSE :8001/traces/stream · GET /traces/recent?limit=150',
    inputSchema: 'TracePageQuery { limit, offset, since_days }',
    ruleGate: 'Phân trang thực AIOS.db · Fallback Demo an toàn khi offline',
    dbTarget: 'agent_traces',
    preJournalKey: 'journal/cl05_sse_cursor.wal',
    outputContract: 'SSE Stream + PaginatedTraceEnvelope',
    status: 'FALLBACK_DEMO_READY',
  },
  {
    id: 'BTN-13',
    domainId: 'PROJECTS',
    screenCode: 'PRJ-01',
    screenNameVi: 'Quản trị Dự án & Work',
    buttonLabelVi: 'Lọc Dự án Sống / Mở Chuyển giao ca',
    buttonLabelEn: 'Filter Live Project / Shift Handoff',
    clusterId: 'CL-06',
    method: 'GET',
    endpoint: 'GET :8001/work/shift-board?project=:id',
    inputSchema: 'ProjectWorkQuery { projectId, statusFilter, search }',
    ruleGate: 'Tách biệt 170 Work chuẩn và 50 Verifier Queue',
    dbTarget: 'live_projects + canonical_works',
    preJournalKey: 'boot.cl06.shift_board_epoch',
    outputContract: 'ProjectBoardDTO (List / Kanban / DAG)',
    status: 'BOUND_VERIFIED',
  },
  {
    id: 'BTN-14',
    domainId: 'PROJECTS',
    screenCode: 'PRJ-02',
    screenNameVi: 'Quy trình & Tri thức',
    buttonLabelVi: 'Mở Hợp đồng 24 OW & 11 Hồ sơ Bàn giao',
    buttonLabelEn: 'Inspect 24 OW Contracts & 11 Freeze Docs',
    clusterId: 'CL-06',
    method: 'GET',
    endpoint: 'GET :5174/docs/freeze-index + /workflows/ow24',
    inputSchema: 'KnowledgeQuery { cycle, priority, docId }',
    ruleGate: 'Giữ nguyên nhãn PROPOSED_24_NOT_ACCEPTED khi chưa duyệt T4',
    dbTarget: 'operational_workflows',
    preJournalKey: 'journal/cl06_work_transition.wal',
    outputContract: 'WorkflowCatalogDTO + FreezeDocMetadata',
    status: 'PENDING_REAL_ALLOCATOR',
  },
];

/**
 * Audits all backend clusters for 5-pillar completeness, database table isolation
 * (no two clusters writing to the same table), and button-to-API contract coverage.
 */
export function auditBackendClusters(
  clusters: readonly BackendClusterSpec[] = BACKEND_CLUSTERS,
  contracts: readonly ButtonApiContract[] = BUTTON_API_CONTRACTS
): BackendClusterAuditSummary {
  const tableOwners = new Map<string, string[]>();
  let fivePillarCompleteCount = 0;
  let isolatedCount = 0;

  for (const cluster of clusters) {
    const hasAllFive = PILLAR_ORDER.every((pillarKey) => {
      const p = cluster.pillars[pillarKey];
      return Boolean(p && p.ownerModule && p.artifacts.length > 0);
    });
    if (hasAllFive) fivePillarCompleteCount += 1;
    if (cluster.isolationStatus === 'ISOLATED') isolatedCount += 1;

    for (const table of cluster.ownedTables) {
      const owners = tableOwners.get(table) ?? [];
      owners.push(cluster.id);
      tableOwners.set(table, owners);
    }
  }

  const sharedTableCollisions: string[] = [];
  for (const [table, owners] of tableOwners.entries()) {
    if (owners.length > 1) {
      sharedTableCollisions.push(`${table} (${owners.join(', ')})`);
    }
  }

  const boundVerifiedCount = contracts.filter((c) => c.status === 'BOUND_VERIFIED').length;
  const fallbackReadyCount = contracts.filter((c) => c.status === 'FALLBACK_DEMO_READY').length;
  const pendingAllocatorCount = contracts.filter((c) => c.status === 'PENDING_REAL_ALLOCATOR').length;

  return {
    totalClusters: clusters.length,
    fivePillarCompleteCount,
    isolatedCount,
    sharedTableCollisions,
    totalButtonContracts: contracts.length,
    boundVerifiedCount,
    fallbackReadyCount,
    pendingAllocatorCount,
  };
}

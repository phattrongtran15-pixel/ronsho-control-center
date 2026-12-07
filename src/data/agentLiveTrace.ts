import type {
  AgentTraceRecord,
  TraceActionKind,
  TraceAiSource,
  TraceConcreteAiSource,
  TraceEnvKind,
  TraceFilterCriteria,
  TraceLifecycleStage,
  TracePermission,
  TraceSortMode,
  TraceStatus,
  TraceTimeWindow,
} from '../types/agentLiveTrace';

export const TRACE_BRIDGE_BASE = 'http://127.0.0.1:8001';
export const TRACE_RECENT_URL = `${TRACE_BRIDGE_BASE}/traces/recent`;
export const TRACE_STREAM_URL = `${TRACE_BRIDGE_BASE}/traces/stream`;

export const AI_SOURCE_LIST: readonly TraceAiSource[] = [
  'ALL AI',
  'ANTIGRAVITY',
  'GPT',
  'GEMINI',
  'CODEX',
  'CLAUDE',
  'KILO',
  'OPENCLAW',
  'OPENCODE',
  'GOOSE',
  'HERMES',
] as const;

export const CONCRETE_AI_SOURCES: readonly TraceConcreteAiSource[] = [
  'ANTIGRAVITY',
  'GPT',
  'GEMINI',
  'CODEX',
  'CLAUDE',
  'KILO',
  'OPENCLAW',
  'OPENCODE',
  'GOOSE',
  'HERMES',
] as const;

export const DEMO_TOTAL_DB_ROWS = 1480;

interface ActorBlueprint {
  ai_source: TraceConcreteAiSource;
  env: TraceEnvKind;
  actor_id: string;
  id_ai: string;
  permission: TracePermission;
  tools_allowed: string[];
  gateway_label: string;
  chat_names: string[];
  tools: { tool: string; action: TraceActionKind; target: string; workScope: string; diff?: string }[];
}

const ACTOR_BLUEPRINTS: ActorBlueprint[] = [
  {
    ai_source: 'ANTIGRAVITY',
    env: 'LOCAL',
    actor_id: 'ACTOR-ANTIGRAVITY-LOCAL-01',
    id_ai: 'AGV-01',
    permission: 'R+W+X',
    tools_allowed: ['fs.locked_write', 'ast.diff_patch', 'artifact.hash_sha256', 'lock.acquire'],
    gateway_label: 'Bridge Queue :8001 (Local Systems Writer)',
    chat_names: ['Vá khóa FCFS B03', 'Đồng bộ Agent Card A2A', 'Cập nhật fail_closed_policy.py'],
    tools: [
      {
        tool: 'ast.diff_patch',
        action: 'OPS',
        target: 'core/b03_guardrails/fail_closed_policy.py',
        workScope: 'Khóa chặn client lạ về UNKNOWN_CLIENT / READ_ONLY và xác thực fencing_token.',
        diff: [
          '--- a/core/b03_guardrails/fail_closed_policy.py',
          '+++ b/core/b03_guardrails/fail_closed_policy.py',
          '@@ -41,7 +41,11 @@ def evaluate_request(ctx: RequestContext) -> Decision:',
          '-    if not ctx.bearer_token:',
          '-        return Decision(identity="GUEST", perm="READ")',
          '+    if not ctx.bearer_token or not verify_ronsho_token(ctx.bearer_token):',
          '+        audit.emit("FAIL_CLOSED_DOWNGRADE", client=ctx.claimed_client)',
          '+        return Decision(identity="UNKNOWN_CLIENT", perm="READ_ONLY")',
          '+    if ctx.is_mutation and not lock_registry.verify_fencing(ctx.fencing_token):',
          '+        return Decision(identity=ctx.actor_id, perm="BLOCKED_STALE_TOKEN")',
          '     return Decision(identity=ctx.actor_id, perm=ctx.resolved_perm)',
        ].join('\n'),
      },
      {
        tool: 'fs.locked_write',
        action: 'OPS',
        target: 'bridge/a2a/agent_registry_exec_core.json',
        workScope: 'Ghi cấu hình 6 AI nhóm GRP-EXEC-CORE với max_hop = 4.',
        diff: [
          '--- a/bridge/a2a/agent_registry_exec_core.json',
          '+++ b/bridge/a2a/agent_registry_exec_core.json',
          '@@ -12,4 +12,6 @@',
          '   "group_id": "GRP-EXEC-CORE",',
          '-  "max_hop": 3,',
          '+  "max_hop": 4,',
          '+  "lead_actor_id": "GEMINI_EXEC",',
          '   "isolation_contract": { "task_in_artifact_out_only": true }',
        ].join('\n'),
      },
    ],
  },
  {
    ai_source: 'GEMINI',
    env: 'BRIDGE',
    actor_id: 'ACTOR-GEMINI-EXEC-ORCH-01',
    id_ai: 'GEM-01',
    permission: 'R+W+X',
    tools_allowed: ['a2a.send_message', 'a2a.get_task', 'bridge.route_group', 'ledger.read_snapshot'],
    gateway_label: 'RON-SHO Bridge HTTP (:8001/a2a)',
    chat_names: ['Điều phối GRP-EXEC-CORE', 'Chia việc Q0 Fail-Closed', 'Kiểm tra tuyến OpenClaw'],
    tools: [
      {
        tool: 'a2a.send_message',
        action: 'OPS',
        target: 'bridge://GRP-EXEC-CORE/dispatch',
        workScope: 'Phân rã nhiệm vụ thành Task-In chuẩn và gửi tới AI chuyên môn trong giới hạn max_hop = 4.',
      },
      {
        tool: 'ledger.read_snapshot',
        action: 'READ',
        target: 'aios.db/work_shift_board',
        workScope: 'Đọc trạng thái 170 Work và hàng đợi GP-07 từ sổ cái chân lý B07.',
      },
    ],
  },
  {
    ai_source: 'CODEX',
    env: 'CLI',
    actor_id: 'ACTOR-CODEX-GP07-VERIFIER',
    id_ai: 'CDX-05',
    permission: 'R+VRF',
    tools_allowed: ['gp07.verify_artifact', 'hash.compare_sha256', 'verdict.sign_receipt'],
    gateway_label: 'Local CLI (codex --gp07-verifier)',
    chat_names: ['Nghiệm thu GP-07 VRF-4419', 'Kiểm tra SHA-256 Block B03', 'Kiểm tra tách bạch họ AI'],
    tools: [
      {
        tool: 'gp07.verify_artifact',
        action: 'VERIFY',
        target: 'verdicts/gp07/VRF-2026-4419.json',
        workScope: 'Kiểm định chéo độc lập khác họ mô hình (OpenAI kiểm tra Google Builder) và cấp biên lai VRF-*.',
      },
      {
        tool: 'hash.compare_sha256',
        action: 'VERIFY',
        target: 'core/b03_guardrails/fail_closed_policy.py',
        workScope: 'Đối chiếu SHA-256 64 ký tự giữa tệp vật lý và Artifact-Out trước khi ký VERIFIED.',
      },
    ],
  },
  {
    ai_source: 'GPT',
    env: 'WEB',
    actor_id: 'ACTOR-CHATGPT-STRATEGY-02',
    id_ai: 'GPT-02',
    permission: 'RO',
    tools_allowed: ['domain.policy_matrix', 'spec.risk_audit', 'artifact.emit_json'],
    gateway_label: 'Bridge Queue (ChatGPT Strategy Specialist)',
    chat_names: ['Ma trận rủi ro Q0', 'Đánh giá 24 Workflows OW', 'Phản biện chính sách GP-07'],
    tools: [
      {
        tool: 'domain.policy_matrix',
        action: 'DOC',
        target: 'docs/governance/Q0_acceptance_matrix.md',
        workScope: 'Soạn thảo đối chiếu xung đột giữa AGENTS.md §III và Master §0.2 C1.',
      },
      {
        tool: 'spec.risk_audit',
        action: 'READ',
        target: 'specs/a2a_isolation_contract_v1.json',
        workScope: 'Kiểm tra điều khoản task_in_artifact_out_only và no_shared_internal_tools.',
      },
    ],
  },
  {
    ai_source: 'CLAUDE',
    env: 'CLI',
    actor_id: 'ACTOR-CLAUDE-OPUS-AUDIT',
    id_ai: 'CLD-04',
    permission: 'R+VRF',
    tools_allowed: ['b03.evaluate_six_policies', 'ast.read_tree', 'report.compose_md'],
    gateway_label: 'Claude Code CLI (Read-Only Audit)',
    chat_names: ['Kiểm toán 10 Core Blocks', 'Đối soát 350 Skill Cards', 'Rà soát tuyến MCP :8788'],
    tools: [
      {
        tool: 'b03.evaluate_six_policies',
        action: 'VERIFY',
        target: 'core/b03_guardrails/policy_bundle.yaml',
        workScope: 'Đánh giá 6 chính sách tường lửa lõi ở chế độ chỉ đọc (không mutation).',
      },
      {
        tool: 'report.compose_md',
        action: 'DOC',
        target: 'reports/audit/EVIDENCE_2026_1206.md',
        workScope: 'Tổng hợp bằng chứng SHA-256 và nhật ký sai lệch facade cho báo cáo điều hành.',
      },
    ],
  },
  {
    ai_source: 'KILO',
    env: 'CLI',
    actor_id: 'ACTOR-KILO-CLI-OPS-04',
    id_ai: 'KLO-04',
    permission: 'R+W+X',
    tools_allowed: ['kilo.exec_check', 'runtime.probe_ports', 'test.run_suite'],
    gateway_label: 'Local CLI (kilo --a2a-worker)',
    chat_names: ['Chẩn đoán cổng 8001/8788', 'Chạy suite test A2A', 'Thu thập log WAL aios.db'],
    tools: [
      {
        tool: 'runtime.probe_ports',
        action: 'OPS',
        target: 'http://127.0.0.1:8001/health/dashboard',
        workScope: 'Đo độ trễ và sức khỏe ngữ nghĩa của Bridge :8001, Hub :5174 và OpenClaw :18789.',
      },
      {
        tool: 'test.run_suite',
        action: 'VERIFY',
        target: 'tests/a2a/test_fencing_fcfs.py',
        workScope: 'Chạy kịch bản kiểm thử tranh chấp khóa FCFS giữa 2 tác nhân đồng thời.',
      },
    ],
  },
  {
    ai_source: 'OPENCLAW',
    env: 'BRIDGE',
    actor_id: 'ACTOR-OPENCLAW-GW-18789',
    id_ai: 'OCW-06',
    permission: 'R+W+X',
    tools_allowed: ['a2a.send_message_async', 'a2a.get_task_stream', 'gateway.webhook_push'],
    gateway_label: 'OpenClaw A2A JSON-RPC (:18789/a2a/v1)',
    chat_names: ['Luồng async returnImmediately', 'Push Webhook Task Status', 'Kiểm chuẩn Agent Card :18789'],
    tools: [
      {
        tool: 'a2a.send_message_async',
        action: 'OPS',
        target: 'http://127.0.0.1:18789/a2a/v1',
        workScope: 'Xử lý yêu cầu bất đồng bộ returnImmediately=true và đẩy sự kiện qua Webhook.',
      },
      {
        tool: 'gateway.webhook_push',
        action: 'OPS',
        target: 'http://127.0.0.1:8001/a2a/hooks/task-status',
        workScope: 'Phát thông báo chuyển trạng thái TASK_STATE_COMPLETED về RON-SHO Bridge.',
      },
    ],
  },
  {
    ai_source: 'OPENCODE',
    env: 'LOCAL',
    actor_id: 'ACTOR-OPENCODE-PATCH-07',
    id_ai: 'OPC-07',
    permission: 'R+W+X',
    tools_allowed: ['code.patch_file', 'lsp.diagnostics', 'git.diff_stat'],
    gateway_label: 'OpenCode Local Agent (:8001 Bridge)',
    chat_names: ['Sửa lỗi parser SSE', 'Tối ưu truy vấn SQLite WAL', 'Bổ sung schema trace'],
    tools: [
      {
        tool: 'code.patch_file',
        action: 'OPS',
        target: 'server/traces/sse_broadcaster.py',
        workScope: 'Tối ưu hàng đợi đẩy sự kiện EventSource /traces/stream chống nghẽn bộ đệm.',
        diff: [
          '--- a/server/traces/sse_broadcaster.py',
          '+++ b/server/traces/sse_broadcaster.py',
          '@@ -28,4 +28,6 @@ async def publish_trace(row: dict):',
          '-    for q in subscribers:',
          '-        await q.put(row)',
          '+    for q in list(subscribers):',
          '+        if q.full():',
          '+            q.get_nowait()',
          '+        q.put_nowait(row)',
        ].join('\n'),
      },
    ],
  },
  {
    ai_source: 'GOOSE',
    env: 'SANDBOX',
    actor_id: 'ACTOR-GOOSE-SANDBOX-08',
    id_ai: 'GSE-08',
    permission: 'RO',
    tools_allowed: ['sandbox.inspect_db', 'sql.read_only_query', 'log.tail'],
    gateway_label: 'Goose Sandbox Runner (:8814)',
    chat_names: ['Đọc thử 28 view aios.db', 'Kiểm tra log độ trễ sandbox', 'Kiểm kê tài sản Hub 5174'],
    tools: [
      {
        tool: 'sql.read_only_query',
        action: 'READ',
        target: 'aios.db/v_traces_recent',
        workScope: 'Truy vấn chỉ đọc bảng traces trên SQLite WAL để đối soát chỉ số phân trang.',
      },
    ],
  },
  {
    ai_source: 'HERMES',
    env: 'BRIDGE',
    actor_id: 'ACTOR-HERMES-ROUTER-09',
    id_ai: 'HRM-09',
    permission: 'R+VRF',
    tools_allowed: ['router.audit_hops', 'dlq.inspect_queue', 'lesson.record'],
    gateway_label: 'Hermes Telemetry Relay (:8001)',
    chat_names: ['Giám sát trần max_hop=4', 'Rà soát hàng đợi DLQ', 'Ghi bài học vận hành'],
    tools: [
      {
        tool: 'router.audit_hops',
        action: 'VERIFY',
        target: 'bridge/a2a/hop_guard_metrics.json',
        workScope: 'Xác minh không có chuỗi gọi AI nào vượt ngưỡng max_hop = 4 hoặc vòng lặp vô hạn.',
      },
      {
        tool: 'lesson.record',
        action: 'DOC',
        target: 'knowledge/lessons/L-2026-1206-SSE.md',
        workScope: 'Lưu bài học xử lý timeout webhook và xoay Bearer Token a2a-ronsho.token.',
      },
    ],
  },
];

const WORK_IDS = [
  'WRK-2026-A2A-01',
  'WRK-2026-A2A-02',
  'WRK-2026-A2A-03',
  'WRK-2026-Q0-001',
  'WRK-2026-B03-014',
  'WRK-2026-SSE-029',
  'WRK-2026-GP07-08',
  'WRK-2026-OCW-019',
];

function formatHmsFromDate(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/**
 * Generates deterministic, realistic trace rows covering all 10 concrete AI sources
 * (so all 11 sidebar filters including ALL AI have authentic non-zero counts).
 */
export function generateDemoTraceRecords(
  offset: number,
  limit: number,
  baseEpochMs = Date.UTC(2026, 11, 6, 10, 30, 0)
): AgentTraceRecord[] {
  const rows: AgentTraceRecord[] = [];
  const safeLimit = Math.max(0, Math.min(limit, DEMO_TOTAL_DB_ROWS - offset));

  for (let i = 0; i < safeLimit; i += 1) {
    const seq = offset + i;
    const bp = ACTOR_BLUEPRINTS[seq % ACTOR_BLUEPRINTS.length];
    const toolSpec = bp.tools[Math.floor(seq / ACTOR_BLUEPRINTS.length) % bp.tools.length];
    const chatName = bp.chat_names[seq % bp.chat_names.length];
    const workId = WORK_IDS[seq % WORK_IDS.length];

    // Spread timestamps across last few minutes, 24h, and 7 days so time filters work visibly
    let ageMs: number;
    if (seq < 45) {
      ageMs = seq * 18_000; // last ~13 minutes
    } else if (seq < 110) {
      ageMs = 3_600_000 + (seq - 45) * 900_000; // 1h..17h ago (within 24h)
    } else if (seq < 260) {
      ageMs = 90_000_000 + (seq - 110) * 2_400_000; // 1d..5d ago (within 7d)
    } else {
      ageMs = 700_000_000 + (seq - 260) * 3_200_000; // >7d ago
    }

    const dt = new Date(baseEpochMs - ageMs);
    const mod = seq % 19;
    let status: TraceStatus = 'SUCCESS';
    let anomalyCount = 0;
    let anomalyReason: string | undefined;
    let actorId = bp.actor_id;
    let activeTool = toolSpec.tool;
    let activeAction = toolSpec.action;
    let activeTarget = toolSpec.target;

    if (mod === 2) {
      status = 'RUNNING';
      if (seq === 2 || seq % 38 === 2) {
        actorId = 'UNKNOWN';
        activeTool = 'a2a.verify';
        activeAction = 'VERIFY';
        activeTarget = '—';
        anomalyCount = 3;
        anomalyReason = 'NO_PLATFORM_CHAT_ID · VERIFY_NO_T24 · TOOL_OUT_OF_SCOPE';
      }
    } else if (mod === 7) {
      status = 'ERROR';
      anomalyCount = 2;
      anomalyReason = 'HTTP 504 Timeout khi đẩy push webhook callback quá 5000ms.';
    } else if (mod === 13) {
      status = 'BLOCKED';
      anomalyCount = 1;
      anomalyReason = 'Tường lửa Fail-Closed chặn ghi do thiếu fencing_token hợp lệ.';
    } else if (mod === 17) {
      status = 'SUCCESS';
      anomalyCount = 1;
      anomalyReason = 'Độ trễ phản hồi vượt ngưỡng cảnh báo P95 (> 1200ms).';
    } else if (seq % 11 === 1) {
      actorId = 'UNKNOWN';
      anomalyCount = 1;
      anomalyReason = 'Chưa có ACTOR ID gốc từ nền tảng AI (NO_PLATFORM_CHAT_ID).';
    }

    const lifecycleStage: TraceLifecycleStage =
      status === 'RUNNING'
        ? 2
        : status === 'BLOCKED' || status === 'ERROR'
          ? 2
          : activeAction === 'VERIFY'
            ? 3
            : seq % 4 === 0
              ? 4
              : 2;

    const durationMs =
      status === 'ERROR'
        ? 5012
        : status === 'RUNNING'
          ? seq === 2 ? 0 : 840 + (seq % 5) * 140
          : mod === 17
            ? 1480 + (seq % 7) * 85
            : 38 + ((seq * 37) % 420);

    const traceNum = DEMO_TOTAL_DB_ROWS - seq;
    const traceId = `TRC-292-${String(traceNum).padStart(5, '0')}`;

    rows.push({
      trace_id: traceId,
      ai_source: bp.ai_source,
      env: bp.env,
      actor_id: actorId,
      chat_name: chatName,
      id_ai: bp.id_ai,
      permission: bp.permission,
      tools_allowed: bp.tools_allowed,
      status,
      anomaly_count: anomalyCount,
      anomaly_reason: anomalyReason,
      action: activeAction,
      tool: activeTool,
      target: activeTarget,
      work_id: workId,
      work_scope: toolSpec.workScope,
      lifecycle_stage: lifecycleStage,
      duration_ms: durationMs,
      timestamp_iso: dt.toISOString(),
      time_display: formatHmsFromDate(dt),
      gateway_label: bp.gateway_label,
      unified_diff: toolSpec.diff ?? null,
      input_args: {
        work_id: workId,
        actor_id: actorId,
        permission: bp.permission,
        tool: activeTool,
        target: activeTarget,
        fencing_token:
          status === 'BLOCKED'
            ? null
            : bp.permission === 'R+W+X'
              ? `FT-2026-${String(100 + (seq % 899))}`
              : null,
      },
      output_preview: {
        status,
        duration_ms: durationMs,
        anomaly_count: anomalyCount,
        t24_receipt: activeAction === 'VERIFY' && status === 'SUCCESS' ? `VRF-${traceNum}` : null,
        artifact_sha256: `a9c4e2${String(traceNum).padStart(5, '0')}f81b30d9`,
        note: anomalyReason ?? 'Hoàn tất đúng hợp đồng cách ly task_in_artifact_out_only.',
      },
    });
  }

  return rows;
}

export interface TraceComplianceRuleResult {
  code:
    | 'NO_PLATFORM_CHAT_ID'
    | 'TOOL_OUT_OF_SCOPE'
    | 'VERIFY_NO_T24'
    | 'MISSING_FENCING_TOKEN'
    | 'LATENCY_P95_EXCEEDED';
  category: 'AI_HOUSE' | 'RONSHO_HOUSE' | 'OPS';
  passed: boolean;
  severity: 'OK' | 'WARN' | 'CRITICAL';
  titleVi: string;
  detailVi: string;
}

export interface TraceComplianceReport {
  verdict: 'PASS' | 'WARN' | 'FAIL';
  passedCount: number;
  totalChecks: number;
  scorePct: number;
  checks: TraceComplianceRuleResult[];
  aiHouseAnomalies: TraceComplianceRuleResult[];
  ronshoAnomalies: TraceComplianceRuleResult[];
  rationaleVi: string;
}

/**
 * Pure 5-rule RON-SHO compliance inspector evaluated when clicking any row in Report 14.
 */
export function evaluateTraceCompliance(trace: AgentTraceRecord): TraceComplianceReport {
  const hasActorId = Boolean(trace.actor_id && trace.actor_id.trim().toUpperCase() !== 'UNKNOWN');
  const toolInScope = trace.tools_allowed.includes(trace.tool);
  const needsT24 = trace.action === 'VERIFY';
  const hasT24 =
    !needsT24 ||
    (trace.status === 'SUCCESS' &&
      Boolean(
        (trace.output_preview as Record<string, unknown>)?.t24_receipt ||
          (trace.output_preview as Record<string, unknown>)?.artifact_sha256
      ));
  const needsFencing = trace.action === 'OPS' && trace.permission === 'R+W+X';
  const hasFencing =
    !needsFencing ||
    (trace.status !== 'BLOCKED' &&
      Boolean((trace.input_args as Record<string, unknown>)?.fencing_token));
  const latencyUnknown = trace.duration_ms === null;
  const latencyOk = trace.duration_ms !== null && trace.duration_ms <= 1200;

  const checks: TraceComplianceRuleResult[] = [
    {
      code: 'NO_PLATFORM_CHAT_ID',
      category: 'AI_HOUSE',
      passed: hasActorId,
      severity: hasActorId ? 'OK' : 'WARN',
      titleVi: 'Định danh phiên gốc (ACTOR ID)',
      detailVi: hasActorId
        ? `Đã xác thực ACTOR ID hợp lệ (${trace.actor_id}).`
        : 'Chưa có ACTOR ID (Conversation/Session ID gốc từ nền tảng AI).',
    },
    {
      code: 'TOOL_OUT_OF_SCOPE',
      category: 'RONSHO_HOUSE',
      passed: toolInScope,
      severity: toolInScope ? 'OK' : 'CRITICAL',
      titleVi: 'Phạm vi công cụ được phép',
      detailVi: toolInScope
        ? `Công cụ '${trace.tool}' nằm trong danh mục cho phép của ${trace.id_ai}.`
        : `Công cụ '${trace.tool}' không nằm trong danh mục cho phép của ${trace.id_ai}.`,
    },
    {
      code: 'VERIFY_NO_T24',
      category: 'RONSHO_HOUSE',
      passed: hasT24,
      severity: hasT24 ? 'OK' : 'CRITICAL',
      titleVi: 'Biên lai kiểm định T24 (GP-07)',
      detailVi: !needsT24
        ? 'Thao tác không phải VERIFY — không yêu cầu biên lai T24.'
        : hasT24
          ? `Đã có biên lai nghiệm thu T24 hợp lệ cho ${trace.work_id}.`
          : `Hành động VERIFY nhưng chưa có biên lai T24 (work_verifications) cho Work ID ${trace.work_id}.`,
    },
    {
      code: 'MISSING_FENCING_TOKEN',
      category: 'RONSHO_HOUSE',
      passed: hasFencing,
      severity: hasFencing ? 'OK' : 'CRITICAL',
      titleVi: 'Xác thực Fencing Token (OW09)',
      detailVi: !needsFencing
        ? 'Thao tác chỉ đọc/tài liệu — không cần khóa ghi FCFS.'
        : hasFencing
          ? 'Fencing token hợp lệ theo cơ chế khóa tệp FCFS.'
          : 'Thiếu fencing_token hợp lệ khi yêu cầu ghi dữ liệu (Fail-Closed).',
    },
    {
      code: 'LATENCY_P95_EXCEEDED',
      category: 'OPS',
      passed: latencyOk,
      severity: latencyOk ? 'OK' : 'WARN',
      titleVi: 'Ngưỡng độ trễ vận hành (P95 ≤ 1200ms)',
      detailVi: latencyUnknown
        ? 'UNKNOWN · Chưa có số liệu độ trễ từ AIOS.db (không tự coi là 0ms hay PASS).'
        : latencyOk
          ? `Thời lượng thực thi ${trace.duration_ms}ms đạt chuẩn SLO.`
          : `Độ trễ ${trace.duration_ms}ms vượt ngưỡng cảnh báo P95 (> 1200ms).`,
    },
  ];

  const failed = checks.filter((c) => !c.passed);
  const hasCritical = failed.some((c) => c.severity === 'CRITICAL') || trace.status === 'ERROR' || trace.status === 'BLOCKED';
  const verdict: 'PASS' | 'WARN' | 'FAIL' = hasCritical
    ? 'FAIL'
    : failed.length > 0
      ? 'WARN'
      : 'PASS';

  const passedCount = checks.length - failed.length;
  const scorePct = Math.round((passedCount / checks.length) * 100);

  const rationaleVi =
    trace.action === 'VERIFY'
      ? `A2A VERIFY dispatch → ${trace.id_ai} (${trace.ai_source}) kiểm định ${trace.work_id}`
      : trace.action === 'OPS'
        ? `A2A OPS execution → ${trace.id_ai} thao tác ${trace.tool} trên ${trace.target}`
        : trace.action === 'DOC'
          ? `A2A DOC synthesis → ${trace.id_ai} biên soạn tài liệu ${trace.target}`
          : `A2A READ inspection → ${trace.id_ai} truy vấn chỉ đọc ${trace.target}`;

  return {
    verdict,
    passedCount,
    totalChecks: checks.length,
    scorePct,
    checks,
    aiHouseAnomalies: failed.filter((c) => c.category === 'AI_HOUSE'),
    ronshoAnomalies: failed.filter((c) => c.category === 'RONSHO_HOUSE' || c.category === 'OPS'),
    rationaleVi,
  };
}

/**
 * Generates a single live incoming SSE trace event for Demo simulated stream.
 */
export function generateSimulatedLiveTraceEvent(tick: number): AgentTraceRecord {
  const bp = ACTOR_BLUEPRINTS[tick % ACTOR_BLUEPRINTS.length];
  const toolSpec = bp.tools[tick % bp.tools.length];
  const now = new Date();
  const workId = WORK_IDS[tick % WORK_IDS.length];
  const isWarn = tick % 6 === 0;
  const status: TraceStatus = tick % 7 === 0 ? 'RUNNING' : 'SUCCESS';
  const durationMs = isWarn ? 1320 : 62 + ((tick * 43) % 310);

  return {
    trace_id: `TRC-LIVE-${String(tick).padStart(4, '0')}-${now.getTime().toString(36).slice(-3).toUpperCase()}`,
    ai_source: bp.ai_source,
    env: bp.env,
    actor_id: bp.actor_id,
    chat_name: bp.chat_names[tick % bp.chat_names.length],
    id_ai: bp.id_ai,
    permission: bp.permission,
    tools_allowed: bp.tools_allowed,
    status,
    anomaly_count: isWarn ? 1 : 0,
    anomaly_reason: isWarn ? 'Độ trễ SSE vượt ngưỡng cảnh báo P95 (> 1200ms).' : undefined,
    action: toolSpec.action,
    tool: toolSpec.tool,
    target: toolSpec.target,
    work_id: workId,
    work_scope: toolSpec.workScope,
    lifecycle_stage: status === 'RUNNING' ? 1 : toolSpec.action === 'VERIFY' ? 3 : 2,
    duration_ms: durationMs,
    timestamp_iso: now.toISOString(),
    time_display: formatHmsFromDate(now),
    gateway_label: bp.gateway_label,
    unified_diff: toolSpec.diff ?? null,
    input_args: {
      stream: 'SSE',
      work_id: workId,
      tool: toolSpec.tool,
      target: toolSpec.target,
    },
    output_preview: {
      status,
      duration_ms: durationMs,
      sse_event: 'trace.append',
    },
  };
}

/**
 * Translates any technical trace row into a plain, human-readable Vietnamese operational sentence.
 */
export function buildOperationalExplanationVi(trace: AgentTraceRecord): string {
  const actionVerbMap: Record<TraceActionKind, string> = {
    READ: 'đọc và kiểm tra dữ liệu tại',
    OPS: 'thực thi thao tác vận hành / cập nhật lên',
    VERIFY: 'kiểm định độc lập & đối chiếu toàn vẹn trên',
    DOC: 'biên soạn và ghi nhận tài liệu tại',
  };

  const statusTextMap: Record<TraceStatus, string> = {
    SUCCESS: 'đạt kết quả THÀNH CÔNG',
    RUNNING: 'hiện ĐANG CHẠY theo luồng bất đồng bộ',
    ERROR: 'gặp LỖI thực thi cần kiểm tra',
    BLOCKED: 'bị tường lửa Fail-Closed CHẶN lại để bảo vệ hệ thống',
  };

  const durationLabel = trace.duration_ms !== null ? `${trace.duration_ms}ms` : '— (UNKNOWN)';
  const base = `Trợ lý ${trace.ai_source} (${trace.id_ai}) đi qua cổng ${trace.gateway_label} đã dùng công cụ "${trace.tool}" để ${actionVerbMap[trace.action]} "${trace.target}" trong ${durationLabel} — ${statusTextMap[trace.status]}.`;

  if (trace.anomaly_count > 0 && trace.anomaly_reason) {
    return `${base} Cảnh báo (!${trace.anomaly_count}): ${trace.anomaly_reason}`;
  }
  return base;
}

/**
 * Filters trace records using all sidebar & top-toolbar criteria.
 */
export function filterTraceRecords(
  records: AgentTraceRecord[],
  criteria: TraceFilterCriteria,
  nowMs = Date.UTC(2026, 11, 6, 10, 30, 0)
): AgentTraceRecord[] {
  const q = criteria.searchQuery.trim().toLowerCase();
  const cutoffMs =
    criteria.timeWindow === '1'
      ? nowMs - 24 * 3_600_000
      : criteria.timeWindow === '7'
        ? nowMs - 7 * 24 * 3_600_000
        : null;

  return records.filter((row) => {
    if (criteria.aiSource !== 'ALL AI' && row.ai_source !== criteria.aiSource) return false;

    if (criteria.statusFilter === 'RUNNING' && row.status !== 'RUNNING') return false;
    if (criteria.statusFilter === 'ERROR' && row.status !== 'ERROR') return false;
    if (criteria.statusFilter === 'BLOCKED' && row.status !== 'BLOCKED') return false;
    if (criteria.statusFilter === 'ANOMALIES' && row.anomaly_count <= 0) return false;

    if (criteria.env !== 'ALL' && row.env !== criteria.env) return false;
    if (criteria.action !== 'ALL' && row.action !== criteria.action) return false;

    if (cutoffMs !== null) {
      const ts = Date.parse(row.timestamp_iso);
      if (!Number.isNaN(ts) && ts < cutoffMs) return false;
    }

    if (q) {
      const haystack = `${row.trace_id} ${row.ai_source} ${row.actor_id} ${row.chat_name} ${row.id_ai} ${row.tool} ${row.target} ${row.work_id}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export const TRACE_SORT_OPTIONS: readonly { id: TraceSortMode; labelVi: string }[] = [
  { id: 'TIME_DESC', labelVi: 'Mới nhất trước' },
  { id: 'DURATION_DESC', labelVi: 'Độ trễ cao nhất (ms ↓)' },
  { id: 'ANOMALY_FIRST', labelVi: 'Bất thường & Lỗi trước' },
  { id: 'AI_SOURCE_ASC', labelVi: 'Theo Nguồn AI (A–Z)' },
] as const;

const STATUS_SEVERITY_WEIGHT: Record<TraceStatus, number> = {
  ERROR: 3,
  BLOCKED: 2,
  RUNNING: 1,
  SUCCESS: 0,
};

/**
 * Pure deterministic SortLog helper for Agent Live Trace.
 */
export function sortTraceRecords(
  records: AgentTraceRecord[],
  sortMode: TraceSortMode
): AgentTraceRecord[] {
  const copy = [...records];
  if (sortMode === 'TIME_DESC') {
    return copy.sort((a, b) => Date.parse(b.timestamp_iso) - Date.parse(a.timestamp_iso));
  }
  if (sortMode === 'DURATION_DESC') {
    return copy.sort((a, b) => (b.duration_ms ?? -1) - (a.duration_ms ?? -1) || Date.parse(b.timestamp_iso) - Date.parse(a.timestamp_iso));
  }
  if (sortMode === 'ANOMALY_FIRST') {
    return copy.sort((a, b) => {
      if (b.anomaly_count !== a.anomaly_count) return b.anomaly_count - a.anomaly_count;
      const sevDiff = STATUS_SEVERITY_WEIGHT[b.status] - STATUS_SEVERITY_WEIGHT[a.status];
      if (sevDiff !== 0) return sevDiff;
      return Date.parse(b.timestamp_iso) - Date.parse(a.timestamp_iso);
    });
  }
  return copy.sort((a, b) => {
    const aiDiff = a.ai_source.localeCompare(b.ai_source);
    if (aiDiff !== 0) return aiDiff;
    return Date.parse(b.timestamp_iso) - Date.parse(a.timestamp_iso);
  });
}

/**
 * Computes per-AI counts and the 4 system status KPIs (TOTAL, SUCCESS, RUNNING, ERR/BLK).
 */
export function computeTraceStats(records: AgentTraceRecord[]): {
  byAi: Record<TraceAiSource, number>;
  total: number;
  success: number;
  running: number;
  errBlk: number;
  anomalies: number;
} {
  const byAi = AI_SOURCE_LIST.reduce((acc, src) => {
    acc[src] = 0;
    return acc;
  }, {} as Record<TraceAiSource, number>);

  let success = 0;
  let running = 0;
  let errBlk = 0;
  let anomalies = 0;

  for (const r of records) {
    byAi['ALL AI'] += 1;
    byAi[r.ai_source] = (byAi[r.ai_source] || 0) + 1;
    if (r.status === 'SUCCESS') success += 1;
    else if (r.status === 'RUNNING') running += 1;
    else if (r.status === 'ERROR' || r.status === 'BLOCKED') errBlk += 1;
    if (r.anomaly_count > 0) anomalies += 1;
  }

  return {
    byAi,
    total: records.length,
    success,
    running,
    errBlk,
    anomalies,
  };
}

/**
 * Abbreviates long Actor IDs cleanly while preserving recognizable prefix/suffix.
 */
export function shortenActorId(actorId: string, maxLen = 15): string {
  if (actorId.length <= maxLen) return actorId;
  return `${actorId.slice(0, maxLen - 4)}…${actorId.slice(-3)}`;
}

function csvEscape(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports trace records to UTF-8 BOM CSV string so Vietnamese diacritics render cleanly in Excel.
 */
export function exportTracesToCsv(records: AgentTraceRecord[]): string {
  const header = [
    'TRACE_ID',
    'AI',
    'ENV',
    'ACTOR_ID',
    'CHAT_NAME',
    'ID_AI',
    'QUYEN',
    'STATUS',
    'ANOMALIES',
    'ACT',
    'TOOL',
    'TARGET',
    'WORK_ID',
    'MS',
    'GIO',
    'DIEN_GIAI_VI',
  ];

  const lines = [header.join(',')];
  for (const r of records) {
    lines.push(
      [
        r.trace_id,
        r.ai_source,
        r.env,
        r.actor_id,
        r.chat_name,
        r.id_ai,
        r.permission,
        r.status,
        r.anomaly_count,
        r.action,
        r.tool,
        r.target,
        r.work_id,
        r.duration_ms,
        r.time_display,
        buildOperationalExplanationVi(r),
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

/**
 * Normalizes an arbitrary JSON row returned by live :8001/traces/recent or SSE /traces/stream.
 */
export function normalizeIncomingTraceRow(raw: Record<string, unknown>, idx = 0): AgentTraceRecord {
  const aiRaw = String(raw.ai_source ?? raw.ai ?? 'GEMINI').toUpperCase();
  const aiSource = (CONCRETE_AI_SOURCES.includes(aiRaw as TraceConcreteAiSource)
    ? aiRaw
    : 'GEMINI') as TraceConcreteAiSource;

  const envRaw = String(raw.env ?? 'BRIDGE').toUpperCase();
  const env = (['LOCAL', 'BRIDGE', 'CLI', 'WEB', 'SANDBOX'].includes(envRaw)
    ? envRaw
    : 'BRIDGE') as TraceEnvKind;

  const statusRaw = String(raw.status ?? 'SUCCESS').toUpperCase();
  const status = (['SUCCESS', 'RUNNING', 'ERROR', 'BLOCKED'].includes(statusRaw)
    ? statusRaw
    : 'SUCCESS') as TraceStatus;

  const actRaw = String(raw.action ?? raw.act ?? 'OPS').toUpperCase();
  const action = (['READ', 'OPS', 'VERIFY', 'DOC'].includes(actRaw) ? actRaw : 'OPS') as TraceActionKind;

  const permRaw = String(raw.permission ?? raw.perm ?? 'R+W+X').toUpperCase();
  const permission = (['R+W+X', 'R+VRF', 'RO'].includes(permRaw) ? permRaw : 'RO') as TracePermission;

  const tsIso = String(raw.timestamp_iso ?? raw.timestamp ?? new Date().toISOString());
  const parsedDate = new Date(tsIso);
  const timeDisplay = Number.isNaN(parsedDate.getTime())
    ? String(raw.time_display ?? '--:--:--')
    : formatHmsFromDate(parsedDate);

  const stageNum = Number(raw.lifecycle_stage ?? (status === 'RUNNING' ? 1 : action === 'VERIFY' ? 3 : 2));
  const lifecycleStage = ([1, 2, 3, 4].includes(stageNum) ? stageNum : 2) as TraceLifecycleStage;

  return {
    trace_id: String(raw.trace_id ?? raw.id ?? `TRC-LIVE-${Date.now()}-${idx}`),
    ai_source: aiSource,
    env,
    actor_id: String(raw.actor_id ?? `ACTOR-${aiSource}`),
    chat_name: String(raw.chat_name ?? 'Phiên vận hành Live'),
    id_ai: String(raw.id_ai ?? `${aiSource.slice(0, 3)}-01`),
    permission,
    tools_allowed: Array.isArray(raw.tools_allowed)
      ? raw.tools_allowed.map(String)
      : [String(raw.tool ?? 'a2a.exec')],
    status,
    anomaly_count: Number(raw.anomaly_count ?? (status === 'ERROR' || status === 'BLOCKED' ? 1 : 0)),
    anomaly_reason: raw.anomaly_reason ? String(raw.anomaly_reason) : undefined,
    action,
    tool: String(raw.tool ?? 'unknown.tool'),
    target: String(raw.target ?? 'system/runtime'),
    work_id: String(raw.work_id ?? 'WRK-LIVE-000'),
    work_scope: String(raw.work_scope ?? raw.chat_name ?? 'Tác vụ trực tiếp từ RON-SHO Bridge :8001'),
    lifecycle_stage: lifecycleStage,
    duration_ms: (() => {
      const rawDur = raw.duration_ms ?? raw.ms;
      if (rawDur === undefined || rawDur === null || rawDur === '') return null;
      const n = Number(rawDur);
      return Number.isFinite(n) ? n : null;
    })(),
    timestamp_iso: tsIso,
    time_display: timeDisplay,
    gateway_label: String(raw.gateway_label ?? `RON-SHO Bridge :8001 (${env})`),
    unified_diff: raw.unified_diff ? String(raw.unified_diff) : null,
    input_args:
      raw.input_args && typeof raw.input_args === 'object'
        ? (raw.input_args as Record<string, unknown>)
        : { raw_input: raw.input_args ?? null },
    output_preview:
      raw.output_preview && typeof raw.output_preview === 'object'
        ? (raw.output_preview as Record<string, unknown>)
        : { raw_output: raw.output_preview ?? null },
  };
}

/**
 * Fetches paginated history from `GET http://127.0.0.1:8001/traces/recent?limit=...&offset=...&since_days=...`.
 * Returns `connected: false` cleanly when localhost is unreachable so UI falls back to Demo Mode.
 */
export async function fetchLiveTracesPage(params: {
  limit: number;
  offset: number;
  sinceDays: TraceTimeWindow;
}): Promise<{
  connected: boolean;
  rows: AgentTraceRecord[];
  totalInDb: number;
  errorMessage: string | null;
}> {
  const url = `${TRACE_RECENT_URL}?limit=${params.limit}&offset=${params.offset}&since_days=${encodeURIComponent(
    params.sinceDays
  )}`;
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 2400);
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const json = (await resp.json()) as Record<string, unknown> | unknown[];
    const list = Array.isArray(json)
      ? json
      : Array.isArray(json.items)
        ? json.items
        : Array.isArray(json.traces)
          ? json.traces
          : Array.isArray(json.rows)
            ? json.rows
            : [];

    const rows = list.map((item, idx) =>
      normalizeIncomingTraceRow((item ?? {}) as Record<string, unknown>, idx)
    );
    const totalInDb =
      !Array.isArray(json) && typeof json.total === 'number'
        ? json.total
        : !Array.isArray(json) && typeof json.total_count === 'number'
          ? json.total_count
          : Math.max(rows.length + params.offset, rows.length);

    return { connected: true, rows, totalInDb, errorMessage: null };
  } catch {
    return {
      connected: false,
      rows: [],
      totalInDb: DEMO_TOTAL_DB_ROWS,
      errorMessage:
        'Không thể kết nối tới http://127.0.0.1:8001/traces/recent & /traces/stream. Đã tự động fallback sang Demo Mode với dữ liệu AIOS.db mô phỏng.',
    };
  } finally {
    globalThis.clearTimeout(timer);
  }
}

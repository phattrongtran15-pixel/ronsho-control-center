import type {
  A2AAgentCard,
  A2AArtifactRecord,
  A2ACardValidationResult,
  A2ADataset,
  A2ADlqItem,
  A2AFirewallEvent,
  A2AGroupInfo,
  A2ALifecycleStage,
  A2ALiveLock,
  A2ALiveSummary,
  A2AOrchestrationMessage,
  A2AProviderFamily,
  A2ATaskRecord,
  A2ATraceRun,
  A2ATraceSpan,
  A2AVerdictRecord,
  A2AWireEvent,
} from '../types/a2a';

export const RONSHO_BRIDGE_BASE = 'http://127.0.0.1:8001';
export const OPENCLAW_A2A_BASE = 'http://127.0.0.1:18789';

export const A2A_LIVE_ENDPOINTS = {
  summary: `${RONSHO_BRIDGE_BASE}/a2a/live/summary`,
  groups: `${RONSHO_BRIDGE_BASE}/a2a/live/groups`,
  wire: `${RONSHO_BRIDGE_BASE}/a2a/live/wire`,
  locks: `${RONSHO_BRIDGE_BASE}/a2a/live/locks`,
  verdicts: `${RONSHO_BRIDGE_BASE}/a2a/live/verdicts`,
  artifacts: `${RONSHO_BRIDGE_BASE}/a2a/live/artifacts`,
  dlq: `${RONSHO_BRIDGE_BASE}/a2a/live/dlq`,
  openclawRpc: `${OPENCLAW_A2A_BASE}/a2a/v1`,
  openclawAgentCard: `${OPENCLAW_A2A_BASE}/.well-known/agent-card.json`,
} as const;

export const LIFECYCLE_STAGES: {
  stage: A2ALifecycleStage;
  code: string;
  labelVi: string;
  labelEn: string;
  detailVi: string;
}[] = [
  {
    stage: 1,
    code: '1. LÀM',
    labelVi: '1. LÀM',
    labelEn: '1. WORKING',
    detailVi: 'Lead chia việc qua Task-In và AI chuyên môn thực thi trong phạm vi khóa file.',
  },
  {
    stage: 2,
    code: '2. XONG',
    labelVi: '2. XONG',
    labelEn: '2. DONE',
    detailVi: 'AI chuyên môn bàn giao Artifact-Out có SHA-256; trạng thái mới ở mức DONE, chưa được tin cậy tuyệt đối.',
  },
  {
    stage: 3,
    code: '3. GP-07',
    labelVi: '3. GP-07',
    labelEn: '3. GP-07',
    detailVi: 'CODEX_EXEC (khác họ mô hình với Builder) kiểm định độc lập và phát hành biên lai VRF-*.',
  },
  {
    stage: 4,
    code: '4. CHỐT',
    labelVi: '4. CHỐT',
    labelEn: '4. ACCEPTED',
    detailVi: 'Đủ bằng chứng kiểm định chéo GP-07 và hợp chuẩn cách ly; chốt kết quả vận hành.',
  },
];

export function createCoreExecAgents(): A2AAgentCard[] {
  return [
    {
      actor_id: 'GEMINI_EXEC',
      display_name: 'Gemini Web Orchestrator',
      group_id: 'GRP-EXEC-CORE',
      model_family: 'GOOGLE_GEMINI',
      provider_family: 'Google',
      transport: 'BRIDGE_HTTP',
      endpoint: 'http://127.0.0.1:8001/a2a',
      return_immediately: false,
      roles: ['LEAD_ORCHESTRATOR', 'BUILDER', 'SPECIALIST'],
      permissions: ['DISPATCH_TASK', 'READ_LEDGER', 'EMIT_PLAN', 'REQUEST_GP07'],
      tools: ['a2a.send_message', 'a2a.get_task', 'bridge.route_group', 'ledger.read_snapshot'],
      status: 'ONLINE',
      enabled: true,
      latency_ms: 42,
      last_ping_at: '2026-12-06T17:18:10+07:00',
      protocol_version: 'a2a/v1.0-rc2',
      agent_card_url: 'http://127.0.0.1:8001/.well-known/agent-card.json?actor=GEMINI_EXEC',
      isolation_contract: {
        task_in_artifact_out_only: true,
        no_shared_internal_tools: true,
        max_hop: 4,
        cross_family_verifier_required: true,
      },
      description_vi: 'Điều phối trưởng nhóm GRP-EXEC-CORE, phân rã yêu cầu thành Task-In chuẩn và kiểm soát trần max_hop = 4.',
      description_en: 'Lead orchestrator for GRP-EXEC-CORE; decomposes requests into Task-In envelopes and enforces max_hop = 4.',
    },
    {
      actor_id: 'CHATGPT_EXEC',
      display_name: 'ChatGPT Strategy & Domain Specialist',
      group_id: 'GRP-EXEC-CORE',
      model_family: 'OPENAI_GPT',
      provider_family: 'OpenAI',
      transport: 'BRIDGE_QUEUE',
      endpoint: 'bridge://queue/chatgpt_exec',
      return_immediately: false,
      roles: ['SPECIALIST', 'PLANNER', 'REVIEWER'],
      permissions: ['READ_TASK_ENVELOPE', 'EMIT_STRATEGY_ARTIFACT', 'REVIEW_SPEC'],
      tools: ['domain.policy_matrix', 'spec.risk_audit', 'artifact.emit_json'],
      status: 'ONLINE',
      enabled: true,
      latency_ms: 68,
      last_ping_at: '2026-12-06T17:18:12+07:00',
      protocol_version: 'a2a/v1.0-rc2',
      agent_card_url: 'http://127.0.0.1:8001/.well-known/agent-card.json?actor=CHATGPT_EXEC',
      isolation_contract: {
        task_in_artifact_out_only: true,
        no_shared_internal_tools: true,
        max_hop: 4,
        cross_family_verifier_required: true,
      },
      description_vi: 'Chuyên gia chiến lược, kiến trúc nghiệp vụ và phản biện rủi ro trên hàng đợi Bridge Queue.',
      description_en: 'Strategy, domain architecture, and risk review specialist operating over Bridge Queue.',
    },
    {
      actor_id: 'ANTIGRAVITY_EXEC',
      display_name: 'Antigravity Local Systems Writer',
      group_id: 'GRP-EXEC-CORE',
      model_family: 'GOOGLE_ANTIGRAVITY',
      provider_family: 'Google',
      transport: 'BRIDGE_QUEUE',
      endpoint: 'bridge://queue/antigravity_exec',
      return_immediately: false,
      roles: ['BUILDER', 'FINAL_WRITER'],
      permissions: ['ACQUIRE_FENCING_LOCK', 'WRITE_SCOPED_PATCH', 'EMIT_BUILD_ARTIFACT'],
      tools: ['fs.locked_write', 'ast.diff_patch', 'artifact.hash_sha256'],
      status: 'BUSY',
      enabled: true,
      latency_ms: 54,
      last_ping_at: '2026-12-06T17:18:14+07:00',
      protocol_version: 'a2a/v1.0-rc2',
      agent_card_url: 'http://127.0.0.1:8001/.well-known/agent-card.json?actor=ANTIGRAVITY_EXEC',
      isolation_contract: {
        task_in_artifact_out_only: true,
        no_shared_internal_tools: true,
        max_hop: 4,
        cross_family_verifier_required: true,
      },
      description_vi: 'Tác nhân ghi hệ thống cục bộ theo cơ chế khóa file FCFS + fencing_token chống ghi đè.',
      description_en: 'Local systems writer applying scoped patches under FCFS file locks and fencing tokens.',
    },
    {
      actor_id: 'KILO_EXEC',
      display_name: 'Kilo CLI Engineering & Operations Worker',
      group_id: 'GRP-EXEC-CORE',
      model_family: 'KILO_CLI',
      provider_family: 'Multi',
      transport: 'LOCAL_CLI: kilo',
      endpoint: 'cli://local/kilo --a2a-worker',
      return_immediately: false,
      roles: ['BUILDER', 'SPECIALIST'],
      permissions: ['RUN_SCOPED_CLI', 'COLLECT_DIAGNOSTICS', 'EMIT_OPS_ARTIFACT'],
      tools: ['kilo.exec_check', 'runtime.probe_ports', 'test.run_suite'],
      status: 'ONLINE',
      enabled: true,
      latency_ms: 39,
      last_ping_at: '2026-12-06T17:18:15+07:00',
      protocol_version: 'a2a/v1.0-rc2',
      agent_card_url: 'http://127.0.0.1:8001/.well-known/agent-card.json?actor=KILO_EXEC',
      isolation_contract: {
        task_in_artifact_out_only: true,
        no_shared_internal_tools: true,
        max_hop: 4,
        cross_family_verifier_required: true,
      },
      description_vi: 'Kỹ sư CLI cục bộ thực thi chẩn đoán, chạy kiểm thử và thu thập bằng chứng runtime.',
      description_en: 'Local CLI engineering worker running diagnostics, test suites, and runtime probes.',
    },
    {
      actor_id: 'CODEX_EXEC',
      display_name: 'Codex Independent GP-07 Verifier',
      group_id: 'GRP-EXEC-CORE',
      model_family: 'OPENAI_CODEX',
      provider_family: 'OpenAI',
      transport: 'LOCAL_CLI: codex',
      endpoint: 'cli://local/codex --gp07-verifier',
      return_immediately: false,
      roles: ['VERIFIER_GP07', 'REVIEWER'],
      permissions: ['VERIFY_CROSS_FAMILY', 'ISSUE_VRF_RECEIPT', 'HOLD_REWORK'],
      tools: ['gp07.verify_artifact', 'hash.compare_sha256', 'verdict.sign_receipt'],
      status: 'ONLINE',
      enabled: true,
      latency_ms: 47,
      last_ping_at: '2026-12-06T17:18:16+07:00',
      protocol_version: 'a2a/v1.0-rc2',
      agent_card_url: 'http://127.0.0.1:8001/.well-known/agent-card.json?actor=CODEX_EXEC',
      isolation_contract: {
        task_in_artifact_out_only: true,
        no_shared_internal_tools: true,
        max_hop: 4,
        cross_family_verifier_required: true,
      },
      description_vi: 'Trọng tài kiểm định độc lập GP-07 (họ OpenAI), chỉ cấp biên lai VRF-* khi tách bạch họ AI với Builder.',
      description_en: 'Independent GP-07 verifier (OpenAI family) issuing VRF-* receipts only under cross-family separation.',
    },
    {
      actor_id: 'OPENCLAW_EXEC',
      display_name: 'OpenClaw Local A2A Gateway Worker',
      group_id: 'GRP-EXEC-CORE',
      model_family: 'OPENCLAW_MULTI',
      provider_family: 'Multi',
      transport: 'A2A_JSONRPC_ASYNC',
      endpoint: 'http://127.0.0.1:18789/a2a/v1',
      return_immediately: true,
      roles: ['SPECIALIST', 'ASSISTANT', 'VERIFIER_ASSIST'],
      permissions: ['HANDLE_JSONRPC_ASYNC', 'STREAM_TASK_STATUS', 'EMIT_GATEWAY_ARTIFACT'],
      tools: ['a2a.send_message_async', 'a2a.get_task_stream', 'gateway.webhook_push'],
      status: 'IDLE',
      enabled: true,
      latency_ms: 28,
      last_ping_at: '2026-12-06T17:18:18+07:00',
      protocol_version: 'a2a/v1.0-rc2',
      agent_card_url: 'http://127.0.0.1:18789/.well-known/agent-card.json',
      isolation_contract: {
        task_in_artifact_out_only: true,
        no_shared_internal_tools: true,
        max_hop: 4,
        cross_family_verifier_required: true,
      },
      description_vi: 'Cổng OpenClaw A2A JSON-RPC bất đồng bộ tại :18789/a2a/v1, hỗ trợ return_immediately: true và push webhook.',
      description_en: 'Async OpenClaw A2A JSON-RPC gateway at :18789/a2a/v1 supporting return_immediately: true and webhooks.',
    },
  ];
}

export function createDemoA2ADataset(): A2ADataset {
  const agents = createCoreExecAgents();

  const group: A2AGroupInfo = {
    group_id: 'GRP-EXEC-CORE',
    name: 'Core Sovereign Multi-AI Execution Group',
    max_hop: 4,
    lead_actor_id: 'GEMINI_EXEC',
    verifier_actor_id: 'CODEX_EXEC',
    active_actors: agents.map((a) => a.actor_id),
  };

  const tasks: A2ATaskRecord[] = [
    {
      task_id: 'TSK-A2A-9041',
      work_id: 'WORK-2026-1206-A2A01',
      title: 'Đồng bộ khóa file B03 & vá đường dẫn kiểm toán :8001/a2a',
      from_actor: 'GEMINI_EXEC',
      to_actor: 'ANTIGRAVITY_EXEC',
      state: 'TASK_STATE_WORKING',
      hop: 2,
      created_at: '2026-12-06T17:14:02+07:00',
      updated_at: '2026-12-06T17:18:05+07:00',
      duration_ms: 2430,
      return_immediately: true,
      push_webhook_url: 'http://127.0.0.1:8001/a2a/hooks/task-status',
      artifact_id: null,
    },
    {
      task_id: 'TSK-A2A-9039',
      work_id: 'WORK-2026-1206-A2A02',
      title: 'Kiểm thử gateway bất đồng bộ OpenClaw returnImmediately=true',
      from_actor: 'GEMINI_EXEC',
      to_actor: 'OPENCLAW_EXEC',
      state: 'TASK_STATE_COMPLETED',
      hop: 2,
      created_at: '2026-12-06T17:09:11+07:00',
      updated_at: '2026-12-06T17:10:42+07:00',
      duration_ms: 1480,
      return_immediately: true,
      push_webhook_url: 'http://127.0.0.1:8001/a2a/hooks/openclaw-cb',
      artifact_id: 'ART-OCW-7712',
    },
    {
      task_id: 'TSK-A2A-9034',
      work_id: 'WORK-2026-1206-A2A03',
      title: 'Nghiệm thu độc lập GP-07 cho gói cấu hình tường lửa Fail-Closed',
      from_actor: 'GEMINI_EXEC',
      to_actor: 'CODEX_EXEC',
      state: 'VERIFIED',
      hop: 3,
      created_at: '2026-12-06T16:52:18+07:00',
      updated_at: '2026-12-06T16:55:04+07:00',
      duration_ms: 1920,
      return_immediately: false,
      push_webhook_url: 'http://127.0.0.1:8001/a2a/hooks/verdicts',
      artifact_id: 'ART-AGV-7708',
    },
    {
      task_id: 'TSK-A2A-9028',
      work_id: 'WORK-2026-1206-A2A04',
      title: 'Chốt báo cáo đối soát 6 Agent Card & ma trận phân tách họ AI',
      from_actor: 'GEMINI_EXEC',
      to_actor: 'CHATGPT_EXEC',
      state: 'ACCEPTED',
      hop: 4,
      created_at: '2026-12-06T16:31:00+07:00',
      updated_at: '2026-12-06T16:34:29+07:00',
      duration_ms: 3150,
      return_immediately: true,
      push_webhook_url: 'http://127.0.0.1:8001/a2a/hooks/accepted',
      artifact_id: 'ART-CGP-7694',
    },
  ];

  const dlq: A2ADlqItem[] = [
    {
      dlq_id: 'DLQ-881',
      work_id: 'WORK-2026-1206-A2A05',
      task_id: 'TSK-A2A-9037',
      actor_id: 'OPENCLAW_EXEC',
      error_code: 'ERR_WEBHOOK_TIMEOUT_504',
      reason: 'Push callback tới http://127.0.0.1:18789/hooks/done vượt quá 5000ms trong lúc xoay token.',
      retry_count: 2,
      failed_at: '2026-12-06T17:04:19+07:00',
      payload: {
        jsonrpc: '2.0',
        method: 'SendMessage',
        params: {
          work_id: 'WORK-2026-1206-A2A05',
          returnImmediately: true,
          target: 'OPENCLAW_EXEC',
        },
      },
    },
    {
      dlq_id: 'DLQ-882',
      work_id: 'WORK-2026-1206-A2A06',
      task_id: 'TSK-A2A-9040',
      actor_id: 'KILO_EXEC',
      error_code: 'ERR_FENCING_TOKEN_STALE',
      reason: 'Fencing token FT-2026-0091 hết hạn trước khi ghi báo cáo chẩn đoán runtime.',
      retry_count: 1,
      failed_at: '2026-12-06T17:11:48+07:00',
      payload: {
        work_id: 'WORK-2026-1206-A2A06',
        actor_id: 'KILO_EXEC',
        scope_path: 'runtime/probes/bridge_8001_health.json',
        stale_fencing_token: 'FT-2026-0091',
      },
    },
  ];

  const locks: A2ALiveLock[] = [
    {
      lock_id: 'LCK-A2A-401',
      scope_path: 'core/b03_guardrails/fail_closed_policy.py',
      work_id: 'WORK-2026-1206-A2A01',
      owner_actor_id: 'ANTIGRAVITY_EXEC',
      fencing_token: 'FT-2026-0118-A9C4',
      fcfs_rank: 1,
      ttl_seconds: 284,
      acquired_at: '2026-12-06T17:14:04+07:00',
      status: 'ACTIVE',
    },
    {
      lock_id: 'LCK-A2A-402',
      scope_path: 'bridge/a2a/agent_registry_exec_core.json',
      work_id: 'WORK-2026-1206-A2A02',
      owner_actor_id: 'GEMINI_EXEC',
      fencing_token: 'FT-2026-0119-E2B7',
      fcfs_rank: 1,
      ttl_seconds: 196,
      acquired_at: '2026-12-06T17:15:20+07:00',
      status: 'ACTIVE',
    },
    {
      lock_id: 'LCK-A2A-403',
      scope_path: 'verdicts/gp07/VRF-2026-4419.json',
      work_id: 'WORK-2026-1206-A2A03',
      owner_actor_id: 'CODEX_EXEC',
      fencing_token: 'FT-2026-0120-91DF',
      fcfs_rank: 1,
      ttl_seconds: 412,
      acquired_at: '2026-12-06T17:16:08+07:00',
      status: 'ACTIVE',
    },
  ];

  const firewallEvents: A2AFirewallEvent[] = [
    {
      event_id: 'FW-901',
      timestamp: '2026-12-06T17:12:41+07:00',
      source_ip: '192.168.1.44',
      claimed_client: 'external-bot-v2 (unregistered)',
      downgraded_identity: 'UNKNOWN_CLIENT',
      enforced_permission: 'READ_ONLY',
      attempted_route: 'POST /a2a/v1 (SendMessage)',
      action: 'BLOCKED_MUTATION',
      reason: 'Thiếu Bearer Token a2a-ronsho.token hợp lệ; kích hoạt Fail-Closed và hạ quyền về READ_ONLY.',
    },
    {
      event_id: 'FW-902',
      timestamp: '2026-12-06T17:15:09+07:00',
      source_ip: '100.84.12.9',
      claimed_client: 'shadow-cli-probe',
      downgraded_identity: 'UNKNOWN_CLIENT',
      enforced_permission: 'READ_ONLY',
      attempted_route: 'POST /a2a/live/locks/acquire',
      action: 'BLOCKED_MUTATION',
      reason: 'Actor không thuộc danh bạ GRP-EXEC-CORE; từ chối cấp fencing_token theo chính sách Fail-Closed.',
    },
    {
      event_id: 'FW-903',
      timestamp: '2026-12-06T17:17:22+07:00',
      source_ip: '127.0.0.1',
      claimed_client: 'anon-curl-inspector',
      downgraded_identity: 'UNKNOWN_CLIENT',
      enforced_permission: 'READ_ONLY',
      attempted_route: 'GET /a2a/live/summary',
      action: 'DOWNGRADED_READ_ONLY',
      reason: 'Cho phép đọc telemetry công khai nhưng gắn nhãn UNKNOWN_CLIENT / READ_ONLY và cấm ghi.',
    },
  ];

  const verdicts: A2AVerdictRecord[] = [
    {
      verdict_id: 'VRF-2026-4419',
      work_id: 'WORK-2026-1206-A2A03',
      builder_actor: 'ANTIGRAVITY_EXEC',
      builder_family: 'Google',
      verifier_actor: 'CODEX_EXEC',
      verifier_family: 'OpenAI',
      cross_family_ok: true,
      verdict: 'VERIFIED',
      summary: 'Khớp 100% SHA-256 artifact, xác nhận Fail-Closed hạ client lạ về UNKNOWN_CLIENT / READ_ONLY.',
      issued_at: '2026-12-06T16:55:04+07:00',
      artifact_sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      raw: {
        verdict_id: 'VRF-2026-4419',
        work_id: 'WORK-2026-1206-A2A03',
        policy: 'GP-07-CROSS-FAMILY',
        builder: { actor_id: 'ANTIGRAVITY_EXEC', family: 'GOOGLE_ANTIGRAVITY' },
        verifier: { actor_id: 'CODEX_EXEC', family: 'OPENAI_CODEX' },
        checks: { sha256_match: true, isolation_contract: 'PASS', fencing_token_valid: true },
        decision: 'VERIFIED',
      },
    },
    {
      verdict_id: 'VRF-2026-4415',
      work_id: 'WORK-2026-1206-A2A04',
      builder_actor: 'GEMINI_EXEC',
      builder_family: 'Google',
      verifier_actor: 'CODEX_EXEC',
      verifier_family: 'OpenAI',
      cross_family_ok: true,
      verdict: 'ACCEPTED',
      summary: 'Đủ 6 Agent Card hợp chuẩn A2A, không chia sẻ internal tools, đã nghiệm thu chốt E5.',
      issued_at: '2026-12-06T16:34:29+07:00',
      artifact_sha256: '7c4a8d09ca3762af61e59520943dc26494f8941b5a7d6f9e2c112a8b940f2c11',
      raw: {
        verdict_id: 'VRF-2026-4415',
        work_id: 'WORK-2026-1206-A2A04',
        policy: 'GP-07-CROSS-FAMILY',
        builder: { actor_id: 'GEMINI_EXEC', family: 'GOOGLE_GEMINI' },
        verifier: { actor_id: 'CODEX_EXEC', family: 'OPENAI_CODEX' },
        decision: 'ACCEPTED',
      },
    },
  ];

  const artifacts: A2AArtifactRecord[] = [
    {
      artifact_id: 'ART-OCW-7712',
      work_id: 'WORK-2026-1206-A2A02',
      producer_actor: 'OPENCLAW_EXEC',
      mime_type: 'application/json',
      size_bytes: 2140,
      sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      created_at: '2026-12-06T17:10:42+07:00',
      summary: 'Kết quả phản hồi async JSON-RPC SendMessage với returnImmediately=true từ OpenClaw :18789.',
      data: {
        artifact_id: 'ART-OCW-7712',
        gateway: 'http://127.0.0.1:18789/a2a/v1',
        returnImmediately: true,
        stream_chunks: 4,
        isolation_contract: { task_in_artifact_out_only: true, no_shared_internal_tools: true },
      },
    },
    {
      artifact_id: 'ART-AGV-7708',
      work_id: 'WORK-2026-1206-A2A03',
      producer_actor: 'ANTIGRAVITY_EXEC',
      mime_type: 'application/json',
      size_bytes: 4860,
      sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      created_at: '2026-12-06T16:53:50+07:00',
      summary: 'Bản vá tường lửa Fail-Closed và bảng ánh xạ UNKNOWN_CLIENT / READ_ONLY.',
      data: {
        artifact_id: 'ART-AGV-7708',
        fencing_token: 'FT-2026-0118-A9C4',
        files_modified: ['core/b03_guardrails/fail_closed_policy.py'],
        tests_passed: 18,
      },
    },
    {
      artifact_id: 'ART-CGP-7694',
      work_id: 'WORK-2026-1206-A2A04',
      producer_actor: 'CHATGPT_EXEC',
      mime_type: 'application/json',
      size_bytes: 3412,
      sha256: '7c4a8d09ca3762af61e59520943dc26494f8941b5a7d6f9e2c112a8b940f2c11',
      created_at: '2026-12-06T16:33:12+07:00',
      summary: 'Ma trận phân tách họ AI (Google vs OpenAI vs Multi) cho nhóm GRP-EXEC-CORE.',
      data: {
        artifact_id: 'ART-CGP-7694',
        group_id: 'GRP-EXEC-CORE',
        max_hop: 4,
        actors_audited: 6,
      },
    },
  ];

  const wireEvents: A2AWireEvent[] = [
    {
      event_id: 'WIR-5501',
      timestamp: '2026-12-06T17:14:02+07:00',
      work_id: 'WORK-2026-1206-A2A01',
      from_actor: 'GEMINI_EXEC',
      to_actor: 'ANTIGRAVITY_EXEC',
      method: 'SendMessage',
      transport: 'BRIDGE_QUEUE',
      hop: 1,
      status_code: 202,
      latency_ms: 48,
      payload: {
        jsonrpc: '2.0',
        id: 'req-5501',
        method: 'SendMessage',
        params: {
          work_id: 'WORK-2026-1206-A2A01',
          returnImmediately: true,
          isolation_contract: { task_in_artifact_out_only: true, no_shared_internal_tools: true },
        },
      },
    },
    {
      event_id: 'WIR-5502',
      timestamp: '2026-12-06T17:10:40+07:00',
      work_id: 'WORK-2026-1206-A2A02',
      from_actor: 'GEMINI_EXEC',
      to_actor: 'OPENCLAW_EXEC',
      method: 'SendMessage',
      transport: 'A2A_JSONRPC_ASYNC',
      hop: 1,
      status_code: 200,
      latency_ms: 29,
      payload: {
        jsonrpc: '2.0',
        id: 'req-5502',
        method: 'SendMessage',
        params: {
          work_id: 'WORK-2026-1206-A2A02',
          returnImmediately: true,
          endpoint: 'http://127.0.0.1:18789/a2a/v1',
        },
      },
    },
    {
      event_id: 'WIR-5503',
      timestamp: '2026-12-06T17:10:42+07:00',
      work_id: 'WORK-2026-1206-A2A02',
      from_actor: 'OPENCLAW_EXEC',
      to_actor: 'GEMINI_EXEC',
      method: 'SubmitArtifact',
      transport: 'A2A_JSONRPC_ASYNC',
      hop: 2,
      status_code: 200,
      latency_ms: 34,
      payload: {
        work_id: 'WORK-2026-1206-A2A02',
        artifact_id: 'ART-OCW-7712',
        sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      },
    },
    {
      event_id: 'WIR-5504',
      timestamp: '2026-12-06T16:54:01+07:00',
      work_id: 'WORK-2026-1206-A2A03',
      from_actor: 'GEMINI_EXEC',
      to_actor: 'CODEX_EXEC',
      method: 'VerifyGP07',
      transport: 'LOCAL_CLI: codex',
      hop: 3,
      status_code: 200,
      latency_ms: 112,
      payload: {
        work_id: 'WORK-2026-1206-A2A03',
        artifact_id: 'ART-AGV-7708',
        builder_actor: 'ANTIGRAVITY_EXEC',
        verifier_actor: 'CODEX_EXEC',
      },
    },
    {
      event_id: 'WIR-5505',
      timestamp: '2026-12-06T16:55:04+07:00',
      work_id: 'WORK-2026-1206-A2A03',
      from_actor: 'CODEX_EXEC',
      to_actor: 'GEMINI_EXEC',
      method: 'PushNotify',
      transport: 'BRIDGE_HTTP',
      hop: 4,
      status_code: 200,
      latency_ms: 38,
      payload: {
        work_id: 'WORK-2026-1206-A2A03',
        verdict_id: 'VRF-2026-4419',
        state: 'VERIFIED',
      },
    },
  ];

  const defaultTrace: A2ATraceRun = {
    run_id: 'TRC-2026-1206-01',
    work_id: 'WORK-2026-1206-A2A03',
    prompt: 'Kiểm toán và gia cố tường lửa Fail-Closed cho cổng Bridge :8001, sau đó nghiệm thu độc lập GP-07.',
    created_at: '2026-12-06T16:52:18+07:00',
    max_hop: 4,
    used_hops: 4,
    total_duration_ms: 3460,
    current_stage: 4,
    lead_actor_id: 'GEMINI_EXEC',
    verifier_actor_id: 'CODEX_EXEC',
    spans: [
      {
        span_id: 'SPN-1',
        work_id: 'WORK-2026-1206-A2A03',
        hop: 1,
        from_actor: 'GEMINI_EXEC',
        to_actor: 'CHATGPT_EXEC',
        from_family: 'Google',
        to_family: 'OpenAI',
        stage: 1,
        stage_label_vi: '1. LÀM',
        action_label: 'Phân tích chính sách Fail-Closed & phạm vi khóa',
        start_ms: 0,
        duration_ms: 680,
        status: 'OK',
        transport: 'BRIDGE_QUEUE',
        artifact_id: 'ART-CGP-7694',
        explanation_vi:
          'GEMINI_EXEC (Điều phối trưởng) tách yêu cầu thành Task-In đầu tiên gửi CHATGPT_EXEC lập ma trận rủi ro và điều kiện hạ quyền UNKNOWN_CLIENT / READ_ONLY.',
        explanation_en:
          'GEMINI_EXEC dispatches the initial Task-In to CHATGPT_EXEC to draft the Fail-Closed risk matrix and UNKNOWN_CLIENT downgrade policy.',
      },
      {
        span_id: 'SPN-2',
        work_id: 'WORK-2026-1206-A2A03',
        hop: 2,
        from_actor: 'GEMINI_EXEC',
        to_actor: 'ANTIGRAVITY_EXEC',
        from_family: 'Google',
        to_family: 'Google',
        stage: 2,
        stage_label_vi: '2. XONG',
        action_label: 'Ghi bản vá fail_closed_policy.py (có fencing_token)',
        start_ms: 680,
        duration_ms: 1140,
        status: 'OK',
        transport: 'BRIDGE_QUEUE',
        fencing_token: 'FT-2026-0118-A9C4',
        artifact_id: 'ART-AGV-7708',
        explanation_vi:
          'ANTIGRAVITY_EXEC xin khóa file FCFS với fencing_token FT-2026-0118-A9C4, cập nhật mã nguồn cục bộ và trả về Artifact-Out ART-AGV-7708 (đạt mốc 2. XONG).',
        explanation_en:
          'ANTIGRAVITY_EXEC acquires an FCFS lock with fencing token FT-2026-0118-A9C4, writes the local patch, and emits Artifact-Out ART-AGV-7708 (DONE).',
      },
      {
        span_id: 'SPN-3',
        work_id: 'WORK-2026-1206-A2A03',
        hop: 3,
        from_actor: 'GEMINI_EXEC',
        to_actor: 'CODEX_EXEC',
        from_family: 'Google',
        to_family: 'OpenAI',
        stage: 3,
        stage_label_vi: '3. GP-07',
        action_label: 'Kiểm định chéo GP-07 (OpenAI kiểm tra Google Builder)',
        start_ms: 1820,
        duration_ms: 1120,
        status: 'VERIFIED',
        transport: 'LOCAL_CLI: codex',
        artifact_id: 'ART-AGV-7708',
        verdict_id: 'VRF-2026-4419',
        explanation_vi:
          'CODEX_EXEC (họ OpenAI — độc lập hoàn toàn với Builder họ Google) đối chiếu SHA-256, chạy test âm bản client lạ và ký biên lai VRF-2026-4419 (đạt mốc 3. GP-07).',
        explanation_en:
          'CODEX_EXEC (OpenAI family, independent of the Google builder) verifies artifact SHA-256 and unknown-client negative tests, signing receipt VRF-2026-4419.',
      },
      {
        span_id: 'SPN-4',
        work_id: 'WORK-2026-1206-A2A03',
        hop: 4,
        from_actor: 'CODEX_EXEC',
        to_actor: 'GEMINI_EXEC',
        from_family: 'OpenAI',
        to_family: 'Google',
        stage: 4,
        stage_label_vi: '4. CHỐT',
        action_label: 'Chốt nghiệm thu & phát thông báo Push Webhook',
        start_ms: 2940,
        duration_ms: 520,
        status: 'ACCEPTED',
        transport: 'BRIDGE_HTTP',
        verdict_id: 'VRF-2026-4419',
        explanation_vi:
          'Kết thúc ở hop 4/4 (tuân thủ max_hop = 4): GEMINI_EXEC hợp nhất biên lai VRF-2026-4419, khóa trạng thái 4. CHỐT và đẩy thông báo hoàn tất về bàn điều hành.',
        explanation_en:
          'Final hop 4/4 within max_hop = 4: GEMINI_EXEC consolidates receipt VRF-2026-4419, seals stage 4 ACCEPTED, and emits completion webhook.',
      },
    ],
  };

  const summary: A2ALiveSummary = {
    actors: agents.filter((a) => a.enabled).length,
    wire_events: wireEvents.length,
    active_locks: locks.filter((l) => l.status === 'ACTIVE').length,
    dlq_items: dlq.length,
    group_id: group.group_id,
    max_hop: group.max_hop,
    lead_actor_id: group.lead_actor_id,
    captured_at: '2026-12-06T17:18:20+07:00',
  };

  return {
    summary,
    group,
    agents,
    tasks,
    dlq,
    tokenStatus: {
      token_name: 'a2a-ronsho.token',
      masked_preview: 'ronsho_live_a2a_••••••••••••••••7f9c',
      issuer: 'RON-SHO Bridge Authority (:8001)',
      status: 'VALID',
      fail_closed_mode: true,
      scopes: ['a2a:send', 'a2a:read', 'a2a:locks', 'a2a:verdicts'],
      rotated_at: '2026-12-05T09:00:00+07:00',
      expires_at: '2026-12-12T09:00:00+07:00',
    },
    firewallEvents,
    locks,
    wireEvents,
    verdicts,
    artifacts,
    traces: [defaultTrace],
  };
}

/**
 * Validates whether an Agent Card conforms to A2A v1 + RON-SHO isolation contract.
 */
export function validateAgentCardConformance(
  agent: A2AAgentCard,
  source: 'LIVE_ENDPOINT' | 'DEMO_SCHEMA' = 'DEMO_SCHEMA',
  livePayload?: Record<string, unknown> | null
): A2ACardValidationResult {
  const checks = [
    {
      name: 'actor_id & model_family',
      passed: Boolean(agent.actor_id.trim() && agent.model_family.trim()),
      detail: `${agent.actor_id} (${agent.model_family})`,
    },
    {
      name: 'transport & endpoint',
      passed: Boolean(agent.transport.trim() && agent.endpoint.trim()),
      detail: `${agent.transport} → ${agent.endpoint}`,
    },
    {
      name: 'roles & permissions declared',
      passed: agent.roles.length > 0 && agent.permissions.length > 0,
      detail: `${agent.roles.length} roles · ${agent.permissions.length} permissions`,
    },
    {
      name: 'isolation_contract (task_in_artifact_out_only)',
      passed: agent.isolation_contract.task_in_artifact_out_only === true,
      detail: agent.isolation_contract.task_in_artifact_out_only
        ? 'task_in_artifact_out_only = true'
        : 'VIOLATION: direct state sharing allowed',
    },
    {
      name: 'isolation_contract (no_shared_internal_tools)',
      passed: agent.isolation_contract.no_shared_internal_tools === true,
      detail: agent.isolation_contract.no_shared_internal_tools
        ? 'no_shared_internal_tools = true'
        : 'VIOLATION: internal tools leaked across actors',
    },
    {
      name: 'max_hop ceiling (<= 4)',
      passed: agent.isolation_contract.max_hop > 0 && agent.isolation_contract.max_hop <= 4,
      detail: `max_hop = ${agent.isolation_contract.max_hop}`,
    },
  ];

  const valid = checks.every((c) => c.passed);

  const raw_card: Record<string, unknown> = livePayload ?? {
    schema: 'https://a2a-protocol.org/schemas/agent-card-v1.json',
    name: agent.display_name,
    actor_id: agent.actor_id,
    group_id: agent.group_id,
    protocolVersion: agent.protocol_version,
    url: agent.endpoint,
    model_family: agent.model_family,
    provider_family: agent.provider_family,
    transport: agent.transport,
    capabilities: {
      streaming: true,
      pushNotifications: true,
      returnImmediately: Boolean(agent.return_immediately),
    },
    roles: agent.roles,
    permissions: agent.permissions,
    tools: agent.tools,
    isolation_contract: agent.isolation_contract,
  };

  return {
    actor_id: agent.actor_id,
    valid,
    checked_at: new Date().toISOString(),
    source,
    endpoint: agent.agent_card_url,
    checks,
    raw_card,
  };
}

/**
 * Checks GP-07 independent cross-family verification rule.
 * Builder and Verifier must belong to distinct provider families (e.g. Google vs OpenAI).
 */
export function checkCrossFamilyGp07(
  builderFamily: A2AProviderFamily,
  verifierFamily: A2AProviderFamily
): { allowed: boolean; reasonVi: string; reasonEn: string } {
  if (builderFamily === verifierFamily && builderFamily !== 'Multi') {
    return {
      allowed: false,
      reasonVi: `Vi phạm GP-07: Builder (${builderFamily}) và Verifier (${verifierFamily}) cùng họ AI.`,
      reasonEn: `GP-07 violation: Builder (${builderFamily}) and Verifier (${verifierFamily}) share the same model family.`,
    };
  }
  return {
    allowed: true,
    reasonVi: `Hợp lệ GP-07: Tách bạch họ AI (${builderFamily} → ${verifierFamily}).`,
    reasonEn: `GP-07 valid: Cross-family separation verified (${builderFamily} → ${verifierFamily}).`,
  };
}

/**
 * Pure state transition: cancel an active task and record a wire event.
 */
export function cancelA2ATask(
  dataset: A2ADataset,
  taskId: string
): A2ADataset {
  const target = dataset.tasks.find((t) => t.task_id === taskId);
  if (!target || target.state === 'TASK_STATE_CANCELED') {
    return dataset;
  }
  const now = new Date().toISOString();
  const nextTasks: A2ATaskRecord[] = dataset.tasks.map((t) =>
    t.task_id === taskId
      ? { ...t, state: 'TASK_STATE_CANCELED', updated_at: now }
      : t
  );
  const cancelWire: A2AWireEvent = {
    event_id: `WIR-${5500 + dataset.wireEvents.length + 1}`,
    timestamp: now,
    work_id: target.work_id,
    from_actor: 'GEMINI_EXEC',
    to_actor: target.to_actor,
    method: 'CancelTask',
    transport: 'BRIDGE_HTTP',
    hop: target.hop,
    status_code: 200,
    latency_ms: 21,
    payload: {
      task_id: target.task_id,
      work_id: target.work_id,
      previous_state: target.state,
      next_state: 'TASK_STATE_CANCELED',
    },
  };
  const nextWire = [cancelWire, ...dataset.wireEvents];
  return {
    ...dataset,
    tasks: nextTasks,
    wireEvents: nextWire,
    summary: {
      ...dataset.summary,
      wire_events: nextWire.length,
    },
  };
}

/**
 * Pure state transition: retry a DLQ item — removes from DLQ, creates/requeues working task, logs wire event.
 */
export function retryDlqItem(
  dataset: A2ADataset,
  dlqId: string
): A2ADataset {
  const item = dataset.dlq.find((d) => d.dlq_id === dlqId);
  if (!item) return dataset;
  const now = new Date().toISOString();
  const nextDlq = dataset.dlq.filter((d) => d.dlq_id !== dlqId);
  const requeuedTask: A2ATaskRecord = {
    task_id: `${item.task_id}-R${item.retry_count + 1}`,
    work_id: item.work_id,
    title: `[Retry #${item.retry_count + 1}] Khôi phục từ ${item.dlq_id} (${item.error_code})`,
    from_actor: 'GEMINI_EXEC',
    to_actor: item.actor_id,
    state: 'TASK_STATE_WORKING',
    hop: 2,
    created_at: now,
    updated_at: now,
    duration_ms: 320,
    return_immediately: true,
    push_webhook_url: 'http://127.0.0.1:8001/a2a/hooks/dlq-retry',
    artifact_id: null,
  };
  const retryWire: A2AWireEvent = {
    event_id: `WIR-${5500 + dataset.wireEvents.length + 1}`,
    timestamp: now,
    work_id: item.work_id,
    from_actor: 'GEMINI_EXEC',
    to_actor: item.actor_id,
    method: 'SendMessage',
    transport: item.actor_id === 'OPENCLAW_EXEC' ? 'A2A_JSONRPC_ASYNC' : 'BRIDGE_QUEUE',
    hop: 2,
    status_code: 202,
    latency_ms: 35,
    payload: {
      retry_from_dlq: item.dlq_id,
      error_code: item.error_code,
      attempt: item.retry_count + 1,
      original_payload: item.payload,
    },
  };
  const nextTasks = [requeuedTask, ...dataset.tasks];
  const nextWire = [retryWire, ...dataset.wireEvents];
  return {
    ...dataset,
    dlq: nextDlq,
    tasks: nextTasks,
    wireEvents: nextWire,
    summary: {
      ...dataset.summary,
      dlq_items: nextDlq.length,
      wire_events: nextWire.length,
    },
  };
}

/**
 * Deterministic short pseudo-hash for demo artifacts (64 hex chars).
 */
export function deterministicHex64(seed: string): string {
  let h1 = 0xdeadbeef ^ seed.length;
  let h2 = 0x41c6ce57 ^ seed.length;
  for (let i = 0; i < seed.length; i += 1) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const chunks: string[] = [];
  for (let i = 0; i < 8; i += 1) {
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    chunks.push((((h1 >>> 0) ^ (h2 >>> 0)) >>> 0).toString(16).padStart(8, '0'));
  }
  return chunks.join('');
}

/**
 * Builds a complete, max_hop <= 4 Lead Orchestrator execution plan (messages + trace + wire + verdict + artifact).
 */
export function buildOrchestrationRun(
  prompt: string,
  agents: A2AAgentCard[],
  runSequence: number
): {
  workId: string;
  messages: A2AOrchestrationMessage[];
  trace: A2ATraceRun;
  newWireEvents: A2AWireEvent[];
  newArtifact: A2AArtifactRecord;
  newVerdict: A2AVerdictRecord;
  newTask: A2ATaskRecord;
} {
  const cleanPrompt = prompt.trim();
  const lower = cleanPrompt.toLowerCase();
  const workId = `WORK-2026-1206-CMD${String(runSequence).padStart(2, '0')}`;
  const now = new Date().toISOString();

  const findAgent = (id: string) =>
    agents.find((a) => a.actor_id === id && a.enabled) ??
    agents.find((a) => a.actor_id === id) ??
    createCoreExecAgents().find((a) => a.actor_id === id)!;

  const lead = findAgent('GEMINI_EXEC');
  const verifier = findAgent('CODEX_EXEC');

  // Choose primary specialist based on prompt intent
  let primaryBuilder = findAgent('ANTIGRAVITY_EXEC');
  let secondarySpecialist = findAgent('CHATGPT_EXEC');

  if (lower.includes('cli') || lower.includes('kilo') || lower.includes('port') || lower.includes('test') || lower.includes('runtime')) {
    primaryBuilder = findAgent('KILO_EXEC');
    secondarySpecialist = findAgent('OPENCLAW_EXEC');
  } else if (lower.includes('openclaw') || lower.includes('webhook') || lower.includes('gateway') || lower.includes('async') || lower.includes('18789')) {
    primaryBuilder = findAgent('OPENCLAW_EXEC');
    secondarySpecialist = findAgent('KILO_EXEC');
  } else if (lower.includes('chiến lược') || lower.includes('policy') || lower.includes('kế hoạch') || lower.includes('strategy')) {
    secondarySpecialist = findAgent('CHATGPT_EXEC');
    primaryBuilder = findAgent('ANTIGRAVITY_EXEC');
  }

  const artifactId = `ART-${primaryBuilder.actor_id.slice(0, 3)}-${7800 + runSequence}`;
  const verdictId = `VRF-2026-${4500 + runSequence}`;
  const sha = deterministicHex64(`${workId}:${cleanPrompt}:${primaryBuilder.actor_id}`);
  const fencingToken = `FT-2026-02${String(runSequence).padStart(2, '0')}-${sha.slice(0, 4).toUpperCase()}`;

  const gp07 = checkCrossFamilyGp07(primaryBuilder.provider_family, verifier.provider_family);

  const d1 = 420 + (runSequence % 3) * 90;
  const d2 = 960 + (runSequence % 4) * 110;
  const d3 = 840 + (runSequence % 3) * 120;
  const d4 = 380;
  const totalDuration = d1 + d2 + d3 + d4;

  const spans: A2ATraceSpan[] = [
    {
      span_id: `SPN-${runSequence}-1`,
      work_id: workId,
      hop: 1,
      from_actor: lead.actor_id,
      to_actor: secondarySpecialist.actor_id,
      from_family: lead.provider_family,
      to_family: secondarySpecialist.provider_family,
      stage: 1,
      stage_label_vi: '1. LÀM',
      action_label: `Phân rã đặc tả & ràng buộc phạm vi (${secondarySpecialist.actor_id})`,
      start_ms: 0,
      duration_ms: d1,
      status: 'OK',
      transport: secondarySpecialist.transport,
      explanation_vi: `${lead.actor_id} tiếp nhận yêu cầu "${cleanPrompt}", đóng gói Task-In đầu tiên gửi ${secondarySpecialist.actor_id} để phân tích phạm vi, rủi ro và tiêu chí nghiệm thu mà không chia sẻ internal tools.`,
      explanation_en: `${lead.actor_id} packages the request into Hop 1 Task-In for ${secondarySpecialist.actor_id} to scope constraints under task_in_artifact_out_only.`,
    },
    {
      span_id: `SPN-${runSequence}-2`,
      work_id: workId,
      hop: 2,
      from_actor: lead.actor_id,
      to_actor: primaryBuilder.actor_id,
      from_family: lead.provider_family,
      to_family: primaryBuilder.provider_family,
      stage: 2,
      stage_label_vi: '2. XONG',
      action_label: `Thực thi chuyên môn & xuất Artifact ${artifactId}`,
      start_ms: d1,
      duration_ms: d2,
      status: 'OK',
      transport: primaryBuilder.transport,
      fencing_token: fencingToken,
      artifact_id: artifactId,
      explanation_vi: `${primaryBuilder.actor_id} (${primaryBuilder.model_family}) nhận Task-In ở hop 2/4, giữ fencing_token ${fencingToken} để thi công an toàn và trả về sản phẩm Artifact-Out ${artifactId} (mốc 2. XONG).`,
      explanation_en: `${primaryBuilder.actor_id} executes Hop 2/4 under fencing token ${fencingToken} and outputs Artifact ${artifactId} (stage 2 DONE).`,
    },
    {
      span_id: `SPN-${runSequence}-3`,
      work_id: workId,
      hop: 3,
      from_actor: lead.actor_id,
      to_actor: verifier.actor_id,
      from_family: lead.provider_family,
      to_family: verifier.provider_family,
      stage: 3,
      stage_label_vi: '3. GP-07',
      action_label: `Kiểm định độc lập GP-07 → Biên lai ${verdictId}`,
      start_ms: d1 + d2,
      duration_ms: d3,
      status: 'VERIFIED',
      transport: verifier.transport,
      artifact_id: artifactId,
      verdict_id: verdictId,
      explanation_vi: `${verifier.actor_id} (${verifier.provider_family}) kiểm định độc lập sản phẩm của ${primaryBuilder.actor_id} (${primaryBuilder.provider_family}). ${gp07.reasonVi} Phát hành biên lai ${verdictId} (mốc 3. GP-07).`,
      explanation_en: `${verifier.actor_id} (${verifier.provider_family}) independently verifies ${primaryBuilder.actor_id}'s artifact. ${gp07.reasonEn} Receipt ${verdictId} issued.`,
    },
    {
      span_id: `SPN-${runSequence}-4`,
      work_id: workId,
      hop: 4,
      from_actor: verifier.actor_id,
      to_actor: lead.actor_id,
      from_family: verifier.provider_family,
      to_family: lead.provider_family,
      stage: 4,
      stage_label_vi: '4. CHỐT',
      action_label: `Hợp nhất biên lai ${verdictId} & chốt kết quả`,
      start_ms: d1 + d2 + d3,
      duration_ms: d4,
      status: 'ACCEPTED',
      transport: lead.transport,
      verdict_id: verdictId,
      explanation_vi: `Chạm trần hop 4/4 (max_hop = 4): ${lead.actor_id} tiếp nhận biên lai ${verdictId}, xác nhận đủ bằng chứng SHA-256 và khóa hoàn tất vòng đời ở nấc 4. CHỐT.`,
      explanation_en: `Hop 4/4 complete within max_hop = 4: ${lead.actor_id} seals receipt ${verdictId} and promotes the work to stage 4 ACCEPTED.`,
    },
  ];

  const trace: A2ATraceRun = {
    run_id: `TRC-2026-1206-${String(runSequence + 1).padStart(2, '0')}`,
    work_id: workId,
    prompt: cleanPrompt,
    created_at: now,
    max_hop: 4,
    used_hops: 4,
    total_duration_ms: totalDuration,
    current_stage: 4,
    lead_actor_id: lead.actor_id,
    verifier_actor_id: verifier.actor_id,
    spans,
  };

  const messages: A2AOrchestrationMessage[] = [
    {
      id: `msg-${runSequence}-0`,
      timestamp: now,
      kind: 'OPERATOR_PROMPT',
      actor_id: 'RON_OPERATOR',
      work_id: workId,
      title: 'Yêu cầu vận hành từ Bàn điều phối',
      body: cleanPrompt,
    },
    {
      id: `msg-${runSequence}-1`,
      timestamp: now,
      kind: 'LEAD_PLAN',
      actor_id: lead.actor_id,
      work_id: workId,
      hop: 1,
      provider_family: lead.provider_family,
      title: `Kế hoạch điều phối GRP-EXEC-CORE (max_hop = 4)`,
      body: `Phân rã thành 4 chặng khép kín: Hop 1 (${secondarySpecialist.actor_id} rà soát đặc tả) → Hop 2 (${primaryBuilder.actor_id} thực thi & tạo Artifact-Out) → Hop 3 (${verifier.actor_id} kiểm định chéo GP-07) → Hop 4 (Chốt kết quả).`,
    },
    {
      id: `msg-${runSequence}-2`,
      timestamp: now,
      kind: 'TASK_IN',
      actor_id: lead.actor_id,
      target_actor_id: primaryBuilder.actor_id,
      work_id: workId,
      hop: 2,
      provider_family: primaryBuilder.provider_family,
      title: `Task-In → ${primaryBuilder.actor_id} (${primaryBuilder.transport})`,
      body: `Thực thi yêu cầu trong hợp đồng cách ly task_in_artifact_out_only + no_shared_internal_tools; cấp fencing_token ${fencingToken}.`,
      json_payload: {
        work_id: workId,
        hop: 2,
        max_hop: 4,
        from: lead.actor_id,
        to: primaryBuilder.actor_id,
        fencing_token: fencingToken,
        isolation_contract: { task_in_artifact_out_only: true, no_shared_internal_tools: true },
        objective: cleanPrompt,
      },
    },
    {
      id: `msg-${runSequence}-3`,
      timestamp: now,
      kind: 'ARTIFACT_OUT',
      actor_id: primaryBuilder.actor_id,
      target_actor_id: lead.actor_id,
      work_id: workId,
      hop: 2,
      provider_family: primaryBuilder.provider_family,
      artifact_id: artifactId,
      artifact_sha256: sha,
      title: `Artifact-Out ← ${primaryBuilder.actor_id} (${artifactId})`,
      body: `Hoàn tất thực thi (${d2}ms) và bàn giao gói Artifact JSON có chữ ký SHA-256. Trạng thái chuyển sang 2. XONG — sẵn sàng chuyển kiểm định GP-07.`,
      json_payload: {
        artifact_id: artifactId,
        work_id: workId,
        producer: primaryBuilder.actor_id,
        sha256: sha,
        fencing_token: fencingToken,
        status: 'TASK_STATE_COMPLETED',
      },
    },
    {
      id: `msg-${runSequence}-4`,
      timestamp: now,
      kind: 'GP07_VERDICT',
      actor_id: verifier.actor_id,
      target_actor_id: lead.actor_id,
      work_id: workId,
      hop: 3,
      provider_family: verifier.provider_family,
      verdict_id: verdictId,
      artifact_id: artifactId,
      artifact_sha256: sha,
      title: `Nghiệm thu độc lập GP-07 · ${verdictId} (${verifier.actor_id})`,
      body: `${gp07.reasonVi} Đã kiểm chứng toàn vẹn SHA-256 (${sha.slice(0, 12)}…), không vi phạm phạm vi khóa và đạt chuẩn A2A. Phê duyệt VERIFIED → ACCEPTED.`,
      json_payload: {
        verdict_id: verdictId,
        work_id: workId,
        builder_family: primaryBuilder.provider_family,
        verifier_family: verifier.provider_family,
        cross_family_ok: gp07.allowed,
        decision: 'VERIFIED',
      },
    },
  ];

  const newArtifact: A2AArtifactRecord = {
    artifact_id: artifactId,
    work_id: workId,
    producer_actor: primaryBuilder.actor_id,
    mime_type: 'application/json',
    size_bytes: 2890,
    sha256: sha,
    created_at: now,
    summary: `Artifact thực thi bởi ${primaryBuilder.actor_id} cho yêu cầu: ${cleanPrompt.slice(0, 90)}`,
    data: {
      artifact_id: artifactId,
      work_id: workId,
      producer_actor: primaryBuilder.actor_id,
      fencing_token: fencingToken,
      sha256: sha,
      prompt: cleanPrompt,
    },
  };

  const newVerdict: A2AVerdictRecord = {
    verdict_id: verdictId,
    work_id: workId,
    builder_actor: primaryBuilder.actor_id,
    builder_family: primaryBuilder.provider_family,
    verifier_actor: verifier.actor_id,
    verifier_family: verifier.provider_family,
    cross_family_ok: gp07.allowed,
    verdict: 'ACCEPTED',
    summary: `${gp07.reasonVi} Nghiệm thu thành công Artifact ${artifactId}.`,
    issued_at: now,
    artifact_sha256: sha,
    raw: {
      verdict_id: verdictId,
      work_id: workId,
      builder: primaryBuilder.actor_id,
      verifier: verifier.actor_id,
      cross_family_ok: gp07.allowed,
      artifact_sha256: sha,
      decision: 'ACCEPTED',
    },
  };

  const newTask: A2ATaskRecord = {
    task_id: `TSK-A2A-${9050 + runSequence}`,
    work_id: workId,
    title: cleanPrompt.slice(0, 110),
    from_actor: lead.actor_id,
    to_actor: primaryBuilder.actor_id,
    state: 'ACCEPTED',
    hop: 4,
    created_at: now,
    updated_at: now,
    duration_ms: totalDuration,
    return_immediately: true,
    push_webhook_url: 'http://127.0.0.1:8001/a2a/hooks/accepted',
    artifact_id: artifactId,
  };

  const newWireEvents: A2AWireEvent[] = spans.map((sp, i) => ({
    event_id: `WIR-${5600 + runSequence * 10 + i}`,
    timestamp: now,
    work_id: workId,
    from_actor: sp.from_actor,
    to_actor: sp.to_actor,
    method: sp.hop === 3 ? 'VerifyGP07' : sp.hop === 4 ? 'PushNotify' : 'SendMessage',
    transport: sp.transport,
    hop: sp.hop,
    status_code: 200,
    latency_ms: sp.duration_ms,
    payload: {
      work_id: workId,
      span_id: sp.span_id,
      hop: sp.hop,
      stage: sp.stage_label_vi,
      artifact_id: sp.artifact_id ?? null,
      verdict_id: sp.verdict_id ?? null,
    },
  }));

  return {
    workId,
    messages,
    trace,
    newWireEvents,
    newArtifact,
    newVerdict,
    newTask,
  };
}

/**
 * Computes percentage geometry (leftPct, widthPct) for Gantt timeline bars.
 */
export function computeTimelineBars(
  trace: A2ATraceRun
): Array<A2ATraceSpan & { leftPct: number; widthPct: number }> {
  const total = Math.max(1, trace.total_duration_ms);
  return trace.spans.map((span) => {
    const leftPct = Math.max(0, Math.min(100, (span.start_ms / total) * 100));
    const rawWidth = (span.duration_ms / total) * 100;
    const widthPct = Math.max(4, Math.min(100 - leftPct, rawWidth));
    return {
      ...span,
      leftPct: Number(leftPct.toFixed(2)),
      widthPct: Number(widthPct.toFixed(2)),
    };
  });
}

export function formatDurationMs(ms: number): string {
  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(2)}s`;
  }
  return `${Math.round(ms)}ms`;
}

/**
 * Helper: fetch JSON with short timeout for localhost Live Mode endpoints.
 */
async function fetchJsonWithTimeout(url: string, timeoutMs = 2400): Promise<unknown> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    return await resp.json();
  } finally {
    globalThis.clearTimeout(timer);
  }
}

/**
 * Attempts to synchronize all Live Mode endpoints from RON-SHO Bridge (:8001) and OpenClaw (:18789).
 * Falls back cleanly to Demo dataset if localhost is unreachable.
 */
export async function fetchLiveA2ADataset(
  fallback: A2ADataset
): Promise<{
  connected: boolean;
  dataset: A2ADataset;
  reachableEndpoints: string[];
  errorMessage: string | null;
}> {
  const results = await Promise.allSettled([
    fetchJsonWithTimeout(A2A_LIVE_ENDPOINTS.summary),
    fetchJsonWithTimeout(A2A_LIVE_ENDPOINTS.groups),
    fetchJsonWithTimeout(A2A_LIVE_ENDPOINTS.wire),
    fetchJsonWithTimeout(A2A_LIVE_ENDPOINTS.locks),
    fetchJsonWithTimeout(A2A_LIVE_ENDPOINTS.verdicts),
    fetchJsonWithTimeout(A2A_LIVE_ENDPOINTS.artifacts),
    fetchJsonWithTimeout(A2A_LIVE_ENDPOINTS.dlq),
    fetchJsonWithTimeout(A2A_LIVE_ENDPOINTS.openclawAgentCard),
  ]);

  const labels = [
    '/a2a/live/summary',
    '/a2a/live/groups',
    '/a2a/live/wire',
    '/a2a/live/locks',
    '/a2a/live/verdicts',
    '/a2a/live/artifacts',
    '/a2a/live/dlq',
    '/.well-known/agent-card.json',
  ];

  const reachableEndpoints: string[] = [];
  results.forEach((res, idx) => {
    if (res.status === 'fulfilled') {
      reachableEndpoints.push(labels[idx]);
    }
  });

  if (reachableEndpoints.length === 0) {
    return {
      connected: false,
      dataset: fallback,
      reachableEndpoints: [],
      errorMessage:
        'Không thể kết nối tới RON-SHO Bridge (127.0.0.1:8001) và OpenClaw A2A (127.0.0.1:18789). Hệ thống tự động fallback sang dữ liệu Demo GRP-EXEC-CORE.',
    };
  }

  // Merge any available live payloads safely over the fallback structure
  const next: A2ADataset = {
    ...fallback,
    summary: { ...fallback.summary, captured_at: new Date().toISOString() },
  };

  if (results[0].status === 'fulfilled' && results[0].value && typeof results[0].value === 'object') {
    const s = results[0].value as Partial<A2ALiveSummary>;
    next.summary = {
      ...next.summary,
      actors: typeof s.actors === 'number' ? s.actors : next.summary.actors,
      wire_events: typeof s.wire_events === 'number' ? s.wire_events : next.summary.wire_events,
      active_locks: typeof s.active_locks === 'number' ? s.active_locks : next.summary.active_locks,
      dlq_items: typeof s.dlq_items === 'number' ? s.dlq_items : next.summary.dlq_items,
    };
  }

  if (results[2].status === 'fulfilled' && Array.isArray(results[2].value)) {
    next.wireEvents = results[2].value as A2AWireEvent[];
  }
  if (results[3].status === 'fulfilled' && Array.isArray(results[3].value)) {
    next.locks = results[3].value as A2ALiveLock[];
  }
  if (results[4].status === 'fulfilled' && Array.isArray(results[4].value)) {
    next.verdicts = results[4].value as A2AVerdictRecord[];
  }
  if (results[5].status === 'fulfilled' && Array.isArray(results[5].value)) {
    next.artifacts = results[5].value as A2AArtifactRecord[];
  }
  if (results[6].status === 'fulfilled' && Array.isArray(results[6].value)) {
    next.dlq = results[6].value as A2ADlqItem[];
  }

  return {
    connected: true,
    dataset: next,
    reachableEndpoints,
    errorMessage: null,
  };
}

/**
 * Sends a real JSON-RPC SendMessage / GetTask request in Live Mode (with safe Demo fallback).
 */
export async function executeA2AJsonRpc(params: {
  mode: 'DEMO' | 'LIVE';
  agent: A2AAgentCard;
  method: 'SendMessage' | 'GetTask';
  workId: string;
  messageText: string;
  returnImmediately: boolean;
  attachedJson: Record<string, unknown> | null;
}): Promise<{
  source: 'LIVE_RPC' | 'DEMO_SIMULATED';
  requestBody: Record<string, unknown>;
  chunks: string[];
  artifactJson: Record<string, unknown>;
  latencyMs: number;
  note: string;
}> {
  const { mode, agent, method, workId, messageText, returnImmediately, attachedJson } = params;
  const reqId = `rpc-${Date.now().toString(36)}`;
  const requestBody: Record<string, unknown> = {
    jsonrpc: '2.0',
    id: reqId,
    method,
    params:
      method === 'SendMessage'
        ? {
            work_id: workId,
            target_actor_id: agent.actor_id,
            returnImmediately,
            isolation_contract: agent.isolation_contract,
            message: {
              role: 'operator',
              parts: [
                { type: 'text', text: messageText },
                ...(attachedJson ? [{ type: 'data', mimeType: 'application/json', data: attachedJson }] : []),
              ],
            },
          }
        : {
            task_id: workId,
            actor_id: agent.actor_id,
            includeArtifacts: true,
          },
  };

  if (mode === 'LIVE') {
    const targetUrl =
      agent.actor_id === 'OPENCLAW_EXEC' ? A2A_LIVE_ENDPOINTS.openclawRpc : `${RONSHO_BRIDGE_BASE}/a2a`;
    const started = performance.now();
    try {
      const controller = new AbortController();
      const timer = globalThis.setTimeout(() => controller.abort(), 2800);
      const resp = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });
      globalThis.clearTimeout(timer);
      if (resp.ok) {
        const json = (await resp.json()) as Record<string, unknown>;
        const latencyMs = Math.max(1, Math.round(performance.now() - started));
        return {
          source: 'LIVE_RPC',
          requestBody,
          chunks: [
            `[LIVE ${targetUrl}] HTTP ${resp.status} · ${latencyMs}ms`,
            `[A2A] Nhận phản hồi JSON-RPC từ ${agent.actor_id}`,
          ],
          artifactJson: json,
          latencyMs,
          note: `Phản hồi trực tiếp từ ${targetUrl}.`,
        };
      }
    } catch {
      // Auto-fallback to deterministic Demo streaming response
    }
  }

  const sha = deterministicHex64(`${reqId}:${agent.actor_id}:${messageText}`);
  const artifactId = `ART-${agent.actor_id.slice(0, 3)}-${Math.floor(1000 + (parseInt(sha.slice(0, 4), 16) % 8999))}`;
  const chunks =
    method === 'SendMessage'
      ? [
          `[ACK · ${agent.transport}] ${agent.actor_id} tiếp nhận ${method} (returnImmediately=${String(returnImmediately)}) cho ${workId}.`,
          `[ISOLATION] Đã khóa ngữ cảnh task_in_artifact_out_only=true · no_shared_internal_tools=true.`,
          `[STREAM 1/2] Đang xử lý yêu cầu: "${messageText.slice(0, 80)}${messageText.length > 80 ? '…' : ''}"${attachedJson ? ' kèm đính kèm JSON.' : '.'}`,
          `[STREAM 2/2] Hoàn tất đóng gói ${artifactId} · SHA-256 ${sha.slice(0, 16)}… · Trạng thái TASK_STATE_COMPLETED.`,
        ]
      : [
          `[GET_TASK] Đang truy vấn trạng thái ${workId} trên ${agent.actor_id} (${agent.endpoint}).`,
          `[STATE] TASK_STATE_COMPLETED · 1 Artifact sẵn sàng đối chiếu GP-07.`,
        ];

  const artifactJson: Record<string, unknown> = {
    jsonrpc: '2.0',
    id: reqId,
    result: {
      taskId: `TSK-${reqId.toUpperCase()}`,
      work_id: workId,
      actor_id: agent.actor_id,
      model_family: agent.model_family,
      returnImmediately,
      state: 'TASK_STATE_COMPLETED',
      artifact: {
        artifact_id: artifactId,
        mimeType: 'application/json',
        sha256: sha,
        isolation_contract: agent.isolation_contract,
        attached_input_keys: attachedJson ? Object.keys(attachedJson) : [],
        summary: `Phản hồi chuẩn A2A từ ${agent.display_name} cho ${workId}.`,
      },
    },
  };

  return {
    source: 'DEMO_SIMULATED',
    requestBody,
    chunks,
    artifactJson,
    latencyMs: agent.latency_ms,
    note:
      mode === 'LIVE'
        ? 'Endpoint localhost không phản hồi — tự động mô phỏng phản hồi streaming chuẩn A2A.'
        : 'Chế độ Demo Mode — phản hồi streaming theo đặc tả A2A JSON-RPC.',
  };
}

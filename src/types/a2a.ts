export type A2ADataMode = 'DEMO' | 'LIVE';

export type A2AConnectionState = 'DEMO_READY' | 'LIVE_CONNECTED' | 'LIVE_FALLBACK_DEMO' | 'LIVE_SYNCING';

export type A2AProviderFamily = 'Google' | 'OpenAI' | 'Multi';

export type A2AAgentStatus = 'ONLINE' | 'BUSY' | 'IDLE';

export type A2ATaskState =
  | 'TASK_STATE_WORKING'
  | 'TASK_STATE_COMPLETED'
  | 'VERIFIED'
  | 'ACCEPTED'
  | 'TASK_STATE_CANCELED';

export type A2ALifecycleStage = 1 | 2 | 3 | 4;

export interface A2AIsolationContract {
  task_in_artifact_out_only: boolean;
  no_shared_internal_tools: boolean;
  max_hop: number;
  cross_family_verifier_required: boolean;
}

export interface A2AAgentCard {
  actor_id: string;
  display_name: string;
  group_id: string;
  model_family: string;
  provider_family: A2AProviderFamily;
  transport: string;
  endpoint: string;
  return_immediately?: boolean;
  roles: string[];
  permissions: string[];
  tools: string[];
  status: A2AAgentStatus;
  enabled: boolean;
  latency_ms: number;
  last_ping_at: string;
  protocol_version: string;
  agent_card_url: string;
  isolation_contract: A2AIsolationContract;
  description_vi: string;
  description_en: string;
}

export interface A2AGroupInfo {
  group_id: string;
  name: string;
  max_hop: number;
  lead_actor_id: string;
  verifier_actor_id: string;
  active_actors: string[];
}

export interface A2ALiveSummary {
  actors: number;
  wire_events: number;
  active_locks: number;
  dlq_items: number;
  group_id: string;
  max_hop: number;
  lead_actor_id: string;
  captured_at: string;
}

export interface A2ATaskRecord {
  task_id: string;
  work_id: string;
  title: string;
  from_actor: string;
  to_actor: string;
  state: A2ATaskState;
  hop: number;
  created_at: string;
  updated_at: string;
  duration_ms: number;
  return_immediately: boolean;
  push_webhook_url: string | null;
  artifact_id: string | null;
}

export interface A2ADlqItem {
  dlq_id: string;
  work_id: string;
  task_id: string;
  actor_id: string;
  error_code: string;
  reason: string;
  retry_count: number;
  failed_at: string;
  payload: Record<string, unknown>;
}

export interface A2AFirewallEvent {
  event_id: string;
  timestamp: string;
  source_ip: string;
  claimed_client: string;
  downgraded_identity: 'UNKNOWN_CLIENT';
  enforced_permission: 'READ_ONLY';
  attempted_route: string;
  action: 'BLOCKED_MUTATION' | 'DOWNGRADED_READ_ONLY';
  reason: string;
}

export interface A2ABearerTokenStatus {
  token_name: string;
  masked_preview: string;
  issuer: string;
  status: 'VALID' | 'ROTATION_DUE' | 'REVOKED';
  fail_closed_mode: boolean;
  scopes: string[];
  rotated_at: string;
  expires_at: string;
}

export interface A2ALiveLock {
  lock_id: string;
  scope_path: string;
  work_id: string;
  owner_actor_id: string;
  fencing_token: string;
  fcfs_rank: number;
  ttl_seconds: number;
  acquired_at: string;
  status: 'ACTIVE' | 'EXPIRED';
}

export interface A2AWireEvent {
  event_id: string;
  timestamp: string;
  work_id: string;
  from_actor: string;
  to_actor: string;
  method: 'SendMessage' | 'GetTask' | 'CancelTask' | 'SubmitArtifact' | 'VerifyGP07' | 'PushNotify';
  transport: string;
  hop: number;
  status_code: number;
  latency_ms: number;
  payload: Record<string, unknown>;
}

export interface A2AVerdictRecord {
  verdict_id: string;
  work_id: string;
  builder_actor: string;
  builder_family: A2AProviderFamily;
  verifier_actor: string;
  verifier_family: A2AProviderFamily;
  cross_family_ok: boolean;
  verdict: 'VERIFIED' | 'HOLD_REWORK' | 'ACCEPTED';
  summary: string;
  issued_at: string;
  artifact_sha256: string;
  raw: Record<string, unknown>;
}

export interface A2AArtifactRecord {
  artifact_id: string;
  work_id: string;
  producer_actor: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  created_at: string;
  summary: string;
  data: Record<string, unknown>;
}

export interface A2APushConfig {
  webhook_url: string;
  auth_header: string;
  events: string[];
  enabled: boolean;
  last_test_status: string | null;
}

export interface A2ACardValidationResult {
  actor_id: string;
  valid: boolean;
  checked_at: string;
  source: 'LIVE_ENDPOINT' | 'DEMO_SCHEMA';
  endpoint: string;
  checks: {
    name: string;
    passed: boolean;
    detail: string;
  }[];
  raw_card: Record<string, unknown>;
}

export interface A2AOrchestrationMessage {
  id: string;
  timestamp: string;
  kind: 'OPERATOR_PROMPT' | 'LEAD_PLAN' | 'TASK_IN' | 'ARTIFACT_OUT' | 'GP07_VERDICT' | 'FINAL_SUMMARY';
  actor_id: string;
  target_actor_id?: string;
  work_id: string;
  hop?: number;
  title: string;
  body: string;
  provider_family?: A2AProviderFamily;
  artifact_id?: string;
  artifact_sha256?: string;
  verdict_id?: string;
  json_payload?: Record<string, unknown>;
}

export interface A2ATraceSpan {
  span_id: string;
  work_id: string;
  hop: number;
  from_actor: string;
  to_actor: string;
  from_family: A2AProviderFamily;
  to_family: A2AProviderFamily;
  stage: A2ALifecycleStage;
  stage_label_vi: string;
  action_label: string;
  start_ms: number;
  duration_ms: number;
  status: 'OK' | 'VERIFIED' | 'ACCEPTED' | 'WORKING';
  transport: string;
  fencing_token?: string;
  artifact_id?: string;
  verdict_id?: string;
  explanation_vi: string;
  explanation_en: string;
}

export interface A2ATraceRun {
  run_id: string;
  work_id: string;
  prompt: string;
  created_at: string;
  max_hop: number;
  used_hops: number;
  total_duration_ms: number;
  current_stage: A2ALifecycleStage;
  lead_actor_id: string;
  verifier_actor_id: string;
  spans: A2ATraceSpan[];
}

export interface A2ADataset {
  summary: A2ALiveSummary;
  group: A2AGroupInfo;
  agents: A2AAgentCard[];
  tasks: A2ATaskRecord[];
  dlq: A2ADlqItem[];
  tokenStatus: A2ABearerTokenStatus;
  firewallEvents: A2AFirewallEvent[];
  locks: A2ALiveLock[];
  wireEvents: A2AWireEvent[];
  verdicts: A2AVerdictRecord[];
  artifacts: A2AArtifactRecord[];
  traces: A2ATraceRun[];
}

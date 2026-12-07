export type TraceAiSource =
  | 'ALL AI'
  | 'ANTIGRAVITY'
  | 'GPT'
  | 'GEMINI'
  | 'CODEX'
  | 'CLAUDE'
  | 'KILO'
  | 'OPENCLAW'
  | 'OPENCODE'
  | 'GOOSE'
  | 'HERMES';

export type TraceConcreteAiSource = Exclude<TraceAiSource, 'ALL AI'>;

export type TraceStatus = 'SUCCESS' | 'RUNNING' | 'ERROR' | 'BLOCKED';

export type TraceStatusFilter = 'ALL STATUS' | 'RUNNING' | 'ERROR' | 'BLOCKED' | 'ANOMALIES';

export type TracePermission = 'R+W+X' | 'R+VRF' | 'RO';

export type TraceActionKind = 'READ' | 'OPS' | 'VERIFY' | 'DOC';

export type TraceEnvKind = 'LOCAL' | 'BRIDGE' | 'CLI' | 'WEB' | 'BROWSER' | 'SANDBOX';

export type TraceTimeWindow = '' | '1' | '7';

export type TraceLifecycleStage = 1 | 2 | 3 | 4;

export type TraceConnectionMode = 'DEMO' | 'LIVE';

export type TraceSortMode = 'TIME_DESC' | 'DURATION_DESC' | 'ANOMALY_FIRST' | 'AI_SOURCE_ASC';

export type TraceSseState = 'LIVE_CONNECTED' | 'DEMO_SIMULATED' | 'PAUSED' | 'FALLBACK_DEMO' | 'CONNECTING';

export interface AgentTraceRecord {
  trace_id: string;
  ai_source: TraceConcreteAiSource;
  env: TraceEnvKind;
  actor_id: string;
  chat_name: string;
  id_ai: string;
  permission: TracePermission;
  tools_allowed: string[];
  tools_count?: number;
  status: TraceStatus;
  anomaly_count: number;
  anomaly_reason?: string;
  action: TraceActionKind;
  tool: string;
  target: string;
  work_id: string;
  work_scope: string;
  lifecycle_stage: TraceLifecycleStage;
  duration_ms: number | null;
  timestamp_iso: string;
  time_display: string;
  gateway_label: string;
  unified_diff: string | null;
  input_args: Record<string, unknown>;
  output_preview: Record<string, unknown>;
}

export interface TraceFilterCriteria {
  aiSource: TraceAiSource;
  statusFilter: TraceStatusFilter;
  env: 'ALL' | TraceEnvKind;
  action: 'ALL' | TraceActionKind;
  timeWindow: TraceTimeWindow;
  searchQuery: string;
}

export interface TraceVisibleSections {
  aiHouse: boolean;
  ronshoHouse: boolean;
  opsInfo: boolean;
}

export interface TraceSystemTelemetry {
  gateStatus: 'PASS' | 'FAIL_CLOSED';
  lessonsCount: number;
  activeLocksCount: number;
}

export interface ShiftBoardWorkItem {
  work_id: string;
  title: string;
  agent_id: string;
  chat_binding: string;
  status: string;
  verifier_status: string;
  progress_pct: number;
  fault_flag: boolean;
  fault_reason: string;
  blocker: string;
  next_action: string;
  blocker_or_next: string;
  updated_at_utc: string;
  canonical_state: string;
  acceptance_state: string | null;
  decision_bucket: string;
  age_seconds: number;
  age_label: string;
  is_stale: boolean;
  needs_ron: boolean;
  owner_health: string;
  has_owner: boolean;
  has_chat_binding: boolean;
  checkpoint_label: string;
  active_locks: Array<{ file_path?: string; owner_chat_id?: string }>;
  updated_vn: string;
}

export interface ShiftBoardResponse {
  status: string;
  source_of_truth?: string;
  counts: {
    open_verifier_queue: number;
    hold_pending: number;
    done: number;
    verified: number;
    accepted: number;
  };
  active_locks_count: number;
  active_locks: Array<{
    file_path: string;
    owner_chat_id?: string;
    owner_actor_id?: string;
    work_id?: string;
    locked_at?: string;
  }>;
  work_items_count: number;
  work_items: ShiftBoardWorkItem[];
  timestamp_utc?: string;
}

export interface BridgePulseResponse {
  status: string;
  kill_switch: {
    enabled: boolean;
    status: string;
    reason: string;
    updated_at: string;
  };
  bridge_pid: number;
  uptime_sec: number;
  in_flight_count: number;
  stuck_count: number;
  browser_tabs_active: number;
  browser_stuck_count: number;
  multi_ai_oee_24h: Array<{
    platform: string;
    total_calls: number;
    ok_calls: number;
    err_calls: number;
    in_flight: number;
    success_rate_pct: number;
    avg_ms: number;
    last_call_at?: string;
  }>;
  latest_dual_probe?: {
    probed_at?: string;
    local_ok: number;
    local_ms: number;
    tailscale_ok: number;
    tailscale_ms: number;
    diagnosis: string;
    error_detail?: string | null;
  } | null;
  recent_incidents: Array<{
    incident_id: string;
    captured_at: string;
    reason: string;
    filename: string;
    size_kb: number;
    detail: string;
  }>;
  timestamp_utc?: string;
}

export interface WireLogEntry {
  ts_vn: string;
  client_platform: string;
  method: string;
  path: string;
  tool_name?: string;
  stage: string;
  http_status: number;
  latency_ms: number;
  action_summary?: string;
}

export interface WireLogResponse {
  status: string;
  count: number;
  entries: WireLogEntry[];
}

export async function fetchShiftBoard(): Promise<ShiftBoardResponse> {
  const res = await fetch('/health/shift-board', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as ShiftBoardResponse;
}

export async function fetchBridgePulse(): Promise<BridgePulseResponse> {
  const res = await fetch('/health/pulse', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as BridgePulseResponse;
}

export async function fetchWireLog(limit = 20): Promise<WireLogResponse> {
  const res = await fetch(`/health/wire-log?limit=${limit}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as WireLogResponse;
}

export async function postSovereignWorkAction(params: {
  work_id: string;
  action: string;
  new_owner?: string;
  reason?: string;
}): Promise<{ ok: boolean; status?: string; detail?: string; message?: string }> {
  const res = await fetch('/control-tower/work/sovereign-action', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-RON-WORK-ID': params.work_id,
      'X-RON-ACTOR-ID': 'RON_HUMAN_SOVEREIGN',
      'X-RON-SESSION-ID': 'RONSHO-CONTROL-CENTER-UI',
    },
    credentials: 'same-origin',
    body: JSON.stringify({
      work_id: params.work_id,
      action: params.action,
      actor_role: 'RON_HUMAN_SOVEREIGN',
      new_owner: params.new_owner ?? '',
      reason: params.reason ?? 'CONTROL_CENTER_3000',
    }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return {
    ok: res.ok && data.ok !== false && data.allowed !== false,
    status: String(data.status ?? res.status),
    detail: String(data.detail ?? data.message ?? data.error ?? data.reason ?? ''),
    message: String(data.message ?? data.status ?? ''),
  };
}

export async function postPushVerifier(
  workId: string
): Promise<{ ok: boolean; status: string; detail: string }> {
  const res = await fetch('/control-tower/verifier-queue/push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-RON-WORK-ID': workId,
      'X-RON-ACTOR-ID': 'RON_HUMAN_SOVEREIGN',
      'X-RON-SESSION-ID': 'RONSHO-CONTROL-CENTER-UI',
    },
    credentials: 'same-origin',
    body: JSON.stringify({ work_id: workId }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const st = String(data.status ?? '').toUpperCase();
  const isOk =
    res.ok &&
    data.allowed !== false &&
    (st === 'PUSHED' || st === 'ALREADY_OPEN');
  return {
    ok: isOk,
    status: st || `HTTP_${res.status}`,
    detail: String(
      data.error ?? data.message ?? data.reason ?? data.status ?? `HTTP ${res.status}`
    ),
  };
}

export async function postKillSwitch(enabled: boolean, reason: string): Promise<{ ok: boolean; enabled: boolean; status: string }> {
  const res = await fetch('/health/kill-switch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      enabled,
      reason: reason || (enabled ? 'LOCKED_BY_RON_CONTROL_CENTER' : 'RESUMED_BY_RON_CONTROL_CENTER'),
      updated_by: 'RON_SOVEREIGN',
    }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return {
    ok: res.ok && data.allowed !== false,
    enabled: Boolean(data.enabled ?? enabled),
    status: String(data.status ?? (enabled ? 'LOCKED' : 'OPEN')),
  };
}

export async function postReleaseFileLock(
  filePath: string,
  ownerChatId = '',
  reason = 'SOVEREIGN_EMERGENCY_RELEASE_SYS05'
): Promise<{ ok: boolean; detail: string }> {
  const res = await fetch('/health/file-lock/release', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      file_path: filePath,
      owner_chat_id: ownerChatId,
      force: true,
      actor: 'RON_HUMAN_SOVEREIGN',
      reason,
      released_at_utc: new Date().toISOString(),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return {
    ok: res.ok && data.released !== false,
    detail: String(data.status ?? data.message ?? `HTTP ${res.status}`),
  };
}

export async function fetchBootstrapPacket(): Promise<Record<string, unknown>> {
  const res = await fetch('/control-tower/bootstrap-packet', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

export interface McpFleetSession {
  session_key: string; actor_id: string; platform: string; principal_id?: string;
  chat_instance_id?: string; chat_name?: string; workspace_id?: string; workspace_root?: string;
  worktree_slot_id?: string | null; git_branch?: string; git_head?: string; work_id?: string;
  demand_summary?: string; scope_paths?: string[]; heartbeat_at_utc?: string; expires_at_utc?: string;
}
export interface McpFleetBlockingItem { kind: string; actor?: string; path?: string; tool?: string; work_id?: string; lock_id?: string; }
export interface McpWorktreeSlot { slot_id: string; status?: string; branch_name?: string; owner_work_id?: string; }
export interface McpFleetRadarResponse {
  ok: boolean; schema?: string; generated_at_utc?: string;
  host_workspace?: { git_branch?: string; git_head?: string; workspace_id?: string };
  active_sessions_count: number; active_sessions: McpFleetSession[];
  inflight_count: number; active_locks_count: number; blocking_items: McpFleetBlockingItem[];
  worktree_pool: McpWorktreeSlot[];
  capacity?: { pressure_level?: string; safe_concurrent_read_sessions?: number; safe_concurrent_isolated_write_sessions?: number; sqlite_writer_model?: string; safe_to_reload_bridge?: boolean };
  error?: string;
}
export interface BridgeSyncStatusResponse {
  status: string; gate?: string; service?: string;
  last_receipt?: { status?: string; deployed_at_utc?: string; requested_by?: string; files_count?: number; gp07_proofs?: Array<{ work_id?: string; verification_id?: string }> } | null;
}
export async function fetchMcpFleetRadar(): Promise<McpFleetRadarResponse> {
  const res = await fetch('/a2a/bridge/fleet_radar', { cache: 'no-store' });
  const ct = res.headers.get('content-type') || '';
  if (!res.ok || !ct.includes('application/json')) throw new Error(`HTTP ${res.status} (cần khởi động lại Control Center :3000 để mở proxy /a2a/bridge)`);
  return (await res.json()) as McpFleetRadarResponse;
}
export async function fetchBridgeSyncStatus(): Promise<BridgeSyncStatusResponse> {
  const res = await fetch('/a2a/bridge/sync_status', { cache: 'no-store' });
  const ct = res.headers.get('content-type') || '';
  if (!res.ok || !ct.includes('application/json')) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as BridgeSyncStatusResponse;
}

/**
 * Honest Source-Truth Client for Domain 1 SC-03B System Arsenal (:3000 -> /api/v1/workspace/*).
 * Enforces v0.1 Operational Contract:
 * - Zero hardcoded LIVE badge.
 * - Offline/error transitions to STALE (if lastGoodReadUtc exists) or QUERY_ERROR, locking Run buttons.
 * - Bridge alive + single tool failure isolates TOOL_EXEC_ERROR to that card (TC-03).
 */

export type ArsenalSourceState = 'CHECKING' | 'LIVE' | 'STALE' | 'QUERY_ERROR';

export interface ArsenalToolItem {
  name: string;
  tier: string;
  mode?: string;
  group?: string;
  signature?: string;
  description: string;
  sample_args?: Record<string, unknown>;
}

export interface ArsenalSkillItem {
  slug: string;
  name: string;
  description: string;
  path: string;
}

export interface ArsenalDatabaseItem {
  alias: string;
  name?: string;
  online: boolean;
  path?: string;
  tables_count?: number;
}

export interface ArsenalFeatureItem {
  id: string;
  name: string;
  route: string;
  status: string;
  detail: string;
}

export interface ArsenalCapabilitiesPayload {
  ok: boolean;
  generated_at_utc: string;
  summary: {
    total_tools: number;
    tier1_tools: number;
    aios_active_tools_count?: number;
    total_skills: number;
    dbs_online: number;
    live_features: number;
    mock_features: number;
  };
  tools: ArsenalToolItem[];
  skills: ArsenalSkillItem[];
  databases: ArsenalDatabaseItem[];
  features: ArsenalFeatureItem[];
}

export interface ArsenalStateSnapshot {
  sourceState: ArsenalSourceState;
  payload: ArsenalCapabilitiesPayload | null;
  lastGoodReadUtc: string | null;
  errorDetail: string | null;
}

export interface PlaygroundRunResult {
  ok: boolean;
  tool: string;
  elapsed_ms: number;
  http_status: number;
  isolated_tool_error: boolean;
  output_text: string;
}

const ARSENAL_CACHE_KEY = 'ronsho_sc03b_arsenal_last_good_v1';

export const PLAYGROUND_DEFAULT_ARGS: Record<string, string> = {
  load_skill: JSON.stringify({ name: '' }, null, 2),
  local_file_reader: JSON.stringify({ path: 'AGENTS.md', start_line: 1, end_line: 18 }, null, 2),
  vault_search: JSON.stringify({ query: 'RON-SHO', db: 'all', limit: 5 }, null, 2),
  db_schema: JSON.stringify({ db: 'aios' }, null, 2),
  db_query: JSON.stringify({ db: 'aios', sql: "SELECT name FROM sqlite_master WHERE type='table' LIMIT 8" }, null, 2),
  browser_status: JSON.stringify({}, null, 2),
  gworkspace_status: JSON.stringify({}, null, 2),
};

function readCachedGood(): { payload: ArsenalCapabilitiesPayload; lastGoodReadUtc: string } | null {
  try {
    const raw = window.sessionStorage.getItem(ARSENAL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { payload?: ArsenalCapabilitiesPayload; lastGoodReadUtc?: string };
    if (parsed?.payload?.ok && parsed.lastGoodReadUtc) {
      return { payload: parsed.payload, lastGoodReadUtc: parsed.lastGoodReadUtc };
    }
  } catch {
    /* ignore */
  }
  return null;
}

export async function loadArsenalCapabilities(
  forceRefresh = false,
  simulateOffline = false
): Promise<ArsenalStateSnapshot> {
  const cached = typeof window !== 'undefined' ? readCachedGood() : null;
  if (simulateOffline) {
    return cached
      ? {
          sourceState: 'STALE',
          payload: cached.payload,
          lastGoodReadUtc: cached.lastGoodReadUtc,
          errorDetail: 'Mất kết nối tới nguồn Workspace :8791 — đang hiển thị bản chụp cũ (STALE) và khóa chạy thử.',
        }
      : {
          sourceState: 'QUERY_ERROR',
          payload: null,
          lastGoodReadUtc: null,
          errorDetail: 'QUERY_ERROR: Không kết nối được nguồn Workspace :8791 và chưa có bản đọc tốt trước đó.',
        };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const url = forceRefresh
      ? '/api/v1/workspace/capabilities?refresh=1'
      : '/api/v1/workspace/capabilities';
    const resp = await fetch(url, { cache: 'no-store', signal: controller.signal });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const json = (await resp.json()) as ArsenalCapabilitiesPayload;
    if (!json || json.ok !== true || !json.summary) {
      throw new Error('Phản hồi capabilities không hợp lệ');
    }
    const readUtc = json.generated_at_utc || new Date().toISOString();
    try {
      window.sessionStorage.setItem(
        ARSENAL_CACHE_KEY,
        JSON.stringify({ payload: json, lastGoodReadUtc: readUtc })
      );
    } catch {
      /* ignore */
    }
    return { sourceState: 'LIVE', payload: json, lastGoodReadUtc: readUtc, errorDetail: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (cached) {
      return {
        sourceState: 'STALE',
        payload: cached.payload,
        lastGoodReadUtc: cached.lastGoodReadUtc,
        errorDetail: `Mất kết nối nguồn :8791 (${msg}) · Giữ dữ liệu STALE từ ${cached.lastGoodReadUtc} và khóa nút chạy thử.`,
      };
    }
    return {
      sourceState: 'QUERY_ERROR',
      payload: null,
      lastGoodReadUtc: null,
      errorDetail: `QUERY_ERROR: Không tải được System Arsenal từ :8791 (${msg}).`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function executeArsenalToolTest(
  toolName: string,
  rawJsonArgs: string
): Promise<PlaygroundRunResult> {
  let parsedArgs: Record<string, unknown> = {};
  try {
    parsedArgs = rawJsonArgs.trim() ? (JSON.parse(rawJsonArgs) as Record<string, unknown>) : {};
  } catch (err) {
    return {
      ok: false,
      tool: toolName,
      elapsed_ms: 0,
      http_status: 400,
      isolated_tool_error: true,
      output_text: `INVALID_ARGS_JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  const started = Date.now();
  const resp = await fetch('/api/v1/workspace/tools/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tool: toolName, args: parsedArgs }),
  });
  const elapsed = Date.now() - started;
  if (resp.status === 502 || resp.status === 503 || resp.status === 504) {
    throw new Error(`UPSTREAM_UNREACHABLE_HTTP_${resp.status}`);
  }
  const data = (await resp.json()) as {
    ok?: boolean;
    elapsed_ms?: number;
    error?: string;
    result?: unknown;
  };
  const ok = Boolean(resp.ok && data.ok !== false);
  return {
    ok,
    tool: toolName,
    elapsed_ms: data.elapsed_ms ?? elapsed,
    http_status: resp.status,
    isolated_tool_error: !ok,
    output_text: ok
      ? JSON.stringify(data.result ?? data, null, 2)
      : `TOOL_EXEC_ERROR (HTTP ${resp.status}): ${data.error || JSON.stringify(data)}`,
  };
}

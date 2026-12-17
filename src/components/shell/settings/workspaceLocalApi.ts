// DATA_CONTRACT for Workspace (:8791) settings panels, proxied via server.ts -> workspaceProxyRoutes.ts.
// Shapes mirror live responses of products/ronsho_workspace/backend (verified 2026-12-17).

export interface RemoteStatusResponse {
  ok: boolean;
  online: boolean;
  device_name: string;
  tailscale_url: string;
  tailscale_ips: string[];
  serve_active: boolean;
  serve_target: string;
}

export interface RemoteToggleRequest {
  enabled: boolean;
  device_name?: string;
}

export interface OllamaModel {
  name: string;
  sizeBytes: number;
  parameterSize: string;
  quantization: string;
  modifiedAt: string;
}

export interface OllamaTagsResponse {
  ok: boolean;
  baseUrl: string;
  httpStatus: number;
  elapsedMs: number;
  models: OllamaModel[];
  detail: string;
}

export interface WorkspaceDescriptor {
  workspace_id: string;
  name: string;
  repo_path: string;
  default_branch: string;
  branches: string[];
  is_git: boolean;
  exists: boolean;
}

export interface BootstrapResponse {
  workspaces: WorkspaceDescriptor[];
  active_epoch?: string;
}

export interface WorkspaceMutationRequest {
  action: 'add' | 'clone';
  repo_path?: string;
  git_url?: string;
  dest_dir?: string;
  name?: string;
}

export interface DesignGateViolation {
  file?: string;
  line?: number;
  rule?: string;
  match?: string;
}

export interface DesignGateResult {
  ok: boolean;
  passed: boolean;
  checked_files: number;
  violations_count: number;
  violations: DesignGateViolation[];
  engine: string;
  checked_at: string;
}

export interface DesignGateResponse {
  ok: boolean;
  contract_path?: string;
  gate_result?: DesignGateResult;
}

export class WorkspaceApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const UPSTREAM_DOWN = 'WORKSPACE_UPSTREAM_UNREACHABLE';

export function isUpstreamDown(err: unknown): boolean {
  return err instanceof WorkspaceApiError && (err.status === 502 || err.message.includes(UPSTREAM_DOWN));
}

export async function workspaceFetch<T>(path: string, init?: { method?: 'GET' | 'POST'; body?: unknown; timeoutMs?: number }): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), init?.timeoutMs ?? 8000);
  try {
    const resp = await fetch(path, {
      method: init?.method ?? 'GET',
      headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
    const text = await resp.text();
    let data = {} as T & { error?: string; detail?: string };
    if (text) {
      try {
        data = JSON.parse(text) as T & { error?: string; detail?: string };
      } catch {
        throw new WorkspaceApiError(resp.ok ? 'INVALID_JSON_RESPONSE' : `HTTP ${resp.status}`, resp.status);
      }
    }
    if (!resp.ok) {
      throw new WorkspaceApiError(String(data.detail || data.error || `HTTP ${resp.status}`), resp.status);
    }
    return data as T;
  } catch (err) {
    if (err instanceof WorkspaceApiError) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    throw new WorkspaceApiError(msg, 0);
  } finally {
    window.clearTimeout(timer);
  }
}

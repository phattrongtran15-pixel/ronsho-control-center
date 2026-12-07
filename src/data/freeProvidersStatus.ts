/**
 * Pure schema parser, visual token mapping, and env-var reference metadata for
 * Bridge :8001 read-only endpoint `GET /health/free-providers-status`
 * (schema: `B05_FREE_PROVIDERS_4LIGHTS_V1`).
 *
 * SECURITY INVARIANT:
 * - Strictly read-only status consumption via RON-SHO Bridge :8001.
 * - Declares ONLY environment variable names (Credential References).
 * - NEVER stores, accepts, or transmits raw API secrets from the frontend.
 * - NEVER calls external AI provider APIs directly.
 */

export const FREE_PROVIDERS_SCHEMA_ID = 'B05_FREE_PROVIDERS_4LIGHTS_V1' as const;
export const FREE_PROVIDERS_BRIDGE_PATH = '/health/free-providers-status' as const;
export const FREE_PROVIDERS_PROXY_PATH = '/api/aios-bridge/free-providers-status' as const;

export type FreeProviderId = 'groq' | 'gemini' | 'openrouter' | 'cloudflare';
export type FreeProviderLightState = 'ONLINE' | 'COOLDOWN_429' | 'NO_KEY' | 'DEGRADED' | 'UNKNOWN';
export type FreeProviderLightColor = 'green' | 'yellow' | 'gray' | 'red';
export type FreeProviderTaskProfile =
  | 'reasoning'
  | 'coding'
  | 'long_read'
  | 'bulk_filter'
  | 'audio';

export interface FreeProviderEnvMetadata {
  providerId: FreeProviderId;
  canonicalName: string;
  envVarNames: readonly string[];
  roleVi: string;
  defaultFreeTier: string;
}

export interface FreeProviderLightItem {
  provider_id: string;
  display_name: string;
  state: FreeProviderLightState;
  color: FreeProviderLightColor;
  key_present: boolean;
  key_count: number;
  cooldown_remaining_sec: number;
  last_model: string;
  success_count: number;
  error_count: number;
  total_saved_tokens: number;
  free_tier: string;
  env_vars: readonly string[];
}

export interface FreeProvidersStatusPayload {
  schema: string;
  owner_block: string;
  boundary: string;
  online_providers: number;
  total_providers: number;
  total_saved_tokens: number;
  lights: FreeProviderLightItem[];
  task_profiles: FreeProviderTaskProfile[];
  checked_at_utc: string;
}

export interface FreeProvidersApiResponse {
  ok: boolean;
  truth_state: 'LIVE' | 'ERROR' | 'UNKNOWN';
  bridge_origin: string;
  endpoint: string;
  latency_ms: number | null;
  fetched_at_utc: string;
  data: FreeProvidersStatusPayload | null;
  error: string | null;
}

export interface LightStateStyleMeta {
  state: FreeProviderLightState;
  color: FreeProviderLightColor;
  labelVi: string;
  badgeClass: string;
  dotClass: string;
  ringClass: string;
}

export interface TaskProfileMeta {
  id: FreeProviderTaskProfile;
  labelVi: string;
  hintVi: string;
}

/**
 * Canonical 4 free providers & their server-side environment variable names ONLY.
 */
export const CANONICAL_FREE_PROVIDERS_ENV: readonly FreeProviderEnvMetadata[] = [
  {
    providerId: 'groq',
    canonicalName: 'GroqCloud',
    envVarNames: ['GROQ_API_KEY'],
    roleVi: 'Suy luận nhanh, lọc hàng loạt & Whisper Audio',
    defaultFreeTier: 'GPT-OSS 120B/Qwen3.8: 1k RPD; Llama 3.1 8B: 14.4k RPD; Whisper: 2k RPD',
  },
  {
    providerId: 'gemini',
    canonicalName: 'Google Gemini API',
    envVarNames: ['GEMINI_API_KEYS'],
    roleVi: 'Đọc tài liệu dài & tổng hợp đa phương thức (5-Key Pool)',
    defaultFreeTier: 'AI Studio Free Tier (Hydrogen/Flash/Gemma 4, 5-Key Pool)',
  },
  {
    providerId: 'openrouter',
    canonicalName: 'OpenRouter (:free)',
    envVarNames: ['OPENROUTER_API_KEY'],
    roleVi: 'Định tuyến model miễn phí đa hãng & Coding',
    defaultFreeTier: '20 RPM, 50 RPD (1,000 RPD with $10+ lifetime credits)',
  },
  {
    providerId: 'cloudflare',
    canonicalName: 'Cloudflare Workers AI',
    envVarNames: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'],
    roleVi: 'Edge offload gọn nhẹ (10,000 Neurons/ngày)',
    defaultFreeTier: '10,000 Neurons/day hard free cap (resets 00:00 UTC)',
  },
] as const;

export const CANONICAL_TASK_PROFILES: readonly TaskProfileMeta[] = [
  {
    id: 'reasoning',
    labelVi: 'Reasoning',
    hintVi: 'Phân tích logic, phản biện & kiểm chứng đa bước',
  },
  {
    id: 'coding',
    labelVi: 'Coding',
    hintVi: 'Sinh mã, review diff, chẩn đoán lỗi kỹ thuật',
  },
  {
    id: 'long_read',
    labelVi: 'Long Read',
    hintVi: 'Đọc hồ sơ dài, tài liệu kiểm toán & ngữ cảnh lớn',
  },
  {
    id: 'bulk_filter',
    labelVi: 'Bulk Filter',
    hintVi: 'Phân loại nhanh, trích xuất lô lớn & lọc nhiễu',
  },
  {
    id: 'audio',
    labelVi: 'Audio',
    hintVi: 'Chuyển giọng nói thành văn bản (Whisper / ASR)',
  },
] as const;

const ENV_LOOKUP = new Map<string, FreeProviderEnvMetadata>(
  CANONICAL_FREE_PROVIDERS_ENV.map((item) => [item.providerId, item])
);

const VALID_TASK_PROFILES = new Set<FreeProviderTaskProfile>(
  CANONICAL_TASK_PROFILES.map((t) => t.id)
);

export function getEnvVarsForProvider(providerId: string): readonly string[] {
  return ENV_LOOKUP.get(providerId.toLowerCase())?.envVarNames ?? [];
}

export function normalizeLightState(rawState: unknown): FreeProviderLightState {
  if (typeof rawState !== 'string') return 'UNKNOWN';
  const upper = rawState.trim().toUpperCase();
  if (
    upper === 'ONLINE' ||
    upper === 'COOLDOWN_429' ||
    upper === 'NO_KEY' ||
    upper === 'DEGRADED'
  ) {
    return upper;
  }
  return 'UNKNOWN';
}

export function resolveLightColor(
  state: FreeProviderLightState,
  rawColor?: unknown
): FreeProviderLightColor {
  // Primary deterministic mapping per B05_FREE_PROVIDERS_4LIGHTS_V1 specification
  switch (state) {
    case 'ONLINE':
      return 'green';
    case 'COOLDOWN_429':
      return 'yellow';
    case 'NO_KEY':
      return 'gray';
    case 'DEGRADED':
      return 'red';
    default: {
      if (typeof rawColor === 'string') {
        const c = rawColor.trim().toLowerCase();
        if (c === 'green' || c === 'yellow' || c === 'gray' || c === 'red') {
          return c;
        }
      }
      return 'gray';
    }
  }
}

export function getLightStateStyle(
  state: FreeProviderLightState,
  rawColor?: unknown
): LightStateStyleMeta {
  const color = resolveLightColor(state, rawColor);
  switch (color) {
    case 'green':
      return {
        state,
        color,
        labelVi: 'ONLINE',
        badgeClass: 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300',
        dotClass: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]',
        ringClass: 'border-emerald-500/35',
      };
    case 'yellow':
      return {
        state,
        color,
        labelVi: 'COOLDOWN 429',
        badgeClass: 'border-amber-500/50 bg-amber-500/14 text-amber-300',
        dotClass: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]',
        ringClass: 'border-amber-500/40',
      };
    case 'red':
      return {
        state,
        color,
        labelVi: 'DEGRADED',
        badgeClass: 'border-[var(--data-coral)]/65 bg-[var(--data-coral)]/15 text-[var(--data-coral)]',
        dotClass: 'bg-[var(--data-coral)] shadow-[0_0_8px_rgba(248,113,113,0.75)]',
        ringClass: 'border-[var(--data-coral)]/45',
      };
    default:
      return {
        state,
        color: 'gray',
        labelVi: state === 'NO_KEY' ? 'NO_KEY' : 'UNKNOWN',
        badgeClass: 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-muted)]',
        dotClass: 'bg-zinc-500',
        ringClass: 'border-[var(--border-hairline)]',
      };
  }
}

function toSafeNonNegNumber(val: unknown): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

/**
 * Strictly parses and validates a `B05_FREE_PROVIDERS_4LIGHTS_V1` payload from
 * Bridge :8001 `GET /health/free-providers-status`. Never fabricates ONLINE state.
 */
export function parseFreeProvidersStatusPayload(
  raw: unknown
): { ok: true; data: FreeProvidersStatusPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Phản hồi từ Bridge không phải đối tượng JSON hợp lệ.' };
  }
  const obj = raw as Record<string, unknown>;
  const schema = typeof obj.schema === 'string' ? obj.schema.trim() : '';
  if (schema !== FREE_PROVIDERS_SCHEMA_ID) {
    return {
      ok: false,
      error: `Sai schema từ Bridge: kỳ vọng ${FREE_PROVIDERS_SCHEMA_ID}, nhận "${schema || 'EMPTY'}".`,
    };
  }

  const rawLights = Array.isArray(obj.lights) ? obj.lights : [];
  if (rawLights.length === 0) {
    return { ok: false, error: 'Danh sách lights[] rỗng trong phản hồi Bridge.' };
  }

  const lights: FreeProviderLightItem[] = rawLights
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry) => {
      const providerId = String(entry.provider_id ?? '').trim().toLowerCase();
      const meta = ENV_LOOKUP.get(providerId);
      const state = normalizeLightState(entry.state);
      const color = resolveLightColor(state, entry.color);
      return {
        provider_id: providerId || 'unknown',
        display_name:
          typeof entry.display_name === 'string' && entry.display_name.trim()
            ? entry.display_name.trim()
            : meta?.canonicalName ?? providerId,
        state,
        color,
        key_present: Boolean(entry.key_present),
        key_count: Math.floor(toSafeNonNegNumber(entry.key_count)),
        cooldown_remaining_sec: toSafeNonNegNumber(entry.cooldown_remaining_sec),
        last_model: typeof entry.last_model === 'string' ? entry.last_model.trim() : '',
        success_count: Math.floor(toSafeNonNegNumber(entry.success_count)),
        error_count: Math.floor(toSafeNonNegNumber(entry.error_count)),
        total_saved_tokens: Math.floor(toSafeNonNegNumber(entry.total_saved_tokens)),
        free_tier:
          typeof entry.free_tier === 'string' && entry.free_tier.trim()
            ? entry.free_tier.trim()
            : meta?.defaultFreeTier ?? '',
        env_vars: getEnvVarsForProvider(providerId),
      };
    });

  const rawProfiles = Array.isArray(obj.task_profiles) ? obj.task_profiles : [];
  const taskProfiles = rawProfiles
    .map((p) => (typeof p === 'string' ? p.trim().toLowerCase() : ''))
    .filter((p): p is FreeProviderTaskProfile =>
      VALID_TASK_PROFILES.has(p as FreeProviderTaskProfile)
    );

  const onlineCount =
    typeof obj.online_providers === 'number' && Number.isFinite(obj.online_providers)
      ? Math.max(0, Math.floor(obj.online_providers))
      : lights.filter((l) => l.state === 'ONLINE').length;

  const totalCount =
    typeof obj.total_providers === 'number' && Number.isFinite(obj.total_providers)
      ? Math.max(lights.length, Math.floor(obj.total_providers))
      : lights.length;

  const totalSavedTokens =
    typeof obj.total_saved_tokens === 'number' && Number.isFinite(obj.total_saved_tokens)
      ? Math.max(0, Math.floor(obj.total_saved_tokens))
      : lights.reduce((sum, l) => sum + l.total_saved_tokens, 0);

  return {
    ok: true,
    data: {
      schema,
      owner_block: typeof obj.owner_block === 'string' ? obj.owner_block.trim() : 'B05',
      boundary:
        typeof obj.boundary === 'string'
          ? obj.boundary.trim()
          : 'AUX_API_OFFLOAD_ONLY_NOT_8788',
      online_providers: onlineCount,
      total_providers: totalCount,
      total_saved_tokens: totalSavedTokens,
      lights,
      task_profiles:
        taskProfiles.length > 0
          ? taskProfiles
          : CANONICAL_TASK_PROFILES.map((t) => t.id),
      checked_at_utc:
        typeof obj.checked_at_utc === 'string' && obj.checked_at_utc.trim()
          ? obj.checked_at_utc.trim()
          : new Date().toISOString(),
    },
  };
}

export function formatSavedTokensCount(tokens: number | null): string {
  if (tokens === null || !Number.isFinite(tokens)) return 'UNKNOWN';
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(2)}M`;
  if (tokens >= 10_000) return `${(tokens / 1_000).toFixed(1)}k`;
  return tokens.toLocaleString('vi-VN');
}

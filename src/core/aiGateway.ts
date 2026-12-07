export type AiProviderKind =
  | 'gemini'
  | 'openrouter'
  | 'groq'
  | 'deepseek'
  | 'openai-compatible';

export type RoutingMode = 'auto' | 'fast' | 'reasoning' | 'manual';
export type PromptTier = 'fast' | 'reasoning';

export interface AiProviderConfig {
  id: string;
  name: string;
  kind: AiProviderKind;
  enabled: boolean;
  isFreeTier?: boolean;
  baseUrl: string;
  apiKey: string;
  models: string[];
  fastModel: string;
  reasoningModel: string;
  notes?: string;
}

export interface AiGatewaySettings {
  routingMode: RoutingMode;
  manualProviderId: string | null;
  manualModelId: string | null;
  fallbackOrder: string[];
  timeoutMs: number;
  providers: AiProviderConfig[];
}

export interface ChatTurnMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ExecutionStep {
  provider: AiProviderConfig;
  modelId: string;
  tier: PromptTier;
}

export interface FallbackFailure {
  providerId: string;
  providerName: string;
  modelId: string;
  statusCode?: number;
  reason: string;
}

export interface AiGatewayResponse {
  ok: boolean;
  code?: 'NO_API_KEY' | 'ALL_PROVIDERS_FAILED';
  content: string;
  providerId?: string;
  providerName?: string;
  modelId?: string;
  tier: PromptTier;
  latencyMs?: number;
  fallbackTrace: FallbackFailure[];
  errorMessage?: string;
}

export interface ProviderPingResult {
  ok: boolean;
  latencyMs: number;
  statusCode?: number;
  message: string;
}

/**
 * Browser-local BYOK fallback storage key.
 * SECURITY NOTE: Prefer Server AI Platform / B05 Secret Vault so production API keys
 * are never persisted in browser localStorage. Cleared automatically by clearLocalCache().
 */
export const AI_GATEWAY_STORAGE_KEY = 'ronsho_ai_gateway_v1';

export const BROWSER_BYOK_STORAGE_WARNING =
  'Browser localStorage BYOK is a static fallback only. Prefer Server AI Platform / B05 Secret Vault for production API keys.';

export function clearAiGatewayStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(AI_GATEWAY_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export const DEFAULT_AI_PROVIDERS: AiProviderConfig[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    kind: 'gemini',
    enabled: true,
    isFreeTier: true,
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    apiKey: '',
    models: ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-3.1-flash-lite'],
    fastModel: 'gemini-4-hydrogen',
    reasoningModel: 'gemini-4-neon',
    notes: 'Google AI Studio · Hỗ trợ tier miễn phí & trả phí',
  },
  {
    id: 'groq',
    name: 'Groq (Ultra-Fast Free)',
    kind: 'groq',
    enabled: true,
    isFreeTier: true,
    baseUrl: 'https://api.groq.com/openai/v1',
    apiKey: '',
    models: ['llama-3.1-8b-instant', 'llama-3.3-70b-versatile', 'qwen/qwen3-32b'],
    fastModel: 'llama-3.1-8b-instant',
    reasoningModel: 'llama-3.3-70b-versatile',
    notes: 'Tốc độ phản hồi cực nhanh · Free tier quota hàng ngày',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (Free & Paid)',
    kind: 'openrouter',
    enabled: true,
    isFreeTier: true,
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: '',
    models: [
      'google/gemma-3-27b-it:free',
      'deepseek/deepseek-r1:free',
      'meta-llama/llama-3.3-70b-instruct:free',
    ],
    fastModel: 'google/gemma-3-27b-it:free',
    reasoningModel: 'deepseek/deepseek-r1:free',
    notes: 'Cổng đa mô hình hỗ trợ đuôi :free và trả phí',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    kind: 'deepseek',
    enabled: false,
    isFreeTier: false,
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    fastModel: 'deepseek-chat',
    reasoningModel: 'deepseek-reasoner',
    notes: 'Mạnh về suy luận kỹ thuật & chi phí thấp',
  },
];

export const DEFAULT_AI_GATEWAY_SETTINGS: AiGatewaySettings = {
  routingMode: 'auto',
  manualProviderId: null,
  manualModelId: null,
  fallbackOrder: ['gemini', 'groq', 'openrouter', 'deepseek'],
  timeoutMs: 22000,
  providers: DEFAULT_AI_PROVIDERS,
};

export function createCustomProvider(input: {
  name: string;
  baseUrl: string;
  apiKey: string;
  modelsCsv: string;
}): AiProviderConfig {
  const cleanModels = input.modelsCsv
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  const models = cleanModels.length > 0 ? cleanModels : ['gpt-4o-mini', 'gpt-4o'];
  const slug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'custom';
  return {
    id: `custom-${slug}-${Date.now().toString(36)}`,
    name: input.name.trim() || 'Custom OpenAI-Compatible',
    kind: 'openai-compatible',
    enabled: true,
    isFreeTier: false,
    baseUrl: input.baseUrl.trim().replace(/\/+$/, ''),
    apiKey: input.apiKey.trim(),
    models,
    fastModel: models[0],
    reasoningModel: models[models.length - 1] ?? models[0],
    notes: 'OpenAI-compatible Custom Provider',
  };
}

export function loadAiGatewaySettings(): AiGatewaySettings {
  if (typeof window === 'undefined') return DEFAULT_AI_GATEWAY_SETTINGS;
  try {
    const raw = window.localStorage.getItem(AI_GATEWAY_STORAGE_KEY);
    if (!raw) return DEFAULT_AI_GATEWAY_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AiGatewaySettings>;
    const providers =
      Array.isArray(parsed.providers) && parsed.providers.length > 0
        ? parsed.providers
        : DEFAULT_AI_PROVIDERS;
    const existingIds = new Set(providers.map((p) => p.id));
    const fallbackOrder = Array.isArray(parsed.fallbackOrder)
      ? [
          ...parsed.fallbackOrder.filter((id) => existingIds.has(id)),
          ...providers.map((p) => p.id).filter((id) => !parsed.fallbackOrder!.includes(id)),
        ]
      : providers.map((p) => p.id);

    return {
      routingMode: parsed.routingMode ?? 'auto',
      manualProviderId: parsed.manualProviderId ?? null,
      manualModelId: parsed.manualModelId ?? null,
      fallbackOrder,
      timeoutMs: typeof parsed.timeoutMs === 'number' && parsed.timeoutMs >= 3000 ? parsed.timeoutMs : 22000,
      providers,
    };
  } catch {
    return DEFAULT_AI_GATEWAY_SETTINGS;
  }
}

export function saveAiGatewaySettings(settings: AiGatewaySettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AI_GATEWAY_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

const REASONING_KEYWORDS = [
  'phân tích',
  'kiến trúc',
  'kiểm toán',
  'so sánh',
  'nguyên nhân gốc',
  'root cause',
  'architecture',
  'audit',
  'refactor',
  'kế hoạch',
  'chiến lược',
  'debug',
  'verify',
  'lỗ hổng',
  'xung đột',
  'gap',
  'trade-off',
  'đánh giá sâu',
  'tóm tắt toàn bộ',
];

/**
 * Classifies prompt complexity for Auto routing:
 * - Short Q&A / quick lookups -> 'fast'
 * - Long prompts, long document context, or deep analysis keywords -> 'reasoning'
 */
export function classifyPromptTier(prompt: string, contextChars = 0): PromptTier {
  const clean = prompt.trim().toLowerCase();
  if (clean.length >= 160 || contextChars >= 1800) {
    return 'reasoning';
  }
  if (REASONING_KEYWORDS.some((kw) => clean.includes(kw))) {
    return 'reasoning';
  }
  return 'fast';
}

/**
 * Resolves ordered execution steps according to routing mode & fallback priority chain.
 * Only includes enabled providers that have a configured non-empty API key.
 */
export function resolveExecutionPlan(
  settings: AiGatewaySettings,
  prompt: string,
  contextChars = 0
): { tier: PromptTier; steps: ExecutionStep[] } {
  const tier: PromptTier =
    settings.routingMode === 'fast'
      ? 'fast'
      : settings.routingMode === 'reasoning'
        ? 'reasoning'
        : classifyPromptTier(prompt, contextChars);

  const byId = new Map(settings.providers.map((p) => [p.id, p]));
  const orderedProviders: AiProviderConfig[] = [];
  const seen = new Set<string>();

  // If manual mode has a valid enabled provider with key, put it first (then append fallback chain)
  if (settings.routingMode === 'manual' && settings.manualProviderId) {
    const manualProv = byId.get(settings.manualProviderId);
    if (manualProv && manualProv.enabled && manualProv.apiKey.trim().length > 0) {
      orderedProviders.push(manualProv);
      seen.add(manualProv.id);
    }
  }

  for (const id of settings.fallbackOrder) {
    if (seen.has(id)) continue;
    const prov = byId.get(id);
    if (prov && prov.enabled && prov.apiKey.trim().length > 0) {
      orderedProviders.push(prov);
      seen.add(id);
    }
  }

  // Include any enabled provider not yet listed in fallbackOrder
  for (const prov of settings.providers) {
    if (!seen.has(prov.id) && prov.enabled && prov.apiKey.trim().length > 0) {
      orderedProviders.push(prov);
      seen.add(prov.id);
    }
  }

  const steps: ExecutionStep[] = orderedProviders.map((provider, idx) => {
    let modelId = tier === 'reasoning' ? provider.reasoningModel : provider.fastModel;
    if (
      idx === 0 &&
      settings.routingMode === 'manual' &&
      settings.manualProviderId === provider.id &&
      settings.manualModelId
    ) {
      modelId = settings.manualModelId;
    }
    if (!modelId) {
      modelId = provider.models[0] || 'default';
    }
    return { provider, modelId, tier };
  });

  return { tier, steps };
}

function shouldFallbackStatus(status: number): boolean {
  return status === 429 || status === 408 || status === 502 || status === 503 || status === 504 || status >= 500;
}

async function callSingleProvider(
  step: ExecutionStep,
  messages: ChatTurnMessage[],
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<{ text: string }> {
  const { provider, modelId } = step;
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const cleanBase = provider.baseUrl.replace(/\/+$/, '');

    if (provider.kind === 'gemini') {
      const systemMsg = messages.find((m) => m.role === 'system')?.content;
      const contents = messages
        .filter((m) => m.role !== 'system')
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

      const url = `${cleanBase}/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(provider.apiKey.trim())}`;
      const body: Record<string, unknown> = { contents };
      if (systemMsg) {
        body.systemInstruction = { parts: [{ text: systemMsg }] };
      }

      const res = await fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        const err = new Error(`HTTP ${res.status}${errBody ? `: ${errBody.slice(0, 140)}` : ''}`) as Error & {
          statusCode?: number;
        };
        err.statusCode = res.status;
        throw err;
      }

      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim() ?? '';
      if (!text) {
        throw new Error('Empty response from Gemini');
      }
      return { text };
    }

    // OpenAI-compatible path (Groq, OpenRouter, DeepSeek, Custom)
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey.trim()}`,
    };
    if (provider.kind === 'openrouter') {
      headers['X-Title'] = 'RON-SHO AIOS One App';
    }

    const res = await fetchImpl(`${cleanBase}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: modelId,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const err = new Error(`HTTP ${res.status}${errBody ? `: ${errBody.slice(0, 140)}` : ''}`) as Error & {
        statusCode?: number;
      };
      err.statusCode = res.status;
      throw err;
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim() ?? '';
    if (!text) {
      throw new Error(`Empty response from ${provider.name}`);
    }
    return { text };
  } finally {
    globalThis.clearTimeout(timer);
  }
}

/**
 * Executes a prompt directly from the browser against configured providers (zero /api/ai/* calls).
 * Automatically falls back down the priority chain on 429 quota, timeout, or upstream failure.
 */
export async function executeWithFallback(
  settings: AiGatewaySettings,
  messages: ChatTurnMessage[],
  contextChars = 0,
  fetchImpl: typeof fetch = fetch
): Promise<AiGatewayResponse> {
  const lastUserPrompt =
    [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const { tier, steps } = resolveExecutionPlan(settings, lastUserPrompt, contextChars);

  if (steps.length === 0) {
    return {
      ok: false,
      code: 'NO_API_KEY',
      content: '',
      tier,
      fallbackTrace: [],
      errorMessage:
        'Chưa có AI Provider nào được cấu hình API Key. Hãy mở Cài đặt → AI Providers & Routing để thêm khóa Gemini, Groq hoặc OpenRouter miễn phí.',
    };
  }

  const fallbackTrace: FallbackFailure[] = [];

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const started = performance.now();
    try {
      const { text } = await callSingleProvider(step, messages, settings.timeoutMs, fetchImpl);
      return {
        ok: true,
        content: text,
        providerId: step.provider.id,
        providerName: step.provider.name,
        modelId: step.modelId,
        tier: step.tier,
        latencyMs: Math.max(1, Math.round(performance.now() - started)),
        fallbackTrace,
      };
    } catch (rawErr) {
      const err = rawErr as Error & { statusCode?: number; name?: string };
      const isAbort = err?.name === 'AbortError';
      const reason = isAbort
        ? `Timeout (${Math.round(settings.timeoutMs / 1000)}s)`
        : err?.message || 'Network/CORS error';
      fallbackTrace.push({
        providerId: step.provider.id,
        providerName: step.provider.name,
        modelId: step.modelId,
        statusCode: err?.statusCode,
        reason,
      });

      // Continue to next fallback provider on 429, 408, 5xx, timeout, or network error
      const canFallback =
        i < steps.length - 1 &&
        (isAbort || !err?.statusCode || shouldFallbackStatus(err.statusCode) || err.statusCode === 401 || err.statusCode === 403 || err.statusCode === 404);
      if (!canFallback) {
        break;
      }
    }
  }

  const summary = fallbackTrace
    .map((f) => `${f.providerName} (${f.modelId}): ${f.reason}`)
    .join(' · ');

  return {
    ok: false,
    code: 'ALL_PROVIDERS_FAILED',
    content: '',
    tier,
    fallbackTrace,
    errorMessage: `Tất cả Provider trong chuỗi dự phòng đều thất bại: ${summary}`,
  };
}

/**
 * Tests live connectivity & latency (ms) directly against a Provider's models endpoint.
 */
export async function testProviderConnection(
  provider: AiProviderConfig,
  fetchImpl: typeof fetch = fetch
): Promise<ProviderPingResult> {
  if (!provider.apiKey.trim()) {
    return {
      ok: false,
      latencyMs: 0,
      message: 'Chưa nhập API Key',
    };
  }

  const cleanBase = provider.baseUrl.trim().replace(/\/+$/, '');
  if (!cleanBase) {
    return {
      ok: false,
      latencyMs: 0,
      message: 'Thiếu Base URL',
    };
  }

  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 8000);
  const started = performance.now();

  try {
    let res: Response;
    if (provider.kind === 'gemini') {
      res = await fetchImpl(
        `${cleanBase}/models?key=${encodeURIComponent(provider.apiKey.trim())}`,
        { method: 'GET', signal: controller.signal }
      );
    } else {
      res = await fetchImpl(`${cleanBase}/models`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${provider.apiKey.trim()}`,
        },
        signal: controller.signal,
      });
    }

    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    if (res.ok) {
      return {
        ok: true,
        latencyMs,
        statusCode: res.status,
        message: `OK · HTTP ${res.status} · ${latencyMs}ms`,
      };
    }
    return {
      ok: false,
      latencyMs,
      statusCode: res.status,
      message: `Lỗi HTTP ${res.status} · ${latencyMs}ms`,
    };
  } catch (rawErr) {
    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    const err = rawErr as Error;
    return {
      ok: false,
      latencyMs,
      message:
        err?.name === 'AbortError'
          ? `Timeout (${latencyMs}ms)`
          : `Không kết nối được (CORS/Mạng · ${latencyMs}ms)`,
    };
  } finally {
    globalThis.clearTimeout(timer);
  }
}

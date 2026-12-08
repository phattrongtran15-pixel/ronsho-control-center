/**
 * RON-SHO AI Platform — Provider Registry, Model Registry, Intelligent Model Router,
 * Agent Configuration, Runtime Connections, Usage Telemetry & Governance Contracts.
 *
 * TruthGuard & Security Rules:
 * - Zero hardcoded "Connected" states: external providers start NOT_CONNECTED or UNKNOWN until verified.
 * - Zero raw API keys in config objects: only server-side Credential References (env var names) or Gateway/Local auth.
 * - Missing provider/model metadata is always explicitly null / 'UNKNOWN', never fabricated.
 */

export type AiProviderType =
  | 'google_gemini'
  | 'openai'
  | 'anthropic'
  | 'openrouter'
  | 'ollama'
  | 'lm_studio'
  | 'openai_compatible'
  | 'ronsho_gateway'
  | 'custom';

export type AiAdapterType =
  | 'gemini_sdk'
  | 'openai_chat_completions'
  | 'anthropic_messages'
  | 'ollama_native'
  | 'ronsho_bridge';

export type AiAuthMethod =
  | 'credential_ref'
  | 'oauth_official'
  | 'existing_gateway'
  | 'local_endpoint';

export type AiConnectionStatus =
  | 'LIVE'
  | 'NOT_CONNECTED'
  | 'DEGRADED'
  | 'ERROR'
  | 'UNKNOWN';

export type ModelSelectionProfile =
  | 'auto'
  | 'fast'
  | 'reasoning'
  | 'coding'
  | 'vision'
  | 'local_private'
  | 'manual';

export interface AiProviderRecord {
  id: string;
  displayName: string;
  providerType: AiProviderType;
  adapterType: AiAdapterType;
  baseUrl: string;
  authMethod: AiAuthMethod;
  /** Env var name resolved strictly on the server (e.g. GEMINI_API_KEY, OPENAI_API_KEY). Never a raw secret. */
  credentialRef: string;
  connectionStatus: AiConnectionStatus;
  /** Populated by server read-back: whether process.env[credentialRef] is present on server */
  credentialConfiguredOnServer?: boolean;
  supportedCapabilities: string[];
  rateLimitNote: string;
  timeoutMs: number;
  lastHealthCheckUtc: string | null;
  lastLatencyMs: number | null;
  lastError: string | null;
  enabled: boolean;
  evidenceRef: string;
  isPaidCloud: boolean;
  isLocalPrivate: boolean;
  builtIn?: boolean;
}

export interface AiModelRecord {
  /** Exact provider model ID (e.g. gemini-4-hydrogen, gpt-4o-mini, llama3.2) */
  id: string;
  displayName: string;
  providerId: string;
  modelFamily: string;
  modelType: 'chat' | 'reasoning' | 'coding' | 'embedding' | 'multimodal' | 'unknown';
  inputModalities: string[];
  outputModalities: string[];
  contextWindow: number | null;
  reasoningCapability: boolean | 'UNKNOWN';
  toolCalling: boolean | 'UNKNOWN';
  structuredOutput: boolean | 'UNKNOWN';
  streaming: boolean | 'UNKNOWN';
  vision: boolean | 'UNKNOWN';
  audio: boolean | 'UNKNOWN';
  embedding: boolean | 'UNKNOWN';
  imageGeneration: boolean | 'UNKNOWN';
  costMetadata: string;
  availability: AiConnectionStatus;
  enabled: boolean;
  verificationStatus: 'VERIFIED' | 'UNVERIFIED' | 'MANUAL' | 'UNKNOWN';
  sourceReference: string;
  isPaid: boolean;
  isLocalPrivate: boolean;
}

export interface ModelRoutingPolicy {
  selectionProfile: ModelSelectionProfile;
  globalDefaultModelId: string | null;
  workspaceDefaults: {
    SYSTEM_CONTROL: string | null;
    AI_WORKSPACE: string | null;
    PROJECTS: string | null;
  };
  agentDefaults: Record<string, string | null>;
  taskTypeDefaults: {
    ASK: string | null;
    CREATE: string | null;
    ANALYZE: string | null;
    REVIEW: string | null;
    PLAN: string | null;
    EXECUTE: string | null;
    VERIFY: string | null;
  };
  preferredProviderId: string | null;
  fallbackModelIds: string[];
  priority: 'quality' | 'latency' | 'cost' | 'privacy';
  requireIndependentReview: boolean;
  allowAutoFallbackToPaid: boolean;
  blockSensitiveCloudTransfer: boolean;
}

export interface AgentProfileConfig {
  id: string;
  name: string;
  role: string;
  personality: 'concise_operator' | 'strategic_architect' | 'strict_auditor';
  instructions: string;
  primaryModelId: string | null;
  fallbackModelId: string | null;
  providerId: string | null;
  runtimeType: 'server_steward' | 'a2a_actor' | 'cli_agent' | 'local_runtime';
  availableTools: string[];
  availableSkills: string[];
  knowledgeSources: string[];
  contextScope: string;
  memoryPolicy: 'read_write_pinned' | 'read_only' | 'ephemeral';
  authorityScope: string;
  automationTriggers: string[];
  maxRequestsPerHour: number;
  enabled: boolean;
}

export interface AutomationTriggerConfig {
  id: string;
  name: string;
  triggerType: 'schedule' | 'event' | 'manual';
  condition: string;
  actionSkillId: string;
  requiresHumanApproval: boolean;
  enabled: boolean;
  lastRunUtc: string | null;
  lastOutcome: 'EXECUTED' | 'BLOCKED' | 'NEVER_RUN';
}

export interface UsageBudgetConfig {
  monthlyBudgetUsd: number | null;
  dailyRequestCap: number;
  warnAtPercent: number;
  blockPaidWhenExceeded: boolean;
}

export interface AiUsageRecord {
  id: string;
  timestampUtc: string;
  providerId: string;
  requestedModel: string;
  selectedModel: string;
  executedModel: string;
  agentId: string;
  workId: string | null;
  mode: string;
  inputTokens: number | null;
  outputTokens: number | null;
  latencyMs: number;
  status: 'SUCCESS' | 'FAILED' | 'BLOCKED';
  errorMessage?: string;
  estimatedCostUsd: number | null;
}

export interface AiPlatformActivityEntry {
  id: string;
  timestampUtc: string;
  category: 'PROVIDER' | 'MODEL' | 'ROUTING' | 'EXECUTION' | 'SECURITY' | 'PERSISTENCE';
  action: string;
  target: string;
  outcome: 'LIVE' | 'SAVED' | 'BLOCKED' | 'ERROR' | 'UNKNOWN';
  evidenceRef: string;
  detail: string;
}

export interface AiPlatformConfigState {
  schemaVersion: 'ronsho.ai_platform/v1';
  updatedAtUtc: string;
  providers: AiProviderRecord[];
  models: AiModelRecord[];
  routing: ModelRoutingPolicy;
  agents: AgentProfileConfig[];
  triggers: AutomationTriggerConfig[];
  budget: UsageBudgetConfig;
}

export interface ProviderPresetMeta {
  type: AiProviderType;
  label: string;
  adapterType: AiAdapterType;
  defaultBaseUrl: string;
  defaultAuthMethod: AiAuthMethod;
  defaultCredentialRef: string;
  isPaidCloud: boolean;
  isLocalPrivate: boolean;
  noteVi: string;
}

export const PROVIDER_PRESETS: ProviderPresetMeta[] = [
  {
    type: 'google_gemini',
    label: 'Google Gemini (Server SDK)',
    adapterType: 'gemini_sdk',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com',
    defaultAuthMethod: 'credential_ref',
    defaultCredentialRef: 'GEMINI_API_KEY',
    isPaidCloud: false,
    isLocalPrivate: false,
    noteVi: 'Tích hợp sẵn qua @google/genai phía server (GEMINI_API_KEY).',
  },
  {
    type: 'openai',
    label: 'OpenAI API',
    adapterType: 'openai_chat_completions',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultAuthMethod: 'credential_ref',
    defaultCredentialRef: 'OPENAI_API_KEY',
    isPaidCloud: true,
    isLocalPrivate: false,
    noteVi: 'Yêu cầu biến môi trường OPENAI_API_KEY trên server (không dùng gói ChatGPT web).',
  },
  {
    type: 'anthropic',
    label: 'Anthropic Claude API',
    adapterType: 'anthropic_messages',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    defaultAuthMethod: 'credential_ref',
    defaultCredentialRef: 'ANTHROPIC_API_KEY',
    isPaidCloud: true,
    isLocalPrivate: false,
    noteVi: 'Yêu cầu ANTHROPIC_API_KEY trên server (không dùng gói Claude web).',
  },
  {
    type: 'openrouter',
    label: 'OpenRouter',
    adapterType: 'openai_chat_completions',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultAuthMethod: 'credential_ref',
    defaultCredentialRef: 'OPENROUTER_API_KEY',
    isPaidCloud: true,
    isLocalPrivate: false,
    noteVi: 'Cổng đa mô hình chuẩn OpenAI-compatible (OPENROUTER_API_KEY).',
  },
  {
    type: 'ollama',
    label: 'Ollama (Local Runtime)',
    adapterType: 'ollama_native',
    defaultBaseUrl: 'http://127.0.0.1:11434',
    defaultAuthMethod: 'local_endpoint',
    defaultCredentialRef: 'LOCAL_NONE',
    isPaidCloud: false,
    isLocalPrivate: true,
    noteVi: 'Chạy cục bộ riêng tư trên máy anh Ron qua cổng :11434.',
  },
  {
    type: 'lm_studio',
    label: 'LM Studio (Local OpenAI-compatible)',
    adapterType: 'openai_chat_completions',
    defaultBaseUrl: 'http://127.0.0.1:1234/v1',
    defaultAuthMethod: 'local_endpoint',
    defaultCredentialRef: 'LOCAL_NONE',
    isPaidCloud: false,
    isLocalPrivate: true,
    noteVi: 'Server nội bộ LM Studio tương thích chuẩn OpenAI trên :1234.',
  },
  {
    type: 'openai_compatible',
    label: 'OpenAI-compatible Endpoint',
    adapterType: 'openai_chat_completions',
    defaultBaseUrl: 'https://provider.example.com/v1',
    defaultAuthMethod: 'credential_ref',
    defaultCredentialRef: 'CUSTOM_AI_API_KEY',
    isPaidCloud: true,
    isLocalPrivate: false,
    noteVi: 'Hỗ trợ vLLM, Groq, Together, DeepSeek, Fireworks hoặc Gateway chuẩn /v1.',
  },
  {
    type: 'ronsho_gateway',
    label: 'RON-SHO Existing Bridge Gateway',
    adapterType: 'ronsho_bridge',
    defaultBaseUrl: 'https://ronaios.tailf358c7.ts.net',
    defaultAuthMethod: 'existing_gateway',
    defaultCredentialRef: 'RONSHO_BRIDGE_TOKEN',
    isPaidCloud: false,
    isLocalPrivate: true,
    noteVi: 'Tái sử dụng Bridge :8001 / AIOS.db Adapter hiện hữu.',
  },
  {
    type: 'custom',
    label: 'Custom Provider',
    adapterType: 'openai_chat_completions',
    defaultBaseUrl: 'https://',
    defaultAuthMethod: 'credential_ref',
    defaultCredentialRef: 'CUSTOM_PROVIDER_KEY',
    isPaidCloud: true,
    isLocalPrivate: false,
    noteVi: 'Tự khai báo endpoint & adapter tương thích mà không cần sửa source code.',
  },
];

export function createDefaultAiPlatformConfig(nowIso = new Date().toISOString()): AiPlatformConfigState {
  return {
    schemaVersion: 'ronsho.ai_platform/v1',
    updatedAtUtc: nowIso,
    providers: [
      {
        id: 'prov-gemini-server',
        displayName: 'Google Gemini (RON-SHO Server)',
        providerType: 'google_gemini',
        adapterType: 'gemini_sdk',
        baseUrl: 'https://generativelanguage.googleapis.com',
        authMethod: 'credential_ref',
        credentialRef: 'GEMINI_API_KEY',
        connectionStatus: 'UNKNOWN',
        supportedCapabilities: ['chat', 'reasoning', 'embedding', 'structured_output'],
        rateLimitNote: 'Theo hạn mức dự án AI Studio',
        timeoutMs: 25000,
        lastHealthCheckUtc: null,
        lastLatencyMs: null,
        lastError: null,
        enabled: true,
        evidenceRef: 'server.ts#getDefaultAi',
        isPaidCloud: false,
        isLocalPrivate: false,
        builtIn: true,
      },
      {
        id: 'prov-ronsho-b05-free',
        displayName: 'RON-SHO B05 Free Gateway (:8001)',
        providerType: 'ronsho_gateway',
        adapterType: 'openai_chat_completions',
        baseUrl: 'http://127.0.0.1:8001/b05/v1',
        authMethod: 'local_endpoint',
        credentialRef: 'LOCAL_NONE',
        connectionStatus: 'UNKNOWN',
        supportedCapabilities: ['chat', 'reasoning', 'structured_output'],
        rateLimitNote: '4-Provider Free Pool (Groq / Cerebras / OpenRouter / NIM) qua B05',
        timeoutMs: 30000,
        lastHealthCheckUtc: null,
        lastLatencyMs: null,
        lastError: null,
        enabled: true,
        evidenceRef: 'server.ts#prov-ronsho-b05-free',
        isPaidCloud: false,
        isLocalPrivate: true,
        builtIn: true,
      },
      {
        id: 'prov-ronsho-gateway',
        displayName: 'RON-SHO Bridge Gateway (:8001)',
        providerType: 'ronsho_gateway',
        adapterType: 'ronsho_bridge',
        baseUrl: 'https://ronaios.tailf358c7.ts.net',
        authMethod: 'existing_gateway',
        credentialRef: 'VITE_AIOS_BRIDGE_URL',
        connectionStatus: 'UNKNOWN',
        supportedCapabilities: ['aios_db_read', 'a2a_state', 'self_health'],
        rateLimitNote: 'Local/Tailscale Bridge 15s timeout',
        timeoutMs: 15000,
        lastHealthCheckUtc: null,
        lastLatencyMs: null,
        lastError: null,
        enabled: true,
        evidenceRef: 'server.ts#/api/aios-proxy',
        isPaidCloud: false,
        isLocalPrivate: true,
        builtIn: true,
      },
      {
        id: 'prov-ollama-local',
        displayName: 'Ollama Local Runtime',
        providerType: 'ollama',
        adapterType: 'ollama_native',
        baseUrl: 'http://127.0.0.1:11434',
        authMethod: 'local_endpoint',
        credentialRef: 'LOCAL_NONE',
        connectionStatus: 'NOT_CONNECTED',
        supportedCapabilities: ['chat', 'local_private'],
        rateLimitNote: 'Phụ thuộc phần cứng cục bộ',
        timeoutMs: 20000,
        lastHealthCheckUtc: null,
        lastLatencyMs: null,
        lastError: null,
        enabled: false,
        evidenceRef: 'adapter:ollama_native',
        isPaidCloud: false,
        isLocalPrivate: true,
      },
    ],
    models: [
      {
        id: 'gemini-4-hydrogen',
        displayName: 'Gemini 4 Hydrogen',
        providerId: 'prov-gemini-server',
        modelFamily: 'Gemini 4',
        modelType: 'multimodal',
        inputModalities: ['text', 'image', 'audio'],
        outputModalities: ['text'],
        contextWindow: 1000000,
        reasoningCapability: true,
        toolCalling: true,
        structuredOutput: true,
        streaming: true,
        vision: true,
        audio: true,
        embedding: false,
        imageGeneration: false,
        costMetadata: 'AI Studio Default Tier (Server)',
        availability: 'UNKNOWN',
        enabled: true,
        verificationStatus: 'VERIFIED',
        sourceReference: 'server.ts#runResidentStewardTurn',
        isPaid: false,
        isLocalPrivate: false,
      },
      {
        id: 'gemini-embedding-2',
        displayName: 'Gemini Embedding 2',
        providerId: 'prov-gemini-server',
        modelFamily: 'Gemini Embedding',
        modelType: 'embedding',
        inputModalities: ['text', 'image', 'audio'],
        outputModalities: ['embedding'],
        contextWindow: null,
        reasoningCapability: false,
        toolCalling: false,
        structuredOutput: false,
        streaming: false,
        vision: true,
        audio: true,
        embedding: true,
        imageGeneration: false,
        costMetadata: 'AI Studio Server Embedding',
        availability: 'UNKNOWN',
        enabled: true,
        verificationStatus: 'VERIFIED',
        sourceReference: 'server.ts#/api/ai/semantic-match',
        isPaid: false,
        isLocalPrivate: false,
      },
      {
        id: 'b05-auto',
        displayName: 'B05 Auto Free Router (fast_summary)',
        providerId: 'prov-ronsho-b05-free',
        modelFamily: 'RON-SHO B05 Free Pool',
        modelType: 'chat',
        inputModalities: ['text'],
        outputModalities: ['text'],
        contextWindow: 128000,
        reasoningCapability: true,
        toolCalling: false,
        structuredOutput: true,
        streaming: false,
        vision: false,
        audio: false,
        embedding: false,
        imageGeneration: false,
        costMetadata: '0 USD (B05 4-Lights Free Pool)',
        availability: 'UNKNOWN',
        enabled: true,
        verificationStatus: 'VERIFIED',
        sourceReference: 'http://127.0.0.1:8001/b05/v1/chat/completions',
        isPaid: false,
        isLocalPrivate: false,
      },
    ],
    routing: {
      selectionProfile: 'auto',
      globalDefaultModelId: 'gemini-4-hydrogen',
      workspaceDefaults: {
        SYSTEM_CONTROL: 'gemini-4-hydrogen',
        AI_WORKSPACE: 'gemini-4-hydrogen',
        PROJECTS: 'gemini-4-hydrogen',
      },
      agentDefaults: {
        'agent-ronsho-steward': 'gemini-4-hydrogen',
        'agent-gp07-verifier': 'gemini-4-hydrogen',
      },
      taskTypeDefaults: {
        ASK: 'gemini-4-hydrogen',
        CREATE: 'gemini-4-hydrogen',
        ANALYZE: 'gemini-4-hydrogen',
        REVIEW: 'gemini-4-hydrogen',
        PLAN: 'gemini-4-hydrogen',
        EXECUTE: 'gemini-4-hydrogen',
        VERIFY: 'gemini-4-hydrogen',
      },
      preferredProviderId: 'prov-gemini-server',
      fallbackModelIds: ['b05-auto'],
      priority: 'quality',
      requireIndependentReview: true,
      allowAutoFallbackToPaid: false,
      blockSensitiveCloudTransfer: true,
    },
    agents: [
      {
        id: 'agent-ronsho-steward',
        name: 'RON-SHO Assistant (Người giữ nhà)',
        role: 'Personal & Operations Workspace Agent',
        personality: 'concise_operator',
        instructions:
          'Hiểu rõ toàn bộ 3 miền RON-SHO, đối chiếu Evidence trước khi kết luận, phân biệt LIVE / DEMO / UNKNOWN và bảo toàn chủ quyền T4 của anh Ron.',
        primaryModelId: 'gemini-4-hydrogen',
        fallbackModelId: null,
        providerId: 'prov-gemini-server',
        runtimeType: 'server_steward',
        availableTools: ['self_health_audit', 'bridge_health_probe', 'a2a_orchestrator', 'note_artifact_writer'],
        availableSkills: ['audit-health', 'probe-bridge', 'dispatch-a2a', 'verify-expected', 'save-checkpoint'],
        knowledgeSources: ['AIOS.db Snapshot', 'M16 Self-Health Contracts', 'Steward Memory (4 layers)', 'M18 Note AI & Canvas'],
        contextScope: 'Toàn bộ 3 miền (System Control · AI Workspace · Projects)',
        memoryPolicy: 'read_write_pinned',
        authorityScope: 'T1_READ + T2_SAFE_PROBE (Cấm tự T4 ACCEPT / xóa production)',
        automationTriggers: ['trig-health-check'],
        maxRequestsPerHour: 120,
        enabled: true,
      },
      {
        id: 'agent-gp07-verifier',
        name: 'Independent Verifier (GP-07)',
        role: 'Expected vs Actual & Evidence Auditor',
        personality: 'strict_auditor',
        instructions:
          'Chuyên đối chiếu Kỳ vọng vs Thực tế, phát hiện thiếu Evidence, đánh dấu UNKNOWN != PASS và không bao giờ tự nghiệm thu thay người phê duyệt.',
        primaryModelId: 'gemini-4-hydrogen',
        fallbackModelId: null,
        providerId: 'prov-gemini-server',
        runtimeType: 'a2a_actor',
        availableTools: ['self_health_audit', 'agent_card_validator', 'expected_actual_diff'],
        availableSkills: ['verify-expected', 'validate-agent-card', 'audit-health'],
        knowledgeSources: ['GP-07 Verifier Queue', 'Core Blocks SHA Audit', 'A2A Protocol Cards'],
        contextScope: 'Verification & Governance Scope',
        memoryPolicy: 'read_only',
        authorityScope: 'T2_VERIFICATION_PROPOSAL (Không tự sửa Policy)',
        automationTriggers: [],
        maxRequestsPerHour: 60,
        enabled: true,
      },
    ],
    triggers: [
      {
        id: 'trig-health-check',
        name: 'Tự kiểm tra 5-Trụ khi mở phiên làm việc',
        triggerType: 'event',
        condition: 'Khi Bridge chuyển trạng thái hoặc mở M16 Self-Health',
        actionSkillId: 'audit-health',
        requiresHumanApproval: false,
        enabled: true,
        lastRunUtc: null,
        lastOutcome: 'NEVER_RUN',
      },
      {
        id: 'trig-drift-alert',
        name: 'Cảnh báo lệch SHA Core Blocks (B01–B10)',
        triggerType: 'event',
        condition: 'Khi phát hiện Block comparison === DRIFT',
        actionSkillId: 'verify-expected',
        requiresHumanApproval: true,
        enabled: true,
        lastRunUtc: null,
        lastOutcome: 'NEVER_RUN',
      },
    ],
    budget: {
      monthlyBudgetUsd: null,
      dailyRequestCap: 300,
      warnAtPercent: 80,
      blockPaidWhenExceeded: true,
    },
  };
}

const VALID_ENV_REF_PATTERN = /^[A-Z][A-Z0-9_]{1,63}$/;

export function isValidCredentialRef(ref: string): boolean {
  const trimmed = ref.trim();
  if (!trimmed) return false;
  return VALID_ENV_REF_PATTERN.test(trimmed);
}

/**
 * Validates a Provider endpoint URL to protect against SSRF (blocks cloud metadata
 * & arbitrary LAN IPs while allowing HTTPS public AI providers and localhost runtimes).
 */
export function validateProviderBaseUrl(
  rawUrl: string,
  allowLocalhost: boolean
): { ok: true; normalizedUrl: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return { ok: false, error: 'Base URL không được để trống.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Base URL không đúng định dạng URL hợp lệ.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Không được nhúng username/password vào URL.' };
  }

  const host = parsed.hostname.toLowerCase();
  const isLocal = host === '127.0.0.1' || host === 'localhost';

  if (isLocal) {
    if (!allowLocalhost) {
      return { ok: false, error: 'Loại Provider Cloud không cho phép trỏ vào localhost.' };
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'Local endpoint chỉ chấp nhận http:// hoặc https://.' };
    }
    return { ok: true, normalizedUrl: trimmed };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Provider bên ngoài bắt buộc dùng HTTPS.' };
  }

  // Block link-local / cloud metadata / RFC1918 private IPs
  if (
    host === '0.0.0.0' ||
    host === '::1' ||
    host.startsWith('169.254.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host.endsWith('.internal')
  ) {
    return { ok: false, error: 'Địa chỉ mạng nội bộ / metadata bị chặn bởi chính sách bảo mật SSRF.' };
  }

  return { ok: true, normalizedUrl: trimmed };
}

export interface RouteModelRequest {
  config: AiPlatformConfigState;
  requestedModelId?: string | null;
  profile?: ModelSelectionProfile;
  taskType?: keyof ModelRoutingPolicy['taskTypeDefaults'];
  workspaceDomain?: keyof ModelRoutingPolicy['workspaceDefaults'];
  agentId?: string | null;
  isSensitiveData?: boolean;
}

export interface ModelRouteDecision {
  ok: boolean;
  requestedModel: string;
  selectedModel: AiModelRecord | null;
  selectedProvider: AiProviderRecord | null;
  reason: string;
  blockedReason?: string;
}

/**
 * Pure Intelligent Model Router:
 * Distinguishes requested model vs selected model, enforces enabled/privacy/paid-fallback guards,
 * and never silently escalates to paid cloud models or sends sensitive data to cloud when blocked.
 */
export function resolveModelRoute(req: RouteModelRequest): ModelRouteDecision {
  const { config, requestedModelId, taskType, workspaceDomain, agentId, isSensitiveData } = req;
  const profile = req.profile ?? config.routing.selectionProfile;
  const providerById = new Map(config.providers.map((p) => [p.id, p]));

  const eligibleModels = config.models.filter((m) => {
    if (!m.enabled || m.modelType === 'embedding') return false;
    if (m.availability === 'NOT_CONNECTED') return false;
    const prov = providerById.get(m.providerId);
    if (!prov || !prov.enabled) return false;
    if (prov.connectionStatus === 'NOT_CONNECTED') return false;
    if (isSensitiveData && config.routing.blockSensitiveCloudTransfer && !m.isLocalPrivate) {
      return false;
    }
    return true;
  });

  // 1. Explicit model request (honored whenever requestedModelId is explicitly provided, even if profile !== 'manual')
  if (requestedModelId && requestedModelId.trim() && requestedModelId !== '__AUTO__') {
    const found = eligibleModels.find((m) => m.id === requestedModelId);
    if (found) {
      const prov = providerById.get(found.providerId) ?? null;
      return {
        ok: true,
        requestedModel: requestedModelId,
        selectedModel: found,
        selectedProvider: prov,
        reason: `Explicit model selection (${prov?.displayName ?? found.providerId})`,
      };
    }
    if (profile === 'manual') {
      return {
        ok: false,
        requestedModel: requestedModelId,
        selectedModel: null,
        selectedProvider: null,
        reason: 'Model yêu cầu không hợp lệ hoặc đang bị tắt/chặn chính sách.',
        blockedReason: `Model "${requestedModelId}" chưa được bật, Provider đang tắt, hoặc vi phạm chính sách bảo mật dữ liệu.`,
      };
    }
  }

  // 2. Profile-based intelligent routing
  const requestedLabel = requestedModelId || `profile:${profile}`;

  const pickByPredicate = (pred: (m: AiModelRecord, p: AiProviderRecord) => boolean): AiModelRecord | null => {
    const matches = eligibleModels.filter((m) => {
      const p = providerById.get(m.providerId);
      return Boolean(p && pred(m, p));
    });
    if (matches.length === 0) return null;
    // Respect preferredProviderId first, then priority
    matches.sort((a, b) => {
      if (config.routing.preferredProviderId) {
        const aPref = a.providerId === config.routing.preferredProviderId ? 0 : 1;
        const bPref = b.providerId === config.routing.preferredProviderId ? 0 : 1;
        if (aPref !== bPref) return aPref - bPref;
      }
      if (config.routing.priority === 'privacy') {
        return Number(b.isLocalPrivate) - Number(a.isLocalPrivate);
      }
      if (config.routing.priority === 'cost') {
        return Number(a.isPaid) - Number(b.isPaid);
      }
      return 0;
    });
    return matches[0];
  };

  if (profile === 'local_private') {
    const localModel = pickByPredicate((m, p) => m.isLocalPrivate && p.isLocalPrivate);
    if (!localModel) {
      return {
        ok: false,
        requestedModel: requestedLabel,
        selectedModel: null,
        selectedProvider: null,
        reason: 'Không có Local/Private model nào đang bật.',
        blockedReason:
          'Chế độ Local / Private yêu cầu Ollama, LM Studio hoặc Local Gateway đang bật (không tự đẩy dữ liệu lên Cloud).',
      };
    }
    return {
      ok: true,
      requestedModel: requestedLabel,
      selectedModel: localModel,
      selectedProvider: providerById.get(localModel.providerId) ?? null,
      reason: 'Local / Private routing policy',
    };
  }

  if (profile === 'vision') {
    const visionModel = pickByPredicate((m) => m.vision === true);
    if (visionModel) {
      return {
        ok: true,
        requestedModel: requestedLabel,
        selectedModel: visionModel,
        selectedProvider: providerById.get(visionModel.providerId) ?? null,
        reason: 'Vision capability match',
      };
    }
  }

  if (profile === 'reasoning' || profile === 'coding') {
    const candidate = pickByPredicate((m) =>
      profile === 'coding'
        ? m.modelType === 'coding' || m.reasoningCapability === true
        : m.reasoningCapability === true || m.modelType === 'reasoning'
    );
    if (candidate) {
      if (candidate.isPaid && !config.routing.allowAutoFallbackToPaid) {
        const nonPaid = pickByPredicate((m) => !m.isPaid);
        if (nonPaid) {
          return {
            ok: true,
            requestedModel: requestedLabel,
            selectedModel: nonPaid,
            selectedProvider: providerById.get(nonPaid.providerId) ?? null,
            reason: `Auto-routed (${profile}) with no-paid-escalation guard`,
          };
        }
      }
      return {
        ok: true,
        requestedModel: requestedLabel,
        selectedModel: candidate,
        selectedProvider: providerById.get(candidate.providerId) ?? null,
        reason: `Auto-routed for ${profile}`,
      };
    }
  }

  // 3. Default resolution hierarchy: Agent -> Task -> Workspace -> Global -> Fallback -> First eligible
  const candidateIds = [
    agentId ? config.routing.agentDefaults[agentId] : null,
    taskType ? config.routing.taskTypeDefaults[taskType] : null,
    workspaceDomain ? config.routing.workspaceDefaults[workspaceDomain] : null,
    config.routing.globalDefaultModelId,
    ...config.routing.fallbackModelIds,
  ].filter((id): id is string => Boolean(id));

  for (const cid of candidateIds) {
    const found = eligibleModels.find((m) => m.id === cid);
    if (found) {
      if (found.isPaid && cid !== config.routing.globalDefaultModelId && !config.routing.allowAutoFallbackToPaid) {
        continue;
      }
      return {
        ok: true,
        requestedModel: requestedLabel,
        selectedModel: found,
        selectedProvider: providerById.get(found.providerId) ?? null,
        reason: `Auto Model (${config.routing.priority} priority)`,
      };
    }
  }

  const firstSafe = eligibleModels.find((m) => !m.isPaid || config.routing.allowAutoFallbackToPaid) ?? null;
  if (!firstSafe) {
    return {
      ok: false,
      requestedModel: requestedLabel,
      selectedModel: null,
      selectedProvider: null,
      reason: 'Không tìm thấy model khả dụng.',
      blockedReason: 'Chưa có Provider & Model hợp lệ nào được bật (hoặc đã bị chặn bởi chính sách không tự fallback sang model trả phí).',
    };
  }

  return {
    ok: true,
    requestedModel: requestedLabel,
    selectedModel: firstSafe,
    selectedProvider: providerById.get(firstSafe.providerId) ?? null,
    reason: 'Auto Model (eligible registry default)',
  };
}

/**
 * Strips any accidental secret-looking keys before persisting or returning config.
 */
export function sanitizePlatformConfigForStorage(raw: AiPlatformConfigState): AiPlatformConfigState {
  return {
    ...raw,
    schemaVersion: 'ronsho.ai_platform/v1',
    updatedAtUtc: new Date().toISOString(),
    providers: raw.providers.map((p) => ({
      id: String(p.id).slice(0, 64),
      displayName: String(p.displayName).trim().slice(0, 100),
      providerType: p.providerType,
      adapterType: p.adapterType,
      baseUrl: String(p.baseUrl).trim().slice(0, 260),
      authMethod: p.authMethod,
      credentialRef: isValidCredentialRef(p.credentialRef) ? p.credentialRef.trim() : 'UNSET_CREDENTIAL_REF',
      connectionStatus: p.connectionStatus,
      supportedCapabilities: Array.isArray(p.supportedCapabilities)
        ? p.supportedCapabilities.slice(0, 16).map((c) => String(c).slice(0, 40))
        : [],
      rateLimitNote: String(p.rateLimitNote ?? 'UNKNOWN').slice(0, 120),
      timeoutMs: Math.max(2000, Math.min(120000, Number(p.timeoutMs) || 20000)),
      lastHealthCheckUtc: p.lastHealthCheckUtc ?? null,
      lastLatencyMs: typeof p.lastLatencyMs === 'number' ? p.lastLatencyMs : null,
      lastError: p.lastError ? String(p.lastError).slice(0, 240) : null,
      enabled: Boolean(p.enabled),
      evidenceRef: String(p.evidenceRef ?? 'manual_config').slice(0, 140),
      isPaidCloud: Boolean(p.isPaidCloud),
      isLocalPrivate: Boolean(p.isLocalPrivate),
      builtIn: Boolean(p.builtIn),
    })),
  };
}

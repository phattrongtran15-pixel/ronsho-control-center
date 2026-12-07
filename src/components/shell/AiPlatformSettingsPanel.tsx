import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Cpu,
  Database,
  DollarSign,
  ExternalLink,
  KeyRound,
  Layers,
  Lock,
  Play,
  Plug,
  Plus,
  RefreshCw,
  Route,
  Save,
  Server,
  ShieldCheck,
  Trash2,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  isValidCredentialRef,
  PROVIDER_PRESETS,
  resolveModelRoute,
  validateProviderBaseUrl,
  type AgentProfileConfig,
  type AiAuthMethod,
  type AiConnectionStatus,
  type AiModelRecord,
  type AiProviderRecord,
  type AiProviderType,
  type AutomationTriggerConfig,
  type ModelRoutingPolicy,
  type ModelSelectionProfile,
} from '../../data/aiPlatform';
import { SAFE_STEWARD_SKILLS, useSteward } from '../../state/StewardContext';
import { useAiosAdapter } from '../../state/AiosAdapterContext';
import { useA2AProtocol } from '../../state/A2AProtocolContext';
import { useControlCenter } from '../../state/ControlCenterContext';
import { useSettings, type SettingsSectionId } from '../../state/SettingsContext';
import { makeStewardId, type StewardMemoryCategory } from '../../data/stewardWorkspace';
import { FreeProvidersFourLightsPanel } from '../explorer/FreeProvidersFourLightsPanel';

interface AiPlatformSettingsPanelProps {
  section: SettingsSectionId;
  onFlash: (msg: string) => void;
}

function statusColorClass(status: AiConnectionStatus | string): string {
  switch (status) {
    case 'LIVE':
    case 'VERIFIED':
    case 'SUCCESS':
    case 'SAVED':
      return 'text-[var(--data-emerald)]';
    case 'DEGRADED':
    case 'PARTIAL':
    case 'MANUAL':
      return 'text-amber-400';
    case 'ERROR':
    case 'FAILED':
    case 'BLOCKED':
      return 'text-[var(--data-coral)]';
    default:
      return 'text-[var(--text-muted)]';
  }
}

function formatBoolOrUnknown(val: boolean | 'UNKNOWN'): string {
  if (val === 'UNKNOWN') return 'UNKNOWN';
  return val ? 'Có' : 'Không';
}

export const AiPlatformSettingsPanel: React.FC<AiPlatformSettingsPanelProps> = ({
  section,
  onFlash,
}) => {
  const {
    platformConfig,
    platformReadBackVerified,
    platformUsage,
    platformActivity,
    platformSaving,
    platformError,
    discoveredCapabilities,
    capabilityMatrix,
    memories,
    assistantConfig,
    updateAssistantConfig,
    addMemory,
    deleteMemory,
    togglePinMemory,
    executeSafeSkill,
    refreshPlatformConfig,
    savePlatformConfig,
    testProviderConnection,
    discoverProviderModels,
    updateRoutingPolicy,
    updateAgentProfile,
    upsertProvider,
    removeProvider,
    upsertModel,
    removeModel,
  } = useSteward();

  const { connectionBadge, diagnosticReport, config: bridgeConfig, testConnection } = useAiosAdapter();
  const { connectionState: a2aConnectionState, dataset: a2aDataset } = useA2AProtocol();
  const { navigate } = useControlCenter();
  const { settings, closeSettings, setSettingsSection } = useSettings();

  // --- Provider Wizard State ---
  const [providerFormOpen, setProviderFormOpen] = useState(false);
  const [editingProviderId, setEditingProviderId] = useState<string | null>(null);
  const [provType, setProvType] = useState<AiProviderType>('openai_compatible');
  const [provName, setProvName] = useState('');
  const [provBaseUrl, setProvBaseUrl] = useState('https://provider.example.com/v1');
  const [provAuthMethod, setProvAuthMethod] = useState<AiAuthMethod>('credential_ref');
  const [provCredRef, setProvCredRef] = useState('CUSTOM_AI_API_KEY');
  const [provTimeoutMs, setProvTimeoutMs] = useState(20000);
  const [provPaidCloud, setProvPaidCloud] = useState(true);
  const [provLocalPrivate, setProvLocalPrivate] = useState(false);
  const [provFormError, setProvFormError] = useState<string | null>(null);
  const [probingProviderId, setProbingProviderId] = useState<string | null>(null);
  const [discoveringProviderId, setDiscoveringProviderId] = useState<string | null>(null);

  // --- Manual Model Registration State ---
  const [modelFormOpen, setModelFormOpen] = useState(false);
  const [modelSearch, setModelSearch] = useState('');
  const [modelProviderFilter, setModelProviderFilter] = useState<string>('ALL');
  const [newModelId, setNewModelId] = useState('');
  const [newModelDisplay, setNewModelDisplay] = useState('');
  const [newModelProviderId, setNewModelProviderId] = useState(
    platformConfig.providers[0]?.id ?? 'prov-gemini-server'
  );
  const [newModelFamily, setNewModelFamily] = useState('');
  const [newModelType, setNewModelType] = useState<AiModelRecord['modelType']>('chat');
  const [newModelContext, setNewModelContext] = useState('');
  const [newModelReasoning, setNewModelReasoning] = useState(true);
  const [newModelTools, setNewModelTools] = useState(true);
  const [newModelVision, setNewModelVision] = useState(false);
  const [newModelPaid, setNewModelPaid] = useState(false);

  // --- Agent Editor State ---
  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    platformConfig.agents[0]?.id ?? 'agent-ronsho-steward'
  );
  const [agentDraft, setAgentDraft] = useState<AgentProfileConfig | null>(null);

  // --- Memory Quick Add State ---
  const [memCat, setMemCat] = useState<StewardMemoryCategory>('LONG_TERM_FACT');
  const [memTitle, setMemTitle] = useState('');
  const [memContent, setMemContent] = useState('');

  // --- Budget Draft State ---
  const [budgetMonthly, setBudgetMonthly] = useState<string>(
    platformConfig.budget.monthlyBudgetUsd !== null ? String(platformConfig.budget.monthlyBudgetUsd) : ''
  );
  const [budgetDailyCap, setBudgetDailyCap] = useState<string>(String(platformConfig.budget.dailyRequestCap));
  const [budgetWarnPct, setBudgetWarnPct] = useState<string>(String(platformConfig.budget.warnAtPercent));
  const [budgetBlockPaid, setBudgetBlockPaid] = useState<boolean>(platformConfig.budget.blockPaidWhenExceeded);

  // --- Trigger Quick Add State ---
  const [newTrigName, setNewTrigName] = useState('');
  const [newTrigType, setNewTrigType] = useState<AutomationTriggerConfig['triggerType']>('manual');
  const [newTrigCondition, setNewTrigCondition] = useState('');
  const [newTrigSkillId, setNewTrigSkillId] = useState<string>('audit-health');

  const providerMap = useMemo(
    () => new Map(platformConfig.providers.map((p) => [p.id, p])),
    [platformConfig.providers]
  );

  const openNewProviderWizard = (presetType: AiProviderType = 'openai_compatible') => {
    const preset = PROVIDER_PRESETS.find((p) => p.type === presetType) ?? PROVIDER_PRESETS[6];
    setEditingProviderId(null);
    setProvType(preset.type);
    setProvName('');
    setProvBaseUrl(preset.defaultBaseUrl);
    setProvAuthMethod(preset.defaultAuthMethod);
    setProvCredRef(preset.defaultCredentialRef);
    setProvTimeoutMs(20000);
    setProvPaidCloud(preset.isPaidCloud);
    setProvLocalPrivate(preset.isLocalPrivate);
    setProvFormError(null);
    setProviderFormOpen(true);
  };

  const openEditProvider = (prov: AiProviderRecord) => {
    setEditingProviderId(prov.id);
    setProvType(prov.providerType);
    setProvName(prov.displayName);
    setProvBaseUrl(prov.baseUrl);
    setProvAuthMethod(prov.authMethod);
    setProvCredRef(prov.credentialRef);
    setProvTimeoutMs(prov.timeoutMs);
    setProvPaidCloud(prov.isPaidCloud);
    setProvLocalPrivate(prov.isLocalPrivate);
    setProvFormError(null);
    setProviderFormOpen(true);
  };

  const handleSelectPresetType = (nextType: AiProviderType) => {
    const preset = PROVIDER_PRESETS.find((p) => p.type === nextType);
    setProvType(nextType);
    if (preset && !editingProviderId) {
      setProvBaseUrl(preset.defaultBaseUrl);
      setProvAuthMethod(preset.defaultAuthMethod);
      setProvCredRef(preset.defaultCredentialRef);
      setProvPaidCloud(preset.isPaidCloud);
      setProvLocalPrivate(preset.isLocalPrivate);
    }
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    setProvFormError(null);

    const preset = PROVIDER_PRESETS.find((p) => p.type === provType) ?? PROVIDER_PRESETS[6];
    const cleanName = provName.trim();
    if (!cleanName) {
      setProvFormError('Vui lòng nhập tên hiển thị (Display Name) cho Provider.');
      return;
    }

    const allowLocal =
      provLocalPrivate ||
      provAuthMethod === 'local_endpoint' ||
      provType === 'ollama' ||
      provType === 'lm_studio' ||
      provType === 'ronsho_gateway';

    const urlCheck = validateProviderBaseUrl(provBaseUrl, allowLocal);
    if (!urlCheck.ok) {
      setProvFormError(urlCheck.error);
      return;
    }

    const cleanCred = provAuthMethod === 'local_endpoint' ? 'LOCAL_NONE' : provCredRef.trim().toUpperCase();
    if (!isValidCredentialRef(cleanCred)) {
      setProvFormError(
        'Credential Reference phải là tên biến môi trường hợp lệ (VD: OPENAI_API_KEY, OPENROUTER_API_KEY). Tuyệt đối không dán API key thật vào đây.'
      );
      return;
    }

    const existing = editingProviderId
      ? platformConfig.providers.find((p) => p.id === editingProviderId)
      : null;

    const record: AiProviderRecord = {
      id: existing?.id ?? `prov-${provType}-${Date.now().toString(36).slice(-4)}`,
      displayName: cleanName,
      providerType: provType,
      adapterType: preset.adapterType,
      baseUrl: urlCheck.normalizedUrl,
      authMethod: provAuthMethod,
      credentialRef: cleanCred,
      connectionStatus: existing?.connectionStatus ?? 'NOT_CONNECTED',
      supportedCapabilities: existing?.supportedCapabilities ?? ['chat'],
      rateLimitNote: existing?.rateLimitNote ?? 'UNKNOWN',
      timeoutMs: Math.max(3000, Math.min(120000, Number(provTimeoutMs) || 20000)),
      lastHealthCheckUtc: existing?.lastHealthCheckUtc ?? null,
      lastLatencyMs: existing?.lastLatencyMs ?? null,
      lastError: existing?.lastError ?? null,
      enabled: existing?.enabled ?? true,
      evidenceRef: `settings:provider:${provType}`,
      isPaidCloud: provPaidCloud,
      isLocalPrivate: provLocalPrivate,
      builtIn: existing?.builtIn ?? false,
    };

    const res = await upsertProvider(record);
    if (!res.ok) {
      setProvFormError(res.error ?? 'Không lưu được cấu hình Provider.');
      return;
    }

    setProviderFormOpen(false);
    setEditingProviderId(null);
    onFlash(`Đã lưu Provider "${cleanName}" & xác thực Read-Back`);
  };

  const handleTestProvider = async (providerId: string) => {
    setProbingProviderId(providerId);
    const res = await testProviderConnection(providerId);
    setProbingProviderId(null);
    onFlash(`${res.status}: ${res.detail}`);
  };

  const handleDiscoverModels = async (providerId: string) => {
    setDiscoveringProviderId(providerId);
    const res = await discoverProviderModels(providerId);
    setDiscoveringProviderId(null);
    if (res.ok) {
      onFlash(res.note || 'Đã khám phá danh sách Model.');
    } else {
      onFlash(`Không khám phá được Model: ${res.error}`);
    }
  };

  const handleSaveManualModel = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = newModelId.trim();
    if (!id) {
      onFlash('Vui lòng nhập chính xác Model ID (VD: gpt-4o-mini, llama3.2).');
      return;
    }
    const prov = providerMap.get(newModelProviderId);
    const ctxNum = newModelContext.trim() ? Number(newModelContext.trim()) : null;
    const record: AiModelRecord = {
      id,
      displayName: newModelDisplay.trim() || id,
      providerId: newModelProviderId,
      modelFamily: newModelFamily.trim() || 'UNKNOWN',
      modelType: newModelType,
      inputModalities: newModelVision ? ['text', 'image'] : ['text'],
      outputModalities: ['text'],
      contextWindow: Number.isFinite(ctxNum) && (ctxNum ?? 0) > 0 ? ctxNum : null,
      reasoningCapability: newModelReasoning,
      toolCalling: newModelTools,
      structuredOutput: 'UNKNOWN',
      streaming: true,
      vision: newModelVision,
      audio: 'UNKNOWN',
      embedding: newModelType === 'embedding',
      imageGeneration: 'UNKNOWN',
      costMetadata: newModelPaid ? 'Paid API (UNKNOWN exact tariff)' : prov?.isLocalPrivate ? 'Local Hardware ($0 API)' : 'UNKNOWN',
      availability: prov?.connectionStatus ?? 'UNKNOWN',
      enabled: true,
      verificationStatus: 'MANUAL',
      sourceReference: 'manual_registration',
      isPaid: newModelPaid,
      isLocalPrivate: Boolean(prov?.isLocalPrivate),
    };
    const res = await upsertModel(record);
    if (res.ok) {
      setModelFormOpen(false);
      setNewModelId('');
      setNewModelDisplay('');
      setNewModelFamily('');
      setNewModelContext('');
      onFlash(`Đã đăng ký thủ công model "${id}"`);
    } else {
      onFlash(`Lỗi đăng ký model: ${res.error}`);
    }
  };

  const activeAgent = useMemo(() => {
    if (agentDraft && agentDraft.id === selectedAgentId) return agentDraft;
    return (
      platformConfig.agents.find((a) => a.id === selectedAgentId) ??
      platformConfig.agents[0] ??
      null
    );
  }, [agentDraft, platformConfig.agents, selectedAgentId]);

  const routePreview = useMemo(
    () =>
      resolveModelRoute({
        config: platformConfig,
        profile: platformConfig.routing.selectionProfile,
        taskType: 'ASK',
        workspaceDomain: 'AI_WORKSPACE',
      }),
    [platformConfig]
  );

  // ============================================================================
  // 02. AI PROVIDERS
  // ============================================================================
  if (section === 'ai-providers') {
    return (
      <div data-testid="settings-panel-ai-providers" className="space-y-6">
        <div className="pb-4 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--accent-kicker)]">
              02 · PROVIDER REGISTRY
            </div>
            <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
              AI Providers
            </h4>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">
              Đăng ký, kiểm tra kết nối và khám phá model từ nhiều nhà cung cấp AI (Cloud SDK, OpenAI-compatible, Ollama, LM Studio, Bridge Gateway) mà không cần sửa source code.
            </p>
          </div>
          <button
            type="button"
            data-testid="add-provider-btn"
            onClick={() => openNewProviderWizard('openai_compatible')}
            className="h-9 px-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm Provider</span>
          </button>
        </div>

        {/* Persistence & TruthGuard strip */}
        <div className="p-3 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <span>
              <strong className="text-[var(--text-primary)]">Secret Vault Policy:</strong> Không nhập hay lưu API Key thật trên trình duyệt. Chỉ khai báo tên biến môi trường máy chủ (Credential Reference).
            </span>
          </div>
          <span className="font-mono-tech text-[10.5px] text-[var(--data-emerald)] shrink-0">
            {platformReadBackVerified ? 'READ-BACK VERIFIED' : 'SYNCING'}
          </span>
        </div>

        {platformError && (
          <div className="p-3 rounded-[var(--ui-radius-sm)] border border-[var(--data-coral)]/50 bg-[var(--data-coral)]/10 text-[12.5px] text-[var(--data-coral)]">
            {platformError}
          </div>
        )}

        {/* ADD / EDIT PROVIDER ONBOARDING FORM (Matches Screenshot 2) */}
        {providerFormOpen && (
          <form
            data-testid="provider-onboarding-form"
            onSubmit={(e) => void handleSaveProvider(e)}
            className="p-4 rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-strong)] space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
              <div className="flex items-center gap-2">
                <Plug className="w-4 h-4 text-[var(--accent-primary)]" />
                <h5 className="text-[15px] font-bold text-[var(--text-primary)]">
                  {editingProviderId ? 'Cập nhật AI Provider' : 'Add New Provider'}
                </h5>
              </div>
              <button
                type="button"
                onClick={() => setProviderFormOpen(false)}
                className="text-[12px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Đóng
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Provider Type</span>
                <select
                  data-testid="provider-type-select"
                  value={provType}
                  onChange={(e) => handleSelectPresetType(e.target.value as AiProviderType)}
                  className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] outline-none text-[13px] text-[var(--text-primary)]"
                >
                  {PROVIDER_PRESETS.map((preset) => (
                    <option key={preset.type} value={preset.type} className="bg-[var(--bg-surface)]">
                      {preset.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Display Name</span>
                <input
                  type="text"
                  data-testid="provider-name-input"
                  value={provName}
                  onChange={(e) => setProvName(e.target.value)}
                  placeholder="VD: OpenRouter Gateway, Local Ollama..."
                  className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] outline-none text-[13px] text-[var(--text-primary)]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Base URL / Endpoint</span>
              <input
                type="url"
                data-testid="provider-url-input"
                value={provBaseUrl}
                onChange={(e) => setProvBaseUrl(e.target.value)}
                placeholder="https://provider.example.com/v1"
                className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] outline-none font-mono-tech text-[12.5px] text-[var(--text-primary)]"
              />
            </label>

            <fieldset className="space-y-2">
              <legend className="text-[12px] font-semibold text-[var(--text-secondary)]">
                Authentication Method
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: 'credential_ref',
                      label: 'API Key (Server Credential Ref)',
                      sub: 'Tham chiếu biến môi trường trên server',
                    },
                    {
                      id: 'oauth_official',
                      label: 'OAuth — nếu được hỗ trợ',
                      sub: 'Chỉ hỗ trợ chuẩn chính thức, không scraping web',
                    },
                    {
                      id: 'existing_gateway',
                      label: 'Existing Gateway / Credential Reference',
                      sub: 'Tái sử dụng Bridge :8001 / Gateway nội bộ',
                    },
                    {
                      id: 'local_endpoint',
                      label: 'Local endpoint — không cần key cloud',
                      sub: 'Ollama (:11434) / LM Studio (:1234)',
                    },
                  ] as Array<{ id: AiAuthMethod; label: string; sub: string }>
                ).map((opt) => (
                  <label
                    key={opt.id}
                    className={`p-2.5 rounded-[var(--ui-radius-xs)] border flex items-start gap-2.5 cursor-pointer transition-colors ${
                      provAuthMethod === opt.id
                        ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="provider-auth-method"
                      checked={provAuthMethod === opt.id}
                      onChange={() => {
                        setProvAuthMethod(opt.id);
                        if (opt.id === 'local_endpoint') {
                          setProvCredRef('LOCAL_NONE');
                          setProvLocalPrivate(true);
                          setProvPaidCloud(false);
                        }
                      }}
                      className="mt-1 accent-[var(--accent-primary)]"
                    />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                        {opt.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">{opt.sub}</div>
                    </div>
                  </label>
                ))}
              </div>
            </fieldset>

            {provAuthMethod !== 'local_endpoint' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[12px] font-semibold text-[var(--text-secondary)]">
                    Credential Reference (Env Var Name)
                  </span>
                  <input
                    type="text"
                    data-testid="provider-credref-input"
                    value={provCredRef}
                    onChange={(e) => setProvCredRef(e.target.value.toUpperCase())}
                    placeholder="OPENAI_API_KEY"
                    className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] outline-none font-mono-tech text-[12.5px] text-[var(--text-primary)]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[12px] font-semibold text-[var(--text-secondary)]">
                    Timeout (ms)
                  </span>
                  <input
                    type="number"
                    min={3000}
                    max={120000}
                    step={1000}
                    value={provTimeoutMs}
                    onChange={(e) => setProvTimeoutMs(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] outline-none font-mono-tech text-[12.5px] text-[var(--text-primary)] tabular-nums"
                  />
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 text-[12px] text-[var(--text-secondary)]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={provPaidCloud}
                  onChange={(e) => setProvPaidCloud(e.target.checked)}
                  className="accent-[var(--accent-primary)]"
                />
                <span>Provider Cloud trả phí (bị chặn auto-fallback trừ khi anh Ron cho phép)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={provLocalPrivate}
                  onChange={(e) => setProvLocalPrivate(e.target.checked)}
                  className="accent-[var(--accent-primary)]"
                />
                <span>Local / Private Runtime</span>
              </label>
            </div>

            <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-start gap-2.5 text-[12px] text-[var(--text-secondary)]">
              <Lock className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[var(--text-primary)]">
                  Secret Vault · Secure credential reference
                </div>
                <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                  API Key thực tế chỉ được nạp qua biến môi trường phía server (<code className="font-mono-tech text-[var(--text-secondary)]">.env</code> / Secret Manager). Form này chỉ lưu tên tham chiếu, không bao giờ gửi hay lưu khóa bí mật vào trình duyệt hoặc log.
                </p>
              </div>
            </div>

            {provFormError && (
              <div className="text-[12px] text-[var(--data-coral)] font-medium">{provFormError}</div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setProviderFormOpen(false)}
                className="h-9 px-3.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                data-testid="provider-save-btn"
                disabled={platformSaving}
                className="h-9 px-4 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{platformSaving ? 'Đang lưu...' : 'Lưu & Xác thực Read-Back'}</span>
              </button>
            </div>
          </form>
        )}

        {/* REGISTERED PROVIDERS LIST */}
        <div className="space-y-3">
          {platformConfig.providers.map((prov) => {
            const isProbing = probingProviderId === prov.id;
            const isDiscovering = discoveringProviderId === prov.id;
            const modelCount = platformConfig.models.filter((m) => m.providerId === prov.id).length;

            return (
              <div
                key={prov.id}
                data-testid={`provider-card-${prov.id}`}
                className="p-4 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-bold text-[var(--text-primary)]">
                        {prov.displayName}
                      </span>
                      <span className={`font-mono-tech text-[11px] font-bold ${statusColorClass(prov.connectionStatus)}`}>
                        ● {prov.connectionStatus}
                      </span>
                      {prov.lastLatencyMs !== null && (
                        <span className="font-mono-tech text-[11px] text-[var(--text-muted)] tabular-nums">
                          {prov.lastLatencyMs}ms
                        </span>
                      )}
                    </div>
                    <div className="font-mono-tech text-[11.5px] text-[var(--text-muted)] break-all">
                      {prov.baseUrl} · adapter:{prov.adapterType} · {modelCount} model
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[var(--text-secondary)]">
                      <span>
                        Auth: <code className="font-mono-tech text-[var(--text-primary)]">{prov.authMethod}</code>
                      </span>
                      <span>
                        Ref: <code className="font-mono-tech text-[var(--accent-kicker)]">{prov.credentialRef}</code>
                        {prov.authMethod !== 'local_endpoint' && (
                          <span
                            className={`ml-1.5 font-mono-tech text-[10.5px] ${
                              prov.credentialConfiguredOnServer
                                ? 'text-[var(--data-emerald)]'
                                : 'text-amber-400'
                            }`}
                          >
                            ({prov.credentialConfiguredOnServer ? 'Server Env OK' : 'Chưa nạp Env'})
                          </span>
                        )}
                      </span>
                      <span>{prov.isLocalPrivate ? 'Local / Private' : prov.isPaidCloud ? 'Paid Cloud' : 'Default Tier'}</span>
                    </div>
                    {prov.lastError && (
                      <div className="text-[11.5px] text-[var(--data-coral)] pt-0.5">
                        Lỗi gần nhất: {prov.lastError}
                      </div>
                    )}
                  </div>

                  {/* Enable / Disable switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prov.enabled}
                    aria-label={`Bật hoặc tắt ${prov.displayName}`}
                    onClick={() => void upsertProvider({ ...prov, enabled: !prov.enabled })}
                    className={`h-8 px-3 rounded-[var(--ui-radius-xs)] font-mono-tech text-[11px] font-bold border shrink-0 cursor-pointer transition-colors ${
                      prov.enabled
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {prov.enabled ? 'ENABLED' : 'DISABLED'}
                  </button>
                </div>

                {/* Action strip */}
                <div className="pt-2.5 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid={`provider-test-${prov.id}`}
                      disabled={isProbing}
                      onClick={() => void handleTestProvider(prov.id)}
                      className="h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isProbing ? 'animate-spin' : ''}`} />
                      <span>{isProbing ? 'Đang đo...' : 'Test Connection'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`provider-discover-${prov.id}`}
                      disabled={isDiscovering}
                      onClick={() => void handleDiscoverModels(prov.id)}
                      className="h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[12px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Cpu className={`w-3.5 h-3.5 ${isDiscovering ? 'animate-pulse' : ''}`} />
                      <span>{isDiscovering ? 'Đang quét...' : 'Discover Models'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditProvider(prov)}
                      className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      Cấu hình
                    </button>
                    {!prov.builtIn && (
                      <button
                        type="button"
                        onClick={() => {
                          void removeProvider(prov.id).then((r) => {
                            if (r.ok) onFlash(`Đã gỡ Provider "${prov.displayName}"`);
                          });
                        }}
                        aria-label={`Xóa ${prov.displayName}`}
                        className="h-8 px-2 rounded-[var(--ui-radius-xs)] text-[var(--text-muted)] hover:text-[var(--data-coral)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ============================================================================
  // 03. MODEL MANAGEMENT
  // ============================================================================
  if (section === 'ai-models') {
    const filteredModels = platformConfig.models.filter((m) => {
      if (modelProviderFilter !== 'ALL' && m.providerId !== modelProviderFilter) return false;
      const q = modelSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        m.id.toLowerCase().includes(q) ||
        m.displayName.toLowerCase().includes(q) ||
        m.modelFamily.toLowerCase().includes(q)
      );
    });

    return (
      <div data-testid="settings-panel-ai-models" className="space-y-6">
        <div className="pb-4 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--accent-kicker)]">
              03 · MODEL REGISTRY
            </div>
            <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
              Model Management
            </h4>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">
              Quản lý toàn bộ Model tách biệt khỏi Provider và Agent. Hỗ trợ khám phá tự động hoặc đăng ký thủ công; metadata thiếu luôn ghi rõ UNKNOWN.
            </p>
          </div>
          <button
            type="button"
            data-testid="add-manual-model-btn"
            onClick={() => setModelFormOpen((v) => !v)}
            className="h-9 px-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Đăng ký Model thủ công</span>
          </button>
        </div>

        {modelFormOpen && (
          <form
            onSubmit={(e) => void handleSaveManualModel(e)}
            className="p-4 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-strong)] space-y-3"
          >
            <div className="text-[14px] font-bold text-[var(--text-primary)]">
              Đăng ký Model thủ công (Manual Registration)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11.5px] text-[var(--text-secondary)]">Model ID chính xác *</span>
                <input
                  type="text"
                  value={newModelId}
                  onChange={(e) => setNewModelId(e.target.value)}
                  placeholder="gpt-4o-mini / llama3.2 / claude-sonnet-4"
                  className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] text-[var(--text-secondary)]">Display Name</span>
                <input
                  type="text"
                  value={newModelDisplay}
                  onChange={(e) => setNewModelDisplay(e.target.value)}
                  placeholder="Tên hiển thị"
                  className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] text-[var(--text-secondary)]">Provider</span>
                <select
                  value={newModelProviderId}
                  onChange={(e) => setNewModelProviderId(e.target.value)}
                  className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
                >
                  {platformConfig.providers.map((p) => (
                    <option key={p.id} value={p.id} className="bg-[var(--bg-surface)]">
                      {p.displayName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] text-[var(--text-secondary)]">Loại Model</span>
                <select
                  value={newModelType}
                  onChange={(e) => setNewModelType(e.target.value as AiModelRecord['modelType'])}
                  className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
                >
                  <option value="chat">chat</option>
                  <option value="reasoning">reasoning</option>
                  <option value="coding">coding</option>
                  <option value="multimodal">multimodal</option>
                  <option value="embedding">embedding</option>
                  <option value="unknown">unknown</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] text-[var(--text-secondary)]">Model Family</span>
                <input
                  type="text"
                  value={newModelFamily}
                  onChange={(e) => setNewModelFamily(e.target.value)}
                  placeholder="VD: GPT-4o, Llama 3, Claude..."
                  className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] text-[var(--text-secondary)]">Context Window (để trống = UNKNOWN)</span>
                <input
                  type="number"
                  value={newModelContext}
                  onChange={(e) => setNewModelContext(e.target.value)}
                  placeholder="128000"
                  className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[12px] text-[var(--text-secondary)]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={newModelReasoning} onChange={(e) => setNewModelReasoning(e.target.checked)} className="accent-[var(--accent-primary)]" />
                <span>Reasoning</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={newModelTools} onChange={(e) => setNewModelTools(e.target.checked)} className="accent-[var(--accent-primary)]" />
                <span>Tool Calling</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={newModelVision} onChange={(e) => setNewModelVision(e.target.checked)} className="accent-[var(--accent-primary)]" />
                <span>Vision</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={newModelPaid} onChange={(e) => setNewModelPaid(e.target.checked)} className="accent-[var(--accent-primary)]" />
                <span>Trả phí (Paid Cloud)</span>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModelFormOpen(false)} className="h-8 px-3 text-[12px] text-[var(--text-secondary)] cursor-pointer">
                Hủy
              </button>
              <button type="submit" className="h-8 px-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold cursor-pointer">
                Lưu Model
              </button>
            </div>
          </form>
        )}

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={modelSearch}
            onChange={(e) => setModelSearch(e.target.value)}
            placeholder="Lọc theo Model ID hoặc Family..."
            className="flex-1 h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)]"
          />
          <select
            value={modelProviderFilter}
            onChange={(e) => setModelProviderFilter(e.target.value)}
            className="h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
          >
            <option value="ALL">Tất cả Provider ({platformConfig.models.length})</option>
            {platformConfig.providers.map((p) => (
              <option key={p.id} value={p.id} className="bg-[var(--bg-surface)]">
                {p.displayName}
              </option>
            ))}
          </select>
        </div>

        {/* Model List */}
        <div className="space-y-2.5">
          {filteredModels.map((model) => {
            const prov = providerMap.get(model.providerId);
            return (
              <div
                key={`${model.providerId}:${model.id}`}
                className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-bold text-[var(--text-primary)]">
                        {model.displayName}
                      </span>
                      <code className="font-mono-tech text-[11px] text-[var(--accent-kicker)]">
                        {model.id}
                      </code>
                      <span className={`font-mono-tech text-[10.5px] font-semibold ${statusColorClass(model.verificationStatus)}`}>
                        {model.verificationStatus}
                      </span>
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                      Provider: <span className="text-[var(--text-secondary)]">{prov?.displayName ?? model.providerId}</span> · Family: {model.modelFamily} · Type: {model.modelType}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={model.enabled}
                      onClick={() => void upsertModel({ ...model, enabled: !model.enabled })}
                      className={`h-7 px-2.5 rounded-[var(--ui-radius-xs)] font-mono-tech text-[10.5px] font-bold border cursor-pointer ${
                        model.enabled
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {model.enabled ? 'ON' : 'OFF'}
                    </button>
                    {model.sourceReference !== 'server.ts#runResidentStewardTurn' && (
                      <button
                        type="button"
                        onClick={() => void removeModel(model.id, model.providerId)}
                        aria-label={`Xóa model ${model.id}`}
                        className="p-1.5 text-[var(--text-muted)] hover:text-[var(--data-coral)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--border-hairline)] font-mono-tech text-[11px] text-[var(--text-secondary)]">
                  <div>
                    <span className="text-[var(--text-muted)]">Context: </span>
                    <span className="tabular-nums">
                      {model.contextWindow ? `${Math.round(model.contextWindow / 1000)}k` : 'UNKNOWN'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Reasoning: </span>
                    {formatBoolOrUnknown(model.reasoningCapability)}
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Tools: </span>
                    {formatBoolOrUnknown(model.toolCalling)}
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Vision: </span>
                    {formatBoolOrUnknown(model.vision)}
                  </div>
                </div>
                <div className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-2">
                  <span>Chi phí: {model.costMetadata}</span>
                  <span className="font-mono-tech">Ref: {model.sourceReference}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ============================================================================
  // 04. MODEL ROUTING
  // ============================================================================
  if (section === 'ai-routing') {
    const enabledChatModels = platformConfig.models.filter((m) => m.modelType !== 'embedding');
    const routing = platformConfig.routing;

    return (
      <div data-testid="settings-panel-ai-routing" className="space-y-6">
        <div className="pb-4 border-b border-[var(--border-hairline)]">
          <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--accent-kicker)]">
            04 · INTELLIGENT MODEL ROUTER
          </div>
          <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
            Model Routing
          </h4>
          <p className="text-[13px] text-[var(--text-secondary)] mt-1">
            Cấu hình Auto Model, mặc định toàn cục, theo Miền làm việc, theo loại nhiệm vụ và các rào chắn bảo mật (không tự fallback trả phí / không đẩy dữ liệu nhạy cảm ra Cloud).
          </p>
        </div>

        {/* Live Route Preview */}
        <div className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-strong)] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tech text-[10.5px] uppercase text-[var(--accent-kicker)] font-bold">
              LIVE ROUTE SIMULATION (ASK · AI_WORKSPACE)
            </span>
            <span className={`font-mono-tech text-[11px] font-bold ${routePreview.ok ? 'text-[var(--data-emerald)]' : 'text-[var(--data-coral)]'}`}>
              {routePreview.ok ? 'ROUTABLE' : 'BLOCKED'}
            </span>
          </div>
          <div className="font-mono-tech text-[12px] text-[var(--text-primary)]">
            Requested: <span className="text-[var(--text-secondary)]">{routePreview.requestedModel}</span> → Selected:{' '}
            <span className="text-[var(--accent-kicker)] font-bold">
              {routePreview.selectedModel?.id ?? 'NONE'}
            </span>{' '}
            ({routePreview.selectedProvider?.displayName ?? 'N/A'})
          </div>
          <div className="text-[12px] text-[var(--text-muted)]">
            {routePreview.blockedReason || routePreview.reason}
          </div>
        </div>

        {/* Read-Only Bridge :8001 B05 Free Providers 4-Lights Status */}
        <FreeProvidersFourLightsPanel variant="compact" />

        {/* Core routing dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">Selection Profile mặc định</span>
            <select
              value={routing.selectionProfile}
              onChange={(e) =>
                void updateRoutingPolicy({ selectionProfile: e.target.value as ModelSelectionProfile }).then((r) => {
                  if (r.ok) onFlash('Đã cập nhật Profile định tuyến');
                })
              }
              className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)]"
            >
              <option value="auto">Auto Model (Khuyến nghị)</option>
              <option value="fast">Fast (Phản hồi nhanh)</option>
              <option value="reasoning">Reasoning (Suy luận sâu)</option>
              <option value="coding">Coding (Lập trình & kỹ thuật)</option>
              <option value="vision">Vision (Đa phương thức)</option>
              <option value="local_private">Local / Private (Chỉ nội bộ)</option>
              <option value="manual">Manual (Cố định model mặc định)</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">Ưu tiên tối ưu (Priority)</span>
            <select
              value={routing.priority}
              onChange={(e) =>
                void updateRoutingPolicy({
                  priority: e.target.value as ModelRoutingPolicy['priority'],
                }).then((r) => {
                  if (r.ok) onFlash('Đã cập nhật chiến lược ưu tiên');
                })
              }
              className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)]"
            >
              <option value="quality">Quality (Chất lượng cao nhất)</option>
              <option value="latency">Latency (Độ trễ thấp nhất)</option>
              <option value="cost">Cost (Tiết kiệm / Miễn phí ưu tiên)</option>
              <option value="privacy">Privacy (Ưu tiên Local / Private)</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">Global Default Model</span>
            <select
              value={routing.globalDefaultModelId ?? ''}
              onChange={(e) =>
                void updateRoutingPolicy({ globalDefaultModelId: e.target.value || null }).then((r) => {
                  if (r.ok) onFlash('Đã lưu Global Default Model');
                })
              }
              className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
            >
              {enabledChatModels.map((m) => (
                <option key={m.id} value={m.id} className="bg-[var(--bg-surface)]">
                  {m.id} ({providerMap.get(m.providerId)?.displayName ?? m.providerId})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">Preferred Provider</span>
            <select
              value={routing.preferredProviderId ?? ''}
              onChange={(e) =>
                void updateRoutingPolicy({ preferredProviderId: e.target.value || null }).then((r) => {
                  if (r.ok) onFlash('Đã lưu Preferred Provider');
                })
              }
              className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)]"
            >
              <option value="">Không cố định</option>
              {platformConfig.providers.map((p) => (
                <option key={p.id} value={p.id} className="bg-[var(--bg-surface)]">
                  {p.displayName}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Per-Task Type Routing */}
        <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
          <div className="text-[13px] font-bold text-[var(--text-primary)]">
            Phân bổ Model theo 7 Chế độ Tương tác (Task Type)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(['ASK', 'CREATE', 'ANALYZE', 'REVIEW', 'PLAN', 'EXECUTE', 'VERIFY'] as const).map((task) => (
              <div
                key={task}
                className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-2"
              >
                <span className="font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)]">
                  {task}
                </span>
                <select
                  aria-label={`Model cho chế độ ${task}`}
                  value={routing.taskTypeDefaults[task] ?? ''}
                  onChange={(e) =>
                    void updateRoutingPolicy({
                      taskTypeDefaults: {
                        ...routing.taskTypeDefaults,
                        [task]: e.target.value || null,
                      },
                    })
                  }
                  className="h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--text-primary)] max-w-[200px]"
                >
                  <option value="">Theo Global Default</option>
                  {enabledChatModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>

        {/* Routing Governance Switches */}
        <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
          <div className="text-[13px] font-bold text-[var(--text-primary)]">
            Rào chắn An toàn Định tuyến (TruthGuard & Cost Guard)
          </div>

          {[
            {
              key: 'blockSensitiveCloudTransfer' as const,
              title: 'Chặn gửi dữ liệu nhạy cảm lên Cloud ngoài',
              desc: 'Khi phiên được đánh dấu nhạy cảm, Router chỉ cho phép chạy trên Local / Private Runtime.',
              value: routing.blockSensitiveCloudTransfer,
            },
            {
              key: 'allowAutoFallbackToPaid' as const,
              title: 'Cho phép tự fallback sang Paid Cloud Model',
              desc: 'Mặc định TẮT để tránh phát sinh chi phí ngoài ý muốn khi model miễn phí/local tạm bận.',
              value: routing.allowAutoFallbackToPaid,
            },
            {
              key: 'requireIndependentReview' as const,
              title: 'Yêu cầu kiểm chứng độc lập (GP-07)',
              desc: 'Phân tách tác nhân thực thi và tác nhân nghiệm thu khi duyệt tác vụ quan trọng.',
              value: routing.requireIndependentReview,
            },
          ].map((sw) => (
            <div
              key={sw.key}
              className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">{sw.title}</div>
                <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">{sw.desc}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={sw.value}
                onClick={() =>
                  void updateRoutingPolicy({ [sw.key]: !sw.value }).then((r) => {
                    if (r.ok) onFlash('Đã lưu chính sách định tuyến');
                  })
                }
                className={`h-8 px-3 rounded-[var(--ui-radius-xs)] font-mono-tech text-[11px] font-bold border shrink-0 cursor-pointer ${
                  sw.value
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                }`}
              >
                {sw.value ? 'ON' : 'OFF'}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ============================================================================
  // 05. ASSISTANT & AGENTS
  // ============================================================================
  if (section === 'ai-agents') {
    const current = activeAgent;

    const handleSaveAgent = async () => {
      if (!current) return;
      const res = await updateAgentProfile(current.id, current);
      if (res.ok) {
        setAgentDraft(null);
        onFlash(`Đã lưu cấu hình Agent "${current.name}"`);
      }
    };

    const handleAddAgent = async () => {
      const id = `agent-custom-${Date.now().toString(36).slice(-4)}`;
      const fresh: AgentProfileConfig = {
        id,
        name: 'Custom Specialist Agent',
        role: 'Domain Analyst',
        personality: 'concise_operator',
        instructions: 'Hỗ trợ phân tích dữ liệu theo ngữ cảnh hiện tại và trích dẫn Evidence rõ ràng.',
        primaryModelId: platformConfig.routing.globalDefaultModelId,
        fallbackModelId: null,
        providerId: platformConfig.routing.preferredProviderId,
        runtimeType: 'server_steward',
        availableTools: ['self_health_audit'],
        availableSkills: ['audit-health', 'verify-expected'],
        knowledgeSources: ['AIOS.db Snapshot'],
        contextScope: 'Active Module Context',
        memoryPolicy: 'read_only',
        authorityScope: 'T1_READ',
        automationTriggers: [],
        maxRequestsPerHour: 60,
        enabled: true,
      };
      const res = await savePlatformConfig({
        ...platformConfig,
        agents: [...platformConfig.agents, fresh],
      });
      if (res.ok) {
        setSelectedAgentId(id);
        setAgentDraft(fresh);
        onFlash('Đã tạo hồ sơ Agent mới');
      }
    };

    return (
      <div data-testid="settings-panel-ai-agents" className="space-y-6">
        <div className="pb-4 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--accent-kicker)]">
              05 · AGENT REGISTRY (TÁCH BIỆT KHỎI MODEL)
            </div>
            <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
              Assistant & Agents
            </h4>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">
              Quản lý danh tính, hướng dẫn hệ thống, model chính/dự phòng, phạm vi tri thức, chính sách bộ nhớ và giới hạn quyền của từng Agent.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleAddAgent()}
            className="h-9 px-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm Agent</span>
          </button>
        </div>

        {/* Agent Selector Strip */}
        <div className="flex flex-wrap gap-2">
          {platformConfig.agents.map((ag) => {
            const active = current?.id === ag.id;
            return (
              <button
                key={ag.id}
                type="button"
                onClick={() => {
                  setSelectedAgentId(ag.id);
                  setAgentDraft(ag);
                }}
                className={`px-3 py-2 rounded-[var(--ui-radius-xs)] border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <div className="text-[12.5px] font-bold flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>{ag.name}</span>
                </div>
                <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
                  {ag.primaryModelId ?? 'Auto'} · {ag.runtimeType}
                </div>
              </button>
            );
          })}
        </div>

        {current && (
          <div className="p-4 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Tên Agent</span>
                <input
                  type="text"
                  value={current.name}
                  onChange={(e) => setAgentDraft({ ...current, name: e.target.value })}
                  className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Vai trò (Role)</span>
                <input
                  type="text"
                  value={current.role}
                  onChange={(e) => setAgentDraft({ ...current, role: e.target.value })}
                  className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Primary Model</span>
                <select
                  value={current.primaryModelId ?? ''}
                  onChange={(e) => setAgentDraft({ ...current, primaryModelId: e.target.value || null })}
                  className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
                >
                  <option value="">Theo Model Router</option>
                  {platformConfig.models
                    .filter((m) => m.modelType !== 'embedding')
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.id}
                      </option>
                    ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Chính sách Bộ nhớ</span>
                <select
                  value={current.memoryPolicy}
                  onChange={(e) =>
                    setAgentDraft({
                      ...current,
                      memoryPolicy: e.target.value as AgentProfileConfig['memoryPolicy'],
                    })
                  }
                  className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
                >
                  <option value="read_write_pinned">Đọc + Ghi Bộ nhớ ghim (4 tầng)</option>
                  <option value="read_only">Chỉ đọc (Không tự ghi ký ức)</option>
                  <option value="ephemeral">Tạm thời trong phiên (Ephemeral)</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[var(--text-secondary)]">System Instructions</span>
              <textarea
                rows={3}
                value={current.instructions}
                onChange={(e) => setAgentDraft({ ...current, instructions: e.target.value })}
                className="w-full p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)] leading-relaxed"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
              <div className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">Authority Scope</div>
                <div className="text-[var(--text-primary)] mt-0.5">{current.authorityScope}</div>
              </div>
              <div className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">Context Scope</div>
                <div className="text-[var(--text-primary)] mt-0.5">{current.contextScope}</div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-hairline)]">
              <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                Agent ID: {current.id} · Max {current.maxRequestsPerHour} req/h
              </span>
              <button
                type="button"
                disabled={platformSaving}
                onClick={() => void handleSaveAgent()}
                className="h-9 px-4 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Lưu hồ sơ Agent</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // 06. RUNTIME & CONNECTIONS
  // ============================================================================
  if (section === 'ai-runtime') {
    const runtimeCards = [
      {
        id: 'bridge-8001',
        name: 'RON-SHO AIOS.db Bridge (:8001)',
        kind: 'Existing Gateway',
        endpoint: bridgeConfig.baseUrl,
        status: connectionBadge === 'LIVE_AIOS_DB' ? 'LIVE' : connectionBadge === 'UNKNOWN_OFFLINE' ? 'ERROR' : 'PARTIAL',
        detail: `Mode: ${bridgeConfig.mode} · Healthy Probes: ${diagnosticReport.healthy_count}/${diagnosticReport.button_probes.length + diagnosticReport.workflow_pipelines.length}`,
        actionLabel: 'Test Bridge',
        onAction: () => void testConnection().then((r) => onFlash(r.ok ? 'Bridge AIOS.db ONLINE' : `Bridge: ${r.error ?? 'MOCK'}`)),
      },
      {
        id: 'a2a-router',
        name: 'A2A Protocol & Execution Router',
        kind: 'A2A Gateway',
        endpoint: '/api/aios-proxy/a2a',
        status: a2aConnectionState === 'LIVE_CONNECTED' ? 'LIVE' : 'PARTIAL',
        detail: `${a2aDataset.agents.length} Agents · ${a2aDataset.tasks.length} Tasks (${a2aConnectionState})`,
        actionLabel: 'Mở A2A Command',
        onAction: () => {
          closeSettings();
          navigate('M04_AI_FLEET');
        },
      },
      {
        id: 'cli-gateway',
        name: 'RON-SHO Standalone CLI Gateway',
        kind: 'CLI Agent',
        endpoint: 'POST /api/ai/steward/cli/chat · npm run steward:cli',
        status: discoveredCapabilities?.gateways.find((g) => g.id === 'steward_cli')?.status ?? 'UNKNOWN',
        detail: 'Kênh khẩn cấp qua Terminal bảo vệ bằng scrypt Passcode & HMAC Token.',
        actionLabel: 'Mở tab CLI',
        onAction: () => {
          closeSettings();
          navigate('M17_AI_STEWARD');
        },
      },
      {
        id: 'local-services',
        name: `Local Service Endpoints (${settings.endpoints.length} dịch vụ)`,
        kind: 'Local Runtime / Ports',
        endpoint: settings.endpoints.map((e) => e.portLabel).join(' · '),
        status: 'UNKNOWN',
        detail: 'Các cổng nội bộ đã cấu hình trong mục Integrations hiện hữu.',
        actionLabel: 'Mở Endpoints →',
        onAction: () => setSettingsSection('integrations'),
      },
    ];

    return (
      <div data-testid="settings-panel-ai-runtime" className="space-y-6">
        <div className="pb-4 border-b border-[var(--border-hairline)]">
          <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--accent-kicker)]">
            06 · RUNTIME & CONNECTIONS
          </div>
          <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
            Runtime & Connections
          </h4>
          <p className="text-[13px] text-[var(--text-secondary)] mt-1">
            Tổng hợp trung tâm các kết nối Local, Cloud SDK, Bridge :8001, A2A Router, CLI và Local Runtime đang vận hành cùng RON-SHO.
          </p>
        </div>

        <div className="space-y-3">
          {runtimeCards.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Server className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                  <span className="text-[14px] font-bold text-[var(--text-primary)]">{item.name}</span>
                  <span className={`font-mono-tech text-[10.5px] font-bold ${statusColorClass(item.status)}`}>
                    ● {item.status}
                  </span>
                </div>
                <div className="font-mono-tech text-[11px] text-[var(--text-muted)] break-all">
                  {item.kind} · {item.endpoint}
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">{item.detail}</div>
              </div>
              <button
                type="button"
                onClick={item.onAction}
                className="h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-primary)] shrink-0 cursor-pointer"
              >
                {item.actionLabel}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ============================================================================
  // 07. TOOLS & SKILLS
  // ============================================================================
  if (section === 'ai-tools') {
    const liveCaps = capabilityMatrix.filter((c) => c.status === 'LIVE').length;
    const partialCaps = capabilityMatrix.filter((c) => c.status === 'PARTIAL').length;
    const notConnCaps = capabilityMatrix.filter((c) => c.status === 'NOT_CONNECTED').length;

    return (
      <div data-testid="settings-panel-ai-tools" className="space-y-6">
        <div className="pb-4 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--accent-kicker)]">
              07 · TOOLS & SKILLS REGISTRY
            </div>
            <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
              Tools & Skills
            </h4>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">
              Danh mục Skill được cấp quyền thực thi an toàn (sinh biên lai Work ID / Actor ID / Run ID) và kiểm kê 30 năng lực toàn hệ thống.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              closeSettings();
              navigate('M17_AI_STEWARD');
            }}
            className="h-9 px-3.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>Mở Ma trận 30 Năng lực (AI-01)</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="p-3 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <div className="font-mono-tech text-[18px] font-bold text-[var(--data-emerald)] tabular-nums">{liveCaps}</div>
            <div className="text-[11px] text-[var(--text-muted)]">LIVE Capabilities</div>
          </div>
          <div className="p-3 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <div className="font-mono-tech text-[18px] font-bold text-amber-400 tabular-nums">{partialCaps}</div>
            <div className="text-[11px] text-[var(--text-muted)]">PARTIAL</div>
          </div>
          <div className="p-3 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <div className="font-mono-tech text-[18px] font-bold text-[var(--text-secondary)] tabular-nums">{notConnCaps}</div>
            <div className="text-[11px] text-[var(--text-muted)]">NOT_CONNECTED</div>
          </div>
        </div>

        <div className="space-y-2.5">
          {SAFE_STEWARD_SKILLS.map((sk) => (
            <div
              key={sk.id}
              className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Wrench className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                  <span className="text-[13.5px] font-bold text-[var(--text-primary)]">{sk.label}</span>
                  <code className="font-mono-tech text-[11px] text-[var(--accent-kicker)]">{sk.slash}</code>
                  <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">{sk.authorityLevel}</span>
                </div>
                <div className="text-[12px] text-[var(--text-secondary)] mt-0.5">{sk.description}</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void executeSafeSkill(sk.id).then((r) => onFlash(`Đã chạy ${sk.slash} · ${r.workId}`))
                }
                className="h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[12px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Play className="w-3 h-3 text-[var(--accent-primary)]" />
                <span>Chạy Skill</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ============================================================================
  // 08. KNOWLEDGE & MEMORY
  // ============================================================================
  if (section === 'ai-memory') {
    const handleAddMem = (e: React.FormEvent) => {
      e.preventDefault();
      if (!memTitle.trim() || !memContent.trim()) return;
      addMemory(memCat, memTitle.trim(), memContent.trim(), true);
      setMemTitle('');
      setMemContent('');
      onFlash('Đã ghim ký ức mới vào bộ nhớ Steward');
    };

    return (
      <div data-testid="settings-panel-ai-memory" className="space-y-6">
        <div className="pb-4 border-b border-[var(--border-hairline)]">
          <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--accent-kicker)]">
            08 · KNOWLEDGE & 4-LAYER MEMORY
          </div>
          <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
            Knowledge & Memory
          </h4>
          <p className="text-[13px] text-[var(--text-secondary)] mt-1">
            Kiểm soát nguồn tri thức, ngữ cảnh tự động đính kèm và 4 tầng ký ức của RON-SHO Assistant (Danh tính · Kiến trúc · Sở thích · Sự cố).
          </p>
        </div>

        {/* Context Injection Switches */}
        <div className="space-y-2.5">
          {[
            {
              key: 'autoAttachActivePage' as const,
              label: 'Tự động nhận diện trang & đối tượng đang mở (@Page / @Entity)',
              value: assistantConfig.autoAttachActivePage,
            },
            {
              key: 'includeMemoryInPrompt' as const,
              label: 'Nạp ký ức đã ghim (Pinned Memory) vào System Dossier',
              value: assistantConfig.includeMemoryInPrompt,
            },
            {
              key: 'includeDiagnosticsInPrompt' as const,
              label: 'Nạp báo cáo Self-Health (M16) để AI biết nút bấm nào đang lỗi',
              value: assistantConfig.includeDiagnosticsInPrompt,
            },
          ].map((item) => (
            <div
              key={item.key}
              className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-3"
            >
              <span className="text-[13px] font-medium text-[var(--text-primary)]">{item.label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={item.value}
                onClick={() => updateAssistantConfig({ [item.key]: !item.value })}
                className={`h-8 px-3 rounded-[var(--ui-radius-xs)] font-mono-tech text-[11px] font-bold border shrink-0 cursor-pointer ${
                  item.value
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                }`}
              >
                {item.value ? 'ON' : 'OFF'}
              </button>
            </div>
          ))}
        </div>

        {/* Quick Add Memory */}
        <form
          onSubmit={handleAddMem}
          className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2.5"
        >
          <div className="text-[13px] font-bold text-[var(--text-primary)]">
            Thêm ký ức mới ({memories.length} mục đang lưu · {memories.filter((m) => m.pinned).length} đang ghim)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={memCat}
              onChange={(e) => setMemCat(e.target.value as StewardMemoryCategory)}
              className="h-9 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)]"
            >
              <option value="OWNER_PROFILE">OWNER_PROFILE (Về anh Ron)</option>
              <option value="SYSTEM_ARCH">SYSTEM_ARCH (Kiến trúc)</option>
              <option value="LONG_TERM_FACT">LONG_TERM_FACT (Tri thức dài hạn)</option>
              <option value="DIAGNOSTIC_NOTE">DIAGNOSTIC_NOTE (Sự cố & Bài học)</option>
            </select>
            <input
              type="text"
              value={memTitle}
              onChange={(e) => setMemTitle(e.target.value)}
              placeholder="Tiêu đề ngắn..."
              className="sm:col-span-2 h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
            />
          </div>
          <textarea
            rows={2}
            value={memContent}
            onChange={(e) => setMemContent(e.target.value)}
            placeholder="Nội dung kiến thức / nguyên tắc cần AI ghi nhớ..."
            className="w-full p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="h-8 px-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold cursor-pointer"
            >
              Lưu & Ghim ký ức
            </button>
          </div>
        </form>

        <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
          {memories.map((m) => (
            <div
              key={m.id}
              className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tech text-[10px] text-[var(--accent-kicker)]">{m.category}</span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">{m.title}</span>
                </div>
                <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">{m.content}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => togglePinMemory(m.id)}
                  className={`font-mono-tech text-[10px] px-2 py-1 rounded-[var(--ui-radius-xs)] border cursor-pointer ${
                    m.pinned
                      ? 'border-[var(--accent-primary)] text-[var(--accent-kicker)]'
                      : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                  }`}
                >
                  {m.pinned ? 'PINNED' : 'PIN'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteMemory(m.id)}
                  aria-label={`Xóa ký ức ${m.title}`}
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--data-coral)] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ============================================================================
  // 09. SECURITY & PERMISSIONS
  // ============================================================================
  if (section === 'ai-security') {
    const governanceRules = [
      'Không bao giờ nhập, hiển thị hay lưu API Key thật trên trình duyệt hoặc localStorage.',
      'Mọi Provider ngoài bắt buộc HTTPS và qua bộ lọc chống SSRF (chặn 169.254.x.x, 10.x, 192.168.x).',
      'Không bao giờ tự động fallback sang model Cloud trả phí khi chưa được anh Ron bật cho phép.',
      'Phiên gắn cờ dữ liệu nhạy cảm bị chặn tuyệt đối gửi lên Cloud ngoài.',
      'Chủ quyền T4 (Human Sovereign): AI không bao giờ tự ACCEPT phán quyết hay xóa dữ liệu production.',
      'Executed != Verified != Accepted: Mọi tác vụ chạy đều sinh biên lai Work ID / Actor ID / Run ID.',
      'Token phiên CLI lưu duy nhất trong bộ nhớ RAM trình duyệt (mất khi tải lại trang) và xác thực scrypt + HMAC.',
      'Cấu hình AI Platform được ghi nguyên tử (atomic write) và đọc lại kiểm chứng (read-back) phía server.',
    ];

    return (
      <div data-testid="settings-panel-ai-security" className="space-y-6">
        <div className="pb-4 border-b border-[var(--border-hairline)]">
          <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--accent-kicker)]">
            09 · SECRET VAULT & GOVERNANCE
          </div>
          <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
            Security & Permissions
          </h4>
          <p className="text-[13px] text-[var(--text-secondary)] mt-1">
            Kiểm toán tham chiếu thông tin xác thực trên máy chủ (Credential References) và các bất biến an toàn của RON-SHO.
          </p>
        </div>

        {/* Secret Vault Reference Table */}
        <div className="rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] flex items-center gap-2 text-[12.5px] font-bold text-[var(--text-primary)]">
            <KeyRound className="w-4 h-4 text-[var(--accent-primary)]" />
            <span>Server Credential References (Zero Secret Exposure)</span>
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {platformConfig.providers.map((p) => (
              <div key={p.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">{p.displayName}</div>
                  <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                    {p.authMethod} · Ref: {p.credentialRef}
                  </div>
                </div>
                <span
                  className={`font-mono-tech text-[11px] font-bold ${
                    p.authMethod === 'local_endpoint'
                      ? 'text-[var(--text-secondary)]'
                      : p.credentialConfiguredOnServer
                        ? 'text-[var(--data-emerald)]'
                        : 'text-amber-400'
                  }`}
                >
                  {p.authMethod === 'local_endpoint'
                    ? 'LOCAL / NO CLOUD KEY'
                    : p.credentialConfiguredOnServer
                      ? 'CONFIGURED ON SERVER'
                      : 'NOT SET ON SERVER'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 8 Governance Invariants */}
        <div className="p-4 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2.5">
          <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" />
            <span>8 Bất biến An toàn & Chủ quyền RON-SHO</span>
          </div>
          <ul className="space-y-1.5 text-[12.5px] text-[var(--text-secondary)]">
            {governanceRules.map((rule, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--data-emerald)] shrink-0 mt-0.5" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  // ============================================================================
  // 10. AUTOMATION & TRIGGERS
  // ============================================================================
  if (section === 'ai-automation') {
    const toggleTrigger = async (id: string, patch: Partial<AutomationTriggerConfig>) => {
      const next = {
        ...platformConfig,
        triggers: platformConfig.triggers.map((tr) => (tr.id === id ? { ...tr, ...patch } : tr)),
      };
      const res = await savePlatformConfig(next);
      if (res.ok) onFlash('Đã cập nhật Trigger tự động hóa');
    };

    const handleAddTrigger = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newTrigName.trim() || !newTrigCondition.trim()) return;
      const tr: AutomationTriggerConfig = {
        id: makeStewardId('trig'),
        name: newTrigName.trim(),
        triggerType: newTrigType,
        condition: newTrigCondition.trim(),
        actionSkillId: newTrigSkillId,
        requiresHumanApproval: true,
        enabled: true,
        lastRunUtc: null,
        lastOutcome: 'NEVER_RUN',
      };
      const res = await savePlatformConfig({
        ...platformConfig,
        triggers: [...platformConfig.triggers, tr],
      });
      if (res.ok) {
        setNewTrigName('');
        setNewTrigCondition('');
        onFlash('Đã lưu Trigger mới');
      }
    };

    return (
      <div data-testid="settings-panel-ai-automation" className="space-y-6">
        <div className="pb-4 border-b border-[var(--border-hairline)]">
          <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--accent-kicker)]">
            10 · AUTOMATION & TRIGGERS
          </div>
          <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
            Automation & Triggers
          </h4>
          <p className="text-[13px] text-[var(--text-secondary)] mt-1">
            Quản lý lịch chạy, sự kiện kích hoạt Skill và bắt buộc xác nhận người vận hành trước khi thực thi tác vụ nhạy cảm.
          </p>
        </div>

        <div className="space-y-2.5">
          {platformConfig.triggers.map((tr) => (
            <div
              key={tr.id}
              className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                    <span className="text-[13.5px] font-bold text-[var(--text-primary)]">{tr.name}</span>
                    <span className="font-mono-tech text-[10.5px] text-[var(--accent-kicker)] uppercase">
                      {tr.triggerType}
                    </span>
                  </div>
                  <div className="text-[12px] text-[var(--text-secondary)] mt-0.5">{tr.condition}</div>
                  <div className="font-mono-tech text-[11px] text-[var(--text-muted)] mt-0.5">
                    Skill: /{tr.actionSkillId} · Outcome: {tr.lastOutcome}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={tr.enabled}
                  onClick={() => void toggleTrigger(tr.id, { enabled: !tr.enabled })}
                  className={`h-8 px-3 rounded-[var(--ui-radius-xs)] font-mono-tech text-[11px] font-bold border shrink-0 cursor-pointer ${
                    tr.enabled
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                  }`}
                >
                  {tr.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-[12px]">
                <label className="inline-flex items-center gap-2 text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tr.requiresHumanApproval}
                    onChange={(e) => void toggleTrigger(tr.id, { requiresHumanApproval: e.target.checked })}
                    className="accent-[var(--accent-primary)]"
                  />
                  <span>Yêu cầu anh Ron duyệt trước khi thực thi</span>
                </label>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => void handleAddTrigger(e)}
          className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2.5"
        >
          <div className="text-[13px] font-bold text-[var(--text-primary)]">Thêm Trigger mới</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={newTrigName}
              onChange={(e) => setNewTrigName(e.target.value)}
              placeholder="Tên trigger..."
              className="h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newTrigType}
                onChange={(e) => setNewTrigType(e.target.value as AutomationTriggerConfig['triggerType'])}
                className="h-9 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)]"
              >
                <option value="manual">manual</option>
                <option value="event">event</option>
                <option value="schedule">schedule</option>
              </select>
              <select
                value={newTrigSkillId}
                onChange={(e) => setNewTrigSkillId(e.target.value)}
                className="h-9 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--text-primary)]"
              >
                {SAFE_STEWARD_SKILLS.map((sk) => (
                  <option key={sk.id} value={sk.id}>
                    {sk.slash}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <input
            type="text"
            value={newTrigCondition}
            onChange={(e) => setNewTrigCondition(e.target.value)}
            placeholder="Điều kiện kích hoạt (VD: Khi có hồ sơ T4 mới chờ duyệt)..."
            className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="h-8 px-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold cursor-pointer"
            >
              Thêm Trigger
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ============================================================================
  // 11. USAGE & COST (100% REAL SERVER-RECORDED TELEMETRY — ZERO FAKE NUMBERS)
  // ============================================================================
  if (section === 'ai-usage') {
    const totalReq = platformUsage.length;
    const successReq = platformUsage.filter((u) => u.status === 'SUCCESS').length;
    const failedReq = platformUsage.filter((u) => u.status === 'FAILED' || u.status === 'BLOCKED').length;
    const avgLatency =
      totalReq > 0
        ? Math.round(platformUsage.reduce((acc, u) => acc + u.latencyMs, 0) / totalReq)
        : null;

    const handleSaveBudget = async (e: React.FormEvent) => {
      e.preventDefault();
      const monthly = budgetMonthly.trim() ? Number(budgetMonthly.trim()) : null;
      const res = await savePlatformConfig({
        ...platformConfig,
        budget: {
          monthlyBudgetUsd: monthly !== null && Number.isFinite(monthly) && monthly >= 0 ? monthly : null,
          dailyRequestCap: Math.max(10, Number(budgetDailyCap) || 300),
          warnAtPercent: Math.max(10, Math.min(100, Number(budgetWarnPct) || 80)),
          blockPaidWhenExceeded: budgetBlockPaid,
        },
      });
      if (res.ok) onFlash('Đã lưu chính sách giới hạn Usage & Budget');
    };

    return (
      <div data-testid="settings-panel-ai-usage" className="space-y-6">
        <div className="pb-4 border-b border-[var(--border-hairline)] flex items-end justify-between gap-3">
          <div>
            <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--accent-kicker)]">
              11 · REAL USAGE & BUDGET GUARD
            </div>
            <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
              Usage & Cost
            </h4>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">
              Số liệu đo thực tế từ các lượt gọi AI qua server RON-SHO (tuyệt đối không giả lập token hay chi phí).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshPlatformConfig()}
            className="h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12px] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Làm mới</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <div className="text-[11px] text-[var(--text-muted)]">Lượt gọi thực tế</div>
            <div className="font-mono-tech text-[20px] font-bold text-[var(--text-primary)] tabular-nums mt-0.5">
              {totalReq}
            </div>
          </div>
          <div className="p-3 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <div className="text-[11px] text-[var(--text-muted)]">Thành công</div>
            <div className="font-mono-tech text-[20px] font-bold text-[var(--data-emerald)] tabular-nums mt-0.5">
              {successReq}
            </div>
          </div>
          <div className="p-3 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <div className="text-[11px] text-[var(--text-muted)]">Lỗi / Bị chặn</div>
            <div className="font-mono-tech text-[20px] font-bold text-[var(--data-coral)] tabular-nums mt-0.5">
              {failedReq}
            </div>
          </div>
          <div className="p-3 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <div className="text-[11px] text-[var(--text-muted)]">Độ trễ trung bình</div>
            <div className="font-mono-tech text-[20px] font-bold text-[var(--accent-kicker)] tabular-nums mt-0.5">
              {avgLatency !== null ? `${avgLatency}ms` : 'UNKNOWN'}
            </div>
          </div>
        </div>

        {/* Budget Guard Form */}
        <form
          onSubmit={(e) => void handleSaveBudget(e)}
          className="p-4 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3"
        >
          <div className="text-[13.5px] font-bold text-[var(--text-primary)] flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-[var(--accent-primary)]" />
            <span>Giới hạn Ngân sách & Hạn mức ngày</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-[11.5px] text-[var(--text-secondary)]">Ngân sách tháng (USD, trống = không đặt)</span>
              <input
                type="number"
                min={0}
                step={1}
                value={budgetMonthly}
                onChange={(e) => setBudgetMonthly(e.target.value)}
                placeholder="UNKNOWN / Unset"
                className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11.5px] text-[var(--text-secondary)]">Giới hạn lượt gọi / ngày</span>
              <input
                type="number"
                min={10}
                value={budgetDailyCap}
                onChange={(e) => setBudgetDailyCap(e.target.value)}
                className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11.5px] text-[var(--text-secondary)]">Cảnh báo tại (%)</span>
              <input
                type="number"
                min={10}
                max={100}
                value={budgetWarnPct}
                onChange={(e) => setBudgetWarnPct(e.target.value)}
                className="w-full h-9 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-[12px] text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={budgetBlockPaid}
                onChange={(e) => setBudgetBlockPaid(e.target.checked)}
                className="accent-[var(--accent-primary)]"
              />
              <span>Tự khóa gọi Paid Cloud khi vượt hạn mức</span>
            </label>
            <button
              type="submit"
              className="h-8 px-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold cursor-pointer"
            >
              Lưu hạn mức
            </button>
          </div>
        </form>

        {/* Real Ledger */}
        <div className="space-y-2">
          <div className="text-[13px] font-bold text-[var(--text-primary)]">
            Sổ ghi nhận thực thi thực tế (Requested → Selected → Executed)
          </div>
          {platformUsage.length === 0 ? (
            <div className="p-4 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-muted)]">
              Chưa có lượt gọi AI thực tế nào được ghi nhận trong phiên server này. Hãy gửi câu hỏi trong RON-SHO Assistant để kiểm chứng ghi nhận thật.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
              {platformUsage.slice(0, 20).map((u) => (
                <div
                  key={u.id}
                  className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px]"
                >
                  <div className="min-w-0">
                    <span className={`font-bold ${statusColorClass(u.status)}`}>{u.status}</span>{' '}
                    <span className="text-[var(--text-primary)]">{u.executedModel}</span>{' '}
                    <span className="text-[var(--text-muted)]">
                      (req: {u.requestedModel} · mode: {u.mode})
                    </span>
                  </div>
                  <div className="text-[var(--text-secondary)] tabular-nums">
                    {u.latencyMs}ms · {u.inputTokens ?? '?'}/{u.outputTokens ?? '?'} tok
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // 12. DIAGNOSTICS & ACTIVITY
  // ============================================================================
  return (
    <div data-testid="settings-panel-ai-diagnostics" className="space-y-6">
      <div className="pb-4 border-b border-[var(--border-hairline)] flex items-end justify-between gap-3">
        <div>
          <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--accent-kicker)]">
            12 · DIAGNOSTICS, PERSISTENCE & EVIDENCE
          </div>
          <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)] mt-0.5">
            Diagnostics & Activity
          </h4>
          <p className="text-[13px] text-[var(--text-secondary)] mt-1">
            Kiểm chứng đọc-lại cấu hình (Read-Back Persistence), sức khỏe kết nối và nhật ký hoạt động kèm bằng chứng Evidence.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshPlatformConfig().then(() => onFlash('Đã kiểm tra Read-Back từ server'))}
          className="h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[12px] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Kiểm tra Read-Back</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1">
          <div className="text-[11.5px] font-semibold text-[var(--text-muted)]">Persistence Read-Back</div>
          <div className="font-mono-tech text-[13px] font-bold text-[var(--data-emerald)] flex items-center gap-1.5">
            <Check className="w-4 h-4" />
            <span>{platformReadBackVerified ? 'VERIFIED (.ronsho-ai-platform-config.json)' : 'UNVERIFIED'}</span>
          </div>
          <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
            Updated: {platformConfig.updatedAtUtc}
          </div>
        </div>

        <div className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1">
          <div className="text-[11.5px] font-semibold text-[var(--text-muted)]">Self-Health & Bridge</div>
          <div className="font-mono-tech text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
            {diagnosticReport.sick_count > 0 ? (
              <AlertTriangle className="w-4 h-4 text-[var(--data-coral)]" />
            ) : (
              <Activity className="w-4 h-4 text-[var(--data-emerald)]" />
            )}
            <span>
              {diagnosticReport.healthy_count}/{diagnosticReport.button_probes.length + diagnosticReport.workflow_pipelines.length} HEALTHY · {connectionBadge}
            </span>
          </div>
          <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
            Providers: {platformConfig.providers.length} · Models: {platformConfig.models.length}
          </div>
        </div>
      </div>

      {/* Activity & Evidence Log */}
      <div className="space-y-2">
        <div className="text-[13px] font-bold text-[var(--text-primary)]">
          Nhật ký hoạt động AI Platform ({platformActivity.length})
        </div>
        {platformActivity.length === 0 ? (
          <div className="p-4 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-muted)]">
            Chưa có sự kiện cấu hình hoặc kiểm thử kết nối nào trong phiên hiện tại.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[320px] overflow-y-auto">
            {platformActivity.map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px]">
                  <span className="text-[var(--accent-kicker)] font-bold">
                    [{ev.category}] {ev.action}
                  </span>
                  <span className={`font-bold ${statusColorClass(ev.outcome)}`}>{ev.outcome}</span>
                </div>
                <div className="text-[12.5px] text-[var(--text-primary)]">{ev.detail}</div>
                <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-2">
                  <span>Target: {ev.target}</span>
                  <span>Evidence: {ev.evidenceRef}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

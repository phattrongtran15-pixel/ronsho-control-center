import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useControlCenter, getModuleMeta } from './ControlCenterContext';
import { useAiosAdapter } from './AiosAdapterContext';
import { useA2AProtocol } from './A2AProtocolContext';
import { resolveInspectorDetail } from '../data/adapter';
import {
  appendBlocksToNote,
  buildCapabilityMatrix,
  buildStewardSystemDossier,
  createDefaultAssistantConfig,
  createDefaultStewardMemories,
  createInitialAiNotes,
  createNewBlankNote,
  createNewConversation,
  makeStewardId,
  parseMarkdownToNoteBlocks,
  undoBlocksFromNote,
  type AiNoteDocument,
  type AssistantInteractionMode,
  type CapabilityMatrixItem,
  type DiscoveredServerCapabilities,
  type NoteBlock,
  type StewardArtifactLink,
  type StewardAssistantConfig,
  type StewardChatMessage,
  type StewardCheckpoint,
  type StewardContextPin,
  type StewardConversation,
  type StewardDockMode,
  type StewardExecutionReceipt,
  type StewardMemoryCategory,
  type StewardMemoryItem,
} from '../data/stewardWorkspace';
import {
  buildModeRegistryPromptBlock,
  createDefaultModeStudioConfig,
  loadModeStudioConfig,
  saveModeStudioConfig,
  type ModeStudioConfig,
} from '../utils/modeRegistry';
import {
  parseAiModeDirective,
  resolveModeByDemand,
  type ResolvedAssistantMode,
} from '../utils/demandModeRouter';
import type {
  ProactiveAuditFinding,
  ProactiveAuditReport,
} from '../components/steward/proactiveAuditTypes';
import {
  createDefaultAiPlatformConfig,
  resolveModelRoute,
  type AgentProfileConfig,
  type AiModelRecord,
  type AiPlatformActivityEntry,
  type AiPlatformConfigState,
  type AiProviderRecord,
  type AiUsageRecord,
  type ModelRoutingPolicy,
  type ModelSelectionProfile,
} from '../data/aiPlatform';

const STORAGE_KEYS = {
  conversations: 'ronsho_steward_conversations_v1',
  memories: 'ronsho_steward_memories_v1',
  notes: 'ronsho_steward_notes_v1',
  activeConv: 'ronsho_steward_active_conv_v1',
  activeNote: 'ronsho_steward_active_note_v1',
  checkpoints: 'ronsho_steward_checkpoints_v1',
  assistantConfig: 'ronsho_steward_config_v1',
  sidebarWidth: 'ronsho_steward_sidebar_w_v1',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export type SafeSkillId =
  | 'proactive-audit'
  | 'audit-health'
  | 'probe-bridge'
  | 'dispatch-a2a'
  | 'validate-agent-card'
  | 'verify-expected'
  | 'save-checkpoint';

export interface SafeSkillSpec {
  id: SafeSkillId;
  slash: string;
  label: string;
  description: string;
  authorityLevel: 'T1_READ' | 'T2_SAFE_EXEC';
  targetSystem: string;
}

export const SAFE_STEWARD_SKILLS: SafeSkillSpec[] = [
  {
    id: 'proactive-audit',
    slash: '/audit-ui',
    label: 'Tự kiểm thử trình duyệt & DB (3 Miền)',
    description: 'Chạy Playwright thật (Desktop + iPhone 14/15 PM + S21 Ultra) + đối soát AIOS.db',
    authorityLevel: 'T1_READ',
    targetSystem: 'Wave 5 Proactive Auditor',
  },
  {
    id: 'audit-health',
    slash: '/audit-health',
    label: 'Kiểm định 5-Trụ & Nút bấm',
    description: 'Chạy Self-Health toàn bộ UI Contracts & phát hiện nút SICK/DEGRADED',
    authorityLevel: 'T1_READ',
    targetSystem: 'M16 Self-Health Engine',
  },
  {
    id: 'probe-bridge',
    slash: '/probe-bridge',
    label: 'Đo kết nối Bridge AIOS.db',
    description: 'Kiểm tra độ trễ & chế độ WAL của RON-SHO Bridge :8001',
    authorityLevel: 'T1_READ',
    targetSystem: 'AIOS.db Bridge Gateway',
  },
  {
    id: 'dispatch-a2a',
    slash: '/dispatch-a2a',
    label: 'Điều phối nhiệm vụ A2A',
    description: 'Chuyển giao lệnh tới Orchestrator Actor & sinh Work ID / Run ID',
    authorityLevel: 'T2_SAFE_EXEC',
    targetSystem: 'A2A Execution Router',
  },
  {
    id: 'validate-agent-card',
    slash: '/validate-card',
    label: 'Kiểm định Agent Card A2A',
    description: 'Xác thực chữ ký & schema của Actor đầu tiên trong Agent Registry',
    authorityLevel: 'T1_READ',
    targetSystem: 'M12 A2A Inspector',
  },
  {
    id: 'verify-expected',
    slash: '/verify-expected',
    label: 'Đối chiếu Expected / Actual',
    description: 'Kiểm tra lệch SHA Core Blocks, lỗ hổng P0 và đối tượng đang chọn',
    authorityLevel: 'T1_READ',
    targetSystem: 'TruthGuard Evidence Gate',
  },
  {
    id: 'save-checkpoint',
    slash: '/checkpoint',
    label: 'Lưu Checkpoint phiên',
    description: 'Đóng gói ngữ cảnh hiện tại + Context Basket để tiếp tục sau',
    authorityLevel: 'T1_READ',
    targetSystem: 'Steward Continuity Store',
  },
];

export interface LastModelExecutionMeta {
  requestedModel: string;
  selectedModel: string;
  executedModel: string;
  providerId: string;
  providerName: string;
  routingReason: string;
  latencyMs: number;
  timestampUtc: string;
}

interface StewardContextValue {
  // Conversations & Chat
  conversations: StewardConversation[];
  activeConversationId: string;
  activeConversation: StewardConversation;
  interactionMode: AssistantInteractionMode;
  setInteractionMode: (mode: AssistantInteractionMode) => void;
  lastResolvedMode: ResolvedAssistantMode;
  lastModeRouteReason: string;
  modeStudioConfig: ModeStudioConfig;
  updateModeStudioConfig: (next: ModeStudioConfig) => void;
  resetModeStudioConfig: () => void;
  proactiveAuditReport: ProactiveAuditReport | null;
  isAuditingProactive: boolean;
  runProactiveAudit: (includePlaywright?: boolean) => Promise<ProactiveAuditReport | null>;
  remediateAuditFinding: (finding: ProactiveAuditFinding) => Promise<string>;
  rerunWithMode: (conversationId: string, assistantMessageId: string, mode: AssistantInteractionMode) => Promise<void>;
  activeAgentId: string;
  setActiveAgentId: (id: string) => void;
  isSending: boolean;
  lastError: string | null;
  clearError: () => void;

  // Dock & Resizable Panel
  dockMode: StewardDockMode;
  sidebarWidth: number;
  setSidebarWidth: (w: number) => void;
  setDockMode: (mode: StewardDockMode) => void;
  openCompanion: (preferredMode?: 'floating' | 'sidebar') => void;
  closeCompanion: () => void;

  // Conversation actions
  createConversation: (title?: string) => StewardConversation;
  selectConversation: (id: string) => void;
  toggleArchiveConversation: (id: string) => void;
  togglePinConversation: (id: string) => void;
  deleteConversation: (id: string) => void;
  sendMessage: (
    text: string,
    options?: {
      openInConversationId?: string;
      modeOverride?: AssistantInteractionMode;
      extraContextRefs?: string[];
      temperature?: number;
    }
  ) => Promise<void>;
  regenerateMessage: (conversationId: string, assistantMessageId: string) => Promise<void>;
  openWithPrompt: (
    prompt: string,
    mode?: 'floating' | 'sidebar' | 'fullscreen',
    interactionModeOverride?: AssistantInteractionMode
  ) => Promise<void>;

  // Context Basket & Checkpoints & Receipts
  contextBasket: StewardContextPin[];
  pinContext: (pin: Omit<StewardContextPin, 'id'>) => void;
  unpinContext: (id: string) => void;
  clearContextBasket: () => void;
  checkpoints: StewardCheckpoint[];
  saveCheckpoint: (customTitle?: string) => StewardCheckpoint;
  resumeCheckpoint: (checkpointId: string) => void;
  deleteCheckpoint: (checkpointId: string) => void;
  executionReceipts: StewardExecutionReceipt[];
  executeSafeSkill: (skillId: SafeSkillId, detailArg?: string) => Promise<StewardExecutionReceipt>;

  // Memory & Assistant Config
  memories: StewardMemoryItem[];
  addMemory: (category: StewardMemoryCategory, title: string, content: string, pinned?: boolean) => void;
  deleteMemory: (id: string) => void;
  togglePinMemory: (id: string) => void;
  assistantConfig: StewardAssistantConfig;
  updateAssistantConfig: (patch: Partial<StewardAssistantConfig>) => void;

  // Notes & Canvas
  notes: AiNoteDocument[];
  activeNoteId: string;
  activeNote: AiNoteDocument | null;
  selectNote: (id: string) => void;
  createNote: (title?: string) => AiNoteDocument;
  updateNote: (noteId: string, updater: (prev: AiNoteDocument) => AiNoteDocument) => void;
  deleteNote: (noteId: string) => void;
  pasteMessageToNote: (
    conversationId: string,
    messageId: string,
    targetNoteId?: string
  ) => StewardArtifactLink | null;
  createNoteFromMessage: (
    conversationId: string,
    messageId: string,
    customTitle?: string
  ) => StewardArtifactLink | null;
  undoArtifactLink: (conversationId: string, messageId: string) => void;
  insertCanvasToNote: (noteId: string, dataUrl: string, caption: string) => void;

  // CLI session (memory only)
  cliToken: string | null;
  setCliToken: (token: string | null) => void;

  // Server Capabilities & 30-Capability Matrix
  discoveredCapabilities: DiscoveredServerCapabilities | null;
  refreshCapabilities: () => Promise<void>;
  capabilityMatrix: CapabilityMatrixItem[];

  // AI Platform (Providers, Models, Routing, Agents, Telemetry, Persistence)
  platformConfig: AiPlatformConfigState;
  platformReadBackVerified: boolean;
  platformUsage: AiUsageRecord[];
  platformActivity: AiPlatformActivityEntry[];
  platformSaving: boolean;
  platformError: string | null;
  selectedModelProfile: ModelSelectionProfile;
  manualModelId: string | null;
  setModelSelection: (profile: ModelSelectionProfile, manualModelId?: string | null) => void;
  lastExecutionMeta: LastModelExecutionMeta | null;
  refreshPlatformConfig: () => Promise<void>;
  savePlatformConfig: (next: AiPlatformConfigState) => Promise<{ ok: boolean; error?: string }>;
  testProviderConnection: (providerId: string) => Promise<{ ok: boolean; status: string; detail: string; latencyMs?: number }>;
  discoverProviderModels: (providerId: string) => Promise<{ ok: boolean; note?: string; error?: string }>;
  updateRoutingPolicy: (patch: Partial<ModelRoutingPolicy>) => Promise<{ ok: boolean; error?: string }>;
  updateAgentProfile: (agentId: string, patch: Partial<AgentProfileConfig>) => Promise<{ ok: boolean; error?: string }>;
  upsertProvider: (provider: AiProviderRecord) => Promise<{ ok: boolean; error?: string }>;
  removeProvider: (providerId: string) => Promise<{ ok: boolean; error?: string }>;
  upsertModel: (model: AiModelRecord) => Promise<{ ok: boolean; error?: string }>;
  removeModel: (modelId: string, providerId: string) => Promise<{ ok: boolean; error?: string }>;
}

const StewardContext = createContext<StewardContextValue | null>(null);

export const StewardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { snapshot, activeModule, selection, navigate } = useControlCenter();
  const {
    diagnosticReport,
    connectionBadge,
    config: bridgeConfig,
    runFullSelfCheck,
    testConnection,
  } = useAiosAdapter();
  const {
    dataset: a2aDataset,
    connectionState: a2aConnectionState,
    runOrchestratorCommand,
    validateAgentCard,
  } = useA2AProtocol();

  const [conversations, setConversations] = useState<StewardConversation[]>(() => {
    const saved = loadJson<StewardConversation[]>(STORAGE_KEYS.conversations, []);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    return [createNewConversation('RON-SHO Workspace Agent')];
  });
  const [activeConversationId, setActiveConversationId] = useState<string>(() =>
    loadJson<string>(STORAGE_KEYS.activeConv, '')
  );
  const [modeStudioConfig, setModeStudioConfig] = useState<ModeStudioConfig>(() => loadModeStudioConfig());
  const [interactionMode, setInteractionMode] = useState<AssistantInteractionMode>(() => loadModeStudioConfig().defaultMode || 'AUTO');
  const [lastResolvedMode, setLastResolvedMode] = useState<ResolvedAssistantMode>('ASK');
  const [lastModeRouteReason, setLastModeRouteReason] = useState<string>('AUTO sẵn sàng định tuyến theo Demand');
  const [proactiveAuditReport, setProactiveAuditReport] = useState<ProactiveAuditReport | null>(null);
  const [isAuditingProactive, setIsAuditingProactive] = useState<boolean>(false);
  const [activeAgentId, setActiveAgentId] = useState<string>('agent-ronsho-steward');

  const [memories, setMemories] = useState<StewardMemoryItem[]>(() => {
    const saved = loadJson<StewardMemoryItem[]>(STORAGE_KEYS.memories, []);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    return createDefaultStewardMemories();
  });

  const [notes, setNotes] = useState<AiNoteDocument[]>(() => {
    const saved = loadJson<AiNoteDocument[]>(STORAGE_KEYS.notes, []);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    return createInitialAiNotes();
  });
  const [activeNoteId, setActiveNoteId] = useState<string>(() =>
    loadJson<string>(STORAGE_KEYS.activeNote, '')
  );

  const [checkpoints, setCheckpoints] = useState<StewardCheckpoint[]>(() =>
    loadJson<StewardCheckpoint[]>(STORAGE_KEYS.checkpoints, [])
  );
  const [assistantConfig, setAssistantConfig] = useState<StewardAssistantConfig>(() => ({
    ...createDefaultAssistantConfig(),
    ...loadJson<Partial<StewardAssistantConfig>>(STORAGE_KEYS.assistantConfig, {}),
  }));
  const [sidebarWidth, setSidebarWidthState] = useState<number>(() => {
    const saved = loadJson<number>(STORAGE_KEYS.sidebarWidth, 400);
    return Math.max(340, Math.min(580, Number(saved) || 400));
  });

  const [contextBasket, setContextBasket] = useState<StewardContextPin[]>([]);
  const [executionReceipts, setExecutionReceipts] = useState<StewardExecutionReceipt[]>([]);
  const [dockMode, setDockModeState] = useState<StewardDockMode>('closed');
  const [isSending, setIsSending] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [cliToken, setCliToken] = useState<string | null>(null);

  const [discoveredCapabilities, setDiscoveredCapabilities] =
    useState<DiscoveredServerCapabilities | null>(null);

  // Server-persisted AI Platform state
  const [platformConfig, setPlatformConfig] = useState<AiPlatformConfigState>(() =>
    createDefaultAiPlatformConfig()
  );
  const [platformReadBackVerified, setPlatformReadBackVerified] = useState(false);
  const [platformUsage, setPlatformUsage] = useState<AiUsageRecord[]>([]);
  const [platformActivity, setPlatformActivity] = useState<AiPlatformActivityEntry[]>([]);
  const [platformSaving, setPlatformSaving] = useState(false);
  const [platformError, setPlatformError] = useState<string | null>(null);
  const [selectedModelProfile, setSelectedModelProfile] = useState<ModelSelectionProfile>('auto');
  const [manualModelId, setManualModelId] = useState<string | null>(null);
  const [lastExecutionMeta, setLastExecutionMeta] = useState<LastModelExecutionMeta | null>(null);

  const activeConversation = useMemo(() => {
    const found = conversations.find((c) => c.id === activeConversationId);
    return found ?? conversations[0] ?? createNewConversation('RON-SHO Workspace Agent');
  }, [activeConversationId, conversations]);

  const activeNote = useMemo(() => {
    if (notes.length === 0) return null;
    return notes.find((n) => n.id === activeNoteId) ?? notes[0];
  }, [activeNoteId, notes]);

  const selectedEntityDetail = useMemo(
    () => resolveInspectorDetail(snapshot, selection),
    [selection, snapshot]
  );

  // Local persistence for workspace items (NEVER secrets/CLI tokens)
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(conversations.slice(0, 40)));
      window.localStorage.setItem(STORAGE_KEYS.activeConv, JSON.stringify(activeConversation.id));
    } catch {
      // ignore
    }
  }, [conversations, activeConversation.id]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.memories, JSON.stringify(memories.slice(0, 60)));
    } catch {
      // ignore
    }
  }, [memories]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes.slice(0, 40)));
      if (activeNote) window.localStorage.setItem(STORAGE_KEYS.activeNote, JSON.stringify(activeNote.id));
    } catch {
      // ignore
    }
  }, [notes, activeNote]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.checkpoints, JSON.stringify(checkpoints.slice(0, 30)));
    } catch {
      // ignore
    }
  }, [checkpoints]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.assistantConfig, JSON.stringify(assistantConfig));
    } catch {
      // ignore
    }
  }, [assistantConfig]);

  const setSidebarWidth = useCallback((w: number) => {
    const clamped = Math.max(340, Math.min(580, Math.round(w)));
    setSidebarWidthState(clamped);
    try {
      window.localStorage.setItem(STORAGE_KEYS.sidebarWidth, JSON.stringify(clamped));
    } catch {
      // ignore
    }
  }, []);

  // Keyboard shortcut: Alt+A toggles Global Assistant Panel (ignores editable text targets)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'a') {
        const t = e.target as { tagName?: string; isContentEditable?: boolean } | null;
        const tag = (t?.tagName || '').toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(t?.isContentEditable)) {
          return;
        }
        e.preventDefault();
        setDockModeState((prev) => (prev === 'closed' ? 'sidebar' : 'closed'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Discover live server capabilities & load persisted AI Platform config on mount
  const refreshCapabilities = useCallback(async () => {
    try {
      const res = await fetch('/api/ai/steward/capabilities');
      if (res.ok) {
        const data = (await res.json()) as DiscoveredServerCapabilities;
        setDiscoveredCapabilities(data);
      }
    } catch {
      // keep previous state
    }
  }, []);

  const refreshPlatformConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/ai/platform/config');
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok: boolean;
        readBackVerified?: boolean;
        config?: AiPlatformConfigState;
        usage?: AiUsageRecord[];
        activity?: AiPlatformActivityEntry[];
      };
      if (data.ok && data.config) {
        setPlatformConfig(data.config);
        setPlatformReadBackVerified(Boolean(data.readBackVerified));
        setSelectedModelProfile(data.config.routing.selectionProfile);
        if (Array.isArray(data.usage)) setPlatformUsage(data.usage);
        if (Array.isArray(data.activity)) setPlatformActivity(data.activity);
      }
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    void refreshCapabilities();
    void refreshPlatformConfig();
  }, [refreshCapabilities, refreshPlatformConfig]);

  const savePlatformConfig = useCallback(async (next: AiPlatformConfigState) => {
    setPlatformSaving(true);
    setPlatformError(null);
    try {
      const res = await fetch('/api/ai/platform/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: next }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        readBackVerified?: boolean;
        config?: AiPlatformConfigState;
        activity?: AiPlatformActivityEntry[];
      };
      if (!res.ok || !data.ok || !data.config) {
        const errMsg = data.error || `HTTP ${res.status}`;
        setPlatformError(errMsg);
        return { ok: false, error: errMsg };
      }
      setPlatformConfig(data.config);
      setPlatformReadBackVerified(Boolean(data.readBackVerified));
      if (Array.isArray(data.activity)) setPlatformActivity(data.activity);
      return { ok: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setPlatformError(errMsg);
      return { ok: false, error: errMsg };
    } finally {
      setPlatformSaving(false);
    }
  }, []);

  const testProviderConnection = useCallback(async (providerId: string) => {
    try {
      const res = await fetch(`/api/ai/platform/providers/${encodeURIComponent(providerId)}/test`, {
        method: 'POST',
      });
      const data = (await res.json()) as {
        ok?: boolean;
        status?: string;
        detail?: string;
        latencyMs?: number;
        error?: string;
        config?: AiPlatformConfigState;
        activity?: AiPlatformActivityEntry[];
      };
      if (data.config) setPlatformConfig(data.config);
      if (Array.isArray(data.activity)) setPlatformActivity(data.activity);
      return {
        ok: Boolean(data.ok),
        status: data.status || 'ERROR',
        detail: data.detail || data.error || 'Không rõ phản hồi',
        latencyMs: data.latencyMs,
      };
    } catch (err) {
      return { ok: false, status: 'ERROR', detail: err instanceof Error ? err.message : String(err) };
    }
  }, []);

  const discoverProviderModels = useCallback(async (providerId: string) => {
    try {
      const res = await fetch(`/api/ai/platform/providers/${encodeURIComponent(providerId)}/discover`, {
        method: 'POST',
      });
      const data = (await res.json()) as {
        ok?: boolean;
        note?: string;
        error?: string;
        config?: AiPlatformConfigState;
        activity?: AiPlatformActivityEntry[];
      };
      if (data.config) setPlatformConfig(data.config);
      if (Array.isArray(data.activity)) setPlatformActivity(data.activity);
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || `HTTP ${res.status}` };
      }
      return { ok: true, note: data.note };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }, []);

  const updateRoutingPolicy = useCallback(
    async (patch: Partial<ModelRoutingPolicy>) => {
      const next: AiPlatformConfigState = {
        ...platformConfig,
        routing: { ...platformConfig.routing, ...patch },
      };
      return savePlatformConfig(next);
    },
    [platformConfig, savePlatformConfig]
  );

  const updateAgentProfile = useCallback(
    async (agentId: string, patch: Partial<AgentProfileConfig>) => {
      const next: AiPlatformConfigState = {
        ...platformConfig,
        agents: platformConfig.agents.map((a) => (a.id === agentId ? { ...a, ...patch } : a)),
      };
      return savePlatformConfig(next);
    },
    [platformConfig, savePlatformConfig]
  );

  const upsertProvider = useCallback(
    async (provider: AiProviderRecord) => {
      const exists = platformConfig.providers.some((p) => p.id === provider.id);
      const next: AiPlatformConfigState = {
        ...platformConfig,
        providers: exists
          ? platformConfig.providers.map((p) => (p.id === provider.id ? provider : p))
          : [...platformConfig.providers, provider],
      };
      return savePlatformConfig(next);
    },
    [platformConfig, savePlatformConfig]
  );

  const removeProvider = useCallback(
    async (providerId: string) => {
      const next: AiPlatformConfigState = {
        ...platformConfig,
        providers: platformConfig.providers.filter((p) => p.id !== providerId),
        models: platformConfig.models.filter((m) => m.providerId !== providerId),
      };
      return savePlatformConfig(next);
    },
    [platformConfig, savePlatformConfig]
  );

  const upsertModel = useCallback(
    async (model: AiModelRecord) => {
      const exists = platformConfig.models.some(
        (m) => m.id === model.id && m.providerId === model.providerId
      );
      const next: AiPlatformConfigState = {
        ...platformConfig,
        models: exists
          ? platformConfig.models.map((m) =>
              m.id === model.id && m.providerId === model.providerId ? model : m
            )
          : [...platformConfig.models, model],
      };
      return savePlatformConfig(next);
    },
    [platformConfig, savePlatformConfig]
  );

  const removeModel = useCallback(
    async (modelId: string, providerId: string) => {
      const next: AiPlatformConfigState = {
        ...platformConfig,
        models: platformConfig.models.filter(
          (m) => !(m.id === modelId && m.providerId === providerId)
        ),
      };
      return savePlatformConfig(next);
    },
    [platformConfig, savePlatformConfig]
  );

  const setModelSelection = useCallback(
    (profile: ModelSelectionProfile, modelId?: string | null) => {
      setSelectedModelProfile(profile);
      setManualModelId(profile === 'manual' ? (modelId ?? null) : null);
      void updateRoutingPolicy({
        selectionProfile: profile,
        ...(profile === 'manual' && modelId ? { globalDefaultModelId: modelId } : {}),
      });
    },
    [updateRoutingPolicy]
  );

  const currentModuleMeta = useMemo(() => getModuleMeta(activeModule), [activeModule]);

  const systemDossier = useMemo(
    () =>
      buildStewardSystemDossier({
        activeModule,
        activeModuleTitle: currentModuleMeta.label,
        snapshot,
        diagnosticReport,
        memories,
        notes,
        activeNoteId: activeModule === 'M18_AI_NOTES' ? activeNote?.id : null,
        selectedEntityLabel: selectedEntityDetail
          ? `${selectedEntityDetail.entityType} · ${selectedEntityDetail.id} (${selectedEntityDetail.title})`
          : null,
        contextBasket,
        assistantConfig,
      }),
    [
      activeModule,
      currentModuleMeta.label,
      snapshot,
      diagnosticReport,
      memories,
      notes,
      activeNote?.id,
      selectedEntityDetail,
      contextBasket,
      assistantConfig,
    ]
  );

  const capabilityMatrix = useMemo<CapabilityMatrixItem[]>(() => {
    const cliGateway = discoveredCapabilities?.gateways.find((g) => g.id === 'steward_cli');
    return buildCapabilityMatrix({
      aiProviderStatus: discoveredCapabilities?.provider.status ?? 'UNKNOWN',
      bridgeLive: connectionBadge === 'LIVE_AIOS_DB',
      bridgeMode: bridgeConfig.mode,
      a2aLive: a2aConnectionState === 'LIVE_CONNECTED',
      cliReady: cliGateway?.status === 'LIVE',
      hasDiagnosticReport: diagnosticReport.button_probes.length > 0,
    });
  }, [
    a2aConnectionState,
    bridgeConfig.mode,
    connectionBadge,
    diagnosticReport.button_probes.length,
    discoveredCapabilities,
  ]);

  const updateModeStudioConfig = useCallback((next: ModeStudioConfig) => {
    setModeStudioConfig(next);
    saveModeStudioConfig(next);
  }, []);

  const resetModeStudioConfig = useCallback(() => {
    const fresh = createDefaultModeStudioConfig();
    setModeStudioConfig(fresh);
    saveModeStudioConfig(fresh);
    setInteractionMode(fresh.defaultMode);
  }, []);

  const runProactiveAudit = useCallback(
    async (includePlaywright = true): Promise<ProactiveAuditReport | null> => {
      setIsAuditingProactive(true);
      try {
        const res = await fetch(
          includePlaywright ? '/api/system/proactive-audit/run' : '/api/system/proactive-audit',
          includePlaywright
            ? {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ scope: 'full', moduleId: activeModule, includePlaywright: true }),
              }
            : { cache: 'no-store' }
        );
        if (!res.ok) return null;
        const data = (await res.json()) as ProactiveAuditReport;
        if (data?.schema === 'RONSHO_PROACTIVE_AUDIT_V1') {
          setProactiveAuditReport(data);
          return data;
        }
        return null;
      } catch {
        return null;
      } finally {
        setIsAuditingProactive(false);
      }
    },
    [activeModule]
  );

  const remediateAuditFinding = useCallback(
    async (finding: ProactiveAuditFinding): Promise<string> => {
      try {
        const res = await fetch('/api/system/proactive-audit/remediate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ actionId: finding.remediation.actionId, findingId: finding.id }),
        });
        const data = (await res.json()) as { summaryVi?: string; report?: ProactiveAuditReport; builderPrompt?: string };
        if (data.report?.schema === 'RONSHO_PROACTIVE_AUDIT_V1') setProactiveAuditReport(data.report);
        if (data.builderPrompt && navigator.clipboard) {
          void navigator.clipboard.writeText(data.builderPrompt);
        }
        return data.summaryVi || 'Đã xử lý xong.';
      } catch {
        return 'Không kết nối được tuyến xử lý tự động.';
      }
    },
    []
  );

  useEffect(() => {
    void runProactiveAudit(false);
    const timer = window.setInterval(() => {
      void runProactiveAudit(false);
    }, 180000);
    return () => window.clearInterval(timer);
  }, [runProactiveAudit]);

  // Background mirror sync for CLI
  const syncTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      const sickItems = diagnosticReport.button_probes
        .filter((i) => i.health === 'SICK' || i.health === 'DEGRADED' || i.health === 'UNKNOWN')
        .map((i) => ({
          id: i.action_id,
          label: i.button_label,
          moduleId: i.screen_location,
          failedPillar: `${i.method} ${i.endpoint}`,
          reason: i.detail_vi,
        }));
      const unknownCount = diagnosticReport.button_probes.filter((i) => i.health === 'UNKNOWN').length;

      void fetch('/api/ai/steward/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activeModule,
          dataMode: snapshot.meta.dataMode,
          systemDossier,
          healthSummary: {
            totalControls:
              diagnosticReport.button_probes.length + diagnosticReport.workflow_pipelines.length,
            healthy: diagnosticReport.healthy_count,
            degraded: diagnosticReport.degraded_count,
            sick: diagnosticReport.sick_count,
            unknown: unknownCount,
            sickItems,
          },
          memories: memories.map((m) => ({
            id: m.id,
            category: m.category,
            title: m.title,
            content: m.content,
            pinned: m.pinned,
          })),
          notes: notes.map((n) => ({
            id: n.id,
            title: n.title,
            blockCount: n.blocks.length,
            updatedAt: n.updatedAt,
          })),
        }),
      }).catch(() => {});
    }, 400);

    return () => {
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    };
  }, [activeModule, diagnosticReport, memories, notes, snapshot.meta.dataMode, systemDossier]);

  const setDockMode = useCallback(
    (mode: StewardDockMode) => {
      if (mode === 'fullscreen') {
        setDockModeState('closed');
        navigate('M17_AI_STEWARD');
        return;
      }
      setDockModeState(mode);
    },
    [navigate]
  );

  const openCompanion = useCallback((preferredMode: 'floating' | 'sidebar' = 'sidebar') => {
    setDockModeState(preferredMode);
  }, []);

  const closeCompanion = useCallback(() => setDockModeState('closed'), []);

  const createConversation = useCallback((title?: string) => {
    const conv = createNewConversation(title || 'Cuộc trò chuyện mới');
    setConversations((prev) => [conv, ...prev]);
    setActiveConversationId(conv.id);
    setLastError(null);
    return conv;
  }, []);

  const selectConversation = useCallback((id: string) => {
    setActiveConversationId(id);
    setLastError(null);
  }, []);

  const toggleArchiveConversation = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, archived: !c.archived, updatedAt: new Date().toISOString() } : c))
    );
  }, []);

  const togglePinConversation = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
    );
  }, []);

  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (next.length === 0) {
          const fresh = createNewConversation('RON-SHO Workspace Agent');
          setActiveConversationId(fresh.id);
          return [fresh];
        }
        if (id === activeConversationId) setActiveConversationId(next[0].id);
        return next;
      });
    },
    [activeConversationId]
  );

  const pinContext = useCallback((pin: Omit<StewardContextPin, 'id'>) => {
    setContextBasket((prev) => {
      if (prev.some((p) => p.kind === pin.kind && p.refId === pin.refId)) return prev;
      return [{ ...pin, id: makeStewardId('pin') }, ...prev].slice(0, 10);
    });
  }, []);

  const unpinContext = useCallback((id: string) => {
    setContextBasket((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const clearContextBasket = useCallback(() => setContextBasket([]), []);

  const saveCheckpoint = useCallback(
    (customTitle?: string): StewardCheckpoint => {
      const nowIso = new Date().toISOString();
      const lastMsg = activeConversation.messages[activeConversation.messages.length - 1];
      const cp: StewardCheckpoint = {
        id: makeStewardId('cp'),
        title: customTitle?.trim() || `${activeConversation.title} · ${currentModuleMeta.domainId}`,
        conversationId: activeConversation.id,
        activeModule,
        interactionMode,
        summary: lastMsg
          ? lastMsg.content.slice(0, 140)
          : `Trang ${currentModuleMeta.label} (${contextBasket.length} mục Context Basket)`,
        pinnedContexts: [...contextBasket],
        createdAt: nowIso,
      };
      setCheckpoints((prev) => [cp, ...prev].slice(0, 30));
      return cp;
    },
    [activeConversation, activeModule, contextBasket, currentModuleMeta, interactionMode]
  );

  const resumeCheckpoint = useCallback(
    (checkpointId: string) => {
      const cp = checkpoints.find((c) => c.id === checkpointId);
      if (!cp) return;
      setActiveConversationId(cp.conversationId);
      setInteractionMode(cp.interactionMode);
      setContextBasket(cp.pinnedContexts);
      navigate(cp.activeModule);
    },
    [checkpoints, navigate]
  );

  const deleteCheckpoint = useCallback((checkpointId: string) => {
    setCheckpoints((prev) => prev.filter((c) => c.id !== checkpointId));
  }, []);

  const buildCurrentSources = useCallback((): Array<{
    label: string;
    ref: string;
    truthState: 'LIVE' | 'DEMO' | 'UNKNOWN';
  }> => {
    const truthState: 'LIVE' | 'DEMO' | 'UNKNOWN' =
      connectionBadge === 'LIVE_AIOS_DB'
        ? 'LIVE'
        : connectionBadge === 'UNKNOWN_OFFLINE'
          ? 'UNKNOWN'
          : 'DEMO';
    const items: Array<{ label: string; ref: string; truthState: 'LIVE' | 'DEMO' | 'UNKNOWN' }> = [
      {
        label: `Trang ${currentModuleMeta.label}`,
        ref: `${currentModuleMeta.domainId} · ${activeModule}`,
        truthState,
      },
      {
        label:
          (diagnosticReport.real_sample_count ?? 0) > 0
            ? `Self-Health (${diagnosticReport.healthy_count}/${diagnosticReport.real_sample_count} khỏe thật)`
            : `Self-Health (${diagnosticReport.overall_state} · ${diagnosticReport.mock_simulated_count} mock)`,
        ref: `M16 · ${diagnosticReport.checked_at_utc.slice(11, 19)}Z`,
        truthState: (diagnosticReport.real_sample_count ?? 0) > 0 ? truthState : 'UNKNOWN',
      },
    ];
    if (selectedEntityDetail) {
      items.push({
        label: `${selectedEntityDetail.entityType}: ${selectedEntityDetail.title}`,
        ref: selectedEntityDetail.id,
        truthState,
      });
    }
    for (const pin of contextBasket.slice(0, 4)) {
      items.push({ label: `@${pin.kind} ${pin.label}`, ref: pin.refId, truthState: pin.sourceState });
    }
    return items;
  }, [activeModule, connectionBadge, contextBasket, currentModuleMeta, diagnosticReport, selectedEntityDetail]);

  const executeSafeSkill = useCallback(
    async (skillId: SafeSkillId, detailArg?: string): Promise<StewardExecutionReceipt> => {
      const nowIso = new Date().toISOString();
      const dataSource: 'LIVE' | 'DEMO' | 'UNKNOWN' =
        connectionBadge === 'LIVE_AIOS_DB'
          ? 'LIVE'
          : connectionBadge === 'UNKNOWN_OFFLINE'
            ? 'UNKNOWN'
            : 'DEMO';

      let receipt: StewardExecutionReceipt;
      let markdownReport = '';

      if (skillId === 'proactive-audit') {
        const rep = await runProactiveAudit(true);
        receipt = {
          id: makeStewardId('rcp'),
          skillId,
          skillName: 'Tự kiểm thử trình duyệt & DB (Playwright 4 thiết bị)',
          workId: `WRK-PAUD-${Date.now().toString(36).toUpperCase().slice(-4)}`,
          actorId: 'RONSHO_PROACTIVE_AUDITOR',
          runId: rep?.auditId ?? `RUN-PAUD-${Date.now().toString(36).toUpperCase().slice(-5)}`,
          status: rep && rep.summary.p0Count === 0 ? 'EXECUTED' : 'PENDING_VERIFY',
          dataSource: 'LIVE',
          summary: rep
            ? `Trạng thái ${rep.overallStatus} · ${rep.summary.totalFindings} điểm chú ý · ${rep.viewports.filter((v) => v.passed).length}/${rep.viewports.length} khung hình PASS.`
            : 'Không chạy được tuyến kiểm thử chủ động lúc này.',
          evidenceRefs: rep ? [rep.auditId, ...rep.viewports.map((v) => `${v.name}:${v.passed ? 'PASS' : 'FAIL'}`)] : ['proactive-audit:offline'],
          createdAt: nowIso,
        };
        markdownReport = rep
          ? [
              `## Kết quả Tự kiểm thử Chủ động (${rep.overallStatus} · ${rep.durationMs}ms)`,
              `- **Dịch vụ sống**: ${rep.summary.servicesOnline}/${rep.summary.servicesTotal} | **UTF-8 SYS-08**: ${rep.summary.utf8Clean ? 'Chuẩn' : 'Lỗi dấu'}`,
              `- **Đối soát Work**: Tổng ${rep.summary.workTotalAll ?? '—'} = Hiệu lực ${rep.summary.workActiveValid ?? '—'} + Loại trừ ${rep.summary.workArchivedExcluded ?? '—'}`,
              ...(rep.viewports.length > 0
                ? [
                    '',
                    '### Kiểm thử Trình duyệt Thật (Desktop + iPhone 14/15 Pro Max + Galaxy S21 Ultra):',
                    ...rep.viewports.map(
                      (v) => `- **${v.name}** (${v.width}×${v.height}): **${v.passed ? 'PASS' : 'FAIL'}** · tràn ngang ${v.overflowPx}px · lỗi console/trang ${v.consoleErrors}/${v.pageErrors} · thẻ hẹp ${v.clippedOverviewCards} · iOS zoom ${v.iosZoomRiskInputs}`
                    ),
                  ]
                : []),
              ...(rep.findings.length > 0
                ? [
                    '',
                    '### Điểm cần chú ý:',
                    ...rep.findings.map((f) => `- **[${f.severity}] ${f.titleVi}**: ${f.detailVi}`),
                  ]
                : ['', '> Không phát hiện lỗi giao diện hay lệch dữ liệu nào.']),
            ].join('\n')
          : 'Không thể chạy `/api/system/proactive-audit/run` lúc này.';
      } else if (skillId === 'audit-health') {
        const rep = await runFullSelfCheck();
        const sickList = rep.button_probes.filter((i) => i.health === 'SICK' || i.health === 'DEGRADED');
        const totalProbes = rep.button_probes.length + rep.workflow_pipelines.length;
        const unknownCount =
          rep.button_probes.filter((i) => i.health === 'UNKNOWN').length +
          rep.workflow_pipelines.filter((w) => w.overall_health === 'UNKNOWN').length;
        receipt = {
          id: makeStewardId('rcp'),
          skillId,
          skillName: 'Kiểm định 5-Trụ & Nút bấm (M16)',
          workId: `WRK-AUDIT-${Date.now().toString(36).toUpperCase().slice(-4)}`,
          actorId: 'RONSHO_SELF_HEALTH_ENGINE',
          runId: `RUN-M16-${Date.now().toString(36).toUpperCase().slice(-5)}`,
          status: 'EXECUTED',
          dataSource,
          summary: `Đã kiểm định ${totalProbes} nút & quy trình: ${rep.healthy_count} HEALTHY, ${rep.degraded_count} DEGRADED, ${rep.sick_count} SICK, ${unknownCount} UNKNOWN.`,
          evidenceRefs: [
            `M16:${rep.checked_at_utc}`,
            `Bridge:${rep.bridge_reachable ? 'ONLINE' : 'OFFLINE'}`,
          ],
          createdAt: nowIso,
        };
        const sickPipelines = rep.workflow_pipelines.filter(
          (w) => w.overall_health === 'SICK' || w.overall_health === 'DEGRADED'
        );
        const allClear = rep.sick_count === 0 && rep.degraded_count === 0 && unknownCount === 0;
        markdownReport = [
          `## Kết quả kiểm định 5-Trụ & Nút bấm (${dataSource})`,
          `- **Tổng kiểm định**: ${totalProbes} hạng mục (${rep.button_probes.length} UI Controls + ${rep.workflow_pipelines.length} Pipelines)`,
          `- **Khỏe (HEALTHY)**: ${rep.healthy_count} · **Cảnh báo**: ${rep.degraded_count} · **Lỗi (SICK)**: ${rep.sick_count} · **UNKNOWN**: ${unknownCount}`,
          ...(sickList.length > 0
            ? [
                '',
                '### Danh sách nút bấm cần khắc phục:',
                ...sickList.slice(0, 8).map(
                  (s) => `- **[${s.health}] ${s.button_label}** (\`${s.screen_location}\`) — Endpoint: \`${s.method} ${s.endpoint}\` — ${s.detail_vi}`
                ),
              ]
            : []),
          ...(sickPipelines.length > 0
            ? [
                '',
                '### Danh sách quy trình 5-Trụ cần khắc phục:',
                ...sickPipelines.slice(0, 8).map(
                  (w) => `- **[${w.overall_health}] ${w.name_vi}** (\`${w.pipeline_id}\`) — ${w.summary_vi}`
                ),
              ]
            : []),
          ...(allClear
            ? ['', '> Tất cả nút bấm và hợp đồng 5-Trụ đều đang ở trạng thái **HEALTHY**.']
            : [
                '',
                `> **Trạng thái: ACTION_REQUIRED** — còn ${rep.sick_count} mục SICK, ${rep.degraded_count} mục DEGRADED và ${unknownCount} mục UNKNOWN cần xử lý tại M16.`,
              ]),
        ].join('\n');
      } else if (skillId === 'probe-bridge') {
        const env = await testConnection();
        const ok = Boolean(env.ok && env.source === 'aios_db');
        receipt = {
          id: makeStewardId('rcp'),
          skillId,
          skillName: 'Đo kết nối Bridge AIOS.db (:8001)',
          workId: `WRK-BRIDGE-${Date.now().toString(36).toUpperCase().slice(-4)}`,
          actorId: 'RONSHO_BRIDGE_GATEWAY',
          runId: `RUN-BRG-${Date.now().toString(36).toUpperCase().slice(-5)}`,
          status: ok ? 'EXECUTED' : 'PENDING_VERIFY',
          dataSource: ok ? 'LIVE' : 'UNKNOWN',
          summary: ok
            ? `Bridge ONLINE · ${env.latency_ms ?? 'N/A'}ms · AIOS.db ${env.data?.db_wal_mode ? 'WAL' : 'STD'}`
            : `Bridge chưa xác nhận LIVE (${env.error ?? 'Đang ở chế độ MOCK hoặc không phản hồi'}).`,
          evidenceRefs: [`GET /api/aios-proxy/health`, `mode:${bridgeConfig.mode}`],
          createdAt: nowIso,
        };
        markdownReport = [
          `## Kết quả đo RON-SHO Bridge AIOS.db`,
          `- **Trạng thái**: ${ok ? 'LIVE (AIOS.db)' : 'UNKNOWN / MOCK'}`,
          `- **Độ trễ**: ${env.latency_ms ?? 'UNKNOWN'} ms`,
          `- **Chi tiết**: ${receipt.summary}`,
        ].join('\n');
      } else if (skillId === 'dispatch-a2a') {
        const cmdText = detailArg?.trim() || `Rà soát nhanh ngữ cảnh ${currentModuleMeta.label}`;
        const run = runOrchestratorCommand(cmdText);
        const a2aSource: 'LIVE' | 'DEMO' = a2aConnectionState === 'LIVE_CONNECTED' ? 'LIVE' : 'DEMO';
        receipt = {
          id: makeStewardId('rcp'),
          skillId,
          skillName: 'Điều phối nhiệm vụ A2A Orchestrator',
          workId: run.workId,
          actorId: 'A2A_ORCHESTRATOR_ROUTER',
          runId: run.runId,
          status: 'PENDING_VERIFY',
          dataSource: a2aSource,
          summary: `Đã đăng ký phiên điều phối "${cmdText}" (${a2aSource}) — chờ kiểm chứng GP-07.`,
          evidenceRefs: [`Work:${run.workId}`, `Run:${run.runId}`, `A2A:${a2aConnectionState}`],
          createdAt: nowIso,
        };
        markdownReport = [
          `## Đã chuyển giao nhiệm vụ qua A2A Execution Router (${a2aSource})`,
          `- **Work ID**: \`${run.workId}\``,
          `- **Run ID**: \`${run.runId}\``,
          `- **Actor**: \`A2A_ORCHESTRATOR_ROUTER\``,
          `- **Trạng thái**: \`PENDING_VERIFY\` (Executed != Verified != Accepted)`,
        ].join('\n');
      } else if (skillId === 'validate-agent-card') {
        const firstAgent = a2aDataset.agents[0];
        const validation = firstAgent ? await validateAgentCard(firstAgent.actor_id) : null;
        receipt = {
          id: makeStewardId('rcp'),
          skillId,
          skillName: 'Kiểm định A2A Agent Card',
          workId: `WRK-CARD-${Date.now().toString(36).toUpperCase().slice(-4)}`,
          actorId: firstAgent?.actor_id ?? 'UNKNOWN_ACTOR',
          runId: `RUN-CARD-${Date.now().toString(36).toUpperCase().slice(-5)}`,
          status: validation?.valid ? 'EXECUTED' : 'PENDING_VERIFY',
          dataSource: a2aConnectionState === 'LIVE_CONNECTED' ? 'LIVE' : 'DEMO',
          summary: validation
            ? `Actor ${firstAgent.actor_id}: ${validation.valid ? 'CONFORMANT' : 'ISSUES'} (${validation.checks.length} checks)`
            : 'Không tìm thấy Agent nào trong Registry để kiểm định.',
          evidenceRefs: [firstAgent ? `Actor:${firstAgent.actor_id}` : 'Registry:empty'],
          createdAt: nowIso,
        };
        markdownReport = [
          `## Kiểm định Agent Card (${receipt.actorId})`,
          `- **Kết luận**: ${receipt.summary}`,
        ].join('\n');
      } else if (skillId === 'save-checkpoint') {
        const cp = saveCheckpoint(detailArg);
        receipt = {
          id: makeStewardId('rcp'),
          skillId,
          skillName: 'Lưu Checkpoint liên tục',
          workId: `WRK-CP-${Date.now().toString(36).toUpperCase().slice(-4)}`,
          actorId: 'RONSHO_STEWARD_CONTINUITY',
          runId: cp.id,
          status: 'EXECUTED',
          dataSource,
          summary: `Đã lưu Checkpoint "${cp.title}" (${cp.pinnedContexts.length} mục Context Basket).`,
          evidenceRefs: [`Checkpoint:${cp.id}`, `Module:${cp.activeModule}`],
          createdAt: nowIso,
        };
        markdownReport = `## Đã lưu Checkpoint làm việc\n- **Tên**: ${cp.title}\n- **Mã Checkpoint**: \`${cp.id}\`\n- Anh có thể khôi phục chính xác ngữ cảnh + Context Basket này bất cứ lúc nào.`;
      } else {
        // verify-expected
        const driftBlocks = snapshot.blocks.filter((b) => b.comparison === 'DRIFT');
        const p0Gaps = snapshot.gaps.filter((g) => g.severity === 'P0');
        receipt = {
          id: makeStewardId('rcp'),
          skillId,
          skillName: 'Đối chiếu Expected / Actual & SHA',
          workId: selectedEntityDetail?.id ?? `WRK-VRF-${Date.now().toString(36).toUpperCase().slice(-4)}`,
          actorId: 'TRUTHGUARD_VERIFIER',
          runId: `RUN-VRF-${Date.now().toString(36).toUpperCase().slice(-5)}`,
          status: driftBlocks.length === 0 && p0Gaps.length === 0 ? 'EXECUTED' : 'PENDING_VERIFY',
          dataSource,
          summary: `Lệch SHA: ${driftBlocks.length} block · Lỗ hổng P0: ${p0Gaps.length} · Chờ Ron T4: ${snapshot.counts.needsRon} hồ sơ.`,
          evidenceRefs: [
            `Snapshot:${snapshot.meta.captureAt}`,
            `Blocks:${snapshot.blocks.length}`,
            ...(selectedEntityDetail ? [`Entity:${selectedEntityDetail.id}`] : []),
          ],
          createdAt: nowIso,
        };
        markdownReport = [
          `## Đối chiếu Expected vs Actual (${dataSource})`,
          `- **Core Blocks lệch SHA**: ${driftBlocks.length > 0 ? driftBlocks.map((b) => b.id).join(', ') : '0'}`,
          `- **Lỗ hổng P0 đang mở**: ${p0Gaps.length}`,
          `- **Hồ sơ chờ anh Ron duyệt T4**: ${snapshot.counts.needsRon}`,
          ...(selectedEntityDetail
            ? [
                '',
                `### Đối tượng đang chọn: \`${selectedEntityDetail.id}\``,
                `- **Expected**: ${selectedEntityDetail.expected}`,
                `- **Actual**: ${selectedEntityDetail.actual}`,
              ]
            : []),
        ].join('\n');
      }

      setExecutionReceipts((prev) => [receipt, ...prev].slice(0, 40));

      const assistantMsg: StewardChatMessage = {
        id: makeStewardId('msg'),
        role: 'assistant',
        content: markdownReport,
        createdAt: nowIso,
        mode: 'EXECUTE',
        contextModule: activeModule,
        sources: buildCurrentSources(),
        executionReceipt: receipt,
      };
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? { ...c, updatedAt: nowIso, messages: [...c.messages, assistantMsg] }
            : c
        )
      );

      return receipt;
    },
    [
      a2aConnectionState,
      a2aDataset.agents,
      activeConversation.id,
      activeModule,
      bridgeConfig.mode,
      buildCurrentSources,
      connectionBadge,
      currentModuleMeta.label,
      runFullSelfCheck,
      runOrchestratorCommand,
      saveCheckpoint,
      selectedEntityDetail,
      snapshot.blocks,
      snapshot.counts.needsRon,
      snapshot.gaps,
      snapshot.meta.captureAt,
      testConnection,
      validateAgentCard,
    ]
  );

  const sendMessage = useCallback(
    async (
      text: string,
      options?: {
        openInConversationId?: string;
        modeOverride?: AssistantInteractionMode;
        extraContextRefs?: string[];
        temperature?: number;
      }
    ) => {
      const trimmed = text.trim();
      if (!trimmed || isSending) return;

      // Direct slash-skill interception for instant safe tool execution
      const matchedSkill = SAFE_STEWARD_SKILLS.find(
        (s) => trimmed === s.slash || trimmed.startsWith(`${s.slash} `)
      );
      if (matchedSkill) {
        const arg = trimmed.slice(matchedSkill.slash.length).trim();
        await executeSafeSkill(matchedSkill.id, arg);
        return;
      }

      const targetConvId = options?.openInConversationId ?? activeConversation.id;
      const requestedMode = options?.modeOverride ?? interactionMode;
      const routed = modeStudioConfig.autoRouteEnabled
        ? resolveModeByDemand(trimmed, requestedMode, modeStudioConfig.modes)
        : {
            requestedMode,
            resolvedMode: (requestedMode === 'AUTO' ? 'ASK' : requestedMode) as ResolvedAssistantMode,
            reasonVi: 'Định tuyến AUTO đang tắt trong Settings',
            confidence: 'HIGH' as const,
            autoTriggerSkill: null,
          };
      const effectiveMode: AssistantInteractionMode = routed.resolvedMode;
      setLastResolvedMode(routed.resolvedMode);
      setLastModeRouteReason(routed.reasonVi);
      const nowIso = new Date().toISOString();
      const contextRefs = [
        `@${currentModuleMeta.label}`,
        ...(selectedEntityDetail ? [`@${selectedEntityDetail.id}`] : []),
        ...contextBasket.map((p) => `@${p.kind}:${p.refId}`),
        ...(options?.extraContextRefs ?? []),
      ];

      const userMsg: StewardChatMessage = {
        id: makeStewardId('msg'),
        role: 'user',
        content: trimmed,
        createdAt: nowIso,
        mode: effectiveMode,
        contextModule: activeModule,
        contextRefs,
      };

      const targetConv = conversations.find((c) => c.id === targetConvId) ?? activeConversation;
      const historyPayload = targetConv.messages.slice(-14).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const autoTitle =
        targetConv.messages.length === 0
          ? trimmed.length > 46
            ? `${trimmed.slice(0, 46)}…`
            : trimmed
          : targetConv.title;

      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConv.id
            ? { ...c, title: autoTitle, updatedAt: nowIso, messages: [...c.messages, userMsg] }
            : c
        )
      );

      setIsSending(true);
      setLastError(null);

      // Client-side pre-check of route for honest immediate feedback
      const workspaceDomain =
        currentModuleMeta.workspaceDomain === 'REPORTS'
          ? 'SYSTEM_CONTROL'
          : currentModuleMeta.workspaceDomain;

      try {
        let liveAuditSnippet = '';
        if (routed.autoTriggerSkill === 'proactive-audit') {
          const liveRep = await runProactiveAudit(true);
          if (liveRep) {
            liveAuditSnippet = [
              '',
              '=== KẾT QUẢ TỰ KIỂM THỬ TRÌNH DUYỆT THẬT VỪA CHẠY (PLAYWRIGHT LIVE) ===',
              `- Audit ID: ${liveRep.auditId} | Overall: ${liveRep.overallStatus} | Duration: ${liveRep.durationMs}ms`,
              `- Work parity: total=${liveRep.summary.workTotalAll}, active=${liveRep.summary.workActiveValid}, archived=${liveRep.summary.workArchivedExcluded}`,
              ...liveRep.viewports.map(
                (v) => `- Viewport ${v.name} (${v.width}x${v.height}): ${v.passed ? 'PASS' : 'FAIL'} | overflow=${v.overflowPx}px | consoleErr=${v.consoleErrors} | clippedCards=${v.clippedOverviewCards} | iosZoomRisk=${v.iosZoomRiskInputs}`
              ),
              ...liveRep.findings.map((f) => `- [${f.severity}] ${f.titleVi}: ${f.detailVi}`),
            ].join('\n');
          }
        }
        const modePromptBlock = buildModeRegistryPromptBlock(modeStudioConfig, routed.resolvedMode);
        const enrichedDossier = `${systemDossier}${liveAuditSnippet}${modePromptBlock}`;
        const res = await fetch('/api/ai/steward/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            history: historyPayload,
            systemDossier: enrichedDossier,
            activeNoteTitle: activeModule === 'M18_AI_NOTES' ? activeNote?.title : undefined,
            interactionMode: effectiveMode,
            modelProfile: selectedModelProfile,
            requestedModelId: manualModelId ?? undefined,
            agentId: activeAgentId,
            workspaceDomain,
            temperature: typeof options?.temperature === 'number' ? options.temperature : undefined,
          }),
        });
        const data = (await res.json()) as {
          reply?: string;
          model?: string;
          requestedModel?: string;
          selectedModel?: string;
          executedModel?: string;
          providerId?: string;
          providerName?: string;
          routingReason?: string;
          latencyMs?: number;
          mode?: AssistantInteractionMode;
          timestampUtc?: string;
          error?: string;
        };

        if (!res.ok || !data.reply) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }

        const execMeta: LastModelExecutionMeta = {
          requestedModel: data.requestedModel || selectedModelProfile,
          selectedModel: data.selectedModel || data.model || 'gemini-4-hydrogen',
          executedModel: data.executedModel || data.model || 'gemini-4-hydrogen',
          providerId: data.providerId || 'prov-gemini-server',
          providerName: data.providerName || 'Google Gemini',
          routingReason: data.routingReason || 'Auto Model',
          latencyMs: data.latencyMs ?? 0,
          timestampUtc: data.timestampUtc || new Date().toISOString(),
        };
        setLastExecutionMeta(execMeta);

        const parsedDirective = parseAiModeDirective(data.reply);
        const finalResolvedMode = parsedDirective.upgradedToMode ?? routed.resolvedMode;
        if (parsedDirective.upgradedToMode) {
          setLastResolvedMode(parsedDirective.upgradedToMode);
          setLastModeRouteReason(`AI tự chuyển sang ${parsedDirective.upgradedToMode}: ${parsedDirective.upgradeReason}`);
        }
        const assistantMsg: StewardChatMessage = {
          id: makeStewardId('msg'),
          role: 'assistant',
          content: parsedDirective.cleanReply,
          createdAt: execMeta.timestampUtc,
          model: `${execMeta.executedModel} · ${execMeta.providerName}`,
          mode: requestedMode,
          resolvedMode: finalResolvedMode,
          modeRoutingReason: parsedDirective.upgradeReason ?? routed.reasonVi,
          aiUpgradedMode: Boolean(parsedDirective.upgradedToMode),
          suggestedMode: parsedDirective.suggestedMode ?? undefined,
          suggestedModeReason: parsedDirective.suggestedReason ?? undefined,
          contextModule: activeModule,
          sources: buildCurrentSources(),
        };

        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConv.id
              ? { ...c, updatedAt: assistantMsg.createdAt, messages: [...c.messages, assistantMsg] }
              : c
          )
        );
        // Refresh usage ledger in background
        void refreshPlatformConfig();
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        setLastError(errMsg);
        const errorReply: StewardChatMessage = {
          id: makeStewardId('msg'),
          role: 'assistant',
          content: `Không thể thực thi yêu cầu qua Model Router lúc này (**${errMsg}**).\n\n- Anh vẫn có thể chạy trực tiếp các Skill cục bộ: \`/audit-health\`, \`/probe-bridge\`, \`/verify-expected\`, \`/checkpoint\`\n- Hoặc kiểm tra trạng thái Provider/Model trong **Settings → 02. AI Providers**.`,
          createdAt: new Date().toISOString(),
          mode: effectiveMode,
          contextModule: activeModule,
          sources: buildCurrentSources(),
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConv.id
              ? { ...c, updatedAt: errorReply.createdAt, messages: [...c.messages, errorReply] }
              : c
          )
        );
      } finally {
        setIsSending(false);
      }
    },
    [
      activeAgentId,
      activeConversation,
      activeModule,
      activeNote?.title,
      buildCurrentSources,
      contextBasket,
      conversations,
      currentModuleMeta.label,
      currentModuleMeta.workspaceDomain,
      executeSafeSkill,
      interactionMode,
      isSending,
      manualModelId,
      modeStudioConfig,
      refreshPlatformConfig,
      runProactiveAudit,
      selectedEntityDetail,
      selectedModelProfile,
      systemDossier,
    ]
  );

  const rerunWithMode = useCallback(
    async (conversationId: string, assistantMessageId: string, nextMode: AssistantInteractionMode) => {
      const conv = conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      const idx = conv.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx <= 0) return;
      for (let i = idx - 1; i >= 0; i -= 1) {
        if (conv.messages[i].role === 'user') {
          await sendMessage(conv.messages[i].content, {
            openInConversationId: conversationId,
            modeOverride: nextMode,
          });
          return;
        }
      }
    },
    [conversations, sendMessage]
  );

  const regenerateMessage = useCallback(
    async (conversationId: string, assistantMessageId: string) => {
      const conv = conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      const idx = conv.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx <= 0) return;
      const prevUser = [...conv.messages.slice(0, idx)].reverse().find((m) => m.role === 'user');
      if (!prevUser) return;
      await sendMessage(prevUser.content, { openInConversationId: conversationId });
    },
    [conversations, sendMessage]
  );

  const openWithPrompt = useCallback(
    async (
      prompt: string,
      mode: 'floating' | 'sidebar' | 'fullscreen' = 'sidebar',
      interactionModeOverride?: AssistantInteractionMode
    ) => {
      if (interactionModeOverride) setInteractionMode(interactionModeOverride);
      if (mode === 'fullscreen') {
        setDockModeState('closed');
        navigate('M17_AI_STEWARD');
      } else {
        setDockModeState(mode);
      }
      await sendMessage(prompt, { modeOverride: interactionModeOverride });
    },
    [navigate, sendMessage]
  );

  const addMemory = useCallback(
    (category: StewardMemoryCategory, title: string, content: string, pinned = false) => {
      const nowIso = new Date().toISOString();
      const item: StewardMemoryItem = {
        id: makeStewardId('mem'),
        category,
        title: title.trim() || 'Ghi nhớ mới',
        content: content.trim(),
        pinned,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      if (!item.content) return;
      setMemories((prev) => [item, ...prev]);
    },
    []
  );

  const deleteMemory = useCallback((id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const togglePinMemory = useCallback((id: string) => {
    setMemories((prev) =>
      prev.map((m) => (m.id === id ? { ...m, pinned: !m.pinned, updatedAt: new Date().toISOString() } : m))
    );
  }, []);

  const updateAssistantConfig = useCallback((patch: Partial<StewardAssistantConfig>) => {
    setAssistantConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const selectNote = useCallback((id: string) => setActiveNoteId(id), []);

  const createNote = useCallback((title?: string) => {
    const doc = createNewBlankNote(title || 'Trang mới');
    setNotes((prev) => [doc, ...prev]);
    setActiveNoteId(doc.id);
    return doc;
  }, []);

  const updateNote = useCallback(
    (noteId: string, updater: (prev: AiNoteDocument) => AiNoteDocument) => {
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...updater(n), updatedAt: new Date().toISOString() } : n))
      );
    },
    []
  );

  const deleteNote = useCallback(
    (noteId: string) => {
      setNotes((prev) => {
        const next = prev.filter((n) => n.id !== noteId);
        if (next.length === 0) {
          const fresh = createNewBlankNote('Trang nháp mới');
          setActiveNoteId(fresh.id);
          return [fresh];
        }
        if (noteId === activeNoteId) setActiveNoteId(next[0].id);
        return next;
      });
    },
    [activeNoteId]
  );

  const pasteMessageToNote = useCallback(
    (conversationId: string, messageId: string, targetNoteId?: string): StewardArtifactLink | null => {
      const conv = conversations.find((c) => c.id === conversationId);
      const msg = conv?.messages.find((m) => m.id === messageId);
      if (!msg) return null;

      const targetNote =
        (targetNoteId ? notes.find((n) => n.id === targetNoteId) : null) ?? activeNote ?? notes[0];
      if (!targetNote) return null;

      const parsedBlocks = parseMarkdownToNoteBlocks(msg.content);
      if (parsedBlocks.length === 0) return null;

      const nowIso = new Date().toISOString();
      const { updatedNote, addedIds } = appendBlocksToNote(targetNote, parsedBlocks, nowIso);

      setNotes((prev) => prev.map((n) => (n.id === targetNote.id ? updatedNote : n)));
      setActiveNoteId(targetNote.id);

      const link: StewardArtifactLink = {
        id: makeStewardId('art'),
        noteId: targetNote.id,
        noteTitle: targetNote.title,
        changeSummary: `Đã dán ${addedIds.length} khối vào "${targetNote.title}"`,
        blockIdsAdded: addedIds,
        appliedAt: nowIso,
        undone: false,
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, artifactLink: link } : m)) }
            : c
        )
      );
      return link;
    },
    [activeNote, conversations, notes]
  );

  const createNoteFromMessage = useCallback(
    (conversationId: string, messageId: string, customTitle?: string): StewardArtifactLink | null => {
      const conv = conversations.find((c) => c.id === conversationId);
      const msg = conv?.messages.find((m) => m.id === messageId);
      if (!msg) return null;

      const parsedBlocks = parseMarkdownToNoteBlocks(msg.content);
      const firstHeading = parsedBlocks.find((b) => b.type === 'h1' || b.type === 'h2')?.content;
      const derivedTitle =
        customTitle?.trim() ||
        firstHeading ||
        (conv?.title && conv.title !== 'Cuộc trò chuyện mới' ? conv.title : 'Artifact từ RON-SHO Assistant');

      const nowIso = new Date().toISOString();
      const newDoc: AiNoteDocument = {
        id: makeStewardId('note'),
        title: derivedTitle.slice(0, 90),
        favorite: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        sourceConversationId: conversationId,
        blocks:
          parsedBlocks.length > 0
            ? parsedBlocks
            : [{ id: makeStewardId('blk'), type: 'paragraph', content: msg.content }],
      };

      setNotes((prev) => [newDoc, ...prev]);
      setActiveNoteId(newDoc.id);

      const link: StewardArtifactLink = {
        id: makeStewardId('art'),
        noteId: newDoc.id,
        noteTitle: newDoc.title,
        changeSummary: `Đã tạo Artifact "${newDoc.title}" (${newDoc.blocks.length} khối)`,
        blockIdsAdded: newDoc.blocks.map((b) => b.id),
        appliedAt: nowIso,
        undone: false,
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, artifactLink: link } : m)) }
            : c
        )
      );
      return link;
    },
    [conversations]
  );

  const undoArtifactLink = useCallback(
    (conversationId: string, messageId: string) => {
      const conv = conversations.find((c) => c.id === conversationId);
      const msg = conv?.messages.find((m) => m.id === messageId);
      const link = msg?.artifactLink;
      if (!link || link.undone) return;

      setNotes((prev) =>
        prev.map((n) => (n.id === link.noteId ? undoBlocksFromNote(n, link.blockIdsAdded) : n))
      );

      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === messageId && m.artifactLink
                    ? { ...m, artifactLink: { ...m.artifactLink, undone: true } }
                    : m
                ),
              }
            : c
        )
      );
    },
    [conversations]
  );

  const insertCanvasToNote = useCallback((noteId: string, dataUrl: string, caption: string) => {
    const blk: NoteBlock = {
      id: makeStewardId('blk'),
      type: 'canvas',
      content: '',
      canvasDataUrl: dataUrl,
      canvasCaption: caption.trim() || 'Sơ đồ từ Canvas Studio',
    };
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? { ...n, updatedAt: new Date().toISOString(), canvasSnapshot: dataUrl, blocks: [...n.blocks, blk] }
          : n
      )
    );
  }, []);

  const clearError = useCallback(() => setLastError(null), []);

  // Expose live resolved default model for quick reference (used by Model Selector)
  void resolveModelRoute;

  const value = useMemo<StewardContextValue>(
    () => ({
      conversations,
      activeConversationId: activeConversation.id,
      activeConversation,
      interactionMode,
      setInteractionMode,
      lastResolvedMode,
      lastModeRouteReason,
      modeStudioConfig,
      updateModeStudioConfig,
      resetModeStudioConfig,
      proactiveAuditReport,
      isAuditingProactive,
      runProactiveAudit,
      remediateAuditFinding,
      rerunWithMode,
      activeAgentId,
      setActiveAgentId,
      isSending,
      lastError,
      clearError,
      dockMode,
      sidebarWidth,
      setSidebarWidth,
      setDockMode,
      openCompanion,
      closeCompanion,
      createConversation,
      selectConversation,
      toggleArchiveConversation,
      togglePinConversation,
      deleteConversation,
      sendMessage,
      regenerateMessage,
      openWithPrompt,
      contextBasket,
      pinContext,
      unpinContext,
      clearContextBasket,
      checkpoints,
      saveCheckpoint,
      resumeCheckpoint,
      deleteCheckpoint,
      executionReceipts,
      executeSafeSkill,
      memories,
      addMemory,
      deleteMemory,
      togglePinMemory,
      assistantConfig,
      updateAssistantConfig,
      notes,
      activeNoteId: activeNote?.id ?? '',
      activeNote,
      selectNote,
      createNote,
      updateNote,
      deleteNote,
      pasteMessageToNote,
      createNoteFromMessage,
      undoArtifactLink,
      insertCanvasToNote,
      cliToken,
      setCliToken,
      discoveredCapabilities,
      refreshCapabilities,
      capabilityMatrix,
      platformConfig,
      platformReadBackVerified,
      platformUsage,
      platformActivity,
      platformSaving,
      platformError,
      selectedModelProfile,
      manualModelId,
      setModelSelection,
      lastExecutionMeta,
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
    }),
    [
      conversations,
      activeConversation,
      interactionMode,
      lastResolvedMode,
      lastModeRouteReason,
      modeStudioConfig,
      updateModeStudioConfig,
      resetModeStudioConfig,
      proactiveAuditReport,
      isAuditingProactive,
      runProactiveAudit,
      remediateAuditFinding,
      rerunWithMode,
      activeAgentId,
      isSending,
      lastError,
      clearError,
      dockMode,
      sidebarWidth,
      setSidebarWidth,
      setDockMode,
      openCompanion,
      closeCompanion,
      createConversation,
      selectConversation,
      toggleArchiveConversation,
      togglePinConversation,
      deleteConversation,
      sendMessage,
      regenerateMessage,
      openWithPrompt,
      contextBasket,
      pinContext,
      unpinContext,
      clearContextBasket,
      checkpoints,
      saveCheckpoint,
      resumeCheckpoint,
      deleteCheckpoint,
      executionReceipts,
      executeSafeSkill,
      memories,
      addMemory,
      deleteMemory,
      togglePinMemory,
      assistantConfig,
      updateAssistantConfig,
      notes,
      activeNote,
      selectNote,
      createNote,
      updateNote,
      deleteNote,
      pasteMessageToNote,
      createNoteFromMessage,
      undoArtifactLink,
      insertCanvasToNote,
      cliToken,
      discoveredCapabilities,
      refreshCapabilities,
      capabilityMatrix,
      platformConfig,
      platformReadBackVerified,
      platformUsage,
      platformActivity,
      platformSaving,
      platformError,
      selectedModelProfile,
      manualModelId,
      setModelSelection,
      lastExecutionMeta,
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
    ]
  );

  return <StewardContext.Provider value={value}>{children}</StewardContext.Provider>;
};

export function useSteward(): StewardContextValue {
  const ctx = useContext(StewardContext);
  if (!ctx) throw new Error('useSteward must be used inside StewardProvider');
  return ctx;
}

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  COPILOT_DEFAULT,
  COPILOT_MAX,
  COPILOT_MIN,
  COPILOT_WIDTH_STORAGE_KEY,
  SIDEBAR_DEFAULT,
  SIDEBAR_MAX,
  SIDEBAR_MIN,
  SIDEBAR_WIDTH_STORAGE_KEY,
  clampCopilotWidth,
  clampSidebarWidth,
  loadStoredWidth,
  resolveSafePaneWidths,
  saveStoredWidth,
} from '../core/layoutResize';
import {
  createCustomProvider,
  executeWithFallback,
  loadAiGatewaySettings,
  saveAiGatewaySettings,
  testProviderConnection,
  type AiGatewaySettings,
  type AiProviderConfig,
  type ChatTurnMessage,
  type FallbackFailure,
  type PromptTier,
  type ProviderPingResult,
  type RoutingMode,
} from '../core/aiGateway';
import {
  createBlankDocument,
  loadWorkspaceDocs,
  saveWorkspaceDocs,
  serializeDocumentForAi,
  type DocBlock,
  type DocBlockType,
  type WorkspaceDocument,
} from '../core/workspaceDocs';
import { useControlCenter } from './ControlCenterContext';
import type { ModuleId } from '../types/controlCenter';

export type WorkspaceSurface = 'DOCUMENT' | 'SYSTEM';

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant' | 'system-notice';
  content: string;
  createdAt: string;
  providerName?: string;
  modelId?: string;
  tier?: PromptTier;
  latencyMs?: number;
  fallbackTrace?: FallbackFailure[];
  errorCode?: 'NO_API_KEY' | 'ALL_PROVIDERS_FAILED';
}

interface WorkspaceContextValue {
  surface: WorkspaceSurface;
  setSurface: (surface: WorkspaceSurface) => void;
  openSystemModule: (moduleId: ModuleId) => void;

  // Documents
  documents: WorkspaceDocument[];
  activeDocId: string;
  activeDocument: WorkspaceDocument;
  openDocument: (docId: string) => void;
  createDocument: (category?: WorkspaceDocument['category']) => WorkspaceDocument;
  updateDocumentTitle: (docId: string, title: string) => void;
  toggleDocFavorite: (docId: string) => void;
  toggleDocFullWidth: (docId: string) => void;
  updateDocBlock: (docId: string, blockId: string, patch: Partial<DocBlock>) => void;
  insertDocBlockAfter: (docId: string, afterBlockId: string, type: DocBlockType, content?: string) => string;
  deleteDocBlock: (docId: string, blockId: string) => void;

  // Resizable Split Panes & Drawers
  viewportWidth: number;
  sidebarWidth: number;
  effectiveSidebarWidth: number;
  copilotOpen: boolean;
  copilotWidth: number;
  effectiveCopilotWidth: number;
  canDockCopilot: boolean;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;
  setCopilotOpen: (open: boolean) => void;
  toggleCopilot: () => void;
  resizeSidebar: (requestedWidth: number) => void;
  resetSidebarWidth: () => void;
  resizeCopilot: (requestedWidth: number) => void;
  resetCopilotWidth: () => void;

  // Multi-Provider AI Gateway & Chat
  aiSettings: AiGatewaySettings;
  providerPingMap: Record<string, { status: 'idle' | 'pinging' | 'ok' | 'fail'; result?: ProviderPingResult }>;
  chatMessages: CopilotMessage[];
  isGenerating: boolean;
  updateProvider: (providerId: string, patch: Partial<AiProviderConfig>) => void;
  addCustomProvider: (input: { name: string; baseUrl: string; apiKey: string; modelsCsv: string }) => void;
  deleteProvider: (providerId: string) => void;
  moveProviderPriority: (providerId: string, direction: 'up' | 'down') => void;
  setRoutingMode: (mode: RoutingMode) => void;
  setManualTarget: (providerId: string | null, modelId: string | null) => void;
  pingProvider: (providerId: string) => Promise<ProviderPingResult>;
  sendChatPrompt: (prompt: string, includeActiveDocContext?: boolean) => Promise<void>;
  clearChat: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function nowVnShort(): string {
  const vn = new Date(Date.now() + 7 * 3600 * 1000);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  return `${pad2(vn.getUTCHours())}:${pad2(vn.getUTCMinutes())} (+07)`;
}

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { snapshot, sidebarCollapsed, navigate, setSidebarCollapsed } = useControlCenter();

  const [surface, setSurface] = useState<WorkspaceSurface>('DOCUMENT');
  const [documents, setDocuments] = useState<WorkspaceDocument[]>(() => loadWorkspaceDocs());
  const [activeDocId, setActiveDocId] = useState<string>(() => loadWorkspaceDocs()[0]?.id ?? 'doc-aios-handbook');

  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  const [sidebarWidth, setSidebarWidth] = useState<number>(() =>
    loadStoredWidth(SIDEBAR_WIDTH_STORAGE_KEY, SIDEBAR_DEFAULT, SIDEBAR_MIN, SIDEBAR_MAX)
  );
  const [copilotWidth, setCopilotWidth] = useState<number>(() =>
    loadStoredWidth(COPILOT_WIDTH_STORAGE_KEY, COPILOT_DEFAULT, COPILOT_MIN, COPILOT_MAX)
  );
  const [copilotOpen, setCopilotOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1200 : true
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [aiSettings, setAiSettings] = useState<AiGatewaySettings>(() => loadAiGatewaySettings());
  const [providerPingMap, setProviderPingMap] = useState<
    Record<string, { status: 'idle' | 'pinging' | 'ok' | 'fail'; result?: ProviderPingResult }>
  >({});
  const [chatMessages, setChatMessages] = useState<CopilotMessage[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      createdAt: nowVnShort(),
      content:
        'Chào Ron. Tôi là RON-SHO AI Co-Pilot chạy trực tiếp từ trình duyệt (Multi-Provider BYOK: Gemini · Groq · OpenRouter · DeepSeek · Custom). Hãy hỏi nhanh về 170 Work, 5 lỗ hổng P0, hoặc gõ "/" trong tài liệu để nhờ AI phân tích.',
    },
  ]);
  const [isGenerating, setIsGenerating] = useState(false);

  // Track viewport width for safe pane protection (>= 420px center reading column)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Persist documents
  useEffect(() => {
    saveWorkspaceDocs(documents);
  }, [documents]);

  // Persist AI Gateway settings
  useEffect(() => {
    saveAiGatewaySettings(aiSettings);
  }, [aiSettings]);

  const activeDocument = useMemo(
    () => documents.find((d) => d.id === activeDocId) ?? documents[0],
    [documents, activeDocId]
  );

  const safePanes = useMemo(
    () =>
      resolveSafePaneWidths({
        viewportWidth,
        sidebarOpen: !sidebarCollapsed && viewportWidth >= 768,
        sidebarWidth,
        copilotOpen,
        copilotWidth,
      }),
    [viewportWidth, sidebarCollapsed, sidebarWidth, copilotOpen, copilotWidth]
  );

  const openSystemModule = useCallback(
    (moduleId: ModuleId) => {
      navigate(moduleId);
      setSurface('SYSTEM');
      setMobileSidebarOpen(false);
    },
    [navigate]
  );

  const openDocument = useCallback((docId: string) => {
    setActiveDocId(docId);
    setSurface('DOCUMENT');
    setMobileSidebarOpen(false);
  }, []);

  const createDocument = useCallback((category: WorkspaceDocument['category'] = 'workspace') => {
    const doc = createBlankDocument(category);
    setDocuments((prev) => [doc, ...prev]);
    setActiveDocId(doc.id);
    setSurface('DOCUMENT');
    setMobileSidebarOpen(false);
    return doc;
  }, []);

  const updateDocumentTitle = useCallback((docId: string, title: string) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, title, updatedAt: nowVnShort() } : d))
    );
  }, []);

  const toggleDocFavorite = useCallback((docId: string) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, favorite: !d.favorite } : d))
    );
  }, []);

  const toggleDocFullWidth = useCallback((docId: string) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, fullWidth: !d.fullWidth } : d))
    );
  }, []);

  const updateDocBlock = useCallback((docId: string, blockId: string, patch: Partial<DocBlock>) => {
    setDocuments((prev) =>
      prev.map((d) => {
        if (d.id !== docId) return d;
        return {
          ...d,
          blocks: d.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
        };
      })
    );
  }, []);

  const insertDocBlockAfter = useCallback(
    (docId: string, afterBlockId: string, type: DocBlockType, content = ''): string => {
      const newId = `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const newBlock: DocBlock = {
        id: newId,
        type,
        content,
        checked: type === 'todo' ? false : undefined,
      };
      setDocuments((prev) =>
        prev.map((d) => {
          if (d.id !== docId) return d;
          const idx = d.blocks.findIndex((b) => b.id === afterBlockId);
          const nextBlocks = [...d.blocks];
          if (idx === -1) nextBlocks.push(newBlock);
          else nextBlocks.splice(idx + 1, 0, newBlock);
          return { ...d, blocks: nextBlocks };
        })
      );
      return newId;
    },
    []
  );

  const deleteDocBlock = useCallback((docId: string, blockId: string) => {
    setDocuments((prev) =>
      prev.map((d) => {
        if (d.id !== docId) return d;
        const remaining = d.blocks.filter((b) => b.id !== blockId);
        return {
          ...d,
          blocks:
            remaining.length > 0
              ? remaining
              : [{ id: `blk-${Date.now().toString(36)}`, type: 'paragraph', content: '' }],
        };
      })
    );
  }, []);

  const resizeSidebar = useCallback(
    (requestedWidth: number) => {
      const clamped = clampSidebarWidth(
        requestedWidth,
        viewportWidth,
        safePanes.canDockCopilot,
        safePanes.copilotWidth
      );
      setSidebarWidth(clamped);
      saveStoredWidth(SIDEBAR_WIDTH_STORAGE_KEY, clamped);
    },
    [viewportWidth, safePanes.canDockCopilot, safePanes.copilotWidth]
  );

  const resetSidebarWidth = useCallback(() => {
    const clamped = clampSidebarWidth(
      SIDEBAR_DEFAULT,
      viewportWidth,
      safePanes.canDockCopilot,
      safePanes.copilotWidth
    );
    setSidebarWidth(clamped);
    saveStoredWidth(SIDEBAR_WIDTH_STORAGE_KEY, clamped);
    if (sidebarCollapsed) setSidebarCollapsed(false);
  }, [viewportWidth, safePanes.canDockCopilot, safePanes.copilotWidth, sidebarCollapsed, setSidebarCollapsed]);

  const resizeCopilot = useCallback(
    (requestedWidth: number) => {
      const clamped = clampCopilotWidth(
        requestedWidth,
        viewportWidth,
        !sidebarCollapsed && viewportWidth >= 768,
        safePanes.sidebarWidth
      );
      setCopilotWidth(clamped);
      saveStoredWidth(COPILOT_WIDTH_STORAGE_KEY, clamped);
    },
    [viewportWidth, sidebarCollapsed, safePanes.sidebarWidth]
  );

  const resetCopilotWidth = useCallback(() => {
    const clamped = clampCopilotWidth(
      COPILOT_DEFAULT,
      viewportWidth,
      !sidebarCollapsed && viewportWidth >= 768,
      safePanes.sidebarWidth
    );
    setCopilotWidth(clamped);
    saveStoredWidth(COPILOT_WIDTH_STORAGE_KEY, clamped);
  }, [viewportWidth, sidebarCollapsed, safePanes.sidebarWidth]);

  const toggleCopilot = useCallback(() => setCopilotOpen((v) => !v), []);

  // Multi-provider CRUD
  const updateProvider = useCallback((providerId: string, patch: Partial<AiProviderConfig>) => {
    setAiSettings((prev) => ({
      ...prev,
      providers: prev.providers.map((p) => (p.id === providerId ? { ...p, ...patch } : p)),
    }));
  }, []);

  const addCustomProvider = useCallback(
    (input: { name: string; baseUrl: string; apiKey: string; modelsCsv: string }) => {
      const created = createCustomProvider(input);
      setAiSettings((prev) => ({
        ...prev,
        providers: [...prev.providers, created],
        fallbackOrder: [...prev.fallbackOrder, created.id],
      }));
    },
    []
  );

  const deleteProvider = useCallback((providerId: string) => {
    setAiSettings((prev) => ({
      ...prev,
      providers: prev.providers.filter((p) => p.id !== providerId),
      fallbackOrder: prev.fallbackOrder.filter((id) => id !== providerId),
      manualProviderId: prev.manualProviderId === providerId ? null : prev.manualProviderId,
      manualModelId: prev.manualProviderId === providerId ? null : prev.manualModelId,
    }));
  }, []);

  const moveProviderPriority = useCallback((providerId: string, direction: 'up' | 'down') => {
    setAiSettings((prev) => {
      const order = [...prev.fallbackOrder];
      const idx = order.indexOf(providerId);
      if (idx === -1) return prev;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= order.length) return prev;
      [order[idx], order[target]] = [order[target], order[idx]];
      return { ...prev, fallbackOrder: order };
    });
  }, []);

  const setRoutingMode = useCallback((mode: RoutingMode) => {
    setAiSettings((prev) => ({ ...prev, routingMode: mode }));
  }, []);

  const setManualTarget = useCallback((providerId: string | null, modelId: string | null) => {
    setAiSettings((prev) => ({
      ...prev,
      routingMode: providerId ? 'manual' : 'auto',
      manualProviderId: providerId,
      manualModelId: modelId,
    }));
  }, []);

  const pingProvider = useCallback(
    async (providerId: string): Promise<ProviderPingResult> => {
      const provider = aiSettings.providers.find((p) => p.id === providerId);
      if (!provider) {
        return { ok: false, latencyMs: 0, message: 'Không tìm thấy Provider' };
      }
      setProviderPingMap((prev) => ({ ...prev, [providerId]: { status: 'pinging' } }));
      const result = await testProviderConnection(provider);
      setProviderPingMap((prev) => ({
        ...prev,
        [providerId]: { status: result.ok ? 'ok' : 'fail', result },
      }));
      return result;
    },
    [aiSettings.providers]
  );

  const sendChatPrompt = useCallback(
    async (prompt: string, includeActiveDocContext = true) => {
      const trimmed = prompt.trim();
      if (!trimmed || isGenerating) return;

      setCopilotOpen(true);

      const userMsg: CopilotMessage = {
        id: `msg-u-${Date.now().toString(36)}`,
        role: 'user',
        content: trimmed,
        createdAt: nowVnShort(),
      };
      setChatMessages((prev) => [...prev, userMsg]);
      setIsGenerating(true);

      const docText = includeActiveDocContext && activeDocument ? serializeDocumentForAi(activeDocument) : '';
      const systemContext = [
        'Bạn là RON-SHO AIOS Co-Pilot hỗ trợ điều hành hệ thống đa tác nhân.',
        `Trạng thái Snapshot hiện tại: Mode=${snapshot.meta.dataMode}, Total Works=${snapshot.counts.totalWorks} (${snapshot.counts.accepted} ACCEPTED, ${snapshot.counts.done} DONE, ${snapshot.counts.verified} VERIFIED, ${snapshot.counts.holdPending} HOLD), Needs Ron=${snapshot.counts.needsRon}, Verifier Queue=${snapshot.counts.openVerifierQueue}, P0 Gaps=${snapshot.gaps.filter((g) => g.severity === 'P0').length}, E2E=${snapshot.meta.globalE2ECoverage}.`,
        docText ? `\nNgữ cảnh tài liệu đang mở:\n${docText.slice(0, 3200)}` : '',
      ].join('\n');

      const turns: ChatTurnMessage[] = [
        { role: 'system', content: systemContext },
        ...chatMessages
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .slice(-6)
          .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
        { role: 'user', content: trimmed },
      ];

      try {
        const res = await executeWithFallback(aiSettings, turns, docText.length);
        if (res.ok) {
          setChatMessages((prev) => [
            ...prev,
            {
              id: `msg-a-${Date.now().toString(36)}`,
              role: 'assistant',
              content: res.content,
              createdAt: nowVnShort(),
              providerName: res.providerName,
              modelId: res.modelId,
              tier: res.tier,
              latencyMs: res.latencyMs,
              fallbackTrace: res.fallbackTrace,
            },
          ]);
        } else {
          setChatMessages((prev) => [
            ...prev,
            {
              id: `msg-e-${Date.now().toString(36)}`,
              role: 'system-notice',
              content: res.errorMessage ?? 'Không thể kết nối AI Provider.',
              createdAt: nowVnShort(),
              tier: res.tier,
              fallbackTrace: res.fallbackTrace,
              errorCode: res.code,
            },
          ]);
        }
      } finally {
        setIsGenerating(false);
      }
    },
    [aiSettings, activeDocument, chatMessages, isGenerating, snapshot]
  );

  const clearChat = useCallback(() => {
    setChatMessages([
      {
        id: `welcome-${Date.now().toString(36)}`,
        role: 'assistant',
        createdAt: nowVnShort(),
        content: 'Đã làm mới cuộc trò chuyện. Sẵn sàng hỗ trợ điều hành RON-SHO AIOS.',
      },
    ]);
  }, []);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      surface,
      setSurface,
      openSystemModule,
      documents,
      activeDocId,
      activeDocument,
      openDocument,
      createDocument,
      updateDocumentTitle,
      toggleDocFavorite,
      toggleDocFullWidth,
      updateDocBlock,
      insertDocBlockAfter,
      deleteDocBlock,
      viewportWidth,
      sidebarWidth,
      effectiveSidebarWidth: safePanes.sidebarWidth,
      copilotOpen,
      copilotWidth,
      effectiveCopilotWidth: safePanes.copilotWidth,
      canDockCopilot: safePanes.canDockCopilot,
      mobileSidebarOpen,
      setMobileSidebarOpen,
      setCopilotOpen,
      toggleCopilot,
      resizeSidebar,
      resetSidebarWidth,
      resizeCopilot,
      resetCopilotWidth,
      aiSettings,
      providerPingMap,
      chatMessages,
      isGenerating,
      updateProvider,
      addCustomProvider,
      deleteProvider,
      moveProviderPriority,
      setRoutingMode,
      setManualTarget,
      pingProvider,
      sendChatPrompt,
      clearChat,
    }),
    [
      surface,
      openSystemModule,
      documents,
      activeDocId,
      activeDocument,
      openDocument,
      createDocument,
      updateDocumentTitle,
      toggleDocFavorite,
      toggleDocFullWidth,
      updateDocBlock,
      insertDocBlockAfter,
      deleteDocBlock,
      viewportWidth,
      sidebarWidth,
      safePanes.sidebarWidth,
      copilotOpen,
      copilotWidth,
      safePanes.copilotWidth,
      safePanes.canDockCopilot,
      mobileSidebarOpen,
      toggleCopilot,
      resizeSidebar,
      resetSidebarWidth,
      resizeCopilot,
      resetCopilotWidth,
      aiSettings,
      providerPingMap,
      chatMessages,
      isGenerating,
      updateProvider,
      addCustomProvider,
      deleteProvider,
      moveProviderPriority,
      setRoutingMode,
      setManualTarget,
      pingProvider,
      sendChatPrompt,
      clearChat,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}

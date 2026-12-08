import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  ArrowUp,
  BookmarkPlus,
  Brain,
  Check,
  Copy,
  FilePlus2,
  FileText,
  KeyRound,
  Layers,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Terminal,
  Trash2,
  Undo2,
  Wrench,
} from 'lucide-react';
import { useSteward, SAFE_STEWARD_SKILLS, type SafeSkillId } from '../state/StewardContext';
import { useControlCenter } from '../state/ControlCenterContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { useSettings } from '../state/SettingsContext';
import { StewardModelBar } from '../components/steward/StewardModelBar';
import {
  ASSISTANT_INTERACTION_MODES,
  filterConversations,
  type CapabilityStatus,
  type StewardMemoryCategory,
} from '../data/stewardWorkspace';
import { StewardGlyph } from '../components/steward/StewardGlyph';
import { StewardMarkdown } from '../components/steward/StewardMarkdown';
import { ModelSelectorMenu } from '../components/steward/ModelSelectorMenu';

type WorkspaceTab = 'chat' | 'capabilities' | 'memory' | 'cli';

interface CliStatusPayload {
  readyForLogin: boolean;
  passcodeSource: 'env' | 'claimed' | 'unconfigured';
  canClaimInitialPasscode: boolean;
  lastSyncUtc: string;
  activeModule: string;
  dataMode: string;
  memoryCount: number;
  noteCount: number;
}

interface CliLogEntry {
  id: string;
  role: 'cmd' | 'out' | 'err';
  text: string;
  ts: string;
}

const MEMORY_CATEGORY_LABELS: Record<StewardMemoryCategory, string> = {
  OWNER_PROFILE: 'Hồ sơ Anh Ron',
  SYSTEM_ARCH: 'Kiến trúc Nhà',
  LONG_TERM_FACT: 'Tri thức dài hạn',
  DIAGNOSTIC_NOTE: 'Chẩn đoán & Nút bấm',
};

function statusTextClass(status: CapabilityStatus): string {
  switch (status) {
    case 'LIVE':
      return 'text-emerald-400';
    case 'PARTIAL':
      return 'text-amber-400';
    case 'NOT_CONNECTED':
      return 'text-[var(--data-coral)]';
    default:
      return 'text-[var(--text-muted)]';
  }
}

export const M17AiSteward: React.FC = () => {
  const {
    conversations,
    activeConversation,
    interactionMode,
    setInteractionMode,
    activeAgentId,
    setActiveAgentId,
    createConversation,
    selectConversation,
    toggleArchiveConversation,
    deleteConversation,
    sendMessage,
    regenerateMessage,
    isSending,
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
    selectNote,
    pasteMessageToNote,
    createNoteFromMessage,
    undoArtifactLink,
    cliToken,
    setCliToken,
    discoveredCapabilities,
    refreshCapabilities,
    capabilityMatrix,
    platformConfig,
    lastExecutionMeta,
  } = useSteward();

  const { navigate } = useControlCenter();
  const { diagnosticReport, connectionBadge } = useAiosAdapter();
  const { openSettings } = useSettings();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');
  const [mobileChatDrawer, setMobileChatDrawer] = useState<'none' | 'threads' | 'context'>('none');
  const [chatTemperature, setChatTemperature] = useState<number>(0.5);
  const [threadQuery, setThreadQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [capFilter, setCapFilter] = useState<'ALL' | CapabilityStatus>('ALL');
  const [runningSkillId, setRunningSkillId] = useState<SafeSkillId | null>(null);

  // Memory form
  const [memCategory, setMemCategory] = useState<StewardMemoryCategory>('LONG_TERM_FACT');
  const [memTitle, setMemTitle] = useState('');
  const [memContent, setMemContent] = useState('');
  const [memPinned, setMemPinned] = useState(true);

  // CLI state
  const [cliStatus, setCliStatus] = useState<CliStatusPayload | null>(null);
  const [cliPasscode, setCliPasscode] = useState('');
  const [cliAuthMsg, setCliAuthMsg] = useState<string | null>(null);
  const [cliInput, setCliInput] = useState('');
  const [cliBusy, setCliBusy] = useState(false);
  const [cliLogs, setCliLogs] = useState<CliLogEntry[]>([
    {
      id: 'boot-1',
      role: 'out',
      text: 'RON-SHO Resident Steward CLI ready. Đăng nhập bằng CLI Passcode để gọi /health, /buttons, /memory, /notes hoặc chat trực tiếp.',
      ts: new Date().toISOString().slice(11, 19),
    },
  ]);

  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [activeConversation.messages.length, isSending]);

  const fetchCliStatus = async () => {
    try {
      const res = await fetch('/api/ai/steward/cli/status');
      if (res.ok) {
        setCliStatus((await res.json()) as CliStatusPayload);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (activeTab === 'cli') {
      void fetchCliStatus();
    }
  }, [activeTab]);

  const filteredThreads = useMemo(
    () => filterConversations(conversations, threadQuery, showArchived),
    [conversations, threadQuery, showArchived]
  );

  const threadArtifacts = useMemo(
    () =>
      activeConversation.messages
        .filter((m) => m.artifactLink && !m.artifactLink.undone)
        .map((m) => m.artifactLink!),
    [activeConversation.messages]
  );

  const filteredCapabilities = useMemo(
    () =>
      capFilter === 'ALL'
        ? capabilityMatrix
        : capabilityMatrix.filter((c) => c.status === capFilter),
    [capFilter, capabilityMatrix]
  );

  const capCounts = useMemo(
    () => ({
      LIVE: capabilityMatrix.filter((c) => c.status === 'LIVE').length,
      PARTIAL: capabilityMatrix.filter((c) => c.status === 'PARTIAL').length,
      NOT_CONNECTED: capabilityMatrix.filter((c) => c.status === 'NOT_CONNECTED').length,
      UNKNOWN: capabilityMatrix.filter((c) => c.status === 'UNKNOWN').length,
    }),
    [capabilityMatrix]
  );

  const handleChatSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!draft.trim() || isSending) return;
    const text = draft;
    setDraft('');
    void sendMessage(text, { temperature: chatTemperature });
  };

  const handleRunSkill = async (skillId: SafeSkillId) => {
    setRunningSkillId(skillId);
    try {
      await executeSafeSkill(skillId);
    } finally {
      setRunningSkillId(null);
    }
  };

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memContent.trim()) return;
    addMemory(memCategory, memTitle || 'Ghi nhớ hệ thống', memContent, memPinned);
    setMemTitle('');
    setMemContent('');
  };

  const handleCliAuth = async (action: 'claim' | 'login') => {
    if (cliPasscode.trim().length < 6) {
      setCliAuthMsg('Passcode cần tối thiểu 6 ký tự.');
      return;
    }
    setCliAuthMsg(null);
    try {
      const res = await fetch(`/api/ai/steward/cli/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: cliPasscode.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.ok || !data.token) {
        setCliAuthMsg(data.error || `HTTP ${res.status}`);
        return;
      }
      setCliToken(data.token);
      setCliPasscode('');
      setCliAuthMsg(action === 'claim' ? 'Đã tạo passcode lần đầu & mở phiên CLI (lưu trong RAM).' : 'Đã đăng nhập phiên CLI thành công.');
      void fetchCliStatus();
      void refreshCapabilities();
    } catch (err) {
      setCliAuthMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCliCommand = async (rawCmd: string) => {
    const cmd = rawCmd.trim();
    if (!cmd || cliBusy) return;
    if (!cliToken) {
      setCliLogs((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'err', text: 'Chưa đăng nhập CLI. Hãy nhập Passcode phía trên trước.', ts: new Date().toISOString().slice(11, 19) },
      ]);
      return;
    }
    setCliInput('');
    setCliBusy(true);
    setCliLogs((prev) => [
      ...prev,
      { id: `c-${Date.now()}`, role: 'cmd', text: `ronsho-ai> ${cmd}`, ts: new Date().toISOString().slice(11, 19) },
    ]);
    try {
      const res = await fetch('/api/ai/steward/cli/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cliToken}`,
        },
        body: JSON.stringify({ message: cmd }),
      });
      const data = (await res.json()) as { ok?: boolean; reply?: string; error?: string };
      if (!res.ok || !data.ok) {
        setCliLogs((prev) => [
          ...prev,
          { id: `err-${Date.now()}`, role: 'err', text: data.error || `HTTP ${res.status}`, ts: new Date().toISOString().slice(11, 19) },
        ]);
      } else {
        setCliLogs((prev) => [
          ...prev,
          { id: `out-${Date.now()}`, role: 'out', text: data.reply || '(empty)', ts: new Date().toISOString().slice(11, 19) },
        ]);
      }
    } catch (err) {
      setCliLogs((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, role: 'err', text: err instanceof Error ? err.message : String(err), ts: new Date().toISOString().slice(11, 19) },
      ]);
    } finally {
      setCliBusy(false);
    }
  };

  const tabItems: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
    { id: 'chat', label: 'Khung Chat AI', icon: <StewardGlyph size={14} variant="plain" /> },
    { id: 'capabilities', label: 'Năng lực & Thực thi (30)', icon: <Wrench className="w-3.5 h-3.5" /> },
    { id: 'memory', label: 'Bộ nhớ & Cấu hình', icon: <Brain className="w-3.5 h-3.5" /> },
    { id: 'cli', label: 'CLI & Terminal', icon: <Terminal className="w-3.5 h-3.5" /> },
  ];

  return (
    <div data-testid="m17-ai-steward-workspace" className="py-2 md:py-4 space-y-2 md:space-y-4">
      {/* Compact Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 md:gap-3 pb-2 md:pb-3 border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-3 min-w-0">
          <StewardGlyph size={34} />
          <div className="min-w-0">
            <h1 className="font-display text-[20px] font-bold text-[var(--text-primary)] leading-tight truncate">
              {assistantConfig.assistantName}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-muted)] mt-0.5">
              <span>{assistantConfig.roleTitle}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tech tabular-nums">
                {connectionBadge === 'LIVE_AIOS_DB' ? 'LIVE AIOS.db' : connectionBadge === 'UNKNOWN_OFFLINE' ? 'UNKNOWN' : 'DEMO'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tech tabular-nums">
                {diagnosticReport.healthy_count}/{diagnosticReport.button_probes.length + diagnosticReport.workflow_pipelines.length} hạng mục khỏe
              </span>
              {lastExecutionMeta && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tech text-[var(--accent-kicker)]">
                    Model: {lastExecutionMeta.executedModel}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] w-full sm:w-auto overflow-x-auto flex-nowrap md:flex-wrap">
            {tabItems.map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`m17-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`h-8 px-2.5 sm:px-3 rounded-[var(--ui-radius-xs)] text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openSettings('ai-providers')}
            className="h-8 md:h-9 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-[12px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>AI Settings</span>
          </button>
        </div>
      </div>

      {/* TAB 1: KHUNG CHAT AI (Mobile-First Full-Width Chat + Desktop 3-Pane) */}
      {activeTab === 'chat' && (
        <div className="space-y-2 lg:space-y-0">
          {/* Mobile Pane Switcher: Chat is active by default; Threads & Context toggle on demand */}
          <div className="flex lg:hidden items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMobileChatDrawer(mobileChatDrawer === 'threads' ? 'none' : 'threads')}
              className={`flex-1 h-9 px-2.5 rounded-lg border text-[12.5px] font-semibold transition-colors cursor-pointer ${
                mobileChatDrawer === 'threads'
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--accent-kicker)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              Hội thoại ({filteredThreads.length})
            </button>
            <button
              type="button"
              onClick={() => setMobileChatDrawer('none')}
              className={`flex-1 h-9 px-2.5 rounded-lg border text-[12.5px] font-semibold transition-colors cursor-pointer ${
                mobileChatDrawer === 'none'
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--accent-kicker)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              Khung Chat
            </button>
            <button
              type="button"
              onClick={() => setMobileChatDrawer(mobileChatDrawer === 'context' ? 'none' : 'context')}
              className={`flex-1 h-9 px-2.5 rounded-lg border text-[12.5px] font-semibold transition-colors cursor-pointer ${
                mobileChatDrawer === 'context'
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--accent-kicker)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              Ngữ cảnh
            </button>
          </div>

        <div className="grid grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)_280px] gap-4 md:min-h-[calc(100vh-235px)] lg:min-h-[calc(100vh-195px)]">
          {/* Left Pane: Threads & Checkpoints */}
          <aside className={`${mobileChatDrawer === 'threads' ? 'flex' : 'hidden lg:flex'} rounded-[var(--ui-radius)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex-col overflow-hidden`}>
            <div className="p-2.5 border-b border-[var(--border-hairline)] space-y-2">
              <button
                type="button"
                onClick={() => createConversation()}
                className="w-full h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Cuộc trò chuyện mới</span>
              </button>
              <div className="flex items-center gap-1.5 h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                <input
                  type="text"
                  value={threadQuery}
                  onChange={(e) => setThreadQuery(e.target.value)}
                  placeholder="Tìm hội thoại..."
                  className="w-full bg-transparent text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-3">
              <div className="space-y-0.5">
                <div className="px-2 py-1 flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
                  <span>{showArchived ? 'Đã lưu trữ' : 'Gần đây'}</span>
                  <button
                    type="button"
                    onClick={() => setShowArchived((v) => !v)}
                    className="text-[10.5px] text-[var(--accent-kicker)] hover:underline cursor-pointer"
                  >
                    {showArchived ? 'Hoạt động' : 'Archived'}
                  </button>
                </div>
                {filteredThreads.map((conv) => {
                  const active = conv.id === activeConversation.id;
                  return (
                    <div
                      key={conv.id}
                      className={`group flex items-center gap-1 px-2 py-1.5 rounded-[var(--ui-radius-xs)] transition-colors ${
                        active
                          ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectConversation(conv.id)}
                        className="flex-1 min-w-0 text-left text-[12.5px] truncate cursor-pointer"
                      >
                        {conv.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleArchiveConversation(conv.id)}
                        aria-label={`Lưu trữ ${conv.title}`}
                        className="p-1 opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Archive className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Xác nhận xóa hội thoại "${conv.title}"?`)) {
                            deleteConversation(conv.id);
                          }
                        }}
                        aria-label={`Xóa ${conv.title}`}
                        className="p-1 opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--data-coral)] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Saved Checkpoints for Continuity */}
              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
                <div className="px-2 flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
                  <span>Checkpoints ({checkpoints.length})</span>
                  <button
                    type="button"
                    onClick={() => saveCheckpoint()}
                    className="text-[10.5px] text-[var(--accent-kicker)] hover:underline cursor-pointer"
                  >
                    + Lưu
                  </button>
                </div>
                {checkpoints.length === 0 ? (
                  <p className="px-2 text-[11.5px] text-[var(--text-muted)]">
                    Chưa có Checkpoint. Lưu để quay lại đúng ngữ cảnh &amp; Context Basket sau này.
                  </p>
                ) : (
                  checkpoints.slice(0, 6).map((cp) => (
                    <div
                      key={cp.id}
                      className="p-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1"
                    >
                      <div className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate">
                        {cp.title}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10.5px]">
                        <button
                          type="button"
                          onClick={() => resumeCheckpoint(cp.id)}
                          className="text-[var(--accent-kicker)] hover:underline font-medium cursor-pointer"
                        >
                          Tiếp tục →
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Xác nhận xóa Checkpoint "${cp.title}"?`)) {
                              deleteCheckpoint(cp.id);
                            }
                          }}
                          className="text-[var(--text-muted)] hover:text-[var(--data-coral)] cursor-pointer"
                        >
                          Xóa
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>

          {/* Center Pane: Spacious Chat Stream & Smart Composer */}
          <section className={`${mobileChatDrawer === 'none' ? 'flex' : 'hidden lg:flex'} rounded-[var(--ui-radius)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex-col overflow-hidden min-w-0`}>
            {/* Inline Provider, Model & Options Control Bar */}
            <StewardModelBar
              temperature={chatTemperature}
              onTemperatureChange={setChatTemperature}
            />

            {/* Agent & Mode Strip */}
            <div className="px-3 md:px-4 py-1.5 md:py-2 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-1.5 md:gap-2 bg-[var(--bg-canvas)]/40 min-w-0 max-w-full overflow-hidden">
              <div className="flex items-center gap-2 min-w-0 max-w-full">
                <label className="text-[11.5px] text-[var(--text-muted)] shrink-0">Agent:</label>
                <select
                  aria-label="Chọn hồ sơ Agent"
                  value={activeAgentId}
                  onChange={(e) => setActiveAgentId(e.target.value)}
                  className="w-full sm:w-auto max-w-full min-w-0 truncate h-7 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-primary)] outline-none"
                >
                  {platformConfig.agents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 7 Interaction Modes */}
              <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-0.5 md:pb-0 md:flex-wrap">
                {ASSISTANT_INTERACTION_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setInteractionMode(m.id)}
                    title={`${m.shortVi} — ${m.descVi}`}
                    className={`h-6 px-2 rounded-[var(--ui-radius-xs)] font-mono-tech text-[10.5px] font-semibold shrink-0 transition-colors cursor-pointer ${
                      interactionMode === m.id
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Messages */}
            <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-2.5 sm:p-5 space-y-2.5 sm:space-y-5 min-h-0 md:min-h-[380px]">
              {activeConversation.messages.length === 0 ? (
                <div className="max-w-2xl mx-auto py-1 md:py-8 space-y-2 md:space-y-5">
                  <div className="space-y-0.5 md:space-y-1">
                    <h2 className="font-display text-[15px] md:text-[22px] font-bold text-[var(--text-primary)]">
                      Anh muốn thực hiện công việc gì?
                    </h2>
                    <p className="text-[13px] md:text-[13.5px] text-[var(--text-secondary)] leading-relaxed hidden md:block">
                      Trợ lý kết nối trực tiếp dữ liệu điều hành RON-SHO, Self-Health 5-Trụ, Bộ nhớ dài hạn, Note AI và AI Platform Model Router. Mọi phán quyết T4 và kiểm chứng luôn tôn trọng chủ quyền của anh Ron.
                    </p>
                  </div>

                  <div className="flex md:grid md:grid-cols-2 overflow-x-auto gap-2 pb-1">
                    {[
                      {
                        title: 'Chẩn đoán nhà & nút bấm đang lỗi',
                        prompt: 'Chẩn đoán chi tiết toàn bộ hệ thống hiện tại: nút bấm nào đang SICK/DEGRADED, dịch vụ nào bất thường và cần bổ sung gì?',
                        mode: 'ANALYZE' as const,
                      },
                      {
                        title: 'Lập kế hoạch xử lý hồ sơ T4 & GP-07',
                        prompt: 'Lập kế hoạch ưu tiên xử lý các hồ sơ đang chờ Ron T4 và hàng đợi kiểm định GP-07 kèm checklist dán vào Note.',
                        mode: 'PLAN' as const,
                      },
                      {
                        title: 'Soạn sơ đồ kiến trúc & báo cáo',
                        prompt: 'Soạn bản tóm tắt kiến trúc 3 miền RON-SHO + sơ đồ ASCII đường ray tiến hóa để tôi lưu thành Artifact trong Note AI.',
                        mode: 'CREATE' as const,
                      },
                      {
                        title: 'Đối chiếu Expected / Actual',
                        prompt: 'Thực hiện kiểm chứng Expected vs Actual cho các Core Blocks và lỗ hổng P0 hiện có; chỉ rõ nguồn Evidence.',
                        mode: 'VERIFY' as const,
                      },
                    ].map((card, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setInteractionMode(card.mode);
                          void sendMessage(card.prompt, { modeOverride: card.mode, temperature: chatTemperature });
                        }}
                        className="shrink-0 w-[210px] md:w-auto p-2 md:p-3.5 rounded-[var(--ui-radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] text-left space-y-0.5 md:space-y-1 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] md:text-[13px] font-semibold text-[var(--text-primary)] truncate md:whitespace-normal">{card.title}</span>
                          <span className="font-mono-tech text-[10px] text-[var(--accent-kicker)] shrink-0">{card.mode}</span>
                        </div>
                        <p className="hidden md:block text-[12px] text-[var(--text-muted)] line-clamp-2">{card.prompt}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-5">
                  {activeConversation.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={msg.role === 'user' ? 'flex justify-end' : 'space-y-2.5'}
                    >
                      {msg.role === 'user' ? (
                        <div className="max-w-[80%] px-3.5 py-2.5 rounded-[var(--ui-radius)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[13.5px] text-[var(--text-primary)]">
                          {msg.content}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 font-mono-tech text-[11px] text-[var(--text-muted)]">
                            <span className="font-bold text-[var(--accent-kicker)]">RON-SHO ASSISTANT</span>
                            <span>·</span>
                            <span>{msg.mode || 'ASK'}</span>
                            {msg.model && (
                              <>
                                <span>·</span>
                                <span>{msg.model}</span>
                              </>
                            )}
                          </div>

                          <StewardMarkdown content={msg.content} />

                          {msg.executionReceipt && (
                            <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-strong)] space-y-1 text-[12px]">
                              <div className="flex items-center justify-between gap-2 font-mono-tech text-[11px]">
                                <span className="font-bold text-[var(--accent-kicker)]">
                                  {msg.executionReceipt.skillName}
                                </span>
                                <span>
                                  {msg.executionReceipt.status} · {msg.executionReceipt.dataSource}
                                </span>
                              </div>
                              <div className="font-mono-tech text-[11px] text-[var(--text-muted)] flex flex-wrap gap-4 tabular-nums">
                                <span>Work ID: {msg.executionReceipt.workId}</span>
                                <span>Actor ID: {msg.executionReceipt.actorId}</span>
                                <span>Run ID: {msg.executionReceipt.runId}</span>
                              </div>
                            </div>
                          )}

                          {msg.artifactLink && (
                            <div className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
                              <span className="text-[12px] text-[var(--text-primary)] truncate">
                                {msg.artifactLink.undone ? 'Đã hoàn tác dán vào Note' : msg.artifactLink.changeSummary}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    selectNote(msg.artifactLink!.noteId);
                                    navigate('M18_AI_NOTES');
                                  }}
                                  className="px-2.5 py-1 rounded-[var(--ui-radius-xs)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[11.5px] font-medium cursor-pointer"
                                >
                                  Mở Note
                                </button>
                                {!msg.artifactLink.undone && (
                                  <button
                                    type="button"
                                    onClick={() => undoArtifactLink(activeConversation.id, msg.id)}
                                    className="px-2 py-1 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Undo2 className="w-3 h-3" />
                                    <span>Hoàn tác</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => pasteMessageToNote(activeConversation.id, msg.id)}
                              className="px-2 py-1 rounded-[var(--ui-radius-xs)] text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Dán vào Note</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => createNoteFromMessage(activeConversation.id, msg.id)}
                              className="px-2 py-1 rounded-[var(--ui-radius-xs)] text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FilePlus2 className="w-3.5 h-3.5" />
                              <span>Tạo Artifact</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                addMemory(
                                  'LONG_TERM_FACT',
                                  `Ghi nhớ từ ${activeConversation.title.slice(0, 32)}`,
                                  msg.content.slice(0, 360),
                                  false
                                )
                              }
                              className="px-2 py-1 rounded-[var(--ui-radius-xs)] text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <BookmarkPlus className="w-3.5 h-3.5" />
                              <span>Lưu Bộ nhớ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void regenerateMessage(activeConversation.id, msg.id)}
                              className="px-2 py-1 rounded-[var(--ui-radius-xs)] text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Tạo lại</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(msg.content);
                                setCopiedId(msg.id);
                                window.setTimeout(() => setCopiedId(null), 1400);
                              }}
                              className="px-2 py-1 rounded-[var(--ui-radius-xs)] text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copiedId === msg.id ? 'Đã chép' : 'Sao chép'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  {isSending && (
                    <div className="font-mono-tech text-[12px] text-[var(--text-muted)]">
                      Đang thực thi Model Router &amp; đối chiếu nguồn dữ liệu...
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Composer sticky above MobileBottomNav on mobile for instant 1-thumb access */}
            <div className="sticky bottom-[68px] md:static z-20 p-2.5 sm:p-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              <form
                onSubmit={handleChatSubmit}
                className="max-w-3xl mx-auto rounded-[var(--ui-radius)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2.5 md:p-3 space-y-1.5 md:space-y-2.5 focus-within:border-[var(--accent-primary)] transition-colors"
              >
                <textarea
                  rows={2}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleChatSubmit();
                    }
                  }}
                  placeholder="Anh muốn thực hiện công việc gì? (gõ /audit-health, /probe-bridge, /dispatch-a2a, /verify-expected...)"
                  aria-label="Nhập yêu cầu cho RON-SHO Assistant"
                  className="w-full bg-transparent text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none resize-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11.5px] text-[var(--text-muted)]">
                    <span className="font-mono-tech">Chế độ: {interactionMode}</span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => saveCheckpoint()}
                      className="hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Checkpoint</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <ModelSelectorMenu align="right" />
                    <button
                      type="submit"
                      disabled={!draft.trim() || isSending}
                      aria-label="Gửi tin nhắn"
                      className="w-8 h-8 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] disabled:opacity-40 hover:opacity-90 inline-flex items-center justify-center cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </section>

          {/* Right Pane: Artifacts & House Health */}
          <aside className={`${mobileChatDrawer === 'context' ? 'block' : 'hidden lg:block'} rounded-[var(--ui-radius)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-4 overflow-y-auto`}>
            <div className="space-y-2 pb-3 border-b border-[var(--border-hairline)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-[var(--text-primary)]">Sức khỏe Nhà (M16)</span>
                <span className="font-mono-tech text-[11px] tabular-nums text-[var(--accent-kicker)]">
                  {diagnosticReport.healthy_count}/{diagnosticReport.button_probes.length + diagnosticReport.workflow_pipelines.length}
                </span>
              </div>
              <div className="text-[12px] text-[var(--text-secondary)] space-y-1">
                <div>Nút lỗi (SICK): <strong className="font-mono-tech tabular-nums text-[var(--text-primary)]">{diagnosticReport.sick_count}</strong></div>
                <div>Cảnh báo (DEGRADED): <strong className="font-mono-tech tabular-nums text-[var(--text-primary)]">{diagnosticReport.degraded_count}</strong></div>
                <div>UNKNOWN: <strong className="font-mono-tech tabular-nums text-[var(--text-primary)]">{diagnosticReport.button_probes.filter((p) => p.health === 'UNKNOWN').length}</strong></div>
              </div>
              <button
                type="button"
                onClick={() => void handleRunSkill('audit-health')}
                disabled={runningSkillId === 'audit-health'}
                className="w-full h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-primary)] cursor-pointer"
              >
                {runningSkillId === 'audit-health' ? 'Đang kiểm định...' : 'Chẩn đoán toàn bộ nút lỗi'}
              </button>
            </div>

            <div className="space-y-2 pb-3 border-b border-[var(--border-hairline)]">
              <div className="flex items-center justify-between text-[12.5px] font-bold text-[var(--text-primary)]">
                <span>Artifacts phiên này</span>
                <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">{threadArtifacts.length}</span>
              </div>
              {threadArtifacts.length === 0 ? (
                <p className="text-[12px] text-[var(--text-muted)]">
                  Bấm "Dán vào Note" hoặc "Tạo Artifact" dưới bất kỳ câu trả lời nào để lưu kết quả tại đây.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {threadArtifacts.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => {
                        selectNote(art.noteId);
                        navigate('M18_AI_NOTES');
                      }}
                      className="w-full p-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-left cursor-pointer"
                    >
                      <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate">{art.noteTitle}</div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">{art.changeSummary}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-[12.5px] font-bold text-[var(--text-primary)]">Truy cập nhanh</div>
              <button
                type="button"
                onClick={() => navigate('M18_AI_NOTES')}
                className="w-full px-2.5 py-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[12px] text-[var(--text-primary)] text-left flex items-center justify-between cursor-pointer"
              >
                <span>Mở Note AI &amp; Canvas (AI-02)</span>
                <span>→</span>
              </button>
              <button
                type="button"
                onClick={() => openSettings('ai-routing')}
                className="w-full px-2.5 py-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[12px] text-[var(--text-primary)] text-left flex items-center justify-between cursor-pointer"
              >
                <span>Cấu hình Model Routing</span>
                <span>→</span>
              </button>
            </div>
          </aside>
        </div>
        </div>
      )}

      {/* TAB 2: 30-CAPABILITY MATRIX & SAFE SKILL EXECUTION */}
      {activeTab === 'capabilities' && (
        <div className="space-y-5">
          {/* Authorized Skill Executor Strip */}
          <section className="rounded-[var(--ui-radius)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-bold text-[var(--text-primary)]">
                  Thực thi Skill &amp; Công cụ được cấp quyền (Sandbox / Read-Probe)
                </h2>
                <p className="text-[12.5px] text-[var(--text-secondary)]">
                  Mọi lần chạy sinh Work ID, Actor ID, Run ID và gắn nhãn trung thực LIVE / DEMO / UNKNOWN (không tự ACCEPT T4).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {SAFE_STEWARD_SKILLS.map((sk) => (
                <div
                  key={sk.id}
                  className="p-3 rounded-[var(--ui-radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tech">
                      <span className="text-[var(--accent-kicker)] font-bold">{sk.slash}</span>
                      <span className="text-[var(--text-muted)]">{sk.authorityLevel}</span>
                    </div>
                    <div className="text-[13px] font-semibold text-[var(--text-primary)]">{sk.label}</div>
                    <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">{sk.description}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)]">
                    <span className="text-[11px] text-[var(--text-muted)] truncate">{sk.targetSystem}</span>
                    <button
                      type="button"
                      data-testid={`run-skill-${sk.id}`}
                      disabled={runningSkillId !== null}
                      onClick={() => void handleRunSkill(sk.id)}
                      className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold inline-flex items-center gap-1 hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      <Play className="w-3 h-3" />
                      <span>{runningSkillId === sk.id ? 'Đang chạy...' : 'Chạy Skill'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Live Execution Receipts Table */}
            {executionReceipts.length > 0 && (
              <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                  Biên lai thực thi gần đây ({executionReceipts.length})
                </div>
                <div className="overflow-x-auto rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)]">
                  <table className="w-full text-left border-collapse text-[12px]">
                    <thead>
                      <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                        <th className="px-3 py-2 font-semibold">Work ID</th>
                        <th className="px-3 py-2 font-semibold">Actor ID</th>
                        <th className="px-3 py-2 font-semibold">Run ID</th>
                        <th className="px-3 py-2 font-semibold">Trạng thái</th>
                        <th className="px-3 py-2 font-semibold">Kết quả &amp; Evidence</th>
                      </tr>
                    </thead>
                    <tbody>
                      {executionReceipts.slice(0, 8).map((r) => (
                        <tr key={r.id} className="border-b border-[var(--border-hairline)] last:border-b-0">
                          <td className="px-3 py-2 font-mono-tech text-[11px] text-[var(--accent-kicker)] whitespace-nowrap">{r.workId}</td>
                          <td className="px-3 py-2 font-mono-tech text-[11px] text-[var(--text-primary)] whitespace-nowrap">{r.actorId}</td>
                          <td className="px-3 py-2 font-mono-tech text-[11px] text-[var(--text-secondary)] whitespace-nowrap">{r.runId}</td>
                          <td className="px-3 py-2 font-mono-tech text-[11px] whitespace-nowrap">
                            {r.status} · {r.dataSource}
                          </td>
                          <td className="px-3 py-2 text-[var(--text-secondary)]">{r.summary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          {/* 30-Capability TruthGuard Audit Matrix */}
          <section className="rounded-[var(--ui-radius)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-bold text-[var(--text-primary)]">
                  Ma trận đối chiếu 30 năng lực Workspace Agent
                </h2>
                <div className="text-[12px] text-[var(--text-muted)] font-mono-tech tabular-nums mt-0.5">
                  LIVE: {capCounts.LIVE} · PARTIAL: {capCounts.PARTIAL} · NOT_CONNECTED: {capCounts.NOT_CONNECTED} · UNKNOWN: {capCounts.UNKNOWN}
                </div>
              </div>
              <div className="inline-flex items-center gap-1 p-0.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                {(['ALL', 'LIVE', 'PARTIAL', 'NOT_CONNECTED', 'UNKNOWN'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setCapFilter(st)}
                    className={`h-7 px-2.5 rounded-[var(--ui-radius-xs)] font-mono-tech text-[10.5px] font-semibold cursor-pointer ${
                      capFilter === st
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)]">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead>
                  <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                    <th className="px-3 py-2 font-mono-tech text-[11px]">#</th>
                    <th className="px-3 py-2 font-semibold">Nhóm</th>
                    <th className="px-3 py-2 font-semibold">Năng lực</th>
                    <th className="px-3 py-2 font-semibold">Trạng thái</th>
                    <th className="px-3 py-2 font-semibold">Thành phần thực tế</th>
                    <th className="px-3 py-2 font-semibold">Ghi chú kiểm chứng</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCapabilities.map((item) => (
                    <tr key={item.num} className="border-b border-[var(--border-hairline)] last:border-b-0">
                      <td className="px-3 py-2 font-mono-tech text-[11px] text-[var(--text-muted)] tabular-nums">{item.num}</td>
                      <td className="px-3 py-2 text-[12px] text-[var(--text-muted)] whitespace-nowrap">{item.group}</td>
                      <td className="px-3 py-2 font-medium text-[var(--text-primary)]">{item.title}</td>
                      <td className={`px-3 py-2 font-mono-tech text-[11px] font-bold whitespace-nowrap ${statusTextClass(item.status)}`}>
                        {item.status}
                      </td>
                      <td className="px-3 py-2 font-mono-tech text-[11px] text-[var(--text-secondary)] whitespace-nowrap">{item.backingComponent}</td>
                      <td className="px-3 py-2 text-[12px] text-[var(--text-secondary)]">{item.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: MEMORY ARCHITECTURE & ASSISTANT CONFIGURATION */}
      {activeTab === 'memory' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4">
          {/* 4-Layer Memory List & Add Form */}
          <section className="rounded-[var(--ui-radius)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-bold text-[var(--text-primary)]">
                  Kiến trúc Bộ nhớ 4 tầng ({memories.length} mục)
                </h2>
                <p className="text-[12px] text-[var(--text-muted)]">
                  AI Memory != Current Truth — ký ức hỗ trợ ngữ cảnh nhưng mọi con số vận hành luôn đối chiếu từ AIOS.db / Self-Health.
                </p>
              </div>
            </div>

            <form onSubmit={handleAddMemory} className="p-3 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  aria-label="Phân loại bộ nhớ"
                  value={memCategory}
                  onChange={(e) => setMemCategory(e.target.value as StewardMemoryCategory)}
                  className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)] outline-none"
                >
                  {(Object.keys(MEMORY_CATEGORY_LABELS) as StewardMemoryCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {MEMORY_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={memTitle}
                  onChange={(e) => setMemTitle(e.target.value)}
                  placeholder="Tiêu đề ngắn gọn..."
                  className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)] outline-none"
                />
              </div>
              <textarea
                rows={2}
                value={memContent}
                onChange={(e) => setMemContent(e.target.value)}
                placeholder="Nội dung trợ lý cần ghi nhớ về anh Ron, kiến trúc hệ thống hoặc quy tắc vận hành..."
                className="w-full p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)] outline-none resize-none"
              />
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-[12px] text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={memPinned}
                    onChange={(e) => setMemPinned(e.target.checked)}
                  />
                  <span>Ghim ưu tiên trong mọi lượt hỏi</span>
                </label>
                <button
                  type="submit"
                  className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold hover:opacity-90 cursor-pointer"
                >
                  Lưu vào Bộ nhớ
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {memories.map((mem) => (
                <div
                  key={mem.id}
                  className="p-3 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-tech text-[10.5px] text-[var(--accent-kicker)] shrink-0">
                        {MEMORY_CATEGORY_LABELS[mem.category]}
                      </span>
                      <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                        {mem.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => togglePinMemory(mem.id)}
                        aria-label={`Ghim ${mem.title}`}
                        className={`p-1 cursor-pointer ${
                          mem.pinned ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Xác nhận xóa ghi nhớ "${mem.title}"?`)) {
                            deleteMemory(mem.id);
                          }
                        }}
                        aria-label={`Xóa ghi nhớ ${mem.title}`}
                        className="p-1 text-[var(--text-muted)] hover:text-[var(--data-coral)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{mem.content}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Right: Identity, Instructions & Discovered Capabilities */}
          <aside className="rounded-[var(--ui-radius)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-4">
            <div className="space-y-2.5 pb-3 border-b border-[var(--border-hairline)]">
              <h3 className="text-[14px] font-bold text-[var(--text-primary)]">Danh tính &amp; Chỉ dẫn trợ lý</h3>
              <label className="block space-y-1">
                <span className="text-[11.5px] text-[var(--text-muted)]">Tên hiển thị</span>
                <input
                  type="text"
                  value={assistantConfig.assistantName}
                  onChange={(e) => updateAssistantConfig({ assistantName: e.target.value })}
                  className="w-full h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)] outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] text-[var(--text-muted)]">Chỉ dẫn cá nhân (Instructions)</span>
                <textarea
                  rows={3}
                  value={assistantConfig.customInstructions}
                  onChange={(e) => updateAssistantConfig({ customInstructions: e.target.value })}
                  className="w-full p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)] outline-none resize-none"
                />
              </label>
              <label className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={assistantConfig.includeDiagnosticsInPrompt}
                  onChange={(e) => updateAssistantConfig({ includeDiagnosticsInPrompt: e.target.checked })}
                />
                <span>Tự nạp kết quả chẩn đoán nút bấm M16 vào ngữ cảnh</span>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[13.5px] font-bold text-[var(--text-primary)]">Khám phá Server thực tế</h3>
                <button
                  type="button"
                  onClick={() => void refreshCapabilities()}
                  className="text-[11px] text-[var(--accent-kicker)] hover:underline cursor-pointer"
                >
                  Làm mới
                </button>
              </div>
              {discoveredCapabilities ? (
                <div className="space-y-1.5 text-[12px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">Provider:</span>
                    <span className={`font-mono-tech font-bold ${statusTextClass(discoveredCapabilities.provider.status)}`}>
                      {discoveredCapabilities.provider.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">Model đang chạy:</span>
                    <span className="font-mono-tech text-[var(--text-primary)]">
                      {discoveredCapabilities.provider.activeModel ?? 'UNKNOWN'}
                    </span>
                  </div>
                  <div className="pt-2 space-y-1 border-t border-[var(--border-hairline)]">
                    {discoveredCapabilities.gateways.map((gw) => (
                      <div key={gw.id} className="flex items-center justify-between gap-2 text-[11.5px]">
                        <span className="text-[var(--text-secondary)] truncate">{gw.label}</span>
                        <span className={`font-mono-tech text-[10.5px] font-bold shrink-0 ${statusTextClass(gw.status)}`}>
                          {gw.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-[12px] text-[var(--text-muted)]">Đang quét năng lực server...</div>
              )}

              <button
                type="button"
                onClick={() => openSettings('ai-providers')}
                className="w-full mt-2 h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[12px] font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                Mở 12 mục AI Platform Settings →
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 4: STANDALONE CLI & TERMINAL ACCESS */}
      {activeTab === 'cli' && (
        <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-4">
          <section className="rounded-[var(--ui-radius)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-4">
            <div className="space-y-1">
              <h2 className="text-[15px] font-bold text-[var(--text-primary)] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>Đăng nhập CLI độc lập</span>
              </h2>
              <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                Khi giao diện đồ họa không truy cập được, anh Ron có thể nói chuyện trực tiếp với Người giữ nhà từ Terminal bằng lệnh chuẩn bên dưới.
              </p>
            </div>

            <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] space-y-1.5 text-[var(--text-primary)]">
              <div className="text-[var(--text-muted)]"># Chế độ tương tác liên tục</div>
              <div>npm run steward:cli</div>
              <div className="text-[var(--text-muted)] pt-1"># Hỏi nhanh 1 lệnh</div>
              <div className="break-all">npx tsx scripts/ronsho-cli.ts --ask "/buttons"</div>
            </div>

            <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Trạng thái CLI Gateway:</span>
                <span className="font-mono-tech font-bold text-[var(--accent-kicker)]">
                  {cliStatus?.readyForLogin ? `READY (${cliStatus.passcodeSource})` : 'CHỜ TẠO PASSCODE'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Phiên trình duyệt:</span>
                <span className={`font-mono-tech font-bold ${cliToken ? 'text-emerald-400' : 'text-[var(--text-muted)]'}`}>
                  {cliToken ? 'AUTHENTICATED (RAM)' : 'CHƯA ĐĂNG NHẬP'}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                  {cliStatus?.canClaimInitialPasscode
                    ? 'Tạo CLI Passcode lần đầu (tối thiểu 6 ký tự)'
                    : 'Nhập CLI Passcode để mở phiên'}
                </span>
                <input
                  type="password"
                  autoComplete="off"
                  value={cliPasscode}
                  onChange={(e) => setCliPasscode(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)] outline-none"
                />
              </label>
              <div className="flex items-center gap-2">
                {cliStatus?.canClaimInitialPasscode ? (
                  <button
                    type="button"
                    onClick={() => void handleCliAuth('claim')}
                    className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold cursor-pointer"
                  >
                    Thiết lập &amp; Đăng nhập CLI
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleCliAuth('login')}
                    className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold cursor-pointer"
                  >
                    Đăng nhập CLI
                  </button>
                )}
                {cliToken && (
                  <button
                    type="button"
                    onClick={() => setCliToken(null)}
                    className="h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-secondary)] cursor-pointer"
                  >
                    Đăng xuất
                  </button>
                )}
              </div>
              {cliAuthMsg && <div className="text-[11.5px] text-[var(--accent-kicker)]">{cliAuthMsg}</div>}
            </div>
          </section>

          {/* Interactive Web CLI Terminal */}
          <section className="rounded-[var(--ui-radius)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col overflow-hidden min-h-[440px]">
            <div className="px-3.5 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12px] font-mono-tech font-semibold text-[var(--text-primary)]">
                <Terminal className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>ronsho-steward-cli</span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {['/help', '/health', '/buttons', '/memory', '/notes'].map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => void handleCliCommand(cmd)}
                    className="px-2 py-0.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] font-mono-tech text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 p-3.5 overflow-y-auto font-mono-tech text-[12px] space-y-2">
              {cliLogs.map((entry) => (
                <pre
                  key={entry.id}
                  className={`whitespace-pre-wrap break-words leading-relaxed ${
                    entry.role === 'cmd'
                      ? 'text-[var(--accent-kicker)] font-semibold'
                      : entry.role === 'err'
                        ? 'text-[var(--data-coral)]'
                        : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {entry.text}
                </pre>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCliCommand(cliInput);
              }}
              className="p-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center gap-2"
            >
              <span className="font-mono-tech text-[12px] text-[var(--accent-kicker)] shrink-0">ronsho-ai&gt;</span>
              <input
                type="text"
                value={cliInput}
                onChange={(e) => setCliInput(e.target.value)}
                placeholder="Gõ /health, /buttons, /remember ... hoặc câu hỏi tự nhiên"
                className="flex-1 bg-transparent font-mono-tech text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
              />
              <button
                type="submit"
                disabled={cliBusy || !cliInput.trim()}
                className="h-7 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11.5px] font-semibold disabled:opacity-40 cursor-pointer"
              >
                {cliBusy ? '...' : 'Run'}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

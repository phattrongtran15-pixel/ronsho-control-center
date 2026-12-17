import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowUp,
  AtSign,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FilePlus2,
  FileText,
  Layers,
  Maximize2,
  MoreHorizontal,
  PanelRight,
  PictureInPicture2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings2,
  Slash,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useSteward, SAFE_STEWARD_SKILLS, type SafeSkillId } from '../../state/StewardContext';
import { useControlCenter, getModuleMeta } from '../../state/ControlCenterContext';
import { useAiosAdapter } from '../../state/AiosAdapterContext';
import { useA2AProtocol } from '../../state/A2AProtocolContext';
import { useSettings } from '../../state/SettingsContext';
import { resolveInspectorDetail } from '../../data/adapter';
import {
  ASSISTANT_INTERACTION_MODES,
  filterConversations,
  type AssistantInteractionMode,
  type StewardContextPin,
} from '../../data/stewardWorkspace';
import { StewardGlyph } from './StewardGlyph';
import { StewardMarkdown } from './StewardMarkdown';
import { ModelSelectorMenu } from './ModelSelectorMenu';
import { ProactiveAuditStrip } from './ProactiveAuditStrip';
import { formatAutoRouteBadge } from '../../utils/demandModeRouter';

interface StewardCompanionProps {
  variant: 'sidebar' | 'overlay';
}

export const StewardCompanion: React.FC<StewardCompanionProps> = ({ variant }) => {
  const {
    conversations,
    activeConversation,
    interactionMode,
    setInteractionMode,
    lastResolvedMode,
    proactiveAuditReport,
    isAuditingProactive,
    runProactiveAudit,
    remediateAuditFinding,
    rerunWithMode,
    dockMode,
    sidebarWidth,
    setSidebarWidth,
    setDockMode,
    openCompanion,
    closeCompanion,
    createConversation,
    selectConversation,
    toggleArchiveConversation,
    deleteConversation,
    sendMessage,
    regenerateMessage,
    isSending,
    contextBasket,
    pinContext,
    unpinContext,
    saveCheckpoint,
    executeSafeSkill,
    addMemory,
    notes,
    selectNote,
    pasteMessageToNote,
    createNoteFromMessage,
    undoArtifactLink,
  } = useSteward();

  const { snapshot, activeModule, selection, navigate } = useControlCenter();
  const { diagnosticReport, connectionBadge } = useAiosAdapter();
  const { dataset: a2aDataset } = useA2AProtocol();
  const { openSettings, settingsOpen, shortcutsOverlayOpen } = useSettings();

  const [draft, setDraft] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [skillOpen, setSkillOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [expandedEvidenceIds, setExpandedEvidenceIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [checkpointFlash, setCheckpointFlash] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const historyRef = useRef<HTMLDivElement | null>(null);
  const optionsRef = useRef<HTMLDivElement | null>(null);
  const isResizingRef = useRef(false);

  const currentModuleMeta = useMemo(() => getModuleMeta(activeModule), [activeModule]);
  const selectedEntity = useMemo(
    () => resolveInspectorDetail(snapshot, selection),
    [selection, snapshot]
  );

  const filteredThreads = useMemo(
    () => filterConversations(conversations, historyQuery, showArchived),
    [conversations, historyQuery, showArchived]
  );

  // Dynamic @Context mention candidates from real live state
  const mentionCandidates = useMemo<Array<Omit<StewardContextPin, 'id'>>>(() => {
    const src: 'LIVE' | 'DEMO' | 'UNKNOWN' =
      connectionBadge === 'LIVE_AIOS_DB'
        ? 'LIVE'
        : connectionBadge === 'UNKNOWN_OFFLINE'
          ? 'UNKNOWN'
          : 'DEMO';
    const list: Array<Omit<StewardContextPin, 'id'>> = [];
    snapshot.works.slice(0, 4).forEach((w) =>
      list.push({
        kind: 'WORK',
        refId: w.id,
        label: w.title,
        summary: `State=${w.state} · Owner=${w.ownerActorId}`,
        sourceState: src,
      })
    );
    a2aDataset.agents.slice(0, 3).forEach((a) =>
      list.push({
        kind: 'AGENT',
        refId: a.actor_id,
        label: a.display_name,
        summary: `Roles=${a.roles.join('/')} · Endpoint=${a.endpoint}`,
        sourceState: src,
      })
    );
    notes.slice(0, 3).forEach((n) =>
      list.push({
        kind: 'DOCUMENT',
        refId: n.id,
        label: n.title,
        summary: `Note AI (${n.blocks.length} blocks)`,
        sourceState: 'LIVE',
      })
    );
    SAFE_STEWARD_SKILLS.slice(0, 3).forEach((s) =>
      list.push({
        kind: 'SKILL',
        refId: s.id,
        label: s.label,
        summary: `${s.slash} · ${s.targetSystem}`,
        sourceState: 'LIVE',
      })
    );
    snapshot.gaps.slice(0, 2).forEach((g) =>
      list.push({
        kind: 'EVIDENCE',
        refId: g.id,
        label: g.title,
        summary: `Severity=${g.severity} · ${g.summary}`,
        sourceState: src,
      })
    );
    return list;
  }, [a2aDataset.agents, connectionBadge, notes, snapshot.gaps, snapshot.works]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeConversation.messages.length, isSending]);

  useEffect(() => {
    if (!historyOpen && !optionsOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (historyRef.current && !historyRef.current.contains(e.target as Node)) setHistoryOpen(false);
      if (optionsRef.current && !optionsRef.current.contains(e.target as Node)) setOptionsOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => {
      document.removeEventListener('mousedown', onDoc);
    };
  }, [historyOpen, optionsOpen]);

  // FE-P1-02: Escape dismisses open Steward sub-menus first, then closes StewardCompanion main panel
  useEffect(() => {
    const isActivePanel =
      (variant === 'sidebar' && dockMode === 'sidebar') ||
      (variant === 'overlay' && dockMode !== 'closed' && dockMode !== 'sidebar');
    if (!isActivePanel) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (settingsOpen || shortcutsOverlayOpen) return;
      if (historyOpen || optionsOpen || mentionOpen || skillOpen || modeMenuOpen) {
        setHistoryOpen(false);
        setOptionsOpen(false);
        setMentionOpen(false);
        setSkillOpen(false);
        setModeMenuOpen(false);
        return;
      }
      closeCompanion();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [
    variant,
    dockMode,
    settingsOpen,
    shortcutsOverlayOpen,
    historyOpen,
    optionsOpen,
    mentionOpen,
    skillOpen,
    modeMenuOpen,
    closeCompanion,
  ]);

  const resizeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      resizeCleanupRef.current?.();
      resizeCleanupRef.current = null;
    };
  }, []);

  // Drag-to-resize handler for right docked sidebar (340px - 580px)
  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    resizeCleanupRef.current?.();
    isResizingRef.current = true;
    const onMove = (ev: MouseEvent) => {
      if (!isResizingRef.current) return;
      const nextWidth = window.innerWidth - ev.clientX;
      setSidebarWidth(nextWidth);
    };
    const cleanup = () => {
      isResizingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', cleanup);
      if (resizeCleanupRef.current === cleanup) {
        resizeCleanupRef.current = null;
      }
    };
    resizeCleanupRef.current = cleanup;
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', cleanup);
  };

  const contextualPrompts = useMemo(() => {
    const list: Array<{ label: string; prompt: string; mode: AssistantInteractionMode }> = [
      {
        label: `Phân tích trang @${currentModuleMeta.label}`,
        prompt: `Phân tích trạng thái hiện tại của trang ${currentModuleMeta.label}, chỉ ra các điểm bất thường, rủi ro và hành động ưu tiên.`,
        mode: 'ANALYZE',
      },
      {
        label:
          diagnosticReport.sick_count > 0
            ? `Chẩn đoán ${diagnosticReport.sick_count} nút bấm & quy trình lỗi`
            : 'Kiểm tra sức khỏe nút bấm & 5-Trụ hệ thống',
        prompt:
          'Chẩn đoán chi tiết tình trạng sức khỏe toàn bộ nút bấm (UI Contracts) và quy trình 5-Trụ hiện tại; đề xuất điểm cần bổ sung.',
        mode: 'VERIFY',
      },
      {
        label: 'Soạn báo cáo điều hành ngắn vào Note',
        prompt:
          'Tổng hợp báo cáo điều hành ngắn gọn dựa trên dữ liệu sống hiện có (Work, T4 chờ duyệt, Core Blocks, Dịch vụ) để tôi dán vào Note AI.',
        mode: 'CREATE',
      },
    ];
    if (selectedEntity) {
      list.unshift({
        label: `Kiểm chứng Expected vs Actual cho ${selectedEntity.id}`,
        prompt: `Đối chiếu Expected vs Actual, blocker và Evidence cho đối tượng đang chọn ${selectedEntity.entityType} ${selectedEntity.id} (${selectedEntity.title}).`,
        mode: 'REVIEW',
      });
    }
    return list.slice(0, 4);
  }, [currentModuleMeta.label, diagnosticReport.sick_count, selectedEntity]);

  // Visibility routing between sidebar variant and overlay variant
  if (variant === 'sidebar') {
    if (dockMode !== 'sidebar') return null;
  } else {
    // overlay variant renders the minimized orb, floating card, or <lg fallback for sidebar mode
    if (dockMode === 'closed') {
      if (activeModule === 'M17_AI_STEWARD' || activeModule === 'M18_AI_NOTES') return null;
      return (
        <button
          type="button"
          data-testid="steward-companion-orb"
          onClick={() => openCompanion('sidebar')}
          aria-label="Mở RON-SHO Assistant (Alt+A)"
          title="RON-SHO Workspace Agent (Alt+A)"
          className="no-print fixed right-4 sm:right-5 bottom-[84px] md:bottom-11 z-40 w-12 h-12 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-strong)] hover:border-[var(--accent-primary)] shadow-2xl inline-flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
        >
          <StewardGlyph size={28} />
          {(diagnosticReport.sick_count + (proactiveAuditReport?.summary.totalFindings ?? 0)) > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--data-coral)] text-white font-mono-tech text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
              {diagnosticReport.sick_count + (proactiveAuditReport?.summary.totalFindings ?? 0)}
            </span>
          )}
        </button>
      );
    }
  }

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!draft.trim() || isSending) return;
    const text = draft;
    setDraft('');
    setMentionOpen(false);
    setSkillOpen(false);
    void sendMessage(text);
  };

  const handleQuickSkill = (skillId: SafeSkillId) => {
    setSkillOpen(false);
    void executeSafeSkill(skillId);
  };

  const handleSaveCheckpoint = () => {
    const cp = saveCheckpoint();
    setOptionsOpen(false);
    setCheckpointFlash(`Đã lưu Checkpoint: ${cp.id}`);
    window.setTimeout(() => setCheckpointFlash(null), 2400);
  };

  const toggleEvidence = (msgId: string) => {
    setExpandedEvidenceIds((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const panelInner = (
    <div
      data-testid="steward-companion-panel"
      data-no-selection-ai="true"
      className="flex flex-col h-full min-w-0 bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden"
    >
      {/* HEADER — Notion-clean + RON-SHO Identity */}
      <div className="h-12 px-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
        <div ref={historyRef} className="relative flex items-center gap-2 min-w-0 flex-1">
          <StewardGlyph size={26} />
          <button
            type="button"
            data-testid="steward-history-trigger"
            onClick={() => setHistoryOpen((v) => !v)}
            aria-expanded={historyOpen}
            className="min-w-0 flex-1 text-left group cursor-pointer"
          >
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[13px] font-bold text-[var(--text-primary)] truncate">
                RON-SHO Assistant
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0" />
            </div>
            <div className="text-[11px] text-[var(--text-muted)] truncate leading-tight">
              {activeConversation.title}
            </div>
          </button>

          {/* Searchable Older + Archived Chats Popover (Notion Reference Screenshot 3) */}
          {historyOpen && (
            <div
              role="dialog"
              data-testid="steward-history-popover"
              aria-label="Lịch sử hội thoại RON-SHO Assistant"
              className="absolute left-0 top-full mt-2 w-[310px] max-w-[calc(100vw-2rem)] rounded-[var(--ui-radius)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-2xl z-50 overflow-hidden"
            >
              <div className="p-2 border-b border-[var(--border-hairline)] flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                <input
                  type="text"
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                  placeholder="Tìm cuộc trò chuyện..."
                  className="flex-1 min-w-0 bg-transparent text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
                />
              </div>

              <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold text-[var(--text-muted)]">
                {showArchived ? 'Archived chats' : 'Older'}
              </div>

              <div className="max-h-[260px] overflow-y-auto px-1.5 pb-1.5 space-y-0.5">
                {filteredThreads.length === 0 ? (
                  <div className="px-2.5 py-4 text-[12px] text-[var(--text-muted)] text-center">
                    {showArchived ? 'Chưa có cuộc trò chuyện lưu trữ.' : 'Không tìm thấy hội thoại phù hợp.'}
                  </div>
                ) : (
                  filteredThreads.map((conv) => {
                    const isCurrent = conv.id === activeConversation.id;
                    return (
                      <div
                        key={conv.id}
                        className={`group flex items-center gap-1 rounded-[var(--ui-radius-xs)] px-2 py-1.5 transition-colors ${
                          isCurrent
                            ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            selectConversation(conv.id);
                            setHistoryOpen(false);
                          }}
                          className="flex-1 min-w-0 text-left text-[12.5px] truncate cursor-pointer"
                        >
                          {conv.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleArchiveConversation(conv.id)}
                          aria-label={conv.archived ? `Khôi phục ${conv.title}` : `Lưu trữ ${conv.title}`}
                          title={conv.archived ? 'Khôi phục' : 'Lưu trữ'}
                          className="p-1 opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteConversation(conv.id)}
                          aria-label={`Xóa ${conv.title}`}
                          title="Xóa"
                          className="p-1 opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--data-coral)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="border-t border-[var(--border-hairline)] p-1.5">
                <button
                  type="button"
                  onClick={() => setShowArchived((v) => !v)}
                  className="w-full px-2.5 py-1.5 rounded-[var(--ui-radius-xs)] text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] flex items-center gap-2 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>{showArchived ? 'Quay lại hội thoại gần đây' : 'Archived chats'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Header Controls: + New Chat, ... Dock Menu, Close */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => createConversation()}
            aria-label="Cuộc trò chuyện mới"
            title="Cuộc trò chuyện mới"
            className="w-8 h-8 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>

          <div ref={optionsRef} className="relative">
            <button
              type="button"
              data-testid="steward-dock-options-btn"
              onClick={() => setOptionsOpen((v) => !v)}
              aria-expanded={optionsOpen}
              aria-label="Tùy chọn hiển thị trợ lý"
              className="w-8 h-8 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {optionsOpen && (
              <div
                role="menu"
                data-testid="steward-dock-options-menu"
                className="absolute right-0 top-full mt-1.5 w-[200px] rounded-[var(--ui-radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-2xl py-1 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setDockMode('sidebar');
                    setOptionsOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <PanelRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Sidebar</span>
                  </span>
                  {dockMode === 'sidebar' && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)]" />}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setDockMode('floating');
                    setOptionsOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <PictureInPicture2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Floating</span>
                  </span>
                  {dockMode === 'floating' && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)]" />}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setDockMode('fullscreen');
                    setOptionsOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Full screen</span>
                </button>
                <div className="my-1 border-t border-[var(--border-hairline)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSaveCheckpoint}
                  className="w-full px-3 py-1.5 text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Lưu Checkpoint</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOptionsOpen(false);
                    openSettings('ai-providers');
                  }}
                  className="w-full px-3 py-1.5 text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2 cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>AI Platform Settings</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={closeCompanion}
            aria-label="Đóng RON-SHO Assistant"
            title="Thu gọn (Alt+A)"
            className="w-8 h-8 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* CURRENT CONTEXT + CONTEXT BASKET (Matches attached RON-SHO Assistant Mockup) */}
      <div className="px-3.5 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <span className="font-mono-tech font-semibold tracking-[0.06em]">CURRENT CONTEXT</span>
          <span className="font-mono-tech text-[10.5px]">
            {connectionBadge === 'LIVE_AIOS_DB' ? 'LIVE AIOS.db' : connectionBadge === 'UNKNOWN_OFFLINE' ? 'UNKNOWN' : 'DEMO'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            data-testid="steward-current-context"
            className="px-2 py-1 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--accent-kicker)] truncate max-w-full"
          >
            @{currentModuleMeta.label}
          </span>
          {selectedEntity && (
            <span className="px-2 py-1 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[11px] text-[var(--text-primary)] truncate max-w-[180px]">
              @{selectedEntity.id}
            </span>
          )}
          {contextBasket.map((pin) => (
            <span
              key={pin.id}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[11px] text-[var(--text-primary)]"
            >
              <span className="font-mono-tech text-[10px] text-[var(--accent-kicker)]">@{pin.kind}</span>
              <span className="truncate max-w-[110px]">{pin.label}</span>
              <button
                type="button"
                onClick={() => unpinContext(pin.id)}
                aria-label={`Bỏ ghim ${pin.label}`}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
        {checkpointFlash && (
          <div className="text-[11px] text-emerald-400 font-medium">{checkpointFlash}</div>
        )}
      </div>

      <ProactiveAuditStrip
        report={proactiveAuditReport}
        isRunning={isAuditingProactive}
        onRunAudit={async (withPw) => { await runProactiveAudit(withPw); }}
        onRemediate={remediateAuditFinding}
        onNavigate={navigate}
      />

      {/* MESSAGE STREAM */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4 min-h-0">
        {activeConversation.messages.length === 0 ? (
          <div className="py-5 space-y-4">
            <div className="space-y-1.5">
              <div className="text-[15px] font-bold text-[var(--text-primary)]">
                Anh Ron muốn xử lý việc gì?
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                Em đang theo dõi trực tiếp <strong className="text-[var(--text-primary)]">{currentModuleMeta.label}</strong>
                {diagnosticReport.sick_count > 0
                  ? ` và phát hiện ${diagnosticReport.sick_count} nút bấm/quy trình cần kiểm tra.`
                  : (diagnosticReport.real_sample_count ?? 0) > 0
                    ? ` (${diagnosticReport.healthy_count}/${diagnosticReport.real_sample_count} hạng mục khỏe thật).`
                    : ` (Self-Health: ${diagnosticReport.overall_state}).`}
              </p>
            </div>

            <div className="space-y-1.5">
              {contextualPrompts.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setInteractionMode(item.mode);
                    void sendMessage(item.prompt, { modeOverride: item.mode });
                  }}
                  className="w-full px-3 py-2 rounded-[var(--ui-radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="text-[12.5px] text-[var(--text-primary)] truncate">{item.label}</span>
                  <span className="font-mono-tech text-[10px] text-[var(--text-muted)] shrink-0">{item.mode}</span>
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                Chạy nhanh Skill được cấp quyền (1 bấm)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {SAFE_STEWARD_SKILLS.slice(0, 4).map((sk) => (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => handleQuickSkill(sk.id)}
                    className="px-2.5 py-1.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)]/60 text-left transition-colors cursor-pointer"
                  >
                    <div className="font-mono-tech text-[10.5px] text-[var(--accent-kicker)]">{sk.slash}</div>
                    <div className="text-[11.5px] text-[var(--text-secondary)] truncate">{sk.label}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          activeConversation.messages.map((msg) => {
            const isUser = msg.role === 'user';
            const evidenceOpen = Boolean(expandedEvidenceIds[msg.id]);
            return (
              <div key={msg.id} className={isUser ? 'flex justify-end' : 'space-y-2'}>
                {isUser ? (
                  <div className="max-w-[88%] px-3 py-2 rounded-[var(--ui-radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] leading-relaxed break-words">
                    {msg.content}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono-tech">
                        <span className="font-bold text-[var(--accent-kicker)]">ASSISTANT</span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="text-[var(--text-muted)]">
                          {msg.mode === 'AUTO' && msg.resolvedMode
                            ? `AUTO → ${msg.resolvedMode}`
                            : msg.resolvedMode || msg.mode || 'AUTO'}
                        </span>
                        {msg.aiUpgradedMode && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] text-[9.5px]">
                            AI tự chuyển
                          </span>
                        )}
                        {msg.model && (
                          <>
                            <span className="text-[var(--text-muted)]">·</span>
                            <span className="text-[var(--text-muted)] truncate max-w-[160px]">{msg.model}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <StewardMarkdown content={msg.content} compact />

                    {/* Safe Skill Execution Receipt (Work ID / Actor ID / Run ID) */}
                    {msg.executionReceipt && (
                      <div className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-strong)] space-y-1 text-[11.5px]">
                        <div className="flex items-center justify-between gap-2 font-mono-tech text-[10.5px]">
                          <span className="font-bold text-[var(--accent-kicker)]">
                            {msg.executionReceipt.skillName}
                          </span>
                          <span className="text-[var(--text-secondary)]">
                            {msg.executionReceipt.status} · {msg.executionReceipt.dataSource}
                          </span>
                        </div>
                        <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
                          <span>Work: {msg.executionReceipt.workId}</span>
                          <span>Actor: {msg.executionReceipt.actorId}</span>
                          <span>Run: {msg.executionReceipt.runId}</span>
                        </div>
                      </div>
                    )}

                    {/* Expandable Source & Evidence Drawer (Matches Mockup) */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() => toggleEvidence(msg.id)}
                          className="w-full px-2.5 py-1.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-[12px] text-[var(--text-primary)] flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span>View source &amp; evidence ({msg.sources.length})</span>
                          {evidenceOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          )}
                        </button>
                        {evidenceOpen && (
                          <div className="mt-1 p-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
                            {msg.sources.map((src, sIdx) => (
                              <div
                                key={sIdx}
                                className="flex items-center justify-between gap-2 text-[11px]"
                              >
                                <span className="text-[var(--text-secondary)] truncate">{src.label}</span>
                                <span className="font-mono-tech text-[10px] text-[var(--text-muted)] shrink-0">
                                  {src.ref} · {src.truthState}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Inline Artifact Receipt Card + Open Note + Undo */}
                    {msg.artifactLink && (
                      <div className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate">
                            {msg.artifactLink.undone ? 'Đã hoàn tác dán vào Note' : msg.artifactLink.changeSummary}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              selectNote(msg.artifactLink!.noteId);
                              navigate('M18_AI_NOTES');
                            }}
                            className="px-2 py-1 rounded-[var(--ui-radius-xs)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                          >
                            Mở Note
                          </button>
                          {!msg.artifactLink.undone && (
                            <button
                              type="button"
                              onClick={() => undoArtifactLink(activeConversation.id, msg.id)}
                              className="px-2 py-1 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[11px] text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Undo2 className="w-3 h-3" />
                              <span>Hoàn tác</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {msg.suggestedMode && (
                      <div className="p-2 rounded-[var(--ui-radius-xs)] border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 flex items-center justify-between gap-2">
                        <span className="text-[11.5px] text-[var(--text-primary)]">
                          Đề xuất chuyển sang <strong>{msg.suggestedMode}</strong>: {msg.suggestedModeReason}
                        </span>
                        <button
                          type="button"
                          onClick={() => void rerunWithMode(activeConversation.id, msg.id, msg.suggestedMode!)}
                          className="h-7 px-2.5 rounded bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[10.5px] font-bold shrink-0 cursor-pointer"
                        >
                          Chuyển &amp; chạy
                        </button>
                      </div>
                    )}

                    {/* Subtle Message Action Row */}
                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => pasteMessageToNote(activeConversation.id, msg.id)}
                        className="px-2 py-1 rounded-[var(--ui-radius-xs)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FileText className="w-3 h-3" />
                        <span>Dán vào Note</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => createNoteFromMessage(activeConversation.id, msg.id)}
                        className="px-2 py-1 rounded-[var(--ui-radius-xs)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FilePlus2 className="w-3 h-3" />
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
                        className="px-2 py-1 rounded-[var(--ui-radius-xs)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <BookmarkPlus className="w-3 h-3" />
                        <span>Lưu Bộ nhớ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void regenerateMessage(activeConversation.id, msg.id)}
                        className="px-2 py-1 rounded-[var(--ui-radius-xs)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Tạo lại</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(msg.content);
                          setCopiedId(msg.id);
                          window.setTimeout(() => setCopiedId(null), 1400);
                        }}
                        className="px-2 py-1 rounded-[var(--ui-radius-xs)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === msg.id ? 'Đã chép' : 'Chép'}</span>
                      </button>
                      {(['VERIFY', 'ANALYZE', 'PLAN'] as const).map((mAlt) =>
                        mAlt !== (msg.resolvedMode || msg.mode) ? (
                          <button
                            key={mAlt}
                            type="button"
                            onClick={() => void rerunWithMode(activeConversation.id, msg.id, mAlt)}
                            className="px-1.5 py-1 rounded-[var(--ui-radius-xs)] font-mono-tech text-[10px] text-[var(--text-muted)] hover:text-[var(--accent-kicker)] hover:bg-[var(--bg-hover)] cursor-pointer"
                          >
                            ↻ {mAlt}
                          </button>
                        ) : null
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        {isSending && (
          <div className="text-[12px] text-[var(--text-muted)] font-mono-tech">
            Đang định tuyến Model &amp; đối chiếu nguồn dữ liệu...
          </div>
        )}
      </div>

      {/* COMPOSER — Matches Mockup (@Context /Skill + Auto Model + Orange Submit) */}
      <div className="p-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] shrink-0 relative">
        {/* @Context Mention Popover */}
        {mentionOpen && (
          <div
            role="dialog"
            aria-label="Chọn đối tượng @Context"
            className="absolute bottom-full left-3 right-3 mb-2 max-h-[220px] overflow-y-auto rounded-[var(--ui-radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-2xl p-1.5 z-40"
          >
            <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
              Ghim vào Context Basket (@Work · @Agent · @Document · @Skill · @Evidence)
            </div>
            {mentionCandidates.map((cand, idx) => (
              <button
                key={`${cand.kind}-${cand.refId}-${idx}`}
                type="button"
                onClick={() => {
                  pinContext(cand);
                  setDraft((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}@${cand.refId} `);
                  setMentionOpen(false);
                }}
                className="w-full px-2 py-1.5 rounded-[var(--ui-radius-xs)] hover:bg-[var(--bg-hover)] text-left flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="min-w-0 truncate text-[12px] text-[var(--text-primary)]">
                  <span className="font-mono-tech text-[10.5px] text-[var(--accent-kicker)] mr-1.5">
                    @{cand.kind}
                  </span>
                  {cand.label}
                </span>
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)] shrink-0">
                  {cand.refId}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* /Skill Slash Command Popover */}
        {skillOpen && (
          <div
            role="dialog"
            aria-label="Chọn Skill thực thi"
            className="absolute bottom-full left-3 right-3 mb-2 max-h-[240px] overflow-y-auto rounded-[var(--ui-radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-2xl p-1.5 z-40"
          >
            <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
              Skill &amp; Công cụ được cấp quyền (Chạy ngay)
            </div>
            {SAFE_STEWARD_SKILLS.map((sk) => (
              <button
                key={sk.id}
                type="button"
                onClick={() => handleQuickSkill(sk.id)}
                className="w-full px-2 py-1.5 rounded-[var(--ui-radius-xs)] hover:bg-[var(--bg-hover)] text-left flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                    <span className="font-mono-tech text-[var(--accent-kicker)] mr-1.5">{sk.slash}</span>
                    {sk.label}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)] truncate">{sk.description}</div>
                </div>
                <span className="font-mono-tech text-[9.5px] text-[var(--text-muted)] shrink-0">
                  {sk.authorityLevel}
                </span>
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-[var(--ui-radius)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2.5 space-y-2 focus-within:border-[var(--accent-primary)] transition-colors"
        >
          {/* @Context /Skill Quick Triggers */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setMentionOpen((v) => !v);
                  setSkillOpen(false);
                }}
                className="h-6 px-1.5 rounded-[var(--ui-radius-xs)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
              >
                <AtSign className="w-3 h-3" />
                <span>Context</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSkillOpen((v) => !v);
                  setMentionOpen(false);
                }}
                className="h-6 px-1.5 rounded-[var(--ui-radius-xs)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
              >
                <Slash className="w-3 h-3" />
                <span>Skill</span>
              </button>
            </div>

            {/* Interaction Mode Selector (ASK / CREATE / ANALYZE / REVIEW / PLAN / EXECUTE / VERIFY) */}
            <div className="relative">
              <button
                type="button"
                data-testid="steward-mode-trigger"
                onClick={() => setModeMenuOpen((v) => !v)}
                className="h-6 px-2 rounded-[var(--ui-radius-xs)] text-[11px] font-mono-tech font-semibold text-[var(--accent-kicker)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 cursor-pointer"
              >
                <Layers className="w-3 h-3" />
                <span>{formatAutoRouteBadge(interactionMode, interactionMode === 'AUTO' ? lastResolvedMode : null)}</span>
              </button>
              {modeMenuOpen && (
                <div className="absolute right-0 bottom-full mb-1.5 w-[230px] rounded-[var(--ui-radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-2xl p-1 z-50">
                  {ASSISTANT_INTERACTION_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setInteractionMode(m.id);
                        setModeMenuOpen(false);
                      }}
                      className={`w-full px-2 py-1.5 rounded-[var(--ui-radius-xs)] text-left flex items-center justify-between gap-2 cursor-pointer ${
                        interactionMode === m.id
                          ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-semibold">
                          <span className="font-mono-tech text-[var(--accent-kicker)] mr-1.5">{m.label}</span>
                          {m.shortVi}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] truncate">{m.descVi}</div>
                      </div>
                      {interactionMode === m.id && (
                        <Check className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                      )}
                    </button>
                  ))}
                  <div className="mt-1 pt-1 border-t border-[var(--border-hairline)]">
                    <button
                      type="button"
                      onClick={() => {
                        setModeMenuOpen(false);
                        openSettings('ai-routing');
                      }}
                      className="w-full px-2 py-1.5 rounded-[var(--ui-radius-xs)] text-left text-[11px] font-semibold text-[var(--accent-kicker)] hover:bg-[var(--bg-canvas)] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Settings2 className="w-3 h-3" />
                      <span>Chỉnh Mode Studio (Settings)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <textarea
            rows={2}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (e.target.value === '/') setSkillOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder="Giao nhiệm vụ hoặc hỏi về hệ thống... (gõ / cho Skill)"
            aria-label="Nhập câu hỏi hoặc nhiệm vụ cho RON-SHO Assistant"
            className="w-full bg-transparent text-[16px] sm:text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none resize-none leading-relaxed"
          />

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <ModelSelectorMenu compact align="left" />
            <button
              type="submit"
              disabled={!draft.trim() || isSending}
              aria-label="Gửi cho RON-SHO Assistant"
              className="w-8 h-8 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] disabled:opacity-40 hover:opacity-90 inline-flex items-center justify-center shrink-0 cursor-pointer transition-opacity"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  // DOCKED RESIZABLE RIGHT SIDEBAR
  if (variant === 'sidebar') {
    return (
      <aside
        data-testid="steward-sidebar-shell"
        style={{ width: sidebarWidth }}
        className="no-print hidden lg:flex shrink-0 relative border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] h-[calc(100vh-76px)] sticky top-11"
      >
        {/* Left Drag-to-Resize Handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Kéo để đổi chiều rộng RON-SHO Assistant"
          onMouseDown={startResize}
          className="absolute left-0 top-0 bottom-0 w-1.5 -translate-x-1/2 cursor-col-resize hover:bg-[var(--accent-primary)]/40 transition-colors z-20"
        />
        <div className="flex-1 min-w-0 h-full">{panelInner}</div>
      </aside>
    );
  }

  // FLOATING PANEL (also acts as <lg fallback when dockMode === 'sidebar')
  return (
    <div
      data-testid="steward-floating-shell"
      className={`no-print fixed right-2.5 sm:right-5 bottom-[calc(68px+env(safe-area-inset-bottom))] md:bottom-11 z-50 w-[min(420px,calc(100vw-1.25rem))] h-[min(640px,calc(100dvh-7.5rem))] rounded-[var(--ui-radius)] border border-[var(--border-strong)] shadow-2xl overflow-hidden ${
        dockMode === 'sidebar' ? 'lg:hidden' : ''
      }`}
    >
      {panelInner}
    </div>
  );
};

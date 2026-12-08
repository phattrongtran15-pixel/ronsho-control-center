import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Folder,
  GitBranch,
  Globe,
  Laptop,
  Loader2,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  FileCode2,
} from 'lucide-react';
import { SAFE_STEWARD_SKILLS, useSteward } from '../state/StewardContext';
import { useI18n } from '../i18n/I18nContext';
import { useControlCenter } from '../state/ControlCenterContext';
import { StewardMarkdown } from '../components/steward/StewardMarkdown';
import { StewardModelBar } from '../components/steward/StewardModelBar';
import { BrandLogo } from '../components/BrandLogo';
import type { AssistantInteractionMode } from '../data/stewardWorkspace';

const QUICK_MODES: Array<{ id: AssistantInteractionMode; label: string }> = [
  { id: 'ASK', label: 'Ask' },
  { id: 'EXECUTE', label: 'Code' },
  { id: 'REVIEW', label: 'Audit' },
  { id: 'PLAN', label: 'Plan' },
];

export const M17AiSteward: React.FC = () => {
  const { bi } = useI18n();
  const { snapshot } = useControlCenter();
  const {
    activeConversation,
    interactionMode,
    setInteractionMode,
    isSending,
    lastError,
    clearError,
    sendMessage,
    regenerateMessage,
    executeSafeSkill,
    selectedModelProfile,
    setModelSelection,
  } = useSteward();

  const [draft, setDraft] = useState('');
  const [temperature, setTemperature] = useState(0.5);
  const [modelPopoverOpen, setModelPopoverOpen] = useState(false);
  const [skillMenuOpen, setSkillMenuOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const messages = activeConversation?.messages ?? [];
  const hasConversation = messages.some((m) => m.role === 'user');

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  const handleSend = async (customText?: string) => {
    const text = (customText ?? draft).trim();
    if (!text || isSending) return;
    if (!customText) setDraft('');
    setSkillMenuOpen(false);
    await sendMessage(text, { temperature });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleCopy = (id: string, content: string) => {
    void navigator.clipboard?.writeText(content);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const activeModeLabel =
    QUICK_MODES.find((m) => m.id === interactionMode)?.label ?? 'Code';

  const composer = (
    <div className="w-full max-w-[760px] mx-auto">
      {modelPopoverOpen && (
        <div
          data-testid="kilo-model-bar-popover"
          className="mb-2.5 p-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-md"
        >
          <StewardModelBar temperature={temperature} onTemperatureChange={setTemperature} />
        </div>
      )}

      {skillMenuOpen && (
        <div
          data-testid="kilo-skill-menu"
          className="mb-2 p-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-md grid grid-cols-1 sm:grid-cols-2 gap-1"
        >
          {SAFE_STEWARD_SKILLS.map((skill) => (
            <button
              key={skill.id}
              type="button"
              onClick={() => {
                setSkillMenuOpen(false);
                void executeSafeSkill(skill.id);
              }}
              className="px-2.5 py-2 rounded-lg text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <div className="font-mono-tech text-[11px] font-semibold text-[var(--accent-kicker)]">
                {skill.slash}
              </div>
              <div className="text-[11.5px] text-[var(--text-secondary)] truncate">
                {skill.label}
              </div>
            </button>
          ))}
        </div>
      )}

      <div
        data-testid="kilo-composer-card"
        className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-sm focus-within:border-[var(--accent-primary)] transition-colors"
      >
        <textarea
          ref={textareaRef}
          data-testid="kilo-chat-input"
          rows={hasConversation ? 2 : 3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={bi(
            'Nhập tin nhắn, @ để gắn tệp, hoặc / để gọi lệnh...',
            'Send a message, @ to mention files, or / for commands...'
          )}
          className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[14px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />

        <div className="px-3 pb-2.5 pt-1 flex items-center justify-between gap-2 flex-wrap">
          {/* Left Controls: + | Mode | Model/Provider */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSkillMenuOpen((v) => !v)}
              title={bi('Lệnh nhanh / Skills', 'Quick commands / Skills')}
              className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                skillMenuOpen
                  ? 'border-[var(--accent-primary)] text-[var(--accent-kicker)] bg-[var(--bg-hover)]'
                  : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setModeMenuOpen((v) => !v)}
                className="h-7 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{activeModeLabel}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {modeMenuOpen && (
                <div className="absolute bottom-full left-0 mb-1.5 w-36 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg py-1 z-30">
                  {QUICK_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setInteractionMode(m.id);
                        setModeMenuOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-[12px] hover:bg-[var(--bg-hover)] cursor-pointer ${
                        interactionMode === m.id
                          ? 'text-[var(--accent-kicker)] font-semibold'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              data-testid="kilo-model-settings-btn"
              onClick={() => setModelPopoverOpen((v) => !v)}
              className={`h-7 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[12px] transition-colors cursor-pointer ${
                modelPopoverOpen
                  ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="truncate max-w-[140px]">
                {bi('Model & Provider', 'Model & Provider')}
              </span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>
          </div>

          {/* Right Controls: Auto + Send */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setModelSelection(selectedModelProfile === 'auto' ? 'reasoning' : 'auto')
              }
              className="h-7 px-2.5 rounded-lg inline-flex items-center gap-1 text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
              title={bi('Chế độ định tuyến model', 'Model routing mode')}
            >
              <span>{selectedModelProfile === 'auto' ? 'Auto' : selectedModelProfile}</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>

            <button
              type="button"
              data-testid="kilo-send-btn"
              disabled={!draft.trim() || isSending}
              onClick={() => void handleSend()}
              aria-label={bi('Gửi tin nhắn', 'Send message')}
              className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] disabled:opacity-40 hover:opacity-90 transition-opacity cursor-pointer"
            >
              {isSending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowUp className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div
      data-testid="kilo-ai-chat-workspace"
      className="min-h-[calc(100vh-100px)] flex flex-col justify-between"
    >
      {lastError && (
        <div className="max-w-[760px] w-full mx-auto mb-3 px-3.5 py-2 rounded-xl border border-[var(--data-coral)]/40 bg-[var(--data-coral)]/10 text-[12.5px] text-[var(--text-primary)] flex items-center justify-between gap-3">
          <span className="truncate">{lastError}</span>
          <button
            type="button"
            onClick={clearError}
            className="text-[11.5px] font-semibold underline shrink-0 cursor-pointer"
          >
            {bi('Đóng', 'Dismiss')}
          </button>
        </div>
      )}

      {!hasConversation ? (
        /* ── KILO-STYLE CENTERED EMPTY STATE ── */
        <div className="flex-1 flex flex-col items-center justify-center px-2 py-8 gap-6">
          <div className="flex flex-col items-center text-center gap-3">
            <div className="w-11 h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] flex items-center justify-center shadow-xs">
              <BrandLogo compact size={26} />
            </div>
            <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-[var(--text-primary)]">
              {bi('Chúng ta làm việc gì trong RONSHO-AIOS?', 'What should we work on in RONSHO-AIOS?')}
            </h1>

            {/* Compact Context Pill Bar */}
            <div className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 px-3.5 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="text-[var(--text-muted)]">Workspace</span>
                <Folder className="w-3.5 h-3.5 text-[var(--accent-kicker)]" />
                <strong className="font-medium text-[var(--text-primary)]">RONSHO-AIOS</strong>
              </span>
              <span className="opacity-30">|</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-[var(--text-muted)]">Use</span>
                <Laptop className="w-3.5 h-3.5" />
                <strong className="font-medium text-[var(--text-primary)]">Local repository</strong>
              </span>
              <span className="opacity-30">|</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-[var(--text-muted)]">Branch</span>
                <GitBranch className="w-3.5 h-3.5" />
                <strong className="font-mono-tech font-medium text-[var(--text-primary)]">
                  {snapshot.meta.gitHead ? snapshot.meta.gitHead.slice(0, 7) : 'main'}
                </strong>
              </span>
            </div>
          </div>

          {composer}

          {/* 4 Sleek Quick-Action Pills */}
          <div className="w-full max-w-[760px] grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => void executeSafeSkill('probe-bridge')}
              className="h-10 px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <Terminal className="w-4 h-4 shrink-0" />
              <span className="truncate">Terminal</span>
            </button>
            <button
              type="button"
              onClick={() => void executeSafeSkill('audit-health')}
              className="h-10 px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span className="truncate">Audit 5-Pillar</span>
            </button>
            <button
              type="button"
              onClick={() => void executeSafeSkill('validate-agent-card')}
              className="h-10 px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span className="truncate">A2A Bridge</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void handleSend(
                  bi(
                    'Tóm tắt nhanh các Work P0 và rủi ro cần tôi ra quyết định hôm nay.',
                    'Summarize P0 works and risks requiring my decision today.'
                  )
                )
              }
              className="h-10 px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <FileCode2 className="w-4 h-4 shrink-0" />
              <span className="truncate">Files & Works</span>
            </button>
          </div>
        </div>
      ) : (
        /* ── ACTIVE CONVERSATION VIEW ── */
        <>
          <div className="flex-1 w-full max-w-[820px] mx-auto py-4 space-y-5 overflow-y-auto">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed ${
                      isUser
                        ? 'bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)]'
                        : 'bg-transparent text-[var(--text-primary)]'
                    }`}
                  >
                    {isUser ? (
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    ) : (
                      <StewardMarkdown content={msg.content} />
                    )}
                  </div>

                  {!isUser && (
                    <div className="mt-1 px-2 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3 h-3 text-[var(--accent-kicker)]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === msg.id ? bi('Đã chép', 'Copied') : bi('Chép', 'Copy')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void regenerateMessage(activeConversation.id, msg.id)}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>{bi('Tạo lại', 'Retry')}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {isSending && (
              <div className="flex items-center gap-2 px-4 py-2 text-[12.5px] text-[var(--text-muted)]">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" />
                <span>{bi('Đang suy luận...', 'Thinking...')}</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="sticky bottom-0 pt-2 pb-2 bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
            {composer}
          </div>
        </>
      )}
    </div>
  );
};

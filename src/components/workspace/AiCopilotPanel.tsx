import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Bot,
  ChevronDown,
  Cpu,
  RotateCcw,
  Settings,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useWorkspace } from '../../state/WorkspaceContext';
import { useSettings } from '../../state/SettingsContext';
import { useI18n } from '../../i18n/I18nContext';
import type { RoutingMode } from '../../core/aiGateway';

export const AiCopilotPanel: React.FC = () => {
  const { bi } = useI18n();
  const { openSettings } = useSettings();
  const {
    copilotOpen,
    canDockCopilot,
    effectiveCopilotWidth,
    setCopilotOpen,
    aiSettings,
    setRoutingMode,
    setManualTarget,
    chatMessages,
    isGenerating,
    sendChatPrompt,
    clearChat,
    activeDocument,
    surface,
  } = useWorkspace();

  const [input, setInput] = useState('');
  const [routingMenuOpen, setRoutingMenuOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const routingMenuRef = useRef<HTMLDivElement | null>(null);

  const configuredProviders = useMemo(
    () =>
      aiSettings.fallbackOrder
        .map((id) => aiSettings.providers.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => !!p && p.enabled && p.apiKey.trim().length > 0),
    [aiSettings.fallbackOrder, aiSettings.providers]
  );

  // Auto-scroll message history cleanly inside its independent scroll container
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatMessages, isGenerating]);

  // Close routing dropdown on outside click
  useEffect(() => {
    if (!routingMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (routingMenuRef.current && !routingMenuRef.current.contains(e.target as Node)) {
        setRoutingMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [routingMenuOpen]);

  if (!copilotOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isGenerating) return;
    const text = input;
    setInput('');
    void sendChatPrompt(text, surface === 'DOCUMENT');
  };

  const routingLabel = (() => {
    if (aiSettings.routingMode === 'auto') return 'Auto';
    if (aiSettings.routingMode === 'fast') return bi('Nhanh', 'Fast');
    if (aiSettings.routingMode === 'reasoning') return bi('Suy luận', 'Reasoning');
    const prov = aiSettings.providers.find((p) => p.id === aiSettings.manualProviderId);
    return prov ? `${prov.name.split(' ')[0]} · ${aiSettings.manualModelId ?? prov.fastModel}` : 'Auto';
  })();

  const panelBody = (
    <div
      data-testid="ai-copilot-panel"
      className="flex flex-col h-full min-h-0 bg-[var(--bg-surface)] text-[var(--text-primary)]"
    >
      {/* Sticky Top Header of Co-Pilot Column */}
      <div className="h-11 px-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
          <span className="text-[13.5px] font-bold text-[var(--text-primary)] truncate">
            RON-SHO AI Co-Pilot
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => openSettings('ai-providers')}
            aria-label={bi('Cấu hình AI Providers và Fallback Chain', 'Configure AI Providers & Fallback Chain')}
            title={bi('Cài đặt AI Providers', 'AI Providers Settings')}
            className="min-h-[44px] min-w-[44px] md:min-h-[30px] md:min-w-[30px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={clearChat}
            aria-label={bi('Làm mới lịch sử chat', 'Reset chat history')}
            title={bi('Hội thoại mới', 'New chat')}
            className="min-h-[44px] min-w-[44px] md:min-h-[30px] md:min-w-[30px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCopilotOpen(false)}
            aria-label={bi('Đóng khung AI Co-Pilot', 'Close AI Co-Pilot panel')}
            className="min-h-[44px] min-w-[44px] md:min-h-[30px] md:min-w-[30px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Multi-Provider Routing Status Strip (Zero /api/ai/* calls) */}
      <div className="px-3.5 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-[12px] shrink-0">
        {configuredProviders.length > 0 ? (
          <div className="truncate text-[var(--text-secondary)]">
            <span className="text-[var(--data-emerald)] font-semibold mr-1.5">●</span>
            {bi('Chuỗi dự phòng:', 'Fallback:')} {configuredProviders.map((p) => p.name.split(' ')[0]).join(' → ')}
          </div>
        ) : (
          <div className="truncate text-[var(--text-muted)]">
            {bi('Chưa nối API Key (Chạy BYOK trực tiếp trình duyệt)', 'No API Key configured (Browser BYOK)')}
          </div>
        )}
        <button
          type="button"
          onClick={() => openSettings('ai-providers')}
          className="font-semibold text-[var(--accent-kicker)] hover:underline shrink-0 cursor-pointer"
        >
          {configuredProviders.length > 0 ? bi('Đổi', 'Edit') : bi('Cài đặt Key', 'Set Keys')}
        </button>
      </div>

      {/* INDEPENDENTLY SCROLLABLE MESSAGE HISTORY */}
      <div
        ref={scrollRef}
        data-testid="copilot-history"
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-3.5"
      >
        {/* Quick Suggested Prompts when conversation is fresh */}
        {chatMessages.length <= 1 && (
          <div className="space-y-1.5 pb-1">
            <div className="text-[12px] font-semibold text-[var(--text-muted)]">
              {bi('Gợi ý thao tác nhanh', 'Quick actions')}
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {[
                bi('Tóm tắt 5 lỗ hổng P0 và cách mở khóa cổng Q0', 'Summarize the 5 P0 gaps and Q0 unblock path'),
                bi('Tóm tắt trang tài liệu đang mở thành 3 ý chính', 'Summarize the active document into 3 takeaways'),
                bi('Kiểm tra tình trạng 170 Work và 50 hàng đợi GP-07', 'Review 170 Works and 50 GP-07 verifier queue'),
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendChatPrompt(q, surface === 'DOCUMENT')}
                  className="min-h-[40px] px-3 py-2 text-left text-[13px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {chatMessages.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[88%] px-3.5 py-2.5 bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[14px] text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                  {msg.content}
                </div>
              </div>
            );
          }

          if (msg.role === 'system-notice') {
            return (
              <div
                key={msg.id}
                className="p-3.5 border border-[var(--border-strong)] bg-[var(--bg-canvas)] space-y-2.5"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                    {msg.content}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openSettings('ai-providers')}
                  className="min-h-[44px] md:min-h-[34px] px-3 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>{bi('Mở Cài đặt AI Providers (Free & Paid)', 'Open AI Providers Settings')}</span>
                </button>
              </div>
            );
          }

          return (
            <div key={msg.id} className="space-y-1.5">
              <div className="flex items-start gap-2.5">
                <div className="w-6 h-6 shrink-0 mt-0.5 border border-[var(--border-strong)] bg-[var(--bg-canvas)] flex items-center justify-center">
                  <Bot className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="text-[14px] text-[var(--text-primary)] leading-[1.6] whitespace-pre-wrap break-words">
                    {msg.content}
                  </div>

                  {/* Attribution badge showing which Provider/Model answered & any Fallback */}
                  {(msg.providerName || msg.modelId) && (
                    <div
                      data-testid="copilot-model-badge"
                      className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] font-mono-tech text-[var(--text-muted)]"
                    >
                      <span className="text-[var(--data-emerald)] font-semibold">
                        {msg.providerName} · {msg.modelId}
                      </span>
                      {msg.tier && <span>· {msg.tier.toUpperCase()}</span>}
                      {msg.latencyMs && <span>· {msg.latencyMs}ms</span>}
                      {msg.fallbackTrace && msg.fallbackTrace.length > 0 && (
                        <span className="text-[var(--accent-kicker)]">
                          · Fallback ({msg.fallbackTrace.map((f) => `${f.providerName}${f.statusCode ? ` ${f.statusCode}` : ''}`).join(', ')})
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {isGenerating && (
          <div className="flex items-center gap-2 text-[13px] text-[var(--text-muted)] py-1">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)] animate-pulse" aria-hidden="true" />
            <span>{bi('Đang định tuyến tới AI Provider...', 'Routing to configured AI Provider...')}</span>
          </div>
        )}
      </div>

      {/* PINNED BOTTOM CHAT COMPOSER (NEVER SCROLLS AWAY, MIN-H 44PX INPUT + AUTO ROUTING) */}
      <form
        onSubmit={handleSubmit}
        data-testid="chat-composer"
        className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-2"
      >
        {surface === 'DOCUMENT' && activeDocument && (
          <div className="text-[11.5px] text-[var(--text-muted)] truncate">
            {bi('Ngữ cảnh đính kèm:', 'Context:')} <span className="text-[var(--text-secondary)]">{activeDocument.title}</span>
          </div>
        )}

        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          rows={2}
          placeholder={bi('Hỏi AI về hệ thống, tài liệu hoặc lỗ hổng P0...', 'Ask AI about system state, docs, or P0 gaps...')}
          aria-label={bi('Nhập câu hỏi cho AI Co-Pilot', 'Message AI Co-Pilot')}
          className="w-full min-h-[44px] max-h-[140px] px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-none leading-snug"
        />

        <div className="flex items-center justify-between gap-2">
          {/* Auto / Fast / Reasoning / Specific Model Selector right beside Send */}
          <div ref={routingMenuRef} className="relative min-w-0">
            <button
              type="button"
              onClick={() => setRoutingMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={routingMenuOpen}
              aria-label={bi('Chọn chế độ định tuyến model AI', 'Select AI model routing mode')}
              data-testid="routing-mode-trigger"
              className="min-h-[44px] md:min-h-[34px] px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-[12.5px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 max-w-[220px] cursor-pointer"
            >
              {aiSettings.routingMode === 'fast' ? (
                <Zap className="w-3.5 h-3.5 text-[var(--data-emerald)] shrink-0" />
              ) : aiSettings.routingMode === 'reasoning' ? (
                <Cpu className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
              )}
              <span className="truncate">{routingLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            </button>

            {routingMenuOpen && (
              <div
                role="menu"
                className="absolute bottom-full left-0 mb-1.5 w-[270px] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl z-40 divide-y divide-[var(--border-hairline)]"
              >
                <div className="p-1.5 space-y-0.5">
                  <div className="px-2 py-1 text-[11.5px] font-semibold text-[var(--text-muted)]">
                    {bi('Định tuyến thông minh', 'Smart Routing')}
                  </div>
                  {(
                    [
                      {
                        mode: 'auto' as RoutingMode,
                        title: 'Auto (Fast ↔ Reasoning)',
                        sub: bi('Ngắn dùng Nhanh · Dài/Sâu dùng Suy luận', 'Fast for quick Q&A · Reasoning for deep analysis'),
                      },
                      {
                        mode: 'fast' as RoutingMode,
                        title: bi('Luôn dùng Nhanh (Fast)', 'Always Fast'),
                        sub: bi('Ưu tiên độ trễ thấp & tiết kiệm quota free', 'Lowest latency & free-tier quota friendly'),
                      },
                      {
                        mode: 'reasoning' as RoutingMode,
                        title: bi('Luôn dùng Suy luận (Reasoning)', 'Always Reasoning'),
                        sub: bi('Phân tích kiến trúc, kiểm toán & đa bước', 'Deep architecture, audit & multi-step reasoning'),
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.mode}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setRoutingMode(opt.mode);
                        setRoutingMenuOpen(false);
                      }}
                      className={`w-full px-2.5 py-2 text-left hover:bg-[var(--bg-hover)] cursor-pointer ${
                        aiSettings.routingMode === opt.mode ? 'bg-[var(--bg-elevated)]' : ''
                      }`}
                    >
                      <div className="text-[13px] font-semibold text-[var(--text-primary)]">{opt.title}</div>
                      <div className="text-[11.5px] text-[var(--text-muted)]">{opt.sub}</div>
                    </button>
                  ))}
                </div>

                {/* Manual pin to specific enabled provider */}
                <div className="p-1.5 max-h-[180px] overflow-y-auto space-y-0.5">
                  <div className="px-2 py-1 text-[11.5px] font-semibold text-[var(--text-muted)]">
                    {bi('Ghim Provider cụ thể', 'Pin Specific Provider')}
                  </div>
                  {aiSettings.providers
                    .filter((p) => p.enabled)
                    .map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setManualTarget(p.id, p.fastModel);
                          setRoutingMenuOpen(false);
                        }}
                        className="w-full px-2.5 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="text-[12.5px] text-[var(--text-primary)] truncate">{p.name}</span>
                        <span className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate max-w-[110px]">
                          {p.fastModel}
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={!input.trim() || isGenerating}
            aria-label={bi('Gửi tin nhắn cho AI', 'Send message to AI')}
            className="min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-0 md:px-3.5 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] disabled:opacity-40 font-bold text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" />
            <span className="hidden sm:inline">{bi('Gửi', 'Send')}</span>
          </button>
        </div>
      </form>
    </div>
  );

  // Desktop Docked Split Column when viewport allows >= 420px center reading width
  if (canDockCopilot) {
    return (
      <aside
        aria-label="RON-SHO AI Co-Pilot"
        style={{ width: `${effectiveCopilotWidth}px` }}
        className="no-print shrink-0 h-full min-h-0 overflow-hidden bg-[var(--bg-surface)]"
      >
        {panelBody}
      </aside>
    );
  }

  // Overlay Drawer on Narrow Desktop / Tablet / Mobile (390x844) so center reading area is never crushed
  return (
    <div className="no-print fixed inset-0 z-40 flex justify-end">
      <div
        className="fixed inset-0 bg-black/65"
        onClick={() => setCopilotOpen(false)}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="RON-SHO AI Co-Pilot"
        className="relative z-10 w-full max-w-[420px] h-full border-l border-[var(--border-strong)] shadow-2xl"
      >
        {panelBody}
      </aside>
    </div>
  );
};

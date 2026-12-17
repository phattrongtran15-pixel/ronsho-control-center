import React from 'react';
import { AlertTriangle, RotateCcw, Send, Square, Terminal } from 'lucide-react';
import { StewardMarkdown } from '../steward/StewardMarkdown';
import type { WsChatMessage } from './aiWorkspaceTypes';

interface AiCommMessagesViewProps {
  workspaceId: string;
  branch: string;
  messages: WsChatMessage[];
  errorText: string | null;
  lastPrompt: string;
  killSwitchLocked: boolean;
  isRunning: boolean;
  draft: string;
  onDraftChange: (val: string) => void;
  onSend: (overridePrompt?: string) => void;
  onStop: () => void;
  bottomRef: React.RefObject<HTMLDivElement | null>;
}

export const AiCommMessagesView: React.FC<AiCommMessagesViewProps> = ({
  workspaceId,
  branch,
  messages,
  errorText,
  lastPrompt,
  killSwitchLocked,
  isRunning,
  draft,
  onDraftChange,
  onSend,
  onStop,
  bottomRef,
}) => {
  return (
    <>
      {errorText && (
        <div
          role="alert"
          data-testid="ai-comm-error-banner"
          className="p-3 border border-[var(--status-danger)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 text-[12px] text-[var(--status-danger)]"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" /> {errorText}
          </span>
          {lastPrompt && !killSwitchLocked && (
            <button
              type="button"
              data-testid="ai-comm-retry-btn"
              onClick={() => onSend(lastPrompt)}
              className="h-7 px-2.5 border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-mono-tech text-[10.5px] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Giao lại
            </button>
          )}
        </div>
      )}

      <div
        data-testid="ai-comm-messages"
        className="flex-1 bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3.5 space-y-3 overflow-y-auto max-h-[58dvh]"
      >
        {messages.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <div className="font-mono-tech text-[11px] uppercase text-[var(--accent-kicker)]">
              RON AIOS · ĐA HÃNG SSE STREAMING ({workspaceId} @ {branch})
            </div>
            <p className="text-[13px] text-[var(--text-secondary)] max-w-lg mx-auto">
              Chọn 1 AI, Hội đồng 3/5, Đấu trường GP-07 hoặc Pipeline Chat để làm việc trực tiếp trên dữ liệu thật của Workspace :8791.
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <article
              key={m.message_id}
              className={`p-3 border ${
                m.role === 'user'
                  ? 'bg-[var(--bg-elevated)] border-[var(--border-strong)] ml-auto max-w-[88%]'
                  : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1 font-mono-tech text-[10px] text-[var(--text-muted)]">
                <span className="font-bold uppercase text-[var(--accent-kicker)]">
                  {m.role === 'user' ? 'ANH RON' : `${m.provider || 'RON AIOS'} ${m.model_id ? `· ${m.model_id}` : ''}`}
                </span>
                {m.latency_ms ? <span>{m.latency_ms}ms</span> : null}
              </div>
              {m.tool_cards && m.tool_cards.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {m.tool_cards.map((tc, idx) => (
                    <span
                      key={`${tc.title}-${idx}`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tech text-[10px] text-[var(--text-secondary)]"
                    >
                      <Terminal className="w-3 h-3 text-[var(--accent-primary)]" /> {tc.title} ({tc.duration_ms ?? 0}ms)
                    </span>
                  ))}
                </div>
              )}
              <div className="text-[13.5px] text-[var(--text-primary)] leading-relaxed">
                {m.content ? (
                  <StewardMarkdown content={m.content} />
                ) : (
                  <span className="text-[var(--text-muted)] font-mono-tech text-[11.5px]">Đang suy luận...</span>
                )}
              </div>
            </article>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className="p-2.5 bg-[var(--bg-surface)] border border-[var(--border-strong)] flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
        <textarea
          rows={2}
          data-testid="ai-comm-input"
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onSend();
            }
          }}
          placeholder="Nhập yêu cầu điều phối đa hãng (Enter để gửi, Shift+Enter xuống dòng)..."
          className="flex-1 resize-none bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none p-2.5 text-[13.5px] text-[var(--text-primary)]"
        />
        <div className="flex items-center gap-1.5 shrink-0">
          {isRunning ? (
            <button
              type="button"
              data-testid="ai-comm-cancel-btn"
              onClick={onStop}
              className="h-10 px-3.5 border border-[var(--status-danger)] text-[var(--status-danger)] bg-[var(--bg-canvas)] font-mono-tech text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" /> Hủy lệnh
            </button>
          ) : (
            <button
              type="button"
              data-testid="ai-comm-send-btn"
              disabled={!draft.trim() || killSwitchLocked}
              onClick={() => onSend()}
              className="h-10 px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11.5px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" /> Gửi
            </button>
          )}
        </div>
      </div>
    </>
  );
};

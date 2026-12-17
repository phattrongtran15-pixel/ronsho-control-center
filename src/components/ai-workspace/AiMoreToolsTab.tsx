import React from 'react';
import { ArrowUpRight, Pin } from 'lucide-react';
import { AiMoreToolPanel } from './AiMoreToolPanel';
import { MORE_TOOLS_CATALOG, type MoreToolId } from './aiWorkspaceTypes';

interface AiMoreToolsTabProps {
  pinnedIds: MoreToolId[];
  activeTool: MoreToolId | null;
  onTogglePin: (id: MoreToolId) => void;
  onOpenTool: (id: MoreToolId | null) => void;
}

export const AiMoreToolsTab: React.FC<AiMoreToolsTabProps> = ({
  pinnedIds,
  activeTool,
  onTogglePin,
  onOpenTool,
}) => {
  if (activeTool) {
    return (
      <AiMoreToolPanel
        toolId={activeTool}
        isPinned={pinnedIds.includes(activeTool)}
        onTogglePin={onTogglePin}
        onBackToMore={() => onOpenTool(null)}
      />
    );
  }

  return (
    <section data-testid="ai-more-tools-tab" className="space-y-3">
      <header className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono-tech text-[10.5px] font-bold uppercase text-[var(--accent-kicker)]">
            MIỀN 2 · TAB 3 MORE · KHO TÍNH NĂNG MỞ RỘNG ({MORE_TOOLS_CATALOG.length} THẺ)
          </div>
          <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
            Bấm <strong>Ghim (Pin)</strong> trên bất kỳ thẻ nào để đưa thẳng lên Sidebar trái của Miền 2 (mở nhanh 1 chạm, lưu bền vững sau reload).
          </p>
        </div>
        <span
          data-testid="ai-more-pinned-count"
          className="font-mono-tech text-[11px] font-bold px-2.5 py-1 border border-[var(--accent-primary)] text-[var(--accent-kicker)] bg-[var(--bg-canvas)]"
        >
          Đã ghim: {pinnedIds.length}/{MORE_TOOLS_CATALOG.length}
        </span>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {MORE_TOOLS_CATALOG.map((card) => {
          const isPinned = pinnedIds.includes(card.id);
          return (
            <article
              key={card.id}
              data-testid={`more-tool-card-${card.id}`}
              className={`p-4 bg-[var(--bg-surface)] border flex flex-col justify-between gap-3 transition-colors ${
                isPinned ? 'border-[var(--accent-primary)]' : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10px] font-bold px-1.5 py-0.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--accent-kicker)]">
                    {card.badge}
                  </span>
                  <button
                    type="button"
                    data-testid={`more-pin-btn-${card.id}`}
                    aria-pressed={isPinned}
                    onClick={() => onTogglePin(card.id)}
                    className={`h-7 px-2.5 font-mono-tech text-[10.5px] font-bold border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      isPinned
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Pin className="w-3 h-3" />
                    <span>{isPinned ? 'Đã ghim' : 'Ghim'}</span>
                  </button>
                </div>
                <h3 className="text-[14px] font-bold text-[var(--text-primary)]">{card.titleVi}</h3>
                <p className="text-[12px] text-[var(--text-secondary)] leading-snug">{card.descriptionVi}</p>
              </div>

              <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">{card.endpointHint}</span>
                <button
                  type="button"
                  data-testid={`more-open-btn-${card.id}`}
                  onClick={() => onOpenTool(card.id)}
                  className="h-7 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-strong)] hover:border-[var(--accent-primary)] font-mono-tech text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <span>Mở</span>
                  <ArrowUpRight className="w-3 h-3 text-[var(--accent-primary)]" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

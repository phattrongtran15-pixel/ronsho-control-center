import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileSearch, Pin, Sparkles } from 'lucide-react';
import { useSteward } from '../../state/StewardContext';
import { useControlCenter, getModuleMeta } from '../../state/ControlCenterContext';

interface SelectionPopoverState {
  text: string;
  x: number;
  y: number;
}

/**
 * Contextual Assistant floating bar: appears when Ron highlights text anywhere in the
 * workspace (reports, works, logs, notes) to Ask, Analyze, Verify, or Pin to Context Basket.
 */
export const ContextualSelectionBar: React.FC = () => {
  const { openWithPrompt, pinContext, openCompanion } = useSteward();
  const { activeModule, snapshot } = useControlCenter();
  const [pop, setPop] = useState<SelectionPopoverState | null>(null);

  useEffect(() => {
    const handleMouseUp = () => {
      window.setTimeout(() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed) {
          setPop(null);
          return;
        }
        const text = sel.toString().trim();
        if (text.length < 8 || text.length > 1600) {
          setPop(null);
          return;
        }
        const anchorNode = sel.anchorNode;
        const el =
          anchorNode instanceof HTMLElement ? anchorNode : anchorNode?.parentElement ?? null;
        if (el?.closest('input, textarea, [data-no-selection-ai="true"]')) {
          setPop(null);
          return;
        }
        try {
          const range = sel.getRangeAt(0);
          const rect = range.getBoundingClientRect();
          if (rect.width < 10 && rect.height < 10) {
            setPop(null);
            return;
          }
          const x = Math.max(170, Math.min(window.innerWidth - 170, rect.left + rect.width / 2));
          const y = Math.max(58, rect.top - 10);
          setPop({ text, x, y });
        } catch {
          setPop(null);
        }
      }, 20);
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPop(null);
    };

    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  if (!pop) return null;

  const moduleTitle = getModuleMeta(activeModule).label;
  const excerpt = pop.text.slice(0, 600);

  const runAction = (mode: 'ASK' | 'ANALYZE' | 'VERIFY', prefix: string) => {
    const prompt = `${prefix} (trích từ trang ${moduleTitle}):\n\n> ${excerpt}`;
    setPop(null);
    window.getSelection()?.removeAllRanges();
    void openWithPrompt(prompt, 'sidebar', mode);
  };

  const handlePin = () => {
    pinContext({
      kind: 'EVIDENCE',
      refId: `${activeModule}-EXCERPT`,
      label: excerpt.slice(0, 36) + (excerpt.length > 36 ? '…' : ''),
      summary: excerpt,
      sourceState: snapshot.meta.dataMode === 'CONNECTED' ? 'LIVE' : 'DEMO',
    });
    setPop(null);
    window.getSelection()?.removeAllRanges();
    openCompanion('sidebar');
  };

  return (
    <div
      data-testid="contextual-selection-bar"
      data-no-selection-ai="true"
      style={{ left: pop.x, top: pop.y }}
      className="no-print fixed z-50 -translate-x-1/2 -translate-y-full inline-flex items-center gap-0.5 p-1 rounded-[var(--ui-radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-2xl"
    >
      <button
        type="button"
        onClick={() => runAction('ASK', 'Giải thích rõ nội dung sau')}
        className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] text-[11.5px] font-semibold text-[var(--accent-primary-ink)] bg-[var(--accent-primary)] hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
      >
        <Sparkles className="w-3 h-3" />
        <span>Hỏi AI</span>
      </button>
      <button
        type="button"
        onClick={() => runAction('ANALYZE', 'Phân tích sâu và chỉ ra rủi ro/bất thường trong đoạn sau')}
        className="h-7 px-2 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
      >
        <FileSearch className="w-3 h-3 text-[var(--text-muted)]" />
        <span>Phân tích</span>
      </button>
      <button
        type="button"
        onClick={() => runAction('VERIFY', 'Kiểm chứng Kỳ vọng vs Thực tế và Evidence cho đoạn sau')}
        className="h-7 px-2 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
      >
        <CheckCircle2 className="w-3 h-3 text-[var(--text-muted)]" />
        <span>Kiểm chứng</span>
      </button>
      <button
        type="button"
        onClick={handlePin}
        className="h-7 px-2 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
      >
        <Pin className="w-3 h-3" />
        <span>Ghim Context</span>
      </button>
    </div>
  );
};

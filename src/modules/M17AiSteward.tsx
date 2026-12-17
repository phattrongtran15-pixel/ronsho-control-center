import React from 'react';
import { Bot, FileText, Grid, Pin } from 'lucide-react';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { AiCommTab } from '../components/ai-workspace/AiCommTab';
import { AiMoreToolsTab } from '../components/ai-workspace/AiMoreToolsTab';
import { AiNoteSoulTab } from '../components/ai-workspace/AiNoteSoulTab';
import { useAiWorkspaceNavigation } from '../components/ai-workspace/aiWorkspaceStore';
import { MORE_TOOLS_CATALOG, type AiWorkspaceMainTab } from '../components/ai-workspace/aiWorkspaceTypes';

const AI_TABS: Array<{ id: AiWorkspaceMainTab; label: string; icon: React.ReactNode }> = [
  { id: 'comm', label: '1 · AI Communication', icon: <Bot className="w-3.5 h-3.5" /> },
  { id: 'note', label: '2 · Note & Soul 5-Tầng', icon: <FileText className="w-3.5 h-3.5" /> },
  { id: 'more', label: '3 · More (Kho mở rộng & Ghim)', icon: <Grid className="w-3.5 h-3.5" /> },
];

export const M17AiSteward: React.FC = () => {
  const { pinnedIds, navState, togglePin, navigateTab, updateAiNavState } = useAiWorkspaceNavigation();

  return (
    <div data-testid="ai-workspace-root" className="space-y-3">
      {/* Unified 3-Tab AI Workspace Top Switcher + Quick Pinned Bar */}
      <header className="p-2.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="3 Tab AI Workspace">
          {AI_TABS.map((tb) => {
            const active = navState.tab === tb.id;
            return (
              <button
                key={tb.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`ai-ws-tab-${tb.id}`}
                onClick={() => navigateTab(tb.id, tb.id === 'more' ? navState.activeTool : null)}
                className={`h-8 px-3 font-mono-tech text-[11.5px] font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                {tb.icon}
                <span>{tb.label}</span>
              </button>
            );
          })}
        </div>

        {pinnedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-1" data-testid="ai-ws-header-pins">
            <span className="font-mono-tech text-[10px] text-[var(--text-muted)] inline-flex items-center gap-1 mr-1">
              <Pin className="w-3 h-3 text-[var(--accent-primary)]" /> Đã ghim:
            </span>
            {pinnedIds.map((pid) => {
              const spec = MORE_TOOLS_CATALOG.find((c) => c.id === pid);
              if (!spec) return null;
              const isCurrent = navState.tab === 'more' && navState.activeTool === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => navigateTab('more', pid)}
                  className={`h-7 px-2 font-mono-tech text-[10.5px] border cursor-pointer ${
                    isCurrent
                      ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-bold'
                      : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--accent-primary)]'
                  }`}
                >
                  {spec.shortVi}
                </button>
              );
            })}
          </div>
        )}
      </header>

      <ErrorBoundary
        key={`${navState.tab}:${navState.activeTool ?? 'root'}`}
        scope={`ai-workspace:${navState.tab}`}
        onGoHome={() => navigateTab('comm', null)}
      >
        {navState.tab === 'comm' ? (
          <AiCommTab navState={navState} onUpdateNav={updateAiNavState} />
        ) : navState.tab === 'note' ? (
          <AiNoteSoulTab />
        ) : (
          <AiMoreToolsTab
            pinnedIds={pinnedIds}
            activeTool={navState.activeTool}
            onTogglePin={togglePin}
            onOpenTool={(toolId) => navigateTab('more', toolId)}
          />
        )}
      </ErrorBoundary>
    </div>
  );
};

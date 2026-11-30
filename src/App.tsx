import React from 'react';
import { ArrowLeft, ArrowRight, ChevronRight } from 'lucide-react';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { SettingsProvider } from './state/SettingsContext';
import { ControlCenterProvider, getModuleMeta, useControlCenter } from './state/ControlCenterContext';
import { CommandBar } from './components/shell/CommandBar';
import { SidebarNav } from './components/shell/SidebarNav';
import { InspectorPanel } from './components/shell/InspectorPanel';
import { StatusBar } from './components/shell/StatusBar';
import { MobileBottomNav } from './components/shell/MobileBottomNav';
import { SettingsWorkspace } from './components/shell/SettingsWorkspace';
import { CommandPaletteModal } from './components/shell/CommandPaletteModal';
import { SnapshotImportModal } from './components/shell/SnapshotImportModal';
import { LoadingState, StaleBanner } from './components/ui/Primitives';
import { M01ExecutiveOverview } from './modules/M01ExecutiveOverview';
import { M02DecisionCenter } from './modules/M02DecisionCenter';
import { M03WorkControl } from './modules/M03WorkControl';
import { M04AiFleet } from './modules/M04AiFleet';
import { M05SafetyLocks } from './modules/M05SafetyLocks';
import { M06RuntimeOps } from './modules/M06RuntimeOps';
import { M07VerificationCenter } from './modules/M07VerificationCenter';
import { M08LivingArchitecture } from './modules/M08LivingArchitecture';
import { M09AssetLibrary } from './modules/M09AssetLibrary';
import { M10KnowledgeWorkspace } from './modules/M10KnowledgeWorkspace';
import { M11ReportStudio } from './modules/M11ReportStudio';

const ControlCenterShell: React.FC = () => {
  const { t, bi } = useI18n();
  const {
    snapshot,
    activeModule,
    selection,
    focusMode,
    presentationMode,
    isRefreshing,
    canGoBack,
    canGoForward,
    goBack,
    goForward,
    navigate,
    refreshSnapshot,
    switchToDemoMode,
  } = useControlCenter();

  const currentMeta = getModuleMeta(activeModule);

  const renderWorkspace = () => {
    switch (activeModule) {
      case 'M01_EXECUTIVE':
        return <M01ExecutiveOverview />;
      case 'M02_DECISIONS':
        return <M02DecisionCenter />;
      case 'M03_WORK':
        return <M03WorkControl />;
      case 'M04_AI_FLEET':
        return <M04AiFleet />;
      case 'M05_SAFETY_LOCKS':
        return <M05SafetyLocks />;
      case 'M06_RUNTIME_OPS':
        return <M06RuntimeOps />;
      case 'M07_VERIFICATION':
        return <M07VerificationCenter />;
      case 'M08_ARCHITECTURE':
        return <M08LivingArchitecture />;
      case 'M09_ASSETS':
        return <M09AssetLibrary />;
      case 'M10_KNOWLEDGE':
        return <M10KnowledgeWorkspace />;
      case 'M11_REPORTS':
        return <M11ReportStudio />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-x-hidden">
      {/* Zone A: Global Command Bar (52px compact on mobile, full utility bar on desktop) */}
      <CommandBar />

      {/* Middle 3-Zone Workspace Container */}
      <div className="flex-1 flex min-w-0">
        {/* Zone B: Sidebar Navigation (md+ only; hidden in Focus/Presentation mode) */}
        {!focusMode && !presentationMode && <SidebarNav />}

        {/* Zone C: Main Workspace */}
        <main className="flex-1 min-w-0 flex flex-col">
          {/* Desktop Breadcrumb Sub-bar (strictly hidden on mobile < md) */}
          <div className="no-print hidden md:flex border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-6 py-2 items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] shrink-0">
                <button
                  type="button"
                  onClick={goBack}
                  disabled={!canGoBack}
                  aria-label={t('nav.back')}
                  title={t('nav.back')}
                  className="p-1.5 text-[var(--text-primary)] disabled:opacity-35 hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={goForward}
                  disabled={!canGoForward}
                  aria-label={t('nav.forward')}
                  title={t('nav.forward')}
                  className="p-1.5 border-l border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-35 hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] min-w-0 truncate">
                <button
                  type="button"
                  onClick={() => navigate('M01_EXECUTIVE')}
                  className="font-mono-tech text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
                >
                  RON-SHO
                </button>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                <span className="text-[var(--text-secondary)] hidden lg:inline whitespace-nowrap">
                  {t(currentMeta.groupKey)}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] hidden lg:inline shrink-0" />
                <span className="font-semibold text-[var(--text-primary)] truncate">
                  {currentMeta.code}. {t(`mod.${activeModule}.short`)}
                </span>
                {selection && (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span className="font-mono-tech text-[11.5px] text-[var(--accent-kicker)] truncate">
                      {selection.id}
                    </span>
                  </>
                )}
              </nav>
            </div>

            <div className="font-mono-tech text-[11px] text-[var(--text-muted)] hidden lg:block truncate">
              {snapshot.meta.dataMode === 'DEMO'
                ? bi(
                    'DEMO FIXTURE (Audited v0.1-candidate — Không phải live localhost)',
                    'DEMO FIXTURE (Audited v0.1-candidate — Not live localhost)'
                  )
                : snapshot.meta.scopeNote}
            </div>
          </div>

          {/* Workspace Scrollable Body (pb-24 on mobile to clear fixed Bottom Nav Bar) */}
          <div
            className="flex-1 w-full max-w-[1600px] mx-auto pb-24 md:pb-8 min-w-0"
            style={{ paddingLeft: 'var(--space-panel)', paddingRight: 'var(--space-panel)', paddingTop: 'var(--space-panel)' }}
          >
            {snapshot.meta.lastError && (
              <div className="mb-5">
                <StaleBanner
                  message={snapshot.meta.lastError}
                  onRetry={() => void refreshSnapshot()}
                  onReturnDemo={switchToDemoMode}
                />
              </div>
            )}

            {isRefreshing ? <LoadingState /> : renderWorkspace()}
          </div>
        </main>

        {/* Zone D: Contextual Inspector (Docked >=1536px, Drawer on tablet, Slide-up sheet on mobile) */}
        <InspectorPanel />
      </div>

      {/* Zone E: Desktop Bottom Status Bar (hidden on mobile) */}
      <StatusBar />

      {/* Mobile Fixed 5-Slot Bottom Navigation Bar + More Sheet */}
      <MobileBottomNav />

      {/* Global Overlays */}
      <SettingsWorkspace />
      <CommandPaletteModal />
      <SnapshotImportModal />
    </div>
  );
};

export default function App() {
  return (
    <I18nProvider>
      <SettingsProvider>
        <ControlCenterProvider>
          <ControlCenterShell />
        </ControlCenterProvider>
      </SettingsProvider>
    </I18nProvider>
  );
}

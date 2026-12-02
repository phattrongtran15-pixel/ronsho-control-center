import React from 'react';
import { ArrowLeft, ArrowRight, ChevronRight, Minimize2 } from 'lucide-react';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { SettingsProvider } from './state/SettingsContext';
import { AuthProvider } from './state/AuthContext';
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
    deepFocusMode,
    presentationMode,
    isRefreshing,
    canGoBack,
    canGoForward,
    goBack,
    goForward,
    navigate,
    setDeepFocusMode,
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
    <div
      data-deep-focus={deepFocusMode ? 'on' : 'off'}
      className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-x-clip"
    >
      {/* Deep Focus Isolation Strip (Alt+Z) */}
      {deepFocusMode && (
        <div
          data-testid="deep-focus-bar"
          className="no-print sticky top-0 z-30 h-9 bg-[var(--bg-surface)] border-b border-[var(--border-strong)] px-4 sm:px-6 flex items-center justify-between gap-3"
          style={{ borderLeft: '3px solid var(--accent-primary)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono-tech text-[10px] font-bold tracking-[0.12em] uppercase px-1.5 py-0.5 border border-[var(--accent-primary)] text-[var(--accent-kicker)] shrink-0">
              {t('deepFocus.badge')}
            </span>
            <span className="font-mono-tech text-[11px] font-bold text-[var(--text-primary)] truncate">
              {currentMeta.code} · {t(`mod.${activeModule}.title`)}
            </span>
            <span className="hidden md:inline text-[12.5px] text-[var(--text-muted)] truncate">
              · {t('deepFocus.isolated')}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline font-mono-tech text-[10px] text-[var(--text-muted)] uppercase tracking-[0.08em]">
              ALT+Z / ESC
            </span>
            <button
              type="button"
              onClick={() => setDeepFocusMode(false)}
              aria-label={t('deepFocus.exit')}
              className="h-6 px-2.5 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[10px] font-bold uppercase tracking-[0.08em] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Minimize2 className="w-3 h-3" />
              <span>{t('deepFocus.exit')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Standard SaaS 2-Column Global Shell: Full-Height Left Sidebar Rail + Right Workspace Column */}
      <div className="flex-1 flex min-w-0">
        {/* Zone A: Full-height Sidebar Rail (Unified Brand Header + Navigation + Bottom-Left Settings Container) */}
        {!deepFocusMode && !focusMode && !presentationMode && <SidebarNav />}

        {/* Zone B: Workspace Column (Top Command Bar + Breadcrumb + Main Workspace + Inspector + Status Bar) */}
        <div
          className={`flex-1 flex flex-col min-w-0 ${
            !deepFocusMode ? 'pt-[52px] md:pt-0' : ''
          }`}
        >
          {!deepFocusMode && <CommandBar />}

          <div className="flex-1 flex min-w-0">
            {/* Main Workspace (expands to full-screen width in Deep Focus mode) */}
            <main className="flex-1 min-w-0 flex flex-col">
              {/* Desktop Breadcrumb Sub-bar (strictly hidden on mobile < md and in Deep Focus mode) */}
              {!deepFocusMode && (
                <div className="no-print hidden md:flex border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-6 py-2 items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex items-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] shrink-0">
                      <button
                        type="button"
                        onClick={goBack}
                        disabled={!canGoBack}
                        aria-label={t('nav.back')}
                        title={t('nav.back')}
                        className="p-1.5 text-[var(--text-primary)] disabled:opacity-35 hover:bg-[var(--bg-hover)] transition-colors cursor-pointer disabled:cursor-default"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={goForward}
                        disabled={!canGoForward}
                        aria-label={t('nav.forward')}
                        title={t('nav.forward')}
                        className="p-1.5 border-l border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-35 hover:bg-[var(--bg-hover)] transition-colors cursor-pointer disabled:cursor-default"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] min-w-0 truncate">
                      <button
                        type="button"
                        onClick={() => navigate('M01_EXECUTIVE')}
                        className="font-mono-tech text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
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

                  <div className="text-[12.5px] text-[var(--text-muted)] hidden lg:block truncate max-w-[320px]">
                    {snapshot.meta.dataMode === 'DEMO'
                      ? t('shell.demoBreadcrumb')
                      : snapshot.meta.dataMode === 'IMPORTED'
                        ? t('shell.importedBreadcrumb')
                        : t('shell.connectedBreadcrumb')}
                  </div>
                </div>
              )}

              {/* Workspace Scrollable Body (full-screen width in Deep Focus mode; pb-24 on mobile to clear Bottom Nav Bar) */}
              <div
                className={`flex-1 w-full mx-auto min-w-0 ${
                  deepFocusMode ? 'max-w-none pb-10' : 'max-w-[1600px] pb-24 md:pb-8'
                }`}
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

            {/* Zone C: Contextual Inspector (Docked >=1536px, Drawer on tablet, Slide-up sheet on mobile) */}
            <InspectorPanel />
          </div>

          {/* Zone D: Workspace Bottom Status Bar (hidden on mobile and in Deep Focus mode) */}
          {!deepFocusMode && <StatusBar />}
        </div>
      </div>

      {/* Mobile Fixed 5-Slot Bottom Navigation Bar + More Sheet (hidden in Deep Focus mode) */}
      {!deepFocusMode && <MobileBottomNav />}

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
      <AuthProvider>
        <SettingsProvider>
          <ControlCenterProvider>
            <ControlCenterShell />
          </ControlCenterProvider>
        </SettingsProvider>
      </AuthProvider>
    </I18nProvider>
  );
}

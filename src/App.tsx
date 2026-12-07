import React, { useEffect, useRef } from 'react';
import { Minimize2 } from 'lucide-react';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { SettingsProvider, useSettings } from './state/SettingsContext';
import { AuthProvider } from './state/AuthContext';
import { ControlCenterProvider, getModuleMeta, useControlCenter } from './state/ControlCenterContext';
import { getCanonicalModuleIndex } from './data/moduleTaxonomy';
import {
  getPageTransitionClassName,
  getPageTransitionDurationMs,
  getTransitionPreset,
  resolveEffectiveTransition,
  type TransitionDirection,
} from './state/pageTransitions';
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
import { M06RuntimeOps } from './modules/M06RuntimeOps';
import { M08LivingArchitecture } from './modules/M08LivingArchitecture';
import { M10KnowledgeWorkspace } from './modules/M10KnowledgeWorkspace';
import { M11ReportStudio } from './modules/M11ReportStudio';
import { M12A2AInspector } from './modules/M12A2AInspector';
import { M14AgentLiveTrace } from './modules/M14AgentLiveTrace';
import { M15ProjectHub } from './modules/M15ProjectHub';
import { M16SelfHealthContract } from './modules/M16SelfHealthContract';
import { M17AiSteward } from './modules/M17AiSteward';
import { M18AiNotes } from './modules/M18AiNotes';
import { A2AProtocolProvider } from './state/A2AProtocolContext';
import { AiosAdapterProvider } from './state/AiosAdapterContext';
import { StewardProvider } from './state/StewardContext';
import { StewardCompanion } from './components/steward/StewardCompanion';
import { ContextualSelectionBar } from './components/steward/ContextualSelectionBar';

const ControlCenterShell: React.FC = () => {
  const { t } = useI18n();
  const {
    snapshot,
    activeModule,
    focusMode,
    deepFocusMode,
    presentationMode,
    isRefreshing,
    setDeepFocusMode,
    refreshSnapshot,
    switchToDemoMode,
  } = useControlCenter();

  const { settings } = useSettings();
  const currentMeta = getModuleMeta(activeModule);

  const prevIndexRef = useRef<number>(getCanonicalModuleIndex(activeModule));
  const currentIndex = getCanonicalModuleIndex(activeModule);
  const direction: TransitionDirection = currentIndex < prevIndexRef.current ? 'backward' : 'forward';

  useEffect(() => {
    prevIndexRef.current = currentIndex;
  }, [currentIndex]);

  const effectiveTx = resolveEffectiveTransition(settings.pageTransition, settings.reducedMotion);
  const txPreset = getTransitionPreset(effectiveTx);
  const txClass = getPageTransitionClassName(settings.pageTransition, direction, settings.reducedMotion);
  const txMs = getPageTransitionDurationMs(settings.pageTransition, settings.transitionSpeed, settings.reducedMotion);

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
      case 'M06_RUNTIME_OPS':
        return <M06RuntimeOps />;
      case 'M07_VERIFICATION':
        return <M02DecisionCenter />;
      case 'M08_ARCHITECTURE':
      case 'M09_ASSETS':
        return <M08LivingArchitecture />;
      case 'M10_KNOWLEDGE':
        return <M10KnowledgeWorkspace />;
      case 'M11_REPORTS':
        return <M11ReportStudio />;
      case 'M12_A2A_INSPECTOR':
        return <M12A2AInspector />;
      case 'M13_A2A_FLEET_COMMAND':
        return <M04AiFleet />;
      case 'M14_AGENT_LIVE_TRACE':
        return <M14AgentLiveTrace />;
      case 'M15_PROJECT_HUB':
        return <M15ProjectHub />;
      case 'M16_SELF_HEALTH':
        return <M16SelfHealthContract />;
      case 'M17_AI_STEWARD':
        return <M17AiSteward />;
      case 'M18_AI_NOTES':
        return <M18AiNotes />;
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
        <div className="flex-1 flex flex-col min-w-0">
          {!deepFocusMode && <CommandBar />}

          <div className="flex-1 flex min-w-0">
            {/* Main Workspace (expands to full-screen width in Deep Focus mode) */}
            <main className="flex-1 min-w-0 flex flex-col">
              {/* Workspace Scrollable Body (full-bleed edge-to-edge width across wide monitors; pb-24 on mobile to clear Bottom Nav Bar) */}
              <div
                className={`flex-1 w-full max-w-none min-w-0 px-3 sm:px-4 ${
                  deepFocusMode ? 'pb-10' : 'pb-24 md:pb-8'
                }`}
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

                {isRefreshing ? (
                  <LoadingState />
                ) : (
                  <div
                    key={activeModule}
                    data-testid="workspace-transition-stage"
                    data-transition={effectiveTx}
                    data-transition-speed={settings.transitionSpeed}
                    data-transition-dir={direction}
                    className={txClass}
                    style={
                      {
                        '--page-tx-duration': `${txMs}ms`,
                        '--page-tx-ease': txPreset.easing,
                      } as React.CSSProperties
                    }
                  >
                    {renderWorkspace()}
                  </div>
                )}
              </div>
            </main>

            {/* Zone C: Contextual Inspector & Docked Global Assistant Sidebar */}
            <InspectorPanel />
            {!deepFocusMode && <StewardCompanion variant="sidebar" />}
          </div>

          {/* Zone D: Workspace Bottom Status Bar (hidden on mobile and in Deep Focus mode) */}
          {!deepFocusMode && <StatusBar />}
        </div>
      </div>

      {/* Mobile Fixed 5-Slot Bottom Navigation Bar + More Sheet (hidden in Deep Focus mode) */}
      {!deepFocusMode && <MobileBottomNav />}

      {/* Global Overlays */}
      <StewardCompanion variant="overlay" />
      <ContextualSelectionBar />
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
          <AiosAdapterProvider>
            <ControlCenterProvider>
              <A2AProtocolProvider>
                <StewardProvider>
                  <ControlCenterShell />
                </StewardProvider>
              </A2AProtocolProvider>
            </ControlCenterProvider>
          </AiosAdapterProvider>
        </SettingsProvider>
      </AuthProvider>
    </I18nProvider>
  );
}

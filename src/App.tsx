import React, { Suspense, lazy, useEffect, useRef } from 'react';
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
import { Unified3DomainShellBar } from './components/shell/Unified3DomainShellBar';
import { SidebarNav } from './components/shell/SidebarNav';
import { InspectorPanel } from './components/shell/InspectorPanel';
import { StatusBar } from './components/shell/StatusBar';
import { MobileBottomNav } from './components/shell/MobileBottomNav';
import { SettingsWorkspace } from './components/shell/SettingsWorkspace';
import { AccessibilityShortcutsOverlay } from './components/shell/AccessibilityShortcutsOverlay';
import { CommandPaletteModal } from './components/shell/CommandPaletteModal';
import { SnapshotImportModal } from './components/shell/SnapshotImportModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { StaleBanner } from './components/ui/Primitives';
import { M01ExecutiveOverview } from './modules/M01ExecutiveOverview';
import { A2AProtocolProvider } from './state/A2AProtocolContext';
import { AiosAdapterProvider } from './state/AiosAdapterContext';
import { StewardProvider } from './state/StewardContext';
import { StewardCompanion } from './components/steward/StewardCompanion';
import { ContextualSelectionBar } from './components/steward/ContextualSelectionBar';

const M03WorkControl = lazy(() =>
  import('./modules/M03WorkControl').then((m) => ({ default: m.M03WorkControl }))
);
const M03WorkDispatch = lazy(() =>
  import('./modules/M03WorkDispatch').then((m) => ({ default: m.M03WorkDispatch }))
);
const M08LivingArchitecture = lazy(() =>
  import('./modules/M08LivingArchitecture').then((m) => ({ default: m.M08LivingArchitecture }))
);
const M09AssetControl = lazy(() =>
  import('./modules/M09AssetControl').then((m) => ({ default: m.M09AssetControl }))
);
const M10KnowledgeWorkspace = lazy(() =>
  import('./modules/M10KnowledgeWorkspace').then((m) => ({ default: m.M10KnowledgeWorkspace }))
);
const M11ReportStudio = lazy(() =>
  import('./modules/M11ReportStudio').then((m) => ({ default: m.M11ReportStudio }))
);
const M14NativeLiveTrace = lazy(() =>
  import('./modules/M14NativeLiveTrace').then((m) => ({ default: m.M14NativeLiveTrace }))
);
const M15ProjectHub = lazy(() =>
  import('./modules/M15ProjectHub').then((m) => ({ default: m.M15ProjectHub }))
);
const M16SelfHealthContract = lazy(() =>
  import('./modules/M16SelfHealthContract').then((m) => ({ default: m.M16SelfHealthContract }))
);
const M19ChatTruthDomino = lazy(() =>
  import('./modules/M19ChatTruthDomino').then((m) => ({ default: m.M19ChatTruthDomino }))
);
const M20AutomationControl = lazy(() =>
  import('./modules/M20AutomationControl').then((m) => ({ default: m.M20AutomationControl }))
);
const M21SystemArsenal = lazy(() =>
  import('./modules/M21SystemArsenal').then((m) => ({ default: m.M21SystemArsenal }))
);
const M17AiSteward = lazy(() =>
  import('./modules/M17AiSteward').then((m) => ({ default: m.M17AiSteward }))
);

const ControlCenterShell: React.FC = () => {
  const { t } = useI18n();
  const {
    snapshot,
    activeModule,
    focusMode,
    deepFocusMode,
    presentationMode,
    isRefreshing,
    navigate,
    setDeepFocusMode,
    refreshSnapshot,
    switchToDemoMode,
  } = useControlCenter();

  const { settings } = useSettings();
  const currentMeta = getModuleMeta(activeModule);
  const isSystemGridModule =
    activeModule === 'M01_EXECUTIVE' ||
    activeModule === 'M02_DECISIONS' ||
    activeModule === 'M03_WORK' ||
    activeModule === 'M07_VERIFICATION' ||
    activeModule === 'M09_ASSETS' ||
    activeModule === 'M04_AI_FLEET' ||
    activeModule === 'M05_SAFETY_LOCKS' ||
    activeModule === 'M06_RUNTIME_OPS' ||
    activeModule === 'M12_A2A_INSPECTOR' ||
    activeModule === 'M13_A2A_FLEET_COMMAND' ||
    activeModule === 'M16_SELF_HEALTH' ||
    activeModule === 'M08_ARCHITECTURE' ||
    activeModule === 'M20_AUTOMATION_CONTROL' ||
    activeModule === 'M21_SYSTEM_ARSENAL';

  const prevIndexRef = useRef<number>(getCanonicalModuleIndex(activeModule));
  const currentIndex = getCanonicalModuleIndex(activeModule);
  const direction: TransitionDirection = currentIndex < prevIndexRef.current ? 'backward' : 'forward';

  useEffect(() => {
    prevIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    document.documentElement.classList.toggle('sys-grid-proximity', isSystemGridModule);
    return () => {
      document.documentElement.classList.remove('sys-grid-proximity');
    };
  }, [isSystemGridModule]);

  const effectiveTx = resolveEffectiveTransition(settings.pageTransition, settings.reducedMotion);
  const txPreset = getTransitionPreset(effectiveTx);
  const txClass = getPageTransitionClassName(settings.pageTransition, direction, settings.reducedMotion);
  const txMs = getPageTransitionDurationMs(settings.pageTransition, settings.transitionSpeed, settings.reducedMotion);

  const renderWorkspace = () => {
    switch (activeModule) {
      case 'M01_EXECUTIVE':
        return <M01ExecutiveOverview />;
      case 'M02_DECISIONS':
      case 'M03_WORK':
      case 'M07_VERIFICATION':
        return <M03WorkControl />;
      case 'M09_ASSETS':
        return <M09AssetControl />;
      case 'M04_AI_FLEET':
      case 'M05_SAFETY_LOCKS':
      case 'M06_RUNTIME_OPS':
      case 'M12_A2A_INSPECTOR':
      case 'M13_A2A_FLEET_COMMAND':
      case 'M16_SELF_HEALTH':
        return <M16SelfHealthContract />;
      case 'M14_AGENT_LIVE_TRACE':
      case 'CMD_TRACES':
        return <M14NativeLiveTrace />;
      case 'CMD_WORK':
        return <M03WorkDispatch />;
      case 'CMD_SESSIONS':
      case 'CMD_HEALTH':
        return <M16SelfHealthContract />;
      case 'CMD_AI_GUIDE':
        return <M08LivingArchitecture />;
      case 'M08_ARCHITECTURE':
        return <M08LivingArchitecture />;
      case 'M20_AUTOMATION_CONTROL':
        return <M20AutomationControl />;
      case 'M21_SYSTEM_ARSENAL':
        return <M21SystemArsenal />;
      case 'M10_KNOWLEDGE':
        return <M10KnowledgeWorkspace />;
      case 'M11_REPORTS':
        return <M11ReportStudio />;
      case 'M15_PROJECT_HUB':
        return <M15ProjectHub />;
      case 'M19_CHAT_TRUTH':
        return <M19ChatTruthDomino />;
      case 'M17_AI_STEWARD':
      case 'M18_AI_NOTES':
        return <M17AiSteward />;
      default:
        return <M01ExecutiveOverview />;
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
          {!deepFocusMode && <Unified3DomainShellBar />}

          <div className="flex-1 flex min-w-0">
            {/* Main Workspace (expands to full-screen width in Deep Focus mode) */}
            <main className="flex-1 min-w-0 flex flex-col">
              {/* Workspace Scrollable Body (System Grid & Deep Focus expand full-width edge-to-edge) */}
              <div
                className={`flex-1 w-full min-w-0 ${
                  deepFocusMode
                    ? 'max-w-none px-2 sm:px-3 pt-2 pb-2'
                    : isSystemGridModule
                      ? 'max-w-none px-3.5 pt-3 pb-24 md:px-0 md:pt-0 md:pb-0'
                      : activeModule === 'M14_AGENT_LIVE_TRACE' ||
                          activeModule === 'CMD_WORK' ||
                          activeModule === 'CMD_SESSIONS' ||
                          activeModule === 'CMD_HEALTH' ||
                          activeModule === 'CMD_TRACES' ||
                          activeModule === 'CMD_AI_GUIDE'
                        ? 'max-w-none px-3 pt-2 pb-20 md:pb-2'
                        : 'max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-3 sm:pt-5 pb-24 md:pb-10'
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

                {isRefreshing && (
                  <div
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    data-testid="background-refresh-indicator"
                    className="mb-3 inline-flex items-center gap-2 px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tech text-[11px] text-[var(--text-secondary)]"
                  >
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[var(--accent-primary)] animate-pulse"
                    />
                    <span>Đang đồng bộ dữ liệu nền...</span>
                  </div>
                )}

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
                  <ErrorBoundary
                    key={activeModule}
                    scope={`module:${activeModule}`}
                    onGoHome={() => navigate('M01_EXECUTIVE')}
                  >
                    <Suspense
                      fallback={
                        <div className="py-12 text-center font-mono-tech text-[12px] text-[var(--text-muted)]">
                          Đang tải phân khu...
                        </div>
                      }
                    >
                      {renderWorkspace()}
                    </Suspense>
                  </ErrorBoundary>
                </div>
              </div>
            </main>

            {/* Zone C: Contextual Right Card Information Panel (hidden by default; Steward sidebar hidden in AI Chat) */}
            <InspectorPanel />
            {!deepFocusMode && activeModule !== 'M17_AI_STEWARD' && (
              <StewardCompanion variant="sidebar" />
            )}
          </div>

          {/* Zone D: Workspace Bottom Status Bar (hidden on mobile and in Deep Focus mode) */}
          {!deepFocusMode && <StatusBar />}
        </div>
      </div>

      {/* Mobile Fixed 5-Slot Bottom Navigation Bar + More Sheet (hidden in Deep Focus mode) */}
      {!deepFocusMode && <MobileBottomNav />}

      {/* Global Overlays */}
      {activeModule !== 'M17_AI_STEWARD' && <StewardCompanion variant="overlay" />}
      <ContextualSelectionBar />
      <SettingsWorkspace />
      <AccessibilityShortcutsOverlay />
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

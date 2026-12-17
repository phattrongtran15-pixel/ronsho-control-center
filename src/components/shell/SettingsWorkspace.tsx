import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Check,
  Cpu,
  Database,
  DollarSign,
  Download,
  Globe,
  Keyboard,
  Layers,
  LogOut,
  Maximize2,
  Plug,
  RefreshCw,
  RotateCcw,
  Route,
  Search,
  Server,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
  User,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { AiPlatformSettingsPanel } from './AiPlatformSettingsPanel';
import { UnifiedSettings22View } from './UnifiedSettings22View';
import { TailscaleRemotePanel } from './settings/TailscaleRemotePanel';
import { OllamaLocalPanel } from './settings/OllamaLocalPanel';
import { ModeStudioPanel } from './settings/ModeStudioPanel';
import { GitProjectsPanel } from './settings/GitProjectsPanel';
import { DesignContractShowcase } from './settings/DesignContractShowcase';
import { ShortcutTwoColumnGrid } from './AccessibilityShortcutsOverlay';
import { useAuth } from '../../state/AuthContext';
import {
  playSubtlePeakAlertChime,
  type AnomalyAudioVolume,
} from '../editorial/anomalyAudioAlert';
import { useI18n } from '../../i18n/I18nContext';
import {
  PALETTE_PRESETS,
  useSettings,
  type FontFamilyId,
  type FontSizeScaleId,
  type LayoutDensityId,
  type SettingsSectionId,
  type ThemePreference,
  type TimezoneFormatId,
} from '../../state/SettingsContext';
import { MODULE_CATALOG, useControlCenter } from '../../state/ControlCenterContext';
import {
  PAGE_TRANSITION_PRESETS,
  getPageTransitionClassName,
  getPageTransitionDurationMs,
  getTransitionPreset,
  resolveEffectiveTransition,
  type TransitionSpeedId,
} from '../../state/pageTransitions';
import {
  HOVER_SPRING_PRESETS,
  POINTER_GLOW_PRESETS,
} from '../../state/hoverEffects';
import { SfMotionSparkle, SfPaintPalette } from '../icons/AppleSymbols';
import type { ModuleId } from '../../types/controlCenter';

interface PingState {
  status: 'idle' | 'pinging' | 'ok' | 'fail';
  detail?: string;
}

const FONT_OPTIONS: { id: FontFamilyId; label: string; sample: string }[] = [
  { id: 'plus-jakarta-sans', label: 'Plus Jakarta Sans', sample: 'Điều hành RON AIOS · Tối ưu dấu Tiếng Việt' },
  { id: 'jetbrains-mono', label: 'JetBrains Mono', sample: '0123456789 · SHA-256 · B01–B10' },
  { id: 'system-ui', label: 'System UI Native', sample: 'Phông chữ mặc định của hệ điều hành' },
];

export const SettingsWorkspace: React.FC = () => {
  const { locale, setLocale, t, bi } = useI18n();
  const { user, authError, signOutUser } = useAuth();
  const {
    settings,
    settingsOpen,
    settingsSection,
    closeSettings,
    openShortcutsOverlay,
    setSettingsSection,
    updateSettings,
    updateProfile,
    updateEndpointUrl,
    resetAllSettings,
    exportConfigJson,
    importConfigJson,
    clearLocalCache,
  } = useSettings();
  const {
    snapshot,
    deepFocusMode,
    isRefreshing,
    setImportModalOpen,
    switchToDemoMode,
    refreshSnapshot,
    toggleDeepFocusMode,
  } = useControlCenter();

  const [query, setQuery] = useState('');
  const [pingMap, setPingMap] = useState<Record<string, PingState>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [previewNonce, setPreviewNonce] = useState(0);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const initials = useMemo(() => {
    const clean = settings.profile.displayName.trim();
    if (!clean) return 'RO';
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }, [settings.profile.displayName]);

  const navGroups: {
    groupLabel: string;
    items: { id: SettingsSectionId; label: string; icon: React.ReactNode; keywords: string }[];
  }[] = useMemo(
    () => [
      {
        groupLabel: 'AI PLATFORM (01–12)',
        items: [
          {
            id: 'general',
            label: '01. General & Profile',
            icon: <Sliders className="w-4 h-4 shrink-0" />,
            keywords: '01 general profile language vi en timezone audio ngôn ngữ chung',
          },
          {
            id: 'ai-providers',
            label: '02. AI Providers',
            icon: <Plug className="w-4 h-4 shrink-0" />,
            keywords: '02 providers openai gemini anthropic openrouter ollama lm studio gateway api key credential',
          },
          {
            id: 'ai-models',
            label: '03. Model Management',
            icon: <Cpu className="w-4 h-4 shrink-0" />,
            keywords: '03 model registry discovery manual context window vision reasoning coding',
          },
          {
            id: 'ai-routing',
            label: '04. Model Routing',
            icon: <Route className="w-4 h-4 shrink-0" />,
            keywords: '04 routing auto model fallback privacy cost latency priority',
          },
          {
            id: 'ai-agents',
            label: '05. Assistant & Agents',
            icon: <Bot className="w-4 h-4 shrink-0" />,
            keywords: '05 assistant agents steward verifier personality instructions authority',
          },
          {
            id: 'ai-runtime',
            label: '06. Runtime & Connections',
            icon: <Server className="w-4 h-4 shrink-0" />,
            keywords: '06 runtime connections local cloud mcp cli api gateway a2a bridge 8001',
          },
          {
            id: 'ai-tools',
            label: '07. Tools & Skills',
            icon: <Wrench className="w-4 h-4 shrink-0" />,
            keywords: '07 tools skills capability matrix slash audit health',
          },
          {
            id: 'ai-memory',
            label: '08. Knowledge & Memory',
            icon: <Layers className="w-4 h-4 shrink-0" />,
            keywords: '08 knowledge memory 4 layer context dossier pinned',
          },
          {
            id: 'ai-security',
            label: '09. Security & Permissions',
            icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
            keywords: '09 security permissions secret vault credentials ssrf t4 sovereign',
          },
          {
            id: 'ai-automation',
            label: '10. Automation & Triggers',
            icon: <Zap className="w-4 h-4 shrink-0" />,
            keywords: '10 automation triggers schedule event approval',
          },
          {
            id: 'ai-usage',
            label: '11. Usage & Cost',
            icon: <DollarSign className="w-4 h-4 shrink-0" />,
            keywords: '11 usage cost token quota budget latency telemetry',
          },
          {
            id: 'ai-diagnostics',
            label: '12. Diagnostics & Activity',
            icon: <Activity className="w-4 h-4 shrink-0" />,
            keywords: '12 diagnostics activity health check persistence readback evidence log',
          },
        ],
      },
      {
        groupLabel: t('settings.group.app'),
        items: [
          {
            id: 'operations',
            label: bi('Vận hành & Biểu đồ', 'Operations & Charts'),
            icon: <Sliders className="w-4 h-4 shrink-0" />,
            keywords: 'operations charts viz mode sla aging cancelled labels confirm live mock minimal icon tối giản biểu đồ vận hành',
          },
          {
            id: 'profile',
            label: t('settings.section.profile'),
            icon: <User className="w-4 h-4 shrink-0" />,
            keywords: 'profile identity name handle role authority sovereign account hồ sơ danh tính',
          },
          {
            id: 'appearance',
            label: t('settings.section.appearance'),
            icon: <SfPaintPalette size={16} />,
            keywords: 'appearance theme dark light system palette color font size density hover motion transition animation chuyển cảnh hiệu ứng giao diện màu chữ',
          },
          {
            id: 'shortcuts',
            label: t('settings.section.shortcuts'),
            icon: <Keyboard className="w-4 h-4 shrink-0" />,
            keywords: 'accessibility keyboard shortcuts hotkeys a11y ctrl k comma esc focus motion trợ năng phím tắt',
          },
          {
            id: 'data',
            label: t('settings.section.data'),
            icon: <Database className="w-4 h-4 shrink-0" />,
            keywords: 'data snapshot import export json cache reset demo dữ liệu',
          },
          {
            id: 'integrations',
            label: t('settings.section.integrations'),
            icon: <Server className="w-4 h-4 shrink-0" />,
            keywords: 'integrations endpoints localhost 8001 5174 5188 8798 8791 3000 8809 ping tích hợp cổng',
          },
        ],
      },
    ],
    [t, bi]
  );

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return navGroups;
    return navGroups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (item) => item.label.toLowerCase().includes(q) || item.keywords.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [navGroups, query]);

  useEffect(() => { if (!settingsOpen) return; const onK = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); closeSettings(); } }; window.addEventListener('keydown', onK, true); return () => window.removeEventListener('keydown', onK, true); }, [settingsOpen, closeSettings]);

  if (!settingsOpen) return null;

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2400);
  };

  const pingEndpoint = async (id: string, baseUrl: string, healthPath: string) => {
    const clean = baseUrl.trim().replace(/\/+$/, '');
    setPingMap((prev) => ({ ...prev, [id]: { status: 'pinging' } }));
    const started = performance.now();
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3200);
      const res = await fetch(`${clean}${healthPath}`, {
        method: 'GET',
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      const ms = Math.round(performance.now() - started);
      if (res.ok) {
        setPingMap((prev) => ({
          ...prev,
          [id]: { status: 'ok', detail: `HTTP ${res.status} · ${ms}ms` },
        }));
      } else {
        setPingMap((prev) => ({
          ...prev,
          [id]: { status: 'fail', detail: `HTTP ${res.status} · ${ms}ms` },
        }));
      }
    } catch {
      setPingMap((prev) => ({
        ...prev,
        [id]: {
          status: 'fail',
          detail: bi('UNREACHABLE (Sandbox/CORS)', 'UNREACHABLE (Sandbox/CORS)'),
        },
      }));
    }
  };

  const pingAll = () => {
    settings.endpoints.forEach((ep) => {
      void pingEndpoint(ep.id, ep.url, ep.healthPath);
    });
  };

  const allFlatItems = filteredGroups.flatMap((g) => g.items);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('settings.title')}
      className="no-print fixed inset-0 z-50 flex items-stretch justify-center bg-black/75"
    >
      {/* Backdrop click to close on desktop */}
      <div className="fixed inset-0" onClick={closeSettings} aria-hidden="true" />

      {/* Full-height 2-column Settings Workspace Shell */}
      <div className="relative z-10 w-full md:max-w-[1140px] md:my-6 md:mx-4 bg-[var(--bg-canvas)] border border-[var(--border-strong)] flex flex-col md:flex-row overflow-hidden">
        {/* LEFT COLUMN: Sidebar Navigation (Desktop) */}
        <aside className="hidden md:flex w-[276px] shrink-0 flex-col bg-[var(--bg-surface)] border-r border-[var(--border-hairline)]">
          <div className="px-4 pt-4 pb-3 border-b border-[var(--border-hairline)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
                {t('settings.title')}
              </h2>
              <span className="font-mono-tech text-[10px] px-1.5 py-0.5 border border-[var(--border-hairline)] text-[var(--text-muted)]">
                Ctrl+,
              </span>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('settings.searchPlaceholder')}
                aria-label={t('settings.searchPlaceholder')}
                className="w-full h-9 pl-8 pr-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
          </div>

          {/* Mini Profile Card (ChatGPT Desktop inspired) */}
          <button
            type="button"
            onClick={() => setSettingsSection('profile')}
            className={`mx-3 mt-3 p-2.5 border text-left flex items-center gap-2.5 transition-colors ${
              settingsSection === 'profile'
                ? 'bg-[var(--bg-elevated)] border-[var(--border-strong)]'
                : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div
              className="w-8 h-8 shrink-0 flex items-center justify-center font-mono-tech text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-ink)',
              }}
            >
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-[var(--text-primary)] truncate">
                {settings.profile.displayName}
              </div>
              <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate">
                {settings.profile.handle}
              </div>
            </div>
          </button>

          {/* Categorized Settings Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
            {filteredGroups.map((group) => (
              <div key={group.groupLabel} className="space-y-1">
                <div className="px-2 font-mono-tech text-[10px] font-semibold tracking-[0.12em] uppercase text-[var(--text-muted)]">
                  {group.groupLabel}
                </div>
                {group.items.map((item) => {
                  const active = settingsSection === item.id;
                  return (
                      <button
                      key={item.id}
                      type="button"
                      onClick={() => setSettingsSection(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-[13px] text-left border transition-colors ${
                        active
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold border-[var(--border-strong)]'
                          : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                      }`}
                      style={active ? { borderLeft: '2px solid var(--accent-primary)' } : undefined}
                    >
                      {!settings.minimalIconMode && (
                        <span className={active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}>
                          {item.icon}
                        </span>
                      )}
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="p-3 border-t border-[var(--border-hairline)] font-mono-tech text-[10.5px] text-[var(--text-muted)] flex items-center justify-between">
            <span>RON-SHO CC v{snapshot.meta.version}</span>
            <span>{locale.toUpperCase()}</span>
          </div>
        </aside>

        {/* RIGHT COLUMN: Mobile Top Strip + Active Settings Content */}
        <div className="flex-1 flex flex-col min-w-0 bg-[var(--bg-canvas)]">
          {/* Top Header Bar */}
          <div className="h-[52px] px-4 sm:px-6 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-mono-tech text-[10.5px] px-1.5 py-0.5 border border-[var(--accent-primary)] text-[var(--accent-kicker)] uppercase">
                CFG
              </span>
              <h3 className="font-display text-[15px] sm:text-[17px] font-bold text-[var(--text-primary)] truncate">
                {allFlatItems.find((i) => i.id === settingsSection)?.label ?? t('settings.title')}
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {feedback && (
                <span className="font-mono-tech text-[11px] text-[var(--data-emerald)] inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> {feedback}
                </span>
              )}
              <button
                type="button"
                onClick={openShortcutsOverlay}
                aria-label={t('settings.a11y.overlayTitle')}
                title={`${t('settings.a11y.overlayTitle')} (?)`}
                className="h-10 px-2.5 sm:px-3 border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] hover:border-[var(--accent-primary)] text-[var(--text-primary)] inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors"
              >
                <Keyboard className="w-3.5 h-3.5 text-[var(--accent-kicker)] shrink-0" />
                <span className="hidden sm:inline">{t('settings.a11y.overlayTitle')}</span>
                <kbd className="px-1.5 py-0.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[10px] text-[var(--accent-kicker)]">
                  ?
                </kbd>
              </button>
              <button
                type="button"
                onClick={closeSettings}
                aria-label={t('common.close')}
                className="w-10 h-10 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile Horizontal Section Tabs (< md) */}
          <div className="md:hidden border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 space-y-2 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('settings.searchPlaceholder')}
                className="w-full h-9 pl-8 pr-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)]"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto snap-rail pb-0.5">
              {allFlatItems.map((item) => {
                const active = settingsSection === item.id;
                return (
                  <button
                    key={`mob-set-${item.id}`}
                    type="button"
                    onClick={() => setSettingsSection(item.id)}
                    className={`h-9 px-3 font-mono-tech text-[11px] uppercase tracking-[0.06em] border whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                      active
                        ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-bold'
                        : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {!settings.minimalIconMode && item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Scrollable Settings Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
            <div className="max-w-3xl space-y-6">
              <UnifiedSettings22View activeSection={settingsSection} onSelectSection={setSettingsSection} />
              <div
                data-testid="settings-scope-precedence"
                className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[10.5px]"
              >
                <span className="font-bold uppercase text-[var(--accent-kicker)]">MR-02 · Thứ tự ưu tiên cấu hình:</span>
                <span className="text-[var(--text-primary)] font-semibold">Policy &gt; Session &gt; Project &gt; User &gt; Default</span>
              </div>
              {/* SECTION 1: PROFILE & IDENTITY */}
              {settingsSection === 'profile' && (
                <>
                  <div className="pb-4 border-b border-[var(--border-hairline)]">
                    <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)]">
                      {t('settings.section.profile')}
                    </h4>
                    <p className="text-[13.5px] text-[var(--text-secondary)] mt-1">
                      {t('settings.profile.desc')}
                    </p>
                  </div>

                  <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.profile.name')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.profile.nameDesc')}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={settings.profile.displayName}
                        onChange={(e) => updateProfile({ displayName: e.target.value })}
                        className="h-10 px-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[13.5px] text-[var(--text-primary)] w-full sm:w-64"
                      />
                    </div>

                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.profile.handle')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.profile.handleDesc')}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={settings.profile.handle}
                        onChange={(e) => updateProfile({ handle: e.target.value })}
                        className="h-10 px-3 font-mono-tech bg-[var(--bg-surface)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[13px] text-[var(--text-primary)] w-full sm:w-64"
                      />
                    </div>

                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.profile.role')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.profile.roleDesc')}
                        </div>
                      </div>
                      <span className="font-mono-tech text-[12px] px-3 py-2 border border-[var(--accent-primary)] text-[var(--accent-kicker)] bg-[var(--bg-surface)] shrink-0">
                        {settings.profile.roleCeiling}
                      </span>
                    </div>

                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.profile.workspace')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.profile.workspaceDesc')}
                        </div>
                      </div>
                      <span className="font-mono-tech text-[12px] px-3 py-2 border border-[var(--border-hairline)] text-[var(--text-primary)] bg-[var(--bg-surface)] shrink-0">
                        {settings.profile.workspace} · {snapshot.meta.host}
                      </span>
                    </div>

                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {bi('Phiên đăng nhập & Bảo mật tài khoản', 'Session & Account Authentication')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {user?.email
                            ? bi(`Đang đăng nhập bằng ${user.email}`, `Signed in as ${user.email}`)
                            : bi('Đăng xuất phiên làm việc hiện tại trên trình duyệt này.', 'Sign out of the current browser session.')}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid="settings-logout-btn"
                        onClick={() => {
                          void signOutUser().then(() => {
                            flash(bi('Đã gửi yêu cầu đăng xuất.', 'Sign-out completed.'));
                          });
                        }}
                        className="h-10 px-4 border border-[var(--status-danger)] text-[var(--status-danger)] bg-[var(--bg-surface)] hover:bg-[var(--status-danger-bg)] font-mono-tech text-[12px] font-semibold uppercase inline-flex items-center gap-2 shrink-0 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{bi('Đăng xuất', 'Sign Out')}</span>
                      </button>
                    </div>
                  </div>

                  {authError && (
                    <div
                      role="alert"
                      data-testid="settings-auth-error"
                      className="p-3 border border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[12.5px] text-[var(--status-danger)]"
                    >
                      {authError}
                    </div>
                  )}
                </>
              )}

              {/* SECTION 2: GENERAL */}
              {settingsSection === 'general' && (
                <>
                  <div className="pb-4 border-b border-[var(--border-hairline)]">
                    <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)]">
                      {t('settings.section.general')}
                    </h4>
                    <p className="text-[13.5px] text-[var(--text-secondary)] mt-1">
                      {t('settings.general.desc')}
                    </p>
                  </div>

                  <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
                    {/* Language */}
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                          <Globe className="w-4 h-4 text-[var(--accent-primary)]" />
                          <span>{t('settings.general.language')}</span>
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                          {t('settings.general.languageDesc')}
                        </div>
                      </div>
                      <div className="flex items-center border border-[var(--border-hairline)] shrink-0">
                        {(['vi', 'en'] as const).map((lang) => (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => {
                              setLocale(lang);
                              flash(lang === 'vi' ? 'Đã chuyển sang Tiếng Việt' : 'Switched to English');
                            }}
                            className={`h-10 px-4 font-mono-tech text-[12px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                              locale === lang
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {lang === 'vi' ? 'Tiếng Việt (VI)' : 'English (EN)'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Default Landing Module */}
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.general.landing')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.general.landingDesc')}
                        </div>
                      </div>
                      <select
                        value={settings.defaultLandingModule}
                        onChange={(e) =>
                          updateSettings({ defaultLandingModule: e.target.value as ModuleId })
                        }
                        className="h-10 px-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none w-full sm:w-64"
                      >
                        {MODULE_CATALOG.map((m) => (
                          <option key={m.id} value={m.id} className="bg-[var(--bg-surface)]">
                            {m.code}. {t(`mod.${m.id}.short`)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Auto-Refresh Interval */}
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.general.refresh')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.general.refreshDesc')}
                        </div>
                      </div>
                      <div className="flex items-center border border-[var(--border-hairline)] shrink-0">
                        {([0, 15, 30, 60] as const).map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => updateSettings({ autoRefreshSeconds: sec })}
                            className={`h-10 px-3 font-mono-tech text-[11.5px] font-semibold uppercase ${
                              settings.autoRefreshSeconds === sec
                                ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {sec === 0 ? t('common.off') : `${sec}s`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Timezone */}
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.general.timezone')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.general.timezoneDesc')}
                        </div>
                      </div>
                      <div className="flex items-center border border-[var(--border-hairline)] shrink-0">
                        {(['LOCAL_ICT', 'UTC'] as TimezoneFormatId[]).map((tz) => (
                          <button
                            key={tz}
                            type="button"
                            onClick={() => updateSettings({ timezoneFormat: tz })}
                            className={`h-10 px-3.5 font-mono-tech text-[11.5px] font-semibold uppercase ${
                              settings.timezoneFormat === tz
                                ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {tz === 'LOCAL_ICT' ? 'ICT (+07:00)' : 'UTC (Z)'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Peak Anomaly Audio Alerts (Web Audio API) */}
                    <div
                      data-testid="settings-audio-alerts-row"
                      className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                          {settings.anomalyAudioAlerts ? (
                            <Volume2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                          ) : (
                            <VolumeX className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                          )}
                          <span>{t('settings.general.audioAlerts')}</span>
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                          {t('settings.general.audioAlertsDesc')}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {/* Subtle Volume Level Selector */}
                        <div
                          role="group"
                          aria-label={t('settings.general.audioAlerts')}
                          className={`flex items-center border border-[var(--border-hairline)] ${
                            settings.anomalyAudioAlerts ? 'opacity-100' : 'opacity-45'
                          }`}
                        >
                          {(
                            [
                              { id: 'low', label: t('settings.general.audioVolLow') },
                              { id: 'medium', label: t('settings.general.audioVolMedium') },
                              { id: 'high', label: t('settings.general.audioVolHigh') },
                            ] as Array<{ id: AnomalyAudioVolume; label: string }>
                          ).map((vol, idx) => (
                            <button
                              key={vol.id}
                              type="button"
                              disabled={!settings.anomalyAudioAlerts}
                              onClick={() => updateSettings({ anomalyAudioVolume: vol.id })}
                              data-testid={`settings-audio-volume-${vol.id}`}
                              aria-pressed={settings.anomalyAudioVolume === vol.id}
                              className={`h-9 px-2.5 font-mono-tech text-[11px] font-semibold uppercase transition-colors cursor-pointer disabled:cursor-not-allowed ${
                                idx > 0 ? 'border-l border-[var(--border-hairline)]' : ''
                              } ${
                                settings.anomalyAudioVolume === vol.id
                                  ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {vol.label}
                            </button>
                          ))}
                        </div>

                        {/* Preview Subtle Chime */}
                        <button
                          type="button"
                          onClick={() => {
                            void playSubtlePeakAlertChime({
                              volume: settings.anomalyAudioVolume,
                              reason: 'test',
                            }).then((res) => {
                              flash(
                                res.played
                                  ? t('settings.general.audioPlayed')
                                  : t('settings.general.audioBlocked')
                              );
                            });
                          }}
                          data-testid="settings-audio-alerts-test"
                          className="h-9 px-3 font-mono-tech text-[11px] font-semibold uppercase border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {t('settings.general.audioTest')}
                        </button>

                        {/* Enable / Mute Toggle Switch */}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={settings.anomalyAudioAlerts}
                          onClick={() => {
                            const next = !settings.anomalyAudioAlerts;
                            updateSettings({ anomalyAudioAlerts: next });
                            flash(
                              next
                                ? t('settings.general.audioOn')
                                : t('settings.general.audioOff')
                            );
                          }}
                          data-testid="settings-audio-alerts-toggle"
                          className={`h-9 px-3.5 font-mono-tech text-[11px] font-semibold uppercase border inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                            settings.anomalyAudioAlerts
                              ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          {settings.anomalyAudioAlerts ? (
                            <Volume2 className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <VolumeX className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>
                            {settings.anomalyAudioAlerts
                              ? t('settings.general.audioOn')
                              : t('settings.general.audioOff')}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Deep Focus Mode */}
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('deepFocus.title')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('deepFocus.isolated')} (Alt+Z)
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          toggleDeepFocusMode();
                          closeSettings();
                        }}
                        className={`h-10 px-3.5 font-mono-tech text-[11px] font-semibold uppercase border inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                          deepFocusMode
                            ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>{deepFocusMode ? t('deepFocus.exit') : t('deepFocus.badge')}</span>
                      </button>
                    </div>
                  </div>
                  <GitProjectsPanel />
                </>
              )}

              {/* SECTION 2B: OPERATIONS & VISUAL INTELLIGENCE (WAVE 6 PRO SETTINGS) */}
              {settingsSection === 'operations' && (
                <>
                  <div className="pb-4 border-b border-[var(--border-hairline)]">
                    <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)]">
                      {bi('Vận hành & Báo cáo Tổng hợp', 'Operations & Combined Reports')}
                    </h4>
                    <p className="text-[13.5px] text-[var(--text-secondary)] mt-1">
                      {bi(
                        'Chuyển nhanh 2 chế độ màu sắc (Tối · Obsidian / Sáng · Work Command Daylight) cho báo cáo tổng hợp & Work Control, ngưỡng cảnh báo SLA và lớp xác nhận duyệt.',
                        'Switch between 2 color modes (Obsidian Dark / Work Command Daylight) for combined reports & Work Control, SLA thresholds, and approval guards.'
                      )}
                    </p>
                  </div>

                  <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
                    {/* 2-Mode Report & Control Color Scheme */}
                    <div className="py-4 flex flex-col gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {bi('Chế độ màu sắc Báo cáo & Work Control (2 chế độ)', 'Report & Work Control Color Mode (2 Modes)')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                          {bi(
                            'Áp dụng ngay lập tức cho toàn bộ bảng điều khiển Work Control, biểu đồ BI và file Báo cáo Tổng (2 Report) khi xuất.',
                            'Applies immediately to Work Control, BI charts, and exported Combined (2-Report) HTML reports.'
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            updateSettings({ themePreference: 'dark' });
                            flash(bi('Đã chuyển sang Chế độ Tối · Obsidian', 'Switched to Dark · Obsidian'));
                          }}
                          className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                            settings.themePreference === 'dark'
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 ring-1 ring-[var(--accent-primary)]/40'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                              {bi('1. Chế độ Tối · Obsidian', '1. Dark · Obsidian')}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="w-3 h-3 rounded-full bg-[#09090b] border border-zinc-600" />
                              <span className="w-3 h-3 rounded-full bg-[#f97316]" />
                            </span>
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-1">
                            {bi('Nền đen sâu dịu mắt ban đêm, nổi bật chỉ số cam & biểu đồ BI.', 'Deep obsidian canvas for low-light focus with crisp orange & BI highlights.')}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateSettings({ themePreference: 'light' });
                            flash(bi('Đã chuyển sang Chế độ Sáng · Work Command', 'Switched to Light · Work Command'));
                          }}
                          className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                            settings.themePreference === 'light'
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 ring-1 ring-[var(--accent-primary)]/40'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                              {bi('2. Chế độ Sáng · Work Command', '2. Light · Work Command')}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="w-3 h-3 rounded-full bg-[#f8fafc] border border-slate-300" />
                              <span className="w-3 h-3 rounded-full bg-[#2563eb]" />
                            </span>
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-1">
                            {bi('Nền sáng sạch kiểu Work Command Center, tối ưu đọc ban ngày & in báo cáo.', 'Crisp daylight Work Command palette optimized for daytime reading & report export.')}
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Executive Minimal Icon Mode */}
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {bi('Chế độ Tối giản Icon (Executive Minimal)', 'Executive Minimal Icon Mode')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                          {bi(
                            'Lược bỏ các icon trang trí dư thừa trong thanh điều hướng Cài đặt và danh sách duyệt để giao diện gọn, sắc nét và chuyên nghiệp hơn.',
                            'Remove decorative icons across Settings navigation and Action Required rows for a clean, executive look.'
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !settings.minimalIconMode;
                          updateSettings({ minimalIconMode: next });
                          flash(next ? bi('Đã bật Tối giản Icon', 'Minimal Icon Mode ON') : bi('Đã hiện đầy đủ Icon', 'Full Icons ON'));
                        }}
                        className={`h-10 px-4 font-mono-tech text-[11.5px] font-semibold uppercase border shrink-0 cursor-pointer transition-colors ${
                          settings.minimalIconMode
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {settings.minimalIconMode ? bi('ĐANG BẬT · TỐI GIẢN', 'ON · MINIMAL') : bi('ĐANG TẮT · ĐẦY ĐỦ', 'OFF · FULL')}
                      </button>
                    </div>

                    {/* Default Chart Pivot Mode */}
                    <div className="py-4 flex flex-col gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {bi('Góc nhìn biểu đồ mặc định (Work Control)', 'Default Work Control Chart View')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                          {bi(
                            'Chọn góc nhìn mở sẵn mỗi khi anh truy cập SYS-02 Work Control.',
                            'Choose which visual intelligence pivot opens by default in SYS-02 Work Control.'
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(
                          [
                            { id: 'LIFECYCLE', label: bi('Vòng đời (8 chặng)', 'Lifecycle') },
                            { id: 'PRIORITY', label: bi('Ưu tiên P0–P2', 'Priority P0–P2') },
                            { id: 'OWNER', label: bi('Tải AI Owner', 'AI Owner Load') },
                            { id: 'TREND_AGING', label: bi('Nhịp & Tuổi SLA', 'Trend & Aging') },
                          ] as const
                        ).map((opt) => {
                          const active = settings.defaultVizMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                updateSettings({ defaultVizMode: opt.id });
                                flash(opt.label);
                              }}
                              className={`h-10 px-3 text-[12px] font-semibold border cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Default Hide Cancelled */}
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {bi('Mặc định ẩn Work đã hủy (Cancelled)', 'Hide Cancelled Works by Default')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                          {bi(
                            'Tập trung biểu đồ vào 7 chặng vận hành thật, tránh cột Cancelled làm lấn tỷ lệ.',
                            'Focus charts on the 7 active lifecycle stages without Cancelled distorting scale.'
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !settings.defaultHideCancelled;
                          updateSettings({ defaultHideCancelled: next });
                          flash(next ? bi('Mặc định ẩn Cancelled', 'Hide Cancelled ON') : bi('Mặc định hiện đủ 8 chặng', 'Show all 8 stages'));
                        }}
                        className={`h-10 px-4 font-mono-tech text-[11.5px] font-semibold uppercase border shrink-0 cursor-pointer transition-colors ${
                          settings.defaultHideCancelled
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {settings.defaultHideCancelled ? bi('ĐANG ẨN', 'HIDDEN') : bi('HIỆN ĐỦ 8 CHẶNG', 'SHOW ALL')}
                      </button>
                    </div>

                    {/* Show Chart Data Labels */}
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {bi('Hiển thị số liệu trực tiếp trên cột biểu đồ', 'Show Direct Data Labels on Bars')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                          {bi(
                            'Gắn con số ngay trên đỉnh cột để đọc nhanh trên điện thoại mà không cần chạm giữ.',
                            'Render count labels directly above chart bars for instant readability on mobile.'
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !settings.showChartDataLabels;
                          updateSettings({ showChartDataLabels: next });
                          flash(next ? bi('Đã bật nhãn số biểu đồ', 'Chart labels ON') : bi('Đã tắt nhãn số biểu đồ', 'Chart labels OFF'));
                        }}
                        className={`h-10 px-4 font-mono-tech text-[11.5px] font-semibold uppercase border shrink-0 cursor-pointer transition-colors ${
                          settings.showChartDataLabels
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {settings.showChartDataLabels ? bi('HIỂN THỊ', 'VISIBLE') : bi('ẨN NHÃN', 'HIDDEN')}
                      </button>
                    </div>

                    {/* Decision Confirmation Guards */}
                    <div className="py-4 flex flex-col gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {bi('Lớp xác nhận an toàn khi Duyệt / Từ chối', 'Approval Confirmation Guardrails')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                          {bi(
                            'Chủ động bật/tắt bước hỏi lại 1 nhịp trước khi ghi quyết định vào AIOS.db thật hoặc chế độ thử nghiệm.',
                            'Control whether a 1-step confirmation prompt is required for LIVE AIOS.db vs MOCK decisions.'
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            const next = !settings.confirmLiveDecisions;
                            updateSettings({ confirmLiveDecisions: next });
                            flash(next ? bi('Bật xác nhận LIVE', 'LIVE guard ON') : bi('Duyệt 1 chạm LIVE', '1-tap LIVE'));
                          }}
                          className={`p-3 text-left border cursor-pointer transition-colors ${
                            settings.confirmLiveDecisions
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                              {bi('Xác nhận khi ghi LIVE (AIOS.db)', 'Confirm LIVE Writes')}
                            </span>
                            <span className="font-mono-tech text-[10.5px] font-bold uppercase text-[var(--accent-kicker)]">
                              {settings.confirmLiveDecisions ? 'ON' : 'OFF'}
                            </span>
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-1">
                            {bi('Khuyến nghị BẬT để tránh chạm nhầm trên điện thoại.', 'Recommended ON to prevent accidental taps.')}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const next = !settings.confirmMockDecisions;
                            updateSettings({ confirmMockDecisions: next });
                            flash(next ? bi('Bật xác nhận MOCK', 'MOCK guard ON') : bi('Duyệt 1 chạm MOCK', '1-tap MOCK'));
                          }}
                          className={`p-3 text-left border cursor-pointer transition-colors ${
                            settings.confirmMockDecisions
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                              {bi('Xác nhận ở chế độ thử (MOCK)', 'Confirm MOCK Decisions')}
                            </span>
                            <span className="font-mono-tech text-[10.5px] font-bold uppercase text-[var(--accent-kicker)]">
                              {settings.confirmMockDecisions ? 'ON' : 'OFF'}
                            </span>
                          </div>
                          <div className="text-[11.5px] text-[var(--text-muted)] mt-1">
                            {bi('TẮT để thao tác thử nghiệm nhanh 1 chạm.', 'Keep OFF for fast 1-tap dry runs.')}
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* SLA Aging Thresholds */}
                    <div className="py-4 flex flex-col gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {bi('Ngưỡng cảnh báo Tuổi kẹt SLA (Ngày)', 'SLA Aging Thresholds (Days)')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                          {bi(
                            'Tự định nghĩa mốc cảnh báo vàng và mốc treo đỏ trong biểu đồ Tuổi kẹt SLA.',
                            'Define custom amber warning and red critical aging thresholds for open Works.'
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2">
                          <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
                            {bi('Mốc cảnh báo (Vàng)', 'Warning Threshold (Amber)')}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {([1, 2, 3, 5] as const).map((days) => (
                              <button
                                key={`warn-${days}`}
                                type="button"
                                onClick={() => {
                                  const nextCrit =
                                    settings.slaCriticalDays <= days ? 7 : settings.slaCriticalDays;
                                  updateSettings({ slaWarnDays: days, slaCriticalDays: nextCrit });
                                  flash(`${bi('Cảnh báo', 'Warn')}: ${days}d`);
                                }}
                                className={`flex-1 h-9 font-mono-tech text-[12px] font-semibold border cursor-pointer transition-colors ${
                                  settings.slaWarnDays === days
                                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                                    : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                {days}d
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2">
                          <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
                            {bi('Mốc treo quá hạn (Đỏ)', 'Critical Overdue (Red)')}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {([5, 7, 14, 30] as const).map((days) => (
                              <button
                                key={`crit-${days}`}
                                type="button"
                                disabled={days <= settings.slaWarnDays}
                                onClick={() => {
                                  updateSettings({ slaCriticalDays: days });
                                  flash(`${bi('Quá hạn', 'Critical')}: >${days}d`);
                                }}
                                className={`flex-1 h-9 font-mono-tech text-[12px] font-semibold border cursor-pointer transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                                  settings.slaCriticalDays === days
                                    ? 'bg-[var(--data-coral)] text-white border-[var(--data-coral)]'
                                    : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                {days}d
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* SECTION 3: APPEARANCE (LIVE-PREVIEW DESIGN CUSTOMIZER) */}
              {settingsSection === 'appearance' && (
                <>
                  <div className="pb-4 border-b border-[var(--border-hairline)]">
                    <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)]">
                      {t('settings.section.appearance')}
                    </h4>
                    <p className="text-[13.5px] text-[var(--text-secondary)] mt-1">
                      {t('settings.appearance.desc')}
                    </p>
                  </div>

                  <div className="space-y-6">
                    {/* Theme Mode */}
                    <div className="pb-5 border-b border-[var(--border-hairline)] space-y-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.appearance.theme')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.appearance.themeDesc')}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'dark', label: t('common.dark') },
                            { id: 'light', label: t('common.light') },
                            { id: 'system', label: t('common.system') },
                          ] as { id: ThemePreference; label: string }[]
                        ).map((opt) => {
                          const active = settings.themePreference === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => updateSettings({ themePreference: opt.id })}
                              className={`h-11 px-3 font-mono-tech text-[11.5px] font-semibold uppercase tracking-[0.06em] border transition-colors ${
                                active
                                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 9 Expressive Color Palettes */}
                    <div className="pb-5 border-b border-[var(--border-hairline)] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                            {t('settings.appearance.palette')}
                          </div>
                          <div className="text-[12.5px] text-[var(--text-muted)]">
                            {t('settings.appearance.paletteDesc')}
                          </div>
                        </div>
                        <div className="inline-flex rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5">
                          <button
                            type="button"
                            onClick={() => updateSettings({ surfaceStyle: 'soft' })}
                            className={`h-8 px-3 text-[11.5px] font-semibold rounded-[var(--ui-radius-xs)] cursor-pointer ${
                              settings.surfaceStyle === 'soft'
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {bi('Bo góc mềm', 'Soft Rounded')}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSettings({ surfaceStyle: 'sharp' })}
                            className={`h-8 px-3 text-[11.5px] font-semibold rounded-[var(--ui-radius-xs)] cursor-pointer ${
                              settings.surfaceStyle === 'sharp'
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {bi('Góc vuông Swiss', 'Sharp Swiss')}
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {PALETTE_PRESETS.map((preset) => {
                          const active = settings.palette === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => updateSettings({ palette: preset.id })}
                              className={`p-3 rounded-[var(--ui-radius-sm)] text-left border transition-colors flex flex-col gap-1.5 cursor-pointer ${
                                active
                                  ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[13px] font-bold text-[var(--text-primary)] truncate">
                                  {preset.name}
                                </span>
                                <div className="flex items-center -space-x-1 shrink-0">
                                  {preset.swatches.map((hex, i) => (
                                    <span
                                      key={`${preset.id}-sw-${i}`}
                                      className="w-3.5 h-3.5 rounded-full border border-black/30"
                                      style={{ backgroundColor: hex }}
                                    />
                                  ))}
                                </div>
                              </div>
                              <div className="text-[11px] font-semibold text-[var(--accent-kicker)]">
                                {locale === 'en' ? preset.moodEn : preset.moodVi}
                              </div>
                              <div className="text-[11.5px] text-[var(--text-secondary)] leading-snug">
                                {locale === 'en' ? preset.descriptionEn : preset.descriptionVi}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Font Family */}
                    <div className="pb-5 border-b border-[var(--border-hairline)] space-y-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.appearance.fontFamily')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.appearance.fontFamilyDesc')}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {FONT_OPTIONS.map((f) => {
                          const active = settings.fontFamily === f.id;
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => updateSettings({ fontFamily: f.id })}
                              className={`p-3 text-left border transition-colors ${
                                active
                                  ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <div className="font-mono-tech text-[11.5px] font-bold text-[var(--text-primary)] uppercase">
                                {f.label}
                              </div>
                              <div className="text-[12px] text-[var(--text-secondary)] mt-1 truncate">
                                {f.sample}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Font Size Scale */}
                    <div className="pb-5 border-b border-[var(--border-hairline)] space-y-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.appearance.fontSize')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.appearance.fontSizeDesc')}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(
                          [
                            { id: 'small', label: t('common.small') },
                            { id: 'default', label: t('common.default') },
                            { id: 'large', label: t('common.large') },
                            { id: 'xl', label: t('common.xl') },
                          ] as { id: FontSizeScaleId; label: string }[]
                        ).map((sz) => (
                          <button
                            key={sz.id}
                            type="button"
                            onClick={() => updateSettings({ fontSizeScale: sz.id })}
                            className={`h-10 px-2.5 font-mono-tech text-[11px] font-semibold uppercase border ${
                              settings.fontSizeScale === sz.id
                                ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            {sz.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Layout Density */}
                    <div className="pb-5 border-b border-[var(--border-hairline)] space-y-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.appearance.density')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.appearance.densityDesc')}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'compact', label: t('common.compact') },
                            { id: 'comfortable', label: t('common.comfortable') },
                            { id: 'spacious', label: t('common.spacious') },
                          ] as { id: LayoutDensityId; label: string }[]
                        ).map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => updateSettings({ layoutDensity: d.id })}
                            className={`h-10 px-3 font-mono-tech text-[11.5px] font-semibold uppercase border ${
                              settings.layoutDensity === d.id
                                ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Page Transitions (8 modes + 3 speeds + Live Preview Stage) */}
                    <div
                      data-testid="settings-transitions-section"
                      className="pb-5 border-b border-[var(--border-hairline)] space-y-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-[14px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                            <SfMotionSparkle size={16} className="text-[var(--accent-primary)]" />
                            <span>{t('settings.appearance.transition')}</span>
                          </div>
                          <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                            {t('settings.appearance.transitionDesc')}
                          </div>
                        </div>

                        {/* 3 Transition Speeds */}
                        <div className="inline-flex rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 shrink-0">
                          {(
                            [
                              { id: 'fast', label: t('settings.appearance.speedFast') },
                              { id: 'normal', label: t('settings.appearance.speedNormal') },
                              { id: 'smooth', label: t('settings.appearance.speedSmooth') },
                            ] as { id: TransitionSpeedId; label: string }[]
                          ).map((sp) => {
                            const active = settings.transitionSpeed === sp.id;
                            return (
                              <button
                                key={sp.id}
                                type="button"
                                data-testid={`settings-transition-speed-${sp.id}`}
                                onClick={() => {
                                  updateSettings({ transitionSpeed: sp.id });
                                  setPreviewNonce((n) => n + 1);
                                }}
                                className={`h-8 px-2.5 font-mono-tech text-[10.5px] font-semibold rounded-[var(--ui-radius-xs)] transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                {sp.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 8 Selectable Transition Preset Cards */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {PAGE_TRANSITION_PRESETS.map((preset) => {
                          const active = settings.pageTransition === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              data-testid={`settings-transition-${preset.id}`}
                              onClick={() => {
                                updateSettings({
                                  pageTransition: preset.id,
                                  ...(preset.id !== 'none' && settings.reducedMotion ? { reducedMotion: false } : {}),
                                });
                                setPreviewNonce((n) => n + 1);
                              }}
                              className={`p-2.5 rounded-[var(--ui-radius-sm)] text-left border transition-colors flex flex-col gap-1 cursor-pointer ${
                                active
                                  ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-[12.5px] font-bold text-[var(--text-primary)] truncate">
                                  {locale === 'en' ? preset.nameEn : preset.nameVi}
                                </span>
                                <span
                                  className={`font-mono-tech text-[9.5px] font-bold px-1.5 py-0.5 rounded-[var(--ui-radius-xs)] shrink-0 ${
                                    active
                                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                                      : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
                                  }`}
                                >
                                  {preset.previewBadge}
                                </span>
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)] leading-snug line-clamp-2">
                                {locale === 'en' ? preset.taglineEn : preset.taglineVi}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Interactive Live Preview Stage */}
                      {(() => {
                        const effectivePreviewTx = resolveEffectiveTransition(
                          settings.pageTransition,
                          settings.reducedMotion
                        );
                        const previewPreset = getTransitionPreset(effectivePreviewTx);
                        const previewClass = getPageTransitionClassName(
                          settings.pageTransition,
                          previewNonce % 2 === 0 ? 'forward' : 'backward',
                          settings.reducedMotion
                        );
                        const previewMs = getPageTransitionDurationMs(
                          settings.pageTransition,
                          settings.transitionSpeed,
                          settings.reducedMotion
                        );
                        return (
                          <div className="p-3 rounded-[var(--ui-radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                                {t('settings.appearance.transitionPreview')} ·{' '}
                                <strong className="text-[var(--accent-kicker)]">
                                  {locale === 'en' ? previewPreset.nameEn : previewPreset.nameVi}
                                </strong>{' '}
                                ({previewMs}ms)
                              </span>
                              <button
                                type="button"
                                data-testid="transition-replay-btn"
                                onClick={() => setPreviewNonce((n) => n + 1)}
                                className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] font-mono-tech text-[10.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>{t('settings.appearance.transitionReplay')}</span>
                              </button>
                            </div>
                            <div className="overflow-hidden rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                              <div
                                key={`${effectivePreviewTx}-${settings.transitionSpeed}-${previewNonce}`}
                                data-testid="transition-live-preview-stage"
                                data-preview-transition={effectivePreviewTx}
                                className={`grid grid-cols-3 gap-2 ${previewClass}`}
                                style={
                                  {
                                    '--page-tx-duration': `${previewMs}ms`,
                                    '--page-tx-ease': previewPreset.easing,
                                  } as React.CSSProperties
                                }
                              >
                                <div className="p-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                                  <div className="font-mono-tech text-[9.5px] text-[var(--accent-kicker)]">CMD-01</div>
                                  <div className="font-display text-[15px] font-bold text-[var(--text-primary)] mt-0.5">
                                    91%
                                  </div>
                                </div>
                                <div className="p-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                                  <div className="font-mono-tech text-[9.5px] text-[var(--data-emerald)]">RUN-01</div>
                                  <div className="font-display text-[15px] font-bold text-[var(--text-primary)] mt-0.5">
                                    170
                                  </div>
                                </div>
                                <div className="p-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--accent-primary)]/40 bg-[var(--bg-elevated)]">
                                  <div className="font-mono-tech text-[9.5px] text-[var(--accent-kicker)]">OBS-03</div>
                                  <div className="font-display text-[15px] font-bold text-[var(--text-primary)] mt-0.5">
                                    LIVE
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Pointer Spotlight Glow, Spring Elevation & Click Bounce Studio */}
                    <div
                      data-testid="settings-hover-studio"
                      className="pb-5 border-b border-[var(--border-hairline)] space-y-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="text-[14px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                            <SfMotionSparkle size={15} className="text-[var(--accent-primary)]" />
                            <span>{bi('Hiệu ứng Con trỏ, Ánh sáng & Độ nảy', 'Pointer Glow, Spring Lift & Bounce')}</span>
                          </div>
                          <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                            {bi(
                              'Tùy chỉnh ánh đèn rọi theo con trỏ, độ bật nổi lò xo và độ nảy khi nhấn trên mọi khối giao diện.',
                              'Customize cursor-tracking spotlight light, spring elevation, and tactile press bounce across all cards.'
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          data-testid="settings-hover-effects-toggle"
                          aria-checked={settings.hoverEffects}
                          onClick={() => updateSettings({ hoverEffects: !settings.hoverEffects })}
                          className={`h-8 px-3.5 rounded-[var(--ui-radius-xs)] font-mono-tech text-[11px] font-bold uppercase border shrink-0 cursor-pointer transition-colors ${
                            settings.hoverEffects
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                          }`}
                        >
                          {settings.hoverEffects ? 'ON' : 'OFF'}
                        </button>
                      </div>

                      <div className={`space-y-4 transition-opacity ${settings.hoverEffects ? 'opacity-100' : 'opacity-45 pointer-events-none'}`}>
                        {/* 1. Pointer Glow Preset */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                              {bi('1. Ánh sáng rọi theo con trỏ', '1. Cursor Spotlight Glow')}
                            </span>
                            <span className="font-mono-tech text-[11px] text-[var(--accent-kicker)] tabular-nums">
                              {bi('Cường độ', 'Intensity')}: {settings.pointerGlowIntensity}%
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {POINTER_GLOW_PRESETS.map((preset) => {
                              const active = settings.pointerGlowPreset === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  data-testid={`settings-glow-${preset.id}`}
                                  onClick={() =>
                                    updateSettings({
                                      pointerGlowPreset: preset.id,
                                      ...(preset.id !== 'off' && settings.reducedMotion ? { reducedMotion: false } : {}),
                                    })
                                  }
                                  className={`p-2.5 rounded-[var(--ui-radius-sm)] text-left border transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                                      : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                                  }`}
                                >
                                  <div className="text-[12px] font-bold text-[var(--text-primary)]">
                                    {locale === 'en' ? preset.nameEn : preset.nameVi}
                                  </div>
                                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                                    {locale === 'en' ? preset.taglineEn : preset.taglineVi}
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          {/* Glow Intensity Slider */}
                          <div className="flex items-center gap-3 pt-1">
                            <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)] w-8">0%</span>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              data-testid="settings-glow-intensity-slider"
                              aria-label={bi('Cường độ ánh sáng con trỏ', 'Pointer glow intensity')}
                              disabled={settings.pointerGlowPreset === 'off'}
                              value={settings.pointerGlowIntensity}
                              onChange={(e) =>
                                updateSettings({ pointerGlowIntensity: Number(e.target.value) })
                              }
                              className="flex-1 accent-[var(--accent-primary)] cursor-pointer disabled:opacity-40"
                            />
                            <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)] w-10 text-right">
                              100%
                            </span>
                          </div>
                        </div>

                        {/* 2. Spring Lift & Bounce Preset */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                              {bi('2. Độ nâng & bật lò xo khi trỏ khối', '2. Spring Lift & Elastic Bounce')}
                            </span>
                            <button
                              type="button"
                              role="switch"
                              data-testid="settings-click-bounce-toggle"
                              aria-checked={settings.clickPressBounce}
                              onClick={() => updateSettings({ clickPressBounce: !settings.clickPressBounce })}
                              className={`h-7 px-2.5 rounded-[var(--ui-radius-xs)] border font-mono-tech text-[10.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                settings.clickPressBounce
                                  ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] text-[var(--accent-kicker)]'
                                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                              }`}
                            >
                              <span>{bi('Độ nảy khi nhấn', 'Click Bounce')}:</span>
                              <strong>{settings.clickPressBounce ? 'ON' : 'OFF'}</strong>
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {HOVER_SPRING_PRESETS.map((spring) => {
                              const active = settings.hoverSpringLift === spring.id;
                              return (
                                <button
                                  key={spring.id}
                                  type="button"
                                  data-testid={`settings-spring-${spring.id}`}
                                  onClick={() =>
                                    updateSettings({
                                      hoverSpringLift: spring.id,
                                      ...(spring.id !== 'none' && settings.reducedMotion ? { reducedMotion: false } : {}),
                                    })
                                  }
                                  className={`p-2.5 rounded-[var(--ui-radius-sm)] text-left border transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                                      : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-[12px] font-bold text-[var(--text-primary)]">
                                      {locale === 'en' ? spring.nameEn : spring.nameVi}
                                    </span>
                                    <span className="font-mono-tech text-[10px] text-[var(--accent-kicker)]">
                                      {spring.liftPx}px
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                                    {locale === 'en' ? spring.taglineEn : spring.taglineVi}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 3. Live Interactive Test Stage */}
                        <div className="p-3 rounded-[var(--ui-radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2">
                          <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                            {bi(
                              'Thử trực tiếp — Di chuột & nhấn vào 2 thẻ bên dưới để cảm nhận ánh sáng và độ bật',
                              'Live Test — Hover & click the cards below to feel the spotlight & spring bounce'
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" data-testid="hover-live-preview-cards">
                            <button
                              type="button"
                              className="editorial-card overflow-hidden p-3.5 text-left cursor-pointer"
                            >
                              <div className="font-mono-tech text-[10px] font-bold text-[var(--accent-kicker)] uppercase">
                                SPOTLIGHT CARD
                              </div>
                              <div className="font-display text-[15px] font-bold text-[var(--text-primary)] mt-1">
                                {bi('Khối điều hành RON-SHO', 'RON-SHO Command Block')}
                              </div>
                              <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">
                                {bi('Rê chuột để xem đèn rọi + bật nổi', 'Move cursor to feel glow + lift')}
                              </div>
                            </button>

                            <button
                              type="button"
                              className="interactive-surface overflow-hidden p-3.5 text-left border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer"
                            >
                              <div className="font-mono-tech text-[10px] font-bold text-[var(--data-emerald)] uppercase">
                                TACTILE KPI TILE
                              </div>
                              <div className="font-display text-[15px] font-bold text-[var(--text-primary)] mt-1 tabular-nums">
                                98.4% · 142ms
                              </div>
                              <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">
                                {bi('Nhấn giữ để kiểm tra độ nảy bấm', 'Click to test press-down bounce')}
                              </div>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Reduced Motion toggle */}
                    <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
                      <div className="py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                            {t('settings.appearance.reducedMotion')}
                          </div>
                          <div className="text-[12.5px] text-[var(--text-muted)]">
                            {t('settings.appearance.reducedMotionDesc')}
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={settings.reducedMotion}
                          onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
                          className={`h-9 px-4 font-mono-tech text-[11px] font-bold uppercase border shrink-0 cursor-pointer ${
                            settings.reducedMotion
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                          }`}
                        >
                          {settings.reducedMotion ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    </div>
                  </div>
                  <DesignContractShowcase />
                </>
              )}

              {/* SECTION 4: DATA & SNAPSHOTS */}
              {settingsSection === 'data' && (
                <>
                  <div className="pb-4 border-b border-[var(--border-hairline)]">
                    <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)]">
                      {t('settings.section.data')}
                    </h4>
                    <p className="text-[13.5px] text-[var(--text-secondary)] mt-1">
                      {t('settings.data.desc')}
                    </p>
                  </div>

                  <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.data.sourceMode')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.data.sourceModeDesc')}
                        </div>
                        <div className="font-mono-tech text-[11.5px] text-[var(--accent-kicker)] mt-1">
                          {snapshot.meta.dataMode} · {snapshot.meta.freshness} · {snapshot.meta.baseline}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            void refreshSnapshot();
                            flash(bi('Đã làm mới snapshot', 'Snapshot refreshed'));
                          }}
                          disabled={isRefreshing}
                          className="h-10 px-3 font-mono-tech text-[11px] font-semibold uppercase border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                          <span>{bi('Làm mới', 'Refresh')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            closeSettings();
                            setImportModalOpen(true);
                          }}
                          className="h-10 px-3.5 font-mono-tech text-[11px] font-bold uppercase bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{t('common.import')}</span>
                        </button>
                        {snapshot.meta.dataMode !== 'DEMO' && (
                          <button
                            type="button"
                            onClick={() => {
                              switchToDemoMode();
                              flash('DEMO_SNAPSHOT');
                            }}
                            className="h-10 px-3 font-mono-tech text-[11px] uppercase border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
                          >
                            DEMO
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.data.importExport')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.data.importExportDesc')}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          ref={importFileRef}
                          type="file"
                          accept="application/json,.json"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              const raw = typeof reader.result === 'string' ? reader.result : '';
                              const res = importConfigJson(raw);
                              flash(
                                res.ok
                                  ? bi('Đã nhập cấu hình JSON', 'Imported config JSON')
                                  : res.error ?? bi('Lỗi nhập JSON', 'Import failed')
                              );
                            };
                            reader.readAsText(file);
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => importFileRef.current?.click()}
                          className="h-10 px-3.5 font-mono-tech text-[11px] font-semibold uppercase border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          {!settings.minimalIconMode && <Upload className="w-3.5 h-3.5" />}
                          <span>{bi('Nhập JSON', 'Import JSON')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            exportConfigJson();
                            flash(bi('Đã xuất cấu hình JSON', 'Exported config JSON'));
                          }}
                          className="h-10 px-3.5 font-mono-tech text-[11px] font-semibold uppercase border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          {!settings.minimalIconMode && <Download className="w-3.5 h-3.5" />}
                          <span>{t('common.export')}</span>
                        </button>
                      </div>
                    </div>

                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.data.cache')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.data.cacheDesc')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          clearLocalCache();
                          flash(bi('Đã xóa bộ nhớ đệm cục bộ', 'Local cache cleared'));
                        }}
                        className="h-10 px-3.5 font-mono-tech text-[11px] font-semibold uppercase border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-[var(--text-primary)] inline-flex items-center gap-1.5 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('common.clearCache')}</span>
                      </button>
                    </div>

                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--data-coral)]">
                          {t('settings.data.reset')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.data.resetDesc')}
                        </div>
                      </div>
                      {!confirmReset ? (
                        <button
                          type="button"
                          onClick={() => setConfirmReset(true)}
                          className="h-10 px-3.5 font-mono-tech text-[11px] font-semibold uppercase border border-[var(--data-coral)] text-[var(--data-coral)] hover:bg-[var(--data-coral)]/10 inline-flex items-center gap-1.5 shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t('common.reset')}</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              resetAllSettings();
                              setConfirmReset(false);
                              flash(bi('Đã khôi phục mặc định', 'Restored defaults'));
                            }}
                            className="h-10 px-3 font-mono-tech text-[11px] font-bold uppercase bg-[var(--data-coral)] text-[#08080A]"
                          >
                            {bi('Xác nhận khôi phục', 'Confirm Reset')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReset(false)}
                            className="h-10 px-3 font-mono-tech text-[11px] uppercase border border-[var(--border-hairline)] text-[var(--text-secondary)]"
                          >
                            {bi('Hủy', 'Cancel')}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* SECTION 5: INTEGRATIONS & ENDPOINTS */}
              {settingsSection === 'integrations' && (
                <>
                  <div className="pb-4 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                      <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)]">
                        {t('settings.section.integrations')}
                      </h4>
                      <p className="text-[13.5px] text-[var(--text-secondary)] mt-1">
                        {t('settings.integrations.desc')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={pingAll}
                      className="h-10 px-3.5 font-mono-tech text-[11px] font-bold uppercase bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>{t('settings.integrations.pingAll')}</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {settings.endpoints.map((ep) => {
                      const p = pingMap[ep.id] || { status: 'idle' };
                      return (
                        <div
                          key={ep.id}
                          className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-[7px] h-[7px] rounded-full shrink-0 ${
                                  p.status === 'ok'
                                    ? 'status-dot-live'
                                    : p.status === 'fail'
                                      ? 'status-dot-alert'
                                      : p.status === 'pinging'
                                        ? 'status-dot-warn'
                                        : 'status-dot-unknown'
                                }`}
                              />
                              <span className="text-[13.5px] font-bold text-[var(--text-primary)]">
                                {ep.name}
                              </span>
                              <span className="font-mono-tech text-[11px] text-[var(--accent-kicker)]">
                                {ep.portLabel}
                              </span>
                            </div>
                            <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                              {p.status === 'idle'
                                ? `GET ${ep.healthPath}`
                                : p.status === 'pinging'
                                  ? 'PINGING...'
                                  : p.detail}
                            </span>
                          </div>
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="text"
                              value={ep.url}
                              onChange={(e) => updateEndpointUrl(ep.id, e.target.value)}
                              aria-label={`${ep.name} URL`}
                              className="flex-1 h-9 px-3 font-mono-tech text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[var(--text-primary)]"
                            />
                            <button
                              type="button"
                              onClick={() => void pingEndpoint(ep.id, ep.url, ep.healthPath)}
                              className="h-9 px-3 font-mono-tech text-[11px] font-semibold uppercase border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 shrink-0"
                            >
                              <RefreshCw
                                className={`w-3 h-3 ${p.status === 'pinging' ? 'animate-spin' : ''}`}
                              />
                              <span>{t('settings.integrations.ping')}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <TailscaleRemotePanel />
                </>
              )}

              {/* SECTION 6: ACCESSIBILITY & SHORTCUTS */}
              {settingsSection === 'shortcuts' && (
                <>
                  <div className="pb-4 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                      <h4 className="font-display text-[22px] font-bold text-[var(--text-primary)]">
                        {t('settings.section.shortcuts')}
                      </h4>
                      <p className="text-[13.5px] text-[var(--text-secondary)] mt-1">
                        {t('settings.shortcuts.desc')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openShortcutsOverlay}
                      className="h-10 px-3.5 font-mono-tech text-[11px] font-bold uppercase tracking-[0.08em] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] inline-flex items-center gap-2 shrink-0"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>{t('settings.shortcuts.openOverlay')}</span>
                      <kbd className="px-1.5 py-0.5 bg-black/20 text-[10px]">?</kbd>
                    </button>
                  </div>

                  {/* Quick Accessibility Switches */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-mono-tech text-[11.5px] font-bold uppercase text-[var(--text-primary)]">
                          {t('settings.a11y.highContrastFocus')}
                        </div>
                        <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                          {bi('Viền tiêu điểm 2px sắc nét khi nhấn Tab', 'High-visibility 2px focus outline on Tab')}
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.highContrastFocus}
                        onClick={() => updateSettings({ highContrastFocus: !settings.highContrastFocus })}
                        className={`h-9 px-3.5 font-mono-tech text-[11px] font-bold uppercase border shrink-0 ${
                          settings.highContrastFocus
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-strong)]'
                        }`}
                      >
                        {settings.highContrastFocus ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <div className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-mono-tech text-[11.5px] font-bold uppercase text-[var(--text-primary)]">
                          {t('settings.appearance.reducedMotion')}
                        </div>
                        <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                          {bi('Tối giản chuyển cảnh và hiệu ứng di chuột', 'Minimize transitions and motion globally')}
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.reducedMotion}
                        onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
                        className={`h-9 px-3.5 font-mono-tech text-[11px] font-bold uppercase border shrink-0 ${
                          settings.reducedMotion
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-strong)]'
                        }`}
                      >
                        {settings.reducedMotion ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>

                  {/* Sharp 2-Column Action | Key Combo Grid */}
                  <ShortcutTwoColumnGrid compact />
                </>
              )}

              {/* SECTIONS 02–12: RON-SHO AI PLATFORM SETTINGS */}
              {settingsSection.startsWith('ai-') && (
                <>
                  <AiPlatformSettingsPanel section={settingsSection} onFlash={flash} />
                  {settingsSection === 'ai-providers' && <OllamaLocalPanel />}
                  {settingsSection === 'ai-routing' && <ModeStudioPanel onFlash={flash} />}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

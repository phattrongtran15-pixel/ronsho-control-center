import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Database,
  Download,
  Globe,
  Keyboard,
  Maximize2,
  Palette,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Sliders,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { AccessibilityShortcutsOverlay, ShortcutTwoColumnGrid } from './AccessibilityShortcutsOverlay';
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
        groupLabel: t('settings.group.account'),
        items: [
          {
            id: 'profile',
            label: t('settings.section.profile'),
            icon: <User className="w-4 h-4 shrink-0" />,
            keywords: 'profile identity name handle role authority sovereign account hồ sơ danh tính',
          },
        ],
      },
      {
        groupLabel: t('settings.group.app'),
        items: [
          {
            id: 'general',
            label: t('settings.section.general'),
            icon: <Sliders className="w-4 h-4 shrink-0" />,
            keywords: 'general language vi en english vietnamese landing auto refresh timezone ngôn ngữ',
          },
          {
            id: 'appearance',
            label: t('settings.section.appearance'),
            icon: <Palette className="w-4 h-4 shrink-0" />,
            keywords: 'appearance theme dark light system palette color font size density hover motion giao diện màu chữ',
          },
          {
            id: 'shortcuts',
            label: t('settings.section.shortcuts'),
            icon: <Keyboard className="w-4 h-4 shrink-0" />,
            keywords: 'accessibility keyboard shortcuts hotkeys a11y ctrl k comma esc focus motion trợ năng phím tắt',
          },
        ],
      },
      {
        groupLabel: t('settings.group.system'),
        items: [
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
            keywords: 'integrations endpoints localhost 8001 5174 5188 8798 8814 8809 ping tích hợp cổng',
          },
        ],
      },
    ],
    [t]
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
      <div className="hidden md:block fixed inset-0" onClick={closeSettings} aria-hidden="true" />

      {/* Full-height 2-column Settings Workspace Shell */}
      <div className="relative z-10 w-full md:max-w-[1060px] md:my-6 md:mx-4 bg-[var(--bg-canvas)] border border-[var(--border-strong)] flex flex-col md:flex-row overflow-hidden">
        {/* LEFT COLUMN: Sidebar Navigation (Desktop) */}
        <aside className="hidden md:flex w-[264px] shrink-0 flex-col bg-[var(--bg-surface)] border-r border-[var(--border-hairline)]">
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
                      <span className={active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}>
                        {item.icon}
                      </span>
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
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Scrollable Settings Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
            <div className="max-w-2xl space-y-6">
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
                  </div>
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

                    {/* 5 Curated Color Palettes */}
                    <div className="pb-5 border-b border-[var(--border-hairline)] space-y-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {t('settings.appearance.palette')}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-muted)]">
                          {t('settings.appearance.paletteDesc')}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {PALETTE_PRESETS.map((preset) => {
                          const active = settings.palette === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => updateSettings({ palette: preset.id })}
                              className={`p-3.5 text-left border transition-colors flex flex-col gap-2 ${
                                active
                                  ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[13.5px] font-bold text-[var(--text-primary)]">
                                  {preset.name}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  {preset.swatches.map((hex, i) => (
                                    <span
                                      key={`${preset.id}-sw-${i}`}
                                      className="w-4 h-4 border border-[var(--border-strong)]"
                                      style={{ backgroundColor: hex }}
                                    />
                                  ))}
                                </div>
                              </div>
                              <div className="text-[12px] text-[var(--text-secondary)] leading-snug">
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

                    {/* Hover Effects & Reduced Motion toggles */}
                    <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
                      <div className="py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                            {t('settings.appearance.hoverEffects')}
                          </div>
                          <div className="text-[12.5px] text-[var(--text-muted)]">
                            {t('settings.appearance.hoverEffectsDesc')}
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={settings.hoverEffects}
                          onClick={() => updateSettings({ hoverEffects: !settings.hoverEffects })}
                          className={`h-9 px-4 font-mono-tech text-[11px] font-bold uppercase border shrink-0 ${
                            settings.hoverEffects
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                          }`}
                        >
                          {settings.hoverEffects ? 'ON' : 'OFF'}
                        </button>
                      </div>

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
                          className={`h-9 px-4 font-mono-tech text-[11px] font-bold uppercase border shrink-0 ${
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
                      <button
                        type="button"
                        onClick={() => {
                          exportConfigJson();
                          flash(bi('Đã xuất cấu hình JSON', 'Exported config JSON'));
                        }}
                        className="h-10 px-3.5 font-mono-tech text-[11px] font-semibold uppercase border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] inline-flex items-center gap-1.5 shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t('common.export')}</span>
                      </button>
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
            </div>
          </div>
        </div>

        {/* Dedicated Full-Frame Accessibility & Shortcuts Overlay inside Settings Workspace */}
        <AccessibilityShortcutsOverlay />
      </div>
    </div>
  );
};

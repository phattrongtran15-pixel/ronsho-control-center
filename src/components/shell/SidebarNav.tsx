import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Bot,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cpu,
  Database,
  Download,
  FileBarChart2,
  FolderArchive,
  Globe,
  KanbanSquare,
  Keyboard,
  LayoutDashboard,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  Palette,
  RefreshCw,
  Scale,
  Settings,
  ShieldCheck,
  Star,
  Sun,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { MODULE_CATALOG, useControlCenter } from '../../state/ControlCenterContext';
import { useSettings } from '../../state/SettingsContext';
import { useAuth } from '../../state/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import type { ModuleId } from '../../types/controlCenter';

const MODULE_ICONS: Record<ModuleId, React.ReactNode> = {
  M01_EXECUTIVE: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  M02_DECISIONS: <Scale className="w-4 h-4 shrink-0" />,
  M03_WORK: <KanbanSquare className="w-4 h-4 shrink-0" />,
  M04_AI_FLEET: <Bot className="w-4 h-4 shrink-0" />,
  M05_SAFETY_LOCKS: <ShieldCheck className="w-4 h-4 shrink-0" />,
  M06_RUNTIME_OPS: <Activity className="w-4 h-4 shrink-0" />,
  M07_VERIFICATION: <CheckSquare className="w-4 h-4 shrink-0" />,
  M08_ARCHITECTURE: <Cpu className="w-4 h-4 shrink-0" />,
  M09_ASSETS: <FolderArchive className="w-4 h-4 shrink-0" />,
  M10_KNOWLEDGE: <BookOpen className="w-4 h-4 shrink-0" />,
  M11_REPORTS: <FileBarChart2 className="w-4 h-4 shrink-0" />,
};

export const SidebarNav: React.FC = () => {
  const { locale, toggleLocale, t, bi } = useI18n();
  const { settings, openSettings, openShortcutsOverlay, exportConfigJson } = useSettings();
  const { user, signInWithGoogle, signOutUser } = useAuth();
  const {
    snapshot,
    activeModule,
    sidebarCollapsed,
    favorites,
    theme,
    deepFocusMode,
    presentationMode,
    isRefreshing,
    navigate,
    setSidebarCollapsed,
    toggleFavorite,
    toggleTheme,
    toggleDeepFocusMode,
    togglePresentationMode,
    setImportModalOpen,
    refreshSnapshot,
  } = useControlCenter();

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profilePopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (profilePopoverRef.current && !profilePopoverRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [profileMenuOpen]);

  const initials = useMemo(() => {
    const clean = settings.profile.displayName.trim();
    if (!clean) return 'RO';
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }, [settings.profile.displayName]);

  const p0GapCount = useMemo(
    () => snapshot.gaps.filter((g) => g.severity === 'P0').length,
    [snapshot.gaps]
  );

  const shortVersion = useMemo(() => {
    const base = snapshot.meta.version.split('-')[0] || snapshot.meta.version;
    return base.startsWith('v') ? base : `v${base}`;
  }, [snapshot.meta.version]);

  const statusTag = useMemo(() => {
    if (snapshot.meta.freshness === 'STALE') return 'Stale';
    if (snapshot.meta.dataMode === 'CONNECTED') return bi('Trực tiếp', 'Live');
    if (snapshot.meta.dataMode === 'IMPORTED') return bi('Đã nhập', 'Imported');
    return 'Fixture';
  }, [snapshot.meta.dataMode, snapshot.meta.freshness, bi]);

  const getMetricSuffix = (id: ModuleId): { text: string; warn?: boolean; critical?: boolean } | null => {
    switch (id) {
      case 'M02_DECISIONS':
        return { text: `${snapshot.counts.needsRon}`, warn: snapshot.counts.needsRon > 0 };
      case 'M03_WORK':
        return { text: `${snapshot.counts.totalWorks}` };
      case 'M04_AI_FLEET':
        return { text: `${snapshot.sessions.length}` };
      case 'M05_SAFETY_LOCKS':
        return { text: `${p0GapCount}`, critical: p0GapCount > 0 };
      case 'M06_RUNTIME_OPS':
        return { text: 'DEG', critical: true };
      case 'M07_VERIFICATION':
        return { text: `${snapshot.counts.openVerifierQueue}` };
      case 'M08_ARCHITECTURE':
        return { text: `${snapshot.counts.coreBlocks}` };
      case 'M09_ASSETS':
        return { text: `${snapshot.counts.hubAssets}` };
      case 'M10_KNOWLEDGE':
        return { text: `${snapshot.workflows.length}` };
      default:
        return null;
    }
  };

  const groupKeys = Array.from(new Set(MODULE_CATALOG.map((m) => m.groupKey)));
  const favoriteItems = MODULE_CATALOG.filter((m) => favorites.includes(m.id));
  const collapsed = sidebarCollapsed;

  return (
    <aside
      className={`no-print hidden md:block shrink-0 border-r border-[var(--border-hairline)] transition-[width] duration-150 ${
        collapsed ? 'w-14' : 'w-[240px] xl:w-[252px]'
      }`}
    >
      <div className="sticky top-0 h-screen flex flex-col bg-[var(--bg-surface)]">
        {/* Standardized Sidebar Brand Header (h-14 flush with CommandBar hairline) */}
        <div
          data-testid="sidebar-brand-header"
          className={`h-14 border-b border-[var(--border-hairline)] flex items-center shrink-0 ${
            collapsed ? 'justify-center px-0' : 'justify-between gap-2 px-3.5'
          }`}
        >
          <button
            type="button"
            onClick={() => navigate('M01_EXECUTIVE')}
            aria-label="RON-SHO Control Center Home"
            className="inline-flex items-center min-w-0 text-left hover:opacity-85 transition-opacity cursor-pointer"
          >
            <BrandLogo
              compact={collapsed}
              size={collapsed ? 26 : 28}
              versionTag={shortVersion}
              statusLabel={statusTag}
            />
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              title={bi('Thu gọn thanh bên', 'Collapse sidebar')}
              className="w-7 h-7 inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Expand control when sidebar is collapsed */}
        {collapsed && (
          <div className="h-9 border-b border-[var(--border-hairline)] flex items-center justify-center shrink-0">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              title={bi('Mở rộng thanh bên', 'Expand sidebar')}
              className="w-8 h-7 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation List */}
        <nav aria-label={t('nav.operationalModules')} className="flex-1 overflow-y-auto py-2.5 px-2 space-y-3">
          {!collapsed && favoriteItems.length > 0 && (
            <div className="pb-2.5 border-b border-[var(--border-hairline)]">
              <div className="px-2 mb-1.5 text-[12.5px] font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>{t('nav.pinned')}</span>
              </div>
              <div className="flex flex-wrap gap-1 px-1">
                {favoriteItems.map((m) => {
                  const isActive = activeModule === m.id;
                  return (
                    <button
                      key={`fav-${m.id}`}
                      type="button"
                      onClick={() => navigate(m.id)}
                      className={`px-2 py-1 text-[12.5px] border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {m.code} {t(`mod.${m.id}.short`)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {groupKeys.map((gKey) => {
            const items = MODULE_CATALOG.filter((m) => m.groupKey === gKey);
            return (
              <div key={gKey}>
                {!collapsed && (
                  <div className="px-2 mb-1 text-[12.5px] font-semibold text-[var(--text-muted)] truncate">
                    {t(gKey)}
                  </div>
                )}
                <div className="space-y-0.5">
                  {items.map((m) => {
                    const isActive = activeModule === m.id;
                    const metric = getMetricSuffix(m.id);
                    const isFav = favorites.includes(m.id);
                    const label = t(`mod.${m.id}.short`);
                    return (
                      <div key={m.id} className="group/item flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => navigate(m.id)}
                          title={`${m.code}. ${t(`mod.${m.id}.title`)}`}
                          aria-current={isActive ? 'page' : undefined}
                          className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-2.5 py-2 text-[13px] transition-colors text-left border cursor-pointer ${
                            isActive
                              ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-semibold border-[var(--border-strong)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] border-transparent'
                          }`}
                          style={isActive ? { borderLeft: '2px solid var(--accent-primary)' } : undefined}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className={isActive ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}>
                              {MODULE_ICONS[m.id]}
                            </span>
                            {!collapsed && (
                              <span className="truncate">
                                <span className="font-mono-tech text-[12px] text-[var(--text-muted)] mr-1.5">
                                  {m.code}
                                </span>
                                {label}
                              </span>
                            )}
                          </span>
                          {!collapsed && metric && (
                            <span
                              className={`text-[12.5px] tabular-nums shrink-0 ${
                                metric.critical
                                  ? 'text-[var(--data-coral)] font-bold'
                                  : metric.warn
                                    ? 'text-[var(--accent-kicker)] font-bold'
                                    : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {metric.text}
                            </span>
                          )}
                        </button>
                        {!collapsed && (
                          <button
                            type="button"
                            onClick={() => toggleFavorite(m.id)}
                            aria-label={isFav ? `Unpin ${label}` : `Pin ${label}`}
                            className={`p-1 opacity-0 group-hover/item:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer ${
                              isFav ? 'opacity-100 text-[var(--accent-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <Star className="w-3 h-3" fill={isFav ? 'currentColor' : 'none'} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Bottom-Left Consolidated Settings & Workspace Controls Dock */}
        <div
          ref={profilePopoverRef}
          data-testid="sidebar-settings-dock"
          className="relative p-2 border-t border-[var(--border-hairline)] shrink-0"
        >
          {profileMenuOpen && (
            <div
              role="menu"
              data-testid="sidebar-settings-menu"
              className={`absolute bottom-full mb-2 w-[240px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-2xl z-40 ${
                collapsed ? 'left-2' : 'left-2 right-2 w-auto min-w-[228px]'
              }`}
            >
              {/* Popover Identity Header */}
              <div className="px-3 py-2.5 border-b border-[var(--border-hairline)] flex items-center gap-2.5">
                <div
                  className="w-7 h-7 shrink-0 flex items-center justify-center font-mono-tech text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-ink)',
                  }}
                >
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold text-[var(--text-primary)] truncate">
                    {settings.profile.displayName}
                  </div>
                  <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate">
                    {t('nav.profileRole')}
                  </div>
                </div>
              </div>

              {/* Quick Workspace Controls (moved from topbar to reduce clutter) */}
              <div className="py-1 border-b border-[var(--border-hairline)]">
                {/* Data Source + Inline Refresh */}
                <div className="flex items-center hover:bg-[var(--bg-hover)]">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setImportModalOpen(true);
                    }}
                    className="flex-1 min-w-0 px-3 py-2 text-[13px] text-[var(--text-primary)] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Database className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                      <span className="truncate">
                        {snapshot.meta.dataMode === 'DEMO'
                          ? t('common.demoFixture')
                          : snapshot.meta.dataMode}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void refreshSnapshot()}
                    disabled={isRefreshing}
                    aria-label={bi('Làm mới snapshot', 'Refresh snapshot')}
                    title={bi('Làm mới snapshot', 'Refresh snapshot')}
                    className="px-2.5 py-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] border-l border-[var(--border-hairline)] cursor-pointer shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {/* Theme Toggle */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={toggleTheme}
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    {theme === 'dark' ? (
                      <Sun className="w-4 h-4 text-[var(--text-muted)]" />
                    ) : (
                      <Moon className="w-4 h-4 text-[var(--text-muted)]" />
                    )}
                    <span>{bi('Giao diện', 'Theme')}</span>
                  </span>
                  <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                    {theme === 'dark' ? bi('Tối', 'Dark') : bi('Sáng', 'Light')}
                  </span>
                </button>

                {/* Language Switcher */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={toggleLocale}
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Globe className="w-4 h-4 text-[var(--text-muted)]" />
                    <span>{t('nav.switchLang')}</span>
                  </span>
                  <span className="font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)] uppercase">
                    {locale}
                  </span>
                </button>

                {/* Deep Focus Mode */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    if (presentationMode) {
                      togglePresentationMode();
                    } else {
                      toggleDeepFocusMode();
                    }
                  }}
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    {deepFocusMode || presentationMode ? (
                      <Minimize2 className="w-4 h-4 text-[var(--accent-primary)]" />
                    ) : (
                      <Maximize2 className="w-4 h-4 text-[var(--text-muted)]" />
                    )}
                    <span>{t('deepFocus.badge')}</span>
                  </span>
                  <kbd className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">Alt+Z</kbd>
                </button>
              </div>

              {/* Full Settings & Workspace Actions */}
              <div className="py-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    openSettings('general');
                  }}
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Settings className="w-4 h-4 text-[var(--text-muted)]" />
                    <span>{t('nav.settings')}</span>
                  </span>
                  <kbd className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">Ctrl+,</kbd>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    openSettings('appearance');
                  }}
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <Palette className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>{t('nav.personalization')}</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    openShortcutsOverlay();
                  }}
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Keyboard className="w-4 h-4 text-[var(--text-muted)]" />
                    <span>{t('settings.section.shortcuts')}</span>
                  </span>
                  <kbd className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">?</kbd>
                </button>

                <div className="my-1 border-t border-[var(--border-hairline)]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    exportConfigJson();
                  }}
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>{t('nav.exportConfig')}</span>
                </button>

                {user ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void signOutUser();
                    }}
                    className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <LogOut className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                      <span className="truncate">{bi('Đăng xuất', 'Sign out')}</span>
                    </span>
                    <span className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate max-w-[90px]">
                      {user.email?.split('@')[0] || 'Google'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void signInWithGoogle();
                    }}
                    className="w-full px-3 py-2 text-[13px] text-[var(--accent-kicker)] font-semibold hover:bg-[var(--bg-hover)] flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 shrink-0" />
                    <span>{bi('Đăng nhập Google', 'Sign in with Google')}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Unified Bottom-Left Dock Bar (Matches Linear / Notion / VS Code convention) */}
          {collapsed ? (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => openSettings('general')}
                aria-label={`${t('nav.settings')} (Ctrl+,)`}
                title={`${t('nav.settings')} (Ctrl+,)`}
                className="w-9 h-9 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                aria-label={`${settings.profile.displayName} · ${t('nav.settings')}`}
                title={`${settings.profile.displayName} · ${t('nav.settings')}`}
                className="w-9 h-9 inline-flex items-center justify-center font-mono-tech text-[11px] font-bold transition-opacity hover:opacity-90 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-ink)',
                }}
              >
                {initials}
              </button>
            </div>
          ) : (
            <div
              className={`flex items-center border transition-colors ${
                profileMenuOpen
                  ? 'bg-[var(--bg-elevated)] border-[var(--border-strong)]'
                  : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
              }`}
            >
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                aria-label={`${settings.profile.displayName} · ${bi('Tiện ích & Cài đặt nhanh', 'Quick Settings & Utilities')}`}
                className="flex-1 min-w-0 p-2 flex items-center gap-2.5 text-left cursor-pointer"
              >
                <div
                  className="w-7 h-7 shrink-0 flex items-center justify-center font-mono-tech text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-ink)',
                  }}
                >
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-semibold text-[var(--text-primary)] leading-tight truncate">
                    {settings.profile.displayName}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-muted)] leading-tight truncate mt-0.5">
                    {t('nav.profileRole')}
                  </div>
                </div>
                <ChevronUp
                  className={`w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => openSettings('general')}
                aria-label={`${t('nav.settings')} (Ctrl+,)`}
                title={`${t('nav.settings')} (Ctrl+,)`}
                className="h-11 w-10 shrink-0 inline-flex items-center justify-center border-l border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

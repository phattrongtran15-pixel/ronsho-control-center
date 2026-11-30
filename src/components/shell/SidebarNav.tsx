import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Bot,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Download,
  FileBarChart2,
  FolderArchive,
  Globe,
  KanbanSquare,
  Keyboard,
  LayoutDashboard,
  Palette,
  Scale,
  Settings,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { MODULE_CATALOG, useControlCenter } from '../../state/ControlCenterContext';
import { useSettings } from '../../state/SettingsContext';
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
  const { locale, toggleLocale, t } = useI18n();
  const { settings, openSettings, exportConfigJson } = useSettings();
  const {
    snapshot,
    activeModule,
    sidebarCollapsed,
    favorites,
    navigate,
    setSidebarCollapsed,
    toggleFavorite,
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

  const getMetricSuffix = (id: ModuleId): { text: string; warn?: boolean } | null => {
    switch (id) {
      case 'M02_DECISIONS':
        return { text: `${snapshot.counts.needsRon}`, warn: snapshot.counts.needsRon > 0 };
      case 'M03_WORK':
        return { text: `${snapshot.counts.totalWorks}` };
      case 'M04_AI_FLEET':
        return { text: `${snapshot.counts.sessions}` };
      case 'M05_SAFETY_LOCKS':
        return { text: `${snapshot.counts.activeLocks}` };
      case 'M06_RUNTIME_OPS':
        return { text: 'DEG', warn: true };
      case 'M07_VERIFICATION':
        return { text: `${snapshot.counts.openVerifierQueue}`, warn: snapshot.counts.openVerifierQueue > 0 };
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
        collapsed ? 'w-14' : 'w-[232px] xl:w-[248px]'
      }`}
    >
      <div className="sticky top-14 h-[calc(100vh-3.5rem-2rem)] flex flex-col bg-[var(--bg-surface)]">
        {/* Top Collapse Header */}
        <div className="h-10 px-3 flex items-center justify-between border-b border-[var(--border-hairline)] shrink-0">
          {!collapsed && (
            <span className="font-mono-tech text-[10.5px] font-semibold text-[var(--text-muted)] tracking-[0.12em] uppercase truncate">
              {t('nav.operationalModules')}
            </span>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] ml-auto"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation List */}
        <nav aria-label={t('nav.operationalModules')} className="flex-1 overflow-y-auto py-2.5 px-2 space-y-3">
          {!collapsed && favoriteItems.length > 0 && (
            <div className="pb-2.5 border-b border-[var(--border-hairline)]">
              <div className="px-2 mb-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--text-muted)] flex items-center gap-1.5">
                <Star className="w-3 h-3 text-[var(--accent-primary)]" aria-hidden="true" />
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
                      className={`px-2 py-1 text-[11px] font-mono-tech uppercase tracking-[0.05em] border transition-colors ${
                        isActive
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-bold'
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
                  <div className="px-2 mb-1 font-mono-tech text-[10px] font-semibold tracking-[0.1em] uppercase text-[var(--text-muted)] truncate">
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
                          className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-2.5 py-2 text-[13px] transition-colors text-left border ${
                            isActive
                              ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-semibold border-[var(--border-strong)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] border-transparent'
                          }`}
                          style={isActive ? { borderLeft: '2px solid var(--accent-primary)' } : undefined}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className={isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}>
                              {MODULE_ICONS[m.id]}
                            </span>
                            {!collapsed && (
                              <span className="truncate">
                                <span className="font-mono-tech text-[11px] text-[var(--text-muted)] mr-1.5">
                                  {m.code}
                                </span>
                                {label}
                              </span>
                            )}
                          </span>
                          {!collapsed && metric && (
                            <span
                              className={`font-mono-tech text-[11px] tabular-nums shrink-0 ${
                                metric.warn ? 'text-[var(--accent-kicker)] font-bold' : 'text-[var(--text-muted)]'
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
                            className={`p-1 opacity-0 group-hover/item:opacity-100 focus-visible:opacity-100 transition-opacity ${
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

        {/* Bottom-Left Pro AI App Profile Trigger + Upward Popover Menu */}
        <div ref={profilePopoverRef} className="relative p-2 border-t border-[var(--border-hairline)] shrink-0">
          {profileMenuOpen && (
            <div
              role="menu"
              className="absolute bottom-full left-2 right-2 mb-2 min-w-[228px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-2xl z-40"
            >
              {/* Popover Identity Header */}
              <div className="px-3 py-2.5 border-b border-[var(--border-hairline)] flex items-center gap-2.5">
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
                    {t('nav.profileRole')}
                  </div>
                </div>
              </div>

              <div className="py-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    openSettings('appearance');
                  }}
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2.5 text-left"
                >
                  <Palette className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>{t('nav.personalization')}</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    openSettings('general');
                  }}
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-left"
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
                    toggleLocale();
                  }}
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <Globe className="w-4 h-4 text-[var(--text-muted)]" />
                    <span>{t('nav.switchLang')}</span>
                  </span>
                  <span className="font-mono-tech text-[10.5px] font-bold text-[var(--accent-kicker)] uppercase">
                    {locale}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    openSettings('shortcuts');
                  }}
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2.5 text-left"
                >
                  <Keyboard className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>{t('nav.shortcuts')}</span>
                </button>

                <div className="my-1 border-t border-[var(--border-hairline)]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    exportConfigJson();
                  }}
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2.5 text-left"
                >
                  <Download className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>{t('nav.exportConfig')}</span>
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            aria-expanded={profileMenuOpen}
            aria-label={`${settings.profile.displayName} · ${t('nav.settings')}`}
            className={`w-full p-2 border flex items-center gap-2.5 transition-colors text-left ${
              profileMenuOpen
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
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold text-[var(--text-primary)] truncate">
                  {settings.profile.displayName}
                </div>
                <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate">
                  {t('nav.profileRole')}
                </div>
              </div>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Database,
  Download,
  Globe,
  Keyboard,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  RefreshCw,
  Star,
  Sun,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { MODULE_CATALOG, useControlCenter } from '../../state/ControlCenterContext';
import {
  WORKSPACE_DOMAINS,
  getClustersByDomain,
  getModuleWorkspaceDomain,
  getWorkspaceDomainMeta,
  type WorkspaceDomainId,
} from '../../data/moduleTaxonomy';
import { useSettings } from '../../state/SettingsContext';
import { useAuth } from '../../state/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  renderAppleModuleIcon,
  SfAppleCpu,
  SfGearShape,
  SfMagnifyingGlass,
  SfMotionSparkle,
  SfPaintPalette,
  SfProjectFolder,
  SfSquareGrid,
} from '../icons/AppleSymbols';
import { PROJECT_HUB_CHANGE_EVENT, readStoredProjectCount } from '../../data/projectHub';
import { useAiosAdapter } from '../../state/AiosAdapterContext';
import type { ModuleId } from '../../types/controlCenter';
import {
  SIDEBAR_DEFAULT,
  SIDEBAR_MAX,
  SIDEBAR_MIN,
  SIDEBAR_WIDTH_STORAGE_KEY,
  clampSidebarWidth,
  loadStoredWidth,
  saveStoredWidth,
} from '../../core/layoutResize';
import { AiSessionSidebarPane } from './AiSessionSidebarPane';

function renderDomainIcon(domainId: WorkspaceDomainId, size = 18): React.ReactNode {
  switch (domainId) {
    case 'REPORTS':
      return <SfSquareGrid size={size} />;
    case 'AI_WORKSPACE':
      return <SfAppleCpu size={size} />;
    case 'PROJECTS':
      return <SfProjectFolder size={size} />;
  }
}

export const SidebarNav: React.FC = () => {
  const { locale, toggleLocale, t, bi } = useI18n();
  const { settings, openSettings, openShortcutsOverlay, exportConfigJson } = useSettings();
  const { user, signInWithGoogle, signOutUser } = useAuth();
  const { diagnosticReport, config: bridgeConfig, connectionBadge, adapter } = useAiosAdapter();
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
    setCommandPaletteOpen,
    setImportModalOpen,
    refreshSnapshot,
  } = useControlCenter();

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [liveProjectCount, setLiveProjectCount] = useState<number>(() => readStoredProjectCount());
  const [sidebarWidth, setSidebarWidth] = useState<number>(() =>
    loadStoredWidth(SIDEBAR_WIDTH_STORAGE_KEY, SIDEBAR_DEFAULT, SIDEBAR_MIN, SIDEBAR_MAX)
  );
  const [isResizing, setIsResizing] = useState(false);
  const profilePopoverRef = useRef<HTMLDivElement | null>(null);

  const handleResizeStart = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    setIsResizing(true);

    const onMove = (moveEvt: MouseEvent) => {
      const next = clampSidebarWidth(
        startWidth + (moveEvt.clientX - startX),
        window.innerWidth,
        false,
        0
      );
      setSidebarWidth(next);
    };

    const onUp = (upEvt: MouseEvent) => {
      const finalWidth = clampSidebarWidth(
        startWidth + (upEvt.clientX - startX),
        window.innerWidth,
        false,
        0
      );
      setSidebarWidth(finalWidth);
      saveStoredWidth(SIDEBAR_WIDTH_STORAGE_KEY, finalWidth);
      setIsResizing(false);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  useEffect(() => {
    let cancelled = false;
    const syncCount = () => {
      if (bridgeConfig.mode === 'LIVE' && connectionBadge === 'LIVE_AIOS_DB') {
        void adapter.listProjects().then((env) => {
          if (!cancelled && env.ok && env.source === 'aios_db' && Array.isArray(env.data)) {
            setLiveProjectCount(env.data.length);
          }
        });
      } else {
        setLiveProjectCount(readStoredProjectCount());
      }
    };
    syncCount();
    window.addEventListener(PROJECT_HUB_CHANGE_EVENT, syncCount);
    window.addEventListener('storage', syncCount);
    return () => {
      cancelled = true;
      window.removeEventListener(PROJECT_HUB_CHANGE_EVENT, syncCount);
      window.removeEventListener('storage', syncCount);
    };
  }, [adapter, bridgeConfig.mode, connectionBadge]);

  const activeDomain: WorkspaceDomainId = useMemo(
    () => getModuleWorkspaceDomain(activeModule),
    [activeModule]
  );
  const activeDomainMeta = useMemo(
    () => getWorkspaceDomainMeta(activeDomain),
    [activeDomain]
  );
  const activeClusters = useMemo(
    () => getClustersByDomain(activeDomain),
    [activeDomain]
  );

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

  const p0RiskDecisions = useMemo(
    () => snapshot.decisions.filter((d) => d.priority === 'P0').length,
    [snapshot.decisions]
  );

  const shortVersion = useMemo(() => {
    const base = snapshot.meta.version.split('-')[0] || snapshot.meta.version;
    return base.startsWith('v') ? base : `v${base}`;
  }, [snapshot.meta.version]);

  const statusTag = useMemo(() => {
    if (snapshot.meta.freshness === 'STALE') return 'Stale';
    if (snapshot.meta.dataMode === 'CONNECTED') return bi('Live', 'Live');
    if (snapshot.meta.dataMode === 'IMPORTED') return bi('Nhập', 'Imported');
    return 'Fixture';
  }, [snapshot.meta.dataMode, snapshot.meta.freshness, bi]);

  const hasDegradedService = useMemo(
    () => snapshot.services.some((s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404'),
    [snapshot.services]
  );

  const getDomainAlertCount = (domainId: WorkspaceDomainId): { text: string; critical?: boolean } | null => {
    if (domainId === 'REPORTS' && p0RiskDecisions > 0) {
      return { text: `${p0RiskDecisions}`, critical: true };
    }
    if (domainId === 'AI_WORKSPACE') {
      return { text: `${snapshot.sessions.length}` };
    }
    if (domainId === 'PROJECTS' && liveProjectCount > 0) {
      return { text: `${liveProjectCount}` };
    }
    return null;
  };

  const getMetricSuffix = (id: ModuleId): { text: string; warn?: boolean; critical?: boolean } | null => {
    switch (id) {
      case 'M02_DECISIONS':
        return { text: `${p0RiskDecisions}`, critical: p0RiskDecisions > 0 };
      case 'M03_WORK':
      case 'CMD_WORK':
        return { text: `${snapshot.works.length || snapshot.counts.totalWorks}` };
      case 'M04_AI_FLEET':
        return { text: `${snapshot.sessions.length} AI` };
      case 'M05_SAFETY_LOCKS':
        return { text: `${p0GapCount}`, critical: p0GapCount > 0 };
      case 'M06_RUNTIME_OPS':
        return hasDegradedService ? { text: 'DEG', critical: true } : { text: 'OK' };
      case 'M08_ARCHITECTURE':
        return { text: `${snapshot.blocks.length} Blk` };
      case 'M20_AUTOMATION_CONTROL':
        return { text: '5L' };
      case 'M10_KNOWLEDGE':
        return { text: `${snapshot.workflows.length} OW` };
      case 'M12_A2A_INSPECTOR':
        return { text: 'A2A' };
      case 'M14_AGENT_LIVE_TRACE':
        return { text: 'SSE' };
      case 'M15_PROJECT_HUB':
        return { text: liveProjectCount > 0 ? `${liveProjectCount}` : bi('Trống', 'Empty') };
      case 'M16_SELF_HEALTH':
        if (diagnosticReport.sick_count > 0) {
          return { text: `${diagnosticReport.sick_count} ${bi('lỗi', 'sick')}`, critical: true };
        }
        if (diagnosticReport.degraded_count > 0) {
          return { text: `${diagnosticReport.degraded_count} warn`, warn: true };
        }
        return { text: bridgeConfig.mode === 'LIVE' ? 'LIVE' : 'MOCK' };
      case 'M17_AI_STEWARD':
        return { text: 'AI' };
      case 'M18_AI_NOTES':
        return { text: 'Note' };
      case 'CMD_SESSIONS':
        return { text: `${snapshot.sessions.length} AI` };
      case 'CMD_HEALTH':
        return { text: '4-Hop' };
      case 'CMD_TRACES':
        return { text: 'SSE' };
      case 'CMD_AI_GUIDE':
        return { text: 'AI' };
      default:
        return null;
    }
  };

  const favoriteItems = MODULE_CATALOG.filter((m) => favorites.includes(m.id));
  const collapsed = sidebarCollapsed;

  const handleSelectDomain = (domainId: WorkspaceDomainId) => {
    if (domainId === activeDomain && collapsed) {
      setSidebarCollapsed(false);
      return;
    }
    const meta = getWorkspaceDomainMeta(domainId);
    navigate(meta.defaultModuleId, null, false);
    if (collapsed) {
      setSidebarCollapsed(false);
    }
  };

  return (
    <aside
      data-testid="ronsho-two-tier-sidebar"
      style={{ width: collapsed ? 54 : sidebarWidth }}
      className={`no-print hidden md:block relative shrink-0 border-r border-[var(--border-hairline)] ${
        isResizing ? 'transition-none' : 'transition-[width] duration-150'
      }`}
    >
      <div className="sticky top-0 h-screen flex bg-[var(--bg-surface)]">
        {/* TIER 1 · FAR-LEFT SCALABLE WORKSPACE DOMAIN RAIL */}
        <div
          data-testid="workspace-domain-rail"
          className="w-[54px] shrink-0 h-full flex flex-col items-center bg-[var(--bg-canvas)] border-r border-[var(--border-hairline)]"
        >
          {/* Brand Emblem (BAND 1: flush h-12 = 48px with CommandBar) */}
          <div className="h-12 w-full border-b border-[var(--border-hairline)] flex items-center justify-center shrink-0">
            <button
              type="button"
              onClick={() => navigate('M01_EXECUTIVE')}
              aria-label="RONSHO-CENTER CONTROL Home"
              title="RONSHO-CENTER CONTROL"
              className="w-8 h-8 rounded-[9px] inline-flex items-center justify-center hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <BrandLogo compact size={24} />
            </button>
          </div>

          {/* 3 Scalable Top-Level Domains */}
          <nav
            aria-label={bi('Miền chức năng chính', 'Primary workspace domains')}
            className="flex-1 w-full py-2.5 px-1.5 flex flex-col items-center gap-2 overflow-y-auto"
          >
            {/* Quick Global Search trigger when sidebar is collapsed */}
            {collapsed && (
              <button
                type="button"
                data-testid="sidebar-rail-search"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label="Command Palette (Ctrl+K)"
                title={`${bi('Tìm toàn hệ thống', 'Global Search')} (Ctrl+K)`}
                className="w-9 h-9 rounded-[9px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
              >
                <SfMagnifyingGlass size={15} />
              </button>
            )}

            {WORKSPACE_DOMAINS.map((domain) => {
              const isSelected = domain.id === activeDomain;
              const badge = getDomainAlertCount(domain.id);
              const domainLabel = bi(domain.labelVi, domain.labelEn);
              const domainTagline = bi(domain.taglineVi, domain.taglineEn);
              return (
                <button
                  key={domain.id}
                  type="button"
                  data-testid={`domain-rail-btn-${domain.id}`}
                  onClick={() => handleSelectDomain(domain.id)}
                  aria-current={isSelected ? 'true' : undefined}
                  title={`${domainLabel} — ${domainTagline}`}
                  className={`relative w-full py-2 px-1 rounded-[10px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  {renderDomainIcon(domain.id, 18)}
                  <span className="font-mono-tech text-[9.5px] font-bold tracking-[0.06em] leading-none">
                    {domain.shortCode}
                  </span>
                  {badge && !isSelected && (
                    <span
                      className={`absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full font-mono-tech text-[8.5px] font-bold inline-flex items-center justify-center tabular-nums ${
                        badge.critical
                          ? 'bg-[var(--data-coral)] text-white'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)]'
                      }`}
                    >
                      {badge.text}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Expand Drawer Button when Tier-2 is collapsed */}
            {collapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                aria-label="Expand domain panel"
                title={bi('Mở rộng danh mục miền', 'Expand domain sidebar')}
                className="mt-1 w-9 h-9 rounded-[9px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </nav>

          {/* Bottom Rail Utilities — EXACT h-[96px] (2U) matching Tier 2 footer seam */}
          <div
            data-testid="sidebar-tier1-footer"
            className="w-full h-[96px] px-1.5 border-t border-[var(--border-hairline)] flex flex-col items-center justify-center gap-1.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => openSettings('general')}
              aria-label={`${t('nav.settings')} (Ctrl+,)`}
              title={`${t('nav.settings')} (Ctrl+,)`}
              className="w-9 h-9 rounded-[9px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
            >
              <SfGearShape size={16} />
            </button>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              aria-expanded={profileMenuOpen}
              aria-label={`${settings.profile.displayName} · ${t('nav.settings')}`}
              title={`${settings.profile.displayName} · ${bi('Tiện ích nhanh', 'Quick utilities')}`}
              className="w-9 h-9 rounded-[9px] inline-flex items-center justify-center font-mono-tech text-[11px] font-bold transition-opacity hover:opacity-90 cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-ink)',
              }}
            >
              {initials}
            </button>
          </div>
        </div>

        {/* TIER 2 · CONTEXTUAL DOMAIN NAVIGATION PANEL */}
        {!collapsed && (
          <div
            data-testid="workspace-domain-panel"
            className="flex-1 min-w-0 h-full flex flex-col bg-[var(--bg-surface)]"
          >
            {/* BAND 1 (1U = 48px) · Active Domain Header (flush h-12 with CommandBar hairline) */}
            <div
              data-testid="sidebar-brand-header"
              data-grid-band="1"
              data-grid-units="1"
              className="h-12 border-b border-[var(--border-hairline)] px-3 flex items-center justify-between gap-2 shrink-0"
            >
              <div className="min-w-0 flex-1 flex items-center gap-1.5">
                <span className="text-[13px] font-bold text-[var(--text-primary)] truncate leading-none">
                  {bi(activeDomainMeta.labelVi, activeDomainMeta.labelEn)}
                </span>
                <span className="font-mono-tech text-[9.5px] text-[var(--text-muted)] shrink-0">
                  {shortVersion}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                aria-label="Collapse sidebar"
                title={bi('Thu gọn bảng danh mục', 'Collapse domain sidebar')}
                className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            {/* Domain Navigation Tree: REPORTS uses strict 2U / 2U / 6U Band Frame matching Main */}
            {activeDomain === 'AI_WORKSPACE' ? (
              <AiSessionSidebarPane />
            ) : activeDomain === 'REPORTS' ? (
              (() => {
                const systemItems = activeClusters.flatMap((c) =>
                  MODULE_CATALOG.filter((m) => m.clusterId === c.id)
                );
                const band3Items = systemItems.slice(0, 2);
                const band4Items = systemItems.slice(2);
                const renderNavRow = (m: (typeof MODULE_CATALOG)[number]) => {
                  const isActive = activeModule === m.id;
                  const metric = getMetricSuffix(m.id);
                  const isFav = favorites.includes(m.id);
                  const label = t(`mod.${m.id}.short`);
                  return (
                    <div key={m.id} className="group/item flex items-center gap-0.5">
                      <button
                        type="button"
                        data-testid={`sidebar-nav-${m.id}`}
                        onClick={() => navigate(m.id)}
                        title={`${m.domainId} · ${t(`mod.${m.id}.title`)}`}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--ui-radius-sm)] text-[12.5px] transition-colors text-left border cursor-pointer ${
                          isActive
                            ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-semibold border-[var(--border-strong)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-[7px] inline-flex items-center justify-center shrink-0 transition-colors ${
                              isActive
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] shadow-xs'
                                : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border border-[var(--border-hairline)]/80 group-hover/item:text-[var(--text-primary)]'
                            }`}
                          >
                            {renderAppleModuleIcon(m.id, 14)}
                          </span>
                          <span className="truncate">{label}</span>
                        </span>
                        {metric && (
                          <span
                            className={`font-mono-tech text-[10.5px] tabular-nums shrink-0 ${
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
                      <button
                        type="button"
                        onClick={() => toggleFavorite(m.id)}
                        aria-pressed={isFav}
                        aria-label={isFav ? `Unpin ${label}` : `Pin ${label}`}
                        className={`p-1 opacity-0 group-hover/item:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer ${
                          isFav
                            ? 'opacity-100 text-[var(--accent-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Star className="w-3 h-3" fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  );
                };

                return (
                  <nav
                    aria-label={t('nav.operationalModules')}
                    className="flex-1 min-h-0 flex flex-col overflow-y-auto"
                  >
                    {/* SIDEBAR BAND 2 (2U = 96px) · Search + Control System Header (flush with Main Band 2) */}
                    <div
                      data-testid="sidebar-band-2"
                      data-grid-band="2"
                      data-grid-units="2"
                      className="h-[96px] min-h-[96px] max-h-[96px] shrink-0 px-2.5 py-2.5 border-b border-[var(--border-hairline)] flex flex-col justify-between"
                    >
                      <button
                        type="button"
                        data-testid="sidebar-global-search"
                        onClick={() => setCommandPaletteOpen(true)}
                        aria-label="Command Palette (Ctrl+K)"
                        title={t('nav.searchPlaceholder')}
                        className="w-full h-8 px-2.5 flex items-center justify-between gap-1.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors min-w-0 cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 truncate min-w-0">
                          <SfMagnifyingGlass size={13} className="text-[var(--text-muted)] shrink-0" />
                          <span className="truncate">{bi('Tìm toàn hệ thống...', 'Search system...')}</span>
                        </span>
                        <kbd className="font-mono-tech text-[9.5px] px-1 py-0.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)] shrink-0">
                          Ctrl+K
                        </kbd>
                      </button>

                      <div className="px-1 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[var(--text-muted)] truncate">
                          {activeClusters[0]
                            ? bi(activeClusters[0].labelVi, activeClusters[0].labelEn)
                            : 'Control System'}
                        </span>
                        <span className="font-mono-tech text-[9.5px] text-[var(--text-muted)] opacity-75 shrink-0">
                          {systemItems.length}
                        </span>
                      </div>
                    </div>

                    {/* SIDEBAR BAND 3 (2U = 96px) · Primary Core Modules (flush with Main Band 3 KPI Strip) */}
                    <div
                      data-testid="sidebar-band-3"
                      data-grid-band="3"
                      data-grid-units="2"
                      className="h-[96px] min-h-[96px] max-h-[96px] shrink-0 px-2.5 py-2 border-b border-[var(--border-hairline)] flex flex-col justify-center gap-1"
                    >
                      {band3Items.map(renderNavRow)}
                    </div>

                    {/* SIDEBAR BAND 4 (6U = 288px) · System Modules + Other Domains (flush with Main Band 4 Radar) */}
                    <div
                      data-testid="sidebar-band-4"
                      data-grid-band="4"
                      data-grid-units="6"
                      className="h-[288px] min-h-[288px] max-h-[288px] shrink-0 px-2.5 py-2 border-b border-[var(--border-hairline)] flex flex-col justify-between overflow-y-auto"
                    >
                      <div className="space-y-1">{band4Items.map(renderNavRow)}</div>

                      <div className="pt-2 border-t border-[var(--border-hairline)]">
                        <div className="px-1.5 mb-1 text-[10.5px] font-semibold text-[var(--text-muted)]">
                          {bi('Chuyển Miền nhanh', 'Other Domains')}
                        </div>
                        <div className="space-y-0.5">
                          {WORKSPACE_DOMAINS.filter((d) => d.id !== activeDomain).map((other) => (
                            <button
                              key={`jump-${other.id}`}
                              type="button"
                              onClick={() => handleSelectDomain(other.id)}
                              className="w-full px-2 py-1 rounded-[var(--ui-radius-xs)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <span className="text-[var(--text-muted)] shrink-0">
                                  {renderDomainIcon(other.id, 13)}
                                </span>
                                <span className="truncate">{bi(other.labelVi, other.labelEn)}</span>
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* SIDEBAR BAND 5+ · Pinned Shortcuts / Breathing Frame */}
                    <div className="flex-1 min-h-0 px-2.5 py-2 overflow-y-auto">
                      {favoriteItems.length > 0 && (
                        <div>
                          <div className="px-1.5 mb-1.5 text-[10.5px] font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                            <Star className="w-3 h-3 text-[var(--accent-primary)]" aria-hidden="true" />
                            <span>{t('nav.pinned')}</span>
                          </div>
                          <div className="flex flex-wrap gap-1 px-0.5">
                            {favoriteItems.map((m) => {
                              const isActive = activeModule === m.id;
                              return (
                                <button
                                  key={`fav-${m.id}`}
                                  type="button"
                                  onClick={() => navigate(m.id)}
                                  className={`px-2 py-1 rounded-[var(--ui-radius-xs)] text-[11px] border transition-colors cursor-pointer ${
                                    isActive
                                      ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                                      : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-hairline)]'
                                  }`}
                                >
                                  {t(`mod.${m.id}.short`)}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </nav>
                );
              })()
            ) : (
              <>
                <div className="px-2.5 pt-2.5 pb-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="sidebar-global-search"
                    onClick={() => setCommandPaletteOpen(true)}
                    aria-label="Command Palette (Ctrl+K)"
                    title={t('nav.searchPlaceholder')}
                    className="w-full h-8 px-2.5 flex items-center justify-between gap-1.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors min-w-0 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 truncate min-w-0">
                      <SfMagnifyingGlass size={13} className="text-[var(--text-muted)] shrink-0" />
                      <span className="truncate">{bi('Tìm toàn hệ thống...', 'Search system...')}</span>
                    </span>
                    <kbd className="font-mono-tech text-[9.5px] px-1 py-0.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)] shrink-0">
                      Ctrl+K
                    </kbd>
                  </button>
                </div>

                <nav aria-label={t('nav.operationalModules')} className="flex-1 overflow-y-auto py-2 px-2.5 space-y-3.5">
                  {/* Pinned Shortcuts (Cross-Domain) */}
                  {favoriteItems.length > 0 && (
                    <div className="pb-2.5 border-b border-[var(--border-hairline)]">
                      <div className="px-1.5 mb-1.5 text-[11px] font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                        <Star className="w-3 h-3 text-[var(--accent-primary)]" aria-hidden="true" />
                        <span>{t('nav.pinned')}</span>
                      </div>
                      <div className="flex flex-wrap gap-1 px-0.5">
                        {favoriteItems.map((m) => {
                          const isActive = activeModule === m.id;
                          return (
                            <button
                              key={`fav-${m.id}`}
                              type="button"
                              onClick={() => navigate(m.id)}
                              className={`px-2 py-1 rounded-[var(--ui-radius-xs)] text-[11.5px] border transition-colors cursor-pointer ${
                                isActive
                                  ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-hairline)]'
                              }`}
                            >
                              {t(`mod.${m.id}.short`)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Active Domain Clusters & Modules */}
                  {activeClusters.map((cluster) => {
                    const items = MODULE_CATALOG.filter((m) => m.clusterId === cluster.id);
                    return (
                      <div key={cluster.id} data-testid={`sidebar-cluster-${cluster.id}`}>
                        <div className="px-1.5 mb-1.5 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[var(--text-muted)] truncate">
                            {bi(cluster.labelVi, cluster.labelEn)}
                          </span>
                          <span className="font-mono-tech text-[9.5px] text-[var(--text-muted)] opacity-70 shrink-0">
                            {items.length}
                          </span>
                        </div>

                        <div className="space-y-1">
                          {items.map((m) => {
                            const isActive = activeModule === m.id;
                            const metric = getMetricSuffix(m.id);
                            const isFav = favorites.includes(m.id);
                            const label = t(`mod.${m.id}.short`);
                            return (
                              <div key={m.id} className="group/item flex items-center gap-0.5">
                                <button
                                  type="button"
                                  data-testid={`sidebar-nav-${m.id}`}
                                  onClick={() => navigate(m.id)}
                                  title={`${m.domainId} · ${t(`mod.${m.id}.title`)}`}
                                  aria-current={isActive ? 'page' : undefined}
                                  className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--ui-radius-sm)] text-[12.5px] transition-colors text-left border cursor-pointer ${
                                    isActive
                                      ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-semibold border-[var(--border-strong)]'
                                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] border-transparent'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <span
                                      className={`w-6 h-6 rounded-[7px] inline-flex items-center justify-center shrink-0 transition-colors ${
                                        isActive
                                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] shadow-xs'
                                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border border-[var(--border-hairline)]/80 group-hover/item:text-[var(--text-primary)]'
                                      }`}
                                    >
                                      {renderAppleModuleIcon(m.id, 14)}
                                    </span>
                                    <span className="truncate">{label}</span>
                                  </span>
                                  {metric && (
                                    <span
                                      className={`font-mono-tech text-[10.5px] tabular-nums shrink-0 ${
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
                                <button
                                  type="button"
                                  onClick={() => toggleFavorite(m.id)}
                                  aria-pressed={isFav}
                                  aria-label={isFav ? `Unpin ${label}` : `Pin ${label}`}
                                  className={`p-1 opacity-0 group-hover/item:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer ${
                                    isFav
                                      ? 'opacity-100 text-[var(--accent-primary)]'
                                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  <Star className="w-3 h-3" fill={isFav ? 'currentColor' : 'none'} />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  {/* Quick Cross-Domain Switcher Hint */}
                  <div className="pt-3 border-t border-[var(--border-hairline)]">
                    <div className="px-1.5 mb-1.5 text-[10.5px] font-semibold text-[var(--text-muted)]">
                      {bi('Chuyển Miền nhanh', 'Other Domains')}
                    </div>
                    <div className="space-y-1">
                      {WORKSPACE_DOMAINS.filter((d) => d.id !== activeDomain).map((other) => (
                        <button
                          key={`jump-${other.id}`}
                          type="button"
                          onClick={() => handleSelectDomain(other.id)}
                          className="w-full px-2 py-1.5 rounded-[var(--ui-radius-xs)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="text-[var(--text-muted)] shrink-0">
                              {renderDomainIcon(other.id, 13)}
                            </span>
                            <span className="truncate">{bi(other.labelVi, other.labelEn)}</span>
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                </nav>
              </>
            )}

            {/* Bottom Domain Status & Profile Strip — EXACT h-[96px] (2U) flush with Tier 1 footer border */}
            <div
              data-testid="sidebar-tier2-footer"
              className="h-[96px] p-2 border-t border-[var(--border-hairline)] flex flex-col justify-between gap-1.5 shrink-0"
            >
              <div className="h-[24px] px-1 flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                  className="font-mono-tech text-[10px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 truncate cursor-pointer"
                  title={t('nav.sourceBtn')}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] shrink-0" />
                  <span className="truncate">{statusTag}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openSettings('appearance')}
                  className="font-mono-tech text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
                >
                  {t('nav.settings')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                aria-label={`${settings.profile.displayName} · ${bi('Tiện ích nhanh', 'Quick Utilities')}`}
                className="w-full h-[46px] px-2.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate leading-tight">
                    {settings.profile.displayName}
                  </div>
                  <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                    {t('nav.profileRole')}
                  </div>
                </div>
                <ChevronUp
                  className={`w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>
          </div>
        )}

        {/* Shared Profile & Utilities Popover anchored cleanly to Bottom-Left */}
        <div ref={profilePopoverRef} className="relative">
          {profileMenuOpen && (
            <div
              role="dialog"
              aria-modal="false"
              aria-label={bi('Tiện ích nhanh', 'Quick Utilities')}
              data-testid="sidebar-settings-menu"
              className="fixed bottom-14 left-3 w-[248px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] rounded-[var(--ui-radius-sm)] shadow-2xl z-50 overflow-hidden"
            >
              {/* Popover Identity Header */}
              <div className="px-3 py-2.5 border-b border-[var(--border-hairline)] flex items-center gap-2.5">
                <div
                  className="w-7 h-7 rounded-[7px] shrink-0 flex items-center justify-center font-mono-tech text-[11px] font-bold"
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

              {/* Quick Workspace Controls */}
              <div className="py-1 border-b border-[var(--border-hairline)]">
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

              {/* Full Settings & Auth */}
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
                    <SfGearShape size={16} className="text-[var(--text-muted)]" />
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
                  className="w-full px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <SfPaintPalette size={16} className="text-[var(--text-muted)]" />
                    <span>{t('nav.personalization')}</span>
                  </span>
                  <SfMotionSparkle size={14} className="text-[var(--accent-kicker)]" />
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
        </div>
      </div>

      {/* Resizable Drag Handle (220px–380px, double-click resets to default) */}
      {!collapsed && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={bi('Kéo để thay đổi độ rộng thanh bên', 'Drag to resize sidebar')}
          data-testid="sidebar-resize-handle"
          onMouseDown={handleResizeStart}
          onDoubleClick={() => {
            setSidebarWidth(SIDEBAR_DEFAULT);
            saveStoredWidth(SIDEBAR_WIDTH_STORAGE_KEY, SIDEBAR_DEFAULT);
          }}
          title={bi('Kéo co giãn · Nháy đúp để đặt lại mặc định', 'Drag to resize · Double-click to reset')}
          className={`group absolute top-0 -right-1 bottom-0 w-2.5 cursor-col-resize z-30 flex items-center justify-center transition-colors ${
            isResizing ? 'bg-[var(--accent-primary)]/25' : 'hover:bg-[var(--accent-primary)]/15'
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-[3px] h-10 rounded-full transition-colors ${
              isResizing
                ? 'bg-[var(--accent-primary)]'
                : 'bg-[var(--border-strong)]/80 group-hover:bg-[var(--accent-primary)]'
            }`}
          />
        </div>
      )}
    </aside>
  );
};

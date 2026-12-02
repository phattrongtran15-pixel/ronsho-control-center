import React from 'react';
import {
  PanelRight,
  Search,
  Settings,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { getModuleMeta, useControlCenter } from '../../state/ControlCenterContext';
import { useSettings } from '../../state/SettingsContext';
import { useI18n } from '../../i18n/I18nContext';

export const CommandBar: React.FC = () => {
  const { t, bi } = useI18n();
  const { openSettings } = useSettings();
  const {
    snapshot,
    activeModule,
    focusMode,
    presentationMode,
    inspectorOpen,
    setInspectorOpen,
    setCommandPaletteOpen,
    navigate,
  } = useControlCenter();

  const currentMeta = getModuleMeta(activeModule);
  const sidebarHidden = focusMode || presentationMode;
  const shortVersion = snapshot.meta.version.split('-')[0] || snapshot.meta.version;
  const versionTag = shortVersion.startsWith('v') ? shortVersion : `v${shortVersion}`;
  const statusTag =
    snapshot.meta.freshness === 'STALE'
      ? 'Stale'
      : snapshot.meta.dataMode === 'CONNECTED'
        ? bi('Trực tiếp', 'Live')
        : snapshot.meta.dataMode === 'IMPORTED'
          ? bi('Đã nhập', 'Imported')
          : 'Fixture';

  return (
    <header
      data-testid="top-header"
      className="no-print fixed top-0 left-0 right-0 md:sticky md:top-0 z-30 h-[52px] md:h-14 top-header-surface border-b border-[var(--border-hairline)] flex items-center min-w-0"
    >
      {/* MOBILE (< md): Compact single-row header */}
      <div className="flex md:hidden items-center justify-between gap-2 px-3 w-full min-w-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => navigate('M01_EXECUTIVE')}
            aria-label="RON-SHO Executive"
            className="shrink-0"
          >
            <BrandLogo compact size={24} />
          </button>
          <div className="min-w-0 flex items-center gap-1.5">
            <span className="font-mono-tech text-[12px] font-bold text-[var(--text-muted)] shrink-0">
              {currentMeta.code}
            </span>
            <span className="font-display text-[14px] font-bold text-[var(--text-primary)] truncate">
              {t(`mod.${activeModule}.short`)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label={bi('Tìm kiếm toàn cục', 'Global Search')}
            className="w-10 h-10 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openSettings('general')}
            aria-label={t('nav.settings')}
            className="w-10 h-10 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setInspectorOpen(!inspectorOpen)}
            aria-label={t('nav.inspector')}
            className={`w-10 h-10 inline-flex items-center justify-center border ${
              inspectorOpen
                ? 'border-[var(--filter-active-bg)] bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
            }`}
          >
            <PanelRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* DESKTOP (md+): Workspace Top Bar (Sidebar owns brand header unless sidebar is hidden) */}
      <div className="hidden md:flex flex-1 items-center justify-between gap-4 px-5 lg:px-6 min-w-0">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          {sidebarHidden && (
            <button
              type="button"
              onClick={() => navigate('M01_EXECUTIVE')}
              aria-label="RON-SHO Control Center Home"
              className="inline-flex items-center text-left hover:opacity-85 transition-opacity cursor-pointer shrink-0 pr-4 border-r border-[var(--border-hairline)]"
            >
              <BrandLogo size={26} versionTag={versionTag} statusLabel={statusTag} />
            </button>
          )}

          {/* Global Command Palette Search */}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Command Palette (Ctrl+K)"
            className="w-full max-w-[440px] h-9 px-3 flex items-center justify-between gap-2 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[13px] text-[var(--text-secondary)] transition-colors min-w-0 cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate min-w-0">
              <Search className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
              <span className="truncate">{t('nav.searchPlaceholder')}</span>
            </span>
            <kbd className="font-mono-tech text-[11px] px-1.5 py-0.5 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)] shrink-0">
              Ctrl+K
            </kbd>
          </button>
        </div>

        {/* Single clean right workspace action (all Settings & utility controls live at bottom-left of Sidebar) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setInspectorOpen(!inspectorOpen)}
            aria-label={t('nav.inspector')}
            title={`${t('nav.inspector')} (])`}
            className={`inline-flex items-center justify-center gap-2 h-9 px-3 border text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
              inspectorOpen
                ? 'border-[var(--filter-active-bg)] bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] font-semibold'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)] text-[var(--text-primary)]'
            }`}
          >
            <PanelRight className="w-3.5 h-3.5 shrink-0" />
            <span>{t('nav.inspector')}</span>
          </button>
        </div>
      </div>
    </header>
  );
};

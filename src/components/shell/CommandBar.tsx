import React from 'react';
import {
  Database,
  Maximize2,
  Minimize2,
  Moon,
  PanelRight,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Sun,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { StatusIndicator } from '../ui/Primitives';
import { getModuleMeta, useControlCenter } from '../../state/ControlCenterContext';
import { useSettings } from '../../state/SettingsContext';
import { useI18n } from '../../i18n/I18nContext';

export const CommandBar: React.FC = () => {
  const { locale, toggleLocale, t, bi } = useI18n();
  const { openSettings } = useSettings();
  const {
    snapshot,
    activeModule,
    theme,
    presentationMode,
    focusMode,
    inspectorOpen,
    isRefreshing,
    toggleTheme,
    togglePresentationMode,
    toggleFocusMode,
    setInspectorOpen,
    setCommandPaletteOpen,
    setImportModalOpen,
    refreshSnapshot,
    navigate,
  } = useControlCenter();

  const currentMeta = getModuleMeta(activeModule);
  const modeLevel =
    snapshot.meta.freshness === 'STALE'
      ? 'warning'
      : snapshot.meta.dataMode === 'CONNECTED'
        ? 'nominal'
        : snapshot.meta.dataMode === 'IMPORTED'
          ? 'accent'
          : 'unknown';

  return (
    <header className="no-print sticky top-0 z-30 h-[52px] md:h-14 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] px-3 md:px-4 flex items-center justify-between gap-2 md:gap-3 min-w-0">
      {/* MOBILE (< md): Compact single-row header — Left: RON emblem + active module title */}
      <div className="flex md:hidden items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => navigate('M01_EXECUTIVE')}
          aria-label="RON-SHO Executive"
          className="shrink-0"
        >
          <BrandLogo compact size={24} />
        </button>
        <div className="min-w-0 flex items-center gap-1.5">
          <span className="font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)] shrink-0">
            {currentMeta.code}
          </span>
          <span className="font-display text-[14px] font-bold text-[var(--text-primary)] truncate">
            {t(`mod.${activeModule}.short`)}
          </span>
        </div>
      </div>

      {/* MOBILE (< md): Strictly 3 clean 40x40px icon buttons: Search, Theme, Settings */}
      <div className="flex md:hidden items-center gap-1 shrink-0">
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
          onClick={toggleTheme}
          aria-label={bi('Đổi giao diện Sáng / Tối', 'Toggle Light / Dark theme')}
          className="w-10 h-10 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => openSettings('appearance')}
          aria-label={t('nav.settings')}
          className="w-10 h-10 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* DESKTOP (md+): Left Brand Logo */}
      <div className="hidden md:flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => navigate('M01_EXECUTIVE')}
          aria-label="RON-SHO Control Center Home"
          className="text-left hover:opacity-90 transition-opacity"
        >
          <BrandLogo />
        </button>
      </div>

      {/* DESKTOP (md+): Center Global Command Palette Trigger */}
      <div className="hidden md:flex items-center flex-1 max-w-md mx-2 min-w-0">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Command Palette (Ctrl+K)"
          className="w-full h-9 px-3 flex items-center justify-between gap-2 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[12.5px] text-[var(--text-secondary)] transition-colors min-w-0"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t('nav.searchPlaceholder')}</span>
          </span>
          <kbd className="font-mono-tech text-[10.5px] px-1.5 py-0.5 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)] shrink-0">
            Ctrl+K
          </kbd>
        </button>
      </div>

      {/* DESKTOP (md+): Right Utility Bar */}
      <div className="hidden md:flex items-center gap-1.5 shrink-0">
        {/* Source & Mode */}
        <button
          type="button"
          onClick={() => setImportModalOpen(true)}
          aria-label={bi('Cấu hình nguồn dữ liệu & Snapshot', 'Data Source & Snapshot Configuration')}
          className="inline-flex items-center gap-2 h-9 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] transition-colors whitespace-nowrap"
        >
          <Database className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
          <StatusIndicator
            label={
              snapshot.meta.freshness === 'STALE'
                ? 'STALE'
                : snapshot.meta.dataMode === 'DEMO'
                  ? t('common.demoFixture')
                  : snapshot.meta.dataMode
            }
            level={modeLevel}
          />
        </button>

        {/* Quick VI / EN Switcher */}
        <button
          type="button"
          onClick={toggleLocale}
          aria-label={t('nav.switchLang')}
          title={t('nav.switchLang')}
          className="inline-flex items-center justify-center h-9 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] font-mono-tech text-[11px] font-bold tracking-[0.08em] uppercase text-[var(--text-primary)] transition-colors"
        >
          <span className={locale === 'vi' ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}>
            VI
          </span>
          <span className="mx-1 text-[var(--border-strong)]">/</span>
          <span className={locale === 'en' ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}>
            EN
          </span>
        </button>

        {/* Safety Status */}
        <button
          type="button"
          onClick={() => navigate('M05_SAFETY_LOCKS')}
          aria-label={bi('Trạng thái an toàn', 'Safety & Lock Status')}
          className="hidden 2xl:inline-flex items-center gap-1.5 h-9 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-[11px] font-mono-tech text-[var(--text-secondary)] whitespace-nowrap"
        >
          <Shield className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span>
            {t('common.readOnly')} · KS:{snapshot.counts.killSwitchEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        {/* Refresh */}
        <button
          type="button"
          onClick={() => void refreshSnapshot()}
          disabled={isRefreshing}
          aria-label={bi('Làm mới snapshot', 'Refresh snapshot')}
          title={bi('Làm mới snapshot', 'Refresh snapshot')}
          className="inline-flex items-center justify-center w-9 h-9 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>

        {/* Theme Switcher */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={bi('Đổi giao diện Sáng / Tối', 'Toggle Dark / Light theme')}
          title={bi('Đổi giao diện Sáng / Tối', 'Toggle Dark / Light theme')}
          className="inline-flex items-center justify-center w-9 h-9 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Settings Gear (Ctrl+,) */}
        <button
          type="button"
          onClick={() => openSettings('appearance')}
          aria-label={`${t('nav.settings')} (Ctrl+,)`}
          title={`${t('nav.settings')} (Ctrl+,)`}
          className="inline-flex items-center justify-center w-9 h-9 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Focus Mode */}
        <button
          type="button"
          onClick={presentationMode ? togglePresentationMode : toggleFocusMode}
          aria-label={bi('Chế độ tập trung', 'Focus Mode')}
          title={bi('Chế độ tập trung', 'Focus Mode')}
          className={`hidden xl:inline-flex items-center justify-center w-9 h-9 border transition-colors ${
            focusMode || presentationMode
              ? 'border-[var(--accent-primary)] text-[var(--accent-primary)] bg-[var(--bg-elevated)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
          }`}
        >
          {focusMode || presentationMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        {/* Inspector Toggle */}
        <button
          type="button"
          onClick={() => setInspectorOpen(!inspectorOpen)}
          aria-label={t('nav.inspector')}
          title="Contextual Inspector"
          className={`inline-flex items-center justify-center gap-1.5 h-9 px-2.5 border font-mono-tech text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors whitespace-nowrap ${
            inspectorOpen
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
          }`}
        >
          <PanelRight className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{t('nav.inspector')}</span>
        </button>
      </div>
    </header>
  );
};

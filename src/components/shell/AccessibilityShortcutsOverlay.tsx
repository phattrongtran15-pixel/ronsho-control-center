import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Accessibility, ArrowLeft, Keyboard, Search, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useSettings, type FontSizeScaleId } from '../../state/SettingsContext';
import { filterShortcutGroups, getAllShortcutCommands, type ShortcutCommand } from './shortcutsCatalog';

interface KeyComboChipsProps {
  command: ShortcutCommand;
}

export const KeyComboChips: React.FC<KeyComboChipsProps> = ({ command }) => {
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-1.5 font-mono-tech">
      {command.keys.map((token, idx) => (
        <React.Fragment key={`${command.id}-${token}-${idx}`}>
          <kbd className="inline-flex items-center justify-center min-w-[28px] h-7 px-2 bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-[var(--text-primary)] font-mono-tech text-[11.5px] font-bold tracking-[0.08em] uppercase tabular-nums shadow-[inset_0_-1px_0_var(--border-strong)]">
            {token}
          </kbd>
          {idx < command.keys.length - 1 && (
            <span
              className="font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)] select-none"
              aria-hidden="true"
            >
              {command.separator}
            </span>
          )}
        </React.Fragment>
      ))}
    </span>
  );
};

interface ShortcutTwoColumnGridProps {
  query?: string;
  compact?: boolean;
}

/**
 * Sharp 2-column architectural grid (Action | Key Combo) styled with high-contrast monospace typography.
 * Reused inside both the full Accessibility & Shortcuts Overlay and the Settings Shortcuts section.
 */
export const ShortcutTwoColumnGrid: React.FC<ShortcutTwoColumnGridProps> = ({
  query = '',
  compact = false,
}) => {
  const { locale, t } = useI18n();
  const filteredGroups = useMemo(() => filterShortcutGroups(query), [query]);

  if (filteredGroups.length === 0) {
    return (
      <div className="border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-10 text-center">
        <p className="font-mono-tech text-[12px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
          {t('settings.a11y.noMatch')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {filteredGroups.map((group) => (
        <section
          key={group.id}
          aria-label={locale === 'en' ? group.labelEn : group.labelVi}
          className="border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden"
        >
          {/* Category Band */}
          <div className="px-4 py-2 bg-[var(--bg-elevated)] border-b border-[var(--border-strong)] flex items-center justify-between gap-2">
            <span className="font-mono-tech text-[10.5px] font-bold tracking-[0.12em] uppercase text-[var(--accent-kicker)]">
              {locale === 'en' ? group.labelEn : group.labelVi}
            </span>
            <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)] tabular-nums">
              {group.commands.length.toString().padStart(2, '0')} CMD
            </span>
          </div>

          {/* Sharp 2-Column Header Row: ACTION | KEY COMBO */}
          <div className="grid grid-cols-[minmax(0,1fr)_122px] sm:grid-cols-[minmax(0,1.55fr)_minmax(180px,0.85fr)] border-b border-[var(--border-strong)] bg-[var(--bg-canvas)]">
            <div className="px-3.5 sm:px-4 py-2 font-mono-tech text-[10px] font-bold tracking-[0.12em] uppercase text-[var(--text-muted)] border-r border-[var(--border-hairline)]">
              {t('settings.a11y.colAction')}
            </div>
            <div className="px-3 sm:px-4 py-2 font-mono-tech text-[10px] font-bold tracking-[0.12em] uppercase text-[var(--text-muted)] text-right">
              {t('settings.a11y.colCombo')}
            </div>
          </div>

          {/* Sharp 2-Column Data Rows */}
          <div className="divide-y divide-[var(--border-hairline)]">
            {group.commands.map((cmd) => (
              <div
                key={cmd.id}
                className="grid grid-cols-[minmax(0,1fr)_122px] sm:grid-cols-[minmax(0,1.55fr)_minmax(180px,0.85fr)] items-stretch hover:bg-[var(--bg-hover)] transition-colors"
              >
                {/* Column 1: Action (Monospace code + high-contrast description) */}
                <div
                  className={`${
                    compact ? 'px-3.5 py-2.5' : 'px-3.5 sm:px-4 py-3'
                  } border-r border-[var(--border-hairline)] min-w-0 flex flex-col justify-center`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2 min-w-0">
                    <span className="font-mono-tech text-[10px] font-bold tracking-[0.08em] uppercase text-[var(--accent-kicker)] shrink-0">
                      {cmd.code}
                    </span>
                    <span className="font-mono-tech text-[12px] sm:text-[13px] font-semibold text-[var(--text-primary)] leading-snug break-words">
                      {locale === 'en' ? cmd.actionEn : cmd.actionVi}
                    </span>
                  </div>
                  {!compact && (
                    <div className="mt-1 font-mono-tech text-[11px] text-[var(--text-secondary)] leading-relaxed break-words">
                      {locale === 'en' ? cmd.detailEn : cmd.detailVi}
                    </div>
                  )}
                </div>

                {/* Column 2: Key Combo (Monospace keycaps aligned right) */}
                <div
                  className={`${
                    compact ? 'px-3 py-2.5' : 'px-3 sm:px-4 py-3'
                  } flex flex-col items-end justify-center gap-1`}
                >
                  <KeyComboChips command={cmd} />
                  {!compact && (
                    <span className="font-mono-tech text-[9.5px] tracking-[0.1em] uppercase text-[var(--text-muted)]">
                      {cmd.scope}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

export const AccessibilityShortcutsOverlay: React.FC = () => {
  const { t, bi } = useI18n();
  const { settings, shortcutsOverlayOpen, closeShortcutsOverlay, updateSettings } = useSettings();
  const [filterQuery, setFilterQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const totalCommands = useMemo(() => getAllShortcutCommands().length, []);

  useEffect(() => {
    if (shortcutsOverlayOpen) {
      setFilterQuery('');
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [shortcutsOverlayOpen]);

  if (!shortcutsOverlayOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('settings.a11y.overlayTitle')}
      data-testid="accessibility-shortcuts-overlay"
      className="absolute inset-0 z-30 flex flex-col bg-[var(--bg-canvas)] border-0 overflow-hidden"
    >
      {/* Top Overlay Header Bar */}
      <div
        className="relative px-4 sm:px-6 py-3.5 bg-[var(--bg-surface)] border-b border-[var(--border-strong)] flex items-center justify-between gap-3 shrink-0"
        style={{ borderLeft: '3px solid var(--accent-primary)' }}
      >
        {/* Subtle Architectural Watermark */}
        <span
          aria-hidden="true"
          className="pointer-events-none select-none font-mono-tech font-bold text-[56px] leading-none tracking-tight absolute right-16 top-1/2 -translate-y-1/2 hidden sm:block"
          style={{ color: 'var(--watermark-color)' }}
        >
          A11Y
        </span>

        <div className="flex items-center gap-3 min-w-0 relative z-10">
          <button
            type="button"
            onClick={closeShortcutsOverlay}
            aria-label={t('settings.a11y.backToSettings')}
            className="h-9 px-2.5 border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase tracking-[0.08em] shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('settings.a11y.backToSettings')}</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono-tech text-[10px] font-bold px-1.5 py-0.5 border border-[var(--accent-primary)] text-[var(--accent-kicker)] uppercase tracking-[0.1em]">
                A11Y · KBD
              </span>
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)] tabular-nums">
                {totalCommands} {t('settings.a11y.commandCount')}
              </span>
            </div>
            <h3 className="font-display text-[17px] sm:text-[20px] font-bold text-[var(--text-primary)] truncate mt-0.5">
              {t('settings.a11y.overlayTitle')}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 relative z-10">
          <span className="hidden sm:inline-flex items-center px-2 h-8 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[10.5px] text-[var(--text-muted)]">
            ESC
          </span>
          <button
            type="button"
            onClick={closeShortcutsOverlay}
            aria-label={t('common.close')}
            className="w-10 h-10 inline-flex items-center justify-center border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Accessibility Live Controls + Monospace Filter Strip */}
      <div className="px-4 sm:px-6 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] space-y-3 shrink-0">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Quick Accessibility Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--text-muted)] mr-1">
              <Accessibility className="w-3.5 h-3.5 text-[var(--accent-kicker)]" />
              <span>A11Y:</span>
            </span>

            <button
              type="button"
              role="switch"
              aria-checked={settings.reducedMotion}
              onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
              className={`h-8 px-2.5 border font-mono-tech text-[10.5px] font-bold uppercase tracking-[0.08em] transition-colors ${
                settings.reducedMotion
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              {bi('Giảm chuyển động', 'Reduced Motion')}: {settings.reducedMotion ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={settings.highContrastFocus}
              onClick={() => updateSettings({ highContrastFocus: !settings.highContrastFocus })}
              className={`h-8 px-2.5 border font-mono-tech text-[10.5px] font-bold uppercase tracking-[0.08em] transition-colors ${
                settings.highContrastFocus
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('settings.a11y.highContrastFocus')}: {settings.highContrastFocus ? 'ON' : 'OFF'}
            </button>

            <div className="inline-flex items-center border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
              {(['small', 'default', 'large', 'xl'] as FontSizeScaleId[]).map((scale) => {
                const active = settings.fontSizeScale === scale;
                const shortLabel =
                  scale === 'small' ? 'S' : scale === 'default' ? 'M' : scale === 'large' ? 'L' : 'XL';
                return (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => updateSettings({ fontSizeScale: scale })}
                    aria-label={`Font size ${shortLabel}`}
                    className={`h-8 px-2 font-mono-tech text-[10.5px] font-bold uppercase border-r last:border-r-0 border-[var(--border-hairline)] transition-colors ${
                      active
                        ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Monospace Filter Input */}
          <div className="relative w-full lg:w-[300px] shrink-0">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={searchInputRef}
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder={t('settings.a11y.filterPlaceholder')}
              aria-label={t('settings.a11y.filterPlaceholder')}
              className="w-full h-9 pl-8 pr-8 font-mono-tech text-[11.5px] bg-[var(--bg-canvas)] border border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            {filterQuery && (
              <button
                type="button"
                onClick={() => setFilterQuery('')}
                aria-label={bi('Xóa bộ lọc', 'Clear filter')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable 2-Column High-Contrast Monospace Command Matrix */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-4">
          <p className="font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
            {t('settings.a11y.overlaySubtitle')}
          </p>
          <ShortcutTwoColumnGrid query={filterQuery} />
        </div>
      </div>

      {/* Bottom Monospace Footer Strip */}
      <div className="px-4 sm:px-6 py-2.5 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0 font-mono-tech text-[10.5px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <Keyboard className="w-3.5 h-3.5 text-[var(--accent-kicker)]" />
          <span>{bi('Tất cả phím tắt tôn trọng ô nhập liệu đang focus', 'All single-key shortcuts automatically yield when typing in inputs')}</span>
        </span>
        <span className="hidden sm:inline uppercase tracking-[0.08em]">
          RON-SHO · SOVEREIGN KBD MATRIX
        </span>
      </div>
    </div>
  );
};

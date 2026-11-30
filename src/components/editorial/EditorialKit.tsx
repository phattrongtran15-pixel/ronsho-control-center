import React, { useCallback, useState } from 'react';
import { Check, Copy, Printer } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

/**
 * Mouse-tracking spotlight container with crisp 12px white HUD corner brackets
 * and zero muddy orange/brown hover tint.
 */
export const SpotlightCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  style?: React.CSSProperties;
}> = ({ children, className = '', onClick, style }) => {
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  }, []);

  return (
    <div
      onMouseMove={handleMouseMove}
      onClick={onClick}
      style={style}
      className={`editorial-card min-w-0 overflow-hidden ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

/* ============================================================================
   LAYER 1 · REPORT MASTHEAD
   Orange-bordered monospace badge, uppercase category kicker, bold headline,
   1-line scope description, right-aligned COPY TÓM TẮT + solid IN PDF CTA
   ============================================================================ */

export interface ReportMastheadProps {
  code: string;
  category: string;
  title: string;
  scope: string;
  summaryText: string;
  extraActions?: React.ReactNode;
}

export const ReportMasthead: React.FC<ReportMastheadProps> = ({
  code,
  category,
  title,
  scope,
  summaryText,
  extraActions,
}) => {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(summaryText).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <header className="pb-5 border-b border-[var(--border-hairline)] flex flex-col lg:flex-row lg:items-end justify-between gap-4 min-w-0">
      <div className="space-y-2 min-w-0">
        <div className="flex items-center flex-wrap gap-2.5 min-w-0">
          <span className="font-mono-tech text-[11px] font-semibold tracking-[0.12em] uppercase px-2 py-0.5 border border-[var(--accent-primary)] text-[var(--accent-kicker)] bg-[var(--bg-surface)] shrink-0">
            {code}
          </span>
          <span className="font-mono-tech text-[11px] font-medium tracking-[0.11em] uppercase text-[var(--text-muted)] truncate">
            {category}
          </span>
        </div>
        <h1 className="font-display text-[clamp(1.6rem,3vw,2.6rem)] font-bold leading-[1.08] text-[var(--text-primary)] text-balance break-words">
          {title}
        </h1>
        <p className="text-[14px] text-[var(--text-secondary)] max-w-3xl leading-relaxed">
          {scope}
        </p>
      </div>

      <div className="no-print flex items-center gap-2 flex-wrap shrink-0">
        {extraActions}
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 h-10 px-3.5 font-mono-tech text-[11px] font-semibold tracking-[0.1em] uppercase border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition-colors whitespace-nowrap"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-[var(--data-emerald)]" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          )}
          <span>{copied ? t('report.copied') : t('report.copyBrief')}</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 h-10 px-4 font-mono-tech text-[11px] font-bold tracking-[0.1em] uppercase bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] hover:opacity-90 transition-opacity whitespace-nowrap"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{t('report.printPdf')}</span>
        </button>
      </div>
    </header>
  );
};

/* ============================================================================
   LAYER 2 · EXECUTIVE VERDICT HERO + 3-TILE COLOR-BLOCKED BENTO KPI GRID
   Left (1.35fr): 3px solid accent left bar, orange tag, 2-line decisive summary,
                  huge subtle watermark (E4, Q0, GP7...), hairline meta strip.
   Right (1fr):   Primary tall Signal Orange tile (spans 2 rows),
                  Secondary Warm Ivory top-right, Tertiary Deep Charcoal bottom-right.
   ============================================================================ */

export interface BentoKpiSpec {
  kicker: string;
  value: string | number;
  subtext: string;
  onClick?: () => void;
}

export interface VerdictHeroProps {
  verdictTitle: string;
  verdictBody: string;
  watermark: string;
  metaItems: { label: string; value: string; copyable?: string }[];
  primaryTile: BentoKpiSpec;
  secondaryTile: BentoKpiSpec;
  tertiaryTile: BentoKpiSpec;
}

export const VerdictHero: React.FC<VerdictHeroProps> = ({
  verdictTitle,
  verdictBody,
  watermark,
  metaItems,
  primaryTile,
  secondaryTile,
  tertiaryTile,
}) => {
  const { t } = useI18n();
  const [copiedMeta, setCopiedMeta] = useState<string | null>(null);

  const copyMeta = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMeta(text);
    window.setTimeout(() => setCopiedMeta(null), 1400);
  };

  return (
    <section className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-4 items-stretch min-w-0">
      {/* Left: Executive Verdict Editorial Card with 3px accent bar & subtle watermark */}
      <SpotlightCard
        className="flex flex-col justify-between p-5 sm:p-6 min-w-0"
        style={{ borderLeft: '3px solid var(--accent-primary)' }}
      >
        {/* Subtle huge editorial watermark */}
        <span
          aria-hidden="true"
          className="pointer-events-none select-none font-display font-bold absolute -right-2 -bottom-5 text-[clamp(5.5rem,11vw,9.5rem)] leading-none tracking-tighter"
          style={{ color: 'var(--watermark-color)', zIndex: 0 }}
        >
          {watermark}
        </span>

        <div className="space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tech text-[11px] font-bold tracking-[0.12em] uppercase text-[var(--accent-kicker)]">
              {t('report.verdictTag')}
            </span>
          </div>
          <h2 className="font-display text-[clamp(1.2rem,2.1vw,1.65rem)] font-bold text-[var(--text-primary)] leading-[1.22] text-balance break-words">
            {verdictTitle}
          </h2>
          <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed max-w-2xl">
            {verdictBody}
          </p>
        </div>

        {/* Bottom Hairline Metadata Strip (stacks cleanly on mobile, zero overflow) */}
        <div className="mt-5 pt-3.5 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-y-2 gap-x-5 min-w-0">
          {metaItems.map((m) => (
            <div key={m.label} className="flex items-center gap-1.5 font-mono-tech text-[11px] min-w-0">
              <span className="text-[var(--text-muted)] uppercase tracking-[0.08em] shrink-0">{m.label}:</span>
              {m.copyable ? (
                <button
                  type="button"
                  onClick={() => copyMeta(m.copyable!)}
                  title={m.copyable}
                  className="inline-flex items-center gap-1 text-[var(--text-primary)] hover:text-[var(--accent-kicker)] truncate min-w-0"
                >
                  <span className="truncate">{m.value}</span>
                  {copiedMeta === m.copyable ? (
                    <Check className="w-3 h-3 text-[var(--data-emerald)] shrink-0" />
                  ) : (
                    <Copy className="w-3 h-3 opacity-60 shrink-0" />
                  )}
                </button>
              ) : (
                <span className="text-[var(--text-primary)] truncate">{m.value}</span>
              )}
            </div>
          ))}
        </div>
      </SpotlightCard>

      {/* Right: Signature 3-Tile Asymmetric Color-Blocked Bento KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-rows-2 gap-3 min-w-0">
        {/* Primary Tile: Tall Signal Orange (#F97316) with #08080A dark ink, spans 2 rows */}
        <button
          type="button"
          onClick={primaryTile.onClick}
          disabled={!primaryTile.onClick}
          className={`bento-tile sm:row-span-2 p-5 text-left flex flex-col justify-between gap-4 min-w-0 overflow-hidden ${
            primaryTile.onClick ? 'cursor-pointer' : 'cursor-default'
          }`}
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--accent-primary-ink)',
            border: '1px solid var(--accent-primary)',
          }}
        >
          <div className="font-mono-tech text-[11px] font-bold tracking-[0.11em] uppercase opacity-80">
            {primaryTile.kicker}
          </div>
          <div
            className="font-display font-bold leading-none tabular-nums break-words"
            style={{ fontSize: 'clamp(1.75rem, 4.2vw, 3.1rem)', overflowWrap: 'anywhere' }}
          >
            {primaryTile.value}
          </div>
          <div className="text-[12.5px] font-medium leading-snug opacity-85 pt-2 border-t border-black/15">
            {primaryTile.subtext}
          </div>
        </button>

        {/* Secondary Tile: Warm Ivory (#F4F4EF) with #08080A dark ink */}
        <button
          type="button"
          onClick={secondaryTile.onClick}
          disabled={!secondaryTile.onClick}
          className={`bento-tile p-4 text-left flex flex-col justify-between gap-2 min-w-0 overflow-hidden ${
            secondaryTile.onClick ? 'cursor-pointer' : 'cursor-default'
          }`}
          style={{
            backgroundColor: 'var(--bento-ivory-bg)',
            color: 'var(--bento-ivory-ink)',
            border: '1px solid var(--bento-ivory-bg)',
          }}
        >
          <div className="font-mono-tech text-[10.5px] font-bold tracking-[0.11em] uppercase opacity-75">
            {secondaryTile.kicker}
          </div>
          <div
            className="font-display font-bold leading-tight tabular-nums break-words"
            style={{ fontSize: 'clamp(1.25rem, 4.2vw, 2rem)', overflowWrap: 'anywhere' }}
          >
            {secondaryTile.value}
          </div>
          <div className="text-[12px] opacity-80 leading-snug">{secondaryTile.subtext}</div>
        </button>

        {/* Tertiary Tile: Deep Charcoal (#19191F) with 1px solid #3E3E4A, orange kicker, #FAFAF8 bold value */}
        <button
          type="button"
          onClick={tertiaryTile.onClick}
          disabled={!tertiaryTile.onClick}
          className={`bento-tile p-4 text-left flex flex-col justify-between gap-2 min-w-0 overflow-hidden ${
            tertiaryTile.onClick ? 'cursor-pointer' : 'cursor-default'
          }`}
          style={{
            backgroundColor: 'var(--bento-charcoal-bg)',
            color: 'var(--bento-charcoal-ink)',
            border: '1px solid var(--bento-charcoal-border)',
          }}
        >
          <div className="font-mono-tech text-[10.5px] font-bold tracking-[0.11em] uppercase text-[var(--accent-kicker)]">
            {tertiaryTile.kicker}
          </div>
          <div
            className="font-display font-bold leading-tight tabular-nums break-words"
            style={{ fontSize: 'clamp(1.15rem, 4.4vw, 1.85rem)', overflowWrap: 'anywhere' }}
          >
            {tertiaryTile.value}
          </div>
          <div className="text-[12px] text-[var(--text-secondary)] leading-snug">{tertiaryTile.subtext}</div>
        </button>
      </div>
    </section>
  );
};

/* ============================================================================
   LAYER 3 · VISUAL STORY CHARTS (ANIMATED SVG DONUT, BARS WITH 80% LINE, HEATMAP)
   ============================================================================ */

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
  note?: string;
}

export const EditorialDonutCard: React.FC<{
  title: string;
  subtitle: string;
  centerValue: string | number;
  centerLabel: string;
  slices: DonutSlice[];
}> = ({ title, subtitle, centerValue, centerLabel, slices }) => {
  const total = slices.reduce((acc, s) => acc + Math.max(0, s.value), 0) || 1;
  const radius = 56;
  const strokeWidth = 16;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <SpotlightCard className="p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="space-y-1 min-w-0">
        <h3 className="font-mono-tech text-[12px] font-bold tracking-[0.1em] uppercase text-[var(--text-primary)]">
          {title}
        </h3>
        <p className="text-[13px] text-[var(--text-secondary)] leading-snug">{subtitle}</p>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5 min-w-0">
        <div className="relative w-[148px] h-[148px] shrink-0">
          <svg viewBox="0 0 148 148" className="w-full h-full -rotate-90" role="img" aria-label={title}>
            <circle
              cx="74"
              cy="74"
              r={radius}
              fill="none"
              stroke="var(--border-hairline)"
              strokeWidth={strokeWidth}
            />
            {slices.map((slice) => {
              const frac = Math.max(0, slice.value) / total;
              const dash = frac * circumference;
              const currentOffset = offset;
              offset += dash;
              return (
                <circle
                  key={slice.label}
                  cx="74"
                  cy="74"
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-currentOffset}
                  className="transition-all duration-500"
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
            <span className="font-display text-[26px] font-bold leading-none tabular-nums text-[var(--text-primary)]">
              {centerValue}
            </span>
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)] mt-1">
              {centerLabel}
            </span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2.5 min-w-0">
          {slices.map((slice) => {
            const pct = Math.round((slice.value / total) * 100);
            return (
              <div
                key={slice.label}
                className="flex items-center justify-between gap-3 py-1.5 border-b border-[var(--border-hairline)] last:border-b-0 min-w-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 shrink-0"
                    style={{ backgroundColor: slice.color }}
                    aria-hidden="true"
                  />
                  <span className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                    {slice.label}
                  </span>
                </div>
                <div className="font-mono-tech text-[12px] tabular-nums shrink-0 text-[var(--text-primary)]">
                  <strong>{slice.value}</strong>
                  <span className="text-[var(--text-muted)] ml-1.5">({pct}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </SpotlightCard>
  );
};

export interface HorizontalBarItem {
  id: string;
  label: string;
  value: number | null;
  maxValue?: number;
  unit?: string;
  color?: string;
  sublabel?: string;
  onClick?: () => void;
}

export const EditorialHorizontalBarsCard: React.FC<{
  title: string;
  subtitle: string;
  items: HorizontalBarItem[];
  warningThresholdPct?: number;
  warningLabel?: string;
}> = ({ title, subtitle, items, warningThresholdPct, warningLabel }) => {
  return (
    <SpotlightCard className="p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div className="space-y-1 min-w-0">
          <h3 className="font-mono-tech text-[12px] font-bold tracking-[0.1em] uppercase text-[var(--text-primary)]">
            {title}
          </h3>
          <p className="text-[13px] text-[var(--text-secondary)] leading-snug">{subtitle}</p>
        </div>
        {warningThresholdPct !== undefined && (
          <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.08em] text-[var(--data-coral)] shrink-0">
            {warningLabel || `ALERT > ${warningThresholdPct}%`}
          </span>
        )}
      </div>

      <div className="space-y-3 relative min-w-0">
        {items.map((item) => {
          const max = item.maxValue ?? 100;
          const pct = item.value === null ? 0 : Math.min(100, Math.round((item.value / max) * 100));
          const isOver = warningThresholdPct !== undefined && pct >= warningThresholdPct;
          const barColor =
            item.color ||
            (isOver
              ? 'var(--data-coral)'
              : pct >= 55
                ? 'var(--accent-primary)'
                : 'var(--data-emerald)');

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              disabled={!item.onClick}
              className={`w-full text-left space-y-1 min-w-0 ${item.onClick ? 'cursor-pointer group' : 'cursor-default'}`}
            >
              <div className="flex items-center justify-between gap-2 text-[12px] min-w-0">
                <span className="font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-kicker)] truncate">
                  {item.label}
                  {item.sublabel && (
                    <span className="font-mono-tech text-[11px] text-[var(--text-muted)] ml-2">
                      {item.sublabel}
                    </span>
                  )}
                </span>
                <span className="font-mono-tech font-semibold tabular-nums text-[var(--text-primary)] shrink-0">
                  {item.value === null ? 'UNKNOWN' : `${item.value}${item.unit ?? ''}`}
                </span>
              </div>

              <div className="relative h-2.5 w-full bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden">
                {item.value === null ? (
                  <div className="h-full w-full opacity-55 bg-[repeating-linear-gradient(45deg,transparent,transparent_5px,var(--border-strong)_5px,var(--border-strong)_10px)]" />
                ) : (
                  <div
                    className="h-full transition-all duration-500"
                    style={{ width: `${Math.max(pct, item.value > 0 ? 3 : 0)}%`, backgroundColor: barColor }}
                  />
                )}
                {warningThresholdPct !== undefined && (
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 w-[2px] bg-[var(--data-coral)]"
                    style={{ left: `${warningThresholdPct}%` }}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </SpotlightCard>
  );
};

export interface VerticalBarItem {
  id: string;
  label: string;
  value: number;
  color: string;
  tooltip?: string;
  onClick?: () => void;
}

export const EditorialVerticalBarsCard: React.FC<{
  title: string;
  subtitle: string;
  items: VerticalBarItem[];
  unit?: string;
}> = ({ title, subtitle, items, unit = '' }) => {
  const maxVal = Math.max(1, ...items.map((i) => i.value));

  return (
    <SpotlightCard className="p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="space-y-1 min-w-0">
        <h3 className="font-mono-tech text-[12px] font-bold tracking-[0.1em] uppercase text-[var(--text-primary)]">
          {title}
        </h3>
        <p className="text-[13px] text-[var(--text-secondary)] leading-snug">{subtitle}</p>
      </div>

      <div className="h-[154px] flex items-end gap-1.5 sm:gap-2 pt-4 border-b border-[var(--border-hairline)] pb-1 min-w-0">
        {items.map((item) => {
          const heightPct = Math.max(8, Math.round((item.value / maxVal) * 100));
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              title={item.tooltip || `${item.label}: ${item.value}${unit}`}
              className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group min-w-0 cursor-pointer"
            >
              <span className="font-mono-tech text-[10px] tabular-nums text-[var(--text-muted)] group-hover:text-[var(--text-primary)]">
                {item.value}
              </span>
              <div className="w-full flex-1 flex items-end">
                <div
                  className="w-full transition-all duration-300 group-hover:opacity-90"
                  style={{ height: `${heightPct}%`, backgroundColor: item.color }}
                />
              </div>
              <span className="font-mono-tech text-[10.5px] font-semibold text-[var(--text-secondary)] group-hover:text-[var(--accent-kicker)] truncate w-full text-center">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </SpotlightCard>
  );
};

/* ============================================================================
   LAYER 4 · EVIDENCE LEDGER FRAME
   Uppercase title, subtitle, sharp rectangular filter buttons (active = Ivory
   #F4F4EF with #08080A text), sharp monospace search input, hairline table.
   ============================================================================ */

export interface LedgerFilterOption {
  id: string;
  label: string;
}

export const EvidenceLedgerCard: React.FC<{
  title: string;
  subtitle?: string;
  filters?: LedgerFilterOption[];
  activeFilter?: string;
  onFilterChange?: (id: string) => void;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  rightControls?: React.ReactNode;
  children: React.ReactNode;
}> = ({
  title,
  subtitle,
  filters,
  activeFilter,
  onFilterChange,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  rightControls,
  children,
}) => {
  const { t } = useI18n();
  return (
    <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] min-w-0 overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-[var(--border-hairline)] space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 min-w-0">
          <div className="space-y-1 min-w-0">
            <h3 className="font-mono-tech text-[12px] font-bold tracking-[0.11em] uppercase text-[var(--text-primary)]">
              {title}
            </h3>
            {subtitle && <p className="text-[13px] text-[var(--text-secondary)]">{subtitle}</p>}
          </div>
          {rightControls && <div className="flex items-center gap-2 flex-wrap shrink-0">{rightControls}</div>}
        </div>

        {(filters || onSearchChange) && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 min-w-0">
            {filters && onFilterChange && (
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                {filters.map((f) => {
                  const isActive = activeFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onFilterChange(f.id)}
                      className={`h-9 px-3 font-mono-tech text-[11px] font-semibold tracking-[0.08em] uppercase border transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            )}

            {onSearchChange && (
              <input
                type="text"
                value={searchValue ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder || t('report.searchLedger')}
                aria-label={searchPlaceholder || t('report.searchLedger')}
                className="h-9 px-3 font-mono-tech text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] w-full md:w-64 shrink-0"
              />
            )}
          </div>
        )}
      </div>

      <div className="min-w-0">{children}</div>
    </section>
  );
};

/* ============================================================================
   LAYER 5 · ONE NEXT ACTION FOOTER STRIP
   Full-width bar with 2px solid accent top border, orange monospace label,
   one concrete directive, and 1-2 action buttons on right.
   ============================================================================ */

export const OneNextActionStrip: React.FC<{
  directive: string;
  detail?: string;
  primaryAction: { label: string; onClick: () => void };
  secondaryAction?: { label: string; onClick: () => void };
}> = ({ directive, detail, primaryAction, secondaryAction }) => {
  const { t } = useI18n();
  return (
    <section
      className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0"
      style={{ borderTop: '2px solid var(--accent-primary)' }}
    >
      <div className="space-y-1 min-w-0">
        <div className="font-mono-tech text-[11px] font-bold tracking-[0.12em] uppercase text-[var(--accent-kicker)]">
          {t('report.oneNextAction')}
        </div>
        <div className="text-[15px] font-bold text-[var(--text-primary)] leading-snug">{directive}</div>
        {detail && <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{detail}</p>}
      </div>

      <div className="no-print flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            className="h-10 px-4 font-mono-tech text-[11px] font-semibold tracking-[0.09em] uppercase border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition-colors whitespace-nowrap"
          >
            {secondaryAction.label}
          </button>
        )}
        <button
          type="button"
          onClick={primaryAction.onClick}
          className="h-10 px-4 font-mono-tech text-[11px] font-bold tracking-[0.09em] uppercase bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] hover:opacity-90 transition-opacity whitespace-nowrap"
        >
          {primaryAction.label}
        </button>
      </div>
    </section>
  );
};

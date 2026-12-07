import React, { useCallback, useId, useMemo, useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { SfDocOnDoc, SfPrinter } from '../icons/AppleSymbols';
import {
  computeSparklineGeometry,
  getSparklineTooltipAlignment,
  type SparklinePoint,
} from './sparkline';

/**
 * Mouse-tracking spotlight container with crisp 12px HUD corner brackets
 * and zero muddy hover tint.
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
   Zero decorative eyebrow chrome. Opens directly with bold H1 + 1-line scope.
   At most ONE Signal Orange primary CTA at top; Copy & Print PDF are subtle
   thin-bordered secondary buttons.
   ============================================================================ */

export interface ReportMastheadProps {
  code?: string;
  category?: string;
  title: string;
  scope: string;
  summaryText: string;
  primaryCta?: { label: string; onClick: () => void };
  extraActions?: React.ReactNode;
  hideOnPrint?: boolean;
}

export const ReportMasthead: React.FC<ReportMastheadProps> = ({
  title,
  scope,
  summaryText,
  primaryCta,
  extraActions,
  hideOnPrint = false,
}) => {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(summaryText).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <header
      data-testid="report-masthead"
      className={`${hideOnPrint ? 'no-print ' : ''}sticky top-0 z-20 top-header-surface border-b border-[var(--border-hairline)] shadow-[0_3px_10px_-6px_rgba(0,0,0,0.38)] -mx-3.5 sm:-mx-5 xl:-mx-6 px-3.5 sm:px-5 xl:px-6 min-h-[44px] py-1.5 flex items-center min-w-0`}
    >
      <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-x-3 gap-y-1.5 w-full min-w-0">
        {/* Sleek M14-style single-row Headline + Inline subtle scope */}
        <div className="flex items-baseline gap-2.5 min-w-0 flex-1">
          <h1 className="font-display text-[15.5px] sm:text-[16.5px] font-bold leading-none tracking-[-0.015em] text-[var(--text-primary)] whitespace-nowrap shrink-0">
            {title}
          </h1>
          {scope && (
            <p
              title={scope}
              className="hidden sm:block text-[11.5px] text-[var(--text-muted)] leading-none truncate min-w-0"
            >
              · {scope}
            </p>
          )}
        </div>

        {/* Right-aligned single-row compact toolbar */}
        <div className="no-print flex items-center gap-1.5 flex-wrap md:flex-nowrap shrink-0 max-w-full justify-start md:justify-end">
          {extraActions && (
            <>
              <div className="flex items-center gap-1.5 shrink-0">{extraActions}</div>
              <span
                aria-hidden="true"
                className="hidden sm:inline-block w-px h-4 bg-[var(--border-hairline)] mx-0.5 shrink-0"
              />
            </>
          )}
          <button
            type="button"
            onClick={handleCopy}
            title={copied ? t('report.copied') : t('report.copyBrief')}
            aria-label={copied ? t('report.copied') : t('report.copyBrief')}
            className="inline-flex items-center gap-1.5 h-7 px-2 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-[background-color,border-color,color] duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[var(--data-emerald)]" />
            ) : (
              <SfDocOnDoc size={13} className="text-[var(--text-muted)]" />
            )}
            <span className="hidden xl:inline">{copied ? t('report.copied') : t('report.copyBrief')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            title={t('report.printPdf')}
            aria-label={t('report.printPdf')}
            className="inline-flex items-center gap-1.5 h-7 px-2 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-[background-color,border-color,color] duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SfPrinter size={13} className="text-[var(--text-muted)]" />
            <span className="hidden xl:inline">{t('report.printPdf')}</span>
          </button>
          {primaryCta && (
            <button
              type="button"
              onClick={primaryCta.onClick}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[var(--ui-radius-xs)] text-[11.5px] font-bold bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] hover:opacity-90 transition-opacity duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{primaryCta.label}</span>
              <ArrowRight className="w-3 h-3 shrink-0" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

/* ============================================================================
   ACTION-RESULT LOCALITY PRIMITIVES: COMPACT KPI STRIP + WORKSPACE TAB BAR
   Keeps key metrics compact (~78px) so the primary interactive workspace sits
   immediately above the fold, and attaches view/tab switchers flush to the
   workspace container they control (zero scroll gap between action & result).
   ============================================================================ */

export interface CompactKpiItem {
  id: string;
  label: string;
  value: string | number;
  sublabel: string;
  tone?: 'neutral' | 'accent' | 'ok' | 'warn' | 'alert';
  onClick?: () => void;
}

export const CompactKpiStrip: React.FC<{
  items: CompactKpiItem[];
  className?: string;
}> = ({ items, className = '' }) => {
  return (
    <section
      data-testid="compact-kpi-strip"
      className={`grid grid-cols-2 lg:grid-cols-4 gap-2.5 min-w-0 ${className}`}
    >
      {items.map((item) => {
        const isAccent = item.tone === 'accent';
        const valueColor =
          item.tone === 'accent'
            ? 'text-[var(--accent-primary-ink)]'
            : item.tone === 'alert'
              ? 'text-[var(--data-coral)]'
              : item.tone === 'warn'
                ? 'text-[var(--status-warn)]'
                : item.tone === 'ok'
                  ? 'text-[var(--data-emerald)]'
                  : 'text-[var(--text-primary)]';

        const containerClass = isAccent
          ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
          : item.tone === 'alert'
            ? 'bg-[var(--bg-surface)] border-[var(--data-coral)]/50'
            : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]';

        const content = (
          <div className="flex flex-col justify-between gap-1.5 min-w-0 h-full">
            <div
              className={`text-[12px] font-semibold truncate ${
                isAccent ? 'opacity-90' : 'text-[var(--text-muted)]'
              }`}
            >
              {item.label}
            </div>
            <div className={`font-display text-[24px] sm:text-[26px] font-bold leading-none tabular-nums truncate ${valueColor}`}>
              {item.value}
            </div>
            <div
              className={`text-[12px] truncate ${
                isAccent ? 'opacity-85' : 'text-[var(--text-secondary)]'
              }`}
            >
              {item.sublabel}
            </div>
          </div>
        );

        return item.onClick ? (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`interactive-surface overflow-hidden p-3.5 rounded-[var(--ui-radius)] border text-left cursor-pointer min-w-0 ${containerClass}`}
          >
            {content}
          </button>
        ) : (
          <div
            key={item.id}
            className={`interactive-surface overflow-hidden p-3.5 rounded-[var(--ui-radius)] border min-w-0 ${containerClass}`}
          >
            {content}
          </div>
        );
      })}
    </section>
  );
};

export interface WorkspaceTabItem {
  id: string;
  label: string;
  count?: number | string;
  icon?: React.ReactNode;
}

export const WorkspaceTabBar: React.FC<{
  tabs: WorkspaceTabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  rightSlot?: React.ReactNode;
  ariaLabel?: string;
}> = ({ tabs, activeTab, onChange, rightSlot, ariaLabel = 'Chuyển chế độ không gian làm việc' }) => {
  return (
    <div
      data-testid="workspace-tab-bar"
      className="no-print flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-t-[var(--ui-radius)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] border-b-0"
    >
      <div role="tablist" aria-label={ariaLabel} className="flex items-center gap-1 flex-wrap min-w-0">
        {tabs.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`workspace-tab-${tab.id}`}
              onClick={() => onChange(tab.id)}
              className={`h-8 px-3 rounded-[var(--ui-radius-xs)] text-[12.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] shadow-sm'
                  : 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`font-mono-tech text-[11px] tabular-nums px-1.5 py-0.2 rounded-[var(--ui-radius-xs)] ${
                    active ? 'bg-black/15 text-current' : 'bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot && <div className="flex items-center gap-2 flex-wrap shrink-0">{rightSlot}</div>}
    </div>
  );
};

/* ============================================================================
   LAYER 2 · EXECUTIVE VERDICT HERO + 3-TILE SWISS BENTO KPI GRID (95/5 RULE)
   Neutral KPI tiles use calm surface + hairline border + tabular-nums.
   Signal Orange ('accent') is reserved strictly for NEEDS_RON / Ron action.
   Alert Coral Red ('alert') is reserved strictly for P0 Fail-Closed / DEGRADED.
   ============================================================================ */

export type BentoTone = 'neutral' | 'accent' | 'alert';

export interface BentoSparklineSpec {
  points: SparklinePoint[];
  caption: string;
  ariaLabel: string;
  metricLabel?: string;
  valueUnit?: string;
  accentColor?: string;
}

export interface BentoKpiSpec {
  kicker: string;
  value: string | number;
  subtext: string;
  tone?: BentoTone;
  sparkline?: BentoSparklineSpec;
  chart?: React.ReactNode;
  onClick?: () => void;
}

export interface HeroVisualPillar {
  id: string;
  label: string;
  value: string;
  tone: 'nominal' | 'accent' | 'alert' | 'neutral';
  onClick?: () => void;
}

export interface VerdictHeroVisualConfig {
  imageSrc: string;
  imageAlt: string;
  statusLabel: string;
  statusTone: 'nominal' | 'accent' | 'alert';
  pillars?: HeroVisualPillar[];
}

export interface VerdictHeroProps {
  verdictTitle: string;
  verdictBody: string;
  watermark: string;
  metaItems: { label: string; value: string; copyable?: string; mono?: boolean; title?: string }[];
  visualMedia?: VerdictHeroVisualConfig;
  primaryTile: BentoKpiSpec;
  secondaryTile: BentoKpiSpec;
  tertiaryTile: BentoKpiSpec;
}

function getBentoToneVisuals(tone: BentoTone, isPrimary: boolean): {
  style: React.CSSProperties;
  kickerClass: string;
  valueClass: string;
  subtextClass: string;
  dividerClass: string;
} {
  if (tone === 'accent') {
    return {
      style: {
        backgroundColor: 'var(--accent-primary)',
        color: 'var(--accent-primary-ink)',
        border: '1px solid var(--accent-primary)',
      },
      kickerClass: 'opacity-85',
      valueClass: '',
      subtextClass: 'opacity-90',
      dividerClass: 'border-black/15',
    };
  }
  if (tone === 'alert') {
    return {
      style: {
        backgroundColor: 'var(--bg-surface)',
        color: 'var(--text-primary)',
        border: '1px solid var(--data-coral)',
        borderLeft: '3px solid var(--data-coral)',
      },
      kickerClass: 'text-[var(--data-coral)]',
      valueClass: 'text-[var(--data-coral)]',
      subtextClass: 'text-[var(--text-secondary)]',
      dividerClass: 'border-[var(--border-hairline)]',
    };
  }
  return {
    style: {
      backgroundColor: 'var(--bg-surface)',
      color: 'var(--text-primary)',
      border: isPrimary ? '1px solid var(--border-strong)' : '1px solid var(--border-hairline)',
    },
    kickerClass: 'text-[var(--text-muted)]',
    valueClass: 'text-[var(--text-primary)]',
    subtextClass: 'text-[var(--text-secondary)]',
    dividerClass: 'border-[var(--border-hairline)]',
  };
}

function classifyBentoValue(val: string | number): 'short-num' | 'medium-num' | 'status-text' {
  if (typeof val === 'number') return 'short-num';
  const s = val.trim();
  if (/^[0-9]{1,4}(\.[0-9]+)?%?$/.test(s)) return 'short-num';
  if (/^[0-9]{1,3}\s*\/\s*[0-9]{1,3}$/.test(s)) return s.length <= 5 ? 'short-num' : 'medium-num';
  if (/^[0-9]+(\.[0-9]+)?\s*(KB|MB|GB|B|ms|s|%)$/i.test(s)) return 'medium-num';
  return 'status-text';
}

function getBentoValueStyle(
  slot: 'primary' | 'secondary' | 'tertiary',
  val: string | number
): React.CSSProperties {
  const kind = classifyBentoValue(val);
  const strLen = String(val).trim().length;
  if (slot === 'primary') {
    if (kind === 'short-num') {
      return {
        fontSize: 'clamp(3.25rem, 5.5vw, 4.75rem)',
        lineHeight: 0.95,
        letterSpacing: '-0.04em',
      };
    }
    if (kind === 'medium-num') {
      return {
        fontSize: 'clamp(2.5rem, 4.2vw, 3.5rem)',
        lineHeight: 1.0,
        letterSpacing: '-0.03em',
      };
    }
    return {
      fontSize: strLen <= 8 ? 'clamp(1.25rem, 12cqi, 2.25rem)' : 'clamp(1rem, 8.8cqi, 1.85rem)',
      lineHeight: 1.05,
      letterSpacing: '-0.02em',
      whiteSpace: 'nowrap',
    };
  }

  if (slot === 'secondary') {
    if (kind === 'short-num') {
      return {
        fontSize: 'clamp(2.5rem, 4.2vw, 3.5rem)',
        lineHeight: 0.95,
        letterSpacing: '-0.03em',
      };
    }
    if (kind === 'medium-num') {
      return {
        fontSize: 'clamp(2rem, 3.2vw, 2.75rem)',
        lineHeight: 1.0,
        letterSpacing: '-0.025em',
      };
    }
    return {
      fontSize: strLen <= 8 ? 'clamp(1.1rem, 11.5cqi, 1.9rem)' : 'clamp(0.95rem, 8.2cqi, 1.5rem)',
      lineHeight: 1.05,
      letterSpacing: '-0.02em',
      whiteSpace: 'nowrap',
    };
  }

  // Tertiary slot
  if (kind === 'short-num') {
    return {
      fontSize: 'clamp(2.25rem, 3.5vw, 3rem)',
      lineHeight: 0.95,
      letterSpacing: '-0.03em',
    };
  }
  if (kind === 'medium-num') {
    return {
      fontSize: 'clamp(1.85rem, 2.9vw, 2.5rem)',
      lineHeight: 1.0,
      letterSpacing: '-0.025em',
    };
  }
  return {
    fontSize: strLen <= 8 ? 'clamp(1.1rem, 11.5cqi, 1.9rem)' : 'clamp(0.95rem, 8.2cqi, 1.5rem)',
    lineHeight: 1.05,
    letterSpacing: '-0.02em',
    whiteSpace: 'nowrap',
  };
}

export const MiniBentoSparkline: React.FC<{
  spec: BentoSparklineSpec;
  tone: BentoTone;
}> = ({ spec, tone }) => {
  const gradId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const viewW = 220;
  const viewH = 40;

  const geom = useMemo(
    () => computeSparklineGeometry(spec.points, viewW, viewH, 3, 5),
    [spec.points]
  );

  if (geom.coords.length < 2) return null;

  const isNegative = geom.delta < 0;
  const strokeColor =
    spec.accentColor ??
    (tone === 'accent'
      ? 'var(--accent-primary-ink)'
      : tone === 'alert'
        ? 'var(--data-coral)'
        : isNegative
          ? 'var(--data-coral)'
          : 'var(--data-emerald)');

  const tooltipDotColor = tone === 'accent' ? 'var(--accent-primary)' : strokeColor;
  const baselineStroke =
    tone === 'accent' ? 'rgba(8, 8, 10, 0.28)' : 'var(--border-hairline)';

  const activeIdx =
    hoverIdx !== null && geom.coords[hoverIdx] ? hoverIdx : geom.coords.length - 1;
  const activePoint = geom.coords[activeIdx];
  const isHovering = hoverIdx !== null;
  const hoverRatioX =
    geom.coords.length > 1 ? activeIdx / (geom.coords.length - 1) : 0.5;
  const tooltipAlign = getSparklineTooltipAlignment(hoverRatioX);

  const tooltipPositionStyle: React.CSSProperties =
    tooltipAlign === 'left'
      ? { left: 0 }
      : tooltipAlign === 'right'
        ? { right: 0 }
        : { left: `${(activePoint.x / viewW) * 100}%`, transform: 'translateX(-50%)' };

  const sign = geom.delta > 0 ? '+' : '';
  const deltaText =
    spec.valueUnit === '%'
      ? `${sign}${geom.delta}%`
      : geom.deltaPercent !== null
        ? `${sign}${geom.delta} (${sign}${geom.deltaPercent}%)`
        : `${sign}${geom.delta}`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.round(relX * (geom.coords.length - 1));
    setHoverIdx(idx);
  };

  return (
    <div
      data-testid="primary-kpi-sparkline"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoverIdx(null)}
      className="relative space-y-1.5 min-w-0 cursor-crosshair"
    >
      <div
        className={`flex items-center justify-between gap-1.5 text-[11.5px] leading-none min-w-0 ${
          isHovering ? 'invisible' : 'visible'
        }`}
      >
        <span
          title={spec.caption}
          className={`truncate ${
            tone === 'accent' ? 'opacity-90 font-semibold' : 'text-[var(--text-muted)] font-medium'
          }`}
        >
          {spec.caption}
        </span>
        <span
          className="font-mono-tech font-semibold tabular-nums shrink-0"
          style={{ color: strokeColor }}
        >
          {deltaText}
        </span>
      </div>

      <div className="relative w-full h-10">
        {/* Floating Swiss High-Contrast Hover Tooltip */}
        {isHovering && (
          <div
            role="tooltip"
            data-testid="sparkline-tooltip"
            style={tooltipPositionStyle}
            className="pointer-events-none absolute bottom-full mb-1 z-20 px-2 py-1 border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-md whitespace-nowrap"
          >
            <div className="font-mono-tech text-[11px] leading-tight text-[var(--text-muted)] tabular-nums">
              {activePoint.label}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[12.5px] font-bold leading-tight tabular-nums">
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 shrink-0"
                style={{ backgroundColor: tooltipDotColor }}
              />
              {spec.metricLabel && (
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  {spec.metricLabel}:
                </span>
              )}
              <span>
                {activePoint.value.toLocaleString('vi-VN')}
                {spec.valueUnit ? (spec.valueUnit === '%' ? '%' : ` ${spec.valueUnit}`) : ''}
              </span>
            </div>
          </div>
        )}

        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={spec.ariaLabel}
          className="w-full h-full block overflow-visible"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity={tone === 'accent' ? '0.20' : '0.24'} />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Subtle Swiss hairline baseline */}
          <line
            x1={3}
            y1={viewH - 5}
            x2={viewW - 3}
            y2={viewH - 5}
            stroke={baselineStroke}
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />

          {/* Gradient area */}
          <path d={geom.areaPath} fill={`url(#${gradId})`} />

          {/* Crisp polyline */}
          <path
            d={geom.linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth="1.75"
            strokeLinejoin="miter"
            strokeLinecap="square"
            vectorEffect="non-scaling-stroke"
          />

          {/* Vertical hairline guide on hover */}
          {isHovering && (
            <line
              x1={activePoint.x}
              y1={2}
              x2={activePoint.x}
              y2={viewH - 5}
              stroke={strokeColor}
              strokeOpacity="0.65"
              strokeWidth="1"
              strokeDasharray="2 2"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>

        {/* Sharp Swiss 5x5px square terminal / active point marker (never stretched) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${(activePoint.x / viewW) * 100}%`,
            top: `${(activePoint.y / viewH) * 100}%`,
            width: isHovering ? '7px' : '5px',
            height: isHovering ? '7px' : '5px',
            backgroundColor: strokeColor,
            outline: isHovering
              ? tone === 'accent'
                ? '1.5px solid var(--accent-primary)'
                : '1.5px solid var(--bg-canvas)'
              : 'none',
          }}
        />
      </div>
    </div>
  );
};

export const VerdictHero: React.FC<VerdictHeroProps> = ({
  verdictTitle,
  verdictBody,
  watermark,
  metaItems,
  visualMedia,
  primaryTile,
  secondaryTile,
  tertiaryTile,
}) => {
  const { t } = useI18n();
  const [copiedMeta, setCopiedMeta] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const copyMeta = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMeta(text);
    window.setTimeout(() => setCopiedMeta(null), 1400);
  };

  const pTone = getBentoToneVisuals(primaryTile.tone ?? 'neutral', true);
  const sTone = getBentoToneVisuals(secondaryTile.tone ?? 'neutral', false);
  const tTone = getBentoToneVisuals(tertiaryTile.tone ?? 'neutral', false);

  const primaryKind = classifyBentoValue(primaryTile.value);
  const tertiaryKind = classifyBentoValue(tertiaryTile.value);

  const getStatusDotColor = (tone: BentoTone | undefined) => {
    if (tone === 'alert') return 'var(--data-coral)';
    if (tone === 'accent') return 'var(--accent-primary-ink)';
    return 'var(--text-muted)';
  };

  const getVisualStatusColor = (tone: 'nominal' | 'accent' | 'alert') => {
    if (tone === 'alert') return '#fb7185';
    if (tone === 'accent') return '#fb923c';
    return '#34d399';
  };

  const getPillarValueColor = (tone: HeroVisualPillar['tone']) => {
    if (tone === 'alert') return '#fda4af';
    if (tone === 'accent') return '#fdba74';
    if (tone === 'nominal') return '#6ee7b7';
    return '#f8fafc';
  };

  return (
    <section className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-3.5 items-stretch min-w-0">
      {/* Left: Visual-First Executive Command Centerpiece OR Editorial Verdict Card */}
      {visualMedia ? (
        <div
          data-testid="executive-visual-hero"
          className="relative overflow-hidden rounded-[var(--ui-radius)] border border-[var(--border-strong)] bg-[#0b0d11] text-slate-50 flex flex-col justify-between p-5 sm:p-6 min-h-[296px] min-w-0"
        >
          {/* Full-bleed Architectural Visual Backdrop with Zero-Broken-Image Fallback */}
          {!imgFailed ? (
            <img
              src={visualMedia.imageSrc}
              alt={visualMedia.imageAlt}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-[76%_50%] opacity-90"
            />
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_82%_45%,rgba(251,146,60,0.16),transparent_52%),linear-gradient(135deg,#0c0f14_0%,#141922_55%,#0b0d11_100%)]"
            />
          )}

          {/* Measured Multi-Stop Scrims guaranteeing >= 7:1 text legibility while showcasing the right-side vault sculpture */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090b0f]/95 via-[#090b0f]/76 to-[#090b0f]/18"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090b0f]/92 via-[#090b0f]/15 to-[#090b0f]/35"
          />

          {/* Top Narrative Block */}
          <div className="relative z-10 space-y-2.5 max-w-[34rem] min-w-0">
            <div
              className="text-[12.5px] font-semibold tracking-[0.01em]"
              style={{ color: getVisualStatusColor(visualMedia.statusTone) }}
            >
              {visualMedia.statusLabel}
            </div>
            <h2 className="font-display text-[clamp(1.25rem,2.05vw,1.65rem)] font-bold text-slate-50 leading-[1.22] tracking-[-0.015em] text-balance break-words">
              {verdictTitle}
            </h2>
            <p className="text-[13.5px] text-slate-300 leading-relaxed max-w-[46ch]">
              {verdictBody}
            </p>
          </div>

          {/* Middle Interactive 4-Pillar Status Strip + Bottom Clean Metadata */}
          <div className="relative z-10 mt-6 space-y-3.5 min-w-0">
            {visualMedia.pillars && visualMedia.pillars.length > 0 && (
              <div
                data-testid="executive-hero-pillars"
                className="grid grid-cols-2 sm:grid-cols-4 gap-2 min-w-0"
              >
                {visualMedia.pillars.map((pillar) => (
                  <button
                    key={pillar.id}
                    type="button"
                    onClick={pillar.onClick}
                    disabled={!pillar.onClick}
                    className={`group rounded-[var(--ui-radius-xs)] border border-white/12 bg-[#0b0e14]/78 backdrop-blur-sm px-3 py-2.5 text-left transition-[background-color,border-color,transform] duration-150 min-h-[58px] min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80 ${
                      pillar.onClick
                        ? 'hover:bg-[#141923]/92 hover:border-white/28 cursor-pointer'
                        : 'cursor-default'
                    }`}
                  >
                    <div className="text-[11.5px] font-medium text-slate-400 group-hover:text-slate-200 truncate">
                      {pillar.label}
                    </div>
                    <div
                      className="mt-1 font-mono-tech text-[13px] font-bold tabular-nums truncate"
                      style={{ color: getPillarValueColor(pillar.tone) }}
                    >
                      {pillar.value}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Clean Unboxed Hairline Metadata Strip */}
            <div className="pt-3 border-t border-white/12 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-slate-300 min-w-0">
              {metaItems.map((m, idx) => (
                <React.Fragment key={m.label}>
                  {idx > 0 && (
                    <span aria-hidden="true" className="text-slate-500 select-none">
                      ·
                    </span>
                  )}
                  <div
                    className="inline-flex items-center gap-1.5 min-w-0 max-w-full"
                    title={m.title ?? m.copyable ?? m.value}
                  >
                    <span className="text-slate-400 shrink-0">{m.label}:</span>
                    {m.copyable ? (
                      <button
                        type="button"
                        onClick={() => copyMeta(m.copyable!)}
                        title={m.copyable}
                        className={`inline-flex items-center gap-1 text-slate-100 hover:text-amber-300 truncate min-w-0 cursor-pointer ${
                          m.mono !== false ? 'font-mono-tech text-[11.5px]' : 'tabular-nums'
                        }`}
                      >
                        <span className="truncate">{m.value}</span>
                        {copiedMeta === m.copyable ? (
                          <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                        ) : (
                          <Copy className="w-3 h-3 opacity-65 shrink-0" />
                        )}
                      </button>
                    ) : (
                      <span
                        className={`text-slate-100 truncate ${
                          m.mono ? 'font-mono-tech text-[11.5px]' : 'tabular-nums font-medium'
                        }`}
                      >
                        {m.value}
                      </span>
                    )}
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <SpotlightCard
          className="flex flex-col justify-between p-4 sm:p-5 min-w-0"
          style={{ borderLeft: '3px solid var(--border-strong)' }}
        >
          <span
            aria-hidden="true"
            className="editorial-watermark font-display font-bold -right-1 -bottom-3 text-[clamp(4.5rem,9vw,8rem)] leading-none tracking-tighter"
            style={{ color: 'var(--watermark-color)' }}
          >
            {watermark}
          </span>

          <div className="space-y-2.5 min-w-0">
            <div className="text-[13px] font-semibold text-[var(--text-muted)]">
              {t('report.verdictTag')}
            </div>
            <h2 className="font-display text-[clamp(1.15rem,1.9vw,1.5rem)] font-bold text-[var(--text-primary)] leading-[1.24] text-balance break-words">
              {verdictTitle}
            </h2>
            <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              {verdictBody}
            </p>
          </div>

          {/* Bottom Hairline Metadata Strip */}
          <div className="mt-4 pt-3 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-y-1.5 gap-x-5 min-w-0">
            {metaItems.map((m) => (
              <div
                key={m.label}
                className="flex items-center gap-1.5 text-[13px] min-w-0"
                title={m.title ?? m.copyable ?? m.value}
              >
                <span className="text-[var(--text-muted)] shrink-0">{m.label}:</span>
                {m.copyable ? (
                  <button
                    type="button"
                    onClick={() => copyMeta(m.copyable!)}
                    title={m.copyable}
                    className={`inline-flex items-center gap-1 text-[var(--text-primary)] hover:text-[var(--accent-kicker)] truncate min-w-0 cursor-pointer ${
                      m.mono !== false ? 'font-mono-tech text-[12.5px]' : 'tabular-nums'
                    }`}
                  >
                    <span className="truncate">{m.value}</span>
                    {copiedMeta === m.copyable ? (
                      <Check className="w-3.5 h-3.5 text-[var(--data-emerald)] shrink-0" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    )}
                  </button>
                ) : (
                  <span
                    className={`text-[var(--text-primary)] truncate ${
                      m.mono ? 'font-mono-tech text-[12.5px]' : 'tabular-nums font-medium'
                    }`}
                  >
                    {m.value}
                  </span>
                )}
              </div>
            ))}
          </div>
        </SpotlightCard>
      )}

      {/* Right: 3-Tile Asymmetric Swiss Bento KPI Grid (95/5 Neutral-First + Swiss Scale) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-rows-2 gap-3 min-w-0">
        {/* Primary Tile: Spans 2 rows */}
        <button
          type="button"
          onClick={primaryTile.onClick}
          disabled={!primaryTile.onClick}
          className={`bento-tile relative hover:z-20 focus-visible:z-20 sm:row-span-2 p-5 text-left flex flex-col justify-between min-w-0 overflow-visible ${
            primaryTile.onClick ? 'cursor-pointer' : 'cursor-default'
          }`}
          style={pTone.style}
        >
          <div className="space-y-2.5 min-w-0">
            <div className={`text-[13px] font-semibold leading-snug ${pTone.kickerClass}`}>
              {primaryTile.kicker}
            </div>
            <div className="flex items-center gap-2.5 min-w-0">
              {primaryKind === 'status-text' && (
                <span
                  className="w-2.5 h-2.5 shrink-0"
                  style={{ backgroundColor: getStatusDotColor(primaryTile.tone) }}
                  aria-hidden="true"
                />
              )}
              <div
                className={`font-display font-bold tabular-nums min-w-0 ${pTone.valueClass}`}
                style={getBentoValueStyle('primary', primaryTile.value)}
              >
                {primaryTile.value}
              </div>
            </div>
          </div>
          <div className="mt-auto pt-4 space-y-2.5 min-w-0">
            {primaryTile.chart ??
              (primaryTile.sparkline && (
                <MiniBentoSparkline
                  spec={primaryTile.sparkline}
                  tone={primaryTile.tone ?? 'neutral'}
                />
              ))}
            <div className={`text-[13px] font-medium leading-snug pt-2.5 border-t ${pTone.dividerClass} ${pTone.subtextClass}`}>
              {primaryTile.subtext}
            </div>
          </div>
        </button>

        {/* Secondary Tile: Top-right */}
        <button
          type="button"
          onClick={secondaryTile.onClick}
          disabled={!secondaryTile.onClick}
          className={`bento-tile p-5 text-left flex flex-col justify-between min-w-0 overflow-hidden ${
            secondaryTile.onClick ? 'cursor-pointer' : 'cursor-default'
          }`}
          style={sTone.style}
        >
          <div className={`text-[13px] font-semibold leading-snug ${sTone.kickerClass}`}>
            {secondaryTile.kicker}
          </div>
          <div className="mt-auto pt-3 space-y-2 min-w-0">
            <div
              className={`font-display font-bold tabular-nums min-w-0 ${sTone.valueClass}`}
              style={getBentoValueStyle('secondary', secondaryTile.value)}
            >
              {secondaryTile.value}
            </div>
            <div className={`text-[13px] leading-snug ${sTone.subtextClass}`}>
              {secondaryTile.subtext}
            </div>
          </div>
        </button>

        {/* Tertiary Tile: Bottom-right */}
        <button
          type="button"
          onClick={tertiaryTile.onClick}
          disabled={!tertiaryTile.onClick}
          className={`bento-tile p-5 text-left flex flex-col justify-between min-w-0 overflow-hidden ${
            tertiaryTile.onClick ? 'cursor-pointer' : 'cursor-default'
          }`}
          style={tTone.style}
        >
          <div className={`text-[13px] font-semibold leading-snug ${tTone.kickerClass}`}>
            {tertiaryTile.kicker}
          </div>
          <div className="mt-auto pt-3 space-y-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              {tertiaryKind === 'status-text' && (
                <span
                  className="w-2.5 h-2.5 shrink-0"
                  style={{ backgroundColor: getStatusDotColor(tertiaryTile.tone) }}
                  aria-hidden="true"
                />
              )}
              <div
                className={`font-display font-bold tabular-nums min-w-0 ${tTone.valueClass}`}
                style={getBentoValueStyle('tertiary', tertiaryTile.value)}
              >
                {tertiaryTile.value}
              </div>
            </div>
            <div className={`text-[13px] leading-snug ${tTone.subtextClass}`}>
              {tertiaryTile.subtext}
            </div>
          </div>
        </button>
      </div>
    </section>
  );
};

/* ============================================================================
   LAYER 3 · VISUAL STORY CHARTS (SVG DONUT, BARS WITH THRESHOLD LINE, VERTICAL)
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
  const normalized = slices.map((s) => ({
    ...s,
    safeValue: Number.isFinite(s.value) ? Math.max(0, s.value) : 0,
  }));
  const total = normalized.reduce((acc, s) => acc + s.safeValue, 0) || 1;
  const radius = 56;
  const strokeWidth = 16;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <SpotlightCard className="p-4 sm:p-5 flex flex-col gap-4 min-w-0">
      <div className="space-y-1 min-w-0">
        <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
          {title}
        </h3>
        <p className="text-[13px] text-[var(--text-secondary)] leading-snug">{subtitle}</p>
      </div>

      <div className="flex-1 flex flex-col sm:flex-row items-center gap-5 min-w-0 py-1">
        <div className="relative w-[148px] h-[148px] shrink-0 flex items-center justify-center">
          <svg
            data-testid="editorial-donut-svg"
            width="148"
            height="148"
            viewBox="0 0 148 148"
            className="w-[148px] h-[148px] block -rotate-90"
            role="img"
            aria-label={title}
          >
            <circle
              cx="74"
              cy="74"
              r={radius}
              fill="none"
              stroke="var(--border-hairline)"
              strokeWidth={strokeWidth}
            />
            {normalized.map((slice) => {
              if (slice.safeValue <= 0) return null;
              const frac = slice.safeValue / total;
              const dash = frac * circumference;
              const gap = Math.max(0, circumference - dash);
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
                  strokeLinecap="butt"
                  strokeDasharray={`${dash} ${gap}`}
                  strokeDashoffset={-currentOffset}
                  className="transition-[stroke-dashoffset,stroke-dasharray] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
            <span className="font-display text-[26px] font-bold leading-none tabular-nums text-[var(--text-primary)]">
              {centerValue}
            </span>
            <span className="text-[13px] text-[var(--text-muted)] mt-1">
              {centerLabel}
            </span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2 min-w-0">
          {normalized.map((slice) => {
            const pct = Math.round((slice.safeValue / total) * 100);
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
                <div className="text-[13px] tabular-nums shrink-0 text-[var(--text-primary)]">
                  <strong>{slice.safeValue}</strong>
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
    <SpotlightCard className="p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0">
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div className="space-y-1 min-w-0">
          <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
            {title}
          </h3>
          <p className="text-[13px] text-[var(--text-secondary)] leading-snug">{subtitle}</p>
        </div>
        {warningThresholdPct !== undefined && (
          <span className="text-[13px] font-semibold text-[var(--data-coral)] shrink-0 tabular-nums">
            {warningLabel || `Ngưỡng > ${warningThresholdPct}%`}
          </span>
        )}
      </div>

      <div className="space-y-2.5 relative min-w-0">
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
              <div className="flex items-center justify-between gap-2 text-[13px] min-w-0">
                <span className="font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-kicker)] truncate">
                  {item.label}
                  {item.sublabel && (
                    <span className="font-mono-tech text-[12px] text-[var(--text-muted)] ml-2">
                      {item.sublabel}
                    </span>
                  )}
                </span>
                <span className="font-semibold tabular-nums text-[var(--text-primary)] shrink-0">
                  {item.value === null ? 'UNKNOWN' : `${item.value}${item.unit ?? ''}`}
                </span>
              </div>

              <div className="relative h-2 w-full bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden">
                {item.value === null ? (
                  <div className="h-full w-full opacity-55 bg-[repeating-linear-gradient(45deg,transparent,transparent_5px,var(--border-strong)_5px,var(--border-strong)_10px)]" />
                ) : (
                  <div
                    className="h-full transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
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
    <SpotlightCard className="p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="space-y-1 min-w-0">
        <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
          {title}
        </h3>
        <p className="text-[13px] text-[var(--text-secondary)] leading-snug">{subtitle}</p>
      </div>

      <div className="h-[156px] flex items-end gap-1.5 sm:gap-2 pt-4 border-b border-[var(--border-hairline)] pb-1 min-w-0">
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
              <span className="text-[12.5px] tabular-nums text-[var(--text-muted)] group-hover:text-[var(--text-primary)]">
                {item.value}
              </span>
              <div className="w-full flex-1 flex items-end">
                <div
                  className="w-full transition-[height,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-90"
                  style={{ height: `${heightPct}%`, backgroundColor: item.color }}
                />
              </div>
              <span className="font-mono-tech text-[12px] font-semibold text-[var(--text-secondary)] group-hover:text-[var(--accent-kicker)] truncate w-full text-center">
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
   Sentence-case title, clean filter buttons, crisp hairline table container.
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
      <div className="p-4 sm:p-5 border-b border-[var(--border-hairline)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 min-w-0">
          <div className="space-y-1 min-w-0">
            <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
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
                      className={`h-9 px-3 text-[13px] font-medium border transition-[background-color,border-color,color] duration-150 whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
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
                className="h-9 px-3 text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] w-full md:w-64 shrink-0"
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
   High-contrast neutral primary CTA so the top Masthead CTA remains the ONLY
   Signal Orange action on the page (95/5 discipline).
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
      style={{ borderTop: '2px solid var(--border-strong)' }}
    >
      <div className="space-y-1 min-w-0">
        <div className="text-[13px] font-semibold text-[var(--text-muted)]">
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
            className="h-9 px-4 text-[13px] font-medium border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition-colors whitespace-nowrap cursor-pointer"
          >
            {secondaryAction.label}
          </button>
        )}
        <button
          type="button"
          onClick={primaryAction.onClick}
          className="h-9 px-4 text-[13px] font-semibold bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
        >
          {primaryAction.label}
        </button>
      </div>
    </section>
  );
};

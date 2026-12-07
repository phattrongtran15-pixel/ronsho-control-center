import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  computeSparklineDomain,
  computeSparklineGeometry,
  formatSparklineCaption,
  formatSparklineDelta,
  type SparklinePoint,
} from '../editorial/sparkline';
import {
  filterOperationalTimelineEvents,
  formatEventDuration,
  summarizeTimelineHealth,
  type OperationalTimelineEvent,
  type TimelineEventSeverity,
  type TimelineMarkerKind,
  type TimelineSeverityFilter,
} from '../editorial/operationalTimeline';

export type { SparklinePoint };
export type MiniSparklineTone = 'neutral' | 'accent' | 'alert';

export interface MiniSparklineProps {
  /** Ordered time-series data points rendered along the sparkline */
  data: SparklinePoint[];
  /** Short domain label displayed in the top-left header (e.g. "Approvals", "Uptime") */
  label: string;
  /** Appends the configurable fixture tag when rendering demo/fixture datasets */
  isFixture?: boolean;
  /** Configurable fixture badge text appended to `label` when `isFixture` is true */
  fixtureTag?: string;
  /** Optional concise metric name displayed inside the hover tooltip */
  metricLabel?: string;
  /** Unit appended to tooltip values (e.g. "%", "Works", "hồ sơ") */
  valueUnit?: string;
  /** Optional custom formatter for dynamic numeric values shown inside the tooltip */
  valueFormatter?: (value: number) => string;
  /** Visual contrast tone matching the enclosing Swiss Bento KPI tile */
  tone?: MiniSparklineTone;
  /** Optional explicit stroke/fill accent CSS color override */
  accentColor?: string;
  /** Constrained chart plot height in pixels (defaults to 40px for Bento KPI tiles) */
  height?: number;
  /** Accessible description for screen readers */
  ariaLabel?: string;
  /** Optional wrapper classes */
  className?: string;
}

interface CustomTooltipPayloadItem {
  value?: number;
  payload?: SparklinePoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  metricLabel?: string;
  valueUnit?: string;
  valueFormatter?: (value: number) => string;
  dotColor: string;
}

const SparklineTooltipCard: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  metricLabel,
  valueUnit,
  valueFormatter,
  dotColor,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  const rawVal = payload[0]?.value ?? point?.value;
  if (!point || typeof rawVal !== 'number') return null;

  return (
    <div
      role="tooltip"
      data-testid="sparkline-tooltip"
      className="pointer-events-none px-2 py-1 border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-md whitespace-nowrap"
    >
      <div className="font-mono-tech text-[11px] leading-tight text-[var(--text-muted)] tabular-nums">
        {point.label}
      </div>
      <div className="mt-0.5 flex items-center gap-1.5 text-[12.5px] font-bold leading-tight tabular-nums">
        <span
          aria-hidden="true"
          className="w-1.5 h-1.5 shrink-0"
          style={{ backgroundColor: dotColor }}
        />
        {metricLabel && (
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">
            {metricLabel}:
          </span>
        )}
        <span>
          {valueFormatter
            ? valueFormatter(rawVal)
            : `${rawVal.toLocaleString('vi-VN')}${valueUnit ? (valueUnit === '%' ? '%' : ` ${valueUnit}`) : ''}`}
        </span>
      </div>
    </div>
  );
};

interface ActiveSquareDotProps {
  cx?: number;
  cy?: number;
  fill: string;
  outline: string;
}

const ActiveSquareDot: React.FC<ActiveSquareDotProps> = ({ cx, cy, fill, outline }) => {
  if (typeof cx !== 'number' || typeof cy !== 'number' || Number.isNaN(cx) || Number.isNaN(cy)) {
    return null;
  }
  return (
    <rect
      x={cx - 3.5}
      y={cy - 3.5}
      width={7}
      height={7}
      fill={fill}
      stroke={outline}
      strokeWidth={1.5}
    />
  );
};

interface TerminalSquareDotProps {
  cx?: number;
  cy?: number;
  index?: number;
  total: number;
  fill: string;
}

const TerminalSquareDot: React.FC<TerminalSquareDotProps> = ({ cx, cy, index, total, fill }) => {
  if (index !== total - 1) return null;
  if (typeof cx !== 'number' || typeof cy !== 'number' || Number.isNaN(cx) || Number.isNaN(cy)) {
    return null;
  }
  return <rect x={cx - 2.5} y={cy - 2.5} width={5} height={5} fill={fill} />;
};

/**
 * Reusable Recharts-powered Swiss High-Contrast MiniSparkline sized for
 * constrained Bento KPI tiles with vertical crosshair hover, UTC+7 timestamp/value
 * tooltips, and a configurable `[Fixture]` label.
 */
export const MiniSparkline: React.FC<MiniSparklineProps> = ({
  data,
  label,
  isFixture = false,
  fixtureTag = '[Fixture]',
  metricLabel,
  valueUnit,
  valueFormatter,
  tone = 'neutral',
  accentColor,
  height = 40,
  ariaLabel,
  className = '',
}) => {
  const rawId = useId();
  const gradId = `mini-spark-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [isHovering, setIsHovering] = useState(false);

  const geom = useMemo(() => computeSparklineGeometry(data, 220, height), [data, height]);
  const [domainMin, domainMax] = useMemo(() => computeSparklineDomain(data), [data]);

  if (data.length < 2) return null;

  const isNegative = geom.delta < 0;
  const strokeColor =
    accentColor ??
    (tone === 'accent'
      ? 'var(--accent-primary-ink)'
      : tone === 'alert'
        ? 'var(--data-coral)'
        : isNegative
          ? 'var(--data-coral)'
          : 'var(--data-emerald)');

  const tooltipDotColor = tone === 'accent' ? 'var(--accent-primary)' : strokeColor;
  const activeDotOutline = tone === 'accent' ? 'var(--accent-primary)' : 'var(--bg-canvas)';
  const baselineStroke =
    tone === 'accent' ? 'rgba(8, 8, 10, 0.28)' : 'var(--border-hairline)';

  const captionText = formatSparklineCaption(label, isFixture, fixtureTag);
  const deltaText = formatSparklineDelta(geom.delta, geom.deltaPercent, valueUnit);

  return (
    <div
      data-testid="primary-kpi-sparkline"
      data-sparkline-engine="recharts"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      className={`relative space-y-1.5 min-w-0 cursor-crosshair ${className}`}
    >
      {/* Header row swaps cleanly to invisible while hovering so floating tooltip never ghosts */}
      <div
        className={`flex items-center justify-between gap-1.5 text-[11.5px] leading-none min-w-0 ${
          isHovering ? 'invisible' : 'visible'
        }`}
      >
        <span
          title={captionText}
          className={`truncate ${
            tone === 'accent' ? 'opacity-90 font-semibold' : 'text-[var(--text-muted)] font-medium'
          }`}
        >
          {captionText}
        </span>
        <span
          className="font-mono-tech font-semibold tabular-nums shrink-0"
          style={{ color: strokeColor }}
        >
          {deltaText}
        </span>
      </div>

      {/* Constrained Recharts plot area sized to fit inside Bento KPI tiles */}
      <div
        role="img"
        aria-label={ariaLabel || `${captionText} ${deltaText}`}
        className="relative w-full min-w-0 overflow-visible"
        style={{ height }}
      >
        <ResponsiveContainer width="100%" height={height} minWidth={80}>
          <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 2, left: 4 }}>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={strokeColor}
                  stopOpacity={tone === 'accent' ? 0.22 : 0.24}
                />
                <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" hide />
            <YAxis hide domain={[domainMin, domainMax]} />
            <ReferenceLine y={domainMin} stroke={baselineStroke} strokeWidth={1} />
            <Tooltip
              isAnimationActive={false}
              position={{ x: 0, y: -44 }}
              allowEscapeViewBox={{ x: false, y: true }}
              cursor={{
                stroke: strokeColor,
                strokeWidth: 1,
                strokeDasharray: '2 2',
                strokeOpacity: 0.7,
              }}
              wrapperStyle={{
                left: 0,
                right: 0,
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                zIndex: 20,
                pointerEvents: 'none',
                outline: 'none',
              }}
              content={
                <SparklineTooltipCard
                  metricLabel={metricLabel}
                  valueUnit={valueUnit}
                  valueFormatter={valueFormatter}
                  dotColor={tooltipDotColor}
                />
              }
            />
            <Area
              type="linear"
              dataKey="value"
              stroke={strokeColor}
              strokeWidth={1.75}
              fill={`url(#${gradId})`}
              isAnimationActive={false}
              dot={(dotProps: { cx?: number; cy?: number; index?: number }) => (
                <TerminalSquareDot
                  key={`dot-${dotProps.index ?? 0}`}
                  cx={dotProps.cx}
                  cy={dotProps.cy}
                  index={dotProps.index}
                  total={data.length}
                  fill={strokeColor}
                />
              )}
              activeDot={(dotProps: { cx?: number; cy?: number }) => (
                <ActiveSquareDot
                  cx={dotProps.cx}
                  cy={dotProps.cy}
                  fill={strokeColor}
                  outline={activeDotOutline}
                />
              )}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  System Operational Timeline · Scrolling Horizontal Recharts Chart         */
/* -------------------------------------------------------------------------- */

export interface OperationalTimelineChartProps {
  title: string;
  subtitle: string;
  events: OperationalTimelineEvent[];
  isFixture?: boolean;
  locale: 'vi' | 'en';
  onSelectEvent?: (event: OperationalTimelineEvent) => void;
  /** Optional Live Simulation mode controls */
  isLive?: boolean;
  canSimulateLive?: boolean;
  appendedCount?: number;
  latestThroughputRpm?: number | null;
  onToggleLive?: () => void;
  onResetLive?: () => void;
}

function getTimelineSeverityColor(severity: TimelineEventSeverity): string {
  switch (severity) {
    case 'critical':
      return 'var(--data-coral)';
    case 'warning':
      return 'var(--accent-primary)';
    case 'nominal':
      return 'var(--data-emerald)';
    default:
      return 'var(--text-muted)';
  }
}

function getTimelineMarkerColor(
  markerKind: TimelineMarkerKind,
  severity: TimelineEventSeverity
): string {
  switch (markerKind) {
    case 'anomaly_spike':
      return 'var(--data-coral)';
    case 'maintenance_trigger':
      return 'var(--data-cyan)';
    case 'gate_transition':
      return 'var(--accent-primary)';
    default:
      return getTimelineSeverityColor(severity);
  }
}

function getTimelineMarkerLabel(
  markerKind: TimelineMarkerKind,
  locale: 'vi' | 'en'
): string {
  switch (markerKind) {
    case 'anomaly_spike':
      return locale === 'vi' ? 'Đột biến bất thường' : 'Anomaly Spike';
    case 'maintenance_trigger':
      return locale === 'vi' ? 'Kích hoạt bảo trì' : 'Maintenance Trigger';
    case 'gate_transition':
      return locale === 'vi' ? 'Chuyển cổng kiểm soát' : 'Gate Transition';
    default:
      return locale === 'vi' ? 'Trạng thái hệ thống' : 'Status Event';
  }
}

/** Inline 10x10 SVG shape matching the chart marker geometry for legends, tooltips, and rail cards */
const InlineMarkerIcon: React.FC<{
  markerKind: TimelineMarkerKind;
  severity: TimelineEventSeverity;
}> = ({ markerKind, severity }) => {
  const color = getTimelineMarkerColor(markerKind, severity);
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      aria-hidden="true"
      className="shrink-0"
    >
      {markerKind === 'anomaly_spike' ? (
        <polygon points="5,1 9.5,9 0.5,9" fill={color} />
      ) : markerKind === 'maintenance_trigger' ? (
        <polygon points="5,0.5 9.5,5 5,9.5 0.5,5" fill={color} />
      ) : markerKind === 'gate_transition' ? (
        <polygon points="0.5,1 9.5,1 5,9" fill={color} />
      ) : (
        <rect x="1.5" y="1.5" width="7" height="7" fill={color} />
      )}
    </svg>
  );
};

interface TimelineTooltipPayloadItem {
  payload?: OperationalTimelineEvent;
}

const TimelineTooltipCard: React.FC<{
  active?: boolean;
  payload?: TimelineTooltipPayloadItem[];
  locale: 'vi' | 'en';
}> = ({ active, payload, locale }) => {
  if (!active || !payload || payload.length === 0) return null;
  const evt = payload[0]?.payload;
  if (!evt) return null;

  const bi = (vi: string, en: string) => (locale === 'vi' ? vi : en);
  const sevColor = getTimelineSeverityColor(evt.severity);
  const markerColor = getTimelineMarkerColor(evt.markerKind, evt.severity);
  const markerLabel = getTimelineMarkerLabel(evt.markerKind, locale);
  const sevLabel =
    evt.severity === 'critical'
      ? bi('P0 / Suy giảm', 'P0 / Critical')
      : evt.severity === 'warning'
        ? bi('Cảnh báo', 'Warning')
        : bi('Ổn định', 'Nominal');

  return (
    <div
      role="tooltip"
      data-testid="timeline-tooltip"
      className="pointer-events-none w-[312px] px-3 py-2.5 border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-xl"
    >
      {/* Top Row: Exact UTC+7 Timestamp + Event Code */}
      <div className="flex items-center justify-between gap-2 font-mono-tech text-[11px] text-[var(--text-muted)] tabular-nums">
        <span>{evt.fullTime}</span>
        <span className="font-bold text-[var(--text-primary)]">
          {evt.code}
          {evt.isSimulated ? ' · SIM' : ''}
        </span>
      </div>

      {/* Marker Type & Severity Row */}
      <div className="mt-1 flex items-center gap-1.5 text-[11.5px] font-semibold flex-wrap">
        <InlineMarkerIcon markerKind={evt.markerKind} severity={evt.severity} />
        <span style={{ color: markerColor }}>{markerLabel}</span>
        <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
        <span style={{ color: sevColor }}>{sevLabel}</span>
        <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
        <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
          {evt.category}
        </span>
      </div>

      {/* Title & Summary */}
      <div className="mt-1.5 text-[12.5px] font-bold leading-snug text-[var(--text-primary)]">
        {evt.title}
      </div>
      <div className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-secondary)] line-clamp-2">
        {evt.detail}
      </div>

      {/* Structured Operational Metadata Grid: Agent ID, Duration, Error Code, Throughput */}
      <div className="mt-2 pt-2 border-t border-[var(--border-hairline)] grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono-tech text-[11px] tabular-nums">
        <div className="min-w-0">
          <div className="text-[10px] text-[var(--text-muted)]">
            {bi('Mã tác nhân', 'Agent ID')}
          </div>
          <div
            data-testid="timeline-tooltip-agent"
            className="text-[var(--text-primary)] font-semibold truncate"
          >
            {evt.agentId}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[10px] text-[var(--text-muted)]">
            {bi('Thời lượng', 'Duration')}
          </div>
          <div
            data-testid="timeline-tooltip-duration"
            className="text-[var(--text-primary)] font-semibold"
          >
            {formatEventDuration(evt.durationMs)}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[10px] text-[var(--text-muted)]">
            {bi('Mã lỗi', 'Error Code')}
          </div>
          <div
            data-testid="timeline-tooltip-error"
            className="font-semibold truncate"
            style={{
              color: evt.errorCode ? sevColor : 'var(--data-emerald)',
            }}
          >
            {evt.errorCode ?? 'NONE (OK)'}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[10px] text-[var(--text-muted)]">
            {bi('Thông lượng', 'Throughput')}
          </div>
          <div
            data-testid="timeline-tooltip-throughput"
            className="text-[var(--data-cyan)] font-semibold"
          >
            {evt.throughputRpm} ops/m
          </div>
        </div>
      </div>
    </div>
  );
};

interface TimelineNodeDotProps {
  cx?: number;
  cy?: number;
  payload?: OperationalTimelineEvent;
  active?: boolean;
  onClick?: (evt: OperationalTimelineEvent) => void;
}

/**
 * Distinct SVG geometric node per status transition marker:
 * - anomaly_spike: Upward Triangle (▲) in coral/red
 * - maintenance_trigger: Rotated Diamond (◆) in cyan
 * - gate_transition: Inverted Triangle (▼) in amber
 * - standard: Crisp Square (■) in severity color
 */
const TimelineMarkerNode: React.FC<TimelineNodeDotProps> = ({
  cx,
  cy,
  payload,
  active = false,
  onClick,
}) => {
  if (typeof cx !== 'number' || typeof cy !== 'number' || !payload) return null;
  const color = getTimelineMarkerColor(payload.markerKind, payload.severity);
  const r = active ? 7.5 : payload.markerKind === 'standard' ? 4 : 6;
  const strokeWidth = active ? 2 : 1.5;

  const commonProps = {
    fill: color,
    stroke: 'var(--bg-canvas)',
    strokeWidth,
    className: 'cursor-pointer',
    'data-marker-kind': payload.markerKind,
    onClick: () => onClick?.(payload),
  };

  if (payload.markerKind === 'anomaly_spike') {
    const pts = `${cx},${cy - r} ${cx + r},${cy + r * 0.85} ${cx - r},${cy + r * 0.85}`;
    return <polygon points={pts} {...commonProps} />;
  }

  if (payload.markerKind === 'maintenance_trigger') {
    const pts = `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
    return <polygon points={pts} {...commonProps} />;
  }

  if (payload.markerKind === 'gate_transition') {
    const pts = `${cx - r},${cy - r * 0.85} ${cx + r},${cy - r * 0.85} ${cx},${cy + r}`;
    return <polygon points={pts} {...commonProps} />;
  }

  const size = active ? 10 : 7;
  const half = size / 2;
  return (
    <rect
      x={cx - half}
      y={cy - half}
      width={size}
      height={size}
      {...commonProps}
    />
  );
};

export const OperationalTimelineChart: React.FC<OperationalTimelineChartProps> = ({
  title,
  subtitle,
  events,
  isFixture = false,
  locale,
  onSelectEvent,
  isLive = false,
  canSimulateLive = false,
  appendedCount = 0,
  latestThroughputRpm,
  onToggleLive,
  onResetLive,
}) => {
  const bi = (vi: string, en: string) => (locale === 'vi' ? vi : en);
  const rawId = useId();
  const gradId = `op-timeline-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const isPointerHoveringRef = useRef(false);
  const prevCountRef = useRef(events.length);
  const [severityFilter, setSeverityFilter] = useState<TimelineSeverityFilter>('ALL');

  const summary = useMemo(() => summarizeTimelineHealth(events), [events]);
  const visibleEvents = useMemo(
    () => filterOperationalTimelineEvents(events, severityFilter),
    [events, severityFilter]
  );

  // Critical transition markers that receive vertical dashed callout stems on the chart
  const transitionMarkers = useMemo(
    () => visibleEvents.filter((evt) => evt.markerKind !== 'standard'),
    [visibleEvents]
  );

  // Auto-scroll smoothly to the rightmost streaming point when live simulation appends new events
  useEffect(() => {
    const grew = events.length > prevCountRef.current;
    prevCountRef.current = events.length;
    if (isLive && grew && !isPointerHoveringRef.current && scrollRef.current) {
      scrollRef.current.scrollTo({
        left: scrollRef.current.scrollWidth,
        behavior: 'smooth',
      });
    }
  }, [events.length, isLive]);

  // Spacious horizontal track so desktop 1440px smoothly scrolls across recent operational events
  const slotWidth = 136;
  const trackWidth = Math.max(1180, visibleEvents.length * slotWidth);

  const nudgeScroll = (deltaX: number) => {
    scrollRef.current?.scrollBy({ left: deltaX, behavior: 'smooth' });
  };

  const filterButtons: { id: TimelineSeverityFilter; label: string; count: number }[] = [
    { id: 'ALL', label: bi('Tất cả', 'All'), count: summary.total },
    { id: 'critical', label: bi('P0 / Lỗi', 'Critical'), count: summary.critical },
    { id: 'warning', label: bi('Cảnh báo', 'Warning'), count: summary.warning },
    { id: 'nominal', label: bi('Ổn định', 'Nominal'), count: summary.nominal },
  ];

  const displayedThroughput =
    latestThroughputRpm ?? events[events.length - 1]?.throughputRpm ?? null;

  return (
    <section
      data-testid="system-operational-timeline"
      data-live-active={isLive ? 'true' : 'false'}
      className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 min-w-0 space-y-4"
    >
      {/* Top Header + Live Simulation Controls + Severity Filters + Scroll Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 min-w-0">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="font-display text-[17px] font-bold text-[var(--text-primary)] leading-tight">
              {title}
            </h3>
            {isFixture && (
              <span className="font-mono-tech text-[11.5px] text-[var(--text-muted)]">
                [Fixture]
              </span>
            )}
            {displayedThroughput !== null && (
              <>
                <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
                <span
                  data-testid="timeline-throughput-readout"
                  className="font-mono-tech text-[12px] text-[var(--data-cyan)] tabular-nums"
                >
                  {displayedThroughput} ops/m
                </span>
              </>
            )}
          </div>
          <p className="text-[13px] text-[var(--text-secondary)] leading-snug">
            {subtitle}
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {/* Live Simulation Mode Controls */}
          {canSimulateLive && onToggleLive && (
            <div className="inline-flex items-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
              <button
                type="button"
                data-testid="timeline-live-toggle"
                onClick={onToggleLive}
                aria-pressed={isLive}
                title={
                  isLive
                    ? bi('Tạm dừng mô phỏng luồng trực tiếp', 'Pause live throughput simulation')
                    : bi('Bật mô phỏng luồng sự kiện trực tiếp', 'Start live throughput simulation')
                }
                className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-[12.5px] whitespace-nowrap shrink-0 tabular-nums transition-colors cursor-pointer ${
                  isLive
                    ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {isLive ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 bg-[var(--data-emerald)] animate-pulse"
                    />
                    <Pause className="w-3.5 h-3.5" />
                    <span>{bi('Trực tiếp', 'Live')}</span>
                    {appendedCount > 0 && (
                      <span className="font-mono-tech text-[11px] opacity-80">
                        +{appendedCount}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>{bi('Mô phỏng Live', 'Live Sim')}</span>
                    {appendedCount > 0 && (
                      <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                        +{appendedCount}
                      </span>
                    )}
                  </>
                )}
              </button>
              {appendedCount > 0 && onResetLive && (
                <button
                  type="button"
                  data-testid="timeline-live-reset"
                  onClick={onResetLive}
                  aria-label={bi('Đặt lại dữ liệu mô phỏng trực tiếp', 'Reset live simulated events')}
                  title={bi('Đặt lại về bản chụp gốc', 'Reset to baseline snapshot')}
                  className="w-8 h-8 inline-flex items-center justify-center border-l border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Interactive Severity Filter Segmented Control */}
          <div
            role="group"
            aria-label={bi('Lọc mức độ sự kiện', 'Filter event severity')}
            className="inline-flex items-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
          >
            {filterButtons.map((btn) => {
              const active = severityFilter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setSeverityFilter(btn.id)}
                  className={`h-8 px-2.5 text-[12.5px] transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                    active
                      ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {btn.label} ({btn.count})
                </button>
              );
            })}
          </div>

          {/* Horizontal Scroll Nudge Controls */}
          <div className="inline-flex items-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            <button
              type="button"
              onClick={() => nudgeScroll(-320)}
              aria-label={bi('Cuộn dòng thời gian sang trái', 'Scroll timeline left')}
              title={bi('Cuộn sang trái', 'Scroll left')}
              className="w-8 h-8 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => nudgeScroll(320)}
              aria-label={bi('Cuộn dòng thời gian sang phải', 'Scroll timeline right')}
              title={bi('Cuộn sang phải', 'Scroll right')}
              className="w-8 h-8 inline-flex items-center justify-center border-l border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrolling Horizontal Recharts Canvas + Synchronized Event Index Strip */}
      {visibleEvents.length === 0 ? (
        <div className="py-10 text-center text-[13px] text-[var(--text-muted)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          {bi('Không có sự kiện nào khớp bộ lọc đã chọn.', 'No operational events match the selected filter.')}
        </div>
      ) : (
        <div
          ref={scrollRef}
          data-testid="operational-timeline-scroll"
          onMouseEnter={() => {
            isPointerHoveringRef.current = true;
          }}
          onMouseLeave={() => {
            isPointerHoveringRef.current = false;
          }}
          className="overflow-x-auto overscroll-x-contain border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pb-1"
        >
          <div style={{ width: trackWidth }} className="min-w-full">
            {/* Recharts Horizontal Status + Throughput Trajectory with Transition Markers */}
            <div className="pt-3 pr-3" data-timeline-engine="recharts">
              <ComposedChart
                width={trackWidth}
                height={196}
                data={visibleEvents}
                margin={{ top: 20, right: 24, bottom: 6, left: 8 }}
                onClick={(state) => {
                  const rawIdx = state?.activeTooltipIndex;
                  const idx =
                    typeof rawIdx === 'number'
                      ? rawIdx
                      : typeof rawIdx === 'string'
                        ? Number(rawIdx)
                        : -1;
                  const clicked =
                    Number.isInteger(idx) && idx >= 0 ? visibleEvents[idx] : undefined;
                  if (clicked && onSelectEvent) onSelectEvent(clicked);
                }}
              >
                <defs>
                  <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--text-secondary)" stopOpacity={0.16} />
                    <stop offset="100%" stopColor="var(--text-secondary)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="var(--border-hairline)"
                  strokeDasharray="2 4"
                  vertical={true}
                  horizontal={true}
                />
                <XAxis
                  dataKey="shortTime"
                  tick={{
                    fill: 'var(--text-muted)',
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                  }}
                  axisLine={{ stroke: 'var(--border-hairline)' }}
                  tickLine={false}
                  dy={4}
                />
                <YAxis
                  yAxisId="health"
                  domain={[0, 105]}
                  ticks={[20, 60, 95]}
                  width={56}
                  tick={{
                    fill: 'var(--text-muted)',
                    fontSize: 10.5,
                    fontFamily: 'var(--font-mono)',
                  }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val: number) =>
                    val >= 90 ? 'OK' : val >= 50 ? 'WARN' : 'P0'
                  }
                />
                <YAxis
                  yAxisId="throughput"
                  orientation="right"
                  domain={[0, 220]}
                  hide
                />

                {/* Horizontal severity threshold bands */}
                <ReferenceLine
                  yAxisId="health"
                  y={80}
                  stroke="var(--data-emerald)"
                  strokeDasharray="3 3"
                  strokeOpacity={0.3}
                />
                <ReferenceLine
                  yAxisId="health"
                  y={40}
                  stroke="var(--data-coral)"
                  strokeDasharray="3 3"
                  strokeOpacity={0.4}
                />

                {/* Vertical transition marker stems for anomalies, maintenance triggers, and gates */}
                {transitionMarkers.map((evt) => {
                  const color = getTimelineMarkerColor(evt.markerKind, evt.severity);
                  const glyph =
                    evt.markerKind === 'anomaly_spike'
                      ? '▲'
                      : evt.markerKind === 'maintenance_trigger'
                        ? '◆'
                        : '▼';
                  return (
                    <ReferenceLine
                      key={`marker-line-${evt.id}`}
                      yAxisId="health"
                      x={evt.shortTime}
                      stroke={color}
                      strokeDasharray="2 3"
                      strokeOpacity={0.45}
                      label={{
                        value: glyph,
                        position: 'top',
                        fill: color,
                        fontSize: 10,
                        offset: 6,
                      }}
                    />
                  );
                })}

                <Tooltip
                  isAnimationActive={false}
                  cursor={{
                    stroke: 'var(--border-strong)',
                    strokeWidth: 1,
                    strokeDasharray: '2 2',
                  }}
                  content={<TimelineTooltipCard locale={locale} />}
                />

                {/* Subtle real-time throughput trajectory (ops/m) */}
                <Line
                  yAxisId="throughput"
                  type="monotone"
                  dataKey="throughputRpm"
                  stroke="var(--data-cyan)"
                  strokeWidth={1.25}
                  strokeOpacity={0.55}
                  strokeDasharray="3 3"
                  dot={false}
                  activeDot={false}
                  isAnimationActive={false}
                />

                {/* Primary status trajectory with distinct color-coded transition shapes */}
                <Area
                  yAxisId="health"
                  type="monotone"
                  dataKey="statusScore"
                  stroke="var(--text-secondary)"
                  strokeWidth={1.75}
                  fill={`url(#${gradId})`}
                  isAnimationActive={false}
                  dot={(props: {
                    cx?: number;
                    cy?: number;
                    index?: number;
                    payload?: OperationalTimelineEvent;
                  }) => (
                    <TimelineMarkerNode
                      key={`tl-dot-${props.payload?.id ?? props.index ?? 0}`}
                      cx={props.cx}
                      cy={props.cy}
                      payload={props.payload}
                      onClick={onSelectEvent}
                    />
                  )}
                  activeDot={(props: {
                    cx?: number;
                    cy?: number;
                    payload?: OperationalTimelineEvent;
                  }) => (
                    <TimelineMarkerNode
                      cx={props.cx}
                      cy={props.cy}
                      payload={props.payload}
                      active
                      onClick={onSelectEvent}
                    />
                  )}
                />
              </ComposedChart>
            </div>
          </div>
        </div>
      )}

      {/* Synchronized Clickable Event Rail outside wide chart scroller (zero overflow on mobile) */}
      {visibleEvents.length > 0 && (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px sm:bg-[var(--border-hairline)]">
          {visibleEvents.slice(0, 8).map((evt) => (
            <button
              key={evt.id}
              type="button"
              data-marker-kind={evt.markerKind}
              onClick={() => onSelectEvent?.(evt)}
              title={`${evt.fullTime} · ${evt.code} · ${evt.agentId} · ${formatEventDuration(evt.durationMs)} · ${evt.title}`}
              className="w-full min-w-0 bg-[var(--bg-surface)] px-3.5 py-3 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-1.5 font-mono-tech text-[11px] tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-bold text-[var(--text-primary)] min-w-0">
                  <InlineMarkerIcon
                    markerKind={evt.markerKind}
                    severity={evt.severity}
                  />
                  <span className="truncate">{evt.code}</span>
                </span>
                <span className="text-[var(--text-muted)] shrink-0">
                  {evt.shortTime}
                </span>
              </div>
              <div className="mt-1 text-[12.5px] text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] truncate">
                {evt.title}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Quiet Unboxed Shape-Coded Legend Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
        <div className="flex items-center flex-wrap gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <InlineMarkerIcon markerKind="standard" severity="nominal" />
            <span>{bi('Ổn định (OK)', 'Nominal (OK)')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <InlineMarkerIcon markerKind="maintenance_trigger" severity="nominal" />
            <span>{bi('Bảo trì / Checkpoint', 'Maintenance Trigger')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <InlineMarkerIcon markerKind="gate_transition" severity="warning" />
            <span>{bi('Chuyển cổng Q0', 'Gate Transition')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <InlineMarkerIcon markerKind="anomaly_spike" severity="critical" />
            <span>{bi('Đột biến bất thường (P0)', 'Anomaly Spike (P0)')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-3.5 border-t border-dashed border-[var(--data-cyan)]"
            />
            <span>{bi('Thông lượng (ops/m)', 'Throughput (ops/m)')}</span>
          </span>
        </div>
        <span className="text-[12px] text-[var(--text-muted)]">
          {bi(
            'Di chuột xem Agent/Duration/Error · Nhấn sự kiện để mở Chi tiết & Đối chiếu',
            'Hover for Agent/Duration/Error · Click any event to open Inspector'
          )}
        </span>
      </div>
    </section>
  );
};

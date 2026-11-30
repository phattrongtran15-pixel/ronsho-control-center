import React, { useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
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
                zIndex: 50,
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

import React from 'react';
import { Activity, Cpu, Network, Pause, Play, Server } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { SpotlightCard } from '../editorial/EditorialKit';
import { MiniSparkline } from '../ui/Charts';
import type {
  HealthLoadLevel,
  HealthMetricKey,
  HealthMetricSnapshot,
  SystemHealthTelemetryState,
} from '../editorial/systemHealthPulse';

export interface SystemHealthPulseProps {
  telemetry: SystemHealthTelemetryState;
  isLive: boolean;
  onToggleLive: () => void;
  isScanning?: boolean;
  isDemo: boolean;
  compact?: boolean;
}

const METRIC_ORDER: readonly HealthMetricKey[] = ['cpu', 'memory', 'network'];

function getLevelDotClass(level: HealthLoadLevel): string {
  switch (level) {
    case 'critical':
      return 'status-dot-critical';
    case 'elevated':
      return 'status-dot-warning';
    case 'standby':
      return 'status-dot-unknown';
    default:
      return 'status-dot-nominal';
  }
}

function getLevelLabel(level: HealthLoadLevel, locale: 'vi' | 'en'): string {
  const isVi = locale === 'vi';
  switch (level) {
    case 'critical':
      return isVi ? 'Cảnh báo cao' : 'Critical';
    case 'elevated':
      return isVi ? 'Tải tăng' : 'Elevated';
    case 'standby':
      return isVi ? 'Bảo trì chờ' : 'Standby';
    default:
      return isVi ? 'Ổn định' : 'Nominal';
  }
}

function getMetricMeta(
  key: HealthMetricKey,
  locale: 'vi' | 'en'
): {
  title: string;
  sparkCaption: string;
  metricLabel: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  const isVi = locale === 'vi';
  switch (key) {
    case 'cpu':
      return {
        title: isVi ? 'Tải CPU' : 'CPU Load',
        sparkCaption: isVi ? 'Nhịp CPU thực' : 'Live CPU',
        metricLabel: 'CPU',
        Icon: Cpu,
      };
    case 'memory':
      return {
        title: isVi ? 'Bộ nhớ RAM' : 'Memory Usage',
        sparkCaption: isVi ? 'Nhịp RAM thực' : 'Live Memory',
        metricLabel: isVi ? 'Bộ nhớ' : 'Memory',
        Icon: Server,
      };
    case 'network':
      return {
        title: isVi ? 'Băng thông Mạng' : 'Network Load',
        sparkCaption: isVi ? 'Lưu lượng thực' : 'Live Network',
        metricLabel: isVi ? 'Mạng' : 'Network',
        Icon: Network,
      };
  }
}

function formatMetricReadout(metric: HealthMetricSnapshot): string {
  if (metric.unit === 'Mbps') {
    return `${Math.round(metric.current)}`;
  }
  return `${metric.current.toFixed(1)}`;
}

function formatMetricDelta(metric: HealthMetricSnapshot): string {
  const sign = metric.delta > 0 ? '+' : '';
  if (metric.unit === 'Mbps') {
    return `${sign}${Math.round(metric.delta)} Mbps`;
  }
  return `${sign}${metric.delta.toFixed(1)}%`;
}

export const SystemHealthPulse: React.FC<SystemHealthPulseProps> = ({
  telemetry,
  isLive,
  onToggleLive,
  isScanning = false,
  isDemo,
  compact = false,
}) => {
  const { locale } = useI18n();
  const isVi = locale === 'vi';

  return (
    <section
      aria-label={isVi ? 'Nhịp Sức khỏe Hệ thống' : 'System Health Pulse'}
      data-testid="system-health-pulse"
      className="space-y-3"
    >
      {/* Swiss Hairline Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-[var(--accent-kicker)] shrink-0" />
            <h2 className="text-[11px] font-mono-tech font-bold uppercase tracking-[0.14em] text-[var(--text-primary)]">
              {isVi ? 'Nhịp Sức khỏe Hệ thống · Đo lường Thực' : 'System Health Pulse · Real-Time Telemetry'}
            </h2>
          </div>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech tabular-nums text-[var(--text-muted)]">
            <span
              className={`status-dot ${
                telemetry.maintenanceMode
                  ? 'status-dot-warning'
                  : isLive
                    ? 'status-dot-nominal'
                    : 'status-dot-unknown'
              }`}
            />
            {isScanning
              ? isVi
                ? 'Đang quét chẩn đoán'
                : 'Diagnostic scan active'
              : telemetry.maintenanceMode
                ? isVi
                  ? 'Chế độ bảo trì (Hạ tải)'
                  : 'Maintenance standby'
                : isLive
                  ? isVi
                    ? 'Luồng 1.5s'
                    : '1.5s live feed'
                  : isVi
                    ? 'Đã tạm dừng'
                    : 'Stream paused'}
            <span className="opacity-45">·</span>
            <span data-testid="health-pulse-timestamp">{telemetry.lastUpdatedLabel}</span>
            {isDemo && (
              <>
                <span className="opacity-45">·</span>
                <span>[Fixture]</span>
              </>
            )}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleLive}
          data-testid="health-pulse-toggle-live"
          aria-pressed={isLive}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-tech font-medium uppercase tracking-[0.08em] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isLive ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          {isLive ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Tiếp tục' : 'Resume'}
        </button>
      </div>

      {/* Color-Coded Telemetry Sparkline Grid (adapts to compact half-width panes) */}
      <div
        className={`grid grid-cols-1 ${
          compact ? 'xl:grid-cols-2' : 'md:grid-cols-3'
        } gap-3.5`}
      >
        {METRIC_ORDER.map((key) => {
          const metric = telemetry.metrics[key];
          const { title, sparkCaption, metricLabel, Icon } = getMetricMeta(key, locale);
          const statusLabel = getLevelLabel(metric.level, locale);

          return (
            <SpotlightCard
              key={key}
              className={`p-4 flex flex-col justify-between gap-2.5 ${
                compact && key === 'network' ? 'xl:col-span-2' : ''
              }`}
            >
              {/* Card Header: Metric Title + Explicit Status Text */}
              <div
                data-testid={`health-metric-${key}`}
                data-load-level={metric.level}
                className="flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-6 h-6 flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shrink-0"
                    style={{ color: metric.colorToken }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[11px] font-mono-tech font-semibold uppercase tracking-[0.11em] text-[var(--text-secondary)] truncate">
                    {title}
                  </span>
                </div>

                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono-tech uppercase tracking-[0.08em] text-[var(--text-secondary)] whitespace-nowrap shrink-0">
                  <span className={`status-dot ${getLevelDotClass(metric.level)}`} />
                  {statusLabel}
                </span>
              </div>

              {/* Primary Live Readout + Delta */}
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1 min-w-0">
                  <span
                    data-testid={`health-metric-${key}-value`}
                    className="font-display text-[26px] leading-none font-bold tracking-tight tabular-nums text-[var(--text-primary)]"
                  >
                    {formatMetricReadout(metric)}
                  </span>
                  <span className="text-[12px] font-mono-tech font-semibold text-[var(--text-muted)]">
                    {metric.unit}
                  </span>
                </div>

                <span className="text-[11px] font-mono-tech tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                  Δ {formatMetricDelta(metric)}
                </span>
              </div>

              {/* Color-Coded Recharts MiniSparkline */}
              <MiniSparkline
                data={metric.series}
                label={sparkCaption}
                isFixture={isDemo}
                fixtureTag="[Fixture]"
                metricLabel={metricLabel}
                valueUnit={metric.unit === 'Mbps' ? ' Mbps' : '%'}
                accentColor={metric.colorToken}
                height={44}
                ariaLabel={`${title}: ${formatMetricReadout(metric)}${metric.unit}`}
              />

              {/* Compact Hairline Spec Footer */}
              <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[10.5px] font-mono-tech tabular-nums text-[var(--text-muted)]">
                <span className="truncate">{metric.metaDetail}</span>
                <span className="whitespace-nowrap shrink-0">
                  {isVi ? 'TB' : 'AVG'} {metric.avg}
                  {metric.unit === '%' ? '%' : ''} · {isVi ? 'Đỉnh' : 'PK'} {metric.peak}
                  {metric.unit === '%' ? '%' : ''}
                </span>
              </div>
            </SpotlightCard>
          );
        })}
      </div>
    </section>
  );
};

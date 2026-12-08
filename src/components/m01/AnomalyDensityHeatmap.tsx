import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Flame, Grid3X3, Volume2, VolumeX, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useSettings } from '../../state/SettingsContext';
import type { ControlCenterSnapshot } from '../../types/controlCenter';
import { SpotlightCard } from '../editorial/EditorialKit';
import type { RuntimeLogEntry } from '../editorial/runtimeLogs';
import {
  buildAnomalyDensityHeatmap,
  type HeatmapCell,
  type HeatmapIntensity,
  type HeatmapSeverityMode,
} from '../editorial/anomalyHeatmap';
import {
  detectCriticalPeakTransition,
  extractHeatmapPeakFingerprint,
  playSubtlePeakAlertChime,
  shouldPlayAlertSound,
  type CriticalPeakAlertEvent,
  type CriticalPeakFingerprint,
} from '../editorial/anomalyAudioAlert';

export interface AnomalyDensityHeatmapProps {
  snapshot: ControlCenterSnapshot;
  liveEvents?: RuntimeLogEntry[];
  isDemo: boolean;
  onInspectRuntime: () => void;
}

interface PeakAlertNotice {
  event: CriticalPeakAlertEvent;
  audioState: 'played' | 'muted' | 'cooldown' | 'blocked';
}

function getIntensityCellStyle(
  intensity: HeatmapIntensity,
  isSelected: boolean
): React.CSSProperties {
  let backgroundColor = 'var(--bg-elevated)';
  let color = 'var(--text-muted)';

  switch (intensity) {
    case 1:
      backgroundColor = 'color-mix(in srgb, var(--data-cyan) 24%, var(--bg-surface))';
      color = 'var(--text-primary)';
      break;
    case 2:
      backgroundColor = 'color-mix(in srgb, var(--accent-primary) 38%, var(--bg-surface))';
      color = 'var(--text-primary)';
      break;
    case 3:
      backgroundColor = 'color-mix(in srgb, var(--accent-primary) 78%, var(--bg-surface))';
      color = 'var(--accent-primary-ink)';
      break;
    case 4:
      backgroundColor = 'var(--data-coral)';
      color = '#FFFFFF';
      break;
    default:
      backgroundColor = 'var(--bg-elevated)';
      color = 'var(--text-muted)';
      break;
  }

  return {
    backgroundColor,
    color,
    boxShadow: isSelected
      ? 'inset 0 0 0 2px var(--text-primary)'
      : undefined,
  };
}

export const AnomalyDensityHeatmap: React.FC<AnomalyDensityHeatmapProps> = ({
  snapshot,
  liveEvents = [],
  isDemo,
  onInspectRuntime,
}) => {
  const { locale } = useI18n();
  const { settings, openSettings } = useSettings();
  const isVi = locale === 'vi';

  const [severityMode, setSeverityMode] = useState<HeatmapSeverityMode>('ALL');
  const [selectedCellId, setSelectedCellId] = useState<string | null>(null);
  const [peakAlertNotice, setPeakAlertNotice] = useState<PeakAlertNotice | null>(null);

  const prevFingerprintRef = useRef<{
    mode: HeatmapSeverityMode;
    fp: CriticalPeakFingerprint;
  } | null>(null);
  const lastAudioPlayedRef = useRef<number | null>(null);

  const model = useMemo(
    () => buildAnomalyDensityHeatmap(snapshot, severityMode, locale, liveEvents),
    [snapshot, severityMode, locale, liveEvents]
  );

  // Detect new critical peak-load failure windows and trigger subtle Web Audio alert when enabled
  useEffect(() => {
    const nextFp = extractHeatmapPeakFingerprint(model);
    const prev = prevFingerprintRef.current;

    // On initial mount or manual severity layer switch, record baseline silently
    if (!prev || prev.mode !== severityMode) {
      prevFingerprintRef.current = { mode: severityMode, fp: nextFp };
      return;
    }

    const nowMs = Date.now();
    const detected = detectCriticalPeakTransition(prev.fp, model, nowMs);
    prevFingerprintRef.current = { mode: severityMode, fp: nextFp };

    if (!detected) return;

    setSelectedCellId(detected.cellId);

    if (!settings.anomalyAudioAlerts) {
      setPeakAlertNotice({ event: detected, audioState: 'muted' });
      return;
    }

    const allowedByCooldown = shouldPlayAlertSound({
      enabled: settings.anomalyAudioAlerts,
      lastPlayedAtMs: lastAudioPlayedRef.current,
      nowMs,
    });

    if (!allowedByCooldown) {
      setPeakAlertNotice({ event: detected, audioState: 'cooldown' });
      return;
    }

    lastAudioPlayedRef.current = nowMs;
    setPeakAlertNotice({ event: detected, audioState: 'played' });

    let cancelled = false;
    void playSubtlePeakAlertChime({
      volume: settings.anomalyAudioVolume,
      reason: detected.reason,
    }).then((res) => {
      if (cancelled || res.played) return;
      setPeakAlertNotice((curr) =>
        curr && curr.event.id === detected.id
          ? { ...curr, audioState: 'blocked' }
          : curr
      );
    });

    return () => {
      cancelled = true;
    };
  }, [model, severityMode, settings.anomalyAudioAlerts, settings.anomalyAudioVolume]);

  // Keep selected cell synced cleanly; default to the recurring peak failure cell.
  const activeCell: HeatmapCell = useMemo(() => {
    if (selectedCellId) {
      for (const row of model.rows) {
        const match = row.cells.find((c) => c.id === selectedCellId);
        if (match) return match;
      }
    }
    return model.peakCell;
  }, [model, selectedCellId]);

  useEffect(() => {
    if (!selectedCellId) {
      setSelectedCellId(model.peakCell.id);
    }
  }, [model.peakCell.id, selectedCellId]);

  const severityOptions: Array<{ id: HeatmapSeverityMode; label: string }> = [
    { id: 'ALL', label: isVi ? `Tất cả (${model.totalErrors + model.totalWarns})` : `All (${model.totalErrors + model.totalWarns})` },
    { id: 'ERROR', label: isVi ? `Lỗi P0 (${model.totalErrors})` : `Errors (${model.totalErrors})` },
    { id: 'WARN', label: isVi ? `Cảnh báo (${model.totalWarns})` : `Warnings (${model.totalWarns})` },
  ];

  return (
    <section
      aria-label={isVi ? 'Bản đồ Mật độ Bất thường' : 'Anomaly Density Heatmap'}
      data-testid="m01-anomaly-heatmap"
      className="min-w-0 max-w-full overflow-hidden"
    >
      <SpotlightCard className="p-0">
        {/* Swiss Hairline Header + Severity Layer Switcher */}
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2.5">
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Grid3X3 className="w-3.5 h-3.5 text-[var(--accent-kicker)] shrink-0" />
              <h2 className="text-[11px] font-mono-tech font-bold uppercase tracking-[0.14em] text-[var(--text-primary)]">
                {isVi
                  ? 'Bản đồ Mật độ Bất thường · Lưới Khung giờ Lỗi'
                  : 'Anomaly Density Heatmap · Time-of-Day Failure Grid'}
              </h2>
              {isDemo && (
                <span className="text-[10.5px] font-mono-tech text-[var(--text-muted)]">
                  [Fixture]
                </span>
              )}
            </div>
            <p className="text-[12px] text-[var(--text-muted)]">
              {isVi
                ? 'Phân bố tần suất lỗi & cảnh báo 7 ngày theo khung 2 giờ (UTC+7) giúp nhận diện khung giờ đỉnh lỗi.'
                : '7-day error and warning frequency overlay across 2-hour UTC+7 windows to isolate recurring peak-load failure intervals.'}
            </p>
          </div>

          <div
            data-testid="heatmap-severity-filter"
            role="group"
            aria-label={isVi ? 'Lọc lớp mức độ bản đồ nhiệt' : 'Heatmap severity layer filter'}
            className="flex items-center border border-[var(--border-hairline)] shrink-0"
          >
            {severityOptions.map((opt, idx) => {
              const active = severityMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSeverityMode(opt.id)}
                  data-testid={`heatmap-mode-${opt.id}`}
                  aria-pressed={active}
                  className={`px-2.5 py-1 text-[10.5px] font-mono-tech font-semibold uppercase tracking-[0.06em] transition-colors whitespace-nowrap cursor-pointer ${
                    idx > 0 ? 'border-l border-[var(--border-hairline)]' : ''
                  } ${
                    active
                      ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Peak Failure Window Summary Strip */}
        <div className="px-4 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono-tech tabular-nums">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)] font-semibold">
              <Flame className="w-3.5 h-3.5 text-[var(--data-coral)] shrink-0" />
              <span>{isVi ? 'Khung đỉnh tái diễn:' : 'Recurring Peak Window:'}</span>
              <span data-testid="heatmap-peak-window" className="text-[var(--data-coral)]">
                {model.peakWindowLabel}
              </span>
              <span className="text-[var(--text-muted)] font-normal">
                ({model.peakWindowTotal} {isVi ? 'bất thường' : 'events'})
              </span>
            </span>

            <span className="text-[var(--text-muted)]">
              {isVi ? 'Đỉnh điểm:' : 'Peak Cell:'}{' '}
              <strong className="text-[var(--text-primary)]">
                {model.peakCell.dayLabel} · {model.peakCell.timeRangeLabel} ({model.peakCell.activeCount})
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openSettings('general')}
              data-testid="heatmap-audio-settings-btn"
              data-audio-enabled={settings.anomalyAudioAlerts ? 'true' : 'false'}
              title={
                isVi
                  ? 'Mở Cài đặt > Tổng quát để bật/tắt cảnh báo âm thanh'
                  : 'Open Settings > General to toggle peak anomaly audio alerts'
              }
              className="inline-flex items-center gap-1.5 text-[10.5px] font-mono-tech font-medium uppercase tracking-[0.06em] text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
            >
              {settings.anomalyAudioAlerts ? (
                <Volume2 className="w-3.5 h-3.5 text-[var(--accent-kicker)] shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              )}
              <span>
                {settings.anomalyAudioAlerts
                  ? isVi
                    ? 'Âm báo: Bật'
                    : 'Audio: On'
                  : isVi
                    ? 'Âm báo: Tắt'
                    : 'Audio: Muted'}
              </span>
            </button>

            <span aria-hidden="true" className="opacity-35">|</span>

            <button
              type="button"
              onClick={() => setSelectedCellId(model.peakCell.id)}
              data-testid="heatmap-focus-peak"
              className="text-[10.5px] font-mono-tech font-semibold uppercase tracking-[0.08em] text-[var(--accent-kicker)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isVi ? 'Chọn ô đỉnh lỗi' : 'Focus Peak Window'}
            </button>
          </div>
        </div>

        {/* Non-Intrusive Critical Peak Detection Notice (shown when a new critical window spikes) */}
        {peakAlertNotice && (
          <div
            role="status"
            data-testid="heatmap-peak-alert-banner"
            data-audio-state={peakAlertNotice.audioState}
            className="px-4 py-2 border-b border-[var(--border-hairline)] bg-[var(--status-danger-bg)] flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-mono-tech tabular-nums"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0">
              <span className="font-bold uppercase tracking-[0.08em] text-[var(--status-danger)]">
                {peakAlertNotice.event.reason === 'new_peak_window'
                  ? isVi
                    ? 'Phát hiện khung đỉnh lỗi mới'
                    : 'New critical peak window'
                  : peakAlertNotice.event.reason === 'new_critical_cell'
                    ? isVi
                      ? 'Ô đỉnh lỗi mới đạt mức tới hạn'
                      : 'New critical failure cell'
                    : isVi
                      ? 'Đỉnh lỗi tiếp tục tăng áp lực'
                      : 'Critical peak-load surge'}
              </span>
              <span className="text-[var(--text-primary)] font-semibold">
                {peakAlertNotice.event.dayLabel} · {peakAlertNotice.event.windowLabel} (+{peakAlertNotice.event.delta})
              </span>
              <span aria-hidden="true" className="opacity-40">·</span>
              <span className="text-[var(--text-secondary)]">
                {peakAlertNotice.event.dominantAgent}
              </span>
              <span aria-hidden="true" className="opacity-40">·</span>
              <span className="text-[var(--text-secondary)]">
                {peakAlertNotice.audioState === 'played'
                  ? isVi
                    ? 'Đã phát âm báo nhẹ'
                    : 'Subtle chime played'
                  : peakAlertNotice.audioState === 'muted'
                    ? isVi
                      ? 'Đang tắt âm trong Cài đặt'
                      : 'Muted in Settings'
                    : peakAlertNotice.audioState === 'cooldown'
                      ? isVi
                        ? 'Giãn cách âm báo'
                        : 'Audio cooldown active'
                      : isVi
                        ? 'Âm thanh chờ tương tác'
                        : 'Audio awaiting interaction'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setPeakAlertNotice(null)}
              aria-label={isVi ? 'Đóng thông báo đỉnh lỗi' : 'Dismiss critical peak alert'}
              data-testid="heatmap-peak-alert-dismiss"
              className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 7x12 Thermal Density Matrix (horizontally scrollable on narrow mobile screens) */}
        <div className="p-3 sm:p-4 overflow-x-auto max-w-full">
          <div className="min-w-[540px] space-y-1.5">
            {/* Time-of-Day Column Header Row */}
            <div className="grid grid-cols-[44px_repeat(12,minmax(0,1fr))_46px] gap-1 items-center text-xs md:text-[11px] font-mono-tech tabular-nums text-[var(--text-muted)]">
              <span className="uppercase tracking-[0.08em]">
                {isVi ? 'Ngày' : 'Day'}
              </span>
              {model.slotShortLabels.map((slotLabel, idx) => (
                <span
                  key={slotLabel}
                  className={`text-center ${
                    idx === model.peakSlotIndex
                      ? 'text-[var(--data-coral)] font-bold'
                      : ''
                  }`}
                >
                  {slotLabel}
                </span>
              ))}
              <span className="text-right uppercase tracking-[0.08em]">
                {isVi ? 'Tổng' : 'Sum'}
              </span>
            </div>

            {/* 7 Day Rows */}
            {model.rows.map((row) => (
              <div
                key={row.dayIndex}
                className="grid grid-cols-[44px_repeat(12,minmax(0,1fr))_46px] gap-1 items-center"
              >
                <span className="text-xs md:text-[11px] font-mono-tech font-semibold text-[var(--text-secondary)]">
                  {row.dayLabel}
                </span>

                {row.cells.map((cell) => {
                  const isSelected = activeCell.id === cell.id;
                  return (
                    <button
                      key={cell.id}
                      type="button"
                      onClick={() => setSelectedCellId(cell.id)}
                      onMouseEnter={() => setSelectedCellId(cell.id)}
                      data-testid="heatmap-cell"
                      data-cell-id={cell.id}
                      data-intensity={cell.intensity}
                      aria-pressed={isSelected}
                      aria-label={`${cell.dayLabel} ${cell.timeRangeLabel}: ${cell.activeCount} (${cell.errorCount} errors, ${cell.warnCount} warnings)`}
                      style={getIntensityCellStyle(cell.intensity, isSelected)}
                      className="min-h-[36px] sm:min-h-[28px] sm:h-7 w-full border border-[var(--border-hairline)] flex items-center justify-center text-xs md:text-[11px] font-mono-tech font-semibold tabular-nums transition-transform duration-100 hover:scale-[1.04] focus-visible:z-10 cursor-pointer"
                    >
                      {cell.activeCount > 0 ? cell.activeCount : '·'}
                    </button>
                  );
                })}

                <span className="text-right text-xs md:text-[11px] font-mono-tech tabular-nums text-[var(--text-muted)]">
                  {row.rowTotal}
                </span>
              </div>
            ))}

            {/* Recurring Time-of-Day Column Totals Row */}
            <div className="pt-1.5 mt-1 border-t border-[var(--border-hairline)] grid grid-cols-[44px_repeat(12,minmax(0,1fr))_46px] gap-1 items-center text-xs md:text-[11px] font-mono-tech tabular-nums">
              <span className="text-[var(--text-muted)] uppercase tracking-[0.06em]">
                {isVi ? 'Tổng' : 'Slot'}
              </span>
              {model.slotTotals.map((total, idx) => (
                <span
                  key={idx}
                  className={`text-center ${
                    idx === model.peakSlotIndex
                      ? 'text-[var(--data-coral)] font-bold'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {total}
                </span>
              ))}
              <span className="text-right font-bold text-[var(--text-primary)]">
                {model.totalAnomalies}
              </span>
            </div>
          </div>
        </div>

        {/* Selected Cell Detail & Root Cause Inspection Bar + Legend */}
        <div
          data-testid="heatmap-inspector-bar"
          className="px-4 py-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] font-mono-tech tabular-nums">
              <span className="font-bold text-[var(--text-primary)]">
                {activeCell.dayLabel} · {activeCell.timeRangeLabel} (+07)
              </span>
              <span className="opacity-40">|</span>
              <span style={{ color: 'var(--status-danger)' }} className="font-semibold">
                {activeCell.errorCount} {isVi ? 'LỖI' : 'ERR'}
              </span>
              <span style={{ color: 'var(--status-warn)' }} className="font-semibold">
                {activeCell.warnCount} {isVi ? 'CẢNH BÁO' : 'WARN'}
              </span>
              <span className="opacity-40">|</span>
              <span className="text-[var(--text-secondary)]">
                Agent: <strong className="text-[var(--text-primary)]">{activeCell.dominantAgent}</strong>
              </span>
            </div>
            <p className="text-[12px] text-[var(--text-secondary)] leading-snug">
              {activeCell.topCause}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Compact 5-Tier Thermal Legend */}
            <div className="flex items-center gap-1 text-xs md:text-[11px] font-mono-tech text-[var(--text-muted)]">
              <span>{isVi ? 'Thấp' : 'Low'}</span>
              {([0, 1, 2, 3, 4] as HeatmapIntensity[]).map((tier) => (
                <span
                  key={tier}
                  className="w-3.5 h-3.5 border border-[var(--border-hairline)] inline-block"
                  style={getIntensityCellStyle(tier, false)}
                />
              ))}
              <span>{isVi ? 'Đỉnh' : 'Peak'}</span>
            </div>

            <button
              type="button"
              onClick={onInspectRuntime}
              className="inline-flex items-center gap-1 text-[11px] font-mono-tech font-semibold uppercase tracking-[0.08em] text-[var(--accent-kicker)] hover:underline whitespace-nowrap cursor-pointer"
            >
              <span>{isVi ? 'Kiểm tra M06' : 'Inspect M06'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </SpotlightCard>
    </section>
  );
};

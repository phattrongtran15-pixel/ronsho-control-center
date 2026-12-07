import type { ControlCenterSnapshot } from '../../types/controlCenter';
import type { RuntimeLogEntry } from './runtimeLogs';

export type HeatmapSeverityMode = 'ALL' | 'ERROR' | 'WARN';
export type HeatmapIntensity = 0 | 1 | 2 | 3 | 4;

export interface HeatmapCell {
  id: string;
  dayIndex: number;
  dayLabel: string;
  slotIndex: number;
  slotShortLabel: string;
  timeRangeLabel: string;
  errorCount: number;
  warnCount: number;
  activeCount: number;
  intensity: HeatmapIntensity;
  dominantAgent: string;
  topCause: string;
}

export interface HeatmapRow {
  dayIndex: number;
  dayLabel: string;
  rowTotal: number;
  cells: HeatmapCell[];
}

export interface AnomalyHeatmapModel {
  rows: HeatmapRow[];
  slotShortLabels: string[];
  slotTotals: number[];
  totalAnomalies: number;
  totalErrors: number;
  totalWarns: number;
  peakCell: HeatmapCell;
  peakSlotIndex: number;
  peakWindowLabel: string;
  peakWindowTotal: number;
  maxCellCount: number;
}

const DAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const DAYS_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export const HEATMAP_SLOT_COUNT = 12; // 12 × 2-hour windows across 24h UTC+7
export const HEATMAP_DAY_COUNT = 7;

const pad2 = (n: number) => String(n).padStart(2, '0');

function buildSlotLabels(): { short: string[]; ranges: string[] } {
  const short: string[] = [];
  const ranges: string[] = [];
  for (let i = 0; i < HEATMAP_SLOT_COUNT; i += 1) {
    const startH = i * 2;
    const endH = (startH + 2) % 24;
    short.push(`${pad2(startH)}h`);
    ranges.push(`${pad2(startH)}:00–${pad2(endH)}:00`);
  }
  return { short, ranges };
}

/**
 * Classifies an anomaly count into a 0..4 thermal density intensity tier
 * relative to the active grid maximum.
 */
export function classifyHeatmapIntensity(count: number, maxCount: number): HeatmapIntensity {
  if (count <= 0 || maxCount <= 0) return 0;
  const ratio = count / maxCount;
  if (ratio >= 0.8) return 4;
  if (ratio >= 0.55) return 3;
  if (ratio >= 0.3) return 2;
  return 1;
}

/**
 * Deterministic recurring failure profile across 7 days × 12 two-hour UTC+7 windows.
 * Peaks naturally during mid-shift verification bursts (10:00–12:00, 14:00–16:00)
 * and the late-day audit/cutoff window (18:00–20:00) where Pulse :8001 & P0 gaps cluster.
 */
const HISTORICAL_ERROR_WEIGHTS: readonly (readonly number[])[] = [
  // 00 02 04 06 08 10 12 14 16 18 20 22
  [0, 0, 0, 1, 1, 2, 1, 2, 1, 3, 1, 0], // Mon
  [0, 0, 1, 0, 1, 3, 1, 2, 2, 4, 2, 0], // Tue
  [0, 1, 0, 0, 2, 3, 2, 3, 2, 4, 1, 1], // Wed
  [0, 0, 0, 1, 1, 2, 1, 3, 3, 5, 2, 1], // Thu
  [1, 0, 0, 1, 2, 4, 2, 4, 3, 5, 2, 1], // Fri
  [0, 0, 0, 0, 1, 2, 1, 2, 3, 6, 3, 1], // Sat (Audit snapshot day: 2026-11-28 19:31–19:34 +07)
  [0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 1, 0], // Sun
];

const HISTORICAL_WARN_WEIGHTS: readonly (readonly number[])[] = [
  [0, 0, 1, 1, 2, 2, 1, 2, 2, 2, 1, 0], // Mon
  [0, 1, 0, 1, 2, 3, 2, 3, 2, 3, 1, 1], // Tue
  [1, 0, 0, 1, 2, 3, 2, 3, 3, 3, 2, 0], // Wed
  [0, 0, 1, 1, 2, 2, 2, 4, 3, 4, 2, 1], // Thu
  [0, 1, 0, 1, 3, 3, 2, 4, 4, 4, 2, 1], // Fri
  [0, 0, 0, 1, 1, 2, 2, 3, 4, 5, 2, 1], // Sat
  [0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 1, 0], // Sun
];

function resolveCellCause(
  dayIndex: number,
  slotIndex: number,
  errors: number,
  warns: number,
  locale: 'vi' | 'en',
  p0GapCount: number,
  driftCount: number
): { dominantAgent: string; topCause: string } {
  const isVi = locale === 'vi';
  if (errors === 0 && warns === 0) {
    return {
      dominantAgent: 'SYSTEM-IDLE',
      topCause: isVi
        ? 'Không ghi nhận bất thường trong khung giờ này'
        : 'No anomalies recorded in this window',
    };
  }

  // Peak evening audit/cutoff cluster (18:00–20:00)
  if (slotIndex === 9) {
    return {
      dominantAgent: 'SVC-PORT-8001',
      topCause: isVi
        ? `Pulse :8001 DEGRADED & ${p0GapCount} lỗ hổng P0 Fail-Closed tái diễn giờ cao điểm`
        : `Pulse :8001 DEGRADED & ${p0GapCount} Fail-Closed P0 gaps recurring at peak load`,
    };
  }

  // Afternoon verification & lock contention (14:00–18:00)
  if (slotIndex === 7 || slotIndex === 8) {
    return {
      dominantAgent: 'B06-LOCK-GUARD',
      topCause: isVi
        ? `Áp lực hàng đợi GP-07 & đối soát ${driftCount} khối lệch SHA-256`
        : `GP-07 verifier backlog pressure & ${driftCount} Core Block SHA-256 drift alerts`,
    };
  }

  // Morning shift ramp-up (08:00–12:00)
  if (slotIndex === 4 || slotIndex === 5) {
    return {
      dominantAgent: 'ACTOR-CLAUDE-OPUS',
      topCause: isVi
        ? 'Đột biến truy vấn cổng Skill Gateway :8788 (HTTP 404) khi mở ca'
        : 'Morning shift spike on Skill Gateway :8788 (HTTP 404) health probes',
    };
  }

  // Late evening handover (20:00–22:00)
  if (slotIndex === 10) {
    return {
      dominantAgent: 'ACTOR-GEMINI-PRO',
      topCause: isVi
        ? 'Cảnh báo ngưỡng ngữ cảnh phiên AI & chuyển giao bàn giao ca'
        : 'AI fleet context threshold warnings during shift handover window',
    };
  }

  // Off-peak maintenance / background checkpoints
  return {
    dominantAgent: dayIndex % 2 === 0 ? 'SVC-PORT-8814' : 'RUNTIME-DAEMON',
    topCause: isVi
      ? 'Cảnh báo định kỳ khi đồng bộ bản chụp & kiểm tra cổng nền'
      : 'Periodic background probe warning during off-peak snapshot sync',
  };
}

/**
 * Generates a 7×12 time-of-day anomaly density heatmap grounded in the active
 * ControlCenterSnapshot and any live operational events from the current session.
 */
export function buildAnomalyDensityHeatmap(
  snapshot: ControlCenterSnapshot,
  severityMode: HeatmapSeverityMode = 'ALL',
  locale: 'vi' | 'en' = 'en',
  liveEvents: RuntimeLogEntry[] = []
): AnomalyHeatmapModel {
  const days = locale === 'vi' ? DAYS_VI : DAYS_EN;
  const { short: slotShortLabels, ranges: slotRanges } = buildSlotLabels();

  const p0GapCount = snapshot.gaps.filter((g) => g.severity === 'P0').length;
  const driftCount = snapshot.blocks.filter((b) => b.comparison === 'DRIFT').length;
  const degradedCount = snapshot.services.filter(
    (s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404'
  ).length;

  // Scale factors tie historical frequency density directly to real snapshot health pressure.
  const errorScale = Math.max(0.6, Math.min(1.4, (p0GapCount + degradedCount + driftCount) / 10));
  const warnScale = Math.max(0.6, Math.min(1.35, (snapshot.incidents.length + snapshot.conflictLogs.length + 4) / 10));

  // Bucket any live session ERROR/WARN events into their Vietnam UTC+7 day & 2-hour slot.
  const liveBoostErrors = new Map<string, number>();
  const liveBoostWarns = new Map<string, number>();
  for (const ev of liveEvents) {
    if (ev.level !== 'ERROR' && ev.level !== 'WARN') continue;
    const ms = Date.parse(ev.timestamp);
    if (Number.isNaN(ms)) continue;
    const vn = new Date(ms + 7 * 3600 * 1000);
    const jsDay = vn.getUTCDay(); // 0=Sun..6=Sat
    const monFirstDay = jsDay === 0 ? 6 : jsDay - 1;
    const slot = Math.floor(vn.getUTCHours() / 2);
    const key = `${monFirstDay}-${slot}`;
    if (ev.level === 'ERROR') {
      liveBoostErrors.set(key, (liveBoostErrors.get(key) ?? 0) + 1);
    } else {
      liveBoostWarns.set(key, (liveBoostWarns.get(key) ?? 0) + 1);
    }
  }

  // First pass: build raw counts to determine true max for normalization.
  const rawGrid: Array<
    Array<{ errorCount: number; warnCount: number; activeCount: number }>
  > = [];
  let maxCellCount = 0;

  for (let d = 0; d < HEATMAP_DAY_COUNT; d += 1) {
    const rowRaw: Array<{ errorCount: number; warnCount: number; activeCount: number }> = [];
    for (let s = 0; s < HEATMAP_SLOT_COUNT; s += 1) {
      const key = `${d}-${s}`;
      const baseErr = Math.round(HISTORICAL_ERROR_WEIGHTS[d][s] * errorScale);
      const baseWarn = Math.round(HISTORICAL_WARN_WEIGHTS[d][s] * warnScale);
      const errorCount = baseErr + (liveBoostErrors.get(key) ?? 0);
      const warnCount = baseWarn + (liveBoostWarns.get(key) ?? 0);

      const activeCount =
        severityMode === 'ERROR'
          ? errorCount
          : severityMode === 'WARN'
            ? warnCount
            : errorCount + warnCount;

      if (activeCount > maxCellCount) maxCellCount = activeCount;
      rowRaw.push({ errorCount, warnCount, activeCount });
    }
    rawGrid.push(rowRaw);
  }

  // Second pass: assemble structured rows, column totals, and peak-window insights.
  const rows: HeatmapRow[] = [];
  const slotTotals = new Array<number>(HEATMAP_SLOT_COUNT).fill(0);
  let totalAnomalies = 0;
  let totalErrors = 0;
  let totalWarns = 0;
  let peakCell: HeatmapCell | null = null;

  for (let d = 0; d < HEATMAP_DAY_COUNT; d += 1) {
    const cells: HeatmapCell[] = [];
    let rowTotal = 0;

    for (let s = 0; s < HEATMAP_SLOT_COUNT; s += 1) {
      const { errorCount, warnCount, activeCount } = rawGrid[d][s];
      const intensity = classifyHeatmapIntensity(activeCount, maxCellCount);
      const { dominantAgent, topCause } = resolveCellCause(
        d,
        s,
        errorCount,
        warnCount,
        locale,
        p0GapCount,
        driftCount
      );

      const cell: HeatmapCell = {
        id: `d${d}-s${s}`,
        dayIndex: d,
        dayLabel: days[d],
        slotIndex: s,
        slotShortLabel: slotShortLabels[s],
        timeRangeLabel: slotRanges[s],
        errorCount,
        warnCount,
        activeCount,
        intensity,
        dominantAgent,
        topCause,
      };

      cells.push(cell);
      rowTotal += activeCount;
      slotTotals[s] += activeCount;
      totalAnomalies += activeCount;
      totalErrors += errorCount;
      totalWarns += warnCount;

      if (!peakCell || cell.activeCount > peakCell.activeCount) {
        peakCell = cell;
      }
    }

    rows.push({
      dayIndex: d,
      dayLabel: days[d],
      rowTotal,
      cells,
    });
  }

  let peakSlotIndex = 0;
  let peakWindowTotal = -1;
  for (let s = 0; s < HEATMAP_SLOT_COUNT; s += 1) {
    if (slotTotals[s] > peakWindowTotal) {
      peakWindowTotal = slotTotals[s];
      peakSlotIndex = s;
    }
  }

  return {
    rows,
    slotShortLabels,
    slotTotals,
    totalAnomalies,
    totalErrors,
    totalWarns,
    peakCell: peakCell!,
    peakSlotIndex,
    peakWindowLabel: `${slotRanges[peakSlotIndex]} (+07)`,
    peakWindowTotal: Math.max(0, peakWindowTotal),
    maxCellCount,
  };
}

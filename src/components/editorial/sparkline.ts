export interface SparklinePoint {
  label: string;
  value: number;
}

export interface SparklineCoord {
  x: number;
  y: number;
  label: string;
  value: number;
}

export interface SparklineGeometry {
  coords: SparklineCoord[];
  linePath: string;
  areaPath: string;
  min: number;
  max: number;
  start: number;
  end: number;
  delta: number;
  deltaPercent: number | null;
}

export type SparklineTooltipAlign = 'left' | 'center' | 'right';

// Deterministic 24-hour hourly profiles (relative offsets culminating at 0 on hour 23)
// Each profile models a distinct, semantically realistic 24h operational curve.
const HOURLY_STEP_PROFILE = [
  -12, -12, -11, -11, -10, -10,
  -9, -8, -8, -7, -6, -6,
  -5, -5, -4, -3, -4, -3,
  -2, -2, -1, -1, 0, 0,
];

export type SparklineProfileId =
  | 'work_throughput'
  | 'ron_approval_queue'
  | 'work_velocity'
  | 'ai_fleet_active'
  | 'fleet_uptime_pct'
  | 'safety_events'
  | 'runtime_uptime_pct'
  | 'verifier_queue'
  | 'core_blocks_files'
  | 'skill_cards_inventory'
  | 'workflow_contracts'
  | 'report_readiness';

const MODULE_PROFILES: Record<SparklineProfileId, readonly number[]> = {
  // M01: steady cumulative work growth
  work_throughput: HOURLY_STEP_PROFILE,
  // M02: Ron T4 approval inbox climbing across shift escalation
  ron_approval_queue: [
    -4, -4, -4, -3, -3, -3,
    -3, -2, -2, -3, -2, -2,
    -1, -2, -1, -1, -1, 0,
    -1, 0, -1, 0, 0, 0,
  ],
  // M03: Work completion velocity curve with mid-shift sprint bursts
  work_velocity: [
    -16, -15, -15, -14, -13, -12,
    -12, -10, -9, -9, -8, -7,
    -7, -6, -5, -4, -4, -3,
    -3, -2, -1, -1, 0, 0,
  ],
  // M04: Active AI fleet sessions fluctuating across shifts
  ai_fleet_active: [
    -3, -3, -2, -2, -3, -2,
    -1, -1, 0, -1, -1, 0,
    -2, -1, -1, 0, -1, 0,
    0, -1, 0, 0, 0, 0,
  ],
  // M04: AI fleet availability / uptime % across multi-surface sessions
  fleet_uptime_pct: [
    6, 6, 8, 8, 6, 8,
    11, 11, 8, 6, 6, 8,
    4, 6, 4, 2, 4, 2,
    0, 2, 0, 0, 0, 0,
  ],
  // M05: Safety & policy conflict alerts spiking on GAP01/drift probes
  safety_events: [
    -3, -3, -3, -2, -2, -2,
    -2, -1, -2, -1, -1, -1,
    0, -1, -1, 0, -1, 0,
    0, 0, -1, 0, 0, 0,
  ],
  // M06: Service port availability / uptime % dipping during Pulse DEGRADED
  runtime_uptime_pct: [
    10, 10, 10, 10, 10, 10,
    10, 10, 10, 5, 10, 10,
    10, 5, 0, 5, 0, 0,
    0, 0, 0, 0, 0, 0,
  ],
  // M07: GP-07 verifier backlog accumulating awaiting cross-family runs
  verifier_queue: [
    -9, -9, -8, -8, -7, -7,
    -6, -6, -5, -6, -5, -4,
    -4, -3, -4, -3, -2, -2,
    -2, -1, -1, -1, 0, 0,
  ],
  // M08: Tracked Python files across 10 Core Blocks during freeze audit
  core_blocks_files: [
    -6, -6, -6, -5, -5, -5,
    -4, -4, -4, -4, -3, -3,
    -3, -2, -2, -2, -2, -1,
    -1, -1, 0, 0, 0, 0,
  ],
  // M09: Physical Skill Cards indexed & checksum-verified
  skill_cards_inventory: [
    -14, -14, -13, -12, -12, -11,
    -10, -10, -9, -8, -8, -7,
    -6, -6, -5, -5, -4, -3,
    -3, -2, -1, -1, 0, 0,
  ],
  // M10: Operational Workflow contracts compiled into catalog
  workflow_contracts: [
    -6, -6, -6, -5, -5, -5,
    -4, -4, -4, -3, -3, -3,
    -2, -2, -2, -2, -1, -1,
    -1, -1, 0, 0, 0, 0,
  ],
  // M11: Report studio modes & provenance exports validated
  report_readiness: [
    -3, -3, -3, -3, -2, -2,
    -2, -2, -2, -2, -1, -1,
    -1, -1, -1, -1, 0, 0,
    0, 0, 0, 0, 0, 0,
  ],
};

const pad2 = (n: number) => String(n).padStart(2, '0');

function parseCaptureMs(captureAtRaw?: string | null): number | null {
  if (!captureAtRaw) return null;
  const isoMatch = captureAtRaw.match(
    /(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2}))/
  );
  if (!isoMatch) return null;
  const ms = Date.parse(isoMatch[1]);
  return Number.isNaN(ms) ? null : ms;
}

function buildVietnamHourlyLabels(captureAtRaw?: string | null): string[] {
  const endUtcMs = parseCaptureMs(captureAtRaw);
  return Array.from({ length: 24 }, (_, idx) => {
    const hoursBack = 23 - idx;
    if (endUtcMs !== null) {
      const vnDate = new Date(endUtcMs - hoursBack * 3600 * 1000 + 7 * 3600 * 1000);
      const dd = pad2(vnDate.getUTCDate());
      const mm = pad2(vnDate.getUTCMonth() + 1);
      const hh = pad2(vnDate.getUTCHours());
      const min = pad2(vnDate.getUTCMinutes());
      return `${dd}/${mm} · ${hh}:${min} (+07)`;
    }
    const fallbackHour = ((19 - hoursBack) % 24 + 24) % 24;
    return `${pad2(fallbackHour)}:00 (+07)`;
  });
}

/**
 * Builds a deterministic 24-hour trend series for any Control Center module KPI
 * ending at `currentValue`, with exact Vietnam UTC+7 timestamps ("DD/MM · HH:mm (+07)").
 */
export function buildModuleSparkline24h(
  profile: SparklineProfileId,
  currentValue: number,
  captureAtRaw?: string | null,
  options?: { minVal?: number; maxVal?: number }
): SparklinePoint[] {
  if (!Number.isFinite(currentValue) || currentValue < 0) {
    return [];
  }

  const offsets = MODULE_PROFILES[profile];
  const labels = buildVietnamHourlyLabels(captureAtRaw);
  const minVal = options?.minVal ?? 0;
  const maxVal = options?.maxVal ?? Number.POSITIVE_INFINITY;

  // Keep proportional delta scaling for small numeric totals without flattening the series.
  const maxAbsOffset = Math.max(1, ...offsets.map((o) => Math.abs(o)));
  const scale =
    profile === 'runtime_uptime_pct' || profile === 'fleet_uptime_pct'
      ? 1
      : currentValue > 0 && currentValue < maxAbsOffset * 1.4
        ? Math.max(0.35, currentValue / (maxAbsOffset * 1.8))
        : 1;

  return offsets.map((offset, idx) => {
    const rawVal =
      idx === 23
        ? currentValue
        : Math.round(currentValue + offset * scale);
    const clamped = Math.max(minVal, Math.min(maxVal, rawVal));
    return {
      label: labels[idx],
      value: clamped,
    };
  });
}

/**
 * Builds a deterministic 24-hour hourly work count trend ending at `currentTotal`
 * with exact Vietnam UTC+7 timestamps ("DD/MM · HH:mm (+07)") anchored to `captureAtRaw`.
 */
export function buildWorkTrend24h(
  currentTotal: number,
  captureAtRaw?: string | null
): SparklinePoint[] {
  if (!Number.isFinite(currentTotal) || currentTotal <= 0) {
    return [];
  }
  return buildModuleSparkline24h('work_throughput', currentTotal, captureAtRaw);
}

/**
 * Determines horizontal anchor alignment for a sparkline tooltip so it never clips
 * against the left or right boundary of a compact KPI tile.
 */
export function getSparklineTooltipAlignment(ratioX: number): SparklineTooltipAlign {
  if (ratioX <= 0.28) return 'left';
  if (ratioX >= 0.72) return 'right';
  return 'center';
}

/**
 * Computes normalized SVG geometry and summary delta metrics for a sparkline series.
 * Safe against empty, single-point, or completely flat series (no NaN coordinates).
 */
export function computeSparklineGeometry(
  points: SparklinePoint[],
  width: number,
  height: number,
  paddingX = 2,
  paddingY = 4
): SparklineGeometry {
  if (points.length === 0 || width <= 0 || height <= 0) {
    return {
      coords: [],
      linePath: '',
      areaPath: '',
      min: 0,
      max: 0,
      start: 0,
      end: 0,
      delta: 0,
      deltaPercent: null,
    };
  }

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;

  const innerW = Math.max(1, width - paddingX * 2);
  const innerH = Math.max(1, height - paddingY * 2);
  const baselineY = height - paddingY;

  const coords: SparklineCoord[] = points.map((p, idx) => {
    const ratioX = points.length === 1 ? 0.5 : idx / (points.length - 1);
    const ratioY = span === 0 ? 0.5 : (p.value - min) / span;
    const x = Number((paddingX + ratioX * innerW).toFixed(2));
    const y = Number((paddingY + (1 - ratioY) * innerH).toFixed(2));
    return { x, y, label: p.label, value: p.value };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`)
    .join(' ');

  const first = coords[0];
  const last = coords[coords.length - 1];
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${last.x} ${baselineY} L ${first.x} ${baselineY} Z`
      : '';

  const start = points[0].value;
  const end = points[points.length - 1].value;
  const delta = Number((end - start).toFixed(1));
  const deltaPercent = start > 0 ? Number(((delta / start) * 100).toFixed(1)) : null;

  return {
    coords,
    linePath,
    areaPath,
    min,
    max,
    start,
    end,
    delta,
    deltaPercent,
  };
}

/**
 * Formats a sparkline header caption with an optional configurable fixture tag
 * (e.g. "[Fixture]") without duplicating the tag if already present.
 */
export function formatSparklineCaption(
  label: string,
  isFixture = false,
  fixtureTag = '[Fixture]'
): string {
  const cleanLabel = label.trim();
  const cleanTag = fixtureTag.trim();
  if (!isFixture || !cleanTag) return cleanLabel;
  if (cleanLabel.includes(cleanTag)) return cleanLabel;
  return cleanLabel ? `${cleanLabel} ${cleanTag}` : cleanTag;
}

/**
 * Formats a compact signed delta readout for sparkline headers.
 */
export function formatSparklineDelta(
  delta: number,
  deltaPercent: number | null,
  valueUnit?: string
): string {
  const cleanDelta = Number(delta.toFixed(1));
  const sign = cleanDelta > 0 ? '+' : '';
  if (valueUnit === '%') {
    return `${sign}${cleanDelta}%`;
  }
  if (deltaPercent !== null) {
    const cleanPct = Number(deltaPercent.toFixed(1));
    const pctSign = cleanPct > 0 ? '+' : '';
    return `${sign}${cleanDelta} (${pctSign}${cleanPct}%)`;
  }
  return `${sign}${cleanDelta}`;
}

/**
 * Computes a padded Y-axis domain for Recharts sparklines so flat or narrow
 * series remain visually centered and never clip at chart edges.
 */
export function computeSparklineDomain(points: SparklinePoint[]): [number, number] {
  if (points.length === 0) return [0, 1];
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) {
    return [min - 1, max + 1];
  }
  const pad = Math.max((max - min) * 0.12, 0.25);
  return [min - pad, max + pad];
}

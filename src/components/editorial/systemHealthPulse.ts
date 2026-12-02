import type { ControlCenterSnapshot, ModuleId } from '../../types/controlCenter';
import type { SparklinePoint } from './sparkline';

export type HealthMetricKey = 'cpu' | 'memory' | 'network';
export type HealthLoadLevel = 'nominal' | 'elevated' | 'critical' | 'standby';
export type DiagnosticCheckStatus = 'pass' | 'warn' | 'fail';

export interface HealthMetricSnapshot {
  key: HealthMetricKey;
  current: number;
  unit: '%' | 'Mbps';
  loadPct: number;
  peak: number;
  avg: number;
  delta: number;
  level: HealthLoadLevel;
  colorToken: string;
  series: SparklinePoint[];
  metaDetail: string;
}

export interface SystemHealthTelemetryState {
  tick: number;
  lastUpdatedMs: number;
  lastUpdatedLabel: string;
  maintenanceMode: boolean;
  metrics: Record<HealthMetricKey, HealthMetricSnapshot>;
}

export interface DiagnosticCheckItem {
  id: string;
  category: string;
  label: string;
  detail: string;
  status: DiagnosticCheckStatus;
  targetModule?: ModuleId;
  targetModuleShort?: string;
}

export interface DiagnosticScanReport {
  scanId: string;
  completedAtLabel: string;
  durationMs: number;
  overallStatus: DiagnosticCheckStatus;
  passCount: number;
  warnCount: number;
  failCount: number;
  checks: DiagnosticCheckItem[];
}

export const HEALTH_WINDOW_SIZE = 20;
const NETWORK_CAPACITY_MBPS = 400;
const TOTAL_MEMORY_GB = 32;

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Formats an epoch timestamp in Vietnam UTC+7 (`HH:mm:ss`).
 */
export function formatVietnamTimeSeconds(epochMs: number): string {
  const vn = new Date(epochMs + 7 * 3600 * 1000);
  return `${pad2(vn.getUTCHours())}:${pad2(vn.getUTCMinutes())}:${pad2(vn.getUTCSeconds())}`;
}

/**
 * Classifies normalized utilization percentage (0..100) into a semantic load tier.
 */
export function classifyLoadLevel(loadPct: number, maintenanceMode = false): HealthLoadLevel {
  if (maintenanceMode && loadPct < 65) return 'standby';
  if (loadPct >= 86) return 'critical';
  if (loadPct >= 70) return 'elevated';
  return 'nominal';
}

/**
 * Returns the semantic CSS variable token for a telemetry sparkline based on
 * metric identity and active load tier.
 */
export function getMetricColorToken(metric: HealthMetricKey, level: HealthLoadLevel): string {
  if (level === 'critical') return 'var(--data-coral)';
  if (level === 'elevated') return 'var(--accent-primary)';
  if (level === 'standby') return 'var(--text-muted)';

  switch (metric) {
    case 'cpu':
      return 'var(--data-cyan)';
    case 'memory':
      return 'var(--data-emerald)';
    case 'network':
      return 'var(--data-volt)';
  }
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function buildMetaDetail(metric: HealthMetricKey, current: number, maintenanceMode: boolean): string {
  if (metric === 'cpu') {
    const activeCores = maintenanceMode ? 2 : clamp(Math.round((current / 100) * 12), 2, 12);
    return `${activeCores}/12 vCPU · ${maintenanceMode ? '1.8' : (2.4 + (current / 100) * 1.9).toFixed(1)} GHz`;
  }
  if (metric === 'memory') {
    const usedGb = ((current / 100) * TOTAL_MEMORY_GB).toFixed(1);
    return `${usedGb} / ${TOTAL_MEMORY_GB.toFixed(0)} GB ECC`;
  }
  const rxMbps = Math.round(current * 0.62);
  const txMbps = Math.max(1, Math.round(current - rxMbps));
  return `RX ${rxMbps} · TX ${txMbps} Mbps`;
}

function summarizeMetric(
  key: HealthMetricKey,
  series: SparklinePoint[],
  maintenanceMode: boolean
): HealthMetricSnapshot {
  const unit: '%' | 'Mbps' = key === 'network' ? 'Mbps' : '%';
  const values = series.map((p) => p.value);
  const current = values.length > 0 ? values[values.length - 1] : 0;
  const prev = values.length > 1 ? values[values.length - 2] : current;
  const peak = values.length > 0 ? Math.max(...values) : 0;
  const avg =
    values.length > 0
      ? round1(values.reduce((acc, v) => acc + v, 0) / values.length)
      : 0;
  const delta = round1(current - prev);

  const loadPct =
    key === 'network'
      ? clamp(Math.round((current / NETWORK_CAPACITY_MBPS) * 100), 0, 100)
      : clamp(Math.round(current), 0, 100);

  const level = classifyLoadLevel(loadPct, maintenanceMode);
  const colorToken = getMetricColorToken(key, level);

  return {
    key,
    current: key === 'network' ? Math.round(current) : round1(current),
    unit,
    loadPct,
    peak: key === 'network' ? Math.round(peak) : round1(peak),
    avg: key === 'network' ? Math.round(avg) : avg,
    delta,
    level,
    colorToken,
    series,
    metaDetail: buildMetaDetail(key, current, maintenanceMode),
  };
}

function computeBaselineTargets(
  snapshot: ControlCenterSnapshot,
  maintenanceMode: boolean
): { cpu: number; memory: number; network: number } {
  if (maintenanceMode) {
    return { cpu: 14, memory: 31, network: 28 };
  }

  const activeServices = snapshot.services.filter((s) => s.semanticStatus === 'ONLINE').length;
  const degradedServices = snapshot.services.filter(
    (s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404'
  ).length;
  const activeSessions = snapshot.sessions.filter((s) => s.status === 'ONLINE').length;

  const cpu = clamp(28 + activeServices * 3.8 + activeSessions * 2.4 + degradedServices * 8, 22, 82);
  const memory = clamp(44 + activeServices * 2.5 + snapshot.counts.coreBlocks * 1.1, 36, 84);
  const network = clamp(96 + activeServices * 14 + activeSessions * 16 + degradedServices * 22, 48, 320);

  return { cpu, memory, network };
}

/**
 * Generates deterministic initial real-time telemetry buffers grounded in the
 * active ControlCenterSnapshot so M01 renders rich, realistic sparklines immediately.
 */
export function buildInitialHealthTelemetry(
  snapshot: ControlCenterSnapshot,
  maintenanceMode = false,
  options?: { sampleCount?: number; nowMs?: number; intervalMs?: number }
): SystemHealthTelemetryState {
  const sampleCount = Math.max(6, options?.sampleCount ?? HEALTH_WINDOW_SIZE);
  const nowMs = options?.nowMs ?? Date.now();
  const intervalMs = options?.intervalMs ?? 1500;
  const base = computeBaselineTargets(snapshot, maintenanceMode);

  const cpuSeries: SparklinePoint[] = [];
  const memorySeries: SparklinePoint[] = [];
  const networkSeries: SparklinePoint[] = [];

  for (let i = 0; i < sampleCount; i += 1) {
    const pointMs = nowMs - (sampleCount - 1 - i) * intervalMs;
    const label = formatVietnamTimeSeconds(pointMs);
    const waveA = Math.sin(i * 0.65) * (maintenanceMode ? 1.8 : 5.4);
    const waveB = Math.cos(i * 0.42 + 0.9) * (maintenanceMode ? 1.2 : 3.2);
    const waveC = Math.sin(i * 0.88 + 1.7) * (maintenanceMode ? 5 : 28);

    cpuSeries.push({
      label,
      value: round1(clamp(base.cpu + waveA + waveB * 0.5, 6, 98)),
    });
    memorySeries.push({
      label,
      value: round1(clamp(base.memory + waveB * 0.9 + Math.sin(i * 0.25) * 1.6, 18, 96)),
    });
    networkSeries.push({
      label,
      value: Math.round(clamp(base.network + waveC + Math.cos(i * 0.5) * 14, 12, NETWORK_CAPACITY_MBPS)),
    });
  }

  return {
    tick: sampleCount,
    lastUpdatedMs: nowMs,
    lastUpdatedLabel: `${formatVietnamTimeSeconds(nowMs)} (+07)`,
    maintenanceMode,
    metrics: {
      cpu: summarizeMetric('cpu', cpuSeries, maintenanceMode),
      memory: summarizeMetric('memory', memorySeries, maintenanceMode),
      network: summarizeMetric('network', networkSeries, maintenanceMode),
    },
  };
}

/**
 * Advances telemetry by one sliding-window sample. Adapts smoothly when
 * Maintenance Mode toggles or when a System-Wide Diagnostic Scan is executing.
 */
export function advanceHealthTelemetry(
  prev: SystemHealthTelemetryState,
  snapshot: ControlCenterSnapshot,
  options?: {
    maintenanceMode?: boolean;
    scanBoost?: boolean;
    nowMs?: number;
  }
): SystemHealthTelemetryState {
  const maintenanceMode = options?.maintenanceMode ?? prev.maintenanceMode;
  const scanBoost = options?.scanBoost ?? false;
  const nextTick = prev.tick + 1;
  const nowMs = options?.nowMs ?? prev.lastUpdatedMs + 1500;
  const label = formatVietnamTimeSeconds(nowMs);
  const targets = computeBaselineTargets(snapshot, maintenanceMode);

  const cpuTarget = scanBoost ? clamp(targets.cpu + 22, 35, 92) : targets.cpu;
  const memTarget = scanBoost ? clamp(targets.memory + 8, 30, 90) : targets.memory;
  const netTarget = scanBoost ? clamp(targets.network + 88, 60, NETWORK_CAPACITY_MBPS - 15) : targets.network;

  const jitterCpu =
    Math.sin(nextTick * 1.13) * (maintenanceMode ? 1.4 : 4.2) +
    Math.cos(nextTick * 0.47) * (maintenanceMode ? 0.8 : 2.6);
  const jitterMem =
    Math.sin(nextTick * 0.38) * (maintenanceMode ? 0.7 : 1.9) +
    Math.cos(nextTick * 0.81) * 0.9;
  const jitterNet =
    Math.sin(nextTick * 1.37) * (maintenanceMode ? 5 : 26) +
    Math.cos(nextTick * 0.61) * (maintenanceMode ? 3 : 16);

  const blend = scanBoost ? 0.58 : 0.34;

  const nextCpu = round1(
    clamp(prev.metrics.cpu.current + (cpuTarget - prev.metrics.cpu.current) * blend + jitterCpu * 0.45, 5, 98)
  );
  const nextMem = round1(
    clamp(prev.metrics.memory.current + (memTarget - prev.metrics.memory.current) * blend + jitterMem * 0.4, 16, 96)
  );
  const nextNet = Math.round(
    clamp(
      prev.metrics.network.current + (netTarget - prev.metrics.network.current) * blend + jitterNet * 0.5,
      10,
      NETWORK_CAPACITY_MBPS
    )
  );

  const appendSliding = (series: SparklinePoint[], value: number): SparklinePoint[] => {
    const next = [...series, { label, value }];
    return next.length > HEALTH_WINDOW_SIZE ? next.slice(next.length - HEALTH_WINDOW_SIZE) : next;
  };

  return {
    tick: nextTick,
    lastUpdatedMs: nowMs,
    lastUpdatedLabel: `${label} (+07)`,
    maintenanceMode,
    metrics: {
      cpu: summarizeMetric('cpu', appendSliding(prev.metrics.cpu.series, nextCpu), maintenanceMode),
      memory: summarizeMetric('memory', appendSliding(prev.metrics.memory.series, nextMem), maintenanceMode),
      network: summarizeMetric('network', appendSliding(prev.metrics.network.series, nextNet), maintenanceMode),
    },
  };
}

/**
 * Executes a deterministic system-wide diagnostic audit grounded strictly in
 * the active ControlCenterSnapshot and live telemetry state.
 */
export function runSystemDiagnosticScan(
  snapshot: ControlCenterSnapshot,
  telemetry: SystemHealthTelemetryState,
  maintenanceMode: boolean,
  locale: 'vi' | 'en',
  nowMs = Date.now()
): DiagnosticScanReport {
  const isVi = locale === 'vi';
  const onlineServices = snapshot.services.filter((s) => s.semanticStatus === 'ONLINE').length;
  const degradedServices = snapshot.services.filter(
    (s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404'
  );
  const driftBlocks = snapshot.blocks.filter((b) => b.comparison === 'DRIFT');
  const p0Gaps = snapshot.gaps.filter((g) => g.severity === 'P0');
  const pendingDecisionsCount = Math.max(snapshot.counts.needsRon, snapshot.decisions.length);

  const checks: DiagnosticCheckItem[] = [
    {
      id: 'diag-runtime-ports',
      category: isVi ? 'Hạ tầng Cổng' : 'Runtime Ports',
      label: isVi ? 'Dual Probe Cổng & Dịch vụ' : 'Dual-Probe Port & Service Mesh',
      detail:
        degradedServices.length === 0
          ? isVi
            ? `${onlineServices}/${snapshot.services.length} dịch vụ hoạt động ổn định`
            : `${onlineServices}/${snapshot.services.length} services nominal`
          : isVi
            ? `${degradedServices.length} dịch vụ suy giảm (${degradedServices.map((s) => `${s.name} :${s.port}`).join(', ')})`
            : `${degradedServices.length} degraded (${degradedServices.map((s) => `${s.name} :${s.port}`).join(', ')})`,
      status: degradedServices.length === 0 ? 'pass' : 'warn',
      targetModule: 'M06_RUNTIME_OPS',
      targetModuleShort: 'M06',
    },
    {
      id: 'diag-core-blocks',
      category: isVi ? 'Khối Lõi' : 'Core Integrity',
      label: isVi ? 'Kiểm tra SHA-256 10 Khối Lõi' : '10 Core Blocks SHA-256 Audit',
      detail:
        driftBlocks.length === 0
          ? isVi
            ? `${snapshot.blocks.length}/${snapshot.blocks.length} khối khớp mã băm (0 sai lệch)`
            : `${snapshot.blocks.length}/${snapshot.blocks.length} blocks checksum verified`
          : isVi
            ? `${driftBlocks.length} khối lệch facade SHA (${driftBlocks.map((b) => b.id).join(', ')})`
            : `${driftBlocks.length} blocks drifted facade SHA (${driftBlocks.map((b) => b.id).join(', ')})`,
      status: driftBlocks.length === 0 ? 'pass' : 'fail',
      targetModule: 'M08_ARCHITECTURE',
      targetModuleShort: 'M08',
    },
    {
      id: 'diag-governance-gaps',
      category: isVi ? 'An toàn P0' : 'Safety & Policy',
      label: isVi ? 'Cổng Fail-Closed Q0 & Lỗ hổng P0' : 'Fail-Closed Q0 & P0 Gap Gate',
      detail:
        p0Gaps.length === 0
          ? isVi
            ? 'Không phát hiện lỗ hổng P0 mở'
            : '0 open P0 governance gaps'
          : isVi
            ? `${p0Gaps.length} lỗ hổng P0 đang mở (${p0Gaps.map((g) => g.id).join(', ')})`
            : `${p0Gaps.length} open P0 gaps (${p0Gaps.map((g) => g.id).join(', ')})`,
      status: p0Gaps.length === 0 ? 'pass' : 'fail',
      targetModule: 'M05_SAFETY_LOCKS',
      targetModuleShort: 'M05',
    },
    {
      id: 'diag-decisions-queue',
      category: isVi ? 'Phê duyệt T4' : 'Decision Gate',
      label: isVi ? 'Hàng đợi Phê duyệt Điều hành' : 'Executive Approval Backlog',
      detail:
        pendingDecisionsCount === 0
          ? isVi
            ? 'Không có quyết định T4 tồn đọng'
            : '0 pending T4 executive decisions'
          : isVi
            ? `${pendingDecisionsCount} hồ sơ đang chờ Ron phê duyệt T4`
            : `${pendingDecisionsCount} dossiers awaiting Ron T4 sign-off`,
      status: pendingDecisionsCount > 0 ? 'warn' : 'pass',
      targetModule: 'M02_DECISIONS',
      targetModuleShort: 'M02',
    },
    {
      id: 'diag-telemetry-headroom',
      category: isVi ? 'Tài nguyên Thực' : 'Compute Headroom',
      label: isVi ? 'CPU / RAM / Mạng & Chế độ Vận hành' : 'CPU / Memory / Network Headroom',
      detail: maintenanceMode
        ? isVi
          ? `Bảo trì đang BẬT · CPU ${telemetry.metrics.cpu.current}% · RAM ${telemetry.metrics.memory.current}% · Net ${telemetry.metrics.network.current} Mbps`
          : `Maintenance ON · CPU ${telemetry.metrics.cpu.current}% · Mem ${telemetry.metrics.memory.current}% · Net ${telemetry.metrics.network.current} Mbps`
        : isVi
          ? `CPU ${telemetry.metrics.cpu.current}% · RAM ${telemetry.metrics.memory.current}% · Mạng ${telemetry.metrics.network.current} Mbps`
          : `CPU ${telemetry.metrics.cpu.current}% · Mem ${telemetry.metrics.memory.current}% · Net ${telemetry.metrics.network.current} Mbps`,
      status:
        telemetry.metrics.cpu.level === 'critical' ||
        telemetry.metrics.memory.level === 'critical' ||
        telemetry.metrics.network.level === 'critical'
          ? 'fail'
          : telemetry.metrics.cpu.level === 'elevated' ||
              telemetry.metrics.memory.level === 'elevated' ||
              telemetry.metrics.network.level === 'elevated'
            ? 'warn'
            : 'pass',
      targetModule: 'M04_AI_FLEET',
      targetModuleShort: 'M04',
    },
  ];

  const passCount = checks.filter((c) => c.status === 'pass').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const failCount = checks.filter((c) => c.status === 'fail').length;

  const overallStatus: DiagnosticCheckStatus =
    failCount > 0 ? 'fail' : warnCount > 0 ? 'warn' : 'pass';

  return {
    scanId: `DIAG-${String(nowMs % 100000).padStart(5, '0')}`,
    completedAtLabel: `${formatVietnamTimeSeconds(nowMs)} (+07)`,
    durationMs: 420 + snapshot.services.length * 24 + snapshot.blocks.length * 11,
    overallStatus,
    passCount,
    warnCount,
    failCount,
    checks,
  };
}

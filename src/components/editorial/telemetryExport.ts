import type { ControlCenterSnapshot, InspectorSelection } from '../../types/controlCenter';
import {
  buildRuntimeLogBuffer,
  type LogLevel,
  type RuntimeLogEntry,
} from './runtimeLogs';
import type {
  HealthMetricKey,
  SystemHealthTelemetryState,
} from './systemHealthPulse';

export const RECENT_LOGS_LIMIT = 5;
export const AGENT_GROUPED_LOGS_LIMIT = 14;

export interface AgentLogGroup {
  agentId: string;
  totalCount: number;
  errorCount: number;
  warnCount: number;
  infoCount: number;
  highestSeverity: LogLevel;
  latestTimestamp: string;
  entries: RuntimeLogEntry[];
}

const METRIC_ORDER: readonly HealthMetricKey[] = ['cpu', 'memory', 'network'];

const SEVERITY_RANK: Record<LogLevel, number> = {
  ERROR: 3,
  WARN: 2,
  INFO: 1,
  DEBUG: 0,
};

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

/**
 * Selects the newest N (default 5) operational events by merging any live
 * session-generated events (e.g. Diagnostic Scan, Maintenance toggle) ahead
 * of the snapshot's canonical runtime log buffer.
 */
export function selectRecentSystemLogs(
  snapshot: ControlCenterSnapshot,
  liveEvents: RuntimeLogEntry[] = [],
  limit = RECENT_LOGS_LIMIT
): RuntimeLogEntry[] {
  const baseBuffer = buildRuntimeLogBuffer(snapshot);
  const seenIds = new Set<string>();
  const merged: RuntimeLogEntry[] = [];

  for (const entry of [...liveEvents, ...baseBuffer]) {
    if (seenIds.has(entry.id)) continue;
    seenIds.add(entry.id);
    merged.push(entry);
  }

  return merged
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, Math.max(1, limit));
}

/**
 * Resolves a canonical RON AIOS Agent ID / sub-process identifier for a log entry
 * using snapshot session/conflict/incident/service metadata or embedded ACTOR tags.
 */
export function resolveLogAgentId(
  entry: RuntimeLogEntry,
  snapshot: ControlCenterSnapshot
): string {
  const [prefix, refId] = entry.sourceRef.split(':');

  if (prefix === 'session' && refId) {
    const ses = snapshot.sessions.find((s) => s.id === refId);
    if (ses?.actorId) return ses.actorId;
  }

  if (prefix === 'conflict' && refId) {
    const cnf = snapshot.conflictLogs.find((c) => c.id === refId);
    if (cnf?.actorId) return cnf.actorId;
  }

  if (prefix === 'incident' && refId) {
    const inc = snapshot.incidents.find((i) => i.id === refId);
    if (inc?.owner) return inc.owner.toUpperCase().replace(/[^A-Z0-9_-]+/g, '-');
  }

  const actorMatch = entry.message.match(/\b(ACTOR-[A-Z0-9-]+)\b/);
  if (actorMatch) return actorMatch[1];

  if (prefix === 'service' && entry.port) {
    return `SVC-PORT-${entry.port}`;
  }

  if (prefix === 'gap') {
    return `GOV-${entry.service.toUpperCase().replace(/[^A-Z0-9_-]+/g, '-')}`;
  }

  return entry.service.toUpperCase().replace(/[^A-Z0-9_-]+/g, '-');
}

/**
 * Groups operational log entries by resolved Agent ID, ordered by highest severity
 * first and then newest event timestamp so failing sub-processes surface immediately.
 */
export function groupLogsByAgentId(
  entries: RuntimeLogEntry[],
  snapshot: ControlCenterSnapshot
): AgentLogGroup[] {
  const map = new Map<string, RuntimeLogEntry[]>();

  for (const entry of entries) {
    const agentId = resolveLogAgentId(entry, snapshot);
    const list = map.get(agentId) ?? [];
    list.push(entry);
    map.set(agentId, list);
  }

  const groups: AgentLogGroup[] = [];
  for (const [agentId, groupEntries] of map.entries()) {
    const sorted = [...groupEntries].sort(
      (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
    );
    let errorCount = 0;
    let warnCount = 0;
    let infoCount = 0;
    let highestSeverity: LogLevel = 'DEBUG';

    for (const item of sorted) {
      if (item.level === 'ERROR') errorCount += 1;
      else if (item.level === 'WARN') warnCount += 1;
      else infoCount += 1;

      if (SEVERITY_RANK[item.level] > SEVERITY_RANK[highestSeverity]) {
        highestSeverity = item.level;
      }
    }

    groups.push({
      agentId,
      totalCount: sorted.length,
      errorCount,
      warnCount,
      infoCount,
      highestSeverity,
      latestTimestamp: sorted[0]?.timestamp ?? '',
      entries: sorted,
    });
  }

  return groups.sort((a, b) => {
    const sevDiff = SEVERITY_RANK[b.highestSeverity] - SEVERITY_RANK[a.highestSeverity];
    if (sevDiff !== 0) return sevDiff;
    if (b.errorCount !== a.errorCount) return b.errorCount - a.errorCount;
    return Date.parse(b.latestTimestamp) - Date.parse(a.latestTimestamp);
  });
}

/**
 * Summarizes severity counts for the displayed recent system logs.
 */
export function countLogsBySeverity(entries: RuntimeLogEntry[]): Record<LogLevel, number> {
  const counts: Record<LogLevel, number> = {
    ERROR: 0,
    WARN: 0,
    INFO: 0,
    DEBUG: 0,
  };
  for (const entry of entries) {
    counts[entry.level] = (counts[entry.level] ?? 0) + 1;
  }
  return counts;
}

/**
 * Resolves a RuntimeLogEntry.sourceRef (e.g. "service:SVC-8001", "incident:INC-001")
 * into a canonical InspectorSelection when a matching entity exists in the snapshot.
 */
export function resolveLogInspectorSelection(
  entry: RuntimeLogEntry,
  snapshot: ControlCenterSnapshot
): InspectorSelection | null {
  const [prefix, id] = entry.sourceRef.split(':');
  if (!prefix || !id) return null;

  switch (prefix) {
    case 'service':
      return snapshot.services.some((s) => s.id === id) ? { type: 'SERVICE', id } : null;
    case 'incident':
      return snapshot.incidents.some((i) => i.id === id) ? { type: 'INCIDENT', id } : null;
    case 'gap':
      return snapshot.gaps.some((g) => g.id === id) ? { type: 'GAP', id } : null;
    case 'session':
      return snapshot.sessions.some((s) => s.id === id) ? { type: 'SESSION', id } : null;
    default:
      return null;
  }
}

/**
 * Generates a deterministic RFC-4180 CSV string representing the current M01
 * telemetry snapshot: live CPU/Memory/Network summaries & samples, runtime
 * service probes, and recent operational log events.
 */
export function formatTelemetrySnapshotCsv(
  snapshot: ControlCenterSnapshot,
  telemetry: SystemHealthTelemetryState,
  recentLogs: RuntimeLogEntry[],
  exportedAtIso = new Date().toISOString()
): string {
  const header = [
    'record_type',
    'timestamp',
    'metric_or_service',
    'status_or_level',
    'value',
    'unit',
    'avg_value',
    'peak_value',
    'load_pct',
    'details',
    'maintenance_mode',
    'data_mode',
    'snapshot_version',
    'git_head',
  ].join(',');

  const rows: string[] = [header];
  const pushRow = (cells: Array<string | number | boolean | null | undefined>) => {
    rows.push(cells.map(escapeCsvCell).join(','));
  };

  // 1. Real-time System Health Pulse summary rows (CPU, Memory, Network)
  for (const key of METRIC_ORDER) {
    const m = telemetry.metrics[key];
    pushRow([
      'TELEMETRY_SUMMARY',
      exportedAtIso,
      key.toUpperCase(),
      m.level.toUpperCase(),
      m.current,
      m.unit,
      m.avg,
      m.peak,
      m.loadPct,
      m.metaDetail,
      telemetry.maintenanceMode,
      snapshot.meta.dataMode,
      snapshot.meta.version,
      snapshot.meta.gitHead,
    ]);
  }

  // 2. Sliding-window sparkline sample rows for CPU, Memory, Network
  for (const key of METRIC_ORDER) {
    const m = telemetry.metrics[key];
    for (const point of m.series) {
      pushRow([
        'TELEMETRY_SAMPLE',
        point.label,
        key.toUpperCase(),
        m.level.toUpperCase(),
        point.value,
        m.unit,
        m.avg,
        m.peak,
        m.loadPct,
        m.metaDetail,
        telemetry.maintenanceMode,
        snapshot.meta.dataMode,
        snapshot.meta.version,
        snapshot.meta.gitHead,
      ]);
    }
  }

  // 3. Runtime Service Probes from ControlCenterSnapshot
  for (const svc of snapshot.services) {
    pushRow([
      'SERVICE_PROBE',
      snapshot.meta.captureAt,
      `${svc.name} (:${svc.port})`,
      svc.semanticStatus,
      svc.httpStatus ?? '',
      'HTTP',
      '',
      '',
      '',
      `Local: ${svc.localProbe} | Tailscale: ${svc.tailscaleProbe}`,
      telemetry.maintenanceMode,
      snapshot.meta.dataMode,
      snapshot.meta.version,
      snapshot.meta.gitHead,
    ]);
  }

  // 4. Recent Operational System Logs
  for (const log of recentLogs) {
    pushRow([
      'SYSTEM_LOG',
      log.timestamp,
      log.port ? `${log.service} (:${log.port})` : log.service,
      log.level,
      log.code,
      '',
      '',
      '',
      '',
      log.message,
      telemetry.maintenanceMode,
      snapshot.meta.dataMode,
      snapshot.meta.version,
      snapshot.meta.gitHead,
    ]);
  }

  return rows.join('\n');
}

/**
 * Builds a clean timestamped filename for the M01 telemetry CSV download.
 */
export function buildTelemetryCsvFilename(
  snapshot: ControlCenterSnapshot,
  nowMs = Date.now()
): string {
  const d = new Date(nowMs);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}_${pad2(d.getUTCHours())}-${pad2(d.getUTCMinutes())}-${pad2(d.getUTCSeconds())}Z`;
  const modeSlug = snapshot.meta.dataMode.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return `ron-sho-m01-telemetry-${modeSlug}-${stamp}.csv`;
}

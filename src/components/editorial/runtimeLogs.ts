import type { ControlCenterSnapshot } from '../../types/controlCenter';

export type LogLevel = 'ERROR' | 'WARN' | 'INFO' | 'DEBUG';
export type LogLevelFilter = 'ALL' | LogLevel;

export interface RuntimeLogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  service: string;
  port: number | null;
  code: string;
  message: string;
  sourceRef: string;
}

export interface LogFilterOptions {
  level: LogLevelFilter;
  fromIso?: string;
  toIso?: string;
  query?: string;
}

export interface LogExportMetadata {
  exportedAt: string;
  dataMode: string;
  snapshotVersion: string;
  filters: LogFilterOptions;
}

function offsetIso(baseIso: string, deltaMinutes: number): string {
  const baseMs = Date.parse(baseIso);
  const safeBase = Number.isNaN(baseMs) ? Date.now() : baseMs;
  return new Date(safeBase + deltaMinutes * 60_000).toISOString();
}

export function buildRuntimeLogBuffer(snapshot: ControlCenterSnapshot): RuntimeLogEntry[] {
  const entries: RuntimeLogEntry[] = [];
  const captureIso = snapshot.meta.captureAt;

  // 1. Operational Incidents -> ERROR / WARN
  snapshot.incidents.forEach((inc, idx) => {
    entries.push({
      id: `LOG-INC-${String(idx + 1).padStart(2, '0')}`,
      timestamp: Number.isNaN(Date.parse(inc.timestamp))
        ? offsetIso(captureIso, -(idx * 4 + 2))
        : new Date(inc.timestamp).toISOString(),
      level: inc.severity === 'P0' ? 'ERROR' : 'WARN',
      service: inc.servicePort ? `PORT_${inc.servicePort}` : 'RUNTIME_CORE',
      port: inc.servicePort,
      code: inc.gapId || inc.id,
      message: `${inc.title} — Root cause: ${inc.rootCause} (Owner: ${inc.owner})`,
      sourceRef: `incident:${inc.id}`,
    });
  });

  // 2. Service Dual Probes -> ERROR / WARN / INFO
  snapshot.services.forEach((svc, idx) => {
    let level: LogLevel = 'INFO';
    if (svc.semanticStatus === 'DEGRADED' || svc.semanticStatus === 'ERROR_404') {
      level = 'ERROR';
    } else if (svc.semanticStatus === 'NOT_OBSERVED') {
      level = 'WARN';
    }

    entries.push({
      id: `LOG-SVC-${String(idx + 1).padStart(2, '0')}`,
      timestamp: offsetIso(captureIso, -(idx * 3 + 1)),
      level,
      service: svc.name,
      port: svc.port,
      code: `HTTP_${svc.httpStatus ?? 'NA'}_${svc.semanticStatus}`,
      message: `Local probe: ${svc.localProbe} | Tailscale: ${svc.tailscaleProbe}`,
      sourceRef: `service:${svc.id}`,
    });
  });

  // 3. Conflict / Lock Logs -> ERROR / WARN / INFO
  snapshot.conflictLogs.forEach((cLog, idx) => {
    const level: LogLevel =
      cLog.severity === 'P0' ? 'ERROR' : cLog.severity === 'P1' ? 'WARN' : 'INFO';
    entries.push({
      id: `LOG-CNF-${String(idx + 1).padStart(2, '0')}`,
      timestamp: Number.isNaN(Date.parse(cLog.timestamp))
        ? offsetIso(captureIso, -(idx * 5 + 8))
        : new Date(cLog.timestamp).toISOString(),
      level,
      service: 'B06_LOCK_GUARD',
      port: 8001,
      code: cLog.type,
      message: `${cLog.actorId} (${cLog.workId}): ${cLog.summary}`,
      sourceRef: `conflict:${cLog.id}`,
    });
  });

  // 4. Audit Gaps -> ERROR / WARN
  snapshot.gaps.slice(0, 6).forEach((gap, idx) => {
    entries.push({
      id: `LOG-GAP-${String(idx + 1).padStart(2, '0')}`,
      timestamp: offsetIso(captureIso, -(idx * 7 + 12)),
      level: gap.severity === 'P0' ? 'ERROR' : 'WARN',
      service: gap.affectedBlocks[0] || 'GOVERNANCE',
      port: null,
      code: gap.id,
      message: `${gap.title} — ${gap.summary}`,
      sourceRef: `gap:${gap.id}`,
    });
  });

  // 5. AI Session Telemetry Checkpoints -> DEBUG / INFO
  snapshot.sessions.slice(0, 5).forEach((ses, idx) => {
    entries.push({
      id: `LOG-SES-${String(idx + 1).padStart(2, '0')}`,
      timestamp: offsetIso(captureIso, -(idx * 6 + 3)),
      level: ses.status === 'DEGRADED' ? 'WARN' : 'DEBUG',
      service: ses.aiHome,
      port: ses.platform === 'DAEMON' ? 8001 : null,
      code: `EPOCH_${ses.systemEpoch}`,
      message: `${ses.actorId} (${ses.platform}) last_tool=${ses.lastTool} | checkpoint=${ses.checkpoint}`,
      sourceRef: `session:${ses.id}`,
    });
  });

  return entries.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}

export function filterRuntimeLogs(
  entries: RuntimeLogEntry[],
  options: LogFilterOptions
): RuntimeLogEntry[] {
  const fromMs = options.fromIso ? Date.parse(options.fromIso) : NaN;
  const toMs = options.toIso ? Date.parse(options.toIso) : NaN;
  const q = (options.query || '').trim().toLowerCase();

  return entries.filter((entry) => {
    if (options.level !== 'ALL' && entry.level !== options.level) {
      return false;
    }

    const entryMs = Date.parse(entry.timestamp);
    if (!Number.isNaN(fromMs) && entryMs < fromMs) {
      return false;
    }
    if (!Number.isNaN(toMs) && entryMs > toMs) {
      return false;
    }

    if (q) {
      const hay = `${entry.id} ${entry.level} ${entry.service} ${entry.port ?? ''} ${entry.code} ${entry.message} ${entry.sourceRef}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}

function escapeCsvCell(value: string | number | null): string {
  const raw = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function formatLogsAsCsv(entries: RuntimeLogEntry[]): string {
  const header = 'id,timestamp,level,service,port,code,message,source_ref';
  const rows = entries.map((e) =>
    [
      escapeCsvCell(e.id),
      escapeCsvCell(e.timestamp),
      escapeCsvCell(e.level),
      escapeCsvCell(e.service),
      escapeCsvCell(e.port),
      escapeCsvCell(e.code),
      escapeCsvCell(e.message),
      escapeCsvCell(e.sourceRef),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function formatLogsAsJson(
  entries: RuntimeLogEntry[],
  meta: LogExportMetadata
): string {
  return JSON.stringify(
    {
      schema: 'ron-sho.runtime-log-buffer.v1',
      exportedAt: meta.exportedAt,
      dataMode: meta.dataMode,
      snapshotVersion: meta.snapshotVersion,
      filters: meta.filters,
      totalRecords: entries.length,
      logs: entries,
    },
    null,
    2
  );
}

export function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

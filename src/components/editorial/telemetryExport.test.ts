import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SNAPSHOT } from '../../data/demoSnapshot';
import { buildInitialHealthTelemetry } from './systemHealthPulse';
import {
  AGENT_GROUPED_LOGS_LIMIT,
  RECENT_LOGS_LIMIT,
  buildTelemetryCsvFilename,
  countLogsBySeverity,
  formatTelemetrySnapshotCsv,
  groupLogsByAgentId,
  resolveLogAgentId,
  resolveLogInspectorSelection,
  selectRecentSystemLogs,
} from './telemetryExport';
import type { RuntimeLogEntry } from './runtimeLogs';

test('selectRecentSystemLogs returns newest 5 operational events and merges live events first', () => {
  const baseFive = selectRecentSystemLogs(DEMO_SNAPSHOT);
  assert.equal(baseFive.length, RECENT_LOGS_LIMIT);

  // Verify descending timestamp order
  for (let i = 1; i < baseFive.length; i += 1) {
    assert.ok(
      Date.parse(baseFive[i - 1].timestamp) >= Date.parse(baseFive[i].timestamp),
      'Recent logs must be sorted newest-first'
    );
  }

  const liveEvent: RuntimeLogEntry = {
    id: 'LOG-LIVE-001',
    timestamp: new Date(Date.now() + 60_000).toISOString(),
    level: 'INFO',
    service: 'M01_DIAGNOSTIC',
    port: null,
    code: 'DIAG-99999',
    message: 'System-wide diagnostic scan completed',
    sourceRef: 'm01:diagnostic',
  };

  const withLive = selectRecentSystemLogs(DEMO_SNAPSHOT, [liveEvent]);
  assert.equal(withLive.length, RECENT_LOGS_LIMIT);
  assert.equal(withLive[0].id, 'LOG-LIVE-001');
});

test('resolveLogAgentId and groupLogsByAgentId cluster logs by Agent ID with highest severity first', () => {
  const entries = selectRecentSystemLogs(DEMO_SNAPSHOT, [], AGENT_GROUPED_LOGS_LIMIT);
  const groups = groupLogsByAgentId(entries, DEMO_SNAPSHOT);

  assert.ok(groups.length >= 2, 'Expected multiple distinct Agent IDs');
  const summed = groups.reduce((acc, g) => acc + g.totalCount, 0);
  assert.equal(summed, entries.length);

  // First group must carry highest severity (ERROR)
  assert.equal(groups[0].highestSeverity, 'ERROR');

  // Verify direct session actorId resolution
  const firstSession = DEMO_SNAPSHOT.sessions[0];
  const resolved = resolveLogAgentId(
    {
      id: 'LOG-SES-CHECK',
      timestamp: new Date().toISOString(),
      level: 'DEBUG',
      service: firstSession.aiHome,
      port: null,
      code: 'EPOCH',
      message: 'Session checkpoint',
      sourceRef: `session:${firstSession.id}`,
    },
    DEMO_SNAPSHOT
  );
  assert.equal(resolved, firstSession.actorId);
});

test('countLogsBySeverity tallies ERROR, WARN, INFO, DEBUG accurately', () => {
  const entries = selectRecentSystemLogs(DEMO_SNAPSHOT);
  const counts = countLogsBySeverity(entries);
  assert.equal(
    counts.ERROR + counts.WARN + counts.INFO + counts.DEBUG,
    entries.length
  );
});

test('resolveLogInspectorSelection maps known service/incident/gap/session refs and returns null for unknown', () => {
  const svcId = DEMO_SNAPSHOT.services[0].id;
  const sel = resolveLogInspectorSelection(
    {
      id: 'LOG-SVC-01',
      timestamp: new Date().toISOString(),
      level: 'ERROR',
      service: 'Pulse',
      port: 8001,
      code: 'HTTP_200_DEGRADED',
      message: 'Degraded probe',
      sourceRef: `service:${svcId}`,
    },
    DEMO_SNAPSHOT
  );
  assert.deepEqual(sel, { type: 'SERVICE', id: svcId });

  const unknownSel = resolveLogInspectorSelection(
    {
      id: 'LOG-LIVE-002',
      timestamp: new Date().toISOString(),
      level: 'WARN',
      service: 'M01',
      port: null,
      code: 'MAINT',
      message: 'Maintenance enabled',
      sourceRef: 'm01:maintenance',
    },
    DEMO_SNAPSHOT
  );
  assert.equal(unknownSel, null);
});

test('formatTelemetrySnapshotCsv produces RFC-4180 CSV with summary, samples, service probes, and logs', () => {
  const telemetry = buildInitialHealthTelemetry(DEMO_SNAPSHOT, false, {
    sampleCount: 6,
    nowMs: 1_776_000_000_000,
  });
  const recentLogs = selectRecentSystemLogs(DEMO_SNAPSHOT);
  const csv = formatTelemetrySnapshotCsv(
    DEMO_SNAPSHOT,
    telemetry,
    recentLogs,
    '2026-12-02T10:18:58.000Z'
  );

  const lines = csv.split('\n');
  assert.ok(lines[0].startsWith('record_type,timestamp,metric_or_service,status_or_level,value,unit'));

  // 1 header + 3 summaries + (3 * 6 samples) + services + 5 logs
  const expectedRows = 1 + 3 + 18 + DEMO_SNAPSHOT.services.length + recentLogs.length;
  assert.equal(lines.length, expectedRows);

  assert.ok(lines.some((l) => l.startsWith('TELEMETRY_SUMMARY,2026-12-02T10:18:58.000Z,CPU,')));
  assert.ok(lines.some((l) => l.startsWith('TELEMETRY_SAMPLE,')));
  assert.ok(lines.some((l) => l.startsWith('SERVICE_PROBE,')));
  assert.ok(lines.some((l) => l.startsWith('SYSTEM_LOG,')));
});

test('buildTelemetryCsvFilename creates a deterministic sanitized CSV filename', () => {
  const filename = buildTelemetryCsvFilename(DEMO_SNAPSHOT, Date.UTC(2026, 11, 2, 18, 20, 5));
  assert.equal(filename, 'ron-sho-m01-telemetry-demo-2026-12-02_18-20-05Z.csv');
});

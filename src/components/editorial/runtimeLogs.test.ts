import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SNAPSHOT } from '../../data/demoSnapshot.ts';
import {
  buildRuntimeLogBuffer,
  filterRuntimeLogs,
  formatLogsAsCsv,
  formatLogsAsJson,
  type RuntimeLogEntry,
} from './runtimeLogs.ts';

test('buildRuntimeLogBuffer builds newest-first logs across ERROR, WARN, INFO, DEBUG levels', () => {
  const logs = buildRuntimeLogBuffer(DEMO_SNAPSHOT);
  assert.ok(logs.length >= 15, 'Expected substantial log buffer from snapshot');

  const levels = new Set(logs.map((l) => l.level));
  assert.ok(levels.has('ERROR'));
  assert.ok(levels.has('WARN'));
  assert.ok(levels.has('INFO'));
  assert.ok(levels.has('DEBUG'));

  for (let i = 1; i < logs.length; i++) {
    assert.ok(
      Date.parse(logs[i - 1].timestamp) >= Date.parse(logs[i].timestamp),
      'Logs must be ordered newest-first'
    );
  }
});

test('filterRuntimeLogs filters by level, timestamp range, and search query', () => {
  const sample: RuntimeLogEntry[] = [
    {
      id: 'L1',
      timestamp: '2026-04-06T03:00:00.000Z',
      level: 'ERROR',
      service: 'Pulse',
      port: 8001,
      code: 'DEGRADED',
      message: 'Pulse semantic degraded',
      sourceRef: 'svc:8001',
    },
    {
      id: 'L2',
      timestamp: '2026-04-06T03:30:00.000Z',
      level: 'WARN',
      service: 'Gateway',
      port: 8788,
      code: 'GAP05',
      message: 'Tool exposure drift',
      sourceRef: 'gap:GAP05',
    },
    {
      id: 'L3',
      timestamp: '2026-04-06T04:00:00.000Z',
      level: 'INFO',
      service: 'Hub',
      port: 5174,
      code: 'HTTP_200',
      message: 'Hub healthy',
      sourceRef: 'svc:5174',
    },
  ];

  const onlyErrors = filterRuntimeLogs(sample, { level: 'ERROR' });
  assert.equal(onlyErrors.length, 1);
  assert.equal(onlyErrors[0].id, 'L1');

  const timeWindow = filterRuntimeLogs(sample, {
    level: 'ALL',
    fromIso: '2026-04-06T03:15:00.000Z',
    toIso: '2026-04-06T03:45:00.000Z',
  });
  assert.equal(timeWindow.length, 1);
  assert.equal(timeWindow[0].id, 'L2');

  const searchHit = filterRuntimeLogs(sample, { level: 'ALL', query: '8788' });
  assert.equal(searchHit.length, 1);
  assert.equal(searchHit[0].id, 'L2');
});

test('formatLogsAsCsv escapes commas, quotes, and newlines properly', () => {
  const rows: RuntimeLogEntry[] = [
    {
      id: 'L-ESC',
      timestamp: '2026-04-06T03:00:00.000Z',
      level: 'ERROR',
      service: 'Pulse, Core',
      port: 8001,
      code: 'ERR_1',
      message: 'Line "quoted", with comma\nand newline',
      sourceRef: 'svc:8001',
    },
  ];
  const csv = formatLogsAsCsv(rows);
  const lines = csv.split('\n');
  assert.equal(lines[0], 'id,timestamp,level,service,port,code,message,source_ref');
  assert.ok(csv.includes('"Pulse, Core"'));
  assert.ok(csv.includes('"Line ""quoted"", with comma\nand newline"'));
});

test('formatLogsAsJson returns valid JSON containing metadata and log records', () => {
  const logs = buildRuntimeLogBuffer(DEMO_SNAPSHOT).slice(0, 3);
  const raw = formatLogsAsJson(logs, {
    exportedAt: '2026-04-06T04:00:00.000Z',
    dataMode: 'DEMO',
    snapshotVersion: '2.1.0',
    filters: { level: 'ALL' },
  });
  const parsed = JSON.parse(raw);
  assert.equal(parsed.schema, 'ron-sho.runtime-log-buffer.v1');
  assert.equal(parsed.totalRecords, 3);
  assert.equal(parsed.logs.length, 3);
});

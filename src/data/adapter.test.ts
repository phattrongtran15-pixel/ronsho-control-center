import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SNAPSHOT } from './demoSnapshot';
import {
  buildReportCsv,
  buildReportHtml,
  buildReportJson,
  buildReportMarkdown,
  computeWorkStateMatrix,
  formatAuditWindowVN,
  formatNullableMetric,
  formatVietnamTime,
  normalizeExternalSnapshot,
  resolveInspectorDetail,
  searchSnapshot,
} from './adapter';

test('formatNullableMetric never coerces null or undefined into 0', () => {
  assert.equal(formatNullableMetric(null), 'UNKNOWN');
  assert.equal(formatNullableMetric(undefined, '%'), 'UNKNOWN');
  assert.equal(formatNullableMetric(0), '0');
  assert.equal(formatNullableMetric(42, '%'), '42%');
});

test('computeWorkStateMatrix reconciles 170 works and keeps 50 verifier queue separate', () => {
  const matrix = computeWorkStateMatrix(DEMO_SNAPSHOT.counts);
  assert.equal(matrix.totalWorks, 170);
  assert.equal(matrix.accountedSum, 170);
  assert.equal(matrix.reconciled, true);
  assert.equal(matrix.verifierQueueSeparate, 50);
  assert.notEqual(matrix.totalWorks, 220);
});

test('DEMO_SNAPSHOT matches audited physical numbers accurately', () => {
  assert.equal(DEMO_SNAPSHOT.blocks.length, 10);
  const totalPy = DEMO_SNAPSHOT.blocks.reduce((sum, b) => sum + b.pythonFiles, 0);
  assert.equal(totalPy, 94);
  assert.equal(DEMO_SNAPSHOT.workflows.length, 24);
  assert.equal(DEMO_SNAPSHOT.gaps.length, 8);
  assert.equal(DEMO_SNAPSHOT.sessions.length, 9);
  assert.equal(DEMO_SNAPSHOT.locks.length, 0);
  assert.equal(DEMO_SNAPSHOT.counts.activeLocks, 0);
  assert.equal(DEMO_SNAPSHOT.meta.globalE2ECoverage, 'NOT_SCORABLE');

  const b09 = DEMO_SNAPSHOT.blocks.find((b) => b.id === 'B09');
  const b10 = DEMO_SNAPSHOT.blocks.find((b) => b.id === 'B10');
  assert.equal(b09?.comparison, 'NO_EXPLICIT_PREFIX_FOUND');
  assert.equal(b10?.comparison, 'NO_EXPLICIT_PREFIX_FOUND');
});

test('normalizeExternalSnapshot accepts sandbox report.json and rejects malformed JSON', () => {
  const bad = normalizeExternalSnapshot(['not-an-object'], 'test', 'IMPORTED');
  assert.equal(bad.ok, false);

  const unknownShape = normalizeExternalSnapshot({ foo: 'bar' }, 'test', 'IMPORTED');
  assert.equal(unknownShape.ok, false);

  const report = normalizeExternalSnapshot(
    {
      capture_at: '2026-11-28T14:00:00Z',
      baseline: 'RS-DESIGN-0.4.1',
      counts: {
        works: 175,
        done: 55,
        verified: 4,
        accepted: 95,
        hold_pending: 21,
        needs_ron: 8,
        open_verifier_queue: 48,
        sessions: 10,
        active_locks: 2,
      },
    },
    'http://127.0.0.1:8814/report.json',
    'CONNECTED'
  );

  assert.equal(report.ok, true);
  if (report.ok) {
    assert.equal(report.snapshot.counts.totalWorks, 175);
    assert.equal(report.snapshot.counts.activeLocks, 2);
    assert.equal(report.snapshot.meta.dataMode, 'CONNECTED');
    assert.equal(report.snapshot.meta.freshness, 'FRESH');
  }
});

test('searchSnapshot finds cross-domain entities by unified IDs', () => {
  const b03 = searchSnapshot(DEMO_SNAPSHOT, 'B03');
  assert.ok(b03.some((r) => r.type === 'BLOCK' && r.id === 'B03'));

  const gap01 = searchSnapshot(DEMO_SNAPSHOT, 'GAP01');
  assert.ok(gap01.some((r) => r.type === 'GAP' && r.id === 'GAP01'));

  const ow14 = searchSnapshot(DEMO_SNAPSHOT, 'OW14');
  assert.ok(ow14.some((r) => r.type === 'WORKFLOW' && r.id === 'OW14'));
});

test('resolveInspectorDetail generates cross-module links without losing Work ID', () => {
  const detail = resolveInspectorDetail(DEMO_SNAPSHOT, { type: 'WORK', id: 'WRK-Q0-AUTH-001' });
  assert.ok(detail);
  assert.equal(detail.id, 'WRK-Q0-AUTH-001');
  assert.ok(detail.crossLinks.some((l) => l.moduleId === 'M02_DECISIONS'));
  assert.ok(detail.crossLinks.some((l) => l.moduleId === 'M04_AI_FLEET'));
  assert.ok(detail.crossLinks.some((l) => l.moduleId === 'M07_VERIFICATION'));
});

test('Report exporters produce valid CSV, JSON, and HTML with provenance', () => {
  const csv = buildReportCsv(DEMO_SNAPSHOT, 'ARCHITECTURE');
  assert.ok(csv.includes('BLOCK_ID,NAME,LAYER'));
  assert.ok(csv.includes('NO_EXPLICIT_PREFIX_FOUND'));

  const jsonStr = buildReportJson(DEMO_SNAPSHOT, 'EXECUTIVE_BRIEF');
  const parsed = JSON.parse(jsonStr);
  assert.equal(parsed.provenance.global_e2e_coverage, 'NOT_SCORABLE');
  assert.equal(parsed.counts.totalWorks, 170);

  const html = buildReportHtml(DEMO_SNAPSHOT, 'EXECUTIVE_BRIEF');
  assert.ok(html.includes('RON-SHO System Control Center'));
  assert.ok(html.includes('GAP01'));
});

test('Vietnam UTC+7 timestamp formatters convert ISO and audit windows deterministically', () => {
  assert.equal(formatVietnamTime('2026-11-28T12:34:00Z (19:34 ICT)'), '28/11/2026 · 19:34 (+07)');
  assert.equal(formatAuditWindowVN('2026-11-28T12:31Z–12:34Z'), '28/11/2026 · 19:31–19:34 (+07)');
  assert.equal(formatVietnamTime(null), 'UNKNOWN');
  assert.equal(DEMO_SNAPSHOT.meta.host, 'RON-LOCAL-NODE');
});

test('Report exporters v2 support domain scope, automation tasks, all 7 modes and Markdown', () => {
  const mockAuto = {
    summary: { total_routes: 14, active_routes: 14, partial_routes: 0, hooks_total: 6, hooks_verified: 6, windows_tasks_total: 2, windows_tasks_ready: 1, windows_tasks_disabled: 0, windows_tasks_error: 1, daemons_online: 4, daemons_total: 4 },
    windows_tasks: [{ TaskName: 'RON_AIOS_B08_3AM_Evolution', State: 'Ready', LastRun: '2026-12-15', NextRun: '2026-12-16', LastResult: 1 }],
    routes: [{ route_code: 'AUTO-01', name_vi: 'Morning Brief', owner_block: 'B02', trigger_code: 'CRON', lifecycle_state: 'ACTIVE' }],
  };
  const md = buildReportMarkdown(DEMO_SNAPSHOT, 'OPERATIONAL', { scope: 'SYS', automation: mockAuto });
  assert.ok(md.includes('RON_AIOS_B08_3AM_Evolution'));
  assert.ok(md.includes('System Control'));
  const aiJson = JSON.parse(buildReportJson(DEMO_SNAPSHOT, 'WORK_AI', { scope: 'AI' }));
  assert.equal(aiJson.domain_scope, 'AI');
  assert.equal(aiJson.blocks.length, 0);
  assert.ok(aiJson.sessions.length > 0);
  const opCsv = buildReportCsv(DEMO_SNAPSHOT, 'OPERATIONAL', { scope: 'SYS', automation: mockAuto });
  assert.ok(opCsv.includes('WINDOWS_TASK'));
  assert.ok(opCsv.includes('RON_AIOS_B08_3AM_Evolution'));
  const htmlDark = buildReportHtml(DEMO_SNAPSHOT, 'OPERATIONAL', { scope: 'SYS', theme: 'dark', automation: mockAuto });
  assert.ok(htmlDark.includes('#0B0D11'));
  assert.ok(htmlDark.includes('RON_AIOS_B08_3AM_Evolution'));
});

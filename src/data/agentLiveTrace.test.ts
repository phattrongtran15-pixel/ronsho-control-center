import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_SOURCE_LIST,
  CONCRETE_AI_SOURCES,
  DEMO_TOTAL_DB_ROWS,
  buildOperationalExplanationVi,
  computeTraceStats,
  evaluateTraceCompliance,
  exportTracesToCsv,
  filterTraceRecords,
  generateDemoTraceRecords,
  shortenActorId,
  sortTraceRecords,
} from './agentLiveTrace';

test('Demo generator covers all 10 concrete AI sources (11 sidebar filters including ALL AI) with unique trace IDs', () => {
  const page1 = generateDemoTraceRecords(0, 150);
  const page2 = generateDemoTraceRecords(150, 150);
  assert.equal(page1.length, 150);
  assert.equal(page2.length, 150);
  assert.equal(AI_SOURCE_LIST.length, 11);

  const ids = new Set([...page1, ...page2].map((r) => r.trace_id));
  assert.equal(ids.size, 300);

  const stats = computeTraceStats(page1);
  assert.equal(stats.total, 150);
  assert.equal(stats.byAi['ALL AI'], 150);
  for (const src of CONCRETE_AI_SOURCES) {
    assert.ok(stats.byAi[src] > 0, `Expected non-zero count for ${src}`);
  }
  assert.equal(stats.success + stats.running + stats.errBlk, 150);
});

test('filterTraceRecords filters cleanly by AI source, status, anomalies, env, action, time window, and search query', () => {
  const baseMs = Date.UTC(2026, 11, 6, 10, 30, 0);
  const rows = generateDemoTraceRecords(0, 150, baseMs);

  const onlyAntigravity = filterTraceRecords(
    rows,
    { aiSource: 'ANTIGRAVITY', statusFilter: 'ALL STATUS', env: 'ALL', action: 'ALL', timeWindow: '', searchQuery: '' },
    baseMs
  );
  assert.ok(onlyAntigravity.length > 0);
  assert.equal(onlyAntigravity.every((r) => r.ai_source === 'ANTIGRAVITY'), true);

  const onlyAnomalies = filterTraceRecords(
    rows,
    { aiSource: 'ALL AI', statusFilter: 'ANOMALIES', env: 'ALL', action: 'ALL', timeWindow: '', searchQuery: '' },
    baseMs
  );
  assert.ok(onlyAnomalies.length > 0);
  assert.equal(onlyAnomalies.every((r) => r.anomaly_count > 0), true);

  const last24h = filterTraceRecords(
    rows,
    { aiSource: 'ALL AI', statusFilter: 'ALL STATUS', env: 'ALL', action: 'ALL', timeWindow: '1', searchQuery: '' },
    baseMs
  );
  assert.ok(last24h.length > 0 && last24h.length < rows.length);

  const searchWork = filterTraceRecords(
    rows,
    { aiSource: 'ALL AI', statusFilter: 'ALL STATUS', env: 'ALL', action: 'ALL', timeWindow: '', searchQuery: 'WRK-2026-A2A-01' },
    baseMs
  );
  assert.ok(searchWork.length > 0);
  assert.equal(searchWork.every((r) => r.work_id === 'WRK-2026-A2A-01'), true);
});

test('buildOperationalExplanationVi translates trace into readable Vietnamese operational sentence', () => {
  const [first] = generateDemoTraceRecords(0, 10);
  const text = buildOperationalExplanationVi(first);
  assert.ok(text.includes(first.ai_source));
  assert.ok(text.includes(first.tool));
  assert.ok(text.includes(first.target));
  assert.ok(text.includes(`${first.duration_ms}ms`));
});

test('exportTracesToCsv emits UTF-8 BOM and preserves Vietnamese headers and rows', () => {
  const sample = generateDemoTraceRecords(0, 5);
  const csv = exportTracesToCsv(sample);
  assert.equal(csv.startsWith('\uFEFF'), true);
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 6);
  assert.ok(lines[0].includes('TRACE_ID,AI,ENV,ACTOR_ID,CHAT_NAME'));
  assert.ok(csv.includes(sample[0].trace_id));
  assert.ok(csv.includes('Trợ lý'));
});

test('shortenActorId abbreviates long actor IDs cleanly and pagination caps at DEMO_TOTAL_DB_ROWS', () => {
  assert.equal(shortenActorId('SHORT_ID', 15), 'SHORT_ID');
  const short = shortenActorId('ACTOR-ANTIGRAVITY-LOCAL-01', 15);
  assert.ok(short.includes('…'));
  assert.ok(short.length <= 15);

  const tail = generateDemoTraceRecords(DEMO_TOTAL_DB_ROWS - 10, 500);
  assert.equal(tail.length, 10);
});

test('evaluateTraceCompliance detects NO_PLATFORM_CHAT_ID, TOOL_OUT_OF_SCOPE, VERIFY_NO_T24, and passes clean rows', () => {
  const rows = generateDemoTraceRecords(0, 20);
  // Row 0 is a clean ANTIGRAVITY OPS row with valid fencing_token and actor_id
  const cleanReport = evaluateTraceCompliance(rows[0]);
  assert.equal(cleanReport.verdict, 'PASS');
  assert.equal(cleanReport.passedCount, 5);
  assert.equal(cleanReport.scorePct, 100);

  // Row 2 is the CODEX RUNNING VERIFY row with UNKNOWN actor & out-of-scope a2a.verify tool
  const anomalyReport = evaluateTraceCompliance(rows[2]);
  assert.equal(anomalyReport.verdict, 'FAIL');
  assert.equal(anomalyReport.aiHouseAnomalies.some((a) => a.code === 'NO_PLATFORM_CHAT_ID'), true);
  assert.equal(anomalyReport.ronshoAnomalies.some((a) => a.code === 'VERIFY_NO_T24'), true);
  assert.equal(anomalyReport.ronshoAnomalies.some((a) => a.code === 'TOOL_OUT_OF_SCOPE'), true);
});

test('sortTraceRecords orders logs cleanly across TIME_DESC, DURATION_DESC, ANOMALY_FIRST, and AI_SOURCE_ASC', () => {
  const rows = generateDemoTraceRecords(0, 40);

  const byDuration = sortTraceRecords(rows, 'DURATION_DESC');
  for (let i = 1; i < byDuration.length; i += 1) {
    assert.ok((byDuration[i - 1].duration_ms ?? -1) >= (byDuration[i].duration_ms ?? -1));
  }

  const byAnomaly = sortTraceRecords(rows, 'ANOMALY_FIRST');
  assert.ok(byAnomaly[0].anomaly_count >= byAnomaly[byAnomaly.length - 1].anomaly_count);
  assert.ok(byAnomaly[0].anomaly_count > 0);

  const byAi = sortTraceRecords(rows, 'AI_SOURCE_ASC');
  assert.equal(byAi[0].ai_source, 'ANTIGRAVITY');
  for (let i = 1; i < byAi.length; i += 1) {
    assert.ok(byAi[i - 1].ai_source.localeCompare(byAi[i].ai_source) <= 0);
  }

  const byTime = sortTraceRecords(rows, 'TIME_DESC');
  for (let i = 1; i < byTime.length; i += 1) {
    assert.ok(Date.parse(byTime[i - 1].timestamp_iso) >= Date.parse(byTime[i].timestamp_iso));
  }
});

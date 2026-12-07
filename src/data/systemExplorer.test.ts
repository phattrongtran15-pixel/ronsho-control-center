import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_12_SERVICES,
  MOCK_EXPLORER_FOLDERS,
  MOCK_EXPLORER_FUNCTIONS,
  MOCK_EXPLORER_REPORTS,
  applyServicePingResult,
  computeUptimePercent,
  createMockGatusHealthPayload,
  filterExplorerFolders,
  filterExplorerFunctions,
  filterExplorerReports,
  resolveProjectServiceBinding,
  toggleChecklistItem,
} from './systemExplorer';

test('CANONICAL_12_SERVICES exposes all 12 live RON-SHO services in order', () => {
  assert.equal(CANONICAL_12_SERVICES.length, 12);
  assert.equal(CANONICAL_12_SERVICES[0].portLabel, ':8001 / Funnel');
  assert.equal(CANONICAL_12_SERVICES[1].name, 'Gatus Health Monitor');
  assert.equal(CANONICAL_12_SERVICES[2].portLabel, ':8768');
  assert.equal(CANONICAL_12_SERVICES[11].name, 'Visual Lego Studio');
});

test('computeUptimePercent returns null for empty history (TruthGuard UNKNOWN != 0)', () => {
  assert.equal(computeUptimePercent([]), null);
  assert.equal(
    computeUptimePercent([
      { timestamp_utc: '2026-12-07T00:00:00Z', ok: true, latency_ms: 10 },
      { timestamp_utc: '2026-12-07T00:01:00Z', ok: false, latency_ms: null },
      { timestamp_utc: '2026-12-07T00:02:00Z', ok: true, latency_ms: 15 },
      { timestamp_utc: '2026-12-07T00:03:00Z', ok: true, latency_ms: 12 },
    ]),
    75
  );
});

test('applyServicePingResult updates target service status, latency and appends Gatus tick', () => {
  const payload = createMockGatusHealthPayload();
  const updated = applyServicePingResult(payload.services, {
    service_id: 'srv-exec-router-8788',
    reachable: true,
    status: 'ONLINE',
    http_status: 200,
    latency_ms: 21,
    checked_at_utc: '2026-12-07T04:00:00.000Z',
    detail_vi: 'HTTP 200 OK',
  });
  const router = updated.find((s) => s.id === 'srv-exec-router-8788');
  assert.ok(router);
  assert.equal(router.lastStatus, 'ONLINE');
  assert.equal(router.lastLatencyMs, 21);
  assert.equal(router.history.length, 20);
  assert.equal(router.history[19].latency_ms, 21);
});

test('applyServicePingResult preserves history when reachable is null (UNKNOWN)', () => {
  const payload = createMockGatusHealthPayload();
  const beforeLen = payload.services[0].history.length;
  const updated = applyServicePingResult(payload.services, {
    service_id: 'srv-bridge-8001',
    reachable: null,
    status: 'UNKNOWN',
    http_status: null,
    latency_ms: null,
    checked_at_utc: '2026-12-07T04:00:00.000Z',
    detail_vi: 'Chưa mở endpoint ping trên Bridge',
  });
  assert.equal(updated[0].lastStatus, 'UNKNOWN');
  assert.equal(updated[0].history.length, beforeLen);
});

test('filterExplorerFolders, Functions, and Reports match query and block/status filters accurately', () => {
  assert.equal(MOCK_EXPLORER_FOLDERS.folders.length, 8);
  assert.equal(filterExplorerFolders(MOCK_EXPLORER_FOLDERS.folders, 'b01_bootstrap').length, 1);
  assert.equal(filterExplorerFolders(MOCK_EXPLORER_FOLDERS.folders, 'SERVICE_REGISTRY').length, 1);

  assert.equal(filterExplorerFunctions(MOCK_EXPLORER_FUNCTIONS.files, '', 'B01').length, 4);
  assert.equal(filterExplorerFunctions(MOCK_EXPLORER_FUNCTIONS.files, 'BootstrapSoulManager').length, 1);

  assert.equal(filterExplorerReports(MOCK_EXPLORER_REPORTS.reports, 'PURGE').length, 1);
  assert.equal(filterExplorerReports(MOCK_EXPLORER_REPORTS.reports, '', 'MISSING').length, 0);
});

test('toggleChecklistItem adds and removes IDs cleanly', () => {
  const s1 = toggleChecklistItem({ checkedIds: [], updatedAtUtc: null }, 'srv-gatus-8767', '2026-12-07T04:00:00Z');
  assert.deepEqual(s1.checkedIds, ['srv-gatus-8767']);
  const s2 = toggleChecklistItem(s1, 'srv-gatus-8767', '2026-12-07T04:01:00Z');
  assert.deepEqual(s2.checkedIds, []);
});

test('resolveProjectServiceBinding maps Visual Lego Studio and MARK projects to canonical ports', () => {
  const lego = resolveProjectServiceBinding({
    id: 'PRJ-VISUAL-LEGO-STUDIO',
    code: 'LEGO',
    name: 'Visual Lego Studio',
  });
  assert.equal(lego.portLabel, ':8798');
  assert.equal(lego.url, 'http://127.0.0.1:8798/');

  const mark = resolveProjectServiceBinding({
    id: 'PRJ-MARK-COPILOT',
    code: 'MARK',
    name: 'MARK Supply Chain',
  });
  assert.equal(mark.portLabel, ':5190 / :8449');
  assert.equal(mark.tailscaleUrl, 'https://ronaios.tailf358c7.ts.net:8449/');
});

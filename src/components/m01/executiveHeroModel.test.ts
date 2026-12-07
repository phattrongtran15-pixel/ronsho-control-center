import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExecutiveHeroModel,
  formatSourceRevision,
  formatVaultNodeLabel,
} from './executiveHeroModel';

test('formatVaultNodeLabel extracts clean basename and parent folder from Windows vault path', () => {
  const res = formatVaultNodeLabel(
    'C:\\Users\\phatt\\AppData\\Local\\RON_AIOS_VAULT\\current_truth\\AIOS.db'
  );
  assert.equal(res.shortLabel, 'AIOS.db (current_truth)');
  assert.equal(
    res.fullValue,
    'C:\\Users\\phatt\\AppData\\Local\\RON_AIOS_VAULT\\current_truth\\AIOS.db'
  );
});

test('formatVaultNodeLabel extracts clean hostname from HTTPS bridge URL', () => {
  const res = formatVaultNodeLabel('https://ronaios.tailf358c7.ts.net/api/v2');
  assert.equal(res.shortLabel, 'ronaios.tailf358c7.ts.net');
  assert.equal(res.fullValue, 'https://ronaios.tailf358c7.ts.net/api/v2');
});

test('formatVaultNodeLabel returns UNKNOWN for blank host (TruthGuard)', () => {
  assert.equal(formatVaultNodeLabel('').shortLabel, 'UNKNOWN');
  assert.equal(formatVaultNodeLabel(null).shortLabel, 'UNKNOWN');
});

test('formatSourceRevision hides synthetic LIVE_AIOS_DB sentinel instead of faking Git HEAD', () => {
  const liveWal = formatSourceRevision('LIVE_AIOS_DB', true, false, 'vi');
  assert.equal(liveWal.isGitSha, false);
  assert.equal(liveWal.label, 'Nguồn dữ liệu');
  assert.equal(liveWal.value, 'AIOS.db · WAL');
  assert.equal(liveWal.copyable, undefined);

  const realSha = formatSourceRevision('63aaf861d9c4b2a1', true, false, 'vi');
  assert.equal(realSha.isGitSha, true);
  assert.equal(realSha.label, 'Git HEAD');
  assert.equal(realSha.value, '63aaf861d9');
  assert.equal(realSha.copyable, '63aaf861d9c4b2a1');
});

test('buildExecutiveHeroModel produces natural human Vietnamese copy in LIVE healthy state with T4 queue', () => {
  const model = buildExecutiveHeroModel({
    locale: 'vi',
    isDemo: false,
    pulseIsHealthy: true,
    pulseStatusLabel: 'ONLINE',
    p0Count: 0,
    needsRon: 3,
    totalWorks: 425,
    openVerifierQueue: 0,
    totalBlocks: 10,
    driftBlocksCount: 0,
  });

  assert.equal(model.statusTone, 'accent');
  assert.match(model.verdictTitle, /3 hồ sơ đang chờ anh Ron duyệt/);
  assert.ok(!model.verdictTitle.includes('LIVE AIOS.db ·'));
  assert.ok(!model.verdictBody.includes('0 GP-07 · 0 Block lệch SHA'));
  assert.equal(model.pillars.length, 4);
  assert.equal(model.pillars[0].value, 'ONLINE');
  assert.equal(model.pillars[1].value, '425 Work');
  assert.equal(model.pillars[2].value, '3 hồ sơ');
  assert.equal(model.pillars[3].value, '10/10 chuẩn');
});

test('buildExecutiveHeroModel preserves UNKNOWN when live counts are null (TruthGuard)', () => {
  const model = buildExecutiveHeroModel({
    locale: 'vi',
    isDemo: false,
    pulseIsHealthy: true,
    pulseStatusLabel: 'ONLINE',
    p0Count: 0,
    needsRon: null,
    totalWorks: null,
    openVerifierQueue: null,
    totalBlocks: null,
    driftBlocksCount: 0,
  });

  assert.equal(model.statusTone, 'nominal');
  assert.equal(model.pillars[1].value, 'UNKNOWN');
  assert.equal(model.pillars[2].value, 'UNKNOWN');
  assert.equal(model.pillars[3].value, 'UNKNOWN');
});

test('buildExecutiveHeroModel elevates alert tone when P0 blockers or unhealthy bridge exist', () => {
  const model = buildExecutiveHeroModel({
    locale: 'vi',
    isDemo: false,
    pulseIsHealthy: false,
    pulseStatusLabel: 'DEGRADED',
    p0Count: 2,
    needsRon: 3,
    totalWorks: 425,
    openVerifierQueue: 1,
    totalBlocks: 10,
    driftBlocksCount: 1,
  });

  assert.equal(model.statusTone, 'alert');
  assert.match(model.verdictTitle, /2 lỗ hổng P0/);
  assert.equal(model.pillars[0].tone, 'alert');
  assert.equal(model.pillars[3].tone, 'alert');
  assert.equal(model.pillars[3].value, '1 lệch SHA');
});

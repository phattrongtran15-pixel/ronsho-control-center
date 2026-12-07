import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SNAPSHOT } from './demoSnapshot';
import {
  applyDecisionAction,
  batchAutoApproveEligible,
  buildAutomationPlan,
  computeDecisionQueueStats,
} from './decisionWorkflow';

test('buildAutomationPlan marks P0 governance conflicts as manual-only and P1 items as auto-eligible', () => {
  const p0 = DEMO_SNAPSHOT.decisions.find((d) => d.priority === 'P0');
  const p1 = DEMO_SNAPSHOT.decisions.find((d) => d.priority === 'P1');
  assert.ok(p0 && p1);

  const p0Plan = buildAutomationPlan(p0);
  const p1Plan = buildAutomationPlan(p1);

  assert.equal(p0Plan.autoEligible, false);
  assert.equal(p1Plan.autoEligible, true);
  assert.equal(p0Plan.pipelineStepsVi.length, 3);
  assert.ok(p0Plan.recommendedActor.endsWith('_EXEC'));
});

test('applyDecisionAction handles APPROVE, REJECT, DELEGATE, and RESET cleanly', () => {
  const dec = DEMO_SNAPSHOT.decisions[0];
  let records = applyDecisionAction({}, dec, 'APPROVE', { nowIso: '2026-12-06T12:00:00Z' });
  assert.equal(records[dec.id].status, 'APPROVED');
  assert.match(records[dec.id].automationSummaryVi, /Đã duyệt/);

  records = applyDecisionAction(records, dec, 'DELEGATE', {
    delegatedTo: 'CODEX_EXEC',
    nowIso: '2026-12-06T12:01:00Z',
  });
  assert.equal(records[dec.id].status, 'DELEGATED');
  assert.equal(records[dec.id].delegatedTo, 'CODEX_EXEC');

  records = applyDecisionAction(records, dec, 'REJECT', { nowIso: '2026-12-06T12:02:00Z' });
  assert.equal(records[dec.id].status, 'REJECTED');

  records = applyDecisionAction(records, dec, 'RESET');
  assert.equal(records[dec.id], undefined);
});

test('batchAutoApproveEligible approves all pending P1 dossiers while strictly holding P0 dossiers', () => {
  const { next, approvedIds } = batchAutoApproveEligible({}, DEMO_SNAPSHOT.decisions, '2026-12-06T12:05:00Z');
  const p1Count = DEMO_SNAPSHOT.decisions.filter((d) => d.priority === 'P1').length;
  const p0Count = DEMO_SNAPSHOT.decisions.filter((d) => d.priority === 'P0').length;

  assert.equal(approvedIds.length, p1Count);
  const stats = computeDecisionQueueStats(DEMO_SNAPSHOT.decisions, next);
  assert.equal(stats.approved, p1Count);
  assert.equal(stats.pending, p0Count);
  assert.equal(stats.pendingP0Count, p0Count);
  assert.equal(stats.eligibleAutoCount, 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SNAPSHOT } from './demoSnapshot';
import { runA2AAutoVerifySweep } from './a2aAutoVerify';

test('runA2AAutoVerifySweep auto-clears routine items and strictly escalates only risk/P0 items to Ron', () => {
  const result = runA2AAutoVerifySweep(
    DEMO_SNAPSHOT.decisions,
    DEMO_SNAPSHOT.verifications,
    '2026-12-07T06:00:00.000Z'
  );

  assert.equal(
    result.totalScanned,
    DEMO_SNAPSHOT.decisions.length + DEMO_SNAPSHOT.verifications.length
  );
  assert.equal(result.autoVerifiedCount + result.escalatedRiskCount, result.totalScanned);

  // Every P0 decision MUST be escalated to Ron
  const p0Decisions = DEMO_SNAPSHOT.decisions.filter((d) => d.priority === 'P0');
  for (const d of p0Decisions) {
    assert.ok(
      result.escalatedDecisionIds.includes(d.id),
      `Expected P0 decision ${d.id} to be escalated to Ron`
    );
  }

  // Non-P0 P1 decisions without governance conflict are auto-cleared by A2A pipeline
  assert.ok(result.autoClearedDecisionIds.length > 0);

  // Cross-family violations or blocked verifications are escalated; compliant ones auto-cleared
  const escalatedVer = result.items.filter(
    (i) => i.sourceType === 'VERIFICATION' && i.outcome === 'ESCALATED_RISK_TO_RON'
  );
  const expectedEscalatedVer = DEMO_SNAPSHOT.verifications.filter(
    (v) => v.independentFamilyCheck !== 'PASS' || v.verdict === 'BLOCKED'
  );
  assert.equal(escalatedVer.length, expectedEscalatedVer.length);
});

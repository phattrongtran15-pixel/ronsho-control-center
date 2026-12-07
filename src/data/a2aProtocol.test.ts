import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrchestrationRun,
  cancelA2ATask,
  checkCrossFamilyGp07,
  computeTimelineBars,
  createCoreExecAgents,
  createDemoA2ADataset,
  formatDurationMs,
  retryDlqItem,
  validateAgentCardConformance,
} from './a2aProtocol';

test('GRP-EXEC-CORE demo dataset contains all 6 required AI actors with exact metadata', () => {
  const ds = createDemoA2ADataset();
  assert.equal(ds.group.group_id, 'GRP-EXEC-CORE');
  assert.equal(ds.group.max_hop, 4);
  assert.equal(ds.group.lead_actor_id, 'GEMINI_EXEC');
  assert.equal(ds.agents.length, 6);

  const ids = ds.agents.map((a) => a.actor_id);
  assert.deepEqual(ids, [
    'GEMINI_EXEC',
    'CHATGPT_EXEC',
    'ANTIGRAVITY_EXEC',
    'KILO_EXEC',
    'CODEX_EXEC',
    'OPENCLAW_EXEC',
  ]);

  const openclaw = ds.agents.find((a) => a.actor_id === 'OPENCLAW_EXEC')!;
  assert.equal(openclaw.model_family, 'OPENCLAW_MULTI');
  assert.equal(openclaw.transport, 'A2A_JSONRPC_ASYNC');
  assert.equal(openclaw.return_immediately, true);
  assert.ok(openclaw.endpoint.includes(':18789/a2a/v1'));

  for (const agent of ds.agents) {
    assert.equal(agent.isolation_contract.task_in_artifact_out_only, true);
    assert.equal(agent.isolation_contract.no_shared_internal_tools, true);
    assert.equal(agent.isolation_contract.max_hop, 4);
  }
});

test('validateAgentCardConformance passes valid agents and catches isolation violations', () => {
  const [gemini] = createCoreExecAgents();
  const ok = validateAgentCardConformance(gemini);
  assert.equal(ok.valid, true);
  assert.equal(ok.checks.every((c) => c.passed), true);

  const broken = {
    ...gemini,
    isolation_contract: {
      ...gemini.isolation_contract,
      no_shared_internal_tools: false,
    },
  };
  const fail = validateAgentCardConformance(broken);
  assert.equal(fail.valid, false);
});

test('checkCrossFamilyGp07 enforces cross-family independence between builder and verifier', () => {
  assert.equal(checkCrossFamilyGp07('Google', 'OpenAI').allowed, true);
  assert.equal(checkCrossFamilyGp07('Multi', 'OpenAI').allowed, true);
  assert.equal(checkCrossFamilyGp07('Google', 'Google').allowed, false);
  assert.equal(checkCrossFamilyGp07('OpenAI', 'OpenAI').allowed, false);
});

test('cancelA2ATask and retryDlqItem update dataset tasks, dlq_items, and wire_events accurately', () => {
  const ds = createDemoA2ADataset();
  const initialWire = ds.summary.wire_events;
  const initialDlq = ds.summary.dlq_items;

  const afterCancel = cancelA2ATask(ds, 'TSK-A2A-9041');
  const canceledTask = afterCancel.tasks.find((t) => t.task_id === 'TSK-A2A-9041')!;
  assert.equal(canceledTask.state, 'TASK_STATE_CANCELED');
  assert.equal(afterCancel.summary.wire_events, initialWire + 1);

  const afterRetry = retryDlqItem(afterCancel, 'DLQ-881');
  assert.equal(afterRetry.summary.dlq_items, initialDlq - 1);
  assert.equal(afterRetry.dlq.some((d) => d.dlq_id === 'DLQ-881'), false);
  assert.equal(afterRetry.tasks.length, ds.tasks.length + 1);
  assert.equal(afterRetry.summary.wire_events, initialWire + 2);
});

test('buildOrchestrationRun respects max_hop <= 4, ends with CODEX_EXEC GP-07, and produces valid Gantt geometry', () => {
  const agents = createCoreExecAgents();
  const run = buildOrchestrationRun('Kiểm thử gateway OpenClaw 18789 và ký biên lai GP-07', agents, 1);

  assert.equal(run.trace.max_hop, 4);
  assert.ok(run.trace.used_hops <= 4);
  assert.equal(run.trace.lead_actor_id, 'GEMINI_EXEC');
  assert.equal(run.trace.verifier_actor_id, 'CODEX_EXEC');
  assert.equal(run.trace.spans.length, 4);
  assert.equal(run.trace.spans[2].to_actor, 'CODEX_EXEC');
  assert.equal(run.trace.spans[2].stage, 3);
  assert.equal(run.trace.spans[3].stage, 4);

  const bars = computeTimelineBars(run.trace);
  assert.equal(bars.length, 4);
  for (const bar of bars) {
    assert.ok(bar.leftPct >= 0 && bar.leftPct <= 100);
    assert.ok(bar.widthPct > 0 && bar.leftPct + bar.widthPct <= 100.01);
  }
  assert.equal(formatDurationMs(450), '450ms');
  assert.equal(formatDurationMs(2350), '2.35s');
});

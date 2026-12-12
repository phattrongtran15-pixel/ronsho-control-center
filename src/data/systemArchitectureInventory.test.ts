import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterBlockDependencies,
  partitionAssetIssues,
  type OperationalAssetIssueCandidate,
} from './systemArchitectureInventory.ts';

test('filterBlockDependencies splits incoming and outgoing AST and SOP edges for a block', () => {
  const graph = {
    ast_edges: [
      { source: 'B01', target: 'B07', count: 5 },
      { source: 'B03', target: 'B07', count: 3 },
      { source: 'B07', target: 'B04', count: 2 },
    ],
    sop_edges: [
      { source: 'B01', target: 'B04', sops: ['SOP-01'] },
      { source: 'B06', target: 'B07', sops: ['SOP-06'] },
    ],
  };

  const b07 = filterBlockDependencies(graph, 'B07');
  assert.equal(b07.incomingAst.length, 2);
  assert.equal(b07.outgoingAst.length, 1);
  assert.equal(b07.incomingSop.length, 1);
  assert.equal(b07.outgoingSop.length, 0);

  const all = filterBlockDependencies(graph, 'ALL');
  assert.equal(all.outgoingAst.length, 3);
  assert.equal(all.outgoingSop.length, 2);
});

test('partitionAssetIssues keeps Hash Drift and Flow gaps in SYS-03 and delegates Service/Worker to SYS-04', () => {
  const rows: OperationalAssetIssueCandidate[] = [
    { id: 'svc-1', group: 'SERVICE', status: 'DEGRADED', issue: true },
    { id: 'dmn-1', group: 'DAEMON', status: 'DEGRADED', issue: true },
    { id: 'wrk-1', group: 'WORKER', status: 'DEGRADED', issue: true },
    { id: 'skl-1', group: 'SKILL', status: 'HASH_DRIFT', issue: true },
    { id: 'flw-1', group: 'FLOW', status: 'P0', issue: true },
    { id: 'skl-2', group: 'SKILL', status: 'VERIFIED', issue: false },
  ];

  const { assetIntegrityIssues, delegatedToRadarCount } = partitionAssetIssues(rows);
  assert.equal(delegatedToRadarCount, 3);
  assert.deepEqual(
    assetIntegrityIssues.map((r) => r.id),
    ['skl-1', 'flw-1']
  );
});

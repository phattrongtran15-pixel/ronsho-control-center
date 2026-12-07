import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKEND_CLUSTERS,
  BUTTON_API_CONTRACTS,
  PILLAR_ORDER,
  auditBackendClusters,
} from './backendArchitectureSpec';

test('Every backend cluster implements all 5 mandatory pillars with zero cross-cluster table write collisions', () => {
  const summary = auditBackendClusters(BACKEND_CLUSTERS, BUTTON_API_CONTRACTS);

  assert.equal(summary.totalClusters, BACKEND_CLUSTERS.length);
  assert.equal(summary.fivePillarCompleteCount, BACKEND_CLUSTERS.length);
  assert.deepEqual(summary.sharedTableCollisions, []);
  assert.equal(summary.totalButtonContracts, BUTTON_API_CONTRACTS.length);
  assert.equal(
    summary.boundVerifiedCount + summary.fallbackReadyCount + summary.pendingAllocatorCount,
    BUTTON_API_CONTRACTS.length
  );

  for (const cluster of BACKEND_CLUSTERS) {
    for (const pillar of PILLAR_ORDER) {
      assert.ok(cluster.pillars[pillar].ownerModule.length > 0);
      assert.ok(cluster.pillars[pillar].artifacts.length > 0);
    }
    assert.ok(cluster.preJournalFile.endsWith('.wal'));
    assert.ok(cluster.bootStateKey.startsWith('boot.'));
  }
});

test('Every UI Button-to-API contract references a valid backend cluster across all 3 workspace domains', () => {
  const clusterIds = new Set(BACKEND_CLUSTERS.map((c) => c.id));
  const domainsCovered = new Set(BUTTON_API_CONTRACTS.map((b) => b.domainId));

  assert.equal(domainsCovered.has('REPORTS'), true);
  assert.equal(domainsCovered.has('AI_WORKSPACE'), true);
  assert.equal(domainsCovered.has('PROJECTS'), true);

  for (const contract of BUTTON_API_CONTRACTS) {
    assert.ok(
      clusterIds.has(contract.clusterId),
      `Button contract ${contract.id} references unknown cluster ${contract.clusterId}`
    );
    assert.ok(contract.endpoint.length > 0);
    assert.ok(contract.preJournalKey.length > 0);
  }
});

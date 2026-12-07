import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_MODULE_TAXONOMY,
  MODULE_CLUSTERS,
  WORKSPACE_DOMAINS,
  getCanonicalModuleIndex,
  getClusterMeta,
  getModulesByCluster,
  getModulesByDomain,
  getModuleWorkspaceDomain,
} from './moduleTaxonomy';

test('RONSHO-CENTER CONTROL taxonomy organizes 14 canonical modules across 3 top-level workspace domains', () => {
  assert.equal(WORKSPACE_DOMAINS.length, 3);
  assert.deepEqual(
    WORKSPACE_DOMAINS.map((d) => d.id),
    ['REPORTS', 'AI_WORKSPACE', 'PROJECTS']
  );
  assert.deepEqual(
    WORKSPACE_DOMAINS.map((d) => d.shortCode),
    ['SYS', 'AI', 'PRJ']
  );

  assert.equal(MODULE_CLUSTERS.length, 6);
  assert.equal(CANONICAL_MODULE_TAXONOMY.length, 14);

  const codes = new Set(CANONICAL_MODULE_TAXONOMY.map((m) => m.code));
  const domainIds = new Set(CANONICAL_MODULE_TAXONOMY.map((m) => m.domainId));
  assert.equal(codes.size, 14);
  assert.equal(domainIds.size, 14);

  assert.deepEqual(
    getModulesByDomain('REPORTS').map((m) => m.id),
    [
      'M01_EXECUTIVE',
      'M02_DECISIONS',
      'M03_WORK',
      'M06_RUNTIME_OPS',
      'M08_ARCHITECTURE',
      'M10_KNOWLEDGE',
      'M16_SELF_HEALTH',
      'M11_REPORTS',
    ]
  );
  assert.deepEqual(
    getModulesByDomain('AI_WORKSPACE').map((m) => m.id),
    ['M17_AI_STEWARD', 'M18_AI_NOTES', 'M04_AI_FLEET', 'M12_A2A_INSPECTOR', 'M14_AGENT_LIVE_TRACE']
  );
  assert.deepEqual(
    getModulesByDomain('PROJECTS').map((m) => m.id),
    ['M15_PROJECT_HUB']
  );
});

test('Merged aliases, System Control placement, Self-Health sheet, AI Platform & Agent to Agent resolve cleanly', () => {
  const reportStudio = CANONICAL_MODULE_TAXONOMY.find((m) => m.id === 'M11_REPORTS');
  assert.equal(reportStudio?.workspaceDomain, 'REPORTS');
  assert.equal(reportStudio?.clusterId, 'PUB');
  assert.equal(reportStudio?.domainId, 'SYS-07');

  const selfHealth = CANONICAL_MODULE_TAXONOMY.find((m) => m.id === 'M16_SELF_HEALTH');
  assert.equal(selfHealth?.workspaceDomain, 'REPORTS');
  assert.equal(selfHealth?.clusterId, 'OBS');
  assert.equal(selfHealth?.domainId, 'SYS-08');

  assert.equal(getModuleWorkspaceDomain('M03_WORK'), 'REPORTS');
  assert.equal(getModuleWorkspaceDomain('M10_KNOWLEDGE'), 'REPORTS');
  assert.equal(getModuleWorkspaceDomain('M16_SELF_HEALTH'), 'REPORTS');
  assert.equal(getModuleWorkspaceDomain('M17_AI_STEWARD'), 'AI_WORKSPACE');
  assert.equal(getModuleWorkspaceDomain('M18_AI_NOTES'), 'AI_WORKSPACE');
  assert.equal(getModuleWorkspaceDomain('M15_PROJECT_HUB'), 'PROJECTS');

  assert.equal(getModuleWorkspaceDomain('M13_A2A_FLEET_COMMAND'), 'AI_WORKSPACE');
  assert.equal(
    getCanonicalModuleIndex('M13_A2A_FLEET_COMMAND'),
    getCanonicalModuleIndex('M04_AI_FLEET')
  );

  assert.equal(getModulesByCluster('PUB').map((m) => m.id)[0], 'M11_REPORTS');
  assert.equal(getClusterMeta('AI_PLATFORM').domainId, 'AI_WORKSPACE');
  assert.equal(getClusterMeta('AI_CORE').labelVi, 'Agent to Agent');
  assert.equal(getCanonicalModuleIndex('M01_EXECUTIVE'), 0);
});

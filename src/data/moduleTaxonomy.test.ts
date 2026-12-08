import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CANONICAL_MODULE_TAXONOMY,
  WORKSPACE_DOMAINS,
  getCanonicalModuleIndex,
  getClusterMeta,
  getClustersByDomain,
  getModuleWorkspaceDomain,
  getModulesByDomain,
} from './moduleTaxonomy';

test('RONSHO-CENTER CONTROL taxonomy organizes 13 canonical modules across 3 standardized domains (System, AI, Project)', () => {
  assert.equal(WORKSPACE_DOMAINS.length, 3);
  assert.deepEqual(
    WORKSPACE_DOMAINS.map((d) => d.labelVi),
    ['System', 'AI', 'Project']
  );

  // System has exactly 4 Top Models: Work Control, Mission Control, Asset Control, Kiến trúc Control
  const systemTopModels = getClustersByDomain('REPORTS');
  assert.deepEqual(
    systemTopModels.map((c) => c.id),
    ['TOP_WORK', 'TOP_MISSION', 'TOP_ASSET', 'TOP_ARCH']
  );
  assert.deepEqual(
    systemTopModels.map((c) => c.labelVi),
    ['Work Control', 'Mission Control', 'Asset Control', 'Kiến trúc Control']
  );

  // AI has 1 streamlined Top Model: AI Chat (1 single module)
  const aiTopModels = getClustersByDomain('AI_WORKSPACE');
  assert.deepEqual(aiTopModels.map((c) => c.id), ['AI_CHAT']);
  const aiModules = getModulesByDomain('AI_WORKSPACE');
  assert.equal(aiModules.length, 1);
  assert.equal(aiModules[0].id, 'M17_AI_STEWARD');

  // Project remains preserved with 3 modules
  const prjModules = getModulesByDomain('PROJECTS');
  assert.equal(prjModules.length, 3);
  assert.deepEqual(
    prjModules.map((m) => m.id),
    ['M15_PROJECT_HUB', 'M10_KNOWLEDGE', 'M11_REPORTS']
  );

  assert.equal(CANONICAL_MODULE_TAXONOMY.length, 13);
});

test('Legacy aliases resolve cleanly to standardized domains and canonical indices', () => {
  assert.equal(getModuleWorkspaceDomain('M09_ASSETS'), 'REPORTS');
  assert.equal(getModuleWorkspaceDomain('M12_A2A_INSPECTOR'), 'REPORTS');
  assert.equal(getModuleWorkspaceDomain('M04_AI_FLEET'), 'REPORTS');
  assert.equal(getModuleWorkspaceDomain('M18_AI_NOTES'), 'AI_WORKSPACE');
  assert.equal(getModuleWorkspaceDomain('M17_AI_STEWARD'), 'AI_WORKSPACE');
  assert.equal(getClusterMeta('TOP_WORK').domainId, 'REPORTS');
  assert.equal(getClusterMeta('AI_CHAT').domainId, 'AI_WORKSPACE');
  assert.equal(getCanonicalModuleIndex('M18_AI_NOTES'), getCanonicalModuleIndex('M17_AI_STEWARD'));
  assert.equal(getCanonicalModuleIndex('M14_AGENT_LIVE_TRACE'), getCanonicalModuleIndex('M04_AI_FLEET'));
});

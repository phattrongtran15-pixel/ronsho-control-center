import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addProjectTask,
  approveRonTask,
  clearAllProjects,
  createInitialProjectHubState,
  createProject,
  deleteProject,
  deserializeProjectHubState,
  importProjectsFromJson,
  loadSampleProject,
  moveProjectTask,
  serializeProjectHubState,
} from './projectHub';

test('Project Hub initializes intentionally empty by default', () => {
  const initial = createInitialProjectHubState();
  assert.equal(initial.version, 1);
  assert.equal(initial.projects.length, 0);
});

test('createProject validates inputs, normalizes code, and prevents duplicates', () => {
  const empty = createInitialProjectHubState();
  const invalid = createProject(empty, { code: 'A1', name: '   ' });
  assert.equal(invalid.ok, false);

  const created = createProject(empty, {
    code: 'erp core',
    name: 'ERP Core Migration',
    initialTaskTitle: 'Migrate ledger schema',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  assert.equal(created.project.code, 'ERP-CORE');
  assert.equal(created.project.tasks.length, 1);
  assert.equal(created.state.projects.length, 1);

  const dup = createProject(created.state, { code: 'ERP-CORE', name: 'Duplicate' });
  assert.equal(dup.ok, false);
});

test('Moving a task to DONE triggers A2A Auto-Verify or Ron T4 escalation based on risk level', () => {
  const empty = createInitialProjectHubState();
  const res = createProject(empty, { code: 'OPS', name: 'Ops Portal' });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const lowTask = addProjectTask(res.state, res.project.id, {
    title: 'Update docs',
    riskLevel: 'LOW',
  });
  assert.equal(lowTask.ok, true);
  if (!lowTask.ok) return;

  const highTask = addProjectTask(lowTask.state, res.project.id, {
    title: 'Rotate prod DB secret',
    riskLevel: 'HIGH',
  });
  assert.equal(highTask.ok, true);
  if (!highTask.ok) return;

  // LOW risk DONE -> auto-verified by A2A
  const lowMoved = moveProjectTask(highTask.state, res.project.id, lowTask.task.id, 'DONE');
  assert.equal(lowMoved.pipelineEvent?.autoRoutedTo, 'A2A_VERIFY');
  assert.equal(lowMoved.pipelineEvent?.verdict, 'AUTO_VERIFIED');

  // HIGH risk DONE -> auto-escalated to RON_T4
  const highMoved = moveProjectTask(lowMoved.state, res.project.id, highTask.task.id, 'DONE');
  assert.equal(highMoved.pipelineEvent?.autoRoutedTo, 'RON_T4');
  assert.equal(highMoved.pipelineEvent?.verdict, 'ESCALATED_RISK');

  const escalated = highMoved.state.projects[0].tasks.find((t) => t.id === highTask.task.id);
  assert.equal(escalated?.needsRon, true);

  // Ron T4 approval clears needsRon
  const approved = approveRonTask(highMoved.state, res.project.id, highTask.task.id);
  const finalTask = approved.projects[0].tasks.find((t) => t.id === highTask.task.id);
  assert.equal(finalTask?.needsRon, false);
  assert.equal(finalTask?.a2aVerdict, 'RON_ACCEPTED');
});

test('JSON import, sample loader, deletion, serialization, and reset-to-empty work cleanly', () => {
  const empty = createInitialProjectHubState();
  const badJson = importProjectsFromJson(empty, '{invalid');
  assert.equal(badJson.ok, false);

  const imported = importProjectsFromJson(
    empty,
    JSON.stringify([
      {
        code: 'CRM-V2',
        name: 'CRM v2 Launch',
        tasks: [{ title: 'Wire webhook', riskLevel: 'MEDIUM' }],
      },
    ])
  );
  assert.equal(imported.ok, true);
  if (!imported.ok) return;
  assert.equal(imported.importedCount, 1);
  assert.equal(imported.state.projects[0].tasks.length, 1);

  const withSample = loadSampleProject(imported.state);
  assert.equal(withSample.projects.length, 2);

  const roundTripped = deserializeProjectHubState(serializeProjectHubState(withSample));
  assert.equal(roundTripped.projects.length, 2);

  const afterDelete = deleteProject(roundTripped, roundTripped.projects[0].id);
  assert.equal(afterDelete.projects.length, 1);

  const cleared = clearAllProjects();
  assert.equal(cleared.projects.length, 0);
});

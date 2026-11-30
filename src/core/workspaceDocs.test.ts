import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WORKSPACE_DOCS,
  createBlankDocument,
  filterSlashCommands,
  serializeDocumentForAi,
} from './workspaceDocs';

test('filterSlashCommands returns 2 tiers with AI suggestions above Basic blocks', () => {
  const all = filterSlashCommands('/');
  assert.ok(all.ai.length >= 3);
  assert.ok(all.basic.length >= 5);

  const p0Only = filterSlashCommands('/p0');
  assert.equal(p0Only.ai.length, 1);
  assert.equal(p0Only.ai[0].id, 'ai-audit-p0');
  assert.equal(p0Only.basic.length, 0);

  const todoOnly = filterSlashCommands('/todo');
  assert.equal(todoOnly.basic.length, 1);
  assert.equal(todoOnly.basic[0].blockType, 'todo');
});

test('createBlankDocument creates a valid document with UTC+7 timestamp and starter block', () => {
  const doc = createBlankDocument('meeting');
  assert.ok(doc.id.startsWith('doc-'));
  assert.equal(doc.category, 'meeting');
  assert.equal(doc.fullWidth, false);
  assert.ok(doc.updatedAt.includes('(+07)'));
  assert.equal(doc.blocks.length, 1);
});

test('serializeDocumentForAi renders markdown representation with heading and todos', () => {
  const md = serializeDocumentForAi(DEFAULT_WORKSPACE_DOCS[0]);
  assert.ok(md.startsWith('# '));
  assert.ok(md.includes('## 1.'));
  assert.ok(md.includes('- [ ]'));
  assert.ok(md.includes('- [x]'));
});

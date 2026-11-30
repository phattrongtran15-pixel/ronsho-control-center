import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHORTCUT_GROUPS,
  filterShortcutGroups,
  getAllShortcutCommands,
} from './shortcutsCatalog';

test('SHORTCUT_GROUPS has unique IDs, codes, and complete bilingual labels', () => {
  const all = getAllShortcutCommands();
  assert.ok(all.length >= 12, 'Expected comprehensive command catalog');

  const ids = new Set(all.map((c) => c.id));
  const codes = new Set(all.map((c) => c.code));
  assert.equal(ids.size, all.length, 'Shortcut IDs must be unique');
  assert.equal(codes.size, all.length, 'Shortcut codes must be unique');

  for (const cmd of all) {
    assert.ok(cmd.actionVi.trim().length > 0, `${cmd.id} missing Vietnamese action`);
    assert.ok(cmd.actionEn.trim().length > 0, `${cmd.id} missing English action`);
    assert.ok(cmd.keys.length > 0, `${cmd.id} missing key combo tokens`);
  }
});

test('filterShortcutGroups matches by key combo, code, and bilingual action text', () => {
  assert.equal(filterShortcutGroups('').length, SHORTCUT_GROUPS.length);

  const ctrlK = filterShortcutGroups('ctrl+k');
  assert.equal(ctrlK.length, 1);
  assert.equal(ctrlK[0].commands[0].id, 'cmd-palette');

  const gChord = filterShortcutGroups('G→0');
  assert.equal(gChord.length, 1);
  assert.equal(gChord[0].commands[0].id, 'nav-m10');

  const focusEn = filterShortcutGroups('Focus Mode');
  assert.equal(focusEn.length, 1);
  assert.equal(focusEn[0].commands[0].id, 'ws-focus');

  const deepFocusKey = filterShortcutGroups('alt+z');
  assert.equal(deepFocusKey.length, 1);
  assert.equal(deepFocusKey[0].commands[0].id, 'ws-deep-focus');

  const deepFocusText = filterShortcutGroups('Deep Focus');
  assert.equal(deepFocusText.length, 1);
  assert.equal(deepFocusText[0].commands[0].id, 'ws-deep-focus');

  const noHit = filterShortcutGroups('zzzz-nonexistent-combo');
  assert.equal(noHit.length, 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { isEditableTarget, resolveShortcutAction, type ShortcutKeyInput } from './shortcutMatcher.ts';

function makeInput(overrides: Partial<ShortcutKeyInput>): ShortcutKeyInput {
  return {
    key: '',
    code: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    isInputFocused: false,
    gChordActive: false,
    ...overrides,
  };
}

test('Alt+1 through Alt+9 navigate directly to M01 through M09 and Ctrl+1..0 stay native browser shortcuts', () => {
  assert.deepEqual(resolveShortcutAction(makeInput({ key: '1', altKey: true })), {
    type: 'NAVIGATE_MODULE',
    moduleId: 'M01_EXECUTIVE',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: '2', altKey: true })), {
    type: 'NAVIGATE_MODULE',
    moduleId: 'M02_DECISIONS',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: '6', altKey: true })), {
    type: 'NAVIGATE_MODULE',
    moduleId: 'M06_RUNTIME_OPS',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: '9', altKey: true })), {
    type: 'NAVIGATE_MODULE',
    moduleId: 'M09_ASSETS',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: '1', ctrlKey: true })), {
    type: 'NONE',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: '0', ctrlKey: true })), {
    type: 'NONE',
  });
});

test('Alt+0 navigates to M11 Report Studio', () => {
  assert.deepEqual(resolveShortcutAction(makeInput({ key: '0', altKey: true })), {
    type: 'NAVIGATE_MODULE',
    moduleId: 'M11_REPORTS',
  });
});

test('UI toggle shortcuts map Settings, Inspector, Sidebar, Palette, and Deep Focus', () => {
  assert.deepEqual(resolveShortcutAction(makeInput({ key: ',', ctrlKey: true })), {
    type: 'TOGGLE_SETTINGS',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: 'i', ctrlKey: true })), {
    type: 'TOGGLE_INSPECTOR',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: ']' })), {
    type: 'TOGGLE_INSPECTOR',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: '[' })), {
    type: 'TOGGLE_SIDEBAR',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: 'b', ctrlKey: true })), {
    type: 'TOGGLE_SIDEBAR',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: 'k', ctrlKey: true })), {
    type: 'TOGGLE_COMMAND_PALETTE',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: 'z', altKey: true })), {
    type: 'TOGGLE_DEEP_FOCUS',
  });
});

test('G-chord sequence remains compatible for M01..M11', () => {
  assert.deepEqual(resolveShortcutAction(makeInput({ key: 'g' })), {
    type: 'START_G_CHORD',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: '4', gChordActive: true })), {
    type: 'NAVIGATE_MODULE',
    moduleId: 'M04_AI_FLEET',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: 'r', gChordActive: true })), {
    type: 'NAVIGATE_MODULE',
    moduleId: 'M11_REPORTS',
  });
});

test('Input focus blocks unmodified hotkeys and Ctrl+I while keeping Ctrl+K, Ctrl+,, and Escape active', () => {
  assert.deepEqual(resolveShortcutAction(makeInput({ key: ']', isInputFocused: true })), {
    type: 'NONE',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: 'i', ctrlKey: true, isInputFocused: true })), {
    type: 'NONE',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: 'k', ctrlKey: true, isInputFocused: true })), {
    type: 'TOGGLE_COMMAND_PALETTE',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: ',', ctrlKey: true, isInputFocused: true })), {
    type: 'TOGGLE_SETTINGS',
  });
  assert.deepEqual(resolveShortcutAction(makeInput({ key: 'Escape', isInputFocused: true })), {
    type: 'DISMISS_TOP_LAYER',
  });
  assert.equal(isEditableTarget({ tagName: 'INPUT' } as unknown as EventTarget), true);
  assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: false } as unknown as EventTarget), false);
});

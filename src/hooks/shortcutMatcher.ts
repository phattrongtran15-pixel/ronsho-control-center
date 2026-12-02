import type { ModuleId } from '../types/controlCenter';

export const SHORTCUT_MODULE_ORDER: readonly ModuleId[] = [
  'M01_EXECUTIVE',
  'M02_DECISIONS',
  'M03_WORK',
  'M04_AI_FLEET',
  'M05_SAFETY_LOCKS',
  'M06_RUNTIME_OPS',
  'M07_VERIFICATION',
  'M08_ARCHITECTURE',
  'M09_ASSETS',
  'M10_KNOWLEDGE',
  'M11_REPORTS',
];

export interface ShortcutKeyInput {
  key: string;
  code?: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  isInputFocused: boolean;
  gChordActive: boolean;
}

export type ShortcutAction =
  | { type: 'NAVIGATE_MODULE'; moduleId: ModuleId }
  | { type: 'TOGGLE_COMMAND_PALETTE' }
  | { type: 'TOGGLE_SETTINGS' }
  | { type: 'TOGGLE_INSPECTOR' }
  | { type: 'TOGGLE_SIDEBAR' }
  | { type: 'TOGGLE_THEME' }
  | { type: 'TOGGLE_FOCUS' }
  | { type: 'TOGGLE_DEEP_FOCUS' }
  | { type: 'TOGGLE_SHORTCUTS_OVERLAY' }
  | { type: 'HISTORY_BACK' }
  | { type: 'HISTORY_FORWARD' }
  | { type: 'DISMISS_TOP_LAYER' }
  | { type: 'START_G_CHORD' }
  | { type: 'NONE' };

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = (el.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
}

export function resolveShortcutAction(input: ShortcutKeyInput): ShortcutAction {
  const { key, code, ctrlKey, metaKey, altKey, shiftKey, isInputFocused, gChordActive } = input;
  const mod = ctrlKey || metaKey;
  const lower = key.toLowerCase();

  // Command Palette: Ctrl/Cmd + K
  if (mod && !altKey && lower === 'k') {
    return { type: 'TOGGLE_COMMAND_PALETTE' };
  }

  // Settings Workspace: Ctrl/Cmd + ,
  if (mod && !altKey && key === ',') {
    return { type: 'TOGGLE_SETTINGS' };
  }

  // Direct Module Navigation: Ctrl/Cmd + 1..9 -> M01..M09, Ctrl/Cmd + 0 -> M10
  if (mod && !altKey && !shiftKey) {
    if (/^[1-9]$/.test(key)) {
      const target = SHORTCUT_MODULE_ORDER[Number(key) - 1];
      if (target) return { type: 'NAVIGATE_MODULE', moduleId: target };
    }
    if (key === '0') {
      return { type: 'NAVIGATE_MODULE', moduleId: 'M10_KNOWLEDGE' };
    }
  }

  // Direct jump to M11 Report Studio: Alt + 0
  if (altKey && !mod && !shiftKey && (key === '0' || code === 'Digit0')) {
    return { type: 'NAVIGATE_MODULE', moduleId: 'M11_REPORTS' };
  }

  // Toggle Inspector Panel: Ctrl/Cmd + I (when not editing text)
  if (mod && !altKey && !shiftKey && lower === 'i' && !isInputFocused) {
    return { type: 'TOGGLE_INSPECTOR' };
  }

  // Toggle Sidebar: Ctrl/Cmd + B (when not editing text)
  if (mod && !altKey && !shiftKey && lower === 'b' && !isInputFocused) {
    return { type: 'TOGGLE_SIDEBAR' };
  }

  // Deep Focus Mode: Alt + Z
  if (altKey && !mod && (lower === 'z' || code === 'KeyZ')) {
    return { type: 'TOGGLE_DEEP_FOCUS' };
  }

  // Session History Navigation: Alt + Left / Right
  if (altKey && !mod && key === 'ArrowLeft') {
    return { type: 'HISTORY_BACK' };
  }
  if (altKey && !mod && key === 'ArrowRight') {
    return { type: 'HISTORY_FORWARD' };
  }

  // Layered Escape Dismissal
  if (key === 'Escape') {
    return { type: 'DISMISS_TOP_LAYER' };
  }

  // Everything below requires non-input focus and no Ctrl/Cmd/Alt modifiers
  if (isInputFocused || mod || altKey) {
    return { type: 'NONE' };
  }

  // Active G -> [1..9 | 0 | R] chord resolution
  if (gChordActive) {
    if (/^[1-9]$/.test(key)) {
      const target = SHORTCUT_MODULE_ORDER[Number(key) - 1];
      if (target) return { type: 'NAVIGATE_MODULE', moduleId: target };
    }
    if (key === '0') {
      return { type: 'NAVIGATE_MODULE', moduleId: 'M10_KNOWLEDGE' };
    }
    if (lower === 'r') {
      return { type: 'NAVIGATE_MODULE', moduleId: 'M11_REPORTS' };
    }
  }

  if (key === '?') {
    return { type: 'TOGGLE_SHORTCUTS_OVERLAY' };
  }

  if (key === '[') {
    return { type: 'TOGGLE_SIDEBAR' };
  }

  if (key === ']') {
    return { type: 'TOGGLE_INSPECTOR' };
  }

  if (shiftKey && lower === 't') {
    return { type: 'TOGGLE_THEME' };
  }

  if (shiftKey && lower === 'f') {
    return { type: 'TOGGLE_FOCUS' };
  }

  if (!shiftKey && lower === 'g' && !gChordActive) {
    return { type: 'START_G_CHORD' };
  }

  return { type: 'NONE' };
}

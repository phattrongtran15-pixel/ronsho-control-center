import { useEffect, useRef } from 'react';
import type { ModuleId } from '../types/controlCenter';
import { isEditableTarget, resolveShortcutAction } from './shortcutMatcher';

export interface GlobalShortcutHandlers {
  onNavigateModule: (moduleId: ModuleId) => void;
  onToggleCommandPalette: () => void;
  onToggleSettings: () => void;
  onToggleInspector: () => void;
  onToggleSidebar: () => void;
  onToggleTheme: () => void;
  onToggleFocus: () => void;
  onToggleDeepFocus: () => void;
  onToggleShortcutsOverlay: () => void;
  onHistoryBack: () => void;
  onHistoryForward: () => void;
  onDismissTopLayer: () => void;
  chordWindowMs?: number;
}

export function useGlobalShortcuts(handlers: GlobalShortcutHandlers): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const gChordActiveRef = useRef(false);
  const gChordTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const clearChord = () => {
      gChordActiveRef.current = false;
      if (gChordTimerRef.current !== null) {
        window.clearTimeout(gChordTimerRef.current);
        gChordTimerRef.current = null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const action = resolveShortcutAction({
        key: e.key,
        code: e.code,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        shiftKey: e.shiftKey,
        isInputFocused: isEditableTarget(e.target),
        gChordActive: gChordActiveRef.current,
      });

      if (action.type === 'NONE') return;

      const h = handlersRef.current;

      if (action.type === 'START_G_CHORD') {
        gChordActiveRef.current = true;
        if (gChordTimerRef.current !== null) {
          window.clearTimeout(gChordTimerRef.current);
        }
        gChordTimerRef.current = window.setTimeout(() => {
          gChordActiveRef.current = false;
          gChordTimerRef.current = null;
        }, h.chordWindowMs ?? 900);
        return;
      }

      clearChord();

      if (action.type !== 'DISMISS_TOP_LAYER') {
        e.preventDefault();
      }

      switch (action.type) {
        case 'NAVIGATE_MODULE':
          h.onNavigateModule(action.moduleId);
          break;
        case 'TOGGLE_COMMAND_PALETTE':
          h.onToggleCommandPalette();
          break;
        case 'TOGGLE_SETTINGS':
          h.onToggleSettings();
          break;
        case 'TOGGLE_INSPECTOR':
          h.onToggleInspector();
          break;
        case 'TOGGLE_SIDEBAR':
          h.onToggleSidebar();
          break;
        case 'TOGGLE_THEME':
          h.onToggleTheme();
          break;
        case 'TOGGLE_FOCUS':
          h.onToggleFocus();
          break;
        case 'TOGGLE_DEEP_FOCUS':
          h.onToggleDeepFocus();
          break;
        case 'TOGGLE_SHORTCUTS_OVERLAY':
          h.onToggleShortcutsOverlay();
          break;
        case 'HISTORY_BACK':
          h.onHistoryBack();
          break;
        case 'HISTORY_FORWARD':
          h.onHistoryForward();
          break;
        case 'DISMISS_TOP_LAYER':
          h.onDismissTopLayer();
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearChord();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);
}

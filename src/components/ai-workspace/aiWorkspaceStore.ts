import { useCallback, useEffect, useState } from 'react';
import { MORE_TOOLS_CATALOG, type AiWorkspaceMainTab, type MoreToolId } from './aiWorkspaceTypes';

export const AI_PINS_STORAGE_KEY = 'ronsho_ai_workspace_pins_v1';
export const AI_ACTIVE_STATE_KEY = 'ronsho_ai_workspace_state_v1';
export const AI_PINS_EVENT = 'ronsho:ai-pins-changed';
export const AI_NAV_EVENT = 'ronsho:ai-nav-changed';
export const AI_SESSIONS_EVENT = 'ronsho:ai-sessions-changed';

const VALID_TOOL_IDS = new Set<string>(MORE_TOOLS_CATALOG.map((t) => t.id));

export interface AiWorkspaceNavState {
  tab: AiWorkspaceMainTab;
  activeTool: MoreToolId | null;
  activeSessionId: string | null;
  workspaceId: string;
  branch: string;
  linkedWorkRef: string | null;
}

const DEFAULT_NAV_STATE: AiWorkspaceNavState = {
  tab: 'comm',
  activeTool: null,
  activeSessionId: null,
  workspaceId: 'System_AIOS',
  branch: 'master',
  linkedWorkRef: null,
};

export function readPinnedTools(): MoreToolId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AI_PINS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is MoreToolId => typeof x === 'string' && VALID_TOOL_IDS.has(x));
  } catch {
    return [];
  }
}

export function writePinnedTools(next: MoreToolId[], syncBackend = true): void {
  if (typeof window === 'undefined') return;
  const dedup = Array.from(new Set(next)).filter((id) => VALID_TOOL_IDS.has(id));
  try {
    window.localStorage.setItem(AI_PINS_STORAGE_KEY, JSON.stringify(dedup));
    window.dispatchEvent(new CustomEvent(AI_PINS_EVENT, { detail: dedup }));
  } catch {
    /* ignore storage quota */
  }
  if (syncBackend) {
    void fetch('/api/v1/workspace/ui-preferences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preferences: { ai_workspace_pins: dedup } }),
    }).catch(() => {});
  }
}

export async function hydratePinnedToolsFromBackend(): Promise<MoreToolId[]> {
  const local = readPinnedTools();
  try {
    const resp = await fetch('/api/v1/workspace/ui-preferences', { cache: 'no-store' });
    if (!resp.ok) return local;
    const data = (await resp.json()) as { preferences?: { ai_workspace_pins?: unknown } };
    const remote = data?.preferences?.ai_workspace_pins;
    if (local.length === 0 && Array.isArray(remote)) {
      const valid = remote.filter((x): x is MoreToolId => typeof x === 'string' && VALID_TOOL_IDS.has(x));
      if (valid.length > 0) {
        writePinnedTools(valid, false);
        return valid;
      }
    }
  } catch {
    /* ignore offline */
  }
  return local;
}

export function readAiNavState(): AiWorkspaceNavState {
  if (typeof window === 'undefined') return DEFAULT_NAV_STATE;
  try {
    const raw = window.sessionStorage.getItem(AI_ACTIVE_STATE_KEY);
    if (!raw) return DEFAULT_NAV_STATE;
    const parsed = JSON.parse(raw) as Partial<AiWorkspaceNavState>;
    return {
      tab: parsed.tab === 'note' || parsed.tab === 'more' ? parsed.tab : 'comm',
      activeTool: parsed.activeTool && VALID_TOOL_IDS.has(parsed.activeTool) ? parsed.activeTool : null,
      activeSessionId: typeof parsed.activeSessionId === 'string' ? parsed.activeSessionId : null,
      workspaceId: typeof parsed.workspaceId === 'string' && parsed.workspaceId ? parsed.workspaceId : 'System_AIOS',
      branch: typeof parsed.branch === 'string' && parsed.branch ? parsed.branch : 'master',
      linkedWorkRef: typeof parsed.linkedWorkRef === 'string' ? parsed.linkedWorkRef : null,
    };
  } catch {
    return DEFAULT_NAV_STATE;
  }
}

export function updateAiNavState(patch: Partial<AiWorkspaceNavState>): AiWorkspaceNavState {
  const next: AiWorkspaceNavState = { ...readAiNavState(), ...patch };
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(AI_ACTIVE_STATE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(AI_NAV_EVENT, { detail: next }));
    } catch {
      /* ignore */
    }
  }
  return next;
}

export function notifyAiSessionsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AI_SESSIONS_EVENT));
  }
}

export function useAiWorkspaceNavigation() {
  const [pinnedIds, setPinnedIds] = useState<MoreToolId[]>(() => readPinnedTools());
  const [navState, setNavState] = useState<AiWorkspaceNavState>(() => readAiNavState());

  useEffect(() => {
    const syncPins = () => setPinnedIds(readPinnedTools());
    const syncNav = () => setNavState(readAiNavState());
    void hydratePinnedToolsFromBackend().then((res) => setPinnedIds(res));
    window.addEventListener(AI_PINS_EVENT, syncPins);
    window.addEventListener('storage', syncPins);
    window.addEventListener(AI_NAV_EVENT, syncNav);
    return () => {
      window.removeEventListener(AI_PINS_EVENT, syncPins);
      window.removeEventListener('storage', syncPins);
      window.removeEventListener(AI_NAV_EVENT, syncNav);
    };
  }, []);

  const togglePin = useCallback((toolId: MoreToolId) => {
    const current = readPinnedTools();
    const exists = current.includes(toolId);
    const next = exists ? current.filter((id) => id !== toolId) : [...current, toolId];
    writePinnedTools(next, true);
    setPinnedIds(next);
  }, []);

  const navigateTab = useCallback((tab: AiWorkspaceMainTab, activeTool: MoreToolId | null = null) => {
    setNavState(updateAiNavState({ tab, activeTool }));
  }, []);

  const selectSession = useCallback((sessionId: string | null, extra?: Partial<AiWorkspaceNavState>) => {
    setNavState(updateAiNavState({ tab: 'comm', activeTool: null, activeSessionId: sessionId, ...extra }));
  }, []);

  return { pinnedIds, navState, togglePin, navigateTab, selectSession, updateAiNavState };
}

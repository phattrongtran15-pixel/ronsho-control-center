import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEMO_SNAPSHOT } from '../data/demoSnapshot';
import { normalizeExternalSnapshot } from '../data/adapter';
import { useSettings } from './SettingsContext';
import { useAiosAdapter } from './AiosAdapterContext';
import { useGlobalShortcuts } from '../hooks/useGlobalShortcuts';
import {
  CANONICAL_MODULE_TAXONOMY,
  type ModuleClusterId,
  type WorkspaceDomainId,
} from '../data/moduleTaxonomy';
import type {
  ControlCenterSnapshot,
  DensityMode,
  InspectorSelection,
  ModuleId,
  ThemeMode,
} from '../types/controlCenter';

export interface ModuleMetadata {
  id: ModuleId;
  code: string;
  domainId: string;
  workspaceDomain: WorkspaceDomainId;
  reportCode: string;
  clusterId: ModuleClusterId;
  label: string;
  shortLabel: string;
  group: string;
  groupKey: string;
  description: string;
}

export const MODULE_CATALOG: ModuleMetadata[] = [...CANONICAL_MODULE_TAXONOMY];

/**
 * Backward-compatible alias resolution for merged legacy module IDs.
 * Keeps all cross-links, keyboard shortcuts, and existing unit tests 100% functional.
 */
export function resolveCanonicalModuleRoute(moduleId: ModuleId): {
  moduleId: ModuleId;
  subTab: string | null;
} {
  if (moduleId === 'M02_DECISIONS' || moduleId === 'M07_VERIFICATION') {
    return { moduleId: 'M03_WORK', subTab: moduleId === 'M07_VERIFICATION' ? 'GP07' : 'DECISIONS' };
  }
  if (
    moduleId === 'M04_AI_FLEET' ||
    moduleId === 'M05_SAFETY_LOCKS' ||
    moduleId === 'M06_RUNTIME_OPS' ||
    moduleId === 'M12_A2A_INSPECTOR' ||
    moduleId === 'M13_A2A_FLEET_COMMAND'
  ) {
    return { moduleId: 'M16_SELF_HEALTH', subTab: null };
  }
  if (moduleId === 'M18_AI_NOTES') {
    return { moduleId: 'M17_AI_STEWARD', subTab: null };
  }
  return { moduleId, subTab: null };
}

interface HistoryEntry {
  moduleId: ModuleId;
  selection: InspectorSelection | null;
  subTab?: string | null;
}

interface ControlCenterContextValue {
  snapshot: ControlCenterSnapshot;
  activeModule: ModuleId;
  activeSubTab: string | null;
  selection: InspectorSelection | null;
  inspectorOpen: boolean;
  inspectorWidth: number;
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  theme: ThemeMode;
  density: DensityMode;
  presentationMode: boolean;
  focusMode: boolean;
  deepFocusMode: boolean;
  favorites: ModuleId[];
  commandPaletteOpen: boolean;
  importModalOpen: boolean;
  isRefreshing: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  navigate: (
    moduleId: ModuleId,
    nextSelection?: InspectorSelection | null,
    openInspector?: boolean,
    subTabOverride?: string | null
  ) => void;
  selectEntity: (sel: InspectorSelection | null, openInspector?: boolean) => void;
  goBack: () => void;
  goForward: () => void;
  setInspectorOpen: (open: boolean) => void;
  setInspectorWidth: (width: number) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  toggleTheme: () => void;
  setDensity: (density: DensityMode) => void;
  togglePresentationMode: () => void;
  toggleFocusMode: () => void;
  toggleDeepFocusMode: () => void;
  setDeepFocusMode: (enabled: boolean) => void;
  toggleFavorite: (moduleId: ModuleId) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setImportModalOpen: (open: boolean) => void;
  refreshSnapshot: () => Promise<void>;
  importSnapshotJson: (jsonText: string, sourceLabel: string) => { ok: boolean; error?: string };
  switchToDemoMode: () => void;
  connectToEndpoint: (baseUrl: string) => Promise<{ ok: boolean; error?: string }>;
}

const ControlCenterContext = createContext<ControlCenterContextValue | null>(null);

const STORAGE_KEYS = {
  sidebar: 'ronsho_cc_sidebar_collapsed',
  inspectorWidth: 'ronsho_cc_inspector_width',
  favorites: 'ronsho_cc_favorites_v2',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const VALID_MODULE_IDS = new Set<string>([
  ...MODULE_CATALOG.map((m) => m.id),
  'M05_SAFETY_LOCKS',
  'M07_VERIFICATION',
  'M09_ASSETS',
  'M13_A2A_FLEET_COMMAND',
]);

function parseModuleFromHash(): ModuleId | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#\/?/, '').split(/[?#&]/)[0]?.trim();
  if (!raw) return null;
  if (raw === 'M16_SELF_HEALTH_CONTRACT') return 'M16_SELF_HEALTH';
  if (VALID_MODULE_IDS.has(raw)) return raw as ModuleId;
  return null;
}

export const ControlCenterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    settings,
    resolvedTheme,
    settingsOpen,
    shortcutsOverlayOpen,
    openSettings,
    closeSettings,
    openShortcutsOverlay,
    closeShortcutsOverlay,
    updateSettings,
    toggleDarkLight,
  } = useSettings();

  const {
    config: bridgeConfig,
    liveSnapshot,
    isHydratingLive,
    refreshLiveSnapshot,
  } = useAiosAdapter();

  const [localSnapshot, setLocalSnapshot] = useState<ControlCenterSnapshot>(DEMO_SNAPSHOT);
  const snapshot: ControlCenterSnapshot =
    bridgeConfig.mode === 'LIVE' && liveSnapshot ? liveSnapshot : localSnapshot;
  const setSnapshot = setLocalSnapshot;
  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    const fromHash = parseModuleFromHash();
    const initRoute = resolveCanonicalModuleRoute(fromHash ?? settings.defaultLandingModule ?? 'M01_EXECUTIVE');
    return [{ moduleId: initRoute.moduleId, selection: null, subTab: initRoute.subTab }];
  });
  const [historyIndex, setHistoryIndex] = useState(0);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorWidth, setInspectorWidthState] = useState<number>(() =>
    readStorage<number>(STORAGE_KEYS.inspectorWidth, 360)
  );
  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.sidebar, false)
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [presentationMode, setPresentationMode] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [deepFocusMode, setDeepFocusMode] = useState(false);
  const [favorites, setFavorites] = useState<ModuleId[]>(() =>
    readStorage<ModuleId[]>(STORAGE_KEYS.favorites, [])
  );
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const currentEntry = history[historyIndex] ?? {
    moduleId: 'M01_EXECUTIVE' as ModuleId,
    selection: null,
    subTab: null,
  };
  const activeModule = currentEntry.moduleId;
  const activeSubTab = currentEntry.subTab ?? null;
  const selection = currentEntry.selection;

  const density: DensityMode = presentationMode
    ? 'presentation'
    : settings.layoutDensity === 'spacious'
      ? 'presentation'
      : settings.layoutDensity;

  const navigate = useCallback(
    (
      rawModuleId: ModuleId,
      nextSelection?: InspectorSelection | null,
      openInspector?: boolean,
      subTabOverride?: string | null
    ) => {
      const resolved = resolveCanonicalModuleRoute(rawModuleId);
      const moduleId = resolved.moduleId;
      const subTab = subTabOverride !== undefined ? subTabOverride : resolved.subTab;
      const resolvedSelection = nextSelection === undefined ? selection : nextSelection;
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const last = sliced[sliced.length - 1];
        if (
          last &&
          last.moduleId === moduleId &&
          (last.subTab ?? null) === subTab &&
          last.selection?.id === resolvedSelection?.id &&
          last.selection?.type === resolvedSelection?.type
        ) {
          return sliced;
        }
        return [...sliced, { moduleId, selection: resolvedSelection, subTab }];
      });
      setHistoryIndex((prev) => {
        const sliced = history.slice(0, prev + 1);
        const last = sliced[sliced.length - 1];
        if (
          last &&
          last.moduleId === moduleId &&
          (last.subTab ?? null) === subTab &&
          last.selection?.id === resolvedSelection?.id &&
          last.selection?.type === resolvedSelection?.type
        ) {
          return prev;
        }
        return prev + 1;
      });
      if (openInspector !== undefined) {
        setInspectorOpen(openInspector);
      } else if (nextSelection) {
        setInspectorOpen(true);
      }
      setMobileNavOpen(false);
    },
    [history, historyIndex, selection]
  );

  // Global keyboard shortcut manager hook (Ctrl+1..0, Alt+0, Ctrl+I, Ctrl+B, Ctrl+K, Ctrl+,, G-chords, Alt+Arrows, Esc stack)
  useGlobalShortcuts({
    onNavigateModule: (moduleId) => navigate(moduleId),
    onToggleCommandPalette: () => setCommandPaletteOpen((prev) => !prev),
    onToggleSettings: () => {
      if (settingsOpen) closeSettings();
      else openSettings();
    },
    onToggleInspector: () => setInspectorOpen((prev) => !prev),
    onToggleSidebar: () => {
      setSidebarCollapsedState((prev) => {
        const next = !prev;
        try {
          window.localStorage.setItem(STORAGE_KEYS.sidebar, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    onToggleTheme: toggleDarkLight,
    onToggleFocus: () => setFocusMode((prev) => !prev),
    onToggleDeepFocus: () => {
      setDeepFocusMode((prev) => {
        const next = !prev;
        if (next) setInspectorOpen(false);
        return next;
      });
    },
    onToggleShortcutsOverlay: () => {
      if (shortcutsOverlayOpen) closeShortcutsOverlay();
      else openShortcutsOverlay();
    },
    onHistoryBack: () => setHistoryIndex((idx) => Math.max(0, idx - 1)),
    onHistoryForward: () => setHistoryIndex((idx) => Math.min(history.length - 1, idx + 1)),
    onDismissTopLayer: () => {
      if (shortcutsOverlayOpen) closeShortcutsOverlay();
      else if (settingsOpen) closeSettings();
      else if (commandPaletteOpen) setCommandPaletteOpen(false);
      else if (importModalOpen) setImportModalOpen(false);
      else if (mobileNavOpen) setMobileNavOpen(false);
      else if (inspectorOpen) setInspectorOpen(false);
      else if (deepFocusMode) setDeepFocusMode(false);
      else if (focusMode) setFocusMode(false);
      else if (presentationMode) setPresentationMode(false);
    },
  });

  // FE-P1-10: Keep URL hash synced with activeModule so F5 reload preserves current module
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const targetHash = `#/${activeModule}`;
    if (window.location.hash !== targetHash) {
      try {
        window.history.replaceState(null, '', targetHash);
      } catch {
        window.location.hash = targetHash;
      }
    }
  }, [activeModule]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHashChange = () => {
      const fromHash = parseModuleFromHash();
      if (!fromHash) return;
      const resolved = resolveCanonicalModuleRoute(fromHash);
      if (resolved.moduleId !== activeModule) {
        navigate(resolved.moduleId, null, false, resolved.subTab);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [activeModule, navigate]);

  useEffect(() => {
    document.documentElement.setAttribute('data-deep-focus', deepFocusMode ? 'on' : 'off');
  }, [deepFocusMode]);

  const selectEntity = useCallback(
    (sel: InspectorSelection | null, openInspector = true) => {
      setHistory((prev) => {
        const copy = [...prev];
        copy[historyIndex] = { ...copy[historyIndex], selection: sel };
        return copy;
      });
      if (sel && openInspector) {
        setInspectorOpen(true);
      } else if (!sel) {
        setInspectorOpen(false);
      }
    },
    [historyIndex]
  );

  const goBack = useCallback(() => {
    setHistoryIndex((idx) => Math.max(0, idx - 1));
  }, []);

  const goForward = useCallback(() => {
    setHistoryIndex((idx) => Math.min(history.length - 1, idx + 1));
  }, [history.length]);

  const setInspectorWidth = useCallback((w: number) => {
    const clamped = Math.max(300, Math.min(480, w));
    setInspectorWidthState(clamped);
    try {
      window.localStorage.setItem(STORAGE_KEYS.inspectorWidth, JSON.stringify(clamped));
    } catch {
      // ignore
    }
  }, []);

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setSidebarCollapsedState(collapsed);
    try {
      window.localStorage.setItem(STORAGE_KEYS.sidebar, JSON.stringify(collapsed));
    } catch {
      // ignore
    }
  }, []);

  const setDensity = useCallback(
    (d: DensityMode) => {
      if (d === 'presentation') {
        setPresentationMode(true);
        updateSettings({ layoutDensity: 'spacious' });
      } else {
        setPresentationMode(false);
        updateSettings({ layoutDensity: d });
      }
    },
    [updateSettings]
  );

  const togglePresentationMode = useCallback(() => {
    setPresentationMode((prev) => !prev);
  }, []);

  const toggleFocusMode = useCallback(() => {
    setFocusMode((prev) => !prev);
  }, []);

  const toggleDeepFocusMode = useCallback(() => {
    setDeepFocusMode((prev) => {
      const next = !prev;
      if (next) setInspectorOpen(false);
      return next;
    });
  }, []);

  const toggleFavorite = useCallback((moduleId: ModuleId) => {
    setFavorites((prev) => {
      const next = prev.includes(moduleId) ? prev.filter((id) => id !== moduleId) : [...prev, moduleId];
      try {
        window.localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const connectToEndpoint = useCallback(
    async (baseUrl: string): Promise<{ ok: boolean; error?: string }> => {
      const cleanBase = baseUrl.trim().replace(/\/+$/, '');
      if (!/^https?:\/\//i.test(cleanBase)) {
        return {
          ok: false,
          error: 'URL nguồn phải bắt đầu bằng http:// hoặc https:// (ví dụ: http://127.0.0.1:8814).',
        };
      }

      setIsRefreshing(true);
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 5000);
        const resp = await fetch(`${cleanBase}/report.json`, {
          method: 'GET',
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        window.clearTimeout(timer);

        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status} khi đọc ${cleanBase}/report.json`);
        }
        const json = await resp.json();
        const normalized = normalizeExternalSnapshot(json, `${cleanBase}/report.json`, 'CONNECTED', snapshot);
        if (!normalized.ok) {
          throw new Error(normalized.error);
        }
        normalized.snapshot.meta.connectedBaseUrl = cleanBase;
        setSnapshot(normalized.snapshot);
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.name === 'AbortError'
              ? `Hết thời gian chờ (5s) khi kết nối tới ${cleanBase}/report.json.`
              : `Không kết nối được tới ${cleanBase}/report.json (${err.message}). Giữ nguyên bản dữ liệu gần nhất có nhãn STALE.`
            : 'Lỗi kết nối nguồn không xác định.';
        setSnapshot((prev) => ({
          ...prev,
          meta: {
            ...prev.meta,
            connectedBaseUrl: cleanBase,
            freshness: 'STALE',
            lastError: msg,
          },
        }));
        return { ok: false, error: msg };
      } finally {
        setIsRefreshing(false);
      }
    },
    [snapshot]
  );

  const refreshSnapshot = useCallback(async () => {
    if (bridgeConfig.mode === 'LIVE') {
      await refreshLiveSnapshot();
      return;
    }
    if (snapshot.meta.dataMode === 'CONNECTED') {
      await connectToEndpoint(snapshot.meta.connectedBaseUrl);
      return;
    }
    setIsRefreshing(true);
    await new Promise((r) => window.setTimeout(r, 260));
    setSnapshot((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        lastError: null,
        freshness: prev.meta.dataMode === 'DEMO' ? 'DEMO_SNAPSHOT' : 'FRESH',
      },
    }));
    setIsRefreshing(false);
  }, [bridgeConfig.mode, connectToEndpoint, refreshLiveSnapshot, snapshot.meta.connectedBaseUrl, snapshot.meta.dataMode]);

  // Honor Auto-Refresh Interval in CONNECTED mode
  useEffect(() => {
    if (settings.autoRefreshSeconds <= 0 || snapshot.meta.dataMode !== 'CONNECTED') return;
    const id = window.setInterval(() => {
      void refreshSnapshot();
    }, settings.autoRefreshSeconds * 1000);
    return () => window.clearInterval(id);
  }, [settings.autoRefreshSeconds, snapshot.meta.dataMode, refreshSnapshot]);

  const importSnapshotJson = useCallback(
    (jsonText: string, sourceLabel: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(jsonText);
        const normalized = normalizeExternalSnapshot(parsed, sourceLabel, 'IMPORTED', snapshot);
        if (!normalized.ok) {
          return { ok: false, error: normalized.error };
        }
        setSnapshot(normalized.snapshot);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? `Lỗi cú pháp JSON: ${err.message}` : 'Không thể phân tích cú pháp JSON.',
        };
      }
    },
    [snapshot]
  );

  const switchToDemoMode = useCallback(() => {
    setSnapshot(DEMO_SNAPSHOT);
  }, []);

  const value = useMemo<ControlCenterContextValue>(
    () => ({
      snapshot,
      activeModule,
      activeSubTab,
      selection,
      inspectorOpen,
      inspectorWidth,
      sidebarCollapsed,
      mobileNavOpen,
      theme: resolvedTheme,
      density,
      presentationMode,
      focusMode,
      deepFocusMode,
      favorites,
      commandPaletteOpen,
      importModalOpen,
      isRefreshing: isRefreshing || isHydratingLive,
      canGoBack: historyIndex > 0,
      canGoForward: historyIndex < history.length - 1,
      navigate,
      selectEntity,
      goBack,
      goForward,
      setInspectorOpen,
      setInspectorWidth,
      setSidebarCollapsed,
      setMobileNavOpen,
      toggleTheme: toggleDarkLight,
      setDensity,
      togglePresentationMode,
      toggleFocusMode,
      toggleDeepFocusMode,
      setDeepFocusMode,
      toggleFavorite,
      setCommandPaletteOpen,
      setImportModalOpen,
      refreshSnapshot,
      importSnapshotJson,
      switchToDemoMode,
      connectToEndpoint,
    }),
    [
      snapshot,
      activeModule,
      activeSubTab,
      selection,
      inspectorOpen,
      inspectorWidth,
      sidebarCollapsed,
      mobileNavOpen,
      resolvedTheme,
      density,
      presentationMode,
      focusMode,
      deepFocusMode,
      favorites,
      commandPaletteOpen,
      importModalOpen,
      isRefreshing,
      isHydratingLive,
      historyIndex,
      history.length,
      navigate,
      selectEntity,
      goBack,
      goForward,
      setInspectorWidth,
      setSidebarCollapsed,
      toggleDarkLight,
      setDensity,
      togglePresentationMode,
      toggleFocusMode,
      toggleDeepFocusMode,
      toggleFavorite,
      refreshSnapshot,
      importSnapshotJson,
      switchToDemoMode,
      connectToEndpoint,
    ]
  );

  return <ControlCenterContext.Provider value={value}>{children}</ControlCenterContext.Provider>;
};

export function useControlCenter(): ControlCenterContextValue {
  const ctx = useContext(ControlCenterContext);
  if (!ctx) {
    throw new Error('useControlCenter must be used inside ControlCenterProvider');
  }
  return ctx;
}

export function getModuleMeta(id: ModuleId): ModuleMetadata {
  const canonical = resolveCanonicalModuleRoute(id).moduleId;
  return MODULE_CATALOG.find((m) => m.id === canonical) || MODULE_CATALOG[0];
}

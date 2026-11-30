import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEMO_SNAPSHOT } from '../data/demoSnapshot';
import { normalizeExternalSnapshot } from '../data/adapter';
import { useSettings } from './SettingsContext';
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
  reportCode: string;
  label: string;
  shortLabel: string;
  group: string;
  groupKey: string;
  description: string;
}

export const MODULE_CATALOG: ModuleMetadata[] = [
  {
    id: 'M01_EXECUTIVE',
    code: '01',
    reportCode: 'RPT-01',
    label: 'Executive Command Overview',
    shortLabel: 'Executive',
    group: 'Điều hành & Quyết định',
    groupKey: 'group.exec',
    description: 'Toàn cảnh vận hành RON AIOS, ma trận trạng thái Work, 10 Core Blocks và One Next Action.',
  },
  {
    id: 'M02_DECISIONS',
    code: '02',
    reportCode: 'RPT-02',
    label: 'Sovereign Decision Center',
    shortLabel: 'Decisions',
    group: 'Điều hành & Quyết định',
    groupKey: 'group.exec',
    description: 'Hồ sơ quyết định tối cao chờ Ron phê duyệt, đối soát xung đột luật và bằng chứng.',
  },
  {
    id: 'M03_WORK',
    code: '03',
    reportCode: 'RPT-03',
    label: 'Mission & Work Control',
    shortLabel: 'Work Control',
    group: 'Sản xuất & Thực thi',
    groupKey: 'group.prod',
    description: 'Đăng bộ 170 Work theo Register, Kanban, Dependency DAG và Checkpoint & Handoff.',
  },
  {
    id: 'M04_AI_FLEET',
    code: '04',
    reportCode: 'RPT-04',
    label: 'AI Fleet & Session Control',
    shortLabel: 'AI Fleet',
    group: 'Sản xuất & Thực thi',
    groupKey: 'group.prod',
    description: 'Bảng điều khiển đội tàu AI đa bề mặt (WEB/APP/CLI/DAEMON), ngưỡng ngữ cảnh và nối ca.',
  },
  {
    id: 'M05_SAFETY_LOCKS',
    code: '05',
    reportCode: 'RPT-05',
    label: 'Safety, File Lock & Conflict',
    shortLabel: 'Safety & Locks',
    group: 'An ninh, Vận hành & Kiểm định',
    groupKey: 'group.ops',
    description: 'Đăng bộ khóa file FCFS, fencing token, tường lửa 6 chính sách B03 và nhật ký xung đột.',
  },
  {
    id: 'M06_RUNTIME_OPS',
    code: '06',
    reportCode: 'RPT-06',
    label: 'Runtime Operations Center',
    shortLabel: 'Runtime Ops',
    group: 'An ninh, Vận hành & Kiểm định',
    groupKey: 'group.ops',
    description: 'Giám sát sức khỏe ngữ nghĩa vs HTTP reachability, dual probe cổng dịch vụ và sự cố.',
  },
  {
    id: 'M07_VERIFICATION',
    code: '07',
    reportCode: 'RPT-07',
    label: 'Independent Verification (GP-07)',
    shortLabel: 'Verification',
    group: 'An ninh, Vận hành & Kiểm định',
    groupKey: 'group.ops',
    description: 'Kiểm soát chất lượng độc lập khác họ mô hình, phân tách DONE ≠ VERIFIED ≠ ACCEPTED.',
  },
  {
    id: 'M08_ARCHITECTURE',
    code: '08',
    reportCode: 'RPT-08',
    label: 'Living Architecture & Intelligence',
    shortLabel: 'Architecture',
    group: 'Kiến trúc, Tài sản & Tri thức',
    groupKey: 'group.arch',
    description: 'Bản đồ 4 tầng T1–T4, C4, 10 Core Blocks, bộ nhớ 5 tầng, 9 Zone Contracts và kiểm kê vật lý.',
  },
  {
    id: 'M09_ASSETS',
    code: '09',
    reportCode: 'RPT-09',
    label: 'Asset, Capability & Evidence',
    shortLabel: 'Assets & Skills',
    group: 'Kiến trúc, Tài sản & Tri thức',
    groupKey: 'group.arch',
    description: '8 tài sản gốc Hub 5174, 350 Skill Cards vật lý, schema chuẩn và đối chiếu 3 loại hash.',
  },
  {
    id: 'M10_KNOWLEDGE',
    code: '10',
    reportCode: 'RPT-10',
    label: 'Knowledge & Operator Workspace',
    shortLabel: 'Knowledge & OW',
    group: 'Kiến trúc, Tài sản & Tri thức',
    groupKey: 'group.arch',
    description: 'Danh mục 24 Operational Workflows (OW01–OW24), Hiến chương, SOP, Playbook và Handover.',
  },
  {
    id: 'M11_REPORTS',
    code: '11',
    reportCode: 'RPT-11',
    label: 'Report & Multimedia Studio',
    shortLabel: 'Reports Studio',
    group: 'Báo cáo & Trình bày',
    groupKey: 'group.rep',
    description: 'Tạo 7 chế độ báo cáo có provenance trên Desktop, Mobile, 16:9, Print A4 và xuất HTML/CSV/JSON/PDF.',
  },
];

interface HistoryEntry {
  moduleId: ModuleId;
  selection: InspectorSelection | null;
}

interface ControlCenterContextValue {
  snapshot: ControlCenterSnapshot;
  activeModule: ModuleId;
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
  navigate: (moduleId: ModuleId, nextSelection?: InspectorSelection | null, openInspector?: boolean) => void;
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

  const [snapshot, setSnapshot] = useState<ControlCenterSnapshot>(DEMO_SNAPSHOT);
  const [history, setHistory] = useState<HistoryEntry[]>(() => [
    { moduleId: settings.defaultLandingModule || 'M01_EXECUTIVE', selection: null },
  ]);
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
  const gChordTimerRef = useRef<number | null>(null);
  const gChordActiveRef = useRef(false);

  const currentEntry = history[historyIndex] ?? { moduleId: 'M01_EXECUTIVE' as ModuleId, selection: null };
  const activeModule = currentEntry.moduleId;
  const selection = currentEntry.selection;

  const density: DensityMode = presentationMode
    ? 'presentation'
    : settings.layoutDensity === 'spacious'
      ? 'presentation'
      : settings.layoutDensity;

  const navigate = useCallback(
    (moduleId: ModuleId, nextSelection?: InspectorSelection | null, openInspector?: boolean) => {
      const resolvedSelection = nextSelection === undefined ? selection : nextSelection;
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const last = sliced[sliced.length - 1];
        if (
          last &&
          last.moduleId === moduleId &&
          last.selection?.id === resolvedSelection?.id &&
          last.selection?.type === resolvedSelection?.type
        ) {
          return sliced;
        }
        return [...sliced, { moduleId, selection: resolvedSelection }];
      });
      setHistoryIndex((prev) => {
        const sliced = history.slice(0, prev + 1);
        const last = sliced[sliced.length - 1];
        if (
          last &&
          last.moduleId === moduleId &&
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

  // Global keyboard shortcuts: Ctrl+K, Ctrl+,, Shift+?, Esc stack, G->1..9/0/R, Alt+Arrows, [, ], Shift+T, Shift+F
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        if (settingsOpen) closeSettings();
        else openSettings();
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key.toLowerCase() === 'z' || e.code === 'KeyZ')) {
        e.preventDefault();
        setDeepFocusMode((prev) => {
          const next = !prev;
          if (next) setInspectorOpen(false);
          return next;
        });
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        setHistoryIndex((idx) => Math.max(0, idx - 1));
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key === 'ArrowRight') {
        e.preventDefault();
        setHistoryIndex((idx) => Math.min(history.length - 1, idx + 1));
        return;
      }

      if (e.key === 'Escape') {
        if (shortcutsOverlayOpen) closeShortcutsOverlay();
        else if (settingsOpen) closeSettings();
        else if (commandPaletteOpen) setCommandPaletteOpen(false);
        else if (importModalOpen) setImportModalOpen(false);
        else if (mobileNavOpen) setMobileNavOpen(false);
        else if (inspectorOpen) setInspectorOpen(false);
        else if (deepFocusMode) setDeepFocusMode(false);
        else if (presentationMode) setPresentationMode(false);
        return;
      }

      if (isInputFocused || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '?') {
        e.preventDefault();
        if (shortcutsOverlayOpen) closeShortcutsOverlay();
        else openShortcutsOverlay();
        return;
      }

      if (e.key === '[') {
        e.preventDefault();
        setSidebarCollapsedState((prev) => {
          const next = !prev;
          try {
            window.localStorage.setItem(STORAGE_KEYS.sidebar, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
        return;
      }

      if (e.key === ']') {
        e.preventDefault();
        setInspectorOpen((prev) => !prev);
        return;
      }

      if (e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        toggleDarkLight();
        return;
      }

      if (e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFocusMode((prev) => !prev);
        return;
      }

      if (!e.shiftKey && e.key.toLowerCase() === 'g' && !gChordActiveRef.current) {
        gChordActiveRef.current = true;
        if (gChordTimerRef.current) window.clearTimeout(gChordTimerRef.current);
        gChordTimerRef.current = window.setTimeout(() => {
          gChordActiveRef.current = false;
        }, 900);
        return;
      }

      if (gChordActiveRef.current) {
        if (/^[1-9]$/.test(e.key)) {
          gChordActiveRef.current = false;
          const idx = Number(e.key) - 1;
          const targetMod = MODULE_CATALOG[idx];
          if (targetMod) {
            e.preventDefault();
            navigate(targetMod.id);
          }
          return;
        }
        if (e.key === '0') {
          gChordActiveRef.current = false;
          e.preventDefault();
          navigate('M10_KNOWLEDGE');
          return;
        }
        if (e.key.toLowerCase() === 'r') {
          gChordActiveRef.current = false;
          e.preventDefault();
          navigate('M11_REPORTS');
          return;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    settingsOpen,
    shortcutsOverlayOpen,
    openSettings,
    closeSettings,
    openShortcutsOverlay,
    closeShortcutsOverlay,
    commandPaletteOpen,
    importModalOpen,
    mobileNavOpen,
    inspectorOpen,
    deepFocusMode,
    presentationMode,
    history.length,
    toggleDarkLight,
    navigate,
  ]);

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
  }, [connectToEndpoint, snapshot.meta.connectedBaseUrl, snapshot.meta.dataMode]);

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
      isRefreshing,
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
  return MODULE_CATALOG.find((m) => m.id === id) || MODULE_CATALOG[0];
}

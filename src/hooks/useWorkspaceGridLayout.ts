import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  WORKSPACE_GRID_STORAGE_KEY,
  createDefaultWorkspaceLayout,
  createPresetWorkspaceLayout,
  deserializeWorkspaceLayout,
  detectActivePreset,
  getWidgetMeta,
  isDefaultWorkspaceLayout,
  moveWorkspaceWidgetByOffset,
  reorderWorkspaceWidgets,
  serializeWorkspaceLayout,
  stepWidgetColSpan,
  toggleWidgetVisibility,
  updateWidgetGeometry,
  type GridColSpan,
  type M01WidgetId,
  type WorkspaceLayoutPresetId,
  type WorkspaceWidgetLayoutItem,
} from '../components/editorial/workspaceGrid';

function readStoredLayout(storageKey: string): WorkspaceWidgetLayoutItem[] {
  if (typeof window === 'undefined') {
    return createDefaultWorkspaceLayout();
  }
  try {
    return deserializeWorkspaceLayout(window.localStorage.getItem(storageKey));
  } catch {
    return createDefaultWorkspaceLayout();
  }
}

export interface UseWorkspaceGridLayoutResult {
  items: WorkspaceWidgetLayoutItem[];
  visibleItems: WorkspaceWidgetLayoutItem[];
  hiddenItems: WorkspaceWidgetLayoutItem[];
  isEditing: boolean;
  setIsEditing: (next: boolean) => void;
  toggleEditing: () => void;
  activePreset: WorkspaceLayoutPresetId | 'custom';
  isCustomized: boolean;
  reorder: (sourceId: M01WidgetId, targetId: M01WidgetId) => void;
  moveByOffset: (id: M01WidgetId, delta: -1 | 1) => void;
  updateGeometry: (
    id: M01WidgetId,
    patch: { colSpan?: GridColSpan; heightPx?: number | null }
  ) => void;
  stepSpan: (id: M01WidgetId, direction: 'shrink' | 'expand') => void;
  resetHeight: (id: M01WidgetId) => void;
  toggleHidden: (id: M01WidgetId) => void;
  applyPreset: (presetId: WorkspaceLayoutPresetId) => void;
  resetDefault: () => void;
}

export function useWorkspaceGridLayout(
  storageKey: string = WORKSPACE_GRID_STORAGE_KEY
): UseWorkspaceGridLayoutResult {
  const [items, setItems] = useState<WorkspaceWidgetLayoutItem[]>(() =>
    readStoredLayout(storageKey)
  );
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(storageKey, serializeWorkspaceLayout(items));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [items, storageKey]);

  const visibleItems = useMemo(
    () => items.filter((item) => !item.hidden),
    [items]
  );

  const hiddenItems = useMemo(
    () => items.filter((item) => item.hidden),
    [items]
  );

  const activePreset = useMemo(() => detectActivePreset(items), [items]);
  const isCustomized = useMemo(() => !isDefaultWorkspaceLayout(items), [items]);

  const toggleEditing = useCallback(() => {
    setIsEditing((prev) => !prev);
  }, []);

  const reorder = useCallback((sourceId: M01WidgetId, targetId: M01WidgetId) => {
    setItems((prev) => reorderWorkspaceWidgets(prev, sourceId, targetId));
  }, []);

  const moveByOffset = useCallback((id: M01WidgetId, delta: -1 | 1) => {
    setItems((prev) => moveWorkspaceWidgetByOffset(prev, id, delta));
  }, []);

  const updateGeometry = useCallback(
    (
      id: M01WidgetId,
      patch: { colSpan?: GridColSpan; heightPx?: number | null }
    ) => {
      setItems((prev) => updateWidgetGeometry(prev, id, patch));
    },
    []
  );

  const stepSpan = useCallback(
    (id: M01WidgetId, direction: 'shrink' | 'expand') => {
      const meta = getWidgetMeta(id);
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                colSpan: stepWidgetColSpan(item.colSpan, direction, meta.minCols),
              }
            : item
        )
      );
    },
    []
  );

  const resetHeight = useCallback((id: M01WidgetId) => {
    setItems((prev) => updateWidgetGeometry(prev, id, { heightPx: null }));
  }, []);

  const toggleHidden = useCallback((id: M01WidgetId) => {
    setItems((prev) => toggleWidgetVisibility(prev, id));
  }, []);

  const applyPreset = useCallback((presetId: WorkspaceLayoutPresetId) => {
    setItems(createPresetWorkspaceLayout(presetId));
  }, []);

  const resetDefault = useCallback(() => {
    setItems(createDefaultWorkspaceLayout());
  }, []);

  return {
    items,
    visibleItems,
    hiddenItems,
    isEditing,
    setIsEditing,
    toggleEditing,
    activePreset,
    isCustomized,
    reorder,
    moveByOffset,
    updateGeometry,
    stepSpan,
    resetHeight,
    toggleHidden,
    applyPreset,
    resetDefault,
  };
}

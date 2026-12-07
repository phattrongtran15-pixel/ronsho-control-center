/**
 * Pure layout engine for the M01 Executive Overview draggable & resizable
 * 12-column Swiss workspace grid. Decoupled from React/DOM so ordering,
 * column-span snapping, height clamping, presets, and localStorage recovery
 * are deterministically verified by unit tests.
 */

export type M01WidgetId =
  | 'verdict_hero'
  | 'health_pulse'
  | 'recent_logs'
  | 'operational_timeline'
  | 'anomaly_heatmap'
  | 'work_distribution'
  | 'fleet_context'
  | 'audit_inventory'
  | 'evidence_ledger'
  | 'honesty_invariants'
  | 'next_action';

export type GridColSpan = 4 | 6 | 8 | 12;

export type WorkspaceLayoutPresetId = 'standard' | 'ops_split' | 'telemetry_first';

export interface WorkspaceWidgetLayoutItem {
  id: M01WidgetId;
  colSpan: GridColSpan;
  /** Explicit pixel height when operator resizes vertically; null = auto-fit content. */
  heightPx: number | null;
  hidden: boolean;
}

export interface WorkspaceLayoutState {
  version: 1;
  items: WorkspaceWidgetLayoutItem[];
}

export type WidgetClusterId = 'command' | 'telemetry' | 'analytics';

export interface WidgetMetaSpec {
  id: M01WidgetId;
  cluster: WidgetClusterId;
  labelVi: string;
  labelEn: string;
  defaultColSpan: GridColSpan;
  minCols: GridColSpan;
  minHeightPx: number;
  maxHeightPx: number;
}

export const WORKSPACE_GRID_STORAGE_KEY = 'ron_sho_m01_workspace_layout_v2';
export const VALID_COL_SPANS: readonly GridColSpan[] = [4, 6, 8, 12];
export const HEIGHT_SNAP_STEP_PX = 20;

/** Infra-level widgets relocated to M06 (Infra & Security) — hidden by default on M01 Executive Overview. */
export const M01_INFRA_OFFLOADED_WIDGETS: readonly M01WidgetId[] = [
  'health_pulse',
  'recent_logs',
  'anomaly_heatmap',
] as const;

export const M01_WIDGET_CATALOG: readonly WidgetMetaSpec[] = [
  {
    id: 'verdict_hero',
    cluster: 'command',
    labelVi: 'Nhận định & KPI',
    labelEn: 'Verdict & KPIs',
    defaultColSpan: 12,
    minCols: 6,
    minHeightPx: 260,
    maxHeightPx: 760,
  },
  {
    id: 'health_pulse',
    cluster: 'telemetry',
    labelVi: 'Sức khỏe Hệ thống (M06)',
    labelEn: 'Health Pulse (M06)',
    defaultColSpan: 12,
    minCols: 6,
    minHeightPx: 220,
    maxHeightPx: 680,
  },
  {
    id: 'recent_logs',
    cluster: 'telemetry',
    labelVi: 'Nhật ký Gần đây (M06)',
    labelEn: 'Recent Logs (M06)',
    defaultColSpan: 12,
    minCols: 4,
    minHeightPx: 220,
    maxHeightPx: 760,
  },
  {
    id: 'operational_timeline',
    cluster: 'telemetry',
    labelVi: 'Dòng thời gian',
    labelEn: 'Ops Timeline',
    defaultColSpan: 12,
    minCols: 6,
    minHeightPx: 260,
    maxHeightPx: 720,
  },
  {
    id: 'anomaly_heatmap',
    cluster: 'telemetry',
    labelVi: 'Bản đồ Bất thường (M06)',
    labelEn: 'Anomaly Heatmap (M06)',
    defaultColSpan: 12,
    minCols: 6,
    minHeightPx: 280,
    maxHeightPx: 760,
  },
  {
    id: 'work_distribution',
    cluster: 'analytics',
    labelVi: 'Phân bổ 170 Work',
    labelEn: '170 Works Split',
    defaultColSpan: 6,
    minCols: 4,
    minHeightPx: 240,
    maxHeightPx: 680,
  },
  {
    id: 'fleet_context',
    cluster: 'analytics',
    labelVi: 'Sức khỏe 3 Miền Hệ thống',
    labelEn: '3-Domain Health',
    defaultColSpan: 6,
    minCols: 4,
    minHeightPx: 240,
    maxHeightPx: 680,
  },
  {
    id: 'audit_inventory',
    cluster: 'analytics',
    labelVi: 'Kiểm kê Tài sản',
    labelEn: 'Asset Inventory',
    defaultColSpan: 12,
    minCols: 6,
    minHeightPx: 140,
    maxHeightPx: 520,
  },
  {
    id: 'evidence_ledger',
    cluster: 'command',
    labelVi: 'Sổ cái Bằng chứng',
    labelEn: 'Evidence Ledger',
    defaultColSpan: 12,
    minCols: 6,
    minHeightPx: 280,
    maxHeightPx: 900,
  },
  {
    id: 'honesty_invariants',
    cluster: 'command',
    labelVi: 'Bất biến Fail-Closed',
    labelEn: 'Honesty Invariants',
    defaultColSpan: 12,
    minCols: 4,
    minHeightPx: 140,
    maxHeightPx: 520,
  },
  {
    id: 'next_action',
    cluster: 'command',
    labelVi: 'Bước Tiếp theo',
    labelEn: 'Next Action',
    defaultColSpan: 12,
    minCols: 6,
    minHeightPx: 140,
    maxHeightPx: 440,
  },
];

const CATALOG_MAP = new Map<M01WidgetId, WidgetMetaSpec>(
  M01_WIDGET_CATALOG.map((spec) => [spec.id, spec])
);

export function getWidgetMeta(id: M01WidgetId): WidgetMetaSpec {
  const found = CATALOG_MAP.get(id);
  if (!found) {
    throw new Error(`Unknown M01 widget id: ${id}`);
  }
  return found;
}

export function isValidWidgetId(value: unknown): value is M01WidgetId {
  return typeof value === 'string' && CATALOG_MAP.has(value as M01WidgetId);
}

export function clampColSpan(span: number, minCols: GridColSpan): GridColSpan {
  const allowed = VALID_COL_SPANS.filter((s) => s >= minCols);
  if (allowed.length === 0) return 12;

  let best = allowed[0];
  let bestDiff = Math.abs(span - best);
  for (const candidate of allowed) {
    const diff = Math.abs(span - candidate);
    if (diff < bestDiff) {
      best = candidate;
      bestDiff = diff;
    }
  }
  return best;
}

export function snapColSpanFromWidth(
  targetWidthPx: number,
  gridWidthPx: number,
  minCols: GridColSpan
): GridColSpan {
  if (!Number.isFinite(targetWidthPx) || !Number.isFinite(gridWidthPx) || gridWidthPx <= 0) {
    return clampColSpan(12, minCols);
  }
  const rawCols = (targetWidthPx / gridWidthPx) * 12;
  return clampColSpan(rawCols, minCols);
}

export function clampWidgetHeightPx(targetHeightPx: number, id: M01WidgetId): number {
  const meta = getWidgetMeta(id);
  if (!Number.isFinite(targetHeightPx)) return meta.minHeightPx;
  const snapped = Math.round(targetHeightPx / HEIGHT_SNAP_STEP_PX) * HEIGHT_SNAP_STEP_PX;
  return Math.max(meta.minHeightPx, Math.min(meta.maxHeightPx, snapped));
}

export function stepWidgetColSpan(
  currentSpan: GridColSpan,
  direction: 'shrink' | 'expand',
  minCols: GridColSpan
): GridColSpan {
  const allowed = VALID_COL_SPANS.filter((s) => s >= minCols);
  const idx = allowed.indexOf(currentSpan);
  if (idx === -1) {
    return clampColSpan(currentSpan, minCols);
  }
  if (direction === 'shrink') {
    return allowed[Math.max(0, idx - 1)];
  }
  return allowed[Math.min(allowed.length - 1, idx + 1)];
}

export function createDefaultWorkspaceLayout(): WorkspaceWidgetLayoutItem[] {
  return M01_WIDGET_CATALOG.map((spec) => ({
    id: spec.id,
    colSpan: spec.defaultColSpan,
    heightPx: null,
    hidden: M01_INFRA_OFFLOADED_WIDGETS.includes(spec.id),
  }));
}

export function createPresetWorkspaceLayout(
  presetId: WorkspaceLayoutPresetId
): WorkspaceWidgetLayoutItem[] {
  if (presetId === 'standard') {
    return createDefaultWorkspaceLayout();
  }

  if (presetId === 'ops_split') {
    const order: Array<{ id: M01WidgetId; colSpan: GridColSpan }> = [
      { id: 'verdict_hero', colSpan: 12 },
      { id: 'health_pulse', colSpan: 6 },
      { id: 'recent_logs', colSpan: 6 },
      { id: 'operational_timeline', colSpan: 6 },
      { id: 'anomaly_heatmap', colSpan: 6 },
      { id: 'work_distribution', colSpan: 6 },
      { id: 'fleet_context', colSpan: 6 },
      { id: 'audit_inventory', colSpan: 12 },
      { id: 'evidence_ledger', colSpan: 12 },
      { id: 'honesty_invariants', colSpan: 12 },
      { id: 'next_action', colSpan: 12 },
    ];
    return order.map(({ id, colSpan }) => ({
      id,
      colSpan: clampColSpan(colSpan, getWidgetMeta(id).minCols),
      heightPx: null,
      hidden: false,
    }));
  }

  // telemetry_first: brings real-time pulse, timeline, heatmap, and logs to the top
  const order: Array<{ id: M01WidgetId; colSpan: GridColSpan }> = [
    { id: 'health_pulse', colSpan: 12 },
    { id: 'operational_timeline', colSpan: 6 },
    { id: 'anomaly_heatmap', colSpan: 6 },
    { id: 'recent_logs', colSpan: 6 },
    { id: 'work_distribution', colSpan: 6 },
    { id: 'verdict_hero', colSpan: 12 },
    { id: 'fleet_context', colSpan: 6 },
    { id: 'audit_inventory', colSpan: 6 },
    { id: 'evidence_ledger', colSpan: 12 },
    { id: 'honesty_invariants', colSpan: 12 },
    { id: 'next_action', colSpan: 12 },
  ];
  return order.map(({ id, colSpan }) => ({
    id,
    colSpan: clampColSpan(colSpan, getWidgetMeta(id).minCols),
    heightPx: null,
    hidden: false,
  }));
}

export function reorderWorkspaceWidgets(
  items: readonly WorkspaceWidgetLayoutItem[],
  sourceId: M01WidgetId,
  targetId: M01WidgetId
): WorkspaceWidgetLayoutItem[] {
  if (sourceId === targetId) return [...items];
  const sourceIdx = items.findIndex((item) => item.id === sourceId);
  const targetIdx = items.findIndex((item) => item.id === targetId);
  if (sourceIdx === -1 || targetIdx === -1) return [...items];

  const next = [...items];
  const [moved] = next.splice(sourceIdx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

export function moveWorkspaceWidgetByOffset(
  items: readonly WorkspaceWidgetLayoutItem[],
  id: M01WidgetId,
  delta: -1 | 1
): WorkspaceWidgetLayoutItem[] {
  const visibleIds = items.filter((item) => !item.hidden).map((item) => item.id);
  const visiblePos = visibleIds.indexOf(id);
  if (visiblePos === -1) return [...items];
  const nextVisiblePos = visiblePos + delta;
  if (nextVisiblePos < 0 || nextVisiblePos >= visibleIds.length) {
    return [...items];
  }
  const targetId = visibleIds[nextVisiblePos];
  return reorderWorkspaceWidgets(items, id, targetId);
}

export function updateWidgetGeometry(
  items: readonly WorkspaceWidgetLayoutItem[],
  id: M01WidgetId,
  patch: { colSpan?: GridColSpan; heightPx?: number | null }
): WorkspaceWidgetLayoutItem[] {
  const meta = getWidgetMeta(id);
  return items.map((item) => {
    if (item.id !== id) return item;
    const nextColSpan =
      patch.colSpan !== undefined ? clampColSpan(patch.colSpan, meta.minCols) : item.colSpan;
    const nextHeightPx =
      patch.heightPx === undefined
        ? item.heightPx
        : patch.heightPx === null
          ? null
          : clampWidgetHeightPx(patch.heightPx, id);
    return {
      ...item,
      colSpan: nextColSpan,
      heightPx: nextHeightPx,
    };
  });
}

export function toggleWidgetVisibility(
  items: readonly WorkspaceWidgetLayoutItem[],
  id: M01WidgetId
): WorkspaceWidgetLayoutItem[] {
  const target = items.find((item) => item.id === id);
  if (!target) return [...items];

  // Prevent hiding the last remaining visible widget
  if (!target.hidden) {
    const visibleCount = items.filter((item) => !item.hidden).length;
    if (visibleCount <= 1) {
      return [...items];
    }
  }

  return items.map((item) =>
    item.id === id ? { ...item, hidden: !item.hidden } : item
  );
}

export function areLayoutsEqual(
  a: readonly WorkspaceWidgetLayoutItem[],
  b: readonly WorkspaceWidgetLayoutItem[]
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (
      a[i].id !== b[i].id ||
      a[i].colSpan !== b[i].colSpan ||
      a[i].heightPx !== b[i].heightPx ||
      a[i].hidden !== b[i].hidden
    ) {
      return false;
    }
  }
  return true;
}

export function isDefaultWorkspaceLayout(
  items: readonly WorkspaceWidgetLayoutItem[]
): boolean {
  return areLayoutsEqual(items, createDefaultWorkspaceLayout());
}

export function detectActivePreset(
  items: readonly WorkspaceWidgetLayoutItem[]
): WorkspaceLayoutPresetId | 'custom' {
  const presets: readonly WorkspaceLayoutPresetId[] = [
    'standard',
    'ops_split',
    'telemetry_first',
  ];
  for (const preset of presets) {
    if (areLayoutsEqual(items, createPresetWorkspaceLayout(preset))) {
      return preset;
    }
  }
  return 'custom';
}

export function serializeWorkspaceLayout(
  items: readonly WorkspaceWidgetLayoutItem[]
): string {
  const payload: WorkspaceLayoutState = {
    version: 1,
    items: items.map((item) => ({ ...item })),
  };
  return JSON.stringify(payload);
}

export function deserializeWorkspaceLayout(
  raw: string | null | undefined
): WorkspaceWidgetLayoutItem[] {
  if (!raw || typeof raw !== 'string') {
    return createDefaultWorkspaceLayout();
  }
  try {
    const parsed = JSON.parse(raw) as Partial<WorkspaceLayoutState>;
    if (!parsed || !Array.isArray(parsed.items)) {
      return createDefaultWorkspaceLayout();
    }

    const seen = new Set<M01WidgetId>();
    const recovered: WorkspaceWidgetLayoutItem[] = [];

    for (const candidate of parsed.items) {
      if (!candidate || typeof candidate !== 'object') continue;
      if (!isValidWidgetId(candidate.id) || seen.has(candidate.id)) continue;

      const meta = getWidgetMeta(candidate.id);
      seen.add(candidate.id);

      const colSpan =
        typeof candidate.colSpan === 'number'
          ? clampColSpan(candidate.colSpan, meta.minCols)
          : meta.defaultColSpan;

      const heightPx =
        typeof candidate.heightPx === 'number' && Number.isFinite(candidate.heightPx)
          ? clampWidgetHeightPx(candidate.heightPx, candidate.id)
          : null;

      const hidden = Boolean(candidate.hidden);

      recovered.push({
        id: candidate.id,
        colSpan,
        heightPx,
        hidden,
      });
    }

    // Append any newly added widgets not yet in saved storage
    for (const spec of M01_WIDGET_CATALOG) {
      if (!seen.has(spec.id)) {
        recovered.push({
          id: spec.id,
          colSpan: spec.defaultColSpan,
          heightPx: null,
          hidden: false,
        });
      }
    }

    // Guarantee at least one visible widget
    if (recovered.every((item) => item.hidden) && recovered.length > 0) {
      recovered[0] = { ...recovered[0], hidden: false };
    }

    return recovered;
  } catch {
    return createDefaultWorkspaceLayout();
  }
}

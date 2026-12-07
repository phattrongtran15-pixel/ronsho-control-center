import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  GripVertical,
  LayoutGrid,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import {
  clampWidgetHeightPx,
  getWidgetMeta,
  snapColSpanFromWidth,
  type GridColSpan,
  type M01WidgetId,
  type WorkspaceLayoutPresetId,
  type WorkspaceWidgetLayoutItem,
} from '../editorial/workspaceGrid';

export interface M01WorkspaceGridProps {
  visibleItems: WorkspaceWidgetLayoutItem[];
  hiddenItems: WorkspaceWidgetLayoutItem[];
  isEditing: boolean;
  activePreset: WorkspaceLayoutPresetId | 'custom';
  isCustomized: boolean;
  onExitEditing: () => void;
  onReorder: (sourceId: M01WidgetId, targetId: M01WidgetId) => void;
  onMoveByOffset: (id: M01WidgetId, delta: -1 | 1) => void;
  onUpdateGeometry: (
    id: M01WidgetId,
    patch: { colSpan?: GridColSpan; heightPx?: number | null }
  ) => void;
  onStepSpan: (id: M01WidgetId, direction: 'shrink' | 'expand') => void;
  onResetHeight: (id: M01WidgetId) => void;
  onToggleHidden: (id: M01WidgetId) => void;
  onApplyPreset: (presetId: WorkspaceLayoutPresetId) => void;
  onResetDefault: () => void;
  renderWidget: (
    id: M01WidgetId,
    item: WorkspaceWidgetLayoutItem
  ) => React.ReactNode;
}

interface ActiveDragState {
  sourceId: M01WidgetId;
  targetId: M01WidgetId | null;
  pointerX: number;
  pointerY: number;
  label: string;
  colSpan: GridColSpan;
}

interface ActiveResizeState {
  id: M01WidgetId;
  axis: 'x' | 'both';
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
  gridWidth: number;
  currentColSpan: GridColSpan;
  currentHeightPx: number | null;
}

function getColSpanClass(colSpan: GridColSpan): string {
  switch (colSpan) {
    case 4:
      return 'lg:col-span-4';
    case 6:
      return 'lg:col-span-6';
    case 8:
      return 'lg:col-span-8';
    default:
      return 'lg:col-span-12';
  }
}

export const M01WorkspaceGrid: React.FC<M01WorkspaceGridProps> = ({
  visibleItems,
  hiddenItems,
  isEditing,
  activePreset,
  isCustomized,
  onExitEditing,
  onReorder,
  onMoveByOffset,
  onUpdateGeometry,
  onStepSpan,
  onResetHeight,
  onToggleHidden,
  onApplyPreset,
  onResetDefault,
  renderWidget,
}) => {
  const { locale } = useI18n();
  const isVi = locale === 'vi';

  const gridRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Map<M01WidgetId, HTMLDivElement>>(new Map());

  const [dragState, setDragState] = useState<ActiveDragState | null>(null);
  const [resizeState, setResizeState] = useState<ActiveResizeState | null>(null);

  const dragRef = useRef<ActiveDragState | null>(null);
  const resizeRef = useRef<ActiveResizeState | null>(null);

  const registerItemRef = useCallback(
    (id: M01WidgetId) => (node: HTMLDivElement | null) => {
      if (node) {
        itemRefs.current.set(id, node);
      } else {
        itemRefs.current.delete(id);
      }
    },
    []
  );

  const findTargetWidgetAtPoint = useCallback(
    (clientX: number, clientY: number, sourceId: M01WidgetId): M01WidgetId | null => {
      let bestDirect: M01WidgetId | null = null;
      let nearestId: M01WidgetId | null = null;
      let nearestDist = Infinity;

      for (const item of visibleItems) {
        if (item.id === sourceId) continue;
        const el = itemRefs.current.get(item.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();

        if (
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        ) {
          bestDirect = item.id;
          break;
        }

        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dist = Math.hypot(clientX - cx, clientY - cy);
        if (dist < nearestDist && Math.abs(clientY - cy) < rect.height + 64) {
          nearestDist = dist;
          nearestId = item.id;
        }
      }

      return bestDirect ?? nearestId;
    },
    [visibleItems]
  );

  // Pointer drag-to-reorder lifecycle
  const handleDragPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>, item: WorkspaceWidgetLayoutItem) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      const meta = getWidgetMeta(item.id);
      const initial: ActiveDragState = {
        sourceId: item.id,
        targetId: null,
        pointerX: e.clientX,
        pointerY: e.clientY,
        label: isVi ? meta.labelVi : meta.labelEn,
        colSpan: item.colSpan,
      };
      dragRef.current = initial;
      setDragState(initial);
    },
    [isVi]
  );

  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      const targetId = findTargetWidgetAtPoint(
        e.clientX,
        e.clientY,
        current.sourceId
      );
      const next: ActiveDragState = {
        ...current,
        pointerX: e.clientX,
        pointerY: e.clientY,
        targetId,
      };
      dragRef.current = next;
      setDragState(next);
    };

    const handlePointerUp = () => {
      const current = dragRef.current;
      if (current && current.targetId && current.targetId !== current.sourceId) {
        onReorder(current.sourceId, current.targetId);
      }
      dragRef.current = null;
      setDragState(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dragRef.current = null;
        setDragState(null);
      }
    };

    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'grabbing';
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [dragState !== null, findTargetWidgetAtPoint, onReorder]);

  // Pointer resize (right-edge X or bottom-right corner X+Y) lifecycle
  const handleResizePointerDown = useCallback(
    (
      e: React.PointerEvent<HTMLElement>,
      item: WorkspaceWidgetLayoutItem,
      axis: 'x' | 'both'
    ) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      const itemEl = itemRefs.current.get(item.id);
      const gridEl = gridRef.current;
      if (!itemEl || !gridEl) return;

      const itemRect = itemEl.getBoundingClientRect();
      const gridRect = gridEl.getBoundingClientRect();

      const initial: ActiveResizeState = {
        id: item.id,
        axis,
        startX: e.clientX,
        startY: e.clientY,
        startWidth: itemRect.width,
        startHeight: item.heightPx ?? itemRect.height,
        gridWidth: gridRect.width,
        currentColSpan: item.colSpan,
        currentHeightPx: item.heightPx,
      };

      resizeRef.current = initial;
      setResizeState(initial);
    },
    []
  );

  useEffect(() => {
    if (!resizeState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const current = resizeRef.current;
      if (!current) return;

      const meta = getWidgetMeta(current.id);
      const dx = e.clientX - current.startX;
      const dy = e.clientY - current.startY;

      const nextColSpan = snapColSpanFromWidth(
        current.startWidth + dx,
        current.gridWidth,
        meta.minCols
      );

      let nextHeightPx = current.currentHeightPx;
      if (current.axis === 'both' && Math.abs(dy) >= 10) {
        nextHeightPx = clampWidgetHeightPx(current.startHeight + dy, current.id);
      }

      if (
        nextColSpan !== current.currentColSpan ||
        nextHeightPx !== current.currentHeightPx
      ) {
        const updated: ActiveResizeState = {
          ...current,
          currentColSpan: nextColSpan,
          currentHeightPx: nextHeightPx,
        };
        resizeRef.current = updated;
        setResizeState(updated);
        onUpdateGeometry(current.id, {
          colSpan: nextColSpan,
          heightPx: nextHeightPx,
        });
      }
    };

    const handlePointerUp = () => {
      resizeRef.current = null;
      setResizeState(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        resizeRef.current = null;
        setResizeState(null);
      }
    };

    document.body.style.userSelect = 'none';
    document.body.style.cursor =
      resizeRef.current?.axis === 'x' ? 'ew-resize' : 'nwse-resize';
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [resizeState !== null, onUpdateGeometry]);

  const presetOptions: Array<{ id: WorkspaceLayoutPresetId; label: string }> = [
    { id: 'standard', label: isVi ? 'Tiêu chuẩn' : 'Standard' },
    { id: 'ops_split', label: isVi ? '2 cột vận hành' : '2-Col Ops' },
    { id: 'telemetry_first', label: isVi ? 'Ưu tiên đo lường' : 'Telemetry First' },
  ];

  return (
    <div className="space-y-4">
      {/* WORKSPACE CUSTOMIZATION TOOLBAR (SHOWN IN CUSTOMIZE MODE) */}
      {isEditing && (
        <div
          role="region"
          aria-label={isVi ? 'Thanh tùy chỉnh bố cục lưới M01' : 'M01 Workspace Grid Toolbar'}
          data-testid="m01-workspace-toolbar"
          className="border border-[var(--accent-primary)] bg-[var(--bg-surface)] px-4 py-3 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <LayoutGrid className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <div className="min-w-0">
                <div className="text-[12px] font-mono-tech font-bold uppercase tracking-[0.11em] text-[var(--text-primary)]">
                  {isVi
                    ? 'Chế độ tùy chỉnh lưới 12 cột'
                    : '12-Column Workspace Layout Mode'}
                </div>
                <p className="text-[12px] text-[var(--text-secondary)]">
                  {isVi
                    ? 'Kéo thanh tiêu đề để sắp xếp lại vị trí · Kéo cạnh phải hoặc góc dưới phải để đổi kích thước (tự lưu).'
                    : 'Drag widget handles to reorder · Drag right edge or bottom-right corner to resize width & height (auto-saved).'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0 w-full xl:w-auto">
              {/* Layout Presets Segmented Control */}
              <div
                role="group"
                aria-label={isVi ? 'Bố cục mẫu' : 'Layout presets'}
                className="flex flex-wrap items-center max-w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
              >
                {presetOptions.map((preset) => {
                  const isActive = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onApplyPreset(preset.id)}
                      data-testid={`m01-layout-preset-${preset.id}`}
                      aria-pressed={isActive}
                      className={`h-8 px-2.5 text-[11.5px] font-mono-tech font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Reset Default Layout */}
              <button
                type="button"
                onClick={onResetDefault}
                disabled={!isCustomized}
                data-testid="m01-layout-reset-btn"
                className="inline-flex items-center gap-1.5 h-8 px-2.5 text-[12px] font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>{isVi ? 'Khôi phục mặc định' : 'Reset Default'}</span>
              </button>

              {/* Exit Customize Mode */}
              <button
                type="button"
                onClick={onExitEditing}
                data-testid="m01-layout-done-btn"
                className="inline-flex items-center gap-1.5 h-8 px-3 text-[12px] font-bold bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{isVi ? 'Hoàn tất' : 'Done'}</span>
              </button>
            </div>
          </div>

          {/* Hidden Widgets Restore Strip */}
          {hiddenItems.length > 0 && (
            <div
              data-testid="m01-hidden-widgets-strip"
              className="pt-2.5 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-2"
            >
              <span className="text-[11px] font-mono-tech font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                {isVi
                  ? `Tiện ích đang ẩn (${hiddenItems.length}):`
                  : `Hidden widgets (${hiddenItems.length}):`}
              </span>
              {hiddenItems.map((hidden) => {
                const meta = getWidgetMeta(hidden.id);
                return (
                  <button
                    key={hidden.id}
                    type="button"
                    onClick={() => onToggleHidden(hidden.id)}
                    data-testid={`m01-restore-widget-${hidden.id}`}
                    className="inline-flex items-center gap-1.5 h-7 px-2 text-[11.5px] font-medium border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Eye className="w-3 h-3 text-[var(--accent-kicker)] shrink-0" />
                    <span>{isVi ? meta.labelVi : meta.labelEn}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 12-COLUMN DRAGGABLE & RESIZABLE WORKSPACE GRID */}
      <div className="relative">
        {/* Subtle 12-Column Swiss Architectural Blueprint Overlay in Customize Mode */}
        {(isEditing || resizeState !== null) && (
          <div
            aria-hidden="true"
            className="hidden lg:grid grid-cols-12 gap-4 pointer-events-none absolute inset-0 z-0"
          >
            {Array.from({ length: 12 }, (_, idx) => (
              <div
                key={`col-guide-${idx}`}
                className="h-full border-x border-[var(--border-hairline)]/45 bg-[var(--bg-elevated)]/20"
              />
            ))}
          </div>
        )}

        <div
          ref={gridRef}
          data-testid="m01-workspace-grid"
          data-editing={isEditing ? 'true' : 'false'}
          className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start min-w-0"
        >
          {visibleItems.map((item, visibleIndex) => {
            const meta = getWidgetMeta(item.id);
            const title = isVi ? meta.labelVi : meta.labelEn;
            const isDraggingThis = dragState?.sourceId === item.id;
            const isDropTarget = dragState?.targetId === item.id;
            const isResizingThis = resizeState?.id === item.id;
            const canShrink = item.colSpan > meta.minCols;
            const canExpand = item.colSpan < 12;
            const canHide = visibleItems.length > 1;

            return (
              <div
                key={item.id}
                ref={registerItemRef(item.id)}
                data-testid={`m01-widget-${item.id}`}
                data-widget-id={item.id}
                data-col-span={item.colSpan}
                data-height-px={item.heightPx ?? 'auto'}
                className={`group/widget relative col-span-1 ${getColSpanClass(
                  item.colSpan
                )} min-w-0 transition-[opacity,outline-color] duration-150 ${
                  isDraggingThis ? 'opacity-45' : 'opacity-100'
                } ${
                  isDropTarget
                    ? 'outline-2 outline-solid outline-[var(--accent-primary)] outline-offset-2'
                    : isResizingThis
                      ? 'outline-2 outline-solid outline-[var(--accent-primary)] outline-offset-1'
                      : isEditing
                        ? 'border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)]/70'
                        : ''
                }`}
              >
                {/* Drop Target Indicator Banner */}
                {isDropTarget && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-3 left-2 z-30 px-2 py-0.5 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[10px] font-mono-tech font-bold uppercase tracking-[0.1em]"
                  >
                    {isVi ? 'Thả vào vị trí này' : 'Drop here'}
                  </div>
                )}

                {/* CUSTOMIZE MODE TOP CONTROL BAR */}
                {isEditing && (
                  <div
                    data-testid={`widget-edit-bar-${item.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] select-none"
                  >
                    {/* Drag Grip + Cluster Tag + Widget Name */}
                    <button
                      type="button"
                      onPointerDown={(e) => handleDragPointerDown(e, item)}
                      data-testid={`widget-drag-handle-${item.id}`}
                      aria-label={
                        isVi ? `Kéo để di chuyển ${title}` : `Drag to reorder ${title}`
                      }
                      style={{ touchAction: 'none' }}
                      className="inline-flex items-center gap-1.5 min-w-0 text-left text-[11.5px] font-mono-tech font-semibold text-[var(--text-primary)] hover:text-[var(--accent-kicker)] cursor-grab active:cursor-grabbing"
                    >
                      <GripVertical className="w-3.5 h-3.5 text-[var(--accent-kicker)] shrink-0" />
                      <span className="px-1 py-0.5 text-[9.5px] font-bold uppercase border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] shrink-0">
                        {meta.cluster === 'command' ? 'CMD' : meta.cluster === 'telemetry' ? 'OBS' : 'RUN'}
                      </span>
                      <span className="truncate">{title}</span>
                    </button>

                    {/* Width Steppers, Height Reset, Reorder Arrows & Hide */}
                    <div className="flex items-center gap-1 shrink-0">
                      {/* Column Span Control (Desktop 12-col grid) */}
                      <div className="hidden lg:inline-flex items-center border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                        <button
                          type="button"
                          onClick={() => onStepSpan(item.id, 'shrink')}
                          disabled={!canShrink}
                          data-testid={`widget-shrink-${item.id}`}
                          aria-label={
                            isVi
                              ? `Thu hẹp chiều rộng ${title}`
                              : `Decrease width of ${title}`
                          }
                          className="w-6 h-6 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span
                          data-testid={`widget-span-label-${item.id}`}
                          className="px-1.5 text-[10.5px] font-mono-tech font-semibold tabular-nums text-[var(--text-primary)]"
                        >
                          {item.colSpan}/12
                        </span>
                        <button
                          type="button"
                          onClick={() => onStepSpan(item.id, 'expand')}
                          disabled={!canExpand}
                          data-testid={`widget-expand-${item.id}`}
                          aria-label={
                            isVi
                              ? `Mở rộng chiều rộng ${title}`
                              : `Increase width of ${title}`
                          }
                          className="w-6 h-6 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Reset Custom Height Button */}
                      {item.heightPx !== null && (
                        <button
                          type="button"
                          onClick={() => onResetHeight(item.id)}
                          data-testid={`widget-reset-height-${item.id}`}
                          title={
                            isVi
                              ? 'Nhấn để trả chiều cao về tự động'
                              : 'Click to reset height to Auto'
                          }
                          className="h-6 px-1.5 text-[10.5px] font-mono-tech tabular-nums border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent-kicker)] hover:border-[var(--accent-primary)] whitespace-nowrap cursor-pointer"
                        >
                          {item.heightPx}px ×
                        </button>
                      )}

                      {/* Accessible Move Up / Move Down */}
                      <button
                        type="button"
                        onClick={() => onMoveByOffset(item.id, -1)}
                        disabled={visibleIndex === 0}
                        data-testid={`widget-move-up-${item.id}`}
                        aria-label={
                          isVi ? `Di chuyển ${title} lên trên` : `Move ${title} up`
                        }
                        className="w-6 h-6 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveByOffset(item.id, 1)}
                        disabled={visibleIndex === visibleItems.length - 1}
                        data-testid={`widget-move-down-${item.id}`}
                        aria-label={
                          isVi ? `Di chuyển ${title} xuống dưới` : `Move ${title} down`
                        }
                        className="w-6 h-6 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>

                      {/* Hide Widget Button */}
                      <button
                        type="button"
                        onClick={() => onToggleHidden(item.id)}
                        disabled={!canHide}
                        data-testid={`widget-hide-${item.id}`}
                        aria-label={isVi ? `Ẩn ${title}` : `Hide ${title}`}
                        className="w-6 h-6 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--status-danger)] hover:border-[var(--status-danger)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <EyeOff className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}

                {/* WIDGET CONTENT CONTAINER (BOUNDED SCROLL WHEN MANUALLY HEIGHT-RESIZED) */}
                <div
                  className={`min-w-0 ${
                    item.heightPx !== null ? 'overflow-y-auto overflow-x-hidden' : ''
                  }`}
                  style={
                    item.heightPx !== null
                      ? { height: `${item.heightPx}px` }
                      : undefined
                  }
                >
                  {renderWidget(item.id, item)}
                </div>

                {/* RIGHT-EDGE & CORNER RESIZE HANDLES — RENDERED ONLY IN EDIT GRID MODE */}
                {(isEditing || isResizingThis) && (
                  <>
                    <button
                      type="button"
                      onPointerDown={(e) => handleResizePointerDown(e, item, 'x')}
                      data-testid={`widget-resize-x-${item.id}`}
                      aria-label={
                        isVi
                          ? `Kéo cạnh phải để đổi số cột cho ${title}`
                          : `Drag right edge to resize columns for ${title}`
                      }
                      title={
                        isVi
                          ? 'Kéo ngang để đổi số cột (4 / 6 / 8 / 12)'
                          : 'Drag horizontally to resize columns (4 / 6 / 8 / 12)'
                      }
                      style={{ touchAction: 'none' }}
                      className="no-print hidden lg:flex items-center justify-center absolute top-8 bottom-4 -right-1.5 w-3 z-20 cursor-ew-resize opacity-100"
                    >
                      <span
                        aria-hidden="true"
                        className={`w-[2px] h-8 transition-colors ${
                          isResizingThis
                            ? 'bg-[var(--accent-primary)]'
                            : 'bg-[var(--border-strong)] hover:bg-[var(--accent-primary)]'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onPointerDown={(e) => handleResizePointerDown(e, item, 'both')}
                      onDoubleClick={() => onResetHeight(item.id)}
                      data-testid={`widget-resize-handle-${item.id}`}
                      aria-label={
                        isVi
                          ? `Kéo góc để đổi kích thước ${title}`
                          : `Drag corner to resize ${title}`
                      }
                      title={
                        isVi
                          ? 'Kéo để đổi rộng & cao · Nhấp đúp để đặt lại chiều cao tự động'
                          : 'Drag to resize width & height · Double-click to reset height to Auto'
                      }
                      style={{ touchAction: 'none' }}
                      className="no-print absolute bottom-0 right-0 w-5 h-5 z-20 inline-flex items-end justify-end p-0.5 cursor-nwse-resize opacity-100"
                    >
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 11 11"
                        fill="none"
                        aria-hidden="true"
                        className={
                          isResizingThis
                            ? 'text-[var(--accent-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--accent-primary)]'
                        }
                      >
                        <path
                          d="M10 1L1 10M10 5.5L5.5 10M10 9.5L9.5 10"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="square"
                        />
                      </svg>
                    </button>
                  </>
                )}

                {/* LIVE RESIZE DIMENSION HUD READOUT */}
                {isResizingThis && (
                  <div
                    role="status"
                    data-testid="m01-resize-hud"
                    className="pointer-events-none absolute bottom-2 right-6 z-30 px-2 py-0.5 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[10.5px] font-mono-tech font-bold tabular-nums uppercase tracking-[0.08em]"
                  >
                    {resizeState.currentColSpan}/12 COLS ·{' '}
                    {resizeState.currentHeightPx !== null
                      ? `${resizeState.currentHeightPx}PX`
                      : 'AUTO'}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* FLOATING COMPOSITOR-ONLY DRAG GHOST */}
      {dragState && (
        <div
          aria-hidden="true"
          data-testid="m01-drag-ghost"
          className="pointer-events-none fixed top-0 left-0 z-50 px-3 py-1.5 border border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-lg flex items-center gap-2"
          style={{
            transform: `translate3d(${dragState.pointerX + 14}px, ${dragState.pointerY + 12}px, 0)`,
          }}
        >
          <GripVertical className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
          <span className="text-[12px] font-mono-tech font-semibold whitespace-nowrap">
            {dragState.label}
          </span>
          <span className="text-[11px] font-mono-tech text-[var(--text-muted)] tabular-nums">
            {dragState.colSpan}/12
          </span>
        </div>
      )}
    </div>
  );
};

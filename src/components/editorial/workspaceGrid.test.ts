import test from 'node:test';
import assert from 'node:assert/strict';
import {
  M01_WIDGET_CATALOG,
  clampWidgetHeightPx,
  createDefaultWorkspaceLayout,
  createPresetWorkspaceLayout,
  deserializeWorkspaceLayout,
  detectActivePreset,
  isDefaultWorkspaceLayout,
  moveWorkspaceWidgetByOffset,
  reorderWorkspaceWidgets,
  serializeWorkspaceLayout,
  snapColSpanFromWidth,
  stepWidgetColSpan,
  toggleWidgetVisibility,
  updateWidgetGeometry,
} from './workspaceGrid';

test('default workspace layout hides offloaded infra widgets while keeping executive widgets visible', () => {
  const layout = createDefaultWorkspaceLayout();
  assert.equal(layout.length, M01_WIDGET_CATALOG.length);
  assert.equal(isDefaultWorkspaceLayout(layout), true);
  assert.equal(detectActivePreset(layout), 'standard');

  assert.equal(layout.find((i) => i.id === 'health_pulse')?.hidden, true);
  assert.equal(layout.find((i) => i.id === 'recent_logs')?.hidden, true);
  assert.equal(layout.find((i) => i.id === 'anomaly_heatmap')?.hidden, true);

  const workDist = layout.find((i) => i.id === 'work_distribution');
  const fleet = layout.find((i) => i.id === 'fleet_context');
  const hero = layout.find((i) => i.id === 'verdict_hero');
  assert.equal(workDist?.colSpan, 6);
  assert.equal(workDist?.hidden, false);
  assert.equal(fleet?.colSpan, 6);
  assert.equal(hero?.colSpan, 12);
});

test('snapColSpanFromWidth snaps cleanly to valid 12-column spans respecting minCols', () => {
  assert.equal(snapColSpanFromWidth(380, 1200, 4), 4);
  assert.equal(snapColSpanFromWidth(610, 1200, 4), 6);
  assert.equal(snapColSpanFromWidth(820, 1200, 4), 8);
  assert.equal(snapColSpanFromWidth(1150, 1200, 4), 12);
  // Respects minCols = 6 even when dragged narrow
  assert.equal(snapColSpanFromWidth(250, 1200, 6), 6);
});

test('stepWidgetColSpan steps cleanly across allowed column spans', () => {
  assert.equal(stepWidgetColSpan(12, 'shrink', 4), 8);
  assert.equal(stepWidgetColSpan(8, 'shrink', 4), 6);
  assert.equal(stepWidgetColSpan(6, 'shrink', 4), 4);
  assert.equal(stepWidgetColSpan(4, 'shrink', 4), 4);
  assert.equal(stepWidgetColSpan(6, 'shrink', 6), 6);
  assert.equal(stepWidgetColSpan(6, 'expand', 6), 8);
  assert.equal(stepWidgetColSpan(8, 'expand', 6), 12);
  assert.equal(stepWidgetColSpan(12, 'expand', 6), 12);
});

test('clampWidgetHeightPx snaps to 20px increments within widget bounds', () => {
  assert.equal(clampWidgetHeightPx(347, 'recent_logs'), 340);
  assert.equal(clampWidgetHeightPx(355, 'recent_logs'), 360);
  assert.equal(clampWidgetHeightPx(80, 'recent_logs'), 220);
  assert.equal(clampWidgetHeightPx(1500, 'recent_logs'), 760);
});

test('reorderWorkspaceWidgets moves source widget to target slot immutably', () => {
  const initial = createDefaultWorkspaceLayout();
  const next = reorderWorkspaceWidgets(initial, 'recent_logs', 'verdict_hero');

  assert.equal(next[0].id, 'recent_logs');
  assert.equal(next[1].id, 'verdict_hero');
  assert.equal(initial[0].id, 'verdict_hero'); // original untouched
  assert.equal(isDefaultWorkspaceLayout(next), false);
  assert.equal(detectActivePreset(next), 'custom');
});

test('moveWorkspaceWidgetByOffset skips hidden widgets when moving up or down', () => {
  const layout = createDefaultWorkspaceLayout();
  // health_pulse (1) and recent_logs (2) are hidden by default; operational_timeline (3) moves up to jump ahead of verdict_hero (0)
  const moved = moveWorkspaceWidgetByOffset(layout, 'operational_timeline', -1);
  assert.equal(moved[0].id, 'operational_timeline');
});

test('toggleWidgetVisibility prevents hiding the final visible widget', () => {
  let layout = createDefaultWorkspaceLayout();
  for (const item of layout) {
    if (!item.hidden) {
      const visibleNow = layout.filter((w) => !w.hidden).length;
      if (visibleNow > 1) {
        layout = toggleWidgetVisibility(layout, item.id);
      }
    }
  }
  const remaining = layout.filter((w) => !w.hidden);
  assert.equal(remaining.length, 1);

  // Attempting to hide the last visible widget is a safe no-op
  const blocked = toggleWidgetVisibility(layout, remaining[0].id);
  assert.equal(blocked.filter((w) => !w.hidden).length, 1);
});

test('presets generate distinct valid layouts and detectActivePreset recognizes them', () => {
  const opsSplit = createPresetWorkspaceLayout('ops_split');
  assert.equal(detectActivePreset(opsSplit), 'ops_split');
  assert.equal(opsSplit.find((w) => w.id === 'recent_logs')?.colSpan, 6);
  assert.equal(opsSplit.find((w) => w.id === 'anomaly_heatmap')?.colSpan, 6);

  const telemetryFirst = createPresetWorkspaceLayout('telemetry_first');
  assert.equal(detectActivePreset(telemetryFirst), 'telemetry_first');
  assert.equal(telemetryFirst[0].id, 'health_pulse');
});

test('serialize and deserialize recover custom geometry and repair partial or invalid storage', () => {
  let layout = createDefaultWorkspaceLayout();
  layout = reorderWorkspaceWidgets(layout, 'anomaly_heatmap', 'health_pulse');
  layout = updateWidgetGeometry(layout, 'recent_logs', { colSpan: 6, heightPx: 358 });
  layout = toggleWidgetVisibility(layout, 'honesty_invariants');

  const raw = serializeWorkspaceLayout(layout);
  const restored = deserializeWorkspaceLayout(raw);

  assert.equal(restored.length, M01_WIDGET_CATALOG.length);
  assert.equal(restored[1].id, 'anomaly_heatmap');
  assert.equal(restored.find((w) => w.id === 'recent_logs')?.colSpan, 6);
  assert.equal(restored.find((w) => w.id === 'recent_logs')?.heightPx, 360);
  assert.equal(restored.find((w) => w.id === 'honesty_invariants')?.hidden, true);

  // Corrupted JSON falls back cleanly to default
  const fallback = deserializeWorkspaceLayout('{broken json');
  assert.equal(isDefaultWorkspaceLayout(fallback), true);

  // Partial stored layout automatically backfills missing catalog widgets
  const partial = deserializeWorkspaceLayout(
    JSON.stringify({
      version: 1,
      items: [{ id: 'recent_logs', colSpan: 4, heightPx: 300, hidden: false }],
    })
  );
  assert.equal(partial.length, M01_WIDGET_CATALOG.length);
  assert.equal(partial[0].id, 'recent_logs');
  assert.equal(partial[0].colSpan, 4);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SNAPSHOT } from '../../data/demoSnapshot';
import {
  HEATMAP_DAY_COUNT,
  HEATMAP_SLOT_COUNT,
  buildAnomalyDensityHeatmap,
  classifyHeatmapIntensity,
} from './anomalyHeatmap';
import type { RuntimeLogEntry } from './runtimeLogs';

test('classifyHeatmapIntensity maps counts onto 0..4 thermal scale cleanly', () => {
  assert.equal(classifyHeatmapIntensity(0, 10), 0);
  assert.equal(classifyHeatmapIntensity(1, 10), 1);
  assert.equal(classifyHeatmapIntensity(3, 10), 2);
  assert.equal(classifyHeatmapIntensity(6, 10), 3);
  assert.equal(classifyHeatmapIntensity(9, 10), 4);
  assert.equal(classifyHeatmapIntensity(5, 0), 0);
});

test('buildAnomalyDensityHeatmap generates 7x12 grid with consistent totals and peak window', () => {
  const model = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'ALL', 'en');

  assert.equal(model.rows.length, HEATMAP_DAY_COUNT);
  assert.equal(model.slotShortLabels.length, HEATMAP_SLOT_COUNT);
  assert.equal(model.slotTotals.length, HEATMAP_SLOT_COUNT);

  const cellSum = model.rows.reduce(
    (sum, r) => sum + r.cells.reduce((s, c) => s + c.activeCount, 0),
    0
  );
  const slotSum = model.slotTotals.reduce((a, b) => a + b, 0);

  assert.equal(cellSum, model.totalAnomalies);
  assert.equal(slotSum, model.totalAnomalies);
  assert.equal(model.totalAnomalies, model.totalErrors + model.totalWarns);
  assert.equal(model.peakWindowLabel, '18:00–20:00 (+07)');
  assert.ok(model.peakCell.activeCount === model.maxCellCount);
  assert.equal(model.peakCell.intensity, 4);
});

test('buildAnomalyDensityHeatmap switches cleanly between ALL, ERROR, and WARN modes', () => {
  const allModel = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'ALL', 'vi');
  const errModel = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'ERROR', 'vi');
  const warnModel = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'WARN', 'vi');

  assert.equal(errModel.totalAnomalies, errModel.totalErrors);
  assert.equal(warnModel.totalAnomalies, warnModel.totalWarns);
  assert.equal(allModel.totalAnomalies, errModel.totalAnomalies + warnModel.totalAnomalies);
  assert.equal(allModel.rows[0].dayLabel, 'T2');
  assert.equal(allModel.rows[6].dayLabel, 'CN');
});

test('buildAnomalyDensityHeatmap incorporates live ERROR events into the corresponding UTC+7 slot', () => {
  const base = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'ERROR', 'en');

  // 2026-12-01T12:15:00Z => Tuesday 19:15 (+07) => dayIndex=1 (Tue), slotIndex=9 (18:00–20:00)
  const liveEvent: RuntimeLogEntry = {
    id: 'LOG-LIVE-ERR-1',
    timestamp: '2026-12-01T12:15:00.000Z',
    level: 'ERROR',
    service: 'M01_DIAGNOSTIC',
    port: null,
    code: 'DIAG-ERR',
    message: 'Peak failure test',
    sourceRef: 'm01:diagnostic',
  };

  const boosted = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'ERROR', 'en', [liveEvent]);
  assert.equal(boosted.totalErrors, base.totalErrors + 1);
  assert.equal(boosted.rows[1].cells[9].errorCount, base.rows[1].cells[9].errorCount + 1);
});

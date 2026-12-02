import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SNAPSHOT } from '../../data/demoSnapshot';
import {
  HEALTH_WINDOW_SIZE,
  advanceHealthTelemetry,
  buildInitialHealthTelemetry,
  classifyLoadLevel,
  getMetricColorToken,
  runSystemDiagnosticScan,
} from './systemHealthPulse';

test('classifyLoadLevel maps load thresholds and maintenance standby correctly', () => {
  assert.equal(classifyLoadLevel(42, false), 'nominal');
  assert.equal(classifyLoadLevel(72, false), 'elevated');
  assert.equal(classifyLoadLevel(91, false), 'critical');
  assert.equal(classifyLoadLevel(25, true), 'standby');
  assert.equal(classifyLoadLevel(90, true), 'critical');
});

test('getMetricColorToken assigns distinct nominal colors and semantic alert colors', () => {
  assert.equal(getMetricColorToken('cpu', 'nominal'), 'var(--data-cyan)');
  assert.equal(getMetricColorToken('memory', 'nominal'), 'var(--data-emerald)');
  assert.equal(getMetricColorToken('network', 'nominal'), 'var(--data-volt)');
  assert.equal(getMetricColorToken('cpu', 'elevated'), 'var(--accent-primary)');
  assert.equal(getMetricColorToken('memory', 'critical'), 'var(--data-coral)');
  assert.equal(getMetricColorToken('network', 'standby'), 'var(--text-muted)');
});

test('buildInitialHealthTelemetry produces bounded sliding-window sparklines for CPU, Memory, and Network', () => {
  const state = buildInitialHealthTelemetry(DEMO_SNAPSHOT, false, {
    sampleCount: 16,
    nowMs: 1_776_000_000_000,
  });

  assert.equal(state.metrics.cpu.series.length, 16);
  assert.equal(state.metrics.memory.series.length, 16);
  assert.equal(state.metrics.network.series.length, 16);
  assert.ok(state.metrics.cpu.current >= 5 && state.metrics.cpu.current <= 98);
  assert.ok(state.metrics.memory.current >= 16 && state.metrics.memory.current <= 96);
  assert.ok(state.metrics.network.current >= 10 && state.metrics.network.current <= 400);
});

test('advanceHealthTelemetry preserves window size and reduces load under maintenanceMode', () => {
  let state = buildInitialHealthTelemetry(DEMO_SNAPSHOT, false, {
    sampleCount: HEALTH_WINDOW_SIZE,
    nowMs: 1_776_000_000_000,
  });
  const initialCpu = state.metrics.cpu.current;

  for (let i = 0; i < 10; i += 1) {
    state = advanceHealthTelemetry(state, DEMO_SNAPSHOT, {
      maintenanceMode: true,
      nowMs: state.lastUpdatedMs + 1500,
    });
  }

  assert.equal(state.maintenanceMode, true);
  assert.equal(state.metrics.cpu.series.length, HEALTH_WINDOW_SIZE);
  assert.ok(
    state.metrics.cpu.current < initialCpu,
    `Expected maintenance CPU (${state.metrics.cpu.current}) < initial CPU (${initialCpu})`
  );
  assert.equal(state.metrics.cpu.level, 'standby');
});

test('runSystemDiagnosticScan reflects real snapshot findings for services, P0 gaps, and pending decisions', () => {
  const telemetry = buildInitialHealthTelemetry(DEMO_SNAPSHOT, false, {
    nowMs: 1_776_000_000_000,
  });

  const report = runSystemDiagnosticScan(DEMO_SNAPSHOT, telemetry, false, 'en', 1_776_000_005_000);

  assert.equal(report.checks.length, 5);
  assert.equal(report.passCount + report.warnCount + report.failCount, 5);
  assert.ok(report.scanId.startsWith('DIAG-'));
  assert.equal(report.overallStatus, 'fail');

  const coreCheck = report.checks.find((c) => c.id === 'diag-core-blocks');
  assert.ok(coreCheck, 'Expected core block integrity check');
  assert.equal(coreCheck.targetModule, 'M08_ARCHITECTURE');
});

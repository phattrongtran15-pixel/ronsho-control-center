import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SNAPSHOT } from '../../data/demoSnapshot';
import { buildAnomalyDensityHeatmap } from './anomalyHeatmap';
import type { RuntimeLogEntry } from './runtimeLogs';
import {
  ANOMALY_AUDIO_GAIN_MAP,
  buildSubtleChimeNotes,
  detectCriticalPeakTransition,
  extractHeatmapPeakFingerprint,
  shouldPlayAlertSound,
} from './anomalyAudioAlert';

test('detectCriticalPeakTransition returns null on initial baseline and unchanged model', () => {
  const baselineModel = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'ALL', 'en', []);
  assert.equal(detectCriticalPeakTransition(null, baselineModel, 1000), null);

  const fp = extractHeatmapPeakFingerprint(baselineModel);
  assert.equal(fp.peakSlotIndex, 9); // 18:00-20:00 (+07)
  assert.ok(fp.criticalCellIds.length >= 1);
  assert.equal(detectCriticalPeakTransition(fp, baselineModel, 2000), null);
});

test('detectCriticalPeakTransition detects peak_intensified when a live error hits the critical peak window', () => {
  const baseModel = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'ALL', 'en', []);
  const prevFp = extractHeatmapPeakFingerprint(baseModel);

  // 2026-11-28T12:34:30Z = Saturday 19:34:30 (+07), inside slot 9 (18:00-20:00)
  const spikeEvent: RuntimeLogEntry = {
    id: 'SIM-SPIKE-1',
    timestamp: '2026-11-28T12:34:30Z',
    level: 'ERROR',
    service: 'Pulse :8001',
    port: 8001,
    code: 'PULSE_DEGRADED',
    message: 'Peak load failure spike',
    sourceRef: 'sim:spike',
  };

  const nextModel = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'ALL', 'en', [spikeEvent]);
  const alert = detectCriticalPeakTransition(prevFp, nextModel, 5000);

  assert.ok(alert);
  assert.equal(alert.reason, 'peak_intensified');
  assert.equal(alert.windowLabel, '18:00–20:00 (+07)');
  assert.ok(alert.delta >= 1);
});

test('detectCriticalPeakTransition detects new_peak_window when a burst shifts the recurring peak slot', () => {
  const baseModel = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'ALL', 'en', []);
  const prevFp = extractHeatmapPeakFingerprint(baseModel);

  // Flood slot 1 (02:00-04:00 +07 on Mon -> 2026-11-22T19:30:00Z = Mon 02:30 +07)
  const burstEvents: RuntimeLogEntry[] = Array.from({ length: 65 }, (_, i) => ({
    id: `BURST-${i}`,
    timestamp: '2026-11-22T19:30:00Z',
    level: 'ERROR',
    service: 'Gateway :8788',
    port: 8788,
    code: 'HTTP_404_STORM',
    message: 'Simulated surge in 02:00-04:00 window',
    sourceRef: 'sim:burst',
  }));

  const nextModel = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'ALL', 'en', burstEvents);
  const alert = detectCriticalPeakTransition(prevFp, nextModel, 9000);

  assert.ok(alert);
  assert.equal(alert.reason, 'new_peak_window');
  assert.equal(alert.windowLabel, '02:00–04:00 (+07)');
});

test('detectCriticalPeakTransition detects new_critical_cell when another day/slot crosses Tier-4', () => {
  const baseModel = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'ALL', 'en', []);
  const prevFp = extractHeatmapPeakFingerprint(baseModel);

  // Boost Monday 10:00-12:00 (+07 -> 2026-11-23T03:30:00Z) until it crosses Tier-4 without overtaking slot 9 total
  const boostEvents: RuntimeLogEntry[] = Array.from({ length: 8 }, (_, i) => ({
    id: `CELL-BOOST-${i}`,
    timestamp: '2026-11-23T03:30:00Z',
    level: 'ERROR',
    service: 'Skill Gateway :8788',
    port: 8788,
    code: 'SHIFT_SPIKE',
    message: 'Morning shift critical spike',
    sourceRef: 'sim:cell',
  }));

  const nextModel = buildAnomalyDensityHeatmap(DEMO_SNAPSHOT, 'ALL', 'en', boostEvents);
  const alert = detectCriticalPeakTransition(prevFp, nextModel, 12000);

  assert.ok(alert);
  assert.equal(alert.reason, 'new_critical_cell');
  assert.equal(alert.cellId, 'd0-s5');
});

test('shouldPlayAlertSound honors enabled toggle and anti-spam cooldown window', () => {
  assert.equal(
    shouldPlayAlertSound({ enabled: false, lastPlayedAtMs: null, nowMs: 1000 }),
    false
  );
  assert.equal(
    shouldPlayAlertSound({ enabled: true, lastPlayedAtMs: null, nowMs: 1000 }),
    true
  );
  assert.equal(
    shouldPlayAlertSound({ enabled: true, lastPlayedAtMs: 1000, nowMs: 2500, cooldownMs: 3000 }),
    false
  );
  assert.equal(
    shouldPlayAlertSound({ enabled: true, lastPlayedAtMs: 1000, nowMs: 4100, cooldownMs: 3000 }),
    true
  );
});

test('subtle chime recipes and volume gains stay within calm non-intrusive studio bounds', () => {
  assert.ok(ANOMALY_AUDIO_GAIN_MAP.low < ANOMALY_AUDIO_GAIN_MAP.medium);
  assert.ok(ANOMALY_AUDIO_GAIN_MAP.medium < ANOMALY_AUDIO_GAIN_MAP.high);
  assert.ok(ANOMALY_AUDIO_GAIN_MAP.high <= 0.18);

  for (const reason of ['new_peak_window', 'new_critical_cell', 'peak_intensified', 'test'] as const) {
    const notes = buildSubtleChimeNotes(reason);
    assert.ok(notes.length >= 2);
    for (const n of notes) {
      assert.ok(n.freqHz >= 300 && n.freqHz <= 900);
      assert.ok(n.durationSec > 0 && n.durationSec <= 0.45);
    }
  }
});

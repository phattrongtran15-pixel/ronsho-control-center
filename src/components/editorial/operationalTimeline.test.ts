import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SNAPSHOT } from '../../data/demoSnapshot';
import {
  appendSimulatedEvent,
  buildOperationalTimelineEvents,
  createSimulatedTimelineEvent,
  filterOperationalTimelineEvents,
  formatEventDuration,
  summarizeTimelineHealth,
} from './operationalTimeline';

test('buildOperationalTimelineEvents produces chronological UTC+7 events with detailed metadata and markers', () => {
  const events = buildOperationalTimelineEvents(DEMO_SNAPSHOT, 'en');
  assert.ok(events.length >= 10, `expected at least 10 timeline events, got ${events.length}`);

  // Last event sits at the 19:34 (+07) audit window anchor
  const last = events[events.length - 1];
  assert.equal(last.shortTime, '19:34');
  assert.ok(last.fullTime.includes('(+07)'));
  assert.equal(last.code, 'DEC-001');
  assert.equal(last.markerKind, 'gate_transition');

  let prevTs = 0;
  for (const evt of events) {
    assert.ok(evt.timestampUtcMs >= prevTs, 'events must be chronologically sorted');
    prevTs = evt.timestampUtcMs;
    assert.ok(evt.statusScore >= 0 && evt.statusScore <= 100, `score out of range: ${evt.statusScore}`);
    assert.ok(evt.throughputRpm > 0, `throughput must be positive: ${evt.throughputRpm}`);
    assert.ok(evt.agentId.length > 0, `missing agentId on ${evt.id}`);
    assert.ok(evt.durationMs > 0, `missing durationMs on ${evt.id}`);
    assert.ok(evt.title.length > 0);
    assert.ok(evt.selection.id.length > 0);
  }

  const summary = summarizeTimelineHealth(events);
  assert.ok(summary.anomalies > 0, 'baseline timeline should include anomaly_spike markers');
  assert.ok(summary.maintenance > 0, 'baseline timeline should include maintenance_trigger markers');
  assert.ok(summary.gates > 0, 'baseline timeline should include gate_transition markers');
});

test('filterOperationalTimelineEvents and summarizeTimelineHealth accurately partition severities', () => {
  const events = buildOperationalTimelineEvents(DEMO_SNAPSHOT, 'vi');
  const summary = summarizeTimelineHealth(events);

  assert.equal(summary.total, events.length);
  assert.ok(summary.critical > 0, 'should include critical P0/DEGRADED events');
  assert.ok(summary.warning > 0, 'should include warning drift/queue events');
  assert.ok(summary.nominal > 0, 'should include nominal baseline events');
  assert.equal(summary.critical + summary.warning + summary.nominal, summary.total);

  const criticalOnly = filterOperationalTimelineEvents(events, 'critical');
  assert.equal(criticalOnly.length, summary.critical);
  assert.ok(criticalOnly.every((e) => e.severity === 'critical'));

  const allEvents = filterOperationalTimelineEvents(events, 'ALL');
  assert.equal(allEvents.length, events.length);
});

test('createSimulatedTimelineEvent and appendSimulatedEvent stream realistic markers within bounded buffer', () => {
  const base = buildOperationalTimelineEvents(DEMO_SNAPSHOT, 'en');
  let series = base;
  let lastTs = base[base.length - 1].timestampUtcMs;

  const seenMarkers = new Set<string>();
  for (let i = 0; i < 7; i += 1) {
    const next = createSimulatedTimelineEvent({
      snapshot: DEMO_SNAPSHOT,
      locale: 'en',
      sequence: i,
      lastTimestampUtcMs: lastTs,
      stepSeconds: 20,
    });
    assert.equal(next.isSimulated, true);
    assert.equal(next.timestampUtcMs, lastTs + 20_000);
    assert.ok(next.fullTime.includes('(+07)'));
    assert.ok(next.agentId.length > 0);
    assert.ok(next.durationMs > 0);
    seenMarkers.add(next.markerKind);
    series = appendSimulatedEvent(series, next, 20);
    lastTs = next.timestampUtcMs;
  }

  assert.equal(series.length, 20, 'appendSimulatedEvent must cap buffer at maxPoints');
  assert.ok(seenMarkers.has('maintenance_trigger'), 'live cycle must include maintenance triggers');
  assert.ok(seenMarkers.has('anomaly_spike'), 'live cycle must include anomaly spikes');
  assert.ok(seenMarkers.has('gate_transition'), 'live cycle must include gate transitions');
});

test('formatEventDuration renders milliseconds, seconds, and minutes cleanly', () => {
  assert.equal(formatEventDuration(42), '42 ms');
  assert.equal(formatEventDuration(1420), '1.42 s');
  assert.equal(formatEventDuration(65_000), '1m 05s');
});

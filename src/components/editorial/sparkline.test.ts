import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildModuleSparkline24h,
  buildWorkTrend24h,
  computeSparklineDomain,
  computeSparklineGeometry,
  formatSparklineCaption,
  formatSparklineDelta,
  getSparklineTooltipAlignment,
  type SparklineProfileId,
} from './sparkline';

test('buildWorkTrend24h returns 24 exact UTC+7 timestamps crossing midnight and ending at currentTotal', () => {
  const series = buildWorkTrend24h(170, '2026-11-28T12:34:00Z (19:34 ICT)');
  assert.equal(series.length, 24);
  assert.equal(series[0].label, '27/11 · 20:34 (+07)');
  assert.equal(series[23].label, '28/11 · 19:34 (+07)');
  assert.equal(series[23].value, 170);
  assert.equal(series[0].value, 158);
  assert.ok(series.every((p) => p.value >= 0));
});

test('buildWorkTrend24h falls back cleanly when capture timestamp is missing', () => {
  const series = buildWorkTrend24h(170);
  assert.equal(series.length, 24);
  assert.equal(series[0].label, '20:00 (+07)');
  assert.equal(series[23].label, '19:00 (+07)');
  assert.deepEqual(buildWorkTrend24h(0), []);
  assert.deepEqual(buildWorkTrend24h(-5), []);
});

test('buildModuleSparkline24h generates valid 24h UTC+7 series for all M01-M11 profiles', () => {
  const cases: Array<[SparklineProfileId, number, { minVal?: number; maxVal?: number }?]> = [
    ['work_throughput', 170],
    ['ron_approval_queue', 9],
    ['work_velocity', 170],
    ['ai_fleet_active', 9],
    ['fleet_uptime_pct', 89, { minVal: 0, maxVal: 100 }],
    ['safety_events', 8],
    ['runtime_uptime_pct', 80, { minVal: 0, maxVal: 100 }],
    ['verifier_queue', 50],
    ['core_blocks_files', 94],
    ['skill_cards_inventory', 350],
    ['workflow_contracts', 24],
    ['report_readiness', 7],
  ];

  for (const [profile, endValue, opts] of cases) {
    const series = buildModuleSparkline24h(profile, endValue, '2026-11-28T12:34:00Z (19:34 ICT)', opts);
    assert.equal(series.length, 24, `profile ${profile} should emit 24 points`);
    assert.equal(series[23].value, endValue, `profile ${profile} must end on exact KPI value`);
    assert.equal(series[23].label, '28/11 · 19:34 (+07)');
    assert.ok(series.every((p) => p.label.includes('(+07)')));
    assert.ok(series.every((p) => p.value >= (opts?.minVal ?? 0)));
    if (opts?.maxVal !== undefined) {
      assert.ok(series.every((p) => p.value <= opts.maxVal!));
    }
    const geom = computeSparklineGeometry(series, 220, 40, 3, 5);
    assert.ok(geom.linePath.startsWith('M '));
    assert.ok(geom.coords.every((c) => Number.isFinite(c.x) && Number.isFinite(c.y)));
  }

  // Runtime uptime dip reflects degradation (starts higher at 90% and ends at 80%)
  const uptime = buildModuleSparkline24h('runtime_uptime_pct', 80, '2026-11-28T12:34:00Z', {
    minVal: 0,
    maxVal: 100,
  });
  assert.equal(uptime[0].value, 90);
  assert.equal(uptime[23].value, 80);
});

test('getSparklineTooltipAlignment clamps near left and right edges', () => {
  assert.equal(getSparklineTooltipAlignment(0), 'left');
  assert.equal(getSparklineTooltipAlignment(0.25), 'left');
  assert.equal(getSparklineTooltipAlignment(0.5), 'center');
  assert.equal(getSparklineTooltipAlignment(0.75), 'right');
  assert.equal(getSparklineTooltipAlignment(1), 'right');
});

test('computeSparklineGeometry produces finite SVG paths and accurate deltas', () => {
  const series = buildWorkTrend24h(170, '2026-11-28T12:34:00Z (19:34 ICT)');
  const geom = computeSparklineGeometry(series, 200, 44);

  assert.equal(geom.coords.length, 24);
  assert.equal(geom.start, 158);
  assert.equal(geom.end, 170);
  assert.equal(geom.delta, 12);
  assert.equal(geom.deltaPercent, 7.6);
  assert.ok(geom.linePath.startsWith('M '));
  assert.ok(geom.areaPath.endsWith(' Z'));
  assert.ok(geom.coords.every((c) => Number.isFinite(c.x) && Number.isFinite(c.y)));
});

test('computeSparklineGeometry handles flat series without NaN', () => {
  const flat = [
    { label: '00:00 (+07)', value: 50 },
    { label: '01:00 (+07)', value: 50 },
    { label: '02:00 (+07)', value: 50 },
  ];
  const geom = computeSparklineGeometry(flat, 180, 40);
  assert.equal(geom.delta, 0);
  assert.equal(geom.deltaPercent, 0);
  assert.ok(geom.coords.every((c) => c.y === 20));
});

test('formatSparklineCaption appends configurable fixtureTag cleanly without duplication', () => {
  assert.equal(formatSparklineCaption('Approvals', true), 'Approvals [Fixture]');
  assert.equal(formatSparklineCaption('Approvals', false), 'Approvals');
  assert.equal(formatSparklineCaption('Uptime', true, '[Demo]'), 'Uptime [Demo]');
  assert.equal(formatSparklineCaption('Uptime [Fixture]', true), 'Uptime [Fixture]');
});

test('formatSparklineDelta and computeSparklineDomain handle percent, numeric, and flat series', () => {
  assert.equal(formatSparklineDelta(-10, -11.1, '%'), '-10%');
  assert.equal(formatSparklineDelta(12, 7.6, 'Works'), '+12 (+7.6%)');
  assert.equal(formatSparklineDelta(3, null), '+3');

  const [flatMin, flatMax] = computeSparklineDomain([
    { label: '00:00 (+07)', value: 50 },
    { label: '01:00 (+07)', value: 50 },
  ]);
  assert.equal(flatMin, 49);
  assert.equal(flatMax, 51);

  const [dMin, dMax] = computeSparklineDomain([
    { label: '00:00 (+07)', value: 80 },
    { label: '01:00 (+07)', value: 90 },
  ]);
  assert.ok(dMin < 80 && dMax > 90);
});

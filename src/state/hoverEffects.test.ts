import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOVER_SPRING_PRESETS,
  POINTER_GLOW_PRESETS,
  clampGlowIntensity,
  normalizeHoverSpringLift,
  normalizePointerGlowPreset,
  resolveHoverCssVars,
} from './hoverEffects';

test('normalizers and intensity clamping handle valid and fallback values cleanly', () => {
  assert.equal(POINTER_GLOW_PRESETS.length, 4);
  assert.equal(HOVER_SPRING_PRESETS.length, 4);

  assert.equal(normalizePointerGlowPreset('vivid'), 'vivid');
  assert.equal(normalizePointerGlowPreset('invalid-preset'), 'spotlight');

  assert.equal(normalizeHoverSpringLift('bouncy'), 'bouncy');
  assert.equal(normalizeHoverSpringLift(undefined), 'snappy');

  assert.equal(clampGlowIntensity(-10), 0);
  assert.equal(clampGlowIntensity(150), 100);
  assert.equal(clampGlowIntensity(72.6), 73);
  assert.equal(clampGlowIntensity(NaN), 65);
});

test('resolveHoverCssVars zeroes glow and motion when reducedMotion or hoverEffects is disabled', () => {
  const vars = resolveHoverCssVars({
    hoverEffects: true,
    reducedMotion: true,
    resolvedTheme: 'dark',
    pointerGlowPreset: 'vivid',
    pointerGlowIntensity: 100,
    hoverSpringLift: 'bouncy',
    clickPressBounce: true,
  });

  assert.equal(vars['--pointer-glow-alpha'], '0');
  assert.equal(vars['--hover-lift-y'], '0px');
  assert.equal(vars['--hover-scale'], '1');
  assert.equal(vars['--hover-press-scale'], '1');
});

test('resolveHoverCssVars scales spotlight brightness, spring lift, and click bounce dynamically', () => {
  const lowGlow = resolveHoverCssVars({
    hoverEffects: true,
    reducedMotion: false,
    resolvedTheme: 'dark',
    pointerGlowPreset: 'spotlight',
    pointerGlowIntensity: 20,
    hoverSpringLift: 'soft',
    clickPressBounce: false,
  });

  const highGlow = resolveHoverCssVars({
    hoverEffects: true,
    reducedMotion: false,
    resolvedTheme: 'dark',
    pointerGlowPreset: 'vivid',
    pointerGlowIntensity: 95,
    hoverSpringLift: 'bouncy',
    clickPressBounce: true,
  });

  assert.ok(Number(highGlow['--pointer-glow-alpha']) > Number(lowGlow['--pointer-glow-alpha']));
  assert.equal(lowGlow['--hover-lift-y'], '-2px');
  assert.equal(highGlow['--hover-lift-y'], '-6px');
  assert.equal(lowGlow['--hover-press-scale'], '1');
  assert.equal(highGlow['--hover-press-scale'], '0.974');
  assert.ok(highGlow['--hover-spring-ease'].includes('cubic-bezier'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PAGE_TRANSITION_PRESETS,
  TRANSITION_SPEED_MS,
  getPageTransitionClassName,
  getPageTransitionDurationMs,
  normalizePageTransition,
  normalizeTransitionSpeed,
  resolveEffectiveTransition,
} from './pageTransitions';

test('Page transition catalog provides 8 distinct modes and validates normalization fallbacks', () => {
  assert.equal(PAGE_TRANSITION_PRESETS.length, 8);
  assert.equal(normalizePageTransition('blur-morph'), 'blur-morph');
  assert.equal(normalizePageTransition('perspective-flip'), 'perspective-flip');
  assert.equal(normalizePageTransition('invalid-mode'), 'apple-spring');
  assert.equal(normalizeTransitionSpeed('fast'), 'fast');
  assert.equal(normalizeTransitionSpeed('smooth'), 'smooth');
  assert.equal(normalizeTransitionSpeed('bogus'), 'normal');
});

test('Reduced motion always forces effective transition to none with 0ms duration', () => {
  assert.equal(resolveEffectiveTransition('perspective-flip', true), 'none');
  assert.equal(getPageTransitionClassName('perspective-flip', 'forward', true), '');
  assert.equal(getPageTransitionDurationMs('apple-spring', 'smooth', true), 0);
});

test('Directional horizontal slide emits forward and backward CSS classes and respects speed map', () => {
  assert.equal(getPageTransitionClassName('slide-x', 'forward', false), 'page-tx-slide-x-fwd');
  assert.equal(getPageTransitionClassName('slide-x', 'backward', false), 'page-tx-slide-x-back');
  assert.equal(getPageTransitionClassName('blur-morph', 'forward', false), 'page-tx-blur-morph');
  assert.equal(getPageTransitionDurationMs('zoom-scale', 'fast', false), TRANSITION_SPEED_MS.fast);
  assert.equal(getPageTransitionDurationMs('zoom-scale', 'smooth', false), TRANSITION_SPEED_MS.smooth);
});

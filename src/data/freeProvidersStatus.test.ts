import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_FREE_PROVIDERS_ENV,
  CANONICAL_TASK_PROFILES,
  FREE_PROVIDERS_SCHEMA_ID,
  formatSavedTokensCount,
  getEnvVarsForProvider,
  getLightStateStyle,
  parseFreeProvidersStatusPayload,
  resolveLightColor,
} from './freeProvidersStatus';

test('Canonical free providers strictly declare the 5 required env var names and 5 task profiles', () => {
  assert.equal(CANONICAL_FREE_PROVIDERS_ENV.length, 4);
  assert.deepEqual(getEnvVarsForProvider('groq'), ['GROQ_API_KEY']);
  assert.deepEqual(getEnvVarsForProvider('gemini'), ['GEMINI_API_KEYS']);
  assert.deepEqual(getEnvVarsForProvider('openrouter'), ['OPENROUTER_API_KEY']);
  assert.deepEqual(getEnvVarsForProvider('cloudflare'), [
    'CLOUDFLARE_API_TOKEN',
    'CLOUDFLARE_ACCOUNT_ID',
  ]);
  assert.deepEqual(
    CANONICAL_TASK_PROFILES.map((t) => t.id),
    ['reasoning', 'coding', 'long_read', 'bulk_filter', 'audio']
  );
});

test('Light state to color mapping strictly follows ONLINE=green, COOLDOWN_429=yellow, NO_KEY=gray, DEGRADED=red', () => {
  assert.equal(resolveLightColor('ONLINE'), 'green');
  assert.equal(resolveLightColor('COOLDOWN_429'), 'yellow');
  assert.equal(resolveLightColor('NO_KEY'), 'gray');
  assert.equal(resolveLightColor('DEGRADED'), 'red');

  assert.equal(getLightStateStyle('ONLINE').color, 'green');
  assert.equal(getLightStateStyle('COOLDOWN_429').color, 'yellow');
  assert.equal(getLightStateStyle('NO_KEY').color, 'gray');
  assert.equal(getLightStateStyle('DEGRADED').color, 'red');
});

test('parseFreeProvidersStatusPayload parses live B05_FREE_PROVIDERS_4LIGHTS_V1 payload accurately', () => {
  const sample = {
    schema: FREE_PROVIDERS_SCHEMA_ID,
    owner_block: 'B05',
    boundary: 'AUX_API_OFFLOAD_ONLY_NOT_8788',
    online_providers: 2,
    total_providers: 4,
    total_saved_tokens: 184250,
    lights: [
      {
        provider_id: 'groq',
        display_name: 'GroqCloud',
        state: 'ONLINE',
        color: 'green',
        key_present: true,
        key_count: 1,
        cooldown_remaining_sec: 0,
        last_model: 'llama-3.1-8b-instant',
        success_count: 42,
        error_count: 0,
        total_saved_tokens: 94250,
        free_tier: 'Llama 3.1 8B: 14.4k RPD',
      },
      {
        provider_id: 'gemini',
        display_name: 'Google Gemini API',
        state: 'COOLDOWN_429',
        color: 'yellow',
        key_present: true,
        key_count: 5,
        cooldown_remaining_sec: 18.5,
        last_model: 'gemini-2.5-flash',
        success_count: 120,
        error_count: 3,
        total_saved_tokens: 90000,
        free_tier: '5-Key Pool',
      },
      {
        provider_id: 'openrouter',
        display_name: 'OpenRouter (:free)',
        state: 'NO_KEY',
        color: 'gray',
        key_present: false,
        key_count: 0,
        cooldown_remaining_sec: 0,
        last_model: '',
        success_count: 0,
        error_count: 0,
        total_saved_tokens: 0,
        free_tier: '20 RPM',
      },
      {
        provider_id: 'cloudflare',
        display_name: 'Cloudflare Workers AI',
        state: 'DEGRADED',
        color: 'red',
        key_present: true,
        key_count: 2,
        cooldown_remaining_sec: 0,
        last_model: '@cf/meta/llama-3.1-8b',
        success_count: 4,
        error_count: 7,
        total_saved_tokens: 0,
        free_tier: '10,000 Neurons/day',
      },
    ],
    task_profiles: ['reasoning', 'coding', 'long_read', 'bulk_filter', 'audio'],
    checked_at_utc: '2026-12-07T14:14:23.502551+00:00',
  };

  const parsed = parseFreeProvidersStatusPayload(sample);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.online_providers, 2);
    assert.equal(parsed.data.total_providers, 4);
    assert.equal(parsed.data.total_saved_tokens, 184250);
    assert.equal(parsed.data.lights.length, 4);
    assert.equal(parsed.data.lights[0].color, 'green');
    assert.deepEqual(parsed.data.lights[0].env_vars, ['GROQ_API_KEY']);
    assert.equal(parsed.data.lights[1].color, 'yellow');
    assert.equal(parsed.data.lights[1].cooldown_remaining_sec, 18.5);
    assert.equal(parsed.data.lights[2].color, 'gray');
    assert.equal(parsed.data.lights[3].color, 'red');
    assert.deepEqual(parsed.data.lights[3].env_vars, [
      'CLOUDFLARE_API_TOKEN',
      'CLOUDFLARE_ACCOUNT_ID',
    ]);
    assert.deepEqual(parsed.data.task_profiles, [
      'reasoning',
      'coding',
      'long_read',
      'bulk_filter',
      'audio',
    ]);
  }
});

test('parseFreeProvidersStatusPayload fails closed on invalid schema or empty lights', () => {
  const wrongSchema = parseFreeProvidersStatusPayload({ schema: 'WRONG_SCHEMA', lights: [] });
  assert.equal(wrongSchema.ok, false);

  const emptyLights = parseFreeProvidersStatusPayload({
    schema: FREE_PROVIDERS_SCHEMA_ID,
    lights: [],
  });
  assert.equal(emptyLights.ok, false);
});

test('formatSavedTokensCount renders UNKNOWN truthfully and formats large totals cleanly', () => {
  assert.equal(formatSavedTokensCount(null), 'UNKNOWN');
  assert.equal(formatSavedTokensCount(0), '0');
  assert.equal(formatSavedTokensCount(184250), '184.3k');
  assert.equal(formatSavedTokensCount(2_500_000), '2.50M');
});

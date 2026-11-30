import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_AI_GATEWAY_SETTINGS,
  classifyPromptTier,
  createCustomProvider,
  executeWithFallback,
  resolveExecutionPlan,
  testProviderConnection,
  type AiGatewaySettings,
} from './aiGateway';

test('classifyPromptTier routes short Q&A to fast and deep/long analysis to reasoning', () => {
  assert.equal(classifyPromptTier('Pulse :8001 đang ở trạng thái nào?'), 'fast');
  assert.equal(classifyPromptTier('Hãy phân tích nguyên nhân gốc 5 lỗ hổng P0 và lập kế hoạch Q0'), 'reasoning');
  assert.equal(classifyPromptTier('Short question', 2400), 'reasoning');
});

test('resolveExecutionPlan follows fallback priority order and skips providers without keys', () => {
  const settings: AiGatewaySettings = {
    ...DEFAULT_AI_GATEWAY_SETTINGS,
    routingMode: 'auto',
    fallbackOrder: ['groq', 'gemini', 'openrouter'],
    providers: DEFAULT_AI_GATEWAY_SETTINGS.providers.map((p) =>
      p.id === 'groq'
        ? { ...p, enabled: true, apiKey: 'gsk_test_1' }
        : p.id === 'openrouter'
          ? { ...p, enabled: true, apiKey: 'sk-or-test-2' }
          : { ...p, apiKey: '' }
    ),
  };

  const plan = resolveExecutionPlan(settings, 'Hôm nay có bao nhiêu Work?');
  assert.equal(plan.tier, 'fast');
  assert.equal(plan.steps.length, 2);
  assert.equal(plan.steps[0].provider.id, 'groq');
  assert.equal(plan.steps[0].modelId, 'llama-3.1-8b-instant');
  assert.equal(plan.steps[1].provider.id, 'openrouter');
});

test('executeWithFallback returns NO_API_KEY without issuing any network call when unconfigured', async () => {
  let called = 0;
  const mockFetch = (async () => {
    called++;
    return new Response('{}', { status: 200 });
  }) as unknown as typeof fetch;

  const res = await executeWithFallback(
    DEFAULT_AI_GATEWAY_SETTINGS,
    [{ role: 'user', content: 'Hello' }],
    0,
    mockFetch
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, 'NO_API_KEY');
  assert.equal(called, 0);
});

test('executeWithFallback automatically falls back from Provider 1 (HTTP 429) to Provider 2', async () => {
  const settings: AiGatewaySettings = {
    ...DEFAULT_AI_GATEWAY_SETTINGS,
    routingMode: 'auto',
    fallbackOrder: ['gemini', 'groq'],
    providers: DEFAULT_AI_GATEWAY_SETTINGS.providers.map((p) =>
      p.id === 'gemini'
        ? { ...p, enabled: true, apiKey: 'AIza-test' }
        : p.id === 'groq'
          ? { ...p, enabled: true, apiKey: 'gsk-test' }
          : { ...p, enabled: false, apiKey: '' }
    ),
  };

  let callCount = 0;
  const mockFetch = (async (url: string) => {
    callCount++;
    if (String(url).includes('generativelanguage.googleapis.com')) {
      return new Response('Quota exceeded', { status: 429 });
    }
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: 'Groq fallback answer ready.' } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const res = await executeWithFallback(
    settings,
    [{ role: 'user', content: 'Tình trạng hiện tại?' }],
    0,
    mockFetch
  );

  assert.equal(callCount, 2);
  assert.equal(res.ok, true);
  assert.equal(res.providerId, 'groq');
  assert.equal(res.modelId, 'llama-3.1-8b-instant');
  assert.equal(res.content, 'Groq fallback answer ready.');
  assert.equal(res.fallbackTrace.length, 1);
  assert.equal(res.fallbackTrace[0].providerId, 'gemini');
  assert.equal(res.fallbackTrace[0].statusCode, 429);
});

test('createCustomProvider parses comma-separated models and testProviderConnection measures latency', async () => {
  const custom = createCustomProvider({
    name: 'Local Ollama Proxy',
    baseUrl: 'http://localhost:11434/v1/',
    apiKey: 'local-key',
    modelsCsv: 'qwen2.5:7b, qwen2.5:32b',
  });
  assert.equal(custom.baseUrl, 'http://localhost:11434/v1');
  assert.deepEqual(custom.models, ['qwen2.5:7b', 'qwen2.5:32b']);
  assert.equal(custom.fastModel, 'qwen2.5:7b');
  assert.equal(custom.reasoningModel, 'qwen2.5:32b');

  const okPing = await testProviderConnection(
    custom,
    (async () => new Response('{"data":[]}', { status: 200 })) as unknown as typeof fetch
  );
  assert.equal(okPing.ok, true);
  assert.equal(okPing.statusCode, 200);
  assert.ok(okPing.latencyMs >= 1);
});

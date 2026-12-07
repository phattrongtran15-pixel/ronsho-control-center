import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultAiPlatformConfig,
  isValidCredentialRef,
  resolveModelRoute,
  sanitizePlatformConfigForStorage,
  validateProviderBaseUrl,
} from './aiPlatform';

test('validateProviderBaseUrl enforces HTTPS for external providers and blocks SSRF metadata/LAN IPs', () => {
  assert.equal(validateProviderBaseUrl('https://api.openai.com/v1', false).ok, true);
  assert.equal(validateProviderBaseUrl('http://api.openai.com/v1', false).ok, false);
  assert.equal(validateProviderBaseUrl('http://127.0.0.1:11434', true).ok, true);
  assert.equal(validateProviderBaseUrl('http://127.0.0.1:11434', false).ok, false);
  assert.equal(validateProviderBaseUrl('https://169.254.169.254/latest/meta-data', true).ok, false);
  assert.equal(validateProviderBaseUrl('https://10.0.0.5/v1', true).ok, false);
  assert.equal(validateProviderBaseUrl('https://192.168.1.10/v1', true).ok, false);
});

test('isValidCredentialRef accepts server env var names and rejects raw API keys', () => {
  assert.equal(isValidCredentialRef('GEMINI_API_KEY'), true);
  assert.equal(isValidCredentialRef('OPENAI_API_KEY'), true);
  assert.equal(isValidCredentialRef('LOCAL_NONE'), true);
  assert.equal(isValidCredentialRef('sk-proj-secret12345'), false);
  assert.equal(isValidCredentialRef('AIzaSyFakeKey12345'), false);
});

test('resolveModelRoute respects Local/Private privacy guard and never silently escalates to paid cloud', () => {
  const cfg = createDefaultAiPlatformConfig('2026-12-07T00:00:00Z');

  // Local / Private with Ollama disabled should block honestly instead of falling back to cloud
  const localBlocked = resolveModelRoute({
    config: cfg,
    profile: 'local_private',
  });
  assert.equal(localBlocked.ok, false);
  assert.ok(localBlocked.blockedReason?.includes('Local / Private'));

  // Sensitive data with blockSensitiveCloudTransfer=true should also refuse cloud models
  const sensitiveBlocked = resolveModelRoute({
    config: cfg,
    profile: 'auto',
    isSensitiveData: true,
  });
  assert.equal(sensitiveBlocked.ok, false);

  // Normal Auto Model picks verified enabled Gemini 4 Hydrogen
  const autoRoute = resolveModelRoute({
    config: cfg,
    profile: 'auto',
    taskType: 'ANALYZE',
  });
  assert.equal(autoRoute.ok, true);
  assert.equal(autoRoute.selectedModel?.id, 'gemini-4-hydrogen');
  assert.equal(autoRoute.selectedProvider?.id, 'prov-gemini-server');
});

test('sanitizePlatformConfigForStorage strips invalid credential refs and clamps timeout', () => {
  const cfg = createDefaultAiPlatformConfig('2026-12-07T00:00:00Z');
  cfg.providers[0].credentialRef = 'sk-raw-secret-should-not-save';
  cfg.providers[0].timeoutMs = 50;
  const clean = sanitizePlatformConfigForStorage(cfg);
  assert.equal(clean.providers[0].credentialRef, 'UNSET_CREDENTIAL_REF');
  assert.equal(clean.providers[0].timeoutMs, 2000);
});

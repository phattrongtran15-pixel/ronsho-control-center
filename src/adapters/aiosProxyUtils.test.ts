import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AIOS_DEFAULT_HTTPS_BRIDGE_URL,
  resolveValidatedBridgeRootEndpoint,
  resolveValidatedProxyTarget,
} from './aiosProxyUtils';

test('resolveValidatedProxyTarget resolves Tailscale HTTPS Bridge with subpath and query string', () => {
  const res = resolveValidatedProxyTarget({
    headerTargetUrl: 'https://ronaios.tailf358c7.ts.net',
    subPath: '/works',
    queryString: 'status=VERIFIED&priority=P0',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(
      res.targetUrl,
      'https://ronaios.tailf358c7.ts.net/api/v2/aios-adapter/works?status=VERIFIED&priority=P0'
    );
  }
});

test('resolveValidatedProxyTarget strips accidental upstream suffix and falls back to default HTTPS Bridge', () => {
  const withSuffix = resolveValidatedProxyTarget({
    headerTargetUrl: 'https://ronaios.tailf358c7.ts.net/api/v2/aios-adapter/health',
    subPath: '/health',
  });
  assert.equal(withSuffix.ok, true);
  if (withSuffix.ok) {
    assert.equal(withSuffix.targetUrl, 'https://ronaios.tailf358c7.ts.net/api/v2/aios-adapter/health');
  }

  const fallbackDefault = resolveValidatedProxyTarget({
    headerTargetUrl: '',
    envBridgeUrl: 'http://127.0.0.1:8001',
    subPath: '/overview',
  });
  assert.equal(fallbackDefault.ok, true);
  if (fallbackDefault.ok) {
    assert.equal(fallbackDefault.targetUrl, `${AIOS_DEFAULT_HTTPS_BRIDGE_URL}/api/v2/aios-adapter/overview`);
  }
});

test('resolveValidatedProxyTarget strictly blocks loopback, private IPs, cloud metadata, HTTP, and traversal', () => {
  const cases = [
    { headerTargetUrl: 'http://127.0.0.1:8001', subPath: '/health' },
    { headerTargetUrl: 'https://127.0.0.1:8001', subPath: '/health' },
    { headerTargetUrl: 'http://169.254.169.254', subPath: '/latest/meta-data' },
    { headerTargetUrl: 'https://metadata.google.internal', subPath: '/computeMetadata/v1' },
    { headerTargetUrl: 'https://10.0.0.1', subPath: '/health' },
    { headerTargetUrl: 'https://192.168.1.50', subPath: '/health' },
    { headerTargetUrl: 'https://evil.example.com', subPath: '/health' },
    { headerTargetUrl: 'https://user:pass@ronaios.tailf358c7.ts.net', subPath: '/health' },
    { headerTargetUrl: 'https://ronaios.tailf358c7.ts.net', subPath: '/../../etc/passwd' },
    { headerTargetUrl: 'https://ronaios.tailf358c7.ts.net', subPath: '//evil.com/steal' },
  ];

  for (const tc of cases) {
    const res = resolveValidatedProxyTarget(tc);
    assert.equal(res.ok, false, `Expected rejection for ${tc.headerTargetUrl} ${tc.subPath}`);
  }
});

test('resolveValidatedBridgeRootEndpoint resolves /health/free-providers-status and rejects non-allowlisted paths or hosts', () => {
  const ok = resolveValidatedBridgeRootEndpoint({
    headerTargetUrl: 'https://ronaios.tailf358c7.ts.net/api/v2/aios-adapter',
    rootPath: '/health/free-providers-status',
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(
      ok.targetUrl,
      'https://ronaios.tailf358c7.ts.net/health/free-providers-status'
    );
  }

  const badPath = resolveValidatedBridgeRootEndpoint({
    headerTargetUrl: 'https://ronaios.tailf358c7.ts.net',
    rootPath: '/admin/secrets',
  });
  assert.equal(badPath.ok, false);

  const badHost = resolveValidatedBridgeRootEndpoint({
    headerTargetUrl: 'https://api.groq.com',
    rootPath: '/health/free-providers-status',
  });
  assert.equal(badHost.ok, false);
});


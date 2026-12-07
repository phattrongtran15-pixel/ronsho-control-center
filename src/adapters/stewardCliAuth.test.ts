import test from 'node:test';
import assert from 'node:assert/strict';
import { StewardCliAuthManager } from './stewardCliAuth';

test('StewardCliAuthManager supports one-time scrypt claim, login verification, and signed Bearer tokens', () => {
  const mgr = new StewardCliAuthManager({
    signingSecret: 'test-signing-secret-123456',
    getEnvPasscode: () => '',
  });

  assert.equal(mgr.getStatus().readyForLogin, false);

  const badClaim = mgr.claimInitialPasscode('123');
  assert.equal(badClaim.ok, false);

  const okClaim = mgr.claimInitialPasscode('ronsho-2026');
  assert.equal(okClaim.ok, true);
  assert.equal(mgr.getStatus().readyForLogin, true);

  // Second claim must be rejected (one-time lock)
  assert.equal(mgr.claimInitialPasscode('another-pass').ok, false);

  assert.equal(mgr.verifyPasscode('wrong-pass'), false);
  assert.equal(mgr.verifyPasscode('ronsho-2026'), true);

  const { token, expiresAt } = mgr.issueSessionToken('ron-cli', 1000);
  const validCheck = mgr.verifySessionToken(token, 2000);
  assert.equal(validCheck.valid, true);
  assert.equal(validCheck.subject, 'ron-cli');

  // Expired token rejected
  assert.equal(mgr.verifySessionToken(token, expiresAt + 1).valid, false);
  // Tampered token rejected
  assert.equal(mgr.verifySessionToken(`${token}x`, 2000).valid, false);
});

test('StewardCliAuthManager prioritizes RONSHO_CLI_PASSCODE environment variable over claim', () => {
  const mgr = new StewardCliAuthManager({
    signingSecret: 'env-signing-secret',
    getEnvPasscode: () => 'env-super-secret',
  });

  assert.equal(mgr.getStatus().configuredViaEnv, true);
  assert.equal(mgr.getStatus().readyForLogin, true);
  assert.equal(mgr.claimInitialPasscode('override-attempt').ok, false);
  assert.equal(mgr.verifyPasscode('env-super-secret'), true);
  assert.equal(mgr.verifyPasscode('other'), false);
});

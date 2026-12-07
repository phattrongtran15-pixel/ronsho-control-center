import crypto from 'node:crypto';

export interface CliAuthStatus {
  configuredViaEnv: boolean;
  claimedInMemory: boolean;
  readyForLogin: boolean;
}

export interface CliTokenVerification {
  valid: boolean;
  subject?: string;
  expiresAt?: number;
}

interface ClaimedHash {
  saltHex: string;
  derivedHex: string;
}

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export class StewardCliAuthManager {
  private readonly signingSecret: Buffer;
  private claimedHash: ClaimedHash | null = null;
  private readonly getEnvPasscode: () => string;

  constructor(options?: { signingSecret?: string; getEnvPasscode?: () => string }) {
    this.signingSecret = options?.signingSecret
      ? Buffer.from(options.signingSecret, 'utf8')
      : crypto.randomBytes(32);
    this.getEnvPasscode =
      options?.getEnvPasscode ?? (() => (process.env.RONSHO_CLI_PASSCODE ?? '').trim());
  }

  getStatus(): CliAuthStatus {
    const configuredViaEnv = this.getEnvPasscode().length > 0;
    const claimedInMemory = this.claimedHash !== null;
    return {
      configuredViaEnv,
      claimedInMemory,
      readyForLogin: configuredViaEnv || claimedInMemory,
    };
  }

  /**
   * One-time atomic first-run passcode setup when RONSHO_CLI_PASSCODE is not configured in env.
   */
  claimInitialPasscode(passcode: string): { ok: boolean; error?: string } {
    if (this.getEnvPasscode().length > 0) {
      return { ok: false, error: 'CLI passcode đã được cấu hình sẵn trong biến môi trường server.' };
    }
    if (this.claimedHash !== null) {
      return { ok: false, error: 'CLI passcode đã được thiết lập trước đó.' };
    }
    const clean = passcode.trim();
    if (clean.length < 6 || clean.length > 128) {
      return { ok: false, error: 'Passcode CLI phải dài từ 6 đến 128 ký tự.' };
    }
    const salt = crypto.randomBytes(16);
    const derived = crypto.scryptSync(clean, salt, 32);
    this.claimedHash = {
      saltHex: salt.toString('hex'),
      derivedHex: derived.toString('hex'),
    };
    return { ok: true };
  }

  verifyPasscode(passcode: string): boolean {
    const candidate = passcode.trim();
    if (!candidate) return false;

    const envCode = this.getEnvPasscode();
    if (envCode.length > 0) {
      const a = crypto.createHash('sha256').update(candidate).digest();
      const b = crypto.createHash('sha256').update(envCode).digest();
      return crypto.timingSafeEqual(a, b);
    }

    if (!this.claimedHash) return false;
    const salt = Buffer.from(this.claimedHash.saltHex, 'hex');
    const expected = Buffer.from(this.claimedHash.derivedHex, 'hex');
    const derived = crypto.scryptSync(candidate, salt, 32);
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  }

  issueSessionToken(subject = 'ron-cli', nowMs = Date.now()): { token: string; expiresAt: number } {
    const expiresAt = nowMs + TOKEN_TTL_MS;
    const payload = Buffer.from(
      JSON.stringify({ sub: subject, exp: expiresAt, nonce: crypto.randomBytes(8).toString('hex') }),
      'utf8'
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.signingSecret)
      .update(payload)
      .digest('base64url');
    return { token: `${payload}.${sig}`, expiresAt };
  }

  verifySessionToken(token: string | null | undefined, nowMs = Date.now()): CliTokenVerification {
    if (!token || typeof token !== 'string') return { valid: false };
    const parts = token.trim().split('.');
    if (parts.length !== 2) return { valid: false };
    const [payloadB64, sigB64] = parts;
    if (!payloadB64 || !sigB64) return { valid: false };

    const expectedSig = crypto
      .createHmac('sha256', this.signingSecret)
      .update(payloadB64)
      .digest('base64url');

    const sigBuf = Buffer.from(sigB64, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false };
    }

    try {
      const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
        sub?: string;
        exp?: number;
      };
      if (typeof decoded.exp !== 'number' || decoded.exp <= nowMs) {
        return { valid: false };
      }
      return {
        valid: true,
        subject: decoded.sub || 'ron-cli',
        expiresAt: decoded.exp,
      };
    } catch {
      return { valid: false };
    }
  }
}

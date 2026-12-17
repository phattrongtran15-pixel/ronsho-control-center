import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express, Request, Response, NextFunction } from 'express';

const COOKIE_NAME = 'ron_cc_gate';
const COOKIE_MAX_AGE_SEC = 30 * 24 * 3600; // 30 days
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_FAILS = 10;

interface GateSecretConfig {
  passcode: string;
  hmacSecret: string;
  createdAtUtc: string;
}

function getGateConfigPath(): string {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const dir = path.join(localAppData, 'RON_AIOS_VAULT');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'control_center_funnel_gate.json');
}

export function loadOrCreateGateConfig(): GateSecretConfig {
  const cfgPath = getGateConfigPath();
  const envPass = (process.env.RONSHO_ACCESS_PASSCODE || process.env.RONSHO_CLI_PASSCODE || '').trim();
  if (fs.existsSync(cfgPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as Partial<GateSecretConfig>;
      if (parsed.passcode && parsed.hmacSecret) {
        return {
          passcode: envPass || String(parsed.passcode),
          hmacSecret: String(parsed.hmacSecret),
          createdAtUtc: String(parsed.createdAtUtc || new Date().toISOString()),
        };
      }
    } catch {
      // recreate below
    }
  }
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const genSeg = (n: number) =>
    Array.from(crypto.randomBytes(n), (b) => alphabet[b % alphabet.length]).join('');
  const cfg: GateSecretConfig = {
    passcode: envPass || `RON-${genSeg(4)}-${genSeg(4)}`,
    hmacSecret: crypto.randomBytes(32).toString('hex'),
    createdAtUtc: new Date().toISOString(),
  };
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
  return cfg;
}

function timingSafeMatch(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function signSession(hmacSecret: string, expSec: number): string {
  const payload = `v1.${expSec}`;
  const sig = crypto.createHmac('sha256', hmacSecret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySession(token: string | undefined, hmacSecret: string): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return false;
  const expSec = Number(parts[1]);
  if (!Number.isFinite(expSec) || expSec < Math.floor(Date.now() / 1000)) return false;
  const expected = signSession(hmacSecret, expSec);
  return timingSafeMatch(token, expected);
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function isFunnelPublicRequest(req: Request): boolean {
  const funnelHdr = String(req.header('tailscale-funnel-request') || '').trim();
  if (funnelHdr) return true;
  const host = String(req.header('host') || '').toLowerCase();
  const tailnetUser = String(req.header('tailscale-user-login') || '').trim();
  if (host.includes(':10000') && !tailnetUser) return true;
  return false;
}

function isApiOrDataRequest(req: Request): boolean {
  const p = req.path || '/';
  return (
    p.startsWith('/api/') ||
    p.startsWith('/traces') ||
    p.startsWith('/control-tower') ||
    p.startsWith('/a2a/') ||
    p.startsWith('/health')
  );
}

function renderGateHtml(errorMsg?: string): string {
  const errHtml = errorMsg
    ? `<div style="margin-bottom:12px;padding:10px 12px;border-radius:10px;border:1px solid rgba(239,68,68,.45);background:rgba(239,68,68,.12);color:#fca5a5;font-size:13px;">${errorMsg}</div>`
    : '';
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>RON-SHO Control Center · Xác thực truy cập</title>
  <style>
    * { box-sizing: border-box; }
    body { margin:0; min-height:100dvh; display:flex; align-items:center; justify-content:center; padding:20px; background:#0B0D10; color:#F3F4F6; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; }
    .card { width:100%; max-width:380px; background:#12161B; border:1px solid rgba(255,255,255,.10); border-radius:16px; padding:24px; box-shadow:0 16px 40px rgba(0,0,0,.45); }
    .badge { display:inline-block; font-size:11px; font-weight:700; letter-spacing:.08em; color:#FF7A00; background:rgba(255,122,0,.12); border:1px solid rgba(255,122,0,.35); padding:4px 10px; border-radius:999px; margin-bottom:12px; }
    h1 { margin:0 0 6px; font-size:20px; font-weight:700; }
    p { margin:0 0 18px; font-size:13px; color:#9CA3AF; line-height:1.5; }
    input { width:100%; height:44px; padding:0 14px; border-radius:10px; border:1px solid rgba(255,255,255,.16); background:#0B0D10; color:#F9FAFB; font-size:15px; outline:none; margin-bottom:12px; }
    input:focus { border-color:#FF7A00; }
    button { width:100%; height:44px; border:0; border-radius:10px; background:#FF7A00; color:#0B0D10; font-size:14px; font-weight:700; cursor:pointer; }
    .hint { margin-top:14px; font-size:11.5px; color:#6B7280; text-align:center; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">RON-SHO · CỔNG CHỦ QUYỀN</span>
    <h1>Mở khóa Control Center</h1>
    <p>Phiên truy cập từ mạng công khai cần xác thực 1 lần (lưu phiên an toàn 30 ngày trên thiết bị này).</p>
    ${errHtml}
    <form method="POST" action="/__gate/login">
      <input type="password" name="passcode" placeholder="Nhập mã truy cập..." autocomplete="current-password" required autofocus />
      <button type="submit">Mở khóa vào hệ thống</button>
    </form>
    <div class="hint">Nội bộ Tailnet (:8451) &amp; Localhost tự động bỏ qua bước này.</div>
  </div>
</body>
</html>`;
}

export function registerFunnelAccessGate(app: Express): { configPath: string } {
  const cfg = loadOrCreateGateConfig();
  const failTracker = new Map<string, { count: number; resetAt: number }>();

  const checkRateLimit = (ip: string): boolean => {
    const now = Date.now();
    const rec = failTracker.get(ip);
    if (!rec || rec.resetAt < now) return true;
    return rec.count < RATE_MAX_FAILS;
  };

  const recordFail = (ip: string) => {
    const now = Date.now();
    const rec = failTracker.get(ip);
    if (!rec || rec.resetAt < now) {
      failTracker.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    } else {
      rec.count += 1;
    }
  };

  const setGateCookie = (res: Response, secure: boolean) => {
    const expSec = Math.floor(Date.now() / 1000) + COOKIE_MAX_AGE_SEC;
    const token = signSession(cfg.hmacSecret, expSec);
    const attrs = [
      `${COOKIE_NAME}=${encodeURIComponent(token)}`,
      'Path=/',
      `Max-Age=${COOKIE_MAX_AGE_SEC}`,
      'HttpOnly',
      'SameSite=Lax',
    ];
    if (secure) attrs.push('Secure');
    res.setHeader('Set-Cookie', attrs.join('; '));
  };

  // One-tap unlock link: /__unlock?k=<passcode> -> sets 30-day HttpOnly cookie and strips key via 302
  app.get('/__unlock', (req: Request, res: Response) => {
    const ip = String(req.header('x-forwarded-for') || req.socket.remoteAddress || 'unknown');
    if (!checkRateLimit(ip)) {
      res.status(429).send(renderGateHtml('Thử sai quá nhiều lần. Vui lòng chờ 15 phút.'));
      return;
    }
    const key = String(req.query.k || '').trim();
    const nextPath = String(req.query.next || '/').startsWith('/') ? String(req.query.next || '/') : '/';
    if (!key || !timingSafeMatch(key, cfg.passcode)) {
      recordFail(ip);
      res.status(401).send(renderGateHtml('Mã mở khóa không hợp lệ.'));
      return;
    }
    failTracker.delete(ip);
    const isHttps = req.secure || req.header('x-forwarded-proto') === 'https' || isFunnelPublicRequest(req);
    setGateCookie(res, isHttps);
    res.setHeader('Cache-Control', 'no-store');
    res.redirect(302, nextPath);
  });

  app.post('/__gate/login', (req: Request, res: Response) => {
    const ip = String(req.header('x-forwarded-for') || req.socket.remoteAddress || 'unknown');
    if (!checkRateLimit(ip)) {
      res.status(429).send(renderGateHtml('Thử sai quá nhiều lần. Vui lòng chờ 15 phút.'));
      return;
    }
    const rawPass = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!rawPass || !timingSafeMatch(rawPass, cfg.passcode)) {
      recordFail(ip);
      res.status(401).send(renderGateHtml('Mã truy cập chưa đúng. Vui lòng thử lại.'));
      return;
    }
    failTracker.delete(ip);
    const isHttps = req.secure || req.header('x-forwarded-proto') === 'https' || isFunnelPublicRequest(req);
    setGateCookie(res, isHttps);
    res.setHeader('Cache-Control', 'no-store');
    res.redirect(302, '/');
  });

  app.get('/__gate/logout', (_req: Request, res: Response) => {
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure`);
    res.redirect(302, '/');
  });

  // Enforce gate ONLY on public Tailscale Funnel traffic; Tailnet & localhost pass through untouched
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!isFunnelPublicRequest(req)) {
      next();
      return;
    }
    const cookies = parseCookies(req.header('cookie'));
    if (verifySession(cookies[COOKIE_NAME], cfg.hmacSecret)) {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    if (isApiOrDataRequest(req)) {
      res.status(401).json({
        ok: false,
        error: 'Yêu cầu xác thực cổng chủ quyền RON-SHO (Funnel Gate).',
      });
      return;
    }
    res.status(401).setHeader('Content-Type', 'text/html; charset=utf-8').send(renderGateHtml());
  });

  return { configPath: getGateConfigPath() };
}

/**
 * Pure URL & target validation utilities for the same-origin `/api/aios-proxy/*`
 * Express proxy that bridges HTTPS AI Studio Preview to RON-SHO AIOS.db Bridge.
 */

export const AIOS_PROXY_ROUTE_PREFIX = '/api/aios-proxy';
export const AIOS_UPSTREAM_PREFIX = '/api/v2/aios-adapter';
export const AIOS_DEFAULT_HTTPS_BRIDGE_URL = 'https://ronaios.tailf358c7.ts.net';
export const AIOS_PROXY_ALLOWED_METHODS = new Set(['GET', 'POST', 'PATCH', 'DELETE']);

export interface ValidatedProxyTarget {
  ok: true;
  origin: string;
  targetUrl: string;
}

export interface RejectedProxyTarget {
  ok: false;
  status: number;
  error: string;
}

export type ProxyTargetValidation = ValidatedProxyTarget | RejectedProxyTarget;

const BLOCKED_EXACT_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '[::1]',
  'metadata.google.internal',
  'metadata',
]);

function isPrivateOrMetadataHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (BLOCKED_EXACT_HOSTS.has(host)) return true;
  if (host.endsWith('.internal') || host.endsWith('.local') || host.endsWith('.localhost')) {
    return true;
  }
  // IPv4 private / loopback / link-local / CGNAT ranges
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // raw Tailscale CGNAT IP
  }
  // IPv6 loopback / link-local / ULA
  if (host.includes(':')) {
    if (host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

function isAllowedBridgeHostname(hostname: string, envAllowedOrigin: string | null): boolean {
  const host = hostname.toLowerCase();
  if (host.endsWith('.ts.net') && host.length > '.ts.net'.length) return true;
  if (host === 'ronsho.com' || (host.endsWith('.ronsho.com') && host.length > '.ronsho.com'.length)) {
    return true;
  }
  if (envAllowedOrigin) {
    try {
      const envUrl = new URL(envAllowedOrigin);
      if (envUrl.protocol === 'https:' && envUrl.hostname.toLowerCase() === host) {
        return true;
      }
    } catch {
      // ignore invalid env URL
    }
  }
  return false;
}

/**
 * Strips trailing slashes and any accidentally pasted `/api/v2/aios-adapter...` suffix.
 */
export function stripUpstreamSuffix(raw: string): string {
  let cleaned = raw.trim().replace(/\/+$/, '');
  const idx = cleaned.toLowerCase().indexOf(AIOS_UPSTREAM_PREFIX);
  if (idx > 0) {
    cleaned = cleaned.slice(0, idx).replace(/\/+$/, '');
  }
  return cleaned;
}

/**
 * Returns true only for the explicit local Windows RON-SHO Bridge loopback origins
 * (`http://127.0.0.1:8001` or `http://localhost:8001`, without credentials).
 * Blocks all other ports, HTTPS loopback, 169.254.* metadata, and RFC1918 LAN IPs.
 */
export function isLocalBridgeOrigin(raw: string): boolean {
  const cleaned = stripUpstreamSuffix(raw);
  if (!cleaned) return false;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'http:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return (host === '127.0.0.1' || host === 'localhost') && parsed.port === '8001';
  } catch {
    return false;
  }
}

/**
 * Resolves and strictly validates the upstream RON-SHO Bridge URL and subpath
 * before Express forwards a request. Enforces HTTPS-only for remote Bridge domains
 * (`*.ts.net`, `*.ronsho.com`, or HTTPS `VITE_AIOS_BRIDGE_URL`), optionally permits
 * local loopback Bridge `:8001` (`http://127.0.0.1:8001` / `http://localhost:8001`)
 * when `allowLocalBridge` is enabled, blocks private/cloud-metadata hosts, and
 * prevents path traversal or origin escape.
 */
export function resolveValidatedProxyTarget(params: {
  headerTargetUrl?: string | null;
  envBridgeUrl?: string | null;
  subPath: string;
  queryString?: string | null;
  allowLocalBridge?: boolean;
}): ProxyTargetValidation {
  const headerRaw = (params.headerTargetUrl ?? '').trim();
  const envRaw = (params.envBridgeUrl ?? '').trim();
  const allowLocalBridge = Boolean(params.allowLocalBridge);

  // Pick candidate: header -> HTTPS (or allowed local :8001) env URL -> default Tailscale Bridge
  let candidateRaw = headerRaw;
  if (!candidateRaw) {
    if (envRaw && (/^https:\/\//i.test(envRaw) || (allowLocalBridge && isLocalBridgeOrigin(envRaw)))) {
      candidateRaw = envRaw;
    } else {
      candidateRaw = AIOS_DEFAULT_HTTPS_BRIDGE_URL;
    }
  }

  const normalizedBase = stripUpstreamSuffix(candidateRaw);
  let parsedBase: URL;
  try {
    parsedBase = new URL(normalizedBase);
  } catch {
    return {
      ok: false,
      status: 400,
      error: `URL đích X-AIOS-Target-URL không hợp lệ: "${candidateRaw}"`,
    };
  }

  const isAllowedLocalBridge = allowLocalBridge && isLocalBridgeOrigin(parsedBase.origin);

  if (!isAllowedLocalBridge && parsedBase.protocol !== 'https:') {
    return {
      ok: false,
      status: 400,
      error: `Proxy AI Studio chỉ chuyển tiếp tới Bridge HTTPS công khai (ví dụ ${AIOS_DEFAULT_HTTPS_BRIDGE_URL}); không thể gọi "${parsedBase.origin}" từ máy chủ đám mây.`,
    };
  }

  if (parsedBase.username || parsedBase.password) {
    return {
      ok: false,
      status: 400,
      error: 'URL đích không được phép chứa thông tin đăng nhập trực tiếp.',
    };
  }

  if (!isAllowedLocalBridge && isPrivateOrMetadataHost(parsedBase.hostname)) {
    return {
      ok: false,
      status: 403,
      error: `Đã chặn địa chỉ nội bộ / loopback không hợp lệ: ${parsedBase.hostname}`,
    };
  }

  if (!isAllowedLocalBridge && !isAllowedBridgeHostname(parsedBase.hostname, envRaw || null)) {
    return {
      ok: false,
      status: 403,
      error: `Tên miền đích "${parsedBase.hostname}" chưa nằm trong danh sách Bridge được phép (*.ts.net, *.ronsho.com).`,
    };
  }

  // Sanitize subpath strictly
  const rawSub = params.subPath.trim();
  const cleanSub = rawSub.startsWith('/') ? rawSub : `/${rawSub}`;
  if (
    cleanSub.includes('..') ||
    cleanSub.includes('\\') ||
    cleanSub.includes('@') ||
    cleanSub.startsWith('//') ||
    /^[a-z]+:/i.test(rawSub)
  ) {
    return {
      ok: false,
      status: 400,
      error: `Đường dẫn API không hợp lệ: "${rawSub}"`,
    };
  }

  const finalPath = `${AIOS_UPSTREAM_PREFIX}${cleanSub === '/' ? '/health' : cleanSub}`;
  const qs = (params.queryString ?? '').trim();
  const normalizedQs = qs ? (qs.startsWith('?') ? qs : `?${qs}`) : '';

  const finalUrl = new URL(`${finalPath}${normalizedQs}`, parsedBase.origin);
  if (finalUrl.origin !== parsedBase.origin) {
    return {
      ok: false,
      status: 400,
      error: 'Đường dẫn vượt khỏi origin của Bridge đích.',
    };
  }

  return {
    ok: true,
    origin: parsedBase.origin,
    targetUrl: finalUrl.toString(),
  };
}

export const AIOS_ALLOWED_ROOT_HEALTH_PATHS = new Set<string>([
  '/health/free-providers-status',
]);

/**
 * Resolves and strictly validates a read-only root health endpoint on the
 * RON-SHO Bridge :8001 (e.g. `GET /health/free-providers-status`).
 * Reuses the exact same HTTPS-only, allowlisted domain, and SSRF protections
 * as `resolveValidatedProxyTarget` while restricting paths to an explicit allowlist.
 */
export function resolveValidatedBridgeRootEndpoint(params: {
  headerTargetUrl?: string | null;
  envBridgeUrl?: string | null;
  rootPath: string;
  allowLocalBridge?: boolean;
}): ProxyTargetValidation {
  const cleanRootPath = params.rootPath.trim();
  if (!AIOS_ALLOWED_ROOT_HEALTH_PATHS.has(cleanRootPath)) {
    return {
      ok: false,
      status: 403,
      error: `Đường dẫn health "${cleanRootPath}" không nằm trong danh sách read-only được phép.`,
    };
  }

  // Validate Bridge origin using the canonical SSRF/allowlist validator
  const baseCheck = resolveValidatedProxyTarget({
    headerTargetUrl: params.headerTargetUrl,
    envBridgeUrl: params.envBridgeUrl,
    subPath: '/health',
    allowLocalBridge: params.allowLocalBridge,
  });
  if (!baseCheck.ok) {
    return baseCheck;
  }

  const finalUrl = new URL(cleanRootPath, baseCheck.origin);
  if (finalUrl.origin !== baseCheck.origin) {
    return {
      ok: false,
      status: 400,
      error: 'Đường dẫn vượt khỏi origin của Bridge đích.',
    };
  }

  return {
    ok: true,
    origin: baseCheck.origin,
    targetUrl: finalUrl.toString(),
  };
}


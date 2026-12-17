import http from 'node:http';
import type { Express, Request, Response } from 'express';

const WORKSPACE_HOST = '127.0.0.1';
const WORKSPACE_PORT = Number(process.env.RONSHO_WORKSPACE_PORT || 8791);
const ALLOWED_LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

function isSafeLoopbackUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!ALLOWED_LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed;
  } catch {
    return null;
  }
}

function forwardToWorkspace(req: Request, res: Response): void {
  const targetPath = req.originalUrl;
  const headers: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (!v) continue;
    const lk = k.toLowerCase();
    if (lk === 'host' || lk === 'connection' || lk === 'content-length') continue;
    headers[k] = v;
  }

  let bodyBuf: Buffer | null = null;
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.body !== undefined) {
    if (Buffer.isBuffer(req.body)) {
      bodyBuf = req.body;
    } else if (typeof req.body === 'string') {
      bodyBuf = Buffer.from(req.body, 'utf-8');
    } else if (typeof req.body === 'object' && Object.keys(req.body).length > 0) {
      bodyBuf = Buffer.from(JSON.stringify(req.body), 'utf-8');
      headers['content-type'] = 'application/json';
    }
    if (bodyBuf) {
      headers['content-length'] = String(bodyBuf.byteLength);
    }
  }

  const upstreamReq = http.request(
    {
      hostname: WORKSPACE_HOST,
      port: WORKSPACE_PORT,
      path: targetPath,
      method: req.method,
      headers,
    },
    (upstreamRes) => {
      const statusCode = upstreamRes.statusCode || 502;
      const contentType = String(upstreamRes.headers['content-type'] || '');
      const isSse = contentType.includes('text/event-stream');

      for (const [k, v] of Object.entries(upstreamRes.headers)) {
        if (!v) continue;
        const lk = k.toLowerCase();
        if (lk === 'transfer-encoding' || lk === 'connection') continue;
        res.setHeader(k, v);
      }

      if (isSse) {
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('X-Accel-Buffering', 'no');
      }

      res.status(statusCode);
      upstreamRes.pipe(res);
    },
  );

  upstreamReq.on('error', (err) => {
    if (!res.headersSent) {
      res.status(502).json({
        ok: false,
        error: 'WORKSPACE_UPSTREAM_UNREACHABLE',
        detail: `Không kết nối được máy chủ nền Workspace (:${WORKSPACE_PORT}): ${err.message}`,
      });
    } else {
      res.end();
    }
  });

  res.on('close', () => {
    if (!res.writableEnded) {
      upstreamReq.destroy();
    }
  });

  if (bodyBuf) {
    upstreamReq.write(bodyBuf);
  }
  upstreamReq.end();
}

export function registerWorkspaceProxyRoutes(app: Express): void {
  // Forward /api/v1/workspace/* (JSON + SSE) directly to local Workspace backend :8791
  app.all('/api/v1/workspace', forwardToWorkspace);
  app.all('/api/v1/workspace/*', forwardToWorkspace);

  // Server-side loopback probe for Ollama / LM Studio (avoids browser CORS issues)
  app.get('/api/workspace-local/ollama/tags', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.baseUrl || 'http://127.0.0.1:11434').trim();
    const safeUrl = isSafeLoopbackUrl(rawUrl);
    if (!safeUrl) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_LOCAL_URL',
        detail: 'Chỉ cho phép kiểm tra địa chỉ máy cục bộ (127.0.0.1 / localhost).',
      });
      return;
    }

    const started = Date.now();
    const cleanBase = safeUrl.origin;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await fetch(`${cleanBase}/api/tags`, { signal: controller.signal });
      const elapsedMs = Date.now() - started;
      if (!resp.ok) {
        res.json({
          ok: false,
          baseUrl: cleanBase,
          httpStatus: resp.status,
          elapsedMs,
          models: [],
          detail: `Máy chủ cục bộ trả về HTTP ${resp.status}`,
        });
        return;
      }
      const data = (await resp.json()) as {
        models?: Array<{ name?: string; size?: number; modified_at?: string; details?: { parameter_size?: string; quantization_level?: string } }>;
      };
      const models = Array.isArray(data.models)
        ? data.models.map((m) => ({
            name: String(m.name || ''),
            sizeBytes: Number(m.size || 0),
            parameterSize: String(m.details?.parameter_size || ''),
            quantization: String(m.details?.quantization_level || ''),
            modifiedAt: String(m.modified_at || ''),
          }))
        : [];
      res.json({
        ok: true,
        baseUrl: cleanBase,
        httpStatus: resp.status,
        elapsedMs,
        models,
        detail: `Kết nối thành công tới ${cleanBase} (${elapsedMs}ms · ${models.length} model cục bộ)`,
      });
    } catch (err) {
      const elapsedMs = Date.now() - started;
      res.json({
        ok: false,
        baseUrl: cleanBase,
        httpStatus: 0,
        elapsedMs,
        models: [],
        detail: `Không kết nối được Ollama/LM Studio tại ${cleanBase}: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      clearTimeout(timer);
    }
  });
}

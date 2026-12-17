import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, Response } from 'express';

const PYTHON_CANDIDATES = [
  'C:\\Program Files\\RON-SHO MCP Bridge\\.venv\\Scripts\\python.exe',
  'python',
  'python3',
];

function resolvePythonBin(): string {
  for (const cand of PYTHON_CANDIDATES) {
    if (cand.includes('\\') && fs.existsSync(cand)) return cand;
  }
  return 'python';
}

function runScript(serverDir: string, scriptName: string, args: string[], timeoutMs = 120_000): Promise<unknown> {
  const pyBin = resolvePythonBin();
  const workerPath = path.resolve(serverDir, '..', '..', 'capabilities', 'tools', 'chat_truth_telemetry', scriptName);
  return new Promise((resolve, reject) => {
    execFile(
      pyBin,
      [workerPath, ...args],
      {
        cwd: path.resolve(serverDir, '..', '..'),
        timeout: timeoutMs,
        maxBuffer: 25 * 1024 * 1024,
        windowsHide: true,
      },
      (err, stdout, stderr) => {
        if (err) {
          reject(new Error((stderr || err.message || 'Worker failed').slice(0, 600)));
          return;
        }
        try {
          resolve(JSON.parse(stdout.trim()));
        } catch (parseErr) {
          reject(new Error(`Invalid JSON from ${scriptName}: ${String(parseErr)}`));
        }
      },
    );
  });
}

function runWorker(serverDir: string, args: string[], timeoutMs = 120_000): Promise<unknown> {
  return runScript(serverDir, 'api_worker.py', args, timeoutMs);
}

const QUERY_CACHE = new Map<string, { ts: number; data: unknown }>();
const CACHE_TTL_MS = 60_000;

export function registerChatTruthRoutes(app: Express, serverDir: string): void {
  app.get('/api/chat-truth/query', async (req: Request, res: Response) => {
    try {
      const tab = String(req.query.tab || 'sessions');
      const q = String(req.query.q || '');
      const platform = String(req.query.platform || 'all');
      const entity = String(req.query.entity || 'all');
      const entityType = String(req.query.type || 'all');
      const scope = String(req.query.scope || 'all');
      const relation = String(req.query.relation || 'all');
      const truth = String(req.query.truth || 'all');
      const sort = String(req.query.sort || 'recent');
      const page = String(req.query.page || '1');
      const pageSize = String(req.query.page_size || '50');
      const cacheKey = `${tab}|${q}|${platform}|${entity}|${entityType}|${scope}|${relation}|${truth}|${sort}|${page}|${pageSize}`;
      const hit = req.query.nocache === '1' ? undefined : QUERY_CACHE.get(cacheKey);
      if (hit && Date.now() - hit.ts < CACHE_TTL_MS) { res.json(hit.data); return; }
      const data = await runWorker(serverDir, [
        'query',
        '--tab', tab,
        '--q', q,
        '--platform', platform,
        '--entity', entity,
        '--type', entityType,
        '--scope', scope,
        '--relation', relation,
        '--truth', truth,
        '--sort', sort,
        '--page', page,
        '--page-size', pageSize,
      ]);
      if (QUERY_CACHE.size > 120) QUERY_CACHE.clear();
      QUERY_CACHE.set(cacheKey, { ts: Date.now(), data });
      res.json(data);
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/chat-truth/scan', async (req: Request, res: Response) => {
    try {
      const limit = String((req.body as { limit?: string | number } | undefined)?.limit || '200');
      const data = await runWorker(serverDir, ['scan', '--limit', limit], 180_000);
      QUERY_CACHE.clear();
      res.json(data);
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/chat-truth/ingest-homes', async (_req: Request, res: Response) => {
    try {
      const data = await runScript(serverDir, 'multi_home_ingestor.py', ['--sync'], 120_000);
      QUERY_CACHE.clear();
      res.json(data);
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/chat-truth/detail', async (req: Request, res: Response) => {
    try {
      const convId = req.query.conv_id ? String(req.query.conv_id) : '';
      const cevId = req.query.cev_id ? String(req.query.cev_id) : '';
      const entity = req.query.entity ? String(req.query.entity) : '';
      const args = ['detail'];
      if (convId) args.push('--conv-id', convId);
      if (cevId) args.push('--cev-id', cevId);
      if (entity) args.push('--entity', entity);
      const data = await runWorker(serverDir, args, 30_000);
      res.json(data);
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });
  app.get('/api/chat-truth/dictionary', async (req: Request, res: Response) => {
    try { const args = ['dict', '--action', 'query', '--entity', String(req.query.entity || 'all'), '--status', String(req.query.status || 'ACTIVE'), '--q', String(req.query.q || '')]; res.json(await runWorker(serverDir, args, 30_000)); }
    catch (err) { res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) }); }
  });
  app.post('/api/chat-truth/dictionary/probe', async (_req: Request, res: Response) => {
    try { const data = await runWorker(serverDir, ['dict', '--action', 'probe'], 30_000); QUERY_CACHE.clear(); res.json(data); }
    catch (err) { res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) }); }
  });
  app.post('/api/chat-truth/dictionary/propose', async (req: Request, res: Response) => {
    try { const data = await runWorker(serverDir, ['dict', '--action', 'propose', '--payload-json', JSON.stringify(req.body || {})], 30_000); QUERY_CACHE.clear(); res.json(data); }
    catch (err) { res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) }); }
  });
  app.post('/api/chat-truth/dictionary/decide', async (req: Request, res: Response) => {
    try { const b = (req.body || {}) as { entry_id?: string; decision?: string; new_scope?: string }; const data = await runWorker(serverDir, ['dict', '--action', 'decide', '--entry-id', String(b.entry_id || ''), '--decision', String(b.decision || ''), '--new-scope', String(b.new_scope || '')], 30_000); QUERY_CACHE.clear(); res.json(data); }
    catch (err) { res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) }); }
  });
  app.get('/api/chat-truth/export', async (req: Request, res: Response) => {
    try {
      const raw = String(req.query.format || 'c4').toLowerCase();
      const fmt = raw === 'json' || raw === 'obsidian' ? raw : 'c4';
      res.json(await runWorker(serverDir, ['export', '--format', fmt], 30_000));
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });
  app.post('/api/chat-truth/export/sync-archify', async (_req: Request, res: Response) => {
    try {
      const outDir = path.join('C:\\Users\\phatt\\AppData\\Local', 'RON_AIOS_VAULT', 'chat_truth', 'exports');
      fs.mkdirSync(outDir, { recursive: true });
      const specs: Array<[string, string]> = [
        ['c4', 'chat_truth_domino.c4'],
        ['json', 'chat_truth_domino.json'],
        ['obsidian', 'chat_truth_obsidian.md'],
      ];
      const files: Array<{ format: string; filename: string; path: string; bytes: number }> = [];
      for (const [fmt, fn] of specs) {
        const d = (await runWorker(serverDir, ['export', '--format', fmt], 30_000)) as { content?: string };
        const txt = typeof d.content === 'string' ? d.content : JSON.stringify(d, null, 2);
        const fp = path.join(outDir, fn);
        fs.writeFileSync(fp, txt, 'utf-8');
        files.push({ format: fmt, filename: fn, path: fp, bytes: Buffer.byteLength(txt, 'utf-8') });
      }
      res.json({ ok: true, export_dir: outDir, files });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/api/chat-truth/llm/query", async (req: Request, res: Response) => { try { res.json(await runScript(serverDir, "llm_query_api.py", ["query", "--view", String(req.query.view || "issues"), "--domain", String(req.query.domain || "all"), "--kind", String(req.query.kind || "all"), "--q", String(req.query.q || ""), "--page", String(req.query.page || "1"), "--page-size", String(req.query.page_size || "40")], 30_000)); } catch (err) { res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) }); } });
  app.post("/api/chat-truth/llm/start", async (req: Request, res: Response) => { try { const b = (req.body || {}) as { limit?: number; batch_size?: number; workers?: number }; res.json(await runScript(serverDir, "llm_query_api.py", ["start-bg", "--limit", String(b.limit || 5000), "--batch-size", String(b.batch_size || 8), "--workers", String(b.workers || 4)], 30_000)); } catch (err) { res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) }); } });
  app.post("/api/chat-truth/llm/resolve", async (_req: Request, res: Response) => { try { res.json(await runScript(serverDir, "llm_query_api.py", ["resolve"], 30_000)); } catch (err) { res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) }); } });
  app.get("/api/chat-truth/chessboard", async (req: Request, res: Response) => { try { res.json(await runScript(serverDir, "llm_gen40_chessboard.py", ["query", "--board", String(req.query.board || "all"), "--q", String(req.query.q || ""), "--filter", String(req.query.filter || "all")], 30_000)); } catch (err) { res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) }); } });
  app.post("/api/chat-truth/chessboard/rebuild", async (_req: Request, res: Response) => { try { res.json(await runScript(serverDir, "llm_gen40_chessboard.py", ["build"], 30_000)); } catch (err) { res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) }); } });
}

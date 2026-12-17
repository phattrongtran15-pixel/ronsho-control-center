import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, Response } from 'express';

const PYTHON_CANDIDATES = [
  'C:\\Program Files\\RON-SHO MCP Bridge\\.venv\\Scripts\\python.exe',
  'C:\\Users\\phatt\\System_AIOS\\.venv\\Scripts\\python.exe',
  'python',
];
const CACHE_TTL_MS = 60_000;

interface CachedSnapshot {
  fetchedAt: number;
  payload: Record<string, unknown>;
}

let cachedSnapshot: CachedSnapshot | null = null;
let refreshInFlight: Promise<Record<string, unknown>> | null = null;

function resolvePythonBin(): string {
  for (const cand of PYTHON_CANDIDATES) {
    if (cand.includes('\\') && fs.existsSync(cand)) return cand;
  }
  return 'python';
}

function resolveRepoRoot(serverDir: string): string {
  return path.resolve(serverDir, '..', '..');
}

function loadDiskFallback(serverDir: string): Record<string, unknown> | null {
  for (const rel of [
    path.join(serverDir, 'public', 'automation_control_latest.json'),
    path.join(serverDir, 'dist', 'automation_control_latest.json'),
  ]) {
    try {
      if (!fs.existsSync(rel)) continue;
      const parsed = JSON.parse(fs.readFileSync(rel, 'utf-8')) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object' && parsed.summary) return parsed;
    } catch {
      /* ignore */
    }
  }
  return null;
}

function persistDiskSnapshot(serverDir: string, payload: Record<string, unknown>): void {
  const raw = JSON.stringify(payload);
  for (const target of [
    path.join(serverDir, 'public', 'automation_control_latest.json'),
    path.join(serverDir, 'dist', 'automation_control_latest.json'),
  ]) {
    try {
      const dir = path.dirname(target);
      if (!fs.existsSync(dir)) continue;
      const tmp = `${target}.tmp`;
      fs.writeFileSync(tmp, raw, 'utf-8');
      fs.renameSync(tmp, target);
    } catch {
      /* ignore */
    }
  }
}

function collectAutomationSnapshot(serverDir: string, timeoutMs = 15_000): Promise<Record<string, unknown>> {
  const pyBin = resolvePythonBin();
  const repoRoot = resolveRepoRoot(serverDir);
  const scriptPath = path.join(repoRoot, 'runtime', 'ops', 'automation_control_snapshot.py');
  return new Promise((resolve, reject) => {
    execFile(
      pyBin,
      [scriptPath],
      {
        cwd: repoRoot,
        timeout: timeoutMs,
        maxBuffer: 8 * 1024 * 1024,
        encoding: 'utf8',
        windowsHide: true,
        env: {
          ...process.env,
          PYTHONIOENCODING: 'utf-8',
          PYTHONUTF8: '1',
          LOCALAPPDATA: process.env.LOCALAPPDATA || 'C:\\Users\\phatt\\AppData\\Local',
          RON_AIOS_DB_PATH:
            process.env.RON_AIOS_DB_PATH ||
            'C:\\Users\\phatt\\AppData\\Local\\RON_AIOS_VAULT\\current_truth\\AIOS.db',
        },
      },
      (err, stdout, stderr) => {
        if (err) {
          reject(new Error((stderr || err.message || 'Automation snapshot failed').slice(0, 400)));
          return;
        }
        try {
          resolve(JSON.parse(stdout || '{}') as Record<string, unknown>);
        } catch (parseErr) {
          reject(new Error(`Invalid automation snapshot JSON: ${String(parseErr)}`));
        }
      }
    );
  });
}

function triggerRefresh(serverDir: string): Promise<Record<string, unknown>> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = collectAutomationSnapshot(serverDir)
    .then((payload) => {
      cachedSnapshot = { fetchedAt: Date.now(), payload };
      persistDiskSnapshot(serverDir, payload);
      return payload;
    })
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

export function registerAutomationControlRoutes(app: Express, serverDir: string): void {
  const diskSeed = loadDiskFallback(serverDir);
  if (diskSeed) {
    cachedSnapshot = { fetchedAt: 0, payload: diskSeed };
  }
  app.get('/api/system/automation-control', async (req: Request, res: Response) => {
    const forceRefresh = req.query.refresh === '1';
    const now = Date.now();
    if (!forceRefresh && cachedSnapshot) {
      const isFresh = cachedSnapshot.fetchedAt > 0 && now - cachedSnapshot.fetchedAt < CACHE_TTL_MS;
      if (!isFresh) {
        void triggerRefresh(serverDir).catch(() => {});
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.json({ ok: true, cached: true, stale: !isFresh, ...cachedSnapshot.payload });
      return;
    }
    try {
      const payload = await triggerRefresh(serverDir);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.json({ ok: true, cached: false, stale: false, ...payload });
    } catch (err) {
      if (cachedSnapshot) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.json({ ok: true, cached: true, stale: true, ...cachedSnapshot.payload });
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      res.status(500).json({ ok: false, error: msg });
    }
  });
}

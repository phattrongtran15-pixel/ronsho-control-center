import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, Response } from 'express';

const PYTHON_CANDIDATES = [
  'C:\\Users\\phatt\\System_AIOS\\.venv\\Scripts\\python.exe',
  'C:\\Program Files\\RON-SHO MCP Bridge\\.venv\\Scripts\\python.exe',
  'python',
];

function resolvePythonBin(): string {
  for (const cand of PYTHON_CANDIDATES) {
    if (cand.includes('\\') && fs.existsSync(cand)) return cand;
  }
  return 'python';
}

function resolveRepoRoot(serverDir: string): string {
  return path.resolve(serverDir, '..', '..');
}

function resolveCanaryJsonPath(serverDir: string): string {
  return path.join(resolveRepoRoot(serverDir), 'runtime', 'checkpoints', 'ten_core_canary_latest.json');
}

function readCanaryFile(serverDir: string): Record<string, unknown> | null {
  const filePath = resolveCanaryJsonPath(serverDir);
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as Record<string, unknown>;
}

function runCanaryProbe(serverDir: string, timeoutMs = 45_000): Promise<Record<string, unknown>> {
  const pyBin = resolvePythonBin();
  const repoRoot = resolveRepoRoot(serverDir);
  const scriptPath = path.join(repoRoot, 'runtime', 'ops', 'ten_core_canary_probe.py');
  return new Promise((resolve, reject) => {
    execFile(
      pyBin,
      [scriptPath],
      {
        cwd: repoRoot,
        timeout: timeoutMs,
        maxBuffer: 10 * 1024 * 1024,
        windowsHide: true,
        env: {
          ...process.env,
          LOCALAPPDATA: 'C:\\Users\\phatt\\AppData\\Local',
          RON_AIOS_DB_PATH: 'C:\\Users\\phatt\\AppData\\Local\\RON_AIOS_VAULT\\current_truth\\AIOS.db',
        },
      },
      (err, _stdout, stderr) => {
        if (err) {
          reject(new Error((stderr || err.message || 'Canary probe failed').slice(0, 500)));
          return;
        }
        try {
          const fullData = readCanaryFile(serverDir);
          if (!fullData) {
            reject(new Error('ten_core_canary_latest.json missing after probe'));
            return;
          }
          resolve(fullData);
        } catch (parseErr) {
          reject(new Error(`Invalid canary JSON: ${String(parseErr)}`));
        }
      },
    );
  });
}

export function registerCanaryRoutes(app: Express, serverDir: string): void {
  app.get('/api/canary/10-core', (_req: Request, res: Response) => {
    try {
      const data = readCanaryFile(serverDir);
      if (!data) {
        res.status(404).json({ ok: false, error: 'ten_core_canary_latest.json not found' });
        return;
      }
      res.json({ ok: true, ...data });
    } catch (err) {
      res.status(500).json({ ok: false, error: String(err) });
    }
  });

  app.post('/api/canary/10-core/run', async (_req: Request, res: Response) => {
    try {
      const data = await runCanaryProbe(serverDir);
      res.json({ ok: true, ...data });
    } catch (err) {
      res.status(500).json({ ok: false, error: String(err) });
    }
  });
}

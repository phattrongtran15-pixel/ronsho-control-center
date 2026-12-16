import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, Response } from 'express';

const PYTHON_CANDIDATES = [
  'C:\\Program Files\\RON-SHO MCP Bridge\\.venv\\Scripts\\python.exe',
  'C:\\Users\\phatt\\System_AIOS\\.venv\\Scripts\\python.exe',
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

function runBinCli(
  serverDir: string,
  action: string,
  payload: Record<string, unknown> = {},
  timeoutMs = 30_000,
): Promise<Record<string, unknown>> {
  const pyBin = resolvePythonBin();
  const repoRoot = resolveRepoRoot(serverDir);
  const scriptPath = path.join(repoRoot, 'runtime', 'ops', 'bin_guardian_cli.py');
  return new Promise((resolve, reject) => {
    execFile(
      pyBin,
      [scriptPath, action, '--payload-json', JSON.stringify(payload)],
      {
        cwd: repoRoot,
        timeout: timeoutMs,
        maxBuffer: 10 * 1024 * 1024,
        windowsHide: true,
        env: {
          ...process.env,
          PYTHONIOENCODING: 'utf-8',
          LOCALAPPDATA: process.env.LOCALAPPDATA || 'C:\\Users\\phatt\\AppData\\Local',
          RON_AIOS_DB_PATH:
            process.env.RON_AIOS_DB_PATH ||
            'C:\\Users\\phatt\\AppData\\Local\\RON_AIOS_VAULT\\current_truth\\AIOS.db',
        },
      },
      (err, stdout, stderr) => {
        if (err) {
          reject(new Error((stderr || err.message || 'BIN worker failed').slice(0, 500)));
          return;
        }
        try {
          resolve(JSON.parse(stdout.trim() || '{}') as Record<string, unknown>);
        } catch (parseErr) {
          reject(new Error('Invalid BIN JSON: ' + String(parseErr)));
        }
      },
    );
  });
}

export function registerBinGuardianRoutes(app: Express, serverDir: string): void {
  app.get('/api/bin/status', async (_req: Request, res: Response) => {
    try {
      res.json(await runBinCli(serverDir, 'status'));
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/bin/domino', async (req: Request, res: Response) => {
    try {
      const nodeId = String(req.query.node_id || 'STORY-RONSHO-BIN-V1');
      const maxHops = Number(req.query.max_hops || 3);
      res.json(await runBinCli(serverDir, 'domino', { node_id: nodeId, max_hops: maxHops }));
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  const postRoutes: Array<[string, string]> = [
    ['/api/bin/guide', 'guide'],
    ['/api/bin/pipeline', 'pipeline'],
    ['/api/bin/story/rebuild', 'story-rebuild'],
    ['/api/bin/hygiene/scan', 'hygiene-scan'],
    ['/api/bin/hygiene/quarantine', 'hygiene-quarantine'],
    ['/api/bin/eyes', 'eyes'],
    ['/api/bin/pulse', 'pulse'],
  ];

  for (const [routePath, action] of postRoutes) {
    app.post(routePath, async (req: Request, res: Response) => {
      try {
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
        res.json(await runBinCli(serverDir, action, body));
      } catch (err) {
        res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
      }
    });
  }
}

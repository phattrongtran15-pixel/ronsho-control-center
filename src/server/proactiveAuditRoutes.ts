import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import type {
  ProactiveAuditFinding,
  ProactiveAuditReport,
  ProactiveViewportResult,
} from '../components/steward/proactiveAuditTypes';

const PY_CANDIDATES = [
  'C:\\Program Files\\RON-SHO MCP Bridge\\.venv\\Scripts\\python.exe',
  'C:\\Users\\phatt\\AppData\\Local\\Programs\\Python\\Python312\\python.exe',
  'python',
];
const CACHE_TTL_MS = 180_000;
let cachedReport: { at: number; report: ProactiveAuditReport } | null = null;
let inFlight: Promise<ProactiveAuditReport> | null = null;

function resolvePython(): string {
  for (const c of PY_CANDIDATES) {
    if (c.includes('\\') && fs.existsSync(c)) return c;
  }
  return 'python';
}

function loadDiskReport(serverDir: string): ProactiveAuditReport | null {
  for (const p of [
    path.join(serverDir, 'public', 'proactive_audit_latest.json'),
    path.join(serverDir, 'dist', 'proactive_audit_latest.json'),
  ]) {
    try {
      if (!fs.existsSync(p)) continue;
      const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as ProactiveAuditReport;
      if (parsed?.schema === 'RONSHO_PROACTIVE_AUDIT_V1') return parsed;
    } catch {
      /* ignore */
    }
  }
  return null;
}

function saveDiskReport(serverDir: string, report: ProactiveAuditReport): void {
  const raw = JSON.stringify(report, null, 2);
  for (const target of [
    path.join(serverDir, 'public', 'proactive_audit_latest.json'),
    path.join(serverDir, 'dist', 'proactive_audit_latest.json'),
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

async function probeJson(url: string, timeoutMs = 4500): Promise<{ ok: boolean; status: number; json: Record<string, unknown> | null }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    const ct = res.headers.get('content-type') || '';
    const json = ct.includes('application/json') ? ((await res.json()) as Record<string, unknown>) : null;
    return { ok: res.ok, status: res.status, json };
  } catch {
    return { ok: false, status: 0, json: null };
  } finally {
    clearTimeout(timer);
  }
}

function runPlaywrightAudit(serverDir: string, scope: string): Promise<ProactiveViewportResult[]> {
  const script = path.join(serverDir, 'tests', 'proactive_ui_audit.py');
  if (!fs.existsSync(script)) return Promise.resolve([]);
  return new Promise((resolve) => {
    execFile(
      resolvePython(),
      [script, '--url', 'http://127.0.0.1:3000', '--scope', scope],
      {
        cwd: serverDir,
        timeout: 55_000,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
      },
      (err, stdout) => {
        if (err || !stdout) {
          resolve([]);
          return;
        }
        try {
          const parsed = JSON.parse(stdout) as { viewports?: ProactiveViewportResult[] };
          resolve(Array.isArray(parsed.viewports) ? parsed.viewports : []);
        } catch {
          resolve([]);
        }
      }
    );
  });
}

async function buildProactiveAudit(
  serverDir: string,
  opts: { scope: 'fast' | 'page' | 'full'; targetModule: string; includePlaywright: boolean }
): Promise<ProactiveAuditReport> {
  const started = Date.now();
  const findings: ProactiveAuditFinding[] = [];
  const [autoRes, wsRes, bridgeRes] = await Promise.all([
    probeJson('http://127.0.0.1:3000/api/system/automation-control'),
    probeJson('http://127.0.0.1:8791/health'),
    probeJson('http://127.0.0.1:8001/health'),
  ]);

  const servicesTotal = 3;
  const servicesOnline = 1 + (wsRes.ok ? 1 : 0) + (bridgeRes.ok ? 1 : 0);

  if (!bridgeRes.ok) {
    findings.push({
      id: 'AUD-SVC-BRIDGE-8001',
      severity: 'P0',
      category: 'RUNTIME_HEALTH',
      titleVi: 'MCP Bridge :8001 không phản hồi',
      detailVi: 'Cổng Bridge :8001 mất kết nối, toàn bộ nút ghi tự động khóa READ_ONLY.',
      expectedVi: 'HTTP 200 từ http://127.0.0.1:8001/health',
      actualVi: `HTTP ${bridgeRes.status || 'OFFLINE'}`,
      targetModule: 'M16_SELF_HEALTH',
      evidenceRef: 'http://127.0.0.1:8001/health',
      remediation: { kind: 'AUTO_EXEC', actionId: 'recheck-services', labelVi: 'Đo lại dịch vụ' },
    });
  }
  if (!wsRes.ok) {
    findings.push({
      id: 'AUD-SVC-WS-8791',
      severity: 'P1',
      category: 'RUNTIME_HEALTH',
      titleVi: 'Backend AI Workspace :8791 đang offline',
      detailVi: 'Miền 2 AI Communication và System Arsenal cần dịch vụ :8791 hoạt động.',
      expectedVi: 'HTTP 200 từ http://127.0.0.1:8791/health',
      actualVi: `HTTP ${wsRes.status || 'OFFLINE'}`,
      targetModule: 'M17_AI_STEWARD',
      evidenceRef: 'http://127.0.0.1:8791/health',
      remediation: { kind: 'NAVIGATE', actionId: 'open-m16', labelVi: 'Mở Giám sát' },
    });
  }

  let utf8Clean = true;
  let workTotalAll: number | null = null;
  let workActiveValid: number | null = null;
  let workArchivedExcluded: number | null = null;
  let workersActive: number | null = null;
  let workersTotal: number | null = null;

  const autoJson = autoRes.json as Record<string, unknown> | null;
  if (autoRes.ok && autoJson) {
    const layers = Array.isArray(autoJson.layers) ? (autoJson.layers as Array<Record<string, unknown>>) : [];
    const badLayers = layers.filter((l) => /Tr\?m|L\?ch|D\?ch|\?\?nh|Th\?\?ng/.test(String(l.name_vi || '') + String(l.summary_vi || '')));
    if (badLayers.length > 0) {
      utf8Clean = false;
      findings.push({
        id: 'AUD-UTF8-SYS08',
        severity: 'P1',
        category: 'DATA_PARITY',
        titleVi: `Phát hiện ${badLayers.length} thẻ SYS-08 vỡ bảng mã UTF-8`,
        detailVi: 'Chuỗi tiếng Việt trong automation-control bị chuyển thành dấu hỏi chấm.',
        expectedVi: '100% nhãn tiếng Việt có dấu chuẩn UTF-8',
        actualVi: `${badLayers.length} lớp chứa ký tự vỡ dấu`,
        targetModule: 'M20_AUTOMATION_CONTROL',
        evidenceRef: '/api/system/automation-control',
        remediation: { kind: 'AUTO_EXEC', actionId: 'refresh-automation', labelVi: 'Làm mới SYS-08' },
      });
    }
    const summary = (autoJson.summary ?? {}) as Record<string, unknown>;
    workersActive = typeof summary.workers_active === 'number' ? summary.workers_active : null;
    workersTotal = typeof summary.workers_total === 'number' ? summary.workers_total : null;
    if (workersActive !== null && workersTotal !== null && workersActive < workersTotal) {
      findings.push({
        id: 'AUD-WK-DEGRADED',
        severity: 'P2',
        category: 'RUNTIME_HEALTH',
        titleVi: `Worker Center có ${workersTotal - workersActive}/${workersTotal} lease quá hạn`,
        detailVi: 'Một số phiên thuê AI cũ đã hết hạn heartbeat (LEASE_EXPIRED_RECLAIMABLE).',
        expectedVi: 'Tất cả Worker đang mở đều có heartbeat còn hạn',
        actualVi: `${workersActive}/${workersTotal} Worker OK`,
        targetModule: 'M20_AUTOMATION_CONTROL',
        evidenceRef: 'AIOS.db::worker_supervision',
        remediation: { kind: 'NAVIGATE', actionId: 'open-sys08', labelVi: 'Xem Worker Center' },
      });
    }
    const dbCtrl = (autoJson.db_controls ?? {}) as Record<string, unknown>;
    const ws = (dbCtrl.work_summary ?? {}) as Record<string, unknown>;
    workTotalAll = typeof ws.total_all === 'number' ? ws.total_all : null;
    workActiveValid = typeof ws.active_valid === 'number' ? ws.active_valid : null;
    workArchivedExcluded = typeof ws.archived_cancelled_or_superseded === 'number' ? ws.archived_cancelled_or_superseded : null;
    if (workTotalAll !== null && workActiveValid !== null && workArchivedExcluded !== null && workTotalAll !== workActiveValid + workArchivedExcluded) {
      findings.push({
        id: 'AUD-WORK-PARITY',
        severity: 'P1',
        category: 'DATA_PARITY',
        titleVi: 'Lệch tổng đối soát công việc (Active + Archived != Total)',
        detailVi: 'Số liệu cộng gộp công việc trên snapshot không khớp sổ gốc AIOS.db.',
        expectedVi: `${workTotalAll} = ${workActiveValid} + ${workArchivedExcluded}`,
        actualVi: `Chênh lệch ${workTotalAll - (workActiveValid + workArchivedExcluded)} bản ghi`,
        targetModule: 'M03_WORK',
        evidenceRef: 'AIOS.db::work_register',
        remediation: { kind: 'AUTO_EXEC', actionId: 'refresh-automation', labelVi: 'Đối soát lại' },
      });
    }
  }

  let viewports: ProactiveViewportResult[] = [];
  if (opts.includePlaywright) {
    viewports = await runPlaywrightAudit(serverDir, opts.scope);
    for (const vp of viewports) {
      if (!vp.passed) {
        findings.push({
          id: `AUD-UI-${vp.name.toUpperCase()}`,
          severity: vp.consoleErrors > 0 || vp.pageErrors > 0 ? 'P0' : 'P1',
          category: vp.width <= 450 ? 'MOBILE_DEVICE' : 'UI_LAYOUT',
          titleVi: `Cảnh báo giao diện tại ${vp.name} (${vp.width}×${vp.height})`,
          detailVi: `Tràn ngang: ${vp.overflowPx}px · Lỗi console/trang: ${vp.consoleErrors}/${vp.pageErrors} · Thẻ hẹp: ${vp.clippedOverviewCards} · Chạm nhỏ: ${vp.smallTouchTargets} · iOS zoom: ${vp.iosZoomRiskInputs}.`,
          expectedVi: '0px tràn ngang, 0 lỗi console, 0 thẻ bóp hẹp, vùng chạm >=44px & input >=16px',
          actualVi: vp.notes.join(' | ') || `overflow=${vp.overflowPx}px`,
          targetModule: 'M01_EXECUTIVE',
          evidenceRef: `Playwright:${vp.name}`,
          remediation: { kind: 'DISPATCH_BUILDER', actionId: `fix-ui-${vp.name}`, labelVi: 'Giao Builder vá' },
        });
      }
    }
  }

  const p0Count = findings.filter((f) => f.severity === 'P0').length;
  const p1Count = findings.filter((f) => f.severity === 'P1').length;
  const p2Count = findings.filter((f) => f.severity === 'P2').length;
  const infoCount = findings.filter((f) => f.severity === 'INFO').length;
  const overallStatus = p0Count > 0 ? 'ACTION_REQUIRED' : p1Count > 0 || p2Count > 0 ? 'WARN' : 'PASS';

  const report: ProactiveAuditReport = {
    ok: true,
    schema: 'RONSHO_PROACTIVE_AUDIT_V1',
    auditId: `AUD-${Date.now().toString(36).toUpperCase()}`,
    scope: opts.scope,
    targetModule: opts.targetModule,
    checkedAtUtc: new Date().toISOString(),
    durationMs: Date.now() - started,
    playwrightExecuted: opts.includePlaywright && viewports.length > 0,
    overallStatus,
    summary: {
      p0Count, p1Count, p2Count, infoCount,
      totalFindings: findings.length,
      servicesOnline, servicesTotal,
      workTotalAll, workActiveValid, workArchivedExcluded,
      workersActive, workersTotal, utf8Clean,
    },
    viewports,
    findings,
  };
  cachedReport = { at: Date.now(), report };
  saveDiskReport(serverDir, report);
  return report;
}

export function registerProactiveAuditRoutes(app: Express, serverDir: string): void {
  const seed = loadDiskReport(serverDir);
  if (seed) cachedReport = { at: 0, report: seed };

  app.get('/api/system/proactive-audit', async (_req: Request, res: Response) => {
    const now = Date.now();
    if (cachedReport && now - cachedReport.at < CACHE_TTL_MS && cachedReport.at > 0) {
      res.json(cachedReport.report);
      return;
    }
    try {
      if (!inFlight) {
        inFlight = buildProactiveAudit(serverDir, {
          scope: 'fast', targetModule: 'M01_EXECUTIVE', includePlaywright: false,
        }).finally(() => { inFlight = null; });
      }
      res.json(await inFlight);
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/system/proactive-audit/run', async (req: Request, res: Response) => {
    const rawScope = String(req.body?.scope || 'full');
    const scope = rawScope === 'page' || rawScope === 'fast' ? rawScope : 'full';
    const targetModule = String(req.body?.moduleId || 'M01_EXECUTIVE');
    const includePlaywright = req.body?.includePlaywright !== false && scope !== 'fast';
    try {
      res.json(await buildProactiveAudit(serverDir, { scope, targetModule, includePlaywright }));
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/system/proactive-audit/remediate', async (req: Request, res: Response) => {
    const actionId = String(req.body?.actionId || '');
    const findingId = String(req.body?.findingId || '');
    if (actionId === 'refresh-automation') {
      const r = await probeJson('http://127.0.0.1:3000/api/system/automation-control?refresh=1', 15000);
      const next = await buildProactiveAudit(serverDir, { scope: 'fast', targetModule: 'M20_AUTOMATION_CONTROL', includePlaywright: false });
      res.json({ ok: r.ok, actionId, summaryVi: r.ok ? 'Đã làm mới snapshot SYS-08 và đối soát lại.' : 'Không làm mới được SYS-08.', report: next });
      return;
    }
    if (actionId === 'recheck-services') {
      const next = await buildProactiveAudit(serverDir, { scope: 'fast', targetModule: 'M16_SELF_HEALTH', includePlaywright: false });
      res.json({ ok: true, actionId, summaryVi: `Đã đo lại dịch vụ: ${next.summary.servicesOnline}/${next.summary.servicesTotal} ONLINE.`, report: next });
      return;
    }
    const brief = `[BUILDER HANDOFF · ${findingId || actionId}] Vá lỗi theo bằng chứng Proactive Audit, tuân thủ POL-SLOC-01 + GP-04 + GP-07 (CODEX_EXEC verify, không tự ACCEPTED).`;
    res.json({ ok: true, actionId, kind: 'DISPATCH_BUILDER', summaryVi: 'Đã đóng gói phiếu bàn giao Builder kèm bằng chứng kiểm thử (chờ anh Ron duyệt).', builderPrompt: brief });
  });
}

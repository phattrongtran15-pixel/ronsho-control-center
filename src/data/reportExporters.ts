import type {
  AISession,
  ControlCenterSnapshot,
  WorkItem,
} from '../types/controlCenter';
import {
  computeWorkStateMatrix,
  formatVietnamTime,
  shortHash,
  type ReportMode,
} from './adapter';

export type ReportDomainScope = 'ALL' | 'SYS' | 'AI' | 'PRJ';

export interface ReportAutomationTask {
  TaskName: string;
  State: string;
  LastRun: string;
  NextRun: string;
  LastResult: number;
}

export interface ReportAutomationRoute {
  route_code: string;
  name_vi: string;
  owner_block: string;
  trigger_code: string;
  lifecycle_state: string;
}

export interface ReportAutomationSummary {
  generated_at_utc?: string;
  summary: {
    total_routes: number;
    active_routes: number;
    partial_routes: number;
    hooks_total: number;
    hooks_verified: number;
    windows_tasks_total: number;
    windows_tasks_ready: number;
    windows_tasks_disabled: number;
    windows_tasks_error: number;
    daemons_online: number;
    daemons_total: number;
  };
  windows_tasks?: ReportAutomationTask[];
  routes?: ReportAutomationRoute[];
}

export interface ReportExportOptions {
  scope?: ReportDomainScope;
  theme?: 'dark' | 'light';
  automation?: ReportAutomationSummary | null;
}

export interface ReportWorkFunnel {
  pending: number;
  inProcess: number;
  hold: number;
  blocked: number;
  done: number;
  verified: number;
  accepted: number;
  cancelledOther: number;
  activeWorks: WorkItem[];
  blockedOrHoldWorks: WorkItem[];
  byOwner: Array<{ owner: string; total: number; active: number; blockedHold: number }>;
}

export interface ReportHealthSummary {
  statusCode: 'NOMINAL' | 'WARNING' | 'CRITICAL';
  statusLabelVi: string;
  statusLabelEn: string;
  onlineServices: number;
  degradedServices: number;
  totalServices: number;
  onlineSessions: number;
  totalSessions: number;
  driftedBlocks: number;
  matchedBlocks: number;
  totalBlocks: number;
  totalBlockPyFiles: number;
  openIncidents: number;
  winTasksError: number;
  winTasksReady: number;
  winTasksTotal: number;
  activeRoutes: number;
  totalRoutes: number;
  verifiedReceipts: number;
  coverageLabel: string;
  nextActionVi: string;
}

export function classifyRawWorkStage(w: WorkItem): keyof Omit<ReportWorkFunnel, 'activeWorks' | 'blockedOrHoldWorks' | 'byOwner'> {
  const raw = (w.rawState ?? w.state ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (raw === 'PENDING' || raw === 'DEMAND' || raw === 'READY' || raw === 'BACKLOG' || raw === 'QUEUED') return 'pending';
  if (raw === 'IN_PROCESS' || raw === 'IN_PROGRESS' || raw === 'RUNNING' || raw === 'WORKING') return 'inProcess';
  if (raw === 'HOLD' || raw === 'HOLD_PENDING' || raw === 'ON_HOLD' || raw === 'REWORK') return 'hold';
  if (raw === 'BLOCKED' || raw === 'FAIL_CLOSED' || raw === 'REJECTED') return 'blocked';
  if (raw === 'DONE' || raw === 'COMPLETED') return 'done';
  if (raw === 'VERIFIED' || raw === 'AUTO_VERIFIED') return 'verified';
  if (raw === 'ACCEPTED' || raw === 'RON_ACCEPTED' || raw === 'ACCEPTED_QUALIFIED' || raw === 'COMPLETED_ACCEPTED') return 'accepted';
  return 'cancelledOther';
}

export function computeWorkFunnel(snapshot: ControlCenterSnapshot): ReportWorkFunnel {
  const counts = {
    pending: 0,
    inProcess: 0,
    hold: 0,
    blocked: 0,
    done: 0,
    verified: 0,
    accepted: 0,
    cancelledOther: 0,
  };
  const activeWorks: WorkItem[] = [];
  const blockedOrHoldWorks: WorkItem[] = [];
  const ownerMap = new Map<string, { owner: string; total: number; active: number; blockedHold: number }>();

  for (const w of snapshot.works) {
    const stage = classifyRawWorkStage(w);
    counts[stage] += 1;
    if (stage === 'inProcess' || stage === 'pending') activeWorks.push(w);
    if (stage === 'blocked' || stage === 'hold') blockedOrHoldWorks.push(w);

    const owner = w.ownerActorId || 'UNKNOWN';
    const cur = ownerMap.get(owner) ?? { owner, total: 0, active: 0, blockedHold: 0 };
    cur.total += 1;
    if (stage === 'inProcess' || stage === 'pending') cur.active += 1;
    if (stage === 'blocked' || stage === 'hold') cur.blockedHold += 1;
    ownerMap.set(owner, cur);
  }

  const byOwner = Array.from(ownerMap.values()).sort((a, b) => b.total - a.total);
  return { ...counts, activeWorks, blockedOrHoldWorks, byOwner };
}

export function computeReportHealthSummary(
  snapshot: ControlCenterSnapshot,
  automation?: ReportAutomationSummary | null
): ReportHealthSummary {
  const onlineServices = snapshot.services.filter((s) => s.semanticStatus === 'ONLINE').length;
  const degradedServices = snapshot.services.filter(
    (s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404'
  ).length;
  const totalServices = snapshot.services.length;
  const onlineSessions = snapshot.sessions.filter((s) => s.status === 'ONLINE').length;
  const totalSessions = snapshot.sessions.length;
  const driftedBlocks = snapshot.blocks.filter(
    (b) => b.comparison === 'DRIFT' || !b.boxContractPresent
  ).length;
  const matchedBlocks = snapshot.blocks.filter((b) => b.comparison === 'MATCH_PREFIX').length;
  const totalBlocks = snapshot.blocks.length;
  const totalBlockPyFiles = snapshot.blocks.reduce((sum, b) => sum + (b.pythonFiles || 0), 0);
  const openIncidents = snapshot.incidents.filter((i) => i.status !== 'MITIGATED').length;
  const winTasksError = automation?.summary?.windows_tasks_error ?? 0;
  const winTasksReady = automation?.summary?.windows_tasks_ready ?? 0;
  const winTasksTotal = automation?.summary?.windows_tasks_total ?? 0;
  const activeRoutes = automation?.summary?.active_routes ?? 0;
  const totalRoutes = automation?.summary?.total_routes ?? 0;
  const verifiedReceipts = snapshot.verifications.filter((v) => v.verdict === 'VERIFIED').length;

  const hasCritical = degradedServices > 0 || openIncidents > 0 || driftedBlocks > 0;
  const hasWarning = winTasksError > 0 || snapshot.gaps.some((g) => g.severity === 'P0') || snapshot.counts.needsRon > 0;

  const statusCode: ReportHealthSummary['statusCode'] = hasCritical
    ? 'CRITICAL'
    : hasWarning
      ? 'WARNING'
      : 'NOMINAL';
  const statusLabelVi =
    statusCode === 'CRITICAL' ? 'CẦN XỬ LÝ' : statusCode === 'WARNING' ? 'CẢNH BÁO NHẸ' : 'ỔN ĐỊNH';
  const statusLabelEn =
    statusCode === 'CRITICAL' ? 'DEGRADED' : statusCode === 'WARNING' ? 'ATTENTION' : 'HEALTHY';

  const coverageLabel =
    snapshot.meta.globalE2ECoverage && snapshot.meta.globalE2ECoverage !== 'UNKNOWN'
      ? snapshot.meta.globalE2ECoverage
      : `${snapshot.counts.verified}/${snapshot.counts.totalWorks}`;

  let nextActionVi = 'Hệ thống ổn định — duy trì giám sát định kỳ và đóng băng hạ tầng lõi.';
  if (degradedServices > 0) {
    nextActionVi = `Kiểm tra ngay ${degradedServices} cổng dịch vụ bất thường tại SYS-05 Radar Center.`;
  } else if (winTasksError > 0) {
    nextActionVi = `Rà soát và đưa ${winTasksError} lịch Windows đang báo lỗi mã 1 về mã thoát 0 tại SYS-08 Automation Control.`;
  } else if (snapshot.counts.needsRon > 0) {
    nextActionVi = `Xử lý ${snapshot.counts.needsRon} hồ sơ đang chờ quyết định chủ quyền T4 của anh Ron tại SYS-02.`;
  } else if (driftedBlocks > 0) {
    nextActionVi = `Niêm phong lại ${driftedBlocks} khối lõi lệch hợp đồng SHA-256 tại SYS-07 Master Architecture.`;
  }

  return {
    statusCode,
    statusLabelVi,
    statusLabelEn,
    onlineServices,
    degradedServices,
    totalServices,
    onlineSessions,
    totalSessions,
    driftedBlocks,
    matchedBlocks,
    totalBlocks,
    totalBlockPyFiles,
    openIncidents,
    winTasksError,
    winTasksReady,
    winTasksTotal,
    activeRoutes,
    totalRoutes,
    verifiedReceipts,
    coverageLabel,
    nextActionVi,
  };
}

export function sortSessionsOnlineFirst(sessions: AISession[]): AISession[] {
  const rank = (s: AISession['status']) =>
    s === 'ONLINE' ? 0 : s === 'DEGRADED' ? 1 : s === 'IDLE' ? 2 : 3;
  return [...sessions].sort((a, b) => rank(a.status) - rank(b.status));
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? 'UNKNOWN');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escHtml(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function scopeLabelVi(scope: ReportDomainScope): string {
  if (scope === 'SYS') return 'System Control (Hạ tầng & Vận hành)';
  if (scope === 'AI') return 'AI Workspace (Đội AI & Kiểm định)';
  if (scope === 'PRJ') return 'Dự án & Quy trình (PRJ & Flows)';
  return 'Toàn hệ thống (SYS + AI + PRJ)';
}

export function buildReportCsvV2(
  snapshot: ControlCenterSnapshot,
  mode: ReportMode,
  options?: ReportExportOptions
): string {
  const scope = options?.scope ?? 'ALL';
  const automation = options?.automation ?? null;
  const funnel = computeWorkFunnel(snapshot);
  const bom = '\uFEFF';
  const headerLines = [
    ['REPORT_MODE', mode],
    ['DOMAIN_SCOPE', scope],
    ['PRODUCT', 'RON-SHO System Control Center'],
    ['DATA_MODE', snapshot.meta.dataMode],
    ['FRESHNESS', snapshot.meta.freshness],
    ['CAPTURE_AT', snapshot.meta.captureAt],
    ['GIT_HEAD', snapshot.meta.gitHead],
    ['GLOBAL_E2E_COVERAGE', snapshot.meta.globalE2ECoverage],
    [],
  ];

  let rows: unknown[][] = [];
  if (mode === 'ARCHITECTURE') {
    rows = [
      ['BLOCK_ID', 'NAME', 'LAYER', 'COMPARISON', 'PYTHON_FILES', 'EXPECTED_PREFIX', 'SHA256', 'TEST_THIS_AUDIT'],
      ...snapshot.blocks.map((b) => [
        b.id,
        b.name,
        b.layer,
        b.comparison,
        b.pythonFiles,
        b.expectedPrefix ?? 'NO_EXPLICIT_PREFIX_FOUND',
        b.sha256,
        b.testThisAudit,
      ]),
    ];
  } else if (mode === 'QUALITY_EVIDENCE') {
    rows = [
      ['VERIFICATION_ID', 'WORK_ID', 'BUILDER_FAMILY', 'VERIFIER_FAMILY', 'INDEPENDENT_CHECK', 'VERDICT', 'HUMAN_ACCEPTANCE', 'TEST_RESULT'],
      ...snapshot.verifications.map((v) => [
        v.id,
        v.workId,
        v.builderFamily,
        v.verifierFamily,
        v.independentFamilyCheck,
        v.verdict,
        v.humanAcceptance,
        v.testResult,
      ]),
    ];
  } else if (mode === 'WORK_AI') {
    const ordered = sortSessionsOnlineFirst(snapshot.sessions);
    rows = [
      ['SESSION_ID', 'AI_HOME', 'PLATFORM', 'ACTOR_ID', 'WORK_ID', 'STATUS', 'TURN', 'CONTEXT_PCT', 'CHECKPOINT'],
      ...ordered.map((s) => [
        s.id,
        s.aiHome,
        s.platform,
        s.actorId,
        s.workId ?? 'UNKNOWN',
        s.status,
        s.turn ?? 'UNKNOWN',
        s.contextPercent ?? 'UNKNOWN',
        s.checkpoint,
      ]),
    ];
  } else if (mode === 'EVOLUTION') {
    rows = [
      ['OW_ID', 'MACRO_CYCLE', 'PHASE', 'PRIORITY', 'NAME', 'AUDIT_LEVEL', 'E2E_THIS_AUDIT', 'ACCEPTANCE', 'GAP'],
      ...snapshot.workflows.map((ow) => [
        ow.workflowId,
        ow.macroCycle,
        ow.phase,
        ow.priority,
        ow.name,
        ow.auditLevel,
        ow.e2eThisAudit,
        ow.acceptance,
        ow.gap,
      ]),
    ];
  } else if (mode === 'OPERATIONAL') {
    const svcRows = snapshot.services.map((s) => [
      'SERVICE',
      s.id,
      `${s.name} (:${s.port})`,
      s.semanticStatus,
      s.role,
      s.localProbe,
    ]);
    const taskRows = (automation?.windows_tasks ?? []).map((t) => [
      'WINDOWS_TASK',
      t.TaskName,
      t.TaskName,
      t.LastResult === 0 ? 'OK (0)' : `ERROR (${t.LastResult})`,
      t.State,
      `LastRun: ${t.LastRun} | NextRun: ${t.NextRun}`,
    ]);
    const lockRows = snapshot.locks.map((l) => [
      'FILE_LOCK',
      l.id,
      l.scopePath,
      l.status,
      l.actorId,
      `Work: ${l.workOwnerId}`,
    ]);
    rows = [
      ['KIND', 'ID', 'NAME_OR_TARGET', 'STATUS', 'OWNER_OR_STATE', 'DETAIL'],
      ...svcRows,
      ...taskRows,
      ...lockRows,
    ];
  } else if (mode === 'PERFORMANCE') {
    rows = [
      ['OWNER_ACTOR', 'TOTAL_WORKS', 'ACTIVE_WORKS', 'BLOCKED_OR_HOLD'],
      ...funnel.byOwner.map((o) => [o.owner, o.total, o.active, o.blockedHold]),
    ];
  } else {
    const scopedWorks =
      scope === 'AI'
        ? snapshot.works.filter((w) => w.ownerActorId && w.ownerActorId !== 'UNKNOWN')
        : scope === 'PRJ'
          ? snapshot.works.filter((w) => w.domain && w.domain !== 'UNASSIGNED')
          : snapshot.works;
    rows = [
      ['WORK_ID', 'TITLE', 'STATE', 'RAW_STATE', 'NEEDS_RON', 'PRIORITY', 'OWNER', 'WORKFLOW_ID', 'EVIDENCE_LEVEL', 'BLOCKER'],
      ...scopedWorks.map((w) => [
        w.id,
        w.title,
        w.state,
        w.rawState ?? w.state,
        w.needsRon ? 'YES' : 'NO',
        w.priority,
        w.ownerActorId,
        w.workflowId,
        w.evidenceLevel,
        w.blocker ?? 'NONE',
      ]),
    ];
  }

  const allLines = [...headerLines, ...rows].map((line) => line.map(escapeCsvCell).join(','));
  return `${bom}${allLines.join('\n')}\n`;
}

export function buildReportJsonV2(
  snapshot: ControlCenterSnapshot,
  mode: ReportMode,
  options?: ReportExportOptions
): string {
  const scope = options?.scope ?? 'ALL';
  const automation = options?.automation ?? null;
  const health = computeReportHealthSummary(snapshot, automation);
  const funnel = computeWorkFunnel(snapshot);

  const includeSys = scope === 'ALL' || scope === 'SYS';
  const includeAi = scope === 'ALL' || scope === 'AI';
  const includePrj = scope === 'ALL' || scope === 'PRJ';

  const payload = {
    report_mode: mode,
    domain_scope: scope,
    generated_at: new Date().toISOString(),
    provenance: {
      data_mode: snapshot.meta.dataMode,
      freshness: snapshot.meta.freshness,
      capture_at: snapshot.meta.captureAt,
      host: snapshot.meta.host,
      git_head: snapshot.meta.gitHead,
      baseline: snapshot.meta.baseline,
      authority: snapshot.meta.authorityStatus,
      global_e2e_coverage: snapshot.meta.globalE2ECoverage,
    },
    health_summary: health,
    work_funnel: {
      pending: funnel.pending,
      in_process: funnel.inProcess,
      hold: funnel.hold,
      blocked: funnel.blocked,
      done: funnel.done,
      verified: funnel.verified,
      accepted: funnel.accepted,
      cancelled_other: funnel.cancelledOther,
    },
    counts: snapshot.counts,
    gaps: includeSys ? snapshot.gaps : [],
    blocks: includeSys ? snapshot.blocks : [],
    services: includeSys ? snapshot.services : [],
    locks: includeSys ? snapshot.locks : [],
    automation: includeSys ? automation : null,
    works: snapshot.works,
    decisions: includeSys || includeAi ? snapshot.decisions : [],
    sessions: includeAi ? sortSessionsOnlineFirst(snapshot.sessions) : [],
    verifications: includeAi ? snapshot.verifications : [],
    assets: includePrj || includeSys ? snapshot.assets : [],
    workflows: includePrj ? snapshot.workflows : [],
  };
  return JSON.stringify(payload, null, 2);
}

function buildHtmlSection(title: string, bodyHtml: string): string {
  return `<section class="sec"><h2>${escHtml(title)}</h2>${bodyHtml}</section>`;
}

export function buildReportHtmlV2(
  snapshot: ControlCenterSnapshot,
  mode: ReportMode,
  options?: ReportExportOptions
): string {
  const scope = options?.scope ?? 'ALL';
  const theme = options?.theme ?? 'dark';
  const automation = options?.automation ?? null;
  const isDark = theme === 'dark';

  const workMatrix = computeWorkStateMatrix(snapshot.counts);
  const health = computeReportHealthSummary(snapshot, automation);
  const funnel = computeWorkFunnel(snapshot);

  const includeSys = scope === 'ALL' || scope === 'SYS';
  const includeAi = scope === 'ALL' || scope === 'AI';
  const includePrj = scope === 'ALL' || scope === 'PRJ';

  const bg = isDark ? '#0B0D11' : '#FAF7EE';
  const cardBg = isDark ? '#141820' : '#FFFFFF';
  const border = isDark ? '#272E3B' : '#D4CEBE';
  const text = isDark ? '#F1F5F9' : '#080A09';
  const muted = isDark ? '#94A3B8' : '#494E45';
  const thBg = isDark ? '#1B212C' : '#EAE4D2';
  const accent = isDark ? '#F97316' : '#C2410C';
  const okColor = isDark ? '#34D399' : '#15803D';
  const warnColor = isDark ? '#FBBF24' : '#B45309';
  const errColor = isDark ? '#F87171' : '#B91C1C';

  const statusToneColor =
    health.statusCode === 'CRITICAL' ? errColor : health.statusCode === 'WARNING' ? warnColor : okColor;

  const sections: string[] = [];

  const renderGapsSection = () => {
    if (snapshot.gaps.length === 0) return '';
    const gapRows = snapshot.gaps
      .map(
        (g) =>
          `<tr><td><strong>${escHtml(g.id)}</strong></td><td>${escHtml(g.severity)}</td><td>${escHtml(g.title)}</td><td>${escHtml(g.requiredAction)}</td></tr>`
      )
      .join('');
    return buildHtmlSection(
      `Danh mục Lỗ hổng Kiểm toán (${snapshot.gaps.length})`,
      `<table><thead><tr><th>ID</th><th>Mức độ</th><th>Tiêu đề</th><th>Hành động yêu cầu</th></tr></thead><tbody>${gapRows}</tbody></table>`
    );
  };

  const renderBlocksSection = () => {
    const blockRows = snapshot.blocks
      .map(
        (b) =>
          `<tr><td><strong>${escHtml(b.id)}</strong></td><td>${escHtml(b.name)}</td><td>${escHtml(b.comparison)}</td><td class="num">${b.pythonFiles}</td><td>${b.boxContractPresent ? 'OK' : 'MISSING'}</td><td class="mono">${escHtml(shortHash(b.sha256, 16))}</td></tr>`
      )
      .join('');
    return buildHtmlSection(
      `Kiểm toán 10 Khối lõi (${health.matchedBlocks}/${health.totalBlocks} khớp · ${health.totalBlockPyFiles} tệp Python)`,
      `<table><thead><tr><th>Khối</th><th>Tên</th><th>Đối chiếu</th><th class="num">Tệp .py</th><th>Hợp đồng</th><th>SHA-256</th></tr></thead><tbody>${blockRows || '<tr><td colspan="6">Không có dữ liệu khối lõi.</td></tr>'}</tbody></table>`
    );
  };

  const renderServicesAndAutomationSection = () => {
    const svcRows = snapshot.services
      .map(
        (s) =>
          `<tr><td><strong>${escHtml(s.name)}</strong></td><td class="mono">:${escHtml(s.port)}</td><td>${escHtml(s.semanticStatus)}</td><td>${escHtml(s.role)}</td><td>${escHtml(s.localProbe)}</td></tr>`
      )
      .join('');
    let html = buildHtmlSection(
      `Dịch vụ Hệ thống (${health.onlineServices}/${health.totalServices} online)`,
      `<table><thead><tr><th>Dịch vụ</th><th>Cổng</th><th>Trạng thái</th><th>Vai trò</th><th>Nhịp tim / Probe</th></tr></thead><tbody>${svcRows || '<tr><td colspan="5">Chưa ghi nhận dịch vụ.</td></tr>'}</tbody></table>`
    );

    if (automation?.windows_tasks && automation.windows_tasks.length > 0) {
      const taskRows = automation.windows_tasks
        .map((t) => {
          const isErr = t.State !== 'Disabled' && t.LastResult !== 0;
          const badge = isErr
            ? `<span style="color:${errColor};font-weight:700;">LỖI (${t.LastResult})</span>`
            : t.State === 'Disabled'
              ? `<span style="color:${muted};">Tắt</span>`
              : `<span style="color:${okColor};font-weight:700;">OK (0)</span>`;
          return `<tr><td class="mono">${escHtml(t.TaskName)}</td><td>${escHtml(t.State)}</td><td>${badge}</td><td>${escHtml(t.LastRun)}</td><td>${escHtml(t.NextRun)}</td></tr>`;
        })
        .join('');
      html += buildHtmlSection(
        `Lịch Tự động hóa Windows (${health.winTasksReady} sẵn sàng · ${health.winTasksError} lỗi)`,
        `<table><thead><tr><th>Tên tác vụ</th><th>Trạng thái</th><th>Mã thoát</th><th>Lần chạy gần nhất</th><th>Lần kế tiếp</th></tr></thead><tbody>${taskRows}</tbody></table>`
      );
    }
    return html;
  };

  const renderWorkFunnelSection = () => {
    const funnelRows = [
      ['Demand / Pending', funnel.pending],
      ['In Process (Đang chạy)', funnel.inProcess],
      ['Hold (Tạm giữ)', funnel.hold],
      ['Blocked (Bị chặn)', funnel.blocked],
      ['Done (Chờ GP-07)', funnel.done],
      ['Verified (Đã GP-07)', funnel.verified],
      ['Accepted (Đã nghiệm thu)', funnel.accepted],
      ['Cancelled / Superseded', funnel.cancelledOther],
    ]
      .map(([k, v]) => `<tr><td>${escHtml(k)}</td><td class="num">${v}</td></tr>`)
      .join('');
    const priorityWorks = [...funnel.blockedOrHoldWorks, ...funnel.activeWorks].slice(0, 15);
    const workRows = priorityWorks
      .map(
        (w) =>
          `<tr><td class="mono">${escHtml(w.id.slice(0, 16))}</td><td>${escHtml(w.title)}</td><td><strong>${escHtml(w.rawState ?? w.state)}</strong></td><td>${escHtml(w.priority)}</td><td>${escHtml(w.ownerActorId)}</td></tr>`
      )
      .join('');
    return (
      buildHtmlSection(
        `Phễu Vòng đời Công việc (${snapshot.works.length} việc tải gần nhất / ${snapshot.counts.totalWorks} tổng AIOS.db)`,
        `<table><thead><tr><th>Chặng</th><th class="num">Số lượng</th></tr></thead><tbody>${funnelRows}</tbody></table>`
      ) +
      buildHtmlSection(
        `Top Công việc Cần chú ý (Bị chặn / Tạm dừng / Đang chạy — ${priorityWorks.length} mục)`,
        `<table><thead><tr><th>Work ID</th><th>Tiêu đề</th><th>Trạng thái</th><th>Ưu tiên</th><th>Phụ trách</th></tr></thead><tbody>${workRows || '<tr><td colspan="5">Không có công việc nào đang bị chặn hoặc tạm giữ.</td></tr>'}</tbody></table>`
      )
    );
  };

  const renderSessionsSection = () => {
    const ordered = sortSessionsOnlineFirst(snapshot.sessions).slice(0, 25);
    const rows = ordered
      .map(
        (s) =>
          `<tr><td class="mono">${escHtml(s.id)}</td><td><strong>${escHtml(s.actorId)}</strong></td><td>${escHtml(s.platform)}</td><td>${escHtml(s.status)}</td><td class="mono">${escHtml(s.workId ?? 'IDLE')}</td></tr>`
      )
      .join('');
    return buildHtmlSection(
      `Đội Tác nhân AI (${health.onlineSessions} online / ${health.totalSessions} phiên gần nhất)`,
      `<table><thead><tr><th>Phiên</th><th>Actor</th><th>Nền tảng</th><th>Trạng thái</th><th>Work đang gắn</th></tr></thead><tbody>${rows || '<tr><td colspan="5">Chưa có phiên AI.</td></tr>'}</tbody></table>`
    );
  };

  const renderVerificationsSection = () => {
    const rows = snapshot.verifications
      .slice(0, 30)
      .map(
        (v) =>
          `<tr><td class="mono">${escHtml(v.id)}</td><td class="mono">${escHtml(v.workId.slice(0, 16))}</td><td>${escHtml(v.builderActor)} vs ${escHtml(v.verifierActor)}</td><td><strong>${escHtml(v.verdict)}</strong></td><td class="mono">${escHtml(shortHash(v.artifactSha256, 12))}</td></tr>`
      )
      .join('');
    return buildHtmlSection(
      `Hồ sơ Kiểm định Độc lập GP-07 (${snapshot.verifications.length} biên lai)`,
      `<table><thead><tr><th>Mã VRF</th><th>Work ID</th><th>Builder vs Verifier</th><th>Phán quyết</th><th>SHA-256</th></tr></thead><tbody>${rows || '<tr><td colspan="5">Chưa có biên lai GP-07 trong snapshot.</td></tr>'}</tbody></table>`
    );
  };

  const renderWorkflowsSection = () => {
    const wfRows = snapshot.workflows
      .slice(0, 40)
      .map(
        (ow) =>
          `<tr><td class="mono">${escHtml(ow.workflowId)}</td><td><strong>${escHtml(ow.name)}</strong></td><td>${escHtml(ow.macroCycle)}</td><td>${escHtml(ow.priority)}</td><td>${escHtml(ow.workflowState)}</td></tr>`
      )
      .join('');
    let html = buildHtmlSection(
      `Danh mục Quy trình Sống (${snapshot.workflows.length} quy trình)`,
      `<table><thead><tr><th>Mã</th><th>Tên quy trình</th><th>Chu kỳ</th><th>Ưu tiên</th><th>Trạng thái</th></tr></thead><tbody>${wfRows || '<tr><td colspan="5">Chưa có quy trình.</td></tr>'}</tbody></table>`
    );
    if (automation?.routes && automation.routes.length > 0) {
      const routeRows = automation.routes
        .map(
          (r) =>
            `<tr><td class="mono">${escHtml(r.route_code)}</td><td>${escHtml(r.name_vi)}</td><td>${escHtml(r.owner_block)}</td><td>${escHtml(r.trigger_code)}</td><td>${escHtml(r.lifecycle_state)}</td></tr>`
        )
        .join('');
      html += buildHtmlSection(
        `Tuyến Tự động hóa Automation Router (${health.activeRoutes}/${health.totalRoutes} ACTIVE)`,
        `<table><thead><tr><th>Mã tuyến</th><th>Tên</th><th>Khối sở hữu</th><th>Kích hoạt</th><th>Trạng thái</th></tr></thead><tbody>${routeRows}</tbody></table>`
      );
    }
    return html;
  };

  if (mode === 'ARCHITECTURE') {
    sections.push(renderBlocksSection());
    if (includeSys) sections.push(renderGapsSection());
  } else if (mode === 'OPERATIONAL') {
    if (includeSys) sections.push(renderServicesAndAutomationSection());
    sections.push(renderGapsSection());
  } else if (mode === 'PERFORMANCE') {
    const ownerRows = funnel.byOwner
      .slice(0, 15)
      .map(
        (o) =>
          `<tr><td><strong>${escHtml(o.owner)}</strong></td><td class="num">${o.total}</td><td class="num">${o.active}</td><td class="num">${o.blockedHold}</td></tr>`
      )
      .join('');
    sections.push(
      buildHtmlSection(
        'Phân bổ Khối lượng & Điểm nghẽn theo Tác nhân AI',
        `<table><thead><tr><th>Tác nhân</th><th class="num">Tổng việc</th><th class="num">Đang chạy</th><th class="num">Blocked / Hold</th></tr></thead><tbody>${ownerRows || '<tr><td colspan="4">Chưa có dữ liệu.</td></tr>'}</tbody></table>`
      )
    );
    sections.push(renderWorkFunnelSection());
  } else if (mode === 'WORK_AI') {
    if (includeAi) sections.push(renderSessionsSection());
    sections.push(renderWorkFunnelSection());
  } else if (mode === 'QUALITY_EVIDENCE') {
    sections.push(renderVerificationsSection());
  } else if (mode === 'EVOLUTION') {
    if (includePrj || includeSys) sections.push(renderWorkflowsSection());
  } else {
    // EXECUTIVE_BRIEF
    sections.push(
      buildHtmlSection(
        'Hành động Ưu tiên Tiếp theo (One Next Action)',
        `<div class="callout">${escHtml(health.nextActionVi)}</div>`
      )
    );
    if (includeSys) sections.push(renderGapsSection());
    sections.push(renderWorkFunnelSection());
    if (includeSys) sections.push(renderServicesAndAutomationSection());
    if (includeSys) sections.push(renderBlocksSection());
    if (includeAi && !includeSys) sections.push(renderSessionsSection());
    if (includePrj && !includeSys) sections.push(renderWorkflowsSection());
  }

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>RON-SHO System Control Center · ${escHtml(mode)} (${escHtml(scope)})</title>
<style>
  body { font-family: "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, system-ui, sans-serif; color: ${text}; background: ${bg}; margin: 0; padding: 28px; line-height: 1.5; }
  .wrap { max-width: 1120px; margin: 0 auto; }
  .head { border-bottom: 2px solid ${accent}; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
  .badge { display: inline-block; padding: 3px 9px; border-radius: 5px; font-size: 11px; font-weight: 700; background: ${accent}; color: #FFFFFF; letter-spacing: 0.05em; }
  h1 { font-size: 24px; margin: 8px 0 4px; }
  .meta { font-family: "JetBrains Mono", Consolas, monospace; font-size: 12px; color: ${muted}; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 18px 0; }
  .card { background: ${cardBg}; border: 1px solid ${border}; border-radius: 10px; padding: 14px; }
  .card .k { font-size: 11px; color: ${muted}; text-transform: uppercase; letter-spacing: 0.04em; }
  .card .kpi { font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 4px; }
  .card .sub { font-size: 11.5px; color: ${muted}; margin-top: 4px; }
  .sec { background: ${cardBg}; border: 1px solid ${border}; border-radius: 10px; padding: 16px; margin-bottom: 16px; }
  .sec h2 { font-size: 15.5px; margin: 0 0 12px; border-bottom: 1px solid ${border}; padding-bottom: 6px; }
  .callout { padding: 12px 14px; border-left: 3px solid ${accent}; background: ${thBg}; border-radius: 6px; font-size: 13.5px; font-weight: 500; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th, td { border-bottom: 1px solid ${border}; padding: 8px 10px; text-align: left; vertical-align: top; }
  th { background: ${thBg}; font-size: 11px; text-transform: uppercase; color: ${muted}; }
  .num { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
  .mono { font-family: "JetBrains Mono", Consolas, monospace; font-size: 11.5px; }
  .foot { margin-top: 20px; font-size: 12px; color: ${muted}; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
  @media print { body { background: #FFFFFF; color: #111114; padding: 16px; } .card, .sec { background: #FFFFFF; border-color: #D4D4CE; break-inside: avoid; } }
</style>
</head>
<body>
<div class="wrap">
  <div class="head">
    <div>
      <span class="badge">RON-SHO SYSTEM CONTROL CENTER · ${escHtml(scope)} · ${escHtml(mode)}</span>
      <h1>RON-SHO System Control Center · ${escHtml(mode)}</h1>
      <div class="meta">Phạm vi: ${escHtml(scopeLabelVi(scope))}</div>
    </div>
    <div class="meta" style="text-align:right;">
      <div>Mode: ${escHtml(snapshot.meta.dataMode)} · ${escHtml(snapshot.meta.freshness)}</div>
      <div>Capture: ${escHtml(formatVietnamTime(snapshot.meta.captureAt))}</div>
      <div>Git HEAD: ${escHtml(snapshot.meta.gitHead)} · E2E: ${escHtml(health.coverageLabel)}</div>
    </div>
  </div>
  <div class="grid">
    <div class="card"><div class="k">Tổng Work (AIOS.db)</div><div class="kpi">${workMatrix.totalWorks}</div><div class="sub">Đã nghiệm thu: ${snapshot.counts.accepted} · Hàng đợi GP-07: ${snapshot.counts.openVerifierQueue}</div></div>
    <div class="card"><div class="k">Chờ anh Ron (T4)</div><div class="kpi" style="color:${snapshot.counts.needsRon > 0 ? warnColor : okColor};">${snapshot.counts.needsRon}</div><div class="sub">${snapshot.decisions.length} hồ sơ quyết định mở</div></div>
    <div class="card"><div class="k">Sức khỏe Hệ thống</div><div class="kpi" style="color:${statusToneColor};">${escHtml(health.statusLabelVi)}</div><div class="sub">${health.onlineServices}/${health.totalServices} dịch vụ · ${health.onlineSessions} AI online</div></div>
    <div class="card"><div class="k">10 Khối lõi & Kiểm định</div><div class="kpi">${health.matchedBlocks}/${health.totalBlocks}</div><div class="sub">${health.totalBlockPyFiles} tệp .py · ${health.verifiedReceipts} biên lai GP-07</div></div>
  </div>
  ${sections.filter(Boolean).join('\n  ')}
  <div class="foot">
    <span>Nguồn dữ liệu thống nhất có provenance (${escHtml(snapshot.meta.authorityStatus)}). Quyền nghiệm thu cuối cùng thuộc về anh Ron.</span>
    <span class="mono">Baseline: ${escHtml(snapshot.meta.baseline)} · v${escHtml(snapshot.meta.version)}</span>
  </div>
</div>
</body>
</html>`;
}

export function buildReportMarkdown(
  snapshot: ControlCenterSnapshot,
  mode: ReportMode,
  options?: ReportExportOptions
): string {
  const scope = options?.scope ?? 'ALL';
  const automation = options?.automation ?? null;
  const health = computeReportHealthSummary(snapshot, automation);
  const funnel = computeWorkFunnel(snapshot);

  const lines: string[] = [
    `# RON-SHO Control Center — Báo cáo ${mode}`,
    '',
    `> **Phạm vi:** ${scopeLabelVi(scope)} (${scope})  `,
    `> **Nguồn:** ${snapshot.meta.dataMode} · ${snapshot.meta.freshness} · **Thời điểm:** ${formatVietnamTime(snapshot.meta.captureAt)}  `,
    `> **Git HEAD:** ${snapshot.meta.gitHead} · **Baseline:** ${snapshot.meta.baseline} (v${snapshot.meta.version})`,
    '',
    '## 1. Chỉ số Tổng quan Sống',
    '',
    '| Chỉ số | Giá trị thực | Ghi chú |',
    '| :--- | :---: | :--- |',
    `| Sức khỏe hệ thống | **${health.statusLabelVi}** | ${health.onlineServices}/${health.totalServices} dịch vụ online · ${health.winTasksError} lịch Windows lỗi |`,
    `| Tổng công việc (AIOS.db) | **${snapshot.counts.totalWorks}** | Đã nghiệm thu: ${snapshot.counts.accepted} · Đang chạy: ${funnel.inProcess} |`,
    `| Chờ anh Ron (Cổng T4) | **${snapshot.counts.needsRon}** | Hàng đợi kiểm định GP-07: ${snapshot.counts.openVerifierQueue} |`,
    `| 10 Khối lõi | **${health.matchedBlocks}/${health.totalBlocks}** | ${health.totalBlockPyFiles} tệp Python · ${health.driftedBlocks} lệch hợp đồng |`,
    `| Đội AI hoạt động | **${health.onlineSessions}/${health.totalSessions}** | Phiên đang ACTIVE / tổng phiên gần nhất |`,
    '',
    `> **Hành động ưu tiên tiếp theo:** ${health.nextActionVi}`,
    '',
  ];

  if (mode === 'ARCHITECTURE' || (mode === 'EXECUTIVE_BRIEF' && (scope === 'ALL' || scope === 'SYS'))) {
    lines.push('## 2. Kiểm toán 10 Khối lõi', '', '| Khối | Tên | Đối chiếu | Tệp .py | Hợp đồng | SHA-256 |', '| :--- | :--- | :--- | :---: | :---: | :--- |');
    for (const b of snapshot.blocks) {
      lines.push(`| ${b.id} | ${b.name} | ${b.comparison} | ${b.pythonFiles} | ${b.boxContractPresent ? 'OK' : 'MISSING'} | ${shortHash(b.sha256, 16)} |`);
    }
    lines.push('');
  }

  if (mode === 'OPERATIONAL' || (mode === 'EXECUTIVE_BRIEF' && (scope === 'ALL' || scope === 'SYS'))) {
    lines.push('## 3. Dịch vụ & Tự động hóa', '', '| Dịch vụ | Cổng | Trạng thái | Vai trò |', '| :--- | :---: | :---: | :--- |');
    for (const s of snapshot.services) {
      lines.push(`| ${s.name} | :${s.port} | ${s.semanticStatus} | ${s.role} |`);
    }
    if (automation?.windows_tasks?.length) {
      lines.push('', '### Lịch Windows Scheduler', '', '| Tác vụ | Trạng thái | Mã thoát | Lần chạy gần nhất |', '| :--- | :---: | :---: | :--- |');
      for (const t of automation.windows_tasks) {
        lines.push(`| ${t.TaskName} | ${t.State} | ${t.LastResult} | ${t.LastRun} |`);
      }
    }
    lines.push('');
  }

  if (mode === 'WORK_AI' || mode === 'PERFORMANCE' || mode === 'EXECUTIVE_BRIEF') {
    const focus = [...funnel.blockedOrHoldWorks, ...funnel.activeWorks].slice(0, 15);
    lines.push('## 4. Công việc Trọng tâm (Bị chặn / Tạm dừng / Đang chạy)', '', '| Work ID | Tiêu đề | Trạng thái | Ưu tiên | Phụ trách |', '| :--- | :--- | :---: | :---: | :--- |');
    for (const w of focus) {
      lines.push(`| ${w.id.slice(0, 16)} | ${w.title.replace(/\|/g, '/')} | ${w.rawState ?? w.state} | ${w.priority} | ${w.ownerActorId} |`);
    }
    lines.push('');
  }

  if (mode === 'QUALITY_EVIDENCE') {
    lines.push('## 5. Hồ sơ Kiểm định Độc lập GP-07', '', '| Mã VRF | Work ID | Builder vs Verifier | Phán quyết | SHA-256 |', '| :--- | :--- | :--- | :---: | :--- |');
    for (const v of snapshot.verifications.slice(0, 30)) {
      lines.push(`| ${v.id} | ${v.workId.slice(0, 16)} | ${v.builderActor} vs ${v.verifierActor} | ${v.verdict} | ${shortHash(v.artifactSha256, 12)} |`);
    }
    lines.push('');
  }

  if (mode === 'EVOLUTION') {
    lines.push('## 6. Danh mục Quy trình Sống', '', '| Mã | Tên quy trình | Chu kỳ | Ưu tiên | Trạng thái |', '| :--- | :--- | :--- | :---: | :---: |');
    for (const ow of snapshot.workflows.slice(0, 40)) {
      lines.push(`| ${ow.workflowId} | ${ow.name.replace(/\|/g, '/')} | ${ow.macroCycle} | ${ow.priority} | ${ow.workflowState} |`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

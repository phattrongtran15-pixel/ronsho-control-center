import {
  extractTarget,
  fmtTime,
  resolvePlatform,
  shortId,
  type TraceRecord,
} from './LiveTraceDetailDrawer';
import {
  buildExecutiveVerdict,
  detectProductScope,
  extractRealProductPathsFromCommand,
  humanizeOperationStep,
  isTempScriptPath,
  parseCompactJobTitle,
  summarizeIncidentVi,
  translateWorkLifecycle,
  type CompactJobTitle,
  type DiagnosedIncident,
  type ExecutiveVerdict,
  type HumanizedStep,
  type TranslatedWorkLifecycle,
} from './workloadExecutiveMapper';

export type WorkloadReviewMode = 'WORK_SPLIT' | 'WORK_GANTT' | 'LAYERS_3';

export interface WorkLookupMeta {
  title?: string;
  status?: string;
  owner?: string;
}

export interface WorkShiftItem {
  chatId: string;
  platform: string;
  env: string;
  calls: number;
  okCount: number;
  runCount: number;
  errCount: number;
  blkCount: number;
  firstTs: number;
  latestTs: number;
  firstAt: string;
  latestAt: string;
  totalMs: number;
}

export interface CompressedWorkStep {
  stepNum: number;
  tool: string;
  act: string;
  platform: string;
  chatId: string;
  target: string;
  status: string;
  isOk: boolean;
  isRun: boolean;
  isErr: boolean;
  isBlk: boolean;
  count: number;
  totalMs: number;
  startedAt: string;
  errorSnippet: string;
  human: HumanizedStep;
}

export interface WorkBundle {
  workId: string;
  isUnbound: boolean;
  title: string;
  compactTitle: CompactJobTitle;
  workStatus: string;
  lifecycle: TranslatedWorkLifecycle;
  verdict: ExecutiveVerdict;
  hasGp07Pass: boolean;
  gp07Id?: string;
  gp07Verifier?: string;
  acceptanceId?: string;
  acceptedBy?: string;
  platforms: string[];
  shifts: WorkShiftItem[];
  records: TraceRecord[];
  compressed: CompressedWorkStep[];
  totalCalls: number;
  okCount: number;
  runCount: number;
  errCount: number;
  blkCount: number;
  reworkCount: number;
  yieldPct: number;
  wastePct: number;
  totalMs: number;
  firstTs: number;
  latestTs: number;
  firstAt: string;
  latestAt: string;
  productFiles: Array<{ path: string; edits: number; lastOk: boolean; scope: string | null }>;
  tempScriptsCount: number;
  mixedScopes: string[];
  testCommands: Array<{
    tool: string;
    labelVi: string;
    target: string;
    status: 'PASS' | 'RUN' | 'ERR';
    ms: number;
    at: string;
  }>;
  readTargetsCount: number;
  incidents: DiagnosedIncident[];
  unresolvedIncidentsCount: number;
  resolvedIncidentsCount: number;
}

const UNBOUND_KEY = '__UNBOUND_WORK__';

export function getChatKey(it: TraceRecord): string {
  return String(it.id_ai || it.session_id || it.platform_chat_id || 'UNBOUND');
}

export function fmtDur(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)}s`;
  const m = Math.floor(s / 60);
  return `${m}p${Math.round(s % 60)}s`;
}

function isGenericChatTitle(t: string): boolean {
  const low = t.trim().toLowerCase();
  return !low || low === 'quản lý công việc' || low === 'google gemini' || low === 'new chat' || low === 'unbound';
}

export function aggregateWorkBundles(
  items: TraceRecord[],
  workLookup: Map<string, WorkLookupMeta>
): { bundles: WorkBundle[]; globalTimeSpan: { minTs: number; maxTs: number; spanMs: number } } {
  const groups = new Map<string, TraceRecord[]>();
  let minTs = Number.MAX_SAFE_INTEGER;
  let maxTs = 0;

  for (const it of items) {
    const wid = String(it.work_id || '').trim() || UNBOUND_KEY;
    const arr = groups.get(wid) ?? [];
    arr.push(it);
    groups.set(wid, arr);

    const ts = Date.parse(it.started_at || '') || 0;
    if (ts > 0) {
      if (ts < minTs) minTs = ts;
      if (ts > maxTs) maxTs = ts;
    }
  }

  const list: WorkBundle[] = [];

  for (const [wid, rawList] of groups.entries()) {
    const isUnbound = wid === UNBOUND_KEY;
    const chrono = [...rawList].sort(
      (a, b) => (Date.parse(a.started_at || '') || 0) - (Date.parse(b.started_at || '') || 0)
    );
    const first = chrono[0];
    const latest = chrono[chrono.length - 1];
    const lookup = !isUnbound ? workLookup.get(wid) : undefined;

    const metaRow = [...chrono].reverse().find((r) => r.work_meta?.goal || r.work_meta?.raw_title);
    const nonGenericChat = [...chrono]
      .reverse()
      .map((r) => String(r.chat_name || r.platform_chat_title || '').trim())
      .find((t) => !isGenericChatTitle(t));

    const resolvedTitle = isUnbound
      ? 'Chưa gắn Job (Ngoài luồng)'
      : lookup?.title ||
        metaRow?.work_meta?.goal ||
        metaRow?.work_meta?.raw_title ||
        nonGenericChat ||
        `Job ${shortId(wid, 14)}`;

    const compactTitle = parseCompactJobTitle(resolvedTitle);
    const workStatus = String(
      lookup?.status || metaRow?.work_meta?.status || (isUnbound ? 'UNBOUND' : 'IN_PROCESS')
    ).toUpperCase();

    const platformSet = new Set<string>();
    const shiftMap = new Map<string, WorkShiftItem>();
    const productFileMap = new Map<string, { path: string; edits: number; lastOk: boolean; scope: string | null }>();
    const scopeSet = new Set<string>();
    const tempScriptSet = new Set<string>();
    const testCommands: WorkBundle['testCommands'] = [];
    const readTargets = new Set<string>();

    let okCount = 0;
    let runCount = 0;
    let errCount = 0;
    let blkCount = 0;
    let reworkCount = 0;
    let totalMs = 0;
    let lastCleanBuildOrCommitIdx = -1;
    let lastErrorIdx = -1;

    const rawIncidents: Array<{
      stepNum: number;
      bucket: 'INFRA_GATE' | 'SKILL_CONTEXT' | 'AI_REWORK';
      summaryVi: string;
      tool: string;
      rawIdx: number;
    }> = [];

    const compressed: CompressedWorkStep[] = [];
    let prevSig = '';

    chrono.forEach((it, idx) => {
      const plat = resolvePlatform(it);
      platformSet.add(plat);
      const cid = getChatKey(it);
      const env = String(it.env || 'CLI').toUpperCase();
      const ts = Date.parse(it.started_at || '') || 0;
      const ms = it.duration_ms != null && Number.isFinite(Number(it.duration_ms)) ? Number(it.duration_ms) : 0;
      totalMs += ms;

      const st = String(it.status || 'OK').toUpperCase();
      const isRun = st === 'RUNNING';
      const isOk = st === 'SUCCESS' || st === 'OK';
      const isBlk = st === 'BLOCKED' || st.includes('DENY');
      const isErr = !isOk && !isRun && !isBlk;

      if (isOk) okCount += 1;
      else if (isRun) runCount += 1;
      else if (isBlk) blkCount += 1;
      else errCount += 1;

      const act = String(it.action_type || 'OPS').toUpperCase();
      const tool = String(it.tool_name || act);
      const target = extractTarget(it);
      const errMsg = String(it.error_message || '');
      const human = humanizeOperationStep(tool, act, target);

      if (isOk && (human.category === 'VERIFY' || human.category === 'COMMIT')) {
        lastCleanBuildOrCommitIdx = idx;
      }
      if (isErr || isBlk) lastErrorIdx = idx;

      const skey = `${plat}::${cid}`;
      const curShift = shiftMap.get(skey);
      if (!curShift) {
        shiftMap.set(skey, {
          chatId: cid,
          platform: plat,
          env,
          calls: 1,
          okCount: isOk ? 1 : 0,
          runCount: isRun ? 1 : 0,
          errCount: isErr ? 1 : 0,
          blkCount: isBlk ? 1 : 0,
          firstTs: ts,
          latestTs: ts,
          firstAt: it.started_at || '',
          latestAt: it.started_at || '',
          totalMs: ms,
        });
      } else {
        curShift.calls += 1;
        if (isOk) curShift.okCount += 1;
        else if (isRun) curShift.runCount += 1;
        else if (isBlk) curShift.blkCount += 1;
        else curShift.errCount += 1;
        curShift.totalMs += ms;
        if (ts > 0 && (curShift.firstTs === 0 || ts < curShift.firstTs)) {
          curShift.firstTs = ts;
          curShift.firstAt = it.started_at || '';
        }
        if (ts >= curShift.latestTs) {
          curShift.latestTs = ts;
          curShift.latestAt = it.started_at || '';
        }
      }

      const sig = `${tool}::${target}`;
      if (sig === prevSig && (isErr || isBlk)) reworkCount += 1;
      prevSig = sig;

      if (isErr || isBlk) {
        const lowErr = `${st} ${errMsg}`.toLowerCase();
        let bucket: 'INFRA_GATE' | 'SKILL_CONTEXT' | 'AI_REWORK' = 'AI_REWORK';
        if (
          isBlk ||
          lowErr.includes('lease') ||
          lowErr.includes('policy') ||
          lowErr.includes('401') ||
          lowErr.includes('403') ||
          lowErr.includes('502') ||
          lowErr.includes('timeout')
        ) {
          bucket = 'INFRA_GATE';
        } else if (
          lowErr.includes('not_found') ||
          lowErr.includes('not found') ||
          lowErr.includes('no such file') ||
          lowErr.includes('missing')
        ) {
          bucket = 'SKILL_CONTEXT';
        }
        rawIncidents.push({
          stepNum: idx + 1,
          bucket,
          summaryVi: summarizeIncidentVi(bucket, tool, st, errMsg),
          tool,
          rawIdx: idx,
        });
      }

      const addProductPath = (p: string, okFlag: boolean) => {
        const clean = p.replace(/\\/g, '/').trim();
        if (!clean) return;
        if (isTempScriptPath(clean)) {
          tempScriptSet.add(clean);
          return;
        }
        const sc = detectProductScope(clean);
        if (sc) scopeSet.add(sc);
        const curF = productFileMap.get(clean);
        if (!curF) productFileMap.set(clean, { path: clean, edits: 1, lastOk: okFlag, scope: sc });
        else {
          curF.edits += 1;
          curF.lastOk = okFlag;
        }
      };

      const isWriteTool =
        act === 'CODE' || act === 'DOC' || tool === 'write_file' || tool === 'edit_block' || tool === 'move_file';
      if (isWriteTool && target) {
        addProductPath(target, isOk || isRun);
      } else if (tool === 'execute_command' && (human.category === 'COMMIT' || target.toLowerCase().includes('git add'))) {
        extractRealProductPathsFromCommand(target).forEach((rp) => addProductPath(rp, isOk || isRun));
      }

      if (
        human.category === 'VERIFY' ||
        human.category === 'COMMIT' ||
        act === 'TEST' ||
        act === 'VERIFY' ||
        tool === 'run_one_click_verify_all'
      ) {
        testCommands.push({
          tool,
          labelVi: human.actionVi,
          target: human.subjectVi || target || tool,
          status: isRun ? 'RUN' : isOk ? 'PASS' : 'ERR',
          ms,
          at: it.started_at || '',
        });
      } else if ((act === 'READ' || tool === 'read_file' || tool === 'multi_read') && target) {
        readTargets.add(target);
      }

      const lastStep = compressed[compressed.length - 1];
      if (
        lastStep &&
        lastStep.tool === tool &&
        lastStep.chatId === cid &&
        lastStep.target === target &&
        lastStep.status === st
      ) {
        lastStep.count += 1;
        lastStep.totalMs += ms;
        if (errMsg && !lastStep.errorSnippet) lastStep.errorSnippet = errMsg.slice(0, 120);
      } else {
        compressed.push({
          stepNum: idx + 1,
          tool,
          act,
          platform: plat,
          chatId: cid,
          target,
          status: st,
          isOk,
          isRun,
          isErr,
          isBlk,
          count: 1,
          totalMs: ms,
          startedAt: it.started_at || '',
          errorSnippet: errMsg.slice(0, 120),
          human,
        });
      }
    });

    const incidents: DiagnosedIncident[] = rawIncidents.map((inc) => ({
      stepNum: inc.stepNum,
      bucket: inc.bucket,
      summaryVi: inc.summaryVi,
      resolvedLater: chrono.slice(inc.rawIdx + 1).some((r) => {
        const s = String(r.status || '').toUpperCase();
        return s === 'SUCCESS' || s === 'OK';
      }),
      tool: inc.tool,
    }));

    const unresolvedIncidentsCount = incidents.filter((i) => !i.resolvedLater).length;
    const resolvedIncidentsCount = incidents.filter((i) => i.resolvedLater).length;
    const completedCalls = Math.max(0, chrono.length - runCount);
    const yieldPct = completedCalls > 0 ? Math.round((okCount / completedCalls) * 100) : 100;
    const wastePct = chrono.length > 0 ? Math.min(100, Math.round(((errCount + blkCount) / chrono.length) * 100)) : 0;
    const hasCleanDeliveryFinish = lastCleanBuildOrCommitIdx >= 0 && lastCleanBuildOrCommitIdx > lastErrorIdx;
    const hasGp07Pass = Boolean(metaRow?.work_meta?.has_gp07_pass);
    const lifecycle = translateWorkLifecycle(workStatus, isUnbound, hasGp07Pass, hasCleanDeliveryFinish, runCount > 0);
    const productFiles = Array.from(productFileMap.values());
    const mixedScopes = Array.from(scopeSet);
    const verdict = buildExecutiveVerdict({
      isUnbound,
      lifecycle,
      productFilesCount: productFiles.length,
      unresolvedIncidents: unresolvedIncidentsCount,
      resolvedIncidents: resolvedIncidentsCount,
      hasRunning: runCount > 0,
      mixedScopes,
    });

    list.push({
      workId: wid,
      isUnbound,
      title: resolvedTitle,
      compactTitle,
      workStatus,
      lifecycle,
      verdict,
      hasGp07Pass,
      gp07Id: metaRow?.work_meta?.gp07_id,
      gp07Verifier: metaRow?.work_meta?.gp07_verifier,
      acceptanceId: metaRow?.work_meta?.acceptance_id,
      acceptedBy: metaRow?.work_meta?.accepted_by,
      platforms: Array.from(platformSet),
      shifts: Array.from(shiftMap.values()).sort((a, b) => a.firstTs - b.firstTs),
      records: chrono,
      compressed,
      totalCalls: chrono.length,
      okCount,
      runCount,
      errCount,
      blkCount,
      reworkCount,
      yieldPct,
      wastePct,
      totalMs,
      firstTs: Date.parse(first.started_at || '') || 0,
      latestTs: Date.parse(latest.started_at || '') || 0,
      firstAt: first.started_at || '',
      latestAt: latest.started_at || '',
      productFiles,
      tempScriptsCount: tempScriptSet.size,
      mixedScopes,
      testCommands,
      readTargetsCount: readTargets.size,
      incidents,
      unresolvedIncidentsCount,
      resolvedIncidentsCount,
    });
  }

  list.sort((a, b) => {
    if (a.isUnbound !== b.isUnbound) return a.isUnbound ? 1 : -1;
    return b.latestTs - a.latestTs || b.totalCalls - a.totalCalls;
  });

  const safeMin = minTs === Number.MAX_SAFE_INTEGER ? Date.now() - 3600_000 : minTs;
  const safeMax = maxTs <= safeMin ? safeMin + 60_000 : maxTs;
  return {
    bundles: list,
    globalTimeSpan: { minTs: safeMin, maxTs: safeMax, spanMs: Math.max(60_000, safeMax - safeMin) },
  };
}

export function exportWorkBlueprintMd(b: WorkBundle, onFlash: (msg: string) => void): void {
  const lines: string[] = [
    `# Báo cáo Job — ${b.compactTitle.shortTitle}`,
    `- **Work ID:** ${b.isUnbound ? 'UNBOUND' : b.workId}`,
    `- **Mô tả đầy đủ:** ${b.title}`,
    `- **Trạng thái:** ${b.lifecycle.labelVi}`,
    `- **Nhân sự AI:** ${b.platforms.join(', ')} (${b.shifts.length} ca)`,
    `- **Thời gian:** ${fmtTime(b.firstAt)} → ${fmtTime(b.latestAt)} (${fmtDur(b.totalMs)})`,
    `- **Hiệu suất:** ${b.totalCalls} bước · Sạch ${b.yieldPct}% · ${b.errCount + b.blkCount} lỗi (${b.resolvedIncidentsCount} đã qua, ${b.unresolvedIncidentsCount} tồn)`,
    '',
    '## 1. Tiến trình',
    ...b.compressed
      .filter((s) => !s.human.isTempScript || s.isErr || s.isBlk)
      .map(
        (st, idx) =>
          `${idx + 1}. **${st.human.actionVi}**${st.count > 1 ? ` (×${st.count})` : ''} — ${st.human.subjectVi} · \`${st.isOk ? 'ĐẠT' : st.isRun ? 'CHẠY' : 'LỖI'}\` (${fmtDur(st.totalMs)})`
      ),
    '',
    '## 2. Đầu ra',
    ...(b.productFiles.length
      ? b.productFiles.map((f) => `- \`${f.path}\` (×${f.edits} · ${f.lastOk ? 'ĐẠT' : 'LỖI'})`)
      : ['- (Không có tệp tạo/sửa trực tiếp)']),
    '',
    '## 3. Sự cố',
    ...(b.incidents.length
      ? b.incidents.map((inc) => `- **#${inc.stepNum} (${inc.resolvedLater ? 'Đã qua' : 'Tồn đọng'}):** ${inc.summaryVi}`)
      : ['- Không phát sinh sự cố.']),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `job_report_${(b.isUnbound ? 'unbound' : b.workId).replace(/[^a-zA-Z0-9_-]/g, '_')}.md`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  onFlash(`Đã xuất Báo cáo .MD cho ${b.isUnbound ? 'Chưa gắn Job' : shortId(b.workId, 14)}`);
}

export function exportWorkJson(b: WorkBundle, onFlash: (msg: string) => void): void {
  const payload = {
    schema: 'RON_WORK_WORKLOAD_REPORT_V2',
    exported_at_utc: new Date().toISOString(),
    work_id: b.isUnbound ? null : b.workId,
    short_title: b.compactTitle.shortTitle,
    full_title: b.title,
    status_vi: b.lifecycle.labelVi,
    platforms: b.platforms,
    shifts: b.shifts,
    metrics: {
      total_calls: b.totalCalls,
      ok: b.okCount,
      running: b.runCount,
      error: b.errCount,
      blocked: b.blkCount,
      yield_pct: b.yieldPct,
      waste_pct: b.wastePct,
      total_ms: Math.round(b.totalMs),
    },
    deliverables: {
      product_files: b.productFiles,
      temp_scripts_filtered: b.tempScriptsCount,
      mixed_scopes: b.mixedScopes,
      test_commands: b.testCommands,
    },
    incidents: b.incidents,
    sequence: b.compressed,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `job_report_${(b.isUnbound ? 'unbound' : b.workId).replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  onFlash(`Đã xuất JSON cho ${b.isUnbound ? 'Chưa gắn Job' : shortId(b.workId, 14)}`);
}

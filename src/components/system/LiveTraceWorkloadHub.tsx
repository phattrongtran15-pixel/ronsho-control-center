import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarRange,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  FileCode2,
  FileJson,
  FolderKanban,
  GitCommitHorizontal,
  Layers,
  ShieldAlert,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react';
import {
  extractTarget,
  fmtTime,
  resolvePlatform,
  shortId,
  type TraceRecord,
} from './LiveTraceDetailDrawer';
import { LiveTraceWorkforceLayer } from './LiveTraceWorkforceLayer';
import { LiveTraceChatProjectLayer } from './LiveTraceChatProjectLayer';
import { LiveTraceProcessAnatomyLayer } from './LiveTraceProcessAnatomyLayer';

export type WorkloadReviewMode = 'WORK_SPLIT' | 'WORK_GANTT' | 'LAYERS_3';

interface WorkLookupMeta {
  title?: string;
  status?: string;
  owner?: string;
}

interface LiveTraceWorkloadHubProps {
  items: TraceRecord[];
  workLookup: Map<string, WorkLookupMeta>;
  selectedPlatform: string;
  selectedWorkId: string;
  selectedChatId: string;
  onSelectPlatform: (platform: string) => void;
  onSelectWork: (workId: string) => void;
  onSelectChat: (chatId: string) => void;
  onOpenFeedForWork: (workId: string) => void;
  onOpenFeedForPlatform: (platform: string) => void;
  onOpenFeedForChat: (platform: string, chatId: string) => void;
  onInspectWork: (workId: string) => void;
  onCopy: (text: string, label: string) => void;
  onFlash: (msg: string) => void;
}

interface WorkShiftItem {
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

interface CompressedWorkStep {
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
}

interface RootCauseHint {
  bucket: 'INFRA_GATE' | 'SKILL_CONTEXT' | 'AI_REWORK';
  label: string;
  count: number;
  detail: string;
}

interface WorkBundle {
  workId: string;
  isUnbound: boolean;
  title: string;
  workStatus: string;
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
  mutatedFiles: Array<{ path: string; edits: number; lastOk: boolean }>;
  testCommands: Array<{ tool: string; target: string; status: 'PASS' | 'RUN' | 'ERR'; ms: number; at: string }>;
  readTargetsCount: number;
  rootCauses: RootCauseHint[];
  topFailedTools: Array<[string, number]>;
}

const UNBOUND_KEY = '__UNBOUND_WORK__';

function getChatKey(it: TraceRecord): string {
  return String(it.id_ai || it.session_id || it.platform_chat_id || 'UNBOUND');
}

function fmtDur(ms: number): string {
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

export const LiveTraceWorkloadHub: React.FC<LiveTraceWorkloadHubProps> = ({
  items,
  workLookup,
  selectedPlatform,
  selectedWorkId,
  selectedChatId,
  onSelectPlatform,
  onSelectWork,
  onSelectChat,
  onOpenFeedForWork,
  onOpenFeedForPlatform,
  onOpenFeedForChat,
  onInspectWork,
  onCopy,
  onFlash,
}) => {
  const [reviewMode, setReviewMode] = useState<WorkloadReviewMode>('WORK_SPLIT');
  const [activeWorkKey, setActiveWorkKey] = useState<string>('');
  const [activeShiftFilter, setActiveShiftFilter] = useState<string>('ALL');
  const [seqMode, setSeqMode] = useState<'COMPRESSED' | 'FULL'>('COMPRESSED');
  const [ganttExpanded, setGanttExpanded] = useState<Record<string, boolean>>({});

  // Aggregate traces by Work ID (true Work-Centric Control Workload)
  const { bundles, globalTimeSpan } = useMemo(() => {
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

      // Resolve real Work Goal Title (avoid generic "Quản lý công việc")
      const metaRow = [...chrono].reverse().find((r) => r.work_meta?.goal || r.work_meta?.raw_title);
      const nonGenericChat = [...chrono]
        .reverse()
        .map((r) => String(r.chat_name || r.platform_chat_title || '').trim())
        .find((t) => !isGenericChatTitle(t));

      const resolvedTitle = isUnbound
        ? 'Ngoài luồng / Chưa gắn Work ID'
        : lookup?.title ||
          metaRow?.work_meta?.goal ||
          metaRow?.work_meta?.raw_title ||
          nonGenericChat ||
          `Nhiệm vụ ${shortId(wid, 14)}`;

      const workStatus = String(
        lookup?.status || metaRow?.work_meta?.status || (isUnbound ? 'UNBOUND' : 'IN_PROCESS')
      ).toUpperCase();

      const platformSet = new Set<string>();
      const shiftMap = new Map<string, WorkShiftItem>();
      const mutatedFiles = new Map<string, { path: string; edits: number; lastOk: boolean }>();
      const testCommands: Array<{ tool: string; target: string; status: 'PASS' | 'RUN' | 'ERR'; ms: number; at: string }> = [];
      const readTargets = new Set<string>();
      const toolFailCounts = new Map<string, number>();

      let okCount = 0;
      let runCount = 0;
      let errCount = 0;
      let blkCount = 0;
      let reworkCount = 0;
      let totalMs = 0;
      let infraGateHits = 0;
      let skillContextHits = 0;
      let aiReworkHits = 0;

      const compressed: CompressedWorkStep[] = [];
      let prevSig = '';

      for (const it of chrono) {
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

        // Shift grouping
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

        // Rework & root-cause classification (strictly ignore RUNNING)
        const sig = `${tool}::${target}`;
        if (sig === prevSig && (isErr || isBlk)) {
          reworkCount += 1;
          aiReworkHits += 1;
        }
        prevSig = sig;

        if (isErr || isBlk) {
          toolFailCounts.set(tool, (toolFailCounts.get(tool) || 0) + 1);
          const lowErr = `${st} ${errMsg}`.toLowerCase();
          if (
            isBlk ||
            lowErr.includes('lease') ||
            lowErr.includes('policy') ||
            lowErr.includes('401') ||
            lowErr.includes('403') ||
            lowErr.includes('502') ||
            lowErr.includes('timeout')
          ) {
            infraGateHits += 1;
          } else if (
            lowErr.includes('not_found') ||
            lowErr.includes('not found') ||
            lowErr.includes('no such file') ||
            lowErr.includes('missing')
          ) {
            skillContextHits += 1;
          } else {
            aiReworkHits += 1;
          }
        }

        // Deliverables
        const isWriteTool =
          act === 'CODE' || act === 'DOC' || tool === 'write_file' || tool === 'edit_block' || tool === 'move_file';
        if (isWriteTool && target) {
          const curF = mutatedFiles.get(target);
          if (!curF) {
            mutatedFiles.set(target, { path: target, edits: 1, lastOk: isOk || isRun });
          } else {
            curF.edits += 1;
            curF.lastOk = isOk || isRun;
          }
        } else if (act === 'TEST' || act === 'VERIFY' || tool === 'execute_command' || tool === 'run_one_click_verify_all') {
          testCommands.push({
            tool,
            target: target || tool,
            status: isRun ? 'RUN' : isOk ? 'PASS' : 'ERR',
            ms,
            at: it.started_at || '',
          });
        } else if ((act === 'READ' || tool === 'read_file' || tool === 'multi_read') && target) {
          readTargets.add(target);
        }

        // Compressed sequence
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
          if (errMsg && !lastStep.errorSnippet) lastStep.errorSnippet = errMsg.slice(0, 140);
        } else {
          compressed.push({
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
            errorSnippet: errMsg.slice(0, 140),
          });
        }
      }

      const completedCalls = Math.max(0, chrono.length - runCount);
      const yieldPct = completedCalls > 0 ? Math.round((okCount / completedCalls) * 100) : 100;
      const wasteCalls = errCount + blkCount + reworkCount;
      const wastePct = chrono.length > 0 ? Math.min(100, Math.round((wasteCalls / chrono.length) * 100)) : 0;

      const rootCauses: RootCauseHint[] = [];
      if (infraGateHits > 0) {
        rootCauses.push({
          bucket: 'INFRA_GATE',
          label: 'Hạ tầng / Luật hệ thống',
          count: infraGateHits,
          detail: 'Bị chặn bởi Policy/Lease/Proxy hoặc timeout — xử lý ở Bridge/Lease thay vì sửa prompt AI.',
        });
      }
      if (skillContextHits > 0) {
        rootCauses.push({
          bucket: 'SKILL_CONTEXT',
          label: 'Chỉ dẫn / Ngữ cảnh đầu vào',
          count: skillContextHits,
          detail: 'AI tìm sai đường dẫn hoặc đoạn mã không khớp — cần đọc nền trước hoặc cập nhật Skill.',
        });
      }
      if (aiReworkHits > 0) {
        rootCauses.push({
          bucket: 'AI_REWORK',
          label: 'Vòng lặp thao tác AI (Rework)',
          count: aiReworkHits,
          detail: 'Lệnh lỗi hoặc thử lại liên tiếp trên cùng mục tiêu — có thể chuẩn hóa lại quy trình.',
        });
      }

      const shifts = Array.from(shiftMap.values()).sort((a, b) => a.firstTs - b.firstTs);
      const firstTs = Date.parse(first.started_at || '') || 0;
      const latestTs = Date.parse(latest.started_at || '') || 0;

      list.push({
        workId: wid,
        isUnbound,
        title: resolvedTitle,
        workStatus,
        hasGp07Pass: Boolean(metaRow?.work_meta?.has_gp07_pass),
        gp07Id: metaRow?.work_meta?.gp07_id,
        gp07Verifier: metaRow?.work_meta?.gp07_verifier,
        acceptanceId: metaRow?.work_meta?.acceptance_id,
        acceptedBy: metaRow?.work_meta?.accepted_by,
        platforms: Array.from(platformSet),
        shifts,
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
        firstTs,
        latestTs,
        firstAt: first.started_at || '',
        latestAt: latest.started_at || '',
        mutatedFiles: Array.from(mutatedFiles.values()),
        testCommands,
        readTargetsCount: readTargets.size,
        rootCauses,
        topFailedTools: Array.from(toolFailCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4),
      });
    }

    // Sort: Bound Works by latest activity first, Unbound Work always at the bottom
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
  }, [items, workLookup]);

  const effectiveBundle = useMemo(() => {
    if (selectedWorkId !== 'ALL') {
      const found = bundles.find((b) => b.workId === selectedWorkId);
      if (found) return found;
    }
    if (activeWorkKey) {
      const found = bundles.find((b) => b.workId === activeWorkKey);
      if (found) return found;
    }
    return bundles[0] ?? null;
  }, [bundles, selectedWorkId, activeWorkKey]);

  const displayedCompressed = useMemo(() => {
    if (!effectiveBundle) return [];
    if (activeShiftFilter === 'ALL') return effectiveBundle.compressed;
    return effectiveBundle.compressed.filter((s) => s.chatId === activeShiftFilter);
  }, [effectiveBundle, activeShiftFilter]);

  const displayedRaw = useMemo(() => {
    if (!effectiveBundle) return [];
    if (activeShiftFilter === 'ALL') return effectiveBundle.records;
    return effectiveBundle.records.filter((r) => getChatKey(r) === activeShiftFilter);
  }, [effectiveBundle, activeShiftFilter]);

  const handleExportWorkBlueprint = (b: WorkBundle) => {
    const lines: string[] = [
      `# Báo cáo Tình tiết Công việc — ${b.title}`,
      `- **Work ID:** ${b.isUnbound ? 'UNBOUND' : b.workId}`,
      `- **Trạng thái vòng đời:** ${b.workStatus}`,
      `- **Nhân sự AI tham gia:** ${b.platforms.join(', ')} (${b.shifts.length} ca Chat)`,
      `- **Khung giờ thực thi:** ${fmtTime(b.firstAt)} → ${fmtTime(b.latestAt)} (${fmtDur(b.totalMs)})`,
      `- **Hiệu suất:** ${b.totalCalls} bước · Tỷ lệ sạch ${b.yieldPct}% · Lãng phí/Lặp ${b.wastePct}% (OK: ${b.okCount}, RUN: ${b.runCount}, ERR: ${b.errCount}, BLK: ${b.blkCount})`,
      '',
      '## 1. Các ca AI & Phiên Chat tham gia',
      ...b.shifts.map(
        (s, idx) =>
          `${idx + 1}. **[${s.platform} · ${s.chatId}]** (${s.env}) — ${s.calls} lệnh (${fmtTime(s.firstAt)} → ${fmtTime(s.latestAt)} · ${fmtDur(s.totalMs)})`
      ),
      '',
      '## 2. Mạch thao tác xuyên suốt',
      ...b.compressed.map(
        (st, idx) =>
          `${idx + 1}. **[${st.platform}/${st.chatId}] [${st.act}] ${st.tool}**${st.count > 1 ? ` ×${st.count}` : ''} — ${st.target || '(no target)'} · \`${st.status}\` (${fmtDur(st.totalMs)})`
      ),
      '',
      '## 3. Đầu ra (Deliverables)',
      ...(b.mutatedFiles.length
        ? b.mutatedFiles.map((f) => `- File: \`${f.path}\` (${f.edits} lượt sửa · ${f.lastOk ? 'OK' : 'ERR'})`)
        : ['- (Không có file bị sửa/tạo)']),
      '',
      '## 4. Chẩn đoán 3 nhóm nguyên nhân gốc',
      ...(b.rootCauses.length
        ? b.rootCauses.map((rc) => `- **${rc.label} (${rc.count}x):** ${rc.detail}`)
        : ['- Luồng thực thi sạch, không phát hiện điểm nghẽn.']),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `work_report_${(b.isUnbound ? 'unbound' : b.workId).replace(/[^a-zA-Z0-9_-]/g, '_')}.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onFlash(`Đã xuất Báo cáo Tình tiết (.MD) cho ${b.isUnbound ? 'Ngoài luồng' : shortId(b.workId, 14)}`);
  };

  const handleExportWorkJson = (b: WorkBundle) => {
    const payload = {
      schema: 'RON_WORK_WORKLOAD_REPORT_V1',
      exported_at_utc: new Date().toISOString(),
      work_id: b.isUnbound ? null : b.workId,
      title: b.title,
      work_status: b.workStatus,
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
        mutated_files: b.mutatedFiles,
        test_commands: b.testCommands,
        read_targets_count: b.readTargetsCount,
      },
      root_causes: b.rootCauses,
      sequence: b.compressed,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `work_report_${(b.isUnbound ? 'unbound' : b.workId).replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onFlash(`Đã xuất dữ liệu JSON cho ${b.isUnbound ? 'Ngoài luồng' : shortId(b.workId, 14)}`);
  };

  const ganttTicks = useMemo(() => {
    const { minTs, spanMs } = globalTimeSpan;
    return [0, 0.25, 0.5, 0.75, 1].map((ratio) => fmtTime(new Date(minTs + spanMs * ratio).toISOString()));
  }, [globalTimeSpan]);

  const boundWorkCount = bundles.filter((b) => !b.isUnbound).length;

  return (
    <div data-testid="sys06-control-workload-hub" className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
      {/* SUB-HEADER: 3 WAYS TO REVIEW WORK */}
      <div className="shrink-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/40 font-mono-tech text-[10px] font-bold text-[var(--accent-kicker)] uppercase">
            CONTROL WORKLOAD
          </span>
          <span className="text-[11.5px] text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)] font-mono-tech">{boundWorkCount}</strong> Đề bài (Work ID) ·{' '}
            <strong className="text-[var(--text-primary)] font-mono-tech">{items.length}</strong> bước thực thi
          </span>
        </div>

        <div className="inline-flex flex-wrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 gap-0.5 font-mono-tech text-[10.5px] font-bold">
          <button
            type="button"
            onClick={() => setReviewMode('WORK_SPLIT')}
            className={`h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              reviewMode === 'WORK_SPLIT'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <FolderKanban className="w-3.5 h-3.5" />
            <span>1. Thấu thị Đề bài (2 cột)</span>
          </button>
          <button
            type="button"
            onClick={() => setReviewMode('WORK_GANTT')}
            className={`h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              reviewMode === 'WORK_GANTT'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <CalendarRange className="w-3.5 h-3.5" />
            <span>2. Gantt Tải việc</span>
          </button>
          <button
            type="button"
            onClick={() => setReviewMode('LAYERS_3')}
            className={`h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              reviewMode === 'LAYERS_3'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>3. Theo 3 Lớp (AI → Chat)</span>
          </button>
        </div>
      </div>

      {/* MODE 1: WORK-CENTRIC MASTER–DETAIL (2 COLUMNS IN 1 SCREEN) */}
      {reviewMode === 'WORK_SPLIT' && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 overflow-hidden">
          {/* LEFT MASTER LIST: WORK ID BUNDLES */}
          <div className="lg:col-span-4 min-h-0 flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="shrink-0 px-3 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex items-center justify-between font-mono-tech text-[10px] font-bold uppercase text-[var(--text-muted)]">
              <span>Danh sách Đề bài ({bundles.length})</span>
              <span>Sạch % · Lệnh</span>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[var(--border-hairline)]">
              {bundles.length === 0 ? (
                <div className="p-6 text-center text-[11.5px] text-[var(--text-muted)]">
                  Không có đề bài nào trong phạm vi lọc hiện tại.
                </div>
              ) : (
                bundles.map((b) => {
                  const isSelected = effectiveBundle?.workId === b.workId;
                  const errBlk = b.errCount + b.blkCount;
                  const yieldCls =
                    b.yieldPct >= 90 ? 'text-emerald-400' : b.yieldPct >= 75 ? 'text-amber-400' : 'text-red-400';
                  const isAcc = b.workStatus === 'ACCEPTED' || b.workStatus === 'SHIPPED';
                  const isVrf = b.workStatus === 'VERIFIED' || isAcc || b.hasGp07Pass;
                  const isDone = b.workStatus === 'DONE' || isVrf;

                  return (
                    <div
                      key={b.workId}
                      onClick={() => {
                        setActiveWorkKey(b.workId);
                        setActiveShiftFilter('ALL');
                      }}
                      className={`p-3 cursor-pointer transition-colors space-y-1.5 ${
                        isSelected
                          ? 'bg-[var(--bg-elevated)]/90 border-l-3 border-l-[var(--accent-primary)]'
                          : 'hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1 font-mono-tech text-[9.5px]">
                            <span
                              className={`px-1.5 py-0.2 rounded font-bold border ${
                                b.isUnbound
                                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                                  : 'border-sky-500/35 bg-sky-500/10 text-sky-400'
                              }`}
                            >
                              {b.isUnbound ? 'CHƯA GẮN WORK' : shortId(b.workId, 13)}
                            </span>
                            {b.runCount > 0 && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-400 border border-amber-500/40 font-bold animate-pulse">
                                RUN {b.runCount}
                              </span>
                            )}
                            <span className="text-[var(--text-muted)]">{b.shifts.length} ca</span>
                          </div>
                          <div
                            className="text-[12px] font-bold text-[var(--text-primary)] leading-snug line-clamp-2 mt-1"
                            title={b.title}
                          >
                            {b.title}
                          </div>
                        </div>

                        <div className="text-right shrink-0 font-mono-tech">
                          <div className={`text-[14px] font-bold leading-none font-tabular ${yieldCls}`}>
                            {b.yieldPct}%
                          </div>
                          <div className="text-[9.5px] text-[var(--text-muted)] mt-0.5 font-tabular">
                            {b.totalCalls} bước
                          </div>
                        </div>
                      </div>

                      {/* 4-STEP MINI LIFECYCLE BAR */}
                      {!b.isUnbound && (
                        <div className="grid grid-cols-4 gap-1 font-mono-tech text-[8.5px] font-bold text-center">
                          <div
                            className={`py-0.5 rounded border ${
                              isDone
                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                                : 'bg-amber-500/15 border-amber-500/35 text-amber-400'
                            }`}
                          >
                            1. LÀM
                          </div>
                          <div
                            className={`py-0.5 rounded border ${
                              isVrf
                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                                : isDone
                                  ? 'bg-amber-500/15 border-amber-500/35 text-amber-400'
                                  : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                            }`}
                          >
                            2. XONG
                          </div>
                          <div
                            className={`py-0.5 rounded border ${
                              isAcc
                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                                : isVrf
                                  ? 'bg-amber-500/15 border-amber-500/35 text-amber-400'
                                  : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                            }`}
                          >
                            3. GP-07
                          </div>
                          <div
                            className={`py-0.5 rounded border ${
                              isAcc
                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                                : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                            }`}
                          >
                            4. CHỐT
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between font-mono-tech text-[9.5px] text-[var(--text-muted)]">
                        <span className="truncate">
                          {b.platforms.join(' · ')} · {b.mutatedFiles.length} file
                        </span>
                        <span>
                          {errBlk > 0 ? (
                            <span className="text-red-400 font-bold">
                              ERR {b.errCount}/BLK {b.blkCount}
                            </span>
                          ) : (
                            <span className="text-emerald-400">Sạch</span>
                          )}{' '}
                          · {fmtTime(b.latestAt)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT DETAIL: FULL WORK CLARITY COCKPIT */}
          <div className="lg:col-span-8 min-h-0 flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
            {!effectiveBundle ? (
              <div className="flex-1 flex items-center justify-center text-[12px] text-[var(--text-muted)]">
                Chọn 1 Đề bài ở cột trái để thấu thị toàn bộ diễn biến.
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
                {/* DETAIL HEADER */}
                <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[10px]">
                      <span className="px-2 py-0.5 rounded border border-sky-500/40 bg-sky-500/10 text-sky-400 font-bold">
                        {effectiveBundle.isUnbound ? 'UNBOUND' : effectiveBundle.workId}
                      </span>
                      <span className="px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-400 font-bold">
                        {effectiveBundle.workStatus}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {fmtTime(effectiveBundle.firstAt)} → {fmtTime(effectiveBundle.latestAt)} (
                        {fmtDur(effectiveBundle.totalMs)})
                      </span>
                    </div>
                    <h3 className="text-[14px] font-bold text-[var(--text-primary)] leading-snug break-words">
                      {effectiveBundle.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[10px] shrink-0">
                    {!effectiveBundle.isUnbound && (
                      <button
                        type="button"
                        onClick={() => onInspectWork(effectiveBundle.workId)}
                        className="h-7 px-2.5 rounded-md border border-sky-500/40 bg-sky-500/10 text-sky-400 font-bold cursor-pointer"
                      >
                        Inspector
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleExportWorkBlueprint(effectiveBundle)}
                      className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[var(--text-primary)] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>Báo cáo .MD</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportWorkJson(effectiveBundle)}
                      className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[var(--text-primary)] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileJson className="w-3 h-3" />
                      <span>JSON</span>
                    </button>
                    {!effectiveBundle.isUnbound && (
                      <button
                        type="button"
                        onClick={() => onOpenFeedForWork(effectiveBundle.workId)}
                        className="h-7 px-2.5 rounded-md border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10 hover:bg-[var(--accent-primary)] hover:text-[var(--accent-primary-ink)] text-[var(--accent-kicker)] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <span>Log 14 cột</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* SHIFT RAIL: AI & CHAT SHIFTS PARTICIPATING IN THIS WORK */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono-tech text-[9.5px] font-bold uppercase text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Bot className="w-3.5 h-3.5 text-sky-400" />
                      Các ca AI &amp; Chat ID tham gia Đề bài ({effectiveBundle.shifts.length} ca)
                    </span>
                    <span>Bấm 1 ca để lọc riêng mạch thao tác bên dưới</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveShiftFilter('ALL')}
                      className={`px-2.5 py-1 rounded-md border font-mono-tech text-[10px] font-bold cursor-pointer ${
                        activeShiftFilter === 'ALL'
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      Tất cả ca ({effectiveBundle.totalCalls})
                    </button>
                    {effectiveBundle.shifts.map((s) => {
                      const active = activeShiftFilter === s.chatId;
                      const bad = s.errCount + s.blkCount;
                      return (
                        <button
                          key={`${s.platform}-${s.chatId}`}
                          type="button"
                          onClick={() => setActiveShiftFilter(active ? 'ALL' : s.chatId)}
                          className={`px-2.5 py-1 rounded-md border font-mono-tech text-[10px] inline-flex items-center gap-1.5 cursor-pointer ${
                            active
                              ? 'border-sky-500 bg-sky-500/20 text-sky-300 font-bold'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <span className="text-sky-400 font-bold">{s.platform}</span>
                          <span className="text-amber-400">{s.chatId}</span>
                          <span className="text-[var(--text-primary)] font-bold">{s.calls}</span>
                          {bad > 0 && <span className="text-red-400 font-bold">· {bad} lỗi</span>}
                          <span className="text-[var(--text-muted)]">({fmtTime(s.firstAt)}→{fmtTime(s.latestAt)})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4 WORK KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tech">
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2">
                    <div className="text-[9.5px] text-[var(--text-muted)] uppercase">Tổng bước</div>
                    <div className="text-[15px] font-bold text-[var(--text-primary)] font-tabular">
                      {effectiveBundle.totalCalls}{' '}
                      <span className="text-[10.5px] font-normal text-[var(--text-secondary)]">
                        ({fmtDur(effectiveBundle.totalMs)})
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2">
                    <div className="text-[9.5px] text-[var(--text-muted)] uppercase">Tỷ lệ sạch</div>
                    <div
                      className={`text-[15px] font-bold font-tabular ${
                        effectiveBundle.yieldPct >= 90
                          ? 'text-emerald-400'
                          : effectiveBundle.yieldPct >= 75
                            ? 'text-amber-400'
                            : 'text-red-400'
                      }`}
                    >
                      {effectiveBundle.yieldPct}%
                      {effectiveBundle.runCount > 0 && (
                        <span className="ml-1 text-[10px] text-amber-400">({effectiveBundle.runCount} RUN)</span>
                      )}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2">
                    <div className="text-[9.5px] text-[var(--text-muted)] uppercase">Lãng phí / Lặp</div>
                    <div
                      className={`text-[15px] font-bold font-tabular ${
                        effectiveBundle.wastePct === 0
                          ? 'text-emerald-400'
                          : effectiveBundle.wastePct <= 15
                            ? 'text-amber-400'
                            : 'text-red-400'
                      }`}
                    >
                      {effectiveBundle.wastePct}%{' '}
                      <span className="text-[10px] font-normal text-[var(--text-muted)]">
                        ({effectiveBundle.reworkCount} lặp)
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2">
                    <div className="text-[9.5px] text-[var(--text-muted)] uppercase">Đầu ra</div>
                    <div className="text-[15px] font-bold text-sky-400 font-tabular">
                      {effectiveBundle.mutatedFiles.length} file · {effectiveBundle.testCommands.length} lệnh
                    </div>
                  </div>
                </div>

                {/* 2-COLUMN ANATOMY: SEQUENCE + DELIVERABLES/ROOT CAUSES */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
                  {/* LEFT 7: SEQUENCE */}
                  <div className="xl:col-span-7 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden flex flex-col">
                    <div className="px-3 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[10px] font-bold uppercase text-emerald-400 inline-flex items-center gap-1">
                        <GitCommitHorizontal className="w-3.5 h-3.5" />
                        Mạch thao tác ({activeShiftFilter === 'ALL' ? 'Toàn đề bài' : activeShiftFilter})
                      </span>
                      <div className="inline-flex rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden font-mono-tech text-[9.5px] font-bold">
                        <button
                          type="button"
                          onClick={() => setSeqMode('COMPRESSED')}
                          className={`px-2 py-0.5 cursor-pointer ${
                            seqMode === 'COMPRESSED'
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          Nén ({displayedCompressed.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setSeqMode('FULL')}
                          className={`px-2 py-0.5 cursor-pointer ${
                            seqMode === 'FULL'
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          Đủ ({displayedRaw.length})
                        </button>
                      </div>
                    </div>

                    <div className="max-h-[320px] overflow-y-auto divide-y divide-[var(--border-hairline)]/60">
                      {seqMode === 'COMPRESSED'
                        ? displayedCompressed.map((step, idx) => (
                            <div
                              key={`${step.chatId}-${step.tool}-${idx}`}
                              className={`px-3 py-2 flex items-start gap-2 text-[11px] ${
                                step.isErr || step.isBlk ? 'bg-red-500/5' : step.isRun ? 'bg-amber-500/5' : ''
                              }`}
                            >
                              <span className="w-5 h-5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tech text-[9.5px] font-bold text-[var(--text-muted)] flex items-center justify-center shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5 font-mono-tech">
                                  <span className="text-[9.5px] text-amber-400">{step.chatId}</span>
                                  <span className="px-1 py-0.2 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[9px] font-bold text-[var(--accent-kicker)]">
                                    {step.act}
                                  </span>
                                  <strong className="text-[var(--text-primary)]">{step.tool}</strong>
                                  {step.count > 1 && (
                                    <span className="px-1 rounded bg-amber-500/15 text-amber-400 text-[9px] font-bold">
                                      ×{step.count}
                                    </span>
                                  )}
                                  <span
                                    className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${
                                      step.isErr || step.isBlk
                                        ? 'bg-red-500/15 text-red-400 border-red-500/40'
                                        : step.isRun
                                          ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                                          : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                                    }`}
                                  >
                                    {step.status}
                                  </span>
                                  <span className="ml-auto text-[9.5px] text-[var(--text-muted)] inline-flex items-center gap-1 font-tabular">
                                    <Clock className="w-2.5 h-2.5" />
                                    {fmtTime(step.startedAt)} · {fmtDur(step.totalMs)}
                                  </span>
                                </div>
                                {step.target && (
                                  <div className="font-mono-tech text-[10px] text-[var(--text-secondary)] break-all">
                                    {step.target}
                                  </div>
                                )}
                                {step.errorSnippet && (
                                  <div className="font-mono-tech text-[10px] text-red-400 break-words">
                                    ↳ {step.errorSnippet}
                                  </div>
                                )}
                              </div>
                            </div>
                          ))
                        : displayedRaw.map((it, idx) => {
                            const st = String(it.status || 'OK').toUpperCase();
                            const isRun = st === 'RUNNING';
                            const isBad = !isRun && st !== 'SUCCESS' && st !== 'OK';
                            const tgt = extractTarget(it);
                            return (
                              <div
                                key={it.trace_id}
                                className={`px-3 py-1.5 flex items-center gap-2 text-[10px] font-mono-tech ${
                                  isBad ? 'bg-red-500/5' : isRun ? 'bg-amber-500/5' : ''
                                }`}
                              >
                                <span className="text-[var(--text-muted)] w-5 text-right shrink-0">{idx + 1}.</span>
                                <span className="text-amber-400 shrink-0">{getChatKey(it)}</span>
                                <span
                                  className={`px-1 rounded text-[9px] font-bold shrink-0 ${
                                    isBad
                                      ? 'bg-red-500/15 text-red-400'
                                      : isRun
                                        ? 'bg-amber-500/15 text-amber-400'
                                        : 'bg-emerald-500/15 text-emerald-400'
                                  }`}
                                >
                                  {st}
                                </span>
                                <strong className="text-[var(--text-primary)] shrink-0">{it.tool_name || '-'}</strong>
                                <span className="text-[var(--text-secondary)] truncate flex-1" title={tgt}>
                                  {tgt || '—'}
                                </span>
                                <span className="text-[var(--text-muted)] shrink-0 font-tabular">
                                  {it.duration_ms != null ? fmtDur(it.duration_ms) : '—'}
                                </span>
                              </div>
                            );
                          })}
                    </div>
                  </div>

                  {/* RIGHT 5: DELIVERABLES + ROOT CAUSES */}
                  <div className="xl:col-span-5 flex flex-col gap-2.5">
                    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
                      <div className="px-3 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] font-mono-tech text-[10px] font-bold uppercase text-sky-400 inline-flex items-center gap-1.5 w-full">
                        <FileCode2 className="w-3.5 h-3.5" />
                        Đầu ra của Đề bài ({effectiveBundle.mutatedFiles.length} file)
                      </div>
                      <div className="p-2.5 space-y-2 max-h-[155px] overflow-y-auto text-[10.5px]">
                        {effectiveBundle.mutatedFiles.length > 0 ? (
                          effectiveBundle.mutatedFiles.map((f) => (
                            <div
                              key={f.path}
                              className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tech text-[10px]"
                            >
                              <span className="text-[var(--text-primary)] truncate" title={f.path}>
                                {f.path}
                              </span>
                              <span className="shrink-0 flex items-center gap-1">
                                <span className="text-[var(--text-muted)]">×{f.edits}</span>
                                {f.lastOk ? (
                                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <AlertTriangle className="w-3 h-3 text-red-400" />
                                )}
                              </span>
                            </div>
                          ))
                        ) : (
                          <div className="text-[var(--text-muted)]">Chưa có file tạo/sửa trong phiên này.</div>
                        )}

                        {effectiveBundle.testCommands.length > 0 && (
                          <div className="space-y-1 pt-1.5 border-t border-[var(--border-hairline)]/70">
                            <div className="font-mono-tech text-[9.5px] font-bold text-[var(--text-muted)] uppercase inline-flex items-center gap-1">
                              <Terminal className="w-3 h-3" />
                              Lệnh thực thi ({effectiveBundle.testCommands.length})
                            </div>
                            {effectiveBundle.testCommands.slice(-4).map((cmd, idx) => (
                              <div
                                key={`${cmd.at}-${idx}`}
                                className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tech text-[10px]"
                              >
                                <span className="truncate text-[var(--text-secondary)]" title={cmd.target}>
                                  {cmd.target}
                                </span>
                                <span
                                  className={`shrink-0 font-bold ${
                                    cmd.status === 'PASS'
                                      ? 'text-emerald-400'
                                      : cmd.status === 'RUN'
                                        ? 'text-amber-400'
                                        : 'text-red-400'
                                  }`}
                                >
                                  {cmd.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden flex-1">
                      <div className="px-3 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] font-mono-tech text-[10px] font-bold uppercase text-amber-400 inline-flex items-center gap-1.5 w-full">
                        <Wrench className="w-3.5 h-3.5" />
                        Chẩn đoán 3 nhóm nguyên nhân gốc
                      </div>
                      <div className="p-2.5 space-y-1.5 text-[10.5px]">
                        {effectiveBundle.rootCauses.length === 0 ? (
                          <div className="rounded-md border border-emerald-500/35 bg-emerald-500/10 p-2 text-emerald-400 flex items-start gap-2">
                            <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>
                              Luồng thực thi sạch (0 điểm nghẽn). Có thể bấm <strong>Báo cáo .MD</strong> để lưu chuẩn.
                            </span>
                          </div>
                        ) : (
                          effectiveBundle.rootCauses.map((rc) => (
                            <div
                              key={rc.bucket}
                              className={`rounded-md border p-2 space-y-0.5 ${
                                rc.bucket === 'INFRA_GATE'
                                  ? 'border-red-500/40 bg-red-500/10'
                                  : rc.bucket === 'SKILL_CONTEXT'
                                    ? 'border-amber-500/40 bg-amber-500/10'
                                    : 'border-purple-500/40 bg-purple-500/10'
                              }`}
                            >
                              <div className="flex items-center justify-between font-mono-tech text-[10px] font-bold">
                                <span className="inline-flex items-center gap-1 text-[var(--text-primary)]">
                                  {rc.bucket === 'INFRA_GATE' ? (
                                    <ShieldAlert className="w-3 h-3 text-red-400" />
                                  ) : (
                                    <Cpu className="w-3 h-3 text-amber-400" />
                                  )}
                                  {rc.label}
                                </span>
                                <span className="text-red-400">{rc.count}x</span>
                              </div>
                              <div className="text-[10px] text-[var(--text-secondary)] leading-snug">{rc.detail}</div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: LIVE EXECUTION WORKLOAD GANTT (REPURPOSED GANTT FOR LIVE TIMELINE) */}
      {reviewMode === 'WORK_GANTT' && (
        <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="shrink-0 px-3.5 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2">
              <CalendarRange className="w-3.5 h-3.5 text-[var(--accent-kicker)]" />
              <strong className="text-[var(--text-primary)]">
                Biểu đồ Gantt Tải việc Thực thi ({bundles.length} Đề bài)
              </strong>
              <span className="text-[var(--text-muted)]">
                · Bấm thanh thời gian để mở thẳng Thấu thị Đề bài · Bấm tên để bung từng ca AI/Chat
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono-tech text-[10px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Sạch ≥90%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Cảnh báo / Đang chạy
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-500" /> Lỗi cao &lt;75%
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            <div className="min-w-[780px]">
              {/* GANTT TIME AXIS HEADER */}
              <div className="sticky top-0 z-20 grid grid-cols-[290px_minmax(0,1fr)] bg-[var(--bg-elevated)] border-b border-[var(--border-strong)] font-mono-tech text-[10px] font-bold text-[var(--text-muted)]">
                <div className="px-3 py-2 border-r border-[var(--border-hairline)] sticky left-0 z-30 bg-[var(--bg-elevated)]">
                  ĐỀ BÀI (WORK ID) &amp; NHÂN SỰ AI
                </div>
                <div className="grid grid-cols-5 px-3 py-2">
                  {ganttTicks.map((t, idx) => (
                    <span
                      key={idx}
                      className={idx === 4 ? 'text-right' : idx === 0 ? 'text-left' : 'text-center'}
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              {/* GANTT ROWS */}
              <div className="divide-y divide-[var(--border-hairline)]">
                {bundles.map((b) => {
                  const leftPct = Math.max(
                    0,
                    Math.min(96, ((b.firstTs - globalTimeSpan.minTs) / globalTimeSpan.spanMs) * 100)
                  );
                  const rawWidthPct = ((Math.max(b.latestTs, b.firstTs) - b.firstTs) / globalTimeSpan.spanMs) * 100;
                  const widthPct = Math.max(4, Math.min(100 - leftPct, rawWidthPct));
                  const barCls =
                    b.runCount > 0
                      ? 'bg-amber-500/85 text-black'
                      : b.yieldPct >= 90
                        ? 'bg-emerald-500/85 text-black'
                        : b.yieldPct >= 75
                          ? 'bg-amber-500/80 text-black'
                          : 'bg-red-500/85 text-white';
                  const isExp = Boolean(ganttExpanded[b.workId]);

                  return (
                    <React.Fragment key={b.workId}>
                      <div className="grid grid-cols-[290px_minmax(0,1fr)] items-center hover:bg-[var(--bg-hover)]">
                        <div
                          onClick={() =>
                            setGanttExpanded((prev) => ({ ...prev, [b.workId]: !prev[b.workId] }))
                          }
                          className="px-3 py-2 border-r border-[var(--border-hairline)] sticky left-0 z-10 bg-[var(--bg-surface)] cursor-pointer space-y-0.5"
                        >
                          <div className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate" title={b.title}>
                            {b.shifts.length > 1 ? (isExp ? '▾ ' : '▸ ') : ''}
                            {b.title}
                          </div>
                          <div className="flex items-center gap-1.5 font-mono-tech text-[9.5px] text-[var(--text-muted)]">
                            <span className="text-sky-400 font-bold">
                              {b.isUnbound ? 'UNBOUND' : shortId(b.workId, 12)}
                            </span>
                            <span>· {b.platforms.join(', ')}</span>
                            <span>· {b.shifts.length} ca</span>
                          </div>
                        </div>

                        <div className="relative h-10 px-3 flex items-center">
                          {/* Vertical grid lines */}
                          <div className="absolute inset-0 grid grid-cols-4 pointer-events-none">
                            <div className="border-r border-[var(--border-hairline)]/40" />
                            <div className="border-r border-[var(--border-hairline)]/40" />
                            <div className="border-r border-[var(--border-hairline)]/40" />
                            <div />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveWorkKey(b.workId);
                              setActiveShiftFilter('ALL');
                              setReviewMode('WORK_SPLIT');
                            }}
                            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                            title={`${b.title} | ${fmtTime(b.firstAt)} → ${fmtTime(b.latestAt)} | ${b.totalCalls} bước | ${b.yieldPct}% sạch`}
                            className={`absolute h-6 rounded-md px-2 font-mono-tech text-[10px] font-extrabold truncate flex items-center justify-between gap-1.5 shadow-sm cursor-pointer hover:brightness-110 transition-all ${barCls}`}
                          >
                            <span className="truncate">
                              {b.yieldPct}% · {b.totalCalls} lệnh
                            </span>
                            <span className="opacity-85 shrink-0">{fmtDur(b.totalMs)}</span>
                          </button>
                        </div>
                      </div>

                      {/* EXPANDED SUB-SHIFTS (AI + CHAT ID BARS) */}
                      {isExp &&
                        b.shifts.map((s) => {
                          const sLeft = Math.max(
                            0,
                            Math.min(96, ((s.firstTs - globalTimeSpan.minTs) / globalTimeSpan.spanMs) * 100)
                          );
                          const sWidth = Math.max(
                            3,
                            Math.min(
                              100 - sLeft,
                              ((Math.max(s.latestTs, s.firstTs) - s.firstTs) / globalTimeSpan.spanMs) * 100
                            )
                          );
                          const sBad = s.errCount + s.blkCount;
                          return (
                            <div
                              key={`${b.workId}-${s.chatId}`}
                              className="grid grid-cols-[290px_minmax(0,1fr)] items-center bg-[var(--bg-canvas)]/70"
                            >
                              <div className="pl-7 pr-3 py-1.5 border-r border-[var(--border-hairline)] sticky left-0 z-10 bg-[var(--bg-canvas)] font-mono-tech text-[10px] flex items-center justify-between gap-1">
                                <span className="text-amber-400 font-bold truncate">
                                  {s.platform} · {s.chatId}
                                </span>
                                <span className="text-[var(--text-muted)] shrink-0">{s.calls} lệnh</span>
                              </div>
                              <div className="relative h-7 px-3 flex items-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveWorkKey(b.workId);
                                    setActiveShiftFilter(s.chatId);
                                    setReviewMode('WORK_SPLIT');
                                  }}
                                  style={{ left: `${sLeft}%`, width: `${sWidth}%` }}
                                  className={`absolute h-4 rounded px-1.5 font-mono-tech text-[9px] font-bold truncate cursor-pointer ${
                                    sBad > 0
                                      ? 'bg-red-500/35 border border-red-500/60 text-red-200'
                                      : 'bg-sky-500/30 border border-sky-500/50 text-sky-200'
                                  }`}
                                >
                                  {s.chatId} ({s.calls})
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: CLASSIC 3 LAYERS (AI WORKFORCE -> CHAT PROJECT -> PROCESS ANATOMY) */}
      {reviewMode === 'LAYERS_3' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-0.5">
          <LiveTraceWorkforceLayer
            items={items}
            selectedPlatform={selectedPlatform}
            onSelectPlatform={onSelectPlatform}
            onOpenFeedForPlatform={onOpenFeedForPlatform}
          />
          <LiveTraceChatProjectLayer
            items={items}
            selectedPlatform={selectedPlatform}
            selectedChatId={selectedChatId}
            onSelectChat={onSelectChat}
            onOpenFeedForChat={onOpenFeedForChat}
            onInspectWork={onInspectWork}
            onCopy={onCopy}
          />
          <LiveTraceProcessAnatomyLayer
            items={items}
            selectedChatId={selectedChatId}
            onSelectChat={onSelectChat}
            onOpenFeedForChat={onOpenFeedForChat}
            onInspectWork={onInspectWork}
            onFlash={onFlash}
          />
        </div>
      )}
    </div>
  );
};

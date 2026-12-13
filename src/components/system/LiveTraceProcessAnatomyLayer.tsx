import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  FileCode2,
  FileJson,
  GitCommitHorizontal,
  Layers,
  ShieldAlert,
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

interface LiveTraceProcessAnatomyLayerProps {
  items: TraceRecord[];
  selectedChatId: string;
  onSelectChat: (chatId: string) => void;
  onOpenFeedForChat: (platform: string, chatId: string) => void;
  onInspectWork: (workId: string) => void;
  onFlash: (msg: string) => void;
}

interface CompressedStep {
  idx: number;
  tool: string;
  act: string;
  target: string;
  status: string;
  isErr: boolean;
  isBlocked: boolean;
  count: number;
  totalMs: number;
  startedAt: string;
  errorSnippet: string;
  traceIds: string[];
}

interface RootCauseHint {
  bucket: 'INFRA_GATE' | 'SKILL_CONTEXT' | 'AI_REWORK';
  label: string;
  count: number;
  detail: string;
}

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

export const LiveTraceProcessAnatomyLayer: React.FC<LiveTraceProcessAnatomyLayerProps> = ({
  items,
  selectedChatId,
  onSelectChat,
  onOpenFeedForChat,
  onInspectWork,
  onFlash,
}) => {
  const [sequenceMode, setSequenceMode] = useState<'COMPRESSED' | 'FULL'>('COMPRESSED');

  // Available chat projects sorted by latest activity
  const chatOptions = useMemo(() => {
    const map = new Map<string, { chatId: string; title: string; platform: string; calls: number; latestTs: number }>();
    for (const it of items) {
      const cid = getChatKey(it);
      const ts = Date.parse(it.started_at || '') || 0;
      const cur = map.get(cid);
      if (!cur) {
        map.set(cid, {
          chatId: cid,
          title: String(it.chat_name || it.platform_chat_title || cid),
          platform: resolvePlatform(it),
          calls: 1,
          latestTs: ts,
        });
      } else {
        cur.calls += 1;
        if (ts >= cur.latestTs) {
          cur.latestTs = ts;
          if (it.chat_name || it.platform_chat_title) {
            cur.title = String(it.chat_name || it.platform_chat_title);
          }
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.latestTs - a.latestTs || b.calls - a.calls);
  }, [items]);

  const effectiveChatId = useMemo(() => {
    if (selectedChatId !== 'ALL' && chatOptions.some((c) => c.chatId === selectedChatId)) {
      return selectedChatId;
    }
    return chatOptions[0]?.chatId ?? '';
  }, [selectedChatId, chatOptions]);

  const anatomy = useMemo(() => {
    if (!effectiveChatId) return null;
    const raw = items
      .filter((it) => getChatKey(it) === effectiveChatId)
      .sort((a, b) => (Date.parse(a.started_at || '') || 0) - (Date.parse(b.started_at || '') || 0));

    if (raw.length === 0) return null;

    const latest = raw[raw.length - 1];
    const first = raw[0];
    const platform = resolvePlatform(latest);
    const title = String(
      [...raw].reverse().find((r) => r.chat_name || r.platform_chat_title)?.chat_name ||
        [...raw].reverse().find((r) => r.platform_chat_title)?.platform_chat_title ||
        effectiveChatId
    );
    const workIds = Array.from(new Set(raw.map((r) => r.work_id).filter(Boolean) as string[]));

    let okCount = 0;
    let errCount = 0;
    let blkCount = 0;
    let totalMs = 0;
    let reworkCount = 0;

    const mutatedFiles = new Map<string, { path: string; edits: number; hasCheckpoint: boolean; lastOk: boolean }>();
    const testCommands: Array<{ tool: string; target: string; ok: boolean; ms: number; at: string }> = [];
    const readTargets = new Set<string>();
    const toolFailCounts = new Map<string, number>();

    let infraGateHits = 0;
    let skillContextHits = 0;
    let aiReworkHits = 0;

    const compressed: CompressedStep[] = [];
    let prevSig = '';

    raw.forEach((it, i) => {
      const st = String(it.status || 'OK').toUpperCase();
      const isOk = st === 'SUCCESS' || st === 'OK';
      const isBlk = st === 'BLOCKED' || st.includes('DENY');
      const isErr = !isOk && st !== 'RUNNING';
      const act = String(it.action_type || 'OPS').toUpperCase();
      const tool = String(it.tool_name || act);
      const target = extractTarget(it);
      const ms = it.duration_ms != null && Number.isFinite(Number(it.duration_ms)) ? Number(it.duration_ms) : 0;
      const errMsg = String(it.error_message || '');

      totalMs += ms;
      if (isOk) okCount += 1;
      else if (isBlk) blkCount += 1;
      else if (isErr) errCount += 1;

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

      // Deliverables extraction
      const isWriteTool =
        act === 'CODE' ||
        act === 'DOC' ||
        tool === 'write_file' ||
        tool === 'edit_block' ||
        tool === 'move_file';
      if (isWriteTool && target) {
        const cur = mutatedFiles.get(target);
        if (!cur) {
          mutatedFiles.set(target, {
            path: target,
            edits: 1,
            hasCheckpoint: Boolean(it.checkpoint_id),
            lastOk: isOk,
          });
        } else {
          cur.edits += 1;
          if (it.checkpoint_id) cur.hasCheckpoint = true;
          cur.lastOk = isOk;
        }
      } else if (act === 'TEST' || act === 'VERIFY' || tool === 'execute_command' || tool === 'run_one_click_verify_all') {
        testCommands.push({
          tool,
          target: target || tool,
          ok: isOk,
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
        lastStep.target === target &&
        lastStep.isErr === isErr &&
        lastStep.isBlocked === isBlk
      ) {
        lastStep.count += 1;
        lastStep.totalMs += ms;
        lastStep.traceIds.push(it.trace_id);
        if (errMsg && !lastStep.errorSnippet) lastStep.errorSnippet = errMsg.slice(0, 140);
      } else {
        compressed.push({
          idx: i + 1,
          tool,
          act,
          target,
          status: st,
          isErr,
          isBlocked: isBlk,
          count: 1,
          totalMs: ms,
          startedAt: it.started_at || '',
          errorSnippet: errMsg.slice(0, 140),
          traceIds: [it.trace_id],
        });
      }
    });

    const totalCalls = raw.length;
    const yieldPct = totalCalls > 0 ? Math.round((okCount / totalCalls) * 100) : 0;
    const wasteCalls = errCount + blkCount + reworkCount;
    const wastePct = totalCalls > 0 ? Math.min(100, Math.round((wasteCalls / totalCalls) * 100)) : 0;

    const rootCauses: RootCauseHint[] = [];
    if (infraGateHits > 0) {
      rootCauses.push({
        bucket: 'INFRA_GATE',
        label: 'Hạ tầng / Luật hệ thống',
        count: infraGateHits,
        detail: 'Bị chặn bởi Policy/Lease/Proxy hoặc timeout — cần kiểm tra cổng Bridge/Lease thay vì đổi prompt AI.',
      });
    }
    if (skillContextHits > 0) {
      rootCauses.push({
        bucket: 'SKILL_CONTEXT',
        label: 'Chỉ dẫn / Ngữ cảnh đầu vào',
        count: skillContextHits,
        detail: 'AI tìm sai đường dẫn hoặc đoạn mã không khớp — nên bổ sung đường dẫn chuẩn vào Skill hoặc đọc trước khi sửa.',
      });
    }
    if (aiReworkHits > 0) {
      rootCauses.push({
        bucket: 'AI_REWORK',
        label: 'Vòng lặp thao tác AI (Rework)',
        count: aiReworkHits,
        detail: 'Phát hiện lệnh lỗi hoặc thử lại liên tiếp trên cùng mục tiêu — có thể rút gọn thành 1 bước chuẩn hóa.',
      });
    }

    const topFailedTools = Array.from(toolFailCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return {
      chatId: effectiveChatId,
      title,
      platform,
      workIds,
      firstAt: first.started_at || '',
      latestAt: latest.started_at || '',
      totalCalls,
      okCount,
      errCount,
      blkCount,
      yieldPct,
      wastePct,
      reworkCount,
      totalMs,
      raw,
      compressed,
      mutatedFiles: Array.from(mutatedFiles.values()),
      testCommands,
      readTargets: Array.from(readTargets),
      rootCauses,
      topFailedTools,
    };
  }, [items, effectiveChatId]);

  const handleExportBlueprintMd = () => {
    if (!anatomy) return;
    const lines: string[] = [
      `# Process Blueprint — ${anatomy.title}`,
      `- **Chat ID:** ${anatomy.chatId}`,
      `- **Nhân sự AI:** ${anatomy.platform}`,
      `- **Work ID:** ${anatomy.workIds.join(', ') || 'NONE'}`,
      `- **Khung giờ:** ${fmtTime(anatomy.firstAt)} → ${fmtTime(anatomy.latestAt)} (${fmtDur(anatomy.totalMs)})`,
      `- **Hiệu suất:** ${anatomy.totalCalls} lệnh · Tỷ lệ sạch ${anatomy.yieldPct}% · Lãng phí/lặp ${anatomy.wastePct}% (ERR: ${anatomy.errCount}, BLK: ${anatomy.blkCount})`,
      '',
      '## 1. Thứ tự thao tác (Sequence)',
      ...anatomy.compressed.map(
        (s, idx) =>
          `${idx + 1}. **[${s.act}] ${s.tool}**${s.count > 1 ? ` (×${s.count})` : ''} — ${s.target || '(no target)'} · \`${s.status}\` (${fmtDur(s.totalMs)})`
      ),
      '',
      '## 2. Tập Output đầu ra (Deliverables)',
      ...(anatomy.mutatedFiles.length
        ? anatomy.mutatedFiles.map((f) => `- File: \`${f.path}\` (${f.edits} lượt sửa · ${f.lastOk ? 'OK' : 'ERR'})`)
        : ['- (Không có file bị sửa/tạo trong phiên này)']),
      '',
      '## 3. Chẩn đoán điểm nghẽn (3 nhóm nguyên nhân gốc)',
      ...(anatomy.rootCauses.length
        ? anatomy.rootCauses.map((rc) => `- **${rc.label} (${rc.count}x):** ${rc.detail}`)
        : ['- Phiên chạy sạch, không phát hiện điểm nghẽn hay vòng lặp lỗi.']),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `blueprint_${anatomy.chatId.replace(/[^a-zA-Z0-9_-]/g, '_')}.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onFlash(`Đã xuất Blueprint Markdown cho ${anatomy.chatId}`);
  };

  const handleExportJson = () => {
    if (!anatomy) return;
    const payload = {
      schema: 'RON_SYS06_PROCESS_ANATOMY_V1',
      exported_at_utc: new Date().toISOString(),
      chat_id: anatomy.chatId,
      title: anatomy.title,
      platform: anatomy.platform,
      work_ids: anatomy.workIds,
      metrics: {
        total_calls: anatomy.totalCalls,
        ok: anatomy.okCount,
        error: anatomy.errCount,
        blocked: anatomy.blkCount,
        yield_pct: anatomy.yieldPct,
        waste_pct: anatomy.wastePct,
        rework_loops: anatomy.reworkCount,
        total_ms: Math.round(anatomy.totalMs),
      },
      sequence: anatomy.compressed,
      deliverables: {
        mutated_files: anatomy.mutatedFiles,
        test_commands: anatomy.testCommands,
        read_targets_count: anatomy.readTargets.length,
      },
      root_causes: anatomy.rootCauses,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `anatomy_${anatomy.chatId.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onFlash(`Đã xuất dữ liệu phân tích JSON cho ${anatomy.chatId}`);
  };

  if (!anatomy) {
    return (
      <div
        data-testid="sys06-process-anatomy-layer-3"
        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center text-[12px] text-[var(--text-muted)]"
      >
        Chưa có phiên Chat Project nào để giải phẫu ở Lớp 3.
      </div>
    );
  }

  return (
    <div
      data-testid="sys06-process-anatomy-layer-3"
      className="rounded-xl border border-emerald-500/35 bg-[var(--bg-surface)] overflow-hidden space-y-3 p-3.5"
    >
      {/* HEADER BAR: LỚP 3 */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 font-mono-tech text-[10px] font-bold text-emerald-400 uppercase inline-flex items-center gap-1">
            <GitCommitHorizontal className="w-3 h-3" />
            LỚP 3 · GIẢI PHẪU QUY TRÌNH &amp; OUTPUT
          </span>

          <select
            aria-label="Chọn Chat Project để giải phẫu"
            value={anatomy.chatId}
            onChange={(e) => onSelectChat(e.target.value)}
            className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11.5px] font-semibold text-[var(--text-primary)] max-w-[300px] cursor-pointer"
          >
            {chatOptions.map((c) => (
              <option key={c.chatId} value={c.chatId}>
                [{c.platform}] {c.chatId} · {c.title.slice(0, 36)} ({c.calls})
              </option>
            ))}
          </select>

          {anatomy.workIds.slice(0, 2).map((wid) => (
            <button
              key={wid}
              type="button"
              onClick={() => onInspectWork(wid)}
              className="h-6 px-2 rounded border border-sky-500/35 bg-sky-500/10 font-mono-tech text-[10px] font-bold text-sky-400 hover:underline cursor-pointer"
            >
              {shortId(wid, 13)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[10px]">
          <button
            type="button"
            onClick={handleExportBlueprintMd}
            className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[var(--text-primary)] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>Blueprint .MD</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[var(--text-primary)] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <FileJson className="w-3 h-3" />
            <span>JSON</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenFeedForChat(anatomy.platform, anatomy.chatId)}
            className="h-7 px-2.5 rounded-md border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10 hover:bg-[var(--accent-primary)] hover:text-[var(--accent-primary-ink)] text-[var(--accent-kicker)] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>Mở log 14 cột</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* 4 PROCESS MINING KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 font-mono-tech">
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
          <div className="text-[9.5px] text-[var(--text-muted)] uppercase">Chuỗi thực thi</div>
          <div className="text-[16px] font-bold text-[var(--text-primary)] mt-0.5 font-tabular">
            {anatomy.totalCalls} bước{' '}
            <span className="text-[11px] font-normal text-[var(--text-secondary)]">({fmtDur(anatomy.totalMs)})</span>
          </div>
          <div className="text-[9.5px] text-[var(--text-muted)] mt-0.5">
            {fmtTime(anatomy.firstAt)} → {fmtTime(anatomy.latestAt)}
          </div>
        </div>

        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
          <div className="text-[9.5px] text-[var(--text-muted)] uppercase">Tỷ lệ sạch (Yield)</div>
          <div
            className={`text-[16px] font-bold mt-0.5 font-tabular ${
              anatomy.yieldPct >= 90
                ? 'text-emerald-400'
                : anatomy.yieldPct >= 75
                  ? 'text-amber-400'
                  : 'text-red-400'
            }`}
          >
            {anatomy.yieldPct}%
          </div>
          <div className="text-[9.5px] text-[var(--text-muted)] mt-0.5">
            OK {anatomy.okCount} · ERR {anatomy.errCount} · BLK {anatomy.blkCount}
          </div>
        </div>

        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
          <div className="text-[9.5px] text-[var(--text-muted)] uppercase">Lãng phí / Lặp lỗi</div>
          <div
            className={`text-[16px] font-bold mt-0.5 font-tabular ${
              anatomy.wastePct === 0
                ? 'text-emerald-400'
                : anatomy.wastePct <= 15
                  ? 'text-amber-400'
                  : 'text-red-400'
            }`}
          >
            {anatomy.wastePct}%
          </div>
          <div className="text-[9.5px] text-[var(--text-muted)] mt-0.5">
            {anatomy.reworkCount} vòng lặp lỗi liên tiếp
          </div>
        </div>

        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
          <div className="text-[9.5px] text-[var(--text-muted)] uppercase">Đầu ra (Deliverables)</div>
          <div className="text-[16px] font-bold text-sky-400 mt-0.5 font-tabular">
            {anatomy.mutatedFiles.length} file · {anatomy.testCommands.length} lệnh
          </div>
          <div className="text-[9.5px] text-[var(--text-muted)] mt-0.5">
            Đã khảo sát {anatomy.readTargets.length} tài nguyên đọc
          </div>
        </div>
      </div>

      {/* MAIN 2-COLUMN BODY: SEQUENCE TIMELINE (LEFT) + OUTPUT & DIAGNOSTICS (RIGHT) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* LEFT 7 COLS: CHRONOLOGICAL EXECUTION SEQUENCE */}
        <div className="xl:col-span-7 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col overflow-hidden">
          <div className="px-3 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tech text-[10px] font-bold uppercase text-emerald-400 inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              1. Thứ tự thao tác (Cũ → Mới)
            </span>
            <div className="inline-flex rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden font-mono-tech text-[9.5px] font-bold">
              <button
                type="button"
                onClick={() => setSequenceMode('COMPRESSED')}
                className={`px-2 py-0.5 cursor-pointer ${
                  sequenceMode === 'COMPRESSED'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Nén nhóm ({anatomy.compressed.length})
              </button>
              <button
                type="button"
                onClick={() => setSequenceMode('FULL')}
                className={`px-2 py-0.5 cursor-pointer ${
                  sequenceMode === 'FULL'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Đủ từng bước ({anatomy.raw.length})
              </button>
            </div>
          </div>

          <div className="max-h-[340px] overflow-y-auto divide-y divide-[var(--border-hairline)]/60">
            {sequenceMode === 'COMPRESSED'
              ? anatomy.compressed.map((step, i) => (
                  <div
                    key={`${step.tool}-${i}`}
                    className={`px-3 py-2 flex items-start gap-2.5 text-[11px] ${
                      step.isErr || step.isBlocked ? 'bg-red-500/5' : ''
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tech text-[9.5px] font-bold text-[var(--text-muted)] flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono-tech">
                        <span className="px-1.5 py-0.2 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[9.5px] font-bold text-[var(--accent-kicker)]">
                          {step.act}
                        </span>
                        <strong className="text-[var(--text-primary)]">{step.tool}</strong>
                        {step.count > 1 && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/15 border border-amber-500/35 text-amber-400 text-[9.5px] font-bold">
                            ×{step.count}
                          </span>
                        )}
                        <span
                          className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${
                            step.isErr || step.isBlocked
                              ? 'bg-red-500/15 text-red-400 border-red-500/40'
                              : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                          }`}
                        >
                          {step.status}
                        </span>
                        <span className="ml-auto text-[10px] text-[var(--text-muted)] inline-flex items-center gap-1 font-tabular">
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
              : anatomy.raw.map((it, i) => {
                  const st = String(it.status || 'OK').toUpperCase();
                  const isBad = st === 'ERROR' || st === 'BLOCKED' || st.includes('ERR') || st.includes('DENY');
                  const tgt = extractTarget(it);
                  return (
                    <div
                      key={it.trace_id}
                      className={`px-3 py-1.5 flex items-center gap-2 text-[10.5px] font-mono-tech ${
                        isBad ? 'bg-red-500/5' : ''
                      }`}
                    >
                      <span className="text-[var(--text-muted)] w-5 text-right shrink-0">{i + 1}.</span>
                      <span className="text-[var(--text-muted)] shrink-0">{fmtTime(it.started_at)}</span>
                      <span
                        className={`px-1 rounded text-[9px] font-bold shrink-0 ${
                          isBad ? 'bg-red-500/15 text-red-400' : 'bg-emerald-500/15 text-emerald-400'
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

        {/* RIGHT 5 COLS: DELIVERABLES + 3-BUCKET ROOT CAUSE DIAGNOSTICS */}
        <div className="xl:col-span-5 flex flex-col gap-3">
          {/* DELIVERABLES CARD */}
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
            <div className="px-3 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] font-mono-tech text-[10px] font-bold uppercase text-sky-400 inline-flex items-center gap-1.5 w-full">
              <FileCode2 className="w-3.5 h-3.5" />
              2. Tập Output đầu ra (Deliverables)
            </div>
            <div className="p-2.5 space-y-2 max-h-[175px] overflow-y-auto text-[11px]">
              {anatomy.mutatedFiles.length > 0 ? (
                <div className="space-y-1">
                  <div className="font-mono-tech text-[9.5px] font-bold text-[var(--text-muted)] uppercase">
                    File đã tạo / chỉnh sửa ({anatomy.mutatedFiles.length})
                  </div>
                  {anatomy.mutatedFiles.map((f) => (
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
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-[var(--text-muted)]">
                  Phiên này chủ yếu đọc/tra cứu hoặc chạy lệnh, chưa ghi sửa file.
                </div>
              )}

              {anatomy.testCommands.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-[var(--border-hairline)]/70">
                  <div className="font-mono-tech text-[9.5px] font-bold text-[var(--text-muted)] uppercase inline-flex items-center gap-1">
                    <Terminal className="w-3 h-3" />
                    Lệnh thực thi / Kiểm thử ({anatomy.testCommands.length})
                  </div>
                  {anatomy.testCommands.slice(-4).map((cmd, idx) => (
                    <div
                      key={`${cmd.at}-${idx}`}
                      className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tech text-[10px]"
                    >
                      <span className="truncate text-[var(--text-secondary)]" title={cmd.target}>
                        {cmd.target}
                      </span>
                      <span
                        className={`shrink-0 font-bold ${cmd.ok ? 'text-emerald-400' : 'text-red-400'}`}
                      >
                        {cmd.ok ? 'PASS' : 'ERR'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ROOT-CAUSE DIAGNOSTICS CARD */}
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden flex-1">
            <div className="px-3 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] font-mono-tech text-[10px] font-bold uppercase text-amber-400 inline-flex items-center gap-1.5 w-full">
              <Wrench className="w-3.5 h-3.5" />
              3. Chẩn đoán Điểm nghẽn &amp; Dữ liệu cải tiến
            </div>
            <div className="p-2.5 space-y-2 text-[11px]">
              {anatomy.rootCauses.length === 0 ? (
                <div className="rounded-md border border-emerald-500/35 bg-emerald-500/10 p-2.5 text-emerald-400 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Luồng thực thi sạch (0 điểm nghẽn)</div>
                    <div className="text-[10.5px] opacity-90 mt-0.5">
                      Có thể bấm <strong>Blueprint .MD</strong> để lưu chuỗi thao tác này làm mẫu SOP cho lần sau.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {anatomy.rootCauses.map((rc) => (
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
                        <span className="px-1.5 py-0.2 rounded bg-[var(--bg-surface)] text-red-400">
                          {rc.count} lần
                        </span>
                      </div>
                      <div className="text-[10.5px] text-[var(--text-secondary)] leading-snug">{rc.detail}</div>
                    </div>
                  ))}
                </div>
              )}

              {anatomy.topFailedTools.length > 0 && (
                <div className="pt-1.5 border-t border-[var(--border-hairline)]/70 flex flex-wrap items-center gap-1 font-mono-tech text-[9.5px]">
                  <span className="text-[var(--text-muted)]">Tool vướng nhiều:</span>
                  {anatomy.topFailedTools.map(([tool, cnt]) => (
                    <span
                      key={tool}
                      className="px-1.5 py-0.5 rounded border border-red-500/35 bg-red-500/10 text-red-400 font-bold"
                    >
                      {tool} ({cnt}x)
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  FileCode2,
  FileJson,
  GitCommitHorizontal,
  ShieldAlert,
  Terminal,
  Wrench,
} from 'lucide-react';
import { extractTarget, fmtTime, shortId, type TraceRecord } from './LiveTraceDetailDrawer';
import { shortFileName } from './workloadExecutiveMapper';
import { fmtDur, type CompressedWorkStep, type WorkBundle } from './workloadHubModel';

interface WorkloadDetailPaneProps {
  bundle: WorkBundle | null;
  activeShiftFilter: string;
  onChangeShiftFilter: (shiftId: string) => void;
  audienceMode: 'EXEC' | 'TECH';
  onChangeAudienceMode: (mode: 'EXEC' | 'TECH') => void;
  seqMode: 'COMPRESSED' | 'FULL';
  onChangeSeqMode: (mode: 'COMPRESSED' | 'FULL') => void;
  displayedCompressed: CompressedWorkStep[];
  displayedRaw: TraceRecord[];
  onInspectWork: (workId: string) => void;
  onOpenFeedForWork: (workId: string) => void;
  onExportMd: (b: WorkBundle) => void;
  onExportJson: (b: WorkBundle) => void;
  onBackToList?: () => void;
}

export const WorkloadDetailPane: React.FC<WorkloadDetailPaneProps> = ({
  bundle,
  activeShiftFilter,
  onChangeShiftFilter,
  audienceMode,
  onChangeAudienceMode,
  seqMode,
  onChangeSeqMode,
  displayedCompressed,
  displayedRaw,
  onInspectWork,
  onOpenFeedForWork,
  onExportMd,
  onExportJson,
  onBackToList,
}) => {
  if (!bundle) {
    return (
      <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="flex-1 flex items-center justify-center text-[12px] text-[var(--text-muted)]">
          Chọn 1 Job ở cột trái để xem chi tiết.
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col p-2.5 sm:p-3 gap-2.5 lg:overflow-hidden">
        {/* COMPACT HEADER */}
        <div className="shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
          <div className="min-w-0 flex-1 space-y-1">
            {onBackToList && (<button type="button" data-compact-touch="true" onClick={onBackToList} className="lg:hidden h-6 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10.5px] font-semibold text-[var(--accent-kicker)] inline-flex items-center gap-1 cursor-pointer mb-0.5">← Danh sách Job</button>)}
            <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[10px]">
              <span className="px-1.5 py-0.5 rounded border border-sky-500/40 bg-sky-500/10 text-sky-400 font-bold whitespace-nowrap">
                {bundle.isUnbound ? 'CHƯA GẮN JOB' : shortId(bundle.workId, 16)}
              </span>
              {bundle.compactTitle.tag && (
                <span className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] font-bold">
                  {bundle.compactTitle.tag}
                </span>
              )}
              <span className={`px-2 py-0.5 rounded border font-bold whitespace-nowrap ${bundle.lifecycle.badgeClass}`}>
                {bundle.lifecycle.labelVi}
              </span>
              <span className="text-[var(--text-muted)] whitespace-nowrap">
                {fmtTime(bundle.firstAt)} → {fmtTime(bundle.latestAt)} ({fmtDur(bundle.totalMs)})
              </span>
            </div>
            <h3 className="text-[13px] sm:text-[13.5px] font-bold text-[var(--text-primary)] line-clamp-2 sm:truncate" title={bundle.compactTitle.fullTitle}>
              {bundle.compactTitle.shortTitle}
            </h3>
          </div>

          <div className="grid grid-cols-4 sm:flex items-center gap-1.5 font-mono-tech text-[10px] w-full sm:w-auto shrink-0">
            {!bundle.isUnbound && (
              <button
                type="button"
                onClick={() => onInspectWork(bundle.workId)}
                data-compact-touch="true" className="h-7 sm:h-6 px-2 rounded border border-sky-500/40 bg-sky-500/10 text-sky-400 font-bold inline-flex items-center justify-center cursor-pointer"
              >
                Inspector
              </button>
            )}
            <button
              type="button"
              onClick={() => onExportMd(bundle)}
              data-compact-touch="true" className="h-7 sm:h-6 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[var(--text-primary)] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>.MD</span>
            </button>
            <button
              type="button"
              onClick={() => onExportJson(bundle)}
              data-compact-touch="true" className="h-7 sm:h-6 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[var(--text-primary)] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <FileJson className="w-3 h-3" />
              <span>JSON</span>
            </button>
            {!bundle.isUnbound && (
              <button
                type="button"
                onClick={() => onOpenFeedForWork(bundle.workId)}
                data-compact-touch="true" className="h-7 sm:h-6 px-2 rounded border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10 hover:bg-[var(--accent-primary)] hover:text-[var(--accent-primary-ink)] text-[var(--accent-kicker)] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Log 14 cột</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* SHIFT RAIL + 4 KPI STRIP */}
        <div className="shrink-0 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono-tech text-[9.5px] font-bold uppercase text-[var(--text-muted)] inline-flex items-center gap-1 mr-0.5">
              <Bot className="w-3 h-3 text-sky-400" />
              Ca ({bundle.shifts.length}):
            </span>
            <button
              type="button" data-compact-touch="true"
              onClick={() => onChangeShiftFilter('ALL')}
              className={`px-2 py-0.5 rounded border font-mono-tech text-[10px] font-bold cursor-pointer ${
                activeShiftFilter === 'ALL'
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              Tất cả ({bundle.totalCalls})
            </button>
            {bundle.shifts.map((s) => {
              const active = activeShiftFilter === s.chatId;
              const bad = s.errCount + s.blkCount;
              return (
                <button
                  key={`${s.platform}-${s.chatId}`}
                  type="button" data-compact-touch="true"
                  onClick={() => onChangeShiftFilter(active ? 'ALL' : s.chatId)}
                  className={`px-2 py-0.5 rounded border font-mono-tech text-[10px] inline-flex items-center gap-1 cursor-pointer ${
                    active
                      ? 'border-sky-500 bg-sky-500/20 text-sky-300 font-bold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span className="text-sky-400 font-bold">{s.platform}</span>
                  <span className="text-amber-400">{s.chatId}</span>
                  <span className="text-[var(--text-primary)] font-bold">{s.calls}</span>
                  {bad > 0 && <span className="text-red-400 font-bold">· {bad} lỗi</span>}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tech">
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
              <div className="text-[9px] text-[var(--text-muted)] uppercase">Tổng bước</div>
              <div className="text-[13.5px] font-bold text-[var(--text-primary)] font-tabular">
                {bundle.totalCalls}{' '}
                <span className="text-[10px] font-normal text-[var(--text-secondary)]">({fmtDur(bundle.totalMs)})</span>
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
              <div className="text-[9px] text-[var(--text-muted)] uppercase">Tỷ lệ sạch</div>
              <div
                className={`text-[13.5px] font-bold font-tabular ${
                  bundle.yieldPct >= 90 ? 'text-emerald-400' : bundle.yieldPct >= 75 ? 'text-amber-400' : 'text-red-400'
                }`}
              >
                {bundle.yieldPct}%
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
              <div className="text-[9px] text-[var(--text-muted)] uppercase">Lỗi / Lặp</div>
              <div
                className={`text-[13.5px] font-bold font-tabular ${
                  bundle.errCount + bundle.blkCount === 0
                    ? 'text-emerald-400'
                    : bundle.unresolvedIncidentsCount === 0
                      ? 'text-amber-400'
                      : 'text-red-400'
                }`}
              >
                {bundle.errCount + bundle.blkCount} lỗi{' '}
                <span className="text-[10px] font-normal text-[var(--text-muted)]">· {bundle.reworkCount} lặp</span>
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
              <div className="text-[9px] text-[var(--text-muted)] uppercase">Đầu ra</div>
              <div className="text-[13.5px] font-bold text-sky-400 font-tabular">
                {bundle.productFiles.length} tệp · {bundle.testCommands.length} kiểm tra
              </div>
            </div>
          </div>
        </div>

        {/* FULL-HEIGHT 2-COLUMN BODY */}
        <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12 gap-2.5 lg:overflow-hidden">
          {/* LEFT 7: TIẾN TRÌNH (5-COL FIXED GRID) */}
          <div className="xl:col-span-7 min-h-0 flex flex-col rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
            <div className="shrink-0 px-3 py-1.5 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-mono-tech text-[10px] font-bold uppercase text-emerald-400 inline-flex items-center gap-1">
                <GitCommitHorizontal className="w-3.5 h-3.5" />
                Tiến trình ({audienceMode === 'EXEC' ? displayedCompressed.length : displayedRaw.length})
              </span>
              <div className="flex items-center gap-1">
                <div className="inline-flex rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden font-mono-tech text-[9.5px] font-bold">
                  <button
                    type="button" data-compact-touch="true"
                    onClick={() => onChangeAudienceMode('EXEC')}
                    className={`px-2 py-0.5 cursor-pointer ${
                      audienceMode === 'EXEC' ? 'bg-emerald-500/25 text-emerald-300' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Tóm tắt
                  </button>
                  <button
                    type="button" data-compact-touch="true"
                    onClick={() => onChangeAudienceMode('TECH')}
                    className={`px-2 py-0.5 cursor-pointer ${
                      audienceMode === 'TECH'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Kỹ thuật
                  </button>
                </div>
                {audienceMode === 'TECH' && (
                  <div className="inline-flex rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden font-mono-tech text-[9.5px] font-bold">
                    <button
                      type="button" data-compact-touch="true"
                      onClick={() => onChangeSeqMode('COMPRESSED')}
                      className={`px-1.5 py-0.5 cursor-pointer ${
                        seqMode === 'COMPRESSED'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      Nén
                    </button>
                    <button
                      type="button" data-compact-touch="true"
                      onClick={() => onChangeSeqMode('FULL')}
                      className={`px-1.5 py-0.5 cursor-pointer ${
                        seqMode === 'FULL'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      Đủ
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[var(--border-hairline)]/60">
              {audienceMode === 'EXEC' ? (
                <>
                  <div className="sticky top-0 z-10 px-3 py-1 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] grid grid-cols-[26px_96px_minmax(0,1fr)_48px_52px] items-center gap-2 font-mono-tech text-[9px] font-bold uppercase text-[var(--text-muted)]">
                    <span className="text-center">#</span>
                    <span>Loại bước</span>
                    <span>Nội dung</span>
                    <span className="text-center">KQ</span>
                    <span className="text-right">Tgian</span>
                  </div>
                  {displayedCompressed.map((step, idx) => (
                    <div
                      key={`${step.chatId}-${step.tool}-${idx}`}
                      className={`px-3 py-1.5 grid grid-cols-[26px_96px_minmax(0,1fr)_48px_52px] items-center gap-2 text-[11px] ${
                        step.isErr || step.isBlk ? 'bg-red-500/5' : step.isRun ? 'bg-amber-500/5' : ''
                      }`}
                    >
                      <span className="w-5 h-5 mx-auto rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tech text-[9px] font-bold text-[var(--text-muted)] flex items-center justify-center">
                        {step.stepNum}
                      </span>
                      <div className="min-w-0 flex items-center gap-1">
                        <strong className="text-[10.5px] text-[var(--text-primary)] truncate">{step.human.actionVi}</strong>
                        {step.count > 1 && (
                          <span className="px-1 rounded bg-amber-500/15 text-amber-400 font-mono-tech text-[8.5px] font-bold shrink-0">
                            ×{step.count}
                          </span>
                        )}
                      </div>
                      <span className="text-[10.5px] text-[var(--text-secondary)] truncate" title={step.target || step.human.subjectVi}>
                        {step.human.subjectVi}
                      </span>
                      <span
                        className={`w-[44px] mx-auto py-0.2 rounded font-mono-tech text-[9px] font-bold border text-center ${
                          step.isErr || step.isBlk
                            ? 'bg-red-500/15 text-red-400 border-red-500/40'
                            : step.isRun
                              ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                              : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                        }`}
                      >
                        {step.isErr || step.isBlk ? 'LỖI' : step.isRun ? 'CHẠY' : 'ĐẠT'}
                      </span>
                      <span className="font-mono-tech text-[9.5px] text-[var(--text-muted)] text-right font-tabular">
                        {fmtDur(step.totalMs)}
                      </span>
                    </div>
                  ))}
                </>
              ) : seqMode === 'COMPRESSED' ? (
                displayedCompressed.map((step, idx) => (
                  <div
                    key={`${step.chatId}-${step.tool}-${idx}`}
                    className={`px-3 py-1.5 flex items-start gap-2 text-[10.5px] ${
                      step.isErr || step.isBlk ? 'bg-red-500/5' : step.isRun ? 'bg-amber-500/5' : ''
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tech text-[9px] font-bold text-[var(--text-muted)] flex items-center justify-center shrink-0 mt-0.5">
                      {step.stepNum}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono-tech">
                        <span className="text-[9.5px] text-amber-400">{step.chatId}</span>
                        <strong className="text-[var(--text-primary)]">{step.tool}</strong>
                        {step.count > 1 && (
                          <span className="px-1 rounded bg-amber-500/15 text-amber-400 text-[9px] font-bold">×{step.count}</span>
                        )}
                        <span
                          className={`px-1 rounded text-[9px] font-bold ${
                            step.isErr || step.isBlk
                              ? 'bg-red-500/15 text-red-400'
                              : step.isRun
                                ? 'bg-amber-500/15 text-amber-400'
                                : 'bg-emerald-500/15 text-emerald-400'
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
                        <div className="font-mono-tech text-[9.5px] text-[var(--text-secondary)] truncate" title={step.target}>
                          {step.target}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                displayedRaw.map((it, idx) => {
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
                })
              )}
            </div>
          </div>

          {/* RIGHT 5: ĐẦU RA + SỰ CỐ (3-COL FIXED GRID) */}
          <div className="xl:col-span-5 min-h-0 flex flex-col gap-2.5 overflow-hidden">
            <div className="flex-1 min-h-0 flex flex-col rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
              <div className="shrink-0 px-3 py-1.5 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[10px] font-bold uppercase text-sky-400 inline-flex items-center gap-1.5">
                  <FileCode2 className="w-3.5 h-3.5" />
                  Đầu ra ({bundle.productFiles.length})
                </span>
                <div className="flex items-center gap-1.5 font-mono-tech text-[9px]">
                  {bundle.mixedScopes.length > 1 && (
                    <span
                      title={`Lẫn thao tác giữa: ${bundle.mixedScopes.join(' & ')}`}
                      className="px-1.5 py-0.2 rounded border border-amber-500/40 bg-amber-500/15 text-amber-400 font-bold"
                    >
                      Lẫn {bundle.mixedScopes.length} dự án
                    </span>
                  )}
                  {bundle.tempScriptsCount > 0 && <span className="text-[var(--text-muted)]">-{bundle.tempScriptsCount} tạm</span>}
                </div>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5 text-[10.5px]">
                {bundle.productFiles.length > 0 ? (
                  bundle.productFiles.map((f) => (
                    <div
                      key={f.path}
                      className="grid grid-cols-[minmax(0,1fr)_36px_62px] items-center gap-2 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--text-primary)] truncate" title={f.path}>
                          {shortFileName(f.path)}
                        </div>
                        {f.scope && <div className="font-mono-tech text-[9px] text-[var(--text-muted)] truncate">{f.scope}</div>}
                      </div>
                      <span className="font-mono-tech text-[9.5px] text-[var(--text-muted)] text-right font-tabular">×{f.edits}</span>
                      <span
                        className={`w-[58px] mx-auto py-0.2 rounded border font-mono-tech text-[8.5px] font-bold text-center ${
                          f.lastOk
                            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
                            : 'border-red-500/45 bg-red-500/15 text-red-400'
                        }`}
                      >
                        {f.lastOk ? 'ĐẠT' : 'LỖI'}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-[var(--text-muted)] px-1 py-2">Chưa có tệp tạo/sửa trực tiếp.</div>
                )}

                {bundle.testCommands.length > 0 && (
                  <div className="space-y-1 pt-1.5 border-t border-[var(--border-hairline)]/70">
                    <div className="font-mono-tech text-[9px] font-bold text-[var(--text-muted)] uppercase inline-flex items-center gap-1">
                      <Terminal className="w-3 h-3" />
                      Kiểm tra ({bundle.testCommands.length})
                    </div>
                    {bundle.testCommands.slice(-4).map((cmd, idx) => (
                      <div
                        key={`${cmd.at}-${idx}`}
                        className="grid grid-cols-[minmax(0,1fr)_36px_62px] items-center gap-2 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[10px]"
                      >
                        <span className="truncate text-[var(--text-secondary)]" title={cmd.target}>
                          {cmd.labelVi}
                        </span>
                        <span className="font-mono-tech text-[9px] text-[var(--text-muted)] text-right font-tabular">
                          {fmtDur(cmd.ms)}
                        </span>
                        <span
                          className={`w-[58px] mx-auto py-0.2 rounded border font-mono-tech text-[8.5px] font-bold text-center ${
                            cmd.status === 'PASS'
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
                              : cmd.status === 'RUN'
                                ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                                : 'border-red-500/45 bg-red-500/15 text-red-400'
                          }`}
                        >
                          {cmd.status === 'PASS' ? 'ĐẠT' : cmd.status === 'RUN' ? 'CHẠY' : 'LỖI'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* SỰ CỐ */}
            <div className="shrink-0 xl:max-h-[40%] flex flex-col rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
              <div className="shrink-0 px-3 py-1.5 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[10px] font-bold uppercase text-amber-400 inline-flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5" />
                  Sự cố ({bundle.incidents.length})
                </span>
                {bundle.incidents.length > 0 && (
                  <span className="font-mono-tech text-[9px] text-[var(--text-muted)]">
                    {bundle.resolvedIncidentsCount} đã qua · {bundle.unresolvedIncidentsCount} tồn
                  </span>
                )}
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto p-2 pb-12 space-y-1 text-[10px]">
                {bundle.incidents.length === 0 ? (
                  <div className="px-2 py-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Sạch · Không phát sinh sự cố</span>
                  </div>
                ) : (
                  bundle.incidents.map((inc, idx) => (
                    <div
                      key={`${inc.stepNum}-${idx}`}
                      title={inc.summaryVi}
                      className={`grid grid-cols-[minmax(0,1fr)_62px] items-center gap-2 px-2 py-1 rounded border font-mono-tech ${
                        !inc.resolvedLater
                          ? 'border-red-500/45 bg-red-500/10'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0 truncate text-[var(--text-primary)]">
                        {inc.bucket === 'INFRA_GATE' ? (
                          <ShieldAlert className="w-3 h-3 text-red-400 shrink-0" />
                        ) : (
                          <Cpu className="w-3 h-3 text-amber-400 shrink-0" />
                        )}
                        <strong className="shrink-0 w-[28px]">#{inc.stepNum}</strong>
                        <span className="text-[var(--text-secondary)] truncate">{inc.summaryVi}</span>
                      </span>
                      <span
                        className={`w-[58px] mx-auto py-0.2 rounded border text-[8.5px] font-bold text-center ${
                          inc.resolvedLater
                            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
                            : 'border-red-500/45 bg-red-500/15 text-red-400'
                        }`}
                      >
                        {inc.resolvedLater ? 'Đã qua' : 'Tồn đọng'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

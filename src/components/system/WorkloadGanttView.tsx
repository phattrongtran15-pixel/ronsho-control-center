import React, { useMemo, useState } from 'react';
import { CalendarRange } from 'lucide-react';
import { fmtTime, shortId } from './LiveTraceDetailDrawer';
import { fmtDur, type WorkBundle } from './workloadHubModel';

interface WorkloadGanttViewProps {
  bundles: WorkBundle[];
  globalTimeSpan: { minTs: number; maxTs: number; spanMs: number };
  onOpenWorkDetail: (workId: string, shiftChatId?: string) => void;
}

export const WorkloadGanttView: React.FC<WorkloadGanttViewProps> = ({
  bundles,
  globalTimeSpan,
  onOpenWorkDetail,
}) => {
  const [ganttExpanded, setGanttExpanded] = useState<Record<string, boolean>>({});

  const ganttTicks = useMemo(() => {
    const { minTs, spanMs } = globalTimeSpan;
    return [0, 0.25, 0.5, 0.75, 1].map((ratio) => fmtTime(new Date(minTs + spanMs * ratio).toISOString()));
  }, [globalTimeSpan]);

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="shrink-0 px-3.5 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2">
          <CalendarRange className="w-3.5 h-3.5 text-[var(--accent-kicker)]" />
          <strong className="text-[var(--text-primary)]">Gantt tải việc ({bundles.length} Job)</strong>
          <span className="text-[var(--text-muted)]">· Bấm thanh để xem chi tiết Job · Bấm tên để bung từng ca AI</span>
        </div>
        <div className="flex items-center gap-3 font-mono-tech text-[10px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Sạch ≥90%
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Cảnh báo / Chạy
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-500" /> Lỗi cao &lt;75%
          </span>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <div className="min-w-[780px]">
          <div className="sticky top-0 z-20 grid grid-cols-[290px_minmax(0,1fr)] bg-[var(--bg-elevated)] border-b border-[var(--border-strong)] font-mono-tech text-[10px] font-bold text-[var(--text-muted)]">
            <div className="px-3 py-2 border-r border-[var(--border-hairline)] sticky left-0 z-30 bg-[var(--bg-elevated)]">
              JOB (WORK ID) &amp; NHÂN SỰ AI
            </div>
            <div className="grid grid-cols-5 px-3 py-2">
              {ganttTicks.map((t, idx) => (
                <span key={idx} className={idx === 4 ? 'text-right' : idx === 0 ? 'text-left' : 'text-center'}>
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {bundles.map((b) => {
              const leftPct = Math.max(0, Math.min(96, ((b.firstTs - globalTimeSpan.minTs) / globalTimeSpan.spanMs) * 100));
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
                      onClick={() => setGanttExpanded((prev) => ({ ...prev, [b.workId]: !prev[b.workId] }))}
                      className="px-3 py-2 border-r border-[var(--border-hairline)] sticky left-0 z-10 bg-[var(--bg-surface)] cursor-pointer space-y-0.5"
                    >
                      <div className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate" title={b.compactTitle.fullTitle}>
                        {b.shifts.length > 1 ? (isExp ? '▾ ' : '▸ ') : ''}
                        {b.compactTitle.shortTitle}
                      </div>
                      <div className="flex items-center gap-1.5 font-mono-tech text-[9.5px] text-[var(--text-muted)]">
                        <span className="text-sky-400 font-bold">{b.isUnbound ? 'CHƯA GẮN' : shortId(b.workId, 12)}</span>
                        <span>· {b.platforms.join(', ')}</span>
                        <span>· {b.shifts.length} ca</span>
                      </div>
                    </div>

                    <div className="relative h-10 px-3 flex items-center">
                      <div className="absolute inset-0 grid grid-cols-4 pointer-events-none">
                        <div className="border-r border-[var(--border-hairline)]/40" />
                        <div className="border-r border-[var(--border-hairline)]/40" />
                        <div className="border-r border-[var(--border-hairline)]/40" />
                        <div />
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenWorkDetail(b.workId)}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        title={`${b.compactTitle.fullTitle} | ${fmtTime(b.firstAt)} → ${fmtTime(b.latestAt)} | ${b.totalCalls} bước | ${b.yieldPct}% sạch`}
                        className={`absolute h-6 rounded-md px-2 font-mono-tech text-[10px] font-extrabold truncate flex items-center justify-between gap-1.5 shadow-sm cursor-pointer hover:brightness-110 transition-all ${barCls}`}
                      >
                        <span className="truncate">
                          {b.yieldPct}% · {b.totalCalls} bước
                        </span>
                        <span className="opacity-85 shrink-0">{fmtDur(b.totalMs)}</span>
                      </button>
                    </div>
                  </div>

                  {isExp &&
                    b.shifts.map((s) => {
                      const sLeft = Math.max(0, Math.min(96, ((s.firstTs - globalTimeSpan.minTs) / globalTimeSpan.spanMs) * 100));
                      const sWidth = Math.max(
                        3,
                        Math.min(100 - sLeft, ((Math.max(s.latestTs, s.firstTs) - s.firstTs) / globalTimeSpan.spanMs) * 100)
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
                            <span className="text-[var(--text-muted)] shrink-0">{s.calls} bước</span>
                          </div>
                          <div className="relative h-7 px-3 flex items-center">
                            <button
                              type="button"
                              onClick={() => onOpenWorkDetail(b.workId, s.chatId)}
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
  );
};

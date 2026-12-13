import React from 'react';
import { fmtTime, shortId } from './LiveTraceDetailDrawer';
import type { WorkBundle } from './workloadHubModel';

interface WorkloadMasterListProps {
  bundles: WorkBundle[];
  selectedWorkId: string | null;
  onSelectWork: (workId: string) => void;
}

export const WorkloadMasterList: React.FC<WorkloadMasterListProps> = ({
  bundles,
  selectedWorkId,
  onSelectWork,
}) => {
  return (
    <div className="lg:col-span-4 min-h-0 flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="shrink-0 px-3 py-1.5 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex items-center justify-between font-mono-tech text-[10px] font-bold uppercase text-[var(--text-muted)]">
        <span>Danh sách Job ({bundles.length})</span>
        <span>Sạch % · Bước</span>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[var(--border-hairline)]">
        {bundles.length === 0 ? (
          <div className="p-6 text-center text-[11.5px] text-[var(--text-muted)]">
            Không có Job nào khớp bộ lọc.
          </div>
        ) : (
          bundles.map((b) => {
            const isSelected = selectedWorkId === b.workId;
            const errBlk = b.errCount + b.blkCount;
            const yieldCls =
              b.yieldPct >= 90 ? 'text-emerald-400' : b.yieldPct >= 75 ? 'text-amber-400' : 'text-red-400';
            const { isDone, isVerified, isAccepted } = b.lifecycle;

            return (
              <div
                key={b.workId}
                onClick={() => onSelectWork(b.workId)}
                className={`px-3 py-2.5 cursor-pointer transition-colors space-y-1.5 ${
                  isSelected
                    ? 'bg-[var(--bg-elevated)]/90 border-l-3 border-l-[var(--accent-primary)]'
                    : 'hover:bg-[var(--bg-hover)]'
                }`}
              >
                {/* TIER 1: FIXED CODE + TAG (LEFT) | YIELD % (RIGHT) */}
                <div className="flex items-center justify-between gap-2 font-mono-tech">
                  <div className="flex items-center gap-1.5 min-w-0 text-[9.5px]">
                    <span
                      className={`px-1.5 py-0.2 rounded font-bold border shrink-0 ${
                        b.isUnbound
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                          : 'border-sky-500/35 bg-sky-500/10 text-sky-400'
                      }`}
                    >
                      {b.isUnbound ? 'CHƯA GẮN' : shortId(b.workId, 13)}
                    </span>
                    {b.compactTitle.tag && (
                      <span className="px-1.5 py-0.2 rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-secondary)] font-bold shrink-0">
                        {b.compactTitle.tag}
                      </span>
                    )}
                    {b.runCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-400 border border-amber-500/40 font-bold animate-pulse shrink-0">
                        CHẠY
                      </span>
                    )}
                  </div>
                  <span className={`text-[13px] font-bold leading-none font-tabular shrink-0 ${yieldCls}`}>
                    {b.yieldPct}%
                  </span>
                </div>

                {/* TIER 2: 1-LINE TITLE (LEFT) | STEP COUNT (RIGHT FIXED) */}
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="text-[12px] font-bold text-[var(--text-primary)] leading-snug truncate flex-1 min-w-0"
                    title={b.compactTitle.fullTitle}
                  >
                    {b.compactTitle.shortTitle}
                  </div>
                  <span className="font-mono-tech text-[9.5px] text-[var(--text-muted)] font-tabular shrink-0 w-[56px] text-right">
                    {b.totalCalls} bước
                  </span>
                </div>

                {/* TIER 3: 4-STEP LIFECYCLE BAR */}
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
                        isVerified || isDone
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                      }`}
                    >
                      2. XONG
                    </div>
                    <div
                      className={`py-0.5 rounded border ${
                        isAccepted
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                          : isVerified
                            ? 'bg-sky-500/15 border-sky-500/40 text-sky-400'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                      }`}
                    >
                      3. GP-07
                    </div>
                    <div
                      className={`py-0.5 rounded border ${
                        isAccepted
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                      }`}
                    >
                      4. CHỐT
                    </div>
                  </div>
                )}

                {/* FOOTER */}
                <div className="flex items-center justify-between gap-2 font-mono-tech text-[9.5px] text-[var(--text-muted)]">
                  <span className="truncate flex items-center gap-1.5 min-w-0">
                    <span className="truncate">
                      {b.platforms.join(' · ')} · {b.productFiles.length} tệp
                    </span>
                    {b.mixedScopes.length > 1 && (
                      <span
                        title={`Lẫn dự án: ${b.mixedScopes.join(', ')}`}
                        className="text-amber-400 font-bold shrink-0"
                      >
                        · Lẫn {b.mixedScopes.length} DA
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-tabular">
                    {b.unresolvedIncidentsCount > 0 ? (
                      <span className="text-red-400 font-bold">{b.unresolvedIncidentsCount} tồn</span>
                    ) : errBlk > 0 ? (
                      <span className="text-amber-400">{errBlk} đã qua</span>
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
  );
};

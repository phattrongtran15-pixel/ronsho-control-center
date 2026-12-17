import React from 'react';
import { Check, Eye } from 'lucide-react';
import type { DecisionPacket, InspectorSelection, WorkItem } from '../../types/controlCenter';

interface Props {
  pendingDecisions: DecisionPacket[];
  verifiedWorks: WorkItem[];
  busyId: string | null;
  onApproveDecision: (id: string) => void;
  onRejectDecision: (id: string) => void;
  onWorkStatus: (workId: string, target: 'ACCEPTED' | 'HOLD', label: string) => void;
  onInspect: (sel: InspectorSelection) => void;
}

function shortId(id: string): string {
  return id.length > 14 ? `${id.slice(0, 12)}…` : id;
}

export const WorkApprovalQueueTab: React.FC<Props> = ({
  pendingDecisions,
  verifiedWorks,
  busyId,
  onApproveDecision,
  onRejectDecision,
  onWorkStatus,
  onInspect,
}) => {
  if (pendingDecisions.length === 0 && verifiedWorks.length === 0) {
    return (
      <div className="py-6 px-4 text-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 text-[12px] text-[var(--text-secondary)]">
        Không còn hồ sơ nào chờ anh Ron duyệt. Chuyển sang tab <strong>Lịch sử GP-07</strong> để xem toàn bộ biên lai đã kiểm định.
      </div>
    );
  }

  return (
    <div className="space-y-2 pb-2">
      {pendingDecisions.map((d) => (
        <div
          key={`u-dec-${d.id}`}
          role="button"
          tabIndex={0}
          onClick={() => onInspect({ type: 'DECISION', id: d.id })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onInspect({ type: 'DECISION', id: d.id });
            }
          }}
          className="rounded-xl border border-[var(--data-coral)]/35 bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)]/60 hover:bg-[var(--bg-hover)]/50 p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer transition-colors"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
              <span className="font-mono-tech font-bold px-1.5 py-0.5 rounded bg-[var(--data-coral)]/15 text-[var(--data-coral)]">
                Trạng thái: {d.priority} Chờ quyết định
              </span>
              <span className="font-mono-tech text-[var(--text-muted)]">{shortId(d.workId)}</span>
            </div>
            <div className="text-[12.5px] sm:text-[13px] font-semibold text-[var(--text-primary)] line-clamp-2 sm:truncate">
              {d.mission}
            </div>
            <div className="text-[11.5px] text-[var(--text-secondary)] truncate">
              <span className="text-[var(--text-muted)] font-medium">Nội dung: </span>
              {d.problem}
            </div>
          </div>

          <div
            className="grid grid-cols-[1fr_1fr_auto] sm:flex items-center gap-1.5 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              data-compact-touch="true"
              disabled={busyId === d.id}
              onClick={() => onApproveDecision(d.id)}
              className="h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Duyệt</span>
            </button>
            <button
              type="button"
              data-compact-touch="true"
              disabled={busyId === d.id}
              onClick={() => onRejectDecision(d.id)}
              className="h-7 px-2.5 rounded-md border border-[var(--data-coral)]/50 text-[var(--data-coral)] hover:bg-[var(--data-coral)]/10 text-[11px] font-semibold inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              Từ chối
            </button>
            <button
              type="button"
              data-compact-touch="true"
              onClick={() => onInspect({ type: 'DECISION', id: d.id })}
              className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] inline-flex items-center justify-center cursor-pointer"
              title="Mở chi tiết hồ sơ"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}

      {verifiedWorks.map((w) => {
        const br = w.executiveBrief;
        return (
          <div
            key={`u-vrf-${w.id}`}
            role="button"
            tabIndex={0}
            onClick={() => onInspect({ type: 'WORK', id: w.id })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onInspect({ type: 'WORK', id: w.id });
              }
            }}
            className="rounded-xl border border-sky-500/35 bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)]/60 hover:bg-[var(--bg-hover)]/50 p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer transition-colors"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                <span className="font-mono-tech font-bold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  Trạng thái: Đã kiểm định · Chờ duyệt
                </span>
                {br?.quadrantLabel && (
                  <span className="font-mono-tech font-bold px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 border border-red-500/35">
                    {br.quadrantLabel}
                  </span>
                )}
                {br?.categoryLabel && (
                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                    {br.categoryLabel}
                  </span>
                )}
                <span className="font-mono-tech text-[var(--text-muted)]">{shortId(w.id)}</span>
              </div>
              <div className="text-[12.5px] sm:text-[13px] font-semibold text-[var(--text-primary)] line-clamp-2 sm:truncate">
                {br?.problemTitle || w.title}
              </div>
              <div className="text-[11.5px] text-[var(--text-secondary)] truncate">
                <span className="text-[var(--text-muted)] font-medium">Nội dung: </span>
                {br?.deliveredSummary ||
                  `Phụ trách: ${w.ownerActorId} · Trọng tài: ${w.verifierId || 'GP-07 PASS'}`}
              </div>
            </div>

            <div
              className="grid grid-cols-[1fr_1fr_auto] sm:flex items-center gap-1.5 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                data-compact-touch="true"
                disabled={busyId === w.id}
                onClick={() => onWorkStatus(w.id, 'ACCEPTED', 'nghiệm thu chốt sổ')}
                className="h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Phê duyệt</span>
              </button>
              <button
                type="button"
                data-compact-touch="true"
                disabled={busyId === w.id}
                onClick={() => onWorkStatus(w.id, 'HOLD', 'tạm giữ rà soát')}
                className="h-7 px-2.5 rounded-md border border-amber-500/45 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 text-[11px] font-semibold inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                Tạm hoãn
              </button>
              <button
                type="button"
                data-compact-touch="true"
                onClick={() => onInspect({ type: 'WORK', id: w.id })}
                className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] inline-flex items-center justify-center cursor-pointer"
                title="Mở chi tiết hồ sơ"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

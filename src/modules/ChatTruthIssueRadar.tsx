import React from 'react';
import { AlertOctagon, CheckCircle2, Flame, ShieldAlert, Zap } from 'lucide-react';
import { fmtNum, stateBadge } from './chatTruthHelpers';

export interface RadarAlert {
  canonical_entity: string;
  entity_name: string;
  entity_type_code: string;
  current_state: string;
  total_cards: number;
  convergence_score: number;
  valid_at_ict: string;
  evidence_quote: string;
  source_title: string;
}

export interface RadarPayload {
  counts: {
    issues_open: number;
    holds: number;
    verified: number;
    active: number;
    total_entities: number;
    total_iss: number;
  };
  hot_alerts: RadarAlert[];
}

interface Props {
  radar?: RadarPayload | null;
  onSelectEntity: (entityId: string) => void;
  onQuickFilter: (preset: 'issues' | 'holds' | 'verified' | 'all') => void;
}

export const ChatTruthIssueRadar: React.FC<Props> = ({
  radar,
  onSelectEntity,
  onQuickFilter,
}) => {
  if (!radar) return null;
  const { counts, hot_alerts } = radar;

  return (
    <div className="rounded-xl border border-rose-500/25 bg-gradient-to-br from-[#16121a] via-[#12141a] to-[#11151d] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-rose-500/20 text-rose-300">
            <Flame className="h-3.5 w-3.5" />
          </span>
          <div>
            <div className="text-xs font-bold text-white">
              Radar Sự cố &amp; Điểm nóng (Nhìn thấy trong 3 giây)
            </div>
            <div className="text-[11px] text-slate-400">
              Bấm trực tiếp vào thẻ đỏ/cam để mở hồ sơ sự kiện &amp; bằng chứng ở cột phải
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            onClick={() => onQuickFilter('issues')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/45 bg-rose-500/15 hover:bg-rose-500/25 px-2.5 py-1 font-semibold text-rose-200 transition"
          >
            <AlertOctagon className="h-3.5 w-3.5 text-rose-400" />
            Issue / Cần xử lý: <span className="font-mono font-bold">{fmtNum(counts.issues_open)}</span>
          </button>
          <button
            onClick={() => onQuickFilter('holds')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1 font-semibold text-amber-200 transition"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
            Đang chặn (HOLD): <span className="font-mono font-bold">{fmtNum(counts.holds)}</span>
          </button>
          <button
            onClick={() => onQuickFilter('verified')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 px-2.5 py-1 font-semibold text-emerald-200 transition"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Đã kiểm chứng: <span className="font-mono font-bold">{fmtNum(counts.verified)}</span>
          </button>
          <button
            onClick={() => onQuickFilter('all')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 px-2.5 py-1 font-medium text-sky-200 transition"
          >
            <Zap className="h-3.5 w-3.5 text-sky-400" />
            Đang chạy: <span className="font-mono font-bold">{fmtNum(counts.active)}</span>
          </button>
        </div>
      </div>

      {hot_alerts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
          {hot_alerts.slice(0, 8).map((a) => {
            const isHold = a.current_state === 'HOLD' || a.current_state === 'BLOCKED';
            const badge = stateBadge(a.current_state);
            return (
              <button
                key={a.canonical_entity}
                onClick={() => onSelectEntity(a.canonical_entity)}
                className={`group text-left rounded-lg border p-2.5 transition ${
                  isHold
                    ? 'border-amber-500/40 bg-amber-500/10 hover:border-amber-400/70'
                    : 'border-rose-500/35 bg-rose-500/10 hover:border-rose-400/70'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        isHold ? 'bg-amber-400' : 'bg-rose-400 animate-pulse'
                      }`}
                    />
                    <span className="truncate font-mono text-xs font-bold text-white group-hover:text-orange-200">
                      {a.entity_name}
                    </span>
                  </div>
                  <span className="shrink-0 rounded bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
                    ×{a.total_cards}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-1 text-[10px]">
                  <span className={`rounded border px-1.5 py-0.2 font-medium ${badge.cls}`}>
                    {badge.label}
                  </span>
                  <span className="font-mono text-slate-400">{a.valid_at_ict.slice(0, 10)}</span>
                </div>
                <p className="mt-1.5 line-clamp-1 text-[11px] text-slate-300">
                  {a.evidence_quote || a.source_title || a.canonical_entity}
                </p>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          Không có sự cố đỏ hoặc điểm chặn HOLD nào đang mở.
        </div>
      )}
    </div>
  );
};

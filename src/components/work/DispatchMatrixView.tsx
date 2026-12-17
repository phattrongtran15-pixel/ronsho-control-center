import React from 'react';
import { CheckCircle2, Play, ShieldAlert } from 'lucide-react';
import { QUADRANT_META, STATION_BY_KEY, shortWid, type EnrichedWorkItem, type QuadrantCode } from './workBoardModel';
import { TimelineBadge } from './WorkMultiViews';
interface DispatchMatrixViewProps { items: EnrichedWorkItem[]; onInspect: (wid: string) => void; onQuickAction: (wid: string, act: string, reason: string) => void; onUpdateQuadrant: (item: EnrichedWorkItem, nextQuad: QuadrantCode) => void; }
const QUAD_ORDER: QuadrantCode[] = ['Q1','Q2','Q3','Q4'];
const QSTY: Record<QuadrantCode, { b: string; h: string; pill: string }> = { Q1: { b: 'border-red-500/35', h: 'bg-red-500/10', pill: 'bg-red-500/20 text-red-300 border-red-500/40' }, Q2: { b: 'border-amber-500/35', h: 'bg-amber-500/10', pill: 'bg-amber-500/20 text-amber-300 border-amber-500/40' }, Q3: { b: 'border-sky-500/35', h: 'bg-sky-500/10', pill: 'bg-sky-500/20 text-sky-300 border-sky-500/40' }, Q4: { b: 'border-emerald-500/35', h: 'bg-emerald-500/10', pill: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' } };
export const DispatchMatrixView: React.FC<DispatchMatrixViewProps> = ({ items, onInspect, onQuickAction, onUpdateQuadrant }) => {
  const total = Math.max(1, items.length);
  const byQ: Record<QuadrantCode, EnrichedWorkItem[]> = { Q1: [], Q2: [], Q3: [], Q4: [] };
  items.forEach((w) => byQ[w.quadrantCode].push(w));
  return (
    <div className="flex-1 min-h-0 overflow-y-auto pr-1 pb-20 md:pb-2">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {QUAD_ORDER.map((qCode) => {
          const meta = QUADRANT_META[qCode]; const sty = QSTY[qCode]; const list = byQ[qCode]; const pct = Math.round((list.length / total) * 100);
          return (
            <div key={qCode} className={`rounded-xl border ${sty.b} bg-[var(--bg-surface)] flex flex-col overflow-hidden min-h-[260px] max-h-[520px]`}>
              <div className={`shrink-0 px-3.5 py-2.5 border-b border-[var(--border-hairline)] ${sty.h} flex items-center justify-between gap-2`}>
                <div className="min-w-0"><div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: meta.hex }} /><strong className="text-[12.5px] text-[var(--text-primary)] truncate">{meta.label}</strong><span className="text-[10.5px] text-[var(--text-muted)] hidden sm:inline">· {meta.desc}</span></div><div className="text-[10.5px] text-[var(--text-secondary)] mt-0.5 truncate">{meta.ownerHint}</div></div>
                <div className="text-right shrink-0"><div className="font-mono-tech text-[18px] font-extrabold leading-none" style={{ color: meta.hex }}>{list.length}</div><div className="font-mono-tech text-[9.5px] text-[var(--text-muted)]">{pct}% tổng</div></div>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
                {list.length === 0 ? (<div className="h-full min-h-[110px] flex items-center justify-center text-[11.5px] text-[var(--text-muted)]">Không có việc ở ô {qCode}.</div>) : list.map((w) => { const stM = STATION_BY_KEY.get(w.station); return (
                  <div key={w.work_id} onClick={() => onInspect(w.work_id)} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] p-2.5 cursor-pointer transition-all space-y-1.5">
                    <div className="flex items-start justify-between gap-2"><div className="text-[11.5px] font-semibold text-[var(--text-primary)] leading-snug line-clamp-2" title={w.displayTitle}>{w.displayTitle}</div><span className="shrink-0 px-1.5 py-0.5 rounded text-[9.5px] font-mono-tech font-bold border border-[var(--border-hairline)] bg-[var(--bg-surface)]" style={{ color: stM?.accentHex }}>{stM?.shortLabel || w.station}</span></div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-tech text-[var(--text-muted)]"><span className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)]">{w.categoryLabel}</span><span>{w.ownerNormalized}</span><span>· {shortWid(w.work_id)}</span><TimelineBadge item={w} /></div>
                    {w.cleanBlocker && (<div className="px-2 py-1 rounded bg-red-500/12 border border-red-500/30 text-[10px] text-red-300 flex items-center gap-1.5"><ShieldAlert className="w-3 h-3 shrink-0" /><span className="truncate">{w.cleanBlocker}</span></div>)}
                    <div className="pt-1.5 border-t border-dashed border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-0.5 text-[9.5px] font-mono-tech"><span className="text-[var(--text-muted)] mr-1">Chuyển:</span>{QUAD_ORDER.map((tq) => (<button key={tq} type="button" data-compact-touch="true" disabled={tq === qCode} onClick={() => onUpdateQuadrant(w, tq)} className={`px-1.5 py-0.5 rounded border font-bold transition-colors ${tq === qCode ? QSTY[tq].pill + ' cursor-default' : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] cursor-pointer'}`}>{tq}</button>))}</div>
                      <div className="inline-flex items-center gap-1">{(w.station === 'accept' || w.station === 'verify') && (<button type="button" data-compact-touch="true" onClick={() => onQuickAction(w.work_id, 'ACCEPT', 'MATRIX_ACCEPT')} className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"><CheckCircle2 className="w-3 h-3" /><span>Phê duyệt</span></button>)}{(w.station === 'block' || w.station === 'hold' || w.station === 'demand') && (<button type="button" data-compact-touch="true" onClick={() => onQuickAction(w.work_id, 'RESUME', 'MATRIX_RESUME')} className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-sky-300 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"><Play className="w-3 h-3" /><span>Chạy tiếp</span></button>)}</div>
                    </div>
                  </div>
                ); })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

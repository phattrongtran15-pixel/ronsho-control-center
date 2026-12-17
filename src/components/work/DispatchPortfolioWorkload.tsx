import React from 'react';
import { ArrowUpRight, Cpu, ShieldCheck, UserCheck } from 'lucide-react';
import { shortWid, type EnrichedWorkItem } from './workBoardModel';
export const DispatchPortfolioView: React.FC<{ items: EnrichedWorkItem[]; onDrillDomain: (domain: string) => void }> = ({ items, onDrillDomain }) => {
  const byDom = new Map<string, EnrichedWorkItem[]>();
  items.forEach((w) => { const a = byDom.get(w.categoryLabel) || []; a.push(w); byDom.set(w.categoryLabel, a); });
  const list = Array.from(byDom.entries()).sort((a, b) => b[1].length - a[1].length);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto pr-1 pb-20 md:pb-2"><div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {list.map(([dom, arr]) => {
        const tot = Math.max(1, arr.length);
        const ship = arr.filter((x) => x.station === 'ship').length;
        const qc = arr.filter((x) => ['done','verify','accept'].includes(x.station)).length;
        const run = arr.filter((x) => ['in_process','hold'].includes(x.station)).length;
        const blk = arr.filter((x) => x.station === 'block').length;
        const dmd = arr.filter((x) => x.station === 'demand').length;
        const q1 = arr.filter((x) => x.quadrantCode === 'Q1' && x.station !== 'ship').length;
        const steps = arr.reduce((s, x) => s + x.traceSteps, 0);
        const shipPct = Math.round((ship / tot) * 100);
        const qcPct = Math.round((qc / tot) * 100);
        const runPct = Math.round((run / tot) * 100);
        const blkPct = Math.round((blk / tot) * 100);
        const health = blk > 0 ? { lbl: 'Có điểm chặn', cls: 'bg-red-500/15 text-red-300 border-red-500/40' } : shipPct >= 40 ? { lbl: 'Tiến độ tốt', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' } : { lbl: 'Cần đẩy kiểm định', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40' };
        return (
          <button key={dom} type="button" onClick={() => onDrillDomain(dom)} className="text-left rounded-xl border border-[var(--border-hairline)] hover:border-[var(--accent-primary)] bg-[var(--bg-surface)] p-3.5 space-y-3 transition-all cursor-pointer group">
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="flex items-center gap-1.5"><strong className="text-[13px] text-[var(--text-primary)] truncate group-hover:text-[var(--accent-kicker)]">{dom}</strong><ArrowUpRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-kicker)] shrink-0" /></div><div className="text-[10.5px] text-[var(--text-muted)] mt-0.5">Tổng {arr.length} việc · {q1} nóng Q1{steps > 0 ? ` · ${steps} bước AI` : ''}</div></div><span className={`px-2 py-0.5 rounded-full border text-[9.5px] font-bold shrink-0 ${health.cls}`}>{health.lbl}</span></div>
            <div className="space-y-1"><div className="flex items-center justify-between font-mono-tech text-[10.5px]"><span className="text-emerald-400 font-bold">{shipPct}% Nghiệm thu ({ship}/{arr.length})</span><span className="text-[var(--text-muted)]">{qc} chờ KĐ/duyệt</span></div><div className="w-full h-2 rounded-full bg-[var(--bg-canvas)] overflow-hidden flex"><div className="h-full bg-emerald-500" style={{ width: `${shipPct}%` }} /><div className="h-full bg-amber-400" style={{ width: `${qcPct}%` }} /><div className="h-full bg-sky-500" style={{ width: `${runPct}%` }} /><div className="h-full bg-red-500" style={{ width: `${blkPct}%` }} /></div></div>
            <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]"><div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] py-1.5"><div className="font-mono-tech text-[14px] font-bold text-[var(--text-secondary)]">{dmd}</div><div className="text-[var(--text-muted)]">Tiếp nhận</div></div><div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] py-1.5"><div className="font-mono-tech text-[14px] font-bold text-sky-400">{run}</div><div className="text-[var(--text-muted)]">Đang xử lý</div></div><div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] py-1.5"><div className="font-mono-tech text-[14px] font-bold text-amber-400">{qc}</div><div className="text-[var(--text-muted)]">Kiểm định</div></div><div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] py-1.5"><div className="font-mono-tech text-[14px] font-bold text-emerald-400">{ship}</div><div className="text-[var(--text-muted)]">Nghiệm thu</div></div></div>
          </button>
        );
      })}
    </div></div>
  );
};

export const DispatchWorkloadRaciView: React.FC<{ items: EnrichedWorkItem[]; onInspect: (wid: string) => void; onDrillOwner: (owner: string) => void }> = ({ items, onInspect, onDrillOwner }) => {
  const byOwn = new Map<string, { owner: string; total: number; active: number; qc: number; ship: number; blk: number; cost: string }>();
  items.forEach((w) => { const ow = w.ownerNormalized; const c = byOwn.get(ow) || { owner: ow, total: 0, active: 0, qc: 0, ship: 0, blk: 0, cost: w.costTierLabel }; c.total++; if (w.station === 'ship') c.ship++; else if (w.station === 'block') c.blk++; else if (['done','verify','accept'].includes(w.station)) c.qc++; else c.active++; byOwn.set(ow, c); });
  const owners = Array.from(byOwn.values()).sort((a, b) => b.total - a.total);
  const maxLoad = Math.max(1, ...owners.map((o) => o.active + o.qc + o.blk));
  return (
    <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1 pb-20 md:pb-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {owners.slice(0, 8).map((o) => { const open = o.active + o.qc + o.blk; const loadPct = Math.min(100, Math.round((open / maxLoad) * 100)); const overload = open >= 25; return (
          <button key={o.owner} type="button" onClick={() => onDrillOwner(o.owner)} className="text-left rounded-xl border border-[var(--border-hairline)] hover:border-[var(--accent-primary)] bg-[var(--bg-surface)] p-3 space-y-2 cursor-pointer transition-all">
            <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-1.5 min-w-0"><Cpu className="w-3.5 h-3.5 text-sky-400 shrink-0" /><span className="font-mono-tech text-[11.5px] font-bold text-[var(--text-primary)] truncate">{o.owner}</span></div><span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${overload ? 'bg-red-500/15 text-red-300 border-red-500/35' : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'}`}>{overload ? 'Tải cao' : 'Ổn định'}</span></div>
            <div className="space-y-1"><div className="flex justify-between font-mono-tech text-[10px] text-[var(--text-muted)]"><span>Mở: <strong className="text-[var(--text-primary)]">{open}</strong> · Xong: <strong className="text-emerald-400">{o.ship}</strong></span><span>{o.cost}</span></div><div className="w-full h-1.5 rounded-full bg-[var(--bg-canvas)] overflow-hidden"><div className={`h-full rounded-full ${overload ? 'bg-amber-500' : 'bg-sky-500'}`} style={{ width: `${loadPct}%` }} /></div></div>
          </button>
        ); })}
      </div>
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-3.5 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-[11px]"><strong className="text-[var(--text-primary)]">Ma trận Phối hợp Con người – AI (RACI)</strong><div className="flex items-center gap-3 text-[10px] text-[var(--text-muted)]"><span className="inline-flex items-center gap-1"><Cpu className="w-3 h-3 text-sky-400" />R: AI Thực thi</span><span className="inline-flex items-center gap-1"><UserCheck className="w-3 h-3 text-[var(--accent-kicker)]" />A: Anh Ron (T4)</span><span className="inline-flex items-center gap-1"><ShieldCheck className="w-3 h-3 text-purple-400" />C: Kiểm định GP-07</span></div></div>
        <div className="overflow-x-auto"><table className="w-full text-left border-collapse text-[11.5px]"><thead className="bg-[var(--bg-canvas)] text-[10px] uppercase text-[var(--text-muted)] border-b border-[var(--border-hairline)]"><tr><th className="py-2 px-3">Đầu việc &amp; Lĩnh vực</th><th className="py-2 px-3">R · Thực thi</th><th className="py-2 px-3">A · Phê duyệt</th><th className="py-2 px-3">C · Kiểm định GP-07</th><th className="py-2 px-3">I · Phiên trao đổi</th></tr></thead><tbody className="divide-y divide-[var(--border-hairline)]">{items.slice(0, 120).map((w) => (<tr key={w.work_id} onClick={() => onInspect(w.work_id)} className="hover:bg-[var(--bg-hover)] cursor-pointer"><td className="py-2 px-3 max-w-[300px]"><div className="font-semibold text-[var(--text-primary)] truncate">{w.displayTitle}</div><div className="font-mono-tech text-[10px] text-[var(--text-muted)]">{shortWid(w.work_id)} · {w.categoryLabel}</div></td><td className="py-2 px-3 font-mono-tech text-[10.5px]"><span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400 border border-sky-500/35 font-bold mr-1.5">R</span>{w.ownerNormalized}</td><td className="py-2 px-3 font-mono-tech text-[10.5px]"><span className="px-1.5 py-0.5 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] border border-[var(--accent-primary)]/40 font-bold mr-1.5">A</span>Anh Ron (T4)</td><td className="py-2 px-3 font-mono-tech text-[10.5px]"><span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-400 border border-purple-500/35 font-bold mr-1.5">C</span>{w.effectiveVerifier}</td><td className="py-2 px-3 font-mono-tech text-[10px] text-[var(--text-muted)]">{w.chat_binding || 'Sổ A2A'}</td></tr>))}</tbody></table></div>
      </div>
    </div>
  );
};

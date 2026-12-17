import React from 'react';
import { DispatchGanttView } from './DispatchGanttView';
import { DispatchKpiView } from './DispatchKpiView';
import { DispatchMatrixView } from './DispatchMatrixView';
import { DispatchPortfolioView, DispatchWorkloadRaciView } from './DispatchPortfolioWorkload';
import { DispatchTableView } from './DispatchTableView';
import { shortWid, type EnrichedWorkItem, type QuadrantCode, type StationKey, type WorkViewMode } from './workBoardModel';
interface WorkMultiViewsProps {
  mode: Exclude<WorkViewMode, 'kanban'>;
  items: EnrichedWorkItem[];
  selectedByCol: Record<StationKey, Set<string>>;
  onInspect: (wid: string) => void;
  onToggleCard: (col: StationKey, wid: string, checked: boolean, shiftKey: boolean) => void;
  onToggleCol: (col: StationKey, checked: boolean) => void;
  onQuickAction: (wid: string, act: string, reason: string) => void;
  onPushVerifier: (wid: string) => void;
  onColBulk: (col: StationKey, act: string) => void;
  onUpdateQuadrant: (item: EnrichedWorkItem, nextQuad: QuadrantCode) => void;
  onDrillDomain: (domain: string) => void;
  onDrillOwner: (owner: string) => void;
  onDrillStation: (st: StationKey) => void;
  dbSummary?: { totalWorks: number; accepted: number };
}
export const TimelineBadge: React.FC<{ item: EnrichedWorkItem }> = ({ item }) => {
  const cls = item.timelineState === 'REALTIME' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40' : item.timelineState === 'LATE' ? 'bg-red-500/15 text-red-400 border-red-500/40' : item.timelineState === 'SHIPPED' ? 'bg-green-500/15 text-green-400 border-green-500/40' : 'bg-sky-500/15 text-sky-400 border-sky-500/40';
  return (<span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] font-mono-tech font-bold whitespace-nowrap ${cls}`} title={`Leadtime: ${item.leadtimeHours}h · Hạn: ${item.dueVn}`}><span className={`w-1.5 h-1.5 rounded-full bg-current ${item.timelineState === 'REALTIME' ? 'animate-pulse' : ''}`} />{item.timelineLabel}</span>);
};
export const LeadtimeBar: React.FC<{ item: EnrichedWorkItem }> = ({ item }) => {
  const fill = item.timelineState === 'REALTIME' ? 'bg-emerald-500' : item.timelineState === 'LATE' ? 'bg-red-500' : item.timelineState === 'SHIPPED' ? 'bg-green-500' : 'bg-sky-500';
  return (<div className="w-full h-1 rounded-full bg-[var(--bg-elevated)] overflow-hidden" title={`Đã dùng ${item.timelinePct}% (${item.elapsedHours}h / ${item.leadtimeHours}h)`}><div className={`h-full rounded-full ${fill}`} style={{ width: `${item.timelinePct}%` }} /></div>);
};
export const WorkMultiViews: React.FC<WorkMultiViewsProps> = ({ mode, items, selectedByCol, onInspect, onToggleCard, onToggleCol, onQuickAction, onPushVerifier, onColBulk, onUpdateQuadrant, onDrillDomain, onDrillOwner, onDrillStation, dbSummary }) => {
  if (!items.length) return (<div className="flex-1 flex items-center justify-center text-[12.5px] text-[var(--text-muted)]">Không có đầu việc nào khớp bộ lọc hiện tại.</div>);
  if (mode === 'table') return <DispatchTableView items={items} selectedByCol={selectedByCol} onInspect={onInspect} onToggleCard={onToggleCard} onToggleCol={onToggleCol} onQuickAction={onQuickAction} onPushVerifier={onPushVerifier} onColBulk={onColBulk} onUpdateQuadrant={onUpdateQuadrant} />;
  if (mode === 'matrix') return <DispatchMatrixView items={items} onInspect={onInspect} onQuickAction={onQuickAction} onUpdateQuadrant={onUpdateQuadrant} />;
  if (mode === 'gantt') return <DispatchGanttView items={items} onInspect={onInspect} />;
  if (mode === 'timeline') return <DispatchPortfolioView items={items} onDrillDomain={onDrillDomain} />;
  if (mode === 'raci') return <DispatchWorkloadRaciView items={items} onInspect={onInspect} onDrillOwner={onDrillOwner} />;
  if (mode === 'kpi') return <DispatchKpiView items={items} dbSummary={dbSummary} onDrillOwner={onDrillOwner} onDrillStation={onDrillStation} />;
  if (mode === 'issues') {
    const issues = items.filter((w) => w.station === 'block' || Boolean(w.cleanBlocker) || w.fault_flag || w.isOverdueWarning);
    const selSet = selectedByCol.block;
    return (
      <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--border-hairline)] border-l-4 border-l-red-500 bg-[var(--bg-surface)] text-[11px]"><label className="inline-flex items-center gap-2 font-bold text-[var(--text-primary)] cursor-pointer"><input type="checkbox" checked={issues.length > 0 && selSet.size === issues.length} onChange={(e) => onToggleCol('block', e.target.checked)} />Chọn tất cả sự cố ({selSet.size}/{issues.length})</label><div className="flex items-center gap-2"><button type="button" data-compact-touch="true" onClick={() => onColBulk('block', 'RESUME')} className="px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 font-semibold cursor-pointer">Gỡ &amp; Chạy tiếp</button><button type="button" data-compact-touch="true" onClick={() => onColBulk('block', 'CANCEL_ARCHIVE')} className="px-2.5 py-1 rounded bg-red-500/15 text-red-400 border border-red-500/35 font-semibold cursor-pointer">Đóng / Hủy</button></div></div>
        <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pb-16 md:pb-0"><table className="w-full text-left border-collapse text-[11.5px]"><thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] text-[10px] uppercase text-[var(--text-muted)] border-b border-[var(--border-hairline)]"><tr><th className="py-2 px-2.5 w-8" /><th className="py-2 px-2.5">Mức độ</th><th className="py-2 px-2.5">Đầu việc gặp sự cố</th><th className="py-2 px-2.5">Nguyên nhân</th><th className="py-2 px-2.5">Nhân sự AI</th><th className="py-2 px-2.5 text-right">Khắc phục</th></tr></thead><tbody className="divide-y divide-[var(--border-hairline)]">{issues.map((w) => (<tr key={w.work_id} onClick={() => onInspect(w.work_id)} className="hover:bg-[var(--bg-hover)] cursor-pointer"><td className="py-2 px-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={selSet.has(w.work_id)} onChange={(e) => onToggleCard('block', w.work_id, e.target.checked, (e.nativeEvent as MouseEvent).shiftKey)} /></td><td className="py-2 px-2.5"><span className={`px-1.5 py-0.5 rounded font-mono-tech text-[10px] font-bold border ${w.station === 'block' ? 'bg-red-500/20 text-red-300 border-red-500/40' : 'bg-amber-500/15 text-amber-300 border-amber-500/35'}`}>{w.station === 'block' ? 'Bị chặn thật' : w.fault_flag ? 'Lỗi nghiêm trọng' : 'Quá hạn >24h'}</span></td><td className="py-2 px-2.5 max-w-[300px]"><div className="font-semibold text-[var(--text-primary)] truncate">{w.displayTitle}</div><div className="font-mono-tech text-[10px] text-[var(--text-muted)]">{shortWid(w.work_id)} · {w.age_label}</div></td><td className="py-2 px-2.5 text-red-400 font-mono-tech text-[10.5px] max-w-[230px] truncate">{w.cleanBlocker || 'Mở quá 24 giờ chưa cập nhật'}</td><td className="py-2 px-2.5 font-mono-tech text-[10.5px]">{w.ownerNormalized}</td><td className="py-2 px-2.5 text-right space-x-1.5" onClick={(e) => e.stopPropagation()}><button type="button" data-compact-touch="true" onClick={() => onQuickAction(w.work_id, 'RESUME', 'ISSUE_UNBLOCK')} className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10.5px] font-semibold cursor-pointer">Gỡ &amp; Chạy</button><button type="button" data-compact-touch="true" onClick={() => onInspect(w.work_id)} className="px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10.5px] cursor-pointer">Chi tiết</button></td></tr>))}</tbody></table></div>
      </div>
    );
  }
  const groups = [
    { key: 'URGENT', hex: '#ef4444', title: 'Ưu tiên Ron quyết ngay (Chờ duyệt GP-07 · Bị chặn)', list: items.filter((w) => w.station === 'accept' || w.station === 'block' || (w.quadrantCode === 'Q1' && w.station !== 'ship')) },
    { key: 'ACTIVE', hex: '#38bdf8', title: 'Đang thực thi & Kiểm định', list: items.filter((w) => ['in_process','done','verify'].includes(w.station) && w.quadrantCode !== 'Q1') },
    { key: 'QUEUE', hex: '#f59e0b', title: 'Chờ phân bổ & Tạm hoãn', list: items.filter((w) => ['demand','hold'].includes(w.station) && w.quadrantCode !== 'Q1') },
    { key: 'SHIP', hex: '#22c55e', title: 'Đã nghiệm thu & Hoàn tất', list: items.filter((w) => w.station === 'ship') },
  ];
  return (
    <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1 pb-20 md:pb-2">{groups.filter((g) => g.list.length > 0).map((g) => (<details key={g.key} open={g.key !== 'SHIP'} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden" style={{ borderLeftWidth: 4, borderLeftColor: g.hex }}><summary className="cursor-pointer select-none px-3.5 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex items-center justify-between text-[11.5px] font-bold"><span>{g.title}</span><span className="font-mono-tech text-[var(--text-muted)]">{g.list.length} việc</span></summary><div className="divide-y divide-[var(--border-hairline)]">{g.list.map((w) => { const isShip = w.station === 'ship'; return (<div key={w.work_id} onClick={() => onInspect(w.work_id)} className={`px-3.5 py-2 flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)] cursor-pointer ${isShip ? 'opacity-65' : ''}`}><div className="flex items-start gap-2.5 min-w-0 flex-1"><input type="checkbox" checked={isShip} disabled={isShip} className="mt-1" onClick={(e) => e.stopPropagation()} onChange={(e) => { if (e.target.checked && window.confirm(`Xác nhận Phê duyệt nghiệm thu việc ${shortWid(w.work_id)}?`)) onQuickAction(w.work_id, 'ACCEPT', 'TODO_CHECK_SHIP'); }} /><div className="min-w-0 flex-1"><div className={`text-[12px] font-semibold text-[var(--text-primary)] truncate ${isShip ? 'line-through' : ''}`}>{w.displayTitle}</div><div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] font-mono-tech text-[var(--text-muted)]"><span>{w.quadrantCode}</span><span>· {w.categoryLabel}</span><span>· {w.ownerNormalized}</span><TimelineBadge item={w} /></div></div></div><div className="shrink-0" onClick={(e) => e.stopPropagation()}>{w.station === 'accept' ? (<button type="button" data-compact-touch="true" onClick={() => onQuickAction(w.work_id, 'ACCEPT', 'TODO_SHIP')} className="px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10.5px] font-bold cursor-pointer">Phê duyệt</button>) : w.station === 'done' ? (<button type="button" data-compact-touch="true" onClick={() => onPushVerifier(w.work_id)} className="px-2.5 py-1 rounded bg-sky-500/15 text-sky-400 border border-sky-500/35 text-[10.5px] font-bold cursor-pointer">Đẩy kiểm định</button>) : null}</div></div>); })}</div></details>))}</div>
  );
};

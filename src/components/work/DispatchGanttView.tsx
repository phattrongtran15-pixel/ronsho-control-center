import React, { useMemo, useState } from 'react';
import { STATIONS, fmtShortDate, fmtVnShort, type EnrichedWorkItem } from './workBoardModel';
type GanttWindow = '24H' | '7D' | '14D' | '30D' | 'ALL';
type GanttDataMode = 'ACTIVE' | 'HOT' | 'ALL';
type GanttGroupBy = 'NONE' | 'STATION' | 'DOMAIN' | 'OWNER';
interface DispatchGanttViewProps { items: EnrichedWorkItem[]; onInspect: (wid: string) => void; }
const WINDOW_SEC: Record<Exclude<GanttWindow, 'ALL'>, number> = { '24H': 86400, '7D': 604800, '14D': 1209600, '30D': 2592000 };
const TIMELINE_VI_TAG: Record<EnrichedWorkItem['timelineState'], string> = { REALTIME: 'Chạy', ONTIME: 'Đúng hạn', LATE: 'Quá hạn', SHIPPED: 'Xong' };
const STATION_LABEL = new Map(STATIONS.map((s) => [s.key, s.label]));
export const DispatchGanttView: React.FC<DispatchGanttViewProps> = ({ items, onInspect }) => {
  const [windowMode, setWindowMode] = useState<GanttWindow>('7D');
  const [dataMode, setDataMode] = useState<GanttDataMode>('ACTIVE');
  const [groupBy, setGroupBy] = useState<GanttGroupBy>('NONE');
  const nowSec = Math.floor(Date.now() / 1000);
  const scoped = useMemo(() => {
    const mf = items.filter((w) => dataMode === 'ACTIVE' ? w.station !== 'ship' : dataMode === 'HOT' ? (w.quadrantCode === 'Q1' || w.station === 'block' || w.timelineState === 'LATE' || w.station === 'accept') : true);
    const tf = windowMode === 'ALL' ? mf : mf.filter((w) => { const c = nowSec - WINDOW_SEC[windowMode]; return w.updatedTs >= c || w.dueTs >= c; });
    return [...tf].sort((a, b) => b.updatedTs - a.updatedTs).slice(0, 120);
  }, [items, dataMode, windowMode, nowSec]);
  const groups = useMemo(() => {
    if (groupBy === 'NONE') return [{ key: 'ALL', label: '', rows: scoped }];
    const m = new Map<string, { key: string; label: string; rows: EnrichedWorkItem[] }>();
    for (const w of scoped) {
      const k = groupBy === 'STATION' ? w.station : groupBy === 'DOMAIN' ? w.categoryLabel : w.ownerNormalized;
      const lbl = groupBy === 'STATION' ? (STATION_LABEL.get(w.station) || w.station) : k;
      const cur = m.get(k) || { key: k, label: lbl, rows: [] }; cur.rows.push(w); m.set(k, cur);
    }
    return Array.from(m.values()).sort((a, b) => b.rows.length - a.rows.length);
  }, [scoped, groupBy]);
  const { minTs, totalSpan, nowPct, ticks } = useMemo(() => {
    const fb = windowMode === 'ALL' ? 1209600 : WINDOW_SEC[windowMode];
    let mn = windowMode === 'ALL' && scoped.length ? Math.min(...scoped.map((w) => w.createdTs)) : nowSec - fb;
    let mx = Math.max(nowSec + 21600, ...(scoped.length ? scoped.map((w) => w.dueTs) : [nowSec + 21600]));
    if (windowMode !== 'ALL') { mn = nowSec - WINDOW_SEC[windowMode]; mx = nowSec + Math.max(14400, Math.floor(WINDOW_SEC[windowMode] * 0.08)); }
    else { const sp = Math.max(86400, mx - mn); mn -= Math.floor(sp * 0.03); mx += Math.floor(sp * 0.03); }
    const ts = Math.max(3600, mx - mn);
    const np = Math.min(100, Math.max(0, ((nowSec - mn) / ts) * 100));
    const tks = Array.from({ length: 6 }, (_, i) => { const t = mn + Math.floor((ts * i) / 5); return windowMode === '24H' ? fmtVnShort(t) : fmtShortDate(t); });
    return { minTs: mn, totalSpan: ts, nowPct: np, ticks: tks };
  }, [scoped, windowMode, nowSec]);
  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
      <div className="shrink-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <strong className="text-[var(--text-primary)] mr-1">Gantt ({scoped.length}/{items.length} việc)</strong>
          <div className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 gap-0.5 font-mono-tech text-[10px] font-bold">
            {([['24H','24h'],['7D','7 ngày'],['14D','14 ngày'],['30D','30 ngày'],['ALL','Tất cả']] as const).map(([wk, lbl]) => (<button key={wk} type="button" data-compact-touch="true" onClick={() => setWindowMode(wk)} className={`h-6 px-2 rounded cursor-pointer transition-colors ${windowMode === wk ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>{lbl}</button>))}
          </div>
          <select aria-label="Chế độ dữ liệu Gantt" data-compact-touch="true" value={dataMode} onChange={(e) => setDataMode(e.target.value as GanttDataMode)} className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer"><option value="ACTIVE">Dữ liệu: Đang hoạt động</option><option value="HOT">Dữ liệu: Nóng &amp; Quá hạn</option><option value="ALL">Dữ liệu: Tất cả gồm lịch sử</option></select>
          <select aria-label="Nhóm dòng Gantt" data-compact-touch="true" value={groupBy} onChange={(e) => setGroupBy(e.target.value as GanttGroupBy)} className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"><option value="NONE">Nhóm dòng: Không nhóm</option><option value="STATION">Nhóm theo: 8 Trạm</option><option value="DOMAIN">Nhóm theo: Lĩnh vực</option><option value="OWNER">Nhóm theo: Nhân sự AI</option></select>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-[10.5px] font-medium text-[var(--text-secondary)]"><span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />Đang chạy</span><span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500" />Đúng hạn</span><span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" />Quá hạn</span><span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-600" />Hoàn thành</span></div>
      </div>
      {scoped.length === 0 ? (
        <div className="flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col items-center justify-center gap-2 p-6 text-center text-[12px] text-[var(--text-muted)]"><div>Không có đầu việc nào cập nhật trong khung thời gian &amp; chế độ dữ liệu đã chọn.</div><div className="flex items-center gap-2"><button type="button" data-compact-touch="true" onClick={() => setWindowMode('30D')} className="h-7 px-3 rounded-md border border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/12 text-[var(--accent-kicker)] text-[11px] font-semibold cursor-pointer">Mở khung 30 ngày</button><button type="button" data-compact-touch="true" onClick={() => { setWindowMode('ALL'); setDataMode('ALL'); }} className="h-7 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-[11px] font-semibold cursor-pointer">Xem toàn bộ dữ liệu</button></div></div>
      ) : (
        <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pb-14 md:pb-0"><div className="min-w-[820px]">
          <div className="sticky top-0 z-20 flex border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[10px] font-bold uppercase text-[var(--text-muted)]"><div className="sticky left-0 z-30 w-[210px] sm:w-[270px] shrink-0 px-3 py-2 border-r border-[var(--border-hairline)] bg-[var(--bg-elevated)]">Đầu việc · Mới cập nhật trước</div><div className="flex-1 min-w-[560px] grid grid-cols-6">{ticks.map((t, i) => (<div key={i} className="px-2.5 py-2 border-l border-dashed border-[var(--border-hairline)] font-mono-tech whitespace-nowrap">{t}</div>))}</div></div>
          <div className="divide-y divide-[var(--border-hairline)]">{groups.map((grp) => (<React.Fragment key={grp.key}>{grp.label && (<div className="px-3 py-1.5 bg-[var(--bg-elevated)]/65 text-[10.5px] font-bold text-[var(--accent-kicker)] flex items-center justify-between"><span>{grp.label}</span><span className="font-mono-tech text-[var(--text-muted)]">{grp.rows.length} việc</span></div>)}{grp.rows.map((w) => { const sTs = Math.max(minTs, Math.min(w.createdTs, w.updatedTs)); const eTs = Math.max(sTs + 1800, w.dueTs, w.updatedTs); const lp = Math.min(92, Math.max(0, ((sTs - minTs) / totalSpan) * 100)); const rp = Math.min(100, Math.max(lp + 7, ((eTs - minTs) / totalSpan) * 100)); const wp = Math.max(7, rp - lp); const bc = w.timelineState === 'REALTIME' ? 'bg-emerald-500' : w.timelineState === 'LATE' ? 'bg-red-500' : w.timelineState === 'SHIPPED' ? 'bg-green-600' : 'bg-sky-500'; return (<div key={w.work_id} onClick={() => onInspect(w.work_id)} className="flex items-center hover:bg-[var(--bg-hover)] cursor-pointer min-h-[44px]"><div className="sticky left-0 z-10 w-[210px] sm:w-[270px] shrink-0 px-3 py-1.5 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] min-w-0"><div className="text-[11px] font-semibold text-[var(--text-primary)] truncate" title={w.displayTitle}>{w.displayTitle}</div><div className="font-mono-tech text-[9.5px] text-[var(--text-muted)] truncate">{w.quadrantCode} · {w.ownerNormalized} · {w.age_label}</div></div><div className="relative flex-1 min-w-[560px] h-10 bg-[linear-gradient(90deg,transparent_0,transparent_calc(16.666%-1px),var(--border-hairline)_calc(16.666%-1px),var(--border-hairline)_16.666%)] bg-[length:100%_100%]"><div className="absolute top-0 bottom-0 w-0.5 bg-[var(--accent-primary)] z-10 pointer-events-none" style={{ left: `${nowPct}%` }} /><div className={`absolute top-2 h-6 rounded-md px-2 text-[10px] font-mono-tech font-bold text-white flex items-center justify-between gap-1.5 overflow-hidden whitespace-nowrap shadow-sm min-w-[64px] ${bc}`} style={{ left: `${lp}%`, width: `${wp}%` }} title={`${w.displayTitle} | Hạn: ${w.dueVn} | ${w.timelineLabel}`}><span>{w.progress_pct || 0}%</span><span className="opacity-95 text-[9px]">{TIMELINE_VI_TAG[w.timelineState]}</span></div></div></div>); })}</React.Fragment>))}</div>
        </div></div>
      )}
    </div>
  );
};

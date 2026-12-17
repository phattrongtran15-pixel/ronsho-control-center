import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
interface Props { excludeCompleted: boolean; includeCancelled: boolean; excludeAutoBind: boolean; onChangeExcludeCompleted: (v: boolean) => void; onChangeIncludeCancelled: (v: boolean) => void; onChangeExcludeAutoBind: (v: boolean) => void; }
export const WorkLedgerFilterMenu: React.FC<Props> = ({ excludeCompleted, includeCancelled, excludeAutoBind, onChangeExcludeCompleted, onChangeIncludeCancelled, onChangeExcludeAutoBind }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); } };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey, true); };
  }, [open]);
  const activeFilters = (excludeCompleted ? 1 : 0) + (!includeCancelled ? 1 : 0) + (excludeAutoBind ? 1 : 0);
  return (
    <div ref={wrapRef} className="relative">
      <button type="button" data-compact-touch="true" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`w-full sm:w-auto h-7 px-2.5 rounded-md border font-mono-tech text-[10.5px] font-semibold inline-flex items-center justify-between sm:justify-center gap-1.5 cursor-pointer transition-colors ${activeFilters > 0 ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/12 text-[var(--accent-kicker)]' : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'}`}>
        <span className="inline-flex items-center gap-1.5 truncate"><SlidersHorizontal className="w-3 h-3 shrink-0" /><span className="truncate">Trạng thái: {excludeCompleted ? 'Đang mở' : 'Tất cả'}</span></span>
        <span className="inline-flex items-center gap-0.5 shrink-0">{activeFilters > 0 && (<span className="px-1 rounded bg-[var(--accent-primary)]/20 text-[9.5px] tabular-nums">{activeFilters}</span>)}<ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} /></span>
      </button>
      {open && (
        <div role="dialog" aria-label="Bộ lọc trạng thái công việc" className="absolute right-0 top-full mt-1.5 w-[264px] max-w-[88vw] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl p-3 space-y-2.5 z-40">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-1.5"><span className="text-[11px] font-semibold text-[var(--text-primary)]">Trạng thái công việc:</span><span className="text-[10px] text-[var(--text-muted)]">Esc để đóng</span></div>
          <div className="space-y-1.5 text-[11.5px]">
            <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"><span className="text-[var(--text-primary)]">Chưa thực hiện (Đang mở)</span><input type="checkbox" checked={true} readOnly className="accent-[var(--accent-primary)] w-3.5 h-3.5" /></label>
            <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] cursor-pointer"><span className="text-[var(--text-primary)]">Đã thực hiện (Done / Đã chốt)</span><input type="checkbox" checked={!excludeCompleted} onChange={(e) => onChangeExcludeCompleted(!e.target.checked)} className="accent-[var(--accent-primary)] w-3.5 h-3.5 cursor-pointer" /></label>
            <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] cursor-pointer"><span className="text-[var(--text-primary)]">Đã hủy (Cancelled)</span><input type="checkbox" checked={includeCancelled} onChange={(e) => onChangeIncludeCancelled(e.target.checked)} className="accent-[var(--accent-primary)] w-3.5 h-3.5 cursor-pointer" /></label>
            <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] cursor-pointer"><span className="text-[var(--text-secondary)]">Ẩn lệnh tự động (Auto-Bind)</span><input type="checkbox" checked={excludeAutoBind} onChange={(e) => onChangeExcludeAutoBind(e.target.checked)} className="accent-[var(--accent-primary)] w-3.5 h-3.5 cursor-pointer" /></label>
          </div>
          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[var(--border-hairline)]">
            <button type="button" data-compact-touch="true" onClick={() => { onChangeExcludeCompleted(true); onChangeIncludeCancelled(false); onChangeExcludeAutoBind(true); setOpen(false); }} className="h-7 rounded-md bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/40 text-[var(--accent-kicker)] text-[10.5px] font-semibold cursor-pointer">Chỉ việc đang mở</button>
            <button type="button" data-compact-touch="true" onClick={() => { onChangeExcludeCompleted(false); onChangeIncludeCancelled(true); onChangeExcludeAutoBind(false); setOpen(false); }} className="h-7 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[10.5px] font-medium cursor-pointer">Hiện tất cả</button>
          </div>
        </div>
      )}
    </div>
  );
};

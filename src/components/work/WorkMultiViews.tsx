import React from 'react';
import {
  STATIONS,
  fmtShortDate,
  shortWid,
  type EnrichedWorkItem,
  type StationKey,
  type WorkViewMode,
} from './workBoardModel';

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
}

export const TimelineBadge: React.FC<{ item: EnrichedWorkItem }> = ({ item }) => {
  const cls =
    item.timelineState === 'REALTIME'
      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
      : item.timelineState === 'LATE'
        ? 'bg-red-500/15 text-red-400 border-red-500/40'
        : item.timelineState === 'SHIPPED'
          ? 'bg-green-500/15 text-green-400 border-green-500/40'
          : 'bg-sky-500/15 text-sky-400 border-sky-500/40';
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] font-mono-tech font-bold whitespace-nowrap ${cls}`}
      title={`Leadtime: ${item.leadtimeHours}h · Hạn: ${item.dueVn}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full bg-current ${
          item.timelineState === 'REALTIME' ? 'animate-pulse' : ''
        }`}
      />
      {item.timelineLabel}
    </span>
  );
};

export const LeadtimeBar: React.FC<{ item: EnrichedWorkItem }> = ({ item }) => {
  const fill =
    item.timelineState === 'REALTIME'
      ? 'bg-emerald-500'
      : item.timelineState === 'LATE'
        ? 'bg-red-500'
        : item.timelineState === 'SHIPPED'
          ? 'bg-green-500'
          : 'bg-sky-500';
  return (
    <div
      className="w-full h-1 rounded-full bg-[var(--bg-elevated)] overflow-hidden"
      title={`Đã dùng ${item.timelinePct}% Leadtime (${item.elapsedHours}h / ${item.leadtimeHours}h)`}
    >
      <div className={`h-full rounded-full ${fill}`} style={{ width: `${item.timelinePct}%` }} />
    </div>
  );
};

export const WorkMultiViews: React.FC<WorkMultiViewsProps> = ({
  mode,
  items,
  selectedByCol,
  onInspect,
  onToggleCard,
  onToggleCol,
  onQuickAction,
  onPushVerifier,
  onColBulk,
}) => {
  if (!items.length) {
    return (
      <div className="flex-1 flex items-center justify-center text-[12.5px] text-[var(--text-muted)]">
        Không có đầu việc nào khớp bộ lọc hiện tại.
      </div>
    );
  }

  /* 2. PROJECT PROGRESS TRACKER (TABLE BY 8 STATIONS) */
  if (mode === 'table') {
    const grouped: Record<StationKey, EnrichedWorkItem[]> = {
      demand: [], in_process: [], block: [], hold: [], done: [], verify: [], accept: [], ship: [],
    };
    items.forEach((w) => grouped[w.station].push(w));

    return (
      <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1">
        {STATIONS.map((st) => {
          const rows = grouped[st.key];
          if (!rows.length) return null;
          const selSet = selectedByCol[st.key];
          return (
            <details
              key={st.key}
              open={st.key !== 'ship'}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden"
            >
              <summary className="cursor-pointer select-none px-3.5 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex items-center justify-between text-[12px] font-bold text-[var(--text-primary)]">
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: st.accentHex }} />
                  {st.label} — <span className="font-normal text-[var(--text-muted)]">{st.sub}</span>
                </span>
                <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">{rows.length} việc</span>
              </summary>

              <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <label className="inline-flex items-center gap-2 font-semibold text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rows.length > 0 && selSet.size === rows.length}
                    onChange={(e) => onToggleCol(st.key, e.target.checked)}
                  />
                  Chọn trạm ({selSet.size}/{rows.length})
                </label>
                <div className="flex items-center gap-1.5">
                  {st.key === 'done' && (
                    <button
                      type="button"
                      onClick={() => onColBulk(st.key, 'PUSH_VERIFIER')}
                      className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-400 border border-sky-500/35 text-[10.5px] font-semibold cursor-pointer"
                    >
                      Đẩy Verifier
                    </button>
                  )}
                  {(st.key === 'accept' || st.key === 'verify') && (
                    <button
                      type="button"
                      onClick={() => onColBulk(st.key, 'ACCEPT')}
                      className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10.5px] font-semibold cursor-pointer"
                    >
                      Ship (ACCEPT)
                    </button>
                  )}
                  {(st.key === 'block' || st.key === 'hold' || st.key === 'demand') && (
                    <button
                      type="button"
                      onClick={() => onColBulk(st.key, 'RESUME')}
                      className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10.5px] font-semibold cursor-pointer"
                    >
                      Chạy tiếp
                    </button>
                  )}
                  {st.key !== 'ship' && (
                    <button
                      type="button"
                      onClick={() => onColBulk(st.key, 'CANCEL_ARCHIVE')}
                      className="px-2 py-0.5 rounded bg-red-500/10 text-red-400 border border-red-500/30 text-[10.5px] font-semibold cursor-pointer"
                    >
                      Hủy rác
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11.5px]">
                  <thead className="bg-[var(--bg-canvas)] text-[10px] uppercase text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
                    <tr>
                      <th className="py-2 px-2.5 w-8" />
                      <th className="py-2 px-2.5">Work Order / Job</th>
                      <th className="py-2 px-2.5">Owner</th>
                      <th className="py-2 px-2.5">Leadtime &amp; Hạn</th>
                      <th className="py-2 px-2.5">Tiến độ</th>
                      <th className="py-2 px-2.5">Blocker / Next</th>
                      <th className="py-2 px-2.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {rows.map((w) => (
                      <tr
                        key={w.work_id}
                        onClick={() => onInspect(w.work_id)}
                        className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                      >
                        <td className="py-2 px-2.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selSet.has(w.work_id)}
                            onChange={(e) =>
                              onToggleCard(
                                st.key,
                                w.work_id,
                                e.target.checked,
                                (e.nativeEvent as MouseEvent).shiftKey
                              )
                            }
                          />
                        </td>
                        <td className="py-2 px-2.5 max-w-[340px]">
                          <div className="font-semibold text-[var(--text-primary)] truncate">{w.title}</div>
                          <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                            {shortWid(w.work_id)} · {w.jobId} · {w.topicTag}
                          </div>
                        </td>
                        <td className="py-2 px-2.5 font-mono-tech text-[10.5px]">
                          <div className="font-semibold text-[var(--text-primary)]">{w.agent_id || '-'}</div>
                          <div className="text-[var(--text-muted)]">{w.age_label}</div>
                        </td>
                        <td className="py-2 px-2.5 min-w-[150px] space-y-1">
                          <TimelineBadge item={w} />
                          <LeadtimeBar item={w} />
                        </td>
                        <td className="py-2 px-2.5 font-mono-tech font-bold text-[var(--text-primary)]">
                          {w.progress_pct || 0}%
                        </td>
                        <td className="py-2 px-2.5 max-w-[240px] truncate text-[11px]">
                          {w.cleanBlocker ? (
                            <span className="text-red-400 font-semibold">{w.cleanBlocker}</span>
                          ) : (
                            <span className="text-[var(--text-muted)]">{w.next_action || '—'}</span>
                          )}
                        </td>
                        <td className="py-2 px-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => onInspect(w.work_id)}
                            className="px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[10.5px] font-semibold text-[var(--text-primary)] cursor-pointer"
                          >
                            Inspector
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          );
        })}
      </div>
    );
  }

  /* 3. GANTT CHART */
  if (mode === 'gantt') {
    const nowSec = Math.floor(Date.now() / 1000);
    const sorted = [...items].sort((a, b) => a.createdTs - b.createdTs).slice(0, 120);
    let minTs = Math.min(...sorted.map((w) => w.createdTs));
    let maxTs = Math.max(nowSec + 21600, ...sorted.map((w) => w.dueTs));
    const span = Math.max(86400, maxTs - minTs);
    minTs -= Math.floor(span * 0.03);
    maxTs += Math.floor(span * 0.03);
    const totalSpan = Math.max(1, maxTs - minTs);
    const nowPct = Math.min(100, Math.max(0, ((nowSec - minTs) / totalSpan) * 100));
    const ticks = Array.from({ length: 6 }, (_, i) => fmtShortDate(minTs + Math.floor((totalSpan * i) / 5)));

    return (
      <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] px-1">
          <span>
            <strong className="text-[var(--text-primary)]">Biểu đồ Gantt ({sorted.length}/{items.length} việc)</strong>
            <span className="hidden sm:inline"> · Kéo ngang để xem trục tiến độ</span>
          </span>
          <div className="flex flex-wrap items-center gap-2.5 text-[10.5px] font-medium">
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />Realtime</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500" />Đúng hạn</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" />Quá hạn</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-600" />Hoàn thành</span>
          </div>
        </div>
        <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="min-w-[820px]">
            <div className="sticky top-0 z-20 flex border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[10px] font-bold uppercase text-[var(--text-muted)]">
              <div className="sticky left-0 z-30 w-[195px] sm:w-[260px] shrink-0 px-3 py-2 border-r border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
                Đầu việc &amp; Phụ trách
              </div>
              <div className="flex-1 min-w-[560px] grid grid-cols-6">
                {ticks.map((t, i) => (
                  <div key={i} className="px-2.5 py-2 border-l border-dashed border-[var(--border-hairline)] font-mono-tech whitespace-nowrap">
                    {t}
                  </div>
                ))}
              </div>
            </div>
            <div className="divide-y divide-[var(--border-hairline)]">
              {sorted.map((w) => {
                const leftPct = Math.min(92, Math.max(0, ((w.createdTs - minTs) / totalSpan) * 100));
                const rightPct = Math.min(100, Math.max(leftPct + 8, ((w.dueTs - minTs) / totalSpan) * 100));
                const widthPct = Math.max(8, rightPct - leftPct);
                const barCls =
                  w.timelineState === 'REALTIME'
                    ? 'bg-emerald-500'
                    : w.timelineState === 'LATE'
                      ? 'bg-red-500'
                      : w.timelineState === 'SHIPPED'
                        ? 'bg-green-600'
                        : 'bg-sky-500';
                return (
                  <div
                    key={w.work_id}
                    onClick={() => onInspect(w.work_id)}
                    className="flex items-center hover:bg-[var(--bg-hover)] cursor-pointer min-h-[42px]"
                  >
                    <div className="sticky left-0 z-10 w-[195px] sm:w-[260px] shrink-0 px-3 py-1.5 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] min-w-0">
                      <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate">{w.title}</div>
                      <div className="font-mono-tech text-[9.5px] text-[var(--text-muted)] truncate">
                        {w.jobId} · {w.agent_id || '-'}
                      </div>
                    </div>
                    <div className="relative flex-1 min-w-[560px] h-10 bg-[linear-gradient(90deg,transparent_0,transparent_calc(16.666%-1px),var(--border-hairline)_calc(16.666%-1px),var(--border-hairline)_16.666%)] bg-[length:100%_100%]">
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-[var(--accent-primary)] z-10 pointer-events-none"
                        style={{ left: `${nowPct}%` }}
                      />
                      <div
                        className={`absolute top-2 h-6 rounded-md px-2 text-[10px] font-mono-tech font-bold text-white flex items-center justify-between gap-1.5 overflow-hidden whitespace-nowrap shadow-sm min-w-[54px] ${barCls}`}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        title={`${w.title} | Hạn: ${w.dueVn} | ${w.timelineLabel}`}
                      >
                        <span>{w.progress_pct || 0}%</span>
                        <span className="opacity-90 text-[9px]">{w.timelineState}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* 4. ISSUE TRACKER */
  if (mode === 'issues') {
    const issues = items.filter(
      (w) =>
        w.station === 'block' ||
        Boolean(w.cleanBlocker) ||
        w.fault_flag ||
        w.is_stale ||
        (w.owner_health && w.owner_health !== 'HEALTHY')
    );
    const selSet = selectedByCol.block;
    return (
      <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--border-hairline)] border-l-4 border-l-red-500 bg-[var(--bg-surface)] text-[11px]">
          <label className="inline-flex items-center gap-2 font-bold text-[var(--text-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={issues.length > 0 && selSet.size === issues.length}
              onChange={(e) => onToggleCol('block', e.target.checked)}
            />
            Chọn tất cả sự cố ({selSet.size}/{issues.length})
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onColBulk('block', 'RESUME')}
              className="px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 font-semibold cursor-pointer"
            >
              Gỡ &amp; Chạy tiếp hàng loạt
            </button>
            <button
              type="button"
              onClick={() => onColBulk('block', 'CANCEL_ARCHIVE')}
              className="px-2.5 py-1 rounded bg-red-500/15 text-red-400 border border-red-500/35 font-semibold cursor-pointer"
            >
              Hủy rác hàng loạt
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <table className="w-full text-left border-collapse text-[11.5px]">
            <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] text-[10px] uppercase text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
              <tr>
                <th className="py-2 px-2.5 w-8" />
                <th className="py-2 px-2.5">Mức độ</th>
                <th className="py-2 px-2.5">Sự cố / Work Order</th>
                <th className="py-2 px-2.5">Nguyên nhân</th>
                <th className="py-2 px-2.5">AI giữ ca</th>
                <th className="py-2 px-2.5 text-right">Khắc phục</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {issues.map((w) => (
                <tr key={w.work_id} onClick={() => onInspect(w.work_id)} className="hover:bg-[var(--bg-hover)] cursor-pointer">
                  <td className="py-2 px-2.5" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selSet.has(w.work_id)}
                      onChange={(e) =>
                        onToggleCard('block', w.work_id, e.target.checked, (e.nativeEvent as MouseEvent).shiftKey)
                      }
                    />
                  </td>
                  <td className="py-2 px-2.5">
                    <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-400 border border-red-500/35 font-mono-tech text-[10px] font-bold">
                      {w.fault_flag ? 'P0 FAULT' : 'P1 STALE'}
                    </span>
                  </td>
                  <td className="py-2 px-2.5 max-w-[320px]">
                    <div className="font-semibold text-[var(--text-primary)] truncate">{w.title}</div>
                    <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                      {shortWid(w.work_id)} · {w.age_label}
                    </div>
                  </td>
                  <td className="py-2 px-2.5 text-red-400 font-mono-tech text-[10.5px] max-w-[240px] truncate">
                    {w.cleanBlocker || w.owner_health || 'STALE_OVER_24H'}
                  </td>
                  <td className="py-2 px-2.5 font-mono-tech text-[10.5px]">{w.agent_id || '-'}</td>
                  <td className="py-2 px-2.5 text-right space-x-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => onQuickAction(w.work_id, 'RESUME', 'ISSUE_UNBLOCK')}
                      className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10.5px] font-semibold cursor-pointer"
                    >
                      Gỡ &amp; Chạy
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspect(w.work_id)}
                      className="px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10.5px] cursor-pointer"
                    >
                      Chi tiết
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  /* 5. TO-DO CHECKLIST */
  if (mode === 'todo') {
    const groups = [
      { key: 'URGENT', title: 'Ưu tiên xử lý ngay (Chờ Ship / Block)', list: items.filter((w) => w.station === 'accept' || w.station === 'block') },
      { key: 'ACTIVE', title: 'Đang gia công & QC (In Process · Done · Verify)', list: items.filter((w) => ['in_process', 'done', 'verify'].includes(w.station)) },
      { key: 'QUEUE', title: 'Chờ lên chuyền & Hold (Demand · Hold)', list: items.filter((w) => w.station === 'demand' || w.station === 'hold') },
      { key: 'SHIP', title: 'Đã hoàn thành xuất xưởng (Ship)', list: items.filter((w) => w.station === 'ship') },
    ];
    return (
      <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1">
        {groups.filter((g) => g.list.length > 0).map((g) => (
          <div key={g.key} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-3.5 py-2 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] flex items-center justify-between text-[11.5px] font-bold">
              <span>{g.title}</span>
              <span className="font-mono-tech text-[var(--text-muted)]">{g.list.length} việc</span>
            </div>
            <div className="divide-y divide-[var(--border-hairline)]">
              {g.list.map((w) => {
                const isShip = w.station === 'ship';
                return (
                  <div
                    key={w.work_id}
                    onClick={() => onInspect(w.work_id)}
                    className={`px-3.5 py-2 flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)] cursor-pointer ${isShip ? 'opacity-65' : ''}`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={isShip}
                        disabled={isShip}
                        className="mt-1"
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          if (e.target.checked && window.confirm(`Xác nhận Ship (ACCEPT) việc ${shortWid(w.work_id)}?`)) {
                            onQuickAction(w.work_id, 'ACCEPT', 'TODO_CHECK_SHIP');
                          }
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className={`text-[12px] font-semibold text-[var(--text-primary)] truncate ${isShip ? 'line-through' : ''}`}>
                          {w.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] font-mono-tech text-[var(--text-muted)]">
                          <span>{w.checkpoint_label || `${w.progress_pct}%`}</span>
                          <span>· {w.agent_id || '-'}</span>
                          <TimelineBadge item={w} />
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                      {w.station === 'accept' ? (
                        <button
                          type="button"
                          onClick={() => onQuickAction(w.work_id, 'ACCEPT', 'TODO_SHIP')}
                          className="px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10.5px] font-bold cursor-pointer"
                        >
                          Ship ngay
                        </button>
                      ) : w.station === 'done' ? (
                        <button
                          type="button"
                          onClick={() => onPushVerifier(w.work_id)}
                          className="px-2.5 py-1 rounded bg-sky-500/15 text-sky-400 border border-sky-500/35 text-[10.5px] font-bold cursor-pointer"
                        >
                          Đẩy QC
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  /* 6. TIMELINE MILESTONES */
  if (mode === 'timeline') {
    const byDomain = new Map<string, EnrichedWorkItem[]>();
    items.forEach((w) => {
      const arr = byDomain.get(w.topicTag) || [];
      arr.push(w);
      byDomain.set(w.topicTag, arr);
    });
    const domains = Array.from(byDomain.entries()).sort((a, b) => b[1].length - a[1].length);
    return (
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {domains.map(([domain, list]) => {
            const ship = list.filter((x) => x.station === 'ship').length;
            const qc = list.filter((x) => ['done', 'verify', 'accept'].includes(x.station)).length;
            const run = list.filter((x) => ['in_process', 'block', 'hold'].includes(x.station)).length;
            const dmd = list.filter((x) => x.station === 'demand').length;
            const late = list.filter((x) => x.timelineState === 'LATE').length;
            const pct = Math.round((ship / Math.max(1, list.length)) * 100);
            return (
              <div
                key={domain}
                className="rounded-xl border border-[var(--border-hairline)] border-t-2 border-t-[var(--accent-primary)] bg-[var(--bg-surface)] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <strong className="text-[13px] text-[var(--text-primary)]">{domain}</strong>
                  <span className="font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)]">{pct}% Ship</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                  <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] py-1.5">
                    <div className="font-mono-tech text-[14px] font-bold">{dmd}</div>
                    <div className="text-[var(--text-muted)]">Demand</div>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] py-1.5">
                    <div className="font-mono-tech text-[14px] font-bold text-sky-400">{run}</div>
                    <div className="text-[var(--text-muted)]">Gia công</div>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] py-1.5">
                    <div className="font-mono-tech text-[14px] font-bold text-amber-400">{qc}</div>
                    <div className="text-[var(--text-muted)]">Done/QC</div>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] py-1.5">
                    <div className="font-mono-tech text-[14px] font-bold text-emerald-400">{ship}</div>
                    <div className="text-[var(--text-muted)]">Ship</div>
                  </div>
                </div>
                <div className="flex items-center justify-between font-mono-tech text-[10px] text-[var(--text-muted)]">
                  <span>Tổng: {list.length} việc</span>
                  <span className={late > 0 ? 'text-red-400 font-bold' : 'text-emerald-400'}>
                    {late > 0 ? `LATE: ${late}` : 'Đúng tiến độ'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* 7. RACI MATRIX */
  if (mode === 'raci') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <table className="w-full text-left border-collapse text-[11.5px]">
          <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] text-[10px] uppercase text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
            <tr>
              <th className="py-2 px-3">Work Order / Job</th>
              <th className="py-2 px-3">R · Thực thi (Builder)</th>
              <th className="py-2 px-3">A · Phê duyệt (Ship)</th>
              <th className="py-2 px-3">C · Kiểm định (GP-07)</th>
              <th className="py-2 px-3">I · Thông báo (Chat/A2A)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {items.map((w) => (
              <tr key={w.work_id} onClick={() => onInspect(w.work_id)} className="hover:bg-[var(--bg-hover)] cursor-pointer">
                <td className="py-2 px-3 max-w-[320px]">
                  <div className="font-semibold text-[var(--text-primary)] truncate">{w.title}</div>
                  <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">{shortWid(w.work_id)} · {w.jobId}</div>
                </td>
                <td className="py-2 px-3 font-mono-tech text-[10.5px]">
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400 border border-sky-500/35 font-bold mr-1.5">R</span>
                  {w.agent_id || 'UNASSIGNED'}
                </td>
                <td className="py-2 px-3 font-mono-tech text-[10.5px]">
                  <span className="px-1.5 py-0.5 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] border border-[var(--accent-primary)]/40 font-bold mr-1.5">A</span>
                  RON_SOVEREIGN
                </td>
                <td className="py-2 px-3 font-mono-tech text-[10.5px]">
                  <span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-400 border border-purple-500/35 font-bold mr-1.5">C</span>
                  {w.effectiveVerifier}
                </td>
                <td className="py-2 px-3 font-mono-tech text-[10px] text-[var(--text-muted)]">
                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-bold mr-1.5">I</span>
                  {w.chat_binding || 'A2A Ledger'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  /* 8. KPI PERFORMANCE */
  const total = Math.max(1, items.length);
  const shipCount = items.filter((w) => w.station === 'ship').length;
  const blockCount = items.filter((w) => w.station === 'block').length;
  const onTimeCount = items.filter((w) => w.timelineState !== 'LATE').length;
  const avgLt = (items.reduce((s, w) => s + w.leadtimeHours, 0) / total).toFixed(1);

  const byOwner = new Map<string, { owner: string; total: number; run: number; block: number; qc: number; ship: number; ontime: number }>();
  items.forEach((w) => {
    const ow = w.agent_id || 'UNASSIGNED';
    const cur = byOwner.get(ow) || { owner: ow, total: 0, run: 0, block: 0, qc: 0, ship: 0, ontime: 0 };
    cur.total++;
    if (w.station === 'ship') cur.ship++;
    else if (w.station === 'block') cur.block++;
    else if (['done', 'verify', 'accept'].includes(w.station)) cur.qc++;
    else if (w.station === 'in_process') cur.run++;
    if (w.timelineState !== 'LATE') cur.ontime++;
    byOwner.set(ow, cur);
  });

  return (
    <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
          <div className="font-mono-tech text-[22px] font-bold text-emerald-400">{Math.round((shipCount / total) * 100)}%</div>
          <div className="text-[11.5px] font-semibold">Tỷ lệ Xuất xưởng (Ship Rate)</div>
          <div className="text-[10.5px] text-[var(--text-muted)]">{shipCount} / {items.length} việc</div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
          <div className="font-mono-tech text-[22px] font-bold text-sky-400">{Math.round((onTimeCount / total) * 100)}%</div>
          <div className="text-[11.5px] font-semibold">Đúng hạn Leadtime (On-Time)</div>
          <div className="text-[10.5px] text-[var(--text-muted)]">{onTimeCount} việc trong SLA</div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
          <div className="font-mono-tech text-[22px] font-bold text-red-400">{Math.round((blockCount / total) * 100)}%</div>
          <div className="text-[11.5px] font-semibold">Tỷ lệ Tắc nghẽn (Block / Stale)</div>
          <div className="text-[10.5px] text-[var(--text-muted)]">{blockCount} việc đang kẹt</div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
          <div className="font-mono-tech text-[22px] font-bold text-[var(--accent-kicker)]">{avgLt}h</div>
          <div className="text-[11.5px] font-semibold">Leadtime mục tiêu TB</div>
          <div className="text-[10.5px] text-[var(--text-muted)]">Sẵn khung gắn Agent Cost pha sau</div>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <table className="w-full text-left border-collapse text-[11.5px]">
          <thead className="bg-[var(--bg-elevated)] text-[10px] uppercase text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
            <tr>
              <th className="py-2 px-3">AI Owner</th>
              <th className="py-2 px-3">Tổng</th>
              <th className="py-2 px-3">Đang chạy</th>
              <th className="py-2 px-3">Block / Stale</th>
              <th className="py-2 px-3">Done / QC</th>
              <th className="py-2 px-3">Đã Ship</th>
              <th className="py-2 px-3">On-Time SLA</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {Array.from(byOwner.values()).sort((a, b) => b.total - a.total).map((r) => (
              <tr key={r.owner} className="hover:bg-[var(--bg-hover)]">
                <td className="py-2 px-3 font-mono-tech font-bold text-[var(--text-primary)]">{r.owner}</td>
                <td className="py-2 px-3 font-mono-tech">{r.total}</td>
                <td className="py-2 px-3 font-mono-tech text-sky-400">{r.run}</td>
                <td className="py-2 px-3 font-mono-tech text-red-400 font-semibold">
                  {r.block} ({Math.round((r.block / Math.max(1, r.total)) * 100)}%)
                </td>
                <td className="py-2 px-3 font-mono-tech text-amber-400">{r.qc}</td>
                <td className="py-2 px-3 font-mono-tech text-emerald-400 font-semibold">
                  {r.ship} ({Math.round((r.ship / Math.max(1, r.total)) * 100)}%)
                </td>
                <td className="py-2 px-3 font-mono-tech">{Math.round((r.ontime / Math.max(1, r.total)) * 100)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

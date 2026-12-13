import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Radio, RefreshCw, RotateCcw, Search } from 'lucide-react';
import {
  fetchShiftBoard,
  postPushVerifier,
  postSovereignWorkAction,
  type ShiftBoardResponse,
} from '../adapters/bridgeOpsClient';
import { useControlCenter } from '../state/ControlCenterContext';
import {
  STATIONS,
  enrichWorkItems,
  shortWid,
  type EnrichedWorkItem,
  type StationKey,
  type WorkViewMode,
} from '../components/work/workBoardModel';
import { LeadtimeBar, TimelineBadge, WorkMultiViews } from '../components/work/WorkMultiViews';

const MORE_MODES: Array<{ value: WorkViewMode; label: string }> = [
  { value: 'todo', label: 'To-do Checklist' },
  { value: 'timeline', label: 'Timeline Mốc' },
  { value: 'raci', label: 'Ma trận RACI' },
  { value: 'kpi', label: 'KPI Hiệu suất' },
];

function loadWipLimits(): Record<StationKey, number | null> {
  const base = {} as Record<StationKey, number | null>;
  STATIONS.forEach((s) => {
    base[s.key] = s.defaultWip;
  });
  try {
    const raw = window.localStorage.getItem('ron_kanban_wip_v2');
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, number | null>;
      STATIONS.forEach((s) => {
        if (s.key in parsed) base[s.key] = parsed[s.key];
      });
    }
  } catch {
    // ignore
  }
  return base;
}

export const M03WorkDispatch: React.FC = () => {
  const { selectEntity, refreshSnapshot, navigate } = useControlCenter();
  const [board, setBoard] = useState<ShiftBoardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<WorkViewMode>(() => {
    const saved = window.localStorage.getItem('ron_work_view_mode_v2') as WorkViewMode | null;
    return saved && ['kanban', 'table', 'gantt', 'issues', 'todo', 'timeline', 'raci', 'kpi'].includes(saved)
      ? saved
      : 'kanban';
  });
  const [liveSync, setLiveSync] = useState<boolean>(() => window.localStorage.getItem('ron_live_15s_v2') === '1');
  const [shipCollapsed, setShipCollapsed] = useState<boolean>(
    () => window.localStorage.getItem('ron_ship_col_v2') !== '0'
  );
  const [wipLimits, setWipLimits] = useState<Record<StationKey, number | null>>(loadWipLimits);

  // Filters
  const [q, setQ] = useState('');
  const [fDomain, setFDomain] = useState('ALL');
  const [fOwner, setFOwner] = useState('ALL');
  const [fTimeline, setFTimeline] = useState('ALL');
  const [fBlocker, setFBlocker] = useState('ALL');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Column selection + Shift range
  const [selectedByCol, setSelectedByCol] = useState<Record<StationKey, Set<string>>>(() => ({
    demand: new Set(),
    in_process: new Set(),
    block: new Set(),
    hold: new Set(),
    done: new Set(),
    verify: new Set(),
    accept: new Set(),
    ship: new Set(),
  }));
  const lastClickedRef = useRef<Partial<Record<StationKey, string>>>({});
  const [dragState, setDragState] = useState<{ wid: string; from: StationKey } | null>(null);
  const [dropTarget, setDropTarget] = useState<StationKey | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const loadBoard = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetchShiftBoard();
        setBoard(res);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không kết nối được Bridge :8001');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadBoard(false);
  }, [loadBoard]);

  useEffect(() => {
    if (!liveSync) return;
    const t = window.setInterval(() => void loadBoard(true), 15000);
    return () => window.clearInterval(t);
  }, [liveSync, loadBoard]);

  const enrichedAll = useMemo<EnrichedWorkItem[]>(
    () => enrichWorkItems(board?.work_items ?? []),
    [board]
  );

  const domainOptions = useMemo(
    () => Array.from(new Set(enrichedAll.map((w) => w.topicTag))).sort(),
    [enrichedAll]
  );
  const ownerOptions = useMemo(
    () => Array.from(new Set(enrichedAll.map((w) => w.agent_id || '-'))).sort(),
    [enrichedAll]
  );

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return enrichedAll.filter((w) => {
      if (fDomain !== 'ALL' && w.topicTag !== fDomain) return false;
      if (fOwner !== 'ALL' && (w.agent_id || '-') !== fOwner) return false;
      if (fTimeline !== 'ALL' && w.timelineState !== fTimeline) return false;
      if (fBlocker === 'YES' && !w.cleanBlocker && !w.fault_flag) return false;
      if (fBlocker === 'NO' && (w.cleanBlocker || w.fault_flag)) return false;
      if (query) {
        const hay = `${w.work_id} ${w.jobId} ${w.title} ${w.topicTag} ${w.agent_id} ${w.cleanBlocker} ${w.next_action}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [enrichedAll, q, fDomain, fOwner, fTimeline, fBlocker]);

  const grouped = useMemo(() => {
    const g: Record<StationKey, EnrichedWorkItem[]> = {
      demand: [], in_process: [], block: [], hold: [], done: [], verify: [], accept: [], ship: [],
    };
    filtered.forEach((w) => g[w.station].push(w));
    return g;
  }, [filtered]);

  const handleSetViewMode = (m: WorkViewMode) => {
    setViewMode(m);
    window.localStorage.setItem('ron_work_view_mode_v2', m);
  };

  const handleToggleLive = () => {
    const next = !liveSync;
    setLiveSync(next);
    window.localStorage.setItem('ron_live_15s_v2', next ? '1' : '0');
    notify(next ? 'Đã BẬT tự đồng bộ LIVE 15s (Zero-Reload).' : 'Đã TẮT tự đồng bộ 15s.');
  };

  const handleInspect = useCallback(
    (wid: string) => {
      selectEntity({ type: 'WORK', id: wid }, true);
    },
    [selectEntity]
  );

  const handleToggleCard = useCallback(
    (col: StationKey, wid: string, checked: boolean, shiftKey: boolean) => {
      setSelectedByCol((prev) => {
        const nextSet = new Set(prev[col]);
        if (shiftKey && lastClickedRef.current[col]) {
          const list = grouped[col].map((x) => x.work_id);
          const i1 = list.indexOf(lastClickedRef.current[col]!);
          const i2 = list.indexOf(wid);
          if (i1 >= 0 && i2 >= 0) {
            const lo = Math.min(i1, i2);
            const hi = Math.max(i1, i2);
            for (let i = lo; i <= hi; i++) {
              if (checked) nextSet.add(list[i]);
              else nextSet.delete(list[i]);
            }
          }
        } else {
          if (checked) nextSet.add(wid);
          else nextSet.delete(wid);
        }
        lastClickedRef.current[col] = wid;
        return { ...prev, [col]: nextSet };
      });
    },
    [grouped]
  );

  const handleToggleCol = useCallback(
    (col: StationKey, checked: boolean) => {
      setSelectedByCol((prev) => ({
        ...prev,
        [col]: checked ? new Set(grouped[col].map((x) => x.work_id)) : new Set(),
      }));
    },
    [grouped]
  );

  const syncAfterMutation = useCallback(async () => {
    await Promise.all([loadBoard(true), refreshSnapshot()]);
  }, [loadBoard, refreshSnapshot]);

  const handleQuickAction = useCallback(
    async (wid: string, act: string, reason: string) => {
      const res = await postSovereignWorkAction({ work_id: wid, action: act, reason });
      if (!res.ok) {
        notify(`Bị chặn (${act}): ${res.detail || res.status}`);
        return;
      }
      notify(`Đã thực thi ${act} trên ${shortWid(wid)}`);
      await syncAfterMutation();
    },
    [notify, syncAfterMutation]
  );

  const handlePushVerifier = useCallback(
    async (wid: string) => {
      const res = await postPushVerifier(wid);
      if (!res.ok) {
        notify(`Không đẩy được Verifier (${shortWid(wid)}): ${res.detail}`);
        return;
      }
      setBoard((prev) =>
        prev
          ? {
              ...prev,
              work_items: prev.work_items.map((item) =>
                item.work_id === wid
                  ? { ...item, verifier_status: 'OPEN_AWAITING_VERIFIER' }
                  : item
              ),
            }
          : prev
      );
      notify(`Đã đưa ${shortWid(wid)} vào cột 6. Verify (${res.status})`);
      await syncAfterMutation();
    },
    [notify, syncAfterMutation]
  );

  const handleColBulk = useCallback(
    async (col: StationKey, rawAct: string) => {
      const ids = Array.from(selectedByCol[col] ?? []);
      if (!ids.length) {
        notify(`Chưa chọn việc nào ở trạm ${col.toUpperCase()}. Tick ô Chọn cột hoặc giữ Shift chọn dải.`);
        return;
      }
      let act = rawAct;
      if (act === 'CANCEL_ARCHIVE' && !window.confirm(`Xác nhận Hủy / Lưu trữ ${ids.length} việc ở trạm ${col.toUpperCase()}?`)) {
        return;
      }
      if (act === 'ACCEPT_OVERRIDE') {
        if (!window.confirm(`SOVEREIGN OVERRIDE (GP-07): ${ids.length} việc ở DONE chưa qua Verify. Xác nhận Ship thẳng?`)) {
          return;
        }
        act = 'ACCEPT';
      }
      let ok = 0;
      let fail = 0;
      let done = 0;
      let lastErr = '';
      const failedIds = new Set<string>();
      const pushedIds = new Set<string>();
      const BATCH_SIZE = 8;

      setToastMsg(`Đang xử lý ${act}: 0/${ids.length}...`);
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const chunk = ids.slice(i, i + BATCH_SIZE);
        await Promise.all(
          chunk.map(async (wid) => {
            if (act === 'PUSH_VERIFIER') {
              const r = await postPushVerifier(wid);
              if (r.ok) {
                ok += 1;
                pushedIds.add(wid);
              } else {
                fail += 1;
                failedIds.add(wid);
                lastErr = r.detail || 'PUSH_VERIFIER_FAILED';
              }
            } else {
              const r = await postSovereignWorkAction({
                work_id: wid,
                action: act,
                reason: `REACT_BULK_${col.toUpperCase()}`,
              });
              if (r.ok) ok += 1;
              else {
                fail += 1;
                failedIds.add(wid);
                lastErr = r.detail || r.status || 'ACTION_FAILED';
              }
            }
            done += 1;
          })
        );
        setToastMsg(`Đang xử lý ${act}: ${done}/${ids.length} (OK ${ok}${fail ? `, Lỗi ${fail}` : ''})...`);
      }

      if (pushedIds.size > 0) {
        setBoard((prev) =>
          prev
            ? {
                ...prev,
                work_items: prev.work_items.map((item) =>
                  pushedIds.has(item.work_id)
                    ? { ...item, verifier_status: 'OPEN_AWAITING_VERIFIER' }
                    : item
                ),
              }
            : prev
        );
      }
      setSelectedByCol((prev) => ({ ...prev, [col]: failedIds }));
      notify(
        fail > 0
          ? `Hoàn tất ${act}: ${ok} thành công, ${fail} lỗi (${lastErr})`
          : `Hoàn tất ${act}: ${ok}/${ids.length} thành công.`
      );
      await syncAfterMutation();
    },
    [notify, selectedByCol, syncAfterMutation]
  );

  const handleEditWip = (col: StationKey, e: React.MouseEvent) => {
    e.stopPropagation();
    const cur = wipLimits[col];
    const ans = window.prompt(
      `Đặt giới hạn WIP cho trạm ${col.toUpperCase()} (để trống = không giới hạn):`,
      cur == null ? '' : String(cur)
    );
    if (ans === null) return;
    const trimmed = ans.trim();
    const nextVal = trimmed === '' ? null : parseInt(trimmed, 10);
    if (nextVal !== null && (Number.isNaN(nextVal) || nextVal < 0)) {
      notify('WIP phải là số nguyên >= 0.');
      return;
    }
    setWipLimits((prev) => {
      const next = { ...prev, [col]: nextVal };
      window.localStorage.setItem('ron_kanban_wip_v2', JSON.stringify(next));
      return next;
    });
  };

  const handleDropOnCol = async (target: StationKey) => {
    setDropTarget(null);
    if (!dragState) return;
    const { wid, from } = dragState;
    setDragState(null);
    if (from === target) return;
    if (from === 'block') {
      notify('Cột BLOCK đang khóa kéo thả! Mở Inspector để gỡ Blocker hoặc dùng nút Gỡ & Chạy tiếp.');
      return;
    }
    if (target === 'ship') {
      if (['done', 'in_process', 'hold', 'demand'].includes(from)) {
        if (!window.confirm(`SOVEREIGN OVERRIDE (GP-07): Thẻ ${shortWid(wid)} chưa qua Verify. Ship thẳng?`)) return;
      }
      await handleQuickAction(wid, 'ACCEPT', `DRAG_SHIP_${from.toUpperCase()}`);
      return;
    }
    if (target === 'verify') {
      if (from !== 'done') {
        notify('Chỉ thẻ ở trạm DONE mới được đẩy sang VERIFY (GP-07).');
        return;
      }
      await handlePushVerifier(wid);
      return;
    }
    if (target === 'hold') {
      if (['done', 'verify', 'accept'].includes(from)) {
        notify('Thẻ đã xong/đang QC — dùng Rework nếu cần làm lại.');
        return;
      }
      await handleQuickAction(wid, 'HOLD', 'DRAG_HOLD_BY_RON');
      return;
    }
    if (target === 'in_process') {
      const act = ['done', 'verify', 'accept'].includes(from) ? 'REWORK' : 'RESUME';
      await handleQuickAction(wid, act, `DRAG_${act}_${from.toUpperCase()}`);
      return;
    }
    notify(`Không hỗ trợ kéo từ ${from.toUpperCase()} sang ${target.toUpperCase()}.`);
  };

  const isMoreActive = MORE_MODES.some((m) => m.value === viewMode);

  return (
    <section
      data-testid="module-cmd-work-native"
      className="flex flex-col w-full h-[calc(100dvh-5.2rem)] min-h-[600px] gap-2 overflow-hidden"
    >
      {/* LOCKED ROW 1: COMPACT FILTER + 8-VIEW SWITCHER + LIVE SYNC */}
      <div className="shrink-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 flex flex-wrap items-center gap-1.5">
        <div className="relative flex-1 min-w-[150px]">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm Work ID, Job, tiêu đề..."
            className="w-full h-7 pl-8 pr-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>

        <button
          type="button"
          onClick={() => setMobileFiltersOpen((v) => !v)}
          className={`md:hidden h-7 px-2.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
            mobileFiltersOpen || fDomain !== 'ALL' || fOwner !== 'ALL' || fTimeline !== 'ALL' || fBlocker !== 'ALL'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
          }`}
        >
          Bộ lọc{mobileFiltersOpen ? ' ▴' : ' ▾'}
        </button>

        <div className={`${mobileFiltersOpen ? 'flex flex-wrap w-full gap-1.5 pt-1' : 'hidden'} md:contents`}>
          <select
            value={fDomain}
            onChange={(e) => setFDomain(e.target.value)}
            className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-primary)]"
          >
            <option value="ALL">Nhóm: Tất cả</option>
            {domainOptions.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={fOwner}
            onChange={(e) => setFOwner(e.target.value)}
            className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-primary)]"
          >
            <option value="ALL">Owner: Tất cả</option>
            {ownerOptions.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>

          <select
            value={fTimeline}
            onChange={(e) => setFTimeline(e.target.value)}
            className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-primary)]"
          >
            <option value="ALL">Timeline: Tất cả</option>
            <option value="REALTIME">REALTIME</option>
            <option value="ONTIME">ONTIME</option>
            <option value="LATE">LATE</option>
            <option value="SHIPPED">SHIPPED</option>
          </select>

          <select
            value={fBlocker}
            onChange={(e) => setFBlocker(e.target.value)}
            className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-primary)]"
          >
            <option value="ALL">Blocker: Tất cả</option>
            <option value="YES">Có Blocker</option>
            <option value="NO">Không Blocker</option>
          </select>
        </div>

        {(q || fDomain !== 'ALL' || fOwner !== 'ALL' || fTimeline !== 'ALL' || fBlocker !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setQ('');
              setFDomain('ALL');
              setFOwner('ALL');
              setFTimeline('ALL');
              setFBlocker('ALL');
            }}
            className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Xóa lọc</span>
          </button>
        )}

        <div className="flex items-center gap-1.5 ml-auto flex-wrap">
          <button
            type="button"
            onClick={() => navigate('M03_WORK')}
            className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
          >
            ← Tổng quan
          </button>
          <span className="font-mono-tech text-[10.5px] font-bold text-[var(--text-muted)] px-1.5">
            {filtered.length}/{enrichedAll.length} việc
          </span>

          <div className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden text-[11px] font-semibold">
            {(
              [
                ['kanban', 'Kanban'],
                ['table', 'Tracker'],
                ['gantt', 'Gantt'],
                ['issues', 'Issue'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => handleSetViewMode(k)}
                className={`h-7 px-2.5 cursor-pointer transition-colors ${
                  viewMode === k
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-bold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <select
            aria-label="4 góc nhìn mở rộng"
            value={isMoreActive ? viewMode : ''}
            onChange={(e) => {
              if (e.target.value) handleSetViewMode(e.target.value as WorkViewMode);
            }}
            className={`h-7 px-2 rounded-md border text-[11px] font-semibold cursor-pointer ${
              isMoreActive
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
            }`}
          >
            <option value="">Góc nhìn khác ▾</option>
            {MORE_MODES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleToggleLive}
            className={`h-7 px-2 rounded-md border text-[10.5px] font-mono-tech font-bold inline-flex items-center gap-1 cursor-pointer ${
              liveSync
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
            }`}
          >
            <Radio className={`w-3 h-3 ${liveSync ? 'animate-pulse' : ''}`} />
            <span>{liveSync ? 'LIVE 15s' : '15s: TẮT'}</span>
          </button>

          <button
            type="button"
            onClick={() => void syncAfterMutation()}
            className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* TOAST / ERROR */}
      {(toastMsg || error) && (
        <div
          className={`shrink-0 px-3 py-1.5 rounded-lg border text-[11.5px] font-medium ${
            error
              ? 'border-red-500/40 bg-red-500/10 text-red-400'
              : 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--text-primary)]'
          }`}
        >
          {error ? `Lỗi đồng bộ Bridge :8001: ${error}` : toastMsg}
        </div>
      )}

      {/* MAIN VIEW AREA */}
      {viewMode !== 'kanban' ? (
        <WorkMultiViews
          mode={viewMode}
          items={filtered}
          selectedByCol={selectedByCol}
          onInspect={handleInspect}
          onToggleCard={handleToggleCard}
          onToggleCol={handleToggleCol}
          onQuickAction={handleQuickAction}
          onPushVerifier={handlePushVerifier}
          onColBulk={handleColBulk}
        />
      ) : (
        <div className="flex-1 min-h-0 flex gap-2.5 overflow-x-auto overflow-y-hidden pb-1">
          {STATIONS.map((st) => {
            const colItems = grouped[st.key];
            const lim = wipLimits[st.key];
            const overWip = lim !== null && colItems.length > lim;
            const isCollapsed = st.key === 'ship' && shipCollapsed;
            const selSet = selectedByCol[st.key];
            const isDropOver = dropTarget === st.key;

            if (isCollapsed) {
              return (
                <div
                  key={st.key}
                  onClick={() => {
                    setShipCollapsed(false);
                    window.localStorage.setItem('ron_ship_col_v2', '0');
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropTarget(st.key);
                  }}
                  onDragLeave={() => setDropTarget(null)}
                  onDrop={() => void handleDropOnCol(st.key)}
                  className={`flex-none w-12 h-full rounded-xl border bg-[var(--bg-surface)] cursor-pointer flex flex-col items-center py-3 gap-3 hover:border-[var(--accent-primary)] transition-colors ${
                    isDropOver ? 'border-2 border-dashed border-[var(--accent-primary)]' : 'border-[var(--border-hairline)]'
                  }`}
                  style={{ borderTopWidth: 3, borderTopColor: st.accentHex }}
                >
                  <span className="font-mono-tech text-[15px] font-extrabold text-emerald-400">
                    {colItems.length}
                  </span>
                  <span
                    className="text-[11px] font-bold text-[var(--text-secondary)] tracking-wider"
                    style={{ writingMode: 'vertical-rl' }}
                  >
                    {st.label} (Mở)
                  </span>
                </div>
              );
            }

            return (
              <div
                key={st.key}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropTarget(st.key);
                }}
                onDragLeave={() => setDropTarget(null)}
                onDrop={() => void handleDropOnCol(st.key)}
                className={`flex-none w-[280px] h-full rounded-xl border bg-[var(--bg-surface)] flex flex-col overflow-hidden transition-colors ${
                  isDropOver
                    ? dragState?.from === 'block'
                      ? 'border-2 border-dashed border-red-500'
                      : 'border-2 border-dashed border-[var(--accent-primary)]'
                    : 'border-[var(--border-hairline)]'
                }`}
              >
                {/* STATION HEADER (2-ROW COMPACT COUNT + WIP) */}
                <div
                  className={`shrink-0 px-2.5 py-2 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 ${
                    overWip ? (st.key === 'block' ? 'bg-red-500/10' : 'bg-amber-500/10') : 'bg-[var(--bg-elevated)]/60'
                  }`}
                  style={{ borderTopWidth: 3, borderTopColor: st.accentHex }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-tech text-[22px] font-extrabold leading-none" style={{ color: st.accentHex }}>
                      {colItems.length}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-bold text-[var(--text-primary)] leading-tight truncate">
                        {st.label}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] leading-tight truncate">{st.sub}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleEditWip(st.key, e)}
                      title="Bấm để chỉnh WIP Limit"
                      className={`px-1.5 py-0.5 rounded-full font-mono-tech text-[10px] font-bold border cursor-pointer ${
                        overWip
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {lim !== null ? `${colItems.length}/${lim}` : `WIP ${colItems.length}`}
                    </button>
                    {st.key === 'ship' && (
                      <button
                        type="button"
                        onClick={() => {
                          setShipCollapsed(true);
                          window.localStorage.setItem('ron_ship_col_v2', '1');
                        }}
                        className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10px] text-[var(--text-muted)] cursor-pointer"
                      >
                        Thu
                      </button>
                    )}
                  </div>
                </div>

                {/* STATION BULK ACTION BAR */}
                <div className="shrink-0 px-2.5 py-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 space-y-1.5">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <label className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={colItems.length > 0 && selSet.size === colItems.length}
                        onChange={(e) => handleToggleCol(st.key, e.target.checked)}
                      />
                      Chọn cột ({colItems.length})
                    </label>
                    <span className="font-mono-tech font-bold text-[var(--accent-kicker)]">
                      Đã chọn: {selSet.size}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {st.key === 'demand' && (
                      <button
                        type="button"
                        onClick={() => void handleColBulk('demand', 'RESUME')}
                        className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10px] font-bold cursor-pointer"
                      >
                        Lên chuyền
                      </button>
                    )}
                    {st.key === 'in_process' && (
                      <button
                        type="button"
                        onClick={() => void handleColBulk('in_process', 'HOLD')}
                        className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/35 text-[10px] font-bold cursor-pointer"
                      >
                        Hold
                      </button>
                    )}
                    {(st.key === 'block' || st.key === 'hold') && (
                      <button
                        type="button"
                        onClick={() => void handleColBulk(st.key, 'RESUME')}
                        className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10px] font-bold cursor-pointer"
                      >
                        {st.key === 'block' ? 'Gỡ & Chạy tiếp' : 'Resume'}
                      </button>
                    )}
                    {st.key === 'done' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleColBulk('done', 'PUSH_VERIFIER')}
                          className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-400 border border-sky-500/35 text-[10px] font-bold cursor-pointer"
                        >
                          Đẩy Verifier
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleColBulk('done', 'ACCEPT_OVERRIDE')}
                          className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10px] font-bold cursor-pointer"
                        >
                          Ship (Override)
                        </button>
                      </>
                    )}
                    {(st.key === 'verify' || st.key === 'accept') && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleColBulk(st.key, 'ACCEPT')}
                          className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10px] font-bold cursor-pointer"
                        >
                          Ship (ACCEPT)
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleColBulk(st.key, 'REWORK')}
                          className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/35 text-[10px] font-bold cursor-pointer"
                        >
                          Rework
                        </button>
                      </>
                    )}
                    {st.key !== 'ship' && st.key !== 'done' && st.key !== 'verify' && st.key !== 'accept' && (
                      <button
                        type="button"
                        onClick={() => void handleColBulk(st.key, 'CANCEL_ARCHIVE')}
                        className="px-2 py-0.5 rounded bg-red-500/10 text-red-400 border border-red-500/30 text-[10px] font-bold cursor-pointer"
                      >
                        Hủy rác
                      </button>
                    )}
                  </div>
                </div>

                {/* CARDS LIST (INDEPENDENT VERTICAL SCROLL, DARK SWISS SCROLLBAR) */}
                <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-2">
                  {colItems.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-[var(--text-muted)]">Trống</div>
                  ) : (
                    colItems.map((w) => {
                      const isSel = selSet.has(w.work_id);
                      const isLocked = st.key === 'block';
                      return (
                        <div
                          key={w.work_id}
                          draggable={!isLocked && st.key !== 'ship'}
                          onDragStart={(e) => {
                            if (isLocked || st.key === 'ship') {
                              e.preventDefault();
                              return;
                            }
                            setDragState({ wid: w.work_id, from: st.key });
                          }}
                          onDragEnd={() => {
                            setDragState(null);
                            setDropTarget(null);
                          }}
                          onClick={() => handleInspect(w.work_id)}
                          className={`rounded-lg border p-2.5 bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] cursor-pointer transition-all space-y-1.5 ${
                            isSel
                              ? 'border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]'
                              : 'border-[var(--border-hairline)]'
                          } ${isLocked ? 'border-l-4 border-l-red-500' : ''}`}
                        >
                          <div className="flex items-start gap-2">
                            <input
                              type="checkbox"
                              checked={isSel}
                              className="mt-0.5 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                handleToggleCard(
                                  st.key,
                                  w.work_id,
                                  e.target.checked,
                                  (e.nativeEvent as MouseEvent).shiftKey
                                )
                              }
                            />
                            <div className="text-[11.5px] font-semibold text-[var(--text-primary)] leading-snug line-clamp-2">
                              {w.title}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1">
                            <TimelineBadge item={w} />
                            <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[9.5px] text-[var(--text-secondary)]">
                              {w.jobId}
                            </span>
                          </div>

                          <LeadtimeBar item={w} />

                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--text-muted)] font-mono-tech">
                            <span className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                              {w.topicTag}
                            </span>
                            <span className="truncate">{w.agent_id || '-'}</span>
                            <span>· {w.age_label}</span>
                          </div>

                          {w.cleanBlocker && (
                            <div className="px-2 py-1 rounded bg-red-500/12 border border-red-500/30 text-[10px] font-mono-tech font-semibold text-red-400 break-words">
                              {w.cleanBlocker.slice(0, 90)}
                            </div>
                          )}

                          <div className="pt-1 border-t border-dashed border-[var(--border-hairline)] flex items-center justify-between text-[10px] font-mono-tech text-[var(--text-muted)]">
                            <span>{shortWid(w.work_id)}</span>
                            {isLocked ? (
                              <span className="inline-flex items-center gap-1 text-red-400 font-bold text-[9.5px]">
                                <Lock className="w-2.5 h-2.5" /> KHÓA KÉO
                              </span>
                            ) : (
                              <span className="font-bold text-[var(--text-primary)]">{w.progress_pct || 0}%</span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

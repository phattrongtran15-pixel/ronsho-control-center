import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { fetchShiftBoard, postPushVerifier, postSovereignWorkAction, type ShiftBoardResponse } from '../adapters/bridgeOpsClient';
import { useControlCenter } from '../state/ControlCenterContext';
import { callWorkBridge } from '../components/shell/WorkSovereignActionCard';
import type { WorkItem } from '../types/controlCenter';
import { QUADRANT_META, STATIONS, VIEW_CATALOG, enrichWorkItems, mergeWorkSources, shortWid, sortWorkItems, type CardDensity, type EnrichedWorkItem, type QuadrantCode, type StationKey, type WorkPresetKey, type WorkSortKey, type WorkViewMode } from '../components/work/workBoardModel';
import { LeadtimeBar, TimelineBadge, WorkMultiViews } from '../components/work/WorkMultiViews';
import { DispatchToolbar, type DispatchChecklistFilters, type SmartInsightPill } from '../components/work/DispatchToolbar';
const ALL_VIEW_IDS: WorkViewMode[] = VIEW_CATALOG.map((v) => v.id);
const DEFAULT_PINNED: WorkViewMode[] = VIEW_CATALOG.filter((v) => v.defaultPinned).map((v) => v.id);
function loadPinnedViews(): WorkViewMode[] { try { const raw = window.localStorage.getItem('ron_dispatch_pinned_views_v4'); if (raw) { const arr = (JSON.parse(raw) as WorkViewMode[]).filter((v) => ALL_VIEW_IDS.includes(v)); if (arr.length > 0) return arr; } } catch {} return DEFAULT_PINNED; }
function loadDefaultView(): WorkViewMode { const d = window.localStorage.getItem('ron_dispatch_default_view_v4') as WorkViewMode | null; return d && ALL_VIEW_IDS.includes(d) ? d : 'kanban'; }
const ACTION_TO_STATUS: Record<string, string> = { ACCEPT: 'ACCEPTED', HOLD: 'HOLD', RESUME: 'IN_PROCESS', REWORK: 'IN_PROCESS', CANCEL_ARCHIVE: 'CANCELLED' };
function loadWipLimits(): Record<StationKey, number | null> { const base = {} as Record<StationKey, number | null>; STATIONS.forEach((s) => { base[s.key] = s.defaultWip; }); try { const raw = window.localStorage.getItem('ron_kanban_wip_v2'); if (raw) { const parsed = JSON.parse(raw) as Record<string, number | null>; STATIONS.forEach((s) => { if (s.key in parsed) base[s.key] = parsed[s.key]; }); } } catch {} return base; }
function loadBoolMap(key: string, defaults: Partial<Record<StationKey, boolean>> = {}): Record<StationKey, boolean> { const base = {} as Record<StationKey, boolean>; STATIONS.forEach((s) => { base[s.key] = Boolean(defaults[s.key]); }); try { const raw = window.localStorage.getItem(key); if (raw) { const parsed = JSON.parse(raw) as Record<string, boolean>; STATIONS.forEach((s) => { if (s.key in parsed) base[s.key] = Boolean(parsed[s.key]); }); } } catch {} return base; }
export const M03WorkDispatch: React.FC = () => {
  const { snapshot, selectEntity, refreshSnapshot, navigate } = useControlCenter();
  const [board, setBoard] = useState<ShiftBoardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [defaultView, setDefaultViewState] = useState<WorkViewMode>(loadDefaultView);
  const [pinnedViews, setPinnedViews] = useState<WorkViewMode[]>(loadPinnedViews);
  const [viewMode, setViewMode] = useState<WorkViewMode>(() => { const saved = window.localStorage.getItem('ron_work_view_mode_v2') as WorkViewMode | null; return saved && ALL_VIEW_IDS.includes(saved) ? saved : loadDefaultView(); });
  const [liveSync, setLiveSync] = useState<boolean>(() => window.localStorage.getItem('ron_live_15s_v2') === '1');
  const [wipLimits, setWipLimits] = useState<Record<StationKey, number | null>>(loadWipLimits);
  const [collapsedCols, setCollapsedCols] = useState<Record<StationKey, boolean>>(() => loadBoolMap('ron_kanban_collapsed_v3', { ship: true }));
  const [hiddenCols, setHiddenCols] = useState<Record<StationKey, boolean>>(() => loadBoolMap('ron_kanban_hidden_v3'));
  const [autoHideEmpty, setAutoHideEmpty] = useState<boolean>(() => window.localStorage.getItem('ron_kanban_autohide_empty_v3') === '1');
  const [cardDensity, setCardDensity] = useState<CardDensity>(() => { const d = window.localStorage.getItem('ron_kanban_density_v3'); return d === 'compact' || d === 'full' ? d : 'standard'; });
  const [q, setQ] = useState('');
  const [preset, setPreset] = useState<WorkPresetKey>('ALL');
  const [sortBy, setSortBy] = useState<WorkSortKey>('UPDATED_DESC');
  const [filters, setFilters] = useState<DispatchChecklistFilters>({ domains: [], quadrants: [], owners: [], timelines: [], blockerMode: 'ALL' });
  const [hideAutoBind, setHideAutoBind] = useState<boolean>(() => window.localStorage.getItem('ron_dispatch_hide_autobind_v1') !== '0');
  const [mobileStation, setMobileStation] = useState<StationKey>('in_process');
  const [selectedByCol, setSelectedByCol] = useState<Record<StationKey, Set<string>>>(() => ({ demand: new Set(), in_process: new Set(), block: new Set(), hold: new Set(), done: new Set(), verify: new Set(), accept: new Set(), ship: new Set() }));
  const lastClickedRef = useRef<Partial<Record<StationKey, string>>>({});
  const [dragState, setDragState] = useState<{ wid: string; from: StationKey } | null>(null);
  const [dropTarget, setDropTarget] = useState<StationKey | null>(null);
  const notify = useCallback((msg: string) => { setToastMsg(msg); window.setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 3200); }, []);
  const loadBoard = useCallback(async (silent = false) => { if (!silent) setLoading(true); try { const res = await fetchShiftBoard(); setBoard(res); setError(null); } catch (err) { setError(err instanceof Error ? err.message : 'Không kết nối được Bridge :8001'); } finally { if (!silent) setLoading(false); } }, []);
  useEffect(() => { void loadBoard(false); }, [loadBoard]);
  useEffect(() => { if (!liveSync) return; const t = window.setInterval(() => void loadBoard(true), 15000); return () => window.clearInterval(t); }, [liveSync, loadBoard]);
  const workBriefMap = useMemo(() => { const m = new Map<string, WorkItem>(); (snapshot.works ?? []).forEach((w) => m.set(w.id, w)); return m; }, [snapshot.works]);
  const mergedRaw = useMemo(() => mergeWorkSources(board?.work_items ?? [], snapshot.works ?? []), [board, snapshot.works]);
  const enrichedAll = useMemo<EnrichedWorkItem[]>(() => enrichWorkItems(mergedRaw, workBriefMap), [mergedRaw, workBriefMap]);
  const autoBindCount = useMemo(() => enrichedAll.filter((w) => w.isAutoBind).length, [enrichedAll]);
  const domainOptions = useMemo(() => Array.from(new Set(enrichedAll.map((w) => w.categoryLabel))).sort(), [enrichedAll]);
  const ownerOptions = useMemo(() => Array.from(new Set(enrichedAll.map((w) => w.ownerNormalized))).sort(), [enrichedAll]);
  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = enrichedAll.filter((w) => {
      if (hideAutoBind && w.isAutoBind) return false;
      if (preset === 'NEED_RON' && w.station !== 'accept' && !w.needs_ron) return false;
      if (preset === 'HOT_Q1' && w.quadrantCode !== 'Q1' && w.station !== 'block') return false;
      if (preset === 'ACTIVE' && !['in_process','verify','block'].includes(w.station)) return false;
      if (filters.domains.length > 0 && !filters.domains.includes(w.categoryLabel)) return false;
      if (filters.quadrants.length > 0 && !filters.quadrants.includes(w.quadrantCode)) return false;
      if (filters.owners.length > 0 && !filters.owners.includes(w.ownerNormalized)) return false;
      if (filters.timelines.length > 0 && !filters.timelines.includes(w.timelineState)) return false;
      if (filters.blockerMode === 'BLOCKER' && !w.cleanBlocker && w.station !== 'block') return false;
      if (filters.blockerMode === 'OVERDUE' && !w.isOverdueWarning) return false;
      if (filters.blockerMode === 'CLEAN' && (w.cleanBlocker || w.isOverdueWarning || w.station === 'block')) return false;
      if (query) { const hay = `${w.work_id} ${w.jobId} ${w.displayTitle} ${w.title} ${w.categoryLabel} ${w.quadrantLabel} ${w.ownerNormalized} ${w.cleanBlocker} ${w.keyPointNote} ${w.next_action}`.toLowerCase(); if (!hay.includes(query)) return false; }
      return true;
    });
    return sortWorkItems(list, sortBy);
  }, [enrichedAll, hideAutoBind, preset, filters, q, sortBy]);
  const grouped = useMemo(() => { const g: Record<StationKey, EnrichedWorkItem[]> = { demand: [], in_process: [], block: [], hold: [], done: [], verify: [], accept: [], ship: [] }; filtered.forEach((w) => g[w.station].push(w)); return g; }, [filtered]);
  const stationCounts = useMemo(() => { const c = {} as Record<StationKey, number>; STATIONS.forEach((s) => { c[s.key] = grouped[s.key].length; }); return c; }, [grouped]);
  const toggleCollapseCol = useCallback((k: StationKey) => { setCollapsedCols((prev) => { const next = { ...prev, [k]: !prev[k] }; window.localStorage.setItem('ron_kanban_collapsed_v3', JSON.stringify(next)); return next; }); }, []);
  const toggleHideCol = useCallback((k: StationKey) => { setHiddenCols((prev) => { const next = { ...prev, [k]: !prev[k] }; window.localStorage.setItem('ron_kanban_hidden_v3', JSON.stringify(next)); return next; }); }, []);
  const toggleAutoHideEmpty = useCallback(() => { setAutoHideEmpty((prev) => { const next = !prev; window.localStorage.setItem('ron_kanban_autohide_empty_v3', next ? '1' : '0'); return next; }); }, []);
  const changeCardDensity = useCallback((d: CardDensity) => { setCardDensity(d); window.localStorage.setItem('ron_kanban_density_v3', d); }, []);
  const resetColumns = useCallback(() => { const empty = loadBoolMap('__none__'); setCollapsedCols(empty); setHiddenCols(empty); setAutoHideEmpty(false); window.localStorage.setItem('ron_kanban_collapsed_v3', JSON.stringify(empty)); window.localStorage.setItem('ron_kanban_hidden_v3', JSON.stringify(empty)); window.localStorage.setItem('ron_kanban_autohide_empty_v3', '0'); }, []);
  const collapseEmptyCols = useCallback(() => { setCollapsedCols((prev) => { const next = { ...prev }; STATIONS.forEach((s) => { if (stationCounts[s.key] === 0) next[s.key] = true; }); window.localStorage.setItem('ron_kanban_collapsed_v3', JSON.stringify(next)); return next; }); }, [stationCounts]);
  const toggleHideAutoBind = useCallback(() => { setHideAutoBind((prev) => { const next = !prev; window.localStorage.setItem('ron_dispatch_hide_autobind_v1', next ? '1' : '0'); return next; }); }, []);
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

  const runDispatchAction = useCallback(async (wid: string, act: string, reason: string): Promise<{ ok: boolean; detail: string }> => {
    const target = ACTION_TO_STATUS[act];
    if (target) {
      const viaProxy = await callWorkBridge(`/works/${encodeURIComponent(wid)}/status`, 'PATCH', { target_status: target, sovereign_confirmed: true, note: reason || `Ron: ${act}` });
      if (viaProxy.ok) return { ok: true, detail: target };
    }
    const fb = await postSovereignWorkAction({ work_id: wid, action: act, reason });
    return { ok: fb.ok, detail: fb.detail || fb.status || 'ACTION_FAILED' };
  }, []);

  const handleQuickAction = useCallback(
    async (wid: string, act: string, reason: string) => {
      const res = await runDispatchAction(wid, act, reason);
      if (!res.ok) {
        notify(`Không thực hiện được (${act}): ${res.detail}`);
        return;
      }
      notify(`Đã cập nhật ${shortWid(wid)} → ${res.detail}`);
      await syncAfterMutation();
    },
    [notify, runDispatchAction, syncAfterMutation]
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
      notify(`Đã đẩy ${shortWid(wid)} sang trạm 6. Đang kiểm định`);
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
      if (act === 'CANCEL_ARCHIVE' && !window.confirm(`Xác nhận Đóng / Hủy ${ids.length} việc ở trạm này?`)) {
        return;
      }
      if (act === 'ACCEPT_OVERRIDE') {
        if (!window.confirm(`Xác nhận Phê duyệt thẳng ${ids.length} việc chưa qua kiểm định GP-07?`)) {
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
              const r = await runDispatchAction(wid, act, `SYS03_BULK_${col.toUpperCase()}`);
              if (r.ok) ok += 1;
              else {
                fail += 1;
                failedIds.add(wid);
                lastErr = r.detail || 'ACTION_FAILED';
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
    [notify, runDispatchAction, selectedByCol, syncAfterMutation]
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

  const dbSummary = useMemo(() => ({ totalWorks: snapshot.counts.totalWorks ?? enrichedAll.length, accepted: snapshot.counts.accepted ?? enrichedAll.filter((w) => w.station === 'ship').length }), [snapshot.counts, enrichedAll]);
  const acceptedTotal = useMemo(() => enrichedAll.filter((w) => w.station === 'ship').length, [enrichedAll]);
  const togglePinView = useCallback((v: WorkViewMode) => { setPinnedViews((prev) => { const next = prev.includes(v) ? (prev.length > 1 ? prev.filter((x) => x !== v) : prev) : [...prev, v]; window.localStorage.setItem('ron_dispatch_pinned_views_v4', JSON.stringify(next)); return next; }); }, []);
  const movePinnedView = useCallback((v: WorkViewMode, dir: -1 | 1) => { setPinnedViews((prev) => { const i = prev.indexOf(v); const j = i + dir; if (i < 0 || j < 0 || j >= prev.length) return prev; const next = [...prev]; [next[i], next[j]] = [next[j], next[i]]; window.localStorage.setItem('ron_dispatch_pinned_views_v4', JSON.stringify(next)); return next; }); }, []);
  const handleSetDefaultView = useCallback((v: WorkViewMode) => { setDefaultViewState(v); window.localStorage.setItem('ron_dispatch_default_view_v4', v); notify(`Đã đặt ${v.toUpperCase()} làm góc nhìn mặc định khi mở SYS-03.`); }, [notify]);
  const resetViews = useCallback(() => { setPinnedViews(DEFAULT_PINNED); setDefaultViewState('kanban'); window.localStorage.setItem('ron_dispatch_pinned_views_v4', JSON.stringify(DEFAULT_PINNED)); window.localStorage.setItem('ron_dispatch_default_view_v4', 'kanban'); notify('Đã khôi phục thanh góc nhìn mặc định.'); }, [notify]);
  const handleUpdateQuadrant = useCallback(async (w: EnrichedWorkItem, nextQuad: QuadrantCode) => { const qm = QUADRANT_META[nextQuad]; const r = await callWorkBridge(`/works/${encodeURIComponent(w.work_id)}/brief`, 'POST', { problemTitle: w.displayTitle, categoryCode: w.categoryCode, categoryLabel: w.categoryLabel, importance: qm.imp, urgency: qm.urg, quadrant: qm.id, phenomenon: w.displayTitle, keyPoint: w.keyPointNote || w.cleanBlocker || '', deliveredSummary: '', recommendedAction: w.next_action || '', updatedBy: 'RON_HUMAN_SOVEREIGN' }); if (!r.ok) { notify(`Lỗi đổi ưu tiên ${nextQuad}: ${r.error || 'Bridge lỗi'}`); return; } notify(`Đã chuyển ${shortWid(w.work_id)} sang ${qm.label}`); await syncAfterMutation(); }, [notify, syncAfterMutation]);
  const handleDrillDomain = useCallback((dom: string) => { setFilters((prev) => ({ ...prev, domains: [dom] })); handleSetViewMode('table'); notify(`Đang lọc lĩnh vực: ${dom}`); }, [notify]);
  const handleDrillOwner = useCallback((ow: string) => { setFilters((prev) => ({ ...prev, owners: [ow] })); handleSetViewMode('table'); notify(`Đang lọc nhân sự AI: ${ow}`); }, [notify]);
  const handleDrillStation = useCallback((st: StationKey) => { setMobileStation(st); setCollapsedCols((prev) => ({ ...prev, [st]: false })); setHiddenCols((prev) => ({ ...prev, [st]: false })); handleSetViewMode('kanban'); }, []);
  const viewCounts = useMemo<Partial<Record<WorkViewMode, number>>>(() => ({ issues: filtered.filter((w) => w.station === 'block' || Boolean(w.cleanBlocker)).length, todo: filtered.filter((w) => w.station === 'accept' || w.station === 'block').length }), [filtered]);
  const insights = useMemo<SmartInsightPill[]>(() => { const out: SmartInsightPill[] = []; if (stationCounts.accept > 0) out.push({ id: 'acc', label: `${stationCounts.accept} việc đạt GP-07 chờ Ron duyệt`, tone: 'emerald', onClick: () => { setPreset('NEED_RON'); handleSetViewMode('todo'); } }); if (stationCounts.block > 0) out.push({ id: 'blk', label: `${stationCounts.block} việc bị chặn thật`, tone: 'red', onClick: () => handleSetViewMode('issues') }); if (stationCounts.done >= 10) out.push({ id: 'dn', label: `Cổ chai Trạm 5: ${stationCounts.done} chờ KĐ`, tone: 'amber', onClick: () => handleDrillStation('done') }); return out; }, [stationCounts, handleDrillStation]);
  return (
    <section data-testid="module-cmd-work-native" className="flex flex-col w-full min-h-[calc(100dvh-5.2rem)] md:h-[calc(100dvh-5.2rem)] pb-20 md:pb-0 gap-2 md:overflow-hidden">
      <DispatchToolbar
        totalFiltered={filtered.length}
        totalLoaded={enrichedAll.length}
        totalInDb={dbSummary.totalWorks}
        acceptedTotal={acceptedTotal}
        autoBindCount={autoBindCount}
        viewMode={viewMode}
        pinnedViews={pinnedViews}
        defaultView={defaultView}
        viewCounts={viewCounts}
        insights={insights}
        onChangeViewMode={handleSetViewMode}
        onTogglePinView={togglePinView}
        onMovePinnedView={movePinnedView}
        onSetDefaultView={handleSetDefaultView}
        onResetViews={resetViews}
        query={q}
        onChangeQuery={setQ}
        preset={preset}
        onChangePreset={setPreset}
        filters={filters}
        onChangeFilters={setFilters}
        hideAutoBind={hideAutoBind}
        onToggleHideAutoBind={toggleHideAutoBind}
        sortBy={sortBy}
        onChangeSortBy={setSortBy}
        domainOptions={domainOptions}
        ownerOptions={ownerOptions}
        stationCounts={stationCounts}
        collapsedCols={collapsedCols}
        hiddenCols={hiddenCols}
        autoHideEmpty={autoHideEmpty}
        cardDensity={cardDensity}
        onToggleCollapseCol={toggleCollapseCol}
        onToggleHideCol={toggleHideCol}
        onToggleAutoHideEmpty={toggleAutoHideEmpty}
        onChangeCardDensity={changeCardDensity}
        onResetColumns={resetColumns}
        onCollapseEmptyCols={collapseEmptyCols}
        liveSync={liveSync}
        onToggleLive={handleToggleLive}
        loading={loading}
        onRefresh={() => void syncAfterMutation()}
        onNavigateBack={() => navigate('M03_WORK')}
      />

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
          onUpdateQuadrant={(w, q) => void handleUpdateQuadrant(w, q)}
          onDrillDomain={handleDrillDomain}
          onDrillOwner={handleDrillOwner}
          onDrillStation={handleDrillStation}
          dbSummary={dbSummary}
        />
      ) : (
        <div className="flex-1 min-h-0 flex flex-col gap-2 md:overflow-hidden">
          {/* MOBILE 8-STATION QUICK JUMP (4x2 ALIGNED GRID) */}
          <div className="md:hidden grid grid-cols-4 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5">
            {STATIONS.map((st) => {
              const cnt = grouped[st.key].length;
              const active = mobileStation === st.key;
              return (
                <button key={st.key} type="button" data-compact-touch="true" onClick={() => setMobileStation(st.key)} className={`px-1.5 py-1 rounded-lg border text-left transition-colors cursor-pointer ${active ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]' : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'}`}>
                  <div className="flex items-center justify-between gap-1"><span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: st.accentHex }} /><span className="font-mono-tech text-[11px] font-extrabold tabular-nums" style={{ color: st.accentHex }}>{cnt}</span></div>
                  <div className="text-[9.5px] font-semibold truncate mt-0.5" >{st.shortLabel}</div>
                </button>
              );
            })}
          </div>
          <div className="flex-1 min-h-0 flex gap-2.5 md:overflow-x-auto md:overflow-y-hidden pb-1">
          {STATIONS.map((st) => {
            const colItems = grouped[st.key];
            if ((hiddenCols[st.key] || (autoHideEmpty && colItems.length === 0)) && mobileStation !== st.key) return null;
            const lim = wipLimits[st.key];
            const overWip = lim !== null && colItems.length > lim;
            const isCollapsed = Boolean(collapsedCols[st.key]) && mobileStation !== st.key;
            const selSet = selectedByCol[st.key];
            const isDropOver = dropTarget === st.key;
            if (isCollapsed) {
              return (
                <div key={st.key} onClick={() => toggleCollapseCol(st.key)} onDragOver={(e) => { e.preventDefault(); setDropTarget(st.key); }} onDragLeave={() => setDropTarget(null)} onDrop={() => void handleDropOnCol(st.key)} title={`Bấm để mở cột ${st.label}`} className={`hidden md:flex flex-none w-11 h-full rounded-xl border bg-[var(--bg-surface)] cursor-pointer flex-col items-center py-3 gap-3 hover:border-[var(--accent-primary)] transition-colors ${isDropOver ? 'border-2 border-dashed border-[var(--accent-primary)]' : 'border-[var(--border-hairline)]'}`} style={{ borderTopWidth: 3, borderTopColor: st.accentHex }}>
                  <span className="font-mono-tech text-[15px] font-extrabold" style={{ color: st.accentHex }}>{colItems.length}</span>
                  <span className="text-[11px] font-bold text-[var(--text-secondary)] tracking-wider" style={{ writingMode: 'vertical-rl' }}>{st.label} (Mở)</span>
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
                className={`${mobileStation === st.key ? 'flex w-full' : 'hidden'} md:flex flex-none md:w-[280px] md:h-full rounded-xl border bg-[var(--bg-surface)] flex-col overflow-hidden transition-colors ${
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
                      data-compact-touch="true" title="Bấm để chỉnh giới hạn WIP"
                      className={`px-1.5 py-0.5 rounded-full font-mono-tech text-[10px] font-bold border cursor-pointer ${
                        overWip
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {lim !== null ? `${colItems.length}/${lim}` : `WIP ${colItems.length}`}
                    </button>
                    <button type="button" data-compact-touch="true" onClick={() => toggleCollapseCol(st.key)} title="Thu gọn cột này thành thanh dọc" className="hidden md:inline-flex px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">Thu</button>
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
                        type="button" data-compact-touch="true"
                        onClick={() => void handleColBulk('demand', 'RESUME')}
                        className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10px] font-bold cursor-pointer"
                      >
                        Bắt đầu
                      </button>
                    )}
                    {st.key === 'in_process' && (
                      <button
                        type="button" data-compact-touch="true"
                        onClick={() => void handleColBulk('in_process', 'HOLD')}
                        className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/35 text-[10px] font-bold cursor-pointer"
                      >
                        Tạm hoãn
                      </button>
                    )}
                    {(st.key === 'block' || st.key === 'hold') && (
                      <button
                        type="button" data-compact-touch="true"
                        onClick={() => void handleColBulk(st.key, 'RESUME')}
                        className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10px] font-bold cursor-pointer"
                      >
                        {st.key === 'block' ? 'Gỡ & Chạy tiếp' : 'Chạy tiếp'}
                      </button>
                    )}
                    {st.key === 'done' && (
                      <>
                        <button
                          type="button" data-compact-touch="true"
                          onClick={() => void handleColBulk('done', 'PUSH_VERIFIER')}
                          className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-400 border border-sky-500/35 text-[10px] font-bold cursor-pointer"
                        >
                          Đẩy kiểm định
                        </button>
                        <button
                          type="button" data-compact-touch="true"
                          onClick={() => void handleColBulk('done', 'ACCEPT_OVERRIDE')}
                          className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10px] font-bold cursor-pointer"
                        >
                          Duyệt nhanh
                        </button>
                      </>
                    )}
                    {(st.key === 'verify' || st.key === 'accept') && (
                      <>
                        <button
                          type="button" data-compact-touch="true"
                          onClick={() => void handleColBulk(st.key, 'ACCEPT')}
                          className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 text-[10px] font-bold cursor-pointer"
                        >
                          Phê duyệt
                        </button>
                        <button
                          type="button" data-compact-touch="true"
                          onClick={() => void handleColBulk(st.key, 'REWORK')}
                          className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/35 text-[10px] font-bold cursor-pointer"
                        >
                          Làm lại
                        </button>
                      </>
                    )}
                    {st.key !== 'ship' && st.key !== 'done' && st.key !== 'verify' && st.key !== 'accept' && (
                      <button
                        type="button" data-compact-touch="true"
                        onClick={() => void handleColBulk(st.key, 'CANCEL_ARCHIVE')}
                        className="px-2 py-0.5 rounded bg-red-500/10 text-red-400 border border-red-500/30 text-[10px] font-bold cursor-pointer"
                      >
                        Đóng / Hủy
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
                            <div className="text-[11.5px] font-semibold text-[var(--text-primary)] leading-snug line-clamp-2" title={w.displayTitle}>
                              {w.displayTitle}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1">
                            <span className={`px-1.5 py-0.5 rounded border font-mono-tech text-[9px] font-bold ${w.quadrantCode === 'Q1' ? 'border-red-500/45 bg-red-500/15 text-red-300' : w.quadrantCode === 'Q2' ? 'border-amber-500/45 bg-amber-500/15 text-amber-300' : w.quadrantCode === 'Q3' ? 'border-sky-500/40 bg-sky-500/15 text-sky-300' : 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'}`}>{w.quadrantLabel}</span>
                            <TimelineBadge item={w} />
                            {w.isOverdueWarning && !w.cleanBlocker && (<span className="px-1.5 py-0.5 rounded border border-red-500/40 bg-red-500/12 font-mono-tech text-[9px] font-bold text-red-400">Quá hạn &gt;24h</span>)}
                          </div>

                          {cardDensity !== 'compact' && <LeadtimeBar item={w} />}
                          {cardDensity !== 'compact' && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--text-muted)] font-mono-tech">
                              <span className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)]">{w.categoryLabel}</span>
                              <span className="truncate">{w.ownerNormalized}</span>
                              <span>· {w.age_label}</span>
                            </div>
                          )}
                          {w.cleanBlocker && (
                            <div className="px-2 py-1 rounded bg-red-500/12 border border-red-500/35 text-[10px] font-mono-tech font-semibold text-red-400 break-words" title={w.cleanBlocker}>
                              {w.cleanBlocker.slice(0, cardDensity === 'full' ? 180 : 90)}
                            </div>
                          )}
                          {cardDensity !== 'compact' && w.keyPointNote && (
                            <div className="px-2 py-1 rounded bg-emerald-500/8 border border-emerald-500/25 text-[10px] text-[var(--text-secondary)] leading-snug break-words" title={w.keyPointNote}>
                              {w.keyPointNote.slice(0, cardDensity === 'full' ? 220 : 100)}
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
        </div>
      )}
    </section>
  );
};

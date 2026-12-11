import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Clock,
  Pause,
  Play,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  fetchShiftBoard,
  postPushVerifier,
  postSovereignWorkAction,
  type ShiftBoardResponse,
  type ShiftBoardWorkItem,
} from '../../adapters/bridgeOpsClient';
import { useControlCenter } from '../../state/ControlCenterContext';

export type WorkCommandKpiFilter = 'ALL' | 'IN_PROCESS' | 'NEEDS_RON' | 'VERIFY' | 'BLOCKED_HOLD' | 'STALE';

export interface ShiftBoardSummaryCounts {
  total: number;
  inProcess: number;
  needsRon: number;
  verify: number;
  blockedHold: number;
  stale: number;
  urgent: number;
  updatedAt?: string;
  items: ShiftBoardWorkItem[];
}

interface MissionShiftBoardPanelProps {
  externalKpiFilter?: WorkCommandKpiFilter | null;
  externalStateFilter?: string | null;
  refreshNonce?: number;
  onSummaryChange?: (summary: ShiftBoardSummaryCounts) => void;
  hideInternalKpiCards?: boolean;
}

const EMPTY_SHIFT_ITEMS: ShiftBoardWorkItem[] = [];

const OWNER_OPTIONS = [
  'GEMINI_EXEC',
  'ANTIGRAVITY_EXEC',
  'CODEX_EXEC',
  'CLAUDE_EXEC',
  'KILO_EXEC',
  'CHATGPT_WEB',
] as const;

type AgeFilter = 'ALL' | 'LT_24H' | 'GT_24H' | 'GT_3D' | 'GT_7D';
type BlockerFilter = 'ALL' | 'HAS_BLOCKER' | 'EXPIRED_LEASE' | 'NO_BLOCKER';
type ChatBindingFilter = 'ALL' | 'BOUND' | 'UNBOUND';
type BatchActionKind = 'PUSH_VERIFIER' | 'ACCEPT' | 'CANCEL_ARCHIVE';

function isUrgentItem(w: ShiftBoardWorkItem): boolean {
  const st = (w.canonical_state || '').toUpperCase();
  return (
    st === 'BLOCKED' ||
    st === 'HOLD' ||
    w.fault_flag ||
    w.is_stale ||
    !w.has_owner ||
    w.owner_health === 'EXPIRED_LEASE' ||
    Boolean(w.blocker && w.blocker.trim())
  );
}

function isActiveOrVerifyItem(w: ShiftBoardWorkItem): boolean {
  const st = (w.canonical_state || '').toUpperCase();
  return st === 'IN_PROCESS' || st === 'DONE' || st === 'VERIFIED' || st === 'PENDING';
}

export const MissionShiftBoardPanel: React.FC<MissionShiftBoardPanelProps> = ({
  externalKpiFilter = null,
  externalStateFilter = null,
  refreshNonce = 0,
  onSummaryChange,
  hideInternalKpiCards = false,
}) => {
  const { navigate, refreshSnapshot } = useControlCenter();
  const [data, setData] = useState<ShiftBoardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Operational filters (matching RON-SHO Work Command Center)
  const [kpiFilter, setKpiFilter] = useState<WorkCommandKpiFilter>('ALL');
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<string>('ALL');
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');
  const [ageFilter, setAgeFilter] = useState<AgeFilter>('ALL');
  const [blockerFilter, setBlockerFilter] = useState<BlockerFilter>('ALL');
  const [chatFilter, setChatFilter] = useState<ChatBindingFilter>('ALL');
  const [hideAutoBind, setHideAutoBind] = useState<boolean>(false);

  // Batch selection & execution
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchConfirm, setBatchConfirm] = useState<BatchActionKind | null>(null);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number; kind: BatchActionKind } | null>(null);
  const [batchFeedback, setBatchFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [batchFeedbackFading, setBatchFeedbackFading] = useState(false);

  // Single-item Sovereign Action Drawer
  const [selected, setSelected] = useState<ShiftBoardWorkItem | null>(null);
  const [newOwner, setNewOwner] = useState('GEMINI_EXEC');
  const [reason, setReason] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (externalKpiFilter) {
      setKpiFilter(externalKpiFilter);
    }
  }, [externalKpiFilter]);

  useEffect(() => {
    setStateFilter(externalStateFilter ? externalStateFilter.toUpperCase() : 'ALL');
  }, [externalStateFilter]);

  useEffect(() => {
    if (!batchFeedback) {
      setBatchFeedbackFading(false);
      return;
    }
    setBatchFeedbackFading(false);
    const t1 = window.setTimeout(() => setBatchFeedbackFading(true), 4000);
    const t2 = window.setTimeout(() => {
      setBatchFeedback(null);
      setBatchFeedbackFading(false);
    }, 5000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [batchFeedback]);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchShiftBoard();
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard, refreshNonce]);

  const items = data?.work_items ?? EMPTY_SHIFT_ITEMS;

  const counts = useMemo(() => {
    let inProcess = 0;
    let needsRon = 0;
    let verify = 0;
    let blockedHold = 0;
    let stale = 0;
    let urgent = 0;
    for (const w of items) {
      const st = (w.canonical_state || '').toUpperCase();
      if (st === 'IN_PROCESS') inProcess += 1;
      if (w.needs_ron) needsRon += 1;
      if (st === 'DONE' || st === 'VERIFIED') verify += 1;
      if (st === 'BLOCKED' || st === 'HOLD') blockedHold += 1;
      if (w.is_stale || !w.has_owner || w.owner_health === 'EXPIRED_LEASE') stale += 1;
      if (isUrgentItem(w)) urgent += 1;
    }
    return { total: items.length, inProcess, needsRon, verify, blockedHold, stale, urgent };
  }, [items]);

  useEffect(() => {
    if (!onSummaryChange || !data) return;
    onSummaryChange({
      ...counts,
      updatedAt: data.timestamp_utc,
      items,
    });
  }, [counts, data, items, onSummaryChange]);

  const ownerList = useMemo(() => {
    const set = new Set<string>();
    for (const w of items) {
      set.add(w.agent_id && w.agent_id.trim() ? w.agent_id.trim() : 'UNBOUND');
    }
    return Array.from(set).sort();
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((w) => {
      const st = (w.canonical_state || '').toUpperCase();
      if (kpiFilter === 'IN_PROCESS' && st !== 'IN_PROCESS') return false;
      if (kpiFilter === 'NEEDS_RON' && !w.needs_ron) return false;
      if (kpiFilter === 'VERIFY' && st !== 'DONE' && st !== 'VERIFIED') return false;
      if (kpiFilter === 'BLOCKED_HOLD' && st !== 'BLOCKED' && st !== 'HOLD') return false;
      if (kpiFilter === 'STALE' && !w.is_stale && w.has_owner && w.owner_health !== 'EXPIRED_LEASE') return false;

      if (stateFilter !== 'ALL' && st !== stateFilter) return false;

      const normOwner = w.agent_id && w.agent_id.trim() ? w.agent_id.trim() : 'UNBOUND';
      if (ownerFilter !== 'ALL' && normOwner !== ownerFilter) return false;

      const ageSec = Number(w.age_seconds || 0);
      if (ageFilter === 'LT_24H' && ageSec >= 86400) return false;
      if (ageFilter === 'GT_24H' && ageSec < 86400) return false;
      if (ageFilter === 'GT_3D' && ageSec < 86400 * 3) return false;
      if (ageFilter === 'GT_7D' && ageSec < 86400 * 7) return false;

      if (blockerFilter === 'HAS_BLOCKER' && !w.blocker && !w.fault_flag) return false;
      if (blockerFilter === 'EXPIRED_LEASE' && w.owner_health !== 'EXPIRED_LEASE') return false;
      if (blockerFilter === 'NO_BLOCKER' && (Boolean(w.blocker) || w.fault_flag)) return false;

      if (chatFilter === 'BOUND' && !w.has_chat_binding) return false;
      if (chatFilter === 'UNBOUND' && w.has_chat_binding) return false;

      if (hideAutoBind && /^(\[mcp[^\]]*\]\s*)?mcp\s*auto-?bind/i.test((w.title || '').trim())) return false;

      if (!q) return true;
      return (
        w.work_id.toLowerCase().includes(q) ||
        w.title.toLowerCase().includes(q) ||
        (w.agent_id || '').toLowerCase().includes(q) ||
        (w.blocker || '').toLowerCase().includes(q) ||
        (w.next_action || '').toLowerCase().includes(q) ||
        (w.blocker_or_next || '').toLowerCase().includes(q)
      );
    });
  }, [items, kpiFilter, stateFilter, ownerFilter, ageFilter, blockerFilter, chatFilter, hideAutoBind, query]);

  const grouped = useMemo(() => {
    const urgentRows: ShiftBoardWorkItem[] = [];
    const activeRows: ShiftBoardWorkItem[] = [];
    const otherRows: ShiftBoardWorkItem[] = [];
    for (const w of filtered) {
      if (isUrgentItem(w)) {
        urgentRows.push(w);
      } else if (isActiveOrVerifyItem(w)) {
        activeRows.push(w);
      } else {
        otherRows.push(w);
      }
    }
    return { urgentRows, activeRows, otherRows };
  }, [filtered]);

  const filteredIds = useMemo(() => filtered.map((w) => w.work_id), [filtered]);
  const visibleSelectedIds = useMemo(
    () => selectedIds.filter((id) => filteredIds.includes(id)),
    [selectedIds, filteredIds]
  );
  const allFilteredSelected = filteredIds.length > 0 && visibleSelectedIds.length === filteredIds.length;

  const toggleSelectOne = (id: string) => {
    setBatchConfirm(null);
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllFiltered = () => {
    setBatchConfirm(null);
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const clearAllFilters = () => {
    setKpiFilter('ALL');
    setQuery('');
    setStateFilter('ALL');
    setOwnerFilter('ALL');
    setAgeFilter('ALL');
    setBlockerFilter('ALL');
    setChatFilter('ALL');
    setHideAutoBind(false);
  };

  const executeBatchAction = async (kind: BatchActionKind) => {
    const targets = [...visibleSelectedIds];
    if (targets.length === 0) return;
    if (batchConfirm !== kind) {
      setBatchConfirm(kind);
      return;
    }
    setBatchConfirm(null);
    setBatchFeedback(null);
    setBatchProgress({ done: 0, total: targets.length, kind });
    let okCount = 0;
    let failCount = 0;

    for (let i = 0; i < targets.length; i += 1) {
      const id = targets[i];
      try {
        const res =
          kind === 'PUSH_VERIFIER'
            ? await postPushVerifier(id)
            : await postSovereignWorkAction({
                work_id: id,
                action: kind,
                reason: `WORK_CONTROL_BATCH_${kind}`,
              });
        if (res.ok) {
          okCount += 1;
          setSelectedIds((prev) => prev.filter((x) => x !== id));
        } else {
          failCount += 1;
        }
      } catch {
        failCount += 1;
      }
      setBatchProgress({ done: i + 1, total: targets.length, kind });
    }

    setBatchProgress(null);
    const labelMap: Record<BatchActionKind, string> = {
      PUSH_VERIFIER: 'Đẩy Verifier hàng loạt',
      ACCEPT: 'Ron Duyệt (ACCEPT) hàng loạt',
      CANCEL_ARCHIVE: 'Hủy / Lưu trữ rác hàng loạt',
    };
    setBatchFeedback({
      ok: failCount === 0,
      text:
        failCount === 0
          ? `${labelMap[kind]} thành công ${okCount}/${targets.length} việc.`
          : `${labelMap[kind]}: ${okCount} thành công, ${failCount} thất bại.`,
    });
    await loadBoard();
    void refreshSnapshot();
  };

  const openDrawer = (item: ShiftBoardWorkItem) => {
    setSelected(item);
    setNewOwner(
      item.agent_id && OWNER_OPTIONS.includes(item.agent_id as (typeof OWNER_OPTIONS)[number])
        ? item.agent_id
        : 'GEMINI_EXEC'
    );
    setReason('');
    setConfirmCancel(false);
    setFeedback(null);
  };

  const runAction = async (
    action: 'REASSIGN_OWNER' | 'RESUME' | 'HOLD' | 'CANCEL_ARCHIVE' | 'ACCEPT' | 'PUSH_VERIFIER'
  ) => {
    if (!selected) return;
    if (action === 'CANCEL_ARCHIVE' && !confirmCancel) {
      setConfirmCancel(true);
      return;
    }
    setBusyAction(action);
    setFeedback(null);
    setConfirmCancel(false);
    try {
      if (action === 'PUSH_VERIFIER') {
        const res = await postPushVerifier(selected.work_id);
        setFeedback({
          ok: res.ok,
          text: res.ok
            ? `Đã đẩy ${selected.work_id} sang hàng đợi Verifier khác họ.`
            : `Lỗi: ${res.detail}`,
        });
      } else {
        const res = await postSovereignWorkAction({
          work_id: selected.work_id,
          action,
          new_owner: action === 'REASSIGN_OWNER' ? newOwner : '',
          reason: reason.trim() || `RON_WORK_CONTROL_${action}`,
        });
        setFeedback({
          ok: res.ok,
          text: res.ok
            ? `Đã thực thi ${action} thành công trên AIOS.db.`
            : `Không thể thực thi (${res.status}): ${res.detail || 'Từ chối từ Bridge'}`,
        });
      }
      await loadBoard();
      void refreshSnapshot();
    } catch (e) {
      setFeedback({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusyAction(null);
    }
  };

  const renderWorkRow = (w: ShiftBoardWorkItem) => {
    const isChecked = selectedIds.includes(w.work_id);
    const st = (w.canonical_state || 'UNKNOWN').toUpperCase();
    const stateBadgeClass =
      st === 'IN_PROCESS'
        ? 'bg-blue-500/15 text-blue-500 dark:text-blue-400 border-blue-500/35'
        : st === 'ACCEPTED'
          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/35'
          : st === 'VERIFIED'
            ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/35'
            : st === 'BLOCKED'
              ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/35'
              : st === 'HOLD'
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/35'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]';

    return (
      <tr
        key={w.work_id}
        className={`transition-colors ${
          isChecked ? 'bg-[var(--accent-primary)]/8' : 'hover:bg-[var(--bg-hover)]/70'
        }`}
      >
        <td className="py-2.5 pl-3 pr-1 align-top w-8">
          <input
            type="checkbox"
            checked={isChecked}
            onChange={() => toggleSelectOne(w.work_id)}
            aria-label={`Chọn ${w.work_id}`}
            className="mt-1 accent-[var(--accent-primary)] w-3.5 h-3.5 cursor-pointer"
          />
        </td>
        <td className="py-2.5 px-2 max-w-[300px] align-top">
          <div className="font-semibold text-[var(--text-primary)] leading-snug line-clamp-2" title={w.title}>
            {w.title}
          </div>
          <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5">
            <span className="text-[var(--accent-kicker)]">{w.work_id.slice(0, 14)}</span>
            {w.chat_binding && <span className="truncate">· {w.chat_binding}</span>}
          </div>
        </td>
        <td className="py-2.5 px-2 whitespace-nowrap align-top">
          <div className="text-[11px] text-[var(--text-primary)]">
            <span className="text-[var(--text-muted)]">Làm: </span>
            <span className="font-mono-tech font-semibold">{w.agent_id || 'UNBOUND'}</span>
          </div>
          {w.verifier_status && (
            <div className="text-[10.5px] text-[var(--text-secondary)] mt-0.5">
              <span className="text-[var(--text-muted)]">Check: </span>
              <span className="font-mono-tech">{w.verifier_status}</span>
            </div>
          )}
          {w.owner_health === 'EXPIRED_LEASE' && (
            <div className="font-mono-tech text-[10px] font-bold text-red-500 dark:text-red-400 mt-0.5">
              EXPIRED_LEASE
            </div>
          )}
        </td>
        <td className="py-2.5 px-2 whitespace-nowrap align-top">
          <div className="flex flex-col items-start gap-1">
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tech font-bold border ${stateBadgeClass}`}>
              {st}
            </span>
            {w.is_stale && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono-tech font-bold bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/35">
                STALE
              </span>
            )}
          </div>
        </td>
        <td className="py-2.5 px-2 whitespace-nowrap w-[135px] align-top">
          <div className="font-mono-tech text-[11px] font-semibold text-[var(--text-primary)] mb-1">
            {w.checkpoint_label || `CP · ${w.progress_pct || 0}%`}
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--accent-primary)]"
              style={{ width: `${Math.min(100, Math.max(4, w.progress_pct || 0))}%` }}
            />
          </div>
        </td>
        <td className="py-2.5 px-2 whitespace-nowrap align-top">
          <div className="text-[11.5px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1">
            <Clock className="w-3 h-3 text-[var(--text-muted)]" />
            <span>{w.age_label || '-'}</span>
          </div>
          <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-0.5">{w.updated_vn}</div>
        </td>
        <td className="py-2.5 px-2 max-w-[260px] align-top">
          {w.blocker ? (
            <div className="text-[11.5px] leading-snug break-words text-red-600 dark:text-red-400" title={w.blocker}>
              <span className="font-bold">Blocker: </span>
              <span>{w.blocker}</span>
            </div>
          ) : (
            <div className="text-[11.5px] text-[var(--text-secondary)] truncate" title={w.next_action || w.blocker_or_next}>
              {w.next_action || w.blocker_or_next || '—'}
            </div>
          )}
        </td>
        <td className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap align-top">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => openDrawer(w)}
              className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-[11px] font-semibold cursor-pointer"
            >
              Chi tiết
            </button>
            <button
              type="button"
              onClick={() => navigate('M14_AGENT_LIVE_TRACE')}
              title="Mở Agent Live Trace"
              className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer inline-flex items-center"
            >
              <Activity className="w-3.5 h-3.5" />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-3">
      {/* 5 Operational KPI Cards (Work Command Center style) */}
      {!hideInternalKpiCards && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {(
            [
              {
                id: 'IN_PROCESS' as const,
                value: counts.inProcess,
                label: 'Đang thực thi',
                sub: 'IN_PROCESS',
                colorClass: 'text-blue-500 dark:text-blue-400',
              },
              {
                id: 'NEEDS_RON' as const,
                value: counts.needsRon,
                label: 'Cần Ron quyết định',
                sub: 'Sự cố / Chờ ACCEPTED',
                colorClass: 'text-red-500 dark:text-red-400',
              },
              {
                id: 'VERIFY' as const,
                value: counts.verify,
                label: 'Chờ kiểm định',
                sub: 'DONE / VERIFIED',
                colorClass: 'text-amber-500 dark:text-amber-400',
              },
              {
                id: 'BLOCKED_HOLD' as const,
                value: counts.blockedHold,
                label: 'Blocked / Hold',
                sub: 'Đang tạm dừng',
                colorClass: 'text-rose-500 dark:text-rose-400',
              },
              {
                id: 'STALE' as const,
                value: counts.stale,
                label: 'Stale / Mất owner',
                sub: 'Quá 24h / Unbound',
                colorClass: 'text-slate-600 dark:text-slate-300',
              },
            ]
          ).map((card) => {
            const active = kpiFilter === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setKpiFilter((prev) => (prev === card.id ? 'ALL' : card.id))}
                className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 ring-1 ring-[var(--accent-primary)]/40'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)]/60'
                }`}
              >
                <div className={`text-[20px] font-bold tabular-nums leading-tight ${card.colorClass}`}>
                  {card.value}
                </div>
                <div className="text-[12px] font-semibold text-[var(--text-primary)] mt-0.5 truncate">
                  {card.label}
                </div>
                <div className="text-[10.5px] text-[var(--text-muted)] truncate">{card.sub}</div>
              </button>
            );
          })}
        </div>
      )}

      {/* Multi-Filter Toolbar (Search + 5 Dropdowns + Xóa lọc + Đồng bộ) */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm Work ID, tiêu đề, blocker, next action..."
            className="h-8 pl-8 pr-3 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>

        <select
          aria-label="Lọc theo State"
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11.5px] text-[var(--text-primary)] cursor-pointer"
        >
          <option value="ALL">State: Tất cả</option>
          <option value="IN_PROCESS">IN_PROCESS</option>
          <option value="DONE">DONE</option>
          <option value="VERIFIED">VERIFIED</option>
          <option value="HOLD">HOLD</option>
          <option value="BLOCKED">BLOCKED</option>
          <option value="ACCEPTED">ACCEPTED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>

        <select
          aria-label="Lọc theo Owner"
          value={ownerFilter}
          onChange={(e) => setOwnerFilter(e.target.value)}
          className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11.5px] text-[var(--text-primary)] cursor-pointer max-w-[160px]"
        >
          <option value="ALL">Owner: Tất cả</option>
          {ownerList.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo Tuổi việc"
          value={ageFilter}
          onChange={(e) => setAgeFilter(e.target.value as AgeFilter)}
          className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11.5px] text-[var(--text-primary)] cursor-pointer"
        >
          <option value="ALL">Tuổi việc: Tất cả</option>
          <option value="LT_24H">Dưới 24 giờ</option>
          <option value="GT_24H">Quá 24 giờ (Stale)</option>
          <option value="GT_3D">Quá 3 ngày</option>
          <option value="GT_7D">Quá 7 ngày</option>
        </select>

        <select
          aria-label="Lọc theo Blocker"
          value={blockerFilter}
          onChange={(e) => setBlockerFilter(e.target.value as BlockerFilter)}
          className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11.5px] text-[var(--text-primary)] cursor-pointer"
        >
          <option value="ALL">Blocker: Tất cả</option>
          <option value="HAS_BLOCKER">Có Blocker / Fault</option>
          <option value="EXPIRED_LEASE">Hết Lease (Expired)</option>
          <option value="NO_BLOCKER">Không có Blocker</option>
        </select>

        <select
          aria-label="Lọc theo Chat Binding"
          value={chatFilter}
          onChange={(e) => setChatFilter(e.target.value as ChatBindingFilter)}
          className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11.5px] text-[var(--text-primary)] cursor-pointer"
        >
          <option value="ALL">Chat Binding: Tất cả</option>
          <option value="BOUND">Đã gắn Chat</option>
          <option value="UNBOUND">Chưa gắn Chat</option>
        </select>

        <button
          type="button"
          onClick={() => setHideAutoBind((v) => !v)}
          title="Ẩn các bản ghi tự động MCP Auto-Bind để tập trung vào Work chính"
          className={`h-8 px-2.5 rounded-lg border text-[11.5px] font-medium cursor-pointer transition-colors ${
            hideAutoBind
              ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]'
          }`}
        >
          {hideAutoBind ? 'Đang ẩn Auto-Bind nhiễu' : 'Ẩn Auto-Bind nhiễu'}
        </button>

        <button
          type="button"
          onClick={clearAllFilters}
          className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] text-[var(--text-secondary)] cursor-pointer"
        >
          Xóa lọc
        </button>
      </div>

      {/* Batch Operations Bar (Select All + 3 Sovereign Batch Actions) */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 text-[12px] font-medium text-[var(--text-primary)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={allFilteredSelected}
            onChange={toggleSelectAllFiltered}
            className="accent-[var(--accent-primary)] w-3.5 h-3.5 cursor-pointer"
          />
          <span>Chọn tất cả đang lọc (Select All)</span>
          <span className="font-mono-tech text-[11.5px] text-[var(--accent-kicker)] font-semibold">
            Đã chọn: {visibleSelectedIds.length} việc
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-1.5">
          {batchProgress ? (
            <span className="font-mono-tech text-[11.5px] text-[var(--accent-kicker)] px-2.5 py-1 rounded-md border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10">
              Đang xử lý {batchProgress.done}/{batchProgress.total}...
            </span>
          ) : (
            <>
              <button
                type="button"
                disabled={visibleSelectedIds.length === 0}
                onClick={() => void executeBatchAction('PUSH_VERIFIER')}
                className={`h-8 px-3 rounded-lg text-[11.5px] font-semibold border cursor-pointer disabled:opacity-40 transition-colors ${
                  batchConfirm === 'PUSH_VERIFIER'
                    ? 'bg-sky-600 text-white border-sky-500'
                    : 'border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300 hover:bg-sky-500/20'
                }`}
              >
                {batchConfirm === 'PUSH_VERIFIER'
                  ? `Xác nhận Đẩy Verifier (${visibleSelectedIds.length})?`
                  : 'Đẩy Verifier hàng loạt'}
              </button>

              <button
                type="button"
                disabled={visibleSelectedIds.length === 0}
                onClick={() => void executeBatchAction('ACCEPT')}
                className={`h-8 px-3 rounded-lg text-[11.5px] font-semibold border cursor-pointer disabled:opacity-40 transition-colors ${
                  batchConfirm === 'ACCEPT'
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-emerald-600/90 hover:bg-emerald-600 text-white border-emerald-500/50'
                }`}
              >
                {batchConfirm === 'ACCEPT'
                  ? `Xác nhận Ron Duyệt (${visibleSelectedIds.length})?`
                  : 'Ron Duyệt (ACCEPT) hàng loạt'}
              </button>

              <button
                type="button"
                disabled={visibleSelectedIds.length === 0}
                onClick={() => void executeBatchAction('CANCEL_ARCHIVE')}
                className={`h-8 px-3 rounded-lg text-[11.5px] font-semibold border cursor-pointer disabled:opacity-40 transition-colors ${
                  batchConfirm === 'CANCEL_ARCHIVE'
                    ? 'bg-red-600 text-white border-red-500'
                    : 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20'
                }`}
              >
                {batchConfirm === 'CANCEL_ARCHIVE'
                  ? `Xác nhận Hủy / Lưu trữ (${visibleSelectedIds.length})?`
                  : 'Hủy / Lưu trữ rác hàng loạt'}
              </button>

              {batchConfirm && (
                <button
                  type="button"
                  onClick={() => setBatchConfirm(null)}
                  className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] cursor-pointer"
                >
                  Thôi
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {batchFeedback && (
        <div
          className={`rounded-lg px-3 py-2 text-[12px] border transition-opacity duration-1000 ${
            batchFeedbackFading ? 'opacity-0' : 'opacity-100'
          } ${
            batchFeedback.ok
              ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-kicker)]'
              : 'border-red-500/40 bg-red-500/10 text-red-500 dark:text-red-400'
          }`}
        >
          {batchFeedback.text}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-[12px] text-red-500 dark:text-red-400">
          Lỗi tải Work Command Center: {error}
        </div>
      )}

      {/* Priority-Grouped Operational Table (matching RON-SHO Work Command Center) */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
        <div className="max-h-[480px] overflow-y-auto overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12px] min-w-[920px]">
            <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] text-[10.5px] uppercase text-[var(--text-muted)] font-mono-tech">
              <tr>
                <th className="py-2.5 pl-3 pr-1 w-8">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAllFiltered}
                    aria-label="Chọn tất cả"
                    className="accent-[var(--accent-primary)] w-3.5 h-3.5 cursor-pointer"
                  />
                </th>
                <th className="py-2.5 px-2">WORK (CHỦ ĐỀ &amp; HIỆN TRẠNG)</th>
                <th className="py-2.5 px-2">AI LÀM / AI CHECK</th>
                <th className="py-2.5 px-2">STATE</th>
                <th className="py-2.5 px-2">PROGRESS / CHECKPOINT</th>
                <th className="py-2.5 px-2">TUỔI VIỆC</th>
                <th className="py-2.5 px-2">BLOCKER / NEXT ACTION</th>
                <th className="py-2.5 pl-2 pr-3 text-right">HÀNH ĐỘNG</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[12px] text-[var(--text-muted)]">
                    {loading ? 'Đang nạp dữ liệu Work Command Center...' : 'Không có công việc nào khớp bộ lọc.'}
                  </td>
                </tr>
              ) : (
                <>
                  {grouped.urgentRows.length > 0 && (
                    <>
                      <tr className="bg-red-500/10 border-y border-red-500/25">
                        <td colSpan={8} className="py-2 px-3">
                          <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold text-red-600 dark:text-red-400">
                            <span>1. CẦN XỬ LÝ NGAY (Blocked · Fault · Stale · Mất Owner/Lease)</span>
                            <span className="font-mono-tech">{grouped.urgentRows.length} việc</span>
                          </div>
                        </td>
                      </tr>
                      {grouped.urgentRows.slice(0, 80).map(renderWorkRow)}
                    </>
                  )}

                  {grouped.activeRows.length > 0 && (
                    <>
                      <tr className="bg-blue-500/10 border-y border-blue-500/25">
                        <td colSpan={8} className="py-2 px-3">
                          <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold text-blue-600 dark:text-blue-400">
                            <span>2. ĐANG THỰC THI &amp; CHỜ KIỂM ĐỊNH (In Process · Done · Verified)</span>
                            <span className="font-mono-tech">{grouped.activeRows.length} việc</span>
                          </div>
                        </td>
                      </tr>
                      {grouped.activeRows.slice(0, 80).map(renderWorkRow)}
                    </>
                  )}

                  {grouped.otherRows.length > 0 && (
                    <>
                      <tr className="bg-[var(--bg-surface)] border-y border-[var(--border-hairline)]">
                        <td colSpan={8} className="py-2 px-3">
                          <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold text-[var(--text-secondary)]">
                            <span>3. ĐÃ NGHIỆM THU / LƯU TRỮ (Accepted · Cancelled)</span>
                            <span className="font-mono-tech">{grouped.otherRows.length} việc</span>
                          </div>
                        </td>
                      </tr>
                      {grouped.otherRows.slice(0, 60).map(renderWorkRow)}
                    </>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sovereign Action Modal Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex justify-end">
          <div className="w-full max-w-[460px] h-full bg-[var(--bg-surface)] border-l border-[var(--border-strong)] p-5 flex flex-col gap-4 overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
              <div className="min-w-0">
                <span className="font-mono-tech text-[10.5px] text-[var(--accent-kicker)] font-bold">
                  QUYỀN ĐIỀU HÀNH CỦA RON · SOVEREIGN
                </span>
                <h3 className="text-[14px] font-bold text-[var(--text-primary)] mt-1 leading-snug">
                  {selected.title}
                </h3>
                <div className="font-mono-tech text-[11px] text-[var(--text-muted)] mt-1 break-all">
                  {selected.work_id}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11.5px]">
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">Trạng thái</div>
                <div className="font-mono-tech font-bold text-[var(--text-primary)] mt-0.5">
                  {selected.canonical_state} · {selected.owner_health}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">Checkpoint</div>
                <div className="font-mono-tech font-bold text-[var(--text-primary)] mt-0.5">
                  {selected.checkpoint_label || `${selected.progress_pct}%`}
                </div>
              </div>
            </div>

            {(selected.blocker || selected.next_action) && (
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-1.5 text-[12px]">
                {selected.blocker && (
                  <div className="text-red-500 dark:text-red-400">
                    <strong>Blocker:</strong> {selected.blocker}
                  </div>
                )}
                {selected.next_action && (
                  <div className="text-[var(--text-secondary)]">
                    <strong>Bước tiếp:</strong> {selected.next_action}
                  </div>
                )}
              </div>
            )}

            {/* Reassign Owner */}
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5">
              <div className="text-[11.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[var(--accent-kicker)]" />
                <span>Đổi Owner (Reassign)</span>
              </div>
              <div className="flex gap-2">
                <select
                  value={newOwner}
                  onChange={(e) => setNewOwner(e.target.value)}
                  className="flex-1 h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12px] text-[var(--text-primary)]"
                >
                  {OWNER_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void runAction('REASSIGN_OWNER')}
                  className="h-8 px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  Đổi Owner
                </button>
              </div>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Lý do / Ghi chú bàn giao (tùy chọn)..."
                className="w-full h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12px] text-[var(--text-primary)]"
              />
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runAction('ACCEPT')}
                className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Duyệt (ACCEPT)</span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runAction('PUSH_VERIFIER')}
                className="h-9 px-3 rounded-lg border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-600 dark:text-sky-300 text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Giao Verifier khác họ</span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runAction('RESUME')}
                className="h-9 px-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Tiếp tục (Resume)</span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runAction('HOLD')}
                className="h-9 px-3 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-300 text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Tạm dừng (Hold)</span>
              </button>
            </div>

            <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runAction('CANCEL_ARCHIVE')}
                className={`h-9 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  confirmCancel
                    ? 'bg-red-600 text-white hover:bg-red-500'
                    : 'border border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{confirmCancel ? 'Xác nhận Hủy / Lưu trữ rác?' : 'Hủy / Lưu trữ việc rác'}</span>
              </button>
              {confirmCancel && (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(false)}
                  className="h-9 px-2.5 rounded-lg border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-muted)] cursor-pointer"
                >
                  Thôi
                </button>
              )}
            </div>

            {feedback && (
              <div
                className={`rounded-lg border px-3 py-2 text-[12px] flex items-center gap-2 ${
                  feedback.ok
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                    : 'border-red-500/40 bg-red-500/10 text-red-500 dark:text-red-400'
                }`}
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{feedback.text}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

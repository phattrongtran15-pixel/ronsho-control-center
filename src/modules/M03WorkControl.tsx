import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { useSettings } from '../state/SettingsContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';
import { WorkIssuanceHandoffLedger } from '../components/system/WorkIssuanceHandoffLedger';
import { WorkApprovalQueueTab } from '../components/system/WorkApprovalQueueTab';
import {
  type ShiftBoardSummaryCounts,
  type WorkCommandKpiFilter,
} from '../components/system/MissionShiftBoardPanel';
import {
  classifyDemandOrigin,
  DEMAND_ORIGIN_META,
  type DemandOriginKind,
} from '../components/shell/InspectorPanel';
import { callWorkBridge } from '../components/shell/WorkSovereignActionCard';
import type { WorkItem } from '../types/controlCenter';

function shortWorkId(id: string): string {
  if (!id || id.length <= 14) return id;
  if (id.startsWith('WRK-')) return id.slice(0, 12);
  return `${id.slice(0, 12)}…`;
}

export type WorkLifecycleStage =
  | 'PENDING'
  | 'IN_PROCESS'
  | 'HOLD'
  | 'BLOCKED'
  | 'DONE'
  | 'VERIFIED'
  | 'ACCEPTED'
  | 'OTHER';

interface StageMeta {
  key: WorkLifecycleStage;
  label: string;
  shortLabel: string;
  color: string;
}

const WORK_STAGES: StageMeta[] = [
  { key: 'PENDING', label: 'Demand / Pending', shortLabel: 'Demand', color: '#8b5cf6' },
  { key: 'IN_PROCESS', label: 'In Process', shortLabel: 'In Process', color: '#3b82f6' },
  { key: 'HOLD', label: 'Hold', shortLabel: 'Hold', color: '#f59e0b' },
  { key: 'BLOCKED', label: 'Blocked', shortLabel: 'Blocked', color: '#ef4444' },
  { key: 'DONE', label: 'Done', shortLabel: 'Done', color: '#eab308' },
  { key: 'VERIFIED', label: 'Verified', shortLabel: 'Verified', color: '#14b8a6' },
  { key: 'ACCEPTED', label: 'Accepted', shortLabel: 'Accepted', color: '#22c55e' },
  { key: 'OTHER', label: 'Cancelled / Other', shortLabel: 'Cancelled', color: '#6b7280' },
];

const STAGE_COLOR_MAP: Record<WorkLifecycleStage, string> = Object.fromEntries(
  WORK_STAGES.map((s) => [s.key, s.color])
) as Record<WorkLifecycleStage, string>;

function resolveWorkStage(w: WorkItem): WorkLifecycleStage {
  const raw = (w.rawState ?? w.state ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (raw === 'PENDING' || raw === 'DEMAND' || raw === 'READY' || raw === 'BACKLOG' || raw === 'QUEUED') {
    return 'PENDING';
  }
  if (raw === 'IN_PROCESS' || raw === 'IN_PROGRESS' || raw === 'RUNNING' || raw === 'WORKING') {
    return 'IN_PROCESS';
  }
  if (raw === 'HOLD' || raw === 'HOLD_PENDING' || raw === 'ON_HOLD' || raw === 'REWORK') {
    return 'HOLD';
  }
  if (raw === 'BLOCKED' || raw === 'FAIL_CLOSED' || raw === 'REJECTED') {
    return 'BLOCKED';
  }
  if (raw === 'DONE' || raw === 'COMPLETED') {
    return 'DONE';
  }
  if (raw === 'VERIFIED' || raw === 'AUTO_VERIFIED') {
    return 'VERIFIED';
  }
  if (
    raw === 'ACCEPTED' ||
    raw === 'RON_ACCEPTED' ||
    raw === 'ACCEPTED_QUALIFIED' ||
    raw === 'COMPLETED_ACCEPTED'
  ) {
    return 'ACCEPTED';
  }
  return 'OTHER';
}

export const M03WorkControl: React.FC = () => {
  const { snapshot, selectEntity, refreshSnapshot, isRefreshing, navigate } = useControlCenter();
  const { adapter, config } = useAiosAdapter();
  const { settings, resolvedTheme, toggleDarkLight } = useSettings();

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'ALL' | WorkLifecycleStage>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'P0' | 'P1' | 'P2'>('ALL');
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');
  const [demandFilter, setDemandFilter] = useState<'ALL' | DemandOriginKind>('ALL');
  const [hideAutoBind, setHideAutoBind] = useState<boolean>(false);
  const [copiedWorkId, setCopiedWorkId] = useState<string | null>(null);
  const [hideCancelled, setHideCancelled] = useState<boolean>(settings.defaultHideCancelled);
  const [dedupGp07, setDedupGp07] = useState<boolean>(true);
  const [vizMode, setVizMode] = useState<'LIFECYCLE' | 'PRIORITY' | 'OWNER' | 'TREND_AGING'>(
    settings.defaultVizMode
  );
  const [actionTab, setActionTab] = useState<'APPROVAL' | 'BOTTLENECK'>('APPROVAL');
  const [detailTab, setDetailTab] = useState<'COMMAND_5TABS' | 'GP07'>('COMMAND_5TABS');
  const [unifiedTab, setUnifiedTab] = useState<'APPROVAL' | 'GP07'>('APPROVAL');
  const [shiftSummary, setShiftSummary] = useState<ShiftBoardSummaryCounts | null>(null);
  const [shiftKpiFilter, setShiftKpiFilter] = useState<WorkCommandKpiFilter | null>(null);
  const [shiftRefreshNonce, setShiftRefreshNonce] = useState<number>(0);
  const [resolvedIds, setResolvedIds] = useState<Record<string, 'ACCEPTED' | 'REJECTED'>>({});
  const [confirming, setConfirming] = useState<{ id: string; verdict: 'ACCEPTED' | 'REJECTED' } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [feedbackFading, setFeedbackFading] = useState(false);

  // Auto-fade orange action feedback banner after 4s and dismiss at 5s
  useEffect(() => {
    if (!actionFeedback) {
      setFeedbackFading(false);
      return;
    }
    setFeedbackFading(false);
    const fadeTimer = window.setTimeout(() => setFeedbackFading(true), 4000);
    const clearTimer = window.setTimeout(() => {
      setActionFeedback(null);
      setFeedbackFading(false);
    }, 5000);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(clearTimer);
    };
  }, [actionFeedback]);

  // Sync chart defaults immediately when Ron adjusts them in Settings
  useEffect(() => {
    setVizMode(settings.defaultVizMode);
  }, [settings.defaultVizMode]);

  useEffect(() => {
    setHideCancelled(settings.defaultHideCancelled);
  }, [settings.defaultHideCancelled]);

  // Auto-refresh interval controlled by Settings -> autoRefreshSeconds
  useEffect(() => {
    if (!settings.autoRefreshSeconds || settings.autoRefreshSeconds <= 0) return;
    const ms = settings.autoRefreshSeconds * 1000;
    const timer = window.setInterval(() => {
      void refreshSnapshot();
    }, ms);
    return () => window.clearInterval(timer);
  }, [settings.autoRefreshSeconds, refreshSnapshot]);

  // Batch multi-select state for Action Required decisions
  const [selectedDecisionIds, setSelectedDecisionIds] = useState<string[]>([]);
  const [batchConfirm, setBatchConfirm] = useState<'ACCEPTED' | 'REJECTED' | null>(null);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);

  const works = snapshot.works;
  const decisions = snapshot.decisions;
  const verifications = snapshot.verifications;

  const stats = useMemo(() => {
    const counts: Record<WorkLifecycleStage, number> = {
      PENDING: 0,
      IN_PROCESS: 0,
      HOLD: 0,
      BLOCKED: 0,
      DONE: 0,
      VERIFIED: 0,
      ACCEPTED: 0,
      OTHER: 0,
    };
    let needsRon = 0;
    for (const w of works) {
      counts[resolveWorkStage(w)] += 1;
      if (w.needsRon) needsRon += 1;
    }
    return { counts, needsRon };
  }, [works]);

  const openDecisions = useMemo(
    () => decisions.filter((d) => !resolvedIds[d.id]),
    [decisions, resolvedIds]
  );

  // Separate Action Required into Pending Approval vs Bottlenecks
  const pendingApprovalDecisions = useMemo(
    () =>
      openDecisions.filter(
        (d) =>
          d.group === 'SOVEREIGN_ACCEPTANCE' ||
          d.group === 'P0_GOVERNANCE_CONFLICT' ||
          d.priority === 'P0'
      ),
    [openDecisions]
  );

  const bottleneckDecisions = useMemo(
    () =>
      openDecisions.filter(
        (d) =>
          d.group === 'OPERATIONAL_ESCALATION' &&
          d.priority !== 'P0'
      ),
    [openDecisions]
  );

  const bottleneckWorks = useMemo(
    () =>
      works
        .filter((w) => {
          const st = resolveWorkStage(w);
          return st === 'HOLD' || st === 'BLOCKED' || Boolean(w.blocker);
        })
        .slice(0, 12),
    [works]
  );

  // Active works for charts — strictly respects BOTH hideCancelled AND priorityFilter truthfully
  const activeVizWorks = useMemo(
    () =>
      works.filter((w) => {
        if (hideCancelled && resolveWorkStage(w) === 'OTHER') return false;
        if (priorityFilter !== 'ALL' && w.priority !== priorityFilter) return false;
        return true;
      }),
    [works, hideCancelled, priorityFilter]
  );

  const hasFullDbLifecycle =
    priorityFilter === 'ALL' &&
    snapshot.counts.inProcess !== undefined &&
    snapshot.counts.hold !== undefined &&
    snapshot.counts.blocked !== undefined;

  // Always show all 8 lifecycle stages (or 7 operational stages when hideCancelled is active), using full-DB SQL counts when unfiltered
  const barChartData = useMemo(() => {
    const filteredCounts: Record<WorkLifecycleStage, number> = hasFullDbLifecycle
      ? {
          PENDING: snapshot.counts.pending ?? 0,
          IN_PROCESS: snapshot.counts.inProcess ?? 0,
          HOLD: snapshot.counts.hold ?? 0,
          BLOCKED: snapshot.counts.blocked ?? 0,
          DONE: snapshot.counts.done ?? 0,
          VERIFIED: snapshot.counts.verified ?? 0,
          ACCEPTED: snapshot.counts.accepted ?? 0,
          OTHER: snapshot.counts.cancelled ?? 0,
        }
      : {
          PENDING: 0,
          IN_PROCESS: 0,
          HOLD: 0,
          BLOCKED: 0,
          DONE: 0,
          VERIFIED: 0,
          ACCEPTED: 0,
          OTHER: 0,
        };
    if (!hasFullDbLifecycle) {
      for (const w of activeVizWorks) {
        filteredCounts[resolveWorkStage(w)] += 1;
      }
    }
    return WORK_STAGES.filter((stage) => !hideCancelled || stage.key !== 'OTHER').map((stage) => ({
      key: stage.key,
      name: stage.shortLabel,
      fullLabel: stage.label,
      count: filteredCounts[stage.key],
      color: stage.color,
    }));
  }, [activeVizWorks, hideCancelled, hasFullDbLifecycle, snapshot.counts]);

  const totalObservedWorks = useMemo(
    () => barChartData.reduce((acc, item) => acc + item.count, 0),
    [barChartData]
  );
  const donutChartData = useMemo(() => {
    const nonZero = barChartData
      .filter((d) => d.count > 0)
      .map((d) => ({
        ...d,
        pct: totalObservedWorks > 0 ? Math.round((d.count / totalObservedWorks) * 1000) / 10 : 0,
      }));
    return nonZero;
  }, [barChartData, totalObservedWorks]);

  const activeTabDecisionIds = useMemo(
    () =>
      (actionTab === 'APPROVAL' ? pendingApprovalDecisions : bottleneckDecisions).map((d) => d.id),
    [actionTab, pendingApprovalDecisions, bottleneckDecisions]
  );

  const visibleSelectedIds = useMemo(
    () => selectedDecisionIds.filter((id) => activeTabDecisionIds.includes(id)),
    [selectedDecisionIds, activeTabDecisionIds]
  );

  const allTabSelected =
    activeTabDecisionIds.length > 0 && visibleSelectedIds.length === activeTabDecisionIds.length;

  const toggleSelectDecision = (id: string) => {
    setBatchConfirm(null);
    setSelectedDecisionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllActiveTab = () => {
    setBatchConfirm(null);
    if (allTabSelected) {
      setSelectedDecisionIds((prev) => prev.filter((id) => !activeTabDecisionIds.includes(id)));
    } else {
      setSelectedDecisionIds((prev) => Array.from(new Set([...prev, ...activeTabDecisionIds])));
    }
  };

  const executeBatchDecisions = async (verdict: 'ACCEPTED' | 'REJECTED') => {
    const targets = [...visibleSelectedIds];
    if (targets.length === 0) return;
    setBatchConfirm(null);
    setActionFeedback(null);
    setBatchProgress({ done: 0, total: targets.length });
    let okCount = 0;
    let failCount = 0;
    const newlyResolved: Record<string, 'ACCEPTED' | 'REJECTED'> = {};

    for (let i = 0; i < targets.length; i += 1) {
      const id = targets[i];
      try {
        const res = await adapter.actDecisionVerdict({
          decision_id: id,
          verdict: verdict === 'ACCEPTED' ? 'APPROVE' : 'REJECT',
          sovereign_confirmed: true,
          note: `Batch Sovereign decision (${verdict}) via Work Control`,
        });
        if (res.ok) {
          okCount += 1;
          newlyResolved[id] = verdict;
          // Clear each approved/rejected item immediately as it completes
          setResolvedIds((prev) => ({ ...prev, [id]: verdict }));
          setSelectedDecisionIds((prev) => prev.filter((item) => item !== id));
        } else {
          failCount += 1;
        }
      } catch {
        failCount += 1;
      }
      setBatchProgress({ done: i + 1, total: targets.length });
    }

    setBatchProgress(null);
    setActionFeedback({
      ok: failCount === 0,
      text:
        failCount === 0
          ? `Đã ${verdict === 'ACCEPTED' ? 'DUYỆT' : 'TỪ CHỐI'} hàng loạt thành công ${okCount}/${targets.length} mục.`
          : `Hoàn tất hàng loạt: ${okCount} thành công, ${failCount} thất bại (Fail-Closed).`,
    });
  };

  // BI View 2: Priority stacked breakdown per stage (P0 / P1 / P2)
  const priorityStackedData = useMemo(() => {
    const map = new Map<WorkLifecycleStage, { P0: number; P1: number; P2: number }>();
    for (const s of WORK_STAGES) map.set(s.key, { P0: 0, P1: 0, P2: 0 });
    for (const w of activeVizWorks) {
      const st = resolveWorkStage(w);
      const bucket = map.get(st);
      if (!bucket) continue;
      if (w.priority === 'P0') bucket.P0 += 1;
      else if (w.priority === 'P1') bucket.P1 += 1;
      else bucket.P2 += 1;
    }
    return WORK_STAGES.filter((s) => !hideCancelled || s.key !== 'OTHER').map((s) => {
      const b = map.get(s.key) ?? { P0: 0, P1: 0, P2: 0 };
      return {
        key: s.key,
        name: s.shortLabel,
        P0: b.P0,
        P1: b.P1,
        P2: b.P2,
        total: b.P0 + b.P1 + b.P2,
      };
    });
  }, [activeVizWorks, hideCancelled]);

  const priorityDonutData = useMemo(() => {
    let p0 = 0;
    let p1 = 0;
    let p2 = 0;
    for (const w of activeVizWorks) {
      if (w.priority === 'P0') p0 += 1;
      else if (w.priority === 'P1') p1 += 1;
      else p2 += 1;
    }
    const tot = p0 + p1 + p2;
    return [
      { key: 'P0' as const, name: 'P0 Khẩn cấp', count: p0, color: '#ef4444', pct: tot ? Math.round((p0 / tot) * 1000) / 10 : 0 },
      { key: 'P1' as const, name: 'P1 Vận hành', count: p1, color: '#f59e0b', pct: tot ? Math.round((p1 / tot) * 1000) / 10 : 0 },
      { key: 'P2' as const, name: 'P2 Tiêu chuẩn', count: p2, color: '#3b82f6', pct: tot ? Math.round((p2 / tot) * 1000) / 10 : 0 },
    ];
  }, [activeVizWorks]);

  // BI View 3: AI Owner workload ranking (Active/Stuck vs Accepted)
  const ownerChartData = useMemo(() => {
    const map = new Map<string, { owner: string; active: number; stuck: number; accepted: number; total: number }>();
    for (const w of activeVizWorks) {
      const owner = (w.ownerActorId || 'UNKNOWN').trim();
      const entry = map.get(owner) ?? { owner, active: 0, stuck: 0, accepted: 0, total: 0 };
      const st = resolveWorkStage(w);
      if (st === 'ACCEPTED') entry.accepted += 1;
      else if (st === 'HOLD' || st === 'BLOCKED') entry.stuck += 1;
      else entry.active += 1;
      entry.total += 1;
      map.set(owner, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 7)
      .map((item) => ({
        ...item,
        shortOwner: item.owner.length > 16 ? `${item.owner.slice(0, 15)}…` : item.owner,
      }));
  }, [activeVizWorks]);

  // BI View 4A: Throughput trend by day (Updated vs Accepted)
  const trendChartData = useMemo(() => {
    const dayMap = new Map<string, { sortKey: string; day: string; total: number; accepted: number; hold: number }>();
    for (const w of works) {
      const parsed = new Date(w.updatedAt);
      if (Number.isNaN(parsed.getTime())) continue;
      const yyyy = parsed.getFullYear();
      const mm = String(parsed.getMonth() + 1).padStart(2, '0');
      const dd = String(parsed.getDate()).padStart(2, '0');
      const sortKey = `${yyyy}-${mm}-${dd}`;
      const day = `${dd}/${mm}`;
      const row = dayMap.get(sortKey) ?? { sortKey, day, total: 0, accepted: 0, hold: 0 };
      const st = resolveWorkStage(w);
      if (!hideCancelled || st !== 'OTHER') row.total += 1;
      if (st === 'ACCEPTED') row.accepted += 1;
      if (st === 'HOLD' || st === 'BLOCKED') row.hold += 1;
      dayMap.set(sortKey, row);
    }
    return Array.from(dayMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-10);
  }, [works, hideCancelled]);

  // BI View 4B: Aging SLA buckets for open/stuck Works (thresholds driven by Settings)
  const agingChartData = useMemo(() => {
    const warnDays = settings.slaWarnDays;
    const critDays = Math.max(settings.slaCriticalDays, warnDays + 1);
    const buckets = [
      { key: 'UNDER_24H', name: '< 24 giờ', count: 0, color: '#22c55e' },
      { key: 'WARN_RANGE', name: `1–${warnDays} ngày`, count: 0, color: '#3b82f6' },
      { key: 'CRIT_RANGE', name: `${warnDays}–${critDays} ngày`, count: 0, color: '#f59e0b' },
      { key: 'OVER_CRIT', name: `> ${critDays} ngày (Treo)`, count: 0, color: '#ef4444' },
    ];
    const nowMs = Date.now();
    for (const w of works) {
      const st = resolveWorkStage(w);
      if (st === 'ACCEPTED' || st === 'OTHER') continue;
      const ts = new Date(w.updatedAt).getTime();
      if (Number.isNaN(ts)) continue;
      const ageHours = Math.max(0, (nowMs - ts) / 3600000);
      if (ageHours < 24) buckets[0].count += 1;
      else if (ageHours < warnDays * 24) buckets[1].count += 1;
      else if (ageHours < critDays * 24) buckets[2].count += 1;
      else buckets[3].count += 1;
    }
    return buckets;
  }, [works, settings.slaWarnDays, settings.slaCriticalDays]);

  const demandCounts = useMemo(() => {
    const counts: Record<DemandOriginKind, number> = { RON: 0, SYSTEM: 0, AUTO_BIND: 0 };
    for (const w of works) {
      counts[classifyDemandOrigin(w.title, w.domain, w.mission)] += 1;
    }
    return counts;
  }, [works]);

  const verifiedWorksWithoutReceipt = useMemo(() => {
    const receiptWorkIds = new Set(verifications.map((v) => v.workId));
    return works.filter((w) => resolveWorkStage(w) === 'VERIFIED' && !receiptWorkIds.has(w.id));
  }, [works, verifications]);

  const verifiedWorksPendingAccept = useMemo(
    () => works.filter((w) => resolveWorkStage(w) === 'VERIFIED'),
    [works]
  );

  const displayedVerifications = useMemo(() => {
    if (!dedupGp07) return verifications.map((v) => ({ item: v, dupCount: 1 }));
    const countByWork = new Map<string, number>();
    for (const v of verifications) {
      countByWork.set(v.workId, (countByWork.get(v.workId) ?? 0) + 1);
    }
    const seen = new Set<string>();
    const out: Array<{ item: (typeof verifications)[number]; dupCount: number }> = [];
    for (const v of verifications) {
      if (seen.has(v.workId)) continue;
      seen.add(v.workId);
      out.push({ item: v, dupCount: countByWork.get(v.workId) ?? 1 });
    }
    return out;
  }, [verifications, dedupGp07]);

  const copyWorkUuid = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(id);
    }
    setCopiedWorkId(id);
    window.setTimeout(() => setCopiedWorkId((prev) => (prev === id ? null : prev)), 1400);
  };

  const filteredWorks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return works.filter((w) => {
      if (hideCancelled && stageFilter === 'ALL' && resolveWorkStage(w) === 'OTHER') return false;
      const origin = classifyDemandOrigin(w.title, w.domain, w.mission);
      if (hideAutoBind && demandFilter === 'ALL' && origin === 'AUTO_BIND') return false;
      if (demandFilter !== 'ALL' && origin !== demandFilter) return false;
      if (stageFilter !== 'ALL' && resolveWorkStage(w) !== stageFilter) return false;
      if (priorityFilter !== 'ALL' && w.priority !== priorityFilter) return false;
      if (ownerFilter !== 'ALL' && (w.ownerActorId || 'UNKNOWN').trim() !== ownerFilter) return false;
      if (!q) return true;
      return (
        w.id.toLowerCase().includes(q) ||
        w.title.toLowerCase().includes(q) ||
        w.ownerActorId.toLowerCase().includes(q)
      );
    });
  }, [works, search, stageFilter, priorityFilter, ownerFilter, hideCancelled, demandFilter, hideAutoBind]);

  const resetAllFilters = () => {
    setStageFilter('ALL');
    setPriorityFilter('ALL');
    setOwnerFilter('ALL');
    setDemandFilter('ALL');
    setHideAutoBind(false);
    setHideCancelled(false);
    setSearch('');
  };

  const hasActiveFilters =
    stageFilter !== 'ALL' ||
    priorityFilter !== 'ALL' ||
    ownerFilter !== 'ALL' ||
    demandFilter !== 'ALL' ||
    hideAutoBind ||
    hideCancelled;

  const executeDecision = async (id: string, verdict: 'ACCEPTED' | 'REJECTED') => {
    setBusyId(id);
    setConfirming(null);
    setActionFeedback(null);
    try {
      const res = await adapter.actDecisionVerdict({
        decision_id: id,
        verdict: verdict === 'ACCEPTED' ? 'APPROVE' : 'REJECT',
        sovereign_confirmed: true,
        note: `Sovereign decision via Work Control (${verdict})`,
      });
      if (res.ok) {
        setResolvedIds((prev) => ({ ...prev, [id]: verdict }));
        setActionFeedback({
          ok: true,
          text: `Đã ghi nhận ${verdict === 'ACCEPTED' ? 'DUYỆT' : 'TỪ CHỐI'} cho ${id}.`,
        });
      } else {
        setActionFeedback({
          ok: false,
          text: res.error ?? `Không thể ghi quyết định cho ${id} (Fail-Closed).`,
        });
      }
    } catch (err) {
      setActionFeedback({
        ok: false,
        text: err instanceof Error ? err.message : `Lỗi khi gửi quyết định cho ${id}.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const executeWorkDirectStatus = async (workId: string, target: 'ACCEPTED' | 'HOLD', label: string) => {
    setBusyId(workId); setActionFeedback(null);
    try {
      const res = await callWorkBridge(`/works/${encodeURIComponent(workId)}/status`, 'PATCH', { target_status: target, sovereign_confirmed: true, note: `Ron ${label} trực tiếp tại SYS-02` });
      if (res.ok) { setActionFeedback({ ok: true, text: `Đã ${label} cho ${shortWorkId(workId)} (${target}).` }); void refreshSnapshot(); }
      else { setActionFeedback({ ok: false, text: res.error || `Không thể cập nhật ${shortWorkId(workId)}.` }); }
    } finally { setBusyId(null); }
  };

  const requestDecision = (id: string, verdict: 'ACCEPTED' | 'REJECTED') => {
    const needsConfirm =
      verdict === 'REJECTED' &&
      (config.mode === 'LIVE' ? settings.confirmLiveDecisions : settings.confirmMockDecisions);
    if (needsConfirm) {
      setConfirming({ id, verdict });
    } else {
      void executeDecision(id, verdict);
    }
  };

  const dbTotal = snapshot.counts.totalWorks ?? works.length;
  const dbInProcess = snapshot.counts.inProcess ?? stats.counts.IN_PROCESS;
  const dbDone = snapshot.counts.done ?? stats.counts.DONE;
  const dbAccepted = snapshot.counts.accepted ?? stats.counts.ACCEPTED;
  const dbHold = snapshot.counts.hold ?? snapshot.counts.holdPending ?? stats.counts.HOLD;
  const dbBlocked = snapshot.counts.blocked ?? stats.counts.BLOCKED;
  const dbVerified = snapshot.counts.verified ?? stats.counts.VERIFIED;
  const dbStaleOver24h = snapshot.counts.staleOver24h ?? 0;

  const pendingApprovalTotal = pendingApprovalDecisions.length + dbVerified;
  const bottleneckTotal = bottleneckDecisions.length + bottleneckWorks.length;
  const reviewTotal = pendingApprovalTotal + bottleneckTotal;

  const cmdRunning = dbInProcess;
  const cmdNeedsRon = pendingApprovalTotal;
  const cmdWaitingVerify = dbDone;
  const cmdBlockedHold = dbHold + dbBlocked;
  const cmdStaleUnbound = dbStaleOver24h > 0 ? dbStaleOver24h : (shiftSummary ? shiftSummary.stale : 0);
  const cmdTotal = dbTotal;

  const handleSelectCommandKpi = (key: WorkCommandKpiFilter) => {
    setDetailTab('COMMAND_5TABS');
    setShiftKpiFilter((prev) => (prev === key ? 'ALL' : key));
  };

  const handleExportCombinedReport = () => {
    const isLight = resolvedTheme === 'light';
    const nowStr = new Date().toLocaleString('vi-VN', { hour12: false });
    const bg = isLight ? '#f8fafc' : '#09090b';
    const cardBg = isLight ? '#ffffff' : '#111114';
    const border = isLight ? '#e2e8f0' : '#27272a';
    const text = isLight ? '#0f172a' : '#f4f4f5';
    const muted = isLight ? '#64748b' : '#a1a1aa';
    const accent = isLight ? '#2563eb' : '#f97316';
    const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const detailWorks = works.filter((w) => { const st = resolveWorkStage(w); return st === 'BLOCKED' || st === 'HOLD' || st === 'IN_PROCESS' || st === 'DONE' || st === 'VERIFIED'; }).slice(0, 25);
    const detailWorkRows = detailWorks.map((w) => `<tr><td style="font-family:monospace;font-size:12px;">${esc(w.id.slice(0, 16))}</td><td>${esc(w.title)}</td><td><strong>${esc(w.rawState ?? w.state)}</strong></td><td>${esc(w.priority)}</td><td>${esc(w.ownerActorId)}</td><td>${esc(w.blocker ?? '—')}</td></tr>`).join('');
    const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>RON-SHO Work Control — Báo Cáo Tổng Hợp (2 Report)</title>
<style>
  body { margin:0; padding:32px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:${bg}; color:${text}; }
  .wrap { max-width: 1080px; margin: 0 auto; }
  .head { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid ${accent}; padding-bottom:16px; margin-bottom:24px; }
  .badge { display:inline-block; padding:4px 10px; border-radius:6px; font-size:11px; font-weight:700; background:${accent}; color:#fff; letter-spacing:0.06em; }
  h1 { margin:8px 0 4px; font-size:26px; }
  .sub { font-size:13px; color:${muted}; }
  .grid { display:grid; grid-template-columns: repeat(5, 1fr); gap:12px; margin-bottom:24px; }
  .card { background:${cardBg}; border:1px solid ${border}; border-radius:10px; padding:14px; }
  .card .k { font-size:11px; text-transform:uppercase; color:${muted}; font-weight:600; }
  .card .v { font-size:28px; font-weight:800; margin:6px 0 4px; }
  .card .h { font-size:11px; color:${muted}; }
  .section { background:${cardBg}; border:1px solid ${border}; border-radius:10px; padding:18px; margin-bottom:18px; }
  .section h2 { margin:0 0 12px; font-size:16px; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  th, td { text-align:left; padding:9px 10px; border-bottom:1px solid ${border}; }
  th { font-size:11px; text-transform:uppercase; color:${muted}; }
  .num { font-weight:700; text-align:right; }
</style>
</head>
<body>
<div class="wrap">
  <div class="head">
    <div>
      <span class="badge">SYS-02 WORK CONTROL · COMBINED 2-REPORT</span>
      <h1>Báo Cáo Tổng Hợp Work Control (AIOS.db + Work Command)</h1>
      <div class="sub">Chế độ màu: ${isLight ? 'Sáng · Work Command Daylight' : 'Tối · Obsidian'} · Xuất lúc: ${nowStr}</div>
    </div>
  </div>
  <div class="grid">
    <div class="card"><div class="k">Đang thực thi</div><div class="v">${cmdRunning}</div><div class="h">Tổng AIOS.db: ${dbTotal} · Shift-Board: ${cmdTotal}</div></div>
    <div class="card"><div class="k">Cần Ron quyết định</div><div class="v">${cmdNeedsRon}</div><div class="h">Pending Approval: ${pendingApprovalTotal} · P0/P1</div></div>
    <div class="card"><div class="k">Chờ kiểm định GP-07</div><div class="v">${cmdWaitingVerify}</div><div class="h">Verified DB: ${dbVerified} · Đã duyệt: ${dbAccepted}</div></div>
    <div class="card"><div class="k">Blocked / Hold</div><div class="v">${cmdBlockedHold}</div><div class="h">Hold DB: ${dbHold} · Bottlenecks: ${bottleneckTotal}</div></div>
    <div class="card"><div class="k">Stale / Mất owner</div><div class="v">${cmdStaleUnbound}</div><div class="h">Quá 24h / Unbound / Hết Lease</div></div>
  </div>
  <div class="section">
    <h2>Tổng Hợp 2 Nguồn Báo Cáo (Report 1: AIOS.db BI + Report 2: Work Command Center)</h2>
    <table>
      <thead><tr><th>Chỉ số vận hành</th><th class="num">Report 1 · AIOS.db Lifecycle</th><th class="num">Report 2 · Work Command</th><th class="num">Tổng hợp / Đọc nhanh</th></tr></thead>
      <tbody>
        <tr><td>Tổng số Work quản trị</td><td class="num">${dbTotal}</td><td class="num">${cmdTotal}</td><td class="num">${Math.max(dbTotal, cmdTotal)}</td></tr>
        <tr><td>Đang thực thi (IN_PROCESS)</td><td class="num">${stats.counts.IN_PROCESS}</td><td class="num">${cmdRunning}</td><td class="num">${cmdRunning}</td></tr>
        <tr><td>Cần Ron quyết định / Pending Approval</td><td class="num">${pendingApprovalTotal}</td><td class="num">${cmdNeedsRon}</td><td class="num">${pendingApprovalTotal + cmdNeedsRon}</td></tr>
        <tr><td>Chờ kiểm định (DONE / VERIFIED)</td><td class="num">${stats.counts.DONE + dbVerified}</td><td class="num">${cmdWaitingVerify}</td><td class="num">${cmdWaitingVerify}</td></tr>
        <tr><td>Blocked / Hold / Bottlenecks</td><td class="num">${bottleneckTotal}</td><td class="num">${cmdBlockedHold}</td><td class="num">${bottleneckTotal + cmdBlockedHold}</td></tr>
        <tr><td>Stale / Mất Owner (Quá 24h)</td><td class="num">—</td><td class="num">${cmdStaleUnbound}</td><td class="num">${cmdStaleUnbound}</td></tr>
        <tr><td>Đã nghiệm thu (ACCEPTED)</td><td class="num">${dbAccepted}</td><td class="num">—</td><td class="num">${dbAccepted}</td></tr>
      </tbody>
    </table>
  </div>
  <div class="section">
    <h2>Chi Tiết Công Việc Trọng Tâm (Bị chặn / Tạm dừng / Đang chạy / Chờ kiểm định — ${detailWorks.length} mục)</h2>
    <table>
      <thead><tr><th>Work ID</th><th>Tiêu đề</th><th>Trạng thái</th><th>Ưu tiên</th><th>Phụ trách</th><th>Điểm nghẽn</th></tr></thead>
      <tbody>${detailWorkRows || '<tr><td colspan=6>Không có công việc mở hoặc bị chặn.</td></tr>'}</tbody>
    </table>
  </div>
</div>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RONSHO_WorkControl_CombinedReport_${isLight ? 'light' : 'dark'}_${new Date().toISOString().slice(0, 10)}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setActionFeedback({
      ok: true,
      text: `Đã xuất Báo cáo Tổng (2 Report) ở chế độ ${isLight ? 'Sáng' : 'Tối'}.`,
    });
  };

  return (
    <SystemThreeBandPage
      testId="module-m03-work-control"
      code="SYS-02"
      topModel="Control System"
      title="Tổng quan Công việc"
      subtitle="Biểu đồ phân tích vòng đời công việc, hàng đợi phê duyệt ưu tiên và sổ kiểm định độc lập GP-07."
      headerActions={
        <div className="grid grid-cols-2 sm:flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
          <button type="button" data-compact-touch="true" onClick={handleExportCombinedReport} className="h-7 sm:h-8 px-2.5 sm:px-3 rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 text-[11.5px] sm:text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"><Download className="w-3.5 h-3.5" /><span>Xuất báo cáo</span></button>
          <button type="button" data-compact-touch="true" onClick={() => { void refreshSnapshot(); setShiftRefreshNonce((n) => n + 1); }} disabled={isRefreshing} className="h-7 sm:h-8 px-2.5 sm:px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] sm:text-[12px] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"><RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} /><span>Làm mới</span></button>
        </div>
      }
      kpis={[
        { label: 'Đang chạy', value: cmdRunning, tone: 'info', hint: `Toàn sổ: ${dbTotal} việc`, active: shiftKpiFilter === 'IN_PROCESS', onClick: () => handleSelectCommandKpi('IN_PROCESS') },
        { label: 'Chờ duyệt', value: cmdNeedsRon, tone: cmdNeedsRon > 0 ? 'critical' : 'success', hint: `${pendingApprovalDecisions.length} yêu cầu · ${dbVerified} chờ chốt`, active: shiftKpiFilter === 'NEEDS_RON', onClick: () => { setActionTab('APPROVAL'); setUnifiedTab('APPROVAL'); handleSelectCommandKpi('NEEDS_RON'); } },
        { label: 'Chờ kiểm định', value: cmdWaitingVerify, tone: cmdWaitingVerify > 0 ? 'warning' : 'success', hint: `${dbDone} đã làm · ${dbVerified} đã đạt`, active: shiftKpiFilter === 'VERIFY', onClick: () => handleSelectCommandKpi('VERIFY') },
        { label: 'Tạm dừng', value: cmdBlockedHold, tone: cmdBlockedHold > 0 ? 'warning' : 'success', hint: `${dbHold} tạm hoãn · ${dbBlocked} bị chặn`, active: shiftKpiFilter === 'BLOCKED_HOLD', onClick: () => { setActionTab('BOTTLENECK'); handleSelectCommandKpi('BLOCKED_HOLD'); } },
        { label: 'Quá hạn >24h', value: cmdStaleUnbound, tone: cmdStaleUnbound > 0 ? 'critical' : 'success', hint: 'Việc mở quá 24 giờ', active: shiftKpiFilter === 'STALE', onClick: () => handleSelectCommandKpi('STALE') },
        { label: 'Nghiệm thu', value: dbAccepted, tone: 'success', hint: 'Đã chốt & hoàn tất', onClick: () => navigate('CMD_WORK') },
      ]}
      radarChart={
        <div className="space-y-2.5">
          {(() => { const activeFilterCnt = (stageFilter !== 'ALL' ? 1 : 0) + (priorityFilter !== 'ALL' ? 1 : 0) + (ownerFilter !== 'ALL' ? 1 : 0); return (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
            <div className="grid grid-cols-2 sm:flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] w-full sm:w-auto"><span className="hidden sm:inline">Biểu đồ:</span><select data-compact-touch="true" aria-label="Chọn chế độ biểu đồ" value={vizMode} onChange={(e) => setVizMode(e.target.value as 'LIFECYCLE' | 'PRIORITY' | 'OWNER' | 'TREND_AGING')} className="w-full sm:w-auto h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] sm:text-[12px] font-medium text-[var(--text-primary)] cursor-pointer"><option value="LIFECYCLE">Theo tiến độ</option><option value="PRIORITY">Theo ưu tiên</option><option value="OWNER">Theo nhân sự AI</option><option value="TREND_AGING">Xu hướng &amp; thời hạn</option></select></label>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] w-full sm:w-auto"><span className="hidden sm:inline">Ưu tiên:</span><select data-compact-touch="true" aria-label="Lọc theo mức ưu tiên" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | 'P0' | 'P1' | 'P2')} className={`w-full sm:w-auto h-7 px-2 rounded-md border text-[11px] sm:text-[12px] font-medium cursor-pointer ${priorityFilter !== 'ALL' ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/10 text-[var(--accent-kicker)]' : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'}`}><option value="ALL">Ưu tiên: Tất cả</option><option value="P0">Ưu tiên: P0</option><option value="P1">Ưu tiên: P1</option><option value="P2">Ưu tiên: P2</option></select></label>
            </div>
            <div className="grid grid-cols-2 sm:flex items-center gap-1.5 w-full sm:w-auto">
              <button type="button" data-compact-touch="true" onClick={() => { setHideCancelled((prev) => { const next = !prev; if (next && stageFilter === 'OTHER') setStageFilter('ALL'); return next; }); }} className={`h-7 px-2 rounded-md border text-[11px] font-medium whitespace-nowrap cursor-pointer text-center ${hideCancelled ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/10 text-[var(--accent-kicker)]' : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'}`}>{hideCancelled ? 'Đã hủy: Đang ẩn' : 'Đã hủy: Đang hiện'}</button>
              <button type="button" data-compact-touch="true" onClick={() => resetAllFilters()} disabled={activeFilterCnt === 0} className={`h-7 px-2 rounded-md border text-[11px] font-medium whitespace-nowrap text-center transition-colors ${activeFilterCnt > 0 ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] cursor-pointer' : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] opacity-55 cursor-default'}`}>{activeFilterCnt > 0 ? `Xóa bộ lọc (${activeFilterCnt})` : 'Xóa bộ lọc'}</button>
            </div>
          </div>
          ); })()}

          {/* MODE 1: LIFECYCLE (Bar with LabelList + Donut with Center Metric) */}
          {vizMode === 'LIFECYCLE' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-0.5">
              <div className="lg:col-span-7 min-h-[196px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1">
                  <span>So sánh số lượng theo chặng ({totalObservedWorks} việc hoạt động · Nhấn cột để lọc)</span>
                  <span className="normal-case font-normal text-[10.5px] opacity-85">
                    Phạm vi biểu đồ: {totalObservedWorks}/{dbTotal} sổ AIOS.db ({hideCancelled ? 'đang ẩn Cancelled' : 'gồm Cancelled'})
                  </span>
                </div>
                <div className="flex-1 min-h-[160px] overflow-x-auto">
                  <div className="min-w-[420px] sm:min-w-0 h-[160px]">
                    <ResponsiveContainer width="100%" height={160}>
                      <BarChart data={barChartData} margin={{ top: 18, right: 8, left: -18, bottom: 0 }}>
                        <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} interval={0} />
                        <YAxis tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} allowDecimals={false} />
                        <Tooltip
                          cursor={{ fill: 'rgba(255, 255, 255, 0.025)', radius: 6 }}
                          formatter={(val: unknown, _name: unknown, props: { payload?: { fullLabel?: string } }) => [
                            `${val} Work`,
                            props?.payload?.fullLabel ?? 'Trạng thái',
                          ]}
                          contentStyle={{
                            backgroundColor: 'rgba(12, 14, 18, 0.68)', backdropFilter: 'blur(6px)', padding: '5px 9px',
                            border: '1px solid rgba(255, 255, 255, 0.10)',
                            borderRadius: 6,
                            fontSize: 11.5,
                            color: '#f8fafc',
                            boxShadow: 'none',
                          }}
                          labelStyle={{ color: '#e2e8f0', fontWeight: 600, marginBottom: 4 }}
                          itemStyle={{ color: '#f8fafc', fontWeight: 500 }}
                        />
                        <Bar
                          dataKey="count"
                          radius={[5, 5, 0, 0]}
                          onClick={(entry) => {
                            const k = entry?.key as WorkLifecycleStage | undefined;
                            if (k) setStageFilter((prev) => (prev === k ? 'ALL' : k));
                          }}
                          className="cursor-pointer"
                        >
                          {settings.showChartDataLabels && (
                            <LabelList
                              dataKey="count"
                              position="top"
                              style={{ fill: '#cbd5e1', fontSize: 10.5, fontWeight: 600 }}
                            />
                          )}
                          {barChartData.map((entry) => (
                            <Cell
                              key={entry.key}
                              fill={entry.color}
                              fillOpacity={stageFilter === 'ALL' || stageFilter === entry.key ? 1 : 0.28}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 min-h-[196px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 flex flex-col">
                <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1">
                  Tỷ trọng % Khối lượng Công việc ({barChartData.length}/{WORK_STAGES.length} chặng)
                </div>
                <div className="flex-1 flex flex-col sm:flex-row items-center gap-3 min-h-0">
                  <div className="relative w-[144px] h-[154px] sm:h-[160px] shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutChartData}
                          dataKey="count"
                          nameKey="name"
                          innerRadius={43}
                          outerRadius={68}
                          paddingAngle={2}
                          onClick={(entry) => {
                            const k = entry?.key as WorkLifecycleStage | undefined;
                            if (k) setStageFilter((prev) => (prev === k ? 'ALL' : k));
                          }}
                          className="cursor-pointer"
                        >
                          {donutChartData.map((entry) => (
                            <Cell
                              key={entry.key}
                              fill={entry.color}
                              fillOpacity={stageFilter === 'ALL' || stageFilter === entry.key ? 1 : 0.28}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val: unknown, _name: unknown, props: { payload?: { fullLabel?: string; pct?: number } }) => [
                            `${val} Work (${props?.payload?.pct ?? 0}%)`,
                            props?.payload?.fullLabel ?? '',
                          ]}
                          contentStyle={{
                            backgroundColor: 'rgba(12, 14, 18, 0.68)', backdropFilter: 'blur(6px)', padding: '5px 9px',
                            border: '1px solid rgba(255, 255, 255, 0.10)',
                            borderRadius: 6,
                            fontSize: 11.5,
                            color: '#f8fafc',
                            boxShadow: 'none',
                          }}
                          labelStyle={{ color: '#e2e8f0', fontWeight: 600, marginBottom: 4 }}
                          itemStyle={{ color: '#f8fafc', fontWeight: 500 }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-[18px] font-bold font-mono-tech tabular-nums text-[var(--text-primary)] leading-none">
                        {totalObservedWorks}
                      </span>
                      <span className="text-[9.5px] uppercase tracking-wider text-[var(--text-muted)] mt-0.5">
                        Work
                      </span>
                    </div>
                  </div>

                  <div className="w-full sm:flex-1 grid grid-cols-2 sm:grid-cols-1 gap-x-2 gap-y-0.5">
                    {barChartData.map((item) => {
                      const pct =
                        totalObservedWorks > 0
                          ? Math.round((item.count / totalObservedWorks) * 1000) / 10
                          : 0;
                      const isSelected = stageFilter === item.key;
                      const isDimmed = stageFilter !== 'ALL' && !isSelected;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          data-compact-touch="true"
                          onClick={() =>
                            setStageFilter((prev) => (prev === item.key ? 'ALL' : item.key))
                          }
                          className={`w-full flex items-center justify-between gap-1 text-[10.5px] sm:text-[11px] leading-tight px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-[var(--bg-hover)] ring-1 ring-[var(--accent-primary)]/60 font-semibold'
                              : isDimmed
                                ? 'opacity-45 hover:opacity-90'
                                : ''
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="truncate text-[var(--text-primary)]">{item.name}</span>
                          </span>
                          <span className="font-mono-tech tabular-nums text-[10px] sm:text-[11px] text-[var(--text-secondary)] shrink-0 whitespace-nowrap">
                            {item.count} ({pct}%)
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE 2: PRIORITY (Stacked Bar P0/P1/P2 by Stage + Priority Donut) */}
          {vizMode === 'PRIORITY' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-0.5">
              <div className="lg:col-span-7 min-h-[248px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex flex-col">
                <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1.5">
                  Phân tầng Ưu tiên P0 / P1 / P2 theo chặng ({activeVizWorks.length} Work)
                </div>
                <div className="flex-1 min-h-[200px]">
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={priorityStackedData} margin={{ top: 16, right: 8, left: -18, bottom: 0 }}>
                      <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} interval={0} />
                      <YAxis tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} allowDecimals={false} />
                      <Tooltip
                        cursor={{ fill: 'rgba(255, 255, 255, 0.025)', radius: 6 }}
                        contentStyle={{
                          backgroundColor: 'rgba(12, 14, 18, 0.68)', backdropFilter: 'blur(6px)', padding: '5px 9px',
                          border: '1px solid rgba(255, 255, 255, 0.10)',
                          borderRadius: 6,
                          fontSize: 11.5,
                          color: '#f8fafc',
                          boxShadow: 'none',
                        }}
                        labelStyle={{ color: '#e2e8f0', fontWeight: 600, marginBottom: 4 }}
                        itemStyle={{ color: '#f8fafc', fontWeight: 500 }}
                      />
                      <Bar
                        dataKey="P0"
                        name="P0 Khẩn cấp"
                        stackId="prio"
                        fill="#ef4444"
                        onClick={(entry) => {
                          const k = entry?.key as WorkLifecycleStage | undefined;
                          if (k) setStageFilter((prev) => (prev === k ? 'ALL' : k));
                        }}
                        className="cursor-pointer"
                      />
                      <Bar
                        dataKey="P1"
                        name="P1 Vận hành"
                        stackId="prio"
                        fill="#f59e0b"
                        onClick={(entry) => {
                          const k = entry?.key as WorkLifecycleStage | undefined;
                          if (k) setStageFilter((prev) => (prev === k ? 'ALL' : k));
                        }}
                        className="cursor-pointer"
                      />
                      <Bar
                        dataKey="P2"
                        name="P2 Tiêu chuẩn"
                        stackId="prio"
                        fill="#3b82f6"
                        radius={[5, 5, 0, 0]}
                        onClick={(entry) => {
                          const k = entry?.key as WorkLifecycleStage | undefined;
                          if (k) setStageFilter((prev) => (prev === k ? 'ALL' : k));
                        }}
                        className="cursor-pointer"
                      >
                        <LabelList
                          dataKey="total"
                          position="top"
                          style={{
                            fill: '#cbd5e1',
                            fontSize: 10.5,
                            fontWeight: 600,
                            display: settings.showChartDataLabels ? undefined : 'none',
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 min-h-[248px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex flex-col">
                <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1.5">
                  Tỷ trọng theo Mức Ưu tiên (Nhấn để lọc P0/P1/P2)
                </div>
                <div className="flex-1 flex items-center gap-3 min-h-0">
                  <div className="relative w-[148px] h-[178px] shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={priorityDonutData.filter((d) => d.count > 0)}
                          dataKey="count"
                          nameKey="name"
                          innerRadius={43}
                          outerRadius={68}
                          paddingAngle={3}
                          onClick={(entry) => {
                            const k = entry?.key as 'P0' | 'P1' | 'P2' | undefined;
                            if (k) setPriorityFilter((prev) => (prev === k ? 'ALL' : k));
                          }}
                          className="cursor-pointer"
                        >
                          {priorityDonutData
                            .filter((d) => d.count > 0)
                            .map((entry) => (
                              <Cell
                                key={entry.key}
                                fill={entry.color}
                                fillOpacity={priorityFilter === 'ALL' || priorityFilter === entry.key ? 1 : 0.28}
                              />
                            ))}
                        </Pie>
                        <Tooltip
                          formatter={(val: unknown, name: unknown, props: { payload?: { pct?: number } }) => [
                            `${val} Work (${props?.payload?.pct ?? 0}%)`,
                            String(name ?? ''),
                          ]}
                          contentStyle={{
                            backgroundColor: 'rgba(12, 14, 18, 0.68)', backdropFilter: 'blur(6px)', padding: '5px 9px',
                            border: '1px solid rgba(255, 255, 255, 0.10)',
                            borderRadius: 6,
                            fontSize: 11.5,
                            color: '#f8fafc',
                          }}
                          labelStyle={{ color: '#e2e8f0', fontWeight: 600 }}
                          itemStyle={{ color: '#f8fafc' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-[18px] font-bold font-mono-tech tabular-nums text-[var(--text-primary)] leading-none">
                        {activeVizWorks.length}
                      </span>
                      <span className="text-[9.5px] uppercase tracking-wider text-[var(--text-muted)] mt-0.5">
                        Work
                      </span>
                    </div>
                  </div>
                  <div className="flex-1 space-y-2">
                    {priorityDonutData.map((item) => {
                      const isSelected = priorityFilter === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() =>
                            setPriorityFilter((prev) => (prev === item.key ? 'ALL' : item.key))
                          }
                          className={`w-full flex items-center justify-between gap-2 text-[11.5px] px-2 py-1.5 rounded-md border cursor-pointer transition-all ${
                            isSelected
                              ? 'border-[var(--accent-primary)] bg-[var(--bg-hover)] font-semibold'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="truncate text-[var(--text-primary)]">{item.name}</span>
                          </span>
                          <span className="font-mono-tech tabular-nums text-[var(--text-secondary)] shrink-0">
                            {item.count} ({item.pct}%)
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE 3: OWNER (Horizontal Ranked Bar + AI Workload Leaderboard) */}
          {vizMode === 'OWNER' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-0.5">
              <div className="lg:col-span-7 min-h-[248px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex flex-col">
                <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1.5">
                  Top 7 Tác nhân AI gánh tải (Xanh: Nghiệm thu · Dương: Đang chạy · Cam: Kẹt)
                </div>
                <div className="flex-1 min-h-[200px]">
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart
                      data={ownerChartData}
                      layout="vertical"
                      margin={{ top: 4, right: 26, left: 10, bottom: 0 }}
                    >
                      <XAxis type="number" tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="shortOwner"
                        width={112}
                        tick={{ fontSize: 10.5, fill: 'var(--text-secondary)' }}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(255, 255, 255, 0.025)', radius: 6 }}
                        contentStyle={{
                          backgroundColor: 'rgba(12, 14, 18, 0.68)', backdropFilter: 'blur(6px)', padding: '5px 9px',
                          border: '1px solid rgba(255, 255, 255, 0.10)',
                          borderRadius: 6,
                          fontSize: 11.5,
                          color: '#f8fafc',
                        }}
                        labelStyle={{ color: '#e2e8f0', fontWeight: 600, marginBottom: 4 }}
                        itemStyle={{ color: '#f8fafc' }}
                      />
                      <Bar
                        dataKey="accepted"
                        name="Đã nghiệm thu"
                        stackId="own"
                        fill="#22c55e"
                        onClick={(entry) => {
                          const p = entry as unknown as { owner?: string; payload?: { owner?: string } };
                          const o = p?.payload?.owner ?? p?.owner;
                          if (o) setOwnerFilter((prev) => (prev === o ? 'ALL' : o));
                        }}
                        className="cursor-pointer"
                      />
                      <Bar
                        dataKey="active"
                        name="Đang xử lý"
                        stackId="own"
                        fill="#3b82f6"
                        onClick={(entry) => {
                          const p = entry as unknown as { owner?: string; payload?: { owner?: string } };
                          const o = p?.payload?.owner ?? p?.owner;
                          if (o) setOwnerFilter((prev) => (prev === o ? 'ALL' : o));
                        }}
                        className="cursor-pointer"
                      />
                      <Bar
                        dataKey="stuck"
                        name="Đang kẹt (Hold/Blocked)"
                        stackId="own"
                        fill="#f59e0b"
                        radius={[0, 4, 4, 0]}
                        onClick={(entry) => {
                          const p = entry as unknown as { owner?: string; payload?: { owner?: string } };
                          const o = p?.payload?.owner ?? p?.owner;
                          if (o) setOwnerFilter((prev) => (prev === o ? 'ALL' : o));
                        }}
                        className="cursor-pointer"
                      >
                        <LabelList
                          dataKey="total"
                          position="right"
                          style={{
                            fill: '#cbd5e1',
                            fontSize: 10.5,
                            fontWeight: 600,
                            display: settings.showChartDataLabels ? undefined : 'none',
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 min-h-[248px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex flex-col">
                <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1.5">
                  Bảng xếp hạng Tác nhân AI (Nhấn để lọc sổ bên dưới)
                </div>
                <div className="flex-1 space-y-1.5 overflow-y-auto max-h-[200px] pr-0.5">
                  {ownerChartData.map((row) => {
                    const isSelected = ownerFilter === row.owner;
                    return (
                      <button
                        key={row.owner}
                        type="button"
                        onClick={() =>
                          setOwnerFilter((prev) => (prev === row.owner ? 'ALL' : row.owner))
                        }
                        className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md border text-[11px] cursor-pointer transition-all ${
                          isSelected
                            ? 'border-[var(--accent-primary)] bg-[var(--bg-hover)] font-semibold'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <span className="truncate text-[var(--text-primary)] font-mono-tech">
                          {row.owner}
                        </span>
                        <span className="inline-flex items-center gap-2 shrink-0 font-mono-tech tabular-nums">
                          <span className="text-[#22c55e]">{row.accepted}✓</span>
                          <span className="text-[#f59e0b]">{row.stuck}⏸</span>
                          <span className="text-[var(--text-secondary)] font-semibold">
                            {row.total}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* MODE 4: TREND & AGING SLA */}
          {vizMode === 'TREND_AGING' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-0.5">
              <div className="lg:col-span-7 min-h-[248px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex flex-col">
                <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1.5">
                  Nhịp vận hành 10 ngày gần nhất (Tổng cập nhật · Nghiệm thu · Hold)
                </div>
                <div className="flex-1 min-h-[200px]">
                  <ResponsiveContainer width="100%" height={200}>
                    <AreaChart data={trendChartData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                      <XAxis dataKey="day" tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} />
                      <YAxis tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'rgba(12, 14, 18, 0.68)', backdropFilter: 'blur(6px)', padding: '5px 9px',
                          border: '1px solid rgba(255, 255, 255, 0.10)',
                          borderRadius: 6,
                          fontSize: 11.5,
                          color: '#f8fafc',
                        }}
                        labelStyle={{ color: '#e2e8f0', fontWeight: 600, marginBottom: 4 }}
                        itemStyle={{ color: '#f8fafc' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="total"
                        name="Tổng hoạt động"
                        stroke="#3b82f6"
                        fill="#3b82f6"
                        fillOpacity={0.18}
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="accepted"
                        name="Đã nghiệm thu"
                        stroke="#22c55e"
                        fill="#22c55e"
                        fillOpacity={0.22}
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="hold"
                        name="Đang Hold/Blocked"
                        stroke="#f59e0b"
                        fill="#f59e0b"
                        fillOpacity={0.18}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 min-h-[248px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex flex-col">
                <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1.5">
                  Tuổi kẹt SLA (Work chưa nghiệm thu theo thời gian)
                </div>
                <div className="flex-1 min-h-[200px]">
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={agingChartData} margin={{ top: 18, right: 8, left: -18, bottom: 0 }}>
                      <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} interval={0} />
                      <YAxis tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} allowDecimals={false} />
                      <Tooltip
                        cursor={{ fill: 'rgba(255, 255, 255, 0.025)', radius: 6 }}
                        formatter={(val: unknown) => [`${val} Work đang mở`, 'Số lượng']}
                        contentStyle={{
                          backgroundColor: 'rgba(12, 14, 18, 0.68)', backdropFilter: 'blur(6px)', padding: '5px 9px',
                          border: '1px solid rgba(255, 255, 255, 0.10)',
                          borderRadius: 6,
                          fontSize: 11.5,
                          color: '#f8fafc',
                        }}
                        labelStyle={{ color: '#e2e8f0', fontWeight: 600, marginBottom: 4 }}
                        itemStyle={{ color: '#f8fafc' }}
                      />
                      <Bar dataKey="count" radius={[5, 5, 0, 0]}>
                        {settings.showChartDataLabels && (
                          <LabelList
                            dataKey="count"
                            position="top"
                            style={{ fill: '#cbd5e1', fontSize: 10.5, fontWeight: 600 }}
                          />
                        )}
                        {agingChartData.map((entry) => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </div>
      }
      belowRadarContent={<WorkIssuanceHandoffLedger />}
      reviewTitle="Action Required · Chờ Ron phê duyệt chủ quyền (P0)"
      reviewCount={pendingApprovalTotal}
      hideReviewBand={true}
      reviewEmptyText="Không có yêu cầu P0 nào đang chờ phê duyệt chủ quyền."
      reviewContent={
        <div className="space-y-3">
          {/* P0 Pending Approval Header + Select All (Bottlenecks consolidated into Work Command below) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 text-[11.5px]">
                <button
                  type="button"
                  onClick={() => {
                    setActionTab('APPROVAL');
                    setBatchConfirm(null);
                  }}
                  className="px-3 py-1 rounded-md cursor-pointer transition-colors bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold"
                >
                  Pending Approval ({pendingApprovalTotal})
                </button>
              </div>

              {activeTabDecisionIds.length > 0 && (
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={allTabSelected}
                    onChange={toggleSelectAllActiveTab}
                    className="accent-[var(--accent-primary)] w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>Chọn tất cả ({activeTabDecisionIds.length})</span>
                </label>
              )}
            </div>

            <span className="text-[11px] text-[var(--text-muted)]">
              {config.mode === 'LIVE'
                ? 'Duyệt 1 chạm tức thì · Từ chối có xác nhận chống bấm nhầm'
                : 'Chế độ MOCK: Thử nghiệm an toàn'}
            </span>
          </div>

          {/* Batch Action Toolbar when >= 1 item selected */}
          {visibleSelectedIds.length > 0 && (
            <div className="rounded-lg border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[12px] font-semibold text-[var(--text-primary)]">
                {batchProgress
                  ? `Đang xử lý hàng loạt ${batchProgress.done}/${batchProgress.total}...`
                  : `Đã chọn ${visibleSelectedIds.length} mục`}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {batchConfirm ? (
                  <>
                    <span className="text-[11.5px] font-semibold text-amber-400 mr-1">
                      Xác nhận {batchConfirm === 'ACCEPTED' ? 'Duyệt' : 'Từ chối'} {visibleSelectedIds.length} mục ({config.mode})?
                    </span>
                    <button
                      type="button"
                      disabled={Boolean(batchProgress)}
                      onClick={() => void executeBatchDecisions(batchConfirm)}
                      className="h-7 px-3 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Xác nhận hàng loạt
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(batchProgress)}
                      onClick={() => setBatchConfirm(null)}
                      className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[11.5px] cursor-pointer"
                    >
                      Hủy
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={Boolean(batchProgress)}
                      onClick={() => void executeBatchDecisions('ACCEPTED')}
                      className="h-7 px-3 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Duyệt đã chọn ({visibleSelectedIds.length})</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(batchProgress)}
                      onClick={() => setBatchConfirm('REJECTED')}
                      className="h-7 px-3 rounded-md border border-[var(--data-coral)]/60 text-[var(--data-coral)] hover:bg-[var(--data-coral)]/15 text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Từ chối đã chọn ({visibleSelectedIds.length})</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(batchProgress)}
                      onClick={() => setSelectedDecisionIds([])}
                      className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Bỏ chọn
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {actionFeedback && (
            <div
              className={`rounded-lg px-3 py-2 text-[12px] border transition-opacity duration-1000 ${
                feedbackFading ? 'opacity-0' : 'opacity-100'
              } ${
                actionFeedback.ok
                  ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-kicker)]'
                  : 'border-[var(--data-coral)]/40 bg-[var(--data-coral)]/10 text-[var(--data-coral)]'
              }`}
            >
              {actionFeedback.text}
            </div>
          )}

          {actionTab === 'APPROVAL' ? (
            pendingApprovalDecisions.length === 0 && verifiedWorksPendingAccept.length === 0 ? (
              <div className="py-4 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-secondary)]">
                Không có mục P0 hoặc việc VERIFIED nào đang chờ phê duyệt chủ quyền.
              </div>
            ) : (
              <div className="space-y-2">
                {pendingApprovalDecisions.map((d) => {
                  const isConfirming = confirming?.id === d.id;
                  const isChecked = selectedDecisionIds.includes(d.id);
                  return (
                    <div
                      key={d.id}
                      className={`border-glow-surface relative overflow-hidden rounded-lg border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        isChecked
                          ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/5'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectDecision(d.id)}
                          aria-label={`Chọn ${d.id}`}
                          className="mt-1 accent-[var(--accent-primary)] w-3.5 h-3.5 shrink-0 cursor-pointer"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            {settings.minimalIconMode ? (
                              <span className="w-2 h-2 rounded-full bg-[var(--data-coral)] shrink-0" />
                            ) : (
                              <ShieldAlert className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                            )}
                            <span className="font-mono-tech text-[10.5px] font-bold text-[var(--data-coral)]">
                              {d.priority} APPROVAL
                            </span>
                            <span className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
                              {d.workId}
                            </span>
                          </div>
                          <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                            {d.mission}
                          </div>
                          <div className="text-[12px] text-[var(--text-secondary)] truncate">
                            {d.problem}
                          </div>
                        </div>
                      </div>

                      <div className="relative z-10 flex items-center gap-1.5 w-full sm:w-auto shrink-0">
                        {isConfirming ? (
                          <>
                            <span className="text-[11px] font-semibold text-amber-500 mr-1">
                              Xác nhận {confirming.verdict === 'ACCEPTED' ? 'Duyệt' : 'Từ chối'}?
                            </span>
                            <button
                              type="button"
                              disabled={busyId === d.id}
                              onClick={() => void executeDecision(d.id, confirming.verdict)}
                              className="flex-1 sm:flex-none justify-center min-h-[38px] sm:min-h-0 sm:h-7 px-3 sm:px-2.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] sm:text-[11.5px] font-semibold inline-flex items-center cursor-pointer disabled:opacity-50"
                            >
                              Xác nhận
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirming(null)}
                              className="min-h-[38px] sm:min-h-0 sm:h-7 px-3 sm:px-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[12px] sm:text-[11.5px] inline-flex items-center justify-center cursor-pointer"
                            >
                              Hủy
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={busyId === d.id}
                              onClick={() => requestDecision(d.id, 'ACCEPTED')}
                              className="flex-1 sm:flex-none justify-center min-h-[38px] sm:min-h-0 sm:h-7 px-3 sm:px-2.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] sm:text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              {!settings.minimalIconMode && <Check className="w-3.5 h-3.5" />}
                              <span>Duyệt</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === d.id}
                              onClick={() => requestDecision(d.id, 'REJECTED')}
                              className="flex-1 sm:flex-none justify-center min-h-[38px] sm:min-h-0 sm:h-7 px-3 sm:px-2.5 rounded-md border border-[var(--data-coral)]/50 text-[var(--data-coral)] hover:bg-[var(--data-coral)]/10 text-[12px] sm:text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              {!settings.minimalIconMode && <X className="w-3.5 h-3.5" />}
                              <span>Từ chối</span>
                            </button>
                            <button
                              type="button"
                              title="Xem thẻ thông tin chi tiết (chỉ đọc)"
                              onClick={() => selectEntity({ type: 'DECISION', id: d.id }, true)}
                              className="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 sm:h-7 px-2.5 sm:px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Eye className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
                {verifiedWorksPendingAccept.map((w) => (
                  <div
                    key={`vrf-acc-${w.id}`}
                    className="rounded-lg border border-sky-500/35 bg-[var(--bg-canvas)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tech text-[10.5px] font-bold text-sky-400">
                          VERIFIED · CHỜ RON NGHIỆM THU
                        </span>
                        <span className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
                          {w.id}
                        </span>
                      </div>
                      <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                        {w.title}
                      </div>
                      <div className="text-[12px] text-[var(--text-secondary)] truncate">
                        Builder: {w.ownerActorId} · Verifier: {w.verifierId || 'GP-07 PASS'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectEntity({ type: 'WORK', id: w.id }, true)}
                      className="h-7 px-2.5 rounded-md border border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 text-[11.5px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Xem &amp; Chốt</span>
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {bottleneckDecisions.map((d) => {
                const isConfirming = confirming?.id === d.id;
                const isChecked = selectedDecisionIds.includes(d.id);
                return (
                  <div
                    key={d.id}
                    className={`rounded-lg border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isChecked
                        ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/5'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectDecision(d.id)}
                        aria-label={`Chọn ${d.id}`}
                        className="mt-1 accent-[var(--accent-primary)] w-3.5 h-3.5 shrink-0 cursor-pointer"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          {settings.minimalIconMode ? (
                            <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                          )}
                          <span className="font-mono-tech text-[10.5px] font-bold text-amber-500">
                            BOTTLENECK · {d.priority}
                          </span>
                          <span className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
                            {d.workId}
                          </span>
                        </div>
                        <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                          {d.mission}
                        </div>
                        <div className="text-[12px] text-[var(--text-secondary)] truncate">
                          {d.problem}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isConfirming ? (
                        <>
                          <span className="text-[11px] font-semibold text-amber-500 mr-1">
                            Xác nhận {confirming.verdict === 'ACCEPTED' ? 'Gỡ / Duyệt' : 'Đóng'}?
                          </span>
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => void executeDecision(d.id, confirming.verdict)}
                            className="h-7 px-2.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Xác nhận
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirming(null)}
                            className="h-7 px-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[11.5px] cursor-pointer"
                          >
                            Hủy
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => requestDecision(d.id, 'ACCEPTED')}
                            className="h-7 px-2.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            {!settings.minimalIconMode && <Check className="w-3.5 h-3.5" />}
                            <span>Duyệt</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => requestDecision(d.id, 'REJECTED')}
                            className="h-7 px-2.5 rounded-md border border-[var(--data-coral)]/50 text-[var(--data-coral)] hover:bg-[var(--data-coral)]/10 text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            {!settings.minimalIconMode && <X className="w-3.5 h-3.5" />}
                            <span>Từ chối</span>
                          </button>
                          <button
                            type="button"
                            title="Xem thẻ thông tin chi tiết (chỉ đọc)"
                            onClick={() => selectEntity({ type: 'DECISION', id: d.id }, true)}
                            className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}

              {bottleneckWorks.map((w) => (
                <div
                  key={w.id}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-[10.5px] font-bold text-amber-500">
                        {resolveWorkStage(w)}
                      </span>
                      <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                        {w.id}
                      </span>
                    </div>
                    <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                      {w.title}
                    </div>
                    <div className="text-[12px] text-[var(--text-secondary)] truncate">
                      {w.blocker ?? w.nextAction}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectEntity({ type: 'WORK', id: w.id }, true)}
                    className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Xem thẻ</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      }
      detailTitle="Phê duyệt Chủ quyền & Lịch sử Kiểm định (GP-07)"
      detailActions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 text-[11.5px]">
            <button type="button" data-compact-touch="true" onClick={() => setUnifiedTab('APPROVAL')} className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${unifiedTab === 'APPROVAL' ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>Chờ Ron duyệt ({pendingApprovalTotal})</button>
            <button type="button" data-compact-touch="true" onClick={() => setUnifiedTab('GP07')} className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${unifiedTab === 'GP07' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>Lịch sử GP-07 ({displayedVerifications.length + verifiedWorksWithoutReceipt.length})</button>
          </div>
          {unifiedTab === 'GP07' && (<button type="button" data-compact-touch="true" onClick={() => setDedupGp07((v) => !v)} className={`h-7 px-2.5 rounded-md border text-[11.5px] font-semibold cursor-pointer ${dedupGp07 ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/10 text-[var(--accent-kicker)]' : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'}`}>{dedupGp07 ? 'Gom theo Work' : 'Hiện tất cả'}</button>)}
          <button type="button" data-compact-touch="true" onClick={() => navigate('CMD_WORK')} className="h-7 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"><span>Điều độ 8 trạm ↗</span></button>
        </div>
      }
      detailContent={
        <div className="flex-1 min-h-[360px] flex flex-col">
          {actionFeedback && (<div className={`mb-2.5 rounded-lg px-3 py-2 text-[12px] border transition-opacity duration-1000 ${feedbackFading ? 'opacity-0' : 'opacity-100'} ${actionFeedback.ok ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-[var(--data-coral)]/40 bg-[var(--data-coral)]/10 text-[var(--data-coral)]'}`}>{actionFeedback.text}</div>)}
          {unifiedTab === 'APPROVAL' ? (<WorkApprovalQueueTab pendingDecisions={pendingApprovalDecisions} verifiedWorks={verifiedWorksPendingAccept} busyId={busyId} onApproveDecision={(id) => void executeDecision(id, 'ACCEPTED')} onRejectDecision={(id) => requestDecision(id, 'REJECTED')} onWorkStatus={(wid, tg, lbl) => void executeWorkDirectStatus(wid, tg, lbl)} onInspect={(sel) => selectEntity(sel, true)} />) : (
          <div className="space-y-3 min-h-[320px]">
            {/* Reconcile Verified KPI vs Missing Independent GP-07 Receipts */}
            {verifications.length === 0 && verifiedWorksWithoutReceipt.length > 0 && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-[12px] text-amber-300 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <div>
                  <span className="font-semibold">
                    {verifiedWorksWithoutReceipt.length} Work đang ở trạng thái VERIFIED trong AIOS.db nhưng chưa có biên lai Verifier độc lập (GP-07).
                  </span>{' '}
                  Nhấn vào từng dòng bên dưới để kiểm tra bằng chứng và yêu cầu Verifier khác họ xác nhận chéo.
                </div>
              </div>
            )}

            {/* Mobile GP-07 Cards */}
            <div className="sm:hidden space-y-2 max-h-[480px] overflow-y-auto">
              {displayedVerifications.map(({ item: v }) => (
                <button
                  key={v.id}
                  type="button"
                  data-compact-touch="true"
                  onClick={() => selectEntity({ type: 'WORK', id: v.workId }, true)}
                  className="interactive-surface relative overflow-hidden w-full text-left rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono-tech text-[11px] text-[var(--accent-kicker)] truncate">
                        {shortWorkId(v.workId)}
                      </div>
                      <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                        {v.id}
                      </div>
                    </div>
                    <span className="font-mono-tech text-[11px] font-semibold text-emerald-400 shrink-0">
                      {v.verdict}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-tech text-[var(--text-secondary)]">
                    Phụ trách: {v.builderActor} · Trọng tài: {v.verifierActor}
                  </div>
                </button>
              ))}
              {verifiedWorksWithoutReceipt.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => selectEntity({ type: 'WORK', id: w.id }, true)}
                  className="interactive-surface relative overflow-hidden w-full text-left rounded-xl border border-amber-500/35 bg-[var(--bg-canvas)] p-3 space-y-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] text-[var(--accent-kicker)]">
                      {shortWorkId(w.id)}
                    </span>
                    <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 font-semibold">
                      Chưa có biên lai độc lập
                    </span>
                  </div>
                  <div className="text-[12.5px] font-medium text-[var(--text-primary)] line-clamp-2">
                    {w.title}
                  </div>
                </button>
              ))}
            </div>

            {/* Desktop GP-07 Table: Exact Fixed Height & Sticky Header + Bottom FAB Clearance */}
            <div className="hidden sm:block h-[420px] overflow-y-auto overflow-x-auto pb-20 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/40">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                  <tr className="text-[10.5px] font-mono-tech text-[var(--text-muted)] uppercase tracking-wider">
                    <th className="py-2.5 pl-3 pr-3 whitespace-nowrap">Mã Work</th>
                    <th className="py-2.5 pr-3">Nhiệm vụ / Builder</th>
                    <th className="py-2.5 pr-3 whitespace-nowrap">Verifier</th>
                    <th className="py-2.5 pr-3 whitespace-nowrap">Kiểm định chéo</th>
                    <th className="py-2.5 pr-3 whitespace-nowrap">Kết luận GP-07</th>
                    <th className="py-2.5 pr-3 text-right whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]/70">
                  {verifications.length === 0 && verifiedWorksWithoutReceipt.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-[12.5px] text-[var(--text-muted)]">
                        Chưa có bản ghi kiểm định GP-07 nào trong snapshot hiện tại.
                      </td>
                    </tr>
                  ) : (
                    <>
                      {displayedVerifications.map(({ item: v, dupCount }) => (
                        <tr
                          key={v.id}
                          onClick={() => selectEntity({ type: 'WORK', id: v.workId }, true)}
                          className="hover:bg-[var(--bg-hover)]/80 cursor-pointer transition-colors"
                        >
                          <td className="py-2 pl-3 pr-3 font-mono-tech text-[11px] text-[var(--accent-kicker)] whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span>{shortWorkId(v.workId)}</span>
                              {dupCount > 1 && (
                                <span className="px-1 py-0.2 rounded bg-sky-500/15 text-sky-300 text-[9.5px] font-bold">
                                  +{dupCount - 1}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-[var(--text-muted)]">{v.id}</div>
                          </td>
                          <td className="py-2 pr-3 font-mono-tech text-[11px]">{v.builderActor}</td>
                          <td className="py-2 pr-3 font-mono-tech text-[11px]">{v.verifierActor}</td>
                          <td className="py-2 pr-3 font-mono-tech text-[11px]">
                            {v.independentFamilyCheck}
                          </td>
                          <td className="py-2 pr-3 font-mono-tech text-[11px] font-semibold text-emerald-400">
                            {v.verdict}
                          </td>
                          <td className="py-2 pr-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>{v.workState === 'ACCEPTED' ? (<span className="font-mono-tech text-[10px] text-emerald-400/80">Đã chốt</span>) : (<button type="button" disabled={busyId === v.workId} onClick={() => void executeWorkDirectStatus(v.workId, 'ACCEPTED', 'nghiệm thu chốt sổ')} className="h-6 px-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-semibold cursor-pointer disabled:opacity-50">Phê duyệt</button>)}</td>
                        </tr>
                      ))}
                      {verifiedWorksWithoutReceipt.map((w) => (
                        <tr
                          key={w.id}
                          onClick={() => selectEntity({ type: 'WORK', id: w.id }, true)}
                          className="hover:bg-[var(--bg-hover)]/80 cursor-pointer transition-colors"
                        >
                          <td className="py-2 pl-3 pr-3 font-mono-tech text-[11px] text-[var(--accent-kicker)] whitespace-nowrap">
                            {shortWorkId(w.id)}
                          </td>
                          <td className="py-2 pr-3 font-medium text-[var(--text-primary)] max-w-[320px] truncate">
                            {w.title}
                          </td>
                          <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--text-muted)]">
                            {w.verifierId || 'Chưa gán'}
                          </td>
                          <td className="py-2 pr-3 font-mono-tech text-[11px] text-amber-400">
                            Thiếu biên lai độc lập
                          </td>
                          <td className="py-2 pr-3 whitespace-nowrap">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full font-mono-tech text-[10.5px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/35">
                              VERIFIED · Chưa có biên lai
                            </span>
                          </td>
                          <td className="py-2 pr-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}><button type="button" disabled={busyId === w.id} onClick={() => void executeWorkDirectStatus(w.id, 'ACCEPTED', 'nghiệm thu chốt sổ')} className="h-6 px-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-semibold cursor-pointer disabled:opacity-50">Phê duyệt</button></td>
                        </tr>
                      ))}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </div>
      }
    />
  );
};

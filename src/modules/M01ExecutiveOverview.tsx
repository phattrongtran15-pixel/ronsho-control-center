import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertCircle, ArrowRight, Eye, FileText, RefreshCw } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { useA2AProtocol } from '../state/A2AProtocolContext';
import { useSteward } from '../state/StewardContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';
import { ExecutiveThreeQuestionsPanel } from '../components/system/ExecutiveThreeQuestionsPanel';
import { buildExecutiveThreeQuestions, computeExecutiveWorkSplit, normalizeWorkState } from '../components/system/executiveReportModel';
import { formatNullableRatio, type AutomationSnapshotPayload } from '../components/automation/automationTypes';
import type { ModuleId } from '../types/controlCenter';
import type { UnifiedAssetCatalogPayload } from '../components/assets/unifiedAssetTypes';
interface PulseCardItem { id: ModuleId; code: string; title: string; metric: string; detail: string; status: string; critical: boolean; }
const CLOSED_DECISION_STATES = new Set(['DECIDED', 'APPROVED', 'REJECTED', 'ACCEPTED', 'CLOSED', 'DONE']);
export const M01ExecutiveOverview: React.FC = () => {
  const { snapshot, navigate, selectEntity, refreshSnapshot, isRefreshing } = useControlCenter();
  const { diagnosticReport } = useAiosAdapter();
  const { dataset: a2a } = useA2AProtocol();
  const { dockMode } = useSteward();
  const isAssistantDocked = dockMode === 'sidebar';
  const [assetCatalog, setAssetCatalog] = useState<UnifiedAssetCatalogPayload | null>(null);
  const [autoData, setAutoData] = useState<AutomationSnapshotPayload | null>(null);
  const [syncingExtra, setSyncingExtra] = useState(false);
  const loadUnifiedSignals = useCallback(async () => {
    setSyncingExtra(true);
    try {
      const [assetRes, autoRes] = await Promise.allSettled([
        fetch(`/unified_asset_catalog.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? (r.json() as Promise<UnifiedAssetCatalogPayload>) : null)),
        fetch('/api/system/automation-control').then(async (r) => {
          const ct = r.headers.get('content-type') || '';
          if (r.ok && ct.includes('application/json')) { const j = (await r.json()) as AutomationSnapshotPayload & { ok?: boolean }; if (j && j.ok !== false && j.summary) return j; }
          const fb = await fetch(`/automation_control_latest.json?t=${Date.now()}`, { cache: 'no-store' });
          return fb.ok ? ((await fb.json()) as AutomationSnapshotPayload) : null;
        }).catch(async () => { const fb = await fetch(`/automation_control_latest.json?t=${Date.now()}`, { cache: 'no-store' }); return fb.ok ? ((await fb.json()) as AutomationSnapshotPayload) : null; }),
      ]);
      if (assetRes.status === 'fulfilled' && assetRes.value?.ok) setAssetCatalog(assetRes.value);
      if (autoRes.status === 'fulfilled' && autoRes.value?.summary) setAutoData(autoRes.value);
    } finally { setSyncingExtra(false); }
  }, []);
  useEffect(() => { void loadUnifiedSignals(); }, [loadUnifiedSignals]);
  const handleFullSync = async () => { await Promise.allSettled([refreshSnapshot(), loadUnifiedSignals()]); };
  const p0Gaps = useMemo(() => snapshot.gaps.filter((g) => g.severity === 'P0'), [snapshot.gaps]);
  const openP0Decisions = useMemo(() => snapshot.decisions.filter((d) => d.priority === 'P0' && !CLOSED_DECISION_STATES.has(String((d as unknown as { status?: string }).status || '').toUpperCase())), [snapshot.decisions]);
  const onlineServices = useMemo(() => snapshot.services.filter((s) => s.semanticStatus === 'ONLINE').length, [snapshot.services]);
  const degradedServices = useMemo(() => snapshot.services.filter((s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404').length, [snapshot.services]);
  const driftedBlocks = useMemo(() => snapshot.blocks.filter((b) => b.comparison === 'DRIFT' || !b.boxContractPresent).length, [snapshot.blocks]);
  const matchedBlocks = snapshot.blocks.length - driftedBlocks;
  const assetSummary = assetCatalog?.summary ?? null;
  const autoSummary = autoData?.summary ?? null;
  const misplacedAssets = assetSummary?.placement_counts?.MISPLACED_RECOMMEND_MOVE ?? 0;
  const workSplit = useMemo(() => computeExecutiveWorkSplit(snapshot, autoData), [snapshot, autoData]);
  const activeWorksSet = useMemo(() => new Set(snapshot.works.filter((w) => ['IN_PROCESS', 'IN_PROGRESS', 'RUNNING'].includes(normalizeWorkState(w.rawState ?? w.state))).map((w) => w.id)), [snapshot.works]);
  const runningActors = useMemo(() => new Set(snapshot.sessions.filter((s) => s.status === 'ONLINE' && s.workId && activeWorksSet.has(s.workId) && s.actorId && s.actorId !== 'UNKNOWN').map((s) => s.actorId)), [snapshot.sessions, activeWorksSet]);
  const onlineSessionsCount = useMemo(() => snapshot.sessions.filter((s) => s.status === 'ONLINE').length, [snapshot.sessions]);
  const infraIssues = degradedServices + diagnosticReport.sick_count + a2a.dlq.length;
  const healthLabel = infraIssues > 0 ? 'Cảnh báo' : !snapshot.services.length || !diagnosticReport.healthy_count || onlineServices !== snapshot.services.length ? 'Chưa rõ' : 'Ổn định';
  const signalChart = useMemo(() => [{ name: 'Cổng chạy', count: onlineServices, color: '#10b981' }, { name: 'Cổng lỗi', count: degradedServices, color: '#ef4444' }, { name: 'Duyệt P0', count: openP0Decisions.length, color: '#f59e0b' }, { name: 'Lỗ hổng P0', count: p0Gaps.length, color: '#f97316' }, { name: 'Lỗi A2A', count: a2a.dlq.length, color: '#38bdf8' }], [onlineServices, degradedServices, openP0Decisions.length, p0Gaps.length, a2a.dlq.length]);
  const threeQuestions = useMemo(() => buildExecutiveThreeQuestions({ snapshot, autoData, workSplit, degradedServices, sickDiagnostics: diagnosticReport.sick_count, a2aDlqCount: a2a.dlq.length, misplacedAssets, runningActorsCount: runningActors.size }), [snapshot, autoData, workSplit, degradedServices, diagnosticReport.sick_count, a2a.dlq.length, misplacedAssets, runningActors.size]);
  const highlights = useMemo(() => [...openP0Decisions.map((d) => ({ id: `dec-${d.id}`, badge: 'QUYẾT ĐỊNH · P0', title: d.mission, summary: d.problem, onInspect: () => selectEntity({ type: 'DECISION', id: d.id }, true), onJump: () => navigate('M03_WORK') })), ...p0Gaps.map((g) => ({ id: `gap-${g.id}`, badge: 'GIÁM SÁT · P0', title: g.title, summary: g.summary, onInspect: () => selectEntity({ type: 'GAP', id: g.id }, true), onJump: () => navigate('M16_SELF_HEALTH') }))].slice(0, 6), [openP0Decisions, p0Gaps, selectEntity, navigate]);
  const wkRatio = formatNullableRatio(autoSummary?.workers_active, autoSummary?.workers_total, autoSummary?.workers_status);
  const pulseCards: PulseCardItem[] = [
    { id: 'M03_WORK', code: 'SYS-02', title: 'Tổng quan Công việc', metric: `${workSplit.activeValid.toLocaleString('vi-VN')} hiệu lực · ${workSplit.openVerifierQueue} GP-07`, detail: `Loại trừ ${workSplit.archivedExcluded} hủy/thay thế · ${workSplit.needsRonCount} chờ T4`, status: workSplit.needsRonCount > 0 || openP0Decisions.length > 0 ? 'Cần phê duyệt T4' : 'Thông suốt', critical: workSplit.needsRonCount > 0 || openP0Decisions.length > 0 },
    { id: 'CMD_WORK', code: 'SYS-03', title: 'Điều độ Công việc', metric: `${activeWorksSet.size} đang chạy · ${workSplit.blockedCount} bị chặn`, detail: `${workSplit.holdCount} tạm giữ · ${workSplit.overdue24hCount} quá hạn 24h`, status: workSplit.blockedCount > 0 ? `${workSplit.blockedCount} việc bị chặn` : 'Đang vận hành', critical: workSplit.blockedCount > 0 },
    { id: 'M09_ASSETS', code: 'SYS-04', title: 'Quản trị Tài sản', metric: assetSummary ? `${assetSummary.db_assets_total.toLocaleString('vi-VN')} tài sản · ${assetSummary.tools_total} công cụ` : `${snapshot.assets.length} tài sản · Sổ B09`, detail: assetSummary ? `${assetSummary.skills_ssot_disk} kỹ năng SSOT · ${assetSummary.flows_active}/${assetSummary.flows_total} quy trình` : 'Đang đồng bộ AIOS.db', status: misplacedAssets > 0 ? `${misplacedAssets} tài sản cần dời` : 'Chuẩn B09', critical: misplacedAssets > 0 },
    { id: 'M16_SELF_HEALTH', code: 'SYS-05', title: 'Giám sát Hệ thống', metric: `${onlineServices}/${snapshot.services.length} cổng chạy · ${onlineSessionsCount} AI`, detail: (diagnosticReport.real_sample_count ?? 0) > 0 ? `5-Trụ: ${diagnosticReport.healthy_count}/${diagnosticReport.real_sample_count} khỏe thật · ${a2a.dlq.length} lỗi A2A` : `5-Trụ: ${diagnosticReport.overall_state} (${diagnosticReport.mock_simulated_count} mock) · ${a2a.dlq.length} lỗi A2A`, status: infraIssues > 0 ? `${infraIssues} cảnh báo hạ tầng` : 'Hệ thống ổn định', critical: infraIssues > 0 },
    { id: 'M14_AGENT_LIVE_TRACE', code: 'SYS-06', title: 'Nhật ký Thực thi', metric: `${runningActors.size} AI khớp việc · Luồng trực tiếp`, detail: `${snapshot.sessions.length} phiên ghi nhận · Xuất CSV kiểm toán`, status: 'Đang phát trực tiếp', critical: false },
    { id: 'M08_ARCHITECTURE', code: 'SYS-07', title: 'Kiến trúc Hệ thống', metric: `${matchedBlocks}/${snapshot.blocks.length} khối lõi · 13 Hợp đồng`, detail: 'Bản đồ 4 Tầng + 2 Ray · Mạch Code & Xuất C4', status: driftedBlocks > 0 ? `${driftedBlocks} khối lệch chuẩn` : 'Chuẩn Gen-2', critical: driftedBlocks > 0 },
    { id: 'M20_AUTOMATION_CONTROL', code: 'SYS-08', title: 'Automation & Worker Center', metric: autoSummary ? `Worker ${wkRatio} · ${autoSummary.hooks_verified}/${autoSummary.hooks_total} Hook` : '6 lớp tự động hóa', detail: autoSummary ? `${autoSummary.active_routes}/${autoSummary.total_routes} tuyến · ${autoSummary.heartbeats_total ?? 'NO_DATA'} nhịp tim` : 'Đang nạp Worker Center', status: autoSummary?.overall_health === 'QUERY_ERROR' ? 'Lỗi truy vấn DB/Task' : (autoSummary?.workers_status === 'DEGRADED' || (autoSummary?.windows_tasks_error ?? 0) > 0) ? 'Cần kiểm tra Worker/Lịch' : 'Sẵn sàng', critical: autoSummary?.overall_health === 'QUERY_ERROR' || (autoSummary?.windows_tasks_error ?? 0) > 0 },
    { id: 'M11_REPORTS', code: 'BÁO CÁO', title: 'Xuất bản Báo cáo', metric: '7 chế độ báo cáo · 5 định dạng', detail: 'HTML (Sáng/Tối) · Markdown · CSV · JSON · PDF A4', status: 'Sẵn sàng xuất', critical: false },
  ];

  return (
    <SystemThreeBandPage
      testId="module-m01-executive"
      code="SYS-01"
      topModel="Hệ thống Điều hành"
      title="Tổng quan Điều hành"
      subtitle="Báo cáo điều hành 3 câu hỏi (DC-02), tách sạch công việc hiệu lực khỏi CANCELLED/SUPERSEDED và nhịp đập 8 phân khu."
      headerActions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('M11_REPORTS')}
            className="h-8 px-3 rounded-lg border border-[var(--rs-border)] bg-[var(--rs-surface)] hover:bg-[var(--rs-hover)] text-[12px] font-medium text-[var(--rs-text)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[var(--rs-accent)]" />
            <span>Xuất báo cáo</span>
          </button>
          <button
            type="button"
            onClick={() => void handleFullSync()}
            disabled={isRefreshing || syncingExtra}
            className="h-8 px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] hover:opacity-90 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing || syncingExtra ? 'animate-spin' : ''}`} />
            <span>Đồng bộ</span>
          </button>
        </div>
      }
      kpis={[
        {
          label: '1. Công việc Hiệu lực (T4)',
          value: workSplit.activeValid.toLocaleString('vi-VN'),
          tone: workSplit.needsRonCount > 0 || workSplit.blockedCount > 0 ? 'warning' : 'nominal',
          hint: `Loại ${workSplit.archivedExcluded} hủy/thay thế · ${workSplit.blockedCount} bị chặn · ${workSplit.openVerifierQueue} GP-07`,
          onClick: () => navigate('M03_WORK'),
        },
        {
          label: '2. Tài sản & Sổ gốc AIOS.db',
          value: assetSummary ? assetSummary.db_assets_total.toLocaleString('vi-VN') : '—',
          tone: misplacedAssets > 0 ? 'warning' : 'nominal',
          hint: assetSummary
            ? `${assetSummary.tools_total} công cụ · ${assetSummary.skills_ssot_disk} kỹ năng · ${misplacedAssets} cần dời`
            : 'Đang nạp sổ B09...',
          onClick: () => navigate('M09_ASSETS'),
        },
        {
          label: '3. Sức khỏe & Giám sát 5-Trụ',
          value: healthLabel,
          tone: infraIssues > 0 ? 'critical' : healthLabel === 'Ổn định' ? 'nominal' : 'neutral',
          hint: `${onlineServices}/${snapshot.services.length} cổng chạy · ${onlineSessionsCount} AI trực tuyến · ${a2a.dlq.length} lỗi A2A`,
          onClick: () => navigate('M16_SELF_HEALTH'),
        },
        {
          label: '4. Kiến trúc & Worker Center',
          value: `${matchedBlocks}/${snapshot.blocks.length} khối`,
          tone: driftedBlocks > 0 || autoSummary?.overall_health === 'QUERY_ERROR' ? 'critical' : 'nominal',
          hint: autoSummary
            ? `Worker ${wkRatio} · ${autoSummary.active_routes}/${autoSummary.total_routes} tuyến tự động`
            : `13 hợp đồng Gen-2 · ${snapshot.blocks.length} khối lõi`,
          onClick: () => navigate('M20_AUTOMATION_CONTROL'),
        },
      ]}
      radarChart={
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 h-[205px] w-full">
            <div className="text-[12px] font-semibold text-[var(--rs-text-secondary)] mb-2">
              Tín hiệu Hệ thống (Radar 3 giây)
            </div>
            <ResponsiveContainer width="100%" height={168}>
              <BarChart data={signalChart} margin={{ top: 16, right: 8, left: -18, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: 'var(--rs-text-muted)' }} />
                <YAxis tick={{ fontSize: 10.5, fill: 'var(--rs-text-muted)' }} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: 'var(--rs-hover)', radius: 6 }}
                  contentStyle={{
                    backgroundColor: 'var(--rs-surface)',
                    border: '1px solid var(--rs-border-strong)',
                    borderRadius: 8,
                    padding: '6px 10px',
                    fontSize: 11.5,
                    color: 'var(--rs-text)',
                  }}
                />
                <Bar dataKey="count" name="Số lượng" radius={[6, 6, 0, 0]}>
                  <LabelList
                    dataKey="count"
                    position="top"
                    style={{ fill: 'var(--rs-text-secondary)', fontSize: 10.5, fontWeight: 600 }}
                  />
                  {signalChart.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="lg:col-span-7 h-[205px] w-full flex flex-col justify-between rounded-lg border border-[var(--rs-border)] bg-[var(--rs-canvas)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[12px] font-semibold text-[var(--rs-text-secondary)]">
                Vòng đời Công việc Hiệu lực (7 chặng · loại trừ CANCELLED/SUPERSEDED)
              </div>
              <button
                type="button"
                onClick={() => navigate('CMD_WORK')}
                className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Mở Điều độ</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 my-auto">
              {workSplit.byStage.map((stage) => (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() => navigate('CMD_WORK')}
                  className="text-left rounded-md border border-[var(--rs-border)] bg-[var(--rs-surface)] hover:border-[var(--rs-border-strong)] px-2 py-2 transition-colors cursor-pointer"
                >
                  <div className="text-[10px] text-[var(--rs-text-muted)] truncate">{stage.name}</div>
                  <div className="text-[17px] font-bold font-mono-tech font-tabular mt-0.5" style={{ color: stage.color }}>
                    {stage.count}
                  </div>
                </button>
              ))}
            </div>
            <div className="text-[11px] text-[var(--rs-text-muted)] flex flex-wrap items-center justify-between gap-2">
              <span>
                Hiệu lực: {workSplit.activeValid.toLocaleString('vi-VN')} · Đã hủy/Thay thế: {workSplit.archivedExcluded.toLocaleString('vi-VN')}
              </span>
              <span>
                Quá hạn 24h: {workSplit.overdue24hCount} · Chờ GP-07: {workSplit.openVerifierQueue}
              </span>
            </div>
          </div>
        </div>
      }
      belowRadarContent={
        <ExecutiveThreeQuestionsPanel cards={threeQuestions} workSplit={workSplit} onNavigate={navigate} />
      }
      reviewTitle="Điểm nóng và Quyết định Ưu tiên (P0)"
      reviewCount={highlights.length}
      reviewEmptyText="Không có điểm nóng P0 hoặc lỗ hổng khẩn cấp — Hệ thống thông suốt."
      reviewContent={
        <div className="space-y-2">
          {highlights.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-[var(--rs-border)] bg-[var(--rs-canvas)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                  <span className="font-mono-tech text-[10.5px] font-bold text-red-500">{item.badge}</span>
                </div>
                <div className="text-[13px] font-semibold text-[var(--rs-text)] truncate">{item.title}</div>
                <div className="text-[12px] text-[var(--rs-text-secondary)] line-clamp-1">{item.summary}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={item.onInspect}
                  className="h-7 px-2.5 rounded-md border border-[var(--rs-border)] bg-[var(--rs-surface)] hover:bg-[var(--rs-hover)] text-[11.5px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Xem thẻ</span>
                </button>
                <button
                  type="button"
                  onClick={item.onJump}
                  className="h-7 px-2.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Mở trang</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      }
      detailTitle="Nhịp đập 8 Phân khu Điều hành Hệ thống (Lưới 4×2)"
      detailContent={
        <div data-testid="sys01-8-module-grid" className={`grid grid-cols-1 sm:grid-cols-2 ${isAssistantDocked ? 'lg:grid-cols-2' : 'lg:grid-cols-4'} gap-3 py-1`}>
          {pulseCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => navigate(card.id)}
              className="text-left rounded-lg border border-[var(--rs-border)] bg-[var(--rs-canvas)] hover:border-[var(--accent-primary)]/60 hover:bg-[var(--rs-hover)] p-3.5 transition-colors cursor-pointer group flex flex-col justify-between gap-2"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-[var(--rs-surface)] border border-[var(--rs-border)] font-mono-tech text-[10px] font-bold text-[var(--accent-kicker)]">
                    {card.code}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--rs-text-muted)] group-hover:text-[var(--accent-kicker)] transition-colors shrink-0" />
                </div>
                <div className="text-[13.5px] font-semibold text-[var(--rs-text)] leading-snug pt-0.5">
                  {card.title}
                </div>
                <div className="font-mono-tech text-[11.5px] text-[var(--rs-text)]/90">{card.metric}</div>
                <div className="text-[11px] text-[var(--rs-text-muted)] leading-snug">{card.detail}</div>
              </div>
              <div
                className={`pt-2 border-t border-[var(--rs-border)] text-[11px] font-semibold ${
                  card.critical ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {card.status}
              </div>
            </button>
          ))}
        </div>
      }
    />
  );
};

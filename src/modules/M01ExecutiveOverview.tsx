import React, { useMemo } from 'react';
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertCircle, ArrowRight, Eye, RefreshCw } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { useA2AProtocol } from '../state/A2AProtocolContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';
import type { ModuleId } from '../types/controlCenter';

export const M01ExecutiveOverview: React.FC = () => {
  const { snapshot, navigate, selectEntity, refreshSnapshot, isRefreshing } = useControlCenter();
  const { diagnosticReport } = useAiosAdapter();
  const { dataset: a2a } = useA2AProtocol();

  const p0Gaps = useMemo(() => snapshot.gaps.filter((g) => g.severity === 'P0'), [snapshot.gaps]);
  const p0Decisions = useMemo(
    () => snapshot.decisions.filter((d) => d.priority === 'P0'),
    [snapshot.decisions]
  );
  const onlineServices = useMemo(
    () => snapshot.services.filter((s) => s.semanticStatus === 'ONLINE').length,
    [snapshot.services]
  );
  const degradedServices = useMemo(
    () =>
      snapshot.services.filter(
        (s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404'
      ).length,
    [snapshot.services]
  );
  const driftedBlocks = useMemo(
    () => snapshot.blocks.filter((b) => b.comparison === 'DRIFT' || !b.boxContractPresent).length,
    [snapshot.blocks]
  );

  const signalChart = useMemo(
    () => [
      { name: 'Online', count: onlineServices, color: '#2d6a4f' },
      { name: 'Lỗi cổng', count: degradedServices, color: '#e76f51' },
      { name: 'Work P0', count: p0Decisions.length, color: '#e9c46a' },
      { name: 'Gap P0', count: p0Gaps.length, color: '#d62828' },
      { name: 'DLQ A2A', count: a2a.dlq.length, color: '#457b9d' },
    ],
    [onlineServices, degradedServices, p0Decisions.length, p0Gaps.length, a2a.dlq.length]
  );

  const workFunnelChart = useMemo(() => {
    const counts = {
      PENDING: 0,
      IN_PROCESS: 0,
      HOLD: 0,
      BLOCKED: 0,
      DONE: 0,
      VERIFIED: 0,
      ACCEPTED: 0,
      OTHER: 0,
    };
    for (const w of snapshot.works) {
      const raw = (w.rawState ?? w.state ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
      if (raw === 'PENDING' || raw === 'DEMAND' || raw === 'READY' || raw === 'BACKLOG') counts.PENDING += 1;
      else if (raw === 'IN_PROCESS' || raw === 'IN_PROGRESS' || raw === 'RUNNING') counts.IN_PROCESS += 1;
      else if (raw === 'HOLD' || raw === 'HOLD_PENDING' || raw === 'ON_HOLD') counts.HOLD += 1;
      else if (raw === 'BLOCKED' || raw === 'FAIL_CLOSED' || raw === 'REJECTED') counts.BLOCKED += 1;
      else if (raw === 'DONE' || raw === 'COMPLETED') counts.DONE += 1;
      else if (raw === 'VERIFIED' || raw === 'AUTO_VERIFIED') counts.VERIFIED += 1;
      else if (raw === 'ACCEPTED' || raw === 'RON_ACCEPTED' || raw === 'ACCEPTED_QUALIFIED' || raw === 'COMPLETED_ACCEPTED') counts.ACCEPTED += 1;
      else counts.OTHER += 1;
    }
    return [
      { name: 'Demand', count: counts.PENDING, color: '#8b5cf6' },
      { name: 'In Process', count: counts.IN_PROCESS, color: '#3b82f6' },
      { name: 'Hold', count: counts.HOLD, color: '#f59e0b' },
      { name: 'Blocked', count: counts.BLOCKED, color: '#ef4444' },
      { name: 'Done', count: counts.DONE, color: '#eab308' },
      { name: 'Verified', count: counts.VERIFIED, color: '#14b8a6' },
      { name: 'Accepted', count: counts.ACCEPTED, color: '#22c55e' },
    ];
  }, [snapshot.works]);

  const highlights = useMemo(
    () =>
      [
        ...p0Decisions.map((d) => ({
          id: `dec-${d.id}`,
          badge: 'MISSION · P0',
          title: d.mission,
          summary: d.problem,
          onInspect: () => selectEntity({ type: 'DECISION', id: d.id }, true),
          onJump: () => navigate('M03_WORK'),
        })),
        ...p0Gaps.map((g) => ({
          id: `gap-${g.id}`,
          badge: 'RADAR · P0',
          title: g.title,
          summary: g.summary,
          onInspect: () => selectEntity({ type: 'GAP', id: g.id }, true),
          onJump: () => navigate('M16_SELF_HEALTH'),
        })),
      ].slice(0, 5),
    [p0Decisions, p0Gaps, selectEntity, navigate]
  );

  const pulseCards: Array<{
    id: ModuleId;
    title: string;
    metric: string;
    status: string;
    critical: boolean;
  }> = [
    {
      id: 'M03_WORK',
      title: 'Tổng quan Công việc',
      metric: `${snapshot.counts.totalWorks ?? snapshot.works.length} việc · ${p0Decisions.length} P0`,
      status: p0Decisions.length > 0 ? 'Cần phê duyệt' : 'Thông suốt',
      critical: p0Decisions.length > 0,
    },
    {
      id: 'CMD_WORK',
      title: 'Điều độ Công việc',
      metric: `8 Trạm · 8 Góc nhìn`,
      status: 'Kanban · Gantt · KPI',
      critical: false,
    },
    {
      id: 'M09_ASSETS',
      title: 'Quản trị Tài sản',
      metric: `${snapshot.services.length} Dịch vụ · ${snapshot.workflows.length} Quy trình`,
      status: degradedServices > 0 ? `${degradedServices} dịch vụ lỗi` : 'Đầy đủ 6 nhóm',
      critical: degradedServices > 0,
    },
    {
      id: 'M16_SELF_HEALTH',
      title: 'Giám sát Hệ thống',
      metric: `${diagnosticReport.healthy_count} xanh · ${diagnosticReport.sick_count + a2a.dlq.length} lỗi`,
      status: diagnosticReport.sick_count + a2a.dlq.length > 0 ? 'Có cảnh báo' : 'Ổn định',
      critical: diagnosticReport.sick_count + a2a.dlq.length > 0,
    },
    {
      id: 'M14_AGENT_LIVE_TRACE',
      title: 'Nhật ký Thực thi',
      metric: `Luồng SSE Thời gian thực`,
      status: 'Đang phát trực tiếp',
      critical: false,
    },
    {
      id: 'M08_ARCHITECTURE',
      title: 'Kiến trúc Hệ thống',
      metric: `10 Khối lõi · 12 Hợp đồng`,
      status: driftedBlocks > 0 ? `${driftedBlocks} lệch chuẩn` : 'Chuẩn Gen-2',
      critical: driftedBlocks > 0,
    },
  ];

  return (
    <SystemThreeBandPage
      testId="module-m01-executive"
      code="SYS-01"
      topModel="Control System"
      title="Tổng quan Điều hành"
      subtitle="Toàn cảnh chỉ số, điểm nóng ưu tiên và tình trạng vận hành toàn hệ thống trong 3 giây."
      headerActions={
        <button
          type="button"
          onClick={() => void refreshSnapshot()}
          disabled={isRefreshing}
          className="h-8 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>Đồng bộ</span>
        </button>
      }
      kpis={[
        {
          label: 'Dịch vụ Online',
          value: `${onlineServices}/${snapshot.services.length}`,
          tone: degradedServices > 0 ? 'warning' : 'nominal',
          hint: degradedServices > 0 ? `${degradedServices} cổng bất thường` : 'Toàn bộ thông suốt',
          onClick: () => navigate('M16_SELF_HEALTH'),
        },
        {
          label: 'Điểm nóng P0',
          value: p0Gaps.length + p0Decisions.length,
          tone: p0Gaps.length + p0Decisions.length > 0 ? 'critical' : 'nominal',
          hint: `${p0Decisions.length} Work · ${p0Gaps.length} Gap`,
          onClick: () => navigate('M03_WORK'),
        },
        {
          label: 'Sức khỏe 5-Trụ',
          value: diagnosticReport.sick_count > 0 ? `${diagnosticReport.sick_count} lỗi` : 'KHỎE',
          tone: diagnosticReport.sick_count > 0 ? 'critical' : 'nominal',
          hint: `${diagnosticReport.healthy_count} kiểm định xanh`,
          onClick: () => navigate('M16_SELF_HEALTH'),
        },
        {
          label: 'Đội AI & Work',
          value: `${snapshot.sessions.length} AI`,
          hint: `${snapshot.counts.totalWorks ?? snapshot.works.length} tổng Work`,
          onClick: () => navigate('CMD_WORK'),
        },
      ]}
      radarChart={
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-[195px] w-full">
            <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
              Tín hiệu Hệ thống (3s Radar)
            </div>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={signalChart} margin={{ top: 16, right: 8, left: -18, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: 'var(--bg-hover)', radius: 6 }}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 8,
                    padding: '6px 10px',
                    fontSize: 11.5,
                    color: 'var(--text-primary)',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.18)',
                  }}
                  labelStyle={{ color: 'var(--text-secondary)', fontWeight: 600, fontSize: 11, marginBottom: 2 }}
                  itemStyle={{ color: 'var(--text-primary)', padding: 0, fontSize: 11.5 }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  <LabelList dataKey="count" position="top" style={{ fill: 'var(--text-secondary)', fontSize: 10.5, fontWeight: 600 }} />
                  {signalChart.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="h-[195px] w-full flex flex-col justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
                Tóm tắt Vòng đời Công việc (6 chặng chính)
              </div>
              <button
                type="button"
                onClick={() => navigate('M03_WORK')}
                className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Mở Tổng quan Công việc</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 my-auto">
              {workFunnelChart.slice(0, 6).map((stage) => (
                <div
                  key={stage.name}
                  className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5"
                >
                  <div className="text-[10px] text-[var(--text-muted)] truncate">{stage.name}</div>
                  <div className="text-[16px] font-bold font-mono-tech mt-0.5" style={{ color: stage.color }}>
                    {stage.count}
                  </div>
                </div>
              ))}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] flex items-center justify-between">
              <span>Tổng sổ AIOS.db: {snapshot.counts.totalWorks ?? snapshot.works.length} Work</span>
              <span>Đã nghiệm thu: {snapshot.counts.accepted ?? 0}</span>
            </div>
          </div>
        </div>
      }
      reviewTitle="Highlight & Điểm nóng P0 cần chú ý ngay"
      reviewCount={highlights.length}
      reviewContent={
        <div className="space-y-2">
          {highlights.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                  <span className="font-mono-tech text-[10.5px] font-bold text-[var(--data-coral)]">
                    {item.badge}
                  </span>
                </div>
                <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                  {item.title}
                </div>
                <div className="text-[12px] text-[var(--text-secondary)] line-clamp-1">
                  {item.summary}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={item.onInspect}
                  className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Thẻ</span>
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
      detailTitle="Nhịp đập 6 Phân khu Điều hành"
      detailContent={
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {pulseCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => navigate(card.id)}
              className="text-left rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] p-3.5 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                  {card.title}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-kicker)] transition-colors" />
              </div>
              <div className="mt-1.5 font-mono-tech text-[12px] text-[var(--text-secondary)]">
                {card.metric}
              </div>
              <div
                className={`mt-2 text-[11px] font-semibold ${
                  card.critical ? 'text-[var(--data-coral)]' : 'text-[var(--accent-kicker)]'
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

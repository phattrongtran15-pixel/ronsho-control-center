import React, { useMemo, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Eye, RefreshCw, RotateCcw, ShieldAlert } from 'lucide-react';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { useControlCenter } from '../state/ControlCenterContext';
import { useA2AProtocol } from '../state/A2AProtocolContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';
import { RadarBridgeTelemetry } from '../components/system/RadarBridgeTelemetry';
import { NativeCommandCenter5Tabs } from '../components/system/NativeCommandCenter5Tabs';

type RadarTab = 'PROBES' | 'FLEET_LOCKS' | 'A2A_INCIDENTS' | 'BRIDGE_TELEMETRY';

export const M16SelfHealthContract: React.FC = () => {
  const { diagnosticReport, config, connectionBadge, runFullSelfCheck, isProbing } = useAiosAdapter();
  const { snapshot, selectEntity, refreshSnapshot, isRefreshing } = useControlCenter();
  const { dataset: a2a, retryDlq } = useA2AProtocol();
  const [activeTab, setActiveTab] = useState<RadarTab>('PROBES');

  const probes = diagnosticReport.button_probes ?? [];
  const brokenProbes = useMemo(
    () => probes.filter((p) => p.health === 'SICK' || p.health === 'DEGRADED'),
    [probes]
  );

  const onlineServices = snapshot.services.filter((s) => s.semanticStatus === 'ONLINE').length;
  const degradedServices = useMemo(
    () =>
      snapshot.services.filter(
        (s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404'
      ),
    [snapshot.services]
  );
  const openIncidents = useMemo(
    () => snapshot.incidents.filter((i) => i.status !== 'MITIGATED'),
    [snapshot.incidents]
  );

  const sessions = snapshot.sessions;
  const onlineSessions = sessions.filter((s) => s.status === 'ONLINE').length;
  const degradedSessions = useMemo(
    () => sessions.filter((s) => s.status === 'DEGRADED' || !s.bindingVerified),
    [sessions]
  );

  const locks = snapshot.locks;
  const activeLocks = locks.filter((l) => l.status === 'ACTIVE').length;
  const conflictLocks = useMemo(
    () => locks.filter((l) => l.status === 'CONFLICT_REJECTED'),
    [locks]
  );

  const dlqItems = a2a.dlq;
  const infraIssueCount = openIncidents.length + degradedServices.length;

  const chartData = useMemo(
    () => [
      { name: '5-Trụ Xanh', count: diagnosticReport.healthy_count, color: '#2d6a4f' },
      { name: '5-Trụ Lỗi', count: brokenProbes.length, color: '#e76f51' },
      { name: 'Sự cố/Cổng', count: infraIssueCount, color: '#d62828' },
      { name: 'AI Online', count: onlineSessions, color: '#457b9d' },
      { name: 'Xung đột Khóa', count: conflictLocks.length, color: '#e9c46a' },
      { name: 'A2A DLQ', count: dlqItems.length, color: '#b5179e' },
    ],
    [
      diagnosticReport.healthy_count,
      brokenProbes.length,
      infraIssueCount,
      onlineSessions,
      conflictLocks.length,
      dlqItems.length,
    ]
  );

  const totalAlerts =
    brokenProbes.length +
    openIncidents.length +
    degradedServices.length +
    degradedSessions.length +
    conflictLocks.length +
    dlqItems.length;

  return (
    <SystemThreeBandPage
      testId="module-m16-self-health"
      code="SYS-04"
      topModel="System"
      title="Radar Center"
      subtitle="Giám sát tập trung 5-Trụ AIOS, sự cố cổng Runtime, đội AI, khóa file FCFS và hàng đợi lỗi A2A DLQ."
      headerActions={
        <>
          <button
            type="button"
            onClick={() => void refreshSnapshot()}
            disabled={isRefreshing}
            className="h-8 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Quét cổng</span>
          </button>
          <button
            type="button"
            onClick={() => void runFullSelfCheck()}
            disabled={isProbing}
            className="h-8 px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ShieldAlert className={`w-3.5 h-3.5 ${isProbing ? 'animate-pulse' : ''}`} />
            <span>Kiểm định 5-Trụ</span>
          </button>
        </>
      }
      kpis={[
        {
          label: 'Sức khỏe 5-Trụ',
          value: `${diagnosticReport.healthy_count}/${probes.length}`,
          tone:
            diagnosticReport.sick_count > 0
              ? 'critical'
              : diagnosticReport.degraded_count > 0
                ? 'warning'
                : 'nominal',
          hint: `${config.mode} · ${connectionBadge}`,
        },
        {
          label: 'Sự cố & Cổng lỗi',
          value: infraIssueCount,
          tone: infraIssueCount > 0 ? 'critical' : 'nominal',
          hint: `${onlineServices}/${snapshot.services.length} cổng online`,
        },
        {
          label: 'Đội AI & Khóa FCFS',
          value: `${onlineSessions} AI`,
          tone:
            conflictLocks.length > 0 || degradedSessions.length > 0 ? 'warning' : 'nominal',
          hint: `${activeLocks} khóa active · ${conflictLocks.length} xung đột`,
        },
        {
          label: 'Hàng đợi A2A DLQ',
          value: dlqItems.length,
          tone: dlqItems.length > 0 ? 'critical' : 'nominal',
          hint: `${a2a.agents.length} agents · ${a2a.tasks.length} tasks`,
        },
      ]}
      radarChart={
        <div className="h-[195px] w-full">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
            Radar Tín hiệu 3 giây — 5-Trụ · Hạ tầng · Đội AI · Khóa File · A2A DLQ
          </div>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={chartData} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: 'rgba(255, 255, 255, 0.025)', radius: 6 }}
                contentStyle={{
                  backgroundColor: 'rgba(12, 14, 18, 0.68)',
                  backdropFilter: 'blur(6px)',
                  border: '1px solid rgba(255, 255, 255, 0.10)',
                  borderRadius: 6,
                  padding: '5px 9px',
                  fontSize: 11.5,
                  color: '#f1f5f9',
                  boxShadow: 'none',
                }}
                labelStyle={{ color: '#cbd5e1', fontWeight: 600, fontSize: 11, marginBottom: 2 }}
                itemStyle={{ color: '#f8fafc', padding: 0, fontSize: 11.5 }}
              />
              <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      }
      reviewTitle="Điểm nóng Cảnh báo & Lỗi cần xử lý ngay"
      reviewCount={totalAlerts}
      reviewEmptyText="Toàn bộ 5-Trụ, cổng Runtime, đội AI, khóa FCFS và hàng đợi A2A đều xanh."
      reviewContent={
        <div className="space-y-2">
          {openIncidents.map((inc) => (
            <div
              key={inc.id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                  <span className="font-mono-tech text-[10.5px] font-bold text-[var(--data-coral)]">
                    INCIDENT · {inc.severity}
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {inc.title}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
                  {inc.rootCause}
                </div>
              </div>
              <button
                type="button"
                onClick={() => selectEntity({ type: 'INCIDENT', id: inc.id }, true)}
                className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Xem thẻ</span>
              </button>
            </div>
          ))}

          {degradedServices.map((svc) => (
            <div
              key={svc.id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="font-mono-tech text-[10.5px] font-bold text-amber-500">
                    PORT :{svc.port} · {svc.semanticStatus}
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {svc.name}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
                  {svc.notes || svc.localProbe}
                </div>
              </div>
              <button
                type="button"
                onClick={() => selectEntity({ type: 'SERVICE', id: svc.id }, true)}
                className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Xem thẻ</span>
              </button>
            </div>
          ))}

          {dlqItems.map((item) => (
            <div
              key={item.dlq_id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                  <span className="font-mono-tech text-[10.5px] font-bold text-[var(--data-coral)]">
                    A2A DLQ · {item.dlq_id}
                  </span>
                  <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                    {item.task_id}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
                  {item.reason}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void retryDlq(item.dlq_id)}
                className="h-7 px-2.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Thử lại</span>
              </button>
            </div>
          ))}

          {brokenProbes.map((p) => (
            <div
              key={p.action_id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                  <span className="font-mono-tech text-[10.5px] font-bold text-[var(--data-coral)]">
                    5-TRỤ · {p.health}
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {p.button_label}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
                  {p.detail_vi}
                </div>
              </div>
              <span className="font-mono-tech text-[11px] text-[var(--text-muted)] shrink-0">
                {p.latency_ms != null ? `${p.latency_ms}ms` : '—'}
              </span>
            </div>
          ))}

          {degradedSessions.map((s) => (
            <div
              key={s.id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="font-mono-tech text-[10.5px] font-bold text-amber-500">
                    AI SESSION · {s.status}
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {s.aiHome} · {s.actorId}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
                  Work: {s.workId ?? 'NONE'} · Checkpoint: {s.checkpoint}
                </div>
              </div>
              <button
                type="button"
                onClick={() => selectEntity({ type: 'SESSION', id: s.id }, true)}
                className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Xem thẻ</span>
              </button>
            </div>
          ))}

          {conflictLocks.map((l) => (
            <div
              key={l.id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                  <span className="font-mono-tech text-[10.5px] font-bold text-[var(--data-coral)]">
                    FCFS LOCK CONFLICT
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {l.actorId} → {l.scopePath}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
                  Owner: {l.workOwnerId} · Token: {l.fencingToken}
                </div>
              </div>
              <button
                type="button"
                onClick={() => selectEntity({ type: 'LOCK', id: l.id }, true)}
                className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Xem thẻ</span>
              </button>
            </div>
          ))}
        </div>
      }
      detailTitle="Sổ giám sát Radar Chi tiết"
      detailActions={
        <div role="tablist" aria-label="Sổ giám sát Radar Chi tiết" className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 text-[11.5px]">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'PROBES'}
            onClick={() => setActiveTab('PROBES')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'PROBES'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            5-Trụ ({probes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'FLEET_LOCKS'}
            onClick={() => setActiveTab('FLEET_LOCKS')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'FLEET_LOCKS'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            AI & Phiên · Khóa File ({sessions.length + locks.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'A2A_INCIDENTS'}
            onClick={() => setActiveTab('A2A_INCIDENTS')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'A2A_INCIDENTS'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            A2A & Sự cố ({a2a.agents.length + snapshot.incidents.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'BRIDGE_TELEMETRY'}
            onClick={() => setActiveTab('BRIDGE_TELEMETRY')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'BRIDGE_TELEMETRY'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            4-Hop · Gatus · OEE & GIF
          </button>
        </div>
      }
      detailContent={
        activeTab === 'BRIDGE_TELEMETRY' ? (
          <NativeCommandCenter5Tabs initialTab="health" standalonePage />
        ) : activeTab === 'FLEET_LOCKS' ? (
          <NativeCommandCenter5Tabs initialTab="sessions" standalonePage />
        ) : activeTab === 'PROBES' ? (
          <div className="h-[420px] overflow-auto pr-1">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                  <th className="py-2 pr-3">Hành động</th>
                  <th className="py-2 pr-3">Endpoint</th>
                  <th className="py-2 pr-3">Trạng thái</th>
                  <th className="py-2 pr-3">Độ trễ</th>
                  <th className="py-2">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {probes.map((p) => (
                  <tr key={p.action_id} className="hover:bg-[var(--bg-hover)] transition-colors">
                    <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">
                      {p.button_label}
                    </td>
                    <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--text-secondary)]">
                      {p.method} {p.endpoint}
                    </td>
                    <td className="py-2 pr-3 font-mono-tech text-[11px]">
                      <span
                        className={
                          p.health === 'HEALTHY'
                            ? 'text-[var(--accent-kicker)] font-semibold'
                            : 'text-[var(--data-coral)] font-semibold'
                        }
                      >
                        {p.health}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono-tech text-[11px]">
                      {p.latency_ms != null ? `${p.latency_ms}ms` : '—'}
                    </td>
                    <td className="py-2 text-[var(--text-secondary)] max-w-[300px] truncate">
                      {p.detail_vi}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeTab === 'FLEET_LOCKS' ? (
          <div className="h-[420px] overflow-auto pr-1 space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                  <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                    <th className="py-2 pr-3">AI Home</th>
                    <th className="py-2 pr-3">Actor</th>
                    <th className="py-2 pr-3">Trạng thái</th>
                    <th className="py-2 pr-3">Work đang bám</th>
                    <th className="py-2">Checkpoint</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {sessions.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => selectEntity({ type: 'SESSION', id: s.id }, true)}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                    >
                      <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">
                        {s.aiHome}
                      </td>
                      <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--text-secondary)]">
                        {s.actorId}
                      </td>
                      <td className="py-2 pr-3 font-mono-tech text-[11px]">
                        <span
                          className={
                            s.status === 'ONLINE'
                              ? 'text-[var(--accent-kicker)] font-semibold'
                              : s.status === 'DEGRADED'
                                ? 'text-[var(--data-coral)] font-semibold'
                                : 'text-[var(--text-muted)]'
                          }
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--text-secondary)]">
                        {s.workId ?? '—'}
                      </td>
                      <td className="py-2 text-[var(--text-secondary)] truncate max-w-[220px]">
                        {s.checkpoint}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {locks.length > 0 && (
              <div className="overflow-x-auto pt-2 border-t border-[var(--border-hairline)]">
                <div className="text-[11.5px] font-semibold text-[var(--text-secondary)] mb-1.5">
                  Khóa File FCFS ({locks.length})
                </div>
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                    <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                      <th className="py-2 pr-3">Actor</th>
                      <th className="py-2 pr-3">Phạm vi khóa</th>
                      <th className="py-2 pr-3">Trạng thái</th>
                      <th className="py-2">Token</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {locks.map((l) => (
                      <tr
                        key={l.id}
                        onClick={() => selectEntity({ type: 'LOCK', id: l.id }, true)}
                        className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                      >
                        <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--text-primary)]">
                          {l.actorId}
                        </td>
                        <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--text-secondary)] truncate max-w-[280px]">
                          {l.scopePath}
                        </td>
                        <td className="py-2 pr-3 font-mono-tech text-[11px]">
                          <span
                            className={
                              l.status === 'CONFLICT_REJECTED'
                                ? 'text-[var(--data-coral)] font-semibold'
                                : 'text-[var(--accent-kicker)] font-semibold'
                            }
                          >
                            {l.status}
                          </span>
                        </td>
                        <td className="py-2 font-mono-tech text-[11px] text-[var(--text-muted)]">
                          #{l.fencingToken}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="h-[420px] overflow-auto pr-1 space-y-4">
            <div className="overflow-x-auto">
              <div className="text-[11.5px] font-semibold text-[var(--text-secondary)] mb-1.5">
                Danh bạ A2A Agent Cards ({a2a.agents.length})
              </div>
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                  <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                    <th className="py-2 pr-3">Actor ID</th>
                    <th className="py-2 pr-3">Tên Agent</th>
                    <th className="py-2 pr-3">Vai trò</th>
                    <th className="py-2">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {a2a.agents.map((ag) => (
                    <tr key={ag.actor_id} className="hover:bg-[var(--bg-hover)] transition-colors">
                      <td className="py-2 pr-3 font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)]">
                        {ag.actor_id}
                      </td>
                      <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">
                        {ag.display_name}
                      </td>
                      <td className="py-2 pr-3 text-[var(--text-secondary)]">
                        {ag.roles.join(', ')}
                      </td>
                      <td className="py-2 font-mono-tech text-[11px]">
                        <span
                          className={
                            ag.enabled !== false
                              ? 'text-[var(--accent-kicker)] font-semibold'
                              : 'text-[var(--text-muted)]'
                          }
                        >
                          {ag.enabled !== false ? 'ENABLED' : 'PAUSED'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {snapshot.incidents.length > 0 && (
              <div className="overflow-x-auto pt-2 border-t border-[var(--border-hairline)]">
                <div className="text-[11.5px] font-semibold text-[var(--text-secondary)] mb-1.5">
                  Nhật ký Sự cố Hạ tầng ({snapshot.incidents.length})
                </div>
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                    <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                      <th className="py-2 pr-3">Mã</th>
                      <th className="py-2 pr-3">Sự cố</th>
                      <th className="py-2 pr-3">Mức độ</th>
                      <th className="py-2">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {snapshot.incidents.map((inc) => (
                      <tr
                        key={inc.id}
                        onClick={() => selectEntity({ type: 'INCIDENT', id: inc.id }, true)}
                        className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                      >
                        <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--text-muted)]">
                          {inc.id}
                        </td>
                        <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">
                          {inc.title}
                        </td>
                        <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--data-coral)] font-bold">
                          {inc.severity}
                        </td>
                        <td className="py-2 font-mono-tech text-[11px]">{inc.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      }
    />
  );
};

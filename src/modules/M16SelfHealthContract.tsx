import React, { useMemo, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { useControlCenter } from '../state/ControlCenterContext';
import { useA2AProtocol } from '../state/A2AProtocolContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';
import { RadarBridgeTelemetry } from '../components/system/RadarBridgeTelemetry';
import { RadarSessionsLocksPanel } from '../components/system/RadarSessionsLocksPanel';
import {
  SelfHealthA2aIncidentsPane,
  SelfHealthHotspotsList,
  SelfHealthProbesTable,
} from '../components/system/SelfHealthProbesTable';
import { CircuitProbePanel } from './CircuitProbePanel';

type RadarTab = 'PROBES' | 'CIRCUIT_PROBE' | 'FLEET_LOCKS' | 'A2A_INCIDENTS' | 'BRIDGE_TELEMETRY';

export const M16SelfHealthContract: React.FC = () => {
  const { diagnosticReport, config, connectionBadge, runFullSelfCheck, isProbing } = useAiosAdapter();
  const { snapshot, selectEntity, refreshSnapshot, isRefreshing } = useControlCenter();
  const { dataset: a2a, retryDlq } = useA2AProtocol();
  const [activeTab, setActiveTab] = useState<RadarTab>(() => {
    try {
      const v = sessionStorage.getItem('ronsho_radar_initial_tab');
      if (v) {
        sessionStorage.removeItem('ronsho_radar_initial_tab');
        if (['PROBES', 'CIRCUIT_PROBE', 'FLEET_LOCKS', 'A2A_INCIDENTS', 'BRIDGE_TELEMETRY'].includes(v)) return v as RadarTab;
      }
    } catch {
      /* ignore */
    }
    return 'PROBES';
  });

  const probes = diagnosticReport.button_probes ?? [];
  const realSampleCount = diagnosticReport.real_sample_count ?? 0;
  const mockSimulatedCount = diagnosticReport.mock_simulated_count ?? 0;
  const hasRealSamples = realSampleCount > 0;
  const brokenProbes = useMemo(() => probes.filter((p) => p.health === 'SICK' || p.health === 'DEGRADED'), [probes]);
  const onlineServices = snapshot.services.filter((s) => s.semanticStatus === 'ONLINE').length;
  const degradedServices = useMemo(
    () => snapshot.services.filter((s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404'),
    [snapshot.services]
  );
  const openIncidents = useMemo(() => snapshot.incidents.filter((i) => i.status !== 'MITIGATED'), [snapshot.incidents]);
  const sessions = snapshot.sessions;
  const onlineSessions = sessions.filter((s) => s.status === 'ONLINE').length;
  const degradedSessions = useMemo(() => sessions.filter((s) => s.status === 'DEGRADED' || !s.bindingVerified), [sessions]);
  const locks = snapshot.locks;
  const activeLocks = locks.filter((l) => l.status === 'ACTIVE').length;
  const conflictLocks = useMemo(() => locks.filter((l) => l.status === 'CONFLICT_REJECTED'), [locks]);
  const dlqItems = a2a.dlq;
  const infraIssueCount = openIncidents.length + degradedServices.length;

  const chartData = useMemo(
    () => [
      { name: '5-Trụ Thật', count: hasRealSamples ? diagnosticReport.healthy_count : 0, color: 'var(--status-ok)' },
      { name: 'Mô phỏng', count: mockSimulatedCount, color: 'var(--status-unknown)' },
      { name: '5-Trụ Lỗi', count: brokenProbes.length, color: 'var(--status-warn)' },
      { name: 'Sự cố/Cổng', count: infraIssueCount, color: 'var(--status-danger)' },
      { name: 'AI Online', count: onlineSessions, color: 'var(--data-cyan)' },
      { name: 'A2A DLQ', count: dlqItems.length, color: 'var(--accent-primary)' },
    ],
    [hasRealSamples, diagnosticReport.healthy_count, mockSimulatedCount, brokenProbes.length, infraIssueCount, onlineSessions, dlqItems.length]
  );

  const totalAlerts =
    brokenProbes.length + openIncidents.length + degradedServices.length + degradedSessions.length + conflictLocks.length + dlqItems.length;
  const pillarValueDisplay = hasRealSamples ? `${diagnosticReport.healthy_count}/${realSampleCount}` : 'NO_DATA · —';
  const pillarHintDisplay = hasRealSamples
    ? `${config.mode} · ${connectionBadge} (${mockSimulatedCount} mô phỏng tách riêng)`
    : `0 mẫu thật · ${mockSimulatedCount} MOCK_SIMULATED (không cộng gộp)`;

  return (
    <SystemThreeBandPage
      testId="module-m16-self-health"
      code="SYS-05"
      topModel="Control System"
      title="Giám sát Hệ thống"
      subtitle="Giám sát 5 trụ sức khỏe (tách biệt mẫu thật vs MOCK_SIMULATED, Kết nối / Quyền / Kết quả), cổng dịch vụ, khóa FCFS và A2A DLQ."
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
          label: 'Sức khỏe 5-Trụ (Mẫu thật)',
          value: pillarValueDisplay,
          tone: !hasRealSamples ? 'neutral' : diagnosticReport.sick_count > 0 ? 'critical' : diagnosticReport.degraded_count > 0 ? 'warning' : 'nominal',
          hint: pillarHintDisplay,
          active: activeTab === 'PROBES',
          onClick: () => setActiveTab('PROBES'),
        },
        {
          label: 'Sự cố & Cổng lỗi',
          value: infraIssueCount,
          tone: infraIssueCount > 0 ? 'critical' : 'nominal',
          hint: `${onlineServices}/${snapshot.services.length} cổng online`,
          active: activeTab === 'BRIDGE_TELEMETRY',
          onClick: () => setActiveTab('BRIDGE_TELEMETRY'),
        },
        {
          label: 'Đội AI & Khóa FCFS',
          value: `${onlineSessions} AI`,
          tone: conflictLocks.length > 0 || degradedSessions.length > 0 ? 'warning' : 'nominal',
          hint: `${activeLocks} khóa active · ${conflictLocks.length} xung đột`,
          active: activeTab === 'FLEET_LOCKS',
          onClick: () => setActiveTab('FLEET_LOCKS'),
        },
        {
          label: 'Hàng đợi A2A DLQ',
          value: dlqItems.length,
          tone: dlqItems.length > 0 ? 'critical' : 'nominal',
          hint: `${a2a.agents.length} agents · ${a2a.tasks.length} tasks`,
          active: activeTab === 'A2A_INCIDENTS',
          onClick: () => setActiveTab('A2A_INCIDENTS'),
        },
      ]}
      radarChart={
        <div className="h-[195px] w-full">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
            Radar Tín hiệu 3 giây — Tách riêng Mẫu thật vs Mô phỏng
          </div>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={chartData} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: 'var(--bg-hover)', radius: 6 }}
                contentStyle={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)', borderRadius: 8, fontSize: 11.5, color: 'var(--text-primary)' }}
              />
              <Bar
                dataKey="count"
                radius={[6, 6, 0, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  const name = String(entry?.name ?? '');
                  if (name.includes('5-Trụ') || name.includes('Mô phỏng')) setActiveTab('PROBES');
                  else if (name.includes('Sự cố')) setActiveTab('BRIDGE_TELEMETRY');
                  else if (name.includes('AI Online')) setActiveTab('FLEET_LOCKS');
                  else if (name.includes('DLQ')) setActiveTab('A2A_INCIDENTS');
                }}
              >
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
      reviewEmptyText="Toàn bộ 5-Trụ, cổng Runtime, đội AI, khóa FCFS và hàng đợi A2A đều ổn định."
      reviewContent={
        <SelfHealthHotspotsList
          openIncidents={openIncidents}
          degradedServices={degradedServices}
          dlqItems={dlqItems}
          brokenProbes={brokenProbes}
          degradedSessions={degradedSessions}
          conflictLocks={conflictLocks}
          onSelect={(sel) => selectEntity(sel, true)}
          onRetryDlq={(id) => void retryDlq(id)}
        />
      }
      detailTitle="Sổ giám sát Radar Chi tiết"
      detailActions={
        <div role="tablist" aria-label="Sổ giám sát Radar Chi tiết" className="inline-flex flex-wrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 text-[11.5px]">
          {([
            ['PROBES', `5-Trụ (${probes.length})`],
            ['FLEET_LOCKS', `AI & Khóa File (${sessions.length + locks.length})`],
            ['A2A_INCIDENTS', `A2A & Sự cố (${a2a.agents.length + snapshot.incidents.length})`],
            ['BRIDGE_TELEMETRY', '4-Hop · Gatus · OEE'],
            ['CIRCUIT_PROBE', 'Bơm xung Mạch sống'],
          ] as [RadarTab, string][]).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => setActiveTab(id)}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                activeTab === id ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      }
      detailContent={
        activeTab === 'CIRCUIT_PROBE' ? (
          <CircuitProbePanel />
        ) : activeTab === 'BRIDGE_TELEMETRY' ? (
          <RadarBridgeTelemetry />
        ) : activeTab === 'FLEET_LOCKS' ? (
          <RadarSessionsLocksPanel />
        ) : activeTab === 'PROBES' ? (
          <SelfHealthProbesTable report={diagnosticReport} probes={probes} />
        ) : (
          <SelfHealthA2aIncidentsPane
            agents={a2a.agents}
            incidents={snapshot.incidents}
            onInspectIncident={(id) => selectEntity({ type: 'INCIDENT', id }, true)}
          />
        )
      }
    />
  );
};

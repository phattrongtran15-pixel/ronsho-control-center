import React, { useMemo } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';

export const M16SelfHealthContract: React.FC = () => {
  const { diagnosticReport, config, connectionBadge, runFullSelfCheck, isProbing } = useAiosAdapter();

  const probes = diagnosticReport.button_probes ?? [];
  const brokenProbes = useMemo(
    () => probes.filter((p) => p.health === 'SICK' || p.health === 'DEGRADED'),
    [probes]
  );

  const chartData = useMemo(
    () => [
      { name: 'Healthy', count: diagnosticReport.healthy_count, color: '#2d6a4f' },
      { name: 'Degraded', count: diagnosticReport.degraded_count, color: '#e9c46a' },
      { name: 'Sick / Lỗi', count: diagnosticReport.sick_count, color: '#e76f51' },
      {
        name: 'TruthGuard PASS',
        count: diagnosticReport.truth_guard_checks.filter((c) => c.status === 'PASS').length,
        color: '#457b9d',
      },
    ],
    [diagnosticReport]
  );

  return (
    <SystemThreeBandPage
      testId="module-m16-self-health"
      code="SYS-M3"
      topModel="Mission Control"
      title="Sức khỏe & Hợp đồng AIOS"
      subtitle="Tự kiểm định 5-Trụ kết nối AIOS.db, phát hiện điểm gãy SLA trong 3 giây và đối soát hợp đồng API."
      headerActions={
        <button
          type="button"
          onClick={() => void runFullSelfCheck()}
          disabled={isProbing}
          className="h-8 px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isProbing ? 'animate-spin' : ''}`} />
          <span>Chạy kiểm định</span>
        </button>
      }
      kpis={[
        {
          label: 'Kiểm định Xanh',
          value: diagnosticReport.healthy_count,
          tone: 'nominal',
          hint: `Tổng ${probes.length} nút/hợp đồng`,
        },
        {
          label: 'Cảnh báo Degraded',
          value: diagnosticReport.degraded_count,
          tone: diagnosticReport.degraded_count > 0 ? 'warning' : 'nominal',
        },
        {
          label: 'Điểm gãy Sick',
          value: diagnosticReport.sick_count,
          tone: diagnosticReport.sick_count > 0 ? 'critical' : 'nominal',
        },
        {
          label: 'Kết nối AIOS.db',
          value: config.mode === 'LIVE' ? 'LIVE' : 'MOCK',
          tone: connectionBadge === 'LIVE_AIOS_DB' ? 'nominal' : 'warning',
          hint: connectionBadge,
        },
      ]}
      radarChart={
        <div className="h-[190px] w-full">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
            Biểu đồ Sức khỏe 5-Trụ & Hợp đồng UI-Backend
          </div>
          <ResponsiveContainer width="100%" height={155}>
            <BarChart data={chartData} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 8,
                  fontSize: 12,
                }}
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
      reviewTitle="Điểm lỗi & Cảnh báo cần khắc phục"
      reviewCount={brokenProbes.length}
      reviewContent={
        <div className="space-y-2">
          {brokenProbes.map((p) => (
            <div
              key={p.action_id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                  <span className="font-mono-tech text-[11px] font-bold text-[var(--data-coral)]">
                    {p.health}
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {p.button_label}
                  </span>
                </div>
                <div className="mt-1 text-[12px] text-[var(--text-secondary)]">{p.detail_vi}</div>
              </div>
              <span className="font-mono-tech text-[11px] text-[var(--text-muted)] shrink-0">
                {p.latency_ms != null ? `${p.latency_ms}ms` : '—'}
              </span>
            </div>
          ))}
        </div>
      }
      detailTitle={`Bảng Kiểm định Chi tiết (${probes.length})`}
      detailContent={
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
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
                  <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">{p.button_label}</td>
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
                  <td className="py-2 text-[var(--text-secondary)] max-w-[320px] truncate">
                    {p.detail_vi}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      }
    />
  );
};

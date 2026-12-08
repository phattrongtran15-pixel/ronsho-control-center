import React, { useMemo } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Eye, RefreshCw } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';

export const M06RuntimeOps: React.FC = () => {
  const { snapshot, selectEntity, refreshSnapshot, isRefreshing } = useControlCenter();

  const online = snapshot.services.filter((s) => s.semanticStatus === 'ONLINE').length;
  const degraded = snapshot.services.filter(
    (s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404'
  );
  const openIncidents = snapshot.incidents.filter((i) => i.status !== 'MITIGATED');
  const activeLocks = snapshot.locks.filter((l) => l.status === 'ACTIVE').length;

  const chartData = useMemo(
    () => [
      { name: 'Online', count: online, color: '#2d6a4f' },
      { name: 'Degraded / 404', count: degraded.length, color: '#e76f51' },
      { name: 'Sự cố mở', count: openIncidents.length, color: '#d62828' },
      { name: 'Khóa File Active', count: activeLocks, color: '#457b9d' },
      { name: 'Xung đột Log', count: snapshot.conflictLogs.length, color: '#e9c46a' },
    ],
    [online, degraded.length, openIncidents.length, activeLocks, snapshot.conflictLogs.length]
  );

  const reviewItems = useMemo(
    () => [
      ...openIncidents.map((inc) => ({
        id: inc.id,
        severity: inc.severity,
        title: inc.title,
        detail: inc.rootCause,
        onInspect: () => selectEntity({ type: 'INCIDENT', id: inc.id }, true),
      })),
      ...degraded.map((svc) => ({
        id: svc.id,
        severity: 'P1',
        title: `${svc.name} (:${svc.port}) — ${svc.semanticStatus}`,
        detail: svc.notes || svc.localProbe,
        onInspect: () => selectEntity({ type: 'SERVICE', id: svc.id }, true),
      })),
    ],
    [openIncidents, degraded, selectEntity]
  );

  return (
    <SystemThreeBandPage
      testId="module-m06-runtime-ops"
      code="SYS-M2"
      topModel="Mission Control"
      title="Hạ tầng & Runtime Ops"
      subtitle="Giám sát tức thì các cổng dịch vụ, sự cố hạ tầng cần xử lý và bảng khóa file an ninh."
      headerActions={
        <button
          type="button"
          onClick={() => void refreshSnapshot()}
          disabled={isRefreshing}
          className="h-8 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>Quét cổng</span>
        </button>
      }
      kpis={[
        {
          label: 'Cổng Online',
          value: `${online}/${snapshot.services.length}`,
          tone: degraded.length > 0 ? 'warning' : 'nominal',
        },
        {
          label: 'Dịch vụ bất thường',
          value: degraded.length,
          tone: degraded.length > 0 ? 'critical' : 'nominal',
        },
        {
          label: 'Sự cố đang mở',
          value: openIncidents.length,
          tone: openIncidents.length > 0 ? 'critical' : 'nominal',
        },
        {
          label: 'Khóa File Active',
          value: activeLocks,
          hint: `${snapshot.conflictLogs.length} xung đột ghi nhận`,
        },
      ]}
      radarChart={
        <div className="h-[190px] w-full">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
            Tình trạng Hạ tầng, Cổng & An ninh Runtime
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
      reviewTitle="Sự cố Hạ tầng & Dịch vụ cần xử lý"
      reviewCount={reviewItems.length}
      reviewContent={
        <div className="space-y-2">
          {reviewItems.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                  <span className="font-mono-tech text-[10.5px] font-bold text-[var(--data-coral)]">
                    {item.severity}
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {item.title}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
                  {item.detail}
                </div>
              </div>
              <button
                type="button"
                onClick={item.onInspect}
                className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Xem thẻ</span>
              </button>
            </div>
          ))}
        </div>
      }
      detailTitle={`Danh bạ Cổng Dịch vụ (${snapshot.services.length})`}
      detailContent={
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                <th className="py-2 pr-3">Tên dịch vụ</th>
                <th className="py-2 pr-3">Cổng</th>
                <th className="py-2 pr-3">HTTP</th>
                <th className="py-2 pr-3">Trạng thái</th>
                <th className="py-2">URL / Probe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {snapshot.services.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => selectEntity({ type: 'SERVICE', id: s.id }, true)}
                  className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">{s.name}</td>
                  <td className="py-2 pr-3 font-mono-tech text-[11.5px]">:{s.port}</td>
                  <td className="py-2 pr-3 font-mono-tech text-[11.5px]">{s.httpStatus ?? '—'}</td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px]">
                    <span
                      className={
                        s.semanticStatus === 'ONLINE'
                          ? 'text-[var(--accent-kicker)] font-semibold'
                          : 'text-[var(--data-coral)] font-semibold'
                      }
                    >
                      {s.semanticStatus}
                    </span>
                  </td>
                  <td className="py-2 font-mono-tech text-[11px] text-[var(--text-muted)] max-w-[260px] truncate">
                    {s.url}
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

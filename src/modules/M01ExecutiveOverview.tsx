import React, { useMemo } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertCircle, ArrowRight, Eye, RefreshCw } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';

export const M01ExecutiveOverview: React.FC = () => {
  const { snapshot, navigate, selectEntity, refreshSnapshot, isRefreshing } = useControlCenter();
  const { diagnosticReport } = useAiosAdapter();

  const p0Gaps = useMemo(() => snapshot.gaps.filter((g) => g.severity === 'P0'), [snapshot.gaps]);
  const onlineServices = useMemo(
    () => snapshot.services.filter((s) => s.semanticStatus === 'ONLINE').length,
    [snapshot.services]
  );
  const degradedServices = useMemo(
    () => snapshot.services.filter((s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404').length,
    [snapshot.services]
  );

  const chartData = useMemo(
    () => [
      { name: 'Dịch vụ Online', count: onlineServices, color: '#2d6a4f' },
      { name: 'Dịch vụ Lỗi', count: degradedServices, color: '#e76f51' },
      { name: 'Phán quyết mở', count: snapshot.decisions.length, color: '#e9c46a' },
      { name: 'Lỗ hổng P0', count: p0Gaps.length, color: '#d62828' },
      { name: 'Phiên AI', count: snapshot.sessions.length, color: '#457b9d' },
    ],
    [onlineServices, degradedServices, snapshot.decisions.length, p0Gaps.length, snapshot.sessions.length]
  );

  const hotItems = useMemo(
    () => [
      ...p0Gaps.map((g) => ({
        id: g.id,
        badge: 'P0 GAP',
        title: g.title,
        summary: g.summary,
        onInspect: () => selectEntity({ type: 'GAP', id: g.id }, true),
        onJump: () => navigate('M06_RUNTIME_OPS'),
      })),
      ...snapshot.decisions
        .filter((d) => d.priority === 'P0')
        .map((d) => ({
          id: d.id,
          badge: 'P0 DECISION',
          title: d.mission,
          summary: d.problem,
          onInspect: () => selectEntity({ type: 'DECISION', id: d.id }, true),
          onJump: () => navigate('M02_DECISIONS'),
        })),
    ],
    [p0Gaps, snapshot.decisions, selectEntity, navigate]
  );

  return (
    <SystemThreeBandPage
      testId="module-m01-executive"
      code="SYS-M1"
      topModel="Mission Control"
      title="Tổng quan Điều hành"
      subtitle="Nắm sức khỏe toàn hệ thống trong 3 giây, khoanh vùng điểm nóng P0 và chuyển nhanh sang khu vực xử lý."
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
          hint: degradedServices > 0 ? `${degradedServices} dịch vụ cần kiểm tra` : 'Mọi cổng bình thường',
        },
        {
          label: 'Điểm nóng P0',
          value: hotItems.length,
          tone: hotItems.length > 0 ? 'critical' : 'nominal',
          hint: `${p0Gaps.length} lỗ hổng · ${snapshot.decisions.filter((d) => d.priority === 'P0').length} phán quyết`,
        },
        {
          label: 'Sức khỏe 5-Trụ',
          value: diagnosticReport.sick_count > 0 ? `${diagnosticReport.sick_count} lỗi` : 'KHỎE',
          tone: diagnosticReport.sick_count > 0 ? 'critical' : 'nominal',
          hint: `${diagnosticReport.healthy_count} kiểm định xanh`,
        },
        {
          label: 'Phiên AI hoạt động',
          value: snapshot.sessions.length,
          hint: `${snapshot.counts.totalWorks ?? snapshot.works.length} tổng Work`,
        },
      ]}
      radarChart={
        <div className="h-[190px] w-full">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
            Bản đồ Tín hiệu Điều hành Toàn Hệ thống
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
      reviewTitle="Điểm nóng P0 cần anh Review ngay"
      reviewCount={hotItems.length}
      reviewContent={
        <div className="space-y-2">
          {hotItems.map((item) => (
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
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">{item.title}</div>
                <div className="text-[12px] text-[var(--text-secondary)] line-clamp-1">{item.summary}</div>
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
                  <span>Xử lý</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      }
      detailTitle="Tổng hợp Nhanh Dịch vụ & Core Blocks"
      detailContent={
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                <th className="py-2 pr-3">Dịch vụ</th>
                <th className="py-2 pr-3">Cổng</th>
                <th className="py-2 pr-3">Vai trò</th>
                <th className="py-2">Trạng thái</th>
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
                  <td className="py-2 pr-3 font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
                    :{s.port}
                  </td>
                  <td className="py-2 pr-3 text-[var(--text-secondary)] max-w-[300px] truncate">{s.role}</td>
                  <td className="py-2 font-mono-tech text-[11px]">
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      }
    />
  );
};

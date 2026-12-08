import React, { useMemo, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Eye, RefreshCw, Search } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';
import type { CanonicalWorkState } from '../types/controlCenter';

const STATE_COLORS: Record<CanonicalWorkState, string> = {
  HOLD_PENDING: '#e76f51',
  DONE: '#e9c46a',
  VERIFIED: '#2a9d8f',
  ACCEPTED: '#2d6a4f',
};

export const M03WorkControl: React.FC = () => {
  const { snapshot, selectEntity, refreshSnapshot, isRefreshing } = useControlCenter();
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState<'ALL' | CanonicalWorkState>('ALL');

  const works = snapshot.works;

  const stats = useMemo(() => {
    const counts: Record<CanonicalWorkState, number> = {
      HOLD_PENDING: 0,
      DONE: 0,
      VERIFIED: 0,
      ACCEPTED: 0,
    };
    let needsRon = 0;
    let p0Count = 0;
    for (const w of works) {
      counts[w.state] = (counts[w.state] ?? 0) + 1;
      if (w.needsRon) needsRon += 1;
      if (w.priority === 'P0') p0Count += 1;
    }
    return { counts, needsRon, p0Count };
  }, [works]);

  const chartData = useMemo(
    () => [
      { name: 'HOLD / PENDING', key: 'HOLD_PENDING' as const, count: stats.counts.HOLD_PENDING },
      { name: 'DONE', key: 'DONE' as const, count: stats.counts.DONE },
      { name: 'VERIFIED', key: 'VERIFIED' as const, count: stats.counts.VERIFIED },
      { name: 'ACCEPTED', key: 'ACCEPTED' as const, count: stats.counts.ACCEPTED },
    ],
    [stats.counts]
  );

  const reviewItems = useMemo(
    () => works.filter((w) => w.needsRon || w.priority === 'P0' || Boolean(w.blocker)).slice(0, 8),
    [works]
  );

  const filteredWorks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return works.filter((w) => {
      if (stateFilter !== 'ALL' && w.state !== stateFilter) return false;
      if (!q) return true;
      return (
        w.id.toLowerCase().includes(q) ||
        w.title.toLowerCase().includes(q) ||
        w.ownerActorId.toLowerCase().includes(q)
      );
    });
  }, [works, search, stateFilter]);

  return (
    <SystemThreeBandPage
      testId="module-m03-work-control"
      code="SYS-W1"
      topModel="Work Control"
      title="Tổng quan Work"
      subtitle="Theo dõi trạng thái công việc trong 3 giây, xử lý các điểm nghẽn P0 và tra cứu danh sách Work."
      headerActions={
        <button
          type="button"
          onClick={() => void refreshSnapshot()}
          disabled={isRefreshing}
          className="h-8 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      }
      kpis={[
        { label: 'Tổng Work', value: snapshot.counts.totalWorks ?? works.length, hint: 'Toàn hệ thống' },
        {
          label: 'Cần anh Ron',
          value: stats.needsRon,
          tone: stats.needsRon > 0 ? 'critical' : 'nominal',
          hint: `${stats.p0Count} ưu tiên P0`,
        },
        {
          label: 'Đang chờ / HOLD',
          value: stats.counts.HOLD_PENDING,
          tone: stats.counts.HOLD_PENDING > 0 ? 'warning' : 'nominal',
          hint: 'Cần gỡ tắc hoặc xác nhận',
        },
        {
          label: 'Đã Nghiệm thu',
          value: stats.counts.ACCEPTED,
          tone: 'nominal',
          hint: `${stats.counts.VERIFIED} đã Verified`,
        },
      ]}
      radarChart={
        <div className="h-[190px] w-full">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
            Phân bổ trạng thái Work (Nhấn vào cột để lọc nhanh)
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
              <Bar
                dataKey="count"
                radius={[6, 6, 0, 0]}
                onClick={(entry) => {
                  const k = entry?.key as CanonicalWorkState | undefined;
                  if (k) setStateFilter((prev) => (prev === k ? 'ALL' : k));
                }}
                className="cursor-pointer"
              >
                {chartData.map((entry) => (
                  <Cell key={entry.key} fill={STATE_COLORS[entry.key]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      }
      reviewTitle="Hàng đợi Work cần anh Review & Quyết định"
      reviewCount={reviewItems.length}
      reviewContent={
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {reviewItems.map((w) => (
            <div
              key={w.id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-start justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tech text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-[var(--data-coral)]/15 text-[var(--data-coral)]">
                    {w.priority}
                  </span>
                  <span className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
                    {w.id}
                  </span>
                </div>
                <div className="text-[13px] font-medium text-[var(--text-primary)] line-clamp-1">
                  {w.title}
                </div>
                {w.blocker && (
                  <div className="text-[11.5px] text-[var(--data-coral)] flex items-center gap-1 truncate">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span className="truncate">{w.blocker}</span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => selectEntity({ type: 'WORK', id: w.id }, true)}
                className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Xem thẻ</span>
              </button>
            </div>
          ))}
        </div>
      }
      detailTitle={`Danh sách Work (${filteredWorks.length})`}
      detailActions={
        <>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã hoặc tiêu đề..."
              className="h-8 pl-8 pr-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] w-48 focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value as 'ALL' | CanonicalWorkState)}
            className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px]"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="HOLD_PENDING">HOLD / PENDING</option>
            <option value="DONE">DONE</option>
            <option value="VERIFIED">VERIFIED</option>
            <option value="ACCEPTED">ACCEPTED</option>
          </select>
        </>
      }
      detailContent={
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                <th className="py-2 pr-3">Work ID</th>
                <th className="py-2 pr-3">Tiêu đề</th>
                <th className="py-2 pr-3">Trạng thái</th>
                <th className="py-2 pr-3">Ưu tiên</th>
                <th className="py-2">Phụ trách</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredWorks.slice(0, 40).map((w) => (
                <tr
                  key={w.id}
                  onClick={() => selectEntity({ type: 'WORK', id: w.id }, true)}
                  className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <td className="py-2 pr-3 font-mono-tech text-[11.5px] text-[var(--accent-kicker)] whitespace-nowrap">
                    {w.id}
                  </td>
                  <td className="py-2 pr-3 text-[var(--text-primary)] max-w-[340px] truncate">
                    {w.title}
                  </td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px] whitespace-nowrap">
                    {w.state}
                  </td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px] whitespace-nowrap">
                    {w.priority}
                  </td>
                  <td className="py-2 font-mono-tech text-[11.5px] text-[var(--text-secondary)] whitespace-nowrap">
                    {w.ownerActorId}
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

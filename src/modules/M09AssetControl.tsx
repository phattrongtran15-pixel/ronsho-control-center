import React, { useMemo, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Eye, Search } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';

export const M09AssetControl: React.FC = () => {
  const { snapshot, selectEntity } = useControlCenter();
  const [search, setSearch] = useState('');

  const assets = snapshot.assets;
  const blocks = snapshot.blocks;
  const workflows = snapshot.workflows;

  const driftedAssets = useMemo(
    () => assets.filter((a) => a.matchPrefix === false),
    [assets]
  );
  const driftedBlocks = useMemo(
    () => blocks.filter((b) => b.comparison === 'DRIFT' || !b.assetCardPresent),
    [blocks]
  );

  const chartData = useMemo(
    () => [
      { name: 'Hub Assets', count: assets.length, color: '#2d6a4f' },
      { name: 'Core Blocks', count: blocks.length, color: '#457b9d' },
      { name: 'Quy trình OW', count: workflows.length, color: '#2a9d8f' },
      { name: 'Dịch vụ', count: snapshot.services.length, color: '#e9c46a' },
      { name: 'Lệch SHA / Thiếu thẻ', count: driftedAssets.length + driftedBlocks.length, color: '#e76f51' },
    ],
    [assets.length, blocks.length, workflows.length, snapshot.services.length, driftedAssets.length, driftedBlocks.length]
  );

  const reviewItems = useMemo(
    () => [
      ...driftedAssets.map((a) => ({
        id: a.id,
        badge: 'HASH DRIFT',
        title: a.name,
        detail: `${a.path} · SHA-256 không khớp tiền tố`,
        onInspect: () => selectEntity({ type: 'ASSET', id: a.id }, true),
      })),
      ...driftedBlocks.map((b) => ({
        id: b.id,
        badge: b.comparison === 'DRIFT' ? 'BLOCK DRIFT' : 'NO ASSET CARD',
        title: `${b.id} · ${b.name}`,
        detail: b.facade,
        onInspect: () => selectEntity({ type: 'BLOCK', id: b.id }, true),
      })),
    ],
    [driftedAssets, driftedBlocks, selectEntity]
  );

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return assets;
    return assets.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.path.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }, [assets, search]);

  return (
    <SystemThreeBandPage
      testId="module-m09-asset-control"
      code="SYS-A1"
      topModel="Asset Control"
      title="Kho Tài sản & Năng lực"
      subtitle="Kiểm kê toàn bộ tài sản lõi, phát hiện lệch mã băm SHA-256 trong 3 giây và mở thẻ chi tiết."
      kpis={[
        { label: 'Tài sản Hub', value: assets.length, tone: 'nominal' },
        { label: 'Core Blocks', value: blocks.length, hint: 'Kiến trúc lõi B01–B10' },
        { label: 'Quy trình OW/SOP', value: workflows.length },
        {
          label: 'Cảnh báo lệch / thiếu thẻ',
          value: reviewItems.length,
          tone: reviewItems.length > 0 ? 'critical' : 'nominal',
        },
      ]}
      radarChart={
        <div className="h-[190px] w-full">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
            Phân bổ Tài sản Hệ thống & Cảnh báo Toàn vẹn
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
      reviewTitle="Tài sản lệch SHA-256 hoặc thiếu thẻ cần Review"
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
                    {item.badge}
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
      detailTitle={`Danh bạ Tài sản (${filteredAssets.length})`}
      detailActions={
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tài sản..."
            className="h-8 pl-8 pr-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] w-48 focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
      }
      detailContent={
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                <th className="py-2 pr-3">Tên tài sản</th>
                <th className="py-2 pr-3">Nhóm</th>
                <th className="py-2 pr-3">SHA-256</th>
                <th className="py-2">Đường dẫn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredAssets.map((a) => (
                <tr
                  key={a.id}
                  onClick={() => selectEntity({ type: 'ASSET', id: a.id }, true)}
                  className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">{a.name}</td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--text-secondary)]">
                    {a.category}
                  </td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--accent-kicker)]">
                    {a.fileSha256 ? a.fileSha256.slice(0, 12) : '—'}
                  </td>
                  <td className="py-2 font-mono-tech text-[11px] text-[var(--text-muted)] max-w-[300px] truncate">
                    {a.path}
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

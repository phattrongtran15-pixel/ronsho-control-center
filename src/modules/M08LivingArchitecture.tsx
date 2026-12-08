import React, { useMemo } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Eye } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';

export const M08LivingArchitecture: React.FC = () => {
  const { snapshot, selectEntity } = useControlCenter();
  const blocks = snapshot.blocks;

  const t1Count = blocks.filter((b) => b.layer === 'T1').length;
  const t2Count = blocks.filter((b) => b.layer === 'T2').length;
  const matchCount = blocks.filter((b) => b.comparison === 'MATCH_PREFIX').length;
  const issueBlocks = useMemo(
    () => blocks.filter((b) => b.comparison === 'DRIFT' || !b.boxContractPresent || !b.astParse),
    [blocks]
  );

  const chartData = useMemo(
    () =>
      blocks.map((b) => ({
        name: b.id,
        files: b.pythonFiles,
        color: b.comparison === 'DRIFT' ? '#e76f51' : b.layer === 'T1' ? '#2d6a4f' : '#457b9d',
      })),
    [blocks]
  );

  return (
    <SystemThreeBandPage
      testId="module-m08-architecture"
      code="SYS-K1"
      topModel="Kiến trúc Control"
      title="Kiến trúc 5-Trụ & 10 Core Blocks"
      subtitle="Toàn cảnh 10 khối lõi B01–B10, phát hiện lệch hợp đồng trong 3 giây và xem chi tiết phụ thuộc."
      kpis={[
        { label: 'Core Blocks', value: blocks.length, hint: `${t1Count} T1 · ${t2Count} T2` },
        {
          label: 'Khớp Hash',
          value: `${matchCount}/${blocks.length}`,
          tone: matchCount === blocks.length ? 'nominal' : 'warning',
        },
        {
          label: 'Lệch / Thiếu Hợp đồng',
          value: issueBlocks.length,
          tone: issueBlocks.length > 0 ? 'critical' : 'nominal',
        },
        {
          label: 'Git Head',
          value: snapshot.meta.gitHead ? snapshot.meta.gitHead.slice(0, 7) : '—',
          hint: snapshot.meta.version,
        },
      ]}
      radarChart={
        <div className="h-[190px] w-full">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
            Quy mô Tệp Mã nguồn trên 10 Core Blocks (Xanh: T1 · Lam: T2 · Đỏ: Drift)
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
              <Bar dataKey="files" radius={[6, 6, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      }
      reviewTitle="Khối Kiến trúc có Drift hoặc thiếu Hợp đồng"
      reviewCount={issueBlocks.length}
      reviewContent={
        <div className="space-y-2">
          {issueBlocks.map((b) => (
            <div
              key={b.id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                  <span className="font-mono-tech text-[11px] font-bold text-[var(--data-coral)]">
                    {b.id}
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {b.name}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
                  {b.facade} · {b.comparison}
                </div>
              </div>
              <button
                type="button"
                onClick={() => selectEntity({ type: 'BLOCK', id: b.id }, true)}
                className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Xem thẻ</span>
              </button>
            </div>
          ))}
        </div>
      }
      detailTitle={`Danh mục 10 Core Blocks (${blocks.length})`}
      detailContent={
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                <th className="py-2 pr-3">Block</th>
                <th className="py-2 pr-3">Tên khối</th>
                <th className="py-2 pr-3">Tầng</th>
                <th className="py-2 pr-3">Số tệp</th>
                <th className="py-2">Trạng thái Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {blocks.map((b) => (
                <tr
                  key={b.id}
                  onClick={() => selectEntity({ type: 'BLOCK', id: b.id }, true)}
                  className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <td className="py-2 pr-3 font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)]">
                    {b.id}
                  </td>
                  <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">{b.name}</td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px]">{b.layer}</td>
                  <td className="py-2 pr-3 font-mono-tech text-[11.5px]">{b.pythonFiles}</td>
                  <td className="py-2 font-mono-tech text-[11px]">
                    <span
                      className={
                        b.comparison === 'DRIFT'
                          ? 'text-[var(--data-coral)] font-semibold'
                          : 'text-[var(--accent-kicker)] font-semibold'
                      }
                    >
                      {b.comparison}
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

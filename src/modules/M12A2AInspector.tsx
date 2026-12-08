import React, { useMemo } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useA2AProtocol } from '../state/A2AProtocolContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';

export const M12A2AInspector: React.FC = () => {
  const { dataset, retryDlq } = useA2AProtocol();

  const agents = dataset.agents;
  const tasks = dataset.tasks;
  const dlqItems = dataset.dlq;
  const wireEvents = dataset.wireEvents;

  const completedTasks = tasks.filter(
    (t) => t.state === 'TASK_STATE_COMPLETED' || t.state === 'VERIFIED' || t.state === 'ACCEPTED'
  ).length;
  const failedTasks = tasks.filter((t) => t.state === 'TASK_STATE_CANCELED').length;

  const chartData = useMemo(
    () => [
      { name: 'Agent Cards', count: agents.length, color: '#2d6a4f' },
      { name: 'Tasks Hoàn tất', count: completedTasks, color: '#2a9d8f' },
      { name: 'Tasks Lỗi/Hủy', count: failedTasks, color: '#e76f51' },
      { name: 'DLQ Chờ xử lý', count: dlqItems.length, color: '#d62828' },
      { name: 'Wire Events', count: wireEvents.length, color: '#457b9d' },
    ],
    [agents.length, completedTasks, failedTasks, dlqItems.length, wireEvents.length]
  );

  return (
    <SystemThreeBandPage
      testId="module-m12-a2a-inspector"
      code="SYS-K2"
      topModel="Kiến trúc Control"
      title="Giao thức & Luồng A2A"
      subtitle="Giám sát thông suốt giao thức A2A, xử lý ngay hàng đợi lỗi DLQ và kiểm kê Agent Cards."
      kpis={[
        { label: 'Agent Cards', value: agents.length, tone: 'nominal' },
        { label: 'Tasks A2A', value: tasks.length, hint: `${completedTasks} hoàn tất` },
        {
          label: 'Hàng đợi DLQ',
          value: dlqItems.length,
          tone: dlqItems.length > 0 ? 'critical' : 'nominal',
        },
        { label: 'Wire Events', value: wireEvents.length },
      ]}
      radarChart={
        <div className="h-[190px] w-full">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
            Tình trạng Giao thức & Thông lượng A2A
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
      reviewTitle="Tác vụ DLQ Lỗi cần anh Can thiệp / Thử lại"
      reviewCount={dlqItems.length}
      reviewContent={
        <div className="space-y-2">
          {dlqItems.map((item) => (
            <div
              key={item.dlq_id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                  <span className="font-mono-tech text-[11px] font-bold text-[var(--data-coral)]">
                    {item.dlq_id}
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
        </div>
      }
      detailTitle={`Danh bạ Agent Cards (${agents.length})`}
      detailContent={
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                <th className="py-2 pr-3">Actor ID</th>
                <th className="py-2 pr-3">Tên Agent</th>
                <th className="py-2 pr-3">Họ Model</th>
                <th className="py-2 pr-3">Vai trò</th>
                <th className="py-2">Endpoint</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {agents.map((a) => (
                <tr key={a.actor_id} className="hover:bg-[var(--bg-hover)] transition-colors">
                  <td className="py-2 pr-3 font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)]">
                    {a.actor_id}
                  </td>
                  <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">{a.display_name}</td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px]">{a.model_family}</td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px]">{a.roles.join(', ')}</td>
                  <td className="py-2 font-mono-tech text-[11px] text-[var(--text-muted)] max-w-[260px] truncate">
                    {a.endpoint}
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

import React, { useMemo } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Eye } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';

export const M04AiFleet: React.FC = () => {
  const { snapshot, selectEntity } = useControlCenter();

  const sessions = snapshot.sessions;
  const locks = snapshot.locks;
  const onlineCount = sessions.filter((s) => s.status === 'ONLINE').length;
  const degradedSessions = sessions.filter((s) => s.status === 'DEGRADED' || !s.bindingVerified);
  const conflictLocks = locks.filter((l) => l.status === 'CONFLICT_REJECTED');

  const chartData = useMemo(
    () => [
      { name: 'AI Online', count: onlineCount, color: '#2d6a4f' },
      { name: 'AI Idle', count: sessions.filter((s) => s.status === 'IDLE').length, color: '#457b9d' },
      { name: 'Bất thường / Unverified', count: degradedSessions.length, color: '#e76f51' },
      { name: 'Khóa File Active', count: locks.filter((l) => l.status === 'ACTIVE').length, color: '#2a9d8f' },
      { name: 'Xung đột FCFS', count: conflictLocks.length, color: '#d62828' },
    ],
    [onlineCount, sessions, degradedSessions.length, locks, conflictLocks.length]
  );

  const reviewItems = useMemo(
    () => [
      ...degradedSessions.map((s) => ({
        id: s.id,
        badge: s.status === 'DEGRADED' ? 'DEGRADED' : 'UNVERIFIED',
        title: `${s.aiHome} · ${s.actorId}`,
        detail: `Work: ${s.workId ?? 'NONE'} · Checkpoint: ${s.checkpoint}`,
        onInspect: () => selectEntity({ type: 'SESSION', id: s.id }, true),
      })),
      ...conflictLocks.map((l) => ({
        id: l.id,
        badge: 'LOCK CONFLICT',
        title: `${l.actorId} → ${l.scopePath}`,
        detail: `Work Owner: ${l.workOwnerId} · Token: ${l.fencingToken}`,
        onInspect: () => selectEntity({ type: 'LOCK', id: l.id }, true),
      })),
    ],
    [degradedSessions, conflictLocks, selectEntity]
  );

  return (
    <SystemThreeBandPage
      testId="module-m04-ai-fleet"
      code="SYS-A2"
      topModel="Asset Control"
      title="Đội AI & Phiên hoạt động"
      subtitle="Quan sát năng lực đội AI, phát hiện phiên lỗi hoặc xung đột khóa file FCFS trong 3 giây."
      kpis={[
        { label: 'Tổng Phiên AI', value: sessions.length },
        {
          label: 'Đang Online',
          value: onlineCount,
          tone: onlineCount > 0 ? 'nominal' : 'warning',
        },
        {
          label: 'Phiên cần kiểm tra',
          value: degradedSessions.length,
          tone: degradedSessions.length > 0 ? 'critical' : 'nominal',
        },
        {
          label: 'Khóa File Active',
          value: locks.filter((l) => l.status === 'ACTIVE').length,
          hint: `${conflictLocks.length} xung đột`,
        },
      ]}
      radarChart={
        <div className="h-[190px] w-full">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
            Trạng thái Đội AI & Khóa Tài nguyên FCFS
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
      reviewTitle="Phiên AI lỗi & Xung đột Khóa cần Review"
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
      detailTitle={`Danh sách Phiên AI (${sessions.length})`}
      detailContent={
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                <th className="py-2 pr-3">AI Home</th>
                <th className="py-2 pr-3">Actor</th>
                <th className="py-2 pr-3">Nền tảng</th>
                <th className="py-2 pr-3">Trạng thái</th>
                <th className="py-2">Work ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {sessions.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => selectEntity({ type: 'SESSION', id: s.id }, true)}
                  className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">{s.aiHome}</td>
                  <td className="py-2 pr-3 font-mono-tech text-[11.5px] text-[var(--accent-kicker)]">
                    {s.actorId}
                  </td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px]">{s.platform}</td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px]">{s.status}</td>
                  <td className="py-2 font-mono-tech text-[11px] text-[var(--text-muted)]">
                    {s.workId ?? '—'}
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

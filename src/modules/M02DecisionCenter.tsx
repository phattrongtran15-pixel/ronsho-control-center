import React, { useMemo, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Check, Eye, ShieldAlert, X } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';

export const M02DecisionCenter: React.FC = () => {
  const { snapshot, selectEntity } = useControlCenter();
  const { adapter } = useAiosAdapter();
  const [resolvedIds, setResolvedIds] = useState<Record<string, 'ACCEPTED' | 'REJECTED'>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const decisions = snapshot.decisions;
  const verifications = snapshot.verifications;

  const p0Count = useMemo(
    () => decisions.filter((d) => d.priority === 'P0' && !resolvedIds[d.id]).length,
    [decisions, resolvedIds]
  );

  const chartData = useMemo(
    () => [
      { name: 'P0 Rủi ro', count: decisions.filter((d) => d.priority === 'P0').length, color: '#e76f51' },
      { name: 'P1 Cần duyệt', count: decisions.filter((d) => d.priority === 'P1').length, color: '#e9c46a' },
      { name: 'Chờ GP-07', count: verifications.filter((v) => v.verdict === 'QUEUE_PENDING').length, color: '#457b9d' },
      { name: 'Đã Verified', count: verifications.filter((v) => v.verdict === 'VERIFIED').length, color: '#2d6a4f' },
    ],
    [decisions, verifications]
  );

  const openDecisions = useMemo(
    () => decisions.filter((d) => !resolvedIds[d.id]),
    [decisions, resolvedIds]
  );

  const handleDecision = async (id: string, _workId: string, verdict: 'ACCEPTED' | 'REJECTED') => {
    setBusyId(id);
    try {
      await adapter.actDecisionVerdict({
        decision_id: id,
        verdict: verdict === 'ACCEPTED' ? 'APPROVE' : 'REJECT',
        sovereign_confirmed: true,
        note: `Sovereign decision via Work Control (${verdict})`,
      });
      setResolvedIds((prev) => ({ ...prev, [id]: verdict }));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SystemThreeBandPage
      testId="module-m02-decision-center"
      code="SYS-W2"
      topModel="Work Control"
      title="Phán quyết & Rủi ro"
      subtitle="Nhận diện ngay rủi ro P0/P1 trong 3 giây, duyệt/từ chối trực tiếp và đối soát kiểm định GP-07."
      kpis={[
        {
          label: 'Rủi ro P0 mở',
          value: p0Count,
          tone: p0Count > 0 ? 'critical' : 'nominal',
          hint: 'Cần anh Ron chốt ưu tiên',
        },
        {
          label: 'Hàng đợi Phán quyết',
          value: openDecisions.length,
          tone: openDecisions.length > 0 ? 'warning' : 'nominal',
          hint: `${Object.keys(resolvedIds).length} đã xử lý trong phiên`,
        },
        {
          label: 'Hàng đợi GP-07',
          value: verifications.filter((v) => v.verdict === 'QUEUE_PENDING').length,
          hint: 'Chờ kiểm định chéo khác họ',
        },
        {
          label: 'Đã Verified',
          value: verifications.filter((v) => v.verdict === 'VERIFIED').length,
          tone: 'nominal',
          hint: 'Đủ biên lai độc lập',
        },
      ]}
      radarChart={
        <div className="h-[190px] w-full">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
            Radar Phán quyết & Kiểm định Độc lập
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
      reviewTitle="Khu vực anh Ron Review & Ra quyết định"
      reviewCount={openDecisions.length}
      reviewContent={
        <div className="space-y-2.5">
          {openDecisions.map((d) => (
            <div
              key={d.id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                  <span className="font-mono-tech text-[11px] font-bold text-[var(--data-coral)]">
                    {d.priority}
                  </span>
                  <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">{d.workId}</span>
                </div>
                <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">{d.mission}</div>
                <div className="text-[12px] text-[var(--text-secondary)] line-clamp-2">{d.problem}</div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={busyId === d.id}
                  onClick={() => void handleDecision(d.id, d.workId, 'ACCEPTED')}
                  className="h-8 px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Duyệt</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === d.id}
                  onClick={() => void handleDecision(d.id, d.workId, 'REJECTED')}
                  className="h-8 px-3 rounded-lg border border-[var(--data-coral)]/50 text-[var(--data-coral)] hover:bg-[var(--data-coral)]/10 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Từ chối</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectEntity({ type: 'DECISION', id: d.id }, true)}
                  className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      }
      detailTitle={`Nhật ký Kiểm định GP-07 (${verifications.length})`}
      detailContent={
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                <th className="py-2 pr-3">Work ID</th>
                <th className="py-2 pr-3">Tiêu đề</th>
                <th className="py-2 pr-3">Builder → Verifier</th>
                <th className="py-2 pr-3">Kết quả</th>
                <th className="py-2">Nghiệm thu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {verifications.slice(0, 30).map((v) => (
                <tr
                  key={v.id}
                  onClick={() => selectEntity({ type: 'VERIFICATION', id: v.id }, true)}
                  className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <td className="py-2 pr-3 font-mono-tech text-[11.5px] text-[var(--accent-kicker)] whitespace-nowrap">
                    {v.workId}
                  </td>
                  <td className="py-2 pr-3 text-[var(--text-primary)] max-w-[300px] truncate">
                    {v.title}
                  </td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                    {v.builderActor} → {v.verifierActor}
                  </td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px] whitespace-nowrap">
                    {v.verdict}
                  </td>
                  <td className="py-2 font-mono-tech text-[11px] whitespace-nowrap">
                    {v.humanAcceptance}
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

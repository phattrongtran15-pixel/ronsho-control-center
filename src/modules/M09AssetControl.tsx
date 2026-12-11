import React, { useMemo, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Eye, Search } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';
import type { InspectorSelection } from '../types/controlCenter';

type AssetGroupKey = 'ALL' | 'RUNTIME' | 'SERVICE' | 'DAEMON' | 'WORKER' | 'SKILL' | 'FLOW';

interface UnifiedAssetRow {
  id: string;
  group: Exclude<AssetGroupKey, 'ALL'>;
  name: string;
  status: string;
  issue: boolean;
  meta: string;
  selection: InspectorSelection;
}

const GROUP_LABELS: Record<AssetGroupKey, string> = {
  ALL: 'Tất cả',
  RUNTIME: 'Runtime',
  SERVICE: 'Service',
  DAEMON: 'Daemon',
  WORKER: 'Worker',
  SKILL: 'Skill',
  FLOW: 'Flow',
};

const GROUP_COLORS: Record<Exclude<AssetGroupKey, 'ALL'>, string> = {
  RUNTIME: '#2d6a4f',
  SERVICE: '#457b9d',
  DAEMON: '#2a9d8f',
  WORKER: '#e9c46a',
  SKILL: '#6d597a',
  FLOW: '#3a86ff',
};

export const M09AssetControl: React.FC = () => {
  const { snapshot, selectEntity } = useControlCenter();
  const [groupFilter, setGroupFilter] = useState<AssetGroupKey>('ALL');
  const [search, setSearch] = useState('');

  const rows = useMemo<UnifiedAssetRow[]>(() => {
    const list: UnifiedAssetRow[] = [];

    for (const s of snapshot.services) {
      const isDaemon =
        s.role.toLowerCase().includes('daemon') ||
        s.role.toLowerCase().includes('watchdog') ||
        s.name.toLowerCase().includes('bridge') ||
        s.port === 8001;
      const isRuntime =
        s.role.toLowerCase().includes('runtime') || s.role.toLowerCase().includes('gateway');
      const group: Exclude<AssetGroupKey, 'ALL'> = isDaemon
        ? 'DAEMON'
        : isRuntime
          ? 'RUNTIME'
          : 'SERVICE';
      list.push({
        id: `svc-${s.id}`,
        group,
        name: `${s.name} (:${s.port})`,
        status: s.semanticStatus,
        issue: s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404',
        meta: s.role,
        selection: { type: 'SERVICE', id: s.id },
      });
    }

    for (const sess of snapshot.sessions) {
      list.push({
        id: `wrk-${sess.id}`,
        group: sess.platform === 'DAEMON' ? 'DAEMON' : 'WORKER',
        name: `${sess.actorId} · ${sess.aiHome}`,
        status: sess.status,
        issue: sess.status === 'DEGRADED' || !sess.bindingVerified,
        meta: `Platform: ${sess.platform} · Work: ${sess.workId ?? 'IDLE'}`,
        selection: { type: 'SESSION', id: sess.id },
      });
    }

    for (const asset of snapshot.assets) {
      const isSkill =
        asset.category === 'CONTROL_SOURCE' || asset.name.toLowerCase().includes('skill');
      list.push({
        id: `ast-${asset.id}`,
        group: isSkill ? 'SKILL' : 'RUNTIME',
        name: asset.name,
        status: asset.matchPrefix === false ? 'HASH_DRIFT' : 'VERIFIED',
        issue: asset.matchPrefix === false,
        meta: asset.path,
        selection: { type: 'ASSET', id: asset.id },
      });
    }

    for (const wf of snapshot.workflows) {
      list.push({
        id: `flw-${wf.workflowId}`,
        group: 'FLOW',
        name: `${wf.workflowId} · ${wf.name}`,
        status: wf.workflowState || wf.priority,
        issue: Boolean(wf.gap && wf.gap !== 'NONE' && wf.priority === 'P0'),
        meta: `${wf.macroCycle} · ${wf.responsibleRole}`,
        selection: { type: 'WORKFLOW', id: wf.workflowId },
      });
    }

    return list;
  }, [snapshot.services, snapshot.sessions, snapshot.assets, snapshot.workflows]);

  const countsByGroup = useMemo(() => {
    const map: Record<Exclude<AssetGroupKey, 'ALL'>, number> = {
      RUNTIME: 0,
      SERVICE: 0,
      DAEMON: 0,
      WORKER: 0,
      SKILL: 0,
      FLOW: 0,
    };
    for (const r of rows) map[r.group] += 1;
    return map;
  }, [rows]);

  const chartData = useMemo(
    () =>
      (['RUNTIME', 'SERVICE', 'DAEMON', 'WORKER', 'SKILL', 'FLOW'] as const).map((key) => ({
        key,
        name: GROUP_LABELS[key],
        count: countsByGroup[key],
        color: GROUP_COLORS[key],
      })),
    [countsByGroup]
  );

  const reviewItems = useMemo(() => rows.filter((r) => r.issue), [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (groupFilter !== 'ALL' && r.group !== groupFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.meta.toLowerCase().includes(q) ||
        r.group.toLowerCase().includes(q)
      );
    });
  }, [rows, groupFilter, search]);

  return (
    <SystemThreeBandPage
      testId="module-m09-asset-control"
      code="SYS-03"
      topModel="Control System"
      title="Asset Control"
      subtitle="Kiểm soát tập trung 6 nhóm tài sản vận hành: Runtime, Service, Daemon, Worker, Skill và Flow."
      kpis={[
        {
          label: 'Tổng Tài sản',
          value: rows.length,
          tone: 'nominal',
          hint: '6 nhóm vận hành lõi',
        },
        {
          label: 'Runtime · Service · Daemon',
          value: countsByGroup.RUNTIME + countsByGroup.SERVICE + countsByGroup.DAEMON,
          hint: `${countsByGroup.SERVICE} Service · ${countsByGroup.DAEMON} Daemon`,
        },
        {
          label: 'Worker · Skill · Flow',
          value: countsByGroup.WORKER + countsByGroup.SKILL + countsByGroup.FLOW,
          hint: `${snapshot.counts.skillCardsPhysical ?? 79} Skill · ${countsByGroup.FLOW} Flow`,
        },
        {
          label: 'Cảnh báo Lỗi / Drift',
          value: reviewItems.length,
          tone: reviewItems.length > 0 ? 'critical' : 'nominal',
          hint: 'Cần kiểm tra toàn vẹn',
        },
      ]}
      radarChart={
        <div className="h-[190px] w-full">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">
            Phân bổ 6 Nhóm Tài sản Vận hành (Nhấn cột để lọc)
          </div>
          <ResponsiveContainer width="100%" height={155}>
            <BarChart data={chartData} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: 'rgba(255, 255, 255, 0.025)', radius: 6 }}
                contentStyle={{
                  backgroundColor: 'rgba(12, 14, 18, 0.68)',
                  backdropFilter: 'blur(6px)',
                  border: '1px solid rgba(255, 255, 255, 0.10)',
                  borderRadius: 6,
                  padding: '5px 9px',
                  fontSize: 11.5,
                  color: '#f1f5f9',
                  boxShadow: 'none',
                }}
                labelStyle={{ color: '#cbd5e1', fontWeight: 600, fontSize: 11, marginBottom: 2 }}
                itemStyle={{ color: '#f8fafc', padding: 0, fontSize: 11.5 }}
              />
              <Bar
                dataKey="count"
                radius={[6, 6, 0, 0]}
                onClick={(entry) => {
                  const k = entry?.key as Exclude<AssetGroupKey, 'ALL'> | undefined;
                  if (k) setGroupFilter((prev) => (prev === k ? 'ALL' : k));
                }}
                className="cursor-pointer"
              >
                {chartData.map((entry) => (
                  <Cell key={entry.key} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      }
      reviewTitle="Tài sản Bất thường, Dừng hoặc Lệch SHA-256 cần Review"
      reviewCount={reviewItems.length}
      reviewContent={
        <div className="space-y-2">
          {reviewItems.slice(0, 8).map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                  <span className="font-mono-tech text-[10.5px] font-bold text-[var(--data-coral)]">
                    {item.group} · {item.status}
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {item.name}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
                  {item.meta}
                </div>
              </div>
              <button
                type="button"
                onClick={() => selectEntity(item.selection, true)}
                className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Xem thẻ</span>
              </button>
            </div>
          ))}
        </div>
      }
      detailTitle={`Danh bạ 6 Nhóm Tài sản (${filteredRows.length})`}
      detailActions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc theo nhóm tài sản"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value as AssetGroupKey)}
            className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] text-[var(--text-primary)] cursor-pointer focus:outline-none focus:border-[var(--accent-primary)]"
          >
            {(['ALL', 'RUNTIME', 'SERVICE', 'DAEMON', 'WORKER', 'SKILL', 'FLOW'] as const).map(
              (key) => (
                <option key={key} value={key}>
                  Nhóm: {GROUP_LABELS[key]} ({key === 'ALL' ? rows.length : countsByGroup[key]})
                </option>
              )
            )}
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tài sản..."
              className="h-7 pl-8 pr-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] w-44 focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
        </div>
      }
      detailContent={
        <div className="h-[420px] overflow-auto pr-1">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
              <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                <th className="py-2 pr-3">Nhóm</th>
                <th className="py-2 pr-3">Tên tài sản</th>
                <th className="py-2 pr-3">Trạng thái</th>
                <th className="py-2">Mô tả / Đường dẫn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredRows.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => selectEntity(r.selection, true)}
                  className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <td className="py-2 pr-3 font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)]">
                    {GROUP_LABELS[r.group]}
                  </td>
                  <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">{r.name}</td>
                  <td className="py-2 pr-3 font-mono-tech text-[11px]">
                    <span
                      className={
                        r.issue
                          ? 'text-[var(--data-coral)] font-semibold'
                          : 'text-[var(--accent-kicker)] font-semibold'
                      }
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="py-2 text-[12px] text-[var(--text-secondary)] max-w-[320px] truncate">
                    {r.meta}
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

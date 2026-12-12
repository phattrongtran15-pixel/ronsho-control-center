import React, { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ArrowRight, CheckCircle2, Eye, Search } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';
import {
  partitionAssetIssues,
  type AssetInventoryPayload,
} from '../data/systemArchitectureInventory';
import type { InspectorSelection } from '../types/controlCenter';

type AssetGroupKey = 'ALL' | 'RUNTIME' | 'SERVICE' | 'DAEMON' | 'WORKER' | 'SKILL' | 'FLOW';
type AssetDetailTab = 'OPERATIONAL' | 'REGISTRY' | 'SKILLS';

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
  const { snapshot, selectEntity, navigate } = useControlCenter();
  const { config } = useAiosAdapter();
  const [groupFilter, setGroupFilter] = useState<AssetGroupKey>('ALL');
  const [detailTab, setDetailTab] = useState<AssetDetailTab>('OPERATIONAL');
  const [search, setSearch] = useState('');
  const [inventory, setInventory] = useState<AssetInventoryPayload | null>(null);

  useEffect(() => {
    let active = true;
    if (config.mode === 'MOCK') {
      setInventory(null);
      return;
    }
    fetch('/api/system/asset-inventory')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AssetInventoryPayload | null) => {
        if (active && data?.ok) {
          setInventory(data);
        }
      })
      .catch(() => {
        // Graceful fallback to snapshot when local Express endpoint is unavailable
      });
    return () => {
      active = false;
    };
  }, [config.mode]);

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

  // F21 Deduplication: keep only Hash Drift & Flow P0 Gaps in SYS-03; Service/AI alerts live in SYS-04 Radar Center
  const { assetIntegrityIssues, delegatedToRadarCount } = useMemo(
    () => partitionAssetIssues(rows),
    [rows]
  );

  const registryCards = inventory?.cards ?? [];
  const invalidRegistryCards = useMemo(
    () => registryCards.filter((c) => !c.valid),
    [registryCards]
  );
  const physicalSkills = inventory?.skills ?? [];
  const totalReviewIssues = assetIntegrityIssues.length + invalidRegistryCards.length;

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

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return registryCards;
    return registryCards.filter(
      (c) =>
        c.asset_id.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.card_path.toLowerCase().includes(q)
    );
  }, [registryCards, search]);

  const filteredSkills = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return physicalSkills;
    return physicalSkills.filter(
      (s) => s.name.toLowerCase().includes(q) || s.path.toLowerCase().includes(q)
    );
  }, [physicalSkills, search]);

  const skillsDisplayCount =
    inventory?.skills_ssot_check?.ssot_count ??
    (physicalSkills.length > 0 ? physicalSkills.length : snapshot.counts.skillCardsPhysical ?? countsByGroup.SKILL);

  return (
    <SystemThreeBandPage
      testId="module-m09-asset-control"
      code="SYS-04"
      topModel="Control System"
      title="Quản trị Tài sản"
      subtitle="Kho tài sản hệ thống chuẩn duy nhất: 6 nhóm vận hành, danh bạ Registry SHA-256 và danh mục Kỹ năng."
      kpis={[
        {
          label: 'Tài sản Vận hành',
          value: rows.length,
          tone: 'nominal',
          hint: `${countsByGroup.SERVICE} Dịch vụ · ${countsByGroup.DAEMON} Daemon · ${countsByGroup.FLOW} Quy trình`,
          active: detailTab === 'OPERATIONAL',
          onClick: () => {
            setGroupFilter('ALL');
            setDetailTab('OPERATIONAL');
          },
        },
        {
          label: 'Kỹ năng hệ thống',
          value: skillsDisplayCount,
          tone: 'nominal',
          hint: inventory?.skills_ssot_check?.ok
            ? 'Đã đồng bộ đúng nguồn chuẩn'
            : `${countsByGroup.SKILL} kiểm soát trực tiếp`,
          active: detailTab === 'SKILLS',
          onClick: () => setDetailTab('SKILLS'),
        },
        {
          label: 'Danh bạ Registry',
          value: inventory ? `${inventory.valid_cards}/${inventory.total_cards}` : `${snapshot.assets.length}`,
          tone: inventory && inventory.invalid_cards > 0 ? 'warning' : 'nominal',
          hint: inventory
            ? `${inventory.invalid_cards} thẻ thiếu trường chuẩn`
            : 'Chế độ snapshot nội bộ',
          active: detailTab === 'REGISTRY',
          onClick: () => setDetailTab('REGISTRY'),
        },
        {
          label: 'Toàn vẹn Tài sản',
          value: totalReviewIssues,
          tone: totalReviewIssues > 0 ? 'critical' : 'nominal',
          hint:
            delegatedToRadarCount > 0
              ? `Lệch mã/Schema (${delegatedToRadarCount} hạ tầng ở SYS-05)`
              : 'Kiểm soát Hash · Quy trình · Schema',
          onClick: () =>
            delegatedToRadarCount > 0 && totalReviewIssues === 0
              ? navigate('M16_SELF_HEALTH')
              : setDetailTab('REGISTRY'),
        },
      ]}
      radarChart={
        <div className="h-[190px] w-full">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
              Phân bổ 6 Nhóm Tài sản Vận hành (Nhấn cột để lọc)
            </div>
            {delegatedToRadarCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('M16_SELF_HEALTH')}
                className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{delegatedToRadarCount} cảnh báo hạ tầng tại SYS-05 Giám sát</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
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
                  if (k) {
                    setDetailTab('OPERATIONAL');
                    setGroupFilter((prev) => (prev === k ? 'ALL' : k));
                  }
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
      reviewTitle="Toàn vẹn Tài sản: Hash Drift, Flow P0 Gap & Schema Registry"
      reviewCount={totalReviewIssues}
      reviewEmptyText="Không có Hash Drift, Flow P0 Gap hay lỗi Schema Registry. Cảnh báo Service/AI được theo dõi tập trung tại SYS-04 Radar Center."
      reviewContent={
        <div className="space-y-2">
          {assetIntegrityIssues.slice(0, 6).map((item) => (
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
          {invalidRegistryCards.slice(0, 5).map((card) => (
            <div
              key={`reg-${card.asset_id}-${card.slug}`}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="font-mono-tech text-[10.5px] font-bold text-amber-400">
                    REGISTRY · SCHEMA_ERR
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {card.asset_id} · {card.name}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
                  {card.errors.join(' · ') || card.card_path}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailTab('REGISTRY')}
                className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Mở Registry</span>
              </button>
            </div>
          ))}
        </div>
      }
      detailTitle={
        detailTab === 'OPERATIONAL'
          ? `Danh bạ 6 Nhóm Tài sản (${filteredRows.length})`
          : detailTab === 'REGISTRY'
            ? `Master Asset Registry (${filteredCards.length})`
            : `Kho Skills SSOT (${filteredSkills.length})`
      }
      detailActions={
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Chế độ xem tài sản"
            className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 text-[11.5px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === 'OPERATIONAL'}
              onClick={() => setDetailTab('OPERATIONAL')}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                detailTab === 'OPERATIONAL'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              6 Nhóm ({rows.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === 'REGISTRY'}
              onClick={() => setDetailTab('REGISTRY')}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                detailTab === 'REGISTRY'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Registry ({registryCards.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === 'SKILLS'}
              onClick={() => setDetailTab('SKILLS')}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                detailTab === 'SKILLS'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Skills ({physicalSkills.length})
            </button>
          </div>
          {detailTab === 'OPERATIONAL' && (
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
          )}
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
        detailTab === 'OPERATIONAL' ? (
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
        ) : detailTab === 'REGISTRY' ? (
          <div className="h-[420px] overflow-auto pr-1">
            {filteredCards.length === 0 ? (
              <div className="py-12 text-center text-[12.5px] text-[var(--text-muted)]">
                {config.mode === 'MOCK'
                  ? 'Master Asset Registry chỉ tải dữ liệu trực tiếp ở chế độ LIVE.'
                  : 'Không tìm thấy thẻ tài sản phù hợp.'}
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                  <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                    <th className="py-2 pr-3">Mã Asset</th>
                    <th className="py-2 pr-3">Tên / Slug</th>
                    <th className="py-2 pr-3">Kiểm định</th>
                    <th className="py-2">Đường dẫn / Lỗi Schema</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredCards.map((c) => (
                    <tr key={`${c.asset_id}-${c.slug}`} className="hover:bg-[var(--bg-hover)] transition-colors">
                      <td className="py-2 pr-3 font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)] whitespace-nowrap">
                        {c.asset_id}
                      </td>
                      <td className="py-2 pr-3">
                        <div className="font-medium text-[var(--text-primary)]">{c.name}</div>
                        <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">{c.slug}</div>
                      </td>
                      <td className="py-2 pr-3 font-mono-tech text-[11px] whitespace-nowrap">
                        {c.valid ? (
                          <span className="inline-flex items-center gap-1 text-[var(--accent-kicker)] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            VALID
                          </span>
                        ) : (
                          <span className="text-amber-400 font-semibold">SCHEMA_ERR</span>
                        )}
                      </td>
                      <td className="py-2 text-[11.5px] text-[var(--text-secondary)] max-w-[340px] truncate">
                        {c.errors.length > 0 ? c.errors.join(' · ') : c.card_path}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="h-[420px] overflow-auto pr-1">
            {filteredSkills.length === 0 ? (
              <div className="py-12 text-center text-[12.5px] text-[var(--text-muted)]">
                {config.mode === 'MOCK'
                  ? 'Kho Skills SSOT vật lý chỉ tải dữ liệu trực tiếp ở chế độ LIVE.'
                  : 'Không tìm thấy Skill phù hợp.'}
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                  <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                    <th className="py-2 pr-3">Tên Skill</th>
                    <th className="py-2 pr-3">SKILL.md</th>
                    <th className="py-2">Đường dẫn SSOT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredSkills.map((sk) => (
                    <tr key={sk.name} className="hover:bg-[var(--bg-hover)] transition-colors">
                      <td className="py-2 pr-3 font-mono-tech text-[11.5px] font-semibold text-[var(--text-primary)]">
                        {sk.name}
                      </td>
                      <td className="py-2 pr-3 font-mono-tech text-[11px]">
                        <span
                          className={
                            sk.hasSkillMd
                              ? 'text-[var(--accent-kicker)] font-semibold'
                              : 'text-[var(--data-coral)] font-semibold'
                          }
                        >
                          {sk.hasSkillMd ? 'OK' : 'MISSING'}
                        </span>
                      </td>
                      <td className="py-2 font-mono-tech text-[11px] text-[var(--text-muted)]">
                        {sk.path}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )
      }
    />
  );
};

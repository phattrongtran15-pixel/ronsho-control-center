import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Download,
  FileCheck2,
  GitCommitHorizontal,
  Layers,
  Send,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  auditBackendClusters,
  BACKEND_CLUSTERS,
  BUTTON_API_CONTRACTS,
  PILLAR_ORDER,
  type BackendClusterSpec,
  type BackendPillarKey,
  type ContractBindingStatus,
  type WorkspaceDomainId,
} from '../../data/backendArchitectureSpec';
import { useI18n } from '../../i18n/I18nContext';
import { StatusIndicator } from '../ui/Primitives';

const DOMAIN_META: Record<WorkspaceDomainId, { labelVi: string; labelEn: string; short: string }> = {
  REPORTS: { labelVi: 'Báo cáo & Kiểm soát', labelEn: 'Reports & Control', short: 'RPT' },
  AI_WORKSPACE: { labelVi: 'AI Workspace', labelEn: 'AI Workspace', short: 'AI' },
  PROJECTS: { labelVi: 'Project Management', labelEn: 'Project Management', short: 'PRJ' },
};

const PILLAR_SHORT_LABELS: Record<BackendPillarKey, string> = {
  INPUT: 'IN',
  RULE_PROCESS: 'RULE',
  DATABASE: 'DB',
  PRE_JOURNAL: 'WAL',
  OUTPUT: 'OUT',
};

const PILLAR_ICONS: Record<BackendPillarKey, React.ReactNode> = {
  INPUT: <Terminal className="w-3.5 h-3.5" />,
  RULE_PROCESS: <ShieldCheck className="w-3.5 h-3.5" />,
  DATABASE: <Database className="w-3.5 h-3.5" />,
  PRE_JOURNAL: <GitCommitHorizontal className="w-3.5 h-3.5" />,
  OUTPUT: <Send className="w-3.5 h-3.5" />,
};

export const BackendFivePillarStudio: React.FC = () => {
  const { locale, bi } = useI18n();
  const audit = useMemo(() => auditBackendClusters(), []);

  const [domainFilter, setDomainFilter] = useState<'ALL' | WorkspaceDomainId>('ALL');
  const [selectedClusterId, setSelectedClusterId] = useState<string>(BACKEND_CLUSTERS[0].id);
  const [filterTableByCluster, setFilterTableByCluster] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | ContractBindingStatus>('ALL');

  const visibleClusters = useMemo(() => {
    if (domainFilter === 'ALL') return BACKEND_CLUSTERS;
    return BACKEND_CLUSTERS.filter((c) => c.domainId === domainFilter);
  }, [domainFilter]);

  const activeCluster: BackendClusterSpec = useMemo(() => {
    const found = visibleClusters.find((c) => c.id === selectedClusterId);
    return found ?? visibleClusters[0] ?? BACKEND_CLUSTERS[0];
  }, [visibleClusters, selectedClusterId]);

  const filteredContracts = useMemo(() => {
    return BUTTON_API_CONTRACTS.filter((contract) => {
      if (domainFilter !== 'ALL' && contract.domainId !== domainFilter) return false;
      if (filterTableByCluster && contract.clusterId !== activeCluster.id) return false;
      if (statusFilter !== 'ALL' && contract.status !== statusFilter) return false;
      return true;
    });
  }, [domainFilter, filterTableByCluster, activeCluster.id, statusFilter]);

  const handleExportContractCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Contract ID',
      'Domain',
      'Screen',
      'Button UI',
      'Cluster',
      'Method',
      'Endpoint',
      '1. Input Schema',
      '2. Rule Gate',
      '3. Database Target',
      '4. Pre-Journal / Boot Key',
      '5. Output Contract',
      'Status',
    ];
    const rows = filteredContracts.map((c) => [
      c.id,
      c.domainId,
      `${c.screenCode} ${c.screenNameVi}`,
      c.buttonLabelVi,
      c.clusterId,
      c.method,
      c.endpoint,
      c.inputSchema,
      c.ruleGate,
      c.dbTarget,
      c.preJournalKey,
      c.outputContract,
      c.status,
    ]);
    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ronsho-backend-5pillar-button-contracts.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderBindingStatus = (status: ContractBindingStatus) => {
    if (status === 'BOUND_VERIFIED') {
      return <StatusIndicator label={bi('Đã đấu nối chuẩn', 'BOUND VERIFIED')} level="nominal" />;
    }
    if (status === 'FALLBACK_DEMO_READY') {
      return <StatusIndicator label={bi('Sẵn sàng Live/Demo', 'LIVE/DEMO READY')} level="accent" />;
    }
    return <StatusIndicator label={bi('Chờ Allocator thực', 'PENDING ALLOCATOR')} level="warning" />;
  };

  return (
    <div data-testid="backend-5pillar-studio" className="p-4 sm:p-5 space-y-5">
      {/* TOP AUDIT VERIFICATION BANNER */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-[var(--text-muted)]">
            <span>{bi('Cụm Backend đủ 5 Trụ', '5-Pillar Complete Clusters')}</span>
            <CheckCircle2 className="w-4 h-4 text-[var(--data-emerald)]" />
          </div>
          <div className="text-[22px] font-bold text-[var(--text-primary)] tabular-nums leading-tight">
            {audit.fivePillarCompleteCount} / {audit.totalClusters}
          </div>
          <div className="text-[11.5px] text-[var(--text-secondary)]">
            {bi('Input · Rule · DB · Pre-Journal · Output', 'Input · Rule · DB · Pre-Journal · Output')}
          </div>
        </div>

        <div className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-[var(--text-muted)]">
            <span>{bi('Xung đột ghi chéo DB', 'Cross-Cluster DB Collisions')}</span>
            {audit.sharedTableCollisions.length === 0 ? (
              <ShieldCheck className="w-4 h-4 text-[var(--data-emerald)]" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-[var(--data-coral)]" />
            )}
          </div>
          <div
            className={`text-[22px] font-bold tabular-nums leading-tight ${
              audit.sharedTableCollisions.length === 0 ? 'text-[var(--data-emerald)]' : 'text-[var(--data-coral)]'
            }`}
          >
            {audit.sharedTableCollisions.length}
          </div>
          <div className="text-[11.5px] text-[var(--text-secondary)]">
            {bi(
              `${audit.isolatedCount}/${audit.totalClusters} cụm cô lập sạch bảng ghi`,
              `${audit.isolatedCount}/${audit.totalClusters} clusters cleanly isolated`
            )}
          </div>
        </div>

        <div className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-[var(--text-muted)]">
            <span>{bi('Hợp đồng Nút bấm → API', 'Button-to-API Contracts')}</span>
            <FileCheck2 className="w-4 h-4 text-[var(--accent-primary)]" />
          </div>
          <div className="text-[22px] font-bold text-[var(--text-primary)] tabular-nums leading-tight">
            {audit.totalButtonContracts}
          </div>
          <div className="text-[11.5px] text-[var(--text-secondary)] tabular-nums">
            {audit.boundVerifiedCount} {bi('chuẩn', 'bound')} · {audit.fallbackReadyCount} Live/Demo · {audit.pendingAllocatorCount} {bi('chờ', 'pending')}
          </div>
        </div>

        <div className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-[var(--text-muted)]">
            <span>{bi('Khởi động & Phục hồi Trạng thái', 'Pre-Journal & State Boot')}</span>
            <Layers className="w-4 h-4 text-[var(--data-cyan)]" />
          </div>
          <div className="text-[22px] font-bold text-[var(--text-primary)] tabular-nums leading-tight">
            6 WAL
          </div>
          <div className="text-[11.5px] text-[var(--text-secondary)]">
            {bi('Mỗi cụm giữ tệp Pre-Journal & boot key riêng', 'Dedicated .wal & boot key per cluster')}
          </div>
        </div>
      </div>

      {/* SECTION 1: VISUAL MODULAR CLUSTER BLUEPRINT */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h3 className="text-[14px] font-bold text-[var(--text-primary)]">
              {bi(
                '1. Sơ đồ Phân khối Backend Độc lập (Nhấn cụm để soi 5 trụ bên dưới)',
                '1. Modular Backend Cluster Blueprint (Select a cluster to inspect all 5 pillars)'
              )}
            </h3>
            <p className="text-[12px] text-[var(--text-muted)]">
              {bi(
                'Mỗi khối tách rạch ròi 5 trụ độc lập: Input → Rule Process → Database → Pre-Journal/Boot → Output, không đụng bảng ghi chéo.',
                'Each cluster independently encapsulates 5 pillars: Input → Rule Process → Database → Pre-Journal/Boot → Output with zero shared write tables.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {(
              [
                { id: 'ALL', label: bi(`Tất cả (${BACKEND_CLUSTERS.length})`, `All (${BACKEND_CLUSTERS.length})`) },
                { id: 'REPORTS', label: bi('Báo cáo & Kiểm soát', 'Reports & Control') },
                { id: 'AI_WORKSPACE', label: 'AI Workspace' },
                { id: 'PROJECTS', label: 'Project Mgmt' },
              ] as const
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDomainFilter(d.id)}
                className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium border whitespace-nowrap cursor-pointer transition-colors ${
                  domainFilter === d.id
                    ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {/* Cluster Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {visibleClusters.map((cluster) => {
            const isSelected = cluster.id === activeCluster.id;
            const clusterContractsCount = BUTTON_API_CONTRACTS.filter((c) => c.clusterId === cluster.id).length;
            const domMeta = DOMAIN_META[cluster.domainId];
            return (
              <button
                key={cluster.id}
                type="button"
                data-testid={`cluster-card-${cluster.id}`}
                onClick={() => setSelectedClusterId(cluster.id)}
                className={`p-3.5 rounded-[var(--ui-radius-sm)] text-left border transition-colors cursor-pointer flex flex-col justify-between gap-2.5 ${
                  isSelected
                    ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-mono-tech text-[11.5px]">
                      <span className="font-bold text-[var(--accent-kicker)]">{cluster.id}</span>
                      <span className="text-[var(--text-muted)]">· {domMeta.short} · {cluster.servicePort}</span>
                    </div>
                    <StatusIndicator
                      label={cluster.isolationStatus === 'ISOLATED' ? bi('Độc lập', 'ISOLATED') : bi('Cảnh báo Drift', 'DRIFT')}
                      level={cluster.isolationStatus === 'ISOLATED' ? 'nominal' : 'warning'}
                    />
                  </div>
                  <div className="text-[13.5px] font-bold text-[var(--text-primary)] leading-snug">
                    {locale === 'en' ? cluster.nameEn : cluster.nameVi}
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                    {locale === 'en' ? cluster.descriptionEn : cluster.descriptionVi}
                  </p>
                </div>

                {/* 5-Pillar Mini Status Bar */}
                <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                  <div className="grid grid-cols-5 gap-1">
                    {PILLAR_ORDER.map((pk) => {
                      const pillar = cluster.pillars[pk];
                      const toneClass =
                        pillar.health === 'ISOLATED_OK'
                          ? 'bg-[var(--data-emerald)]/12 text-[var(--data-emerald)] border-[var(--data-emerald)]/30'
                          : pillar.health === 'DEGRADED'
                            ? 'bg-[var(--data-coral)]/15 text-[var(--data-coral)] border-[var(--data-coral)]/40'
                            : 'bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] border-[var(--accent-primary)]/40';
                      return (
                        <span
                          key={pk}
                          className={`text-center font-mono-tech text-[10px] font-bold py-0.5 rounded-[var(--ui-radius-xs)] border ${toneClass}`}
                        >
                          {PILLAR_SHORT_LABELS[pk]}
                        </span>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-[11.5px] text-[var(--text-muted)] font-mono-tech">
                    <span>{cluster.ownedTables.length} DB tables</span>
                    <span>{clusterContractsCount} {bi('nút API', 'API btns')}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: 5-PILLAR PIPELINE INSPECTION FOR SELECTED CLUSTER */}
      <div
        data-testid="selected-cluster-pipeline"
        className="p-4 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-strong)] space-y-3.5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pb-3 border-b border-[var(--border-hairline)]">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center flex-wrap gap-2 font-mono-tech text-[11.5px]">
              <span className="px-2 py-0.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-bold">
                {activeCluster.id} · {activeCluster.code}
              </span>
              <span className="text-[var(--text-secondary)]">
                {locale === 'en'
                  ? DOMAIN_META[activeCluster.domainId].labelEn
                  : DOMAIN_META[activeCluster.domainId].labelVi}
              </span>
              <span className="text-[var(--text-muted)]">· {activeCluster.servicePort}</span>
            </div>
            <h4 className="text-[15px] font-bold text-[var(--text-primary)]">
              {locale === 'en' ? activeCluster.nameEn : activeCluster.nameVi}
            </h4>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-mono-tech">
            <span className="px-2.5 py-1 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
              WAL: <strong className="text-[var(--text-primary)]">{activeCluster.preJournalFile}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
              BOOT: <strong className="text-[var(--accent-kicker)]">{activeCluster.bootStateKey}</strong>
            </span>
          </div>
        </div>

        {/* 5 Connected Pillar Stage Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-2.5">
          {PILLAR_ORDER.map((pillarKey, idx) => {
            const pillar = activeCluster.pillars[pillarKey];
            const healthLevel =
              pillar.health === 'ISOLATED_OK'
                ? 'nominal'
                : pillar.health === 'DEGRADED'
                  ? 'critical'
                  : 'warning';
            return (
              <div
                key={pillarKey}
                className="relative p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
                      <span className="text-[var(--accent-primary)]">{PILLAR_ICONS[pillarKey]}</span>
                      <span>{locale === 'en' ? pillar.titleEn : pillar.titleVi}</span>
                    </span>
                    {idx < PILLAR_ORDER.length - 1 && (
                      <ArrowRight
                        className="hidden lg:block w-3.5 h-3.5 text-[var(--text-muted)] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="font-mono-tech text-[11px] text-[var(--accent-kicker)] truncate" title={pillar.ownerModule}>
                    {pillar.ownerModule}
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                    {locale === 'en' ? pillar.contractSummaryEn : pillar.contractSummaryVi}
                  </p>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
                  <div className="flex flex-col gap-1">
                    {pillar.artifacts.map((art) => (
                      <code
                        key={art}
                        className="px-1.5 py-0.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[10.5px] text-[var(--text-primary)] break-all"
                      >
                        {art}
                      </code>
                    ))}
                  </div>
                  <div className="pt-0.5">
                    <StatusIndicator label={pillar.health} level={healthLevel} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Owned Tables Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[12px]">
          <span className="font-semibold text-[var(--text-muted)]">
            {bi('Bảng DB sở hữu độc quyền:', 'Exclusive owned DB tables:')}
          </span>
          {activeCluster.ownedTables.map((tbl) => (
            <span
              key={tbl}
              className="px-2 py-0.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--data-emerald)]"
            >
              aios.db::{tbl}
            </span>
          ))}
        </div>
      </div>

      {/* SECTION 3: BUTTON-TO-API CONTRACT AUDITOR TABLE */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div>
            <h3 className="text-[14px] font-bold text-[var(--text-primary)]">
              {bi(
                `2. Bảng Kiểm định Hợp đồng API đến từng Nút bấm (${filteredContracts.length}/${BUTTON_API_CONTRACTS.length})`,
                `2. Button-to-API Contract Auditor (${filteredContracts.length}/${BUTTON_API_CONTRACTS.length})`
              )}
            </h3>
            <p className="text-[12px] text-[var(--text-muted)]">
              {bi(
                'Đối chiếu từng nút thao tác UI → đúng cụm Backend → Endpoint → chuỗi xử lý 5 trụ → trạng thái đấu nối thực tế.',
                'Audits every UI action button → owning Backend cluster → Endpoint → 5-pillar trace → live binding status.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setFilterTableByCluster((v) => !v)}
              className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium border whitespace-nowrap cursor-pointer ${
                filterTableByCluster
                  ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] border-[var(--accent-primary)] font-semibold'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
              }`}
            >
              {filterTableByCluster
                ? bi(`Chỉ cụm ${activeCluster.id}`, `${activeCluster.id} only`)
                : bi(`Lọc theo ${activeCluster.id}`, `Filter ${activeCluster.id}`)}
            </button>

            {(
              [
                { id: 'ALL', label: bi('Mọi trạng thái', 'All status') },
                { id: 'BOUND_VERIFIED', label: bi('Đã đấu nối', 'Bound') },
                { id: 'FALLBACK_DEMO_READY', label: 'Live/Demo' },
                { id: 'PENDING_REAL_ALLOCATOR', label: bi('Chờ Allocator', 'Pending') },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium border whitespace-nowrap cursor-pointer ${
                  statusFilter === st.id
                    ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                }`}
              >
                {st.label}
              </button>
            ))}

            <button
              type="button"
              onClick={handleExportContractCsv}
              className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{bi('Xuất Hợp đồng CSV', 'Export CSV')}</span>
            </button>
          </div>
        </div>

        {/* Mobile Card View (< md) — zero horizontal overflow */}
        <div className="md:hidden space-y-2.5">
          {filteredContracts.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                    <strong className="text-[var(--text-primary)]">{c.screenCode}</strong> · {c.screenNameVi}
                  </div>
                  <div className="text-[14px] font-semibold text-[var(--text-primary)] mt-0.5">
                    {locale === 'en' ? c.buttonLabelEn : c.buttonLabelVi}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedClusterId(c.clusterId)}
                  className="shrink-0 px-2.5 py-1 rounded-lg font-mono-tech text-[11px] font-bold border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent-kicker)]"
                >
                  {c.clusterId}
                </button>
              </div>
              <div className="font-mono-tech text-[11.5px] text-[var(--text-secondary)] break-all">
                <strong className="text-[var(--accent-kicker)] mr-1">{c.method}</strong>
                {c.endpoint}
              </div>
            </div>
          ))}
        </div>

        <div className="hidden md:block overflow-x-auto border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)]">
          <table className="w-full text-left border-collapse text-[12.5px] min-w-[920px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11.5px] font-semibold text-[var(--text-muted)]">
                <th className="py-2.5 px-3">{bi('Màn hình & Nút bấm UI', 'Screen & UI Button')}</th>
                <th className="py-2.5 px-3">{bi('Cụm', 'Cluster')}</th>
                <th className="py-2.5 px-3">{bi('API Endpoint & Input', 'API Endpoint & Input')}</th>
                <th className="py-2.5 px-3">{bi('Luật · DB · Pre-Journal · Output', 'Rule · DB · Pre-Journal · Output')}</th>
                <th className="py-2.5 px-3 text-right">{bi('Đấu nối', 'Binding')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredContracts.map((c) => {
                const isSelectedCluster = c.clusterId === activeCluster.id;
                const methodTone =
                  c.method === 'POST'
                    ? 'text-[var(--accent-kicker)]'
                    : c.method === 'SSE'
                      ? 'text-[var(--data-cyan)]'
                      : 'text-[var(--data-emerald)]';
                return (
                  <tr
                    key={c.id}
                    className={`transition-colors ${
                      isSelectedCluster ? 'bg-[var(--bg-elevated)]/45 hover:bg-[var(--bg-hover)]' : 'hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <td className="py-2.5 px-3 align-top max-w-[230px]">
                      <div className="flex items-center gap-1.5 font-mono-tech text-[11px] text-[var(--text-muted)]">
                        <span className="font-bold text-[var(--text-primary)]">{c.screenCode}</span>
                        <span>· {c.screenNameVi}</span>
                      </div>
                      <div className="text-[13px] font-semibold text-[var(--text-primary)] mt-0.5 leading-snug">
                        {locale === 'en' ? c.buttonLabelEn : c.buttonLabelVi}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 align-top whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedClusterId(c.clusterId)}
                        className={`px-2 py-0.5 rounded-[var(--ui-radius-xs)] font-mono-tech text-[11.5px] font-bold border cursor-pointer ${
                          isSelectedCluster
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-canvas)] text-[var(--accent-kicker)] border-[var(--border-hairline)] hover:border-[var(--accent-primary)]'
                        }`}
                      >
                        {c.clusterId}
                      </button>
                    </td>

                    <td className="py-2.5 px-3 align-top max-w-[270px] space-y-1">
                      <div className="font-mono-tech text-[11.5px] text-[var(--text-primary)] break-all">
                        <span className={`font-bold ${methodTone}`}>{c.method}</span> {c.endpoint.replace(/^(GET|POST|SSE)\s+/, '')}
                      </div>
                      <div className="font-mono-tech text-[11px] text-[var(--text-muted)] break-all">
                        IN: {c.inputSchema}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 align-top max-w-[320px] space-y-0.5 text-[11.5px]">
                      <div className="text-[var(--text-primary)]">
                        <span className="font-mono-tech text-[10.5px] font-bold text-[var(--text-muted)] mr-1">RULE:</span>
                        {c.ruleGate}
                      </div>
                      <div className="font-mono-tech text-[11px] text-[var(--data-emerald)]">
                        <span className="text-[var(--text-muted)] mr-1">DB:</span>
                        {c.dbTarget}
                      </div>
                      <div className="font-mono-tech text-[11px] text-[var(--data-cyan)]">
                        <span className="text-[var(--text-muted)] mr-1">WAL:</span>
                        {c.preJournalKey}
                      </div>
                      <div className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
                        <span className="text-[var(--text-muted)] mr-1">OUT:</span>
                        {c.outputContract}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                      {renderBindingStatus(c.status)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

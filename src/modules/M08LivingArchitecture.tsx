import React, { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ArrowRight, Eye, GitBranch, Layers, ShieldCheck } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';
import { ArchBootstrapPanel } from '../components/system/ArchBootstrapPanel';
import {
  filterBlockDependencies,
  type ArchitectureGraphPayload,
} from '../data/systemArchitectureInventory';
import { fetchCanary10Core, type CanaryStepItem } from './TenCoreCanaryPanel';

type ArchTab = 'MODULES' | 'GRAPH' | 'CONTRACTS' | 'INVENTORY' | 'BOOTSTRAP';
type GraphEdgeMode = 'AST' | 'SOP';
type CoreGroup = 'CORE' | 'SUPERVISOR' | 'FUNCTIONAL' | 'INDEPENDENT';

interface Gen2ModuleSpec {
  id: string;
  group: CoreGroup;
  path: string;
  responsibility: string;
}

const GEN2_MODULES: Record<string, Gen2ModuleSpec> = {
  B01: {
    id: 'B01',
    group: 'CORE',
    path: 'core/b01_bootstrap_soul',
    responsibility: 'Bootstrap khởi chạy, Soul & Định danh phiên',
  },
  B03: {
    id: 'B03',
    group: 'CORE',
    path: 'core/b03_lifecycle_firewall',
    responsibility: 'Lifecycle Firewall, Khóa FCFS & Tấm khiên Quota',
  },
  B04: {
    id: 'B04',
    group: 'CORE',
    path: 'core/b04_core_loop_cache',
    responsibility: 'Core Loop Cache & Compiled Living Memory',
  },
  B06: {
    id: 'B06',
    group: 'SUPERVISOR',
    path: 'core/b06_delegation_worktree',
    responsibility: 'Single-Owner A2A Protocol, Điều phối & Worktree',
  },
  B10: {
    id: 'B10',
    group: 'SUPERVISOR',
    path: 'core/b10_e2e_supervisor',
    responsibility: 'Giám sát E2E 7 trạm & Cổng nghiệm thu GP-07',
  },
  B02: {
    id: 'B02',
    group: 'FUNCTIONAL',
    path: 'core/b02_passive_gateway',
    responsibility: 'Passive Gateway & Đọc trạng thái không xâm lấn',
  },
  B05: {
    id: 'B05',
    group: 'FUNCTIONAL',
    path: 'core/b05_cf41_lazy_codemode',
    responsibility: 'CF41 Lazy CodeMode & Policy-as-Code',
  },
  B08: {
    id: 'B08',
    group: 'FUNCTIONAL',
    path: 'core/b08_immune_evolution',
    responsibility: 'Hệ miễn dịch, Bài học GDPL & Tự tiến hóa',
  },
  B09: {
    id: 'B09',
    group: 'FUNCTIONAL',
    path: 'core/b09_asset_territory_hygiene',
    responsibility: 'Quy hoạch lãnh thổ tài sản & Vệ sinh 7 ngày cách ly',
  },
  B07: {
    id: 'B07',
    group: 'INDEPENDENT',
    path: 'core/b07_db_backplane',
    responsibility: 'AIOS.db Single Vault, 10 Circuit Breakers & Hybrid C',
  },
};

const GROUP_COLOR: Record<CoreGroup, string> = {
  CORE: '#2d6a4f',
  SUPERVISOR: '#7c3aed',
  FUNCTIONAL: '#457b9d',
  INDEPENDENT: '#d97706',
};

const GROUP_LABEL: Record<CoreGroup, string> = {
  CORE: '3 CORE',
  SUPERVISOR: '2 SUPERVISOR',
  FUNCTIONAL: '4 FUNCTIONAL',
  INDEPENDENT: '+1 INDEPENDENT',
};

const GEN2_CONTRACT_BASELINES = [
  { code: 'CB-01', scope: 'governance/', rule: 'Luật, Hợp đồng & Danh mục cấu hình (Cấm .py)' },
  { code: 'CB-02', scope: 'docs/', rule: 'Xuất bản 1 chiều từ governance/ (Sổ tay & Kiến trúc)' },
  { code: 'CB-03', scope: 'core/', rule: '10 Core Modules (3-2-4+1) & 36 cơ chế MCH; cấm sqlite3 ngoài B07' },
  { code: 'CB-04', scope: 'runtime/', rule: 'Automation, Lifecycle Hooks & Bridge :8001 (A2A Adapter)' },
  { code: 'CB-05', scope: 'capabilities/', rule: 'Tool, Skill, MCP & 0-AI Runner' },
  { code: 'CB-06', scope: 'b04_memory/compiled/', rule: 'Compiled Living Memory (Đóng băng memory/ ở thư mục gốc)' },
  { code: 'CB-07', scope: 'tests/', rule: 'Temp DB cô lập, Anti-Mock & chuẩn GP-04' },
  { code: 'CB-08', scope: 'products/', rule: 'Sản phẩm độc lập gọi lõi qua runtime/Bridge' },
  { code: 'CB-09', scope: '.agents/ + ai_homes/', rule: 'Đồng bộ luật & cấu hình cho 8 nền tảng AI' },
  { code: 'CB-10', scope: '%LOCALAPPDATA%/RON_AIOS_VAULT', rule: 'Single Vault duy nhất: current_truth/AIOS.db, archive, quarantine' },
  { code: 'CB-11', scope: 'sandbox/ + worktrees/ + runtime/tmp/', rule: 'Vùng thử nghiệm, flow tạm và nhánh worktree cô lập' },
  { code: 'POL-TOPOLOGY-01', scope: '7+1 & Single Vault', rule: 'Chủ quyền RON_HUMAN_SOVEREIGN · Single-Owner A2A tại B06' },
];

const GEN2_SSOT_FILES = [
  'governance/SYSTEM_LAW.yaml',
  'governance/CONTRACT_BASELINE.yaml',
  'governance/CORE_BLOCKS_REGISTRY.yaml',
  'governance/ROOT_TREE_CONTRACT.yaml',
];

export const M08LivingArchitecture: React.FC = () => {
  const { snapshot, selectEntity, navigate } = useControlCenter();
  const { config } = useAiosAdapter();
  const [activeTab, setActiveTab] = useState<ArchTab>('MODULES');
  const [graphData, setGraphData] = useState<ArchitectureGraphPayload | null>(null);
  const [selectedGraphBlock, setSelectedGraphBlock] = useState<string>('ALL');
  const [edgeMode, setEdgeMode] = useState<GraphEdgeMode>('AST');
  const [canaryByBlock, setCanaryByBlock] = useState<Record<string, CanaryStepItem>>({});
  const blocks = snapshot.blocks ?? [];

  useEffect(() => {
    let active = true;
    void fetchCanary10Core().then((data) => {
      if (!active || !data?.steps) return;
      const map: Record<string, CanaryStepItem> = {};
      for (const s of data.steps) {
        map[s.block_id] = s;
      }
      setCanaryByBlock(map);
    });
    return () => {
      active = false;
    };
  }, []);

  const openCanaryInTrace = (blockId: string) => {
    try {
      sessionStorage.setItem('ronsho_focus_canary_block', blockId);
    } catch {
      // ignore
    }
    navigate('M14_AGENT_LIVE_TRACE');
  };

  useEffect(() => {
    let active = true;
    if (config.mode === 'MOCK') {
      setGraphData(null);
      return;
    }
    fetch('/api/system/architecture-graph')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ArchitectureGraphPayload | null) => {
        if (active && data?.ok) {
          setGraphData(data);
        }
      })
      .catch(() => {
        // Fallback cleanly when local Express endpoint is unavailable
      });
    return () => {
      active = false;
    };
  }, [config.mode]);

  const matchCount = blocks.filter((b) => b.comparison === 'MATCH_PREFIX').length;
  const issueBlocks = useMemo(
    () => blocks.filter((b) => b.comparison === 'DRIFT' || !b.boxContractPresent || !b.astParse),
    [blocks]
  );

  const chartData = useMemo(
    () =>
      blocks.map((b) => {
        const spec = GEN2_MODULES[b.id];
        const group: CoreGroup = spec?.group ?? 'FUNCTIONAL';
        const hasIssue = b.comparison === 'DRIFT' || !b.boxContractPresent || !b.astParse;
        return {
          name: b.id,
          files: b.pythonFiles,
          group: GROUP_LABEL[group],
          color: hasIssue ? '#e76f51' : GROUP_COLOR[group],
        };
      }),
    [blocks]
  );

  const graphNodeIds = useMemo(() => {
    if (!graphData?.nodes) return Object.keys(GEN2_MODULES);
    return Object.keys(graphData.nodes);
  }, [graphData]);

  const blockDeps = useMemo(
    () => filterBlockDependencies(graphData, selectedGraphBlock),
    [graphData, selectedGraphBlock]
  );

  const liveInventoryRows = useMemo(() => {
    const totalCorePy =
      graphData?.live_inventory?.core_py_files ??
      blocks.reduce((acc, b) => acc + (b.pythonFiles || 0), 0);
    const liveCoreModules = graphData?.live_inventory?.core_modules ?? blocks.length;
    const liveSkills =
      graphData?.live_inventory?.skills_ssot ?? snapshot.counts?.skillCardsPhysical ?? 0;
    const fallbackAssetsLen = snapshot.assets?.length ?? 0;
    const liveMasterTotal = graphData?.live_inventory?.master_cards_total ?? fallbackAssetsLen;
    const liveMasterValid = graphData?.live_inventory?.master_cards_valid ?? fallbackAssetsLen;
    const liveAiSurfaces = graphData?.live_inventory?.ai_surfaces ?? snapshot.sessions?.length ?? 0;
    const fallbackProjectsLen = (snapshot as { projects?: unknown[] }).projects?.length ?? 0;
    const liveProducts = graphData?.live_inventory?.products_count ?? fallbackProjectsLen;
    const servicesCount = snapshot.services?.length ?? 0;
    const graphNodesCount = graphData?.nodes ? Object.keys(graphData.nodes).length : 0;
    const astEdgesCount = graphData?.ast_edges?.length ?? 0;
    const sopEdgesCount = graphData?.sop_edges?.length ?? 0;
    const mutualCyclesCount = graphData?.core_block_mutual_cycles?.length ?? 0;

    return [
      {
        area: 'Core Modules (3-2-4+1)',
        metric: `${liveCoreModules} modules (${totalCorePy} .py)`,
        source: graphData ? 'core_blocks_dependency_graph.json' : 'snapshot.blocks',
        status: issueBlocks.length === 0 ? 'LIVE_SYNCED' : `${issueBlocks.length}_DRIFT`,
      },
      {
        area: 'Đồ thị Phụ thuộc (AST / SOP)',
        metric: graphData
          ? `${graphNodesCount} nodes · ${astEdgesCount} AST · ${sopEdgesCount} SOP`
          : 'Chế độ snapshot (chưa tải đồ thị)',
        source: 'docs/core_blocks_dependency_graph.json',
        status:
          graphData && mutualCyclesCount === 0
            ? 'ZERO_CYCLES'
            : graphData
              ? `${mutualCyclesCount}_CYCLES`
              : 'MOCK',
      },
      {
        area: 'Registered Services (Live)',
        metric: `${servicesCount} services`,
        source: 'snapshot.services',
        status: 'LIVE_SYNCED',
      },
      {
        area: 'Capabilities & Skills SSOT',
        metric: `${liveSkills} skills`,
        source: 'capabilities/skills',
        status: 'LIVE_SYNCED',
      },
      {
        area: 'Master Asset Registry',
        metric: `${liveMasterValid}/${liveMasterTotal} cards hợp lệ`,
        source: 'governance/MASTER_ASSET_REGISTRY.json',
        status: liveMasterValid === liveMasterTotal ? 'ALL_VALID' : `${liveMasterTotal - liveMasterValid}_SCHEMA_ERR`,
      },
      {
        area: 'AI Surfaces & Products',
        metric: `${liveAiSurfaces} AI surfaces · ${liveProducts} products`,
        source: 'governance/AI_INVENTORY.json + products/',
        status: 'LIVE_SYNCED',
      },
    ];
  }, [graphData, blocks, snapshot, issueBlocks.length]);

  const cycleCount = graphData?.core_block_mutual_cycles?.length ?? 0;

  return (
    <SystemThreeBandPage
      testId="module-m08-architecture"
      code="SYS-07"
      topModel="Control System"
      title="Kiến trúc Hệ thống"
      subtitle="Bản đồ 10 khối lõi (3-2-4+1), đồ thị phụ thuộc AST/SOP, 12 hợp đồng chuẩn hóa và công cụ kiểm thử góc nhìn AI."
      kpis={[
        {
          label: 'Topology Gen-2',
          value: graphData?.architecture_formula || '7+1 Vault',
          tone: 'nominal',
          hint: 'POL-TOPOLOGY-01 · 12 CB',
          active: activeTab === 'CONTRACTS',
          onClick: () => setActiveTab('CONTRACTS'),
        },
        {
          label: '10 Core Modules',
          value: `${matchCount}/${blocks.length}`,
          tone: matchCount === blocks.length ? 'nominal' : 'warning',
          hint: '3 CORE · 2 SUP · 4 FUNC · +1 B07',
          active: activeTab === 'MODULES',
          onClick: () => setActiveTab('MODULES'),
        },
        {
          label: 'Lệch / Vòng lặp',
          value: issueBlocks.length + cycleCount,
          tone: issueBlocks.length + cycleCount > 0 ? 'critical' : 'nominal',
          hint:
            issueBlocks.length === 0 && cycleCount === 0
              ? '0 Drift · 0 Mutual Cycles'
              : `${issueBlocks.length} drift · ${cycleCount} cycles`,
          active: activeTab === 'INVENTORY',
          onClick: () => setActiveTab('INVENTORY'),
        },
        {
          label: 'Đồ thị AST / SOP',
          value: graphData
            ? `${graphData.ast_edges.length}/${graphData.sop_edges.length}`
            : 'B06 A2A',
          tone: 'nominal',
          hint: graphData
            ? `${Object.keys(graphData.nodes).length} nodes phụ thuộc thật`
            : 'Single-Owner A2A tại B06',
          active: activeTab === 'GRAPH',
          onClick: () => setActiveTab('GRAPH'),
        },
      ]}
      radarChart={
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
              Phân bổ 10 Core Modules theo cấu trúc Gen-2 (3-2-4+1)
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#2d6a4f]" />3 Core
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#7c3aed]" />2 Supervisor
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#457b9d]" />4 Functional
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#d97706]" />+1 Independent (B07)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#e76f51]" />Drift
              </span>
            </div>
          </div>

          <div className="h-[165px] w-full">
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={chartData} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: 'var(--bg-hover)', radius: 6 }}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 8,
                    padding: '6px 10px',
                    fontSize: 11.5,
                    color: 'var(--text-primary)',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.18)',
                  }}
                  labelStyle={{ color: 'var(--text-secondary)', fontWeight: 600, fontSize: 11, marginBottom: 2 }}
                  itemStyle={{ color: 'var(--text-primary)', padding: 0, fontSize: 11.5 }}
                />
                <Bar
                  dataKey="files"
                  radius={[6, 6, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const name = String(entry?.name ?? '').trim().toUpperCase();
                    const blk = blocks.find((b) => b.id.toUpperCase() === name || b.name.toUpperCase().includes(name));
                    setActiveTab('MODULES');
                    if (blk) {
                      selectEntity({ type: 'BLOCK', id: blk.id }, true);
                    }
                  }}
                >
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2 border-t border-[var(--border-hairline)] text-[11.5px]">
            <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] px-3 py-2 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--accent-kicker)] shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-primary)] truncate">
                  Sovereign Authority
                </div>
                <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate">
                  RON_HUMAN_SOVEREIGN_ONLY
                </div>
              </div>
            </div>
            <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] px-3 py-2 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#7c3aed] shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-primary)] truncate">
                  Single Vault (CB-10)
                </div>
                <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate">
                  %LOCALAPPDATA%/RON_AIOS_VAULT
                </div>
              </div>
            </div>
            <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] px-3 py-2 flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#d97706] shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-primary)] truncate">
                  Git Head · Snapshot
                </div>
                <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate">
                  {snapshot.meta.gitHead ? snapshot.meta.gitHead.slice(0, 8) : '—'} ·{' '}
                  {snapshot.meta.version}
                </div>
              </div>
            </div>
          </div>
        </div>
      }
      reviewTitle="Khối Kiến trúc có Drift hoặc thiếu Hợp đồng"
      reviewCount={issueBlocks.length}
      reviewEmptyText="10/10 Core Modules khớp hash và tuân thủ trọn bộ 12 Contract Baselines Gen-2."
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
                  {GEN2_MODULES[b.id]?.path ?? b.facade} · {b.comparison}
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
      detailTitle="Sổ Kiến trúc Gen-2 Chi tiết"
      detailActions={
        <div
          role="tablist"
          aria-label="Phân khu Kiến trúc Gen-2"
          className="inline-flex flex-wrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 text-[11.5px]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'MODULES'}
            onClick={() => setActiveTab('MODULES')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'MODULES'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            10 Core Modules
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'GRAPH'}
            onClick={() => setActiveTab('GRAPH')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'GRAPH'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Đồ thị Phụ thuộc
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'CONTRACTS'}
            onClick={() => setActiveTab('CONTRACTS')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'CONTRACTS'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            12 Contract Baselines
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'INVENTORY'}
            onClick={() => setActiveTab('INVENTORY')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'INVENTORY'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Kiểm kê Động & SSOT
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'BOOTSTRAP'}
            onClick={() => setActiveTab('BOOTSTRAP')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'BOOTSTRAP'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Góc nhìn AI &amp; Công cụ
          </button>
        </div>
      }
      detailContent={
        activeTab === 'BOOTSTRAP' ? (
          <ArchBootstrapPanel />
        ) : activeTab === 'GRAPH' ? (
          <div className="h-[380px] overflow-auto pr-1 space-y-3">
            {!graphData ? (
              <div className="py-12 text-center text-[12.5px] text-[var(--text-muted)]">
                {config.mode === 'MOCK'
                  ? 'Đồ thị phụ thuộc AST/SOP tải trực tiếp từ docs/core_blocks_dependency_graph.json ở chế độ LIVE.'
                  : 'Đang tải đồ thị phụ thuộc AST/SOP...'}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      aria-pressed={selectedGraphBlock === 'ALL'}
                      onClick={() => setSelectedGraphBlock('ALL')}
                      className={`px-2 py-0.5 rounded font-mono-tech text-[11px] cursor-pointer border ${
                        selectedGraphBlock === 'ALL'
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] font-semibold'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                      }`}
                    >
                      TẤT CẢ ({graphNodeIds.length})
                    </button>
                    {graphNodeIds.map((nid) => (
                      <button
                        key={nid}
                        type="button"
                        aria-pressed={selectedGraphBlock === nid}
                        onClick={() => setSelectedGraphBlock(nid)}
                        className={`px-2 py-0.5 rounded font-mono-tech text-[11px] cursor-pointer border ${
                          selectedGraphBlock === nid
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] font-semibold'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {nid}
                      </button>
                    ))}
                  </div>
                  <div className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 text-[11px]">
                    <button
                      type="button"
                      aria-pressed={edgeMode === 'AST'}
                      onClick={() => setEdgeMode('AST')}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        edgeMode === 'AST'
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      AST Imports ({graphData.ast_edges.length})
                    </button>
                    <button
                      type="button"
                      aria-pressed={edgeMode === 'SOP'}
                      onClick={() => setEdgeMode('SOP')}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        edgeMode === 'SOP'
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      SOP Flows ({graphData.sop_edges.length})
                    </button>
                  </div>
                </div>

                {edgeMode === 'AST' ? (
                  <div className="space-y-3">
                    {selectedGraphBlock !== 'ALL' && blockDeps.incomingAst.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold uppercase text-[var(--text-muted)] mb-1.5">
                          Gọi vào {selectedGraphBlock} ({blockDeps.incomingAst.length} cạnh AST)
                        </div>
                        <div className="space-y-1.5">
                          {blockDeps.incomingAst.map((e) => (
                            <div
                              key={`in-${e.source}-${e.target}`}
                              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[12px] flex items-center justify-between gap-3"
                            >
                              <span className="font-mono-tech text-[11.5px] font-semibold text-[var(--text-primary)]">
                                {e.source} → {e.target}
                              </span>
                              <span className="font-mono-tech text-[11px] text-[var(--accent-kicker)]">
                                {e.count} imports
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    <div>
                      <div className="text-[11px] font-semibold uppercase text-[var(--text-muted)] mb-1.5">
                        {selectedGraphBlock === 'ALL'
                          ? `Toàn bộ Cạnh Phụ thuộc AST (${blockDeps.outgoingAst.length})`
                          : `${selectedGraphBlock} phụ thuộc ra ngoài (${blockDeps.outgoingAst.length} cạnh AST)`}
                      </div>
                      <table className="w-full text-left border-collapse text-[12px]">
                        <thead className="sticky top-0 z-10 bg-[var(--bg-surface)]">
                          <tr className="border-b border-[var(--border-hairline)] text-[10.5px] text-[var(--text-muted)] uppercase">
                            <th className="py-1.5 pr-3">Nguồn → Đích</th>
                            <th className="py-1.5 pr-3">Số Import</th>
                            <th className="py-1.5">Tệp mẫu</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-hairline)]">
                          {blockDeps.outgoingAst.map((e) => (
                            <tr key={`out-${e.source}-${e.target}`} className="hover:bg-[var(--bg-hover)]">
                              <td className="py-1.5 pr-3 font-mono-tech text-[11.5px] font-semibold text-[var(--accent-kicker)] whitespace-nowrap">
                                {e.source} → {e.target}
                              </td>
                              <td className="py-1.5 pr-3 font-mono-tech text-[11.5px]">{e.count}</td>
                              <td className="py-1.5 font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate max-w-[360px]">
                                {(e.sample_files ?? []).slice(0, 2).join(', ') || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {[...blockDeps.incomingSop, ...blockDeps.outgoingSop].map((e) => (
                      <div
                        key={`sop-${e.source}-${e.target}`}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 flex items-center justify-between gap-3 text-[12px]"
                      >
                        <span className="font-mono-tech text-[11.5px] font-semibold text-[var(--accent-kicker)]">
                          {e.source} → {e.target}
                        </span>
                        <span className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
                          {e.sops.join(', ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        ) : activeTab === 'MODULES' ? (
          <div className="h-[380px] overflow-auto pr-1">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                  <th className="py-2 pr-3">Module</th>
                  <th className="py-2 pr-3">Nhóm 3-2-4+1</th>
                  <th className="py-2 pr-3">Vai trò & Thư mục</th>
                  <th className="py-2 pr-3">Tệp .py</th>
                  <th className="py-2 pr-3">Hash</th>
                  <th className="py-2">Canary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {blocks.map((b) => {
                  const spec = GEN2_MODULES[b.id];
                  const group: CoreGroup = spec?.group ?? 'FUNCTIONAL';
                  const canary = canaryByBlock[b.id];
                  return (
                    <tr
                      key={b.id}
                      onClick={() => {
                        if (canary && !canary.ok) {
                          openCanaryInTrace(b.id);
                          return;
                        }
                        selectEntity({ type: 'BLOCK', id: b.id }, true);
                      }}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                    >
                      <td className="py-2 pr-3 font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)]">
                        {b.id}
                      </td>
                      <td className="py-2 pr-3">
                        <span
                          className="inline-block px-2 py-0.5 rounded font-mono-tech text-[10.5px] font-semibold text-white"
                          style={{ backgroundColor: GROUP_COLOR[group] }}
                        >
                          {GROUP_LABEL[group]}
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="font-medium text-[var(--text-primary)]">
                          {spec?.responsibility ?? b.name}
                        </div>
                        <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
                          {spec?.path ?? b.facade}
                        </div>
                      </td>
                      <td className="py-2 pr-3 font-mono-tech text-[11.5px]">{b.pythonFiles}</td>
                      <td className="py-2 pr-3 font-mono-tech text-[11px]">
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
                      <td className="py-2 font-mono-tech text-[10.5px]">
                        {canary ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openCanaryInTrace(b.id);
                            }}
                            title={canary.ok ? canary.summary_vi : canary.issue_vi}
                            className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                              canary.ok
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                : 'bg-rose-500/20 text-rose-400 border border-rose-500/40 hover:bg-rose-500/30'
                            }`}
                          >
                            {canary.status || (canary.ok ? 'ĐẠT' : 'LỖI')}
                          </button>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : activeTab === 'CONTRACTS' ? (
          <div className="h-[380px] overflow-auto pr-1">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                  <th className="py-2 pr-3">Mã Hợp đồng</th>
                  <th className="py-2 pr-3">Phân vùng / Lãnh thổ</th>
                  <th className="py-2">Quy tắc Ràng buộc Gen-2</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {GEN2_CONTRACT_BASELINES.map((cb) => (
                  <tr key={cb.code} className="hover:bg-[var(--bg-hover)] transition-colors">
                    <td className="py-2 pr-3 font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)]">
                      {cb.code}
                    </td>
                    <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--text-primary)]">
                      {cb.scope}
                    </td>
                    <td className="py-2 text-[var(--text-secondary)]">{cb.rule}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="h-[380px] overflow-auto pr-1 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11.5px] text-[var(--text-muted)]">
                Số liệu kiểm kê động (F33). Danh bạ chi tiết Kỹ năng/Dịch vụ nằm tại SYS-04 Quản trị Tài sản.
              </div>
              <button
                type="button"
                onClick={() => navigate('M09_ASSETS')}
                className="text-[11.5px] font-semibold text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <span>Mở Kho Tài sản SYS-04</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                  <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                    <th className="py-2 pr-3">Phân vùng Hệ thống</th>
                    <th className="py-2 pr-3">Số liệu Kiểm kê Động</th>
                    <th className="py-2 pr-3">Nguồn SSOT</th>
                    <th className="py-2">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {liveInventoryRows.map((row) => (
                    <tr key={row.area} className="hover:bg-[var(--bg-hover)] transition-colors">
                      <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">
                        {row.area}
                      </td>
                      <td className="py-2 pr-3 font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
                        {row.metric}
                      </td>
                      <td className="py-2 pr-3 font-mono-tech text-[10.5px] text-[var(--text-muted)]">
                        {row.source}
                      </td>
                      <td className="py-2 font-mono-tech text-[11px] text-[var(--accent-kicker)] font-semibold">
                        {row.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-2 border-t border-[var(--border-hairline)]">
              <div className="text-[11.5px] font-semibold text-[var(--text-secondary)] mb-2">
                4 Tệp Nguồn Chân lý Duy nhất (SSOT)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {GEN2_SSOT_FILES.map((file) => (
                  <div
                    key={file}
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono-tech text-[11px] text-[var(--text-primary)]"
                  >
                    {file}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      }
    />
  );
};

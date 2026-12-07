import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Database,
  Download,
  FileCode2,
  FolderArchive,
  FolderTree,
  GitFork,
  Grid3X3,
  Layers,
  ShieldCheck,
  Table2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatBytes, shortHash } from '../data/adapter';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  CompactKpiStrip,
  EditorialDonutCard,
  EditorialVerticalBarsCard,
  OneNextActionStrip,
  ReportMasthead,
  SpotlightCard,
  WorkspaceTabBar,
} from '../components/editorial/EditorialKit';
import { HashChip, StatusIndicator } from '../components/ui/Primitives';
import { BackendFivePillarStudio } from '../components/architecture/BackendFivePillarStudio';
import { ExplorerFoldersTab } from '../components/explorer/ExplorerFoldersTab';
import { ExplorerFunctionsTab } from '../components/explorer/ExplorerFunctionsTab';
import { auditBackendClusters } from '../data/backendArchitectureSpec';
import type { HubAsset } from '../types/controlCenter';

type ArchTab =
  | 'BACKEND_5_PILLAR'
  | 'EXPLORER_FOLDERS'
  | 'EXPLORER_FUNCTIONS'
  | 'ARCHITECTURE_MAP'
  | 'INVENTORY_ROUTES'
  | 'ASSETS'
  | 'DEPENDENCY_GRAPH';

const MOTHER_FLOW_STAGES = [
  { id: '01', nameVi: 'Nhu cầu', nameEn: 'Demand', module: 'M03_WORK' as const },
  { id: '02', nameVi: 'Sứ mệnh', nameEn: 'Mission', module: 'M01_EXECUTIVE' as const },
  { id: '03', nameVi: 'Kết quả', nameEn: 'Outcome', module: 'M02_DECISIONS' as const },
  { id: '04', nameVi: 'Công việc', nameEn: 'Work', module: 'M03_WORK' as const },
  { id: '05', nameVi: 'Năng lực', nameEn: 'Capability', module: 'M09_ASSETS' as const },
  { id: '06', nameVi: 'Tác nhân', nameEn: 'Actor / Tool', module: 'M04_AI_FLEET' as const },
  { id: '07', nameVi: 'Thực thi', nameEn: 'Execution', module: 'M06_RUNTIME_OPS' as const },
  { id: '08', nameVi: 'Bằng chứng', nameEn: 'Evidence', module: 'M09_ASSETS' as const },
  { id: '09', nameVi: 'Kiểm định', nameEn: 'Verification', module: 'M07_VERIFICATION' as const },
  { id: '10', nameVi: 'Nghiệm thu', nameEn: 'Acceptance', module: 'M02_DECISIONS' as const },
  { id: '11', nameVi: 'Học hỏi', nameEn: 'Learning', module: 'M10_KNOWLEDGE' as const },
  { id: '12', nameVi: 'Tái sử dụng', nameEn: 'Reuse', module: 'M08_ARCHITECTURE' as const },
];

export const M08LivingArchitecture: React.FC = () => {
  const { locale, t, bi } = useI18n();
  const { snapshot, selection, activeSubTab, selectEntity, navigate } = useControlCenter();
  const backendAudit = useMemo(() => auditBackendClusters(), []);

  const [activeTab, setActiveTab] = useState<ArchTab>(() =>
    activeSubTab === 'ASSETS' || selection?.type === 'ASSET'
      ? 'ASSETS'
      : selection?.type === 'BLOCK'
        ? 'ARCHITECTURE_MAP'
        : 'BACKEND_5_PILLAR'
  );
  const [zoom, setZoom] = useState(1);
  const [nodeSearch, setNodeSearch] = useState('');
  const [routeMethodFilter, setRouteMethodFilter] = useState<'ALL' | 'GET' | 'POST'>('ALL');

  // Merged M09 Assets state
  const [assetViewMode, setAssetViewMode] = useState<'GRID' | 'TABLE'>('GRID');
  const [assetCategory, setAssetCategory] = useState<'ALL' | HubAsset['category']>('ALL');
  const [assetSearch, setAssetSearch] = useState('');
  const [compareIds, setCompareIds] = useState<[string, string]>(['HUB-02', 'HUB-05']);

  useEffect(() => {
    if (activeSubTab === 'ASSETS' || selection?.type === 'ASSET') {
      setActiveTab('ASSETS');
    } else if (selection?.type === 'BLOCK') {
      setActiveTab('ARCHITECTURE_MAP');
    }
  }, [activeSubTab, selection]);

  const fiveTierMemory = [
    { tier: 'M1', name: bi('Bộ đệm lượt hiện hành', 'Working Turn Cache'), owner: 'B04', role: bi('Ngữ cảnh ngắn hạn theo lượt hội thoại hiện hành.', 'Short-term active conversation turn context.') },
    { tier: 'M2', name: bi('Nén ngữ cảnh Sandwich', 'Session Sandwich Compression'), owner: 'B04', role: bi('Nén ngữ cảnh sandwich, chống tràn cửa sổ ngữ cảnh.', 'Sandwich compression preventing context overflow.') },
    { tier: 'M3', name: bi('Đồng bộ Delta đa bề mặt', 'Cross-Surface Epoch Delta'), owner: 'B04 / B07', role: bi('Đồng bộ delta giữa các phiên AI đa bề mặt.', 'Cross-surface publish_delta / poll_delta synchronization.') },
    { tier: 'M4', name: bi('Sổ cái chân lý Backplane', 'Canonical Backplane Ledger'), owner: 'B07', role: bi('aios.db (66.76 MB + WAL): sổ cái chân lý duy nhất.', 'aios.db (66.76 MB + WAL): single canonical truth ledger.') },
    { tier: 'M5', name: bi('Kỹ năng tái sử dụng & Kho', 'Distilled Reusable Skills & Vault'), owner: 'B08 / B09', role: bi('Tri thức 3AM đã kiểm định GP-07 và tài sản niêm phong.', 'GP-07 verified 3AM learning and sealed vault assets.') },
  ];

  const matchCount = snapshot.blocks.filter((b) => b.comparison === 'MATCH_PREFIX').length;
  const driftCount = snapshot.blocks.filter((b) => b.comparison === 'DRIFT').length;
  const noPrefixCount = snapshot.blocks.filter((b) => b.comparison === 'NO_EXPLICIT_PREFIX_FOUND').length;
  const hubCount = snapshot.assets.filter((a) => a.category === 'HUB_5174').length;

  const matchingBlockIds = useMemo(() => {
    const q = nodeSearch.trim().toLowerCase();
    if (!q) return new Set<string>();
    return new Set(
      snapshot.blocks
        .filter((b) => `${b.id} ${b.name} ${b.facade} ${b.methods.join(' ')}`.toLowerCase().includes(q))
        .map((b) => b.id)
    );
  }, [nodeSearch, snapshot.blocks]);

  const filteredRoutes = useMemo(() => {
    if (routeMethodFilter === 'ALL') return snapshot.staticRoutes;
    return snapshot.staticRoutes.filter((r) => r.method === routeMethodFilter);
  }, [snapshot.staticRoutes, routeMethodFilter]);

  const filteredAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return snapshot.assets.filter((a) => {
      if (assetCategory !== 'ALL' && a.category !== assetCategory) return false;
      if (q && !`${a.id} ${a.name} ${a.path} ${a.fileSha256} ${a.owner} ${a.workId}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [snapshot.assets, assetCategory, assetSearch]);

  const compareA = snapshot.assets.find((a) => a.id === compareIds[0]) || snapshot.assets[0];
  const compareB = snapshot.assets.find((a) => a.id === compareIds[1]) || snapshot.assets[1];

  const handleExportShaCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Type', 'ID', 'Name', 'Path / Facade', 'SHA-256', 'Status / Seal'];
    const rows = [
      ...snapshot.blocks.map((b) => ['CORE_BLOCK', b.id, b.name, b.facade, b.sha256, b.comparison]),
      ...snapshot.assets.map((a) => ['ASSET', a.id, a.name, a.path, a.fileSha256, a.fullReferenceHashMatch]),
    ];
    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ron-sho-architecture-sha256-inventory.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <ReportMasthead
        title={t('mod.M08_ARCHITECTURE.title')}
        scope={bi(
          'Kiểm định Backend 5-Trụ (Input · Rule · DB · Pre-Journal · Output), hợp đồng API từng nút bấm, 10 Core Blocks & 8 tài sản Hub :5174.',
          '5-Pillar Backend Audit (Input · Rule · DB · Pre-Journal · Output), button-to-API contracts, 10 Core Blocks & Hub :5174 assets.'
        )}
        summaryText={`RON-SHO Architecture & 5-Pillar Backend · Clusters: ${backendAudit.fivePillarCompleteCount}/${backendAudit.totalClusters} · DB Collisions: ${backendAudit.sharedTableCollisions.length} · Button API Contracts: ${backendAudit.totalButtonContracts} · Core Blocks: 10 (DRIFT: ${driftCount})`}
        primaryCta={{
          label: bi('Xem GAP03', 'Inspect GAP03'),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP03' }, true),
        }}
      />

      <CompactKpiStrip
        items={[
          {
            id: 'five-pillar-clusters',
            label: bi('Backend 5-Trụ', '5-Pillar Backend'),
            value: `${backendAudit.fivePillarCompleteCount}/${backendAudit.totalClusters}`,
            sublabel: bi(
              `0 xung đột DB · ${backendAudit.totalButtonContracts} nút API`,
              `0 DB collisions · ${backendAudit.totalButtonContracts} API btns`
            ),
            tone: 'ok',
            onClick: () => setActiveTab('BACKEND_5_PILLAR'),
          },
          {
            id: 'core-blocks',
            label: 'Core Blocks',
            value: snapshot.counts.coreBlocks,
            sublabel: `${snapshot.counts.pythonFilesInBlocks} py · 10/10 AST`,
            tone: 'neutral',
            onClick: () => setActiveTab('ARCHITECTURE_MAP'),
          },
          {
            id: 'facade-drift',
            label: bi('Lệch SHA (GAP03)', 'SHA Drift (GAP03)'),
            value: driftCount,
            sublabel: 'B03 · B04 · B07 · B08',
            tone: 'alert',
            onClick: () => setActiveTab('INVENTORY_ROUTES'),
          },
          {
            id: 'hub-assets',
            label: 'Hub :5174',
            value: hubCount,
            sublabel: bi('8/8 khớp tiền tố · 350 Skills', '8/8 prefix match · 350 Skills'),
            tone: 'accent',
            onClick: () => setActiveTab('ASSETS'),
          },
        ]}
      />

      {/* Slim 12-stage Mother Flow Architectural Rail */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[var(--ui-radius)] px-3.5 py-2.5 flex items-center gap-3 overflow-x-auto snap-rail min-w-0">
        <span className="text-[12px] font-bold text-[var(--text-muted)] uppercase tracking-wider shrink-0">
          Mother Flow
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {MOTHER_FLOW_STAGES.map((stage, idx) => (
            <React.Fragment key={stage.id}>
              <button
                type="button"
                onClick={() => navigate(stage.module)}
                className="snap-start shrink-0 h-7 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
              >
                <span className="font-mono-tech text-[11px] text-[var(--text-muted)] mr-1">{stage.id}</span>
                {locale === 'en' ? stage.nameEn : stage.nameVi}
              </button>
              {idx < MOTHER_FLOW_STAGES.length - 1 && (
                <ArrowRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              )}
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* ACTION-RESULT LOCALITY WORKSPACE */}
      <section className="min-w-0">
        <WorkspaceTabBar
          ariaLabel={bi('Phân khu Kiến trúc & Backend 5-Trụ', 'Architecture & 5-Pillar Backend tabs')}
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as ArchTab)}
          tabs={[
            {
              id: 'BACKEND_5_PILLAR',
              label: bi('Backend 5-Trụ & API', '5-Pillar Backend & API'),
              count: backendAudit.totalButtonContracts,
              icon: <ShieldCheck className="w-3.5 h-3.5" />,
            },
            {
              id: 'EXPLORER_FOLDERS',
              label: bi('Cây 8 Thư mục (8/8)', '8 Folders Tree (8/8)'),
              count: 8,
              icon: <FolderTree className="w-3.5 h-3.5" />,
            },
            {
              id: 'EXPLORER_FUNCTIONS',
              label: bi('Functions & Calls (1.358)', 'Functions & Calls (1,358)'),
              count: 403,
              icon: <FileCode2 className="w-3.5 h-3.5" />,
            },
            {
              id: 'ARCHITECTURE_MAP',
              label: bi('Kiến trúc C4', 'C4 Map'),
              icon: <Layers className="w-3.5 h-3.5" />,
            },
            {
              id: 'INVENTORY_ROUTES',
              label: bi('Kiểm kê & 18 API', 'Inventory & APIs'),
              count: snapshot.staticRoutes.length,
              icon: <FolderTree className="w-3.5 h-3.5" />,
            },
            {
              id: 'ASSETS',
              label: bi('Hub & 350 Skills', 'Hub & 350 Skills'),
              count: snapshot.assets.length,
              icon: <FolderArchive className="w-3.5 h-3.5" />,
            },
            {
              id: 'DEPENDENCY_GRAPH',
              label: bi('Phụ thuộc', 'Dependencies'),
              icon: <GitFork className="w-3.5 h-3.5" />,
            },
          ]}
          rightSlot={
            <button
              type="button"
              onClick={handleExportShaCsv}
              className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{bi('Xuất SHA CSV', 'Export SHA CSV')}</span>
            </button>
          }
        />

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-b-[var(--ui-radius)] overflow-hidden">
          {/* TAB 0 (DEFAULT): VISUAL 5-PILLAR BACKEND CLUSTERS & BUTTON-TO-API CONTRACTS */}
          {activeTab === 'BACKEND_5_PILLAR' && <BackendFivePillarStudio />}

          {/* TAB 0B: EXPLORER 8 FOLDERS TREE (:8809/explorer) */}
          {activeTab === 'EXPLORER_FOLDERS' && <ExplorerFoldersTab />}

          {/* TAB 0C: EXPLORER FUNCTIONS & CALLS (:8809/explorer + :8768) */}
          {activeTab === 'EXPLORER_FUNCTIONS' && <ExplorerFunctionsTab />}

          {/* TAB 1: C4 ARCHITECTURE MAP + 5-TIER MEMORY */}
          {activeTab === 'ARCHITECTURE_MAP' && (
            <div className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <input
                  type="text"
                  value={nodeSearch}
                  onChange={(e) => setNodeSearch(e.target.value)}
                  placeholder={bi('Tìm khối hoặc hàm (vd: verify_gp07, B07)...', 'Search block or method (e.g. verify_gp07, B07)...')}
                  className="h-8 px-3 rounded-[var(--ui-radius-xs)] text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] w-full sm:w-80"
                />
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(1))))}
                    aria-label={bi('Thu nhỏ sơ đồ', 'Zoom out')}
                    className="w-8 h-8 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="text-[12.5px] px-2 tabular-nums font-medium">{Math.round(zoom * 100)}%</span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(1))))}
                    aria-label={bi('Phóng to sơ đồ', 'Zoom in')}
                    className="w-8 h-8 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)] p-4">
                <div style={{ width: `${Math.round(100 * zoom)}%`, minWidth: '720px' }} className="space-y-3 transition-[width] duration-150">
                  {/* T4 */}
                  <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-elevated)] border border-[var(--accent-primary)]" style={{ borderLeft: '3px solid var(--accent-primary)' }}>
                    <div className="flex items-center justify-between gap-2 flex-wrap text-[13px]">
                      <span className="font-bold text-[var(--accent-kicker)]">
                        {bi('T4: Chủ quyền con người (Human Sovereignty)', 'T4: Human Sovereignty')}
                      </span>
                      <span className="text-[var(--text-secondary)]">Ron · Master §0.2 C1 · Fail-Closed</span>
                    </div>
                    <p className="text-[12.5px] text-[var(--text-secondary)] mt-1">
                      {bi('Định hướng chiến lược, phê duyệt quyết định tối cao (OW11), mở khóa cổng Q0 và ký nghiệm thu E5.', 'Strategic direction, sovereign approvals (OW11), Q0 clearance, and E5 acceptance.')}
                    </p>
                  </div>

                  {/* T3 */}
                  <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2">
                    <div className="text-[13px] font-bold text-[var(--text-primary)]">
                      {bi('T3: Ứng dụng & Quy trình (Tool → Skill → Node → Flow → Feature)', 'T3: Application & Workflow')}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[12px] font-medium">
                      {[
                        bi('37 công cụ (13 MCP)', '37 Tools (13 MCP)'),
                        '350 Skill Cards',
                        'K-Node Schema',
                        '24 OWs',
                        bi('11 phân khu chuẩn', '11 Core Modules'),
                      ].map((item) => (
                        <div key={item} className="px-2.5 py-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                          {item}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* T2 */}
                  <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2">
                    <div className="text-[13px] font-bold text-[var(--text-primary)]">
                      {bi('T2: Động cơ lõi (9 Core Blocks)', 'T2: Core Engine (9 Core Blocks)')}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {snapshot.blocks
                        .filter((b) => b.layer === 'T2')
                        .map((b) => {
                          const highlighted = matchingBlockIds.has(b.id) || (selection?.type === 'BLOCK' && selection.id === b.id);
                          const level = b.comparison === 'MATCH_PREFIX' ? 'nominal' : b.comparison === 'DRIFT' ? 'critical' : 'warning';
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => selectEntity({ type: 'BLOCK', id: b.id }, true)}
                              className={`p-3 rounded-[var(--ui-radius-xs)] text-left border transition-colors cursor-pointer ${
                                highlighted
                                  ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                                  : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono-tech font-bold text-[12.5px] text-[var(--text-primary)]">{b.id}</span>
                                <StatusIndicator
                                  label={b.comparison === 'MATCH_PREFIX' ? 'MATCH' : b.comparison === 'DRIFT' ? 'DRIFT' : 'NO PREFIX'}
                                  level={level}
                                />
                              </div>
                              <div className="text-[13px] font-semibold text-[var(--text-primary)] mt-1">{b.name}</div>
                              <div className="font-mono-tech text-[11.5px] text-[var(--text-muted)] mt-1">
                                {b.pythonFiles} py · {b.methods.length} {bi('hàm', 'methods')} · {shortHash(b.sha256, 8)}
                              </div>
                            </button>
                          );
                        })}
                    </div>
                  </div>

                  {/* T1 */}
                  <div
                    onClick={() => selectEntity({ type: 'BLOCK', id: 'B07' }, true)}
                    className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-elevated)] border border-[var(--data-emerald)] cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[13px] font-bold text-[var(--data-emerald)] flex items-center gap-1.5">
                        <Database className="w-4 h-4" /> {bi('T1: Chân lý vật lý (B07 Backplane & aios.db)', 'T1: Physical Truth (B07 Backplane & aios.db)')}
                      </span>
                      <StatusIndicator label="B07 DRIFT (GAP03)" level="critical" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[12.5px] tabular-nums">
                      <div className="p-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                        aios.db · {formatBytes(snapshot.counts.dbBytes)} · WAL
                      </div>
                      <div className="p-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                        {bi('28 bảng & góc nhìn logic', '28 Logical Tables/Views')}
                      </div>
                      <div className="p-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                        B07 · 14 py · 26 {bi('hàm', 'methods')}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 5-Tier Memory Strip */}
              <div className="space-y-2">
                <div className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                  {bi('Kiến trúc bộ nhớ 5 tầng (5-Tier Memory)', '5-Tier Memory engine')}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
                  {fiveTierMemory.map((m) => (
                    <div key={m.tier} className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
                      <div className="flex items-center justify-between font-mono-tech text-[11.5px]">
                        <span className="font-bold text-[var(--accent-kicker)]">{m.tier}</span>
                        <span className="text-[var(--text-muted)]">{m.owner}</span>
                      </div>
                      <div className="text-[13px] font-bold text-[var(--text-primary)] leading-snug">{m.name}</div>
                      <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">{m.role}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PHYSICAL INVENTORY & 18 STATIC API ROUTES */}
          {activeTab === 'INVENTORY_ROUTES' && (
            <div className="p-4 sm:p-5 space-y-5">
              <div className="space-y-2">
                <div className="text-[13px] font-bold text-[var(--text-primary)]">
                  {bi('Kiểm kê SHA-256 của 10 Khối lõi (B01–B10)', '10 Core Blocks SHA-256 Inventory')}
                </div>
                <div className="overflow-x-auto border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)]">
                  <table className="w-full text-left border-collapse text-[13px] min-w-[780px]">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] font-semibold text-[var(--text-muted)]">
                        <th className="py-2.5 px-4">{bi('Khối lõi', 'Block')}</th>
                        <th className="py-2.5 px-3">{bi('Đường dẫn Facade', 'Facade path')}</th>
                        <th className="py-2.5 px-3 text-right">Py</th>
                        <th className="py-2.5 px-3">{bi('Tiền tố kỳ vọng', 'Expected prefix')}</th>
                        <th className="py-2.5 px-3">SHA-256</th>
                        <th className="py-2.5 px-4 text-right">{bi('Đối chiếu', 'Comparison')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {snapshot.blocks.map((b) => (
                        <tr
                          key={`inv-${b.id}`}
                          onClick={() => selectEntity({ type: 'BLOCK', id: b.id }, true)}
                          className="hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <td className="py-2 px-4 font-bold text-[var(--text-primary)] whitespace-nowrap">
                            <span className="font-mono-tech text-[12px] mr-1.5">{b.id}</span>
                            {b.name}
                          </td>
                          <td className="py-2 px-3 font-mono-tech text-[12px] text-[var(--text-secondary)]">{b.facade}</td>
                          <td className="py-2 px-3 text-right tabular-nums">{b.pythonFiles}</td>
                          <td className="py-2 px-3 font-mono-tech text-[12px] text-[var(--text-muted)]">
                            {b.expectedPrefix || 'NO_EXPLICIT_PREFIX'}
                          </td>
                          <td className="py-2 px-3"><HashChip hash={b.sha256} length={12} /></td>
                          <td className="py-2 px-4 text-right">
                            <StatusIndicator
                              label={b.comparison}
                              level={b.comparison === 'MATCH_PREFIX' ? 'nominal' : b.comparison === 'DRIFT' ? 'critical' : 'warning'}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[13px] font-bold text-[var(--text-primary)]">
                  {bi('9 Hợp đồng Phân vùng (9/9 hiện diện)', '9 Zone Contracts (9/9 present)')}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono-tech text-[12px]">
                  {snapshot.zoneContracts.map((zone) => (
                    <div
                      key={zone}
                      className="px-3 py-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between"
                    >
                      <span className="text-[var(--text-primary)]">{zone}</span>
                      <span className="text-[11.5px] text-[var(--data-emerald)] font-bold">
                        {bi('HIỆN DIỆN', 'PRESENT')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-[13px] font-bold text-[var(--text-primary)]">
                    {bi(`18 Tuyến API Tĩnh từ mã nguồn (${filteredRoutes.length})`, `18 Static API Routes (${filteredRoutes.length})`)}
                  </div>
                  <div className="flex items-center gap-1">
                    {(['ALL', 'GET', 'POST'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setRouteMethodFilter(m)}
                        className={`h-7 px-2.5 rounded-[var(--ui-radius-xs)] font-mono-tech text-[11.5px] font-bold border cursor-pointer ${
                          routeMethodFilter === m
                            ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)]'
                            : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)]">
                  <table className="w-full text-left border-collapse text-[12.5px] min-w-[680px]">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] font-semibold text-[var(--text-muted)]">
                        <th className="py-2.5 px-3">{bi('Phương thức & Tuyến', 'Method & route')}</th>
                        <th className="py-2.5 px-3">{bi('Tệp nguồn & Dòng', 'Source file & line')}</th>
                        <th className="py-2.5 px-3">{bi('Cổng thẩm quyền', 'Authority gate')}</th>
                        <th className="py-2.5 px-3 text-right">{bi('Trạng thái kiểm toán', 'Audit status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {filteredRoutes.map((r) => (
                        <tr key={`${r.source}-${r.line}`} className="hover:bg-[var(--bg-hover)]">
                          <td className="py-2 px-3 font-mono-tech text-[12px] text-[var(--text-primary)]">
                            <span className={r.method === 'POST' ? 'text-[var(--accent-kicker)] font-bold' : 'text-[var(--data-emerald)] font-bold'}>
                              {r.method}
                            </span>{' '}
                            {r.route}
                          </td>
                          <td className="py-2 px-3 font-mono-tech text-[11.5px] text-[var(--text-secondary)]">{r.source}:{r.line}</td>
                          <td className="py-2 px-3">
                            <StatusIndicator
                              label={r.authorityGate}
                              level={r.authorityGate === 'PROTECTED_MUTATION' ? 'warning' : 'nominal'}
                            />
                          </td>
                          <td className="py-2 px-3 text-right text-[var(--text-muted)]">
                            {r.observedInAudit ? bi('Đã quan sát GET', 'GET observed') : bi('Chỉ trên mã nguồn', 'Source only')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MERGED HUB ASSETS & 350 SKILL CARDS (M09) */}
          {activeTab === 'ASSETS' && (
            <div className="p-4 sm:p-5 space-y-4">
              {/* 3-Hash Semantics Distinction Strip */}
              <div className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
                <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" />
                  <span>{bi('Phân biệt 3 loại mã băm SHA-256 (Không nhầm lẫn)', '3-hash semantic distinction (Zero conflation)')}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[12.5px]">
                  <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1">
                    <div className="text-[11.5px] font-semibold text-[var(--text-muted)]">1. HTTP Response Hash</div>
                    <div className="font-bold text-[var(--text-primary)]">{bi('Trang chỉ mục Hub :5174', 'Hub :5174 index page')}</div>
                    <HashChip hash="ae412d6ec25e4c3a55dc6e774d4d1faa784d53f4ac4f0eca300b0a79961ba470" length={14} />
                  </div>
                  <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1">
                    <div className="text-[11.5px] font-semibold text-[var(--text-muted)]">2. Physical File Hash</div>
                    <div className="font-bold text-[var(--text-primary)]">{bi('64 ký tự đo trực tiếp trên đĩa', '64-char on-disk digest')}</div>
                    <div className="text-[12px] text-[var(--data-emerald)]">{bi('8/8 khớp tiền tố 15 ký tự Hub', '8/8 match 15-char Hub prefix')}</div>
                  </div>
                  <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1">
                    <div className="text-[11.5px] font-semibold text-[var(--text-muted)]">3. Full Reference Seal</div>
                    <div className="font-mono-tech font-bold text-[var(--accent-kicker)]">UNKNOWN</div>
                    <div className="text-[12px] text-[var(--text-secondary)]">{bi('Khớp tiền tố ≠ so đủ 64 ký tự', 'Prefix match ≠ 64-char full seal')}</div>
                  </div>
                </div>
              </div>

              {/* Filter + View Mode Toolbar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: `${t('report.all')} (${snapshot.assets.length})` },
                      { id: 'HUB_5174', label: `Hub 5174 (${hubCount})` },
                      { id: 'SCHEMA', label: 'Schemas' },
                      { id: 'GOVERNANCE', label: bi('Quản trị', 'Governance') },
                      { id: 'CONTROL_SOURCE', label: bi('Mã nguồn', 'Source') },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAssetCategory(f.id)}
                      className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium border cursor-pointer ${
                        assetCategory === f.id
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={assetSearch}
                    onChange={(e) => setAssetSearch(e.target.value)}
                    placeholder={bi('Tìm tên tài sản, đường dẫn, SHA...', 'Search asset, path, SHA...')}
                    className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] w-48 sm:w-56"
                  />
                  <div className="flex items-center rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setAssetViewMode('GRID')}
                      className={`h-8 px-2.5 inline-flex items-center gap-1 text-[12px] cursor-pointer ${
                        assetViewMode === 'GRID'
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] font-semibold'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <Grid3X3 className="w-3.5 h-3.5" />
                      <span>{bi('Lưới', 'Grid')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssetViewMode('TABLE')}
                      className={`h-8 px-2.5 inline-flex items-center gap-1 text-[12px] cursor-pointer ${
                        assetViewMode === 'TABLE'
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] font-semibold'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      <span>{bi('Bảng', 'Table')}</span>
                    </button>
                  </div>
                </div>
              </div>

              {assetViewMode === 'GRID' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {filteredAssets.map((a) => {
                    const isSelected = selection?.type === 'ASSET' && selection.id === a.id;
                    return (
                      <SpotlightCard
                        key={a.id}
                        onClick={() => selectEntity({ type: 'ASSET', id: a.id }, true)}
                        className={`p-4 flex flex-col justify-between gap-2.5 ${isSelected ? 'border-[var(--accent-primary)]' : ''}`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)] flex items-center gap-1.5">
                              {a.category === 'HUB_5174' ? <FolderArchive className="w-3.5 h-3.5" /> : <FileCode2 className="w-3.5 h-3.5" />}
                              {a.id}
                            </span>
                            <StatusIndicator
                              label={a.matchPrefix ? 'PREFIX MATCH' : a.verification}
                              level={a.matchPrefix ? 'nominal' : 'unknown'}
                            />
                          </div>
                          <h3 className="text-[14px] font-bold text-[var(--text-primary)] leading-snug">{a.name}</h3>
                          <div className="font-mono-tech text-[11.5px] text-[var(--text-muted)] break-all">{a.path}</div>
                          <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{a.previewExcerpt}</p>
                        </div>
                        <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1 text-[12px]">
                          <div className="flex items-center justify-between gap-2">
                            <HashChip hash={a.fileSha256} kind="SHA" length={12} />
                            <span className="text-[var(--text-secondary)] tabular-nums">{formatBytes(a.bytes)}</span>
                          </div>
                          <div className="flex items-center justify-between text-[var(--text-muted)]">
                            <span>{bi('Niêm phong:', 'Seal:')} {a.fullReferenceHashMatch}</span>
                            <span>{bi('Nghiệm thu:', 'Acc:')} {a.acceptance}</span>
                          </div>
                        </div>
                      </SpotlightCard>
                    );
                  })}
                </div>
              ) : (
                <>
                  <div className="hidden md:block overflow-x-auto border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)]">
                    <table className="w-full text-left border-collapse text-[13px] min-w-[820px]">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] font-semibold text-[var(--text-muted)]">
                          <th className="py-2.5 px-4">{bi('Mã tài sản', 'Asset ID')}</th>
                          <th className="py-2.5 px-4">{bi('Tên & Đường dẫn', 'Path & name')}</th>
                          <th className="py-2.5 px-3 text-right">{bi('Dung lượng', 'Size')}</th>
                          <th className="py-2.5 px-3">SHA-256</th>
                          <th className="py-2.5 px-3">{bi('Tiền tố Hub', 'Hub prefix')}</th>
                          <th className="py-2.5 px-4">{bi('Niêm phong đầy đủ', 'Full seal')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]">
                        {filteredAssets.map((a) => (
                          <tr
                            key={`tbl-${a.id}`}
                            onClick={() => selectEntity({ type: 'ASSET', id: a.id }, true)}
                            className="hover:bg-[var(--bg-hover)] cursor-pointer"
                          >
                            <td className="py-2.5 px-4 font-mono-tech font-bold text-[var(--accent-kicker)] whitespace-nowrap">{a.id}</td>
                            <td className="py-2.5 px-4">
                              <div className="font-semibold text-[var(--text-primary)]">{a.name}</div>
                              <div className="font-mono-tech text-[11.5px] text-[var(--text-muted)]">{a.path}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">{formatBytes(a.bytes)}</td>
                            <td className="py-2.5 px-3"><HashChip hash={a.fileSha256} length={14} /></td>
                            <td className="py-2.5 px-3 font-mono-tech text-[12px] text-[var(--data-emerald)]">{a.hubPrefix || 'N/A'}</td>
                            <td className="py-2.5 px-4"><StatusIndicator label={a.fullReferenceHashMatch} level="warning" /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="md:hidden divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)]">
                    {filteredAssets.map((a) => (
                      <button
                        key={`m-ast-${a.id}`}
                        type="button"
                        onClick={() => selectEntity({ type: 'ASSET', id: a.id }, true)}
                        className="w-full p-3.5 text-left space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)]">{a.id} · {formatBytes(a.bytes)}</span>
                          <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                        </div>
                        <div className="text-[13.5px] font-bold text-[var(--text-primary)]">{a.name}</div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {/* Side-by-Side Seal Comparison */}
              {compareA && compareB && (
                <div className="p-4 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="text-[13px] font-bold text-[var(--text-primary)]">
                      {bi('Đối chiếu metadata & niêm phong song song', 'Side-by-side seal comparison')}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        aria-label="Asset A"
                        value={compareA.id}
                        onChange={(e) => setCompareIds([e.target.value, compareB.id])}
                        className="h-8 px-2 rounded-[var(--ui-radius-xs)] text-[12px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      >
                        {snapshot.assets.map((a) => (
                          <option key={`ca-${a.id}`} value={a.id}>{a.id} · {a.name}</option>
                        ))}
                      </select>
                      <span className="text-[12px] text-[var(--text-muted)]">vs</span>
                      <select
                        aria-label="Asset B"
                        value={compareB.id}
                        onChange={(e) => setCompareIds([compareA.id, e.target.value])}
                        className="h-8 px-2 rounded-[var(--ui-radius-xs)] text-[12px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                      >
                        {snapshot.assets.map((a) => (
                          <option key={`cb-${a.id}`} value={a.id}>{a.id} · {a.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12px]">
                    {[compareA, compareB].map((item) => (
                      <div key={`cmp-${item.id}`} className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1">
                        <div className="text-[13.5px] font-bold text-[var(--text-primary)]">{item.id} · {item.name}</div>
                        <div className="font-mono-tech text-[11.5px] text-[var(--text-muted)] break-all">{item.path}</div>
                        <div className="grid grid-cols-2 gap-1 pt-1 border-t border-[var(--border-hairline)]">
                          <div>{bi('Dung lượng:', 'Size:')} <span className="text-[var(--text-primary)] tabular-nums">{formatBytes(item.bytes)}</span></div>
                          <div>{bi('Niêm phong:', 'Seal:')} <span className="font-mono-tech text-[var(--accent-kicker)]">{item.fullReferenceHashMatch}</span></div>
                        </div>
                        <div className="pt-1 break-all font-mono-tech text-[11px] text-[var(--text-secondary)]">SHA-256: {item.fileSha256}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: DEPENDENCY GRAPH & CHARTS */}
          {activeTab === 'DEPENDENCY_GRAPH' && (
            <div className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <EditorialDonutCard
                  title={bi('Toàn vẹn SHA-256 của 10 Core Blocks', '10 Core Blocks SHA-256 integrity')}
                  subtitle={bi('4 MATCH_PREFIX, 4 DRIFT (GAP03) và 2 NO_EXPLICIT_PREFIX_FOUND (B09/B10).', '4 MATCH_PREFIX, 4 DRIFT (GAP03), and 2 NO_EXPLICIT_PREFIX_FOUND.')}
                  centerValue={snapshot.blocks.length}
                  centerLabel={bi('Khối', 'Blocks')}
                  slices={[
                    { label: 'MATCH_PREFIX', value: matchCount, color: 'var(--data-emerald)' },
                    { label: 'DRIFT (GAP03)', value: driftCount, color: 'var(--data-coral)' },
                    { label: 'NO PREFIX (B09/B10)', value: noPrefixCount, color: 'var(--accent-primary)' },
                  ]}
                />
                <EditorialVerticalBarsCard
                  title={bi('Mật độ 94 tệp Python trên B01–B10', '94 Python files across B01–B10')}
                  subtitle={bi('Nhấn vào từng cột khối để mở Chi tiết & Đối chiếu facade.', 'Click any block column to inspect facade SHA and methods.')}
                  unit=" py"
                  items={snapshot.blocks.map((b) => ({
                    id: b.id,
                    label: b.id,
                    value: b.pythonFiles,
                    color:
                      b.comparison === 'MATCH_PREFIX'
                        ? 'var(--data-emerald)'
                        : b.comparison === 'DRIFT'
                          ? 'var(--data-coral)'
                          : 'var(--accent-primary)',
                    tooltip: `${b.id} (${b.name}): ${b.pythonFiles} Python files · ${b.comparison}`,
                    onClick: () => selectEntity({ type: 'BLOCK', id: b.id }, true),
                  }))}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
                {snapshot.blocks.map((b) => (
                  <SpotlightCard
                    key={`dep-${b.id}`}
                    onClick={() => selectEntity({ type: 'BLOCK', id: b.id }, true)}
                    className="p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-[18px] font-bold text-[var(--text-primary)]">{b.id}</span>
                      <span className="font-mono-tech text-[11.5px] text-[var(--text-muted)]">{b.layer}</span>
                    </div>
                    <div className="text-[13px] font-semibold text-[var(--text-primary)]">{b.name}</div>
                    <div className="pt-1.5 border-t border-[var(--border-hairline)] text-[12px]">
                      <span className="text-[var(--text-muted)]">{bi('Phụ thuộc: ', 'Deps: ')}</span>
                      <span className="font-mono-tech text-[11.5px] text-[var(--accent-kicker)] font-semibold">
                        {b.dependsOn.length > 0 ? b.dependsOn.join(' → ') : 'T1 ROOT'}
                      </span>
                    </div>
                  </SpotlightCard>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <OneNextActionStrip
        directive={bi(
          'Đối soát 4 facade DRIFT (B03/B04/B07/B08) và công bố bảng SHA-256 64 ký tự đầy đủ trên Hub :5174',
          'Reconcile 4 drifted facades (B03/B04/B07/B08) and publish 64-char SHA-256 seals on Hub :5174'
        )}
        detail={bi(
          'Xác nhận 350/351 Skill Cards khớp danh mục Master trước khi kích hoạt kiểm thử E2E lát cắt đầu tiên.',
          'Confirm the 350/351 Skill Card inventory delta prior to First Slice E2E execution.'
        )}
        primaryAction={{
          label: bi('Kiểm tra GAP03 (P0)', 'Inspect GAP03 (P0)'),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP03' }, true),
        }}
        secondaryAction={{
          label: bi('Mở Quy trình & Tri thức', 'Open Workflows & Knowledge'),
          onClick: () => navigate('M10_KNOWLEDGE'),
        }}
      />
    </div>
  );
};

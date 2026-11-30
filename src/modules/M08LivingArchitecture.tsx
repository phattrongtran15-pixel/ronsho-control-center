import React, { useMemo, useState } from 'react';
import { ArrowRight, Code2, Cpu, Database, FolderTree, GitFork, Layers, ZoomIn, ZoomOut } from 'lucide-react';
import { formatBytes, shortHash } from '../data/adapter';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  EditorialDonutCard,
  EditorialVerticalBarsCard,
  EvidenceLedgerCard,
  OneNextActionStrip,
  ReportMasthead,
  SpotlightCard,
  VerdictHero,
} from '../components/editorial/EditorialKit';
import { buildModuleSparkline24h } from '../components/editorial/sparkline';
import { MiniSparkline } from '../components/ui/Charts';
import { HashChip, StatusIndicator } from '../components/ui/Primitives';

type ArchMode = 'ARCHITECTURE_MAP' | 'DEPENDENCY_GRAPH' | 'PHYSICAL_INVENTORY' | 'AI_HOMES_SOURCE';

const MOTHER_FLOW_STAGES = [
  { id: '01', nameVi: 'Nhu cầu (Demand)', nameEn: 'Demand', module: 'M03_WORK' as const },
  { id: '02', nameVi: 'Sứ mệnh (Mission)', nameEn: 'Mission', module: 'M01_EXECUTIVE' as const },
  { id: '03', nameVi: 'Kết quả (Outcome)', nameEn: 'Outcome', module: 'M02_DECISIONS' as const },
  { id: '04', nameVi: 'Công việc (Work)', nameEn: 'Work', module: 'M03_WORK' as const },
  { id: '05', nameVi: 'Năng lực (Capability)', nameEn: 'Capability', module: 'M09_ASSETS' as const },
  { id: '06', nameVi: 'Tác nhân (Actor/Tool)', nameEn: 'Actor / Tool', module: 'M04_AI_FLEET' as const },
  { id: '07', nameVi: 'Thực thi (Execution)', nameEn: 'Execution', module: 'M06_RUNTIME_OPS' as const },
  { id: '08', nameVi: 'Bằng chứng (Evidence)', nameEn: 'Evidence', module: 'M09_ASSETS' as const },
  { id: '09', nameVi: 'Kiểm định (Verification)', nameEn: 'Verification', module: 'M07_VERIFICATION' as const },
  { id: '10', nameVi: 'Nghiệm thu (Acceptance)', nameEn: 'Acceptance', module: 'M02_DECISIONS' as const },
  { id: '11', nameVi: 'Học hỏi (Learning)', nameEn: 'Learning', module: 'M10_KNOWLEDGE' as const },
  { id: '12', nameVi: 'Tái sử dụng (Reuse)', nameEn: 'Reuse', module: 'M08_ARCHITECTURE' as const },
];

export const M08LivingArchitecture: React.FC = () => {
  const { locale, t, bi } = useI18n();
  const { snapshot, selection, selectEntity, navigate } = useControlCenter();
  const [mode, setMode] = useState<ArchMode>('ARCHITECTURE_MAP');
  const [zoom, setZoom] = useState(1);
  const [nodeSearch, setNodeSearch] = useState('');

  const modeLabels: Record<ArchMode, string> = {
    ARCHITECTURE_MAP: bi('Bản đồ C4', 'C4 Map'),
    DEPENDENCY_GRAPH: bi('Phụ thuộc', 'Deps'),
    PHYSICAL_INVENTORY: bi('Kiểm kê vật lý', 'Inventory'),
    AI_HOMES_SOURCE: bi('18 tuyến nguồn', '18 Routes'),
  };

  const fiveTierMemory = [
    { tier: 'M1', name: bi('Bộ đệm lượt hiện hành', 'Working Turn Cache'), owner: 'B04', role: bi('Ngữ cảnh ngắn hạn theo lượt hội thoại hiện hành.', 'Short-term active conversation turn context.') },
    { tier: 'M2', name: bi('Nén ngữ cảnh Sandwich', 'Session Sandwich Compression'), owner: 'B04', role: bi('Nén ngữ cảnh sandwich, chống tràn cửa sổ ngữ cảnh.', 'Sandwich compression preventing context overflow.') },
    { tier: 'M3', name: bi('Đồng bộ Delta đa bề mặt', 'Cross-Surface Epoch Delta'), owner: 'B04 / B07', role: bi('Đồng bộ delta giữa các phiên AI đa bề mặt.', 'Cross-surface publish_delta / poll_delta synchronization.') },
    { tier: 'M4', name: bi('Sổ cái chân lý Backplane', 'Canonical Backplane Ledger'), owner: 'B07', role: bi('aios.db (66.76 MB + WAL): sổ cái chân lý duy nhất.', 'aios.db (66.76 MB + WAL): single canonical truth ledger.') },
    { tier: 'M5', name: bi('Kỹ năng tái sử dụng & Kho', 'Distilled Reusable Skills & Vault'), owner: 'B08 / B09', role: bi('Tri thức 3AM đã kiểm định GP-07 và tài sản niêm phong.', 'GP-07 verified 3AM learning and sealed vault assets.') },
  ];

  const sixAiHomes = [
    { home: 'Claude Code (CLI / Desktop)', strength: bi('Kiến trúc, tái cấu trúc mã sâu, kiểm định chính sách', 'Architecture, deep refactoring, policy verification'), surface: 'CLI / APP', verified: bi('Quan sát phiên nguồn', 'Source session observed') },
    { home: 'Gemini Workspace / CLI', strength: bi('Cửa sổ ngữ cảnh 1M, đối chiếu tài liệu & đa phương tiện', '1M context window, document & multimedia verification'), surface: 'WEB / CLI', verified: bi('Quan sát phiên nguồn', 'Source session observed') },
    { home: 'ChatGPT / Codex', strength: bi('Thi công tác vụ độc lập, đối chiếu GP-07 khác họ', 'Independent execution & cross-family GP-07 review'), surface: 'APP / CLI', verified: bi('Quan sát phiên nguồn', 'Source session observed') },
    { home: 'Antigravity Agent', strength: bi('Tự động hóa tác vụ dài, giám sát sống còn', 'Long-horizon automation & liveness watch'), surface: 'APP', verified: bi('Quan sát phiên (Liên kết DEGRADED)', 'Observed (DEGRADED link)') },
    { home: 'RON-SHO Local Daemon', strength: bi('Watchdog vòng đời, dịch vụ nền cục bộ', 'Lifecycle watchdog & background local service'), surface: 'DAEMON', verified: bi('Quan sát tệp & tiến trình', 'File & process observed') },
    { home: 'Visual Lego / AI Studio', strength: bi('Thiết kế hệ thống trực quan & bàn giao frontend', 'Visual system design & frontend delivery'), surface: 'WEB', verified: 'Sandbox :8798 / :8814' },
  ];

  const isDemo = snapshot.meta.dataMode === 'DEMO';
  const matchCount = snapshot.blocks.filter((b) => b.comparison === 'MATCH_PREFIX').length;
  const driftCount = snapshot.blocks.filter((b) => b.comparison === 'DRIFT').length;
  const noPrefixCount = snapshot.blocks.filter((b) => b.comparison === 'NO_EXPLICIT_PREFIX_FOUND').length;
  const coreFiles24h = useMemo(
    () => buildModuleSparkline24h('core_blocks_files', snapshot.counts.pythonFilesInBlocks, snapshot.meta.captureAt),
    [snapshot.counts.pythonFilesInBlocks, snapshot.meta.captureAt]
  );

  const matchingBlockIds = useMemo(() => {
    const q = nodeSearch.trim().toLowerCase();
    if (!q) return new Set<string>();
    return new Set(
      snapshot.blocks
        .filter((b) => `${b.id} ${b.name} ${b.facade} ${b.methods.join(' ')}`.toLowerCase().includes(q))
        .map((b) => b.id)
    );
  }, [nodeSearch, snapshot.blocks]);

  return (
    <div className="space-y-5">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        title={t('mod.M08_ARCHITECTURE.title')}
        scope={bi(
          'Bản đồ 4 tầng T1-T4, 10 Core Blocks (B01-B10), 12 chặng Mother Flow và kiểm kê 94 tệp Python.',
          '4-layer T1-T4 blueprint, 10 Core Blocks (B01-B10), 12-stage Mother Flow, and 94 Python files.'
        )}
        summaryText={`RON-SHO Architecture · Core Blocks: 10 (94 py files, 10/10 AST & Git) · MATCH_PREFIX: ${matchCount} · DRIFT: ${driftCount} (B03/B04/B07/B08) · NO_PREFIX: ${noPrefixCount} (B09/B10) · AIOS.db: ${formatBytes(snapshot.counts.dbBytes)}`}
        primaryCta={{
          label: bi('Soi lệch SHA GAP03', 'Inspect GAP03 Drift'),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP03' }, true),
        }}
        extraActions={
          <div className="flex items-center border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {(
              [
                { id: 'ARCHITECTURE_MAP', label: modeLabels.ARCHITECTURE_MAP, icon: <Layers className="w-3.5 h-3.5" /> },
                { id: 'DEPENDENCY_GRAPH', label: modeLabels.DEPENDENCY_GRAPH, icon: <GitFork className="w-3.5 h-3.5" /> },
                { id: 'PHYSICAL_INVENTORY', label: modeLabels.PHYSICAL_INVENTORY, icon: <FolderTree className="w-3.5 h-3.5" /> },
                { id: 'AI_HOMES_SOURCE', label: modeLabels.AI_HOMES_SOURCE, icon: <Code2 className="w-3.5 h-3.5" /> },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap cursor-pointer ${
                  mode === m.id
                    ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {m.icon}
                <span className="hidden sm:inline">{m.label}</span>
              </button>
            ))}
          </div>
        }
      />

      {/* LAYER 2 · EXECUTIVE VERDICT HERO */}
      <VerdictHero
        watermark="C4"
        verdictTitle={bi(
          `10/10 Core Blocks đạt AST parse & Git tracked (${snapshot.counts.pythonFilesInBlocks} tệp Python), nhưng ${driftCount} facade (B03/B04/B07/B08) bị lệch SHA-256.`,
          `10/10 Core Blocks pass AST parse & Git tracking (${snapshot.counts.pythonFilesInBlocks} Python files), while ${driftCount} facades (B03/B04/B07/B08) show SHA-256 DRIFT.`
        )}
        verdictBody={bi(
          'B09 và B10 ở trạng thái NO_EXPLICIT_PREFIX_FOUND (không gán nhãn mismatch). Toàn bộ 9 Zone Contracts hiện diện vật lý; aios.db đạt 66.76 MB kèm WAL.',
          'B09 and B10 are strictly NO_EXPLICIT_PREFIX_FOUND (never labeled mismatch). All 9 Zone Contracts are physically present; aios.db measures 66.76 MB with WAL.'
        )}
        metaItems={[
          { label: bi('Tệp Python', 'Python files'), value: `${snapshot.counts.pythonFilesInBlocks} ${bi('tệp', 'files')}` },
          { label: 'aios.db', value: `${formatBytes(snapshot.counts.dbBytes)} + WAL` },
          { label: bi('Hợp đồng phân vùng', 'Zone contracts'), value: `${snapshot.counts.zoneContracts}/9 ${bi('hiện diện', 'present')}` },
        ]}
        primaryTile={{
          kicker: bi('10 Core Blocks (B01-B10)', '10 Core Blocks (B01-B10)'),
          value: snapshot.counts.coreBlocks,
          tone: 'neutral',
          chart: (
            <MiniSparkline
              data={coreFiles24h}
              label="Py 24h"
              isFixture={isDemo}
              metricLabel={bi('Tệp Python', 'Python files')}
              valueUnit="py"
              tone="neutral"
              ariaLabel={bi(
                `Xu hướng 24 giờ tệp Python trong 10 Core Blocks, hiện có ${snapshot.counts.pythonFilesInBlocks} tệp`,
                `Last 24 hours Core Blocks Python file inventory, currently ${snapshot.counts.pythonFilesInBlocks}`
              )}
            />
          ),
          subtext: bi(`${snapshot.counts.pythonFilesInBlocks} tệp py · 10/10 AST & Git`, `${snapshot.counts.pythonFilesInBlocks} py files · 10/10 AST & Git`),
          onClick: () => setMode('PHYSICAL_INVENTORY'),
        }}
        secondaryTile={{
          kicker: bi('Lệch Facade (GAP03)', 'Facade Drift (GAP03)'),
          value: driftCount,
          tone: 'alert',
          subtext: 'B03 · B04 · B07 · B08',
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP03' }, true),
        }}
        tertiaryTile={{
          kicker: bi('Tuyến API tĩnh', 'Static API routes'),
          value: snapshot.staticRoutes.length,
          tone: 'neutral',
          subtext: bi('Phân tích tĩnh từ mã nguồn', 'Static source analysis'),
          onClick: () => setMode('AI_HOMES_SOURCE'),
        }}
      />

      {/* MOTHER FLOW 12-STAGE ARCHITECTURAL RAIL (Moved from M01 for above-the-fold clarity) */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[var(--text-primary)]">
            {bi('Chuỗi vận hành 12 chặng (Mother Flow)', '12-stage Mother Flow architecture')}
          </span>
          <span className="md:hidden text-[12.5px] font-medium text-[var(--accent-kicker)]">
            {t('mobile.swipeSteps')}
          </span>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto snap-rail pb-1">
          {MOTHER_FLOW_STAGES.map((stage, idx) => (
            <React.Fragment key={stage.id}>
              <button
                type="button"
                onClick={() => navigate(stage.module)}
                className="snap-start shrink-0 min-h-[36px] px-3 py-1.5 bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[13px] font-medium text-[var(--text-primary)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <span className="font-mono-tech text-[12px] text-[var(--text-muted)] mr-1.5">{stage.id}</span>
                {locale === 'en' ? stage.nameEn : stage.nameVi}
              </button>
              {idx < MOTHER_FLOW_STAGES.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              )}
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('Toàn vẹn SHA-256 của 10 Core Blocks', '10 Core Blocks SHA-256 integrity')}
          subtitle={bi('4 MATCH_PREFIX, 4 DRIFT (GAP03) và 2 NO_EXPLICIT_PREFIX_FOUND (B09/B10).', '4 MATCH_PREFIX, 4 DRIFT (GAP03), and 2 NO_EXPLICIT_PREFIX_FOUND (B09/B10).')}
          centerValue={snapshot.blocks.length}
          centerLabel={bi('Khối', 'Blocks')}
          slices={[
            { label: 'MATCH_PREFIX', value: matchCount, color: 'var(--data-emerald)' },
            { label: 'DRIFT (GAP03)', value: driftCount, color: 'var(--data-coral)' },
            { label: 'NO PREFIX (B09/B10)', value: noPrefixCount, color: 'var(--accent-primary)' },
          ]}
        />

        <EditorialVerticalBarsCard
          title={bi('Mật độ 94 tệp Python trên B01-B10', '94 Python files across B01-B10')}
          subtitle={bi('Nhấn vào từng cột khối để mở Thanh soi đối chiếu facade và danh sách hàm.', 'Click any block column to open Contextual Inspector for facade SHA and methods.')}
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
      </section>

      {/* LAYER 4 · EVIDENCE LEDGER */}
      <EvidenceLedgerCard
        title={bi(`Khám phá kiến trúc (${modeLabels[mode]})`, `Architecture explorer (${modeLabels[mode]})`)}
        subtitle={bi('Sơ đồ khái niệm và đối chiếu nguồn vật lý E1/E2 (không phải đồ thị runtime sống).', 'Conceptual blueprint plus physical E1/E2 source inventory (not a live runtime graph).')}
        searchValue={mode === 'ARCHITECTURE_MAP' ? nodeSearch : undefined}
        onSearchChange={mode === 'ARCHITECTURE_MAP' ? setNodeSearch : undefined}
        searchPlaceholder={bi('Tìm khối hoặc hàm (vd: verify_gp07, B07)...', 'Search block or method (e.g. verify_gp07, B07)...')}
        rightControls={
          mode === 'ARCHITECTURE_MAP' ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(1))))}
                aria-label={bi('Thu nhỏ sơ đồ', 'Zoom out')}
                className="w-9 h-9 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-[13px] px-2 tabular-nums font-medium">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(1))))}
                aria-label={bi('Phóng to sơ đồ', 'Zoom in')}
                className="w-9 h-9 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          ) : undefined
        }
      >
        {/* MODE 1: 4-LAYER ARCHITECTURE MAP + 5-TIER MEMORY */}
        {mode === 'ARCHITECTURE_MAP' && (
          <div className="p-4 sm:p-5 space-y-5">
            <div className="overflow-x-auto bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4">
              <div style={{ width: `${Math.round(100 * zoom)}%`, minWidth: '720px' }} className="space-y-3.5 transition-[width] duration-150">
                {/* T4 */}
                <div className="p-4 bg-[var(--bg-elevated)] border border-[var(--accent-primary)]" style={{ borderLeft: '3px solid var(--accent-primary)' }}>
                  <div className="flex items-center justify-between gap-2 flex-wrap text-[13px]">
                    <span className="font-bold text-[var(--accent-kicker)]">
                      {bi('T4: Chủ quyền con người (Human Sovereignty)', 'T4: Human Sovereignty')}
                    </span>
                    <span className="text-[var(--text-secondary)]">Ron · Master §0.2 C1 · Fail-Closed</span>
                  </div>
                  <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                    {bi('Định hướng chiến lược, phê duyệt quyết định tối cao (OW11), mở khóa cổng Q0 và ký nghiệm thu E5.', 'Strategic direction, sovereign approvals (OW11), Q0 clearance, and E5 acceptance.')}
                  </p>
                </div>

                {/* T3 */}
                <div className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2">
                  <div className="text-[13px] font-bold text-[var(--text-primary)]">
                    {bi('T3: Ứng dụng & Quy trình (Tool → Skill → Node → Flow → Feature)', 'T3: Application & Workflow (Tool → Skill → Node → Flow → Feature)')}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[12.5px] font-medium">
                    {[
                      bi('37 công cụ (13 MCP)', '37 Tools (13 MCP)'),
                      '350 Skill Cards',
                      'K-Node Schema',
                      '24 OWs',
                      bi('11 phân khu', '11 Modules'),
                    ].map((item) => (
                      <div key={item} className="px-2.5 py-2 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                        {item}
                      </div>
                    ))}
                  </div>
                </div>

                {/* T2 */}
                <div className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2.5">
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
                            className={`p-3 text-left border transition-colors cursor-pointer ${
                              highlighted
                                ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                                : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-tech font-bold text-[13px] text-[var(--text-primary)]">{b.id}</span>
                              <StatusIndicator
                                label={b.comparison === 'MATCH_PREFIX' ? 'MATCH' : b.comparison === 'DRIFT' ? 'DRIFT' : 'NO PREFIX'}
                                level={level}
                              />
                            </div>
                            <div className="text-[13.5px] font-semibold text-[var(--text-primary)] mt-1">{b.name}</div>
                            <div className="font-mono-tech text-[12px] text-[var(--text-muted)] mt-1">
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
                  className="p-4 bg-[var(--bg-elevated)] border border-[var(--data-emerald)] cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[13px] font-bold text-[var(--data-emerald)] flex items-center gap-1.5">
                      <Database className="w-4 h-4" /> {bi('T1: Chân lý vật lý (B07 Backplane & aios.db)', 'T1: Physical Truth (B07 Backplane & aios.db)')}
                    </span>
                    <StatusIndicator label="B07 DRIFT (GAP03)" level="critical" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[13px] tabular-nums">
                    <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      aios.db · {formatBytes(snapshot.counts.dbBytes)} · WAL
                    </div>
                    <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      {bi('28 bảng & góc nhìn logic', '28 Logical Tables/Views')}
                    </div>
                    <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      B07 · 14 py · 26 {bi('hàm', 'methods')}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 5-Tier Memory Strip */}
            <div className="space-y-2.5">
              <div className="text-[13px] font-semibold text-[var(--text-muted)]">
                {bi('Kiến trúc bộ nhớ 5 tầng (5-Tier Memory)', '5-Tier Memory engine')}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
                {fiveTierMemory.map((m) => (
                  <div key={m.tier} className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1.5">
                    <div className="flex items-center justify-between font-mono-tech text-[12px]">
                      <span className="font-bold text-[var(--accent-kicker)]">{m.tier}</span>
                      <span className="text-[var(--text-muted)]">{m.owner}</span>
                    </div>
                    <div className="text-[13.5px] font-bold text-[var(--text-primary)] leading-snug">{m.name}</div>
                    <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{m.role}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* MODE 2: DEPENDENCY GRAPH */}
        {mode === 'DEPENDENCY_GRAPH' && (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            {snapshot.blocks.map((b) => (
              <SpotlightCard
                key={`dep-${b.id}`}
                onClick={() => selectEntity({ type: 'BLOCK', id: b.id }, true)}
                className="p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-[20px] font-bold text-[var(--text-primary)]">{b.id}</span>
                  <span className="font-mono-tech text-[12px] text-[var(--text-muted)]">{b.layer}</span>
                </div>
                <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">{b.name}</div>
                <div className="pt-2 border-t border-[var(--border-hairline)] text-[12.5px]">
                  <span className="text-[var(--text-muted)]">{bi('Phụ thuộc: ', 'Deps: ')}</span>
                  <span className="font-mono-tech text-[12px] text-[var(--accent-kicker)] font-semibold">
                    {b.dependsOn.length > 0 ? b.dependsOn.join(' → ') : 'T1 ROOT'}
                  </span>
                </div>
              </SpotlightCard>
            ))}
          </div>
        )}

        {/* MODE 3: PHYSICAL INVENTORY & 9 ZONE CONTRACTS */}
        {mode === 'PHYSICAL_INVENTORY' && (
          <div className="space-y-4">
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px] min-w-[820px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12.5px] font-semibold text-[var(--text-muted)]">
                    <th className="py-3 px-4">{bi('Khối lõi', 'Block')}</th>
                    <th className="py-3 px-3">{bi('Đường dẫn Facade', 'Facade path')}</th>
                    <th className="py-3 px-3 text-right">Py</th>
                    <th className="py-3 px-3">{bi('Tiền tố kỳ vọng', 'Expected prefix')}</th>
                    <th className="py-3 px-3">SHA-256</th>
                    <th className="py-3 px-4 text-right">{bi('Đối chiếu', 'Comparison')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {snapshot.blocks.map((b) => (
                    <tr
                      key={`inv-${b.id}`}
                      onClick={() => selectEntity({ type: 'BLOCK', id: b.id }, true)}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-bold text-[var(--text-primary)] whitespace-nowrap">
                        <span className="font-mono-tech text-[12.5px] mr-1.5">{b.id}</span>
                        {b.name}
                      </td>
                      <td className="py-2.5 px-3 font-mono-tech text-[12px] text-[var(--text-secondary)]">{b.facade}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{b.pythonFiles}</td>
                      <td className="py-2.5 px-3 font-mono-tech text-[12px] text-[var(--text-muted)]">
                        {b.expectedPrefix || 'NO_EXPLICIT_PREFIX'}
                      </td>
                      <td className="py-2.5 px-3">
                        <HashChip hash={b.sha256} length={12} />
                      </td>
                      <td className="py-2.5 px-4 text-right">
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

            <div className="md:hidden divide-y divide-[var(--border-hairline)]">
              {snapshot.blocks.map((b) => (
                <button
                  key={`m-inv-${b.id}`}
                  type="button"
                  onClick={() => selectEntity({ type: 'BLOCK', id: b.id }, true)}
                  className="w-full p-4 text-left space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[12.5px] font-bold text-[var(--text-primary)]">{b.id} · {b.pythonFiles} py</span>
                    <StatusIndicator
                      label={b.comparison === 'MATCH_PREFIX' ? 'MATCH' : b.comparison === 'DRIFT' ? 'DRIFT' : 'NO PREFIX'}
                      level={b.comparison === 'MATCH_PREFIX' ? 'nominal' : b.comparison === 'DRIFT' ? 'critical' : 'warning'}
                    />
                  </div>
                  <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">{b.name}</div>
                  <div className="font-mono-tech text-[12px] text-[var(--text-muted)] truncate">
                    SHA {shortHash(b.sha256, 14)}
                  </div>
                </button>
              ))}
            </div>

            <div className="p-4 border-t border-[var(--border-hairline)] space-y-2.5">
              <div className="text-[13px] font-semibold text-[var(--text-muted)]">
                {bi('9 hợp đồng phân vùng (9/9 hiện diện)', '9 Zone Contracts (9/9 present)')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono-tech text-[12.5px]">
                {snapshot.zoneContracts.map((zone) => (
                  <div
                    key={zone}
                    className="px-3 py-2 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between"
                  >
                    <span className="text-[var(--text-primary)]">{zone}</span>
                    <span className="text-[12px] text-[var(--data-emerald)] font-bold">
                      {bi('HIỆN DIỆN', 'PRESENT')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* MODE 4: 6 AI HOMES & 18 STATIC ROUTES */}
        {mode === 'AI_HOMES_SOURCE' && (
          <div className="p-4 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {sixAiHomes.map((ai) => (
                <div key={ai.home} className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[14px] text-[var(--text-primary)] flex items-center gap-1.5">
                      <Cpu className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                      {ai.home}
                    </span>
                    <span className="font-mono-tech text-[12px] text-[var(--text-muted)]">{ai.surface}</span>
                  </div>
                  <p className="text-[13px] text-[var(--text-secondary)]">{ai.strength}</p>
                  <div className="text-[12.5px] text-[var(--text-muted)]">{ai.verified}</div>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto border border-[var(--border-hairline)]">
              <table className="w-full text-left border-collapse text-[13px] min-w-[680px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12.5px] font-semibold text-[var(--text-muted)]">
                    <th className="py-2.5 px-3">{bi('Phương thức & Tuyến', 'Method & route')}</th>
                    <th className="py-2.5 px-3">{bi('Tệp nguồn & Dòng', 'Source file & line')}</th>
                    <th className="py-2.5 px-3">{bi('Cổng thẩm quyền', 'Authority gate')}</th>
                    <th className="py-2.5 px-3 text-right">{bi('Trạng thái kiểm toán', 'Audit status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] text-[12.5px]">
                  {snapshot.staticRoutes.map((r) => (
                    <tr key={`${r.source}-${r.line}`} className="hover:bg-[var(--bg-hover)]">
                      <td className="py-2 px-3 font-mono-tech text-[12px] text-[var(--text-primary)]">
                        <span className={r.method === 'POST' ? 'text-[var(--accent-kicker)] font-bold' : 'text-[var(--data-emerald)] font-bold'}>
                          {r.method}
                        </span>{' '}
                        {r.route}
                      </td>
                      <td className="py-2 px-3 font-mono-tech text-[12px] text-[var(--text-secondary)]">{r.source}:{r.line}</td>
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
        )}
      </EvidenceLedgerCard>

      {/* LAYER 5 · ONE NEXT ACTION */}
      <OneNextActionStrip
        directive={bi(
          'Đối soát 4 facade DRIFT (B03/B04/B07/B08) và công bố tiền tố SHA chuẩn cho B09/B10',
          'Reconcile 4 drifted facades (B03/B04/B07/B08) and publish reference SHA prefixes for B09/B10'
        )}
        detail={bi(
          'Cập nhật Master Blueprint hoặc tái đóng băng hash vật lý trước khi chuyển sang kiểm thử E2E lát cắt 1.',
          'Update Master Blueprint or re-freeze physical SHA seals prior to First Slice E2E execution.'
        )}
        primaryAction={{
          label: bi('Soi GAP03 (P0)', 'Inspect GAP03 (P0)'),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP03' }, true),
        }}
        secondaryAction={{
          label: bi('Mở Thư viện tài sản (M09)', 'Open Asset Library (M09)'),
          onClick: () => navigate('M09_ASSETS'),
        }}
      />
    </div>
  );
};

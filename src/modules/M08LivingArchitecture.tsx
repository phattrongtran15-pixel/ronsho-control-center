import React, { useMemo, useState } from 'react';
import { ChevronRight, Code2, Cpu, Database, FolderTree, GitFork, Layers, ZoomIn, ZoomOut } from 'lucide-react';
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
import { HashChip, StatusIndicator } from '../components/ui/Primitives';

type ArchMode = 'ARCHITECTURE_MAP' | 'DEPENDENCY_GRAPH' | 'PHYSICAL_INVENTORY' | 'AI_HOMES_SOURCE';

export const M08LivingArchitecture: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, selection, selectEntity, navigate } = useControlCenter();
  const [mode, setMode] = useState<ArchMode>('ARCHITECTURE_MAP');
  const [zoom, setZoom] = useState(1);
  const [nodeSearch, setNodeSearch] = useState('');

  const fiveTierMemory = [
    { tier: 'M1', name: 'Working Turn Cache', owner: 'B04', role: bi('Ngữ cảnh ngắn hạn theo lượt hội thoại hiện hành.', 'Short-term active conversation turn context.') },
    { tier: 'M2', name: 'Session Sandwich Compression', owner: 'B04', role: bi('Nén ngữ cảnh sandwich, chống tràn context window.', 'Sandwich compression preventing context overflow.') },
    { tier: 'M3', name: 'Cross-Surface Epoch Delta', owner: 'B04 / B07', role: bi('Đồng bộ delta giữa các phiên AI đa bề mặt.', 'Cross-surface publish_delta / poll_delta synchronization.') },
    { tier: 'M4', name: 'Canonical Backplane Ledger', owner: 'B07', role: bi('AIOS.db (66.76 MB + WAL) — sổ cái chân lý duy nhất.', 'AIOS.db (66.76 MB + WAL) — single canonical truth ledger.') },
    { tier: 'M5', name: 'Distilled Reusable Skills & Vault', owner: 'B08 / B09', role: bi('Tri thức 3AM đã kiểm định GP-07 và tài sản niêm phong.', 'GP-07 verified 3AM learning and sealed vault assets.') },
  ];

  const sixAiHomes = [
    { home: 'Claude Code (CLI / Desktop)', strength: bi('Kiến trúc, tái cấu trúc mã sâu, kiểm định chính sách', 'Architecture, deep refactoring, policy verification'), surface: 'CLI / APP', verified: bi('Quan sát phiên nguồn', 'Source session observed') },
    { home: 'Gemini Workspace / CLI', strength: bi('Cửa sổ ngữ cảnh 1M, đối chiếu tài liệu & đa phương tiện', '1M context window, document & multimedia verification'), surface: 'WEB / CLI', verified: bi('Quan sát phiên nguồn', 'Source session observed') },
    { home: 'ChatGPT / Codex', strength: bi('Thi công tác vụ độc lập, đối chiếu GP-07 khác họ', 'Independent execution & cross-family GP-07 review'), surface: 'APP / CLI', verified: bi('Quan sát phiên nguồn', 'Source session observed') },
    { home: 'Antigravity Agent', strength: bi('Tự động hóa tác vụ dài, giám sát sống còn', 'Long-horizon automation & liveness watch'), surface: 'APP', verified: bi('Quan sát phiên (DEGRADED link)', 'Observed (DEGRADED link)') },
    { home: 'RON-SHO Local Daemon', strength: bi('Watchdog vòng đời, dịch vụ nền cục bộ', 'Lifecycle watchdog & background local service'), surface: 'DAEMON', verified: bi('Quan sát file & process', 'File & process observed') },
    { home: 'Visual Lego / AI Studio', strength: bi('Thiết kế hệ thống trực quan & bàn giao frontend', 'Visual system design & frontend delivery'), surface: 'WEB', verified: 'Sandbox :8798 / :8814' },
  ];

  const matchCount = snapshot.blocks.filter((b) => b.comparison === 'MATCH_PREFIX').length;
  const driftCount = snapshot.blocks.filter((b) => b.comparison === 'DRIFT').length;
  const noPrefixCount = snapshot.blocks.filter((b) => b.comparison === 'NO_EXPLICIT_PREFIX_FOUND').length;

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
    <div className="space-y-6">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        code="RPT-08"
        category={bi('KIẾN TRÚC HỆ THỐNG · T1–T4 & 10 CORE BLOCKS', 'LIVING ARCHITECTURE · T1–T4 & 10 CORE BLOCKS')}
        title={t('mod.M08_ARCHITECTURE.title')}
        scope={bi(
          'Bản đồ 4 tầng T1–T4, 10 Core Blocks (B01–B10), Bộ nhớ 5 tầng, 9 Zone Contracts và kiểm kê 94 file Python. Không tự tạo Block 11; tách rõ B09/B10 chưa có tiền tố công bố.',
          '4-layer T1–T4 blueprint, 10 Core Blocks (B01–B10), 5-Tier Memory, 9 Zone Contracts, and 94 Python files. Never invents Block 11; distinguishes B09/B10 no-prefix status.'
        )}
        summaryText={`RON-SHO RPT-08 Architecture · Core Blocks: 10 (94 py files, 10/10 AST & Git) · MATCH_PREFIX: ${matchCount} · DRIFT: ${driftCount} (B03/B04/B07/B08) · NO_PREFIX: ${noPrefixCount} (B09/B10) · AIOS.db: ${formatBytes(snapshot.counts.dbBytes)}`}
        extraActions={
          <div className="flex items-center border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {(
              [
                { id: 'ARCHITECTURE_MAP', label: 'C4 Map', icon: <Layers className="w-3.5 h-3.5" /> },
                { id: 'DEPENDENCY_GRAPH', label: 'Deps', icon: <GitFork className="w-3.5 h-3.5" /> },
                { id: 'PHYSICAL_INVENTORY', label: 'Inventory', icon: <FolderTree className="w-3.5 h-3.5" /> },
                { id: 'AI_HOMES_SOURCE', label: '18 Routes', icon: <Code2 className="w-3.5 h-3.5" /> },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`h-10 px-2.5 sm:px-3 inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap ${
                  mode === m.id
                    ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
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
          '10/10 Core Blocks đạt AST parse & Git tracked (94 file Python), nhưng 4 facade (B03/B04/B07/B08) bị DRIFT SHA-256.',
          '10/10 Core Blocks pass AST parse & Git tracking (94 Python files), while 4 facades (B03/B04/B07/B08) exhibit SHA-256 DRIFT.'
        )}
        verdictBody={bi(
          'B09 và B10 ở trạng thái NO_EXPLICIT_PREFIX_FOUND (không gán nhãn mismatch). Toàn bộ 9 Zone Contracts hiện diện vật lý; AIOS.db đạt 66.76 MB kèm WAL.',
          'B09 and B10 are strictly NO_EXPLICIT_PREFIX_FOUND (never labeled mismatch). All 9 Zone Contracts are physically present; AIOS.db measures 66.76 MB with WAL.'
        )}
        metaItems={[
          { label: 'PYTHON FILES', value: `${snapshot.counts.pythonFilesInBlocks} FILES` },
          { label: 'AIOS.DB', value: `${formatBytes(snapshot.counts.dbBytes)} + WAL` },
          { label: 'ZONE CONTRACTS', value: `${snapshot.counts.zoneContracts}/9 PRESENT` },
        ]}
        primaryTile={{
          kicker: bi('10 CORE BLOCKS (B01–B10)', '10 CORE BLOCKS (B01–B10)'),
          value: snapshot.counts.coreBlocks,
          subtext: `${snapshot.counts.pythonFilesInBlocks} py · 10/10 AST & Git tracked`,
        }}
        secondaryTile={{
          kicker: bi('FACADE DRIFT (GAP03)', 'FACADE DRIFT (GAP03)'),
          value: driftCount,
          subtext: 'B03 · B04 · B07 · B08',
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP03' }, true),
        }}
        tertiaryTile={{
          kicker: bi('STATIC API ROUTES', 'STATIC API ROUTES'),
          value: snapshot.staticRoutes.length,
          subtext: bi('Phân tích tĩnh từ mã nguồn', 'Static source analysis'),
          onClick: () => setMode('AI_HOMES_SOURCE'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY (Integrity Donut + 10-Column Python File Vertical Bar Chart) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('TOÀN VẸN SHA-256 CỦA 10 CORE BLOCKS', '10 CORE BLOCKS · SHA-256 INTEGRITY')}
          subtitle={bi('4 MATCH_PREFIX, 4 DRIFT (GAP03) và 2 NO_EXPLICIT_PREFIX_FOUND (B09/B10).', '4 MATCH_PREFIX, 4 DRIFT (GAP03), and 2 NO_EXPLICIT_PREFIX_FOUND (B09/B10).')}
          centerValue={snapshot.blocks.length}
          centerLabel="BLOCKS"
          slices={[
            { label: 'MATCH_PREFIX', value: matchCount, color: 'var(--data-emerald)' },
            { label: 'DRIFT (GAP03)', value: driftCount, color: 'var(--data-coral)' },
            { label: 'NO PREFIX (B09/B10)', value: noPrefixCount, color: 'var(--accent-primary)' },
          ]}
        />

        <EditorialVerticalBarsCard
          title={bi('MẬT ĐỘ 94 FILE PYTHON TRÊN B01–B10', '94 PYTHON FILES ACROSS B01–B10')}
          subtitle={bi('Nhấn vào từng cột Block để mở Contextual Inspector đối chiếu facade và danh sách method.', 'Click any block column to open Contextual Inspector for facade SHA and methods.')}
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

      {/* LAYER 4 · EVIDENCE LEDGER (4 Interactive Modes) */}
      <EvidenceLedgerCard
        title={bi(`KHÁM PHÁ KIẾN TRÚC (${mode})`, `ARCHITECTURE EXPLORER (${mode})`)}
        subtitle={bi('Sơ đồ khái niệm + khớp nguồn vật lý E1/E2 (không phải đồ thị runtime sống).', 'Conceptual blueprint + physical E1/E2 source inventory (not a live runtime graph).')}
        searchValue={mode === 'ARCHITECTURE_MAP' ? nodeSearch : undefined}
        onSearchChange={mode === 'ARCHITECTURE_MAP' ? setNodeSearch : undefined}
        searchPlaceholder={bi('Tìm Block hoặc method (vd: verify_gp07, B07)...', 'Search block or method (e.g. verify_gp07, B07)...')}
        rightControls={
          mode === 'ARCHITECTURE_MAP' ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(1))))}
                aria-label="Zoom out"
                className="w-9 h-9 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)]"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="font-mono-tech text-[11px] px-2 tabular-nums">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(1))))}
                aria-label="Zoom in"
                className="w-9 h-9 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)]"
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
                  <div className="flex items-center justify-between gap-2 flex-wrap font-mono-tech text-[11px]">
                    <span className="font-bold text-[var(--accent-kicker)]">T4 — HUMAN SOVEREIGNTY</span>
                    <span className="text-[var(--text-secondary)]">Ron · Master §0.2 C1 · Fail-Closed</span>
                  </div>
                  <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                    {bi('Định hướng chiến lược, phê duyệt quyết định tối cao (OW11), mở khóa cổng Q0, và ký nghiệm thu E5.', 'Strategic direction, sovereign approvals (OW11), Q0 clearance, and E5 acceptance.')}
                  </p>
                </div>

                {/* T3 */}
                <div className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2">
                  <div className="font-mono-tech text-[11px] font-bold text-[var(--text-primary)]">
                    T3 — APPLICATION & WORKFLOW (TOOL → SKILL → NODE → FLOW → FEATURE)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono-tech text-[11px]">
                    {['37 Tools (13 MCP)', '350 Skill Cards', 'K-Node Schema', '24 OWs', '11 Modules'].map((item) => (
                      <div key={item} className="px-2.5 py-2 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                        {item}
                      </div>
                    ))}
                  </div>
                </div>

                {/* T2 */}
                <div className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2.5">
                  <div className="font-mono-tech text-[11px] font-bold text-[var(--text-primary)]">
                    T2 — CORE ENGINE (9 CORE BLOCKS)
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
                            className={`p-3 text-left border transition-colors ${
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
                            <div className="text-[13px] font-semibold text-[var(--text-primary)] mt-1">{b.name}</div>
                            <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] mt-1">
                              {b.pythonFiles} py · {b.methods.length} methods · {shortHash(b.sha256, 8)}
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
                    <span className="font-mono-tech text-[11px] font-bold text-[var(--data-emerald)] flex items-center gap-1.5">
                      <Database className="w-4 h-4" /> T1 — PHYSICAL TRUTH (B07 BACKPLANE & AIOS.DB)
                    </span>
                    <StatusIndicator label="B07 DRIFT (GAP03)" level="critical" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono-tech text-[12px]">
                    <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      AIOS.db · {formatBytes(snapshot.counts.dbBytes)} · WAL
                    </div>
                    <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      28 Logical Tables/Views
                    </div>
                    <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      B07 · 14 py · 26 methods
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 5-Tier Memory Strip */}
            <div className="space-y-2.5">
              <div className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                {bi('KIẾN TRÚC BỘ NHỚ 5 TẦNG (5-TIER MEMORY)', '5-TIER MEMORY ENGINE')}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
                {fiveTierMemory.map((m) => (
                  <div key={m.tier} className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1.5">
                    <div className="flex items-center justify-between font-mono-tech text-[11px]">
                      <span className="font-bold text-[var(--accent-kicker)]">{m.tier}</span>
                      <span className="text-[var(--text-muted)]">{m.owner}</span>
                    </div>
                    <div className="text-[13.5px] font-bold text-[var(--text-primary)] leading-snug">{m.name}</div>
                    <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">{m.role}</p>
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
                  <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">{b.layer}</span>
                </div>
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">{b.name}</div>
                <div className="pt-2 border-t border-[var(--border-hairline)] font-mono-tech text-[11.5px]">
                  <span className="text-[var(--text-muted)]">Deps: </span>
                  <span className="text-[var(--accent-kicker)] font-semibold">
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
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[11px] uppercase text-[var(--text-muted)]">
                    <th className="py-3 px-4">Block</th>
                    <th className="py-3 px-3">Facade Path</th>
                    <th className="py-3 px-3 text-right">Py</th>
                    <th className="py-3 px-3">Expected Prefix</th>
                    <th className="py-3 px-3">Physical SHA-256</th>
                    <th className="py-3 px-4 text-right">Comparison</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {snapshot.blocks.map((b) => (
                    <tr
                      key={`inv-${b.id}`}
                      onClick={() => selectEntity({ type: 'BLOCK', id: b.id }, true)}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-mono-tech font-bold text-[var(--text-primary)] whitespace-nowrap">
                        {b.id} · {b.name}
                      </td>
                      <td className="py-2.5 px-3 font-mono-tech text-[11.5px] text-[var(--text-secondary)]">{b.facade}</td>
                      <td className="py-2.5 px-3 font-mono-tech text-right tabular-nums">{b.pythonFiles}</td>
                      <td className="py-2.5 px-3 font-mono-tech text-[11.5px] text-[var(--text-muted)]">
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
                    <span className="font-mono-tech text-[12px] font-bold text-[var(--text-primary)]">{b.id} · {b.pythonFiles} py</span>
                    <StatusIndicator
                      label={b.comparison === 'MATCH_PREFIX' ? 'MATCH' : b.comparison === 'DRIFT' ? 'DRIFT' : 'NO PREFIX'}
                      level={b.comparison === 'MATCH_PREFIX' ? 'nominal' : b.comparison === 'DRIFT' ? 'critical' : 'warning'}
                    />
                  </div>
                  <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">{b.name}</div>
                  <div className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
                    SHA {shortHash(b.sha256, 14)}
                  </div>
                </button>
              ))}
            </div>

            <div className="p-4 border-t border-[var(--border-hairline)] space-y-2.5">
              <div className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                9 ZONE CONTRACTS (9/9 PRESENT)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono-tech text-[12px]">
                {snapshot.zoneContracts.map((zone) => (
                  <div
                    key={zone}
                    className="px-3 py-2 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between"
                  >
                    <span className="text-[var(--text-primary)]">{zone}</span>
                    <span className="text-[10.5px] text-[var(--data-emerald)] font-bold">PRESENT</span>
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
                    <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">{ai.surface}</span>
                  </div>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">{ai.strength}</p>
                  <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">{ai.verified}</div>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto border border-[var(--border-hairline)]">
              <table className="w-full text-left border-collapse text-[12.5px] min-w-[680px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[11px] uppercase text-[var(--text-muted)]">
                    <th className="py-2.5 px-3">Method & Route</th>
                    <th className="py-2.5 px-3">Source File & Line</th>
                    <th className="py-2.5 px-3">Authority Gate</th>
                    <th className="py-2.5 px-3 text-right">Audit Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] font-mono-tech text-[11.5px]">
                  {snapshot.staticRoutes.map((r) => (
                    <tr key={`${r.source}-${r.line}`} className="hover:bg-[var(--bg-hover)]">
                      <td className="py-2 px-3 text-[var(--text-primary)]">
                        <span className={r.method === 'POST' ? 'text-[var(--accent-kicker)] font-bold' : 'text-[var(--data-emerald)] font-bold'}>
                          {r.method}
                        </span>{' '}
                        {r.route}
                      </td>
                      <td className="py-2 px-3 text-[var(--text-secondary)]">{r.source}:{r.line}</td>
                      <td className="py-2 px-3">
                        <StatusIndicator
                          label={r.authorityGate}
                          level={r.authorityGate === 'PROTECTED_MUTATION' ? 'warning' : 'nominal'}
                        />
                      </td>
                      <td className="py-2 px-3 text-right text-[var(--text-muted)]">
                        {r.observedInAudit ? 'GET OBSERVED' : 'SOURCE ONLY'}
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
          label: bi('Inspect GAP03 (P0)', 'Inspect GAP03 (P0)'),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP03' }, true),
        }}
        secondaryAction={{
          label: bi('Mở Thư viện Tài sản (M09)', 'Open Asset Library (M09)'),
          onClick: () => navigate('M09_ASSETS'),
        }}
      />
    </div>
  );
};

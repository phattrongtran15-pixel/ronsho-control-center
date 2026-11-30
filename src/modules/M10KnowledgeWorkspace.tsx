import React, { useMemo, useState } from 'react';
import { BookOpen, FileCheck2, Layers, Workflow } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  EditorialDonutCard,
  EditorialHorizontalBarsCard,
  EvidenceLedgerCard,
  OneNextActionStrip,
  ReportMasthead,
  SpotlightCard,
  VerdictHero,
} from '../components/editorial/EditorialKit';
import { buildModuleSparkline24h } from '../components/editorial/sparkline';
import { MiniSparkline } from '../components/ui/Charts';
import { HashChip, StatusIndicator } from '../components/ui/Primitives';

const HANDOVER_FILES = [
  { file: 'docs/README.md', purposeVi: 'Tổng quan sản phẩm, phạm vi và hướng dẫn khởi động nhanh.', purposeEn: 'Product overview, scope, and quick-start guide.' },
  { file: 'docs/SPEC.md', purposeVi: 'Đặc tả sản phẩm đầy đủ 11 phân khu, kiến trúc 4 tầng và luồng liên kết.', purposeEn: 'Full specification across 11 modules, 4 layers, and cross-links.' },
  { file: 'docs/DESIGN_SYSTEM.md', purposeVi: 'Quy chuẩn Swiss High-Contrast Mission Control, bảng màu và typography.', purposeEn: 'Swiss High-Contrast Mission Control constitution, palettes, and typography.' },
  { file: 'docs/DESIGN_TOKENS.json', purposeVi: 'Token màu sắc, cỡ chữ (px), khoảng cách và mật độ hiển thị.', purposeEn: 'Color, typography, spacing, and adaptive density tokens.' },
  { file: 'docs/COMPONENT_REGISTRY.json', purposeVi: 'Danh mục component tái sử dụng, trạng thái và khả năng truy cập.', purposeEn: 'Reusable component registry, variants, states, and accessibility.' },
  { file: 'docs/DATA_CONTRACT.json', purposeVi: 'Hợp đồng nguồn /report.json, /health, PHYSICAL_AUDIT và quy tắc UNKNOWN.', purposeEn: 'Data contracts for /report.json, /health, PHYSICAL_AUDIT, and UNKNOWN rules.' },
  { file: 'docs/RESPONSIVE_SPEC.json', purposeVi: 'Quy chuẩn kích thước 390-2560px, thu phóng 100-150% và tối ưu di động.', purposeEn: 'Responsive matrix from 390px mobile to 2560px ultrawide.' },
  { file: 'docs/EVIDENCE.md', purposeVi: 'Kết quả chạy unit test, biên dịch và kiểm chứng trình duyệt thực tế.', purposeEn: 'Unit test, build, and real-browser verification evidence.' },
  { file: 'docs/RUNBOOK.md', purposeVi: 'Hướng dẫn chạy cục bộ, kết nối sandbox 8814, nâng cấp và rollback.', purposeEn: 'Local runbook, sandbox 8814 connection, upgrade, and rollback.' },
  { file: 'docs/MANIFEST.json', purposeVi: 'Bảng kê phiên bản v0.1-candidate, đường dẫn tệp và SHA-256 thực đo.', purposeEn: 'v0.1-candidate artifact manifest with verified SHA-256 checksums.' },
  { file: 'docs/CHANGELOG.md', purposeVi: 'Lịch sử thay đổi và danh mục sai lệch so với baseline tham chiếu.', purposeEn: 'Change log and deviation ledger vs reference baseline.' },
];

export const M10KnowledgeWorkspace: React.FC = () => {
  const { locale, t, bi } = useI18n();
  const { snapshot, selection, selectEntity, navigate } = useControlCenter();
  const [activeTab, setActiveTab] = useState<'DOCS' | 'WORKFLOWS' | 'HANDOVER'>('WORKFLOWS');
  const [selectedDocId, setSelectedDocId] = useState(snapshot.knowledgeDocs[0]?.id || '');
  const [docSearch, setDocSearch] = useState('');
  const [cycleFilter, setCycleFilter] = useState('ALL');
  const [firstSliceOnly, setFirstSliceOnly] = useState(false);

  const cycles = useMemo(
    () => Array.from(new Set(snapshot.workflows.map((w) => w.macroCycle))),
    [snapshot.workflows]
  );

  const isDemo = snapshot.meta.dataMode === 'DEMO';
  const firstSliceCount = snapshot.workflows.filter((w) => w.inFirstSlice).length;
  const p0OwCount = snapshot.workflows.filter((w) => w.priority === 'P0').length;
  const workflows24h = useMemo(
    () => buildModuleSparkline24h('workflow_contracts', snapshot.workflows.length, snapshot.meta.captureAt),
    [snapshot.workflows.length, snapshot.meta.captureAt]
  );

  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return snapshot.knowledgeDocs;
    return snapshot.knowledgeDocs.filter((d) =>
      `${d.title} ${d.category} ${d.summary} ${d.sections.map((s) => s.body).join(' ')}`.toLowerCase().includes(q)
    );
  }, [docSearch, snapshot.knowledgeDocs]);

  const activeDoc =
    filteredDocs.find((d) => d.id === selectedDocId) || filteredDocs[0] || snapshot.knowledgeDocs[0];

  const filteredWorkflows = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return snapshot.workflows.filter((ow) => {
      if (cycleFilter !== 'ALL' && ow.macroCycle !== cycleFilter) return false;
      if (firstSliceOnly && !ow.inFirstSlice) return false;
      if (q && !`${ow.workflowId} ${ow.name} ${ow.macroCycle} ${ow.gap} ${ow.responsibleRole}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [snapshot.workflows, cycleFilter, firstSliceOnly, docSearch]);

  const cycleColors = [
    'var(--accent-primary)',
    'var(--data-emerald)',
    'var(--data-cyan)',
    'var(--data-volt)',
    'var(--data-coral)',
    'var(--text-secondary)',
  ];

  return (
    <div className="space-y-5">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        title={t('mod.M10_KNOWLEDGE.title')}
        scope={bi(
          'Hiến chương, SOP Q0-Q4, 24 quy trình vận hành (OW01-OW24) và 11 hồ sơ bàn giao đóng băng.',
          'Charter, Q0-Q4 SOPs, 24 Operational Workflows (OW01-OW24), and 11 candidate freeze handover docs.'
        )}
        summaryText={`RON-SHO Knowledge & OW · 24 OWs (PROPOSED_24_NOT_ACCEPTED) · First Slice: ${firstSliceCount} OWs · P0 OWs: ${p0OwCount} · Freeze Docs: ${HANDOVER_FILES.length}`}
        primaryCta={{
          label: bi('Mở Studio báo cáo (M11)', 'Open Report Studio (M11)'),
          onClick: () => navigate('M11_REPORTS'),
        }}
        extraActions={
          <div className="flex items-center border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {(
              [
                { id: 'WORKFLOWS', label: '24 OW', icon: <Workflow className="w-3.5 h-3.5" /> },
                { id: 'DOCS', label: bi('Tài liệu SOP', 'SOPs'), icon: <BookOpen className="w-3.5 h-3.5" /> },
                { id: 'HANDOVER', label: bi('Bàn giao', 'Freeze'), icon: <FileCheck2 className="w-3.5 h-3.5" /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-9 px-3 inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        }
      />

      {/* LAYER 2 · EXECUTIVE VERDICT HERO */}
      <VerdictHero
        watermark="24W"
        verdictTitle={bi(
          '24 quy trình vận hành đang ở trạng thái PROPOSED_24_NOT_ACCEPTED; lát cắt E2E đầu tiên gồm 8 OW cốt lõi chờ cổng Q0.',
          'All 24 Operational Workflows remain PROPOSED_24_NOT_ACCEPTED; the 8-OW First Slice E2E awaits Q0 gate clearance.'
        )}
        verdictBody={bi(
          'Mã OW01-OW24 là nhãn danh mục hợp đồng vận hành đề xuất, tuyệt đối không nhầm lẫn với Work ID từ allocator. 11 hồ sơ đóng băng nằm trong /docs/ không ghi đè baseline cũ.',
          'OW01-OW24 are proposed operational workflow catalog labels, never allocator Work IDs. The 11 candidate freeze artifacts in /docs/ preserve the prior baseline untouched.'
        )}
        metaItems={[
          { label: bi('Trạng thái danh mục', 'Catalog status'), value: 'PROPOSED_24_NOT_ACCEPTED', mono: true },
          { label: bi('Lát cắt đầu tiên', 'First slice'), value: `${firstSliceCount} ${bi('OW cốt lõi', 'core OWs')}` },
          { label: bi('Hồ sơ bàn giao', 'Handover'), value: bi('11 tài liệu (v0.1-candidate)', '11 docs (v0.1-candidate)') },
        ]}
        primaryTile={{
          kicker: bi('Hợp đồng vận hành (OW)', 'Operational Workflows'),
          value: snapshot.workflows.length,
          tone: 'neutral',
          chart: (
            <MiniSparkline
              data={workflows24h}
              label="OW 24h"
              isFixture={isDemo}
              metricLabel={bi('Hợp đồng', 'Contracts')}
              valueUnit="OWs"
              tone="neutral"
              ariaLabel={bi(
                `Xu hướng 24 giờ lập chỉ mục hợp đồng vận hành OW, hiện có ${snapshot.workflows.length} hợp đồng`,
                `Last 24 hours Operational Workflows catalog trend, currently ${snapshot.workflows.length}`
              )}
            />
          ),
          subtext: bi(`${cycles.length} chu kỳ vĩ mô · ${p0OwCount} hợp đồng P0`, `${cycles.length} macro cycles · ${p0OwCount} P0 contracts`),
          onClick: () => {
            setActiveTab('WORKFLOWS');
            setCycleFilter('ALL');
            setFirstSliceOnly(false);
          },
        }}
        secondaryTile={{
          kicker: bi('Lát cắt đầu tiên (First Slice)', 'First Slice E2E'),
          value: firstSliceCount,
          tone: 'accent',
          subtext: bi('8 OW lõi chạy đầu tiên sau Q0', '8 core OWs queued right after Q0'),
          onClick: () => {
            setActiveTab('WORKFLOWS');
            setFirstSliceOnly(true);
          },
        }}
        tertiaryTile={{
          kicker: bi('Hồ sơ đóng băng (/docs)', 'Freeze handover docs'),
          value: HANDOVER_FILES.length,
          tone: 'neutral',
          subtext: bi('Nghiệm thu con người T4: Đang chờ', 'T4 Human Acceptance: Pending'),
          onClick: () => setActiveTab('HANDOVER'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('Phân bổ 24 OW theo 6 chu kỳ vĩ mô', '24 OWs across 6 macro cycles')}
          subtitle={bi('Phủ trọn vòng đời Mother Flow từ Nhu cầu đến Học hỏi & Tái sử dụng.', 'Spans the full Mother Flow lifecycle from Demand to Learning & Reuse.')}
          centerValue={snapshot.workflows.length}
          centerLabel="OWs"
          slices={cycles.map((c, idx) => ({
            label: c,
            value: snapshot.workflows.filter((w) => w.macroCycle === c).length,
            color: cycleColors[idx % cycleColors.length],
          }))}
        />

        <EditorialHorizontalBarsCard
          title={bi('Mức độ ưu tiên & sẵn sàng lát cắt đầu tiên', 'Workflow priority & First Slice readiness')}
          subtitle={bi('Đối chiếu tỷ trọng ưu tiên P0/P1 và 8 OW thuộc lát cắt kiểm thử đầu tiên.', 'Priority distribution and the 8 OWs selected for the First Slice E2E.')}
          items={[
            {
              id: 'ow-p0',
              label: bi('Hợp đồng mức P0 (Trọng yếu)', 'Priority P0 contracts'),
              value: p0OwCount,
              maxValue: snapshot.workflows.length,
              color: 'var(--data-coral)',
            },
            {
              id: 'ow-slice1',
              label: bi('Thuộc First Slice E2E (8 OW)', 'First Slice E2E cohort (8 OWs)'),
              value: firstSliceCount,
              maxValue: snapshot.workflows.length,
              color: 'var(--accent-primary)',
            },
            {
              id: 'ow-e2e-done',
              label: bi('Đã chạy E2E cô lập trong kỳ', 'Isolated E2E runs this audit'),
              value: 0,
              maxValue: snapshot.workflows.length,
              color: 'var(--data-emerald)',
            },
            {
              id: 'ow-docs',
              label: bi('Tài liệu SOP / Hiến chương lập chỉ mục', 'Indexed Charter / SOP documents'),
              value: snapshot.knowledgeDocs.length,
              maxValue: 10,
              color: 'var(--data-cyan)',
            },
          ]}
        />
      </section>

      {/* LAYER 4 · EVIDENCE LEDGER */}
      <EvidenceLedgerCard
        title={
          activeTab === 'WORKFLOWS'
            ? bi('Ma trận 24 quy trình vận hành (OW01-OW24)', '24 Operational Workflow contracts (OW01-OW24)')
            : activeTab === 'DOCS'
              ? bi('Trình đọc Hiến chương, SOP & Playbook', 'Structured Charter, SOP & Playbook reader')
              : bi('Bộ 11 hồ sơ đóng băng ứng viên (/docs/)', '11 candidate freeze handover artifacts (/docs/)')
        }
        subtitle={
          activeTab === 'WORKFLOWS'
            ? bi('Nhấn bất kỳ OW nào để mở Thanh soi xem Đầu vào, Quy trình, Kiểm thử và Khôi phục.', 'Click any OW to open Inspector with Input, Process, Happy/Negative Tests, and Recovery.')
            : undefined
        }
        filters={
          activeTab === 'WORKFLOWS'
            ? [
                { id: 'ALL', label: bi('6 chu kỳ (24)', 'All 6 cycles (24)') },
                ...cycles.map((c) => ({ id: c, label: c })),
              ]
            : undefined
        }
        activeFilter={activeTab === 'WORKFLOWS' ? cycleFilter : undefined}
        onFilterChange={activeTab === 'WORKFLOWS' ? setCycleFilter : undefined}
        searchValue={activeTab !== 'HANDOVER' ? docSearch : undefined}
        onSearchChange={activeTab !== 'HANDOVER' ? setDocSearch : undefined}
        rightControls={
          activeTab === 'WORKFLOWS' ? (
            <button
              type="button"
              onClick={() => setFirstSliceOnly((v) => !v)}
              className={`h-9 px-3 text-[13px] font-semibold border transition-colors cursor-pointer ${
                firstSliceOnly
                  ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)]'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
              }`}
            >
              {bi('Chỉ hiện First Slice (8 OW)', 'First Slice only (8)')}
            </button>
          ) : undefined
        }
      >
        {/* TAB 1: WORKFLOWS */}
        {activeTab === 'WORKFLOWS' && (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredWorkflows.map((ow) => {
              const isSelected = selection?.type === 'WORKFLOW' && selection.id === ow.workflowId;
              return (
                <SpotlightCard
                  key={ow.workflowId}
                  onClick={() => selectEntity({ type: 'WORKFLOW', id: ow.workflowId }, true)}
                  className={`p-4 flex flex-col justify-between gap-3 ${isSelected ? 'border-[var(--accent-primary)]' : ''}`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)]">
                        {ow.workflowId} · {ow.phase} · {ow.priority}
                      </span>
                      <StatusIndicator
                        label={ow.inFirstSlice ? `${ow.auditLevel} · SLICE 1` : ow.auditLevel}
                        level={ow.inFirstSlice ? 'accent' : 'unknown'}
                      />
                    </div>
                    <div className="text-[14.5px] font-bold text-[var(--text-primary)] leading-snug">{ow.name}</div>
                    <div className="text-[12.5px] text-[var(--text-muted)]">
                      {ow.macroCycle} · {ow.responsibleRole}
                    </div>
                    <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                      <strong className="text-[var(--text-primary)]">{bi('Tái sử dụng:', 'Reuse:')}</strong> {ow.physicalReuse}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1 text-[12.5px]">
                    <div className="text-[var(--accent-kicker)]">{bi('Lỗ hổng:', 'Gap:')} {ow.gap}</div>
                    <div className="text-[var(--text-muted)] flex justify-between">
                      <span>E2E: {ow.e2eThisAudit}</span>
                      <span>{bi('Nghiệm thu:', 'Acc:')} {ow.acceptance}</span>
                    </div>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        )}

        {/* TAB 2: SOP & PLAYBOOKS */}
        {activeTab === 'DOCS' && (
          <div className="p-4 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-4 divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
              {filteredDocs.map((doc) => {
                const isSelected = activeDoc?.id === doc.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setSelectedDocId(doc.id)}
                    className={`w-full text-left p-4 transition-colors space-y-1 cursor-pointer ${
                      isSelected ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-hover)]'
                    }`}
                    style={isSelected ? { borderLeft: '3px solid var(--accent-primary)' } : undefined}
                  >
                    <div className="flex items-center justify-between text-[12.5px] text-[var(--accent-kicker)]">
                      <span className="font-semibold">{doc.category}</span>
                      <span className="font-mono-tech text-[12px] text-[var(--text-muted)]">{doc.version}</span>
                    </div>
                    <div className="text-[14px] font-bold text-[var(--text-primary)] leading-snug">{doc.title}</div>
                    <p className="text-[13px] text-[var(--text-secondary)] line-clamp-2">{doc.summary}</p>
                  </button>
                );
              })}
            </div>

            <article className="xl:col-span-8 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-5">
              {activeDoc && (
                <>
                  <div className="pb-4 border-b border-[var(--border-hairline)] space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2 text-[12.5px]">
                      <span className="text-[var(--accent-kicker)] font-bold">{activeDoc.category}</span>
                      <span className="text-[var(--text-muted)] tabular-nums">v{activeDoc.version} · {activeDoc.updatedAt}</span>
                    </div>
                    <h3 className="font-display text-[clamp(1.3rem,2.3vw,1.7rem)] font-bold text-[var(--text-primary)] leading-tight">
                      {activeDoc.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[var(--text-secondary)]">
                      <span className="font-mono-tech text-[12px]">{bi('Nguồn:', 'Source:')} {activeDoc.sourcePath}</span>
                      {activeDoc.sha256 && <HashChip hash={activeDoc.sha256} kind="SHA" length={12} />}
                    </div>
                  </div>
                  <div className="space-y-4">
                    {activeDoc.sections.map((sec) => (
                      <div key={sec.heading} className="space-y-1.5">
                        <h4 className="text-[15.5px] font-bold text-[var(--text-primary)]">{sec.heading}</h4>
                        <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">{sec.body}</p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </article>
          </div>
        )}

        {/* TAB 3: FREEZE HANDOVER */}
        {activeTab === 'HANDOVER' && (
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-[13px] text-[var(--text-secondary)] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                <span>
                  {bi(
                    'Không ghi đè baseline RS-DESIGN-0.4.1 và không tự công nhận ACCEPTED. Quyền nghiệm thu thuộc về Ron.',
                    'Preserves baseline RS-DESIGN-0.4.1 and never self-certifies ACCEPTED. Final acceptance belongs to Ron.'
                  )}
                </span>
              </div>
              <StatusIndicator label={bi('Nghiệm thu con người: Đang chờ', 'Human acceptance: Pending')} level="warning" />
            </div>

            <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)]">
              {HANDOVER_FILES.map((hf, idx) => (
                <div key={hf.file} className="p-3.5 bg-[var(--bg-canvas)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tech text-[12px] text-[var(--text-muted)] w-6">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-mono-tech text-[12.5px] font-bold text-[var(--text-primary)]">
                      {hf.file}
                    </span>
                  </div>
                  <span className="text-[13px] text-[var(--text-secondary)]">
                    {locale === 'en' ? hf.purposeEn : hf.purposeVi}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </EvidenceLedgerCard>

      {/* LAYER 5 · ONE NEXT ACTION */}
      <OneNextActionStrip
        directive={bi(
          'Phê duyệt danh mục 24 OW và kích hoạt bài chạy First Slice E2E (8 OW lõi) sau cổng Q0',
          'Approve the 24-OW catalog and launch the First Slice E2E (8 core OWs) after Q0 clearance'
        )}
        detail={bi(
          'Mọi bài chạy E2E phải sinh đủ biên lai E4 và đối chiếu qua GP-07 độc lập trước khi ghi sổ.',
          'All E2E runs must emit E4 evidence artifacts and clear independent GP-07 verification.'
        )}
        primaryAction={{
          label: bi('Mở Studio báo cáo (M11)', 'Open Report Studio (M11)'),
          onClick: () => navigate('M11_REPORTS'),
        }}
        secondaryAction={{
          label: bi('Xem Work First Slice (M03)', 'Inspect First Slice Work (M03)'),
          onClick: () => navigate('M03_WORK', { type: 'WORK', id: 'WRK-SLICE1-E2E-005' }, true),
        }}
      />
    </div>
  );
};

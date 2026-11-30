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
import { HashChip, StatusIndicator } from '../components/ui/Primitives';

const HANDOVER_FILES = [
  { file: 'docs/README.md', purposeVi: 'Tổng quan sản phẩm, phạm vi và hướng dẫn khởi động nhanh.', purposeEn: 'Product overview, scope, and quick-start guide.' },
  { file: 'docs/SPEC.md', purposeVi: 'Đặc tả sản phẩm đầy đủ 11 phân khu, kiến trúc 4 tầng và luồng liên kết.', purposeEn: 'Full specification across 11 modules, 4 layers, and cross-links.' },
  { file: 'docs/DESIGN_SYSTEM.md', purposeVi: 'Quy chuẩn Swiss High-Contrast Editorial Tech, bảng màu và typography.', purposeEn: 'Swiss High-Contrast Editorial Tech constitution, palettes, and typography.' },
  { file: 'docs/DESIGN_TOKENS.json', purposeVi: 'Token màu sắc, cỡ chữ (px), spacing và adaptive density.', purposeEn: 'Color, typography, spacing, and adaptive density tokens.' },
  { file: 'docs/COMPONENT_REGISTRY.json', purposeVi: 'Danh mục component tái sử dụng, variants, states và accessibility.', purposeEn: 'Reusable component registry, variants, states, and accessibility.' },
  { file: 'docs/DATA_CONTRACT.json', purposeVi: 'Hợp đồng nguồn /report.json, /health, PHYSICAL_AUDIT và quy tắc UNKNOWN.', purposeEn: 'Data contracts for /report.json, /health, PHYSICAL_AUDIT, and UNKNOWN rules.' },
  { file: 'docs/RESPONSIVE_SPEC.json', purposeVi: 'Quy chuẩn kích thước 390–2560px, zoom 100–150% và mobile-first.', purposeEn: 'Responsive matrix from 390px mobile to 2560px ultrawide.' },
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

  const firstSliceCount = snapshot.workflows.filter((w) => w.inFirstSlice).length;
  const p0OwCount = snapshot.workflows.filter((w) => w.priority === 'P0').length;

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
    <div className="space-y-6">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        code="RPT-10"
        category={bi('TRI THỨC ĐIỀU HÀNH · 24 WORKFLOWS & HANDOVER', 'OPERATOR KNOWLEDGE · 24 WORKFLOWS & HANDOVER')}
        title={t('mod.M10_KNOWLEDGE.title')}
        scope={bi(
          'Không gian tri thức có cấu trúc: Hiến chương, SOP Q0–Q4, Playbook, Ma trận 24 Operational Workflows (OW01–OW24 — nhãn catalog đề xuất, KHÔNG phải Work ID) và bộ 11 hồ sơ Freeze Handover.',
          'Structured operational knowledge: Charter, Q0–Q4 SOPs, Playbooks, 24 Operational Workflows (OW01–OW24 — proposed catalog labels, NOT Work IDs), and 11 Freeze Handover docs.'
        )}
        summaryText={`RON-SHO RPT-10 Knowledge & OW · 24 OWs (PROPOSED_24_NOT_ACCEPTED) · First Slice: ${firstSliceCount} OWs · P0 OWs: ${p0OwCount} · Freeze Docs: ${HANDOVER_FILES.length}`}
        extraActions={
          <div className="flex items-center border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {(
              [
                { id: 'WORKFLOWS', label: '24 OW', icon: <Workflow className="w-3.5 h-3.5" /> },
                { id: 'DOCS', label: 'SOPs', icon: <BookOpen className="w-3.5 h-3.5" /> },
                { id: 'HANDOVER', label: 'Freeze', icon: <FileCheck2 className="w-3.5 h-3.5" /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-10 px-3 inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-semibold uppercase whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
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
          '24 Operational Workflows đang ở trạng thái PROPOSED_24_NOT_ACCEPTED; lát cắt E2E đầu tiên gồm 8 OW cốt lõi đang chờ cổng Q0.',
          'All 24 Operational Workflows remain PROPOSED_24_NOT_ACCEPTED; the 8-OW First Slice E2E awaits Q0 gate clearance.'
        )}
        verdictBody={bi(
          'Mã OW01–OW24 là nhãn danh mục hợp đồng vận hành đề xuất, tuyệt đối không nhầm lẫn với Work ID từ allocator. 11 hồ sơ Freeze ứng viên nằm trong /docs/ không ghi đè baseline cũ.',
          'OW01–OW24 are proposed operational workflow catalog labels, never allocator Work IDs. The 11 candidate freeze artifacts in /docs/ preserve the prior baseline untouched.'
        )}
        metaItems={[
          { label: 'CATALOG STATUS', value: 'PROPOSED_24_NOT_ACCEPTED' },
          { label: 'FIRST SLICE', value: `${firstSliceCount} CORE OWs` },
          { label: 'HANDOVER', value: '11 DOCS (v0.1-candidate)' },
        ]}
        primaryTile={{
          kicker: bi('DANH MỤC WORKFLOW CONTRACTS', 'OPERATIONAL WORKFLOWS'),
          value: snapshot.workflows.length,
          subtext: bi(`${cycles.length} chu kỳ vĩ mô · ${p0OwCount} hợp đồng P0`, `${cycles.length} macro cycles · ${p0OwCount} P0 contracts`),
        }}
        secondaryTile={{
          kicker: bi('FIRST SLICE E2E', 'FIRST SLICE E2E'),
          value: firstSliceCount,
          subtext: bi('8 OW lõi chạy đầu tiên sau Q0', '8 core OWs queued right after Q0'),
          onClick: () => {
            setActiveTab('WORKFLOWS');
            setFirstSliceOnly(true);
          },
        }}
        tertiaryTile={{
          kicker: bi('FREEZE HANDOVER', 'FREEZE HANDOVER'),
          value: `${HANDOVER_FILES.length} DOCS`,
          subtext: bi('T4 Human Acceptance: PENDING', 'T4 Human Acceptance: PENDING'),
          onClick: () => setActiveTab('HANDOVER'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('PHÂN BỔ 24 OW THEO 6 CHU KỲ VĨ MÔ', '24 OWs ACROSS 6 MACRO CYCLES')}
          subtitle={bi('Phủ trọn vòng đời Mother Flow từ Demand đến Learning & Reuse.', 'Spans the full Mother Flow lifecycle from Demand to Learning & Reuse.')}
          centerValue={snapshot.workflows.length}
          centerLabel="OWs"
          slices={cycles.map((c, idx) => ({
            label: c,
            value: snapshot.workflows.filter((w) => w.macroCycle === c).length,
            color: cycleColors[idx % cycleColors.length],
          }))}
        />

        <EditorialHorizontalBarsCard
          title={bi('MỨC ĐỘ BẰNG CHỨNG & SẴN SÀNG FIRST SLICE', 'WORKFLOW PRIORITY & FIRST SLICE READINESS')}
          subtitle={bi('Đối chiếu tỷ trọng ưu tiên P0/P1 và 8 OW thuộc lát cắt kiểm thử đầu tiên.', 'Priority distribution and the 8 OWs selected for the First Slice E2E.')}
          items={[
            {
              id: 'ow-p0',
              label: bi('Hợp đồng mức P0 (Trọng yếu)', 'Priority P0 Contracts'),
              value: p0OwCount,
              maxValue: snapshot.workflows.length,
              color: 'var(--data-coral)',
            },
            {
              id: 'ow-slice1',
              label: bi('Thuộc First Slice E2E (8 OW)', 'First Slice E2E Cohort (8 OWs)'),
              value: firstSliceCount,
              maxValue: snapshot.workflows.length,
              color: 'var(--accent-primary)',
            },
            {
              id: 'ow-e2e-done',
              label: bi('Đã chạy E2E cô lập trong audit', 'Isolated E2E Runs This Audit'),
              value: 0,
              maxValue: snapshot.workflows.length,
              color: 'var(--data-emerald)',
            },
            {
              id: 'ow-docs',
              label: bi('Tài liệu SOP / Hiến chương lập chỉ mục', 'Indexed Charter / SOP Documents'),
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
            ? bi('MA TRẬN 24 OPERATIONAL WORKFLOWS (OW01–OW24)', '24 OPERATIONAL WORKFLOW CONTRACTS (OW01–OW24)')
            : activeTab === 'DOCS'
              ? bi('TRÌNH ĐỌC HIẾN CHƯƠNG, SOP & PLAYBOOK', 'STRUCTURED CHARTER, SOP & PLAYBOOK READER')
              : bi('BỘ 11 HỒ SƠ ĐÓNG BĂNG ỨNG VIÊN (/docs/)', '11 CANDIDATE FREEZE HANDOVER ARTIFACTS (/docs/)')
        }
        subtitle={
          activeTab === 'WORKFLOWS'
            ? bi('Nhấn vào bất kỳ OW nào để mở Inspector xem Input, Process, Happy/Negative Test và Recovery.', 'Click any OW to open Inspector with Input, Process, Happy/Negative Tests, and Recovery.')
            : undefined
        }
        filters={
          activeTab === 'WORKFLOWS'
            ? [
                { id: 'ALL', label: bi('6 Chu kỳ (24)', 'All 6 Cycles (24)') },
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
              className={`h-9 px-3 font-mono-tech text-[11px] font-bold uppercase border transition-colors ${
                firstSliceOnly
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
              }`}
            >
              {bi('First Slice (8 OW)', 'First Slice Only (8)')}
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
                    <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                      {ow.macroCycle} · {ow.responsibleRole}
                    </div>
                    <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                      <strong className="text-[var(--text-primary)]">Reuse:</strong> {ow.physicalReuse}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1 text-[11.5px]">
                    <div className="text-[var(--accent-kicker)]">Gap: {ow.gap}</div>
                    <div className="font-mono-tech text-[var(--text-muted)] flex justify-between">
                      <span>E2E: {ow.e2eThisAudit}</span>
                      <span>Acc: {ow.acceptance}</span>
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
                    className={`w-full text-left p-4 transition-colors space-y-1 ${
                      isSelected ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-hover)]'
                    }`}
                    style={isSelected ? { borderLeft: '3px solid var(--accent-primary)' } : undefined}
                  >
                    <div className="flex items-center justify-between font-mono-tech text-[10.5px] text-[var(--accent-kicker)]">
                      <span>{doc.category}</span>
                      <span className="text-[var(--text-muted)]">{doc.version}</span>
                    </div>
                    <div className="text-[14px] font-bold text-[var(--text-primary)] leading-snug">{doc.title}</div>
                    <p className="text-[12px] text-[var(--text-secondary)] line-clamp-2">{doc.summary}</p>
                  </button>
                );
              })}
            </div>

            <article className="xl:col-span-8 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-5">
              {activeDoc && (
                <>
                  <div className="pb-4 border-b border-[var(--border-hairline)] space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2 font-mono-tech text-[11px]">
                      <span className="text-[var(--accent-kicker)] font-bold">{activeDoc.category}</span>
                      <span className="text-[var(--text-muted)]">v{activeDoc.version} · {activeDoc.updatedAt}</span>
                    </div>
                    <h3 className="font-display text-[clamp(1.3rem,2.3vw,1.7rem)] font-bold text-[var(--text-primary)] leading-tight">
                      {activeDoc.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
                      <span>Source: {activeDoc.sourcePath}</span>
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
              <StatusIndicator label="HUMAN ACCEPTANCE: PENDING" level="warning" />
            </div>

            <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)]">
              {HANDOVER_FILES.map((hf, idx) => (
                <div key={hf.file} className="p-3.5 bg-[var(--bg-canvas)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tech text-[11px] text-[var(--text-muted)] w-6">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-mono-tech text-[12.5px] font-bold text-[var(--text-primary)]">
                      {hf.file}
                    </span>
                  </div>
                  <span className="text-[12.5px] text-[var(--text-secondary)]">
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
          label: bi('Mở Studio Báo cáo (M11)', 'Open Report Studio (M11)'),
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

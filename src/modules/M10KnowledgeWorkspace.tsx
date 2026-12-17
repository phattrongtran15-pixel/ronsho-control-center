import React, { useMemo, useState } from 'react';
import { ArrowUpRight, BarChart3, BookOpen, CheckCircle2, Database, Download, FileCheck2, FolderPlus, Layers, Play, Workflow } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  createProject,
  deserializeProjectHubState,
  PROJECT_HUB_CHANGE_EVENT,
  PROJECT_HUB_STORAGE_KEY,
  serializeProjectHubState,
} from '../data/projectHub';
import {
  CompactKpiStrip,
  EditorialDonutCard,
  EditorialHorizontalBarsCard,
  OneNextActionStrip,
  ReportMasthead,
  SpotlightCard,
  WorkspaceTabBar,
} from '../components/editorial/EditorialKit';
import { HashChip, StatusIndicator } from '../components/ui/Primitives';

const HANDOVER_FILES = [
  { file: 'docs/README.md', purposeVi: 'Tổng quan sản phẩm, phạm vi và hướng dẫn khởi động nhanh.', purposeEn: 'Product overview, scope, and quick-start guide.' },
  { file: 'docs/SPEC.md', purposeVi: 'Đặc tả sản phẩm đầy đủ các phân khu, kiến trúc 4 tầng và luồng liên kết.', purposeEn: 'Full specification across modules, 4 layers, and cross-links.' },
  { file: 'docs/DESIGN_SYSTEM.md', purposeVi: 'Quy chuẩn thiết kế Mission Control, bảng màu và typography.', purposeEn: 'Mission Control design constitution, palettes, and typography.' },
  { file: 'docs/DESIGN_TOKENS.json', purposeVi: 'Token màu sắc, cỡ chữ (px), khoảng cách và mật độ hiển thị.', purposeEn: 'Color, typography, spacing, and adaptive density tokens.' },
  { file: 'docs/COMPONENT_REGISTRY.json', purposeVi: 'Danh mục component tái sử dụng, trạng thái và khả năng truy cập.', purposeEn: 'Reusable component registry, variants, states, and accessibility.' },
  { file: 'docs/DATA_CONTRACT.json', purposeVi: 'Hợp đồng nguồn /report.json, /health, PHYSICAL_AUDIT và quy tắc UNKNOWN.', purposeEn: 'Data contracts for /report.json, /health, PHYSICAL_AUDIT, and UNKNOWN rules.' },
  { file: 'docs/RESPONSIVE_SPEC.json', purposeVi: 'Quy chuẩn kích thước 390–2560px, thu phóng 100–150% và tối ưu di động.', purposeEn: 'Responsive matrix from 390px mobile to 2560px ultrawide.' },
  { file: 'docs/EVIDENCE.md', purposeVi: 'Kết quả chạy unit test, biên dịch và kiểm chứng trình duyệt thực tế.', purposeEn: 'Unit test, build, and real-browser verification evidence.' },
  { file: 'docs/RUNBOOK.md', purposeVi: 'Hướng dẫn chạy cục bộ, kết nối Bridge :8001, nâng cấp và rollback.', purposeEn: 'Local runbook, Bridge :8001 connection, upgrade, and rollback.' },
  { file: 'docs/MANIFEST.json', purposeVi: 'Bảng kê phiên bản Gen-2, đường dẫn tệp và SHA-256 thực đo.', purposeEn: 'Gen-2 artifact manifest with verified SHA-256 checksums.' },
  { file: 'docs/CHANGELOG.md', purposeVi: 'Lịch sử thay đổi và danh mục sai lệch so với baseline tham chiếu.', purposeEn: 'Change log and deviation ledger vs reference baseline.' },
];

type M10Tab = 'WORKFLOWS' | 'DOCS' | 'HANDOVER' | 'ANALYTICS';
const isPrunedStubFlow = (w: { workflowState?: string; e2eThisAudit?: string; gap?: string }) => `${w.workflowState || ''} ${w.e2eThisAudit || ''} ${w.gap || ''}`.toUpperCase().includes('PRUNED');

export const M10KnowledgeWorkspace: React.FC = () => {
  const { locale, t, bi } = useI18n();
  const { snapshot, selection, selectEntity, navigate } = useControlCenter();
  const [activeTab, setActiveTab] = useState<M10Tab>('WORKFLOWS');
  const [selectedDocId, setSelectedDocId] = useState(snapshot.knowledgeDocs[0]?.id || '');
  const [docSearch, setDocSearch] = useState('');
  const [cycleFilter, setCycleFilter] = useState('ALL');
  const [showPrunedStubs, setShowPrunedStubs] = useState(false);
  const [sopRuns, setSopRuns] = useState<Record<string, { checkedAt: string; status: 'READY' | 'GATE_BLOCKED'; note: string }>>({});

  const handleRunSopCheck = (ow: (typeof snapshot.workflows)[number]) => {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const hasBlocker = ow.priority === 'P0' && ow.e2eThisAudit.includes('0');
    setSopRuns((prev) => ({
      ...prev,
      [ow.workflowId]: {
        checkedAt: ts,
        status: hasBlocker ? 'GATE_BLOCKED' : 'READY',
        note: hasBlocker
          ? bi(
              `Pre-flight ${ts}: Cần qua cổng Q0 & biên lai E4 (${ow.dependencies.length} phụ thuộc).`,
              `Pre-flight ${ts}: Needs Q0 gate & E4 receipt (${ow.dependencies.length} deps).`
            )
          : bi(
              `Pre-flight ${ts}: Hợp đồng sẵn sàng chạy qua A2A (${ow.auditLevel}).`,
              `Pre-flight ${ts}: Contract ready for A2A execution (${ow.auditLevel}).`
            ),
      },
    }));
  };

  const handleSpawnProjectFromOw = (ow: (typeof snapshot.workflows)[number]) => {
    try {
      const current = deserializeProjectHubState(window.localStorage.getItem(PROJECT_HUB_STORAGE_KEY));
      const code = `${ow.workflowId}-${String(current.projects.length + 1).padStart(2, '0')}`;
      const res = createProject(current, {
        code,
        name: `${ow.workflowId} · ${ow.name}`,
        description: `Khởi tạo từ SOP ${ow.workflowId} (${ow.macroCycle}). ${ow.process}`,
        sopTemplate: ow.workflowId,
        priority: ow.priority,
        initialTaskTitle: `Chạy kiểm thử Happy Path: ${ow.happyTest}`,
      });
      if (res.ok) {
        window.localStorage.setItem(PROJECT_HUB_STORAGE_KEY, serializeProjectHubState(res.state));
        window.dispatchEvent(new CustomEvent(PROJECT_HUB_CHANGE_EVENT));
      }
    } catch {
      // ignore storage errors
    }
    navigate('M15_PROJECT_HUB');
  };

  const cycles = useMemo(
    () => Array.from(new Set(snapshot.workflows.map((w) => w.macroCycle))),
    [snapshot.workflows]
  );

  const activeWorkflows = useMemo(() => snapshot.workflows.filter((w) => !isPrunedStubFlow(w)), [snapshot.workflows]);
  const prunedStubsCount = snapshot.workflows.length - activeWorkflows.length;
  const firstSliceCount = activeWorkflows.filter((w) => w.inFirstSlice).length;
  const p0OwCount = activeWorkflows.filter((w) => w.priority === 'P0').length;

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
    const pool = showPrunedStubs ? snapshot.workflows : activeWorkflows;
    return pool.filter((ow) => {
      if (cycleFilter !== 'ALL' && ow.macroCycle !== cycleFilter) return false;
      if (q && !`${ow.workflowId} ${ow.name} ${ow.macroCycle} ${ow.gap} ${ow.responsibleRole}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [snapshot.workflows, activeWorkflows, showPrunedStubs, cycleFilter, docSearch]);

  const handleExportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Workflow ID', 'Name', 'Phase', 'Priority', 'Macro Cycle', 'First Slice', 'Owner Role', 'Audit Level', 'Gap'];
    const rows = filteredWorkflows.map((ow) => [
      ow.workflowId,
      ow.name,
      ow.phase,
      ow.priority,
      ow.macroCycle,
      ow.inFirstSlice ? 'YES' : 'NO',
      ow.responsibleRole,
      ow.auditLevel,
      ow.gap,
    ]);
    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ron-sho-24-workflows.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const cycleColors = [
    'var(--accent-primary)',
    'var(--data-emerald)',
    'var(--data-cyan)',
    'var(--data-volt)',
    'var(--data-coral)',
    'var(--text-secondary)',
  ];

  return (
    <div className="space-y-4">
      <ReportMasthead
        title={t('mod.M10_KNOWLEDGE.title')}
        scope={bi(
          `${snapshot.workflows.length} quy trình sống · Hiến chương · SOP & ${HANDOVER_FILES.length} hồ sơ bàn giao.`,
          `${snapshot.workflows.length} live workflows · Charter · SOPs & ${HANDOVER_FILES.length} handover docs.`
        )}
        summaryText={`RON-SHO Knowledge & OW · ${snapshot.workflows.length} workflows (${snapshot.meta.dataMode}) · First Slice: ${firstSliceCount} OWs · P0 OWs: ${p0OwCount} · Freeze Docs: ${HANDOVER_FILES.length}`}
        primaryCta={{
          label: bi('Xuất báo cáo', 'Publish Report'),
          onClick: () => navigate('M11_REPORTS'),
        }}
      />

      <CompactKpiStrip items={[
        { id: 'active-ow', label: bi('Quy trình hoạt động', 'Active Workflows'), value: activeWorkflows.length, sublabel: bi(`Ẩn ${prunedStubsCount} stub cũ · ${snapshot.meta.dataMode}`, `${prunedStubsCount} pruned stubs hidden`), tone: 'ok', onClick: () => { setActiveTab('WORKFLOWS'); setCycleFilter('ALL'); setShowPrunedStubs(false); } },
        { id: 'charter-sops', label: bi('Hiến chương & SOP', 'Charter & SOPs'), value: snapshot.knowledgeDocs.length, sublabel: bi('Kho quy chuẩn đã lập chỉ mục', 'Indexed SOP & Charter docs'), tone: 'accent', onClick: () => setActiveTab('DOCS') },
        { id: 'gp07-verified', label: bi('Kiểm định GP-07', 'GP-07 Verified'), value: snapshot.counts.verified, sublabel: bi(`${snapshot.counts.accepted} đã nghiệm thu T4`, `${snapshot.counts.accepted} T4 accepted`), tone: 'neutral', onClick: () => setActiveTab('ANALYTICS') },
        { id: 'freeze-docs', label: bi('Hồ sơ Bàn giao (/docs)', 'Handover Docs'), value: HANDOVER_FILES.length, sublabel: bi('Bộ hồ sơ Gen-2 chuẩn hóa', 'Gen-2 standardized dossier'), tone: 'neutral', onClick: () => setActiveTab('HANDOVER') },
      ]} />

      <section className="min-w-0">
        <WorkspaceTabBar
          ariaLabel={bi('Phân khu Quy trình & Tri thức', 'Workflows & Knowledge tabs')}
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as M10Tab)}
          tabs={[
            {
              id: 'WORKFLOWS',
              label: bi(`Quy trình hoạt động (${activeWorkflows.length})`, `Active Workflows (${activeWorkflows.length})`),
              count: filteredWorkflows.length,
              icon: <Workflow className="w-3.5 h-3.5" />,
            },
            {
              id: 'DOCS',
              label: bi('Hiến chương & SOP', 'Charter & SOPs'),
              count: snapshot.knowledgeDocs.length,
              icon: <BookOpen className="w-3.5 h-3.5" />,
            },
            {
              id: 'HANDOVER',
              label: bi('11 Hồ sơ Bàn giao', '11 Freeze Docs'),
              count: HANDOVER_FILES.length,
              icon: <FileCheck2 className="w-3.5 h-3.5" />,
            },
            {
              id: 'ANALYTICS',
              label: bi('Phân tích Chu kỳ', 'Cycle Analytics'),
              icon: <BarChart3 className="w-3.5 h-3.5" />,
            },
          ]}
          rightSlot={
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => navigate('M09_ASSETS')} className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"><Database className="w-3.5 h-3.5 text-[var(--accent-kicker)]" /><span>{bi('Kho Tài sản → SYS-04', 'Assets → SYS-04')}</span><ArrowUpRight className="w-3 h-3" /></button>
              <button
              type="button"
              onClick={handleExportCsv}
              className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{bi('Xuất CSV', 'Export CSV')}</span>
            </button>
            </div>
          }
        />

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-b-[var(--ui-radius)] overflow-hidden">
          {/* TAB 1: 24 WORKFLOWS */}
          {activeTab === 'WORKFLOWS' && (
            <div>
              {/* First Slice 8-OW Readiness Bar */}
              <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCycleFilter('ALL')}
                    className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium border cursor-pointer ${
                      cycleFilter === 'ALL'
                        ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {bi(`Tất cả (${showPrunedStubs ? snapshot.workflows.length : activeWorkflows.length})`, `All (${showPrunedStubs ? snapshot.workflows.length : activeWorkflows.length})`)}
                  </button>
                  {cycles.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCycleFilter(c)}
                      className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium border cursor-pointer ${
                        cycleFilter === c
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {prunedStubsCount > 0 && (<button type="button" onClick={() => setShowPrunedStubs((v) => !v)} className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${showPrunedStubs ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]' : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'}`}>{showPrunedStubs ? bi(`Đang hiện +${prunedStubsCount} stub cũ`, `Showing +${prunedStubsCount} stubs`) : bi(`Hiện ${prunedStubsCount} stub cũ`, `Show ${prunedStubsCount} pruned`)}</button>)}
                  <input
                    type="text"
                    value={docSearch}
                    onChange={(e) => setDocSearch(e.target.value)}
                    placeholder={bi('Tìm mã quy trình, vai trò...', 'Search OW01–OW24, role...')}
                    className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] w-44 sm:w-52"
                  />
                </div>
              </div>

              <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {filteredWorkflows.map((ow) => {
                  const isSelected = selection?.type === 'WORKFLOW' && selection.id === ow.workflowId;
                  return (
                    <SpotlightCard
                      key={ow.workflowId}
                      onClick={() => selectEntity({ type: 'WORKFLOW', id: ow.workflowId }, true)}
                      className={`p-4 flex flex-col justify-between gap-2.5 ${isSelected ? 'border-[var(--accent-primary)]' : ''}`}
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
                        <div className="text-[14px] font-bold text-[var(--text-primary)] leading-snug">{ow.name}</div>
                        <div className="text-[12px] text-[var(--text-muted)]">
                          {ow.macroCycle} · {ow.responsibleRole}
                        </div>
                        <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                          <strong className="text-[var(--text-primary)]">{bi('Tái sử dụng:', 'Reuse:')}</strong> {ow.physicalReuse}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2 text-[12px]">
                        <div className="text-[var(--accent-kicker)]">{bi('Lỗ hổng:', 'Gap:')} {ow.gap}</div>
                        <div className="text-[var(--text-muted)] flex justify-between">
                          <span>E2E: {ow.e2eThisAudit}</span>
                          <span>{bi('Nghiệm thu:', 'Acc:')} {ow.acceptance}</span>
                        </div>

                        {/* Interactive Playbook Runner */}
                        <div
                          className="pt-1.5 border-t border-[var(--border-hairline)]/60 flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            data-testid={`run-sop-${ow.workflowId}`}
                            onClick={() => handleRunSopCheck(ow)}
                            className="flex-1 h-7 px-2 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Play className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                            <span>{bi('Chạy kiểm thử SOP', 'Test SOP')}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`spawn-prj-${ow.workflowId}`}
                            onClick={() => handleSpawnProjectFromOw(ow)}
                            title={bi('Tạo dự án mới dùng SOP này trong Không gian Dự án', 'Create live project from this SOP')}
                            className="h-7 px-2 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] text-[11px] font-semibold text-[var(--accent-kicker)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <FolderPlus className="w-3 h-3 shrink-0" />
                            <span>{bi('Gắn Dự án', 'Use in PRJ')}</span>
                          </button>
                        </div>

                        {sopRuns[ow.workflowId] && (
                          <div
                            data-testid={`sop-result-${ow.workflowId}`}
                            className={`p-2 rounded-[var(--ui-radius-xs)] border text-[11px] leading-snug flex items-start gap-1.5 ${
                              sopRuns[ow.workflowId].status === 'READY'
                                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                                : 'bg-amber-500/10 border-amber-500/40 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{sopRuns[ow.workflowId].note}</span>
                          </div>
                        )}
                      </div>
                    </SpotlightCard>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: CHARTER & SOPS */}
          {activeTab === 'DOCS' && (
            <div className="p-4 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-4 space-y-2.5">
                <input
                  type="text"
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  placeholder={bi('Tìm trong Hiến chương & SOP...', 'Search Charter & SOPs...')}
                  className="w-full h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                />
                <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] overflow-hidden">
                  {filteredDocs.map((doc) => {
                    const isSelected = activeDoc?.id === doc.id;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setSelectedDocId(doc.id)}
                        className={`w-full text-left p-3.5 transition-colors space-y-1 cursor-pointer ${
                          isSelected ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-hover)]'
                        }`}
                        style={isSelected ? { borderLeft: '3px solid var(--accent-primary)' } : undefined}
                      >
                        <div className="flex items-center justify-between text-[12px] text-[var(--accent-kicker)]">
                          <span className="font-semibold">{doc.category}</span>
                          <span className="font-mono-tech text-[11.5px] text-[var(--text-muted)]">{doc.version}</span>
                        </div>
                        <div className="text-[13.5px] font-bold text-[var(--text-primary)] leading-snug">{doc.title}</div>
                        <p className="text-[12.5px] text-[var(--text-secondary)] line-clamp-2">{doc.summary}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <article className="xl:col-span-8 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)] p-5 space-y-4">
                {activeDoc && (
                  <>
                    <div className="pb-3.5 border-b border-[var(--border-hairline)] space-y-1.5">
                      <div className="flex items-center justify-between flex-wrap gap-2 text-[12px]">
                        <span className="text-[var(--accent-kicker)] font-bold">{activeDoc.category}</span>
                        <span className="text-[var(--text-muted)] tabular-nums">v{activeDoc.version} · {activeDoc.updatedAt}</span>
                      </div>
                      <h3 className="font-display text-[clamp(1.2rem,2.1vw,1.6rem)] font-bold text-[var(--text-primary)] leading-tight">
                        {activeDoc.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--text-secondary)]">
                        <span className="font-mono-tech">{bi('Nguồn:', 'Source:')} {activeDoc.sourcePath}</span>
                        {activeDoc.sha256 && <HashChip hash={activeDoc.sha256} kind="SHA" length={12} />}
                      </div>
                    </div>
                    <div className="space-y-3.5">
                      {activeDoc.sections.map((sec) => (
                        <div key={sec.heading} className="space-y-1">
                          <h4 className="text-[14.5px] font-bold text-[var(--text-primary)]">{sec.heading}</h4>
                          <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">{sec.body}</p>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </article>
            </div>
          )}

          {/* TAB 3: 11 FREEZE HANDOVER DOCS */}
          {activeTab === 'HANDOVER' && (
            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="text-[12.5px] text-[var(--text-secondary)] flex items-center gap-2">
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

              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)] overflow-hidden">
                {HANDOVER_FILES.map((hf, idx) => (
                  <div key={hf.file} className="p-3 bg-[var(--bg-canvas)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="font-mono-tech text-[11.5px] text-[var(--text-muted)] w-6">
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

          {/* TAB 4: CYCLE ANALYTICS */}
          {activeTab === 'ANALYTICS' && (
            <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
              <EditorialDonutCard
                title={bi('Phân bổ quy trình sống theo chu kỳ', '24 OWs across 6 macro cycles')}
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
                subtitle={bi('Đối chiếu tỷ trọng ưu tiên P0 và 8 OW thuộc lát cắt kiểm thử đầu tiên.', 'Priority distribution and the 8 OWs selected for the First Slice E2E.')}
                items={[
                  { id: 'ow-p0', label: bi('Hợp đồng mức P0 (Trọng yếu)', 'Priority P0 contracts'), value: p0OwCount, maxValue: snapshot.workflows.length, color: 'var(--data-coral)' },
                  { id: 'ow-slice1', label: bi('Thuộc First Slice E2E (8 OW)', 'First Slice E2E cohort (8 OWs)'), value: firstSliceCount, maxValue: snapshot.workflows.length, color: 'var(--accent-primary)' },
                  { id: 'ow-e2e-done', label: bi('Biên lai kiểm định GP-07', 'GP-07 verified receipts'), value: snapshot.counts.verified, maxValue: snapshot.workflows.length, color: 'var(--data-emerald)' },
                  { id: 'ow-docs', label: bi('Tài liệu SOP / Hiến chương lập chỉ mục', 'Indexed Charter / SOP documents'), value: snapshot.knowledgeDocs.length, maxValue: 10, color: 'var(--data-cyan)' },
                ]}
              />
            </div>
          )}
        </div>
      </section>

      <OneNextActionStrip
        directive={bi(
          'Xuất báo cáo vận hành hoặc rà soát sổ 2,115 tài sản trên SYS-04',
          'Approve the 24-OW catalog and launch the First Slice E2E (8 core OWs) after Q0 clearance'
        )}
        detail={bi(
          'Mọi bài chạy E2E phải sinh đủ biên lai E4 và đối chiếu qua GP-07 độc lập trước khi ghi sổ.',
          'All E2E runs must emit E4 evidence artifacts and clear independent GP-07 verification.'
        )}
        primaryAction={{
          label: bi('Mở Xuất bản Báo cáo', 'Open Report Publishing'),
          onClick: () => navigate('M11_REPORTS'),
        }}
        secondaryAction={{
          label: bi('Mở Kho Tài sản (SYS-04)', 'Inspect First Slice Work (M03)'),
          onClick: () => navigate('M09_ASSETS'),
        }}
      />
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BarChart3,
  ChevronRight,
  Download,
  GitBranch,
  KanbanSquare,
  Milestone,
  Sparkles,
  Table2,
} from 'lucide-react';
import { formatVietnamTime } from '../data/adapter';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  CompactKpiStrip,
  EditorialDonutCard,
  EditorialHorizontalBarsCard,
  OneNextActionStrip,
  ReportMasthead,
  SpotlightCard,
  WorkspaceTabBar,
} from '../components/editorial/EditorialKit';
import { EmptyState, StatusIndicator } from '../components/ui/Primitives';
import type { CanonicalWorkState } from '../types/controlCenter';

type WorkViewMode = 'REGISTER' | 'KANBAN' | 'DEPENDENCY' | 'CHECKPOINT' | 'ANALYTICS';

interface LiveProjectSummary {
  id: string;
  code: string;
  nameVi: string;
  nameEn: string;
  stageVi: string;
  stageEn: string;
  health: 'nominal' | 'warning' | 'critical';
  keywords: string[];
}

const LIVE_PROJECTS: readonly LiveProjectSummary[] = [
  {
    id: 'PRJ-CORE-Q0',
    code: 'PRJ-01',
    nameVi: 'Mở khóa Cổng Q0 & Chủ quyền T4',
    nameEn: 'Q0 Gate Clearance & T4 Sovereignty',
    stageVi: 'Chặn P0 · Chờ Ron',
    stageEn: 'P0 Blocked · Ron',
    health: 'critical',
    keywords: ['Q0', 'AUTH', 'DRIFT', 'GAP01', 'GAP03', 'B10'],
  },
  {
    id: 'PRJ-A2A-MESH',
    code: 'PRJ-02',
    nameVi: 'Hạ tầng Đa tác nhân A2A v2.9',
    nameEn: 'A2A Multi-Agent Mesh v2.9',
    stageVi: 'Đang chạy · MCP/SSE',
    stageEn: 'Running · MCP/SSE',
    health: 'warning',
    keywords: ['MCP', 'A2A', 'PULSE', 'GATE', 'TRACE', 'OW23'],
  },
  {
    id: 'PRJ-UI-CENTER',
    code: 'PRJ-03',
    nameVi: 'RONSHO-CENTER CONTROL v0.1',
    nameEn: 'RONSHO-CENTER CONTROL v0.1',
    stageVi: 'Sống · 3 Miền',
    stageEn: 'Live · 3 Domains',
    health: 'nominal',
    keywords: ['UI', 'CC', 'HUB', 'SEAL', 'REPORT'],
  },
  {
    id: 'PRJ-E2E-SLICE1',
    code: 'PRJ-04',
    nameVi: 'Lát cắt E2E 8 Quy trình Đầu tiên',
    nameEn: 'First Slice E2E (8 OWs)',
    stageVi: 'Kiểm định GP-07',
    stageEn: 'GP-07 Verification',
    health: 'warning',
    keywords: ['SLICE1', 'E2E', 'OW01', 'OW08', 'OW11', 'VERIFY'],
  },
];

export const M03WorkControl: React.FC = () => {
  const { locale, t, bi } = useI18n();
  const { snapshot, selection, selectEntity, navigate } = useControlCenter();
  const [viewMode, setViewMode] = useState<WorkViewMode>('REGISTER');
  const [activeProjectId, setActiveProjectId] = useState<string>('ALL');
  const [searchText, setSearchText] = useState('');
  const [stateFilter, setStateFilter] = useState<'ALL' | CanonicalWorkState>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'P0' | 'P1' | 'P2'>('ALL');
  const [needsRonOnly, setNeedsRonOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'priority' | 'updatedAt' | 'id'>('priority');
  const [highlightQ0Path, setHighlightQ0Path] = useState(true);
  const [selectedDagNodeId, setSelectedDagNodeId] = useState<string>('WRK-Q0-AUTH-001');

  const stateColumns: { key: CanonicalWorkState; title: string; countKey: 'holdPending' | 'done' | 'verified' | 'accepted' }[] = [
    { key: 'HOLD_PENDING', title: bi('HOLD / Tạm giữ', 'HOLD / Pending'), countKey: 'holdPending' },
    { key: 'DONE', title: bi('DONE (Chờ GP-07)', 'DONE (Awaiting GP-07)'), countKey: 'done' },
    { key: 'VERIFIED', title: 'VERIFIED (GP-07)', countKey: 'verified' },
    { key: 'ACCEPTED', title: bi('ACCEPTED (Nguồn báo)', 'ACCEPTED (Reported)'), countKey: 'accepted' },
  ];

  const sortLabels: Record<'priority' | 'updatedAt' | 'id', string> = {
    priority: bi('Ưu tiên', 'Priority'),
    updatedAt: bi('Cập nhật', 'Updated'),
    id: 'Work ID',
  };

  const activeProject = useMemo(
    () => LIVE_PROJECTS.find((p) => p.id === activeProjectId) ?? null,
    [activeProjectId]
  );

  const filteredWorks = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = snapshot.works.filter((w) => {
      if (activeProject) {
        const hay = `${w.id} ${w.title} ${w.domain} ${w.workflowId} ${w.blocker ?? ''} ${w.nextAction}`.toUpperCase();
        if (!activeProject.keywords.some((kw) => hay.includes(kw))) return false;
      }
      if (stateFilter !== 'ALL' && w.state !== stateFilter) return false;
      if (priorityFilter !== 'ALL' && w.priority !== priorityFilter) return false;
      if (needsRonOnly && !w.needsRon) return false;
      if (
        q &&
        !`${w.id} ${w.title} ${w.domain} ${w.ownerActorId} ${w.workflowId} ${w.checkpoint}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'priority') return a.priority.localeCompare(b.priority);
      if (sortBy === 'id') return a.id.localeCompare(b.id);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [snapshot.works, activeProject, searchText, stateFilter, priorityFilter, needsRonOnly, sortBy]);

  const activeFilterId = needsRonOnly ? 'NEEDS_RON' : stateFilter;

  const handleFilterChange = (id: string) => {
    if (id === 'NEEDS_RON') {
      setStateFilter('ALL');
      setNeedsRonOnly(true);
    } else {
      setNeedsRonOnly(false);
      setStateFilter(id as 'ALL' | CanonicalWorkState);
    }
  };

  const handleExportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Work ID', 'Title', 'Priority', 'State', 'Workflow', 'Blocks', 'Owner', 'Evidence', 'Needs Ron', 'Blocker'];
    const rows = filteredWorks.map((w) => [
      w.id,
      w.title,
      w.priority,
      w.state,
      w.workflowId,
      w.blockIds.join('|'),
      w.ownerActorId,
      w.evidenceLevel,
      w.needsRon ? 'YES' : 'NO',
      w.blocker ?? w.nextAction,
    ]);
    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ron-sho-works-${viewMode.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const { counts } = snapshot;
  const isLiveConnected = snapshot.meta.dataMode === 'CONNECTED';
  const p0WorksCount = snapshot.works.filter((w) => w.priority === 'P0').length;
  const topPriorityWork =
    snapshot.works.find((w) => w.needsRon) ??
    snapshot.works.find((w) => w.priority === 'P0') ??
    snapshot.works[0] ??
    null;
  const selectedDagWork = snapshot.works.find((w) => w.id === selectedDagNodeId) || topPriorityWork;

  return (
    <div className="space-y-4">
      <ReportMasthead
        title={t('mod.M03_WORK.title')}
        scope={
          isLiveConnected
            ? bi(
                `Dữ liệu sống từ AIOS.db · ${counts.totalWorks} Work thực tế · ${counts.needsRon} chờ Ron T4 · ${counts.openVerifierQueue} GP-07.`,
                `Live AIOS.db data · ${counts.totalWorks} real Works · ${counts.needsRon} awaiting Ron T4 · ${counts.openVerifierQueue} GP-07.`
              )
            : bi(
                `4 Dự án Sống đang vận hành · ${counts.totalWorks} Work chuẩn từ Shift Board · tách riêng ${counts.openVerifierQueue} GP-07.`,
                `4 Live Running Projects · ${counts.totalWorks} Shift Board Works · separate from ${counts.openVerifierQueue} GP-07 items.`
              )
        }
        summaryText={`RON-SHO Work Control · Total Works: ${counts.totalWorks} · ACCEPTED: ${counts.accepted} · DONE: ${counts.done} · VERIFIED: ${counts.verified} · HOLD: ${counts.holdPending}`}
        primaryCta={{
          label: isLiveConnected
            ? bi('Mở Work ưu tiên', 'Inspect Priority Work')
            : bi('Cổng Q0', 'Q0 Gate'),
          onClick: () => {
            if (isLiveConnected && topPriorityWork) {
              setSelectedDagNodeId(topPriorityWork.id);
              selectEntity({ type: 'WORK', id: topPriorityWork.id }, true);
            } else {
              setViewMode('DEPENDENCY');
              setSelectedDagNodeId('WRK-Q0-AUTH-001');
              selectEntity({ type: 'WORK', id: 'WRK-Q0-AUTH-001' }, true);
            }
          },
        }}
      />

      {/* LIVE PROJECTS STRIP — shown in DEMO mode; in LIVE mode projects live cleanly in M15 Project Hub */}
      {!isLiveConnected && (
      <section
        data-testid="m03-live-projects-strip"
        className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[var(--ui-radius)] p-3 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--accent-kicker)]">
              {bi('Dự án Sống đang vận hành (4)', 'Live Running Projects (4)')}
            </span>
            {activeProject && (
              <span className="text-[11.5px] text-[var(--text-secondary)]">
                · {bi('Đang lọc:', 'Filtered:')} <strong>{locale === 'en' ? activeProject.nameEn : activeProject.nameVi}</strong>
              </span>
            )}
          </div>
          {activeProject && (
            <button
              type="button"
              onClick={() => setActiveProjectId('ALL')}
              className="h-6 px-2 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
            >
              {bi('Hiện tất cả dự án', 'All projects')}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
          {LIVE_PROJECTS.map((prj) => {
            const isSelected = activeProjectId === prj.id;
            const matchCount = snapshot.works.filter((w) => {
              const hay = `${w.id} ${w.title} ${w.domain} ${w.workflowId} ${w.blocker ?? ''} ${w.nextAction}`.toUpperCase();
              return prj.keywords.some((kw) => hay.includes(kw));
            }).length;
            return (
              <button
                key={prj.id}
                type="button"
                data-testid={`live-project-${prj.id}`}
                onClick={() => {
                  setActiveProjectId((curr) => (curr === prj.id ? 'ALL' : prj.id));
                  if (viewMode === 'ANALYTICS') setViewMode('REGISTER');
                }}
                className={`p-2.5 rounded-[var(--ui-radius-xs)] text-left border transition-colors cursor-pointer space-y-1 ${
                  isSelected
                    ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)]">
                    {prj.code}
                  </span>
                  <StatusIndicator
                    label={locale === 'en' ? prj.stageEn : prj.stageVi}
                    level={prj.health}
                  />
                </div>
                <div className="text-[12.5px] font-bold text-[var(--text-primary)] leading-snug truncate">
                  {locale === 'en' ? prj.nameEn : prj.nameVi}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] font-mono-tech tabular-nums">
                  {matchCount} {bi('Work khớp chỉ mục', 'indexed Works')}
                </div>
              </button>
            );
          })}
        </div>
      </section>
      )}

      {/* COMPACT KPI STRIP — puts tabs + active view immediately above the fold */}
      <CompactKpiStrip
        items={[
          {
            id: 'total-works',
            label: bi('Tổng Work', 'Total Works'),
            value: counts.totalWorks,
            sublabel: `${counts.accepted} ACC · ${counts.done} DONE · ${counts.verified} VER`,
            tone: 'neutral',
            onClick: () => {
              setActiveProjectId('ALL');
              handleFilterChange('ALL');
              setPriorityFilter('ALL');
              if (viewMode === 'ANALYTICS') setViewMode('REGISTER');
            },
          },
          {
            id: 'done-gp07',
            label: bi('DONE chờ GP-07', 'DONE → GP-07'),
            value: counts.done,
            sublabel: bi('Chưa VERIFIED độc lập', 'Pending cross-family check'),
            tone: 'warn',
            onClick: () => {
              handleFilterChange('DONE');
              if (viewMode === 'ANALYTICS') setViewMode('REGISTER');
            },
          },
          {
            id: 'needs-ron-hold',
            label: bi('Chờ Ron / Hold', 'Needs Ron / Hold'),
            value: `${counts.needsRon} / ${counts.holdPending}`,
            sublabel: bi('Cần phán quyết T4', 'Awaiting T4 sign-off'),
            tone: 'accent',
            onClick: () => {
              handleFilterChange('NEEDS_RON');
              if (viewMode === 'ANALYTICS') setViewMode('REGISTER');
            },
          },
          {
            id: 'p0-blockers',
            label: bi('Chặn Q0 (P0)', 'P0 Blockers'),
            value: p0WorksCount,
            sublabel: bi('Chặn B10 & E2E', 'Blocking B10 & E2E'),
            tone: 'alert',
            onClick: () => {
              setPriorityFilter('P0');
              setNeedsRonOnly(false);
              setStateFilter('ALL');
              if (viewMode === 'ANALYTICS') setViewMode('REGISTER');
            },
          },
        ]}
      />

      {/* ACTION-RESULT LOCALITY WORKSPACE: Tab Bar sits directly on top of the active view */}
      <section className="min-w-0">
        <WorkspaceTabBar
          ariaLabel={bi('Chế độ hiển thị Quản trị Work', 'Work management views')}
          activeTab={viewMode}
          onChange={(id) => setViewMode(id as WorkViewMode)}
          tabs={[
            {
              id: 'REGISTER',
              label: bi('Danh sách Work', 'Work List'),
              count: filteredWorks.length,
              icon: <Table2 className="w-3.5 h-3.5" />,
            },
            {
              id: 'KANBAN',
              label: bi('Bảng Kanban', 'Kanban Board'),
              icon: <KanbanSquare className="w-3.5 h-3.5" />,
            },
            {
              id: 'DEPENDENCY',
              label: bi('Đồ thị Phụ thuộc DAG', 'Dependency DAG'),
              icon: <GitBranch className="w-3.5 h-3.5" />,
            },
            {
              id: 'CHECKPOINT',
              label: bi('Chuyển giao ca', 'Shift Handoff'),
              icon: <Milestone className="w-3.5 h-3.5" />,
            },
            {
              id: 'ANALYTICS',
              label: bi('Phân tích Biểu đồ', 'Analytics'),
              icon: <BarChart3 className="w-3.5 h-3.5" />,
            },
          ]}
          rightSlot={
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{bi('Xuất CSV', 'Export CSV')}</span>
            </button>
          }
        />

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-b-[var(--ui-radius)] overflow-hidden">
          {/* Shared Filter Toolbar (only on Register & Kanban views where filters apply directly) */}
          {(viewMode === 'REGISTER' || viewMode === 'KANBAN') && (
            <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'ALL', label: `${t('report.all')} (${snapshot.works.length})` },
                    { id: 'NEEDS_RON', label: `${bi('Chờ Ron', 'Needs Ron')} (${snapshot.works.filter((w) => w.needsRon).length})` },
                    { id: 'HOLD_PENDING', label: 'HOLD' },
                    { id: 'DONE', label: 'DONE' },
                    { id: 'VERIFIED', label: 'VERIFIED' },
                    { id: 'ACCEPTED', label: 'ACCEPTED' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleFilterChange(f.id)}
                    className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium border transition-colors cursor-pointer ${
                      activeFilterId === f.id
                        ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}

                <span className="w-px h-5 bg-[var(--border-hairline)] mx-1 hidden sm:inline-block" />

                {(['ALL', 'P0', 'P1', 'P2'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriorityFilter(p)}
                    className={`h-8 px-2 rounded-[var(--ui-radius-xs)] font-mono-tech text-[11.5px] font-semibold border transition-colors cursor-pointer ${
                      priorityFilter === p
                        ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {p === 'ALL' ? bi('Mọi mức', 'All prio') : p}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={bi('Tìm Work ID, OW, tác nhân...', 'Search Work ID, OW, actor...')}
                  className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] w-full sm:w-52"
                />
                <button
                  type="button"
                  onClick={() => setSortBy((s) => (s === 'priority' ? 'updatedAt' : s === 'updatedAt' ? 'id' : 'priority'))}
                  className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center gap-1 text-[12px] font-medium bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>{sortLabels[sortBy]}</span>
                </button>
              </div>
            </div>
          )}

          {/* VIEW 1: REGISTER */}
          {viewMode === 'REGISTER' && (
            <>
              {filteredWorks.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title={t('report.noMatches')}
                    description={bi('Thử xóa từ khóa hoặc đặt lại bộ lọc về Tất cả.', 'Clear search terms or reset filters to All.')}
                    action={
                      <button
                        type="button"
                        onClick={() => {
                          setSearchText('');
                          setPriorityFilter('ALL');
                          handleFilterChange('ALL');
                        }}
                        className="h-9 px-4 rounded-[var(--ui-radius-sm)] text-[13px] font-semibold border border-[var(--border-strong)] bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        {t('report.resetFilters')}
                      </button>
                    }
                  />
                </div>
              ) : (
                <>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[12.5px]">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11.5px] font-semibold text-[var(--text-muted)]">
                          <th className="py-2.5 px-3">Work ID</th>
                          <th className="py-2.5 px-3">{bi('Nhiệm vụ & Lĩnh vực', 'Mission & domain')}</th>
                          <th className="py-2.5 px-2.5">{bi('Trạng thái', 'State')}</th>
                          <th className="py-2.5 px-2.5">OW / Block</th>
                          <th className="py-2.5 px-2.5">{bi('Chủ sở hữu / AI', 'Owner / AI')}</th>
                          <th className="py-2.5 px-2.5">{bi('Bằng chứng', 'Evidence')}</th>
                          <th className="py-2.5 px-3">{bi('Điểm nghẽn / Tiếp theo', 'Blocker / Next')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]">
                        {filteredWorks.map((w) => {
                          const isSelected = selection?.type === 'WORK' && selection.id === w.id;
                          const level =
                            w.state === 'ACCEPTED'
                              ? 'nominal'
                              : w.state === 'VERIFIED'
                                ? 'accent'
                                : w.state === 'HOLD_PENDING'
                                  ? 'warning'
                                  : 'unknown';
                          return (
                            <tr
                              key={w.id}
                              onClick={() => selectEntity({ type: 'WORK', id: w.id }, true)}
                              className={`cursor-pointer transition-colors ${
                                isSelected ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-hover)]'
                              }`}
                            >
                              <td className="py-2.5 px-3 align-top whitespace-nowrap font-mono-tech text-[11.5px]">
                                <div className="font-bold text-[var(--text-primary)]">{w.id}</div>
                                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                  {w.priority} {w.needsRon ? '· NEEDS_RON' : ''}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 align-top max-w-[240px]">
                                <div className="font-semibold text-[var(--text-primary)] leading-snug [overflow-wrap:anywhere]">{w.title}</div>
                                <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">{w.domain}</div>
                              </td>
                              <td className="py-2.5 px-2.5 align-top whitespace-nowrap">
                                <StatusIndicator label={w.state} level={level} />
                              </td>
                              <td className="py-2.5 px-2.5 align-top font-mono-tech text-[11.5px] text-[var(--text-secondary)] max-w-[130px]">
                                <div className="font-semibold text-[var(--text-primary)]">{w.workflowId}</div>
                                <div className="text-[var(--text-muted)] leading-snug">{w.blockIds.join(', ')}</div>
                              </td>
                              <td className="py-2.5 px-2.5 align-top max-w-[160px]">
                                <div className="text-[var(--text-primary)] font-medium truncate">{w.ownerActorId}</div>
                                {w.sessionId ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigate('M04_AI_FLEET', { type: 'SESSION', id: w.sessionId! }, true);
                                    }}
                                    className="font-mono-tech text-[11px] text-[var(--accent-kicker)] hover:underline cursor-pointer truncate max-w-full block"
                                  >
                                    {w.sessionId}
                                  </button>
                                ) : (
                                  <span className="text-[11.5px] text-[var(--text-muted)]">
                                    {bi('Chưa gắn phiên', 'Unbound')}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-2.5 align-top whitespace-nowrap text-[11.5px] tabular-nums">
                                <span className="font-mono-tech text-[var(--text-primary)] font-bold">{w.evidenceLevel}</span>
                                <div className="text-[var(--text-muted)]">{w.evidenceRefs.length} {bi('tệp', 'refs')}</div>
                              </td>
                              <td className="py-2.5 px-3 align-top max-w-[210px] text-[11.5px] text-[var(--text-secondary)] leading-snug">
                                {w.blocker ? (
                                  <span className="text-[var(--accent-kicker)]">{w.blocker}</span>
                                ) : (
                                  <span>{w.nextAction}</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-[var(--border-hairline)]">
                    {filteredWorks.map((w) => {
                      const level =
                        w.state === 'ACCEPTED'
                          ? 'nominal'
                          : w.state === 'VERIFIED'
                            ? 'accent'
                            : w.state === 'HOLD_PENDING'
                              ? 'warning'
                              : 'unknown';
                      return (
                        <button
                          key={`m-wrk-${w.id}`}
                          type="button"
                          onClick={() => selectEntity({ type: 'WORK', id: w.id }, true)}
                          className="w-full p-4 text-left active:bg-[var(--bg-hover)] space-y-2 min-h-[82px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)]">
                              {w.id} · {w.priority}
                            </span>
                            <StatusIndicator label={w.state} level={level} />
                          </div>
                          <div className="text-[14px] font-bold text-[var(--text-primary)] leading-snug">
                            {w.title}
                          </div>
                          <div className="flex items-center justify-between gap-2 font-mono-tech text-[12px] text-[var(--text-muted)]">
                            <span className="truncate">
                              {w.ownerActorId} · {w.evidenceLevel} · {w.workflowId}
                            </span>
                            <ChevronRight className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}

          {/* VIEW 2: KANBAN */}
          {viewMode === 'KANBAN' && (
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
              {stateColumns.map((col) => {
                const colWorks = filteredWorks.filter((w) => w.state === col.key);
                return (
                  <div key={col.key} className="bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)] flex flex-col overflow-hidden">
                    <div className="px-3.5 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 bg-[var(--bg-elevated)]">
                      <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                        {col.title}
                      </span>
                      <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                        {colWorks.length} / {counts[col.countKey]}
                      </span>
                    </div>
                    <div className="p-2.5 space-y-2">
                      {colWorks.length === 0 ? (
                        <p className="text-[12.5px] text-[var(--text-muted)] py-4 text-center">{t('report.noMatches')}</p>
                      ) : (
                        colWorks.map((w) => (
                          <SpotlightCard
                            key={w.id}
                            onClick={() => selectEntity({ type: 'WORK', id: w.id }, true)}
                            className="p-3 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2 font-mono-tech text-[11.5px]">
                              <span className="text-[var(--accent-kicker)] font-bold">{w.id}</span>
                              <span className="text-[var(--text-muted)]">{w.priority} · {w.evidenceLevel}</span>
                            </div>
                            <div className="text-[13px] font-semibold text-[var(--text-primary)] leading-snug">
                              {w.title}
                            </div>
                            <div className="text-[12px] text-[var(--text-muted)]">
                              {w.workflowId} · {w.ownerActorId}
                            </div>
                          </SpotlightCard>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* VIEW 3: DEPENDENCY DAG */}
          {viewMode === 'DEPENDENCY' && (
            <div data-testid="m03-dag-view" className="p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] text-[var(--text-secondary)]">
                  {bi(
                    'Nhấn vào từng nút Work để xem tóm tắt trực tiếp và mở bảng Chi tiết & Đối chiếu. Cổng Q0 chặn tái kiểm định B10 và lát cắt E2E.',
                    'Click any Work node to preview inline and open Details & Verification. Q0 Gate blocks B10 requalification and First Slice E2E.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setHighlightQ0Path((v) => !v)}
                  className={`h-8 px-3 rounded-[var(--ui-radius-xs)] text-[12px] font-semibold border inline-flex items-center gap-1.5 cursor-pointer ${
                    highlightQ0Path
                      ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-kicker)]'
                      : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{bi('Làm nổi chuỗi chặn Q0', 'Highlight Q0 critical path')}</span>
                </button>
              </div>

              <div className="overflow-x-auto bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)] p-4">
                <svg viewBox="0 0 980 340" className="w-full min-w-[760px] h-auto" role="img" aria-label="Work Dependency DAG">
                  <defs>
                    <marker id="arrow-dag" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--border-strong)" />
                    </marker>
                    <marker id="arrow-dag-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-primary)" />
                    </marker>
                  </defs>
                  <g
                    stroke={highlightQ0Path ? 'var(--accent-primary)' : 'var(--border-strong)'}
                    strokeWidth={highlightQ0Path ? '2' : '1.5'}
                    fill="none"
                    markerEnd={highlightQ0Path ? 'url(#arrow-dag-hot)' : 'url(#arrow-dag)'}
                  >
                    <path d="M 220 75 L 285 75" />
                    <path d="M 505 75 L 570 75" />
                    <path d="M 505 75 C 535 75, 535 185, 570 185" />
                    <path d="M 790 75 L 820 130" />
                    <path d="M 790 185 L 820 130" />
                  </g>
                  <g stroke="var(--border-strong)" strokeWidth="1.5" fill="none" markerEnd="url(#arrow-dag)">
                    <path d="M 220 75 C 250 75, 250 185, 285 185" />
                    <path d="M 505 185 L 570 185" />
                    <path d="M 220 275 L 285 275" />
                  </g>
                  {[
                    { id: 'WRK-Q0-AUTH-001', label: 'WRK-Q0-AUTH-001', sub: 'GAP01 · Cổng Q0', x: 20, y: 40, accent: true },
                    { id: 'WRK-Q0-DRIFT-002', label: 'WRK-Q0-DRIFT-002', sub: 'GAP03 · 4 Block Drift', x: 290, y: 40, accent: true },
                    { id: 'WRK-MCP-GATE-004', label: 'WRK-MCP-GATE-004', sub: 'GAP05/06 · Pulse DEGRADED', x: 290, y: 150, accent: false },
                    { id: 'WRK-B10-REQUAL-003', label: 'WRK-B10-REQUAL-003', sub: 'GAP02 · Tái kiểm định B10', x: 575, y: 40, accent: false },
                    { id: 'WRK-SLICE1-E2E-005', label: 'WRK-SLICE1-E2E-005', sub: 'GAP08 · Lát cắt 8 OW', x: 575, y: 150, accent: true },
                    { id: 'WRK-HUB-SEAL-007', label: 'WRK-HUB-SEAL-007', sub: 'VERIFIED · 8 tài sản Hub', x: 20, y: 240, accent: false },
                    { id: 'WRK-UI-CC-009', label: 'WRK-UI-CC-009', sub: 'VERIFIED · Control Center UI', x: 290, y: 240, accent: false },
                  ].map((node) => {
                    const isPicked = selectedDagNodeId === node.id;
                    return (
                      <g
                        key={node.id}
                        onClick={() => {
                          setSelectedDagNodeId(node.id);
                          selectEntity({ type: 'WORK', id: node.id }, true);
                        }}
                        className="cursor-pointer"
                      >
                        <rect
                          x={node.x}
                          y={node.y}
                          width="210"
                          height="70"
                          rx="6"
                          fill={isPicked ? 'var(--bg-elevated)' : 'var(--bg-surface)'}
                          stroke={node.accent || isPicked ? 'var(--accent-primary)' : 'var(--border-strong)'}
                          strokeWidth={isPicked ? '2.5' : node.accent ? '1.75' : '1'}
                        />
                        <text x={node.x + 12} y={node.y + 27} fill="var(--text-primary)" fontSize="12" fontFamily="JetBrains Mono" fontWeight="700">
                          {node.label}
                        </text>
                        <text x={node.x + 12} y={node.y + 49} fill="var(--text-secondary)" fontSize="12" fontFamily="Be Vietnam Pro">
                          {node.sub}
                        </text>
                      </g>
                    );
                  })}
                  <g onClick={() => navigate('M02_DECISIONS')} className="cursor-pointer">
                    <rect x="825" y="95" width="135" height="72" rx="6" fill="var(--accent-primary)" />
                    <text x="838" y="124" fill="var(--accent-primary-ink)" fontSize="12" fontFamily="JetBrains Mono" fontWeight="700">
                      T4 ACCEPT
                    </text>
                    <text x="838" y="146" fill="var(--accent-primary-ink)" fontSize="12" fontFamily="Be Vietnam Pro" fontWeight="600">
                      {bi('Chủ quyền Ron', 'Ron Sovereign')}
                    </text>
                  </g>
                </svg>
              </div>

              {selectedDagWork && (
                <div className="p-3.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 font-mono-tech text-[12px]">
                      <span className="font-bold text-[var(--accent-kicker)]">{selectedDagWork.id}</span>
                      <span className="text-[var(--text-muted)]">· {selectedDagWork.priority} · {selectedDagWork.workflowId}</span>
                    </div>
                    <div className="text-[13.5px] font-bold text-[var(--text-primary)]">{selectedDagWork.title}</div>
                    <div className="text-[12.5px] text-[var(--text-secondary)]">{selectedDagWork.blocker || selectedDagWork.nextAction}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectEntity({ type: 'WORK', id: selectedDagWork.id }, true)}
                    className="h-8 px-3 rounded-[var(--ui-radius-xs)] text-[12.5px] font-semibold border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] shrink-0 cursor-pointer"
                  >
                    {t('report.openInspector')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* VIEW 4: CHECKPOINT & HANDOFF */}
          {viewMode === 'CHECKPOINT' && (
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredWorks.map((w) => (
                <SpotlightCard
                  key={w.id}
                  onClick={() => selectEntity({ type: 'WORK', id: w.id }, true)}
                  className="p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)]">{w.id}</span>
                    <StatusIndicator
                      label={w.state}
                      level={w.state === 'ACCEPTED' ? 'nominal' : w.state === 'VERIFIED' ? 'accent' : 'warning'}
                    />
                  </div>
                  <div className="text-[14px] font-bold text-[var(--text-primary)]">{w.title}</div>
                  <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]">
                    {w.checkpoint}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--text-muted)] tabular-nums">
                    <span>{w.ownerActorId}</span>
                    <span>{formatVietnamTime(w.updatedAt)}</span>
                  </div>
                </SpotlightCard>
              ))}
            </div>
          )}

          {/* VIEW 5: ANALYTICS */}
          {viewMode === 'ANALYTICS' && (
            <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
              <EditorialDonutCard
                title={bi(`Phân tách trạng thái ${counts.totalWorks} Work`, `Canonical ${counts.totalWorks}-Work state split`)}
                subtitle={bi(
                  `Tuân thủ nghiêm tách bạch 4 trạng thái nguồn, không gộp ${counts.openVerifierQueue} Verifier Queue.`,
                  `Strict 4-state separation from Shift Board, excluding ${counts.openVerifierQueue} Verifier Queue.`
                )}
                centerValue={counts.totalWorks}
                centerLabel="Works"
                slices={[
                  { label: 'ACCEPTED', value: counts.accepted, color: 'var(--data-emerald)' },
                  { label: bi('DONE (Chờ GP-07)', 'DONE (Awaiting GP-07)'), value: counts.done, color: 'var(--data-cyan)' },
                  { label: bi('HOLD / Tạm giữ', 'HOLD / Pending'), value: counts.holdPending, color: 'var(--accent-primary)' },
                  { label: 'VERIFIED (GP-07)', value: counts.verified, color: 'var(--data-volt)' },
                ]}
              />

              <EditorialHorizontalBarsCard
                title={bi('Mật độ ưu tiên & bằng chứng trong hồ sơ chỉ mục', 'Indexed Work priority & evidence levels')}
                subtitle={bi('Phân bổ ưu tiên P0/P1/P2 và mức bằng chứng E0-E5 trong các Work đại diện.', 'Priority distribution and evidence levels across indexed representative Works.')}
                items={[
                  {
                    id: 'p0-w',
                    label: bi('Work P0 (Chặn cổng Q0 / E2E)', 'P0 Works (Q0 / E2E blockers)'),
                    value: snapshot.works.filter((w) => w.priority === 'P0').length,
                    maxValue: snapshot.works.length,
                    color: 'var(--data-coral)',
                  },
                  {
                    id: 'p1-w',
                    label: bi('Work P1 (Vận hành & Kiểm định)', 'P1 Works (Ops & verification)'),
                    value: snapshot.works.filter((w) => w.priority === 'P1').length,
                    maxValue: snapshot.works.length,
                    color: 'var(--accent-primary)',
                  },
                  {
                    id: 'e4-w',
                    label: bi('Đạt bằng chứng mức E4+', 'Evidence level E4+'),
                    value: snapshot.works.filter((w) => w.evidenceLevel === 'E4' || w.evidenceLevel === 'E5').length,
                    maxValue: snapshot.works.length,
                    color: 'var(--data-emerald)',
                  },
                  {
                    id: 'ron-w',
                    label: bi('Gắn cờ chờ Ron (needs_ron)', 'Flagged needs_ron'),
                    value: snapshot.works.filter((w) => w.needsRon).length,
                    maxValue: snapshot.works.length,
                    color: 'var(--data-cyan)',
                  },
                ]}
              />
            </div>
          )}
        </div>
      </section>

      <OneNextActionStrip
        directive={
          isLiveConnected
            ? bi(
                `Rà soát ${counts.needsRon} Work chờ Ron T4 và đẩy ${counts.done} Work DONE qua kiểm định độc lập GP-07`,
                `Review ${counts.needsRon} Works awaiting Ron T4 and route ${counts.done} DONE Works through GP-07 verification`
              )
            : bi(
                `Mở khóa WRK-Q0-AUTH-001 và đẩy ${counts.done} Work DONE vào hàng đợi kiểm định độc lập GP-07`,
                `Unblock WRK-Q0-AUTH-001 and route ${counts.done} DONE Works through independent GP-07 verification`
              )
        }
        detail={bi(
          'Mọi chuyển đổi trạng thái sang VERIFIED phải do mô hình khác họ thực hiện trước khi trình Ron ký ACCEPTED.',
          'Every transition to VERIFIED requires an independent model family before Ron signs ACCEPTED.'
        )}
        primaryAction={{
          label: bi('Mở Kiểm định GP-07', 'Open GP-07 Verification'),
          onClick: () => navigate('M07_VERIFICATION'),
        }}
        secondaryAction={{
          label: bi('Xem Phê duyệt T4 (M02)', 'Review T4 Decisions (M02)'),
          onClick: () => navigate('M02_DECISIONS'),
        }}
      />
    </div>
  );
};

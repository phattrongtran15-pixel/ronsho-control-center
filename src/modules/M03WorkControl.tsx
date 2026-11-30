import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronRight, GitBranch, KanbanSquare, Milestone, Table2 } from 'lucide-react';
import { formatVietnamTime } from '../data/adapter';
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
import { EmptyState, StatusIndicator } from '../components/ui/Primitives';
import type { CanonicalWorkState } from '../types/controlCenter';

type WorkViewMode = 'REGISTER' | 'KANBAN' | 'DEPENDENCY' | 'CHECKPOINT';

export const M03WorkControl: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, selection, selectEntity, navigate } = useControlCenter();
  const [viewMode, setViewMode] = useState<WorkViewMode>('REGISTER');
  const [searchText, setSearchText] = useState('');
  const [stateFilter, setStateFilter] = useState<'ALL' | CanonicalWorkState>('ALL');
  const [needsRonOnly, setNeedsRonOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'priority' | 'updatedAt' | 'id'>('priority');

  const isDemo = snapshot.meta.dataMode === 'DEMO';

  const stateColumns: { key: CanonicalWorkState; title: string; countKey: 'holdPending' | 'done' | 'verified' | 'accepted' }[] = [
    { key: 'HOLD_PENDING', title: bi('HOLD / Tạm giữ', 'HOLD / Pending'), countKey: 'holdPending' },
    { key: 'DONE', title: bi('DONE (Chờ GP-07)', 'DONE (Awaiting GP-07)'), countKey: 'done' },
    { key: 'VERIFIED', title: 'VERIFIED (GP-07)', countKey: 'verified' },
    { key: 'ACCEPTED', title: bi('ACCEPTED (Nguồn báo)', 'ACCEPTED (Reported)'), countKey: 'accepted' },
  ];

  const viewModeLabels: Record<WorkViewMode, string> = {
    REGISTER: bi('Đăng bộ', 'Register'),
    KANBAN: 'Kanban',
    DEPENDENCY: bi('Phụ thuộc DAG', 'DAG'),
    CHECKPOINT: bi('Bàn giao', 'Handoff'),
  };

  const sortLabels: Record<'priority' | 'updatedAt' | 'id', string> = {
    priority: bi('Ưu tiên', 'Priority'),
    updatedAt: bi('Cập nhật', 'Updated'),
    id: 'Work ID',
  };

  const filteredWorks = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = snapshot.works.filter((w) => {
      if (stateFilter !== 'ALL' && w.state !== stateFilter) return false;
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
  }, [snapshot.works, searchText, stateFilter, needsRonOnly, sortBy]);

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

  const { counts } = snapshot;
  const workVelocity24h = useMemo(
    () => buildModuleSparkline24h('work_velocity', counts.totalWorks, snapshot.meta.captureAt),
    [counts.totalWorks, snapshot.meta.captureAt]
  );

  return (
    <div className="space-y-5">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        title={t('mod.M03_WORK.title')}
        scope={bi(
          `Đăng bộ ${counts.totalWorks} Work chuẩn từ Shift Board, tách riêng ${counts.openVerifierQueue} hàng đợi kiểm định GP-07.`,
          `Canonical Shift Board register of ${counts.totalWorks} Works, excluding ${counts.openVerifierQueue} open GP-07 verifier queue items.`
        )}
        summaryText={`RON-SHO Work Control · Total: ${counts.totalWorks} · ACCEPTED: ${counts.accepted} · DONE: ${counts.done} · VERIFIED: ${counts.verified} · HOLD: ${counts.holdPending} · Needs Ron: ${counts.needsRon}`}
        extraActions={
          <div className="flex items-center border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {(
              [
                { id: 'REGISTER', label: viewModeLabels.REGISTER, icon: <Table2 className="w-3.5 h-3.5" /> },
                { id: 'KANBAN', label: viewModeLabels.KANBAN, icon: <KanbanSquare className="w-3.5 h-3.5" /> },
                { id: 'DEPENDENCY', label: 'DAG', icon: <GitBranch className="w-3.5 h-3.5" /> },
                { id: 'CHECKPOINT', label: viewModeLabels.CHECKPOINT, icon: <Milestone className="w-3.5 h-3.5" /> },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className={`h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === m.id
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
        watermark="170"
        verdictTitle={bi(
          `${counts.done} Work ở trạng thái DONE chưa qua kiểm định GP-07; 2 nút gốc Q0 đang chặn lát cắt E2E.`,
          `${counts.done} DONE Works await independent GP-07 verification; 2 root Q0 nodes block the First Slice E2E graph.`
        )}
        verdictBody={bi(
          'Cổng Q0 (WRK-Q0-AUTH-001 & WRK-Q0-DRIFT-002) là tiền điều kiện bắt buộc để tái kiểm định B10 và kích hoạt lát cắt 8 OW cốt lõi.',
          'Q0 gate works (WRK-Q0-AUTH-001 & WRK-Q0-DRIFT-002) strictly gate B10 requalification and the 8-OW First Slice E2E run.'
        )}
        metaItems={[
          {
            label: bi('Nguồn dữ liệu', 'Source'),
            value: isDemo
              ? bi('[Mẫu / Fixture] Shift Board (Chưa nối :8001)', '[Demo / Fixture] Shift Board (:8001 offline)')
              : 'GET :8001/health/shift-board',
            mono: !isDemo,
          },
          { label: bi('Lập chỉ mục', 'Indexed'), value: `${snapshot.works.length} / ${counts.totalWorks}` },
          { label: bi('Hàng đợi tách riêng', 'Separate queue'), value: `${counts.openVerifierQueue} GP-07` },
        ]}
        primaryTile={{
          kicker: bi('Tổng Canonical Works', 'Total Canonical Works'),
          value: counts.totalWorks,
          tone: 'neutral',
          chart: (
            <MiniSparkline
              data={workVelocity24h}
              label={bi('Tốc độ', 'Velocity')}
              isFixture={isDemo}
              metricLabel={bi('Tiến độ', 'Velocity')}
              valueUnit="Works"
              tone="neutral"
              ariaLabel={bi(
                `Xu hướng 24 giờ tốc độ hoàn thành Work, hiện đạt ${counts.totalWorks}`,
                `Last 24 hours Work completion velocity, currently ${counts.totalWorks}`
              )}
            />
          ),
          subtext: `${counts.accepted} ACCEPTED · ${counts.done} DONE · ${counts.verified} VERIFIED · ${counts.holdPending} HOLD`,
          onClick: () => handleFilterChange('ALL'),
        }}
        secondaryTile={{
          kicker: bi('DONE chờ GP-07', 'DONE awaiting GP-07'),
          value: counts.done,
          tone: 'neutral',
          subtext: bi('Chưa đạt VERIFIED độc lập', 'Not yet independently VERIFIED'),
          onClick: () => handleFilterChange('DONE'),
        }}
        tertiaryTile={{
          kicker: bi('Chờ Ron / Tạm giữ', 'Needs Ron / Hold'),
          value: `${counts.needsRon} / ${counts.holdPending}`,
          tone: 'accent',
          subtext: bi('Chặn cổng Q0 · cần phán quyết T4', 'Blocking Q0 gate · T4 decision required'),
          onClick: () => handleFilterChange('NEEDS_RON'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('Phân tách trạng thái 170 Work', 'Canonical Work state split')}
          subtitle={bi('Tuân thủ nghiêm tách bạch 4 trạng thái nguồn, không gộp 50 Verifier Queue.', 'Strict 4-state separation from Shift Board, excluding 50 Verifier Queue.')}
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
      </section>

      {/* LAYER 4 · EVIDENCE LEDGER */}
      <EvidenceLedgerCard
        title={bi(`Đăng bộ Work (${viewModeLabels[viewMode]})`, `Work ledger (${viewModeLabels[viewMode]})`)}
        subtitle={bi(
          'Nhấn bất kỳ bản ghi nào để mở Thanh soi đối chiếu chi tiết, nút phụ thuộc và bằng chứng.',
          'Select any record to inspect evidence refs, dependencies, and checkpoints.'
        )}
        filters={[
          { id: 'ALL', label: `${t('report.all')} (${snapshot.works.length})` },
          { id: 'NEEDS_RON', label: `${bi('Chờ Ron', 'Needs Ron')} (${snapshot.works.filter((w) => w.needsRon).length})` },
          { id: 'HOLD_PENDING', label: 'HOLD' },
          { id: 'DONE', label: 'DONE' },
          { id: 'VERIFIED', label: 'VERIFIED' },
          { id: 'ACCEPTED', label: 'ACCEPTED' },
        ]}
        activeFilter={activeFilterId}
        onFilterChange={handleFilterChange}
        searchValue={searchText}
        onSearchChange={setSearchText}
        rightControls={
          <button
            type="button"
            onClick={() => setSortBy((s) => (s === 'priority' ? 'updatedAt' : s === 'updatedAt' ? 'id' : 'priority'))}
            className="h-9 px-3 inline-flex items-center gap-1.5 text-[13px] font-medium bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[var(--text-primary)] cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>{bi('Xếp theo:', 'Sort:')} {sortLabels[sortBy]}</span>
          </button>
        }
      >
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
                        handleFilterChange('ALL');
                      }}
                      className="h-9 px-4 text-[13px] font-semibold border border-[var(--border-strong)] bg-[var(--bg-elevated)] cursor-pointer"
                    >
                      {t('report.resetFilters')}
                    </button>
                  }
                />
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13px] min-w-[820px]">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12.5px] font-semibold text-[var(--text-muted)]">
                        <th className="py-3 px-4">Work ID</th>
                        <th className="py-3 px-4">{bi('Nhiệm vụ & Lĩnh vực', 'Mission & domain')}</th>
                        <th className="py-3 px-3">{bi('Trạng thái', 'State')}</th>
                        <th className="py-3 px-3">OW / Block</th>
                        <th className="py-3 px-3">{bi('Chủ sở hữu / AI', 'Owner / AI')}</th>
                        <th className="py-3 px-3">{bi('Bằng chứng', 'Evidence')}</th>
                        <th className="py-3 px-4">{bi('Điểm nghẽn / Tiếp theo', 'Blocker / Next action')}</th>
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
                            <td className="py-3 px-4 align-top whitespace-nowrap font-mono-tech text-[12.5px]">
                              <div className="font-bold text-[var(--text-primary)]">{w.id}</div>
                              <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                                {w.priority} {w.needsRon ? '· NEEDS_RON' : ''}
                              </div>
                            </td>
                            <td className="py-3 px-4 align-top max-w-md">
                              <div className="font-semibold text-[var(--text-primary)] leading-snug">{w.title}</div>
                              <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">{w.domain}</div>
                            </td>
                            <td className="py-3 px-3 align-top whitespace-nowrap">
                              <StatusIndicator label={w.state} level={level} />
                            </td>
                            <td className="py-3 px-3 align-top font-mono-tech text-[12px] text-[var(--text-secondary)] whitespace-nowrap">
                              <div>{w.workflowId}</div>
                              <div className="text-[var(--text-muted)]">{w.blockIds.join(', ')}</div>
                            </td>
                            <td className="py-3 px-3 align-top whitespace-nowrap">
                              <div className="text-[var(--text-primary)] font-medium">{w.ownerActorId}</div>
                              {w.sessionId ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate('M04_AI_FLEET', { type: 'SESSION', id: w.sessionId! }, true);
                                  }}
                                  className="font-mono-tech text-[12px] text-[var(--accent-kicker)] hover:underline cursor-pointer"
                                >
                                  {w.sessionId}
                                </button>
                              ) : (
                                <span className="text-[12.5px] text-[var(--text-muted)]">
                                  {bi('Chưa gắn phiên', 'Unbound')}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 align-top whitespace-nowrap text-[12.5px] tabular-nums">
                              <span className="font-mono-tech text-[var(--text-primary)] font-bold">{w.evidenceLevel}</span>
                              <div className="text-[var(--text-muted)]">{w.evidenceRefs.length} {bi('tệp', 'refs')}</div>
                            </td>
                            <td className="py-3 px-4 align-top max-w-xs text-[12.5px] text-[var(--text-secondary)]">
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

                {/* Mobile Touch Ledger Cards */}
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
                          <span className="font-mono-tech text-[12.5px] font-bold text-[var(--accent-kicker)]">
                            {w.id} · {w.priority}
                          </span>
                          <StatusIndicator label={w.state} level={level} />
                        </div>
                        <div className="text-[14.5px] font-bold text-[var(--text-primary)] leading-snug">
                          {w.title}
                        </div>
                        <div className="flex items-center justify-between gap-2 font-mono-tech text-[12px] text-[var(--text-muted)]">
                          <span className="truncate">
                            {w.ownerActorId} · {w.evidenceLevel} · {w.workflowId}
                          </span>
                          <ChevronRight className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" />
                        </div>
                        {w.blocker && (
                          <div className="text-[12.5px] text-[var(--data-coral)] line-clamp-2 pt-1 border-t border-[var(--border-hairline)]">
                            {w.blocker}
                          </div>
                        )}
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
                <div key={col.key} className="bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex flex-col">
                  <div className="px-3.5 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 bg-[var(--bg-elevated)]">
                    <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                      {col.title}
                    </span>
                    <span className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
                      {colWorks.length} / {counts[col.countKey]}
                    </span>
                  </div>
                  <div className="p-2.5 space-y-2">
                    {colWorks.length === 0 ? (
                      <p className="text-[13px] text-[var(--text-muted)] py-4 text-center">{t('report.noMatches')}</p>
                    ) : (
                      colWorks.map((w) => (
                        <SpotlightCard
                          key={w.id}
                          onClick={() => selectEntity({ type: 'WORK', id: w.id }, true)}
                          className="p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono-tech text-[12px]">
                            <span className="text-[var(--accent-kicker)] font-bold">{w.id}</span>
                            <span className="text-[var(--text-muted)]">{w.priority} · {w.evidenceLevel}</span>
                          </div>
                          <div className="text-[13.5px] font-semibold text-[var(--text-primary)] leading-snug">
                            {w.title}
                          </div>
                          <div className="text-[12.5px] text-[var(--text-muted)]">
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
          <div className="p-4 sm:p-5 space-y-3">
            <p className="text-[13px] text-[var(--text-secondary)]">
              {bi(
                'Nhấn vào từng nút Work để mở Thanh soi. Cổng Q0 (WRK-Q0-AUTH-001 & WRK-Q0-DRIFT-002) chặn nhánh tái kiểm định B10 và lát cắt E2E.',
                'Click any Work node to open Inspector. Q0 Gate (WRK-Q0-AUTH-001 & WRK-Q0-DRIFT-002) blocks B10 requalification and the First Slice E2E.'
              )}
            </p>
            <div className="overflow-x-auto bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4">
              <svg viewBox="0 0 980 340" className="w-full min-w-[760px] h-auto" role="img" aria-label="Work Dependency DAG">
                <defs>
                  <marker id="arrow-dag" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--border-strong)" />
                  </marker>
                </defs>
                <g stroke="var(--border-strong)" strokeWidth="1.5" fill="none" markerEnd="url(#arrow-dag)">
                  <path d="M 220 75 L 285 75" />
                  <path d="M 220 75 C 250 75, 250 185, 285 185" />
                  <path d="M 505 75 L 570 75" />
                  <path d="M 505 75 C 535 75, 535 185, 570 185" />
                  <path d="M 505 185 L 570 185" />
                  <path d="M 790 75 L 820 130" />
                  <path d="M 790 185 L 820 130" />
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
                ].map((node) => (
                  <g key={node.id} onClick={() => selectEntity({ type: 'WORK', id: node.id }, true)} className="cursor-pointer">
                    <rect
                      x={node.x}
                      y={node.y}
                      width="210"
                      height="70"
                      fill="var(--bg-surface)"
                      stroke={node.accent ? 'var(--accent-primary)' : 'var(--border-strong)'}
                      strokeWidth={node.accent ? '2' : '1'}
                    />
                    <text x={node.x + 12} y={node.y + 27} fill="var(--text-primary)" fontSize="12" fontFamily="JetBrains Mono" fontWeight="700">
                      {node.label}
                    </text>
                    <text x={node.x + 12} y={node.y + 49} fill="var(--text-secondary)" fontSize="12" fontFamily="Be Vietnam Pro">
                      {node.sub}
                    </text>
                  </g>
                ))}
                <g onClick={() => navigate('M02_DECISIONS')} className="cursor-pointer">
                  <rect x="825" y="95" width="135" height="72" fill="var(--accent-primary)" />
                  <text x="838" y="124" fill="var(--accent-primary-ink)" fontSize="12" fontFamily="JetBrains Mono" fontWeight="700">
                    T4 ACCEPT
                  </text>
                  <text x="838" y="146" fill="var(--accent-primary-ink)" fontSize="12" fontFamily="Be Vietnam Pro" fontWeight="600">
                    {bi('Chủ quyền Ron', 'Ron Sovereign')}
                  </text>
                </g>
              </svg>
            </div>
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
                  <span className="font-mono-tech text-[12.5px] font-bold text-[var(--accent-kicker)]">{w.id}</span>
                  <StatusIndicator
                    label={w.state}
                    level={w.state === 'ACCEPTED' ? 'nominal' : w.state === 'VERIFIED' ? 'accent' : 'warning'}
                  />
                </div>
                <div className="text-[14.5px] font-bold text-[var(--text-primary)]">{w.title}</div>
                <div className="p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)]">
                  {w.checkpoint}
                </div>
                <div className="flex items-center justify-between gap-2 text-[12.5px] text-[var(--text-muted)] tabular-nums">
                  <span>{w.ownerActorId}</span>
                  <span>{formatVietnamTime(w.updatedAt)}</span>
                </div>
              </SpotlightCard>
            ))}
          </div>
        )}
      </EvidenceLedgerCard>

      {/* LAYER 5 · ONE NEXT ACTION */}
      <OneNextActionStrip
        directive={bi(
          `Mở khóa WRK-Q0-AUTH-001 và đẩy ${counts.done} Work DONE vào hàng đợi kiểm định độc lập GP-07`,
          `Unblock WRK-Q0-AUTH-001 and route ${counts.done} DONE Works through independent GP-07 verification`
        )}
        detail={bi(
          'Mọi chuyển đổi trạng thái sang VERIFIED phải do mô hình khác họ thực hiện trước khi trình Ron ký ACCEPTED.',
          'Every transition to VERIFIED requires an independent model family before Ron signs ACCEPTED.'
        )}
        primaryAction={{
          label: bi('Mở Kiểm định GP-07 (M07)', 'Open GP-07 Verification (M07)'),
          onClick: () => navigate('M07_VERIFICATION'),
        }}
        secondaryAction={{
          label: bi('Xem Quyết định Q0 (M02)', 'Review Q0 Decisions (M02)'),
          onClick: () => navigate('M02_DECISIONS'),
        }}
      />
    </div>
  );
};

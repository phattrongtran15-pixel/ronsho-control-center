import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronRight, Layers, Scale, ShieldAlert } from 'lucide-react';
import { computeWorkStateMatrix, formatBytes, formatNullableMetric, shortHash } from '../data/adapter';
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
import { StatusIndicator } from '../components/ui/Primitives';

const MOTHER_FLOW_STAGES = [
  { id: '01', name: 'Demand', module: 'M03_WORK' as const },
  { id: '02', name: 'Mission', module: 'M01_EXECUTIVE' as const },
  { id: '03', name: 'Outcome', module: 'M02_DECISIONS' as const },
  { id: '04', name: 'Work', module: 'M03_WORK' as const },
  { id: '05', name: 'Capability', module: 'M09_ASSETS' as const },
  { id: '06', name: 'Actor / Tool', module: 'M04_AI_FLEET' as const },
  { id: '07', name: 'Execution', module: 'M06_RUNTIME_OPS' as const },
  { id: '08', name: 'Evidence', module: 'M09_ASSETS' as const },
  { id: '09', name: 'Verification', module: 'M07_VERIFICATION' as const },
  { id: '10', name: 'Acceptance', module: 'M02_DECISIONS' as const },
  { id: '11', name: 'Learning', module: 'M10_KNOWLEDGE' as const },
  { id: '12', name: 'Reuse', module: 'M08_ARCHITECTURE' as const },
];

export const M01ExecutiveOverview: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, navigate, selectEntity } = useControlCenter();
  const { counts, meta, blocks, decisions, sessions, gaps } = snapshot;

  const [ledgerTab, setLedgerTab] = useState<'DECISIONS' | 'BLOCKS' | 'SESSIONS'>('DECISIONS');
  const [searchText, setSearchText] = useState('');

  const workMatrix = computeWorkStateMatrix(counts);
  const p0Gaps = gaps.filter((g) => g.severity === 'P0');
  const driftBlocks = blocks.filter((b) => b.comparison === 'DRIFT');

  const summaryText = `RON-SHO Control Center (${meta.captureAt}) · Works: ${counts.totalWorks} (${counts.accepted} ACCEPTED, ${counts.done} DONE, ${counts.verified} VERIFIED, ${counts.holdPending} HOLD) · Needs Ron: ${counts.needsRon} · Verifier Queue: ${counts.openVerifierQueue} · Pulse :8001: DEGRADED · P0 Gaps: ${p0Gaps.length}`;

  const workDonutSlices = [
    { label: 'ACCEPTED', value: counts.accepted, color: 'var(--data-emerald)' },
    { label: 'DONE (Wait GP-07)', value: counts.done, color: 'var(--data-cyan)' },
    { label: 'HOLD / PENDING', value: counts.holdPending, color: 'var(--accent-primary)' },
    { label: 'VERIFIED (GP-07)', value: counts.verified, color: 'var(--data-volt)' },
  ];

  const sessionBars = sessions.slice(0, 6).map((s) => ({
    id: s.id,
    label: s.aiHome,
    sublabel: s.platform,
    value: s.contextPercent,
    maxValue: 100,
    unit: '%',
    onClick: () => selectEntity({ type: 'SESSION', id: s.id }, true),
  }));

  const filteredDecisions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return decisions;
    return decisions.filter((d) => `${d.id} ${d.workId} ${d.mission} ${d.problem}`.toLowerCase().includes(q));
  }, [decisions, searchText]);

  const filteredBlocks = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return blocks;
    return blocks.filter((b) => `${b.id} ${b.name} ${b.layer} ${b.comparison}`.toLowerCase().includes(q));
  }, [blocks, searchText]);

  const filteredSessions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => `${s.id} ${s.aiHome} ${s.platform} ${s.workId ?? ''}`.toLowerCase().includes(q));
  }, [sessions, searchText]);

  return (
    <div className="space-y-6">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        code="RPT-01"
        category={bi('TOÀN CẢNH ĐIỀU HÀNH · EXECUTIVE BRIEF', 'EXECUTIVE COMMAND BRIEF · SOVEREIGN OVERVIEW')}
        title={t('mod.M01_EXECUTIVE.title')}
        scope={bi(
          'Bàn điều hành hợp nhất nền tảng RON AIOS. Biến nhu cầu thành kết quả kiểm chứng độc lập và năng lực tái sử dụng — với chủ quyền nghiệm thu thuộc về con người.',
          'Unified executive control plane for RON AIOS. Turns demand into independently verified outcomes and reusable capability under strict human sovereignty.'
        )}
        summaryText={summaryText}
      />

      {/* LAYER 2 · EXECUTIVE VERDICT HERO + 3-TILE COLOR-BLOCKED BENTO KPIs */}
      <VerdictHero
        watermark="E4"
        verdictTitle={bi(
          'Hệ thống đang ở trạng thái Fail-Closed: 5 lỗ hổng P0 và Pulse :8001 DEGRADED cần khóa cổng Q0 trước E2E.',
          'System operating Fail-Closed: 5 P0 gaps and Pulse :8001 DEGRADED require Q0 gate clearance before E2E.'
        )}
        verdictBody={bi(
          `Canonical Shift Board ghi nhận ${counts.totalWorks} Work (tách riêng ${counts.openVerifierQueue} mục Verifier Queue GP-07), ${driftBlocks.length} Core Blocks bị lệch facade SHA và ${counts.needsRon} hồ sơ chờ Ron phê duyệt T4.`,
          `Canonical Shift Board tracks ${counts.totalWorks} Works (excluding ${counts.openVerifierQueue} open GP-07 verifier queue items), ${driftBlocks.length} drifted Core Block facades, and ${counts.needsRon} items awaiting Ron's T4 approval.`
        )}
        metaItems={[
          { label: 'HOST', value: meta.host },
          { label: 'GIT HEAD', value: shortHash(meta.gitHead, 10), copyable: meta.gitHead },
          { label: 'E2E COVERAGE', value: meta.globalE2ECoverage },
          { label: 'AUDIT WINDOW', value: meta.auditWindowUtc },
        ]}
        primaryTile={{
          kicker: bi('TỔNG WORK (SHIFT BOARD)', 'TOTAL WORKS (SHIFT BOARD)'),
          value: counts.totalWorks,
          subtext: `${counts.accepted} ACCEPTED · ${counts.done} DONE · ${counts.verified} VERIFIED · ${counts.holdPending} HOLD (${bi('không cộng 50 queue', 'excl. 50 queue')})`,
          onClick: () => navigate('M03_WORK'),
        }}
        secondaryTile={{
          kicker: bi('CHỜ RON (NEEDS_RON)', 'NEEDS RON (T4 GATE)'),
          value: counts.needsRon,
          subtext: bi(`${p0Gaps.length} lỗ hổng P0 đang fail-closed`, `${p0Gaps.length} P0 gaps fail-closed`),
          onClick: () => navigate('M02_DECISIONS'),
        }}
        tertiaryTile={{
          kicker: 'PULSE :8001 · GP-07',
          value: 'DEGRADED',
          subtext: bi(
            `Queue GP-07: ${counts.openVerifierQueue} · In-flight: ${counts.inFlight}`,
            `GP-07 Queue: ${counts.openVerifierQueue} · In-flight: ${counts.inFlight}`
          ),
          onClick: () => navigate('M06_RUNTIME_OPS'),
        }}
      />

      {/* COMPACT MOTHER FLOW RAIL (1-row horizontal snap-scrolling on mobile, sleek inline row on desktop) */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3.5 sm:p-4 space-y-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tech text-[10.5px] font-bold tracking-[0.11em] uppercase text-[var(--text-muted)]">
            MOTHER FLOW
          </span>
          <span className="font-mono-tech text-[10.5px] text-[var(--accent-kicker)] uppercase tracking-[0.06em]">
            {t('mobile.swipeSteps')}
          </span>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto snap-rail pb-1">
          {MOTHER_FLOW_STAGES.map((stage, idx) => (
            <React.Fragment key={stage.id}>
              <button
                type="button"
                onClick={() => navigate(stage.module)}
                className="snap-start shrink-0 min-h-[36px] px-2.5 py-1.5 bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] hover:border-[var(--accent-primary)] font-mono-tech text-[11px] font-medium text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                <span className="text-[var(--accent-kicker)] mr-1">{stage.id}</span>
                {stage.name}
              </button>
              {idx < MOTHER_FLOW_STAGES.length - 1 && (
                <ArrowRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              )}
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* LAYER 3 · VISUAL STORY (2-COLUMN ANALYTICAL ROW: SVG DONUT + AI CONTEXT BARS) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('PHÂN BỔ 170 WORK THEO TRẠNG THÁI NGUỒN', '170 WORKS · CANONICAL STATE DISTRIBUTION')}
          subtitle={bi(
            `Đối soát shift-board: ${workMatrix.accountedSum}/${workMatrix.totalWorks} · DONE ≠ VERIFIED ≠ ACCEPTED.`,
            `Shift-board reconciliation: ${workMatrix.accountedSum}/${workMatrix.totalWorks} · DONE ≠ VERIFIED ≠ ACCEPTED.`
          )}
          centerValue={counts.totalWorks}
          centerLabel="WORKS"
          slices={workDonutSlices}
        />

        <EditorialHorizontalBarsCard
          title={bi('NGƯỠNG NGỮ CẢNH ĐỘI TÀU AI (CONTEXT %)', 'AI FLEET CONTEXT UTILIZATION (%)')}
          subtitle={bi(
            'Tín hiệu ngữ cảnh thực tế từ :8001/health/dashboard — giữ nguyên UNKNOWN nếu nguồn trống.',
            'Observed context telemetry from :8001/health/dashboard — null fields honestly remain UNKNOWN.'
          )}
          items={sessionBars}
          warningThresholdPct={80}
          warningLabel={bi('CẢNH BÁO > 80%', 'ALERT > 80%')}
        />
      </section>

      {/* STATIC AUDIT INVENTORY STRIP (Explicitly marked static, NOT live) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 min-w-0">
        <SpotlightCard onClick={() => navigate('M08_ARCHITECTURE')} className="p-4 space-y-1.5">
          <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
            CORE BLOCKS ({meta.auditWindowUtc.slice(0, 10)})
          </div>
          <div className="font-display text-[26px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
            {counts.coreBlocks}
          </div>
          <div className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
            {counts.pythonFilesInBlocks} py · {driftBlocks.length} DRIFT
          </div>
        </SpotlightCard>

        <SpotlightCard onClick={() => navigate('M09_ASSETS')} className="p-4 space-y-1.5">
          <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
            SKILL CARDS (PHYSICAL)
          </div>
          <div className="font-display text-[26px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
            {counts.skillCardsPhysical}
          </div>
          <div className="font-mono-tech text-[11px] text-[var(--accent-kicker)]">
            vs {counts.skillCardsMasterReported} Master
          </div>
        </SpotlightCard>

        <SpotlightCard onClick={() => navigate('M05_SAFETY_LOCKS')} className="p-4 space-y-1.5">
          <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
            ACTIVE LOCKS (FCFS)
          </div>
          <div className="font-display text-[26px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
            {counts.activeLocks}
          </div>
          <div className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
            {bi('0 khóa ≠ FCFS đã chứng minh', '0 locks ≠ FCFS proven')}
          </div>
        </SpotlightCard>

        <SpotlightCard onClick={() => navigate('M08_ARCHITECTURE')} className="p-4 space-y-1.5">
          <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
            AIOS.DB (WAL META)
          </div>
          <div className="font-display text-[26px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
            {formatBytes(counts.dbBytes)}
          </div>
          <div className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
            {counts.logicalTablesContract} tables · {counts.zoneContracts} zones
          </div>
        </SpotlightCard>
      </section>

      {/* LAYER 4 · EVIDENCE LEDGER (Decisions / 10 Core Blocks / AI Sessions — Desktop Table + Mobile Touch Cards) */}
      <EvidenceLedgerCard
        title={bi('SỔ CÁI BẰNG CHỨNG ĐIỀU HÀNH (EVIDENCE LEDGER)', 'OPERATIONAL EVIDENCE LEDGER')}
        subtitle={bi(
          'Nhấn bất kỳ bản ghi nào để mở Contextual Inspector truy xuất Expected vs Actual và bằng chứng gốc.',
          'Select any row or card to open Contextual Inspector with Expected vs Actual and provenance.'
        )}
        filters={[
          { id: 'DECISIONS', label: `${bi('Quyết định Ron', 'Ron Decisions')} (${decisions.length})` },
          { id: 'BLOCKS', label: `${bi('10 Core Blocks', '10 Core Blocks')} (${blocks.length})` },
          { id: 'SESSIONS', label: `${bi('Phiên AI', 'AI Sessions')} (${sessions.length})` },
        ]}
        activeFilter={ledgerTab}
        onFilterChange={(id) => setLedgerTab(id as 'DECISIONS' | 'BLOCKS' | 'SESSIONS')}
        searchValue={searchText}
        onSearchChange={setSearchText}
        rightControls={
          <button
            type="button"
            onClick={() =>
              navigate(
                ledgerTab === 'DECISIONS'
                  ? 'M02_DECISIONS'
                  : ledgerTab === 'BLOCKS'
                    ? 'M08_ARCHITECTURE'
                    : 'M04_AI_FLEET'
              )
            }
            className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--accent-kicker)] hover:underline"
          >
            {bi('Mở toàn bộ phân khu →', 'Open full module →')}
          </button>
        }
      >
        {/* DECISIONS TAB */}
        {ledgerTab === 'DECISIONS' && (
          <>
            {/* Desktop Hairline Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[11px] uppercase tracking-[0.09em] text-[var(--text-muted)]">
                    <th className="py-3 px-4">ID / Work</th>
                    <th className="py-3 px-4">{bi('Hồ sơ Quyết định', 'Decision Mission')}</th>
                    <th className="py-3 px-4">{bi('Ưu tiên', 'Priority')}</th>
                    <th className="py-3 px-4">{bi('Thẩm quyền', 'Authority')}</th>
                    <th className="py-3 px-4 text-right">{bi('Phương án', 'Options')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredDecisions.map((dec) => (
                    <tr
                      key={dec.id}
                      onClick={() => selectEntity({ type: 'DECISION', id: dec.id }, true)}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap font-mono-tech">
                        <div className="font-bold text-[var(--text-primary)]">{dec.id}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{dec.workId}</div>
                      </td>
                      <td className="py-3 px-4 max-w-lg">
                        <div className="font-semibold text-[var(--text-primary)]">{dec.mission}</div>
                        <div className="text-[12.5px] text-[var(--text-secondary)] line-clamp-1 mt-0.5">{dec.problem}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusIndicator
                          label={dec.priority}
                          level={dec.priority === 'P0' ? 'critical' : 'warning'}
                        />
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-[11.5px] text-[var(--text-secondary)] whitespace-nowrap">
                        {dec.authorityRequired}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech tabular-nums text-[var(--text-primary)]">
                        {dec.options.length}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Touch Ledger Cards (< 768px) */}
            <div className="md:hidden divide-y divide-[var(--border-hairline)]">
              {filteredDecisions.map((dec) => (
                <button
                  key={`m-dec-${dec.id}`}
                  type="button"
                  onClick={() => selectEntity({ type: 'DECISION', id: dec.id }, true)}
                  className="w-full p-4 text-left active:bg-[var(--bg-hover)] space-y-2 min-h-[72px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)]">
                      {dec.id} · {dec.workId}
                    </span>
                    <StatusIndicator
                      label={dec.priority}
                      level={dec.priority === 'P0' ? 'critical' : 'warning'}
                    />
                  </div>
                  <div className="text-[14.5px] font-bold text-[var(--text-primary)] leading-snug">
                    {dec.mission}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--text-muted)] font-mono-tech">
                    <span className="truncate">{dec.authorityRequired}</span>
                    <ChevronRight className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" />
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {/* CORE BLOCKS TAB */}
        {ledgerTab === 'BLOCKS' && (
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {filteredBlocks.map((block) => {
              const level =
                block.comparison === 'MATCH_PREFIX'
                  ? 'nominal'
                  : block.comparison === 'DRIFT'
                    ? 'critical'
                    : 'warning';
              return (
                <SpotlightCard
                  key={block.id}
                  onClick={() => selectEntity({ type: 'BLOCK', id: block.id }, true)}
                  className="p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-display text-[19px] font-bold text-[var(--text-primary)]">
                      {block.id}
                    </span>
                    <StatusIndicator
                      label={
                        block.comparison === 'MATCH_PREFIX'
                          ? 'MATCH'
                          : block.comparison === 'DRIFT'
                            ? 'DRIFT'
                            : 'NO PREFIX'
                      }
                      level={level}
                    />
                  </div>
                  <div>
                    <div className="text-[13.5px] font-semibold text-[var(--text-primary)] leading-snug">
                      {block.name}
                    </div>
                    <div className="font-mono-tech text-[11px] text-[var(--text-muted)] mt-1">
                      {block.layer} · {block.pythonFiles} py · {block.methods.length} methods
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[var(--border-hairline)] font-mono-tech text-[11px] text-[var(--text-secondary)] truncate">
                    SHA {shortHash(block.sha256, 10)}
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        )}

        {/* AI SESSIONS TAB */}
        {ledgerTab === 'SESSIONS' && (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[11px] uppercase tracking-[0.09em] text-[var(--text-muted)]">
                    <th className="py-3 px-4">AI Home</th>
                    <th className="py-3 px-4">{bi('Bề mặt', 'Surface')}</th>
                    <th className="py-3 px-4">Work ID</th>
                    <th className="py-3 px-4 text-right">Context %</th>
                    <th className="py-3 px-4 text-right">{bi('Trạng thái', 'Status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredSessions.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => selectEntity({ type: 'SESSION', id: s.id }, true)}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        {s.aiHome}
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-[12px] text-[var(--text-secondary)]">
                        {s.platform}
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-[12px] text-[var(--text-secondary)] whitespace-nowrap">
                        {s.workId || 'UNKNOWN'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tech tabular-nums text-[var(--text-primary)]">
                        {formatNullableMetric(s.contextPercent, '%')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <StatusIndicator
                          label={s.status}
                          level={s.status === 'ONLINE' ? 'nominal' : s.status === 'DEGRADED' ? 'critical' : 'warning'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-[var(--border-hairline)]">
              {filteredSessions.map((s) => (
                <button
                  key={`m-ses-${s.id}`}
                  type="button"
                  onClick={() => selectEntity({ type: 'SESSION', id: s.id }, true)}
                  className="w-full p-4 text-left active:bg-[var(--bg-hover)] space-y-2 min-h-[68px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[14.5px] text-[var(--text-primary)]">{s.aiHome}</span>
                    <StatusIndicator
                      label={s.status}
                      level={s.status === 'ONLINE' ? 'nominal' : s.status === 'DEGRADED' ? 'critical' : 'warning'}
                    />
                  </div>
                  <div className="flex items-center justify-between font-mono-tech text-[11.5px] text-[var(--text-muted)]">
                    <span>{s.platform} · {s.workId || 'UNKNOWN'}</span>
                    <span className="text-[var(--text-primary)] font-semibold">
                      CTX: {formatNullableMetric(s.contextPercent, '%')}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </EvidenceLedgerCard>

      {/* HONESTY INVARIANTS SUMMARY STRIP */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3 min-w-0">
        <SpotlightCard onClick={() => navigate('M05_SAFETY_LOCKS')} className="p-4 flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-[var(--accent-primary)] mt-0.5 shrink-0" />
          <div className="space-y-1 min-w-0">
            <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
              {bi('Active Locks: 0 (Chưa chứng minh FCFS)', 'Active Locks: 0 (FCFS Unproven)')}
            </div>
            <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
              {bi('Cần test tranh chấp 2 actor (OW09) trước khi khẳng định chống ghi đè.', 'Requires 2-actor contention test (OW09) before claiming lock proof.')}
            </p>
          </div>
        </SpotlightCard>

        <SpotlightCard onClick={() => navigate('M07_VERIFICATION')} className="p-4 flex items-start gap-3">
          <Scale className="w-4 h-4 text-[var(--data-cyan)] mt-0.5 shrink-0" />
          <div className="space-y-1 min-w-0">
            <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
              DONE ({counts.done}) ≠ VERIFIED ({counts.verified}) ≠ ACCEPTED ({counts.accepted})
            </div>
            <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
              {bi('Chặn tuyệt đối tự nghiệm thu theo Master §0.2 C1.', 'Strict fail-closed enforcement against self-acceptance (Master §0.2 C1).')}
            </p>
          </div>
        </SpotlightCard>

        <SpotlightCard onClick={() => navigate('M10_KNOWLEDGE')} className="p-4 flex items-start gap-3">
          <Layers className="w-4 h-4 text-[var(--data-emerald)] mt-0.5 shrink-0" />
          <div className="space-y-1 min-w-0">
            <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
              {bi('Độ phủ E2E: NOT_SCORABLE (0 lượt)', 'E2E Coverage: NOT_SCORABLE (0 runs)')}
            </div>
            <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
              {bi('24 Operational Workflows đang chờ phê duyệt (PROPOSED_24_NOT_ACCEPTED).', '24 Operational Workflows remain PROPOSED_24_NOT_ACCEPTED awaiting Ron.')}
            </p>
          </div>
        </SpotlightCard>
      </section>

      {/* LAYER 5 · ONE NEXT ACTION FOOTER STRIP */}
      <OneNextActionStrip
        directive={bi(
          'Hoàn thành cổng Q0 trước khi chạy lát cắt E2E đầu tiên (8 OW lõi)',
          'Clear Q0 Governance Gate before launching the First Slice E2E run (8 core OWs)'
        )}
        detail={bi(
          `Xác thực Work ID / Actor Receipt qua allocator thật và xử lý 3 xung đột P0: GAP01 (auto-ACCEPT vs Master C1), GAP02 (B10 status) và GAP03 (${driftBlocks.length} facade drift).`,
          `Verify real Work ID / Actor Receipt via allocator and resolve 3 P0 blockers: GAP01 (auto-ACCEPT vs Master C1), GAP02 (B10 status), and GAP03 (${driftBlocks.length} facade drift).`
        )}
        primaryAction={{
          label: bi('Mở Hồ Sơ Q0 (DEC-001)', 'Open Q0 Dossier (DEC-001)'),
          onClick: () => navigate('M02_DECISIONS', { type: 'DECISION', id: 'DEC-001' }, true),
        }}
        secondaryAction={{
          label: bi('Kiểm tra Pulse DEGRADED', 'Inspect Pulse DEGRADED'),
          onClick: () => navigate('M06_RUNTIME_OPS'),
        }}
      />
    </div>
  );
};

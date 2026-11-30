import React, { useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Lock, Scale, ShieldCheck, XCircle } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  EditorialDonutCard,
  EditorialHorizontalBarsCard,
  EvidenceLedgerCard,
  OneNextActionStrip,
  ReportMasthead,
  VerdictHero,
} from '../components/editorial/EditorialKit';
import { buildModuleSparkline24h } from '../components/editorial/sparkline';
import { MiniSparkline } from '../components/ui/Charts';
import { AuthorityGateBanner, HashChip, StatusIndicator } from '../components/ui/Primitives';

export const M07VerificationCenter: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, selection, selectEntity, navigate } = useControlCenter();
  const [verdictFilter, setVerdictFilter] = useState<'ALL' | 'QUEUE_PENDING' | 'VERIFIED' | 'BLOCKED'>('ALL');
  const [searchText, setSearchText] = useState('');
  const [selectedVerId, setSelectedVerId] = useState<string>(() => {
    if (selection?.type === 'VERIFICATION') return selection.id;
    return snapshot.verifications[0]?.id || '';
  });

  const filteredVers = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return snapshot.verifications.filter((v) => {
      if (verdictFilter !== 'ALL' && v.verdict !== verdictFilter) return false;
      if (q && !`${v.id} ${v.workId} ${v.title} ${v.builderFamily} ${v.verifierFamily}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [snapshot.verifications, verdictFilter, searchText]);

  const activeVer = useMemo(() => {
    const id = selection?.type === 'VERIFICATION' ? selection.id : selectedVerId;
    return snapshot.verifications.find((v) => v.id === id) || snapshot.verifications[0] || null;
  }, [selection, selectedVerId, snapshot.verifications]);

  const { counts, meta } = snapshot;
  const isDemo = meta.dataMode === 'DEMO';
  const verifierQueue24h = useMemo(
    () => buildModuleSparkline24h('verifier_queue', counts.openVerifierQueue, meta.captureAt),
    [counts.openVerifierQueue, meta.captureAt]
  );

  return (
    <div className="space-y-5">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        title={t('mod.M07_VERIFICATION.title')}
        scope={bi(
          'Tách bạch tuyệt đối DONE ≠ VERIFIED ≠ ACCEPTED và bắt buộc kiểm định khác họ mô hình (GP-07).',
          'Enforces DONE ≠ VERIFIED ≠ ACCEPTED separation and mandatory cross-family verification (GP-07).'
        )}
        summaryText={`RON-SHO Verification · Open Verifier Queue: ${counts.openVerifierQueue} (separate from 170 Works) · DONE: ${counts.done} · VERIFIED: ${counts.verified} · ACCEPTED: ${counts.accepted} · E2E Runs: ${meta.e2eRunsThisAudit}`}
        primaryCta={{
          label: bi('Mở Quyết định Ron (M02)', 'Open Decision Desk (M02)'),
          onClick: () => navigate('M02_DECISIONS'),
        }}
      />

      {/* LAYER 2 · EXECUTIVE VERDICT HERO */}
      <VerdictHero
        watermark="GP7"
        verdictTitle={bi(
          `${counts.openVerifierQueue} hồ sơ mở trong Verifier Queue (tách khỏi ${counts.totalWorks} Work); 0 lượt kiểm định GP-07 mới trong kỳ.`,
          `${counts.openVerifierQueue} open items in Verifier Queue (separate from ${counts.totalWorks} Works); 0 new GP-07 runs this audit.`
        )}
        verdictBody={bi(
          `Chỉ ${counts.verified} Work đạt VERIFIED trong khi ${counts.done} Work dừng ở DONE (báo cáo từ Builder). Hệ thống cấm tuyệt đối tự kiểm định cùng họ mô hình và tự nghiệm thu không qua Ron.`,
          `Only ${counts.verified} Works reached VERIFIED while ${counts.done} stop at DONE (builder claim). Same-family self-verification and self-acceptance are blocked Fail-Closed.`
        )}
        metaItems={[
          { label: bi('Hàng đợi', 'Queue'), value: bi(`${counts.openVerifierQueue} mở (Tách riêng)`, `${counts.openVerifierQueue} open (Separate)`) },
          { label: bi('E2E kỳ này', 'E2E this audit'), value: String(meta.e2eRunsThisAudit) },
          { label: bi('GP-07 kỳ này', 'GP-07 this audit'), value: String(meta.independentVerifiedThisAudit) },
        ]}
        primaryTile={{
          kicker: bi('Hàng đợi Verifier Queue', 'Open Verifier Queue'),
          value: counts.openVerifierQueue,
          tone: 'neutral',
          chart: (
            <MiniSparkline
              data={verifierQueue24h}
              label="GP-07"
              isFixture={isDemo}
              metricLabel={bi('Hàng đợi', 'GP-07 queue')}
              valueUnit={bi('hồ sơ', 'items')}
              tone="neutral"
              ariaLabel={bi(
                `Xu hướng 24 giờ hàng đợi kiểm định GP-07, hiện có ${counts.openVerifierQueue} hồ sơ`,
                `Last 24 hours GP-07 verifier queue trend, currently ${counts.openVerifierQueue}`
              )}
            />
          ),
          subtext: bi(`Tách biệt hoàn toàn khỏi tổng ${counts.totalWorks} Work`, `Strictly separate from ${counts.totalWorks} Shift Board Works`),
          onClick: () => setVerdictFilter('QUEUE_PENDING'),
        }}
        secondaryTile={{
          kicker: 'VERIFIED (GP-07)',
          value: counts.verified,
          tone: 'neutral',
          subtext: bi('Đã kiểm định độc lập, chưa phải ACCEPTED', 'Independently verified, not yet ACCEPTED'),
        }}
        tertiaryTile={{
          kicker: 'ACCEPTED / DONE',
          value: `${counts.accepted} / ${counts.done}`,
          tone: 'neutral',
          subtext: bi('DONE (Builder) ≠ ACCEPTED (T4 Ron)', 'DONE (Builder) ≠ ACCEPTED (T4 Ron)'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('Phân tách 3 trạng thái chất lượng', '3-state quality separation')}
          subtitle={bi('Đối chiếu DONE (Builder báo), VERIFIED (GP-07 khác họ) và ACCEPTED (T4 Ron).', 'Contrasts DONE (builder claim), VERIFIED (cross-family GP-07), and ACCEPTED (T4 Ron).')}
          centerValue={counts.done + counts.verified + counts.accepted}
          centerLabel={bi('Chuỗi', 'Pipeline')}
          slices={[
            { label: bi('ACCEPTED (Lịch sử T4)', 'ACCEPTED (T4 historical)'), value: counts.accepted, color: 'var(--data-emerald)' },
            { label: bi('DONE (Builder báo)', 'DONE (Builder claim)'), value: counts.done, color: 'var(--data-cyan)' },
            { label: 'VERIFIED (GP-07)', value: counts.verified, color: 'var(--accent-primary)' },
          ]}
        />

        <EditorialHorizontalBarsCard
          title={bi('Kiểm tra khác họ mô hình (B01.same_family)', 'Cross-family verifier compliance')}
          subtitle={bi('Số hồ sơ mẫu đạt kiểm tra khác họ, đang chờ hàng đợi hoặc bị chặn cổng Q0.', 'Representative verification dossiers by cross-family compliance and verdict.')}
          items={[
            {
              id: 'pass-fam',
              label: bi('Đạt khác họ mô hình (PASS)', 'Cross-family check PASS'),
              value: snapshot.verifications.filter((v) => v.independentFamilyCheck === 'PASS').length,
              maxValue: snapshot.verifications.length,
              color: 'var(--data-emerald)',
            },
            {
              id: 'ver-ok',
              label: bi('Đã ký VERIFIED (GP-07)', 'Signed VERIFIED (GP-07)'),
              value: snapshot.verifications.filter((v) => v.verdict === 'VERIFIED').length,
              maxValue: snapshot.verifications.length,
              color: 'var(--data-cyan)',
            },
            {
              id: 'ver-queue',
              label: bi('Đang chờ kiểm định (QUEUE_PENDING)', 'Awaiting queue (QUEUE_PENDING)'),
              value: snapshot.verifications.filter((v) => v.verdict === 'QUEUE_PENDING').length,
              maxValue: snapshot.verifications.length,
              color: 'var(--accent-primary)',
            },
            {
              id: 'ver-blk',
              label: bi('Bị chặn (BLOCKED / HOLD)', 'Blocked (BLOCKED / HOLD)'),
              value: snapshot.verifications.filter((v) => v.verdict === 'BLOCKED' || v.verdict === 'HOLD_REWORK').length,
              maxValue: snapshot.verifications.length,
              color: 'var(--data-coral)',
            },
          ]}
        />
      </section>

      <AuthorityGateBanner
        title={bi('Luật GP-07: Không tự kiểm định · Không tự nghiệm thu', 'GP-07 rule: No self-verification · No self-acceptance')}
        detail={bi(
          'Mọi hồ sơ kiểm định buộc phải có Verifier khác họ mô hình với Builder (kiểm qua B01.same_family). Chức năng điều phối hàng đợi bị khóa ở bản chỉ đọc.',
          'Every verification dossier requires a Verifier from a distinct model family (B01.same_family). Dispatch mutations remain locked in read-only mode.'
        )}
        endpoint="POST /control-tower/verifier-queue/action · /api/v2/convergence/dispatch_verifier"
      />

      {/* LAYER 4 · EVIDENCE LEDGER */}
      <EvidenceLedgerCard
        title={bi('Bàn kiểm định độc lập (Builder / Verifier)', 'Independent verification bench')}
        subtitle={bi('Chọn hồ sơ bên trái để đối chiếu Tiêu chí kỳ vọng, Quan sát thực tế và Artifact SHA-256.', 'Select a verification dossier to compare Expected Rubric vs Actual Observation and SHA-256 seal.')}
        filters={[
          { id: 'ALL', label: `${t('report.all')} (${snapshot.verifications.length})` },
          { id: 'QUEUE_PENDING', label: bi('Đang chờ', 'Queue pending') },
          { id: 'VERIFIED', label: 'VERIFIED' },
          { id: 'BLOCKED', label: bi('Bị chặn', 'Blocked') },
        ]}
        activeFilter={verdictFilter}
        onFilterChange={(id) => setVerdictFilter(id as 'ALL' | 'QUEUE_PENDING' | 'VERIFIED' | 'BLOCKED')}
        searchValue={searchText}
        onSearchChange={setSearchText}
      >
        <div className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Inbox */}
          <div className="xl:col-span-5 divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            {filteredVers.map((ver) => {
              const isSelected = activeVer?.id === ver.id;
              const verdictLevel =
                ver.verdict === 'VERIFIED' ? 'nominal' : ver.verdict === 'BLOCKED' ? 'critical' : 'warning';
              return (
                <button
                  key={ver.id}
                  type="button"
                  onClick={() => {
                    setSelectedVerId(ver.id);
                    selectEntity({ type: 'VERIFICATION', id: ver.id }, false);
                  }}
                  className={`w-full text-left p-4 transition-colors space-y-2 cursor-pointer ${
                    isSelected ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-hover)]'
                  }`}
                  style={isSelected ? { borderLeft: '3px solid var(--accent-primary)' } : undefined}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-mono-tech text-[12px] text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">{ver.id}</strong> · {ver.workId}
                    </span>
                    <StatusIndicator label={ver.verdict} level={verdictLevel} />
                  </div>
                  <div className="text-[14px] font-bold text-[var(--text-primary)] leading-snug">{ver.title}</div>
                  <div className="grid grid-cols-2 gap-2 text-[12.5px] text-[var(--text-secondary)]">
                    <div className="truncate">Builder: <span className="text-[var(--text-primary)] font-medium">{ver.builderFamily}</span></div>
                    <div className="truncate">Verifier: <span className="text-[var(--text-primary)] font-medium">{ver.verifierFamily}</span></div>
                  </div>
                  <div className="flex items-center justify-between text-[12.5px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-hairline)] tabular-nums">
                    <span className="text-[var(--data-emerald)] font-medium">GP-07: {ver.independentFamilyCheck}</span>
                    <span>{bi('Làm lại:', 'Rework:')} {ver.reworkCount} · {ver.humanAcceptance}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail Bench */}
          <div className="xl:col-span-7 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 sm:p-6 space-y-5">
            {activeVer && (
              <>
                <div className="pb-4 border-b border-[var(--border-hairline)] space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)]">
                      {activeVer.id} · Work {activeVer.workId}
                    </span>
                    <StatusIndicator
                      label={`${bi('Nghiệm thu:', 'Acceptance:')} ${activeVer.humanAcceptance}`}
                      level={activeVer.humanAcceptance === 'ACCEPTED' ? 'nominal' : 'warning'}
                    />
                  </div>
                  <h3 className="font-display text-[clamp(1.2rem,2.1vw,1.55rem)] font-bold text-[var(--text-primary)] leading-tight">
                    {activeVer.title}
                  </h3>
                  <div className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)]">
                    <ShieldCheck className="w-4 h-4 text-[var(--data-emerald)] shrink-0" />
                    <span>
                      {bi('Khác họ mô hình:', 'Cross-family:')} <strong className="text-[var(--text-primary)]">{activeVer.builderFamily}</strong> vs{' '}
                      <strong className="text-[var(--text-primary)]">{activeVer.verifierFamily}</strong>
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    <div className="text-[13px] font-semibold text-[var(--data-emerald)] flex items-center gap-1.5 mb-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {bi('Tiêu chí kỳ vọng (Expected Rubric)', 'Expected rubric')}
                    </div>
                    <p className="text-[13.5px] text-[var(--text-primary)] leading-relaxed">{activeVer.expected}</p>
                  </div>
                  <div className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    <div className="text-[13px] font-semibold text-[var(--accent-kicker)] flex items-center gap-1.5 mb-1">
                      <XCircle className="w-3.5 h-3.5" /> {bi('Quan sát thực tế (Actual Observation)', 'Actual observation')}
                    </div>
                    <p className="text-[13.5px] text-[var(--text-primary)] leading-relaxed">{activeVer.actual}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                  <div className="p-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    <div className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                      {bi('Kết quả kiểm thử', 'Test result')}
                    </div>
                    <div className="font-mono-tech text-[12.5px] text-[var(--text-primary)] mt-1">{activeVer.testResult}</div>
                  </div>
                  <div className="p-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    <div className="text-[12.5px] font-semibold text-[var(--text-muted)]">Artifact SHA-256</div>
                    <div className="mt-1">
                      <HashChip hash={activeVer.artifactSha256} length={16} />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[13px] font-semibold text-[var(--text-muted)]">
                    {bi('Hồ sơ bằng chứng', 'Evidence references')}
                  </div>
                  {activeVer.evidenceRefs.map((ref) => (
                    <div
                      key={ref}
                      className="font-mono-tech text-[12px] px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] break-all"
                    >
                      {ref}
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('M03_WORK', { type: 'WORK', id: activeVer.workId }, true)}
                      className="h-9 px-3 inline-flex items-center gap-1.5 text-[13px] font-medium border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <span className="font-mono-tech text-[12px]">{activeVer.workId}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('M02_DECISIONS')}
                      className="h-9 px-3 inline-flex items-center gap-1.5 text-[13px] font-medium border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      <span>{bi('Trung tâm quyết định', 'Decision desk')}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled
                    className="h-9 px-3.5 inline-flex items-center gap-1.5 text-[13px] font-medium bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-muted)] cursor-not-allowed"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{bi('Cổng nghiệm thu con người (Khóa T4)', 'Human acceptance gate (T4 locked)')}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </EvidenceLedgerCard>

      {/* LAYER 5 · ONE NEXT ACTION */}
      <OneNextActionStrip
        directive={bi(
          `Tái kiểm định độc lập B10 (GAP02) và xử lý hàng đợi ${counts.openVerifierQueue} mục GP-07 theo thứ tự Q0`,
          `Re-verify B10 independently (GAP02) and drain the ${counts.openVerifierQueue}-item GP-07 queue in Q0 order`
        )}
        detail={bi(
          `Cấm gộp ${counts.openVerifierQueue} mục kiểm định vào ${counts.totalWorks} Work; chỉ nâng trạng thái lên ACCEPTED sau chữ ký Ron.`,
          `Never conflate ${counts.openVerifierQueue} verifier items with ${counts.totalWorks} Works; elevate to ACCEPTED solely upon Ron T4 sign-off.`
        )}
        primaryAction={{
          label: bi('Mở Quyết định Ron (M02)', 'Open Decision Center (M02)'),
          onClick: () => navigate('M02_DECISIONS'),
        }}
        secondaryAction={{
          label: bi('Soi kiến trúc khối B10', 'Inspect B10 architecture'),
          onClick: () => selectEntity({ type: 'BLOCK', id: 'B10' }, true),
        }}
      />
    </div>
  );
};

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

  return (
    <div className="space-y-6">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        code="RPT-07"
        category={bi('KIỂM ĐỊNH ĐỘC LẬP · GP-07 CROSS-FAMILY QUALITY GATE', 'INDEPENDENT QA · GP-07 CROSS-FAMILY GATE')}
        title={t('mod.M07_VERIFICATION.title')}
        scope={bi(
          'Tách bạch tuyệt đối 3 trạng thái DONE ≠ VERIFIED ≠ ACCEPTED và bắt buộc Verifier khác họ mô hình với Builder (B01.same_family / B08.verify_gp07).',
          'Enforces strict DONE ≠ VERIFIED ≠ ACCEPTED separation and independent cross-family model verification (B01.same_family / B08.verify_gp07).'
        )}
        summaryText={`RON-SHO RPT-07 Verification · Open Verifier Queue: ${counts.openVerifierQueue} (separate from 170 Works) · DONE: ${counts.done} · VERIFIED: ${counts.verified} · ACCEPTED: ${counts.accepted} · E2E Runs: ${meta.e2eRunsThisAudit}`}
      />

      {/* LAYER 2 · EXECUTIVE VERDICT HERO */}
      <VerdictHero
        watermark="GP7"
        verdictTitle={bi(
          '50 hồ sơ đang mở trong Verifier Queue (tách riêng khỏi 170 Work); 0 lượt kiểm định GP-07 mới trong cửa sổ audit.',
          '50 items open in Verifier Queue (strictly separate from 170 Works); 0 new GP-07 runs in current audit window.'
        )}
        verdictBody={bi(
          'Chỉ 2 Work đạt VERIFIED trong khi 49 Work dừng ở DONE (builder claim). Hệ thống cấm tuyệt đối tự kiểm định cùng họ mô hình và tự nghiệm thu không qua Ron.',
          'Only 2 Works reached VERIFIED while 49 stop at DONE (builder claim). Same-family self-verification and self-acceptance are blocked fail-closed.'
        )}
        metaItems={[
          { label: 'QUEUE', value: `${counts.openVerifierQueue} OPEN (SEPARATE)` },
          { label: 'E2E THIS AUDIT', value: String(meta.e2eRunsThisAudit) },
          { label: 'GP-07 THIS AUDIT', value: String(meta.independentVerifiedThisAudit) },
        ]}
        primaryTile={{
          kicker: bi('HÀNG ĐỢI VERIFIER QUEUE', 'OPEN VERIFIER QUEUE'),
          value: counts.openVerifierQueue,
          subtext: bi('Tách biệt hoàn toàn khỏi tổng 170 Work', 'Strictly separate from 170 Shift Board Works'),
        }}
        secondaryTile={{
          kicker: bi('VERIFIED (GP-07)', 'VERIFIED (GP-07)'),
          value: counts.verified,
          subtext: bi('Đã kiểm định độc lập — chưa phải ACCEPTED', 'Independently verified — not yet ACCEPTED'),
        }}
        tertiaryTile={{
          kicker: bi('ACCEPTED / DONE', 'ACCEPTED / DONE'),
          value: `${counts.accepted} / ${counts.done}`,
          subtext: bi('DONE (builder) ≠ ACCEPTED (T4 Ron)', 'DONE (builder) ≠ ACCEPTED (T4 Ron)'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('PHÂN TÁCH 3 TRẠNG THÁI CHẤT LƯỢNG', '3-STATE QUALITY SEPARATION')}
          subtitle={bi('Đối chiếu DONE (builder claim), VERIFIED (GP-07 khác họ) và ACCEPTED (T4 Ron).', 'Contrasts DONE (builder claim), VERIFIED (cross-family GP-07), and ACCEPTED (T4 Ron).')}
          centerValue={counts.done + counts.verified + counts.accepted}
          centerLabel="PIPELINE"
          slices={[
            { label: 'ACCEPTED (T4 Historical)', value: counts.accepted, color: 'var(--data-emerald)' },
            { label: 'DONE (Builder Claim)', value: counts.done, color: 'var(--data-cyan)' },
            { label: 'VERIFIED (GP-07)', value: counts.verified, color: 'var(--accent-primary)' },
          ]}
        />

        <EditorialHorizontalBarsCard
          title={bi('KIỂM TRA KHÁC HỌ MÔ HÌNH (B01.SAME_FAMILY)', 'CROSS-FAMILY VERIFIER COMPLIANCE')}
          subtitle={bi('Số hồ sơ mẫu đạt kiểm tra khác họ, đang chờ hàng đợi hoặc bị chặn cổng Q0.', 'Representative verification dossiers by cross-family compliance and verdict.')}
          items={[
            {
              id: 'pass-fam',
              label: bi('Đạt khác họ mô hình (PASS)', 'Cross-Family Check PASS'),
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
              label: bi('Đang chờ kiểm định (QUEUE_PENDING)', 'Awaiting Queue (QUEUE_PENDING)'),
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
        title={bi('Luật GP-07: Không Tự Kiểm Định · Không Tự Nghiệm Thu', 'GP-07 Rule: No Self-Verification · No Self-Acceptance')}
        detail={bi(
          'Mọi hồ sơ kiểm định buộc phải có Verifier khác họ mô hình với Builder (kiểm qua B01.same_family). Chức năng đẩy/xử lý hàng đợi bị khóa ở bản đọc-chỉ.',
          'Every verification dossier requires a Verifier from a distinct model family (B01.same_family). Dispatch mutations remain locked in read-only mode.'
        )}
        endpoint="POST /control-tower/verifier-queue/action · /api/v2/convergence/dispatch_verifier"
      />

      {/* LAYER 4 · EVIDENCE LEDGER (Master-Detail Verification Bench) */}
      <EvidenceLedgerCard
        title={bi('BÀN KIỂM ĐỊNH ĐỘC LẬP (BUILDER / VERIFIER MATRIX)', 'INDEPENDENT VERIFICATION BENCH')}
        subtitle={bi('Chọn hồ sơ bên trái để đối chiếu Expected Rubric vs Actual Observation và Artifact SHA-256.', 'Select a verification dossier to compare Expected Rubric vs Actual Observation and SHA-256 seal.')}
        filters={[
          { id: 'ALL', label: `${t('report.all')} (${snapshot.verifications.length})` },
          { id: 'QUEUE_PENDING', label: 'QUEUE_PENDING' },
          { id: 'VERIFIED', label: 'VERIFIED' },
          { id: 'BLOCKED', label: 'BLOCKED' },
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
                  className={`w-full text-left p-4 transition-colors space-y-2 ${
                    isSelected ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-hover)]'
                  }`}
                  style={isSelected ? { borderLeft: '3px solid var(--accent-primary)' } : undefined}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">{ver.id}</strong> · {ver.workId}
                    </span>
                    <StatusIndicator label={ver.verdict} level={verdictLevel} />
                  </div>
                  <div className="text-[14px] font-bold text-[var(--text-primary)] leading-snug">{ver.title}</div>
                  <div className="grid grid-cols-2 gap-2 font-mono-tech text-[11px] text-[var(--text-secondary)]">
                    <div className="truncate">B: <span className="text-[var(--text-primary)]">{ver.builderFamily}</span></div>
                    <div className="truncate">V: <span className="text-[var(--text-primary)]">{ver.verifierFamily}</span></div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-tech text-[var(--text-muted)] pt-1 border-t border-[var(--border-hairline)]">
                    <span className="text-[var(--data-emerald)]">GP-07: {ver.independentFamilyCheck}</span>
                    <span>Rework: {ver.reworkCount} · {ver.humanAcceptance}</span>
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
                    <span className="font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)]">
                      {activeVer.id} · Work {activeVer.workId}
                    </span>
                    <StatusIndicator
                      label={`ACCEPTANCE: ${activeVer.humanAcceptance}`}
                      level={activeVer.humanAcceptance === 'ACCEPTED' ? 'nominal' : 'warning'}
                    />
                  </div>
                  <h3 className="font-display text-[clamp(1.2rem,2.1vw,1.55rem)] font-bold text-[var(--text-primary)] leading-tight">
                    {activeVer.title}
                  </h3>
                  <div className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)]">
                    <ShieldCheck className="w-4 h-4 text-[var(--data-emerald)] shrink-0" />
                    <span>
                      {bi('Khác họ:', 'Cross-Family:')} <strong className="text-[var(--text-primary)]">{activeVer.builderFamily}</strong> vs{' '}
                      <strong className="text-[var(--text-primary)]">{activeVer.verifierFamily}</strong>
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    <div className="font-mono-tech text-[10.5px] font-bold text-[var(--data-emerald)] flex items-center gap-1.5 mb-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> EXPECTED RUBRIC
                    </div>
                    <p className="text-[13px] text-[var(--text-primary)] leading-relaxed">{activeVer.expected}</p>
                  </div>
                  <div className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    <div className="font-mono-tech text-[10.5px] font-bold text-[var(--accent-kicker)] flex items-center gap-1.5 mb-1">
                      <XCircle className="w-3.5 h-3.5" /> ACTUAL OBSERVATION
                    </div>
                    <p className="text-[13px] text-[var(--text-primary)] leading-relaxed">{activeVer.actual}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                  <div className="p-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">TEST RESULT</div>
                    <div className="font-mono-tech text-[12px] text-[var(--text-primary)] mt-1">{activeVer.testResult}</div>
                  </div>
                  <div className="p-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">ARTIFACT SHA-256</div>
                    <div className="mt-1">
                      <HashChip hash={activeVer.artifactSha256} length={16} />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    {bi('HỒ SƠ BẰNG CHỨNG', 'EVIDENCE REFERENCES')}
                  </div>
                  {activeVer.evidenceRefs.map((ref) => (
                    <div
                      key={ref}
                      className="font-mono-tech text-[11.5px] px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] break-all"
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
                      className="h-9 px-3 inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]"
                    >
                      <span>Work {activeVer.workId}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('M02_DECISIONS')}
                      className="h-9 px-3 inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      <span>Decision Desk</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled
                    className="h-9 px-3.5 inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-muted)] cursor-not-allowed"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>HUMAN ACCEPTANCE GATE</span>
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
          'Tái kiểm định độc lập B10 (GAP02) và xử lý hàng đợi 50 mục GP-07 theo thứ tự ưu tiên Q0',
          'Re-verify B10 independently (GAP02) and drain the 50-item GP-07 queue in Q0 priority order'
        )}
        detail={bi(
          'Cấm gộp 50 mục kiểm định vào 170 Work; chỉ nâng trạng thái lên ACCEPTED sau khi có chữ ký Ron.',
          'Never conflate the 50 verifier items with 170 Works; elevate to ACCEPTED solely upon Ron T4 sign-off.'
        )}
        primaryAction={{
          label: bi('Mở Decision Center (M02)', 'Open Decision Center (M02)'),
          onClick: () => navigate('M02_DECISIONS'),
        }}
        secondaryAction={{
          label: bi('Inspect B10 Architecture', 'Inspect B10 Architecture'),
          onClick: () => selectEntity({ type: 'BLOCK', id: 'B10' }, true),
        }}
      />
    </div>
  );
};

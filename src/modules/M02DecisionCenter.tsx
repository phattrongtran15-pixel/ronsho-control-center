import React, { useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Lock, Scale, ShieldAlert } from 'lucide-react';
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
import { AuthorityGateBanner, StatusIndicator } from '../components/ui/Primitives';
import type { DecisionPacket } from '../types/controlCenter';

export const M02DecisionCenter: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, selection, selectEntity, navigate } = useControlCenter();
  const [groupFilter, setGroupFilter] = useState<'ALL' | DecisionPacket['group']>('ALL');
  const [searchText, setSearchText] = useState('');
  const [selectedDecisionId, setSelectedDecisionId] = useState<string>(() => {
    if (selection?.type === 'DECISION') return selection.id;
    return snapshot.decisions[0]?.id || '';
  });

  const groupLabels: Record<DecisionPacket['group'], string> = {
    P0_GOVERNANCE_CONFLICT: bi('Xung đột Luật & Kiến trúc (P0)', 'Governance & Architecture Conflict (P0)'),
    SOVEREIGN_ACCEPTANCE: bi('Nghiệm thu Chủ quyền (T4)', 'Sovereign Acceptance (T4)'),
    OPERATIONAL_ESCALATION: bi('Leo thang Vận hành & Dữ liệu', 'Operational Escalation'),
  };

  const activeDecision = useMemo(() => {
    const idFromContext = selection?.type === 'DECISION' ? selection.id : selectedDecisionId;
    return snapshot.decisions.find((d) => d.id === idFromContext) || snapshot.decisions[0] || null;
  }, [selection, selectedDecisionId, snapshot.decisions]);

  const filteredDecisions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return snapshot.decisions.filter((d) => {
      if (groupFilter !== 'ALL' && d.group !== groupFilter) return false;
      if (q && !`${d.id} ${d.workId} ${d.mission} ${d.problem}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [groupFilter, searchText, snapshot.decisions]);

  const handleSelectDecision = (dec: DecisionPacket) => {
    setSelectedDecisionId(dec.id);
    selectEntity({ type: 'DECISION', id: dec.id }, false);
  };

  const p0Count = snapshot.decisions.filter((d) => d.priority === 'P0').length;
  const p1Count = snapshot.decisions.filter((d) => d.priority === 'P1').length;
  const govCount = snapshot.decisions.filter((d) => d.group === 'P0_GOVERNANCE_CONFLICT').length;
  const accCount = snapshot.decisions.filter((d) => d.group === 'SOVEREIGN_ACCEPTANCE').length;
  const opsCount = snapshot.decisions.filter((d) => d.group === 'OPERATIONAL_ESCALATION').length;

  const relatedWork = activeDecision
    ? snapshot.works.find((w) => w.id === activeDecision.workId) || null
    : null;
  const relatedSession = activeDecision?.relatedSessionId
    ? snapshot.sessions.find((s) => s.id === activeDecision.relatedSessionId) || null
    : null;

  return (
    <div className="space-y-6">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        code="RPT-02"
        category={bi('CHỦ QUYỀN CON NGƯỜI · T4 DECISION DESK', 'HUMAN SOVEREIGNTY · T4 DECISION DESK')}
        title={t('mod.M02_DECISIONS.title')}
        scope={bi(
          `Hộp thư ưu tiên quyết định tối cao dành riêng cho Ron (${snapshot.counts.needsRon} hồ sơ needs_ron). Đối soát Expected vs Actual và phương án có ranh giới thẩm quyền T4.`,
          `Priority executive decision inbox exclusively for Ron (${snapshot.counts.needsRon} needs_ron items). Compares Expected vs Actual with fail-closed T4 authority gates.`
        )}
        summaryText={`RON-SHO RPT-02 Decisions · Needs Ron: ${snapshot.counts.needsRon} · P0 Conflicts: ${p0Count} · P1: ${p1Count} · Posture: FAIL-CLOSED`}
      />

      {/* LAYER 2 · EXECUTIVE VERDICT HERO */}
      <VerdictHero
        watermark="Q0"
        verdictTitle={bi(
          'Mọi thao tác ký nghiệm thu bị khóa fail-closed cho tới khi xác thực thẩm quyền T4 và giải quyết GAP01.',
          'All acceptance mutations remain fail-closed until T4 identity is verified and GAP01 conflict is resolved.'
        )}
        verdictBody={bi(
          'Control Center tuyệt đối không tự duyệt (ACCEPT), không tự bịa phương án hoặc kết quả. Mỗi hồ sơ hiển thị đầy đủ Expected vs Actual, mức độ đảo ngược và bằng chứng gốc.',
          'Control Center never auto-accepts or fabricates trade-offs. Every dossier binds Expected vs Actual, reversibility, and physical evidence references.'
        )}
        metaItems={[
          { label: 'AUTHORITY', value: 'T4 HUMAN SOVEREIGN' },
          { label: 'GATE ENDPOINT', value: 'POST /control-tower/work/sovereign-action' },
          { label: 'SNAPSHOT', value: snapshot.meta.captureAt },
        ]}
        primaryTile={{
          kicker: bi('CHỜ QUYẾT ĐỊNH RON', 'NEEDS RON APPROVAL'),
          value: snapshot.counts.needsRon,
          subtext: bi(`${p0Count} hồ sơ P0 nghiêm trọng · ${p1Count} hồ sơ P1`, `${p0Count} critical P0 · ${p1Count} P1 dossiers`),
        }}
        secondaryTile={{
          kicker: bi('XUNG ĐỘT LUẬT P0', 'P0 CONFLICTS'),
          value: govCount,
          subtext: bi('Master C1 vs AGENTS.md · B10 · Drift', 'Master C1 vs AGENTS.md · B10 · Drift'),
          onClick: () => setGroupFilter('P0_GOVERNANCE_CONFLICT'),
        }}
        tertiaryTile={{
          kicker: bi('TRẠNG THÁI GHI SỔ', 'MUTATION POSTURE'),
          value: 'FAIL-CLOSED',
          subtext: bi('Chế độ đọc-chỉ bảo vệ chủ quyền T4', 'Read-only safeguard for T4 sovereignty'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('PHÂN NHÓM HỒ SƠ CHỜ QUYẾT ĐỊNH', 'DECISION DOSSIERS BY CATEGORY')}
          subtitle={bi('Phân loại theo xung đột luật P0, nghiệm thu chủ quyền T4 và leo thang vận hành.', 'Grouped by P0 governance conflicts, T4 acceptance, and operational escalations.')}
          centerValue={snapshot.decisions.length}
          centerLabel="DOSSIERS"
          slices={[
            { label: groupLabels.P0_GOVERNANCE_CONFLICT, value: govCount, color: 'var(--data-coral)' },
            { label: groupLabels.SOVEREIGN_ACCEPTANCE, value: accCount, color: 'var(--accent-primary)' },
            { label: groupLabels.OPERATIONAL_ESCALATION, value: opsCount, color: 'var(--data-cyan)' },
          ]}
        />

        <EditorialHorizontalBarsCard
          title={bi('PHÂN BỔ MỨC ĐỘ ƯU TIÊN & BẰNG CHỨNG', 'PRIORITY & EVIDENCE WEIGHT')}
          subtitle={bi('Số lượng hồ sơ theo cấp ưu tiên và số phương án đối soát đang mở.', 'Decision dossier counts by priority tier and open option matrices.')}
          items={[
            {
              id: 'p0',
              label: bi('Ưu tiên P0 (Chặn cổng Q0 / E2E)', 'Priority P0 (Blocks Q0 / E2E)'),
              value: p0Count,
              maxValue: Math.max(1, snapshot.decisions.length),
              color: 'var(--data-coral)',
            },
            {
              id: 'p1',
              label: bi('Ưu tiên P1 (Nghiệm thu & Leo thang)', 'Priority P1 (Acceptance & Escalation)'),
              value: p1Count,
              maxValue: Math.max(1, snapshot.decisions.length),
              color: 'var(--accent-primary)',
            },
            {
              id: 'verified-auth',
              label: bi('Hồ sơ đã ký xác thực T4 thật', 'Verified T4 Signed Dossiers'),
              value: snapshot.decisions.filter((d) => d.authorityVerified).length,
              maxValue: Math.max(1, snapshot.decisions.length),
              color: 'var(--data-emerald)',
            },
          ]}
        />
      </section>

      <AuthorityGateBanner
        title={bi('Chế độ Đọc-Chỉ có Khóa Thẩm Quyền (Fail-Closed)', 'Read-Only Mode with Authority Gate (Fail-Closed)')}
        detail={bi(
          'Control Center không tự ý duyệt (ACCEPT), không bịa phương án hoặc kết quả quyết định. Mọi hành động ghi sổ phải xác thực danh tính Ron và gửi qua backend có thẩm quyền.',
          'Control Center never auto-approves or fabricates outcomes. Write mutations require authenticated Ron identity via the authorized backend contract.'
        )}
        endpoint="POST /control-tower/work/sovereign-action"
      />

      {/* LAYER 4 · EVIDENCE LEDGER (Master-Detail Decision Inbox + Full Dossier) */}
      <EvidenceLedgerCard
        title={bi('HỘP THƯ & HỒ SƠ QUYẾT ĐỊNH CHỦ QUYỀN', 'SOVEREIGN DECISION INBOX & DOSSIER')}
        subtitle={bi('Chọn hồ sơ bên trái để đối chiếu Expected vs Actual, phương án và bằng chứng đính kèm.', 'Select a packet to compare Expected vs Actual, trade-off options, and linked evidence.')}
        filters={[
          { id: 'ALL', label: `${t('report.all')} (${snapshot.decisions.length})` },
          { id: 'P0_GOVERNANCE_CONFLICT', label: `P0 (${govCount})` },
          { id: 'SOVEREIGN_ACCEPTANCE', label: `T4 (${accCount})` },
          { id: 'OPERATIONAL_ESCALATION', label: `OPS (${opsCount})` },
        ]}
        activeFilter={groupFilter}
        onFilterChange={(id) => setGroupFilter(id as 'ALL' | DecisionPacket['group'])}
        searchValue={searchText}
        onSearchChange={setSearchText}
      >
        <div className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Decision Inbox Cards */}
          <div className="xl:col-span-5 space-y-2.5 min-w-0">
            {filteredDecisions.map((dec) => {
              const isSelected = activeDecision?.id === dec.id;
              return (
                <button
                  key={dec.id}
                  type="button"
                  onClick={() => handleSelectDecision(dec)}
                  className={`w-full text-left p-4 border transition-colors space-y-2 min-h-[76px] ${
                    isSelected
                      ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                  }`}
                  style={isSelected ? { borderLeft: '3px solid var(--accent-primary)' } : undefined}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">{dec.id}</strong> · {dec.workId}
                    </span>
                    <StatusIndicator
                      label={dec.priority}
                      level={dec.priority === 'P0' ? 'critical' : 'warning'}
                    />
                  </div>
                  <div className="text-[14.5px] font-bold text-[var(--text-primary)] leading-snug">
                    {dec.mission}
                  </div>
                  <p className="text-[12.5px] text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                    {dec.problem}
                  </p>
                  <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 font-mono-tech text-[11px] text-[var(--text-muted)]">
                    <span className="truncate">{groupLabels[dec.group]}</span>
                    <span className="shrink-0">{dec.options.length} {bi('phương án', 'options')}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Sovereign Dossier Detail */}
          <div className="xl:col-span-7 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 sm:p-6 space-y-5 min-w-0">
            {!activeDecision ? (
              <p className="text-[14px] text-[var(--text-secondary)]">
                {bi('Chọn một hồ sơ quyết định để xem chi tiết.', 'Select a decision dossier to inspect details.')}
              </p>
            ) : (
              <>
                <div className="space-y-2 pb-4 border-b border-[var(--border-hairline)]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 font-mono-tech text-[11.5px]">
                      <Scale className="w-4 h-4 text-[var(--accent-primary)]" />
                      <span className="font-bold text-[var(--accent-kicker)]">{activeDecision.id}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[var(--text-secondary)]">{activeDecision.workId}</span>
                    </div>
                    <StatusIndicator
                      label={activeDecision.authorityVerified ? 'READY TO SIGN' : 'AUTHORITY PENDING (READ-ONLY)'}
                      level={activeDecision.priority === 'P0' ? 'critical' : 'warning'}
                    />
                  </div>
                  <h3 className="font-display text-[clamp(1.2rem,2.2vw,1.6rem)] font-bold text-[var(--text-primary)] leading-tight">
                    {activeDecision.mission}
                  </h3>
                  <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                    {activeDecision.problem}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5">
                    <div className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--data-emerald)] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> EXPECTED
                    </div>
                    <p className="text-[13.5px] text-[var(--text-primary)] leading-relaxed">{activeDecision.expected}</p>
                  </div>
                  <div className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5">
                    <div className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--data-coral)] flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" /> ACTUAL
                    </div>
                    <p className="text-[13.5px] text-[var(--text-primary)] leading-relaxed">{activeDecision.actual}</p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                    {bi('PHƯƠNG ÁN & TÁC ĐỘNG', 'OPTIONS & TRADE-OFFS')}
                  </div>
                  <div className="space-y-2.5">
                    {activeDecision.options.map((opt) => (
                      <div
                        key={opt.id}
                        className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-mono-tech text-[11.5px] text-[var(--accent-kicker)] font-bold">
                            {opt.id}
                          </span>
                          <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                            {bi('Đảo ngược:', 'Reversible:')} {opt.reversible}
                          </span>
                        </div>
                        <div className="text-[14px] font-bold text-[var(--text-primary)]">{opt.label}</div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[12.5px]">
                          <div>
                            <span className="text-[var(--text-muted)]">{bi('Tác động: ', 'Impact: ')}</span>
                            <span className="text-[var(--text-secondary)]">{opt.impact}</span>
                          </div>
                          <div>
                            <span className="text-[var(--text-muted)]">{bi('Rủi ro: ', 'Risk: ')}</span>
                            <span className="text-[var(--text-secondary)]">{opt.risk}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[var(--border-hairline)] text-[13px]">
                  <div className="space-y-1.5">
                    <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      {bi('BẰNG CHỨNG ĐÍNH KÈM', 'ATTACHED EVIDENCE')}
                    </div>
                    {activeDecision.evidenceRefs.map((ref) => (
                      <div
                        key={ref}
                        className="font-mono-tech text-[11.5px] text-[var(--text-primary)] bg-[var(--bg-surface)] px-2.5 py-1.5 border border-[var(--border-hairline)] break-all"
                      >
                        {ref}
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2">
                    <div>
                      <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                        {bi('THẨM QUYỀN YÊU CẦU', 'REQUIRED AUTHORITY')}
                      </div>
                      <div className="text-[var(--text-primary)] font-semibold mt-0.5">
                        {activeDecision.authorityRequired}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                        NEXT ACTION
                      </div>
                      <div className="text-[var(--text-secondary)] mt-0.5">{activeDecision.nextAction}</div>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    {relatedWork && (
                      <button
                        type="button"
                        onClick={() => navigate('M03_WORK', { type: 'WORK', id: relatedWork.id }, true)}
                        className="h-9 px-3 inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
                      >
                        <span>Work {relatedWork.id}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      </button>
                    )}
                    {relatedSession && (
                      <button
                        type="button"
                        onClick={() => navigate('M04_AI_FLEET', { type: 'SESSION', id: relatedSession.id }, true)}
                        className="h-9 px-3 inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
                      >
                        <span>AI: {relatedSession.aiHome}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => selectEntity({ type: 'DECISION', id: activeDecision.id }, true)}
                      className="h-9 px-3 font-mono-tech text-[11px] uppercase border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      {t('report.openInspector')}
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled
                    className="h-10 px-4 inline-flex items-center justify-center gap-2 font-mono-tech text-[11px] uppercase bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-muted)] cursor-not-allowed whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{bi('APPROVE / HOLD (KHÓA QUYỀN T4)', 'APPROVE / HOLD (T4 LOCKED)')}</span>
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
          'Phán quyết xung đột GAP01 (Master C1 vs AGENTS.md §III) để mở khóa cổng Q0',
          'Rule on GAP01 conflict (Master C1 vs AGENTS.md §III) to unlock Q0 Gate'
        )}
        detail={bi(
          'Giữ nguyên nguyên tắc chủ quyền con người (fail-closed) trên Master C1 và cập nhật lại điều khoản tự nghiệm thu trong AGENTS.md.',
          'Preserve fail-closed human sovereignty under Master C1 and amend the auto-accept clause in AGENTS.md.'
        )}
        primaryAction={{
          label: bi('Kiểm tra Work Q0 (M03)', 'Inspect Q0 Work (M03)'),
          onClick: () => navigate('M03_WORK', { type: 'WORK', id: 'WRK-Q0-AUTH-001' }, true),
        }}
        secondaryAction={{
          label: bi('Xem An ninh & Chính sách B03', 'Review B03 Safety Policies'),
          onClick: () => navigate('M05_SAFETY_LOCKS'),
        }}
      />
    </div>
  );
};

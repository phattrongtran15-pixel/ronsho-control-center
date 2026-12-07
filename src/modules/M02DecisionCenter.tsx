import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Bot,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Download,
  FileText,
  Inbox,
  RotateCcw,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { formatVietnamTime } from '../data/adapter';
import {
  applyDecisionAction,
  batchAutoApproveEligible,
  buildAutomationPlan,
  computeDecisionQueueStats,
  DELEGATE_ACTORS,
  type DecisionActionRecord,
  type VerificationActionStatus,
} from '../data/decisionWorkflow';
import {
  runA2AAutoVerifySweep,
  type A2AAutoVerifySweepResult,
} from '../data/a2aAutoVerify';
import { useControlCenter } from '../state/ControlCenterContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  CompactKpiStrip,
  EditorialDonutCard,
  EditorialHorizontalBarsCard,
  OneNextActionStrip,
  ReportMasthead,
  WorkspaceTabBar,
} from '../components/editorial/EditorialKit';
import { AuthorityGateBanner, HashChip, StatusIndicator } from '../components/ui/Primitives';
import { DecisionTriagePanel } from '../components/ai/DecisionTriagePanel';
import type { DecisionPacket } from '../types/controlCenter';

type M02Tab = 'DECISIONS' | 'AUDIT' | 'ANALYTICS';
type QueueStatusFilter = 'ALL' | 'PENDING' | 'RESOLVED';

const STORAGE_KEY_DECISIONS = 'ron_sho_m02_decision_actions_v1';

const MODEL_FAMILIES = [
  { id: 'GOOGLE_GEMINI', label: 'Google Gemini (GEMINI_EXEC)' },
  { id: 'OPENAI_GPT', label: 'OpenAI GPT (CHATGPT_EXEC)' },
  { id: 'OPENAI_CODEX', label: 'OpenAI Codex (CODEX_EXEC)' },
  { id: 'GOOGLE_ANTIGRAVITY', label: 'Google Antigravity (ANTIGRAVITY_EXEC)' },
  { id: 'ANTHROPIC_CLAUDE', label: 'Anthropic Claude' },
  { id: 'KILO_CLI', label: 'Kilo CLI (KILO_EXEC)' },
];

function getRootVendor(familyId: string): string {
  if (familyId.startsWith('GOOGLE_')) return 'GOOGLE';
  if (familyId.startsWith('OPENAI_')) return 'OPENAI';
  if (familyId.startsWith('ANTHROPIC_')) return 'ANTHROPIC';
  return familyId;
}

function loadSavedDecisionActions(): Record<string, DecisionActionRecord> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_DECISIONS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, DecisionActionRecord>;
    }
  } catch {
    // Ignore storage read failures
  }
  return {};
}

function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
) {
  const esc = (v: string | number | boolean | null | undefined) =>
    `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv =
    '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const M02DecisionCenter: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, selection, activeSubTab, selectEntity, navigate } = useControlCenter();
  const { adapter, config: bridgeConfig, isWriteBlocked, switchMode, recordActionReceipt, refreshLiveSnapshot } =
    useAiosAdapter();
  const isLiveMode = bridgeConfig.mode === 'LIVE';

  const [activeTab, setActiveTab] = useState<M02Tab>(() =>
    activeSubTab === 'GP07' || selection?.type === 'VERIFICATION' ? 'AUDIT' : 'DECISIONS'
  );
  const [statusFilter, setStatusFilter] = useState<QueueStatusFilter>('ALL');
  const [groupFilter, setGroupFilter] = useState<'ALL' | 'RISK_P0' | DecisionPacket['group']>('ALL');
  const [searchText, setSearchText] = useState('');
  const [selectedDecisionId, setSelectedDecisionId] = useState<string>(() => {
    if (selection?.type === 'DECISION') return selection.id;
    return snapshot.decisions[0]?.id || '';
  });

  // Strictly isolate MOCK localStorage actions from LIVE AIOS.db confirmed session receipts
  const [mockActionRecords, setMockActionRecords] = useState<Record<string, DecisionActionRecord>>(
    loadSavedDecisionActions
  );
  const [liveActionRecords, setLiveActionRecords] = useState<Record<string, DecisionActionRecord>>({});
  const actionRecords = isLiveMode ? liveActionRecords : mockActionRecords;
  const setActionRecords = isLiveMode ? setLiveActionRecords : setMockActionRecords;

  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [selectedOptionMap, setSelectedOptionMap] = useState<Record<string, string>>({});
  const [delegateMenuFor, setDelegateMenuFor] = useState<string | null>(null);
  const [detailDelegateTarget, setDetailDelegateTarget] = useState<string>('ANTIGRAVITY_EXEC');
  const [lastAutomationToast, setLastAutomationToast] = useState<string | null>(null);

  // Verification 1-click review states
  const [verActions, setVerActions] = useState<Record<string, VerificationActionStatus>>({});

  // Live A2A Auto-Verify Pipeline Sweep state (stays synchronized with live snapshot.decisions)
  const [a2aSweep, setA2aSweep] = useState<A2AAutoVerifySweepResult>(() =>
    runA2AAutoVerifySweep(snapshot.decisions, snapshot.verifications)
  );
  const [a2aSweepApplied, setA2aSweepApplied] = useState(false);

  // Pre-sign T4 readiness checklist per decision
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [showTriage, setShowTriage] = useState(false);

  // Independent Verification bench state
  const [verdictFilter, setVerdictFilter] = useState<'ALL' | 'QUEUE_PENDING' | 'VERIFIED' | 'BLOCKED'>('ALL');
  const [verSearchText, setVerSearchText] = useState('');
  const [selectedVerId, setSelectedVerId] = useState<string>(() => {
    if (selection?.type === 'VERIFICATION') return selection.id;
    return snapshot.verifications[0]?.id || '';
  });

  // Interactive Cross-Family Validator
  const [simBuilder, setSimBuilder] = useState('GOOGLE_GEMINI');
  const [simVerifier, setSimVerifier] = useState('OPENAI_CODEX');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_DECISIONS, JSON.stringify(mockActionRecords));
    } catch {
      // Ignore storage write failures
    }
  }, [mockActionRecords]);

  // Keep A2A sweep and active selection synced whenever snapshot switches between DEMO and LIVE AIOS.db
  useEffect(() => {
    setA2aSweep(runA2AAutoVerifySweep(snapshot.decisions, snapshot.verifications));
    setSelectedDecisionId((prev) =>
      snapshot.decisions.some((d) => d.id === prev) ? prev : (snapshot.decisions[0]?.id || '')
    );
  }, [snapshot.decisions, snapshot.verifications]);

  useEffect(() => {
    if (activeSubTab === 'GP07' || selection?.type === 'VERIFICATION') {
      setActiveTab('AUDIT');
    } else if (selection?.type === 'DECISION') {
      setActiveTab('DECISIONS');
      setSelectedDecisionId(selection.id);
    }
  }, [activeSubTab, selection]);

  const groupLabels: Record<DecisionPacket['group'], string> = {
    P0_GOVERNANCE_CONFLICT: bi('Xung đột luật & kiến trúc (P0)', 'Governance & architecture conflict (P0)'),
    SOVEREIGN_ACCEPTANCE: bi('Nghiệm thu chủ quyền (T4)', 'Sovereign acceptance (T4)'),
    OPERATIONAL_ESCALATION: bi('Leo thang vận hành & dữ liệu', 'Operational escalation'),
  };

  const activeDecision = useMemo(() => {
    const idFromContext = selection?.type === 'DECISION' ? selection.id : selectedDecisionId;
    return snapshot.decisions.find((d) => d.id === idFromContext) || snapshot.decisions[0] || null;
  }, [selection, selectedDecisionId, snapshot.decisions]);

  const activePlan = useMemo(
    () => (activeDecision ? buildAutomationPlan(activeDecision) : null),
    [activeDecision]
  );

  useEffect(() => {
    if (activePlan) {
      setDetailDelegateTarget(activePlan.recommendedActor);
    }
  }, [activePlan?.recommendedActor, activeDecision?.id]);

  const queueStats = useMemo(
    () => computeDecisionQueueStats(snapshot.decisions, actionRecords),
    [snapshot.decisions, actionRecords]
  );

  const filteredDecisions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return snapshot.decisions.filter((d) => {
      const rec = actionRecords[d.id];
      const isResolved = !!rec && rec.status !== 'PENDING';
      if (statusFilter === 'PENDING' && isResolved) return false;
      if (statusFilter === 'RESOLVED' && !isResolved) return false;
      if (groupFilter === 'RISK_P0') {
        if (d.priority !== 'P0') return false;
      } else if (groupFilter !== 'ALL' && d.group !== groupFilter) {
        return false;
      }
      if (q && !`${d.id} ${d.workId} ${d.mission} ${d.problem}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [actionRecords, groupFilter, searchText, snapshot.decisions, statusFilter]);

  const filteredVers = useMemo(() => {
    const q = verSearchText.trim().toLowerCase();
    return snapshot.verifications.filter((v) => {
      if (verdictFilter !== 'ALL' && v.verdict !== verdictFilter) return false;
      if (
        q &&
        !`${v.id} ${v.workId} ${v.title} ${v.builderFamily} ${v.verifierFamily}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [snapshot.verifications, verdictFilter, verSearchText]);

  const activeVer = useMemo(() => {
    const id = selection?.type === 'VERIFICATION' ? selection.id : selectedVerId;
    return snapshot.verifications.find((v) => v.id === id) || snapshot.verifications[0] || null;
  }, [selection, selectedVerId, snapshot.verifications]);

  const { counts } = snapshot;
  const govCount = snapshot.decisions.filter((d) => d.group === 'P0_GOVERNANCE_CONFLICT').length;
  const accCount = snapshot.decisions.filter((d) => d.group === 'SOVEREIGN_ACCEPTANCE').length;
  const opsCount = snapshot.decisions.filter((d) => d.group === 'OPERATIONAL_ESCALATION').length;

  const relatedWork = activeDecision
    ? snapshot.works.find((w) => w.id === activeDecision.workId) || null
    : null;
  const relatedSession = activeDecision?.relatedSessionId
    ? snapshot.sessions.find((s) => s.id === activeDecision.relatedSessionId) || null
    : null;

  const sameFamilyViolation = getRootVendor(simBuilder) === getRootVendor(simVerifier);

  const preSignItems = [
    {
      key: 'evidence',
      label: bi('Đã đối chiếu bằng chứng vật lý gốc (Evidence Refs)', 'Verified physical evidence references'),
    },
    {
      key: 'crossfamily',
      label: bi('Đã xác nhận kiểm định độc lập khác họ mô hình', 'Confirmed cross-family independent audit'),
    },
    {
      key: 'rollback',
      label: bi('Đã xem xét tác động & khả năng hoàn tác', 'Reviewed impact and rollback reversibility'),
    },
  ];

  const activeCheckedCount = activeDecision
    ? preSignItems.filter((item) => checkedSteps[`${activeDecision.id}:${item.key}`]).length
    : 0;

  const togglePreSign = (key: string) => {
    if (!activeDecision) return;
    const composite = `${activeDecision.id}:${key}`;
    setCheckedSteps((prev) => ({ ...prev, [composite]: !prev[composite] }));
  };

  const triggerDecisionAction = async (
    dec: DecisionPacket,
    action: 'APPROVE' | 'REJECT' | 'DELEGATE' | 'RESET',
    delegatedTo?: string
  ) => {
    if (submittingId) return;

    if (action !== 'RESET' && isWriteBlocked) {
      const blockedEnv = await adapter.actDecisionVerdict({
        decision_id: dec.id,
        verdict: action,
        sovereign_confirmed: true,
      });
      if (blockedEnv.data) recordActionReceipt(blockedEnv.data);
      setLastAutomationToast(
        bi(
          `READ_ONLY_FALLBACK: Bridge (${bridgeConfig.baseUrl}) đang offline ở chế độ LIVE — chặn phán quyết ${dec.id}, cấm ghi giả vào AIOS.db.`,
          `READ_ONLY_FALLBACK: Live Bridge (${bridgeConfig.baseUrl}) is offline — blocked ${dec.id} verdict to prevent fake AIOS.db writes.`
        )
      );
      return;
    }

    const chosenOption = selectedOptionMap[dec.id] || buildAutomationPlan(dec).recommendedOptionId;

    // LIVE MODE: Strictly AWAIT Bridge confirmation & readback BEFORE updating UI state!
    if (isLiveMode) {
      if (action === 'RESET') {
        setLiveActionRecords((prev) => {
          const next = { ...prev };
          delete next[dec.id];
          return next;
        });
        setLastAutomationToast(
          bi(
            `Đã xóa đánh dấu cục bộ của ${dec.id} trong phiên (bản ghi gốc trên AIOS.db giữ nguyên bất biến).`,
            `Cleared local session marker for ${dec.id} (AIOS.db audit ledger remains immutable).`
          )
        );
        return;
      }

      setSubmittingId(dec.id);
      try {
        const noteText =
          action === 'DELEGATE'
            ? `Delegated to ${delegatedTo || buildAutomationPlan(dec).recommendedActor} (${chosenOption})`
            : `Option ${chosenOption}`;
        const env = await adapter.actDecisionVerdict({
          decision_id: dec.id,
          verdict: action,
          sovereign_confirmed: true,
          note: noteText,
        });
        if (env.data) recordActionReceipt(env.data);

        if (!env.ok || !env.data?.executed) {
          setLastAutomationToast(
            env.error ||
              env.data?.message ||
              bi(
                `Bridge từ chối ghi phán quyết ${dec.id} xuống AIOS.db — giao diện giữ nguyên chưa đổi.`,
                `Bridge rejected ${dec.id} verdict write — UI state left unchanged.`
              )
          );
          return;
        }

        const updated = applyDecisionAction(actionRecords, dec, action, {
          delegatedTo,
          optionId: chosenOption,
        });
        setLiveActionRecords(updated);
        setDelegateMenuFor(null);

        const stateTag = env.data.accepted
          ? 'ACCEPTED'
          : env.data.verified || env.data.readback_ok
            ? 'VERIFIED (Readback OK)'
            : 'EXECUTED';
        setLastAutomationToast(
          `[LIVE · ${stateTag}] ${env.data.message || `Đã ghi phán quyết ${action} cho ${dec.id} vào AIOS.db.`}`
        );
        // Read fresh truth back from AIOS.db
        await refreshLiveSnapshot();
      } finally {
        setSubmittingId(null);
      }
      return;
    }

    // MOCK MODE: Simulate locally & record MOCK receipt
    if (action !== 'RESET') {
      const env = await adapter.actDecisionVerdict({
        decision_id: dec.id,
        verdict: action,
        sovereign_confirmed: true,
      });
      if (env.data) recordActionReceipt(env.data);
    }

    const updated = applyDecisionAction(actionRecords, dec, action, {
      delegatedTo,
      optionId: chosenOption,
    });
    setActionRecords(updated);
    setDelegateMenuFor(null);

    if (action === 'RESET') {
      setLastAutomationToast(
        bi(`Đã hoàn tác trạng thái hồ sơ ${dec.id} về Chờ duyệt.`, `Reverted ${dec.id} back to Pending.`)
      );
      return;
    }

    const rec = updated[dec.id];
    if (rec) {
      setLastAutomationToast(bi(rec.automationSummaryVi, rec.automationSummaryEn));
    }
  };

  const handleBatchAutoApproveP1 = async () => {
    if (submittingId) return;
    if (isWriteBlocked) {
      const blockedEnv = await adapter.actRunA2aAutoVerify();
      if (blockedEnv.data) recordActionReceipt(blockedEnv.data);
      setLastAutomationToast(
        bi(
          `READ_ONLY_FALLBACK: Bridge (${bridgeConfig.baseUrl}) đang offline — không thể kích hoạt A2A Auto-Verify ghi thật vào AIOS.db.`,
          `READ_ONLY_FALLBACK: Live Bridge (${bridgeConfig.baseUrl}) is offline — blocked live A2A Auto-Verify mutation.`
        )
      );
      return;
    }

    setSubmittingId('__A2A_SWEEP__');
    try {
      const env = await adapter.actRunA2aAutoVerify();
      if (env.data) recordActionReceipt(env.data);

      if (isLiveMode) {
        if (!env.ok || !env.data?.executed) {
          setLastAutomationToast(
            env.error ||
              env.data?.message ||
              bi(
                'Bridge từ chối chạy A2A Auto-Verify trên AIOS.db — chưa có thay đổi nào được ghi.',
                'Bridge rejected A2A Auto-Verify sweep — no changes written.'
              )
          );
          return;
        }
        setA2aSweepApplied(true);
        setGroupFilter('RISK_P0');
        setStatusFilter('PENDING');
        setLastAutomationToast(
          `[LIVE · ${env.data.verified ? 'VERIFIED' : 'EXECUTED'}] ${env.data.message || 'Đã chạy A2A Auto-Verify trên AIOS.db.'}`
        );
        await refreshLiveSnapshot();
        return;
      }

      const { next, approvedIds } = batchAutoApproveEligible(actionRecords, snapshot.decisions);
      const sweep = runA2AAutoVerifySweep(snapshot.decisions, snapshot.verifications);
      setA2aSweep(sweep);
      setA2aSweepApplied(true);

      const autoVerUpdates: Record<string, VerificationActionStatus> = {};
      snapshot.verifications.forEach((v) => {
        if (v.independentFamilyCheck === 'PASS' && v.verdict !== 'BLOCKED') {
          autoVerUpdates[v.id] = 'ACCEPTED';
        }
      });
      if (Object.keys(autoVerUpdates).length > 0) {
        setVerActions((prev) => ({ ...prev, ...autoVerUpdates }));
      }

      if (approvedIds.length > 0) {
        setActionRecords(next);
      }

      setGroupFilter('RISK_P0');
      setStatusFilter('PENDING');
      setLastAutomationToast(
        bi(
          `[MOCK] A2A Pipeline (${sweep.runId}) đã mô phỏng kiểm định ${sweep.autoVerifiedCount}/${sweep.totalScanned} mục kỹ thuật. Giữ lại ${sweep.escalatedDecisionIds.length} cảnh báo rủi ro P0.`,
          `[MOCK] A2A Pipeline (${sweep.runId}) simulated ${sweep.autoVerifiedCount}/${sweep.totalScanned} technical checks. Escalated ${sweep.escalatedDecisionIds.length} P0 risk alerts.`
        )
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const handleResetAllActions = () => {
    setActionRecords({});
    setVerActions({});
    setA2aSweepApplied(false);
    setGroupFilter('ALL');
    setStatusFilter('ALL');
    setLastAutomationToast(
      bi('Đã khôi phục toàn bộ hàng đợi về trạng thái ban đầu.', 'Reset all queue actions to initial state.')
    );
  };

  const handleExportCsv = () => {
    if (activeTab === 'AUDIT') {
      downloadCsv(
        'ron-sho-independent-verifications.csv',
        ['ID', 'Work ID', 'Title', 'Builder', 'Verifier', 'Cross-Family Check', 'Verdict', 'Acceptance', 'SHA-256'],
        filteredVers.map((v) => [
          v.id,
          v.workId,
          v.title,
          v.builderFamily,
          v.verifierFamily,
          v.independentFamilyCheck,
          v.verdict,
          verActions[v.id] ?? v.humanAcceptance,
          v.artifactSha256,
        ])
      );
      return;
    }
    downloadCsv(
      'ron-sho-approvals.csv',
      ['Decision ID', 'Work ID', 'Priority', 'Group', 'Mission', 'Status', 'Delegated To', 'Automation Summary'],
      filteredDecisions.map((d) => {
        const rec = actionRecords[d.id];
        return [
          d.id,
          d.workId,
          d.priority,
          d.group,
          d.mission,
          rec?.status ?? 'PENDING',
          rec?.delegatedTo ?? '',
          rec?.automationSummaryVi ?? '',
        ];
      })
    );
  };

  const activeRecord = activeDecision ? actionRecords[activeDecision.id] : undefined;
  const activeOptionId =
    (activeDecision && selectedOptionMap[activeDecision.id]) ||
    activePlan?.recommendedOptionId ||
    activeDecision?.options[0]?.id;

  return (
    <div className="space-y-4">
      {isWriteBlocked && (
        <div
          role="alert"
          data-testid="m02-readonly-fallback-banner"
          className="px-3.5 py-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--data-coral)]/60 bg-[var(--data-coral)]/10 flex flex-wrap items-center justify-between gap-2 text-[12px]"
        >
          <div className="flex items-center gap-2 min-w-0 text-[var(--data-coral)]">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span className="font-semibold">
              READ_ONLY_FALLBACK: Bridge ({bridgeConfig.baseUrl}) đang offline — các nút Phán quyết T4 và A2A Auto-Verify bị khóa ghi.
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('M16_SELF_HEALTH')}
              className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--data-coral)]/50 bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              {bi('Tự Chẩn đoán (M16)', 'Self-Health (M16)')}
            </button>
            <button
              type="button"
              onClick={() => switchMode('MOCK')}
              className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11px] font-semibold cursor-pointer"
            >
              {bi('Về MOCK', 'Switch to MOCK')}
            </button>
          </div>
        </div>
      )}
      <ReportMasthead
        title={t('mod.M02_DECISIONS.title')}
        scope={bi(
          `A2A tự động kiểm định ${a2aSweep.autoVerifiedCount} mục kỹ thuật · chỉ đẩy ${queueStats.pendingP0Count} cảnh báo rủi ro P0 lên Ron.`,
          `A2A auto-verifies ${a2aSweep.autoVerifiedCount} technical items · escalates only ${queueStats.pendingP0Count} P0 risks to Ron.`
        )}
        summaryText={`RONSHO Risk & A2A Auto-Verify · Escalated P0 Risks: ${queueStats.pendingP0Count} · A2A Auto-Cleared: ${a2aSweep.autoVerifiedCount}/${a2aSweep.totalScanned} · Audit Queue: ${counts.openVerifierQueue}`}
        extraActions={
          <button
            type="button"
            data-testid="m02-run-a2a-autoverify-btn"
            onClick={handleBatchAutoApproveP1}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[var(--ui-radius-sm)] text-[12px] font-semibold border border-[var(--data-emerald)]/55 bg-[var(--data-emerald)]/14 text-[var(--data-emerald)] hover:bg-[var(--data-emerald)]/22 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>
              {a2aSweepApplied
                ? bi(`Chạy lại Auto-Verify A2A (${a2aSweep.autoVerifiedCount} đạt)`, `Re-run A2A Auto-Verify (${a2aSweep.autoVerifiedCount} cleared)`)
                : bi('Chạy Auto-Verify A2A', 'Run A2A Auto-Verify')}
            </span>
          </button>
        }
        primaryCta={{
          label: bi(`Xem ${queueStats.pendingP0Count} Rủi ro P0`, `Review ${queueStats.pendingP0Count} P0 Risks`),
          onClick: () => {
            const firstP0 =
              snapshot.decisions.find((d) => d.priority === 'P0') ?? snapshot.decisions[0] ?? null;
            setActiveTab('DECISIONS');
            setGroupFilter('RISK_P0');
            setStatusFilter('PENDING');
            if (firstP0) {
              setSelectedDecisionId(firstP0.id);
              selectEntity({ type: 'DECISION', id: firstP0.id }, false);
            }
          },
        }}
      />

      {/* A2A AUTO-VERIFY PIPELINE STATUS & RISK ESCALATION BAR */}
      <div
        data-testid="m02-a2a-pipeline-strip"
        className="px-4 py-3 rounded-[var(--ui-radius)] border border-[var(--border-strong)] bg-[var(--bg-surface)] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-[9px] bg-[var(--data-coral)]/15 border border-[var(--data-coral)]/40 text-[var(--data-coral)] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[13px] font-bold text-[var(--text-primary)]">
              <span>
                {bi(
                  'Cơ chế Tự động kiểm định A2A · Chỉ báo rủi ro lên Ron',
                  'A2A Auto-Verify Pipeline · Risk-Only Escalation to Ron'
                )}
              </span>
              <span className="font-mono-tech text-[11px] font-semibold text-[var(--data-emerald)]">
                GEMINI_EXEC → CODEX_EXEC (GP-07)
              </span>
            </div>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">
              {bi(
                `Hệ thống tự đẩy các mục kỹ thuật đạt chuẩn qua pipeline A2A (${a2aSweep.autoVerifiedCount} mục an toàn). Ron chỉ cần xem ${a2aSweep.escalatedDecisionIds.length} cảnh báo rủi ro P0 có xung đột chủ quyền hoặc lỗi hệ thống.`,
                `Routine technical checks flow automatically through the A2A pipeline (${a2aSweep.autoVerifiedCount} safe items). Ron only reviews ${a2aSweep.escalatedDecisionIds.length} escalated P0 risks.`
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setActiveTab('DECISIONS');
              setGroupFilter('RISK_P0');
              setStatusFilter('PENDING');
            }}
            className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--data-coral)]/45 bg-[var(--data-coral)]/12 text-[var(--data-coral)] text-[12px] font-semibold whitespace-nowrap cursor-pointer hover:bg-[var(--data-coral)]/20 transition-colors"
          >
            {bi(`Chỉ hiện ${queueStats.pendingP0Count} Rủi ro P0`, `Show ${queueStats.pendingP0Count} P0 Risks Only`)}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('AUDIT')}
            className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors"
          >
            {bi(`Xem luồng A2A (${a2aSweep.totalScanned})`, `Inspect A2A Feed (${a2aSweep.totalScanned})`)}
          </button>
        </div>
      </div>

      {/* LIVE AUTOMATION EXECUTION FEEDBACK STRIP */}
      {lastAutomationToast && (
        <div
          role="status"
          data-testid="m02-automation-toast"
          className="px-3.5 py-2.5 rounded-[var(--ui-radius-sm)] border border-[var(--data-emerald)]/45 bg-[var(--data-emerald)]/10 flex items-center justify-between gap-3 text-[12.5px]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[var(--data-emerald)] shrink-0" />
            <span className="text-[var(--text-primary)] font-medium leading-snug">
              {lastAutomationToast}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLastAutomationToast(null)}
            aria-label={bi('Đóng thông báo', 'Dismiss notice')}
            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* COMPACT LIVE KPI STRIP */}
      <CompactKpiStrip
        items={[
          {
            id: 'p0-gov',
            label: bi('Rủi ro leo thang Ron (P0)', 'Escalated Risks (P0)'),
            value: queueStats.pendingP0Count,
            sublabel: bi('Xung đột chủ quyền · SHA · DEGRADED', 'Sovereignty · SHA · DEGRADED'),
            tone: queueStats.pendingP0Count > 0 ? 'alert' : 'ok',
            onClick: () => {
              setActiveTab('DECISIONS');
              setStatusFilter('PENDING');
              setGroupFilter('P0_GOVERNANCE_CONFLICT');
            },
          },
          {
            id: 'a2a-autocleared',
            label: bi('A2A Tự động kiểm định', 'A2A Auto-Verified'),
            value: a2aSweep.autoVerifiedCount,
            sublabel: bi(
              `Trên tổng ${a2aSweep.totalScanned} mục · Không cần Ron duyệt tay`,
              `Out of ${a2aSweep.totalScanned} items · Zero manual friction`
            ),
            tone: 'ok',
            onClick: () => setActiveTab('AUDIT'),
          },
          {
            id: 'resolved-auto',
            label: bi('Đã xử lý trong phiên', 'Resolved This Session'),
            value: queueStats.resolved,
            sublabel: bi(
              `${queueStats.approved} duyệt · ${queueStats.delegated} giao AI · ${queueStats.rejected} từ chối`,
              `${queueStats.approved} approved · ${queueStats.delegated} delegated · ${queueStats.rejected} rejected`
            ),
            tone: queueStats.resolved > 0 ? 'ok' : 'neutral',
            onClick: () => {
              setActiveTab('DECISIONS');
              setStatusFilter('RESOLVED');
              setGroupFilter('ALL');
            },
          },
          {
            id: 'audit-queue',
            label: bi('Hàng đợi A2A GP-07', 'A2A GP-07 Pipeline'),
            value: counts.openVerifierQueue,
            sublabel: bi(
              `CODEX_EXEC đối soát khác họ · ${counts.verified} VERIFIED`,
              `CODEX_EXEC cross-family · ${counts.verified} VERIFIED`
            ),
            tone: 'neutral',
            onClick: () => setActiveTab('AUDIT'),
          },
        ]}
      />

      {/* ACTION-RESULT LOCALITY WORKSPACE: Tab Bar attached flush to content */}
      <section className="min-w-0">
        <WorkspaceTabBar
          ariaLabel={bi('Chế độ Rủi ro & Auto-Verify A2A', 'Risk Escalations & A2A Auto-Verify modes')}
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as M02Tab)}
          tabs={[
            {
              id: 'DECISIONS',
              label: bi('Cảnh báo Rủi ro & Phán quyết Ron', 'Risk Escalations & Ron'),
              count: queueStats.pending,
              icon: <ShieldAlert className="w-3.5 h-3.5" />,
            },
            {
              id: 'AUDIT',
              label: bi('Pipeline Auto-Verify A2A', 'A2A Auto-Verify Pipeline'),
              count: `${a2aSweep.autoVerifiedCount}/${a2aSweep.totalScanned}`,
              icon: <ShieldCheck className="w-3.5 h-3.5" />,
            },
            {
              id: 'ANALYTICS',
              label: bi('Phân tích Rủi ro', 'Risk Analytics'),
              icon: <BarChart3 className="w-3.5 h-3.5" />,
            },
          ]}
          rightSlot={
            <div className="flex items-center gap-1.5">
              {queueStats.resolved > 0 && (
                <button
                  type="button"
                  data-testid="m02-reset-actions-btn"
                  onClick={handleResetAllActions}
                  className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{bi('Đặt lại', 'Reset')}</span>
                </button>
              )}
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

        <div className="border border-[var(--border-hairline)] rounded-b-[var(--ui-radius)] overflow-x-clip bg-[var(--bg-surface)]">
          {/* =================================================================
              TAB 1: END-TO-END AUTOMATED APPROVAL QUEUE (ASYMMETRIC SPLIT-PANE)
             ================================================================= */}
          {activeTab === 'DECISIONS' && (
            <div className="divide-y divide-[var(--border-hairline)]">
              {/* Filter + Status + Search Toolbar */}
              <div className="px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 bg-[var(--bg-elevated)]/65">
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Status filter pills */}
                  {(
                    [
                      { id: 'ALL', label: `${t('report.all')} (${queueStats.total})` },
                      { id: 'PENDING', label: `${bi('Chờ duyệt', 'Pending')} (${queueStats.pending})` },
                      { id: 'RESOLVED', label: `${bi('Đã xử lý', 'Done')} (${queueStats.resolved})` },
                    ] as const
                  ).map((sf) => (
                    <button
                      key={sf.id}
                      type="button"
                      onClick={() => setStatusFilter(sf.id)}
                      className={`h-7 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium border transition-colors cursor-pointer ${
                        statusFilter === sf.id
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {sf.label}
                    </button>
                  ))}

                  <span aria-hidden="true" className="w-px h-4 bg-[var(--border-strong)] mx-0.5 hidden sm:inline-block" />

                  {/* Category filter pills */}
                  {(
                    [
                      { id: 'ALL', label: bi('Mọi nhóm', 'All groups') },
                      { id: 'RISK_P0', label: `${bi('Rủi ro P0', 'P0 Risk')} (${a2aSweep.escalatedDecisionIds.length})` },
                      { id: 'P0_GOVERNANCE_CONFLICT', label: `${bi('Xung đột luật', 'Conflict')} (${govCount})` },
                      { id: 'SOVEREIGN_ACCEPTANCE', label: `T4 (${accCount})` },
                      { id: 'OPERATIONAL_ESCALATION', label: `${bi('Vận hành', 'Ops')} (${opsCount})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setGroupFilter(f.id)}
                      className={`h-7 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium border transition-colors cursor-pointer ${
                        groupFilter === f.id
                          ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] border-[var(--accent-primary)] font-semibold'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={bi('Lọc mã hồ sơ, Work ID, nội dung...', 'Filter dossier ID, Work ID...')}
                  className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] w-full lg:w-60"
                />
              </div>

              {/* CLEARLY SEPARATED ASYMMETRIC SPLIT-PANE:
                  LEFT = Recessed Queue Rail (bg-canvas + right divider)
                  RIGHT = Elevated Active Dossier Document Sheet (bg-surface + top accent + sticky) */}
              <div
                data-testid="m02-master-detail-split"
                className="grid grid-cols-1 xl:grid-cols-12 items-stretch xl:divide-x xl:divide-[var(--border-strong)]"
              >
                {/* LEFT RAIL: RECESSED APPROVAL QUEUE WITH DIRECT 1-CLICK AUTOMATION ACTIONS */}
                <div
                  data-testid="m02-queue-rail"
                  className="xl:col-span-5 bg-[var(--bg-canvas)] flex flex-col min-w-0"
                >
                  <div className="px-3.5 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 bg-[var(--bg-canvas)]">
                    <div className="flex items-center gap-1.5 text-[11.5px] font-mono-tech font-bold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      <Inbox className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <span>
                        {bi('Danh sách hồ sơ', 'Decision Queue')} · {filteredDecisions.length}/{snapshot.decisions.length}
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {bi('Xử lý nhanh 1 chạm', '1-click actions')}
                    </span>
                  </div>

                  <div className="p-3 space-y-2.5 min-w-0">
                    {filteredDecisions.length === 0 ? (
                      <div className="py-10 px-4 text-center text-[13px] text-[var(--text-muted)]">
                        {bi('Không có hồ sơ nào trong bộ lọc này.', 'No dossiers match this filter.')}
                      </div>
                    ) : (
                      filteredDecisions.map((dec) => {
                        const isSelected = activeDecision?.id === dec.id;
                        const rec = actionRecords[dec.id];
                        const plan = buildAutomationPlan(dec);
                        const delegateOpen = delegateMenuFor === dec.id;

                        const statusBadge =
                          rec?.status === 'APPROVED'
                            ? {
                                text: bi('ĐÃ DUYỆT · RON T4', 'APPROVED · RON T4'),
                                cls: 'border-[var(--data-emerald)]/50 bg-[var(--data-emerald)]/15 text-[var(--data-emerald)]',
                              }
                            : rec?.status === 'REJECTED'
                              ? {
                                  text: bi('ĐÃ TỪ CHỐI', 'REJECTED'),
                                  cls: 'border-[var(--data-coral)]/50 bg-[var(--data-coral)]/15 text-[var(--data-coral)]',
                                }
                              : rec?.status === 'DELEGATED'
                                ? {
                                    text: bi(`ĐÃ GIAO · ${rec.delegatedTo}`, `ASSIGNED · ${rec.delegatedTo}`),
                                    cls: 'border-sky-500/50 bg-sky-500/15 text-sky-600 dark:text-sky-300',
                                  }
                                : null;

                        return (
                          <div
                            key={dec.id}
                            data-testid={`decision-card-${dec.id}`}
                            data-status={rec?.status ?? 'PENDING'}
                            onClick={() => {
                              setSelectedDecisionId(dec.id);
                              selectEntity({ type: 'DECISION', id: dec.id }, false);
                            }}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedDecisionId(dec.id);
                                selectEntity({ type: 'DECISION', id: dec.id }, false);
                              }
                            }}
                            className={`relative rounded-[var(--ui-radius-sm)] border transition-all p-3 space-y-2 cursor-pointer ${
                              isSelected
                                ? 'bg-[var(--bg-surface)] border-[var(--accent-primary)] shadow-md ring-1 ring-[var(--accent-primary)]/25'
                                : rec
                                  ? 'bg-[var(--bg-surface)]/45 border-[var(--border-hairline)] opacity-85 hover:opacity-100 hover:border-[var(--border-strong)]'
                                  : 'bg-[var(--bg-surface)]/80 border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)]'
                            }`}
                            style={isSelected ? { borderLeftWidth: '3px' } : undefined}
                          >
                            {/* Top Row: ID + Priority/Outcome Badge + Active Chevron */}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0 font-mono-tech text-[11.5px]">
                                <strong className="text-[var(--text-primary)]">{dec.id}</strong>
                                <span className="text-[var(--text-muted)]">·</span>
                                <span className="text-[var(--text-secondary)] truncate">{dec.workId}</span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {statusBadge ? (
                                  <span
                                    className={`px-1.5 py-0.5 rounded-[var(--ui-radius-xs)] border font-mono-tech text-[10px] font-bold ${statusBadge.cls}`}
                                  >
                                    {statusBadge.text}
                                  </span>
                                ) : (
                                  <StatusIndicator
                                    label={dec.priority}
                                    level={dec.priority === 'P0' ? 'critical' : 'warning'}
                                  />
                                )}
                                {isSelected && (
                                  <ChevronRight className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                                )}
                              </div>
                            </div>

                            {/* Mission Title */}
                            <div className="text-[13.5px] font-bold text-[var(--text-primary)] leading-snug">
                              {dec.mission}
                            </div>

                            {/* Concise AI Auto-Proposal OR Executed Receipt */}
                            {rec ? (
                              <div className="text-[11.5px] text-[var(--text-secondary)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[var(--ui-radius-xs)] px-2.5 py-1.5 leading-snug">
                                {bi(rec.automationSummaryVi, rec.automationSummaryEn)}
                              </div>
                            ) : (
                              <div className="text-[11.5px] text-[var(--text-secondary)] flex items-start gap-1.5 leading-snug">
                                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 mt-0.5" />
                                <span className="line-clamp-2">
                                  <strong className="text-[var(--text-primary)]">{bi('Đề xuất: ', 'Auto: ')}</strong>
                                  {bi(plan.proposalVi, plan.proposalEn)}
                                </span>
                              </div>
                            )}

                            {/* DIRECT 1-CLICK AUTOMATION ACTION BAR ON CARD */}
                            <div
                              className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-1.5 flex-wrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {rec ? (
                                <>
                                  <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
                                    {rec.decidedBy} · {formatVietnamTime(rec.decidedAt)}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      data-testid={`card-undo-${dec.id}`}
                                      onClick={() => triggerDecisionAction(dec, 'RESET')}
                                      className="h-7 px-2 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      <span>{bi('Hoàn tác', 'Undo')}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedDecisionId(dec.id);
                                        selectEntity({ type: 'DECISION', id: dec.id }, false);
                                      }}
                                      className="h-7 px-2 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                                    >
                                      {bi('Chi tiết', 'Details')}
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="flex items-center gap-1.5 flex-wrap relative">
                                    <button
                                      type="button"
                                      data-testid={`card-approve-${dec.id}`}
                                      onClick={() => triggerDecisionAction(dec, 'APPROVE')}
                                      className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--data-emerald)] text-black font-semibold text-[11.5px] hover:opacity-90 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Check className="w-3 h-3 stroke-[2.5]" />
                                      <span>{bi('Duyệt', 'Approve')}</span>
                                    </button>

                                    <div className="relative">
                                      <button
                                        type="button"
                                        data-testid={`card-delegate-toggle-${dec.id}`}
                                        onClick={() => setDelegateMenuFor(delegateOpen ? null : dec.id)}
                                        className="h-7 px-2 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Send className="w-3 h-3 text-[var(--accent-primary)]" />
                                        <span>{bi('Giao AI', 'Assign')}</span>
                                      </button>

                                      {delegateOpen && (
                                        <div
                                          data-testid={`card-delegate-menu-${dec.id}`}
                                          className="absolute left-0 bottom-full mb-1.5 w-56 rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl p-1.5 z-40 space-y-0.5"
                                        >
                                          <div className="px-2 py-1 font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                                            {bi('Giao tác nhân thực thi', 'Assign AI actor')}
                                          </div>
                                          {DELEGATE_ACTORS.map((actor) => (
                                            <button
                                              key={actor.id}
                                              type="button"
                                              data-testid={`card-delegate-pick-${dec.id}-${actor.id}`}
                                              onClick={() => triggerDecisionAction(dec, 'DELEGATE', actor.id)}
                                              className="w-full text-left px-2 py-1.5 rounded-[var(--ui-radius-xs)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 cursor-pointer"
                                            >
                                              <span className="font-mono-tech text-[11px] font-bold text-[var(--text-primary)]">
                                                {actor.label}
                                              </span>
                                              <span className="text-[10.5px] text-[var(--text-muted)] truncate">
                                                {bi(actor.roleVi, actor.roleEn)}
                                              </span>
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>

                                    <button
                                      type="button"
                                      data-testid={`card-reject-${dec.id}`}
                                      onClick={() => triggerDecisionAction(dec, 'REJECT')}
                                      className="h-7 px-2 rounded-[var(--ui-radius-xs)] border border-[var(--data-coral)]/45 bg-[var(--data-coral)]/10 hover:bg-[var(--data-coral)]/20 text-[11.5px] font-medium text-[var(--data-coral)] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                      <span>{bi('Từ chối', 'Reject')}</span>
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedDecisionId(dec.id);
                                      selectEntity({ type: 'DECISION', id: dec.id }, false);
                                    }}
                                    className="h-7 px-2 rounded-[var(--ui-radius-xs)] text-[11px] font-semibold text-[var(--accent-kicker)] hover:underline cursor-pointer"
                                  >
                                    {bi('Xem hồ sơ →', 'Inspect →')}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* RIGHT WORKSPACE: ELEVATED SOVEREIGN DOSSIER SHEET (DISTINCT SURFACE + STICKY) */}
                <div
                  data-testid="m02-detail-sheet"
                  className="xl:col-span-7 bg-[var(--bg-surface)] min-w-0 flex flex-col"
                >
                  <div className="xl:sticky xl:top-[64px] xl:max-h-[calc(100vh-98px)] xl:overflow-y-auto">
                    {!activeDecision || !activePlan ? (
                      <div className="p-8 text-center text-[14px] text-[var(--text-secondary)]">
                        {bi('Chọn một hồ sơ ở danh sách bên trái để xem chi tiết.', 'Select a dossier on the left to view details.')}
                      </div>
                    ) : (
                      <>
                        {/* Distinct Elevated Document Banner Header */}
                        <div
                          className="px-5 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/80 flex items-center justify-between gap-2 flex-wrap"
                          style={{
                            borderTop: `3px solid ${
                              activeRecord?.status === 'APPROVED'
                                ? 'var(--data-emerald)'
                                : activeRecord?.status === 'REJECTED'
                                  ? 'var(--data-coral)'
                                  : activeRecord?.status === 'DELEGATED'
                                    ? '#0ea5e9'
                                    : activeDecision.priority === 'P0'
                                      ? 'var(--accent-primary)'
                                      : 'var(--border-strong)'
                            }`,
                          }}
                        >
                          <div className="flex items-center gap-2 font-mono-tech text-[11.5px]">
                            <FileText className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                            <span className="uppercase tracking-[0.06em] font-bold text-[var(--text-muted)]">
                              {bi('Hồ sơ chi tiết', 'Active Dossier')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <strong className="text-[var(--accent-kicker)]">{activeDecision.id}</strong>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--text-secondary)]">{activeDecision.workId}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                              {formatVietnamTime(snapshot.meta.captureAt)}
                            </span>
                            <StatusIndicator
                              label={
                                activeRecord?.status === 'APPROVED'
                                  ? bi('Đã duyệt · Tự động chạy', 'Approved · Running')
                                  : activeRecord?.status === 'REJECTED'
                                    ? bi('Đã từ chối', 'Rejected')
                                    : activeRecord?.status === 'DELEGATED'
                                      ? bi(`Đã giao ${activeRecord.delegatedTo}`, `Assigned ${activeRecord.delegatedTo}`)
                                      : bi(`Chờ Ron duyệt (${activeDecision.priority})`, `Pending Ron (${activeDecision.priority})`)
                              }
                              level={
                                activeRecord?.status === 'APPROVED'
                                  ? 'nominal'
                                  : activeRecord?.status === 'REJECTED'
                                    ? 'critical'
                                    : activeRecord?.status === 'DELEGATED'
                                      ? 'accent'
                                      : activeDecision.priority === 'P0'
                                        ? 'critical'
                                        : 'warning'
                              }
                            />
                          </div>
                        </div>

                        <div className="p-5 sm:p-6 space-y-5">
                          {/* Dossier Headline & Problem */}
                          <div className="space-y-1.5">
                            <h2 className="font-display text-[19px] sm:text-[21px] font-bold text-[var(--text-primary)] leading-snug">
                              {activeDecision.mission}
                            </h2>
                            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                              {activeDecision.problem}
                            </p>
                          </div>

                          {/* PROMINENT END-TO-END AUTOMATION ACTION PANEL (RIGHT AT TOP OF DETAIL!) */}
                          <div
                            data-testid="m02-detail-action-bar"
                            className="rounded-[var(--ui-radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--text-primary)]">
                                <Zap className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                                <span>
                                  {activeRecord
                                    ? bi('Biên lai thực thi tự động End-to-End', 'End-to-End Automation Receipt')
                                    : bi('Quyết định 1 chạm & Luồng chạy tự động', '1-Click Decision & Automated Pipeline')}
                                </span>
                              </div>
                              <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                                {bi('Tác nhân đề xuất:', 'Suggested actor:')}{' '}
                                <strong className="text-[var(--text-primary)]">{activePlan.recommendedActor}</strong>
                              </span>
                            </div>

                            {activeRecord ? (
                              <div className="space-y-2.5">
                                <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] leading-relaxed">
                                  {bi(activeRecord.automationSummaryVi, activeRecord.automationSummaryEn)}
                                </div>
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                                    {activeRecord.decidedBy} · {formatVietnamTime(activeRecord.decidedAt)}
                                  </span>
                                  <button
                                    type="button"
                                    data-testid="detail-undo-btn"
                                    onClick={() => triggerDecisionAction(activeDecision, 'RESET')}
                                    className="h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>{bi('Hoàn tác quyết định', 'Undo decision')}</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                {/* 3-Step Automated Pipeline Preview */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                  {(bi('vi', 'en') === 'vi'
                                    ? activePlan.pipelineStepsVi
                                    : activePlan.pipelineStepsEn
                                  ).map((step, idx) => (
                                    <div
                                      key={idx}
                                      className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-secondary)] leading-snug"
                                    >
                                      <span className="font-mono-tech text-[10px] font-bold text-[var(--accent-kicker)] block mb-0.5">
                                        {bi(`BƯỚC ${idx + 1}`, `STEP ${idx + 1}`)}
                                      </span>
                                      {step}
                                    </div>
                                  ))}
                                </div>

                                {/* 1-Click Primary Action Buttons */}
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    data-testid="detail-approve-btn"
                                    onClick={() => triggerDecisionAction(activeDecision, 'APPROVE')}
                                    className="h-9 px-4 rounded-[var(--ui-radius-xs)] bg-[var(--data-emerald)] text-black font-bold text-[12.5px] hover:opacity-90 inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Check className="w-4 h-4 stroke-[2.5]" />
                                    <span>
                                      {bi(
                                        `Ron Duyệt (${activeOptionId}) & Chạy tự động`,
                                        `Approve (${activeOptionId}) & Run E2E`
                                      )}
                                    </span>
                                  </button>

                                  <div className="inline-flex items-center rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden h-9">
                                    <Bot className="w-3.5 h-3.5 text-[var(--accent-primary)] ml-2.5 shrink-0" />
                                    <select
                                      aria-label={bi('Chọn AI nhận bàn giao', 'Select AI actor to assign')}
                                      value={detailDelegateTarget}
                                      onChange={(e) => setDetailDelegateTarget(e.target.value)}
                                      className="h-full pl-1.5 pr-2 bg-transparent font-mono-tech text-[11.5px] text-[var(--text-primary)] focus:outline-none cursor-pointer"
                                    >
                                      {DELEGATE_ACTORS.map((a) => (
                                        <option key={a.id} value={a.id}>
                                          {a.label}
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      data-testid="detail-delegate-btn"
                                      onClick={() =>
                                        triggerDecisionAction(activeDecision, 'DELEGATE', detailDelegateTarget)
                                      }
                                      className="h-full px-3 border-l border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Send className="w-3 h-3 text-[var(--accent-primary)]" />
                                      <span>{bi('Giao việc', 'Assign')}</span>
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    data-testid="detail-reject-btn"
                                    onClick={() => triggerDecisionAction(activeDecision, 'REJECT')}
                                    className="h-9 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--data-coral)]/50 bg-[var(--data-coral)]/12 hover:bg-[var(--data-coral)]/20 text-[12.5px] font-semibold text-[var(--data-coral)] inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>{bi('Từ chối', 'Reject')}</span>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>

                          {/* Expected vs Actual Comparison */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
                              <div className="text-[12px] font-semibold text-[var(--data-emerald)] flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5" /> {bi('Kỳ vọng chuẩn (Expected)', 'Expected')}
                              </div>
                              <p className="text-[12.5px] text-[var(--text-primary)] leading-relaxed">
                                {activeDecision.expected}
                              </p>
                            </div>
                            <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
                              <div className="text-[12px] font-semibold text-[var(--data-coral)] flex items-center gap-1.5">
                                <ShieldAlert className="w-3.5 h-3.5" /> {bi('Thực tế phát hiện (Actual)', 'Actual')}
                              </div>
                              <p className="text-[12.5px] text-[var(--text-primary)] leading-relaxed">
                                {activeDecision.actual}
                              </p>
                            </div>
                          </div>

                          {/* Selectable Options & Trade-offs */}
                          <div className="space-y-2">
                            <div className="text-[12px] font-semibold text-[var(--text-muted)]">
                              {bi('Chọn phương án thực thi', 'Select execution option')}
                            </div>
                            <div className="space-y-2">
                              {activeDecision.options.map((opt) => {
                                const isChosen = activeOptionId === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() =>
                                      setSelectedOptionMap((prev) => ({
                                        ...prev,
                                        [activeDecision.id]: opt.id,
                                      }))
                                    }
                                    className={`w-full text-left p-3 rounded-[var(--ui-radius-xs)] border transition-colors space-y-1 cursor-pointer ${
                                      isChosen
                                        ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                                        : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2 flex-wrap">
                                      <span className="font-mono-tech text-[11.5px] text-[var(--accent-kicker)] font-bold inline-flex items-center gap-1.5">
                                        {isChosen && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />}
                                        {opt.id}
                                      </span>
                                      <span className="text-[11.5px] text-[var(--text-muted)]">
                                        {bi('Hoàn tác:', 'Reversible:')} {opt.reversible}
                                      </span>
                                    </div>
                                    <div className="text-[13px] font-bold text-[var(--text-primary)]">{opt.label}</div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5 text-[12px]">
                                      <div>
                                        <span className="text-[var(--text-muted)]">{bi('Tác động: ', 'Impact: ')}</span>
                                        <span className="text-[var(--text-secondary)]">{opt.impact}</span>
                                      </div>
                                      <div>
                                        <span className="text-[var(--text-muted)]">{bi('Rủi ro: ', 'Risk: ')}</span>
                                        <span className="text-[var(--text-secondary)]">{opt.risk}</span>
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Pre-Sign Checklist + Evidence */}
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                            <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                                  {bi('Rà soát trước khi ký', 'Pre-sign checklist')}
                                </span>
                                <span className="font-mono-tech text-[11.5px] font-bold tabular-nums text-[var(--accent-kicker)]">
                                  {activeCheckedCount}/{preSignItems.length}
                                </span>
                              </div>
                              <div className="space-y-1.5">
                                {preSignItems.map((item) => {
                                  const checked = !!checkedSteps[`${activeDecision.id}:${item.key}`];
                                  return (
                                    <button
                                      key={item.key}
                                      type="button"
                                      onClick={() => togglePreSign(item.key)}
                                      className="w-full flex items-center gap-2 text-left text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer py-0.5"
                                    >
                                      {checked ? (
                                        <CheckSquare className="w-3.5 h-3.5 text-[var(--data-emerald)] shrink-0" />
                                      ) : (
                                        <Square className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                                      )}
                                      <span className={checked ? 'line-through opacity-75' : ''}>{item.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1.5">
                              <div className="text-[12px] font-semibold text-[var(--text-primary)]">
                                {bi('Bằng chứng đính kèm', 'Attached evidence')}
                              </div>
                              {activeDecision.evidenceRefs.map((ref) => (
                                <div
                                  key={ref}
                                  className="font-mono-tech text-[11px] text-[var(--text-secondary)] bg-[var(--bg-surface)] px-2 py-1 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] break-all"
                                >
                                  {ref}
                                </div>
                              ))}
                              <div className="text-[11.5px] text-[var(--text-muted)] pt-1">
                                {bi('Thẩm quyền:', 'Authority:')}{' '}
                                <strong className="text-[var(--text-primary)]">{activeDecision.authorityRequired}</strong>
                              </div>
                            </div>
                          </div>

                          {/* Optional inline Calibrated Triage toggle + Quick Links */}
                          <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {relatedWork && (
                                  <button
                                    type="button"
                                    onClick={() => navigate('M03_WORK', { type: 'WORK', id: relatedWork.id }, true)}
                                    className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center gap-1 text-[12px] font-medium border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
                                  >
                                    <span className="font-mono-tech text-[11px]">{relatedWork.id}</span>
                                    <ArrowUpRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                                  </button>
                                )}
                                {relatedSession && (
                                  <button
                                    type="button"
                                    onClick={() => navigate('M04_AI_FLEET', { type: 'SESSION', id: relatedSession.id }, true)}
                                    className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center gap-1 text-[12px] font-medium border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
                                  >
                                    <span>AI: {relatedSession.aiHome}</span>
                                    <ArrowUpRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => selectEntity({ type: 'DECISION', id: activeDecision.id }, true)}
                                  className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                                >
                                  {t('report.openInspector')}
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => setShowTriage((v) => !v)}
                                className="text-[12px] font-semibold text-[var(--accent-kicker)] hover:underline cursor-pointer"
                              >
                                {showTriage
                                  ? bi('Ẩn chấm điểm ưu tiên', 'Hide Triage scorer')
                                  : bi('Chấm điểm ưu tiên (Triage)', 'Score priority (Triage)')}
                              </button>
                            </div>

                            {showTriage && (
                              <DecisionTriagePanel
                                key={activeDecision.id}
                                compact
                                initialText={`${activeDecision.id} (${activeDecision.priority} · ${activeDecision.workId}): ${activeDecision.mission}\nProblem: ${activeDecision.problem}\nExpected: ${activeDecision.expected}\nActual: ${activeDecision.actual}`}
                              />
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 2: A2A AUTO-VERIFY PIPELINE & INDEPENDENT CROSS-FAMILY AUDIT
             ================================================================= */}
          {activeTab === 'AUDIT' && (
            <div className="divide-y divide-[var(--border-hairline)]">
              {/* Live A2A Auto-Verify Pipeline Execution Feed */}
              <div className="p-4 space-y-3 bg-[var(--bg-canvas)]/55" data-testid="m02-a2a-pipeline-feed">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-2">
                      <Zap className="w-4 h-4 text-[var(--data-emerald)]" />
                      <span>
                        {bi(
                          `Luồng Tự động Kiểm định A2A (${a2aSweep.runId})`,
                          `A2A Auto-Verify Pipeline Feed (${a2aSweep.runId})`
                        )}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                      {bi(
                        `Tự động xử lý ${a2aSweep.autoVerifiedCount} mục đạt chuẩn · Chặn & leo thang ${a2aSweep.escalatedRiskCount} rủi ro lên Ron.`,
                        `Auto-cleared ${a2aSweep.autoVerifiedCount} compliant items · Escalated ${a2aSweep.escalatedRiskCount} risks to Ron.`
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleBatchAutoApproveP1}
                    className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>{bi('Đẩy lại qua A2A Pipeline', 'Re-dispatch A2A Pipeline')}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                  {a2aSweep.items.map((item) => {
                    const isRisk = item.outcome === 'ESCALATED_RISK_TO_RON';
                    return (
                      <div
                        key={item.id}
                        className={`p-3 rounded-[var(--ui-radius-sm)] border space-y-1.5 ${
                          isRisk
                            ? 'bg-[var(--data-coral)]/8 border-[var(--data-coral)]/45'
                            : 'bg-[var(--bg-surface)] border-[var(--border-hairline)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tech">
                          <span className="font-bold text-[var(--text-primary)] truncate">{item.workId}</span>
                          <span
                            className={`font-bold shrink-0 ${
                              isRisk ? 'text-[var(--data-coral)]' : 'text-[var(--data-emerald)]'
                            }`}
                          >
                            {isRisk ? bi('RỦI RO → RON', 'RISK → RON') : bi('A2A ĐẠT', 'A2A CLEARED')}
                          </span>
                        </div>
                        <div className="text-[12px] font-semibold text-[var(--text-primary)] line-clamp-1">
                          {item.title}
                        </div>
                        <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug line-clamp-2">
                          {bi(item.pipelineSummaryVi, item.pipelineSummaryEn)}
                        </p>
                        <div className="text-[10.5px] font-mono-tech text-[var(--text-muted)] flex items-center justify-between pt-1 border-t border-[var(--border-hairline)]/60">
                          <span>{item.orchestratorActor} → {item.verifierActor}</span>
                          <span>{item.durationMs}ms</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Cross-Family Rule Simulator */}
              <div
                data-testid="gp07-cross-family-validator"
                className="p-4 bg-[var(--bg-elevated)]/65 flex flex-col xl:flex-row xl:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>
                      {bi(
                        'Kiểm tra chéo khác họ mô hình (Chống tự kiểm định)',
                        'Cross-Family Audit Validator (Anti Self-Verification)'
                      )}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    {bi(
                      'AI thực thi (Builder) và AI kiểm định (Verifier) bắt buộc khác họ mô hình trước khi cho phép nghiệm thu.',
                      'Builder and Verifier must belong to distinct model families before acceptance.'
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <label className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
                    <span>Builder:</span>
                    <select
                      aria-label="Builder model family"
                      value={simBuilder}
                      onChange={(e) => setSimBuilder(e.target.value)}
                      className="h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)]"
                    >
                      {MODEL_FAMILIES.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
                    <span>Verifier:</span>
                    <select
                      aria-label="Verifier model family"
                      value={simVerifier}
                      onChange={(e) => setSimVerifier(e.target.value)}
                      className="h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)]"
                    >
                      {MODEL_FAMILIES.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div
                    data-testid="gp07-validator-result"
                    className={`h-8 px-3 rounded-[var(--ui-radius-xs)] inline-flex items-center gap-1.5 text-[12px] font-bold border ${
                      sameFamilyViolation
                        ? 'bg-[var(--data-coral)]/15 border-[var(--data-coral)]/50 text-[var(--data-coral)]'
                        : 'bg-[var(--data-emerald)]/15 border-[var(--data-emerald)]/50 text-[var(--data-emerald)]'
                    }`}
                  >
                    {sameFamilyViolation ? (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{bi('CHẶN · Trùng họ mô hình', 'BLOCKED · Same family')}</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{bi('HỢP LỆ · Khác họ (Đạt)', 'VALID · Cross-family')}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Filter + search */}
              <div className="px-4 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 bg-[var(--bg-canvas)]/50">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: `${t('report.all')} (${snapshot.verifications.length})` },
                      { id: 'QUEUE_PENDING', label: bi('Đang chờ', 'Pending') },
                      { id: 'VERIFIED', label: bi('Đã kiểm định', 'Verified') },
                      { id: 'BLOCKED', label: bi('Bị chặn', 'Blocked') },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setVerdictFilter(f.id)}
                      className={`h-7 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium border transition-colors cursor-pointer ${
                        verdictFilter === f.id
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={verSearchText}
                  onChange={(e) => setVerSearchText(e.target.value)}
                  placeholder={bi('Tìm mã kiểm định, Work ID, họ mô hình...', 'Search audit ID, Work ID...')}
                  className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] w-full md:w-64"
                />
              </div>

              {/* Asymmetric Split-Pane for Independent Verification */}
              <div className="grid grid-cols-1 xl:grid-cols-12 items-stretch xl:divide-x xl:divide-[var(--border-strong)]">
                <div className="xl:col-span-5 bg-[var(--bg-canvas)] p-3 space-y-2 min-w-0">
                  {filteredVers.map((ver) => {
                    const isSelected = activeVer?.id === ver.id;
                    const localStatus = verActions[ver.id];
                    const verdictLevel =
                      localStatus === 'ACCEPTED' || ver.verdict === 'VERIFIED'
                        ? 'nominal'
                        : localStatus === 'REWORK' || ver.verdict === 'BLOCKED'
                          ? 'critical'
                          : 'warning';
                    return (
                      <button
                        key={ver.id}
                        type="button"
                        onClick={() => {
                          setSelectedVerId(ver.id);
                          selectEntity({ type: 'VERIFICATION', id: ver.id }, false);
                        }}
                        className={`w-full text-left p-3 rounded-[var(--ui-radius-sm)] border transition-all space-y-1.5 cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--bg-surface)] border-[var(--accent-primary)] shadow-md'
                            : 'bg-[var(--bg-surface)]/75 border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                        }`}
                        style={isSelected ? { borderLeftWidth: '3px' } : undefined}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
                            <strong className="text-[var(--text-primary)]">{ver.id}</strong> · {ver.workId}
                          </span>
                          <StatusIndicator
                            label={
                              localStatus === 'ACCEPTED'
                                ? bi('ĐÃ NGHIỆM THU', 'ACCEPTED')
                                : localStatus === 'REWORK'
                                  ? bi('YÊU CẦU LÀM LẠI', 'REWORK')
                                  : ver.verdict
                            }
                            level={verdictLevel}
                          />
                        </div>
                        <div className="text-[13px] font-bold text-[var(--text-primary)] leading-snug">{ver.title}</div>
                        <div className="grid grid-cols-2 gap-2 text-[11.5px] text-[var(--text-secondary)]">
                          <div className="truncate">
                            Builder: <span className="text-[var(--text-primary)] font-medium">{ver.builderFamily}</span>
                          </div>
                          <div className="truncate">
                            Verifier: <span className="text-[var(--text-primary)] font-medium">{ver.verifierFamily}</span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[11.5px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-hairline)] tabular-nums">
                          <span className="text-[var(--data-emerald)] font-medium">
                            {bi('Khác họ:', 'Cross-family:')} {ver.independentFamilyCheck}
                          </span>
                          <span>
                            {bi('Làm lại:', 'Rework:')} {ver.reworkCount} · {localStatus ?? ver.humanAcceptance}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="xl:col-span-7 bg-[var(--bg-surface)] p-5 space-y-4 min-w-0">
                  {activeVer && (
                    <>
                      <div className="pb-3.5 border-b border-[var(--border-hairline)] space-y-1.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)]">
                            {activeVer.id} · Work {activeVer.workId}
                          </span>
                          <StatusIndicator
                            label={`${bi('Nghiệm thu:', 'Acceptance:')} ${verActions[activeVer.id] ?? activeVer.humanAcceptance}`}
                            level={
                              (verActions[activeVer.id] ?? activeVer.humanAcceptance) === 'ACCEPTED'
                                ? 'nominal'
                                : verActions[activeVer.id] === 'REWORK'
                                  ? 'critical'
                                  : 'warning'
                            }
                          />
                        </div>
                        <h3 className="font-display text-[19px] font-bold text-[var(--text-primary)] leading-tight">
                          {activeVer.title}
                        </h3>
                        <div className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--text-secondary)]">
                          <ShieldCheck className="w-4 h-4 text-[var(--data-emerald)] shrink-0" />
                          <span>
                            {bi('Kiểm định chéo:', 'Cross-family:')}{' '}
                            <strong className="text-[var(--text-primary)]">{activeVer.builderFamily}</strong> vs{' '}
                            <strong className="text-[var(--text-primary)]">{activeVer.verifierFamily}</strong>
                          </span>
                        </div>
                      </div>

                      {/* 1-Click Acceptance Actions */}
                      <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] flex flex-wrap items-center justify-between gap-2.5">
                        <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                          {bi('Phán quyết nghiệm thu của Ron (T4)', 'Ron (T4) acceptance action')}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              setVerActions((prev) => ({ ...prev, [activeVer.id]: 'ACCEPTED' }));
                              setLastAutomationToast(
                                bi(
                                  `Đã nghiệm thu ${activeVer.id} (${activeVer.workId}) → Tự động chuyển trạng thái ACCEPTED.`,
                                  `Accepted ${activeVer.id} (${activeVer.workId}) → Auto-promoted to ACCEPTED.`
                                )
                              );
                            }}
                            className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--data-emerald)] text-black font-bold text-[12px] hover:opacity-90 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>{bi('Nghiệm thu (Accept)', 'Accept')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setVerActions((prev) => ({ ...prev, [activeVer.id]: 'REWORK' }));
                              setLastAutomationToast(
                                bi(
                                  `Đã yêu cầu làm lại ${activeVer.id} → Tự động trả về Builder ${activeVer.builderFamily}.`,
                                  `Requested rework on ${activeVer.id} → Routed back to ${activeVer.builderFamily}.`
                                )
                              );
                            }}
                            className="h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--data-coral)]/50 bg-[var(--data-coral)]/12 text-[var(--data-coral)] font-semibold text-[12px] hover:bg-[var(--data-coral)]/20 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{bi('Yêu cầu làm lại', 'Request rework')}</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                          <div className="text-[12px] font-semibold text-[var(--data-emerald)] flex items-center gap-1.5 mb-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {bi('Tiêu chí kỳ vọng', 'Expected rubric')}
                          </div>
                          <p className="text-[12.5px] text-[var(--text-primary)] leading-relaxed">{activeVer.expected}</p>
                        </div>
                        <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                          <div className="text-[12px] font-semibold text-[var(--accent-kicker)] flex items-center gap-1.5 mb-1">
                            <XCircle className="w-3.5 h-3.5" /> {bi('Quan sát thực tế', 'Actual observation')}
                          </div>
                          <p className="text-[12.5px] text-[var(--text-primary)] leading-relaxed">{activeVer.actual}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                        <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                          <div className="font-semibold text-[var(--text-muted)]">{bi('Kết quả kiểm thử', 'Test result')}</div>
                          <div className="font-mono-tech text-[12px] text-[var(--text-primary)] mt-1">{activeVer.testResult}</div>
                        </div>
                        <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                          <div className="font-semibold text-[var(--text-muted)]">Artifact SHA-256</div>
                          <div className="mt-1">
                            <HashChip hash={activeVer.artifactSha256} length={16} />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[12px] font-semibold text-[var(--text-muted)]">
                          {bi('Hồ sơ bằng chứng', 'Evidence references')}
                        </div>
                        {activeVer.evidenceRefs.map((ref) => (
                          <div
                            key={ref}
                            className="font-mono-tech text-[11.5px] px-2.5 py-1.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] break-all"
                          >
                            {ref}
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => navigate('M03_WORK', { type: 'WORK', id: activeVer.workId }, true)}
                          className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center gap-1 text-[12px] font-medium border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <span className="font-mono-tech text-[11.5px]">{activeVer.workId}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 3: ANALYTICS & CHARTS
             ================================================================= */}
          {activeTab === 'ANALYTICS' && (
            <div className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <EditorialDonutCard
                  title={bi('Phân nhóm hồ sơ chờ phê duyệt', 'Approval dossiers by category')}
                  subtitle={bi(
                    'Xung đột luật P0, nghiệm thu chủ quyền T4 và leo thang vận hành.',
                    'P0 governance conflicts, T4 acceptance, and operational escalations.'
                  )}
                  centerValue={snapshot.decisions.length}
                  centerLabel={bi('Hồ sơ', 'Dossiers')}
                  slices={[
                    { label: groupLabels.P0_GOVERNANCE_CONFLICT, value: govCount, color: 'var(--data-coral)' },
                    { label: groupLabels.SOVEREIGN_ACCEPTANCE, value: accCount, color: 'var(--accent-primary)' },
                    { label: groupLabels.OPERATIONAL_ESCALATION, value: opsCount, color: 'var(--data-cyan)' },
                  ]}
                />

                <EditorialDonutCard
                  title={bi('Phân tách 3 trạng thái chất lượng', '3-state quality separation')}
                  subtitle={bi(
                    'DONE (Builder báo), VERIFIED (Kiểm định độc lập) và ACCEPTED (Ron duyệt).',
                    'DONE (builder claim), VERIFIED (independent audit), and ACCEPTED (Ron sign-off).'
                  )}
                  centerValue={counts.done + counts.verified + counts.accepted}
                  centerLabel={bi('Chuỗi', 'Pipeline')}
                  slices={[
                    { label: bi('ACCEPTED (Đã nghiệm thu)', 'ACCEPTED'), value: counts.accepted, color: 'var(--data-emerald)' },
                    { label: bi('DONE (Chờ kiểm định)', 'DONE'), value: counts.done, color: 'var(--data-cyan)' },
                    { label: bi('VERIFIED (Đã kiểm định)', 'VERIFIED'), value: counts.verified, color: 'var(--accent-primary)' },
                  ]}
                />
              </div>

              <EditorialHorizontalBarsCard
                title={bi('Tuân thủ kiểm định khác họ mô hình', 'Cross-family audit compliance')}
                subtitle={bi(
                  'Thống kê hồ sơ kiểm định mẫu đạt chuẩn khác họ, đang chờ hàng đợi và bị chặn.',
                  'Representative verification dossiers by cross-family compliance and verdict.'
                )}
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
                    label: bi('Đã ký VERIFIED độc lập', 'Signed VERIFIED independently'),
                    value: snapshot.verifications.filter((v) => v.verdict === 'VERIFIED').length,
                    maxValue: snapshot.verifications.length,
                    color: 'var(--data-cyan)',
                  },
                  {
                    id: 'ver-queue',
                    label: bi('Đang chờ kiểm định', 'Awaiting queue'),
                    value: snapshot.verifications.filter((v) => v.verdict === 'QUEUE_PENDING').length,
                    maxValue: snapshot.verifications.length,
                    color: 'var(--accent-primary)',
                  },
                  {
                    id: 'ver-blk',
                    label: bi('Bị chặn / Cần làm lại', 'Blocked / Rework'),
                    value: snapshot.verifications.filter(
                      (v) => v.verdict === 'BLOCKED' || v.verdict === 'HOLD_REWORK'
                    ).length,
                    maxValue: snapshot.verifications.length,
                    color: 'var(--data-coral)',
                  },
                ]}
              />

              <AuthorityGateBanner
                title={bi('Cổng kiểm định độc lập & Quyền phê duyệt T4 (Fail-Closed)', 'Fail-Closed T4 Approval Gate')}
                detail={bi(
                  'Hệ thống tự động điều phối và chuẩn bị sẵn phương án; các xung đột P0 luôn giữ chờ xác nhận trực tiếp từ Ron.',
                  'Automation prepares and dispatches tasks end-to-end while holding P0 governance conflicts for direct Ron confirmation.'
                )}
                endpoint="POST /control-tower/work/sovereign-action · /api/v2/convergence/dispatch_verifier"
              />
            </div>
          )}
        </div>
      </section>

      <OneNextActionStrip
        directive={
          isLiveMode
            ? bi(
                `Rà soát ${snapshot.counts.needsRon} hồ sơ chủ quyền T4 trên AIOS.db (${snapshot.decisions.length} hồ sơ đang mở)`,
                `Review ${snapshot.counts.needsRon} T4 sovereign dossiers on AIOS.db (${snapshot.decisions.length} open)`
              )
            : bi(
                'Phán quyết xung đột GAP01 (Master C1 vs AGENTS.md) và tái kiểm định độc lập B10',
                'Rule on GAP01 conflict (Master C1 vs AGENTS.md) and re-verify B10 independently'
              )
        }
        detail={bi(
          'Nhấn Duyệt hoặc Giao AI ngay trên từng thẻ hồ sơ để tự động kích hoạt chuỗi thực thi tiếp theo.',
          'Click Approve or Assign directly on any dossier card to trigger the automated downstream pipeline.'
        )}
        primaryAction={{
          label: isLiveMode
            ? bi('Mở Work liên quan', 'Inspect Related Work')
            : bi('Kiểm tra Work Q0', 'Inspect Q0 Work'),
          onClick: () => {
            const activeDec = snapshot.decisions.find((d) => d.id === selectedDecisionId);
            const targetWorkId = activeDec?.workId || snapshot.works[0]?.id || 'WRK-Q0-AUTH-001';
            navigate('M03_WORK', { type: 'WORK', id: targetWorkId }, true);
          },
        }}
        secondaryAction={{
          label: bi('Xem Hạ tầng & An ninh', 'Review Infra & Security'),
          onClick: () => navigate('M06_RUNTIME_OPS'),
        }}
      />
    </div>
  );
};

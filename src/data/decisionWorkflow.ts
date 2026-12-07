import type { DecisionPacket } from '../types/controlCenter';

export type DecisionOutcomeStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'DELEGATED';

export type VerificationActionStatus = 'PENDING' | 'ACCEPTED' | 'REWORK';

export interface DelegateActorOption {
  id: string;
  label: string;
  roleVi: string;
  roleEn: string;
}

export const DELEGATE_ACTORS: DelegateActorOption[] = [
  {
    id: 'GEMINI_EXEC',
    label: 'GEMINI_EXEC',
    roleVi: 'Điều phối tổng & Quy trình',
    roleEn: 'Lead Orchestrator',
  },
  {
    id: 'ANTIGRAVITY_EXEC',
    label: 'ANTIGRAVITY_EXEC',
    roleVi: 'Ghi mã nguồn & Đồng bộ tệp',
    roleEn: 'Local Systems Writer',
  },
  {
    id: 'CODEX_EXEC',
    label: 'CODEX_EXEC',
    roleVi: 'Kiểm định chéo độc lập',
    roleEn: 'Independent Verifier',
  },
  {
    id: 'KILO_EXEC',
    label: 'KILO_EXEC',
    roleVi: 'Vận hành & Hạ tầng CLI',
    roleEn: 'Runtime & Ops Worker',
  },
  {
    id: 'CHATGPT_EXEC',
    label: 'CHATGPT_EXEC',
    roleVi: 'Chiến lược & Rà soát hồ sơ',
    roleEn: 'Strategy & Reviewer',
  },
  {
    id: 'OPENCLAW_EXEC',
    label: 'OPENCLAW_EXEC',
    roleVi: 'Cổng A2A & Tác vụ nền',
    roleEn: 'A2A Gateway Worker',
  },
];

export interface DecisionAutomationPlan {
  recommendedOptionId: string;
  recommendedActor: string;
  autoEligible: boolean;
  proposalVi: string;
  proposalEn: string;
  pipelineStepsVi: [string, string, string];
  pipelineStepsEn: [string, string, string];
}

export interface DecisionActionRecord {
  decisionId: string;
  status: DecisionOutcomeStatus;
  decidedBy: string;
  delegatedTo?: string;
  optionId?: string;
  decidedAt: string;
  automationSummaryVi: string;
  automationSummaryEn: string;
}

export interface DecisionQueueStats {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  delegated: number;
  resolved: number;
  eligibleAutoCount: number;
  pendingP0Count: number;
}

export function buildAutomationPlan(decision: DecisionPacket): DecisionAutomationPlan {
  const firstOpt = decision.options[0];
  const recommendedOptionId = firstOpt?.id ?? 'OPT-A';
  const text = `${decision.id} ${decision.workId} ${decision.mission} ${decision.problem}`.toLowerCase();

  let recommendedActor = 'GEMINI_EXEC';
  if (text.includes('sha-256') || text.includes('drift') || text.includes('agents.md') || text.includes('skill')) {
    recommendedActor = 'ANTIGRAVITY_EXEC';
  } else if (text.includes('b10') || text.includes('kiểm định') || text.includes('verify') || text.includes('e2e')) {
    recommendedActor = 'CODEX_EXEC';
  } else if (text.includes('8001') || text.includes('8788') || text.includes('db') || text.includes('degraded')) {
    recommendedActor = 'KILO_EXEC';
  }

  const autoEligible = decision.priority !== 'P0';

  if (decision.group === 'P0_GOVERNANCE_CONFLICT') {
    return {
      recommendedOptionId,
      recommendedActor,
      autoEligible,
      proposalVi: firstOpt?.label || 'Giữ nguyên cơ chế khóa an toàn và đồng bộ tài liệu gốc',
      proposalEn: firstOpt?.label || 'Preserve fail-closed rule and sync canonical specification',
      pipelineStepsVi: [
        'Ghi chữ ký phê duyệt Ron (T4) vào sổ cái quyết định',
        `Tự động đẩy lệnh thực thi sang ${recommendedActor} (${decision.workId})`,
        'Kích hoạt kiểm định chéo độc lập (CODEX_EXEC) & mở khóa cổng Q0',
      ],
      pipelineStepsEn: [
        'Record Ron (T4) sovereign sign-off into decision ledger',
        `Auto-dispatch execution ticket to ${recommendedActor} (${decision.workId})`,
        'Trigger cross-family audit (CODEX_EXEC) & unlock Q0 gate',
      ],
    };
  }

  if (decision.group === 'SOVEREIGN_ACCEPTANCE') {
    return {
      recommendedOptionId,
      recommendedActor,
      autoEligible,
      proposalVi: firstOpt?.label || 'Chấp thuận triển khai và khóa niêm phong SHA-256 tự động',
      proposalEn: firstOpt?.label || 'Approve rollout and seal canonical SHA-256 manifest',
      pipelineStepsVi: [
        'Xác nhận nghiệm thu T4 & phát hành biên lai Work ID',
        `Tự động giao ${recommendedActor} cập nhật cấu hình mục tiêu`,
        'Ghi nhật ký Live Trace & cập nhật trạng thái ACCEPTED',
      ],
      pipelineStepsEn: [
        'Confirm T4 acceptance & issue Work ID receipt',
        `Auto-assign ${recommendedActor} to apply target state`,
        'Emit Live Trace receipt & mark status ACCEPTED',
      ],
    };
  }

  return {
    recommendedOptionId,
    recommendedActor,
    autoEligible,
    proposalVi: firstOpt?.label || 'Kích hoạt gói chẩn đoán & diễn tập cô lập tự động',
    proposalEn: firstOpt?.label || 'Trigger automated diagnostic & isolated verification drill',
    pipelineStepsVi: [
      'Phê duyệt phạm vi thực thi cô lập (Read-safe / Sandbox)',
      `Tự động điều phối ${recommendedActor} chạy kiểm tra`,
      'Trả báo cáo đối chiếu về Bảng Kiểm định độc lập',
    ],
    pipelineStepsEn: [
      'Approve isolated execution scope (Sandbox-safe)',
      `Auto-dispatch ${recommendedActor} diagnostic run`,
      'Return evidence bundle to Independent Verification queue',
    ],
  };
}

export function applyDecisionAction(
  current: Record<string, DecisionActionRecord>,
  decision: DecisionPacket,
  action: 'APPROVE' | 'REJECT' | 'DELEGATE' | 'RESET',
  opts?: { delegatedTo?: string; optionId?: string; nowIso?: string }
): Record<string, DecisionActionRecord> {
  if (action === 'RESET') {
    const next = { ...current };
    delete next[decision.id];
    return next;
  }

  const plan = buildAutomationPlan(decision);
  const decidedAt = opts?.nowIso ?? new Date().toISOString();
  const optionId = opts?.optionId ?? plan.recommendedOptionId;

  if (action === 'APPROVE') {
    return {
      ...current,
      [decision.id]: {
        decisionId: decision.id,
        status: 'APPROVED',
        decidedBy: 'Ron (T4)',
        optionId,
        decidedAt,
        automationSummaryVi: `Đã duyệt (${optionId}) → Tự động chuyển ${decision.workId} sang ${plan.recommendedActor} & kích hoạt kiểm định chéo.`,
        automationSummaryEn: `Approved (${optionId}) → Auto-dispatched ${decision.workId} to ${plan.recommendedActor} & queued independent audit.`,
      },
    };
  }

  if (action === 'REJECT') {
    return {
      ...current,
      [decision.id]: {
        decisionId: decision.id,
        status: 'REJECTED',
        decidedBy: 'Ron (T4)',
        optionId,
        decidedAt,
        automationSummaryVi: `Đã từ chối → Tự động giữ khóa Fail-Closed và trả ${decision.workId} về tác nhân phụ trách để bổ sung bằng chứng.`,
        automationSummaryEn: `Rejected → Preserved Fail-Closed lock and routed ${decision.workId} back to owner for rework.`,
      },
    };
  }

  const targetActor = opts?.delegatedTo || plan.recommendedActor;
  return {
    ...current,
    [decision.id]: {
      decisionId: decision.id,
      status: 'DELEGATED',
      decidedBy: 'Ron (T4)',
      delegatedTo: targetActor,
      optionId,
      decidedAt,
      automationSummaryVi: `Đã giao cho ${targetActor} → Tự động mở phiên A2A xử lý ${decision.workId} và tự báo cáo lại khi xong.`,
      automationSummaryEn: `Delegated to ${targetActor} → Auto-opened A2A task for ${decision.workId} with completion callback.`,
    },
  };
}

export function batchAutoApproveEligible(
  current: Record<string, DecisionActionRecord>,
  decisions: DecisionPacket[],
  nowIso?: string
): { next: Record<string, DecisionActionRecord>; approvedIds: string[] } {
  let next = { ...current };
  const approvedIds: string[] = [];
  const ts = nowIso ?? new Date().toISOString();

  for (const dec of decisions) {
    const existing = next[dec.id];
    if (existing && existing.status !== 'PENDING') continue;
    const plan = buildAutomationPlan(dec);
    if (!plan.autoEligible) continue;
    next = applyDecisionAction(next, dec, 'APPROVE', {
      optionId: plan.recommendedOptionId,
      nowIso: ts,
    });
    approvedIds.push(dec.id);
  }

  return { next, approvedIds };
}

export function computeDecisionQueueStats(
  decisions: DecisionPacket[],
  records: Record<string, DecisionActionRecord>
): DecisionQueueStats {
  let approved = 0;
  let rejected = 0;
  let delegated = 0;
  let eligibleAutoCount = 0;
  let pendingP0Count = 0;

  for (const dec of decisions) {
    const rec = records[dec.id];
    const status: DecisionOutcomeStatus = rec?.status ?? 'PENDING';
    if (status === 'APPROVED') approved += 1;
    else if (status === 'REJECTED') rejected += 1;
    else if (status === 'DELEGATED') delegated += 1;
    else {
      if (dec.priority === 'P0') pendingP0Count += 1;
      if (buildAutomationPlan(dec).autoEligible) eligibleAutoCount += 1;
    }
  }

  const resolved = approved + rejected + delegated;
  const pending = Math.max(0, decisions.length - resolved);

  return {
    total: decisions.length,
    pending,
    approved,
    rejected,
    delegated,
    resolved,
    eligibleAutoCount,
    pendingP0Count,
  };
}

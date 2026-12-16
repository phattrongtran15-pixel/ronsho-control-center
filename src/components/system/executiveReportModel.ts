import type { ControlCenterSnapshot, ModuleId } from '../../types/controlCenter';
import type { AutomationSnapshotPayload } from '../automation/automationTypes';
export interface ExecutiveBriefCard { id: 'BLOCKERS' | 'AI_HANDLING' | 'RON_DECISIONS'; kicker: string; title: string; countLabel: string; tone: 'critical' | 'warning' | 'info' | 'success' | 'neutral'; summary: string; bullets: string[]; targetModule: ModuleId; ctaLabel: string; }
export interface ExecutiveWorkSplit { totalAll: number; archivedExcluded: number; activeValid: number; blockedCount: number; holdCount: number; overdue24hCount: number; needsRonCount: number; openVerifierQueue: number; byStage: { key: string; name: string; count: number; color: string }[]; }
const CLOSED_DECISION_STATES = new Set(['DECIDED', 'APPROVED', 'REJECTED', 'ACCEPTED', 'CLOSED', 'DONE']);
const ARCHIVED_WORK_STATES = new Set(['CANCELLED', 'CANCELED', 'SUPERSEDED', 'ARCHIVED']);
export function normalizeWorkState(raw?: string | null): string { return String(raw ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_'); }
export function computeExecutiveWorkSplit(snapshot: ControlCenterSnapshot, autoData: AutomationSnapshotPayload | null): ExecutiveWorkSplit {
  const dbWs = autoData?.db_controls?.work_summary;
  const stageCounts: Record<string, number> = { DEMAND: 0, IN_PROCESS: 0, HOLD: 0, BLOCKED: 0, DONE: 0, VERIFIED: 0, ACCEPTED: 0 };
  let archivedLocal = 0;
  for (const w of snapshot.works) {
    const s = normalizeWorkState(w.rawState ?? w.state);
    if (ARCHIVED_WORK_STATES.has(s)) { archivedLocal += 1; continue; }
    if (s === 'IN_PROCESS' || s === 'IN_PROGRESS' || s === 'RUNNING' || s === 'ACTIVE') stageCounts.IN_PROCESS += 1;
    else if (s === 'HOLD' || s === 'HOLD_PENDING' || s === 'ON_HOLD') stageCounts.HOLD += 1;
    else if (s === 'BLOCKED' || s === 'FAIL_CLOSED' || s === 'REJECTED') stageCounts.BLOCKED += 1;
    else if (s === 'DONE' || s === 'COMPLETED') stageCounts.DONE += 1;
    else if (s === 'VERIFIED' || s === 'AUTO_VERIFIED') stageCounts.VERIFIED += 1;
    else if (s === 'ACCEPTED' || s === 'RON_ACCEPTED' || s === 'ACCEPTED_QUALIFIED' || s === 'COMPLETED_ACCEPTED') stageCounts.ACCEPTED += 1;
    else stageCounts.DEMAND += 1;
  }
  const stSrc = dbWs?.by_stage_valid && Object.keys(dbWs.by_stage_valid).length > 0 ? dbWs.by_stage_valid : stageCounts;
  const totalAll = dbWs?.total_all ?? snapshot.counts.totalWorks ?? snapshot.works.length;
  const archivedExcluded = dbWs?.archived_cancelled_or_superseded ?? archivedLocal;
  const activeValid = dbWs?.active_valid ?? Math.max(0, totalAll - archivedExcluded);
  const blockedCount = dbWs?.blocked_count ?? stSrc.BLOCKED ?? 0;
  const holdCount = stSrc.HOLD ?? stageCounts.HOLD;
  const overdue24hCount = dbWs?.overdue_24h_count ?? autoData?.summary?.overdue_24h_works_count ?? 0;
  const needsRonCount = dbWs?.needs_ron_count ?? snapshot.counts.needsRon ?? 0;
  const openVerifierQueue = dbWs?.open_verifier_queue_count ?? snapshot.counts.openVerifierQueue ?? 0;
  const byStage = [
    { key: 'DEMAND', name: 'Tiếp nhận', count: stSrc.DEMAND ?? 0, color: '#a78bfa' },
    { key: 'IN_PROCESS', name: 'Đang chạy', count: stSrc.IN_PROCESS ?? 0, color: '#38bdf8' },
    { key: 'HOLD', name: 'Tạm giữ', count: stSrc.HOLD ?? 0, color: '#f59e0b' },
    { key: 'BLOCKED', name: 'Bị chặn', count: stSrc.BLOCKED ?? 0, color: '#f87171' },
    { key: 'DONE', name: 'Hoàn tất', count: stSrc.DONE ?? 0, color: '#eab308' },
    { key: 'VERIFIED', name: 'Kiểm định', count: stSrc.VERIFIED ?? 0, color: '#2dd4bf' },
    { key: 'ACCEPTED', name: 'Nghiệm thu', count: stSrc.ACCEPTED ?? 0, color: '#34d399' },
  ];
  return { totalAll, archivedExcluded, activeValid, blockedCount, holdCount, overdue24hCount, needsRonCount, openVerifierQueue, byStage };
}
export function buildExecutiveThreeQuestions(params: { snapshot: ControlCenterSnapshot; autoData: AutomationSnapshotPayload | null; workSplit: ExecutiveWorkSplit; degradedServices: number; sickDiagnostics: number; a2aDlqCount: number; misplacedAssets: number; runningActorsCount: number; }): ExecutiveBriefCard[] {
  const { snapshot, autoData, workSplit, degradedServices, sickDiagnostics, a2aDlqCount, misplacedAssets, runningActorsCount } = params;
  const s = autoData?.summary;
  const wc = autoData?.worker_center ?? autoData?.db_controls?.worker_center ?? null;
  const openP0Decisions = snapshot.decisions.filter((d) => { const st = String((d as unknown as { status?: string }).status || '').toUpperCase(); return d.priority === 'P0' && !CLOSED_DECISION_STATES.has(st); });
  const p0Gaps = snapshot.gaps.filter((g) => g.severity === 'P0');
  const wkDegraded = wc?.counts?.workers_degraded ?? 0;
  const wcDlq = wc?.counts?.dlq_open ?? 0;
  const winErr = s?.windows_tasks_error ?? 0;
  const issueTotal = degradedServices + sickDiagnostics + a2aDlqCount + workSplit.blockedCount + wkDegraded + wcDlq + winErr + p0Gaps.length;
  const q1Bullets: string[] = [
    `${workSplit.blockedCount} việc bị chặn · ${workSplit.overdue24hCount} việc hiệu lực quá hạn 24h (đã tách khỏi ${workSplit.archivedExcluded} việc hủy/thay thế).`,
    `${degradedServices} cổng dịch vụ lỗi · ${sickDiagnostics} cảnh báo 5-Trụ · ${p0Gaps.length} lỗ hổng P0.`,
    wc?.status === 'QUERY_ERROR' ? 'Worker Center đang báo QUERY_ERROR — cần kiểm tra truy vấn AIOS.db.' : `${wkDegraded} Worker cảnh báo · ${wcDlq + a2aDlqCount} lỗi DLQ · ${winErr} lịch Windows lỗi · ${misplacedAssets} tài sản lệch vùng B09.`,
  ];
  const workersOk = wc?.counts?.workers_ok;
  const workersTot = wc?.counts?.workers_total;
  const hbTot = wc?.counts?.heartbeats_total;
  const activeWorkerNames = (wc?.workers ?? []).slice(0, 2).map((w) => w.worker_id).join(', ');
  const q2Bullets: string[] = [
    wc && wc.status !== 'NO_DATA' && wc.status !== 'QUERY_ERROR' ? `Worker Center: ${workersOk ?? 0}/${workersTot ?? 0} Worker OK (${activeWorkerNames || 'B06/B10'}) · ${hbTot ?? 0} nhịp tim sống.` : `Worker Center: ${wc?.status ?? 'NO_DATA'} (chưa có nhịp tim hoặc đang chờ làm mới).`,
    `${runningActorsCount} AI đang khớp việc thực thi · ${workSplit.byStage.find((x) => x.key === 'IN_PROCESS')?.count ?? 0} công việc đang xử lý song song.`,
    s ? `${s.active_routes}/${s.total_routes} tuyến tự động ACTIVE · ${s.hooks_verified}/${s.hooks_total} Hook · ${s.quota_savings_count} lượt tiết kiệm quota.` : 'Đang đồng bộ lớp điều khiển tự động hóa.',
  ];
  const decisionTotal = openP0Decisions.length + workSplit.needsRonCount;
  const q3Bullets: string[] = [
    openP0Decisions.length > 0 ? `Ưu tiên số 1: ${openP0Decisions[0].mission}` : 'Không có quyết định P0 khẩn cấp đang treo.',
    `${workSplit.needsRonCount} công việc hiệu lực gắn cờ chờ anh Ron (T4) · ${workSplit.openVerifierQueue} mục chờ kiểm định GP-07.`,
    `Sổ công việc hiệu lực: ${workSplit.activeValid.toLocaleString('vi-VN')}/${workSplit.totalAll.toLocaleString('vi-VN')} (loại trừ ${workSplit.archivedExcluded} việc CANCELLED/SUPERSEDED).`,
  ];
  return [
    { id: 'BLOCKERS', kicker: 'CÂU HỎI 1 · SỰ CỐ & ĐIỂM NGHẼN', title: 'Hệ thống đang hỏng / nghẽn gì?', countLabel: issueTotal > 0 ? `${issueTotal} điểm nghẽn` : '0 lỗi nghiêm trọng', tone: issueTotal > 0 ? 'critical' : 'success', summary: issueTotal > 0 ? 'Cần ưu tiên xử lý điểm chặn và cảnh báo hạ tầng trước khi mở rộng tác vụ.' : 'Hạ tầng, Worker và công việc hiệu lực hiện không có điểm chặn P0.', bullets: q1Bullets, targetModule: degradedServices > 0 || sickDiagnostics > 0 ? 'M16_SELF_HEALTH' : 'M20_AUTOMATION_CONTROL', ctaLabel: 'Mở Giám sát / Worker' },
    { id: 'AI_HANDLING', kicker: 'CÂU HỎI 2 · TỰ ĐỘNG HÓA & WORKER', title: 'AI đang tự giải quyết gì?', countLabel: workersTot != null ? `${workersOk ?? 0}/${workersTot} Worker` : `${runningActorsCount} AI chạy`, tone: wc?.status === 'OK' ? 'info' : wc?.status === 'DEGRADED' ? 'warning' : 'neutral', summary: activeWorkerNames ? `Daemon và AI đang duy trì nhịp kiểm soát: ${activeWorkerNames}.` : 'Các tuyến tự động hóa nền và Hook bảo vệ đang trực chiến.', bullets: q2Bullets, targetModule: 'M20_AUTOMATION_CONTROL', ctaLabel: 'Xem Worker Center' },
    { id: 'RON_DECISIONS', kicker: 'CÂU HỎI 3 · CHỦ QUYỀN T4', title: 'Anh Ron cần quyết định gì?', countLabel: decisionTotal > 0 ? `${decisionTotal} chờ duyệt` : 'Thông suốt', tone: decisionTotal > 0 ? 'warning' : 'success', summary: decisionTotal > 0 ? 'Các đầu việc hiệu lực cần quyết định T4 đã tách sạch khỏi bản ghi đã hủy.' : 'Chưa có quyết định T4 hoặc P0 nào bị nghẽn cần anh Ron can thiệp ngay.', bullets: q3Bullets, targetModule: 'M03_WORK', ctaLabel: 'Mở hàng đợi T4' },
  ];
}

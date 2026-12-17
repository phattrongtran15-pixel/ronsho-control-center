import type { ShiftBoardWorkItem } from '../../adapters/bridgeOpsClient';
import type { WorkItem } from '../../types/controlCenter';

export type StationKey =
  | 'demand'
  | 'in_process'
  | 'block'
  | 'hold'
  | 'done'
  | 'verify'
  | 'accept'
  | 'ship';

export type WorkViewMode =
  | 'kanban'
  | 'table'
  | 'matrix'
  | 'gantt'
  | 'timeline'
  | 'raci'
  | 'issues'
  | 'todo'
  | 'kpi';

export type TimelineState = 'REALTIME' | 'ONTIME' | 'LATE' | 'SHIPPED';
export type QuadrantCode = 'Q1' | 'Q2' | 'Q3' | 'Q4';
export type WorkSortKey = 'UPDATED_DESC' | 'PRIORITY_ASC' | 'LATE_DESC' | 'PROGRESS_DESC' | 'CREATED_ASC';
export type WorkPresetKey = 'ALL' | 'NEED_RON' | 'HOT_Q1' | 'ACTIVE';
export type CardDensity = 'compact' | 'standard' | 'full';
export type AgeBucket = 'LT_24H' | 'D1_3' | 'GT_3D';
export type CostTier = 'LOCAL_FREE' | 'API_POOL' | 'CLOUD_PRO';

export interface ViewDefinition {
  id: WorkViewMode;
  label: string;
  shortLabel: string;
  group: 'EXECUTION' | 'STRATEGY' | 'ANALYTICS';
  groupLabel: string;
  bestFor: string;
  accentHex: string;
  defaultPinned: boolean;
}

export const VIEW_CATALOG: readonly ViewDefinition[] = [
  {
    id: 'kanban',
    label: 'Bảng 8 Trạm',
    shortLabel: 'Kanban',
    group: 'EXECUTION',
    groupLabel: 'Thực thi & Điều phối',
    bestFor: 'Điều phối luồng công việc qua 8 trạm, kéo-thả đổi trạng thái và kiểm soát giới hạn WIP.',
    accentHex: '#FF7A00',
    defaultPinned: true,
  },
  {
    id: 'table',
    label: 'Bảng Điều hành',
    shortLabel: 'Bảng tiến độ',
    group: 'EXECUTION',
    groupLabel: 'Thực thi & Điều phối',
    bestFor: 'Quản trị số lượng lớn kiểu Monday: đổi trực tiếp Trạng thái, Ma trận Q1–Q4, nhóm theo 4 trục & tùy chọn cột.',
    accentHex: '#38bdf8',
    defaultPinned: true,
  },
  {
    id: 'matrix',
    label: 'Ma trận Q1–Q4',
    shortLabel: 'Ma trận Q1–Q4',
    group: 'STRATEGY',
    groupLabel: 'Chiến lược & Tiến độ',
    bestFor: 'Ra quyết định ưu tiên kiểu Eisenhower: tách việc Ron làm ngay (Q1), Lên lịch (Q2), Giao AI (Q3), Đóng gọn (Q4).',
    accentHex: '#f59e0b',
    defaultPinned: true,
  },
  {
    id: 'gantt',
    label: 'Biểu đồ Gantt',
    shortLabel: 'Gantt',
    group: 'STRATEGY',
    groupLabel: 'Chiến lược & Tiến độ',
    bestFor: 'Soi tiến độ theo trục thời gian (24h / 7d / 14d / 30d), bắt điểm trễ hạn và nhóm theo Trạm / Lĩnh vực / AI.',
    accentHex: '#10b981',
    defaultPinned: true,
  },
  {
    id: 'timeline',
    label: 'Danh mục Lĩnh vực',
    shortLabel: 'Lĩnh vực',
    group: 'STRATEGY',
    groupLabel: 'Chiến lược & Tiến độ',
    bestFor: 'Nhìn tổng quan sức khỏe từng mảng dự án/hệ thống, tỷ lệ Nghiệm thu thật và bấm đi sâu vào từng lĩnh vực.',
    accentHex: '#a855f7',
    defaultPinned: false,
  },
  {
    id: 'issues',
    label: 'Radar Sự cố',
    shortLabel: 'Sự cố',
    group: 'EXECUTION',
    groupLabel: 'Thực thi & Điều phối',
    bestFor: 'Tập trung xử lý việc bị chặn thật, hết hạn giữ phiên AI và gỡ nút thắt chạy tiếp hàng loạt.',
    accentHex: '#ef4444',
    defaultPinned: true,
  },
  {
    id: 'todo',
    label: 'Việc cần Ron',
    shortLabel: 'Việc cần Ron',
    group: 'EXECUTION',
    groupLabel: 'Thực thi & Điều phối',
    bestFor: 'Xử lý nhanh trong 2 phút: gom việc đã đạt GP-07 chờ Ron phê duyệt và checklist ưu tiên cao.',
    accentHex: '#22c55e',
    defaultPinned: false,
  },
  {
    id: 'raci',
    label: 'Phân bổ Tải & RACI',
    shortLabel: 'Tải AI & RACI',
    group: 'ANALYTICS',
    groupLabel: 'Nhân sự AI & Phân tích',
    bestFor: 'Cân bằng tải giữa Con người (Ron T4) và đội AI (Thực thi · Kiểm định GP-07), phát hiện AI quá tải.',
    accentHex: '#6366f1',
    defaultPinned: false,
  },
  {
    id: 'kpi',
    label: 'Hiệu suất KPI',
    shortLabel: 'Hiệu suất KPI',
    group: 'ANALYTICS',
    groupLabel: 'Nhân sự AI & Phân tích',
    bestFor: 'Phân tích dữ liệu đa góc: Phễu 8 trạm, Tải & Đầu ra AI, Tuổi tồn đọng và Tỷ lệ sạch / Chi phí ước tính.',
    accentHex: '#ec4899',
    defaultPinned: true,
  },
] as const;

export const VIEW_BY_ID = new Map<WorkViewMode, ViewDefinition>(VIEW_CATALOG.map((v) => [v.id, v]));

export interface StationMeta {
  key: StationKey;
  label: string;
  shortLabel: string;
  sub: string;
  defaultWip: number | null;
  locked: boolean;
  accentHex: string;
}

export const STATIONS: readonly StationMeta[] = [
  { key: 'demand', label: '1. Tiếp nhận', shortLabel: '1. Tiếp nhận', sub: 'Chờ phân bổ', defaultWip: null, locked: false, accentHex: '#64748b' },
  { key: 'in_process', label: '2. Đang chạy', shortLabel: '2. Đang chạy', sub: 'Đang thực thi', defaultWip: 5, locked: false, accentHex: '#3b82f6' },
  { key: 'block', label: '3. Bị chặn', shortLabel: '3. Bị chặn', sub: 'Chặn thật · Khóa kéo', defaultWip: 0, locked: true, accentHex: '#ef4444' },
  { key: 'hold', label: '4. Tạm hoãn', shortLabel: '4. Tạm hoãn', sub: 'Tạm dừng chờ xử lý', defaultWip: null, locked: false, accentHex: '#f59e0b' },
  { key: 'done', label: '5. Chờ kiểm định', shortLabel: '5. Chờ KĐ', sub: 'AI đã hoàn tất', defaultWip: null, locked: false, accentHex: '#06b6d4' },
  { key: 'verify', label: '6. Đang kiểm định', shortLabel: '6. Đang KĐ', sub: 'Kiểm định độc lập GP-07', defaultWip: 10, locked: false, accentHex: '#a855f7' },
  { key: 'accept', label: '7. Chờ phê duyệt', shortLabel: '7. Chờ duyệt', sub: 'Đã đạt GP-07 · Chờ Ron', defaultWip: null, locked: false, accentHex: '#10b981' },
  { key: 'ship', label: '8. Đã nghiệm thu', shortLabel: '8. Nghiệm thu', sub: 'Đã chốt & hoàn tất', defaultWip: null, locked: false, accentHex: '#22c55e' },
] as const;

export const STATION_BY_KEY = new Map<StationKey, StationMeta>(STATIONS.map((s) => [s.key, s]));

export const QUADRANT_META: Record<
  QuadrantCode,
  { id: string; label: string; short: string; desc: string; imp: string; urg: string; ownerHint: string; hex: string }
> = {
  Q1: {
    id: 'Q1_LAM_NGAY',
    label: 'Q1 · Làm ngay',
    short: 'Q1',
    desc: 'Quan trọng & Cấp bách',
    imp: 'CAO',
    urg: 'KHAN',
    ownerHint: 'Anh Ron (T4) quyết / gỡ chặn ngay',
    hex: '#ef4444',
  },
  Q2: {
    id: 'Q2_LEN_LICH',
    label: 'Q2 · Lên lịch',
    short: 'Q2',
    desc: 'Quan trọng · Chiến lược',
    imp: 'CAO',
    urg: 'TRONG_TUAN',
    ownerHint: 'Lên kế hoạch & giao AI thực thi theo đợt',
    hex: '#f59e0b',
  },
  Q3: {
    id: 'Q3_AI_TU_XU',
    label: 'Q3 · AI tự xử',
    short: 'Q3',
    desc: 'Vận hành & Tự động hóa',
    imp: 'TRUNG_BINH',
    urg: 'KHAN',
    ownerHint: 'Ủy quyền đội AI tự xử & đẩy kiểm định',
    hex: '#38bdf8',
  },
  Q4: {
    id: 'Q4_GON_DONG',
    label: 'Q4 · Gọn / Đóng',
    short: 'Q4',
    desc: 'Ưu tiên thấp / Đã xong',
    imp: 'THAP',
    urg: 'THUONG',
    ownerHint: 'Lưu trữ gọn hoặc đóng dứt điểm',
    hex: '#22c55e',
  },
};

export interface EnrichedWorkItem extends ShiftBoardWorkItem {
  station: StationKey;
  displayTitle: string;
  cleanBlocker: string;
  keyPointNote: string;
  ownerNormalized: string;
  topicTag: string;
  categoryLabel: string;
  categoryCode: string;
  quadrantCode: QuadrantCode;
  quadrantLabel: string;
  isAutoBind: boolean;
  isOverdueWarning: boolean;
  jobId: string;
  priority: string;
  createdTs: number;
  updatedTs: number;
  dueTs: number;
  leadtimeHours: number;
  elapsedHours: number;
  remainingHours: number;
  timelinePct: number;
  timelineState: TimelineState;
  timelineLabel: string;
  dueVn: string;
  effectiveVerifier: string;
  traceSteps: number;
  cleanYieldPct: number | null;
  costTier: CostTier;
  costTierLabel: string;
  ageBucket: AgeBucket;
}

const BLOCKER_VI_MAP: Array<[RegExp, string]> = [
  [/LEASE_HEARTBEAT_EXPIRED_RECLAIMABLE/i, 'Hết nhịp giữ phiên AI · Có thể thu hồi'],
  [/AUTO_REAPED_ZERO_HANDOFF_ORPHAN/i, 'Tự thu hồi phiên cũ không bàn giao'],
  [/ZERO_HANDOFF_ORPHAN/i, 'Phiên kết thúc thiếu gói bàn giao'],
  [/STALE_OVER_24H|STALE_UNBOUND/i, 'Mở quá 24 giờ chưa cập nhật'],
  [/LEASE_EXPIRED|EXPIRED_LEASE|STALE_LEASE|LEASE_HEARTBEAT/i, 'Hết hạn giữ phiên AI'],
  [/B06_FILE_LOCK_CONFLICT|FILE_LOCK_CONFLICT/i, 'Xung đột khóa tệp đang mở'],
  [/GP07_VERIFICATION_REQUIRED|GP-07/i, 'Cần kiểm định độc lập GP-07'],
  [/UNAUTHORIZED|MISSING_TOKEN|INVALID_TOKEN/i, 'Thiếu hoặc sai mã xác thực'],
  [/SCOPE_REQUIRED|POLICY_BLOCK/i, 'Bị chặn bởi quy tắc an toàn hệ thống'],
  [/DEADLOCK|TIMEOUT/i, 'Quá thời gian phản hồi tác vụ'],
];

export function normalizeOwnerName(raw?: string | null): string {
  const s = String(raw ?? '').trim();
  if (!s || s === '-' || ['NONE', 'NULL', 'UNASSIGNED'].includes(s.toUpperCase())) {
    return 'CHƯA GÁN';
  }
  const stripped = s
    .replace(/__[0-9a-f]{6,}[0-9a-f-]*$/i, '')
    .replace(/::[0-9a-f]{6,}[0-9a-f-]*$/i, '')
    .trim();
  return stripped || s;
}

export function isAutoBindWork(title?: string | null): boolean {
  const s = String(title ?? '').trim();
  return /^MCP\s+Auto-Bind/i.test(s) || /^\[AUTO-BIND\]/i.test(s) || s.includes('MCP Auto-Bind');
}

export function cleanBlockerText(raw?: string | null): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (['NONE', 'NULL', 'N/A', '-', 'UNDEFINED'].includes(s.toUpperCase())) return '';
  for (const [re, vi] of BLOCKER_VI_MAP) {
    if (re.test(s)) return vi;
  }
  return s;
}

export function shortWid(wid: string): string {
  const s = String(wid || '');
  return s.length > 16 ? `${s.slice(0, 12)}…${s.slice(-4)}` : s;
}

export function extractCategoryInfo(title: string): { code: string; label: string } {
  const low = String(title || '').toLowerCase();
  if (low.includes('control center') || low.includes('sys-0') || low.includes('mobile') || low.includes('report') || low.includes('giao diện') || low.includes('báo cáo')) {
    return { code: 'REPORT_UI', label: 'Báo cáo & Giao diện' };
  }
  if (low.includes('mcp') || low.includes('bridge') || low.includes('aios.db') || low.includes('core') || low.includes('hạ tầng')) {
    return { code: 'CORE_INFRA', label: 'Hạ tầng & Lõi hệ thống' };
  }
  if (low.includes('a2a') || low.includes('gp-07') || low.includes('verif') || low.includes('kiểm định') || low.includes('test')) {
    return { code: 'GOVERNANCE_QA', label: 'Kiểm định & An toàn' };
  }
  if (low.includes('hook') || low.includes('auto') || low.includes('điều phối') || low.includes('router') || low.includes('workflow')) {
    return { code: 'AUTOMATION', label: 'Tự động hóa & Điều phối' };
  }
  if (low.includes('memory') || low.includes('chat') || low.includes('skill') || low.includes('tri thức') || low.includes('asset') || low.includes('b09')) {
    return { code: 'DATA_KNOWLEDGE', label: 'Dữ liệu & Tri thức' };
  }
  if (low.includes('workspace') || low.includes('kinh dịch') || low.includes('dự án') || low.includes('product')) {
    return { code: 'PRODUCT_BIZ', label: 'Sản phẩm & Dự án' };
  }
  return { code: 'OPS_MAINT', label: 'Vận hành hệ thống' };
}

export function extractCategoryLabel(title: string): string {
  return extractCategoryInfo(title).label;
}

export function extractTopicTag(title: string): string {
  return extractCategoryLabel(title);
}

export function fmtHoursShort(hrs: number): string {
  const ah = Math.abs(hrs);
  if (ah < 1) return `${Math.max(1, Math.round(ah * 60))}p`;
  if (ah < 48) return ah < 10 ? `${ah.toFixed(1)}h` : `${Math.round(ah)}h`;
  return `${(ah / 24).toFixed(1)} ngày`;
}

export function fmtShortDate(tsSec: number): string {
  if (!tsSec) return '-';
  const d = new Date(tsSec * 1000);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function fmtVnShort(tsSec: number): string {
  if (!tsSec) return '-';
  const d = new Date(tsSec * 1000);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${fmtShortDate(tsSec)}`;
}

export function classifyWorkStation(w: ShiftBoardWorkItem): StationKey {
  const acc = String(w.acceptance_state || '').toUpperCase();
  const st = String(w.canonical_state || w.status || '').toUpperCase();
  const vSt = String(w.verifier_status || '').toUpperCase();
  if (['ACCEPTED', 'ACCEPTED_QUALIFIED', 'COMPLETED_ACCEPTED', 'RON_ACCEPTED'].includes(st) || acc === 'ACCEPTED') {
    return 'ship';
  }
  if (st === 'VERIFIED' || acc === 'PENDING_RON_ACCEPTANCE') return 'accept';
  if (vSt === 'OPEN' || vSt === 'OPEN_AWAITING_VERIFIER') return 'verify';
  if (st === 'DONE' || st === 'COMPLETED') return 'done';
  if (st === 'BLOCKED' || st === 'FAIL_CLOSED' || st === 'REJECTED') return 'block';
  if (st === 'HOLD' || st === 'HOLD_PENDING' || st === 'ON_HOLD') return 'hold';
  if (st === 'IN_PROCESS' || st === 'IN_PROGRESS' || st === 'RUNNING') return 'in_process';
  return 'demand';
}

function resolveQuadrant(
  station: StationKey,
  faultFlag: boolean,
  bq?: string,
  bl?: string
): { code: QuadrantCode; label: string } {
  const q = String(bq || '').toUpperCase();
  if (q.startsWith('Q1')) return { code: 'Q1', label: bl || QUADRANT_META.Q1.label };
  if (q.startsWith('Q2')) return { code: 'Q2', label: bl || QUADRANT_META.Q2.label };
  if (q.startsWith('Q3')) return { code: 'Q3', label: bl || QUADRANT_META.Q3.label };
  if (q.startsWith('Q4')) return { code: 'Q4', label: bl || QUADRANT_META.Q4.label };
  if (station === 'block' || station === 'accept' || faultFlag) return { code: 'Q1', label: QUADRANT_META.Q1.label };
  if (station === 'ship') return { code: 'Q4', label: QUADRANT_META.Q4.label };
  if (['done', 'verify', 'in_process'].includes(station)) return { code: 'Q3', label: QUADRANT_META.Q3.label };
  return { code: 'Q2', label: QUADRANT_META.Q2.label };
}

function inferCostTier(owner: string): { tier: CostTier; label: string } {
  const up = owner.toUpperCase();
  if (up.includes('OLLAMA') || up.includes('LOCAL') || up.includes('KILO')) {
    return { tier: 'LOCAL_FREE', label: '0đ · Local/Free' };
  }
  if (up.includes('GEMINI') || up.includes('ANTIGRAVITY')) {
    return { tier: 'API_POOL', label: 'Pool · Quota Saver' };
  }
  return { tier: 'CLOUD_PRO', label: 'Cloud · Pro' };
}

/**
 * Merges live shift-board (active focus) AND snapshot.works (including all ACCEPTED works from AIOS.db)
 * so every domain, KPI, and column reflects true database counts instead of fake 0% accepted.
 */
export function mergeWorkSources(
  boardItems: ShiftBoardWorkItem[],
  snapshotWorks: WorkItem[]
): ShiftBoardWorkItem[] {
  const byId = new Map<string, ShiftBoardWorkItem>();
  for (const w of boardItems) {
    if (w?.work_id) byId.set(w.work_id, w);
  }
  const nowMs = Date.now();
  for (const sw of snapshotWorks) {
    if (!sw?.id || byId.has(sw.id)) continue;
    const rawSt = String(sw.rawState || sw.state || '').toUpperCase();
    if (rawSt === 'CANCELLED' || rawSt === 'SUPERSEDED') continue;
    const updMs = sw.updatedAt ? Date.parse(sw.updatedAt) : nowMs;
    const ageSec = Number.isFinite(updMs) ? Math.max(0, Math.floor((nowMs - updMs) / 1000)) : 0;
    const isAcc = ['ACCEPTED', 'ACCEPTED_QUALIFIED', 'COMPLETED_ACCEPTED', 'RON_ACCEPTED'].includes(rawSt);
    byId.set(sw.id, {
      work_id: sw.id,
      title: sw.executiveBrief?.problemTitle || sw.title || sw.id,
      agent_id: sw.ownerActorId || 'UNASSIGNED',
      chat_binding: sw.sessionId || '',
      status: rawSt,
      canonical_state: rawSt,
      acceptance_state: isAcc ? 'ACCEPTED' : rawSt === 'VERIFIED' ? 'PENDING_RON_ACCEPTANCE' : '',
      verifier_status: '',
      progress_pct: isAcc ? 100 : rawSt === 'DONE' || rawSt === 'VERIFIED' ? 100 : rawSt === 'IN_PROCESS' ? 50 : 0,
      fault_flag: rawSt === 'BLOCKED',
      fault_reason: rawSt === 'BLOCKED' ? sw.blocker || '' : '',
      blocker: sw.blocker || '',
      next_action: sw.nextAction || '',
      updated_at_utc: sw.updatedAt || '',
      age_seconds: ageSec,
      age_label: fmtHoursShort(ageSec / 3600) + ' trước',
      is_stale: !isAcc && ageSec > 86400,
      owner_health: 'HEALTHY',
      needs_ron: Boolean(sw.needsRon || rawSt === 'VERIFIED'),
      checkpoint_label: sw.checkpoint || '',
      blocker_or_next: (sw.blocker || '') || (sw.nextAction || ''),
      decision_bucket: isAcc ? 'ACCEPTED' : rawSt === 'VERIFIED' ? 'NEED_RON_ACCEPT' : rawSt === 'BLOCKED' ? 'BLOCKED' : 'ACTIVE',
      has_owner: Boolean(sw.ownerActorId),
      has_chat_binding: Boolean(sw.sessionId),
      active_locks: [],
      updated_vn: sw.updatedAt || '',
    });
  }
  return Array.from(byId.values());
}

const QUADRANT_RANK: Record<QuadrantCode, number> = { Q1: 1, Q2: 2, Q3: 3, Q4: 4 };

export function sortWorkItems(list: EnrichedWorkItem[], sortBy: WorkSortKey): EnrichedWorkItem[] {
  const copy = [...list];
  copy.sort((a, b) => {
    if (sortBy === 'UPDATED_DESC') return b.updatedTs - a.updatedTs;
    if (sortBy === 'CREATED_ASC') return a.createdTs - b.createdTs;
    if (sortBy === 'PRIORITY_ASC') {
      const qr = QUADRANT_RANK[a.quadrantCode] - QUADRANT_RANK[b.quadrantCode];
      return qr !== 0 ? qr : b.updatedTs - a.updatedTs;
    }
    if (sortBy === 'LATE_DESC') return a.remainingHours - b.remainingHours;
    if (sortBy === 'PROGRESS_DESC') {
      const pr = (b.progress_pct || 0) - (a.progress_pct || 0);
      return pr !== 0 ? pr : b.updatedTs - a.updatedTs;
    }
    return 0;
  });
  return copy;
}

export function enrichWorkItems(
  rawItems: ShiftBoardWorkItem[],
  workBriefMap?: Map<string, WorkItem>,
  nowSec: number = Math.floor(Date.now() / 1000)
): EnrichedWorkItem[] {
  return rawItems
    .filter((w) => {
      const st = String(w.canonical_state || w.status || '').toUpperCase();
      return st !== 'CANCELLED' && st !== 'SUPERSEDED';
    })
    .map((w) => {
      const matched = workBriefMap?.get(w.work_id);
      const brief = matched?.executiveBrief ?? null;
      const station = classifyWorkStation(w);
      const rawBlocker = w.blocker || (w.fault_flag ? w.fault_reason : '') || '';
      const cleanBlocker = cleanBlockerText(rawBlocker);
      const rawKeyPoint = cleanBlockerText(brief?.keyPoint || '');
      const keyPointNote = rawKeyPoint && rawKeyPoint !== cleanBlocker ? rawKeyPoint : '';
      const displayTitle = (brief?.problemTitle || w.title || w.work_id).trim();
      const catInfo = brief?.categoryLabel
        ? { code: brief.categoryCode || extractCategoryInfo(displayTitle).code, label: brief.categoryLabel }
        : extractCategoryInfo(displayTitle);
      const ownerNormalized = normalizeOwnerName(w.agent_id);
      const isAutoBind = isAutoBindWork(w.title || displayTitle);
      const quad = resolveQuadrant(station, Boolean(w.fault_flag), brief?.quadrant, brief?.quadrantLabel);
      const jobId = `JOB-${String(w.work_id || '').slice(-8)}`;
      const priority = quad.code === 'Q1' ? 'P0' : quad.code === 'Q2' ? 'P1' : 'P2';

      const updatedMs = w.updated_at_utc ? Date.parse(w.updated_at_utc) : nowSec * 1000;
      const updatedTs = Number.isFinite(updatedMs) ? Math.floor(updatedMs / 1000) : nowSec;
      const ageSec = Math.max(0, Number(w.age_seconds || Math.max(0, nowSec - updatedTs)));
      const createdTs = Math.max(updatedTs - ageSec, nowSec - Math.max(ageSec, 3600));
      const leadtimeHours = priority === 'P0' ? 4 : priority === 'P1' ? 12 : 24;
      const dueTs = createdTs + leadtimeHours * 3600;
      const elapsedHours = Math.max(0, (nowSec - createdTs) / 3600);
      const remainingHours = (dueTs - nowSec) / 3600;
      const freshnessMin = Math.max(0, (nowSec - updatedTs) / 60);
      const timelinePct = Math.min(100, Math.max(0, Math.round((elapsedHours / leadtimeHours) * 100)));

      const isOverdueWarning =
        station !== 'ship' &&
        Boolean(w.is_stale || w.fault_flag || remainingHours < 0 || (w.owner_health && w.owner_health !== 'HEALTHY'));

      let timelineState: TimelineState = 'ONTIME';
      let timelineLabel = `Đúng hạn · còn ${fmtHoursShort(remainingHours)}`;

      if (station === 'ship') {
        timelineState = 'SHIPPED';
        timelineLabel = 'Đã nghiệm thu';
      } else if (remainingHours < 0 || station === 'block') {
        timelineState = 'LATE';
        timelineLabel =
          remainingHours < 0
            ? `Quá hạn +${fmtHoursShort(Math.abs(remainingHours))}`
            : 'Bị chặn tiến độ';
      } else if ((station === 'in_process' || station === 'verify') && freshnessMin <= 30) {
        timelineState = 'REALTIME';
        timelineLabel = `Đang chạy · còn ${fmtHoursShort(remainingHours)}`;
      }

      const builder = ownerNormalized.toUpperCase();
      const effectiveVerifier = brief?.verifierId || (builder.includes('KILO') ? 'CODEX_EXEC' : 'KILO_EXEC');
      const traceStats = brief?.traceStats;
      const traceSteps = Number(traceStats?.totalSteps || 0);
      const cleanYieldPct =
        typeof traceStats?.cleanPct === 'number' ? Math.round(traceStats.cleanPct) : null;
      const cost = inferCostTier(ownerNormalized);
      const ageBucket: AgeBucket =
        elapsedHours < 24 ? 'LT_24H' : elapsedHours <= 72 ? 'D1_3' : 'GT_3D';

      return {
        ...w,
        station,
        displayTitle,
        cleanBlocker,
        keyPointNote,
        ownerNormalized,
        topicTag: catInfo.label,
        categoryLabel: catInfo.label,
        categoryCode: catInfo.code,
        quadrantCode: quad.code,
        quadrantLabel: quad.label,
        isAutoBind,
        isOverdueWarning,
        jobId,
        priority,
        createdTs,
        updatedTs,
        dueTs,
        leadtimeHours,
        elapsedHours: Number(elapsedHours.toFixed(1)),
        remainingHours: Number(remainingHours.toFixed(1)),
        timelinePct,
        timelineState,
        timelineLabel,
        dueVn: fmtVnShort(dueTs),
        effectiveVerifier,
        traceSteps,
        cleanYieldPct,
        costTier: cost.tier,
        costTierLabel: cost.label,
        ageBucket,
      };
    });
}

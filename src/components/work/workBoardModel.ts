import type { ShiftBoardWorkItem } from '../../adapters/bridgeOpsClient';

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
  | 'gantt'
  | 'issues'
  | 'todo'
  | 'timeline'
  | 'raci'
  | 'kpi';

export type TimelineState = 'REALTIME' | 'ONTIME' | 'LATE' | 'SHIPPED';

export interface StationMeta {
  key: StationKey;
  label: string;
  sub: string;
  defaultWip: number | null;
  locked: boolean;
  accentHex: string;
}

export const STATIONS: readonly StationMeta[] = [
  { key: 'demand', label: '1. Demand', sub: 'PENDING / Backlog', defaultWip: null, locked: false, accentHex: '#64748b' },
  { key: 'in_process', label: '2. In Process', sub: 'Đang gia công', defaultWip: 5, locked: false, accentHex: '#3b82f6' },
  { key: 'block', label: '3. Block', sub: 'Bị động · Khóa kéo', defaultWip: 0, locked: true, accentHex: '#ef4444' },
  { key: 'hold', label: '4. Hold', sub: 'Chủ động review', defaultWip: null, locked: false, accentHex: '#f59e0b' },
  { key: 'done', label: '5. Done', sub: 'AI báo xong 100%', defaultWip: null, locked: false, accentHex: '#06b6d4' },
  { key: 'verify', label: '6. Verify', sub: 'QC độc lập GP-07', defaultWip: 10, locked: false, accentHex: '#a855f7' },
  { key: 'accept', label: '7. Chờ Accept', sub: 'QC PASS · Chờ Ship', defaultWip: null, locked: false, accentHex: '#10b981' },
  { key: 'ship', label: '8. Ship', sub: 'Đã xuất xưởng', defaultWip: null, locked: false, accentHex: '#22c55e' },
] as const;

export interface EnrichedWorkItem extends ShiftBoardWorkItem {
  station: StationKey;
  cleanBlocker: string;
  topicTag: string;
  jobId: string;
  priority: string;
  createdTs: number;
  dueTs: number;
  leadtimeHours: number;
  elapsedHours: number;
  remainingHours: number;
  timelinePct: number;
  timelineState: TimelineState;
  timelineLabel: string;
  dueVn: string;
  effectiveVerifier: string;
}

export function cleanBlockerText(raw?: string | null): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const up = s.toUpperCase();
  if (up === 'NONE' || up === 'NULL' || up === 'N/A' || up === '-' || up === 'UNDEFINED') {
    return '';
  }
  return s;
}

export function shortWid(wid: string): string {
  const s = String(wid || '');
  return s.length > 16 ? `${s.slice(0, 12)}…${s.slice(-4)}` : s;
}

export function extractTopicTag(title: string): string {
  const m = String(title || '').match(/^\[([^\]]{2,24})\]/);
  if (m) return m[1].trim().toUpperCase();
  const low = String(title || '').toLowerCase();
  if (low.includes('mcp') || low.includes('bridge')) return 'MCP / BRIDGE';
  if (low.includes('a2a') || low.includes('gp-07') || low.includes('verif')) return 'A2A / KIỂM ĐỊNH';
  if (low.includes('bootstrap')) return 'BOOTSTRAP';
  if (low.includes('b09') || low.includes('asset')) return 'ASSET / B09';
  if (low.includes('skill')) return 'SKILL / L&D';
  return 'VẬN HÀNH';
}

export function fmtHoursShort(hrs: number): string {
  const ah = Math.abs(hrs);
  if (ah < 1) return `${Math.max(1, Math.round(ah * 60))}p`;
  if (ah < 48) return ah < 10 ? `${ah.toFixed(1)}h` : `${Math.round(ah)}h`;
  return `${(ah / 24).toFixed(1)}d`;
}

export function fmtShortDate(tsSec: number): string {
  if (!tsSec) return '-';
  const d = new Date(tsSec * 1000);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

export function fmtVnShort(tsSec: number): string {
  if (!tsSec) return '-';
  const d = new Date(tsSec * 1000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mi} ${fmtShortDate(tsSec)}`;
}

export function classifyWorkStation(w: ShiftBoardWorkItem): StationKey {
  const acc = String(w.acceptance_state || '').toUpperCase();
  const st = String(w.canonical_state || w.status || '').toUpperCase();
  const vSt = String(w.verifier_status || '').toUpperCase();
  if (acc === 'ACCEPTED' || st === 'ACCEPTED') return 'ship';
  if (st === 'VERIFIED' || acc === 'PENDING_RON_ACCEPTANCE') return 'accept';
  if (vSt === 'OPEN' || vSt === 'OPEN_AWAITING_VERIFIER') return 'verify';
  if (st === 'DONE') return 'done';
  if (st === 'HOLD') return 'hold';
  if (
    st === 'BLOCKED' ||
    w.fault_flag ||
    w.is_stale ||
    (w.owner_health && w.owner_health !== 'HEALTHY')
  ) {
    return 'block';
  }
  if (st === 'IN_PROCESS') return 'in_process';
  return 'demand';
}

export function enrichWorkItems(
  rawItems: ShiftBoardWorkItem[],
  nowSec: number = Math.floor(Date.now() / 1000)
): EnrichedWorkItem[] {
  return rawItems.map((w) => {
    const station = classifyWorkStation(w);
    const cleanBlocker = cleanBlockerText(w.blocker);
    const topicTag = extractTopicTag(w.title || w.work_id);
    const jobId = `JOB-${String(w.work_id || '').slice(-8)}`;
    const priority = w.fault_flag || station === 'block' ? 'P0' : station === 'accept' ? 'P1' : 'NORMAL';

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

    let timelineState: TimelineState = 'ONTIME';
    let timelineLabel = `ONTIME · còn ${fmtHoursShort(remainingHours)}`;

    if (station === 'ship') {
      const shipLate = updatedTs > dueTs;
      timelineState = 'SHIPPED';
      timelineLabel = `SHIP ${shipLate ? 'TRỄ' : 'ĐÚNG HẠN'}`;
    } else if (remainingHours < 0 || station === 'block') {
      timelineState = 'LATE';
      timelineLabel =
        remainingHours < 0
          ? `LATE +${fmtHoursShort(Math.abs(remainingHours))}`
          : 'LATE · BLOCK/STALE';
    } else if ((station === 'in_process' || station === 'verify') && freshnessMin <= 30) {
      timelineState = 'REALTIME';
      timelineLabel = `REALTIME · còn ${fmtHoursShort(remainingHours)}`;
    }

    const builder = String(w.agent_id || '').toUpperCase();
    const effectiveVerifier = builder.includes('KILO') ? 'CODEX_EXEC' : 'KILO_EXEC';

    return {
      ...w,
      station,
      cleanBlocker,
      topicTag,
      jobId,
      priority,
      createdTs,
      dueTs,
      leadtimeHours,
      elapsedHours: Number(elapsedHours.toFixed(1)),
      remainingHours: Number(remainingHours.toFixed(1)),
      timelinePct,
      timelineState,
      timelineLabel,
      dueVn: fmtVnShort(dueTs),
      effectiveVerifier,
    };
  });
}

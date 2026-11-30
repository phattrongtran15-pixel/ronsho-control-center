import { DEMO_SNAPSHOT } from './demoSnapshot';
import type {
  ControlCenterCounts,
  ControlCenterSnapshot,
  DataMode,
  InspectorSelection,
  ModuleId,
  SearchResultItem,
} from '../types/controlCenter';

export type ReportMode =
  | 'EXECUTIVE_BRIEF'
  | 'OPERATIONAL'
  | 'ARCHITECTURE'
  | 'PERFORMANCE'
  | 'WORK_AI'
  | 'QUALITY_EVIDENCE'
  | 'EVOLUTION';

/**
 * Strictly preserves null / undefined as "UNKNOWN". Never coerces missing data into 0.
 */
export function formatNullableMetric(value: number | null | undefined, suffix = ''): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'UNKNOWN';
  }
  return `${value.toLocaleString('vi-VN')}${suffix}`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) {
    return 'UNKNOWN';
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function shortHash(hash: string | null | undefined, len = 12): string {
  if (!hash) return 'UNKNOWN';
  return hash.length > len ? `${hash.slice(0, len)}…` : hash;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Formats an ISO-8601 UTC timestamp deterministically into Vietnam time (UTC+7):
 * "DD/MM/YYYY · HH:mm (+07)"
 */
export function formatVietnamTime(raw: string | null | undefined): string {
  if (!raw || raw.trim() === '') return 'UNKNOWN';
  const trimmed = raw.trim();
  if (trimmed.includes('(+07)')) return trimmed;

  const isoMatch = trimmed.match(/(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2}))/);
  if (!isoMatch) return trimmed;

  const parsed = new Date(isoMatch[1]);
  if (Number.isNaN(parsed.getTime())) return trimmed;

  const vn = new Date(parsed.getTime() + 7 * 60 * 60 * 1000);
  const dd = pad2(vn.getUTCDate());
  const mm = pad2(vn.getUTCMonth() + 1);
  const yyyy = vn.getUTCFullYear();
  const hh = pad2(vn.getUTCHours());
  const min = pad2(vn.getUTCMinutes());
  return `${dd}/${mm}/${yyyy} · ${hh}:${min} (+07)`;
}

/**
 * Formats a UTC audit window such as "2026-11-28T12:31Z–12:34Z" into:
 * "28/11/2026 · 19:31–19:34 (+07)"
 */
export function formatAuditWindowVN(raw: string | null | undefined): string {
  if (!raw || raw.trim() === '') return 'UNKNOWN';
  const trimmed = raw.trim();
  if (trimmed.includes('(+07)')) return trimmed;

  const winMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})Z\s*[–-]\s*(\d{2}):(\d{2})Z$/);
  if (winMatch) {
    const [, datePart, sh, sm, eh, em] = winMatch;
    const startUtc = new Date(`${datePart}T${sh}:${sm}:00Z`);
    const endUtc = new Date(`${datePart}T${eh}:${em}:00Z`);
    if (!Number.isNaN(startUtc.getTime()) && !Number.isNaN(endUtc.getTime())) {
      const sVn = new Date(startUtc.getTime() + 7 * 60 * 60 * 1000);
      const eVn = new Date(endUtc.getTime() + 7 * 60 * 60 * 1000);
      const dd = pad2(sVn.getUTCDate());
      const mm = pad2(sVn.getUTCMonth() + 1);
      const yyyy = sVn.getUTCFullYear();
      return `${dd}/${mm}/${yyyy} · ${pad2(sVn.getUTCHours())}:${pad2(sVn.getUTCMinutes())}–${pad2(eVn.getUTCHours())}:${pad2(eVn.getUTCMinutes())} (+07)`;
    }
  }
  return formatVietnamTime(trimmed);
}

/**
 * Validates that canonical work states sum properly and are NEVER inflated by verifier queue items.
 */
export function computeWorkStateMatrix(counts: ControlCenterCounts) {
  const accounted = counts.done + counts.verified + counts.accepted + counts.holdPending;
  return {
    totalWorks: counts.totalWorks,
    accountedSum: accounted,
    reconciled: accounted === counts.totalWorks,
    verifierQueueSeparate: counts.openVerifierQueue,
    rows: [
      { key: 'ACCEPTED' as const, label: 'ACCEPTED (Nguồn báo)', count: counts.accepted, note: 'Trạng thái lịch sử nguồn báo, không tự suy diễn E5 mới' },
      { key: 'DONE' as const, label: 'DONE (Chờ kiểm định)', count: counts.done, note: 'Đã báo hoàn tất thi công, chưa qua GP-07 độc lập' },
      { key: 'HOLD_PENDING' as const, label: 'HOLD / PENDING', count: counts.holdPending, note: 'Đang tạm giữ, chờ quyết định hoặc gỡ điểm nghẽn' },
      { key: 'VERIFIED' as const, label: 'VERIFIED (GP-07)', count: counts.verified, note: 'Đã kiểm định độc lập, tách biệt ACCEPTED và chờ Ron ký' },
    ],
  };
}

/**
 * Normalizes an imported JSON snapshot (either sandbox 8814 `/report.json` or `PHYSICAL_AUDIT.json`)
 * into a unified ControlCenterSnapshot without overwriting missing fields with fabricated zeros.
 */
export function normalizeExternalSnapshot(
  raw: unknown,
  sourceLabel: string,
  mode: DataMode,
  baseSnapshot: ControlCenterSnapshot = DEMO_SNAPSHOT
): { ok: true; snapshot: ControlCenterSnapshot } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Dữ liệu JSON không hợp lệ: gốc tài liệu phải là một đối tượng (JSON object).' };
  }

  const obj = raw as Record<string, unknown>;
  const hasKnownShape =
    'blocks' in obj ||
    'runtime' in obj ||
    'counts' in obj ||
    'works' in obj ||
    'sessions' in obj ||
    'capture_at' in obj ||
    'meta' in obj;

  if (!hasKnownShape) {
    return {
      ok: false,
      error:
        'Không nhận diện được cấu trúc snapshot RON-SHO (thiếu các khóa chuẩn như counts, works, sessions, runtime hoặc blocks).',
    };
  }

  const clone: ControlCenterSnapshot = structuredClone(baseSnapshot);
  const nowIso = new Date().toISOString();

  // Case 1: Full ControlCenterSnapshot shape
  if (obj.meta && typeof obj.meta === 'object' && obj.counts && typeof obj.counts === 'object') {
    const incomingMeta = obj.meta as Partial<ControlCenterSnapshot['meta']>;
    const incomingCounts = obj.counts as Partial<ControlCenterCounts>;
    clone.meta = {
      ...clone.meta,
      ...incomingMeta,
      dataMode: mode,
      freshness: mode === 'CONNECTED' ? 'FRESH' : 'DEMO_SNAPSHOT',
      captureAt: incomingMeta.captureAt || nowIso,
      lastError: null,
      scopeNote: `Đã nạp snapshot từ ${sourceLabel} (${mode}).`,
    };
    clone.counts = { ...clone.counts, ...incomingCounts };
    return { ok: true, snapshot: clone };
  }

  // Case 2: PHYSICAL_AUDIT.json shape
  if (Array.isArray(obj.blocks) || (obj.runtime && typeof obj.runtime === 'object')) {
    const rt = (obj.runtime || {}) as Record<string, unknown>;
    const shift = (rt.shift || {}) as Record<string, unknown>;
    const shiftCounts = (shift.counts || {}) as Record<string, unknown>;
    const pulse = (rt.pulse || {}) as Record<string, unknown>;
    const dashboard = (rt.dashboard || {}) as Record<string, unknown>;
    const bridge = (rt.bridge_health || {}) as Record<string, unknown>;
    const skills = (obj.skills || {}) as Record<string, unknown>;
    const db = (obj.db || {}) as Record<string, unknown>;

    clone.meta = {
      ...clone.meta,
      version: typeof obj.version === 'string' ? obj.version : clone.meta.version,
      host: typeof obj.host === 'string' ? obj.host : clone.meta.host,
      gitHead: typeof obj.git_head === 'string' ? obj.git_head : clone.meta.gitHead,
      auditWindowUtc: typeof obj.audit_utc_window === 'string' ? obj.audit_utc_window : clone.meta.auditWindowUtc,
      captureAt: typeof obj.audit_utc_window === 'string' ? obj.audit_utc_window : nowIso,
      workId: typeof obj.work_id === 'string' ? obj.work_id : 'UNKNOWN',
      actorReceipt: typeof obj.actor_receipt === 'string' ? obj.actor_receipt : 'UNKNOWN',
      dataMode: mode,
      freshness: mode === 'CONNECTED' ? 'FRESH' : 'DEMO_SNAPSHOT',
      lastError: null,
      scopeNote: `Đã nhập PHYSICAL_AUDIT từ ${sourceLabel} lúc ${nowIso}.`,
    };

    if (typeof shift.works === 'number') clone.counts.totalWorks = shift.works;
    if (typeof shiftCounts.done === 'number') clone.counts.done = shiftCounts.done;
    if (typeof shiftCounts.verified === 'number') clone.counts.verified = shiftCounts.verified;
    if (typeof shiftCounts.accepted === 'number') clone.counts.accepted = shiftCounts.accepted;
    if (typeof shiftCounts.hold_pending === 'number') clone.counts.holdPending = shiftCounts.hold_pending;
    if (typeof shiftCounts.open_verifier_queue === 'number') clone.counts.openVerifierQueue = shiftCounts.open_verifier_queue;
    if (typeof shift.active_locks === 'number') clone.counts.activeLocks = shift.active_locks;
    if (typeof dashboard.sessions === 'number') clone.counts.sessions = dashboard.sessions;
    if (typeof dashboard.needs_ron === 'number') clone.counts.needsRon = dashboard.needs_ron;
    if (typeof pulse.in_flight === 'number') clone.counts.inFlight = pulse.in_flight;
    if (typeof pulse.stuck === 'number') clone.counts.stuck = pulse.stuck;
    if (typeof pulse.kill_switch_enabled === 'boolean') clone.counts.killSwitchEnabled = pulse.kill_switch_enabled;
    if (typeof bridge.total_canonical_tools === 'number') clone.counts.canonicalTools = bridge.total_canonical_tools;
    if (typeof bridge.actual_mcp_tool_count === 'number') clone.counts.actualMcpTools = bridge.actual_mcp_tool_count;
    if (typeof skills.cards === 'number') clone.counts.skillCardsPhysical = skills.cards;
    if (typeof skills.master_reported === 'number') clone.counts.skillCardsMasterReported = skills.master_reported;
    if (typeof db.bytes === 'number') clone.counts.dbBytes = db.bytes;

    return { ok: true, snapshot: clone };
  }

  // Case 3: Sandbox 8814 `/report.json` projection shape
  const rawCounts = (obj.counts || {}) as Record<string, unknown>;
  const captureAt = typeof obj.capture_at === 'string' ? obj.capture_at : nowIso;
  const baseline = typeof obj.baseline === 'string' ? obj.baseline : clone.meta.baseline;

  clone.meta = {
    ...clone.meta,
    baseline,
    captureAt,
    dataMode: mode,
    freshness: mode === 'CONNECTED' ? 'FRESH' : 'DEMO_SNAPSHOT',
    lastError: null,
    scopeNote: `Đã nạp snapshot /report.json từ ${sourceLabel} (capture_at: ${captureAt}).`,
  };

  if (typeof rawCounts.works === 'number') clone.counts.totalWorks = rawCounts.works;
  if (typeof rawCounts.done === 'number') clone.counts.done = rawCounts.done;
  if (typeof rawCounts.verified === 'number') clone.counts.verified = rawCounts.verified;
  if (typeof rawCounts.accepted === 'number') clone.counts.accepted = rawCounts.accepted;
  if (typeof rawCounts.hold_pending === 'number') clone.counts.holdPending = rawCounts.hold_pending;
  if (typeof rawCounts.needs_ron === 'number') clone.counts.needsRon = rawCounts.needs_ron;
  if (typeof rawCounts.open_verifier_queue === 'number') clone.counts.openVerifierQueue = rawCounts.open_verifier_queue;
  if (typeof rawCounts.sessions === 'number') clone.counts.sessions = rawCounts.sessions;
  if (typeof rawCounts.active_locks === 'number') clone.counts.activeLocks = rawCounts.active_locks;

  return { ok: true, snapshot: clone };
}

export function searchSnapshot(snapshot: ControlCenterSnapshot, rawQuery: string): SearchResultItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return [
      ...snapshot.decisions.slice(0, 3).map((d) => ({
        id: d.id,
        type: 'DECISION' as const,
        title: `${d.id} · ${d.mission}`,
        subtitle: `${d.workId} · ${d.priority}`,
        moduleId: 'M02_DECISIONS' as ModuleId,
        badge: d.priority,
      })),
      ...snapshot.gaps.slice(0, 3).map((g) => ({
        id: g.id,
        type: 'GAP' as const,
        title: `${g.id} · ${g.title}`,
        subtitle: g.affectedBlocks.join(', '),
        moduleId: 'M06_RUNTIME_OPS' as ModuleId,
        badge: g.severity,
      })),
      ...snapshot.blocks.slice(0, 4).map((b) => ({
        id: b.id,
        type: 'BLOCK' as const,
        title: `${b.id} · ${b.name}`,
        subtitle: `${b.comparison} · ${b.pythonFiles} files`,
        moduleId: 'M08_ARCHITECTURE' as ModuleId,
        badge: b.layer,
      })),
    ];
  }

  const results: SearchResultItem[] = [];

  for (const w of snapshot.works) {
    if (`${w.id} ${w.title} ${w.mission} ${w.domain} ${w.state} ${w.workflowId}`.toLowerCase().includes(q)) {
      results.push({
        id: w.id,
        type: 'WORK',
        title: `${w.id} · ${w.title}`,
        subtitle: `${w.state} · ${w.ownerActorId}`,
        moduleId: 'M03_WORK',
        badge: w.state,
      });
    }
  }

  for (const d of snapshot.decisions) {
    if (`${d.id} ${d.workId} ${d.mission} ${d.problem}`.toLowerCase().includes(q)) {
      results.push({
        id: d.id,
        type: 'DECISION',
        title: `${d.id} · ${d.mission}`,
        subtitle: `Work ${d.workId} · ${d.authorityRequired}`,
        moduleId: 'M02_DECISIONS',
        badge: d.priority,
      });
    }
  }

  for (const s of snapshot.sessions) {
    if (`${s.id} ${s.aiHome} ${s.actorId} ${s.chatId} ${s.workId || ''}`.toLowerCase().includes(q)) {
      results.push({
        id: s.id,
        type: 'SESSION',
        title: `${s.aiHome} (${s.platform}) · ${s.actorId}`,
        subtitle: `${s.chatId} · Work ${s.workId || 'UNKNOWN'}`,
        moduleId: 'M04_AI_FLEET',
        badge: s.status,
      });
    }
  }

  for (const b of snapshot.blocks) {
    if (`${b.id} ${b.name} ${b.facade} ${b.comparison} ${b.methods.join(' ')}`.toLowerCase().includes(q)) {
      results.push({
        id: b.id,
        type: 'BLOCK',
        title: `${b.id} · ${b.name}`,
        subtitle: `${b.facade} (${b.comparison})`,
        moduleId: 'M08_ARCHITECTURE',
        badge: b.comparison,
      });
    }
  }

  for (const g of snapshot.gaps) {
    if (`${g.id} ${g.title} ${g.summary} ${g.affectedBlocks.join(' ')}`.toLowerCase().includes(q)) {
      results.push({
        id: g.id,
        type: 'GAP',
        title: `${g.id} · ${g.title}`,
        subtitle: g.summary,
        moduleId: 'M06_RUNTIME_OPS',
        badge: g.severity,
      });
    }
  }

  for (const ow of snapshot.workflows) {
    if (`${ow.workflowId} ${ow.name} ${ow.macroCycle} ${ow.physicalReuse}`.toLowerCase().includes(q)) {
      results.push({
        id: ow.workflowId,
        type: 'WORKFLOW',
        title: `${ow.workflowId} · ${ow.name}`,
        subtitle: `${ow.macroCycle} · ${ow.phase} · ${ow.auditLevel}`,
        moduleId: 'M10_KNOWLEDGE',
        badge: ow.priority,
      });
    }
  }

  for (const a of snapshot.assets) {
    if (`${a.id} ${a.name} ${a.path} ${a.fileSha256}`.toLowerCase().includes(q)) {
      results.push({
        id: a.id,
        type: 'ASSET',
        title: `${a.id} · ${a.name}`,
        subtitle: a.path,
        moduleId: 'M09_ASSETS',
        badge: a.category,
      });
    }
  }

  for (const v of snapshot.verifications) {
    if (`${v.id} ${v.workId} ${v.title} ${v.verdict}`.toLowerCase().includes(q)) {
      results.push({
        id: v.id,
        type: 'VERIFICATION',
        title: `${v.id} · ${v.title}`,
        subtitle: `Work ${v.workId} · ${v.verdict}`,
        moduleId: 'M07_VERIFICATION',
        badge: v.verdict,
      });
    }
  }

  for (const svc of snapshot.services) {
    if (`${svc.id} ${svc.name} ${svc.port} ${svc.semanticStatus}`.toLowerCase().includes(q)) {
      results.push({
        id: svc.id,
        type: 'SERVICE',
        title: `:${svc.port} · ${svc.name}`,
        subtitle: svc.localProbe,
        moduleId: 'M06_RUNTIME_OPS',
        badge: svc.semanticStatus,
      });
    }
  }

  return results.slice(0, 24);
}

export interface InspectorDetailModel {
  id: string;
  entityType: InspectorSelection['type'];
  title: string;
  subtitle: string;
  statusLabel: string;
  statusLevel: 'nominal' | 'warning' | 'critical' | 'unknown' | 'accent';
  summary: string;
  expected: string;
  actual: string;
  owner: string;
  authority: string;
  blocker: string;
  dependencies: string[];
  evidence: string[];
  history: string;
  nextAction: string;
  provenance: string;
  crossLinks: {
    label: string;
    moduleId: ModuleId;
    selection?: InspectorSelection;
    externalUrl?: string;
  }[];
}

export function resolveInspectorDetail(
  snapshot: ControlCenterSnapshot,
  selection: InspectorSelection | null
): InspectorDetailModel | null {
  if (!selection) return null;

  switch (selection.type) {
    case 'WORK': {
      const w = snapshot.works.find((item) => item.id === selection.id);
      if (!w) return null;
      const decision = snapshot.decisions.find((d) => d.workId === w.id);
      const session = w.sessionId ? snapshot.sessions.find((s) => s.id === w.sessionId) : null;
      const ver = w.verifierId ? snapshot.verifications.find((v) => v.id === w.verifierId) : null;
      const crossLinks: InspectorDetailModel['crossLinks'] = [
        { label: 'Mở trong Work Control', moduleId: 'M03_WORK', selection: { type: 'WORK', id: w.id } },
      ];
      if (decision) {
        crossLinks.push({ label: `Hồ sơ quyết định ${decision.id}`, moduleId: 'M02_DECISIONS', selection: { type: 'DECISION', id: decision.id } });
      }
      if (session) {
        crossLinks.push({ label: `Phiên AI ${session.aiHome}`, moduleId: 'M04_AI_FLEET', selection: { type: 'SESSION', id: session.id } });
      }
      if (ver) {
        crossLinks.push({ label: `Kiểm định GP-07 (${ver.id})`, moduleId: 'M07_VERIFICATION', selection: { type: 'VERIFICATION', id: ver.id } });
      }
      if (w.blockIds[0]) {
        crossLinks.push({ label: `Kiến trúc ${w.blockIds[0]}`, moduleId: 'M08_ARCHITECTURE', selection: { type: 'BLOCK', id: w.blockIds[0] } });
      }
      return {
        id: w.id,
        entityType: 'WORK',
        title: w.title,
        subtitle: `${w.domain} · ${w.workflowId} · ${w.evidenceLevel}`,
        statusLabel: w.needsRon ? `${w.state} · NEEDS_RON` : w.state,
        statusLevel: w.state === 'ACCEPTED' ? 'nominal' : w.state === 'VERIFIED' ? 'accent' : w.needsRon ? 'warning' : 'unknown',
        summary: w.mission,
        expected: w.expected,
        actual: w.actual,
        owner: w.ownerActorId,
        authority: w.authorityCeiling,
        blocker: w.blocker || 'Không có blocker ghi nhận',
        dependencies: w.dependencies.length ? w.dependencies : ['Không có phụ thuộc trực tiếp'],
        evidence: w.evidenceRefs,
        history: `Checkpoint: ${w.checkpoint} · Cập nhật: ${w.updatedAt}`,
        nextAction: w.nextAction,
        provenance: `${w.provenance.sourceLabel} · ${w.provenance.capturedAt}`,
        crossLinks,
      };
    }

    case 'DECISION': {
      const d = snapshot.decisions.find((item) => item.id === selection.id);
      if (!d) return null;
      const work = snapshot.works.find((w) => w.id === d.workId);
      const session = d.relatedSessionId ? snapshot.sessions.find((s) => s.id === d.relatedSessionId) : null;
      const crossLinks: InspectorDetailModel['crossLinks'] = [
        { label: 'Mở Decision Center', moduleId: 'M02_DECISIONS', selection: { type: 'DECISION', id: d.id } },
      ];
      if (work) {
        crossLinks.push({ label: `Xem Work ${work.id}`, moduleId: 'M03_WORK', selection: { type: 'WORK', id: work.id } });
      }
      if (session) {
        crossLinks.push({ label: `Xem phiên AI ${session.aiHome}`, moduleId: 'M04_AI_FLEET', selection: { type: 'SESSION', id: session.id } });
      }
      if (d.relatedGapId) {
        crossLinks.push({ label: `Truy xuất ${d.relatedGapId}`, moduleId: 'M06_RUNTIME_OPS', selection: { type: 'GAP', id: d.relatedGapId } });
      }
      return {
        id: d.id,
        entityType: 'DECISION',
        title: d.mission,
        subtitle: `Work ${d.workId} · ${d.priority} · ${d.group}`,
        statusLabel: d.authorityVerified ? 'AUTHORITY_VERIFIED' : 'READ_ONLY / PENDING_RON',
        statusLevel: d.priority === 'P0' ? 'critical' : 'warning',
        summary: d.problem,
        expected: d.expected,
        actual: d.actual,
        owner: d.authorityRequired,
        authority: `${d.authorityRequired} (Verified: ${d.authorityVerified ? 'YES' : 'NO · Fail-Closed'})`,
        blocker: d.impactSummary,
        dependencies: d.relatedGapId ? [d.relatedGapId, d.workId] : [d.workId],
        evidence: d.evidenceRefs,
        history: 'UNKNOWN: Chưa có lịch sử biên nhận quyết định trong snapshot chỉ đọc.',
        nextAction: d.nextAction,
        provenance: `${d.sourceRef} · ${formatVietnamTime(d.capturedAt)}`,
        crossLinks,
      };
    }

    case 'SESSION': {
      const s = snapshot.sessions.find((item) => item.id === selection.id);
      if (!s) return null;
      const work = s.workId ? snapshot.works.find((w) => w.id === s.workId) : null;
      const crossLinks: InspectorDetailModel['crossLinks'] = [
        { label: 'Mở AI Fleet Console', moduleId: 'M04_AI_FLEET', selection: { type: 'SESSION', id: s.id } },
      ];
      if (work) {
        crossLinks.push({ label: `Work đang gắn ${work.id}`, moduleId: 'M03_WORK', selection: { type: 'WORK', id: work.id } });
      }
      return {
        id: s.id,
        entityType: 'SESSION',
        title: `${s.aiHome} (${s.platform})`,
        subtitle: `Actor ${s.actorId} · Chat ${s.chatId}`,
        statusLabel: s.status,
        statusLevel: s.status === 'ONLINE' ? 'nominal' : s.status === 'DEGRADED' ? 'critical' : s.status === 'IDLE' ? 'warning' : 'unknown',
        summary: `Phiên đang neo tại ${s.checkpoint}. Công cụ gần nhất: ${s.lastTool}.`,
        expected: 'Binding hợp lệ với Work ID, system_epoch mới nhất và hop <= 3.',
        actual: `Binding verified: ${s.bindingVerified ? 'YES' : 'UNKNOWN'} · Turn: ${formatNullableMetric(s.turn)} · Context: ${formatNullableMetric(s.contextPercent, '%')}`,
        owner: s.actorId,
        authority: `Epoch ${s.systemEpoch} · Hop ${formatNullableMetric(s.hopCount)}`,
        blocker: s.status === 'DEGRADED' ? 'Phiên đang gắn với nguồn runtime DEGRADED' : 'Actor receipt thật chưa được xác thực từ allocator',
        dependencies: s.workId ? [s.workId] : ['Không gắn Work'],
        evidence: [s.provenance.sourceUrlOrPath],
        history: `Checkpoint hiện tại: ${s.checkpoint}`,
        nextAction: s.handoffTarget ? `Chuẩn bị bàn giao sang ${s.handoffTarget}` : 'Tiếp tục theo dõi trạng thái phiên',
        provenance: `${s.provenance.sourceLabel} · ${s.provenance.capturedAt}`,
        crossLinks,
      };
    }

    case 'BLOCK': {
      const b = snapshot.blocks.find((item) => item.id === selection.id);
      if (!b) return null;
      const relatedWorks = snapshot.works.filter((w) => w.blockIds.includes(b.id));
      const crossLinks: InspectorDetailModel['crossLinks'] = [
        { label: 'Mở Bản đồ Kiến trúc', moduleId: 'M08_ARCHITECTURE', selection: { type: 'BLOCK', id: b.id } },
        ...relatedWorks.slice(0, 2).map((w) => ({
          label: `Work ${w.id}`,
          moduleId: 'M03_WORK' as ModuleId,
          selection: { type: 'WORK' as const, id: w.id },
        })),
      ];
      return {
        id: b.id,
        entityType: 'BLOCK',
        title: `${b.id} · ${b.name}`,
        subtitle: `Layer ${b.layer} · ${b.pythonFiles} Python files · AST ${b.astParse ? 'PASS' : 'FAIL'}`,
        statusLabel: b.comparison,
        statusLevel: b.comparison === 'MATCH_PREFIX' ? 'nominal' : b.comparison === 'DRIFT' ? 'critical' : 'warning',
        summary: b.responsibility,
        expected: b.expectedPrefix ? `Tiền tố SHA-256 khớp Master: ${b.expectedPrefix}` : 'Chưa tìm thấy tiền tố facade công bố trong bảng Master (không gọi là mismatch).',
        actual: `SHA-256 vật lý: ${b.sha256} · Test kỳ này: ${b.testThisAudit}`,
        owner: `Core Engine (${b.layer})`,
        authority: 'Facade chỉ đọc qua Control Center, không sửa source canonical',
        blocker: b.comparison === 'DRIFT' ? 'GAP03: Lệch mã băm so với Master, cần đối soát trước qualification' : 'Chưa chạy unit/E2E test mới trong kỳ kiểm toán',
        dependencies: b.dependsOn.length ? b.dependsOn : ['Tầng gốc T1 (không phụ thuộc Block khác)'],
        evidence: [b.facade, `BOX_CONTRACT: ${b.boxContractPresent ? 'PRESENT' : 'MISSING'}`, `Dossier 6+1: ${b.dossierFiles.length}/7 files`],
        history: `Methods (${b.methods.length}): ${b.methods.join(', ')}`,
        nextAction: b.comparison === 'DRIFT' ? 'Mở DEC-002 để đối soát git diff và Change Control' : 'Giữ nguyên baseline và đưa vào kiểm thử lát cắt E2E',
        provenance: `PHYSICAL_AUDIT.json · Git HEAD ${shortHash(snapshot.meta.gitHead, 10)}`,
        crossLinks,
      };
    }

    case 'GAP': {
      const g = snapshot.gaps.find((item) => item.id === selection.id);
      if (!g) return null;
      const relatedDecision = snapshot.decisions.find((d) => d.relatedGapId === g.id);
      const crossLinks: InspectorDetailModel['crossLinks'] = [];
      if (relatedDecision) {
        crossLinks.push({ label: `Hồ sơ quyết định ${relatedDecision.id}`, moduleId: 'M02_DECISIONS', selection: { type: 'DECISION', id: relatedDecision.id } });
      }
      if (g.affectedBlocks[0]) {
        crossLinks.push({ label: `Kiểm tra ${g.affectedBlocks[0]}`, moduleId: 'M08_ARCHITECTURE', selection: { type: 'BLOCK', id: g.affectedBlocks[0] } });
      }
      if (g.affectedWorkflows[0]) {
        crossLinks.push({ label: `Hợp đồng ${g.affectedWorkflows[0]}`, moduleId: 'M10_KNOWLEDGE', selection: { type: 'WORKFLOW', id: g.affectedWorkflows[0] } });
      }
      return {
        id: g.id,
        entityType: 'GAP',
        title: g.title,
        subtitle: `Mức độ ${g.severity} · Ảnh hưởng ${g.affectedBlocks.join(', ')}`,
        statusLabel: `${g.severity} OPEN`,
        statusLevel: g.severity === 'P0' ? 'critical' : 'warning',
        summary: g.summary,
        expected: 'Đạt đối soát hoàn chỉnh trước khi chuyển sang giai đoạn qualification E2E.',
        actual: g.summary,
        owner: 'Ron / Architecture & QA Stewards',
        authority: 'Yêu cầu Change Control hoặc Human Acceptance',
        blocker: `Chặn trực tiếp: ${g.affectedWorkflows.join(', ')}`,
        dependencies: [...g.affectedBlocks, ...g.affectedWorkflows],
        evidence: [g.sourceRef],
        history: `Ghi nhận trong cửa sổ kiểm toán ${formatAuditWindowVN(snapshot.meta.auditWindowUtc)}`,
        nextAction: g.requiredAction,
        provenance: `PHYSICAL_AUDIT.json → gaps[]`,
        crossLinks,
      };
    }

    case 'VERIFICATION': {
      const v = snapshot.verifications.find((item) => item.id === selection.id);
      if (!v) return null;
      return {
        id: v.id,
        entityType: 'VERIFICATION',
        title: v.title,
        subtitle: `Work ${v.workId} · Builder (${v.builderFamily}) vs Verifier (${v.verifierFamily})`,
        statusLabel: `${v.verdict} · Acceptance ${v.humanAcceptance}`,
        statusLevel: v.verdict === 'VERIFIED' ? 'nominal' : v.verdict === 'BLOCKED' ? 'critical' : 'warning',
        summary: `Kiểm tra đồng họ GP-07: ${v.independentFamilyCheck}. Số lần rework: ${v.reworkCount}.`,
        expected: v.expected,
        actual: v.actual,
        owner: v.verifierActor,
        authority: 'Independent Verifier (GP-07) · Không tự nghiệm thu (ACCEPTED tách riêng)',
        blocker: v.verdict === 'BLOCKED' || v.verdict === 'HOLD_REWORK' ? v.actual : 'Không có blocker kỹ thuật',
        dependencies: [v.workId],
        evidence: [...v.evidenceRefs, `Artifact SHA-256: ${v.artifactSha256 || 'UNKNOWN'}`],
        history: `Kết quả test: ${v.testResult} · Cập nhật: ${v.updatedAt}`,
        nextAction: v.humanAcceptance === 'REQUIRED' ? 'Trình Ron xem xét nghiệm thu tại Decision Center' : 'Tiếp tục theo dõi hàng đợi kiểm định',
        provenance: `Verifier Queue / GP-07 · ${snapshot.meta.captureAt}`,
        crossLinks: [
          { label: `Mở Work ${v.workId}`, moduleId: 'M03_WORK', selection: { type: 'WORK', id: v.workId } },
          { label: 'Mở Verification Center', moduleId: 'M07_VERIFICATION', selection: { type: 'VERIFICATION', id: v.id } },
        ],
      };
    }

    case 'ASSET': {
      const a = snapshot.assets.find((item) => item.id === selection.id);
      if (!a) return null;
      return {
        id: a.id,
        entityType: 'ASSET',
        title: a.name,
        subtitle: `${a.category} · ${formatBytes(a.bytes)} · ${a.version}`,
        statusLabel: a.matchPrefix ? 'PREFIX_MATCH (FULL SEAL UNKNOWN)' : a.verification,
        statusLevel: a.matchPrefix ? 'accent' : 'unknown',
        summary: a.previewExcerpt,
        expected: 'Khớp đầy đủ 64 ký tự SHA-256 giữa file vật lý và niêm phong chuẩn độc lập.',
        actual: `File SHA-256: ${a.fileSha256} · Hub Prefix: ${a.hubPrefix || 'N/A'} · Full Seal: ${a.fullReferenceHashMatch}`,
        owner: a.owner,
        authority: `Verification: ${a.verification} · Acceptance: ${a.acceptance}`,
        blocker: a.fullReferenceHashMatch === 'UNKNOWN' ? 'Chưa đối chiếu đủ 64 ký tự với expected seal độc lập' : 'Không có',
        dependencies: a.dependencies,
        evidence: [a.path, `HTTP Response SHA-256: ${a.httpResponseSha256 || 'N/A'}`],
        history: `Độ trưởng thành: ${a.maturity}`,
        nextAction: 'Đối chiếu toàn vẹn 64 ký tự trước khi đóng băng gói truyền thừa OW21.',
        provenance: `${a.source} · ${snapshot.meta.captureAt}`,
        crossLinks: [
          { label: 'Mở Asset Library', moduleId: 'M09_ASSETS', selection: { type: 'ASSET', id: a.id } },
          { label: `Work ${a.workId}`, moduleId: 'M03_WORK', selection: { type: 'WORK', id: a.workId } },
        ],
      };
    }

    case 'WORKFLOW': {
      const ow = snapshot.workflows.find((item) => item.workflowId === selection.id);
      if (!ow) return null;
      return {
        id: ow.workflowId,
        entityType: 'WORKFLOW',
        title: ow.name,
        subtitle: `${ow.macroCycle} · ${ow.phase} · ${ow.priority} · ${ow.auditLevel}`,
        statusLabel: `${ow.auditLevel} · E2E ${ow.e2eThisAudit}`,
        statusLevel: ow.inFirstSlice ? 'accent' : 'unknown',
        summary: `Quy trình: ${ow.process}. Tái sử dụng vật lý: ${ow.physicalReuse}.`,
        expected: `Happy test: ${ow.happyTest}`,
        actual: `Interface: ${ow.interfaceEvidence} · Gap: ${ow.gap} · State: ${ow.workflowState}`,
        owner: ow.responsibleRole,
        authority: ow.authority,
        blocker: ow.gap,
        dependencies: ow.dependencies.length ? ow.dependencies : ['Không có phụ thuộc OW khác'],
        evidence: [ow.requiredEvidence, `Negative test: ${ow.negativeTest}`, `Recovery: ${ow.recovery}`],
        history: `E2E kỳ này: ${ow.e2eThisAudit} · Acceptance: ${ow.acceptance} (Nhãn catalog ứng viên, không phải Work ID)`,
        nextAction: ow.inFirstSlice ? 'Thuộc First Slice, chuẩn bị chạy cô lập ngay sau Q0.' : 'Giữ trong mẫu số 24 OW chờ Ron phê duyệt.',
        provenance: `WORKFLOW_CONTRACTS.json · v${snapshot.meta.version}`,
        crossLinks: [
          { label: 'Mở Knowledge & OW Catalog', moduleId: 'M10_KNOWLEDGE', selection: { type: 'WORKFLOW', id: ow.workflowId } },
          { label: 'Xem Dependency Work', moduleId: 'M03_WORK' },
        ],
      };
    }

    case 'SERVICE': {
      const svc = snapshot.services.find((item) => item.id === selection.id);
      if (!svc) return null;
      return {
        id: svc.id,
        entityType: 'SERVICE',
        title: `:${svc.port} · ${svc.name}`,
        subtitle: `${svc.role} · HTTP ${svc.httpStatus ?? 'N/A'}`,
        statusLabel: svc.semanticStatus,
        statusLevel:
          svc.semanticStatus === 'ONLINE' || svc.semanticStatus === 'SANDBOX_READ_ONLY'
            ? 'nominal'
            : svc.semanticStatus === 'DEGRADED' || svc.semanticStatus === 'ERROR_404'
              ? 'critical'
              : 'unknown',
        summary: svc.notes,
        expected: 'Lắng nghe ổn định, trả HTTP 200 và sức khỏe ngữ nghĩa NOMINAL trên cả Local & Tailscale.',
        actual: `Local: ${svc.localProbe} · Tailscale: ${svc.tailscaleProbe}`,
        owner: 'Runtime Operations',
        authority: 'Read-Only Observation (không gọi mutation endpoint)',
        blocker: svc.semanticStatus === 'DEGRADED' || svc.semanticStatus === 'ERROR_404' ? svc.notes : 'Không có sự cố nghiêm trọng',
        dependencies: [svc.url],
        evidence: [`Response SHA-256: ${svc.responseSha256 || 'UNKNOWN'}`, `Version: ${svc.runtimeVersion || 'UNKNOWN'}`],
        history: `Quan sát trong cửa sổ ${formatAuditWindowVN(snapshot.meta.auditWindowUtc)}`,
        nextAction: svc.semanticStatus === 'DEGRADED' ? 'Mở INC-001 và đối soát wire-log trên máy cục bộ.' : 'Giám sát định kỳ qua /health.',
        provenance: `PHYSICAL_AUDIT.json → runtime`,
        crossLinks: [{ label: 'Mở Runtime Operations', moduleId: 'M06_RUNTIME_OPS', selection: { type: 'SERVICE', id: svc.id } }],
      };
    }

    case 'INCIDENT': {
      const inc = snapshot.incidents.find((item) => item.id === selection.id);
      if (!inc) return null;
      return {
        id: inc.id,
        entityType: 'INCIDENT',
        title: inc.title,
        subtitle: `${inc.severity} · Port ${inc.servicePort ?? 'N/A'} · ${inc.status}`,
        statusLabel: `${inc.severity} ${inc.status}`,
        statusLevel: inc.severity === 'P0' ? 'critical' : 'warning',
        summary: inc.semanticImpact,
        expected: 'Dịch vụ hoạt động ổn định, không có độ lệch giữa reachability và semantic health.',
        actual: inc.rootCause,
        owner: inc.owner,
        authority: 'Runtime Operator + Ron',
        blocker: inc.rootCause,
        dependencies: inc.gapId ? [inc.gapId] : [],
        evidence: [`Timestamp: ${inc.timestamp}`],
        history: `Trạng thái hiện tại: ${inc.status}`,
        nextAction: 'Duy trì chế độ read-only fallback và kiểm tra nguyên nhân gốc theo OW12.',
        provenance: `Runtime Ops · ${inc.timestamp}`,
        crossLinks: [
          { label: 'Mở Runtime Operations', moduleId: 'M06_RUNTIME_OPS', selection: { type: 'INCIDENT', id: inc.id } },
          ...(inc.gapId ? [{ label: `Xem ${inc.gapId}`, moduleId: 'M06_RUNTIME_OPS' as ModuleId, selection: { type: 'GAP' as const, id: inc.gapId } }] : []),
        ],
      };
    }

    case 'LOCK': {
      const lock = snapshot.locks.find((item) => item.id === selection.id);
      if (!lock) return null;
      return {
        id: lock.id,
        entityType: 'LOCK',
        title: lock.scopePath,
        subtitle: `Work ${lock.workOwnerId} · FCFS #${lock.fcfsOrder}`,
        statusLabel: lock.status,
        statusLevel: lock.status === 'ACTIVE' ? 'accent' : 'warning',
        summary: `Khóa file đang giữ bởi ${lock.actorId}.`,
        expected: 'Một owner hợp lệ có fencing token mới nhất.',
        actual: `TTL: ${formatNullableMetric(lock.ttlSeconds, 's')} · Acquired: ${lock.acquiredAt}`,
        owner: lock.actorId,
        authority: 'Không hiển thị token bí mật và không hỗ trợ force release trên UI.',
        blocker: 'Không có',
        dependencies: [lock.workOwnerId],
        evidence: [`Scope: ${lock.scopePath}`],
        history: `Acquired at ${lock.acquiredAt}`,
        nextAction: 'Chờ actor hoàn tất hoặc hết TTL theo quy trình B06.',
        provenance: 'File Lock Registry (B06)',
        crossLinks: [{ label: 'Mở Safety & Locks', moduleId: 'M05_SAFETY_LOCKS' }],
      };
    }
  }
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? 'UNKNOWN');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildReportCsv(snapshot: ControlCenterSnapshot, mode: ReportMode): string {
  const bom = '\uFEFF';
  const headerLines = [
    ['REPORT_MODE', mode],
    ['PRODUCT', 'RON-SHO System Control Center'],
    ['DATA_MODE', snapshot.meta.dataMode],
    ['FRESHNESS', snapshot.meta.freshness],
    ['CAPTURE_AT', snapshot.meta.captureAt],
    ['GIT_HEAD', snapshot.meta.gitHead],
    ['GLOBAL_E2E_COVERAGE', snapshot.meta.globalE2ECoverage],
    [],
  ];

  let rows: unknown[][] = [];
  if (mode === 'ARCHITECTURE') {
    rows = [
      ['BLOCK_ID', 'NAME', 'LAYER', 'COMPARISON', 'PYTHON_FILES', 'EXPECTED_PREFIX', 'SHA256', 'TEST_THIS_AUDIT'],
      ...snapshot.blocks.map((b) => [
        b.id,
        b.name,
        b.layer,
        b.comparison,
        b.pythonFiles,
        b.expectedPrefix ?? 'NO_EXPLICIT_PREFIX_FOUND',
        b.sha256,
        b.testThisAudit,
      ]),
    ];
  } else if (mode === 'QUALITY_EVIDENCE') {
    rows = [
      ['VERIFICATION_ID', 'WORK_ID', 'BUILDER_FAMILY', 'VERIFIER_FAMILY', 'INDEPENDENT_CHECK', 'VERDICT', 'HUMAN_ACCEPTANCE', 'TEST_RESULT'],
      ...snapshot.verifications.map((v) => [
        v.id,
        v.workId,
        v.builderFamily,
        v.verifierFamily,
        v.independentFamilyCheck,
        v.verdict,
        v.humanAcceptance,
        v.testResult,
      ]),
    ];
  } else if (mode === 'WORK_AI') {
    rows = [
      ['SESSION_ID', 'AI_HOME', 'PLATFORM', 'ACTOR_ID', 'WORK_ID', 'STATUS', 'TURN', 'CONTEXT_PCT', 'CHECKPOINT'],
      ...snapshot.sessions.map((s) => [
        s.id,
        s.aiHome,
        s.platform,
        s.actorId,
        s.workId ?? 'UNKNOWN',
        s.status,
        s.turn ?? 'UNKNOWN',
        s.contextPercent ?? 'UNKNOWN',
        s.checkpoint,
      ]),
    ];
  } else if (mode === 'EVOLUTION') {
    rows = [
      ['OW_ID', 'MACRO_CYCLE', 'PHASE', 'PRIORITY', 'NAME', 'AUDIT_LEVEL', 'E2E_THIS_AUDIT', 'ACCEPTANCE', 'GAP'],
      ...snapshot.workflows.map((ow) => [
        ow.workflowId,
        ow.macroCycle,
        ow.phase,
        ow.priority,
        ow.name,
        ow.auditLevel,
        ow.e2eThisAudit,
        ow.acceptance,
        ow.gap,
      ]),
    ];
  } else {
    rows = [
      ['WORK_ID', 'TITLE', 'STATE', 'NEEDS_RON', 'PRIORITY', 'OWNER', 'WORKFLOW_ID', 'EVIDENCE_LEVEL', 'BLOCKER'],
      ...snapshot.works.map((w) => [
        w.id,
        w.title,
        w.state,
        w.needsRon ? 'YES' : 'NO',
        w.priority,
        w.ownerActorId,
        w.workflowId,
        w.evidenceLevel,
        w.blocker ?? 'NONE',
      ]),
    ];
  }

  const allLines = [...headerLines, ...rows].map((line) => line.map(escapeCsvCell).join(','));
  return `${bom}${allLines.join('\n')}\n`;
}

export function buildReportJson(snapshot: ControlCenterSnapshot, mode: ReportMode): string {
  const payload = {
    report_mode: mode,
    generated_at: new Date().toISOString(),
    provenance: {
      data_mode: snapshot.meta.dataMode,
      freshness: snapshot.meta.freshness,
      capture_at: snapshot.meta.captureAt,
      host: snapshot.meta.host,
      git_head: snapshot.meta.gitHead,
      baseline: snapshot.meta.baseline,
      authority: snapshot.meta.authorityStatus,
      global_e2e_coverage: snapshot.meta.globalE2ECoverage,
    },
    counts: snapshot.counts,
    gaps: snapshot.gaps,
    blocks: snapshot.blocks,
    works: snapshot.works,
    decisions: snapshot.decisions,
    sessions: snapshot.sessions,
    verifications: snapshot.verifications,
    assets: snapshot.assets,
    workflows: snapshot.workflows,
  };
  return JSON.stringify(payload, null, 2);
}

export function buildReportHtml(snapshot: ControlCenterSnapshot, mode: ReportMode): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const workMatrix = computeWorkStateMatrix(snapshot.counts);
  const gapRows = snapshot.gaps
    .map(
      (g) =>
        `<tr><td><strong>${esc(g.id)}</strong></td><td>${esc(g.severity)}</td><td>${esc(g.title)}</td><td>${esc(g.requiredAction)}</td></tr>`
    )
    .join('');

  const blockRows = snapshot.blocks
    .map(
      (b) =>
        `<tr><td><strong>${esc(b.id)}</strong></td><td>${esc(b.name)}</td><td>${esc(b.comparison)}</td><td>${b.pythonFiles}</td><td style="font-family:monospace;font-size:12px;">${esc(shortHash(b.sha256, 16))}</td></tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>RON-SHO Control Center · ${esc(mode)}</title>
<style>
  body { font-family: "Be Vietnam Pro", system-ui, sans-serif; color: #080A09; background: #FAF7EE; margin: 32px; line-height: 1.5; }
  h1 { font-size: 28px; margin: 0 0 8px; }
  h2 { font-size: 18px; margin: 28px 0 10px; border-bottom: 1px solid #D4CEBE; padding-bottom: 6px; }
  .meta { font-family: "JetBrains Mono", monospace; font-size: 12px; color: #494E45; margin-bottom: 20px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 16px 0; }
  .card { background: #FFFFFF; border: 1px solid #D4CEBE; padding: 14px; }
  .kpi { font-size: 28px; font-weight: 700; font-variant-numeric: tabular-nums; }
  table { width: 100%; border-collapse: collapse; background: #FFFFFF; font-size: 13px; margin-top: 10px; }
  th, td { border: 1px solid #D4CEBE; padding: 8px 10px; text-align: left; }
  th { background: #EAE4D2; }
</style>
</head>
<body>
  <h1>RON-SHO System Control Center · ${esc(mode)}</h1>
  <div class="meta">
    Mode: ${esc(snapshot.meta.dataMode)} · Freshness: ${esc(snapshot.meta.freshness)} · Capture: ${esc(formatVietnamTime(snapshot.meta.captureAt))} · Git HEAD: ${esc(snapshot.meta.gitHead)} · E2E Coverage: ${esc(snapshot.meta.globalE2ECoverage)}
  </div>
  <div class="grid">
    <div class="card"><div>Total Works</div><div class="kpi">${workMatrix.totalWorks}</div></div>
    <div class="card"><div>Needs Ron</div><div class="kpi">${snapshot.counts.needsRon}</div></div>
    <div class="card"><div>Verifier Queue (Riêng)</div><div class="kpi">${snapshot.counts.openVerifierQueue}</div></div>
    <div class="card"><div>AI Sessions / Locks</div><div class="kpi">${snapshot.counts.sessions} / ${snapshot.counts.activeLocks}</div></div>
  </div>
  <h2>Gap Register (GAP01–GAP08)</h2>
  <table><thead><tr><th>ID</th><th>Severity</th><th>Title</th><th>Required Action</th></tr></thead><tbody>${gapRows}</tbody></table>
  <h2>10 Core Blocks Hash Audit</h2>
  <table><thead><tr><th>Block</th><th>Name</th><th>Comparison</th><th>Py Files</th><th>SHA-256</th></tr></thead><tbody>${blockRows}</tbody></table>
  <p style="margin-top:24px;font-size:12px;color:#494E45;">Lưu ý: Báo cáo sinh từ một mô hình dữ liệu thống nhất có provenance. Quyền nghiệm thu cuối cùng thuộc về Ron.</p>
</body>
</html>`;
}

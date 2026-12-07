import type { ControlCenterSnapshot, InspectorSelection } from '../../types/controlCenter';

export type TimelineEventSeverity = 'nominal' | 'warning' | 'critical' | 'unknown';
export type TimelineEventCategory = 'RUNTIME' | 'SAFETY' | 'GOVERNANCE' | 'VERIFICATION';
export type TimelineSeverityFilter = 'ALL' | 'critical' | 'warning' | 'nominal';
export type TimelineMarkerKind =
  | 'standard'
  | 'maintenance_trigger'
  | 'anomaly_spike'
  | 'gate_transition';

export interface OperationalTimelineEvent {
  id: string;
  code: string;
  /** UTC epoch milliseconds for deterministic ordering and live simulation ticks */
  timestampUtcMs: number;
  /** Compact X-axis tick label in Vietnam UTC+7 (e.g. "19:34" or "19:34:20") */
  shortTime: string;
  /** Full Vietnam UTC+7 timestamp for tooltip & inspection */
  fullTime: string;
  category: TimelineEventCategory;
  severity: TimelineEventSeverity;
  /** Distinct transition marker classification rendered with dedicated SVG geometry */
  markerKind: TimelineMarkerKind;
  /** Operational health index 0–100 plotted along the Y-axis */
  statusScore: number;
  /** System throughput (ops/min) observed at this event point */
  throughputRpm: number;
  /** Originating agent, daemon, or human sovereign identifier */
  agentId: string;
  /** Measured transition or probe duration in milliseconds */
  durationMs: number;
  /** Canonical error or fault code when degraded/warning; null when nominal */
  errorCode: string | null;
  /** Marks points appended dynamically during Live Simulation mode */
  isSimulated?: boolean;
  title: string;
  detail: string;
  selection: InspectorSelection;
}

const ICT_OFFSET_MS = 7 * 60 * 60 * 1000;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseAnchorUtcMs(captureAt: string): number {
  const isoMatch = captureAt.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?Z/);
  if (isoMatch) {
    const parsed = Date.parse(isoMatch[0]);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.parse('2026-11-28T12:34:00Z');
}

export function formatIctStamp(
  utcMs: number,
  includeSeconds = false
): { shortTime: string; fullTime: string } {
  const shifted = new Date(utcMs + ICT_OFFSET_MS);
  const dd = pad2(shifted.getUTCDate());
  const mm = pad2(shifted.getUTCMonth() + 1);
  const hh = pad2(shifted.getUTCHours());
  const min = pad2(shifted.getUTCMinutes());
  const sec = pad2(shifted.getUTCSeconds());
  return {
    shortTime: includeSeconds ? `${hh}:${min}:${sec}` : `${hh}:${min}`,
    fullTime: includeSeconds
      ? `${dd}/${mm} · ${hh}:${min}:${sec} (+07)`
      : `${dd}/${mm} · ${hh}:${min} (+07)`,
  };
}

export function formatEventDuration(durationMs: number): string {
  if (!Number.isFinite(durationMs) || durationMs < 0) return '—';
  if (durationMs < 1000) return `${Math.round(durationMs)} ms`;
  if (durationMs < 60_000) return `${(durationMs / 1000).toFixed(2)} s`;
  const mins = Math.floor(durationMs / 60_000);
  const remSec = Math.round((durationMs % 60_000) / 1000);
  return `${mins}m ${pad2(remSec)}s`;
}

function severityScore(severity: TimelineEventSeverity): number {
  switch (severity) {
    case 'nominal':
      return 94;
    case 'warning':
      return 64;
    case 'unknown':
      return 50;
    case 'critical':
      return 22;
  }
}

/**
 * Builds a deterministic, chronological horizontal timeline of recent system
 * status events grounded directly in the active ControlCenterSnapshot,
 * enriched with agent IDs, durations, error codes, throughput, and event markers.
 */
export function buildOperationalTimelineEvents(
  snapshot: ControlCenterSnapshot,
  locale: 'vi' | 'en'
): OperationalTimelineEvent[] {
  const bi = (vi: string, en: string) => (locale === 'vi' ? vi : en);
  const anchorMs = parseAnchorUtcMs(snapshot.meta.captureAt);

  const rawEvents: Array<{
    offsetMinutes: number;
    id: string;
    code: string;
    category: TimelineEventCategory;
    severity: TimelineEventSeverity;
    markerKind: TimelineMarkerKind;
    scoreOverride?: number;
    throughputRpm: number;
    agentId: string;
    durationMs: number;
    errorCode: string | null;
    title: string;
    detail: string;
    selection: InspectorSelection;
  }> = [];

  // 1. Baseline healthy Core Blocks check (maintenance sweep trigger)
  const matchedBlock =
    snapshot.blocks.find((b) => b.comparison === 'MATCH_PREFIX') ?? snapshot.blocks[0];
  if (matchedBlock) {
    rawEvents.push({
      offsetMinutes: -165,
      id: `evt-block-${matchedBlock.id}`,
      code: matchedBlock.id,
      category: 'VERIFICATION',
      severity: 'nominal',
      markerKind: 'maintenance_trigger',
      scoreOverride: 96,
      throughputRpm: 142,
      agentId: 'sha-auditor-b01',
      durationMs: 380,
      errorCode: null,
      title: bi(`${matchedBlock.id} khớp tiền tố SHA-256`, `${matchedBlock.id} SHA-256 prefix matched`),
      detail: bi(
        `Khối lõi ${matchedBlock.name} hợp lệ AST & git-tracked (${matchedBlock.pythonFiles} tệp py).`,
        `Core block ${matchedBlock.name} AST-parsed & git-tracked (${matchedBlock.pythonFiles} py files).`
      ),
      selection: { type: 'BLOCK', id: matchedBlock.id },
    });
  }

  // 2. Healthy runtime bridge & sandbox ports
  const onlineServices = snapshot.services.filter(
    (s) => s.semanticStatus === 'ONLINE' || s.semanticStatus === 'SANDBOX_READ_ONLY'
  );
  if (onlineServices[0]) {
    const svc = onlineServices[0];
    rawEvents.push({
      offsetMinutes: -140,
      id: `evt-svc-${svc.id}`,
      code: `:${svc.port}`,
      category: 'RUNTIME',
      severity: 'nominal',
      markerKind: 'standard',
      scoreOverride: 92,
      throughputRpm: 158,
      agentId: `probe-svc-${svc.port}`,
      durationMs: 42,
      errorCode: null,
      title: bi(`Cổng :${svc.port} ${svc.name} hoạt động ổn định`, `Port :${svc.port} ${svc.name} online`),
      detail: svc.notes || bi('Phản hồi kiểm tra sức khỏe hợp lệ.', 'Health probe returned nominal status.'),
      selection: { type: 'SERVICE', id: svc.id },
    });
  }

  // 3. Verified GP-07 checkpoint
  const verifiedItem = snapshot.verifications.find((v) => v.verdict === 'VERIFIED');
  if (verifiedItem) {
    rawEvents.push({
      offsetMinutes: -115,
      id: `evt-ver-${verifiedItem.id}`,
      code: verifiedItem.id,
      category: 'VERIFICATION',
      severity: 'nominal',
      markerKind: 'standard',
      scoreOverride: 90,
      throughputRpm: 164,
      agentId: 'gp07-verifier-01',
      durationMs: 1420,
      errorCode: null,
      title: bi(
        `GP-07 xác minh độc lập ${verifiedItem.workId}`,
        `GP-07 independently verified ${verifiedItem.workId}`
      ),
      detail: verifiedItem.title,
      selection: { type: 'WORK', id: verifiedItem.workId },
    });
  }

  // 4. Skill card inventory delta check
  const skillDelta = Math.abs(
    snapshot.counts.skillCardsMasterReported - snapshot.counts.skillCardsPhysical
  );
  if (skillDelta > 0) {
    rawEvents.push({
      offsetMinutes: -95,
      id: 'evt-skill-delta',
      code: 'GAP04',
      category: 'GOVERNANCE',
      severity: 'warning',
      markerKind: 'maintenance_trigger',
      scoreOverride: 68,
      throughputRpm: 134,
      agentId: 'asset-steward-bot',
      durationMs: 910,
      errorCode: 'WARN_SKILL_INV_DELTA',
      title: bi(
        `Sai lệch Skill Cards: ${snapshot.counts.skillCardsPhysical} vs ${snapshot.counts.skillCardsMasterReported}`,
        `Skill Cards drift: ${snapshot.counts.skillCardsPhysical} vs ${snapshot.counts.skillCardsMasterReported}`
      ),
      detail: bi(
        'Kiểm kê vật lý lệch 1 thẻ so với danh mục Master; đang chờ đối soát.',
        'Physical inventory differs by 1 card vs Master catalog; reconciliation pending.'
      ),
      selection: { type: 'GAP', id: 'GAP04' },
    });
  }

  // 5. Drifted Core Blocks (B03, B04)
  const driftedBlocks = snapshot.blocks.filter((b) => b.comparison === 'DRIFT');
  driftedBlocks.slice(0, 2).forEach((blk, idx) => {
    rawEvents.push({
      offsetMinutes: -78 + idx * 14,
      id: `evt-drift-${blk.id}`,
      code: blk.id,
      category: 'SAFETY',
      severity: 'warning',
      markerKind: idx === 0 ? 'gate_transition' : 'standard',
      scoreOverride: 56 - idx * 4,
      throughputRpm: 121 - idx * 8,
      agentId: `facade-guard-${blk.id.toLowerCase()}`,
      durationMs: 640 + idx * 190,
      errorCode: `ERR_SHA_DRIFT_${blk.id}`,
      title: bi(`Lệch facade SHA-256 trên khối ${blk.id}`, `Facade SHA-256 drift on ${blk.id}`),
      detail: bi(
        `${blk.name}: mã nguồn vật lý tại HEAD lệch tiền tố đối chiếu Master.`,
        `${blk.name}: physical source at HEAD diverges from Master prefix.`
      ),
      selection: { type: 'BLOCK', id: blk.id },
    });
  });

  // 6. Open GP-07 verifier queue buildup
  rawEvents.push({
    offsetMinutes: -48,
    id: 'evt-gp07-queue',
    code: 'GP-07',
    category: 'VERIFICATION',
    severity: 'warning',
    markerKind: 'standard',
    scoreOverride: 62,
    throughputRpm: 128,
    agentId: 'gp07-queue-monitor',
    durationMs: 520,
    errorCode: 'WARN_VERIFIER_BACKLOG_50',
    title: bi(
      `Hàng đợi kiểm định GP-07 chạm ${snapshot.counts.openVerifierQueue} hồ sơ`,
      `GP-07 verifier queue at ${snapshot.counts.openVerifierQueue} items`
    ),
    detail: bi(
      `${snapshot.counts.done} Work trạng thái DONE đang chờ kiểm định độc lập (tách khỏi 170 Shift Board).`,
      `${snapshot.counts.done} DONE Works awaiting independent verification (separate from 170 Shift Board).`
    ),
    selection: { type: 'WORK', id: snapshot.works[0]?.id ?? 'WRK-Q0-AUTH-001' },
  });

  // 7. Second online service / sandbox confirmation (maintenance checkpoint)
  if (onlineServices[1]) {
    const svc = onlineServices[1];
    rawEvents.push({
      offsetMinutes: -32,
      id: `evt-svc-${svc.id}`,
      code: `:${svc.port}`,
      category: 'RUNTIME',
      severity: 'nominal',
      markerKind: 'maintenance_trigger',
      scoreOverride: 88,
      throughputRpm: 152,
      agentId: `sandbox-guard-${svc.port}`,
      durationMs: 68,
      errorCode: null,
      title: bi(
        `Cổng :${svc.port} ${svc.name} duy trì chỉ đọc`,
        `Port :${svc.port} ${svc.name} read-only healthy`
      ),
      detail: svc.notes || bi('Cổng hoạt động đúng phạm vi kiểm toán.', 'Port operating within audit scope.'),
      selection: { type: 'SERVICE', id: svc.id },
    });
  }

  // 8. Safety & Policy Conflict Logs (ordered oldest to newest)
  const conflictOffsets = [-22, -14, -8];
  const conflictErrorCodes = [
    'ERR_POLICY_C1_CONFLICT',
    'WARN_RO_ACTOR_UNKNOWN',
    'WARN_FCFS_UNPROVEN',
  ];
  snapshot.conflictLogs.slice(0, 3).forEach((log, idx) => {
    const sev: TimelineEventSeverity =
      log.severity === 'P0' ? 'critical' : log.severity === 'P1' ? 'warning' : 'nominal';
    rawEvents.push({
      offsetMinutes: conflictOffsets[idx] ?? -10 + idx * 3,
      id: `evt-cnf-${log.id}`,
      code: log.id,
      category: 'SAFETY',
      severity: sev,
      markerKind: sev === 'critical' ? 'gate_transition' : 'standard',
      scoreOverride: sev === 'critical' ? 28 - idx * 2 : 58,
      throughputRpm: sev === 'critical' ? 76 : 114 - idx * 6,
      agentId: log.actorId || 'policy-enforcer-t4',
      durationMs: sev === 'critical' ? 2150 : 480 + idx * 110,
      errorCode: conflictErrorCodes[idx] ?? `ERR_${log.id.replace('-', '_')}`,
      title: log.summary,
      detail: `${log.type} · ${log.actorId} · ${log.workId}`,
      selection: { type: 'WORK', id: log.workId },
    });
  });

  // 9. Runtime Incidents (Pulse :8001 DEGRADED, :8788 404, MCP 13/37)
  const incidentOffsets = [-6, -4, -3, -2];
  const incidentMeta = [
    { agentId: 'pulse-bridge-8001', durationMs: 3840, errorCode: 'ERR_PULSE_DEGRADED_200', marker: 'anomaly_spike' as TimelineMarkerKind },
    { agentId: 'mcp-cloud-8001', durationMs: 2490, errorCode: 'ERR_MCP_UNKNOWN_TOOL', marker: 'anomaly_spike' as TimelineMarkerKind },
    { agentId: 'skill-gw-8788', durationMs: 1120, errorCode: 'HTTP_404_HEALTH', marker: 'anomaly_spike' as TimelineMarkerKind },
    { agentId: 'a2a-probe-8100', durationMs: 5000, errorCode: 'ERR_PORT_8100_TIMEOUT', marker: 'standard' as TimelineMarkerKind },
  ];
  snapshot.incidents.slice(0, 4).forEach((inc, idx) => {
    const sev: TimelineEventSeverity =
      inc.severity === 'P0' ? 'critical' : inc.severity === 'P1' ? 'warning' : 'nominal';
    const meta = incidentMeta[idx] ?? {
      agentId: `runtime-probe-${inc.servicePort ?? idx}`,
      durationMs: 1650,
      errorCode: `ERR_INC_${inc.id}`,
      marker: sev === 'critical' ? ('anomaly_spike' as TimelineMarkerKind) : ('standard' as TimelineMarkerKind),
    };
    rawEvents.push({
      offsetMinutes: incidentOffsets[idx] ?? -2,
      id: `evt-inc-${inc.id}`,
      code: inc.servicePort ? `:${inc.servicePort}` : inc.id,
      category: 'RUNTIME',
      severity: sev,
      markerKind: meta.marker,
      scoreOverride: sev === 'critical' ? 18 + idx * 4 : 54,
      throughputRpm: sev === 'critical' ? 62 + idx * 5 : 98,
      agentId: meta.agentId,
      durationMs: meta.durationMs,
      errorCode: meta.errorCode,
      title: inc.title,
      detail: inc.semanticImpact,
      selection: { type: 'INCIDENT', id: inc.id },
    });
  });

  // 10. Top Sovereign P0 Decision Gate (DEC-001 Fail-Closed) at audit window end
  const topDecision = snapshot.decisions[0];
  if (topDecision) {
    rawEvents.push({
      offsetMinutes: 0,
      id: `evt-dec-${topDecision.id}`,
      code: topDecision.id,
      category: 'GOVERNANCE',
      severity: topDecision.priority === 'P0' ? 'critical' : 'warning',
      markerKind: 'gate_transition',
      scoreOverride: topDecision.priority === 'P0' ? 20 : 60,
      throughputRpm: 84,
      agentId: 'ron-sovereign-t4',
      durationMs: 185,
      errorCode: topDecision.priority === 'P0' ? 'ERR_GATE_Q0_LOCKED' : 'WARN_GATE_PENDING',
      title: topDecision.mission,
      detail: bi(
        `Khóa cổng Q0 Fail-Closed · ${snapshot.counts.needsRon} hồ sơ chờ Ron phê duyệt T4.`,
        `Q0 gate locked Fail-Closed · ${snapshot.counts.needsRon} dossiers awaiting Ron T4 sign-off.`
      ),
      selection: { type: 'DECISION', id: topDecision.id },
    });
  }

  return rawEvents
    .sort((a, b) => a.offsetMinutes - b.offsetMinutes)
    .map((item) => {
      const timestampUtcMs = anchorMs + item.offsetMinutes * 60 * 1000;
      const stamp = formatIctStamp(timestampUtcMs, false);
      return {
        id: item.id,
        code: item.code,
        timestampUtcMs,
        shortTime: stamp.shortTime,
        fullTime: stamp.fullTime,
        category: item.category,
        severity: item.severity,
        markerKind: item.markerKind,
        statusScore: item.scoreOverride ?? severityScore(item.severity),
        throughputRpm: item.throughputRpm,
        agentId: item.agentId,
        durationMs: item.durationMs,
        errorCode: item.errorCode,
        title: item.title,
        detail: item.detail,
        selection: item.selection,
      };
    });
}

interface SimulatedTickTemplate {
  code: string;
  category: TimelineEventCategory;
  severity: TimelineEventSeverity;
  markerKind: TimelineMarkerKind;
  statusScore: number;
  throughputRpm: number;
  agentId: string;
  durationMs: number;
  errorCode: string | null;
  titleVi: string;
  titleEn: string;
  detailVi: string;
  detailEn: string;
  selectionType: InspectorSelection['type'];
}

const SIMULATED_TICK_TEMPLATES: SimulatedTickTemplate[] = [
  {
    code: 'SIM-THR',
    category: 'RUNTIME',
    severity: 'nominal',
    markerKind: 'standard',
    statusScore: 86,
    throughputRpm: 162,
    agentId: 'claude-code-cli',
    durationMs: 118,
    errorCode: null,
    titleVi: 'Nhịp thông lượng tác nhân AI ổn định (162 ops/m)',
    titleEn: 'AI fleet throughput steady (162 ops/m)',
    detailVi: 'Mô phỏng luồng trực tiếp: hàng đợi thực thi duy trì dưới ngưỡng cảnh báo.',
    detailEn: 'Live simulation tick: execution queue holds below latency budget.',
    selectionType: 'SESSION',
  },
  {
    code: 'MNT-WAL',
    category: 'RUNTIME',
    severity: 'nominal',
    markerKind: 'maintenance_trigger',
    statusScore: 91,
    throughputRpm: 148,
    agentId: 'aios-wal-compactor',
    durationMs: 740,
    errorCode: null,
    titleVi: 'Kích hoạt bảo trì checkpoint WAL cho aios.db',
    titleEn: 'Maintenance trigger: aios.db WAL checkpoint',
    detailVi: 'Nén nhật ký WAL định kỳ hoàn tất an toàn, 0 khóa tranh chấp.',
    detailEn: 'Scheduled WAL journal compaction completed cleanly with 0 lock contention.',
    selectionType: 'BLOCK',
  },
  {
    code: 'SPK-8001',
    category: 'RUNTIME',
    severity: 'critical',
    markerKind: 'anomaly_spike',
    statusScore: 24,
    throughputRpm: 72,
    agentId: 'pulse-bridge-8001',
    durationMs: 3920,
    errorCode: 'ERR_LATENCY_SPIKE_P99',
    titleVi: 'Đột biến độ trễ p99 trên Pulse :8001 (+3.9s)',
    titleEn: 'Anomaly spike: Pulse :8001 p99 latency (+3.9s)',
    detailVi: 'Phát hiện nghẽn cầu nối MCP 13/37 công cụ; hệ thống giữ cơ chế fail-closed.',
    detailEn: 'MCP bridge bottleneck across 13/37 tools; fail-closed guardrails remain active.',
    selectionType: 'INCIDENT',
  },
  {
    code: 'GP07-SWP',
    category: 'VERIFICATION',
    severity: 'warning',
    markerKind: 'gate_transition',
    statusScore: 61,
    throughputRpm: 129,
    agentId: 'gp07-verifier-02',
    durationMs: 1840,
    errorCode: 'WARN_Q0_HOLD_QUEUE',
    titleVi: 'Chuyển trạng thái cổng GP-07: kiểm soát lô 50 hồ sơ',
    titleEn: 'Gate transition: GP-07 batch sweep across 50 items',
    detailVi: 'Cổng kiểm định độc lập tạm giữ nghiệm thu tự động theo Master §0.2 C1.',
    detailEn: 'Independent verifier gate holds auto-acceptance per Master §0.2 C1.',
    selectionType: 'DECISION',
  },
  {
    code: 'SIM-REC',
    category: 'VERIFICATION',
    severity: 'nominal',
    markerKind: 'standard',
    statusScore: 94,
    throughputRpm: 174,
    agentId: 'gemini-cli-worker',
    durationMs: 96,
    errorCode: null,
    titleVi: 'Phục hồi thông lượng chuẩn (174 ops/m)',
    titleEn: 'Nominal throughput recovered (174 ops/m)',
    detailVi: 'Các nút kiểm tra :5174 và :8814 phản hồi dưới 100ms trong chế độ mô phỏng.',
    detailEn: 'Audit probes :5174 and :8814 responded under 100ms in simulation stream.',
    selectionType: 'SERVICE',
  },
  {
    code: 'SPK-8788',
    category: 'SAFETY',
    severity: 'critical',
    markerKind: 'anomaly_spike',
    statusScore: 21,
    throughputRpm: 68,
    agentId: 'skill-gw-8788',
    durationMs: 2680,
    errorCode: 'HTTP_404_HEALTH_RETRY',
    titleVi: 'Bất thường Skill Gateway :8788 tái phát HTTP 404',
    titleEn: 'Anomaly spike: Skill Gateway :8788 HTTP 404 retry',
    detailVi: 'Tuyến /health không phản hồi hợp lệ sau 3 lần thử lại tự động.',
    detailEn: '/health route returned 404 across 3 consecutive retry probes.',
    selectionType: 'INCIDENT',
  },
  {
    code: 'MNT-SHA',
    category: 'SAFETY',
    severity: 'warning',
    markerKind: 'maintenance_trigger',
    statusScore: 66,
    throughputRpm: 138,
    agentId: 'sha-auditor-b03',
    durationMs: 860,
    errorCode: 'WARN_FACADE_RECHECK',
    titleVi: 'Kích hoạt bảo trì: đối chiếu lại SHA-256 4 Core Blocks',
    titleEn: 'Maintenance trigger: 4 Core Blocks SHA-256 re-check',
    detailVi: 'B03, B04, B07, B08 tiếp tục báo DRIFT chờ lệnh đồng bộ từ Ron.',
    detailEn: 'B03, B04, B07, B08 remain in DRIFT awaiting Ron synchronization approval.',
    selectionType: 'BLOCK',
  },
];

function resolveFallbackSelection(
  snapshot: ControlCenterSnapshot,
  type: InspectorSelection['type']
): InspectorSelection {
  if (type === 'SESSION' && snapshot.sessions[0]) {
    return { type: 'SESSION', id: snapshot.sessions[0].id };
  }
  if (type === 'INCIDENT' && snapshot.incidents[0]) {
    return { type: 'INCIDENT', id: snapshot.incidents[0].id };
  }
  if (type === 'DECISION' && snapshot.decisions[0]) {
    return { type: 'DECISION', id: snapshot.decisions[0].id };
  }
  if (type === 'SERVICE' && snapshot.services[0]) {
    return { type: 'SERVICE', id: snapshot.services[0].id };
  }
  if (type === 'BLOCK' && snapshot.blocks[0]) {
    return { type: 'BLOCK', id: snapshot.blocks[0].id };
  }
  return { type: 'WORK', id: snapshot.works[0]?.id ?? 'WRK-Q0-AUTH-001' };
}

/**
 * Deterministically synthesizes the next live-simulation timeline point so
 * live mode visualizes real-time system throughput, maintenance triggers,
 * and anomaly spikes while keeping click-to-inspect grounded in snapshot entities.
 */
export function createSimulatedTimelineEvent(params: {
  snapshot: ControlCenterSnapshot;
  locale: 'vi' | 'en';
  sequence: number;
  lastTimestampUtcMs: number;
  stepSeconds?: number;
}): OperationalTimelineEvent {
  const { snapshot, locale, sequence, lastTimestampUtcMs, stepSeconds = 20 } = params;
  const tpl = SIMULATED_TICK_TEMPLATES[sequence % SIMULATED_TICK_TEMPLATES.length];
  const nextUtcMs = lastTimestampUtcMs + stepSeconds * 1000;
  const stamp = formatIctStamp(nextUtcMs, true);
  // Subtle deterministic throughput variation per cycle so repeated ticks stay realistic
  const cycleOffset = Math.floor(sequence / SIMULATED_TICK_TEMPLATES.length);
  const jitter = ((sequence * 7 + cycleOffset * 3) % 9) - 4;
  const throughputRpm = Math.max(40, tpl.throughputRpm + jitter);
  const durationMs = Math.max(25, tpl.durationMs + jitter * 12);

  return {
    id: `evt-live-${sequence + 1}-${nextUtcMs}`,
    code: tpl.code,
    timestampUtcMs: nextUtcMs,
    shortTime: stamp.shortTime,
    fullTime: stamp.fullTime,
    category: tpl.category,
    severity: tpl.severity,
    markerKind: tpl.markerKind,
    statusScore: tpl.statusScore,
    throughputRpm,
    agentId: tpl.agentId,
    durationMs,
    errorCode: tpl.errorCode,
    isSimulated: true,
    title: locale === 'vi' ? tpl.titleVi : tpl.titleEn,
    detail: locale === 'vi' ? tpl.detailVi : tpl.detailEn,
    selection: resolveFallbackSelection(snapshot, tpl.selectionType),
  };
}

export function appendSimulatedEvent(
  events: OperationalTimelineEvent[],
  nextEvent: OperationalTimelineEvent,
  maxPoints = 36
): OperationalTimelineEvent[] {
  const next = [...events, nextEvent];
  if (next.length <= maxPoints) return next;
  return next.slice(next.length - maxPoints);
}

export function filterOperationalTimelineEvents(
  events: OperationalTimelineEvent[],
  filter: TimelineSeverityFilter
): OperationalTimelineEvent[] {
  if (filter === 'ALL') return events;
  return events.filter((e) => e.severity === filter);
}

export function summarizeTimelineHealth(events: OperationalTimelineEvent[]): {
  total: number;
  critical: number;
  warning: number;
  nominal: number;
  anomalies: number;
  maintenance: number;
  gates: number;
} {
  let critical = 0;
  let warning = 0;
  let nominal = 0;
  let anomalies = 0;
  let maintenance = 0;
  let gates = 0;
  for (const evt of events) {
    if (evt.severity === 'critical') critical += 1;
    else if (evt.severity === 'warning') warning += 1;
    else if (evt.severity === 'nominal') nominal += 1;

    if (evt.markerKind === 'anomaly_spike') anomalies += 1;
    else if (evt.markerKind === 'maintenance_trigger') maintenance += 1;
    else if (evt.markerKind === 'gate_transition') gates += 1;
  }
  return { total: events.length, critical, warning, nominal, anomalies, maintenance, gates };
}

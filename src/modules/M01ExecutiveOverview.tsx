import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Download, Layers, Scale, ShieldAlert, Wrench } from 'lucide-react';
import {
  computeWorkStateMatrix,
  formatAuditWindowVN,
  formatBytes,
  formatNullableMetric,
  formatVietnamTime,
  shortHash,
} from '../data/adapter';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  EditorialDonutCard,
  EditorialHorizontalBarsCard,
  EvidenceLedgerCard,
  OneNextActionStrip,
  ReportMasthead,
  SpotlightCard,
  VerdictHero,
} from '../components/editorial/EditorialKit';
import { buildModuleSparkline24h } from '../components/editorial/sparkline';
import { buildOperationalTimelineEvents } from '../components/editorial/operationalTimeline';
import type { RuntimeLogEntry } from '../components/editorial/runtimeLogs';
import {
  formatVietnamTimeSeconds,
  runSystemDiagnosticScan,
  type DiagnosticScanReport,
} from '../components/editorial/systemHealthPulse';
import {
  RECENT_LOGS_LIMIT,
  buildTelemetryCsvFilename,
  formatTelemetrySnapshotCsv,
  resolveLogInspectorSelection,
  selectRecentSystemLogs,
} from '../components/editorial/telemetryExport';
import { useOperationalTimelineLive } from '../hooks/useOperationalTimelineLive';
import { useSystemHealthPulse } from '../hooks/useSystemHealthPulse';
import { SystemHealthPulse } from '../components/m01/SystemHealthPulse';
import { RecentSystemLogs } from '../components/m01/RecentSystemLogs';
import { M01QuickActionFab } from '../components/m01/M01QuickActionFab';
import { MiniSparkline, OperationalTimelineChart } from '../components/ui/Charts';
import { StatusIndicator } from '../components/ui/Primitives';

export const M01ExecutiveOverview: React.FC = () => {
  const { locale, t, bi } = useI18n();
  const { snapshot, navigate, selectEntity } = useControlCenter();
  const { counts, meta, blocks, decisions, sessions, gaps } = snapshot;

  const [ledgerTab, setLedgerTab] = useState<'DECISIONS' | 'BLOCKS' | 'SESSIONS'>('DECISIONS');
  const [searchText, setSearchText] = useState('');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceSince, setMaintenanceSince] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanReport, setScanReport] = useState<DiagnosticScanReport | null>(null);
  const [liveLogEvents, setLiveLogEvents] = useState<RuntimeLogEntry[]>([]);
  const [exportedCsv, setExportedCsv] = useState(false);
  const scanTimerRef = useRef<number | null>(null);
  const exportTimerRef = useRef<number | null>(null);

  const isDemo = meta.dataMode === 'DEMO';
  const workMatrix = computeWorkStateMatrix(counts);
  const p0Gaps = gaps.filter((g) => g.severity === 'P0');
  const driftBlocks = blocks.filter((b) => b.comparison === 'DRIFT');
  const workTrend24h = useMemo(
    () => buildModuleSparkline24h('work_throughput', counts.totalWorks, meta.captureAt),
    [counts.totalWorks, meta.captureAt]
  );

  const healthPulse = useSystemHealthPulse({
    snapshot,
    maintenanceMode,
    intervalMs: 1500,
    initialLive: true,
  });

  const recentSystemLogs = useMemo(
    () => selectRecentSystemLogs(snapshot, liveLogEvents, RECENT_LOGS_LIMIT),
    [snapshot, liveLogEvents]
  );

  useEffect(() => {
    return () => {
      if (scanTimerRef.current !== null) {
        window.clearTimeout(scanTimerRef.current);
      }
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current);
      }
    };
  }, []);

  const appendLiveLog = useCallback((entry: RuntimeLogEntry) => {
    setLiveLogEvents((prev) => [entry, ...prev].slice(0, 12));
  }, []);

  const handleToggleMaintenanceMode = useCallback(() => {
    setMaintenanceMode((prev) => {
      const next = !prev;
      const nowMs = Date.now();
      setMaintenanceSince(next ? `${formatVietnamTimeSeconds(nowMs)} (+07)` : null);
      appendLiveLog({
        id: `LOG-MAINT-${nowMs}`,
        timestamp: new Date(nowMs).toISOString(),
        level: next ? 'WARN' : 'INFO',
        service: 'M01_CONTROL_PLANE',
        port: null,
        code: next ? 'MAINT_MODE_ON' : 'MAINT_MODE_OFF',
        message: next
          ? bi(
              'Bật chế độ bảo trì hệ thống — tải đo lường chuyển về mức chờ an toàn.',
              'Maintenance mode enabled — telemetry load throttled to standby profile.'
            )
          : bi(
              'Tắt chế độ bảo trì hệ thống — khôi phục luồng vận hành tiêu chuẩn.',
              'Maintenance mode disabled — normal operational telemetry restored.'
            ),
        sourceRef: 'm01:maintenance',
      });
      return next;
    });
  }, [appendLiveLog, bi]);

  const handleRunDiagnosticScan = useCallback(() => {
    if (isScanning) return;
    setIsScanning(true);
    healthPulse.triggerScanPulse();
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
    }
    scanTimerRef.current = window.setTimeout(() => {
      const nowMs = Date.now();
      const report = runSystemDiagnosticScan(
        snapshot,
        healthPulse.telemetry,
        maintenanceMode,
        locale,
        nowMs
      );
      setScanReport(report);
      setIsScanning(false);
      scanTimerRef.current = null;
      appendLiveLog({
        id: `LOG-DIAG-${nowMs}`,
        timestamp: new Date(nowMs).toISOString(),
        level:
          report.overallStatus === 'fail'
            ? 'ERROR'
            : report.overallStatus === 'warn'
              ? 'WARN'
              : 'INFO',
        service: 'M01_DIAGNOSTIC',
        port: null,
        code: report.scanId,
        message: bi(
          `Quét chẩn đoán hoàn tất (${report.durationMs}ms): ${report.passCount} đạt · ${report.warnCount} cảnh báo · ${report.failCount} lỗi.`,
          `Diagnostic scan completed (${report.durationMs}ms): ${report.passCount} pass · ${report.warnCount} warn · ${report.failCount} fail.`
        ),
        sourceRef: 'm01:diagnostic',
      });
    }, 520);
  }, [appendLiveLog, bi, healthPulse, isScanning, locale, maintenanceMode, snapshot]);

  const handleExportTelemetryCsv = useCallback(() => {
    const nowMs = Date.now();
    const exportedAtIso = new Date(nowMs).toISOString();
    const csvContent = formatTelemetrySnapshotCsv(
      snapshot,
      healthPulse.telemetry,
      recentSystemLogs,
      exportedAtIso
    );
    const filename = buildTelemetryCsvFilename(snapshot, nowMs);

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    setExportedCsv(true);
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
    }
    exportTimerRef.current = window.setTimeout(() => {
      setExportedCsv(false);
      exportTimerRef.current = null;
    }, 2000);

    appendLiveLog({
      id: `LOG-EXP-${nowMs}`,
      timestamp: exportedAtIso,
      level: 'INFO',
      service: 'M01_TELEMETRY_EXPORT',
      port: null,
      code: 'CSV_EXPORT_OK',
      message: bi(
        `Đã xuất tệp dữ liệu đo lường CSV (${filename}).`,
        `Exported telemetry snapshot CSV (${filename}).`
      ),
      sourceRef: 'm01:export',
    });
  }, [appendLiveLog, bi, healthPulse.telemetry, recentSystemLogs, snapshot]);

  const handleSelectRecentLog = useCallback(
    (entry: RuntimeLogEntry) => {
      const target = resolveLogInspectorSelection(entry, snapshot);
      if (target) {
        selectEntity(target, true);
      } else {
        navigate('M06_RUNTIME_OPS');
      }
    },
    [navigate, selectEntity, snapshot]
  );

  const baseTimelineEvents = useMemo(
    () => buildOperationalTimelineEvents(snapshot, locale),
    [snapshot, locale]
  );

  const liveTimeline = useOperationalTimelineLive({
    baseEvents: baseTimelineEvents,
    snapshot,
    locale,
    simulationAllowed: isDemo,
    intervalMs: 2000,
    maxPoints: 36,
  });

  const summaryText = `RON-SHO Control Center (${formatVietnamTime(meta.captureAt)}) · Works: ${counts.totalWorks} (${counts.accepted} ACCEPTED, ${counts.done} DONE, ${counts.verified} VERIFIED, ${counts.holdPending} HOLD) · Needs Ron: ${counts.needsRon} · Verifier Queue: ${counts.openVerifierQueue} · Pulse :8001: DEGRADED · P0 Gaps: ${p0Gaps.length}`;

  const workDonutSlices = [
    { label: 'ACCEPTED', value: counts.accepted, color: 'var(--data-emerald)' },
    { label: bi('DONE (Chờ GP-07)', 'DONE (Awaiting GP-07)'), value: counts.done, color: 'var(--data-cyan)' },
    { label: bi('HOLD / Tạm giữ', 'HOLD / Pending'), value: counts.holdPending, color: 'var(--accent-primary)' },
    { label: 'VERIFIED (GP-07)', value: counts.verified, color: 'var(--data-volt)' },
  ];

  const sessionBars = sessions.map((s) => ({
    id: s.id,
    label: s.aiHome,
    sublabel: s.platform,
    value: s.contextPercent,
    maxValue: 100,
    unit: '%',
    onClick: () => selectEntity({ type: 'SESSION', id: s.id }, true),
  }));

  const filteredDecisions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return decisions;
    return decisions.filter((d) => `${d.id} ${d.workId} ${d.mission} ${d.problem}`.toLowerCase().includes(q));
  }, [decisions, searchText]);

  const filteredBlocks = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return blocks;
    return blocks.filter((b) => `${b.id} ${b.name} ${b.layer} ${b.comparison}`.toLowerCase().includes(q));
  }, [blocks, searchText]);

  const filteredSessions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => `${s.id} ${s.aiHome} ${s.platform} ${s.workId ?? ''}`.toLowerCase().includes(q));
  }, [sessions, searchText]);

  return (
    <div className="space-y-5 pb-16 md:pb-14">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        title={t('mod.M01_EXECUTIVE.title')}
        scope={bi(
          'Bàn điều hành nền tảng RON AIOS, kiểm chứng độc lập kết quả dưới chủ quyền con người.',
          'Unified RON AIOS control plane turning demand into independently verified outcomes under human sovereignty.'
        )}
        summaryText={summaryText}
        extraActions={
          <button
            type="button"
            onClick={handleExportTelemetryCsv}
            data-testid="m01-export-data-btn"
            className="inline-flex items-center gap-1.5 h-9 px-3 text-[13px] font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-[background-color,border-color,color] duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {exportedCsv ? (
              <Check className="w-3.5 h-3.5 text-[var(--data-emerald)] shrink-0" />
            ) : (
              <Download className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            )}
            <span>
              {exportedCsv
                ? bi('Đã xuất CSV', 'Exported CSV')
                : bi('Xuất dữ liệu', 'Export Data')}
            </span>
          </button>
        }
        primaryCta={{
          label: bi(`Xử lý ${p0Gaps.length} lỗ hổng P0`, `Resolve ${p0Gaps.length} P0 Gaps`),
          onClick: () => navigate('M02_DECISIONS'),
        }}
      />

      {/* ACTIVE MAINTENANCE MODE STATUS STRIP (SHOWN ONLY WHEN ENABLED VIA M01 FAB) */}
      {maintenanceMode && (
        <div
          role="status"
          data-testid="m01-maintenance-banner"
          className="px-4 py-2.5 border border-[var(--status-warn)] bg-[var(--status-warn-bg)] flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Wrench className="w-4 h-4 text-[var(--status-warn)] shrink-0" />
            <div className="min-w-0">
              <span className="text-[11.5px] font-mono-tech font-bold uppercase tracking-[0.11em] text-[var(--status-warn)]">
                {bi('Chế độ Bảo trì Hệ thống Đang Bật', 'System Maintenance Mode Active')}
              </span>
              <span className="ml-2 text-[12px] text-[var(--text-secondary)]">
                {bi(
                  `Tải tính toán đã hạ về mức chờ an toàn${maintenanceSince ? ` từ ${maintenanceSince}` : ''}.`,
                  `Telemetry load throttled to standby window${maintenanceSince ? ` since ${maintenanceSince}` : ''}.`
                )}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleMaintenanceMode}
            data-testid="m01-maintenance-exit"
            className="px-2.5 py-1 text-[11px] font-mono-tech font-semibold uppercase tracking-[0.08em] border border-[var(--status-warn)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {bi('Tắt bảo trì', 'Exit Maintenance')}
          </button>
        </div>
      )}

      {/* LAYER 2 · EXECUTIVE VERDICT HERO + 3-TILE SWISS BENTO KPIs (95/5 DISCIPLINE) */}
      <VerdictHero
        watermark="E4"
        verdictTitle={bi(
          `Hệ thống đang Fail-Closed: ${p0Gaps.length} lỗ hổng P0 và Pulse :8001 DEGRADED cần khóa cổng Q0 trước E2E.`,
          `System operating Fail-Closed: ${p0Gaps.length} P0 gaps and Pulse :8001 DEGRADED block Q0 before E2E.`
        )}
        verdictBody={bi(
          `Shift Board ghi nhận ${counts.totalWorks} Work (tách riêng ${counts.openVerifierQueue} hàng đợi GP-07), ${driftBlocks.length} Core Blocks lệch facade SHA và ${counts.needsRon} hồ sơ chờ Ron phê duyệt T4.`,
          `Shift Board tracks ${counts.totalWorks} Works (excluding ${counts.openVerifierQueue} open GP-07 queue items), ${driftBlocks.length} drifted Core Block facades, and ${counts.needsRon} dossiers awaiting Ron T4 approval.`
        )}
        metaItems={[
          { label: bi('Nút mạng', 'Host'), value: meta.host, mono: true },
          { label: 'Git HEAD', value: shortHash(meta.gitHead, 10), copyable: meta.gitHead, mono: true },
          { label: bi('Độ phủ E2E', 'E2E Coverage'), value: meta.globalE2ECoverage, mono: true },
          { label: bi('Cửa sổ kiểm toán', 'Audit Window'), value: formatAuditWindowVN(meta.auditWindowUtc) },
        ]}
        primaryTile={{
          kicker: bi('Tổng Work (Shift Board)', 'Total Works (Shift Board)'),
          value: counts.totalWorks,
          tone: 'neutral',
          chart: (
            <MiniSparkline
              data={workTrend24h}
              label={bi('Work 24h', '24h works')}
              isFixture={isDemo}
              metricLabel={bi('Tổng Work', 'Works')}
              valueUnit="Works"
              tone="neutral"
              ariaLabel={bi(
                `Biểu đồ xu hướng 24 giờ gần nhất cho Tổng Work, hiện đạt ${counts.totalWorks}`,
                `Last 24 hours performance trend sparkline for Total Works, currently ${counts.totalWorks}`
              )}
            />
          ),
          subtext: `${counts.accepted} ACCEPTED · ${counts.done} DONE · ${counts.verified} VERIFIED · ${counts.holdPending} HOLD (${bi('tách 50 queue', 'excl. 50 queue')})`,
          onClick: () => navigate('M03_WORK'),
        }}
        secondaryTile={{
          kicker: bi('Chờ Ron duyệt (T4)', 'Needs Ron (T4 Gate)'),
          value: counts.needsRon,
          tone: 'accent',
          subtext: bi(
            `${counts.needsRon} hồ sơ chờ Ron phê duyệt cấp T4`,
            `${counts.needsRon} dossiers awaiting Ron T4 sign-off`
          ),
          onClick: () => navigate('M02_DECISIONS'),
        }}
        tertiaryTile={{
          kicker: isDemo
            ? bi('Pulse :8001 · P0 [Mẫu]', 'Pulse :8001 · P0 [Fixture]')
            : bi('Pulse :8001 · P0', 'Pulse :8001 · P0'),
          value: 'DEGRADED',
          tone: 'alert',
          subtext: bi(
            `${p0Gaps.length} lỗ hổng P0 Fail-Closed · Hàng đợi GP-07: ${counts.openVerifierQueue}`,
            `${p0Gaps.length} P0 Fail-Closed gaps · GP-07 queue: ${counts.openVerifierQueue}`
          ),
          onClick: () => navigate('M06_RUNTIME_OPS'),
        }}
      />

      {/* LAYER 2.25 · SYSTEM HEALTH PULSE (REAL-TIME CPU, MEMORY & NETWORK SPARKLINES) */}
      <SystemHealthPulse
        telemetry={healthPulse.telemetry}
        isLive={healthPulse.isLive}
        onToggleLive={healthPulse.toggleLive}
        isScanning={isScanning}
        isDemo={isDemo}
      />

      {/* LAYER 2.35 · COMPACT RECENT SYSTEM LOGS (LAST 5 OPERATIONAL EVENTS) */}
      <RecentSystemLogs
        entries={recentSystemLogs}
        isDemo={isDemo}
        onSelectLog={handleSelectRecentLog}
        onOpenRuntimeLogs={() => navigate('M06_RUNTIME_OPS')}
      />

      {/* LAYER 2.5 · SYSTEM OPERATIONAL TIMELINE (SCROLLING HORIZONTAL RECHARTS EVENT CHART) */}
      <OperationalTimelineChart
        title={bi('Dòng thời gian Vận hành Hệ thống', 'System Operational Timeline')}
        subtitle={
          liveTimeline.isLive
            ? bi(
                `Chế độ Mô phỏng trực tiếp: đang ghi nhận ${liveTimeline.events.length} điểm sự kiện & thông lượng thực thi (${liveTimeline.latestThroughputRpm} ops/m).`,
                `Live simulation active: streaming ${liveTimeline.events.length} status transitions & real-time throughput (${liveTimeline.latestThroughputRpm} ops/m).`
              )
            : isDemo
              ? bi(
                  `Chuỗi ${liveTimeline.events.length} sự kiện trạng thái gần nhất trong bản chụp kiểm định (${formatAuditWindowVN(meta.auditWindowUtc)}).`,
                  `Chronological sequence of ${liveTimeline.events.length} recent system status events from the audit snapshot (${formatAuditWindowVN(meta.auditWindowUtc)}).`
                )
              : bi(
                  `Chuỗi ${liveTimeline.events.length} sự kiện trạng thái hệ thống gần nhất theo giờ Việt Nam (+07).`,
                  `Chronological sequence of ${liveTimeline.events.length} recent system status events in Vietnam time (+07).`
                )
        }
        events={liveTimeline.events}
        isFixture={isDemo}
        locale={locale}
        isLive={liveTimeline.isLive}
        canSimulateLive={liveTimeline.canSimulateLive}
        appendedCount={liveTimeline.appendedCount}
        latestThroughputRpm={liveTimeline.latestThroughputRpm}
        onToggleLive={liveTimeline.toggleLive}
        onResetLive={liveTimeline.resetLive}
        onSelectEvent={(evt) => selectEntity(evt.selection, true)}
      />

      {/* LAYER 3 · VISUAL STORY (2-COLUMN ANALYTICAL ROW ABOVE THE FOLD) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('Phân bổ 170 Work theo trạng thái nguồn', '170 Works canonical state distribution')}
          subtitle={bi(
            `Đối soát Shift Board: ${workMatrix.accountedSum}/${workMatrix.totalWorks} · DONE ≠ VERIFIED ≠ ACCEPTED.`,
            `Shift Board reconciliation: ${workMatrix.accountedSum}/${workMatrix.totalWorks} · DONE ≠ VERIFIED ≠ ACCEPTED.`
          )}
          centerValue={counts.totalWorks}
          centerLabel="Works"
          slices={workDonutSlices}
        />

        <EditorialHorizontalBarsCard
          title={bi(`Ngưỡng ngữ cảnh đội tàu AI (${sessions.length}/${sessions.length} phiên)`, `AI fleet context utilization (${sessions.length}/${sessions.length} sessions)`)}
          subtitle={
            isDemo
              ? bi(
                  '[Mẫu / Fixture] Dữ liệu ngữ cảnh mẫu · Chưa nối :8001 (giữ nguyên UNKNOWN khi nguồn trống).',
                  '[Demo / Fixture] Sample context telemetry · :8001 disconnected (null stays UNKNOWN).'
                )
              : bi(
                  'Tín hiệu ngữ cảnh từ :8001/health/dashboard · Giữ nguyên UNKNOWN khi nguồn trống.',
                  'Observed context telemetry from :8001/health/dashboard · Null fields remain UNKNOWN.'
                )
          }
          items={sessionBars}
          warningThresholdPct={80}
          warningLabel={bi('Cảnh báo > 80%', 'Alert > 80%')}
        />
      </section>

      {/* STATIC AUDIT INVENTORY STRIP */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 min-w-0">
        <SpotlightCard onClick={() => navigate('M08_ARCHITECTURE')} className="p-4 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--text-muted)]">
            {bi('Core Blocks (Kiểm toán)', 'Core Blocks (Audit)')}
          </div>
          <div className="font-display text-[26px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
            {counts.coreBlocks}
          </div>
          <div className="text-[13px] text-[var(--text-secondary)] tabular-nums">
            {counts.pythonFilesInBlocks} tệp py · {driftBlocks.length} DRIFT
          </div>
        </SpotlightCard>

        <SpotlightCard onClick={() => navigate('M09_ASSETS')} className="p-4 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--text-muted)]">
            {bi('Skill Cards vật lý', 'Physical Skill Cards')}
          </div>
          <div className="font-display text-[26px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
            {counts.skillCardsPhysical}
          </div>
          <div className="text-[13px] text-[var(--text-secondary)] tabular-nums">
            {bi(`So với ${counts.skillCardsMasterReported} bản Master`, `vs ${counts.skillCardsMasterReported} in Master`)}
          </div>
        </SpotlightCard>

        <SpotlightCard onClick={() => navigate('M05_SAFETY_LOCKS')} className="p-4 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--text-muted)]">
            {bi('Khóa file đang giữ (FCFS)', 'Active file locks (FCFS)')}
          </div>
          <div className="font-display text-[26px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
            {counts.activeLocks}
          </div>
          <div className="text-[13px] text-[var(--text-secondary)]">
            {bi('0 khóa ≠ FCFS đã chứng minh', '0 locks ≠ FCFS proven')}
          </div>
        </SpotlightCard>

        <SpotlightCard onClick={() => navigate('M08_ARCHITECTURE')} className="p-4 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--text-muted)]">
            {bi('Cơ sở dữ liệu aios.db (WAL)', 'aios.db storage (WAL)')}
          </div>
          <div className="font-display text-[26px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
            {formatBytes(counts.dbBytes)}
          </div>
          <div className="text-[13px] text-[var(--text-secondary)] tabular-nums">
            {counts.logicalTablesContract} {bi('bảng', 'tables')} · {counts.zoneContracts} {bi('phân vùng', 'zones')}
          </div>
        </SpotlightCard>
      </section>

      {/* LAYER 4 · EVIDENCE LEDGER */}
      <EvidenceLedgerCard
        title={bi('Sổ cái bằng chứng điều hành', 'Operational evidence ledger')}
        subtitle={bi(
          'Nhấn bất kỳ bản ghi nào để mở Thanh soi đối chiếu Kỳ vọng và Thực tế cùng bằng chứng gốc.',
          'Select any row or card to open Contextual Inspector with Expected vs Actual provenance.'
        )}
        filters={[
          { id: 'DECISIONS', label: `${bi('Quyết định Ron', 'Ron Decisions')} (${decisions.length})` },
          { id: 'BLOCKS', label: `${bi('10 Core Blocks', '10 Core Blocks')} (${blocks.length})` },
          { id: 'SESSIONS', label: `${bi('Phiên AI', 'AI Sessions')} (${sessions.length})` },
        ]}
        activeFilter={ledgerTab}
        onFilterChange={(id) => setLedgerTab(id as 'DECISIONS' | 'BLOCKS' | 'SESSIONS')}
        searchValue={searchText}
        onSearchChange={setSearchText}
        rightControls={
          <button
            type="button"
            onClick={() =>
              navigate(
                ledgerTab === 'DECISIONS'
                  ? 'M02_DECISIONS'
                  : ledgerTab === 'BLOCKS'
                    ? 'M08_ARCHITECTURE'
                    : 'M04_AI_FLEET'
              )
            }
            className="text-[13px] font-semibold text-[var(--accent-kicker)] hover:underline cursor-pointer"
          >
            {bi('Mở toàn bộ phân khu →', 'Open full module →')}
          </button>
        }
      >
        {/* DECISIONS TAB */}
        {ledgerTab === 'DECISIONS' && (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12.5px] font-semibold text-[var(--text-muted)]">
                    <th className="py-3 px-4">ID / Work</th>
                    <th className="py-3 px-4">{bi('Hồ sơ quyết định', 'Decision mission')}</th>
                    <th className="py-3 px-4">{bi('Ưu tiên', 'Priority')}</th>
                    <th className="py-3 px-4">{bi('Thẩm quyền', 'Authority')}</th>
                    <th className="py-3 px-4 text-right">{bi('Phương án', 'Options')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredDecisions.map((dec) => (
                    <tr
                      key={dec.id}
                      onClick={() => selectEntity({ type: 'DECISION', id: dec.id }, true)}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap font-mono-tech text-[12.5px]">
                        <div className="font-bold text-[var(--text-primary)]">{dec.id}</div>
                        <div className="text-[12px] text-[var(--text-muted)]">{dec.workId}</div>
                      </td>
                      <td className="py-3 px-4 max-w-lg">
                        <div className="font-semibold text-[var(--text-primary)]">{dec.mission}</div>
                        <div className="text-[12.5px] text-[var(--text-secondary)] line-clamp-1 mt-0.5">{dec.problem}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusIndicator
                          label={dec.priority}
                          level={dec.priority === 'P0' ? 'critical' : 'warning'}
                        />
                      </td>
                      <td className="py-3 px-4 text-[12.5px] text-[var(--text-secondary)] whitespace-nowrap">
                        {dec.authorityRequired}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium text-[var(--text-primary)]">
                        {dec.options.length}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-[var(--border-hairline)]">
              {filteredDecisions.map((dec) => (
                <button
                  key={`m-dec-${dec.id}`}
                  type="button"
                  onClick={() => selectEntity({ type: 'DECISION', id: dec.id }, true)}
                  className="w-full p-4 text-left active:bg-[var(--bg-hover)] space-y-2 min-h-[72px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[12.5px] font-bold text-[var(--accent-kicker)]">
                      {dec.id} · {dec.workId}
                    </span>
                    <StatusIndicator
                      label={dec.priority}
                      level={dec.priority === 'P0' ? 'critical' : 'warning'}
                    />
                  </div>
                  <div className="text-[14.5px] font-bold text-[var(--text-primary)] leading-snug">
                    {dec.mission}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[12.5px] text-[var(--text-muted)]">
                    <span className="truncate">{dec.authorityRequired}</span>
                    <ChevronRight className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" />
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {/* CORE BLOCKS TAB */}
        {ledgerTab === 'BLOCKS' && (
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {filteredBlocks.map((block) => {
              const level =
                block.comparison === 'MATCH_PREFIX'
                  ? 'nominal'
                  : block.comparison === 'DRIFT'
                    ? 'critical'
                    : 'warning';
              return (
                <SpotlightCard
                  key={block.id}
                  onClick={() => selectEntity({ type: 'BLOCK', id: block.id }, true)}
                  className="p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-display text-[19px] font-bold text-[var(--text-primary)]">
                      {block.id}
                    </span>
                    <StatusIndicator
                      label={
                        block.comparison === 'MATCH_PREFIX'
                          ? 'MATCH'
                          : block.comparison === 'DRIFT'
                            ? 'DRIFT'
                            : 'NO PREFIX'
                      }
                      level={level}
                    />
                  </div>
                  <div>
                    <div className="text-[13.5px] font-semibold text-[var(--text-primary)] leading-snug">
                      {block.name}
                    </div>
                    <div className="text-[12.5px] text-[var(--text-muted)] mt-1 tabular-nums">
                      {block.layer} · {block.pythonFiles} py · {block.methods.length} {bi('hàm', 'methods')}
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-secondary)] truncate">
                    SHA {shortHash(block.sha256, 10)}
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        )}

        {/* AI SESSIONS TAB */}
        {ledgerTab === 'SESSIONS' && (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12.5px] font-semibold text-[var(--text-muted)]">
                    <th className="py-3 px-4">{bi('Phiên AI', 'AI Home')}</th>
                    <th className="py-3 px-4">{bi('Bề mặt', 'Surface')}</th>
                    <th className="py-3 px-4">Work ID</th>
                    <th className="py-3 px-4 text-right">{bi('Ngữ cảnh %', 'Context %')}</th>
                    <th className="py-3 px-4 text-right">{bi('Trạng thái', 'Status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredSessions.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => selectEntity({ type: 'SESSION', id: s.id }, true)}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        {s.aiHome}
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-[12.5px] text-[var(--text-secondary)]">
                        {s.platform}
                      </td>
                      <td className="py-3 px-4 font-mono-tech text-[12.5px] text-[var(--text-secondary)] whitespace-nowrap">
                        {s.workId || 'UNKNOWN'}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium text-[var(--text-primary)]">
                        {formatNullableMetric(s.contextPercent, '%')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <StatusIndicator
                          label={s.status}
                          level={s.status === 'ONLINE' ? 'nominal' : s.status === 'DEGRADED' ? 'critical' : 'warning'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-[var(--border-hairline)]">
              {filteredSessions.map((s) => (
                <button
                  key={`m-ses-${s.id}`}
                  type="button"
                  onClick={() => selectEntity({ type: 'SESSION', id: s.id }, true)}
                  className="w-full p-4 text-left active:bg-[var(--bg-hover)] space-y-2 min-h-[68px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[14.5px] text-[var(--text-primary)]">{s.aiHome}</span>
                    <StatusIndicator
                      label={s.status}
                      level={s.status === 'ONLINE' ? 'nominal' : s.status === 'DEGRADED' ? 'critical' : 'warning'}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[12.5px] text-[var(--text-muted)]">
                    <span className="font-mono-tech">{s.platform} · {s.workId || 'UNKNOWN'}</span>
                    <span className="text-[var(--text-primary)] font-semibold tabular-nums">
                      CTX: {formatNullableMetric(s.contextPercent, '%')}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </EvidenceLedgerCard>

      {/* HONESTY INVARIANTS SUMMARY STRIP */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3 min-w-0">
        <SpotlightCard onClick={() => navigate('M05_SAFETY_LOCKS')} className="p-4 flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-[var(--accent-primary)] mt-0.5 shrink-0" />
          <div className="space-y-1 min-w-0">
            <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
              {bi('Khóa file: 0 (Chưa chứng minh FCFS)', 'Active locks: 0 (FCFS unproven)')}
            </div>
            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
              {bi('Cần test tranh chấp 2 tác nhân (OW09) trước khi khẳng định chống ghi đè.', 'Requires 2-actor contention test (OW09) before claiming lock proof.')}
            </p>
          </div>
        </SpotlightCard>

        <SpotlightCard onClick={() => navigate('M07_VERIFICATION')} className="p-4 flex items-start gap-3">
          <Scale className="w-4 h-4 text-[var(--data-cyan)] mt-0.5 shrink-0" />
          <div className="space-y-1 min-w-0">
            <div className="text-[13.5px] font-bold text-[var(--text-primary)] tabular-nums">
              DONE ({counts.done}) ≠ VERIFIED ({counts.verified}) ≠ ACCEPTED ({counts.accepted})
            </div>
            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
              {bi('Chặn tuyệt đối tự nghiệm thu theo điều khoản Master §0.2 C1.', 'Strict fail-closed enforcement against self-acceptance (Master §0.2 C1).')}
            </p>
          </div>
        </SpotlightCard>

        <SpotlightCard onClick={() => navigate('M10_KNOWLEDGE')} className="p-4 flex items-start gap-3">
          <Layers className="w-4 h-4 text-[var(--data-emerald)] mt-0.5 shrink-0" />
          <div className="space-y-1 min-w-0">
            <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
              {bi('Độ phủ E2E: NOT_SCORABLE (0 lượt)', 'E2E coverage: NOT_SCORABLE (0 runs)')}
            </div>
            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
              {bi('24 quy trình vận hành đang chờ phê duyệt (PROPOSED_24_NOT_ACCEPTED).', '24 Operational Workflows remain PROPOSED_24_NOT_ACCEPTED awaiting Ron.')}
            </p>
          </div>
        </SpotlightCard>
      </section>

      {/* LAYER 5 · ONE NEXT ACTION FOOTER STRIP */}
      <OneNextActionStrip
        directive={bi(
          'Hoàn thành cổng Q0 trước khi chạy lát cắt E2E đầu tiên (8 OW lõi)',
          'Clear Q0 Governance Gate before launching the First Slice E2E run (8 core OWs)'
        )}
        detail={bi(
          `Xác thực Work ID / Actor Receipt qua allocator thật và xử lý 3 xung đột P0: GAP01 (auto-ACCEPT vs Master C1), GAP02 (trạng thái B10) và GAP03 (${driftBlocks.length} facade drift).`,
          `Verify real Work ID / Actor Receipt via allocator and resolve 3 P0 blockers: GAP01 (auto-ACCEPT vs Master C1), GAP02 (B10 status), and GAP03 (${driftBlocks.length} facade drift).`
        )}
        primaryAction={{
          label: bi('Mở hồ sơ Q0 (DEC-001)', 'Open Q0 dossier (DEC-001)'),
          onClick: () => navigate('M02_DECISIONS', { type: 'DECISION', id: 'DEC-001' }, true),
        }}
        secondaryAction={{
          label: bi('Kiểm tra Pulse DEGRADED', 'Inspect Pulse DEGRADED'),
          onClick: () => navigate('M06_RUNTIME_OPS'),
        }}
      />

      {/* M01 FLOATING ACTION BUTTON · 1-CLICK DIAGNOSTIC SCAN & MAINTENANCE MODE TOGGLE */}
      <M01QuickActionFab
        isScanning={isScanning}
        maintenanceMode={maintenanceMode}
        scanReport={scanReport}
        onRunDiagnosticScan={handleRunDiagnosticScan}
        onToggleMaintenanceMode={handleToggleMaintenanceMode}
        onDismissReport={() => setScanReport(null)}
        onNavigateModule={(moduleId) => navigate(moduleId)}
      />
    </div>
  );
};

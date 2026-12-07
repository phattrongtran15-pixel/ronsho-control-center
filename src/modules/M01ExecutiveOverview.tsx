import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Layers,
  Scale,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import {
  SfArrowDownDoc,
  SfCheckmark,
  SfSquareGrid,
} from '../components/icons/AppleSymbols';
import {
  computeWorkStateMatrix,
  formatAuditWindowVN,
  formatBytes,
  formatVietnamTime,
  shortHash,
} from '../data/adapter';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  EditorialDonutCard,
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
  AGENT_GROUPED_LOGS_LIMIT,
  RECENT_LOGS_LIMIT,
  buildTelemetryCsvFilename,
  formatTelemetrySnapshotCsv,
  resolveLogInspectorSelection,
  selectRecentSystemLogs,
} from '../components/editorial/telemetryExport';
import type {
  M01WidgetId,
  WorkspaceWidgetLayoutItem,
} from '../components/editorial/workspaceGrid';
import { useOperationalTimelineLive } from '../hooks/useOperationalTimelineLive';
import { useSystemHealthPulse } from '../hooks/useSystemHealthPulse';
import { useWorkspaceGridLayout } from '../hooks/useWorkspaceGridLayout';
import { SystemHealthPulse } from '../components/m01/SystemHealthPulse';
import { RecentSystemLogs } from '../components/m01/RecentSystemLogs';
import { AnomalyDensityHeatmap } from '../components/m01/AnomalyDensityHeatmap';
import { M01QuickActionFab } from '../components/m01/M01QuickActionFab';
import { M01WorkspaceGrid } from '../components/m01/M01WorkspaceGrid';
import {
  buildExecutiveHeroModel,
  formatSourceRevision,
  formatVaultNodeLabel,
} from '../components/m01/executiveHeroModel';
import ronshoCommandHeroImg from '../assets/images/ronsho_command_hero_1796647199298.jpg';
import { MiniSparkline, OperationalTimelineChart } from '../components/ui/Charts';
import { StatusIndicator } from '../components/ui/Primitives';

export const M01ExecutiveOverview: React.FC = () => {
  const { locale, t, bi } = useI18n();
  const { snapshot, navigate, selectEntity, refreshSnapshot } = useControlCenter();
  const { counts, meta, blocks, decisions, sessions, gaps } = snapshot;

  const [ledgerTab, setLedgerTab] = useState<'DECISIONS' | 'BLOCKS' | 'DOMAINS'>('DECISIONS');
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
  const pulseService = snapshot.services.find((s) => s.port === 8001) ?? snapshot.services[0];
  const pulseIsHealthy = pulseService ? pulseService.semanticStatus === 'ONLINE' : false;
  const pulseStatusLabel = pulseService
    ? pulseIsHealthy
      ? 'ONLINE'
      : pulseService.semanticStatus
    : 'UNKNOWN';
  const topDecision = decisions[0] ?? null;
  const heroModel = useMemo(
    () =>
      buildExecutiveHeroModel({
        locale,
        isDemo,
        pulseIsHealthy,
        pulseStatusLabel,
        p0Count: p0Gaps.length,
        needsRon: counts.needsRon,
        totalWorks: counts.totalWorks,
        openVerifierQueue: counts.openVerifierQueue,
        totalBlocks: blocks.length,
        driftBlocksCount: driftBlocks.length,
      }),
    [
      blocks.length,
      counts.needsRon,
      counts.openVerifierQueue,
      counts.totalWorks,
      driftBlocks.length,
      isDemo,
      locale,
      p0Gaps.length,
      pulseIsHealthy,
      pulseStatusLabel,
    ]
  );
  const vaultNodeMeta = useMemo(() => formatVaultNodeLabel(meta.host), [meta.host]);
  const sourceRevMeta = useMemo(
    () => formatSourceRevision(meta.gitHead, counts.dbWalPresent, isDemo, locale),
    [counts.dbWalPresent, isDemo, locale, meta.gitHead]
  );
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

  const workspaceGrid = useWorkspaceGridLayout();

  const recentSystemLogs = useMemo(
    () => selectRecentSystemLogs(snapshot, liveLogEvents, RECENT_LOGS_LIMIT),
    [snapshot, liveLogEvents]
  );

  const groupedSystemLogs = useMemo(
    () => selectRecentSystemLogs(snapshot, liveLogEvents, AGENT_GROUPED_LOGS_LIMIT),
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
        code: next ? 'MAINT_PREVIEW_ON' : 'MAINT_PREVIEW_OFF',
        message: next
          ? bi(
              '[Local UI Preview] Đã bật xem trước giao diện bảo trì cục bộ — không hạ tải hay thay đổi hệ thống thật.',
              '[Local UI Preview] Local maintenance UI preview enabled — real backend services are NOT throttled or altered.'
            )
          : bi(
              '[Local UI Preview] Đã tắt xem trước giao diện bảo trì cục bộ.',
              '[Local UI Preview] Local maintenance UI preview disabled.'
            ),
        sourceRef: 'm01:maintenance:local_preview',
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
    void refreshSnapshot().finally(() => {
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
          `Quét chẩn đoán & làm mới snapshot hoàn tất (${report.durationMs}ms): ${report.passCount} đạt · ${report.warnCount} cảnh báo · ${report.failCount} lỗi.`,
          `Diagnostic scan & live refresh completed (${report.durationMs}ms): ${report.passCount} pass · ${report.warnCount} warn · ${report.failCount} fail.`
        ),
        sourceRef: 'm01:diagnostic',
      });
    });
  }, [appendLiveLog, bi, healthPulse, isScanning, locale, maintenanceMode, refreshSnapshot, snapshot]);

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

  // Merge live operational logs with live simulated critical/warning timeline spikes
  // so AnomalyDensityHeatmap detects real-time critical peak-load escalations.
  const heatmapLiveEvents = useMemo<RuntimeLogEntry[]>(() => {
    const timelineSpikes: RuntimeLogEntry[] = liveTimeline.events
      .filter((ev) => ev.isSimulated && (ev.severity === 'critical' || ev.severity === 'warning'))
      .map((ev) => ({
        id: `TL-${ev.id}`,
        timestamp: new Date(ev.timestampUtcMs).toISOString(),
        level: ev.severity === 'critical' ? 'ERROR' : 'WARN',
        service: ev.agentId,
        port: null,
        code: ev.errorCode ?? ev.category,
        message: ev.title,
        sourceRef: ev.id,
      }));
    return [...liveLogEvents, ...timelineSpikes];
  }, [liveLogEvents, liveTimeline.events]);

  const summaryText = `RON-SHO Control Center (${formatVietnamTime(meta.captureAt)}) · Works: ${counts.totalWorks} (${counts.accepted} ACCEPTED, ${counts.done} DONE, ${counts.verified} VERIFIED, ${counts.holdPending} HOLD) · Needs Ron: ${counts.needsRon} · Verifier Queue: ${counts.openVerifierQueue} · Pulse :8001: ${pulseStatusLabel} · P0 Gaps: ${p0Gaps.length}`;

  const workDonutSlices = [
    { label: 'ACCEPTED', value: counts.accepted, color: 'var(--data-emerald)' },
    { label: bi('DONE (Chờ GP-07)', 'DONE (Awaiting GP-07)'), value: counts.done, color: 'var(--data-cyan)' },
    { label: bi('HOLD / Tạm giữ', 'HOLD / Pending'), value: counts.holdPending, color: 'var(--accent-primary)' },
    { label: 'VERIFIED (GP-07)', value: counts.verified, color: 'var(--data-volt)' },
  ];

  const domainReadinessCards = useMemo(
    () => [
      {
        id: 'SYS',
        title: bi('Miền 1 · System Control', 'Domain 1 · System Control'),
        status: p0Gaps.length > 0 ? ('warning' as const) : ('nominal' as const),
        badge: p0Gaps.length > 0 ? `${p0Gaps.length} P0` : 'NOMINAL',
        summary: bi(
          `${counts.totalWorks} Work điều hành · ${counts.needsRon} chờ Ron T4 · ${snapshot.workflows.length} quy trình OW.`,
          `${counts.totalWorks} system works · ${counts.needsRon} pending Ron T4 · ${snapshot.workflows.length} OW workflows.`
        ),
        cta: bi('Mở Quản trị Work →', 'Open Work Control →'),
        target: 'M03_WORK' as const,
      },
      {
        id: 'AI',
        title: bi('Miền 2 · AI Workspace (Thấu thị A2A)', 'Domain 2 · AI Workspace (Glass-Box)'),
        status: 'nominal' as const,
        badge: `${sessions.length} ${bi('phiên', 'sessions')}`,
        summary: bi(
          'Phòng lệnh Lead AI → Soi giao thức GP-07 → Truy vết Live SSE v2.9.2 thống nhất.',
          'Unified Lead AI Command → GP-07 Protocol Inspector → Live Trace SSE v2.9.2.'
        ),
        cta: bi('Mở AI Workspace →', 'Open AI Workspace →'),
        target: 'M04_AI_FLEET' as const,
      },
      {
        id: 'PRJ',
        title: bi('Miền 3 · Không gian Dự án Sống', 'Domain 3 · Live Project Space'),
        status: 'accent' as const,
        badge: bi('Sẵn sàng nạp', 'Ready'),
        summary: bi(
          'Không gian sạch tách biệt để nạp dự án mới, kéo Kanban và tự kiểm định qua A2A.',
          'Clean dedicated hub ready to onboard live projects with automatic A2A verification.'
        ),
        cta: bi('Mở Dự án Sống →', 'Open Project Hub →'),
        target: 'M15_PROJECT_HUB' as const,
      },
    ],
    [bi, counts.needsRon, counts.totalWorks, p0Gaps.length, sessions.length, snapshot.workflows.length]
  );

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

  const filteredDomains = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return domainReadinessCards;
    return domainReadinessCards.filter((d) => `${d.id} ${d.title} ${d.summary}`.toLowerCase().includes(q));
  }, [domainReadinessCards, searchText]);

  return (
    <div className="space-y-5 pb-16 md:pb-14">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        title={t('mod.M01_EXECUTIVE.title')}
        scope={bi(
          'Toàn cảnh RON-SHO · sức khỏe hệ thống, KPI lõi và hành động ưu tiên.',
          'RON-SHO overview · system health, core KPIs, and priority actions.'
        )}
        summaryText={summaryText}
        extraActions={
          <>
            <button
              type="button"
              onClick={workspaceGrid.toggleEditing}
              data-testid="m01-customize-grid-btn"
              aria-pressed={workspaceGrid.isEditing}
              className={`hidden md:inline-flex items-center gap-1.5 h-7 px-2 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium border transition-[background-color,border-color,color] duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                workspaceGrid.isEditing
                  ? 'border-[var(--filter-active-bg)] bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] font-semibold'
                  : workspaceGrid.isCustomized
                    ? 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <SfSquareGrid
                size={13}
                className={
                  workspaceGrid.isEditing
                    ? 'text-[var(--filter-active-ink)]'
                    : workspaceGrid.isCustomized
                      ? 'text-[var(--accent-kicker)]'
                      : 'text-[var(--text-muted)]'
                }
              />
              <span>
                {workspaceGrid.isEditing
                  ? bi('Đang sửa lưới', 'Editing Grid')
                  : bi('Sửa lưới', 'Edit Grid')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportTelemetryCsv}
              data-testid="m01-export-data-btn"
              className="inline-flex items-center gap-1.5 h-7 px-2 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-[background-color,border-color,color] duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {exportedCsv ? (
                <SfCheckmark size={13} className="text-[var(--data-emerald)]" />
              ) : (
                <SfArrowDownDoc size={13} className="text-[var(--text-muted)]" />
              )}
              <span>
                {exportedCsv
                  ? bi('Đã xuất CSV', 'Exported')
                  : bi('Xuất CSV', 'Export CSV')}
              </span>
            </button>
          </>
        }
        primaryCta={{
          label:
            p0Gaps.length > 0
              ? bi(`Xử lý ${p0Gaps.length} P0`, `Fix ${p0Gaps.length} P0`)
              : bi(`Phê duyệt ${counts.needsRon} T4`, `Review ${counts.needsRon} T4`),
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
                {bi('Local UI Preview · Chế độ Bảo trì Cục bộ Đang Bật', 'Local UI Preview · Maintenance Mode Active')}
              </span>
              <span className="ml-2 text-[12px] text-[var(--text-secondary)]">
                {bi(
                  `Chỉ xem trước trạng thái chờ trên trình duyệt${maintenanceSince ? ` từ ${maintenanceSince}` : ''} — không hạ tải dịch vụ thật.`,
                  `Browser-only standby preview${maintenanceSince ? ` since ${maintenanceSince}` : ''} — real backend services are unaffected.`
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

      {/* DRAGGABLE & RESIZABLE 12-COLUMN WORKSPACE GRID FOR ALL M01 WIDGETS */}
      <M01WorkspaceGrid
        visibleItems={workspaceGrid.visibleItems}
        hiddenItems={workspaceGrid.hiddenItems}
        isEditing={workspaceGrid.isEditing}
        activePreset={workspaceGrid.activePreset}
        isCustomized={workspaceGrid.isCustomized}
        onExitEditing={() => workspaceGrid.setIsEditing(false)}
        onReorder={workspaceGrid.reorder}
        onMoveByOffset={workspaceGrid.moveByOffset}
        onUpdateGeometry={workspaceGrid.updateGeometry}
        onStepSpan={workspaceGrid.stepSpan}
        onResetHeight={workspaceGrid.resetHeight}
        onToggleHidden={workspaceGrid.toggleHidden}
        onApplyPreset={workspaceGrid.applyPreset}
        onResetDefault={workspaceGrid.resetDefault}
        renderWidget={(widgetId: M01WidgetId, layoutItem: WorkspaceWidgetLayoutItem) => {
          const isNarrowPane = layoutItem.colSpan <= 6;

          switch (widgetId) {
            case 'verdict_hero':
              return (
                <VerdictHero
                  watermark={isDemo ? 'E4' : 'DB'}
                  verdictTitle={heroModel.verdictTitle}
                  verdictBody={heroModel.verdictBody}
                  visualMedia={{
                    imageSrc: ronshoCommandHeroImg,
                    imageAlt: bi(
                      'Mô hình kiến trúc trung tâm điều hành RON-SHO AIOS dạng khối obsidian',
                      'RON-SHO AIOS obsidian architectural command vault centerpiece'
                    ),
                    statusLabel: heroModel.statusLabel,
                    statusTone: heroModel.statusTone,
                    pillars: heroModel.pillars.map((pillar) => ({
                      id: pillar.id,
                      label: pillar.label,
                      value: pillar.value,
                      tone: pillar.tone,
                      onClick: () => navigate(pillar.targetModule),
                    })),
                  }}
                  metaItems={[
                    {
                      label: bi('Nút kho', 'Vault'),
                      value: vaultNodeMeta.shortLabel,
                      title: vaultNodeMeta.fullValue || vaultNodeMeta.shortLabel,
                      mono: true,
                    },
                    {
                      label: sourceRevMeta.label,
                      value: sourceRevMeta.value,
                      copyable: sourceRevMeta.copyable,
                      mono: true,
                    },
                    {
                      label: bi('Độ phủ E2E', 'E2E'),
                      value: meta.globalE2ECoverage,
                      mono: true,
                    },
                    {
                      label: bi('Kiểm toán', 'Audit'),
                      value: formatAuditWindowVN(meta.auditWindowUtc),
                    },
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
                    subtext: `${counts.accepted} ACCEPTED · ${counts.done} DONE · ${counts.verified} VERIFIED · ${counts.holdPending} HOLD (${bi(`tách ${counts.openVerifierQueue} queue`, `excl. ${counts.openVerifierQueue} queue`)})`,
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
                      : bi('Pulse :8001 · Bridge', 'Pulse :8001 · Bridge'),
                    value: pulseStatusLabel,
                    tone: pulseIsHealthy ? 'neutral' : 'alert',
                    subtext: bi(
                      `${p0Gaps.length} lỗ hổng P0 · Hàng đợi GP-07: ${counts.openVerifierQueue}`,
                      `${p0Gaps.length} P0 gaps · GP-07 queue: ${counts.openVerifierQueue}`
                    ),
                    onClick: () => navigate('M06_RUNTIME_OPS'),
                  }}
                />
              );

            case 'health_pulse':
              return (
                <SystemHealthPulse
                  telemetry={healthPulse.telemetry}
                  isLive={healthPulse.isLive}
                  onToggleLive={healthPulse.toggleLive}
                  isScanning={isScanning}
                  isDemo={isDemo}
                  compact={isNarrowPane}
                />
              );

            case 'recent_logs':
              return (
                <RecentSystemLogs
                  entries={recentSystemLogs}
                  groupedSourceEntries={groupedSystemLogs}
                  snapshot={snapshot}
                  isDemo={isDemo}
                  onSelectLog={handleSelectRecentLog}
                  onOpenRuntimeLogs={() => navigate('M06_RUNTIME_OPS')}
                />
              );

            case 'operational_timeline':
              return (
                <OperationalTimelineChart
                  title={bi('Dòng thời gian Vận hành Hệ thống', 'System Operational Timeline')}
                  subtitle={
                    liveTimeline.isLive
                      ? bi(
                          `Chế độ Mô phỏng trực tiếp: đang ghi nhận ${liveTimeline.events.length} điểm sự kiện & thông lượng thực thi (${liveTimeline.latestThroughputRpm !== null ? `${liveTimeline.latestThroughputRpm} ops/m` : '—'}).`,
                          `Live simulation active: streaming ${liveTimeline.events.length} status transitions & real-time throughput (${liveTimeline.latestThroughputRpm !== null ? `${liveTimeline.latestThroughputRpm} ops/m` : '—'}).`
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
              );

            case 'anomaly_heatmap':
              return (
                <AnomalyDensityHeatmap
                  snapshot={snapshot}
                  liveEvents={heatmapLiveEvents}
                  isDemo={isDemo}
                  onInspectRuntime={() => navigate('M06_RUNTIME_OPS')}
                />
              );

            case 'work_distribution':
              return (
                <EditorialDonutCard
                  title={bi(
                    `Phân bổ ${counts.totalWorks} Work theo trạng thái nguồn`,
                    `${counts.totalWorks} Works canonical state distribution`
                  )}
                  subtitle={bi(
                    `Đối soát Shift Board: ${workMatrix.accountedSum}/${workMatrix.totalWorks} · DONE ≠ VERIFIED ≠ ACCEPTED.`,
                    `Shift Board reconciliation: ${workMatrix.accountedSum}/${workMatrix.totalWorks} · DONE ≠ VERIFIED ≠ ACCEPTED.`
                  )}
                  centerValue={counts.totalWorks}
                  centerLabel="Works"
                  slices={workDonutSlices}
                />
              );

            case 'fleet_context':
              return (
                <SpotlightCard data-testid="m01-three-domain-health" className="p-4 sm:p-5 h-full flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                        {bi('Sức khỏe 3 Miền RONSHO-CENTER', 'RONSHO-CENTER 3-Domain Health')}
                      </h2>
                      <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                        SYS · AI · PRJ
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                      {bi(
                        'Phân tách sạch giữa kiểm soát hệ thống, luồng thấu thị AI và không gian dự án sống.',
                        'Clean separation between system control, glass-box AI orchestration, and live project hub.'
                      )}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {domainReadinessCards.map((dom) => (
                      <button
                        key={dom.id}
                        type="button"
                        onClick={() => navigate(dom.target)}
                        className="w-full p-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] text-left transition-colors flex items-start justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tech text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--accent-kicker)]">
                              {dom.id}
                            </span>
                            <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                              {dom.title}
                            </span>
                          </div>
                          <p className="text-[12px] text-[var(--text-secondary)] leading-snug">
                            {dom.summary}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <StatusIndicator label={dom.badge} level={dom.status} />
                          <span className="text-[11px] font-semibold text-[var(--accent-kicker)] whitespace-nowrap">
                            {dom.cta}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </SpotlightCard>
              );

            case 'audit_inventory':
              return (
                <section
                  className={`grid grid-cols-2 ${
                    isNarrowPane ? 'lg:grid-cols-2' : 'lg:grid-cols-4'
                  } gap-3 min-w-0`}
                >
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
              );

            case 'evidence_ledger':
              return (
                <EvidenceLedgerCard
                  title={bi('Sổ cái bằng chứng điều hành', 'Operational evidence ledger')}
                  subtitle={bi(
                    'Nhấn bất kỳ bản ghi nào để mở bảng Chi tiết & Đối chiếu Kỳ vọng và Thực tế cùng bằng chứng gốc.',
                    'Select any row or card to open Contextual Inspector with Expected vs Actual provenance.'
                  )}
                  filters={[
                    { id: 'DECISIONS', label: `${bi('Quyết định Ron', 'Ron Decisions')} (${decisions.length})` },
                    { id: 'BLOCKS', label: `${bi('10 Core Blocks', '10 Core Blocks')} (${blocks.length})` },
                    { id: 'DOMAINS', label: `${bi('3 Miền Hệ thống', '3 Workspace Domains')} (3)` },
                  ]}
                  activeFilter={ledgerTab}
                  onFilterChange={(id) => setLedgerTab(id as 'DECISIONS' | 'BLOCKS' | 'DOMAINS')}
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
                              : 'M15_PROJECT_HUB'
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
                    <div
                      className={`p-4 grid grid-cols-1 sm:grid-cols-2 ${
                        isNarrowPane ? 'lg:grid-cols-2' : 'lg:grid-cols-5'
                      } gap-3`}
                    >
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

                  {/* 3 WORKSPACE DOMAINS TAB */}
                  {ledgerTab === 'DOMAINS' && (
                    <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                      {filteredDomains.map((dom) => (
                        <SpotlightCard
                          key={`dom-row-${dom.id}`}
                          onClick={() => navigate(dom.target)}
                          className="p-4 flex flex-col justify-between gap-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)]">
                              {dom.id}
                            </span>
                            <StatusIndicator label={dom.badge} level={dom.status} />
                          </div>
                          <div>
                            <div className="text-[14px] font-bold text-[var(--text-primary)]">{dom.title}</div>
                            <p className="text-[12.5px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                              {dom.summary}
                            </p>
                          </div>
                          <div className="pt-2 border-t border-[var(--border-hairline)] text-[12px] font-semibold text-[var(--accent-kicker)]">
                            {dom.cta}
                          </div>
                        </SpotlightCard>
                      ))}
                    </div>
                  )}
                </EvidenceLedgerCard>
              );

            case 'honesty_invariants':
              return (
                <section
                  className={`grid grid-cols-1 ${
                    isNarrowPane ? 'md:grid-cols-1' : 'md:grid-cols-3'
                  } gap-3 min-w-0`}
                >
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
              );

            case 'next_action':
              return (
                <OneNextActionStrip
                  directive={
                    isDemo
                      ? bi(
                          'Hoàn thành cổng Q0 trước khi chạy lát cắt E2E đầu tiên (8 OW lõi)',
                          'Clear Q0 Governance Gate before launching the First Slice E2E run (8 core OWs)'
                        )
                      : bi(
                          `Xử lý ${counts.needsRon} hồ sơ T4 chờ Ron và theo dõi ${counts.totalWorks} Work trực tiếp từ AIOS.db`,
                          `Review ${counts.needsRon} T4 dossiers awaiting Ron across ${counts.totalWorks} live AIOS.db Works`
                        )
                  }
                  detail={
                    isDemo
                      ? bi(
                          `Xác thực Work ID / Actor Receipt qua allocator thật và xử lý 3 xung đột P0: GAP01 (auto-ACCEPT vs Master C1), GAP02 (trạng thái B10) và GAP03 (${driftBlocks.length} facade drift).`,
                          `Verify real Work ID / Actor Receipt via allocator and resolve 3 P0 blockers: GAP01 (auto-ACCEPT vs Master C1), GAP02 (B10 status), and GAP03 (${driftBlocks.length} facade drift).`
                        )
                      : bi(
                          `Mọi phán quyết phê duyệt ở M02 đều ghi thẳng vào AIOS.db qua RON-SHO Bridge và đối soát biên lai trước khi chốt trạng thái.`,
                          `Every decision verdict in M02 writes directly to AIOS.db via RON-SHO Bridge with verified readback receipts.`
                        )
                  }
                  primaryAction={{
                    label: topDecision
                      ? bi(`Mở hồ sơ (${topDecision.id})`, `Open dossier (${topDecision.id})`)
                      : bi('Mở Phê duyệt T4', 'Open T4 Decisions'),
                    onClick: () =>
                      navigate(
                        'M02_DECISIONS',
                        topDecision ? { type: 'DECISION', id: topDecision.id } : null,
                        Boolean(topDecision)
                      ),
                  }}
                  secondaryAction={{
                    label: pulseIsHealthy
                      ? bi('Xem Hạ tầng (:8001 ONLINE)', 'Inspect Infra (:8001 ONLINE)')
                      : bi('Kiểm tra Pulse DEGRADED', 'Inspect Pulse DEGRADED'),
                    onClick: () => navigate('M06_RUNTIME_OPS'),
                  }}
                />
              );
          }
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

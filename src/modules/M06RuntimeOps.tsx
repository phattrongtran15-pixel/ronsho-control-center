import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Download,
  FileJson,
  FileSpreadsheet,
  Lock,
  Play,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';
import { formatAuditWindowVN, formatNullableMetric, formatVietnamTime } from '../data/adapter';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  CompactKpiStrip,
  EditorialDonutCard,
  EditorialHorizontalBarsCard,
  OneNextActionStrip,
  ReportMasthead,
  SpotlightCard,
  WorkspaceTabBar,
} from '../components/editorial/EditorialKit';
import {
  buildRuntimeLogBuffer,
  filterRuntimeLogs,
  formatLogsAsCsv,
  formatLogsAsJson,
  toDatetimeLocalValue,
  type LogLevelFilter,
} from '../components/editorial/runtimeLogs';
import { AuthorityGateBanner, EmptyState, StatusIndicator } from '../components/ui/Primitives';
import { useSystemHealthPulse } from '../hooks/useSystemHealthPulse';
import { SystemHealthPulse } from '../components/m01/SystemHealthPulse';
import { AnomalyDensityHeatmap } from '../components/m01/AnomalyDensityHeatmap';
import { RecentSystemLogs } from '../components/m01/RecentSystemLogs';
import {
  AGENT_GROUPED_LOGS_LIMIT,
  RECENT_LOGS_LIMIT,
  resolveLogInspectorSelection,
  selectRecentSystemLogs,
} from '../components/editorial/telemetryExport';

type M06Tab = 'TELEMETRY' | 'SERVICES' | 'SECURITY' | 'INCIDENTS_GAPS' | 'LOGS' | 'ANALYTICS';

export const M06RuntimeOps: React.FC = () => {
  const { bi } = useI18n();
  const { snapshot, selection, activeSubTab, selectEntity, navigate, refreshSnapshot } = useControlCenter();
  const { counts, services, incidents, gaps, locks, conflictLogs, meta } = snapshot;

  const isDemo = meta.dataMode === 'DEMO';

  const [activeTab, setActiveTab] = useState<M06Tab>(() =>
    activeSubTab === 'SECURITY' || selection?.type === 'LOCK'
      ? 'SECURITY'
      : activeSubTab === 'SERVICES' || selection?.type === 'SERVICE'
        ? 'SERVICES'
        : 'TELEMETRY'
  );
  const [searchText, setSearchText] = useState('');
  const [securitySub, setSecuritySub] = useState<'POLICIES' | 'LOCKS' | 'CONFLICTS'>('POLICIES');

  // Relocated Infra Telemetry (CPU/RAM/Network Pulse, Anomaly Heatmap & Recent Logs from M01)
  const healthPulse = useSystemHealthPulse({
    snapshot,
    maintenanceMode: false,
    intervalMs: 1500,
    initialLive: true,
  });

  const recentSystemLogs = useMemo(
    () => selectRecentSystemLogs(snapshot, [], RECENT_LOGS_LIMIT),
    [snapshot]
  );

  const groupedSystemLogs = useMemo(
    () => selectRecentSystemLogs(snapshot, [], AGENT_GROUPED_LOGS_LIMIT),
    [snapshot]
  );

  // Interactive Probe Sweep across service ports (real probe in LIVE mode; explicit [SIMULATED] label in DEMO/offline mode)
  const [isSweeping, setIsSweeping] = useState(false);
  const [probeLatencies, setProbeLatencies] = useState<
    Record<string, { ms: number | null; checkedAt: string; simulated?: boolean; statusLabel?: string }>
  >({});
  const sweepTimersRef = useRef<number[]>([]);
  const sweepControllersRef = useRef<AbortController[]>([]);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      sweepTimersRef.current.forEach((id) => window.clearTimeout(id));
      sweepTimersRef.current = [];
      sweepControllersRef.current.forEach((ctrl) => ctrl.abort());
      sweepControllersRef.current = [];
    };
  }, []);

  // Interactive OW09 Lock Contention & Stale-Token Simulator
  const [simActorA, setSimActorA] = useState('ANTIGRAVITY_EXEC');
  const [simActorB, setSimActorB] = useState('KILO_EXEC');
  const [simTokenMode, setSimTokenMode] = useState<'STALE_V2' | 'VALID_V4'>('STALE_V2');
  const [simScopeFile, setSimScopeFile] = useState('runtime/core/b07_backplane.py');

  // Log Buffer Exporter state
  const [logLevel, setLogLevel] = useState<LogLevelFilter>('ALL');
  const [fromLocal, setFromLocal] = useState('');
  const [toLocal, setToLocal] = useState('');
  const [logQuery, setLogQuery] = useState('');
  const [lastExportFeedback, setLastExportFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (activeSubTab === 'SECURITY' || selection?.type === 'LOCK') {
      setActiveTab('SECURITY');
    } else if (selection?.type === 'INCIDENT' || selection?.type === 'GAP') {
      setActiveTab('INCIDENTS_GAPS');
    } else if (selection?.type === 'SERVICE') {
      setActiveTab('SERVICES');
    }
  }, [activeSubTab, selection]);

  const allLogs = useMemo(() => buildRuntimeLogBuffer(snapshot), [snapshot]);

  const filteredLogs = useMemo(
    () =>
      filterRuntimeLogs(allLogs, {
        level: logLevel,
        fromIso: fromLocal ? new Date(fromLocal).toISOString() : undefined,
        toIso: toLocal ? new Date(toLocal).toISOString() : undefined,
        query: logQuery,
      }),
    [allLogs, logLevel, fromLocal, toLocal, logQuery]
  );

  const logCountsByLevel = useMemo(
    () => ({
      ALL: allLogs.length,
      ERROR: allLogs.filter((l) => l.level === 'ERROR').length,
      WARN: allLogs.filter((l) => l.level === 'WARN').length,
      INFO: allLogs.filter((l) => l.level === 'INFO').length,
      DEBUG: allLogs.filter((l) => l.level === 'DEBUG').length,
    }),
    [allLogs]
  );

  const sixPolicies = useMemo(
    () => [
      {
        id: 'P1',
        name: bi('Định danh & Actor Receipt', 'Identity & Actor Receipt'),
        status: 'UNVERIFIED',
        detail: bi('Actor receipt từ allocator thật hiện là UNKNOWN (GAP05).', 'Real allocator actor receipt is currently UNKNOWN (GAP05).'),
      },
      {
        id: 'P2',
        name: bi('Phạm vi tệp được phép ghi', 'Scoped file allowlist'),
        status: 'CONTRACT_ONLY',
        detail: bi('Chỉ ghi trong scope_files của hợp đồng Work; chưa chạy E2E.', 'Writes restricted to Work scope_files contract; E2E pending.'),
      },
      {
        id: 'P3',
        name: bi('Fencing Token & Đồng bộ Epoch', 'Fencing Token & Epoch sync'),
        status: 'CONTRACT_ONLY',
        detail: bi('Chặn token cũ qua B06.verify_fenced_write & B04.sync_system_epoch.', 'Rejects stale tokens via B06.verify_fenced_write & B04.sync_system_epoch.'),
      },
      {
        id: 'P4',
        name: bi('Chủ quyền con người (Master C1)', 'Human Sovereignty (Master C1)'),
        status: 'CONFLICT_FAIL_CLOSED',
        detail: bi('GAP01: AGENTS.md §III (auto-ACCEPT) mâu thuẫn Master C1, hệ thống giữ Fail-Closed.', 'GAP01: AGENTS.md §III auto-ACCEPT conflicts with Master C1, enforced Fail-Closed.'),
      },
      {
        id: 'P5',
        name: bi('Giới hạn ngân sách & thử lại', 'Budget & retry cap'),
        status: 'CONTRACT_ONLY',
        detail: bi('Giới hạn số lần thử lại có trần trước khi đẩy sang DLQ (B10).', 'Enforces bounded retries before routing to DLQ (B10).'),
      },
      {
        id: 'P6',
        name: bi('Khóa khẩn & Cầu dao an toàn', 'Kill-Switch & emergency breaker'),
        status: 'OFF_OBSERVED',
        detail: isDemo
          ? bi('[Mẫu / Fixture] Bản chụp ghi kill_switch_enabled = false (chưa nối :8001); nút kích hoạt khóa trên UI.', '[Demo / Fixture] Snapshot records kill_switch_enabled = false (:8001 offline); mutation locked on UI.')
          : bi('GET :8001/health/pulse báo kill_switch_enabled = false; nút kích hoạt khóa trên UI.', 'GET :8001/health/pulse reports kill_switch_enabled = false; mutation locked on UI.'),
      },
    ],
    [bi, isDemo]
  );

  const runLiveProbeSweep = () => {
    if (isSweeping || !services.length) return;
    // Clear any prior timers / in-flight abort controllers
    sweepTimersRef.current.forEach((id) => window.clearTimeout(id));
    sweepTimersRef.current = [];
    sweepControllersRef.current.forEach((ctrl) => ctrl.abort());
    sweepControllersRef.current = [];

    setIsSweeping(true);
    setProbeLatencies({});

    if (isDemo) {
      // Honest offline/mock behavior: never fabricate LIVE latency numbers
      services.forEach((svc, idx) => {
        const timerId = window.setTimeout(() => {
          if (!isMountedRef.current) return;
          setProbeLatencies((prev) => ({
            ...prev,
            [svc.id]: {
              ms: null,
              simulated: true,
              statusLabel: svc.listening ? '[SIMULATED] MOCK' : '[SIMULATED] OFFLINE',
              checkedAt: new Date().toLocaleTimeString('vi-VN', { hour12: false }),
            },
          }));
          if (idx === services.length - 1) {
            setIsSweeping(false);
          }
        }, (idx + 1) * 60);
        sweepTimersRef.current.push(timerId);
      });
      return;
    }

    // LIVE mode: trigger real snapshot refresh and measure actual HTTP probe latency per service
    void refreshSnapshot();
    const probeService = async (svc: (typeof services)[number]) => {
      const controller = new AbortController();
      sweepControllersRef.current.push(controller);
      const timeoutId = window.setTimeout(() => controller.abort(), 2500);
      sweepTimersRef.current.push(timeoutId);
      const started = performance.now();
      try {
        const targetPath = svc.port === 8001 ? '/health/pulse' : '/health';
        const res = await fetch(`http://127.0.0.1:${svc.port}${targetPath}`, {
          method: 'GET',
          signal: controller.signal,
        });
        window.clearTimeout(timeoutId);
        const ms = Math.max(1, Math.round(performance.now() - started));
        if (!isMountedRef.current) return;
        setProbeLatencies((prev) => ({
          ...prev,
          [svc.id]: {
            ms,
            simulated: false,
            statusLabel: `HTTP ${res.status}`,
            checkedAt: new Date().toLocaleTimeString('vi-VN', { hour12: false }),
          },
        }));
      } catch {
        window.clearTimeout(timeoutId);
        if (!isMountedRef.current) return;
        setProbeLatencies((prev) => ({
          ...prev,
          [svc.id]: {
            ms: null,
            simulated: false,
            statusLabel: 'UNREACHABLE / CORS',
            checkedAt: new Date().toLocaleTimeString('vi-VN', { hour12: false }),
          },
        }));
      }
    };

    void Promise.allSettled(services.map((svc) => probeService(svc))).finally(() => {
      if (isMountedRef.current) {
        setIsSweeping(false);
      }
    });
  };

  const applyTimePreset = (minutesBack: number | null) => {
    if (minutesBack === null) {
      setFromLocal('');
      setToLocal('');
      return;
    }
    const newestIso = allLogs[0]?.timestamp || meta.captureAt;
    const newestMs = Date.parse(newestIso);
    const fromIso = new Date(newestMs - minutesBack * 60_000).toISOString();
    setFromLocal(toDatetimeLocalValue(fromIso));
    setToLocal(toDatetimeLocalValue(newestIso));
  };

  const triggerDownload = (content: string, mimeType: string, extension: 'json' | 'csv') => {
    const exportedAt = new Date().toISOString();
    const stamp = exportedAt.replace(/[:.]/g, '-').slice(0, 19);
    const filename = `ron-sho-ops-logs-${logLevel.toLowerCase()}-${stamp}.${extension}`;
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setLastExportFeedback(
      bi(
        `Đã xuất ${filteredLogs.length} bản ghi nhật ký sang ${filename}`,
        `Exported ${filteredLogs.length} log entries to ${filename}`
      )
    );
  };

  const handleExportJson = () => {
    const payload = formatLogsAsJson(filteredLogs, {
      exportedAt: new Date().toISOString(),
      dataMode: meta.dataMode,
      snapshotVersion: meta.version,
      filters: {
        level: logLevel,
        fromIso: fromLocal ? new Date(fromLocal).toISOString() : undefined,
        toIso: toLocal ? new Date(toLocal).toISOString() : undefined,
        query: logQuery || undefined,
      },
    });
    triggerDownload(payload, 'application/json;charset=utf-8', 'json');
  };

  const handleExportCsv = () => {
    triggerDownload(formatLogsAsCsv(filteredLogs), 'text/csv;charset=utf-8', 'csv');
  };

  const toolExposurePct = Math.round((counts.actualMcpTools / counts.canonicalTools) * 100);
  const p0Gaps = gaps.filter((g) => g.severity === 'P0');
  const onlineSvc = services.filter((s) => s.semanticStatus === 'ONLINE' || s.semanticStatus === 'SANDBOX_READ_ONLY').length;
  const degradedSvc = services.filter((s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404').length;
  const unobservedSvc = services.filter((s) => s.semanticStatus === 'NOT_OBSERVED').length;

  const filteredServices = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return services;
    return services.filter((s) => `${s.port} ${s.name} ${s.role} ${s.semanticStatus}`.toLowerCase().includes(q));
  }, [services, searchText]);

  const filteredGaps = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return gaps;
    return gaps.filter((g) => `${g.id} ${g.title} ${g.summary} ${g.severity}`.toLowerCase().includes(q));
  }, [gaps, searchText]);

  const simContentionSameActor = simActorA === simActorB;
  const simWriteAllowed = simTokenMode === 'VALID_V4' && !simContentionSameActor;

  return (
    <div className="space-y-4">
      <ReportMasthead
        title={bi('Hạ tầng & An ninh', 'Infra & Security')}
        scope={bi(
          '10 cổng dịch vụ · tường lửa B03 · khóa FCFS · 8 GAP & nhật ký.',
          '10 service ports · B03 firewall · FCFS locks · 8 GAPs & logs.'
        )}
        summaryText={`RON-SHO Infra & Security · Pulse :8001 DEGRADED · P0 Gaps: ${p0Gaps.length} · MCP Tools: ${counts.actualMcpTools}/${counts.canonicalTools} · Active Locks: ${counts.activeLocks} · Kill-Switch: ${counts.killSwitchEnabled ? 'ON' : 'OFF'}`}
        primaryCta={{
          label: isSweeping
            ? bi('Đang quét...', 'Sweeping...')
            : bi('Quét 10 cổng', 'Probe 10 Ports'),
          onClick: () => {
            setActiveTab('SERVICES');
            runLiveProbeSweep();
          },
        }}
      />

      <CompactKpiStrip
        items={[
          {
            id: 'pulse-status',
            label: 'Pulse :8001',
            value: 'DEGRADED',
            sublabel: bi(`HTTP 200 ≠ Khỏe · In-flight: ${counts.inFlight}`, `HTTP 200 ≠ Healthy · In-flight: ${counts.inFlight}`),
            tone: 'alert',
            onClick: () => setActiveTab('SERVICES'),
          },
          {
            id: 'p0-gaps',
            label: bi('Lỗ hổng P0 & B03', 'P0 Gaps & B03'),
            value: `${p0Gaps.length} P0`,
            sublabel: bi(`Fail-Closed · ${counts.activeLocks} khóa · Kill OFF`, `Fail-Closed · ${counts.activeLocks} locks · Kill OFF`),
            tone: 'alert',
            onClick: () => setActiveTab('SECURITY'),
          },
          {
            id: 'mcp-tools',
            label: 'MCP Tools',
            value: `${counts.actualMcpTools}/${counts.canonicalTools}`,
            sublabel: `${toolExposurePct}% (GAP05)`,
            tone: 'warn',
            onClick: () => setActiveTab('INCIDENTS_GAPS'),
          },
          {
            id: 'log-buf',
            label: bi('Nhật ký', 'Log Buffer'),
            value: allLogs.length,
            sublabel: `${logCountsByLevel.ERROR} ERR · ${logCountsByLevel.WARN} WARN`,
            tone: 'neutral',
            onClick: () => setActiveTab('LOGS'),
          },
        ]}
      />

      <section className="min-w-0">
        <WorkspaceTabBar
          ariaLabel={bi('Phân khu Hạ tầng, An ninh & Sự cố', 'Infrastructure, Security & Incidents tabs')}
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as M06Tab)}
          tabs={[
            {
              id: 'TELEMETRY',
              label: bi('Đo lường & Sức khỏe', 'Telemetry & Health'),
              icon: <Activity className="w-3.5 h-3.5" />,
            },
            {
              id: 'SERVICES',
              label: bi('Cổng Dịch vụ & Dual Probe', 'Services & Dual Probe'),
              count: services.length,
              icon: <Server className="w-3.5 h-3.5" />,
            },
            {
              id: 'SECURITY',
              label: bi('Tường lửa B03 & Khóa tệp', 'B03 Firewall & Locks'),
              count: `6 · ${locks.length}`,
              icon: <Lock className="w-3.5 h-3.5" />,
            },
            {
              id: 'INCIDENTS_GAPS',
              label: bi('Sự cố & Lỗ hổng GAP', 'Incidents & GAPs'),
              count: incidents.length + gaps.length,
              icon: <ShieldAlert className="w-3.5 h-3.5" />,
            },
            {
              id: 'LOGS',
              label: bi('Bộ đệm Nhật ký', 'Log Buffer'),
              count: allLogs.length,
              icon: <Terminal className="w-3.5 h-3.5" />,
            },
            {
              id: 'ANALYTICS',
              label: bi('Phân tích Biểu đồ', 'Analytics'),
              icon: <BarChart3 className="w-3.5 h-3.5" />,
            },
          ]}
        />

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-b-[var(--ui-radius)] overflow-hidden">
          {/* TAB 0: RELOCATED INFRA TELEMETRY (CPU/RAM/NET PULSE + ANOMALY HEATMAP + RECENT LOGS) */}
          {activeTab === 'TELEMETRY' && (
            <div className="p-4 sm:p-5 space-y-4" data-testid="m06-telemetry-panel">
              <SystemHealthPulse
                telemetry={healthPulse.telemetry}
                isLive={healthPulse.isLive}
                onToggleLive={healthPulse.toggleLive}
                isScanning={isSweeping}
                isDemo={isDemo}
              />

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start min-w-0 max-w-full">
                <div className="min-w-0 max-w-full overflow-x-auto">
                  <AnomalyDensityHeatmap
                    snapshot={snapshot}
                    liveEvents={[]}
                    isDemo={isDemo}
                    onInspectRuntime={() => setActiveTab('INCIDENTS_GAPS')}
                  />
                </div>

                <div className="min-w-0 max-w-full">
                  <RecentSystemLogs
                    entries={recentSystemLogs}
                    groupedSourceEntries={groupedSystemLogs}
                    snapshot={snapshot}
                    isDemo={isDemo}
                    onSelectLog={(entry) => {
                      const target = resolveLogInspectorSelection(entry, snapshot);
                      if (target) {
                        selectEntity(target, true);
                      } else {
                        setActiveTab('LOGS');
                      }
                    }}
                    onOpenRuntimeLogs={() => setActiveTab('LOGS')}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: SERVICES & DUAL PROBE */}
          {activeTab === 'SERVICES' && (
            <div>
              <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={runLiveProbeSweep}
                    disabled={isSweeping}
                    className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-bold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>
                      {isSweeping
                        ? bi('Đang quét độ trễ...', 'Probing latency...')
                        : bi('Chạy Quét 10 Cổng (Probe Sweep)', 'Run 10-Port Probe Sweep')}
                    </span>
                  </button>
                  <span className="text-[12px] text-[var(--text-muted)]">
                    {isDemo
                      ? bi('Chế độ Mẫu: mô phỏng chu trình đo Dual Probe cục bộ & Tailscale.', 'Demo Mode: simulates local & Tailscale Dual Probe sweep.')
                      : bi('Kiểm tra trực tiếp HTTP + sức khỏe ngữ nghĩa.', 'Live HTTP + semantic health probes.')}
                  </span>
                </div>
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={bi('Lọc cổng, tên dịch vụ, trạng thái...', 'Filter port, service, status...')}
                  className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] w-full sm:w-60"
                />
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px] min-w-[820px]">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] font-semibold text-[var(--text-muted)]">
                      <th className="py-2.5 px-4">{bi('Cổng & Dịch vụ', 'Port & service')}</th>
                      <th className="py-2.5 px-3">{bi('Vai trò', 'Role')}</th>
                      <th className="py-2.5 px-3">HTTP</th>
                      <th className="py-2.5 px-3">{bi('Sức khỏe ngữ nghĩa', 'Semantic health')}</th>
                      <th className="py-2.5 px-3">{bi('Độ trễ Quét', 'Sweep RTT')}</th>
                      <th className="py-2.5 px-3">{bi('Kiểm tra cục bộ', 'Local probe')}</th>
                      <th className="py-2.5 px-4">{bi('Tailscale', 'Tailscale')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {filteredServices.map((svc) => {
                      const level =
                        svc.semanticStatus === 'ONLINE' || svc.semanticStatus === 'SANDBOX_READ_ONLY'
                          ? 'nominal'
                          : svc.semanticStatus === 'DEGRADED' || svc.semanticStatus === 'ERROR_404'
                            ? 'critical'
                            : 'unknown';
                      const sweep = probeLatencies[svc.id];
                      return (
                        <tr
                          key={svc.id}
                          onClick={() => selectEntity({ type: 'SERVICE', id: svc.id }, true)}
                          className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                        >
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <Server className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                              <span className="font-mono-tech font-bold text-[var(--accent-kicker)]">:{svc.port}</span>
                              <span className="font-semibold text-[var(--text-primary)]">{svc.name}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-[var(--text-secondary)]">{svc.role}</td>
                          <td className="py-2.5 px-3 font-mono-tech tabular-nums text-[var(--text-primary)]">
                            {svc.httpStatus ?? 'N/A'}
                          </td>
                          <td className="py-2.5 px-3">
                            <StatusIndicator label={svc.semanticStatus} level={level} />
                          </td>
                          <td className="py-2.5 px-3 font-mono-tech text-[12px] tabular-nums">
                            {sweep ? (
                              sweep.simulated ? (
                                <span className="text-[var(--status-warn)] font-semibold">
                                  {sweep.statusLabel ?? '[SIMULATED]'} · {sweep.checkedAt}
                                </span>
                              ) : sweep.ms !== null && sweep.ms > 0 ? (
                                <span className="text-[var(--data-emerald)] font-semibold">
                                  {sweep.ms}ms ({sweep.statusLabel ?? 'LIVE'}) · {sweep.checkedAt}
                                </span>
                              ) : (
                                <span className="text-[var(--text-muted)]">
                                  {sweep.statusLabel ?? 'UNREACHABLE'} · {sweep.checkedAt}
                                </span>
                              )
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[12px] text-[var(--text-secondary)] max-w-xs">{svc.localProbe}</td>
                          <td className="py-2.5 px-4 font-mono-tech text-[11.5px] text-[var(--text-muted)]">
                            {svc.tailscaleProbe}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-[var(--border-hairline)]">
                {filteredServices.map((svc) => (
                  <button
                    key={`m-svc-${svc.id}`}
                    type="button"
                    onClick={() => selectEntity({ type: 'SERVICE', id: svc.id }, true)}
                    className="w-full p-4 text-left space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)]">
                        :{svc.port} · HTTP {svc.httpStatus ?? 'N/A'}
                      </span>
                      <StatusIndicator
                        label={svc.semanticStatus}
                        level={svc.semanticStatus === 'ONLINE' ? 'nominal' : svc.semanticStatus === 'NOT_OBSERVED' ? 'unknown' : 'critical'}
                      />
                    </div>
                    <div className="text-[14px] font-bold text-[var(--text-primary)]">{svc.name}</div>
                    <div className="text-[12px] text-[var(--text-secondary)]">{svc.localProbe}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: MERGED B03 6-POLICY FIREWALL, FCFS LOCK REGISTRY & OW09 SIMULATOR */}
          {activeTab === 'SECURITY' && (
            <div className="p-4 sm:p-5 space-y-4">
              {/* Sub-bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'POLICIES', label: bi('6 Chính sách B03 (6)', '6 B03 Policies (6)') },
                      { id: 'LOCKS', label: `${bi('Đăng bộ Khóa tệp FCFS', 'FCFS Lock Registry')} (${locks.length})` },
                      { id: 'CONFLICTS', label: `${bi('Nhật ký Xung đột', 'Conflict Log')} (${conflictLogs.length})` },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSecuritySub(sub.id)}
                      className={`h-8 px-3 rounded-[var(--ui-radius-xs)] text-[12.5px] font-medium border cursor-pointer ${
                        securitySub === sub.id
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
                <span className="text-[12px] text-[var(--data-emerald)] inline-flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-4 h-4" />
                  {bi('Ẩn toàn bộ Fencing Token & bí mật', 'Zero raw tokens or secrets exposed')}
                </span>
              </div>

              {securitySub === 'POLICIES' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {sixPolicies.map((pol) => {
                    const level =
                      pol.status === 'CONFLICT_FAIL_CLOSED'
                        ? 'critical'
                        : pol.status === 'OFF_OBSERVED'
                          ? 'nominal'
                          : 'warning';
                    return (
                      <SpotlightCard
                        key={pol.id}
                        onClick={() => selectEntity({ type: 'BLOCK', id: 'B03' }, true)}
                        className="p-4 space-y-2"
                      >
                        <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                          <span className="font-mono-tech text-[12px] text-[var(--accent-kicker)] mr-1.5">{pol.id}</span>
                          {pol.name}
                        </div>
                        <StatusIndicator label={pol.status} level={level} />
                        <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{pol.detail}</p>
                      </SpotlightCard>
                    );
                  })}
                </div>
              )}

              {securitySub === 'LOCKS' && (
                <div className="space-y-4">
                  {locks.length === 0 ? (
                    <EmptyState
                      title={bi('Hiện có 0 khóa tệp đang giữ (active_locks: 0)', 'Currently 0 active file locks (active_locks: 0)')}
                      description={bi(
                        'Bảng sẽ tự động hiển thị thứ tự FCFS, phạm vi tệp, Work Owner, Actor ID và TTL ngay khi một tác nhân AI nhận lease từ B06.acquire_lease.',
                        'Automatically displays FCFS order, scope path, Work Owner, Actor ID, and TTL once an AI agent acquires a B06 lease.'
                      )}
                      caution={bi(
                        'Cảnh báo OW09: 0 khóa đang mở KHÔNG chứng minh khả năng chống ghi đè. Hãy thử mô phỏng tranh chấp 2 tác nhân bên dưới.',
                        'OW09 caution: 0 active locks does NOT prove overwrite protection. Use the 2-actor contention simulator below.'
                      )}
                    />
                  ) : (
                    <div className="overflow-x-auto border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)]">
                      <table className="w-full text-left border-collapse text-[13px] min-w-[680px]">
                        <thead>
                          <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] font-semibold text-[var(--text-muted)]">
                            <th className="py-2.5 px-3">FCFS #</th>
                            <th className="py-2.5 px-3">{bi('Đường dẫn phạm vi', 'Scope path')}</th>
                            <th className="py-2.5 px-3">{bi('Chủ Work', 'Work owner')}</th>
                            <th className="py-2.5 px-3">{bi('Tác nhân', 'Actor')}</th>
                            <th className="py-2.5 px-3">Fencing</th>
                            <th className="py-2.5 px-3 text-right">TTL</th>
                            <th className="py-2.5 px-3 text-right">{bi('Trạng thái', 'Status')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-hairline)]">
                          {locks.map((l) => (
                            <tr
                              key={l.id}
                              onClick={() => selectEntity({ type: 'LOCK', id: l.id }, true)}
                              className="hover:bg-[var(--bg-hover)] cursor-pointer"
                            >
                              <td className="py-2.5 px-3 font-mono-tech">#{l.fcfsOrder}</td>
                              <td className="py-2.5 px-3 font-mono-tech text-[var(--text-primary)]">{l.scopePath}</td>
                              <td className="py-2.5 px-3 font-mono-tech text-[var(--accent-kicker)]">{l.workOwnerId}</td>
                              <td className="py-2.5 px-3">{l.actorId}</td>
                              <td className="py-2.5 px-3 font-mono-tech text-[var(--text-muted)]">REDACTED</td>
                              <td className="py-2.5 px-3 text-right tabular-nums">{formatNullableMetric(l.ttlSeconds, 's')}</td>
                              <td className="py-2.5 px-3 text-right">
                                <StatusIndicator label={l.status} level={l.status === 'ACTIVE' ? 'accent' : 'warning'} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Interactive OW09 Lock Contention & Stale-Token Simulator */}
                  <div className="p-4 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-3">
                    <div className="text-[13px] font-bold text-[var(--text-primary)]">
                      {bi('Mô phỏng Tranh chấp Khóa FCFS & Từ chối Stale Token (OW09 · B06)', 'Interactive OW09 Lock Contention & Stale-Token Simulator')}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 text-[12px] min-w-0 max-w-full overflow-hidden">
                      <label className="space-y-1 min-w-0 max-w-full block">
                        <span className="text-[var(--text-muted)] font-semibold">{bi('Tác nhân giữ Lease #1', 'Lease Holder #1')}</span>
                        <select
                          value={simActorA}
                          onChange={(e) => setSimActorA(e.target.value)}
                          className="w-full max-w-full min-w-0 truncate h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                        >
                          <option value="ANTIGRAVITY_EXEC">ANTIGRAVITY_EXEC</option>
                          <option value="KILO_EXEC">KILO_EXEC</option>
                          <option value="GEMINI_EXEC">GEMINI_EXEC</option>
                        </select>
                      </label>
                      <label className="space-y-1 min-w-0 max-w-full block">
                        <span className="text-[var(--text-muted)] font-semibold">{bi('Tác nhân ghi thử #2', 'Contending Writer #2')}</span>
                        <select
                          value={simActorB}
                          onChange={(e) => setSimActorB(e.target.value)}
                          className="w-full max-w-full min-w-0 truncate h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                        >
                          <option value="KILO_EXEC">KILO_EXEC</option>
                          <option value="ANTIGRAVITY_EXEC">ANTIGRAVITY_EXEC</option>
                          <option value="OPENCLAW_EXEC">OPENCLAW_EXEC</option>
                        </select>
                      </label>
                      <label className="space-y-1 min-w-0 max-w-full block">
                        <span className="text-[var(--text-muted)] font-semibold">Fencing Token</span>
                        <select
                          value={simTokenMode}
                          onChange={(e) => setSimTokenMode(e.target.value as 'STALE_V2' | 'VALID_V4')}
                          className="w-full max-w-full min-w-0 truncate h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                        >
                          <option value="STALE_V2">STALE_TOKEN (epoch v2 &lt; v4)</option>
                          <option value="VALID_V4">ACTIVE_TOKEN (epoch v4 · holder)</option>
                        </select>
                      </label>
                      <label className="space-y-1 min-w-0 max-w-full block">
                        <span className="text-[var(--text-muted)] font-semibold">{bi('Tệp mục tiêu', 'Target file')}</span>
                        <input
                          type="text"
                          value={simScopeFile}
                          onChange={(e) => setSimScopeFile(e.target.value)}
                          className="w-full h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--text-primary)]"
                        />
                      </label>
                    </div>
                    <div
                      className={`p-3 rounded-[var(--ui-radius-xs)] border text-[12.5px] flex items-center gap-2 font-semibold ${
                        simWriteAllowed
                          ? 'bg-[var(--data-emerald)]/15 border-[var(--data-emerald)]/45 text-[var(--data-emerald)]'
                          : 'bg-[var(--data-coral)]/15 border-[var(--data-coral)]/45 text-[var(--data-coral)]'
                      }`}
                    >
                      {simWriteAllowed ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            {bi(
                              `B06.verify_fenced_write PASS: ${simActorA} giữ lease hợp lệ (v4) được phép ghi ${simScopeFile}; ${simActorB} phải xếp hàng FCFS #2.`,
                              `B06.verify_fenced_write PASS: ${simActorA} holds valid v4 lease on ${simScopeFile}; ${simActorB} queued as FCFS #2.`
                            )}
                          </span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 shrink-0" />
                          <span>
                            {simTokenMode === 'STALE_V2'
                              ? bi(
                                  `CHẶN FAIL-CLOSED (409 STALE_TOKEN): ${simActorB} gửi token cũ (v2 < v4) vào ${simScopeFile} — B06 từ chối ghi đè và đẩy nhật ký kiểm toán.`,
                                  `FAIL-CLOSED REJECT (409 STALE_TOKEN): ${simActorB} submitted stale token (v2 < v4) for ${simScopeFile} — overwrite blocked.`
                                )
                              : bi(
                                  `CẢNH BÁO TRÙNG TÁC NHÂN: Chọn 2 tác nhân khác nhau để mô phỏng tranh chấp khóa FCFS.`,
                                  `SAME ACTOR: Pick two distinct actors to simulate FCFS lock contention.`
                                )}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {securitySub === 'CONFLICTS' && (
                <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)] overflow-hidden">
                  {conflictLogs.map((log) => (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => selectEntity({ type: 'WORK', id: log.workId }, true)}
                      className="w-full p-3.5 text-left hover:bg-[var(--bg-hover)] transition-colors space-y-1 flex flex-col cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-mono-tech text-[12px] text-[var(--text-secondary)]">
                          <strong className="text-[var(--text-primary)]">{log.id}</strong> · {log.type}
                        </span>
                        <StatusIndicator label={log.severity} level={log.severity === 'P0' ? 'critical' : 'warning'} />
                      </div>
                      <p className="text-[13px] text-[var(--text-primary)] leading-relaxed">{log.summary}</p>
                      <div className="text-[12px] text-[var(--text-muted)] flex items-center justify-between">
                        <span>Work: {log.workId} · {formatVietnamTime(log.timestamp)}</span>
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <AuthorityGateBanner
                title={bi('Ranh giới bảo mật & Không cưỡng chế mở khóa', 'Security boundary & no force-release')}
                detail={bi(
                  'Control Center không hiển thị fencing token thô và không gọi POST /health/file-lock/release hoặc /health/kill-switch khi chưa có xác thực máy chủ.',
                  'Raw fencing tokens are redacted, and file-lock release or kill-switch mutations stay Fail-Closed without server authentication.'
                )}
                endpoint="POST /health/file-lock/acquire · /release · /health/kill-switch"
              />
            </div>
          )}

          {/* TAB 3: INCIDENTS & GAPS */}
          {activeTab === 'INCIDENTS_GAPS' && (
            <div className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-5 space-y-3">
                <div className="text-[13px] font-bold text-[var(--text-primary)]">
                  {bi(`Sự cố đang mở (${incidents.length})`, `Open Incidents (${incidents.length})`)}
                </div>
                {incidents.map((inc) => (
                  <SpotlightCard
                    key={inc.id}
                    onClick={() => selectEntity({ type: 'INCIDENT', id: inc.id }, true)}
                    className="p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                        <strong className="font-mono-tech text-[var(--text-primary)]">{inc.id}</strong> · :{inc.servicePort ?? 'N/A'}
                      </span>
                      <StatusIndicator
                        label={`${inc.severity} · ${inc.status}`}
                        level={inc.severity === 'P0' ? 'critical' : 'warning'}
                      />
                    </div>
                    <div className="text-[14px] font-bold text-[var(--text-primary)]">{inc.title}</div>
                    <p className="text-[12.5px] text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">{bi('Nguyên nhân gốc:', 'Root cause:')}</strong> {inc.rootCause}
                    </p>
                    <div className="text-[12px] text-[var(--text-muted)] flex items-center justify-between pt-1">
                      <span>{inc.owner}</span>
                      {inc.gapId && <span className="font-mono-tech text-[var(--accent-kicker)] font-bold">{inc.gapId}</span>}
                    </div>
                  </SpotlightCard>
                ))}
                <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-dashed border-[var(--border-strong)] flex items-start gap-2 text-[12px] text-[var(--text-secondary)]">
                  <Activity className="w-4 h-4 text-[var(--text-muted)] mt-0.5 shrink-0" />
                  <span>
                    {bi(
                      `Cửa sổ kiểm toán ${formatAuditWindowVN(meta.auditWindowUtc)}: hệ thống không vẽ đường xu hướng giả lập từ điểm đo rời rạc.`,
                      `Audit window ${formatAuditWindowVN(meta.auditWindowUtc)}: no synthetic trend curves are fabricated from discrete probes.`
                    )}
                  </span>
                </div>
              </div>

              <div className="xl:col-span-7 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-[13px] font-bold text-[var(--text-primary)]">
                    {bi(`Danh mục Lỗ hổng Kiểm toán GAP01–GAP08 (${filteredGaps.length})`, `Audit Gap Register GAP01–GAP08 (${filteredGaps.length})`)}
                  </div>
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder={bi('Tìm GAP01..GAP08...', 'Search GAP01..GAP08...')}
                    className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] w-full sm:w-52"
                  />
                </div>
                <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-[var(--ui-radius-sm)] overflow-hidden">
                  {filteredGaps.map((gap) => (
                    <button
                      key={gap.id}
                      type="button"
                      onClick={() => selectEntity({ type: 'GAP', id: gap.id }, true)}
                      className="w-full p-3.5 text-left hover:bg-[var(--bg-hover)] transition-colors space-y-1 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-bold text-[var(--text-primary)]">
                          <span className="font-mono-tech text-[12px] text-[var(--accent-kicker)] mr-1.5">{gap.id}</span>
                          {gap.title}
                        </span>
                        <StatusIndicator label={gap.severity} level={gap.severity === 'P0' ? 'critical' : 'warning'} />
                      </div>
                      <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{gap.summary}</p>
                      <div className="font-mono-tech text-[11.5px] text-[var(--text-muted)]">
                        Blocks: {gap.affectedBlocks.join(', ')} · Workflows: {gap.affectedWorkflows.join(', ')}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SYSTEM LOG BUFFER & EXPORTER */}
          {activeTab === 'LOGS' && (
            <div id="m06-log-exporter" data-testid="m06-log-exporter">
              <div className="px-4 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 space-y-3">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  <div className="flex items-center gap-1 flex-wrap" role="group" aria-label={bi('Lọc mức nhật ký', 'Log level filter')}>
                    {(['ALL', 'ERROR', 'WARN', 'INFO', 'DEBUG'] as LogLevelFilter[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        data-testid={`log-level-${lvl}`}
                        onClick={() => setLogLevel(lvl)}
                        className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] font-mono-tech text-[11.5px] border transition-colors cursor-pointer ${
                          logLevel === lvl
                            ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-bold'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {lvl} ({logCountsByLevel[lvl]})
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      data-testid="m06-export-json-btn"
                      onClick={handleExportJson}
                      disabled={filteredLogs.length === 0}
                      className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11.5px] font-bold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40 cursor-pointer"
                    >
                      <FileJson className="w-3.5 h-3.5" />
                      <span>{bi('Xuất JSON', 'Export JSON')} ({filteredLogs.length})</span>
                    </button>
                    <button
                      type="button"
                      data-testid="m06-export-csv-btn"
                      onClick={handleExportCsv}
                      disabled={filteredLogs.length === 0}
                      className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)] font-mono-tech text-[11.5px] font-bold inline-flex items-center gap-1.5 hover:bg-[var(--bg-hover)] disabled:opacity-40 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <span>{bi('Xuất CSV', 'Export CSV')} ({filteredLogs.length})</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                  <label className="md:col-span-3 block space-y-1">
                    <span className="block font-mono-tech text-xs md:text-[11px] uppercase text-[var(--text-muted)]">
                      {bi('Từ thời điểm', 'From')}
                    </span>
                    <input
                      type="datetime-local"
                      data-testid="m06-log-from"
                      value={fromLocal}
                      onChange={(e) => setFromLocal(e.target.value)}
                      className="w-full h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12px] font-mono-tech text-[var(--text-primary)]"
                    />
                  </label>
                  <label className="md:col-span-3 block space-y-1">
                    <span className="block font-mono-tech text-xs md:text-[11px] uppercase text-[var(--text-muted)]">
                      {bi('Đến thời điểm', 'To')}
                    </span>
                    <input
                      type="datetime-local"
                      data-testid="m06-log-to"
                      value={toLocal}
                      onChange={(e) => setToLocal(e.target.value)}
                      className="w-full h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12px] font-mono-tech text-[var(--text-primary)]"
                    />
                  </label>
                  <label className="md:col-span-4 block space-y-1">
                    <span className="block font-mono-tech text-xs md:text-[11px] uppercase text-[var(--text-muted)]">
                      {bi('Tìm mã lỗi, cổng hoặc dịch vụ', 'Search code, port, message')}
                    </span>
                    <input
                      type="text"
                      data-testid="m06-log-search"
                      value={logQuery}
                      onChange={(e) => setLogQuery(e.target.value)}
                      placeholder={bi('VD: 8001, GAP05, DEGRADED...', 'e.g. 8001, GAP05, DEGRADED...')}
                      className="w-full h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
                    />
                  </label>
                  <div className="md:col-span-2 flex items-center gap-1 justify-end">
                    {[15, 60].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => applyTimePreset(m)}
                        className="h-8 px-2 rounded-[var(--ui-radius-xs)] font-mono-tech text-[11px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {m}m
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setLogLevel('ALL');
                        setFromLocal('');
                        setToLocal('');
                        setLogQuery('');
                      }}
                      className="h-8 px-2 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      aria-label={bi('Đặt lại bộ lọc', 'Reset filters')}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {lastExportFeedback && (
                  <div
                    data-testid="m06-export-feedback"
                    className="px-3 py-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[12px] text-[var(--data-emerald)] font-mono-tech flex items-center gap-2"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>{lastExportFeedback}</span>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                {filteredLogs.length === 0 ? (
                  <div className="p-6 text-center text-[13px] text-[var(--text-muted)]">
                    {bi('Không có dòng nhật ký nào khớp bộ lọc hiện tại.', 'No log entries match active filters.')}
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-[12.5px] min-w-[780px]">
                    <thead className="sticky top-0 bg-[var(--bg-canvas)] z-10 border-b border-[var(--border-hairline)]">
                      <tr className="text-[11.5px] font-mono-tech uppercase text-[var(--text-muted)]">
                        <th className="py-2.5 px-4">{bi('Thời gian (UTC+7)', 'Timestamp')}</th>
                        <th className="py-2.5 px-3">{bi('Mức độ', 'Level')}</th>
                        <th className="py-2.5 px-3">{bi('Dịch vụ / Cổng', 'Service / Port')}</th>
                        <th className="py-2.5 px-3">{bi('Mã sự kiện', 'Code')}</th>
                        <th className="py-2.5 px-4">{bi('Nội dung nhật ký', 'Message')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {filteredLogs.slice(0, 24).map((entry) => {
                        const statusLevel =
                          entry.level === 'ERROR'
                            ? 'critical'
                            : entry.level === 'WARN'
                              ? 'warning'
                              : entry.level === 'INFO'
                                ? 'nominal'
                                : 'unknown';
                        return (
                          <tr key={entry.id} className="hover:bg-[var(--bg-hover)] transition-colors">
                            <td className="py-2 px-4 font-mono-tech text-[11.5px] text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                              {formatVietnamTime(entry.timestamp)}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              <StatusIndicator label={entry.level} level={statusLevel} />
                            </td>
                            <td className="py-2 px-3 font-mono-tech text-[12px] text-[var(--text-primary)] whitespace-nowrap">
                              {entry.service}
                              {entry.port ? <span className="text-[var(--accent-kicker)] ml-1">:{entry.port}</span> : null}
                            </td>
                            <td className="py-2 px-3 font-mono-tech text-[11.5px] text-[var(--text-muted)] whitespace-nowrap">
                              {entry.code}
                            </td>
                            <td className="py-2 px-4 text-[var(--text-secondary)] max-w-md truncate" title={entry.message}>
                              {entry.message}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: ANALYTICS */}
          {activeTab === 'ANALYTICS' && (
            <div className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <EditorialDonutCard
                  title={bi('Sức khỏe ngữ nghĩa 10 cổng dịch vụ', 'Semantic health across 10 service ports')}
                  subtitle={bi('8 cổng lắng nghe (gồm DEGRADED & 404) và 2 cổng chưa quan sát.', '8 listening ports (incl. DEGRADED & 404) and 2 unobserved.')}
                  centerValue={services.length}
                  centerLabel={bi('Cổng', 'Ports')}
                  slices={[
                    { label: 'ONLINE / SANDBOX', value: onlineSvc, color: 'var(--data-emerald)' },
                    { label: 'DEGRADED / 404', value: degradedSvc, color: 'var(--data-coral)' },
                    { label: 'NOT_OBSERVED', value: unobservedSvc, color: 'var(--text-muted)' },
                  ]}
                />
                <EditorialDonutCard
                  title={bi('Tuân thủ 6 chính sách tường lửa B03', 'B03 6-policy firewall compliance')}
                  subtitle={bi('1 quan sát Tắt (P6), 3 ở mức hợp đồng, 1 chưa xác minh (P1), 1 xung đột Fail-Closed (P4).', '1 observed Off (P6), 3 contract-only, 1 unverified (P1), 1 Fail-Closed conflict (P4).')}
                  centerValue={6}
                  centerLabel={bi('Chính sách', 'Policies')}
                  slices={[
                    { label: bi('Hợp đồng (Chưa E2E)', 'Contract-only'), value: 3, color: 'var(--data-cyan)' },
                    { label: bi('Quan sát Tắt (P6)', 'Observed Off (P6)'), value: 1, color: 'var(--data-emerald)' },
                    { label: bi('Chưa xác minh (P1)', 'Unverified (P1)'), value: 1, color: 'var(--accent-primary)' },
                    { label: bi('Xung đột Fail-Closed (P4)', 'Conflict Fail-Closed (P4)'), value: 1, color: 'var(--data-coral)' },
                  ]}
                />
              </div>
              <EditorialHorizontalBarsCard
                title={bi('Độ phơi bày công cụ & chỉ báo thực thi', 'Tool exposure drift & runtime counters')}
                subtitle={bi('Đối chiếu năng lực thực tế trên MCP Cloud và tỷ lệ kiểm thử.', 'Actual MCP Cloud exposure vs canonical capabilities.')}
                items={[
                  {
                    id: 'mcp-tools',
                    label: bi('MCP Tools đang phơi bày (13 / 37)', 'MCP exposed tools (13 / 37)'),
                    value: toolExposurePct,
                    maxValue: 100,
                    unit: '%',
                    color: 'var(--accent-primary)',
                    onClick: () => selectEntity({ type: 'GAP', id: 'GAP05' }, true),
                  },
                  {
                    id: 'listening-ports',
                    label: bi('Cổng lắng nghe vật lý (8 / 10)', 'Physical listening ports (8 / 10)'),
                    value: Math.round((services.filter((s) => s.listening).length / services.length) * 100),
                    maxValue: 100,
                    unit: '%',
                    color: 'var(--data-cyan)',
                  },
                  {
                    id: 'latency-oee',
                    label: bi('Độ trễ / OEE (Thiếu chuỗi thời gian)', 'Latency / OEE (No time-series)'),
                    value: null,
                  },
                ]}
              />
            </div>
          )}
        </div>
      </section>

      <OneNextActionStrip
        directive={bi(
          'Truy nguyên nhân gốc Pulse :8001 DEGRADED, đồng bộ 37 MCP Tools và chạy kiểm thử tranh chấp khóa OW09',
          'Diagnose Pulse :8001 DEGRADED, align 37 MCP tools, and run OW09 lock contention test'
        )}
        detail={bi(
          'Đồng thời sửa endpoint :8788/health (đang 404) và xác minh 6 chính sách B03 khớp mã nguồn thực thi.',
          'Also repair :8788/health (404) and confirm all 6 B03 firewall policies match runtime code.'
        )}
        primaryAction={{
          label: bi('Kiểm tra GAP05 (P0)', 'Inspect GAP05 (P0)'),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP05' }, true),
        }}
        secondaryAction={{
          label: bi('Mở Phê duyệt & GP-07', 'Open Decisions & GP-07'),
          onClick: () => navigate('M02_DECISIONS'),
        }}
      />
    </div>
  );
};

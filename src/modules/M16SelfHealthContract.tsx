import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Lock,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  AIOS_BRIDGE_PREFIX,
  AIOS_BRIDGE_TIMEOUT_MS,
  AIOS_SAME_ORIGIN_PROXY_PREFIX,
  AIOS_WORK_STATUS_ENUM,
  UI_ACTION_CONTRACTS,
  classifyTableDisplayState,
  formatTruthMetric,
  makeTruthMetric,
  shouldUseSameOriginProxy,
  type DiagnosticStageHealth,
} from '../adapters/aiosAdapter';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { useI18n } from '../i18n/I18nContext';
import { ReportMasthead, WorkspaceTabBar } from '../components/editorial/EditorialKit';
import { GatusHealthMonitorPanel } from '../components/explorer/GatusHealthMonitorPanel';
import { FreeProvidersFourLightsPanel } from '../components/explorer/FreeProvidersFourLightsPanel';

type M16Tab = 'GATUS' | 'PIPELINES' | 'BUTTONS' | 'TRUTHGUARD';
type ButtonFilter = 'ALL' | 'SICK' | 'DEGRADED' | 'T4';

function getHealthBadgeStyle(health: DiagnosticStageHealth): {
  labelVi: string;
  className: string;
  dotClass: string;
} {
  switch (health) {
    case 'HEALTHY':
      return {
        labelVi: 'KHỎE · LIVE',
        className: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
        dotClass: 'bg-emerald-400',
      };
    case 'MOCK_SIMULATED':
      return {
        labelVi: 'MOCK PREVIEW',
        className: 'border-sky-500/35 bg-sky-500/10 text-sky-300',
        dotClass: 'bg-sky-400',
      };
    case 'DEGRADED':
      return {
        labelVi: 'CẢNH BÁO',
        className: 'border-amber-500/45 bg-amber-500/12 text-amber-300',
        dotClass: 'bg-amber-400',
      };
    case 'SICK':
      return {
        labelVi: 'BỊ BỆNH / KHÓA',
        className: 'border-[var(--data-coral)]/70 bg-[var(--data-coral)]/15 text-[var(--data-coral)]',
        dotClass: 'bg-[var(--data-coral)]',
      };
    default:
      return {
        labelVi: 'UNKNOWN',
        className: 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-muted)]',
        dotClass: 'bg-[var(--text-muted)]',
      };
  }
}

export const M16SelfHealthContract: React.FC = () => {
  const { bi } = useI18n();
  const {
    config,
    connectionBadge,
    lastError,
    lastHealth,
    diagnosticReport,
    isProbing,
    lastReceipt,
    isWriteBlocked,
    updateConfig,
    switchMode,
    testConnection,
    runFullSelfCheck,
    probeSingleAction,
    clearLastReceipt,
  } = useAiosAdapter();

  const [activeTab, setActiveTab] = useState<M16Tab>('GATUS');
  const [buttonFilter, setButtonFilter] = useState<ButtonFilter>('ALL');
  const [probingActionId, setProbingActionId] = useState<string | null>(null);
  const [copiedContract, setCopiedContract] = useState(false);
  const [freeLightsRefreshTick, setFreeLightsRefreshTick] = useState(0);
  const [localProbingKind, setLocalProbingKind] = useState<'diag' | 'conn' | null>(null);
  const [probeFeedback, setProbeFeedback] = useState<{
    kind: 'diag' | 'conn';
    ok: boolean;
    message: string;
    timestampUtc: string;
  } | null>(null);

  const latencyMetric = useMemo(
    () =>
      makeTruthMetric(
        diagnosticReport.bridge_latency_ms,
        diagnosticReport.bridge_reachable ? 'VERIFIED' : 'UNKNOWN',
        diagnosticReport.bridge_reachable ? 'aios_db' : 'unknown',
        diagnosticReport.checked_at_utc,
        'ms'
      ),
    [diagnosticReport]
  );

  const sickMetric = useMemo(
    () =>
      makeTruthMetric(
        diagnosticReport.sick_count,
        diagnosticReport.adapter_mode === 'LIVE' && diagnosticReport.bridge_reachable ? 'VERIFIED' : 'MOCK',
        diagnosticReport.bridge_reachable ? 'aios_db' : 'mock',
        diagnosticReport.checked_at_utc
      ),
    [diagnosticReport]
  );

  const filteredButtons = useMemo(() => {
    return diagnosticReport.button_probes.filter((b) => {
      if (buttonFilter === 'SICK') return b.health === 'SICK';
      if (buttonFilter === 'DEGRADED') return b.health === 'DEGRADED';
      if (buttonFilter === 'T4') return b.authority_level === 'SOVEREIGN_APPROVAL_REQUIRED';
      return true;
    });
  }, [diagnosticReport.button_probes, buttonFilter]);

  const handleProbeButton = async (actionId: string) => {
    setProbingActionId(actionId);
    try {
      await probeSingleAction(actionId);
    } finally {
      setProbingActionId(null);
    }
  };

  const handleRunSelfDiagnostics = async () => {
    if (localProbingKind !== null) return;
    setLocalProbingKind('diag');
    try {
      const report = await runFullSelfCheck();
      const total = report.button_probes.length;
      const healthy = Math.max(0, total - report.sick_count - report.degraded_count);
      const ok = report.sick_count === 0 && (config.mode === 'MOCK' || report.bridge_reachable);
      const ts = new Date().toISOString();
      setProbeFeedback({
        kind: 'diag',
        ok,
        timestampUtc: ts,
        message: bi(
          `Chẩn đoán xong lúc ${ts.slice(11, 19)} UTC · Khỏe ${healthy}/${total} · Cảnh báo ${report.degraded_count} · Lỗi ${report.sick_count}`,
          `Diagnostics finished at ${ts.slice(11, 19)} UTC · Healthy ${healthy}/${total} · Degraded ${report.degraded_count} · Sick ${report.sick_count}`
        ),
      });
    } finally {
      setLocalProbingKind(null);
    }
  };

  const handleTestConnection = async () => {
    if (localProbingKind !== null) return;
    setLocalProbingKind('conn');
    setFreeLightsRefreshTick((n) => n + 1);
    try {
      const res = await testConnection();
      const ts = new Date().toISOString();
      const ok = res.ok && res.source === 'aios_db';
      setProbeFeedback({
        kind: 'conn',
        ok,
        timestampUtc: ts,
        message: ok
          ? bi(
              `Kết nối Bridge LIVE thành công lúc ${ts.slice(11, 19)} UTC (${res.latency_ms ?? '—'}ms)`,
              `Bridge LIVE verified at ${ts.slice(11, 19)} UTC (${res.latency_ms ?? '—'}ms)`
            )
          : bi(
              `Đã kiểm tra Bridge lúc ${ts.slice(11, 19)} UTC · Dự phòng an toàn (${res.error ?? 'Offline'})`,
              `Bridge probed at ${ts.slice(11, 19)} UTC · Safe fallback (${res.error ?? 'Offline'})`
            ),
      });
    } finally {
      setLocalProbingKind(null);
    }
  };

  const contractSummaryObj = useMemo(
    () => ({
      meta: {
        app_name: 'RONSHO-CENTER CONTROL',
        bridge_prefix: AIOS_BRIDGE_PREFIX,
        configured_base_url: config.baseUrl,
        active_mode: config.mode,
        contract_version: '2.1',
        generated_at_utc: diagnosticReport.checked_at_utc,
      },
      data_invariants: {
        unknown_not_equal_zero: true,
        unknown_not_equal_pass: true,
        unknown_display_token: '—',
        status_enum: AIOS_WORK_STATUS_ENUM,
        timezone: 'UTC_ISO8601',
        no_client_generated_work_id: true,
      },
      registered_buttons_count: UI_ACTION_CONTRACTS.length,
      registered_pipelines_count: diagnosticReport.workflow_pipelines.length,
      ui_buttons_and_actions: UI_ACTION_CONTRACTS,
    }),
    [config.baseUrl, config.mode, diagnosticReport.checked_at_utc, diagnosticReport.workflow_pipelines.length]
  );

  const handleDownloadContract = () => {
    const jsonText = JSON.stringify(contractSummaryObj, null, 2);
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aios_adapter_contract.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyContract = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(contractSummaryObj, null, 2));
      setCopiedContract(true);
      window.setTimeout(() => setCopiedContract(false), 1800);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  // Live TruthGuard demonstration examples (EMPTY vs UNKNOWN, null != 0)
  const sampleNullMetric = makeTruthMetric(null, 'UNKNOWN', 'unknown', diagnosticReport.checked_at_utc, 'ms');
  const sampleZeroMetric = makeTruthMetric(0, 'VERIFIED', 'aios_db', diagnosticReport.checked_at_utc, ' lỗi');
  const sampleVerifiedEmpty = classifyTableDisplayState([], 'VERIFIED');
  const sampleUnknownTable = classifyTableDisplayState(null, 'UNKNOWN');

  const connectionLabel =
    connectionBadge === 'LIVE_AIOS_DB'
      ? 'LIVE (AIOS.db)'
      : connectionBadge === 'MOCK_FALLBACK'
        ? 'MOCK (Fallback)'
        : connectionBadge === 'UNKNOWN_OFFLINE'
          ? 'UNKNOWN'
          : 'MOCK Preview';

  const passRulesCount = diagnosticReport.truth_guard_checks.filter((c) => c.status === 'PASS').length;

  return (
    <div className="space-y-4 pb-6" data-testid="m16-self-health-page">
      {/* Slim Sticky Masthead */}
      <ReportMasthead
        title={bi('Sức khỏe & Hợp đồng AIOS', 'Self-Health & AIOS Contract')}
        scope={bi(
          `Gatus 12 dịch vụ sống, tự chẩn đoán ${diagnosticReport.button_probes.length} nút bấm, điểm lỗi 5-Trụ trên 4 quy trình & đồng hồ On-Time SLA.`,
          `Gatus 12 live services, ${diagnosticReport.button_probes.length} button probes, 5-pillar pipeline fault pinpointing & On-Time SLA clock.`
        )}
        summaryText={`RON-SHO Self-Health · Mode=${config.mode} · Badge=${connectionLabel} · Sick=${diagnosticReport.sick_count} · Degraded=${diagnosticReport.degraded_count} · SLA=${diagnosticReport.data_freshness.state}`}
        primaryCta={{
          label:
            localProbingKind === 'diag' || isProbing
              ? bi('Đang quét...', 'Scanning...')
              : bi('Chạy Tự Chẩn đoán', 'Run Self-Diagnostics'),
          onClick: () => void handleRunSelfDiagnostics(),
        }}
        extraActions={
          <div className="flex items-center gap-1.5">
            {probeFeedback && (
              <span
                data-testid="m16-probe-timestamp-badge"
                className={`hidden md:inline-flex items-center gap-1 h-7 px-2 rounded-[var(--ui-radius-xs)] border font-mono-tech text-[10.5px] font-semibold ${
                  probeFeedback.ok
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                }`}
              >
                <Clock className="w-3 h-3 shrink-0" />
                <span>{probeFeedback.timestampUtc.slice(11, 19)} UTC</span>
              </span>
            )}
            <button
              type="button"
              data-testid="m16-download-contract-btn"
              onClick={handleDownloadContract}
              className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-[11.5px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="hidden sm:inline">{bi('Tải Contract JSON', 'Download Contract')}</span>
            </button>
          </div>
        }
      />

      {/* Visual Feedback Toast Badge for Diagnostics / Connection Probe */}
      {probeFeedback && (
        <div
          role="status"
          data-testid="m16-probe-feedback-toast"
          className={`rounded-[var(--ui-radius-sm)] border px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] ${
            probeFeedback.ok
              ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200'
              : 'border-amber-500/45 bg-amber-500/10 text-amber-200'
          }`}
        >
          <span className="inline-flex items-center gap-2 font-mono-tech text-[11.5px] min-w-0">
            {probeFeedback.ok ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span className="truncate">{probeFeedback.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setProbeFeedback(null)}
            className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            {bi('Đóng', 'Dismiss')}
          </button>
        </div>
      )}

      {/* Alert Strip when LIVE Bridge is Offline (READ_ONLY_FALLBACK) */}
      {isWriteBlocked && (
        <div
          data-testid="m16-readonly-fallback-banner"
          className="rounded-[var(--ui-radius-sm)] border border-[var(--data-coral)]/60 bg-[var(--data-coral)]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <ShieldAlert className="w-4 h-4 text-[var(--data-coral)] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-[var(--data-coral)]">
                READ_ONLY_FALLBACK · Bridge ({config.baseUrl}) đang Offline
              </div>
              <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                {bi(
                  'Toàn bộ các nút ghi (Duyệt T4, Tạo Dự án, Điều phối A2A) đã tự động KHÓA để cấm báo "Đã lưu vào AIOS.db" giả. Luồng đọc đang dự phòng an toàn qua MockAdapter.',
                  'All mutation buttons (T4 Verdict, Create Project, A2A Dispatch) are locked to prevent fake AIOS.db writes. Read streams safely fall back to MockAdapter.'
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleTestConnection()}
              disabled={localProbingKind !== null}
              className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--data-coral)] text-white text-[11.5px] font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {localProbingKind === 'conn' ? bi('Đang nối lại...', 'Retrying...') : bi('Thử nối lại Bridge', 'Retry Bridge')}
            </button>
            <button
              type="button"
              onClick={() => switchMode('MOCK')}
              className="h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[11.5px] font-medium text-[var(--text-primary)] cursor-pointer"
            >
              {bi('Về chế độ MOCK', 'Switch to MOCK')}
            </button>
          </div>
        </div>
      )}

      {/* SECTION 1 · 4 TRUTHGUARD HEALTH KPI CARDS (ZERO ?? 0 COERCION) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {/* KPI 1: Bridge Status */}
        <div className="rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3.5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold text-[var(--text-muted)]">
              {bi('Cầu nối AIOS.db', 'AIOS.db Bridge')}
            </span>
            <Activity className="w-4 h-4 text-[var(--accent-primary)]" />
          </div>
          <div>
            <div className="font-mono-tech text-[17px] font-bold text-[var(--text-primary)] tracking-tight">
              {connectionLabel}
            </div>
            <div className="font-mono-tech text-[11px] text-[var(--text-muted)] mt-1 flex items-center justify-between">
              <span>RTT: {formatTruthMetric(latencyMetric)}</span>
              <span className="truncate max-w-[150px]">{config.baseUrl.replace(/^https?:\/\//, '')}</span>
            </div>
          </div>
        </div>

        {/* KPI 2: Data Freshness On-Time Clock */}
        <div
          className={`rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border p-3.5 flex flex-col justify-between gap-2 ${
            diagnosticReport.data_freshness.state === 'STALE'
              ? 'border-amber-500/50'
              : diagnosticReport.data_freshness.state === 'UNKNOWN'
                ? 'border-[var(--border-strong)]'
                : 'border-[var(--border-hairline)]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold text-[var(--text-muted)]">
              {bi('Đồng hồ Dữ liệu On-Time', 'Data On-Time Clock')}
            </span>
            <Clock className="w-4 h-4 text-[var(--data-cyan)]" />
          </div>
          <div>
            <div
              className={`font-mono-tech text-[17px] font-bold tracking-tight ${
                diagnosticReport.data_freshness.state === 'ON_TIME'
                  ? 'text-emerald-400'
                  : diagnosticReport.data_freshness.state === 'STALE'
                    ? 'text-amber-400'
                    : 'text-[var(--text-muted)]'
              }`}
            >
              {diagnosticReport.data_freshness.state === 'ON_TIME'
                ? 'ON-TIME'
                : diagnosticReport.data_freshness.state === 'STALE'
                  ? 'STALE (TRỄ)'
                  : 'UNKNOWN'}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
              {diagnosticReport.data_freshness.labelVi}
            </div>
          </div>
        </div>

        {/* KPI 3: Sick / Locked Buttons & Steps */}
        <div
          data-testid="m16-sick-kpi-card"
          className={`rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border p-3.5 flex flex-col justify-between gap-2 ${
            diagnosticReport.sick_count > 0
              ? 'border-[var(--data-coral)]/70 bg-[var(--data-coral)]/[0.05]'
              : 'border-[var(--border-hairline)]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold text-[var(--text-muted)]">
              {bi('Điểm Bị Bệnh / Khóa', 'Sick / Locked Points')}
            </span>
            {diagnosticReport.sick_count > 0 ? (
              <AlertTriangle className="w-4 h-4 text-[var(--data-coral)]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            )}
          </div>
          <div>
            <div
              className={`font-mono-tech text-[22px] font-bold leading-none tabular-nums ${
                diagnosticReport.sick_count > 0 ? 'text-[var(--data-coral)]' : 'text-emerald-400'
              }`}
            >
              {formatTruthMetric(sickMetric)}
            </div>
            <div className="font-mono-tech text-[11px] text-[var(--text-muted)] mt-1.5">
              {bi('Cảnh báo', 'Warn')}: {diagnosticReport.degraded_count} · {bi('Ổn định', 'OK')}:{' '}
              {diagnosticReport.healthy_count}
            </div>
          </div>
        </div>

        {/* KPI 4: TruthGuard Invariants */}
        <div className="rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3.5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold text-[var(--text-muted)]">
              {bi('Luật Dữ liệu Sự thật', 'TruthGuard Compliance')}
            </span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <div className="font-mono-tech text-[17px] font-bold text-[var(--text-primary)] tabular-nums">
              {passRulesCount} / {diagnosticReport.truth_guard_checks.length} PASS
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
              UNKNOWN ≠ 0 · EMPTY ≠ UNKNOWN · No WRK-*
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2 · BRIDGE ADAPTER CONTROL BAR */}
      <section className="rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[13px] font-bold text-[var(--text-primary)]">
              {bi('Cấu hình Cầu nối RON-SHO HTTP Bridge', 'RON-SHO HTTP Bridge Configuration')}
            </div>
            <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
              {shouldUseSameOriginProxy()
                ? `Same-Origin Proxy: ${AIOS_SAME_ORIGIN_PROXY_PREFIX}/* → ${AIOS_BRIDGE_PREFIX}/* · Timeout: ${AIOS_BRIDGE_TIMEOUT_MS}ms (Auto-retry ×1)`
                : `Endpoint Prefix: ${AIOS_BRIDGE_PREFIX} · Timeout: ${AIOS_BRIDGE_TIMEOUT_MS}ms (Auto-retry ×1) · Zero raw SQL from Frontend`}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5">
              <button
                type="button"
                data-testid="m16-mode-mock"
                onClick={() => switchMode('MOCK')}
                className={`px-3 py-1 font-mono-tech text-[11px] font-bold rounded-[var(--ui-radius-xs)] cursor-pointer ${
                  config.mode === 'MOCK'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                MOCK
              </button>
              <button
                type="button"
                data-testid="m16-mode-live"
                onClick={() => switchMode('LIVE')}
                className={`px-3 py-1 font-mono-tech text-[11px] font-bold rounded-[var(--ui-radius-xs)] cursor-pointer ${
                  config.mode === 'LIVE'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                LIVE (AIOS.db)
              </button>
            </div>
            <button
              type="button"
              data-testid="m16-test-conn-btn"
              onClick={() => void handleTestConnection()}
              disabled={localProbingKind !== null}
              className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${localProbingKind === 'conn' || isProbing ? 'animate-spin' : ''}`}
              />
              <span>
                {localProbingKind === 'conn'
                  ? bi('Đang kiểm tra...', 'Testing...')
                  : 'Test Connection'}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <label className="md:col-span-5 block">
            <span className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
              Bridge Base URL
            </span>
            <input
              type="url"
              value={config.baseUrl}
              onChange={(e) => updateConfig({ baseUrl: e.target.value })}
              placeholder="http://127.0.0.1:8001"
              className="w-full h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] outline-none font-mono-tech text-[11.5px] text-[var(--text-primary)]"
            />
          </label>
          <label className="md:col-span-3 block">
            <span className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
              X-API-Key (Local Bridge)
            </span>
            <input
              type="password"
              autoComplete="off"
              value={config.apiKey}
              onChange={(e) => updateConfig({ apiKey: e.target.value })}
              placeholder="Tùy chọn"
              className="w-full h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] outline-none font-mono-tech text-[11.5px] text-[var(--text-primary)]"
            />
          </label>
          <label className="md:col-span-2 block">
            <span className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
              Bearer Token
            </span>
            <input
              type="password"
              autoComplete="off"
              value={config.bearerToken}
              onChange={(e) => updateConfig({ bearerToken: e.target.value })}
              placeholder="Tùy chọn"
              className="w-full h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] outline-none font-mono-tech text-[11.5px] text-[var(--text-primary)]"
            />
          </label>
          <label className="md:col-span-2 block">
            <span className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
              {bi('Ngưỡng SLA (giây)', 'SLA Threshold (s)')}
            </span>
            <select
              value={config.staleThresholdSeconds}
              onChange={(e) => updateConfig({ staleThresholdSeconds: Number(e.target.value) })}
              className="w-full h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] outline-none font-mono-tech text-[11.5px] text-[var(--text-primary)]"
            >
              <option value={60}>60s (Realtime)</option>
              <option value={300}>300s (Chuẩn 5p)</option>
              <option value={900}>900s (15 phút)</option>
            </select>
          </label>
        </div>

        {lastHealth?.ok && lastHealth.source === 'aios_db' && (
          <div
            data-testid="m16-bridge-verified-strip"
            className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/35 rounded-[var(--ui-radius-xs)] px-3 py-2"
          >
            <span className="truncate">
              LIVE VERIFIED · Bridge {lastHealth.data?.bridge_version ?? 'v2'} · DB:{' '}
              {lastHealth.data?.db_path ?? 'AIOS.db'} · WAL={lastHealth.data?.db_wal_mode ? 'ON' : 'OFF'}
            </span>
            {config.mode === 'MOCK' && (
              <button
                type="button"
                onClick={() => switchMode('LIVE')}
                className="h-6 px-2.5 rounded-[var(--ui-radius-xs)] bg-emerald-500 text-black font-bold text-[10.5px] hover:opacity-90 cursor-pointer shrink-0"
              >
                {bi('Chuyển sang LIVE ngay', 'Switch to LIVE now')}
              </button>
            )}
          </div>
        )}

        {lastError && (
          <div className="font-mono-tech text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/30 rounded-[var(--ui-radius-xs)] px-3 py-1.5">
            {lastError}
          </div>
        )}
      </section>

      {/* SECTION 2B · B05 FREE PROVIDERS 4-LIGHTS STATUS (READ-ONLY BRIDGE :8001) */}
      <FreeProvidersFourLightsPanel variant="full" refreshSignal={freeLightsRefreshTick} />

      {/* SECTION 3 · WORKSPACE TABS */}
      <WorkspaceTabBar
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as M16Tab)}
        tabs={[
          {
            id: 'GATUS',
            label: bi('Gatus & 12 Dịch vụ Sống', 'Gatus & 12 Live Services'),
            count: 12,
          },
          {
            id: 'PIPELINES',
            label: bi('Luồng Quy trình & Điểm Lỗi (4)', '5-Pillar Pipelines (4)'),
          },
          {
            id: 'BUTTONS',
            label: bi(`Sức khỏe Từng Nút Bấm (${diagnosticReport.button_probes.length})`, `Button Health (${diagnosticReport.button_probes.length})`),
          },
          {
            id: 'TRUTHGUARD',
            label: bi('Luật TruthGuard & Hợp đồng JSON', 'TruthGuard & Contract JSON'),
          },
        ]}
      />

      {/* TAB 0 · GATUS HEALTH MONITOR & 12 LIVE SERVICES (:8767 + :8768 + :8809) */}
      {activeTab === 'GATUS' && <GatusHealthMonitorPanel />}

      {/* TAB 1 · 4 END-TO-END WORKFLOW PIPELINES (5 PILLARS EACH) */}
      {activeTab === 'PIPELINES' && (
        <section className="space-y-3" data-testid="m16-pipelines-panel">
          {diagnosticReport.workflow_pipelines.map((wf) => {
            const wfBadge = getHealthBadgeStyle(wf.overall_health);
            const hasFault = wf.overall_health === 'SICK' || wf.overall_health === 'DEGRADED';
            return (
              <article
                key={wf.pipeline_id}
                data-testid={`pipeline-card-${wf.pipeline_id}`}
                className={`rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border p-4 space-y-3 ${
                  wf.overall_health === 'SICK'
                    ? 'border-[var(--data-coral)]/70'
                    : wf.overall_health === 'DEGRADED'
                      ? 'border-amber-500/50'
                      : 'border-[var(--border-hairline)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-[10.5px] font-bold px-1.5 py-0.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--accent-kicker)]">
                        {wf.pipeline_id}
                      </span>
                      <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                        {wf.domain}
                      </span>
                      <h3 className="text-[14px] font-bold text-[var(--text-primary)] truncate">
                        {wf.name_vi}
                      </h3>
                    </div>
                    <p
                      className={`text-[12px] mt-1 ${
                        hasFault ? 'text-[var(--data-coral)] font-medium' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {wf.summary_vi}
                    </p>
                  </div>
                  <span
                    className={`h-6 px-2.5 rounded-full border font-mono-tech text-[10px] font-bold inline-flex items-center gap-1.5 shrink-0 ${wfBadge.className}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${wfBadge.dotClass}`} />
                    {wfBadge.labelVi}
                  </span>
                </div>

                {/* 5-Pillar Horizontal Step Chain */}
                <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                  {wf.steps.map((step) => {
                    const stepBadge = getHealthBadgeStyle(step.health);
                    const isFaultNode = step.health === 'SICK' || step.health === 'DEGRADED';
                    return (
                      <div
                        key={`${wf.pipeline_id}-s${step.step_index}`}
                        className={`rounded-[var(--ui-radius-xs)] border p-2.5 flex flex-col justify-between gap-1.5 transition-colors ${
                          step.health === 'SICK'
                            ? 'border-[var(--data-coral)] bg-[var(--data-coral)]/10'
                            : step.health === 'DEGRADED'
                              ? 'border-amber-500/60 bg-amber-500/8'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono-tech text-[10px] font-bold text-[var(--text-primary)]">
                            {step.step_index}. {step.pillar_name}
                          </span>
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${stepBadge.dotClass} ${
                              isFaultNode ? 'animate-pulse' : ''
                            }`}
                            title={stepBadge.labelVi}
                          />
                        </div>
                        <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                          {step.endpoint_or_target}
                        </div>
                        <div className="text-[11.5px] leading-snug text-[var(--text-secondary)]">
                          {step.detail_vi}
                        </div>
                        <div className="pt-1 border-t border-[var(--border-hairline)]/60 flex items-center justify-between font-mono-tech text-[9.5px]">
                          <span className="text-[var(--text-muted)]">{step.truth_state}</span>
                          <span
                            className={
                              step.health === 'SICK'
                                ? 'text-[var(--data-coral)] font-bold'
                                : step.health === 'DEGRADED'
                                  ? 'text-amber-300 font-bold'
                                  : 'text-[var(--text-muted)]'
                            }
                          >
                            {step.health === 'SICK'
                              ? 'LỖI TẠI ĐÂY'
                              : step.health === 'DEGRADED'
                                ? 'CẢNH BÁO'
                                : step.health === 'HEALTHY'
                                  ? 'OK'
                                  : 'MOCK'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* TAB 2 · PER-BUTTON HEALTH MATRIX (19 UI ACTIONS) */}
      {activeTab === 'BUTTONS' && (
        <section className="space-y-3" data-testid="m16-buttons-panel">
          {/* Last Action Receipt (Executed != Verified != Accepted) */}
          {lastReceipt && (
            <div
              data-testid="m16-last-receipt"
              className={`rounded-[var(--ui-radius-sm)] border p-3.5 flex flex-wrap items-start justify-between gap-3 ${
                lastReceipt.blocked_reason
                  ? 'border-[var(--data-coral)]/60 bg-[var(--data-coral)]/10'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
              }`}
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)]">
                    {lastReceipt.action_id}
                  </span>
                  <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
                    Executed: {lastReceipt.executed ? 'YES' : 'NO'}
                  </span>
                  <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
                    Verified: {lastReceipt.verified ? 'YES' : 'NO'}
                  </span>
                  <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
                    Accepted (T4): {lastReceipt.accepted ? 'YES' : 'NO'}
                  </span>
                  {lastReceipt.blocked_reason && (
                    <span className="font-mono-tech text-[10px] font-bold px-1.5 py-0.5 rounded-[4px] bg-[var(--data-coral)] text-white">
                      {lastReceipt.blocked_reason}
                    </span>
                  )}
                </div>
                <div className="text-[12.5px] text-[var(--text-primary)]">{lastReceipt.message}</div>
              </div>
              <button
                type="button"
                onClick={clearLastReceipt}
                aria-label={bi('Đóng biên lai', 'Dismiss receipt')}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Filter Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['ALL', `Tất cả (${diagnosticReport.button_probes.length})`],
                  [
                    'SICK',
                    `Bị bệnh / Khóa (${diagnosticReport.button_probes.filter((b) => b.health === 'SICK').length})`,
                  ],
                  [
                    'DEGRADED',
                    `Fallback (${diagnosticReport.button_probes.filter((b) => b.health === 'DEGRADED').length})`,
                  ],
                  [
                    'T4',
                    `Cần Ron T4 (${diagnosticReport.button_probes.filter((b) => b.authority_level === 'SOVEREIGN_APPROVAL_REQUIRED').length})`,
                  ],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setButtonFilter(id)}
                  className={`h-7 px-2.5 rounded-[var(--ui-radius-xs)] border font-mono-tech text-[11px] font-semibold cursor-pointer transition-colors ${
                    buttonFilter === id
                      ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
              {bi('Nhấn "Thử nút" để kiểm tra biên lai thật qua Adapter', 'Click "Probe" to verify live ActionReceipt via Adapter')}
            </span>
          </div>

          {/* Button Health Ledger: Mobile Card List (< md) + Desktop Table (md+) */}
          <div className="md:hidden space-y-2.5">
            {filteredButtons.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-8 text-center text-[13px] text-[var(--text-muted)]">
                {bi('Không có bản ghi khớp bộ lọc hiện tại.', 'No button probes match the current filter.')}
              </div>
            ) : (
              filteredButtons.map((btn) => {
                const badge = getHealthBadgeStyle(btn.health);
                return (
                  <div
                    key={btn.action_id}
                    className={`rounded-xl border border-[var(--border-hairline)] p-3.5 space-y-2 ${
                      btn.health === 'SICK' ? 'bg-[var(--data-coral)]/[0.06]' : 'bg-[var(--bg-surface)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">{btn.button_label}</div>
                        <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">{btn.screen_location}</div>
                      </div>
                      <span className={`shrink-0 h-6 px-2.5 rounded-full border font-mono-tech text-[10px] font-bold inline-flex items-center gap-1.5 ${badge.className}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`} />
                        {badge.labelVi}
                      </span>
                    </div>
                    <div className="text-[12.5px] text-[var(--text-secondary)]">{btn.detail_vi}</div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]/60">
                      <span className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
                        <strong className="text-[var(--accent-kicker)] mr-1">{btn.method}</strong>
                        {btn.endpoint}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleProbeButton(btn.action_id)}
                        disabled={probingActionId === btn.action_id}
                        className="h-9 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <Play className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                        <span>{probingActionId === btn.action_id ? '...' : bi('Thử nút', 'Probe')}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  <th className="py-2.5 px-3">{bi('Mã & Nút bấm', 'Action & Button')}</th>
                  <th className="py-2.5 px-3">{bi('Màn hình', 'Screen')}</th>
                  <th className="py-2.5 px-3">{bi('Endpoint Hợp đồng', 'Contract Endpoint')}</th>
                  <th className="py-2.5 px-3">{bi('Thẩm quyền', 'Authority')}</th>
                  <th className="py-2.5 px-3">{bi('Sức khỏe', 'Health')}</th>
                  <th className="py-2.5 px-3 text-right">{bi('Kiểm thử', 'Probe')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] text-[12px]">
                {filteredButtons.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[var(--text-muted)]">
                      {bi('Không có bản ghi khớp bộ lọc hiện tại.', 'No button probes match the current filter.')}
                    </td>
                  </tr>
                ) : (
                  filteredButtons.map((btn) => {
                    const badge = getHealthBadgeStyle(btn.health);
                    return (
                      <tr
                        key={btn.action_id}
                        className={
                          btn.health === 'SICK'
                            ? 'bg-[var(--data-coral)]/[0.06] hover:bg-[var(--data-coral)]/[0.1]'
                            : 'hover:bg-[var(--bg-hover)]/60'
                        }
                      >
                        <td className="py-2.5 px-3 align-top">
                          <div className="font-semibold text-[var(--text-primary)]">{btn.button_label}</div>
                          <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-0.5">
                            {btn.action_id}
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            {btn.detail_vi}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 align-top text-[11.5px] text-[var(--text-secondary)] whitespace-nowrap">
                          {btn.screen_location}
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <span className="font-mono-tech text-[10.5px] text-[var(--text-primary)]">
                            <span className="font-bold text-[var(--accent-kicker)] mr-1">{btn.method}</span>
                            {btn.endpoint}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 align-top whitespace-nowrap">
                          {btn.authority_level === 'SOVEREIGN_APPROVAL_REQUIRED' ? (
                            <span className="inline-flex items-center gap-1 font-mono-tech text-[10px] font-bold text-[var(--accent-kicker)]">
                              <Lock className="w-3 h-3" />
                              RON T4
                            </span>
                          ) : btn.authority_level === 'MUTATION_SAFE' ? (
                            <span className="font-mono-tech text-[10px] text-amber-300">MUTATION</span>
                          ) : (
                            <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">READ_ONLY</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 align-top whitespace-nowrap">
                          <span
                            className={`h-5 px-2 rounded-full border font-mono-tech text-[9.5px] font-bold inline-flex items-center gap-1.5 ${badge.className}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`} />
                            {badge.labelVi}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            data-testid={`probe-btn-${btn.action_id}`}
                            onClick={() => void handleProbeButton(btn.action_id)}
                            disabled={probingActionId === btn.action_id}
                            className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Play className="w-3 h-3 text-[var(--accent-primary)]" />
                            <span>{probingActionId === btn.action_id ? '...' : bi('Thử nút', 'Probe')}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3 · TRUTHGUARD INVARIANTS & CONTRACT JSON */}
      {activeTab === 'TRUTHGUARD' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4" data-testid="m16-truthguard-panel">
          {/* Left: 5 Live Rules + Semantic Proofs */}
          <div className="lg:col-span-6 space-y-3">
            <div className="rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-2.5">
              <div className="text-[13px] font-bold text-[var(--text-primary)]">
                {bi('5 Bất biến TruthGuard Đang Siết Chặt', '5 Enforced TruthGuard Invariants')}
              </div>
              <div className="space-y-2">
                {diagnosticReport.truth_guard_checks.map((rule) => (
                  <div
                    key={rule.id}
                    className="rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-[var(--text-primary)]">
                        <span className="font-mono-tech text-[10.5px] text-[var(--accent-kicker)] mr-1.5">
                          {rule.id}
                        </span>
                        {rule.rule_name}
                      </div>
                      <p className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">{rule.detail_vi}</p>
                    </div>
                    <span
                      className={`font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded-[4px] shrink-0 ${
                        rule.status === 'PASS'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                          : rule.status === 'WARN'
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-strong)]'
                      }`}
                    >
                      {rule.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Proof Card: UNKNOWN != 0 & EMPTY != UNKNOWN */}
            <div className="rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-2.5">
              <div className="text-[13px] font-bold text-[var(--text-primary)]">
                {bi('Minh chứng Tách bạch Ngữ nghĩa (Live)', 'Live Semantic Separation Proof')}
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-[11.5px]">
                <div className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                  <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">value: null · UNKNOWN</div>
                  <div className="font-mono-tech text-[18px] font-bold text-[var(--text-primary)] mt-0.5">
                    {formatTruthMetric(sampleNullMetric)}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">Không bao giờ hiển thị "0"</div>
                </div>
                <div className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                  <div className="font-mono-tech text-[10px] text-emerald-400">value: 0 · VERIFIED</div>
                  <div className="font-mono-tech text-[18px] font-bold text-emerald-300 mt-0.5">
                    {formatTruthMetric(sampleZeroMetric)}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">Số 0 thật từ AIOS.db</div>
                </div>
                <div className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                  <div className="font-mono-tech text-[10px] text-emerald-400">rows: [] · VERIFIED</div>
                  <div className="font-semibold text-[var(--text-primary)] mt-1">
                    {sampleVerifiedEmpty.labelVi}
                  </div>
                </div>
                <div className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                  <div className="font-mono-tech text-[10px] text-amber-300">rows: null · UNKNOWN</div>
                  <div className="font-semibold text-amber-300 mt-1">{sampleUnknownTable.labelVi}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Contract JSON Preview */}
          <div className="lg:col-span-6 rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[13px] font-bold text-[var(--text-primary)]">
                  aios_adapter_contract.json (v2.1)
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {bi('Hợp đồng đầu nối chuẩn gửi trực tiếp cho đội Backend RON-SHO', 'Canonical integration contract ready for RON-SHO Backend team')}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyContract()}
                  className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedContract ? bi('Đã chép', 'Copied') : bi('Sao chép', 'Copy')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadContract}
                  className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>JSON</span>
                </button>
              </div>
            </div>
            <pre className="flex-1 max-h-[420px] overflow-auto rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3 font-mono-tech text-[10.5px] leading-relaxed text-[var(--text-secondary)]">
              {JSON.stringify(contractSummaryObj, null, 2)}
            </pre>
          </div>
        </section>
      )}
    </div>
  );
};

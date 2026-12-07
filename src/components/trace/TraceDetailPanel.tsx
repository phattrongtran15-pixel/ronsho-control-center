import React, { useMemo, useState } from 'react';
import {
  SfArrowClockwise,
  SfChecklist,
  SfCheckmark,
  SfCheckmarkCircle,
  SfDocDiff,
  SfDocOnDoc,
  SfExclamationTriangle,
  SfFilterCircle,
  SfTerminal,
  SfXmarkCircle,
} from '../icons/AppleSymbols';
import {
  buildOperationalExplanationVi,
  evaluateTraceCompliance,
} from '../../data/agentLiveTrace';
import type { AgentTraceRecord, TraceLifecycleStage } from '../../types/agentLiveTrace';

const STAGES: { stage: TraceLifecycleStage; label: string }[] = [
  { stage: 1, label: '1. Làm' },
  { stage: 2, label: '2. Xong' },
  { stage: 3, label: '3. Kiểm định' },
  { stage: 4, label: '4. Chốt' },
];

type OpsResultView = 'COMPLIANCE' | 'DIFF' | 'JSON';

interface TraceDetailPanelProps {
  trace: AgentTraceRecord | null;
  onFilterByWorkId: (workId: string) => void;
  onInspectA2A?: (trace: AgentTraceRecord) => void;
  onClose?: () => void;
}

export const TraceDetailPanel: React.FC<TraceDetailPanelProps> = ({
  trace,
  onFilterByWorkId,
  onInspectA2A,
  onClose,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [opsView, setOpsView] = useState<OpsResultView>('COMPLIANCE');
  const [auditRunCount, setAuditRunCount] = useState(0);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [recheckedRules, setRecheckedRules] = useState<Record<string, string>>({});

  const compliance = useMemo(
    () => (trace ? evaluateTraceCompliance(trace) : null),
    [trace]
  );

  if (!trace || !compliance) {
    return null;
  }

  const explanationVi = buildOperationalExplanationVi(trace);

  const nowTimeLabel = () => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
      now.getSeconds()
    ).padStart(2, '0')}`;
  };

  const copyValue = (label: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(label);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleRunLiveAudit = () => {
    setAuditRunCount((c) => c + 1);
    setLastCheckedAt(nowTimeLabel());
    setOpsView('COMPLIANCE');
  };

  const handleRecheckSingleRule = (code: string) => {
    const ts = nowTimeLabel();
    setRecheckedRules((prev) => ({ ...prev, [code]: ts }));
    setAuditRunCount((c) => c + 1);
    setLastCheckedAt(ts);
  };

  const handleCopyAuditReceipt = () => {
    const receipt = [
      `RON-SHO TRACE AUDIT · ${trace.trace_id}`,
      `AI: ${trace.ai_source} (${trace.id_ai}) | ENV: ${trace.env} | WORK: ${trace.work_id}`,
      `Verdict: ${compliance.verdict} (${compliance.passedCount}/${compliance.totalChecks} · ${compliance.scorePct}%)`,
      ...compliance.checks.map((c) => `- [${c.passed ? 'PASS' : c.severity}] ${c.code}: ${c.detailVi}`),
    ].join('\n');
    copyValue('AUDIT_RECEIPT', receipt);
  };

  const statusBadgeStyle =
    trace.status === 'SUCCESS'
      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
      : trace.status === 'RUNNING'
        ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
        : trace.status === 'BLOCKED'
          ? 'border-orange-500/50 bg-orange-500/15 text-orange-700 dark:text-orange-300'
          : 'border-rose-500/50 bg-rose-500/15 text-rose-700 dark:text-rose-400';

  const statusVi =
    trace.status === 'SUCCESS'
      ? 'Hoàn tất'
      : trace.status === 'RUNNING'
        ? 'Đang chạy'
        : trace.status === 'BLOCKED'
          ? 'Bị chặn'
          : 'Lỗi';

  const stageStatusVi =
    trace.lifecycle_stage >= 4
      ? 'Đã chốt'
      : trace.lifecycle_stage === 3
        ? 'Kiểm định'
        : 'Đang làm';

  const verdictLabel =
    compliance.verdict === 'PASS'
      ? 'ĐẠT'
      : compliance.verdict === 'WARN'
        ? 'CẢNH BÁO'
        : 'CHẶN';

  const verdictBadgeClass =
    compliance.verdict === 'PASS'
      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
      : compliance.verdict === 'WARN'
        ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
        : 'border-rose-500/50 bg-rose-500/15 text-rose-700 dark:text-rose-400';

  const diffLines = trace.unified_diff ? trace.unified_diff.split('\n') : [];

  return (
    <section
      aria-label="Kiểm tra chi tiết bản ghi Trace"
      data-testid="trace-detail-panel"
      className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-strong)] p-2.5 shadow-lg"
    >
      {/* 3-CARD LAYOUT (3 + 4 + 5 cols) — Card 3 'Vận hành' co-locates all execution buttons directly beside live results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch">
        {/* THẺ 1 · 1. NHÀ AI (3 cols) */}
        <div
          data-testid="trace-detail-card-1"
          className="lg:col-span-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3 flex flex-col justify-between gap-2.5 min-w-0"
        >
          <div className="space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-hairline)]">
              <span className="font-mono-tech text-[11px] font-bold tracking-[0.04em] text-sky-600 dark:text-sky-400 truncate">
                1. NHÀ AI
              </span>
              <span className="px-1.5 py-0.5 rounded font-mono-tech text-[10px] font-bold border border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                {trace.ai_source}
              </span>
            </div>

            <dl className="space-y-1.5 text-[11.5px]">
              <div className="grid grid-cols-[64px_1fr] items-center gap-1.5">
                <dt className="text-[var(--text-muted)]">Môi trường</dt>
                <dd>
                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-tech text-[10px] font-bold text-[var(--text-primary)]">
                    {trace.env}
                  </span>
                </dd>
              </div>
              <div className="grid grid-cols-[64px_1fr] items-center gap-1.5">
                <dt className="text-[var(--text-muted)]">Actor</dt>
                <dd className="flex items-center gap-1 min-w-0">
                  <span
                    className={`font-mono-tech text-[11px] font-bold truncate ${
                      trace.actor_id === 'UNKNOWN'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-sky-600 dark:text-sky-400'
                    }`}
                    title={trace.actor_id}
                  >
                    {trace.actor_id}
                  </span>
                  <button
                    type="button"
                    data-testid="copy-actor-btn"
                    onClick={() => copyValue('ACTOR', trace.actor_id)}
                    title="Sao chép Actor ID"
                    aria-label="Sao chép Actor ID"
                    className="h-5 px-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                  >
                    {copiedKey === 'ACTOR' ? (
                      <SfCheckmark size={10} className="text-emerald-500" />
                    ) : (
                      <SfDocOnDoc size={10} />
                    )}
                  </button>
                </dd>
              </div>
              <div className="grid grid-cols-[64px_1fr] items-start gap-1.5">
                <dt className="text-[var(--text-muted)]">Phiên</dt>
                <dd className="text-[11.5px] font-semibold text-[var(--text-primary)] leading-snug line-clamp-2 break-words" title={trace.chat_name}>
                  {trace.chat_name}
                </dd>
              </div>
              <div className="grid grid-cols-[64px_1fr] items-center gap-1.5">
                <dt className="text-[var(--text-muted)]">Nguồn</dt>
                <dd className="font-mono-tech text-[11px] text-[var(--text-secondary)] truncate" title={trace.gateway_label}>
                  {trace.gateway_label}
                </dd>
              </div>
              <div className="grid grid-cols-[64px_1fr] items-center gap-1.5">
                <dt className="text-[var(--text-muted)]">Lúc</dt>
                <dd className="font-mono-tech text-[11px] font-semibold tabular-nums text-[var(--text-primary)]">
                  {trace.time_display} · {trace.duration_ms !== null ? `${trace.duration_ms}ms` : '—'}
                </dd>
              </div>
            </dl>

            {/* Concise Plain-Vietnamese Summary */}
            <div className="rounded-md border border-sky-500/40 bg-sky-500/8 p-2 space-y-1 overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold text-sky-600 dark:text-sky-400">
                  Diễn giải
                </span>
                <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-300 shrink-0">
                  {statusVi}
                </span>
              </div>
              <p
                data-testid="trace-detail-explanation-vi"
                className="text-[11.5px] text-[var(--text-primary)] leading-relaxed break-words [overflow-wrap:anywhere]"
              >
                {explanationVi}
              </p>
            </div>

            {compliance.aiHouseAnomalies.length > 0 && (
              <div className="rounded-md border border-rose-500/50 bg-rose-500/10 p-2 space-y-1">
                {compliance.aiHouseAnomalies.map((an) => (
                  <div key={an.code} className="text-[11px] leading-snug text-rose-700 dark:text-rose-200">
                    <span className="inline-block mr-1 px-1 py-0.2 rounded font-mono-tech text-[9.5px] font-bold border border-rose-500/60 bg-rose-500/20">
                      {an.code}
                    </span>
                    <span>{an.detailVi}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* THẺ 2 · 2. RON-SHO (4 cols) */}
        <div
          data-testid="trace-detail-card-2"
          className="lg:col-span-4 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3 flex flex-col justify-between gap-2.5 min-w-0"
        >
          <div className="space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-hairline)]">
              <span className="font-mono-tech text-[11px] font-bold tracking-[0.04em] text-amber-600 dark:text-amber-400 truncate">
                2. RON-SHO
              </span>
              <span className="px-1.5 py-0.5 rounded font-mono-tech text-[10px] font-bold border border-amber-500/45 bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                {trace.id_ai}
              </span>
            </div>

            <dl className="space-y-1.5 text-[11.5px]">
              <div className="grid grid-cols-[58px_1fr] items-center gap-1.5">
                <dt className="text-[var(--text-muted)]">Tác nhân</dt>
                <dd className="flex items-center justify-between gap-2 min-w-0">
                  <span className="font-mono-tech text-[11px] font-bold text-[var(--text-primary)] truncate">
                    {trace.ai_source}_EXEC
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono-tech text-[9.5px] font-bold border shrink-0 ${
                      trace.permission === 'R+W+X'
                        ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'border-amber-500/45 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {trace.permission}
                  </span>
                </dd>
              </div>

              <div className="grid grid-cols-[58px_1fr] items-center gap-1.5">
                <dt className="text-[var(--text-muted)]">Work ID</dt>
                <dd className="flex items-center gap-1.5 flex-wrap min-w-0">
                  <span className="font-mono-tech text-[11px] font-bold text-[var(--text-primary)] truncate max-w-[165px]" title={trace.work_id}>
                    {trace.work_id}
                  </span>
                  <button
                    type="button"
                    data-testid="copy-work-btn"
                    onClick={() => copyValue('WORK', trace.work_id)}
                    className="h-6 px-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[10.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'WORK' ? <SfCheckmark size={11} className="text-emerald-500" /> : <SfDocOnDoc size={11} />}
                    <span>{copiedKey === 'WORK' ? 'Đã chép' : 'Chép'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="filter-by-work-id-btn"
                    onClick={() => onFilterByWorkId(trace.work_id)}
                    className="h-6 px-1.5 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-[10.5px] font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <SfFilterCircle size={11} />
                    <span>Lọc</span>
                  </button>
                </dd>
              </div>
            </dl>

            {/* Allowed Tools */}
            <div className="space-y-1">
              <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">
                Công cụ ({trace.tools_allowed.length})
              </div>
              <div className="flex flex-wrap gap-1">
                {trace.tools_allowed.map((tool) => {
                  const isUsed = tool === trace.tool;
                  return (
                    <span
                      key={tool}
                      className={`px-1.5 py-0.5 rounded font-mono-tech text-[10px] border ${
                        isUsed
                          ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {tool}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* 4-Stage Progress */}
            <div className="rounded-md border border-amber-500/40 bg-amber-500/8 p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold text-amber-700 dark:text-amber-400">
                  Tiến độ gói việc
                </span>
                <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold border border-amber-500/45 bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                  {stageStatusVi}
                </span>
              </div>
              <p className="text-[11.5px] text-[var(--text-primary)] leading-snug line-clamp-2" title={trace.work_scope}>
                {trace.work_scope}
              </p>
              <div className="grid grid-cols-4 gap-1" data-testid="trace-detail-4-stage">
                {STAGES.map((st) => {
                  const done = trace.lifecycle_stage > st.stage;
                  const current = trace.lifecycle_stage === st.stage;
                  return (
                    <div
                      key={st.stage}
                      className={`px-1 py-1 rounded border text-center text-[10px] font-semibold whitespace-nowrap truncate ${
                        current
                          ? 'border-amber-500/70 bg-amber-500/20 text-amber-700 dark:text-amber-300'
                          : done
                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                      }`}
                    >
                      {st.label}
                    </div>
                  );
                })}
              </div>
            </div>

            {compliance.ronshoAnomalies.length > 0 && (
              <div className="rounded-md border border-rose-500/50 bg-rose-500/10 p-2 space-y-1">
                {compliance.ronshoAnomalies.map((an) => (
                  <div key={an.code} className="text-[11px] leading-snug text-rose-700 dark:text-rose-200">
                    <span className="inline-block mr-1 px-1 py-0.2 rounded font-mono-tech text-[9.5px] font-bold border border-rose-500/60 bg-rose-500/20">
                      {an.code}
                    </span>
                    <span>{an.detailVi}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* THẺ 3 · 3. VẬN HÀNH — CO-LOCATED ACTION <-> RESULT WORKBENCH (5 cols) */}
        <div
          data-testid="trace-detail-card-3"
          className="lg:col-span-5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] p-3 flex flex-col gap-2.5 min-w-0"
        >
          {/* Card 3 Header: Title + Tool + Close */}
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-mono-tech text-[11px] font-bold tracking-[0.04em] text-emerald-600 dark:text-emerald-400 shrink-0">
                3. VẬN HÀNH
              </span>
              <span className="px-1.5 py-0.2 rounded font-mono-tech text-[10px] font-bold border border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                {trace.action}
              </span>
              <span className="font-mono-tech text-[11.5px] font-bold text-[var(--text-primary)] truncate" title={trace.tool}>
                {trace.tool}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className={`px-1.5 py-0.5 rounded font-mono-tech text-[10px] font-bold border ${statusBadgeStyle}`}>
                {trace.status}
              </span>
              {onClose && (
                <button
                  type="button"
                  data-testid="close-inline-trace-btn"
                  onClick={onClose}
                  aria-label="Đóng khung kiểm tra"
                  title="Đóng khung kiểm tra"
                  className="h-6 w-6 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer"
                >
                  <SfXmarkCircle size={13} duotone={false} />
                </button>
              )}
            </div>
          </div>

          {/* CO-LOCATED EXECUTION BAR + IMMEDIATE LIVE RESULT SIDE-BY-SIDE (SAME ROW, ZERO DISTANCE) */}
          <div
            data-testid="ops-action-result-strip"
            className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/75 p-2 flex flex-wrap items-center justify-between gap-1.5"
          >
            {/* Left: Primary Execution Control + Immediate Verdict Result Right Next To It */}
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <button
                type="button"
                data-testid="run-trace-compliance-check-btn"
                onClick={handleRunLiveAudit}
                className="h-7 px-2.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11px] font-bold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
              >
                <SfChecklist size={12} />
                <span>Kiểm tra</span>
              </button>

              <div
                data-testid="ops-inline-result-badge"
                className="flex items-center gap-1.5 shrink-0"
              >
                <span
                  data-testid="trace-audit-verdict-badge"
                  className={`h-7 px-2 rounded-md font-mono-tech text-[10.5px] font-bold border inline-flex items-center gap-1 tabular-nums whitespace-nowrap ${verdictBadgeClass}`}
                >
                  {compliance.verdict === 'PASS' ? (
                    <SfCheckmarkCircle size={12} />
                  ) : compliance.verdict === 'WARN' ? (
                    <SfExclamationTriangle size={12} />
                  ) : (
                    <SfXmarkCircle size={12} />
                  )}
                  <span>
                    {verdictLabel} {compliance.passedCount}/{compliance.totalChecks}
                  </span>
                </span>

                {lastCheckedAt ? (
                  <span
                    data-testid="trace-audit-timestamp"
                    className="h-7 px-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 font-mono-tech text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center tabular-nums whitespace-nowrap"
                  >
                    {lastCheckedAt} · #{auditRunCount}
                  </span>
                ) : (
                  <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)] tabular-nums">
                    {compliance.scorePct}%
                  </span>
                )}
              </div>
            </div>

            {/* Right: Secondary Copy Utilities + Deep-link to M12 A2A Inspector */}
            <div className="flex items-center gap-1 shrink-0">
              {onInspectA2A && (
                <button
                  type="button"
                  data-testid="trace-jump-m12-btn"
                  onClick={() => onInspectA2A(trace)}
                  title="Mở giao thức & tái kiểm A2A cho gói việc này (M12)"
                  className="h-7 px-2 rounded-md border border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/12 hover:bg-[var(--accent-primary)]/22 text-[11px] font-bold text-[var(--accent-kicker)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Soi A2A →</span>
                </button>
              )}

              <button
                type="button"
                data-testid="copy-audit-receipt-btn"
                onClick={handleCopyAuditReceipt}
                title="Sao chép biên bản kiểm tra"
                className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedKey === 'AUDIT_RECEIPT' ? (
                  <SfCheckmark size={11} className="text-emerald-500" />
                ) : (
                  <SfDocOnDoc size={11} className="text-[var(--text-muted)]" />
                )}
                <span>{copiedKey === 'AUDIT_RECEIPT' ? 'Đã chép' : 'Biên bản'}</span>
              </button>

              <button
                type="button"
                data-testid="copy-trace-btn"
                onClick={() => copyValue('TRACE', trace.trace_id)}
                title={`Sao chép Trace ID: ${trace.trace_id}`}
                aria-label="Sao chép Trace ID"
                className="h-7 px-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] font-mono-tech text-[10px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedKey === 'TRACE' ? (
                  <SfCheckmark size={11} className="text-emerald-500" />
                ) : (
                  <SfDocOnDoc size={11} />
                )}
                <span>ID</span>
              </button>
            </div>
          </div>

          {/* INLINE SEGMENTED VIEW SWITCHER + DIRECT RESULT CANVAS (0px GAP) */}
          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden flex-1 flex flex-col">
            <div
              role="tablist"
              aria-label="Kết quả vận hành"
              data-testid="ops-result-tabs"
              className="flex items-center justify-between gap-2 px-2 py-1.5 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] min-w-0"
            >
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  role="tab"
                  aria-selected={opsView === 'COMPLIANCE'}
                  data-testid="ops-tab-compliance"
                  onClick={() => setOpsView('COMPLIANCE')}
                  className={`h-7 px-2.5 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    opsView === 'COMPLIANCE'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <SfChecklist size={11} />
                  <span>Tuân thủ {compliance.passedCount}/{compliance.totalChecks}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={opsView === 'DIFF'}
                  data-testid="ops-tab-diff"
                  onClick={() => setOpsView('DIFF')}
                  className={`h-7 px-2.5 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    opsView === 'DIFF'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <SfDocDiff size={11} />
                  <span>Diff{trace.unified_diff ? ` (${diffLines.length})` : ''}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={opsView === 'JSON'}
                  data-testid="toggle-raw-tech-json"
                  onClick={() => setOpsView('JSON')}
                  className={`h-7 px-2.5 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    opsView === 'JSON'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <SfTerminal size={11} />
                  <span>JSON</span>
                </button>
              </div>

              <span className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate hidden 2xl:inline min-w-0" title={compliance.rationaleVi}>
                {compliance.rationaleVi}
              </span>
            </div>

            {/* IMMEDIATE RESULT CONTENT AREA */}
            <div className="p-2 flex-1 min-w-0">
              {opsView === 'COMPLIANCE' && (
                <div className="space-y-1" data-testid="trace-compliance-checklist">
                  {compliance.checks.map((chk) => {
                    const recheckedAt = recheckedRules[chk.code];
                    return (
                      <div
                        key={chk.code}
                        className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11.5px]"
                      >
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          {chk.passed ? (
                            <SfCheckmarkCircle size={14} className="text-emerald-500 mt-0.5" />
                          ) : chk.severity === 'CRITICAL' ? (
                            <SfXmarkCircle size={14} className="text-rose-500 mt-0.5" />
                          ) : (
                            <SfExclamationTriangle size={14} className="text-amber-500 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-[var(--text-primary)] leading-tight truncate">
                              {chk.titleVi}
                            </div>
                            <div className="text-[10.5px] text-[var(--text-secondary)] leading-snug truncate" title={chk.detailVi}>
                              {chk.detailVi}
                            </div>
                          </div>
                        </div>

                        {/* Inline Rule Action + Instant Result Right Beside It */}
                        {!chk.passed && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {recheckedAt && (
                              <span className="font-mono-tech text-[9.5px] text-amber-500 tabular-nums">
                                Đã soát {recheckedAt}
                              </span>
                            )}
                            <button
                              type="button"
                              data-testid={`recheck-rule-${chk.code}`}
                              onClick={() => handleRecheckSingleRule(chk.code)}
                              title="Đối soát lại quy tắc này"
                              className="h-6 px-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[10.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <SfArrowClockwise size={11} />
                              <span>Đối soát</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {opsView === 'DIFF' && (
                <div className="space-y-1.5">
                  {trace.unified_diff ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate">
                          {trace.target}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyValue('DIFF', trace.unified_diff ?? '')}
                          className="h-6 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[10.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          {copiedKey === 'DIFF' ? <SfCheckmark size={11} className="text-emerald-500" /> : <SfDocOnDoc size={11} />}
                          <span>{copiedKey === 'DIFF' ? 'Đã chép' : 'Chép Diff'}</span>
                        </button>
                      </div>
                      <pre
                        data-testid="trace-unified-diff"
                        className="p-2 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[10.5px] leading-snug overflow-x-auto max-h-44"
                      >
                        {diffLines.map((line, i) => {
                          const lineColor =
                            line.startsWith('+') && !line.startsWith('+++')
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : line.startsWith('-') && !line.startsWith('---')
                                ? 'text-rose-600 dark:text-rose-400'
                                : line.startsWith('@@')
                                  ? 'text-sky-600 dark:text-sky-400'
                                  : 'text-[var(--text-secondary)]';
                          return (
                            <div key={i} className={lineColor}>
                              {line}
                            </div>
                          );
                        })}
                      </pre>
                    </>
                  ) : (
                    <div className="py-6 text-center text-[11.5px] text-[var(--text-muted)]">
                      Tác vụ <span className="font-mono-tech text-[var(--text-primary)]">{trace.tool}</span> không phát sinh thay đổi tệp (diff).
                    </div>
                  )}
                </div>
              )}

              {opsView === 'JSON' && (
                <div data-testid="raw-tech-json-body" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono-tech text-[10px] font-bold text-[var(--text-muted)]">
                        INPUT
                      </span>
                      <button
                        type="button"
                        onClick={() => copyValue('JSON_IN', JSON.stringify(trace.input_args, null, 2))}
                        className="text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        {copiedKey === 'JSON_IN' ? <SfCheckmark size={10} className="text-emerald-500" /> : <SfDocOnDoc size={10} />}
                        <span>{copiedKey === 'JSON_IN' ? 'OK' : 'Chép'}</span>
                      </button>
                    </div>
                    <pre className="p-2 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[10px] text-[var(--text-secondary)] overflow-auto max-h-40">
                      {JSON.stringify(trace.input_args, null, 2)}
                    </pre>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono-tech text-[10px] font-bold text-[var(--text-muted)]">
                        OUTPUT
                      </span>
                      <button
                        type="button"
                        onClick={() => copyValue('JSON_OUT', JSON.stringify(trace.output_preview, null, 2))}
                        className="text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        {copiedKey === 'JSON_OUT' ? <SfCheckmark size={10} className="text-emerald-500" /> : <SfDocOnDoc size={10} />}
                        <span>{copiedKey === 'JSON_OUT' ? 'OK' : 'Chép'}</span>
                      </button>
                    </div>
                    <pre className="p-2 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[10px] text-[var(--text-secondary)] overflow-auto max-h-40">
                      {JSON.stringify(trace.output_preview, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

import React, { useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, RefreshCw, Wrench } from 'lucide-react';
import type { ModuleId } from '../../types/controlCenter';
import type { ProactiveAuditFinding, ProactiveAuditReport } from './proactiveAuditTypes';

interface ProactiveAuditStripProps {
  report: ProactiveAuditReport | null;
  isRunning: boolean;
  onRunAudit: (includePlaywright: boolean) => Promise<void>;
  onRemediate: (finding: ProactiveAuditFinding) => Promise<string>;
  onNavigate: (mod: ModuleId) => void;
}

const SEV_BADGE: Record<ProactiveAuditFinding['severity'], string> = {
  P0: 'bg-[var(--data-coral)]/20 text-[var(--data-coral)] border-[var(--data-coral)]/50',
  P1: 'bg-amber-500/15 text-amber-400 border-amber-500/40',
  P2: 'bg-sky-500/15 text-sky-400 border-sky-500/40',
  INFO: 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]',
};

export const ProactiveAuditStrip: React.FC<ProactiveAuditStripProps> = ({
  report,
  isRunning,
  onRunAudit,
  onRemediate,
  onNavigate,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [flashMsg, setFlashMsg] = useState<string | null>(null);

  const count = report?.summary.totalFindings ?? 0;
  const urgent = (report?.summary.p0Count ?? 0) + (report?.summary.p1Count ?? 0);

  const handleAction = async (f: ProactiveAuditFinding) => {
    if (f.remediation.kind === 'NAVIGATE') {
      onNavigate(f.targetModule);
      return;
    }
    setBusyId(f.id);
    try {
      const msg = await onRemediate(f);
      setFlashMsg(msg);
      window.setTimeout(() => setFlashMsg(null), 4000);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      data-testid="proactive-audit-strip"
      className="px-3.5 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 space-y-2 shrink-0"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid="proactive-audit-toggle"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer group"
        >
          {urgent > 0 ? (
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--data-coral)] shrink-0" />
          ) : count > 0 ? (
            <Activity className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          )}
          <span className="font-mono-tech text-[10.5px] font-bold uppercase tracking-[0.05em] text-[var(--text-primary)] truncate">
            {report
              ? count === 0
                ? 'Tự kiểm thử: Sạch'
                : `Tự kiểm thử: ${count} điểm cần chú ý`
              : 'Tự kiểm thử chủ động'}
          </span>
          {report?.playwrightExecuted && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[9.5px] text-[var(--accent-kicker)] shrink-0">
              DOM+DB
            </span>
          )}
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        <button
          type="button"
          data-testid="proactive-audit-run-btn"
          disabled={isRunning}
          onClick={() => {
            setExpanded(true);
            void onRunAudit(true);
          }}
          className="h-7 px-2 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] text-[10.5px] font-mono-tech font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3 h-3 ${isRunning ? 'animate-spin' : ''}`} />
          <span>{isRunning ? 'Đang quét...' : 'Quét ngay'}</span>
        </button>
      </div>

      {flashMsg && (
        <div className="text-[11px] text-emerald-400 font-medium leading-snug">{flashMsg}</div>
      )}

      {expanded && report && (
        <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-0.5">
          {report.viewports.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {report.viewports.map((vp) => (
                <span
                  key={vp.name}
                  className={`px-1.5 py-0.5 rounded border font-mono-tech text-[9.5px] ${
                    vp.passed
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                      : 'border-[var(--data-coral)]/50 bg-[var(--data-coral)]/15 text-[var(--data-coral)]'
                  }`}
                >
                  {vp.name}: {vp.passed ? 'OK' : `FAIL (${vp.overflowPx}px)`}
                </span>
              ))}
            </div>
          )}

          {report.findings.length === 0 ? (
            <div className="text-[11.5px] text-[var(--text-secondary)] px-2 py-1.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              3/3 dịch vụ sống, dữ liệu Work khớp AIOS.db, 0 lỗi trình duyệt trên Desktop + iPhone 14/15 PM + S21 Ultra.
            </div>
          ) : (
            report.findings.map((f) => (
              <div
                key={f.id}
                className="rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 space-y-1"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`px-1 py-0.5 rounded border font-mono-tech text-[9px] font-bold ${SEV_BADGE[f.severity]}`}>
                        {f.severity}
                      </span>
                      <span className="text-[11.5px] font-semibold text-[var(--text-primary)] leading-snug">
                        {f.titleVi}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                      {f.detailVi}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-mono-tech text-[9.5px] text-[var(--text-muted)] truncate">
                    {f.evidenceRef}
                  </span>
                  <button
                    type="button"
                    disabled={busyId === f.id}
                    onClick={() => void handleAction(f)}
                    className="h-6 px-2 rounded bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/40 text-[var(--accent-kicker)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-primary-ink)] font-mono-tech text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                  >
                    <Wrench className="w-2.5 h-2.5" />
                    <span>{busyId === f.id ? 'Đang chạy...' : f.remediation.labelVi}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

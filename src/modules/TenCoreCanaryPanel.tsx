import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, ShieldCheck, XCircle } from 'lucide-react';

export interface CanaryStepItem {
  step_no: number;
  block_id: string;
  block_name: string;
  group: string;
  ok: boolean;
  status: string;
  duration_ms: number;
  summary_vi: string;
  issue_vi: string;
}

export interface CanaryIssueItem {
  step_no: number;
  block_id: string;
  issue_vi: string;
}

export interface TenCoreCanaryData {
  job_id: string;
  title: string;
  passed: number;
  failed: number;
  total: number;
  clean_pct: number;
  finished_at_utc?: string;
  artifact_sha256_16?: string;
  steps: CanaryStepItem[];
  issues: CanaryIssueItem[];
}

export async function fetchCanary10Core(): Promise<TenCoreCanaryData | null> {
  try {
    const r = await fetch('/api/canary/10-core', { cache: 'no-store' });
    if (!r.ok) return null;
    const d = (await r.json()) as TenCoreCanaryData & { ok?: boolean };
    return Array.isArray(d.steps) ? d : null;
  } catch {
    return null;
  }
}

export async function runCanary10Core(): Promise<TenCoreCanaryData | null> {
  const r = await fetch('/api/canary/10-core/run', { method: 'POST' });
  if (!r.ok) {
    throw new Error(`HTTP ${r.status}`);
  }
  const d = (await r.json()) as TenCoreCanaryData & { ok?: boolean };
  return Array.isArray(d.steps) ? d : null;
}

interface TenCoreCanaryPanelProps {
  data: TenCoreCanaryData | null;
  focusedBlockId: string | null;
  onClearFocus?: () => void;
}

export const TenCoreCanaryPanel: React.FC<TenCoreCanaryPanelProps> = ({
  data,
  focusedBlockId,
  onClearFocus,
}) => {
  const [expanded, setExpanded] = useState<boolean>(Boolean(focusedBlockId));

  useEffect(() => {
    if (focusedBlockId) setExpanded(true);
  }, [focusedBlockId]);

  if (!data) return null;

  const cleanPct = data.clean_pct ?? Math.round((data.passed / Math.max(1, data.total)) * 100);
  const hasFailures = (data.failed ?? 0) > 0;

  return (
    <div
      data-testid="ten-core-canary-panel"
      className="shrink-0 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-[11.5px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-2 text-left cursor-pointer"
        >
          <ShieldCheck className={`w-4 h-4 ${hasFailures ? 'text-amber-400' : 'text-emerald-400'}`} />
          <span className="font-semibold text-[var(--text-primary)]">
            {data.title || 'Đăng kiểm 10 Khối (B01–B10)'}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded font-mono-tech text-[10px] font-bold ${
              hasFailures
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
            }`}
          >
            {cleanPct}% Sạch ({data.passed}/{data.total})
          </span>
          {data.artifact_sha256_16 && (
            <span className="hidden md:inline font-mono-tech text-[10px] text-[var(--text-muted)]">
              sha:{data.artifact_sha256_16}
            </span>
          )}
          {expanded ? <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" /> : <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
        </button>

        {focusedBlockId && (
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-mono-tech text-rose-300">
            <span>Focus: {focusedBlockId}</span>
            {onClearFocus && (
              <button
                type="button"
                onClick={onClearFocus}
                className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
              >
                Bỏ chọn
              </button>
            )}
          </div>
        )}
      </div>

      {expanded && (
        <div className="mt-2.5 grid grid-cols-1 lg:grid-cols-3 gap-2.5">
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {data.steps.map((s) => {
              const isFocus = focusedBlockId === s.block_id;
              return (
                <div
                  key={s.block_id}
                  data-block-id={s.block_id}
                  className={`rounded border px-2 py-1.5 flex items-start justify-between gap-2 ${
                    isFocus
                      ? 'border-rose-400 bg-rose-500/15 ring-1 ring-rose-400/60'
                      : s.ok
                        ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                        : 'border-rose-500/40 bg-rose-500/10'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-tech text-[10.5px] font-bold text-[var(--text-primary)]">
                        {s.block_id}
                      </span>
                      <span className="text-[11px] font-medium text-[var(--text-secondary)] truncate">
                        {s.block_name}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)] truncate" title={s.summary_vi}>
                      {s.summary_vi}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono-tech text-[9.5px] font-bold ${
                      s.ok
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    {s.ok ? <CheckCircle2 className="w-2.5 h-2.5" /> : <XCircle className="w-2.5 h-2.5" />}
                    {s.status || (s.ok ? 'ĐẠT' : 'LỖI')}
                  </span>
                </div>
              );
            })}
          </div>

          <div
            data-testid="ten-core-canary-issues"
            className="rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 flex flex-col gap-1.5"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-primary)]">
              <AlertTriangle className={`w-3.5 h-3.5 ${hasFailures ? 'text-rose-400' : 'text-emerald-400'}`} />
              <span>Sự cố ({data.issues?.length ?? 0})</span>
            </div>
            {!data.issues || data.issues.length === 0 ? (
              <div className="text-[11px] text-emerald-300">10/10 khối vận hành sạch, 0 sự cố.</div>
            ) : (
              <ul className="space-y-1.5 text-[10.5px] text-[var(--text-secondary)]">
                {data.issues.map((iss) => (
                  <li
                    key={iss.block_id}
                    className={`rounded border px-2 py-1 ${
                      focusedBlockId === iss.block_id
                        ? 'border-rose-400 bg-rose-500/15 text-rose-200'
                        : 'border-rose-500/30 bg-rose-500/5'
                    }`}
                  >
                    <span className="font-mono-tech font-bold text-rose-300 mr-1">{iss.block_id}:</span>
                    <span>{iss.issue_vi}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

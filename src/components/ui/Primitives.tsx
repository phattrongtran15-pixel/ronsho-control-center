import React, { useState } from 'react';
import { Check, Copy, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import type { SemanticLevel } from '../../types/controlCenter';
import { shortHash } from '../../data/adapter';

interface StatusIndicatorProps {
  label: string;
  level: SemanticLevel;
  size?: 'sm' | 'md';
}

/**
 * Swiss High-Contrast status indicator:
 * Tiny 7px glowing semantic dot + crisp monospace uppercase label.
 * Zero rounded candy pills or soft badge clutter.
 */
export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ label, level, size = 'sm' }) => {
  const map: Record<SemanticLevel, { dot: string; text: string }> = {
    nominal: { dot: 'status-dot-nominal', text: 'text-[var(--status-ok)]' },
    warning: { dot: 'status-dot-warning', text: 'text-[var(--status-warn)]' },
    critical: { dot: 'status-dot-critical', text: 'text-[var(--status-danger)]' },
    accent: { dot: 'status-dot-info', text: 'text-[var(--data-cyan)]' },
    unknown: { dot: 'status-dot-unknown', text: 'text-[var(--text-muted)]' },
  };

  const cfg = map[level];
  return (
    <span
      className={`inline-flex items-center gap-2 font-mono-tech uppercase tracking-[0.08em] whitespace-nowrap shrink-0 font-semibold ${cfg.text} ${
        size === 'sm' ? 'text-[11px]' : 'text-[12px]'
      }`}
    >
      <span className={`status-dot ${cfg.dot}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

interface KpiTileProps {
  label: string;
  value: string | number;
  subtext: string;
  provenance: string;
  level?: SemanticLevel;
  onClick?: () => void;
  highlight?: boolean;
}

export const KpiTile: React.FC<KpiTileProps> = ({
  label,
  value,
  subtext,
  provenance,
  level = 'unknown',
  onClick,
  highlight = false,
}) => {
  const accentText =
    level === 'critical'
      ? 'text-[var(--status-danger)]'
      : level === 'warning'
        ? 'text-[var(--status-warn)]'
        : level === 'nominal'
          ? 'text-[var(--status-ok)]'
          : level === 'accent'
            ? 'text-[var(--accent-primary)]'
            : 'text-[var(--text-primary)]';

  const content = (
    <div
      className={`editorial-card flex flex-col justify-between h-full min-w-0 overflow-hidden ${
        highlight ? 'border-[var(--accent-primary)]' : ''
      } ${onClick ? 'cursor-pointer text-left' : ''}`}
      style={{ padding: 'var(--space-card)' }}
    >
      <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.09em] text-[var(--text-muted)] leading-snug">
        {label}
      </div>
      <div
        className={`font-display font-bold leading-none tabular-nums mt-3 break-words ${accentText}`}
        style={{ fontSize: 'clamp(1.2rem, 4.5vw, 2.3rem)', overflowWrap: 'anywhere' }}
      >
        {value}
      </div>
      <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)] space-y-1 min-w-0">
        <p className="text-[12.5px] text-[var(--text-primary)] leading-snug">{subtext}</p>
        <p className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate" title={provenance}>
          {provenance}
        </p>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="w-full h-full block text-left min-w-0">
        {content}
      </button>
    );
  }
  return content;
};

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  provenance?: string;
  actions?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({ title, subtitle, provenance, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[var(--border-hairline)] min-w-0">
    <div className="min-w-0">
      <h2 className="font-mono-tech text-[12px] font-bold tracking-[0.1em] uppercase text-[var(--text-primary)] leading-tight">
        {title}
      </h2>
      {subtitle && <p className="text-[13px] text-[var(--text-secondary)] mt-1">{subtitle}</p>}
      {provenance && (
        <p className="font-mono-tech text-[11px] text-[var(--text-muted)] mt-1 break-words">{provenance}</p>
      )}
    </div>
    {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
  </div>
);

interface HashChipProps {
  hash: string | null | undefined;
  kind?: string;
  length?: number;
}

export const HashChip: React.FC<HashChipProps> = ({ hash, kind, length = 12 }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hash) return;
    navigator.clipboard?.writeText(hash).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!hash}
      title={hash ? `Copy: ${hash}` : 'No hash'}
      className="inline-flex items-center gap-1.5 font-mono-tech text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-60 transition-colors min-w-0 max-w-full"
    >
      {kind && <span className="text-[var(--text-muted)] uppercase shrink-0">{kind}:</span>}
      <span className="truncate">{shortHash(hash, length)}</span>
      {hash &&
        (copied ? (
          <Check className="w-3.5 h-3.5 text-[var(--data-emerald)] shrink-0" />
        ) : (
          <Copy className="w-3.5 h-3.5 opacity-60 shrink-0" />
        ))}
    </button>
  );
};

export const AuthorityGateBanner: React.FC<{
  title: string;
  detail: string;
  endpoint?: string;
}> = ({ title, detail, endpoint }) => (
  <div
    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] min-w-0"
    style={{ borderLeft: '3px solid var(--accent-primary)' }}
  >
    <div className="flex items-start gap-3 min-w-0">
      <Lock className="w-4 h-4 text-[var(--accent-primary)] mt-0.5 shrink-0" aria-hidden="true" />
      <div className="text-[13px] min-w-0">
        <div className="font-semibold text-[var(--text-primary)]">{title}</div>
        <p className="text-[var(--text-secondary)] mt-0.5">{detail}</p>
      </div>
    </div>
    {endpoint && (
      <span className="font-mono-tech text-[11px] text-[var(--text-muted)] shrink-0 break-all">
        {endpoint}
      </span>
    )}
  </div>
);

export const StaleBanner: React.FC<{
  message: string;
  onRetry: () => void;
  onReturnDemo: () => void;
}> = ({ message, onRetry, onReturnDemo }) => (
  <div
    role="alert"
    className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 py-3 bg-[var(--status-warn-bg)] border border-[var(--status-warn)] text-[var(--text-primary)]"
  >
    <div className="flex items-start gap-2.5 text-[13px] min-w-0">
      <ShieldAlert className="w-4 h-4 text-[var(--status-warn)] mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <span className="font-mono-tech font-bold text-[var(--status-warn)] mr-2">STALE DATA</span>
        <span>{message}</span>
      </div>
    </div>
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 font-mono-tech text-[11px] uppercase font-semibold border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Retry
      </button>
      <button
        type="button"
        onClick={onReturnDemo}
        className="px-3 py-1.5 font-mono-tech text-[11px] uppercase font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
      >
        Demo
      </button>
    </div>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  caution?: string;
  action?: React.ReactNode;
}> = ({ title, description, caution, action }) => (
  <div className="border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 sm:p-8 text-center max-w-2xl mx-auto">
    <h3 className="text-[16px] font-bold text-[var(--text-primary)]">{title}</h3>
    <p className="text-[13.5px] text-[var(--text-secondary)] mt-2 leading-relaxed">{description}</p>
    {caution && (
      <p className="mt-3 px-3 py-2 bg-[var(--status-warn-bg)] text-[var(--status-warn)] text-[12.5px] font-medium">
        {caution}
      </p>
    )}
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Synchronizing snapshot...' }) => (
  <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-3" aria-busy="true">
    <div className="text-[12px] font-mono-tech uppercase tracking-[0.08em] text-[var(--text-secondary)]">{label}</div>
    <div className="h-5 w-2/3 bg-[var(--bg-elevated)] animate-pulse" />
    <div className="h-5 w-full bg-[var(--bg-elevated)] animate-pulse" />
    <div className="h-5 w-4/5 bg-[var(--bg-elevated)] animate-pulse" />
  </div>
);

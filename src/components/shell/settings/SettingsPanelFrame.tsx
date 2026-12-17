import React from 'react';
import { RefreshCw } from 'lucide-react';

export type PanelTone = 'live' | 'warn' | 'alert' | 'idle';

interface SettingsPanelFrameProps {
  testId: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  tone: PanelTone;
  statusLabel: string;
  loading?: boolean;
  onRefresh?: () => void;
  children: React.ReactNode;
}

const TONE_DOT: Record<PanelTone, string> = {
  live: 'status-dot-live',
  warn: 'status-dot-warn',
  alert: 'status-dot-alert',
  idle: 'status-dot-unknown',
};

export function SettingsPanelFrame(props: SettingsPanelFrameProps) {
  const { testId, title, subtitle, icon, tone, statusLabel, loading, onRefresh, children } = props;
  return (
    <section
      data-testid={testId}
      className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3 min-w-0"
    >
      <header className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <span className="mt-0.5 text-[var(--accent-primary)] shrink-0">{icon}</span>
          <div className="min-w-0">
            <h5 className="text-[13.5px] font-bold text-[var(--text-primary)] truncate">{title}</h5>
            <p className="text-[12px] text-[var(--text-secondary)] leading-snug">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10.5px] uppercase text-[var(--text-muted)]">
            <span className={`w-[7px] h-[7px] rounded-full ${TONE_DOT[tone]}`} />
            <span data-testid={`${testId}-status`}>{statusLabel}</span>
          </span>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              aria-label={`Làm mới ${title}`}
              className="h-7 w-7 inline-flex items-center justify-center border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </header>
      {children}
    </section>
  );
}

export function PanelNotice({ text, tone }: { text: string; tone: PanelTone }) {
  const color = tone === 'alert' ? 'text-[var(--data-coral)]' : tone === 'live' ? 'text-[var(--data-emerald)]' : 'text-[var(--text-muted)]';
  return <p className={`font-mono-tech text-[11px] break-words ${color}`}>{text}</p>;
}

export const PANEL_INPUT_CLASS =
  'w-full h-9 px-3 font-mono-tech text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[var(--text-primary)] min-w-0';

export const PANEL_BUTTON_CLASS =
  'h-9 px-3 font-mono-tech text-[11px] font-semibold uppercase border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50';

export const PANEL_PRIMARY_BUTTON_CLASS =
  'h-9 px-3 font-mono-tech text-[11px] font-bold uppercase bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50';

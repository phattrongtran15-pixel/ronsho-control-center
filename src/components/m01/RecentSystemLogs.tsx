import React from 'react';
import { ArrowUpRight, ChevronRight, Terminal } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { SpotlightCard } from '../editorial/EditorialKit';
import type { LogLevel, RuntimeLogEntry } from '../editorial/runtimeLogs';
import { formatVietnamTimeSeconds } from '../editorial/systemHealthPulse';
import { countLogsBySeverity } from '../editorial/telemetryExport';

export interface RecentSystemLogsProps {
  entries: RuntimeLogEntry[];
  isDemo: boolean;
  onSelectLog: (entry: RuntimeLogEntry) => void;
  onOpenRuntimeLogs: () => void;
}

function getSeverityVisuals(level: LogLevel): {
  dotClass: string;
  textColor: string;
  label: string;
} {
  switch (level) {
    case 'ERROR':
      return {
        dotClass: 'status-dot-critical',
        textColor: 'var(--status-danger)',
        label: 'ERROR',
      };
    case 'WARN':
      return {
        dotClass: 'status-dot-warning',
        textColor: 'var(--status-warn)',
        label: 'WARN',
      };
    case 'INFO':
      return {
        dotClass: 'status-dot-info',
        textColor: 'var(--data-cyan)',
        label: 'INFO',
      };
    case 'DEBUG':
      return {
        dotClass: 'status-dot-unknown',
        textColor: 'var(--text-muted)',
        label: 'DEBUG',
      };
  }
}

function formatLogTime(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '--:--:--';
  return formatVietnamTimeSeconds(ms);
}

export const RecentSystemLogs: React.FC<RecentSystemLogsProps> = ({
  entries,
  isDemo,
  onSelectLog,
  onOpenRuntimeLogs,
}) => {
  const { locale } = useI18n();
  const isVi = locale === 'vi';
  const severityCounts = countLogsBySeverity(entries);

  return (
    <section
      aria-label={isVi ? 'Nhật ký Hệ thống Gần đây' : 'Recent System Logs'}
      data-testid="m01-recent-logs"
    >
      <SpotlightCard className="p-0">
        {/* Compact Swiss Hairline Header */}
        <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <Terminal className="w-3.5 h-3.5 text-[var(--accent-kicker)] shrink-0" />
              <h2 className="text-[11px] font-mono-tech font-bold uppercase tracking-[0.14em] text-[var(--text-primary)]">
                {isVi
                  ? `Nhật ký Hệ thống Gần đây · ${entries.length} sự kiện`
                  : `Recent System Logs · Last ${entries.length} Events`}
              </h2>
            </div>

            <div className="flex items-center gap-2.5 text-[10.5px] font-mono-tech tabular-nums">
              <span style={{ color: 'var(--status-danger)' }} className="font-semibold">
                {severityCounts.ERROR} ERR
              </span>
              <span style={{ color: 'var(--status-warn)' }} className="font-semibold">
                {severityCounts.WARN} WARN
              </span>
              <span style={{ color: 'var(--data-cyan)' }} className="font-semibold">
                {severityCounts.INFO + severityCounts.DEBUG} INFO
              </span>
              {isDemo && <span className="text-[var(--text-muted)]">· [Fixture]</span>}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenRuntimeLogs}
            data-testid="m01-recent-logs-open-m06"
            className="inline-flex items-center gap-1 text-[11px] font-mono-tech font-semibold uppercase tracking-[0.08em] text-[var(--accent-kicker)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isVi ? 'Bộ đệm M06' : 'Full Buffer (M06)'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Compact 5-Row Operational Event Feed */}
        {entries.length === 0 ? (
          <div className="px-4 py-6 text-[12.5px] text-[var(--text-muted)] font-mono-tech">
            {isVi
              ? 'Chưa có sự kiện vận hành nào được ghi nhận trong bộ đệm.'
              : 'No operational events captured in the active buffer.'}
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-hairline)]">
            {entries.map((entry) => {
              const visuals = getSeverityVisuals(entry.level);
              const serviceLabel = entry.port
                ? `${entry.service} :${entry.port}`
                : entry.service;

              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => onSelectLog(entry)}
                    data-testid="m01-recent-log-row"
                    data-severity={entry.level}
                    title={`${entry.code} — ${entry.message}`}
                    className="w-full text-left px-4 py-2 flex items-center gap-3 hover:bg-[var(--bg-hover)] transition-colors group cursor-pointer"
                  >
                    {/* Severity Dot + Level Label */}
                    <span
                      className="inline-flex items-center gap-1.5 w-[60px] shrink-0 text-[10.5px] font-mono-tech font-bold uppercase tracking-[0.08em]"
                      style={{ color: visuals.textColor }}
                    >
                      <span className={`status-dot ${visuals.dotClass}`} />
                      {visuals.label}
                    </span>

                    {/* Monospace Timestamp (+07) */}
                    <span className="text-[11px] font-mono-tech tabular-nums text-[var(--text-muted)] w-[58px] shrink-0">
                      {formatLogTime(entry.timestamp)}
                    </span>

                    {/* Service & Code + Message */}
                    <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2.5">
                      <span className="text-[11.5px] font-mono-tech font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 max-w-[190px] truncate">
                        {serviceLabel}
                      </span>
                      <span className="text-[12.5px] text-[var(--text-secondary)] truncate min-w-0">
                        {entry.message}
                      </span>
                    </div>

                    {/* Compact Code & Chevron */}
                    <span className="hidden lg:inline-block text-[10.5px] font-mono-tech text-[var(--text-muted)] whitespace-nowrap shrink-0 max-w-[140px] truncate">
                      {entry.code}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] opacity-50 group-hover:opacity-100 group-hover:text-[var(--text-primary)] transition-opacity shrink-0" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </SpotlightCard>
    </section>
  );
};

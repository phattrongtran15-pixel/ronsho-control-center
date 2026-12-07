import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Bot, ChevronRight, Terminal } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import type { ControlCenterSnapshot } from '../../types/controlCenter';
import { SpotlightCard } from '../editorial/EditorialKit';
import type { LogLevel, RuntimeLogEntry } from '../editorial/runtimeLogs';
import { formatVietnamTimeSeconds } from '../editorial/systemHealthPulse';
import {
  countLogsBySeverity,
  groupLogsByAgentId,
  resolveLogAgentId,
} from '../editorial/telemetryExport';

export interface RecentSystemLogsProps {
  entries: RuntimeLogEntry[];
  groupedSourceEntries: RuntimeLogEntry[];
  snapshot: ControlCenterSnapshot;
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
  groupedSourceEntries,
  snapshot,
  isDemo,
  onSelectLog,
  onOpenRuntimeLogs,
}) => {
  const { locale } = useI18n();
  const isVi = locale === 'vi';

  const [groupByAgent, setGroupByAgent] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('ALL');

  const agentGroups = useMemo(
    () => groupLogsByAgentId(groupedSourceEntries, snapshot),
    [groupedSourceEntries, snapshot]
  );

  const visibleGroups = useMemo(() => {
    if (selectedAgentId === 'ALL') return agentGroups;
    const filtered = agentGroups.filter((g) => g.agentId === selectedAgentId);
    return filtered.length > 0 ? filtered : agentGroups;
  }, [agentGroups, selectedAgentId]);

  const activeEntries = groupByAgent
    ? visibleGroups.flatMap((g) => g.entries)
    : entries;

  const severityCounts = countLogsBySeverity(activeEntries);

  const handleToggleGroupByAgent = () => {
    setGroupByAgent((prev) => {
      const next = !prev;
      if (!next) setSelectedAgentId('ALL');
      return next;
    });
  };

  const renderLogRow = (entry: RuntimeLogEntry, showAgentTag: boolean) => {
    const visuals = getSeverityVisuals(entry.level);
    const serviceLabel = entry.port
      ? `${entry.service} :${entry.port}`
      : entry.service;
    const agentId = showAgentTag ? resolveLogAgentId(entry, snapshot) : null;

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

          {/* Service & Message */}
          <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2.5">
            <span className="text-[11.5px] font-mono-tech font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 max-w-[190px] truncate">
              {serviceLabel}
            </span>
            <span className="text-[12.5px] text-[var(--text-secondary)] truncate min-w-0">
              {entry.message}
            </span>
          </div>

          {/* Agent ID or Code Tag + Chevron */}
          <span className="hidden lg:inline-block text-[10.5px] font-mono-tech text-[var(--text-muted)] whitespace-nowrap shrink-0 max-w-[155px] truncate">
            {agentId ?? entry.code}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] opacity-50 group-hover:opacity-100 group-hover:text-[var(--text-primary)] transition-opacity shrink-0" />
        </button>
      </li>
    );
  };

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
                {groupByAgent
                  ? isVi
                    ? `Nhật ký theo Agent ID · ${visibleGroups.length} tiến trình`
                    : `Recent System Logs · ${visibleGroups.length} Agents`
                  : isVi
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

          <div className="flex items-center gap-2 shrink-0">
            {/* Group by Agent ID Filter Toggle */}
            <button
              type="button"
              onClick={handleToggleGroupByAgent}
              data-testid="m01-logs-group-agent-toggle"
              aria-pressed={groupByAgent}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-tech font-semibold uppercase tracking-[0.08em] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                groupByAgent
                  ? 'border-[var(--accent-primary)] bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <Bot className="w-3 h-3 shrink-0" />
              <span>{isVi ? 'Nhóm Agent ID' : 'Group by Agent ID'}</span>
            </button>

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
        </div>

        {/* Agent ID Isolation Filter Strip (visible when grouped by Agent ID) */}
        {groupByAgent && agentGroups.length > 0 && (
          <div
            data-testid="m01-logs-agent-filter-bar"
            role="group"
            aria-label={isVi ? 'Lọc theo Agent ID' : 'Filter by Agent ID'}
            className="px-4 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center gap-1.5 overflow-x-auto snap-rail"
          >
            <button
              type="button"
              onClick={() => setSelectedAgentId('ALL')}
              data-testid="m01-agent-filter-ALL"
              aria-pressed={selectedAgentId === 'ALL'}
              className={`px-2 py-0.5 text-[10.5px] font-mono-tech font-semibold uppercase tracking-[0.06em] border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedAgentId === 'ALL'
                  ? 'border-[var(--border-strong)] bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {isVi ? `Tất cả (${groupedSourceEntries.length})` : `All Agents (${groupedSourceEntries.length})`}
            </button>

            {agentGroups.map((group) => {
              const isSelected = selectedAgentId === group.agentId;
              const sev = getSeverityVisuals(group.highestSeverity);
              return (
                <button
                  key={group.agentId}
                  type="button"
                  onClick={() =>
                    setSelectedAgentId((prev) =>
                      prev === group.agentId ? 'ALL' : group.agentId
                    )
                  }
                  data-testid={`m01-agent-filter-${group.agentId}`}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10.5px] font-mono-tech font-semibold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[var(--accent-primary)] bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className={`status-dot ${sev.dotClass}`} />
                  <span>{group.agentId}</span>
                  <span className="opacity-70 tabular-nums">({group.totalCount})</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Log Rows: Grouped by Agent ID OR Compact Chronological 5-Event Feed */}
        {activeEntries.length === 0 ? (
          <div className="px-4 py-6 text-[12.5px] text-[var(--text-muted)] font-mono-tech">
            {isVi
              ? 'Chưa có sự kiện vận hành nào được ghi nhận trong bộ đệm.'
              : 'No operational events captured in the active buffer.'}
          </div>
        ) : groupByAgent ? (
          <div className="divide-y divide-[var(--border-hairline)] max-h-[340px] overflow-y-auto">
            {visibleGroups.map((group) => {
              const topVis = getSeverityVisuals(group.highestSeverity);
              return (
                <div
                  key={group.agentId}
                  data-testid="m01-agent-log-group"
                  data-agent-id={group.agentId}
                >
                  <div className="px-4 py-1.5 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`status-dot ${topVis.dotClass}`} />
                      <span className="text-[11px] font-mono-tech font-bold uppercase tracking-[0.09em] text-[var(--text-primary)] truncate">
                        {group.agentId}
                      </span>
                      <span className="text-[10.5px] font-mono-tech tabular-nums text-[var(--text-muted)]">
                        · {group.totalCount} {isVi ? 'sự kiện' : group.totalCount === 1 ? 'event' : 'events'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-[10px] font-mono-tech tabular-nums">
                      {group.errorCount > 0 && (
                        <span style={{ color: 'var(--status-danger)' }} className="font-semibold">
                          {group.errorCount} ERR
                        </span>
                      )}
                      {group.warnCount > 0 && (
                        <span style={{ color: 'var(--status-warn)' }} className="font-semibold">
                          {group.warnCount} WARN
                        </span>
                      )}
                      {group.infoCount > 0 && (
                        <span style={{ color: 'var(--data-cyan)' }} className="font-semibold">
                          {group.infoCount} INFO
                        </span>
                      )}
                    </div>
                  </div>

                  <ul className="divide-y divide-[var(--border-hairline)]">
                    {group.entries.map((entry) => renderLogRow(entry, false))}
                  </ul>
                </div>
              );
            })}
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-hairline)]">
            {entries.map((entry) => renderLogRow(entry, true))}
          </ul>
        )}
      </SpotlightCard>
    </section>
  );
};

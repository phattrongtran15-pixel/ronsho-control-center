import React from 'react';
import { ChevronRight } from 'lucide-react';
import { useControlCenter } from '../../state/ControlCenterContext';
import { useA2AProtocol } from '../../state/A2AProtocolContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  SfAppleCpu,
  SfLockFill,
  SfPoint3Network,
  SfWaveformPulse,
} from '../icons/AppleSymbols';

interface A2APipelineRibbonProps {
  activeStage: 'M04' | 'M12' | 'M14';
  compact?: boolean;
}

/**
 * Unified Glass-Box Pipeline Ribbon connecting the 3 stages of RON-SHO's AI Workspace:
 *   1. M04 (Đội hình & Tư duy AI)  ->  2. M12 (Giao thức, Khóa file & GP-07)  ->  3. M14 (Truy vết Live SSE)
 * Helps the operator immediately see the live multi-agent orchestration flow as one cohesive system.
 */
export const A2APipelineRibbon: React.FC<A2APipelineRibbonProps> = ({
  activeStage,
  compact = false,
}) => {
  const { bi } = useI18n();
  const { navigate } = useControlCenter();
  const { dataset } = useA2AProtocol();

  const onlineAgents = dataset.agents.filter((a) => a.enabled && a.status === 'ONLINE').length;
  const activeLocks = dataset.summary.active_locks;
  const wireCount = dataset.summary.wire_events;
  const latestTrace = dataset.traces[0];
  const latestVerdict = dataset.verdicts[0];

  const stages = [
    {
      id: 'M04' as const,
      moduleId: 'M04_AI_FLEET' as const,
      step: '01',
      label: bi('Đội hình & Tư duy', 'Fleet & Thinking'),
      meta: `${onlineAgents}/${dataset.agents.length} AI`,
      icon: <SfAppleCpu size={13} />,
    },
    {
      id: 'M12' as const,
      moduleId: 'M12_A2A_INSPECTOR' as const,
      step: '02',
      label: bi('Giao thức & GP-07', 'Protocol & GP-07'),
      meta: `${activeLocks} locks · ${wireCount} wire`,
      icon: <SfPoint3Network size={13} />,
    },
    {
      id: 'M14' as const,
      moduleId: 'M14_AGENT_LIVE_TRACE' as const,
      step: '03',
      label: bi('Truy vết Live SSE', 'Live SSE Trace'),
      meta: 'v2.9.2',
      icon: <SfWaveformPulse size={13} />,
    },
  ];

  return (
    <nav
      aria-label={bi('Luồng điều phối đa tác nhân AI Workspace', 'AI Workspace Glass-Box Pipeline')}
      data-testid="a2a-pipeline-ribbon"
      className={`rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 ${
        compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
      }`}
    >
      <div className="flex items-center gap-1 flex-wrap min-w-0">
        <span className="hidden 2xl:inline-flex items-center font-mono-tech text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)] mr-1 whitespace-nowrap">
          {bi('Luồng A2A:', 'A2A Flow:')}
        </span>

        {stages.map((st, idx) => {
          const isCurrent = st.id === activeStage;
          return (
            <React.Fragment key={st.id}>
              <button
                type="button"
                data-testid={`a2a-ribbon-step-${st.id}`}
                onClick={() => navigate(st.moduleId)}
                aria-current={isCurrent ? 'page' : undefined}
                className={`h-7 px-2 rounded-[var(--ui-radius-xs)] border text-[11px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  isCurrent
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--text-primary)] font-bold'
                    : 'border-transparent bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hairline)] font-medium'
                }`}
              >
                <span className={isCurrent ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}>
                  {st.icon}
                </span>
                <span className="font-mono-tech text-[10px] opacity-70">{st.step}</span>
                <span>{st.label}</span>
                <span className="hidden 2xl:inline font-mono-tech text-[10px] tabular-nums text-[var(--text-muted)]">
                  · {st.meta}
                </span>
              </button>
              {idx < stages.length - 1 && (
                <ChevronRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Right Glass-Box Live Pulse Readout */}
      <div className="hidden lg:flex items-center gap-1.5 font-mono-tech text-[10px] text-[var(--text-secondary)] min-w-0 shrink-0">
        {latestTrace && (
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] truncate max-w-[195px]"
            title={`${latestTrace.work_id}: ${latestTrace.prompt}`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
            <span className="font-bold text-[var(--accent-kicker)]">{latestTrace.work_id}</span>
            <span className="hidden 2xl:inline text-[var(--text-muted)]">· {latestTrace.total_duration_ms}ms</span>
          </span>
        )}
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sky-600 dark:text-sky-400 shrink-0 tabular-nums">
          <SfLockFill size={10} />
          <span>{activeLocks}</span>
        </span>
        {latestVerdict && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold shrink-0">
            GP-07: {latestVerdict.verdict}
          </span>
        )}
      </div>
    </nav>
  );
};

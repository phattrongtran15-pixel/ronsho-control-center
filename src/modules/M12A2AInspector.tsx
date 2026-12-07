import React, { useEffect, useState } from 'react';
import { Activity, Bell, Bot, MessageSquareCode, ShieldCheck, X } from 'lucide-react';
import { useA2AProtocol } from '../state/A2AProtocolContext';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import { ReportMasthead } from '../components/editorial/EditorialKit';
import { KpiTile } from '../components/ui/Primitives';
import { A2AFallbackNoticeBanner, A2AModeToggle } from '../components/a2a/A2AModeToggle';
import { A2APipelineRibbon } from '../components/a2a/A2APipelineRibbon';
import {
  AgentCardsTab,
  AuthGuardrailsTab,
  ChatStreamTab,
  TasksPushTab,
  TrafficLogTab,
} from '../components/a2a/InspectorTabs';

type InspectorSubTab = 'agent-cards' | 'chat-stream' | 'tasks-push' | 'auth-guardrails' | 'traffic-log';

function resolveInspectorTab(subTab: string | null): InspectorSubTab | null {
  if (!subTab) return null;
  const upper = subTab.toUpperCase();
  if (upper === 'TRAFFIC' || upper === 'TRAFFIC-LOG') return 'traffic-log';
  if (upper === 'AUTH' || upper === 'AUTH-GUARDRAILS' || upper === 'LOCKS') return 'auth-guardrails';
  if (upper === 'TASKS' || upper === 'TASKS-PUSH') return 'tasks-push';
  if (upper === 'CHAT' || upper === 'CHAT-STREAM') return 'chat-stream';
  if (upper === 'CARDS' || upper === 'AGENT-CARDS') return 'agent-cards';
  return null;
}

export const M12A2AInspector: React.FC = () => {
  const { bi } = useI18n();
  const { mode, dataset } = useA2AProtocol();
  const { activeSubTab, selection, selectEntity, navigate } = useControlCenter();
  const [activeTab, setActiveTab] = useState<InspectorSubTab>(
    () => resolveInspectorTab(activeSubTab) ?? 'agent-cards'
  );

  useEffect(() => {
    const mapped = resolveInspectorTab(activeSubTab);
    if (mapped) {
      setActiveTab(mapped);
    }
  }, [activeSubTab]);

  const tabs: { id: InspectorSubTab; label: string; count?: number; icon: React.ReactNode }[] = [
    {
      id: 'agent-cards',
      label: 'Agent Cards',
      count: dataset.agents.length,
      icon: <Bot className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'chat-stream',
      label: 'Chat & Stream',
      icon: <MessageSquareCode className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'tasks-push',
      label: 'Tasks & Push Notifications',
      count: dataset.tasks.length + dataset.dlq.length,
      icon: <Bell className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'auth-guardrails',
      label: 'Auth & Guardrails',
      count: dataset.locks.length,
      icon: <ShieldCheck className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'traffic-log',
      label: 'Traffic Log',
      count: dataset.wireEvents.length + dataset.verdicts.length + dataset.artifacts.length,
      icon: <Activity className="w-3.5 h-3.5 shrink-0" />,
    },
  ];

  const sourceTag =
    mode === 'LIVE' ? 'GET :8001/a2a/live/summary' : 'Demo GRP-EXEC-CORE (/a2a/live/summary)';

  return (
    <div className="space-y-5" data-testid="module-m12-a2a-inspector">
      {/* LAYER 1 · MASTHEAD + DEMO/LIVE MODE SWITCHER */}
      <ReportMasthead
        title={bi('Kiểm định A2A', 'A2A Inspector')}
        scope={bi(
          `Chuẩn a2a-inspector · ${dataset.group.group_id} (max_hop=${dataset.group.max_hop}, Lead: ${dataset.group.lead_actor_id}) · :8001 & :18789.`,
          `a2a-inspector · ${dataset.group.group_id} (max_hop=${dataset.group.max_hop}, Lead: ${dataset.group.lead_actor_id}) · :8001 & :18789.`
        )}
        summaryText={`RON-SHO A2A Inspector · Mode: ${mode} · Group: ${dataset.group.group_id} · actors=${dataset.summary.actors} · wire_events=${dataset.summary.wire_events} · active_locks=${dataset.summary.active_locks} · dlq_items=${dataset.summary.dlq_items}`}
        extraActions={<A2AModeToggle />}
      />

      <A2AFallbackNoticeBanner />

      <A2APipelineRibbon activeStage="M12" />

      {selection?.type === 'WORK' && (
        <div
          data-testid="m12-deeplink-work-banner"
          className="px-3.5 py-2 rounded-[var(--ui-radius-xs)] border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10 flex flex-wrap items-center justify-between gap-2 text-[12px]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.06em] px-1.5 py-0.5 rounded bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]">
              {bi('Ngữ cảnh đối soát', 'Inspection Context')}
            </span>
            <span className="font-mono-tech font-bold text-[var(--text-primary)] truncate">
              {selection.id}
            </span>
            <span className="text-[var(--text-secondary)] hidden sm:inline">
              {bi('· Liên kết trực tiếp từ luồng A2A / Live Trace', '· Linked from A2A / Live Trace')}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('M14_AGENT_LIVE_TRACE')}
              className="h-6 px-2 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              {bi('← Về Live Trace', '← Back to Trace')}
            </button>
            <button
              type="button"
              onClick={() => selectEntity(null, false)}
              aria-label={bi('Bỏ ngữ cảnh đối soát', 'Clear inspection context')}
              className="h-6 w-6 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 4 KPI CARDS READING FROM /a2a/live/summary */}
      <section aria-label="Chỉ số tổng quan A2A" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div data-testid="kpi-a2a-actors">
          <KpiTile
            label="Actors"
            value={dataset.summary.actors}
            subtext={`${dataset.group.group_id} · ${dataset.group.lead_actor_id}`}
            provenance={sourceTag}
            level="nominal"
            onClick={() => setActiveTab('agent-cards')}
          />
        </div>
        <div data-testid="kpi-a2a-wire">
          <KpiTile
            label="Wire Events"
            value={dataset.summary.wire_events}
            subtext="SendMessage · GP07 · Push"
            provenance={mode === 'LIVE' ? 'GET :8001/a2a/live/wire' : 'Demo /a2a/live/wire'}
            level="accent"
            onClick={() => setActiveTab('traffic-log')}
          />
        </div>
        <div data-testid="kpi-a2a-locks">
          <KpiTile
            label="Active Locks"
            value={dataset.summary.active_locks}
            subtext="FCFS + fencing_token"
            provenance={mode === 'LIVE' ? 'GET :8001/a2a/live/locks' : 'Demo /a2a/live/locks'}
            level="unknown"
            onClick={() => setActiveTab('auth-guardrails')}
          />
        </div>
        <div data-testid="kpi-a2a-dlq">
          <KpiTile
            label="DLQ Items"
            value={dataset.summary.dlq_items}
            subtext={
              dataset.summary.dlq_items > 0
                ? 'Cần Retry khôi phục'
                : 'Sạch lỗi tồn đọng'
            }
            provenance={mode === 'LIVE' ? 'GET :8001/a2a/live/dlq' : 'Demo /a2a/live/dlq'}
            level={dataset.summary.dlq_items > 0 ? 'critical' : 'nominal'}
            onClick={() => setActiveTab('tasks-push')}
          />
        </div>
      </section>

      {/* 5 SUB-TABS BAR */}
      <div
        role="tablist"
        aria-label="5 phân khu A2A Protocol Inspector"
        className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border-hairline)] pb-px"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              data-testid={`r12-tab-${tab.id}`}
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`h-10 px-3.5 text-[13px] inline-flex items-center gap-2 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-bold bg-[var(--bg-surface)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <span className={isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="font-mono-tech text-[11.5px] tabular-nums text-[var(--text-muted)]">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ACTIVE SUB-TAB CONTENT */}
      <section role="tabpanel">
        {activeTab === 'agent-cards' && <AgentCardsTab />}
        {activeTab === 'chat-stream' && <ChatStreamTab />}
        {activeTab === 'tasks-push' && <TasksPushTab />}
        {activeTab === 'auth-guardrails' && <AuthGuardrailsTab />}
        {activeTab === 'traffic-log' && <TrafficLogTab />}
      </section>
    </div>
  );
};

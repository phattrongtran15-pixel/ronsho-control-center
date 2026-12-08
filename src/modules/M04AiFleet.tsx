import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  Check,
  ChevronRight,
  Copy,
  Cpu,
  Download,
  Gauge,
  Network,
  Radio,
  Sparkles,
  Terminal,
  Users,
} from 'lucide-react';
import { formatNullableMetric } from '../data/adapter';
import { CANONICAL_12_SERVICES, type ServicePingState } from '../data/systemExplorer';
import { useControlCenter } from '../state/ControlCenterContext';
import { useA2AProtocol } from '../state/A2AProtocolContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  CompactKpiStrip,
  EditorialDonutCard,
  EditorialHorizontalBarsCard,
  OneNextActionStrip,
  ReportMasthead,
  SpotlightCard,
  WorkspaceTabBar,
} from '../components/editorial/EditorialKit';
import { StatusIndicator } from '../components/ui/Primitives';
import { AiIntelligenceWorkbench } from '../components/ai/AiIntelligenceWorkbench';
import { A2AFallbackNoticeBanner, A2AModeToggle } from '../components/a2a/A2AModeToggle';
import { A2APipelineRibbon } from '../components/a2a/A2APipelineRibbon';
import { FleetDirectorySection } from '../components/a2a/FleetDirectorySection';
import { OrchestratorChatSection } from '../components/a2a/OrchestratorChatSection';
import { TimelineTraceSection } from '../components/a2a/TimelineTraceSection';
import type { AISession } from '../types/controlCenter';

type M04Tab = 'A2A_COMMAND' | 'SESSIONS' | 'CONTEXT_OW23' | 'WORKBENCH';

export const M04AiFleet: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, selection, activeSubTab, selectEntity, navigate } = useControlCenter();
  const { mode: a2aMode, dataset: a2aDataset } = useA2AProtocol();
  const { adapter, config: bridgeConfig, recordActionReceipt } = useAiosAdapter();
  const [activeTab, setActiveTab] = useState<M04Tab>(() =>
    activeSubTab === 'SESSIONS' || selection?.type === 'SESSION' ? 'SESSIONS' : 'A2A_COMMAND'
  );
  const aiGateways = useMemo(
    () => CANONICAL_12_SERVICES.filter((srv) => srv.category === 'AI_GATEWAY'),
    []
  );
  const [gatewayPingMap, setGatewayPingMap] = useState<
    Record<string, { loading: boolean; status: ServicePingState; latencyMs: number | null; note?: string }>
  >({});

  const handlePingGateway = async (serviceId: string) => {
    setGatewayPingMap((prev) => ({
      ...prev,
      [serviceId]: {
        loading: true,
        status: prev[serviceId]?.status ?? 'PINGING',
        latencyMs: prev[serviceId]?.latencyMs ?? null,
      },
    }));
    const env = await adapter.pingService(serviceId);
    if (env.ok && env.data) {
      setGatewayPingMap((prev) => ({
        ...prev,
        [serviceId]: {
          loading: false,
          status: env.data!.status,
          latencyMs: env.data!.latency_ms,
        },
      }));
      recordActionReceipt({
        action_id: 'ACT_SYS_GATUS_PING_SERVICE',
        executed: true,
        verified: env.source === 'aios_db',
        accepted: false,
        readback_ok: env.source === 'aios_db',
        requires_sovereign_approval: false,
        truth_state: env.truth_state,
        source: env.source,
        message: `${serviceId}: ${env.data.status}${env.data.latency_ms !== null ? ` (${env.data.latency_ms}ms)` : ''}`,
        updated_at_utc: env.updated_at_utc,
      });
    } else {
      setGatewayPingMap((prev) => ({
        ...prev,
        [serviceId]: {
          loading: false,
          status: 'UNKNOWN',
          latencyMs: null,
          note: env.error || 'UNKNOWN',
        },
      }));
    }
  };

  useEffect(() => {
    if (activeSubTab === 'A2A_COMMAND') {
      setActiveTab('A2A_COMMAND');
    } else if (selection?.type === 'SESSION') {
      setActiveTab('SESSIONS');
    }
  }, [activeSubTab, selection]);
  const [platformFilter, setPlatformFilter] = useState<'ALL' | AISession['platform']>('ALL');
  const [searchText, setSearchText] = useState('');

  // OW23 Interactive Context Handoff Simulator
  const [simSessionId, setSimSessionId] = useState<string>(snapshot.sessions[0]?.id || '');
  const [simContextPct, setSimContextPct] = useState<number>(82);
  const [simHopCount, setSimHopCount] = useState<number>(2);
  const [copiedHandoff, setCopiedHandoff] = useState(false);

  const isDemo = snapshot.meta.dataMode === 'DEMO';

  const filteredSessions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return snapshot.sessions.filter((s) => {
      if (platformFilter !== 'ALL' && s.platform !== platformFilter) return false;
      if (q && !`${s.aiHome} ${s.platform} ${s.actorId} ${s.workId ?? ''} ${s.checkpoint}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [platformFilter, searchText, snapshot.sessions]);

  const onlineCount = snapshot.sessions.filter((s) => s.status === 'ONLINE').length;
  const idleCount = snapshot.sessions.filter((s) => s.status === 'IDLE').length;
  const degradedCount = snapshot.sessions.filter((s) => s.status === 'DEGRADED').length;
  const unknownContextCount = snapshot.sessions.filter((s) => s.contextPercent === null).length;

  const contextBars = snapshot.sessions.map((s) => ({
    id: s.id,
    label: s.aiHome,
    sublabel: `${s.platform} · ${s.actorId}`,
    value: s.contextPercent,
    maxValue: 100,
    unit: '%',
    onClick: () => selectEntity({ type: 'SESSION', id: s.id }, true),
  }));

  const simSession = snapshot.sessions.find((s) => s.id === simSessionId) || snapshot.sessions[0] || null;
  const handoffTriggered = simContextPct >= 80;
  const maxHopExceeded = simHopCount > 3;

  const handoffPacketJson = useMemo(() => {
    return JSON.stringify(
      {
        workflow: 'OW23_A2A_CONTEXT_HANDOFF',
        source_session: simSession?.id ?? 'SES-01',
        source_actor: simSession?.actorId ?? 'GEMINI_EXEC',
        system_epoch: simSession?.systemEpoch ?? 'EP-2026-11',
        simulated_context_pct: simContextPct,
        hop_count: simHopCount,
        verdict: maxHopExceeded
          ? 'BLOCK_FAIL_CLOSED_MAX_HOP'
          : handoffTriggered
            ? 'TRIGGER_OW23_HANDOFF'
            : 'CONTINUE_CURRENT_SESSION',
        recommended_target: simSession?.handoffTarget || 'CHATGPT_EXEC / CODEX_EXEC',
        work_id: simSession?.workId || 'WRK-Q0-AUTH-001',
      },
      null,
      2
    );
  }, [simSession, simContextPct, simHopCount, handoffTriggered, maxHopExceeded]);

  const handleExportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Session ID', 'Agent', 'Platform', 'Actor ID', 'Status', 'Context %', 'Hop', 'System Epoch', 'Binding Verified', 'Work ID'];
    const rows = filteredSessions.map((s) => [
      s.id,
      s.aiHome,
      s.platform,
      s.actorId,
      s.status,
      s.contextPercent ?? 'UNKNOWN',
      s.hopCount ?? 'UNKNOWN',
      s.systemEpoch,
      s.bindingVerified ? 'VERIFIED' : 'UNVERIFIED',
      s.workId ?? 'UNKNOWN',
    ]);
    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ron-sho-ai-agents.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const a2aOnlineCount = a2aDataset.agents.filter((a) => a.enabled && a.status === 'ONLINE').length;

  return (
    <div className="space-y-4" data-testid="module-m04-unified-ai-hub">
      <ReportMasthead
        title={t('mod.M04_AI_FLEET.title')}
        scope={bi(
          `Hợp nhất ${a2aDataset.agents.length} AI (${a2aDataset.group.group_id}) · ${snapshot.sessions.length} phiên đa bề mặt & nối ca OW23.`,
          `Unified ${a2aDataset.agents.length} A2A agents (${a2aDataset.group.group_id}) · ${snapshot.sessions.length} sessions & OW23 handoff.`
        )}
        summaryText={`RONSHO AI Agents & A2A Hub · Mode: ${a2aMode} · A2A Group: ${a2aDataset.group.group_id} (${a2aOnlineCount}/${a2aDataset.agents.length} ONLINE) · Multi-Surface Sessions: ${snapshot.sessions.length} (${onlineCount} ON, ${degradedCount} DEG)`}
        extraActions={<A2AModeToggle />}
        primaryCta={{
          label: bi(`${degradedCount} kênh lỗi`, `${degradedCount} degraded`),
          onClick: () => navigate('M06_RUNTIME_OPS'),
        }}
      />

      <A2AFallbackNoticeBanner />

      <A2APipelineRibbon activeStage="M04" />

      {/* Glass-Box Thought & Orchestration Summary Strip */}
      {a2aDataset.traces[0] && (
        <section
          aria-label={bi('Thấu thị luồng tư duy hệ thống AI', 'Glass-Box AI Thinking Readout')}
          data-testid="m04-glassbox-summary"
          className="px-3.5 py-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 min-w-0 max-w-full overflow-hidden"
        >
          <div className="flex flex-wrap items-center gap-2 text-[12px] min-w-0 max-w-full">
            <span className="px-1.5 py-0.5 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] font-mono-tech text-[10px] font-bold uppercase tracking-[0.06em] shrink-0">
              {bi('Tư duy hệ thống', 'Glass-Box')}
            </span>
            <span className="font-mono-tech text-[11px] font-bold text-[var(--text-primary)] shrink-0">
              {a2aDataset.group.lead_actor_id}
            </span>
            <span className="text-[var(--text-muted)]">→</span>
            <span className="text-[var(--text-secondary)] truncate max-w-full sm:max-w-[460px]">
              {a2aDataset.traces[0].prompt}
            </span>
            <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)] whitespace-nowrap">
              ({a2aDataset.traces[0].spans.length} chặng · {a2aDataset.summary.active_locks} khóa file · GP-07{' '}
              {a2aDataset.verdicts[0]?.verdict ?? 'PASS'})
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full lg:shrink-0">
            <button
              type="button"
              onClick={() => navigate('M12_A2A_INSPECTOR', { type: 'WORK', id: a2aDataset.traces[0].work_id }, false, 'traffic-log')}
              className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] font-semibold text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
            >
              {bi('Soi JSON-RPC & Locks →', 'Inspect RPC & Locks →')}
            </button>
            <button
              type="button"
              onClick={() => navigate('M14_AGENT_LIVE_TRACE')}
              className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 hover:bg-[var(--accent-primary)]/20 text-[11.5px] font-semibold text-[var(--accent-kicker)] cursor-pointer whitespace-nowrap"
            >
              {bi('Mở Live SSE →', 'Open Live SSE →')}
            </button>
          </div>
        </section>
      )}

      {/* Compact AI Gateways Status Strip (:8001, :8788, :18789, Hermes PID 26936) */}
      <section
        aria-label={bi('Trạng thái 4 Cổng AI Gateways', '4 AI Gateways Status Strip')}
        data-testid="m04-ai-gateways-strip"
        className="rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full overflow-hidden"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--text-muted)] shrink-0">
          <Radio className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span>{bi('Cổng AI Gateways', 'AI Gateways')}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0 max-w-full justify-start xl:justify-end">
          {aiGateways.map((gw) => {
            const ping = gatewayPingMap[gw.id];
            const effectiveStatus: ServicePingState = ping
              ? ping.status
              : bridgeConfig.mode === 'LIVE'
                ? 'UNKNOWN'
                : gw.lastStatus;
            const dotClass =
              effectiveStatus === 'ONLINE'
                ? 'bg-emerald-400'
                : effectiveStatus === 'OFFLINE'
                  ? 'bg-rose-400'
                  : effectiveStatus === 'DEGRADED'
                    ? 'bg-amber-400'
                    : 'bg-[var(--text-muted)]';
            const shortName = gw.name
              .replace('Control Tower & ', '')
              .replace(' (Startup)', '')
              .replace(' (Background)', '');
            return (
              <div
                key={gw.id}
                data-testid={`m04-gw-${gw.id}`}
                className="inline-flex flex-wrap items-center gap-1.5 max-w-full min-w-0 px-2 py-1 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11px]"
              >
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
                <span className="font-semibold text-[var(--text-primary)] truncate min-w-0">{shortName}</span>
                <span className="font-mono-tech text-[10px] text-emerald-400/90 whitespace-nowrap">
                  {gw.portLabel}
                </span>
                {ping && (
                  <span
                    className={`font-mono-tech text-[10px] whitespace-nowrap ${
                      ping.status === 'ONLINE'
                        ? 'text-emerald-400'
                        : ping.status === 'OFFLINE'
                          ? 'text-rose-400'
                          : 'text-amber-300'
                    }`}
                  >
                    {ping.loading
                      ? '...'
                      : ping.latencyMs !== null
                        ? `${ping.latencyMs}ms`
                        : ping.status}
                  </span>
                )}
                <button
                  type="button"
                  data-testid={`m04-gw-ping-${gw.id}`}
                  disabled={ping?.loading}
                  onClick={() => void handlePingGateway(gw.id)}
                  className="h-5 px-1.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--accent-primary)] font-mono-tech text-[9.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                >
                  Ping
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <CompactKpiStrip
        items={[
          {
            id: 'a2a-group-agents',
            label: bi('Nhóm A2A (GRP-EXEC-CORE)', 'A2A Group (GRP-EXEC-CORE)'),
            value: `${a2aOnlineCount}/${a2aDataset.agents.length}`,
            sublabel: `Lead: ${a2aDataset.group.lead_actor_id} · max_hop=${a2aDataset.group.max_hop}`,
            tone: 'ok',
            onClick: () => setActiveTab('A2A_COMMAND'),
          },
          {
            id: 'total-sessions',
            label: bi('Phiên AI đa bề mặt', 'Multi-Surface Sessions'),
            value: snapshot.sessions.length,
            sublabel: `${onlineCount} ON · ${idleCount} IDLE · ${degradedCount} DEG`,
            tone: 'neutral',
            onClick: () => {
              setActiveTab('SESSIONS');
              setPlatformFilter('ALL');
            },
          },
          {
            id: 'ctx-unknown',
            label: bi('Ngữ cảnh UNKNOWN', 'Context UNKNOWN'),
            value: `${unknownContextCount}/${snapshot.sessions.length}`,
            sublabel: bi('Ngưỡng nối ca OW23 ≥ 80%', 'OW23 handoff ≥ 80%'),
            tone: 'neutral',
            onClick: () => setActiveTab('CONTEXT_OW23'),
          },
          {
            id: 'degraded-links',
            label: bi('Kênh suy giảm', 'Degraded Links'),
            value: degradedCount,
            sublabel: 'Pulse :8001',
            tone: 'alert',
            onClick: () => navigate('M06_RUNTIME_OPS'),
          },
        ]}
      />

      <section className="min-w-0">
        <WorkspaceTabBar
          ariaLabel={bi('Trung tâm Tác nhân AI & Điều phối A2A', 'Unified AI Agents & A2A Command views')}
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as M04Tab)}
          tabs={[
            {
              id: 'A2A_COMMAND',
              label: bi('Điều phối A2A & Gantt', 'A2A Command & Gantt'),
              count: `${a2aDataset.agents.length} AI`,
              icon: <Network className="w-3.5 h-3.5" />,
            },
            {
              id: 'SESSIONS',
              label: bi('Phiên đa bề mặt', 'Surface Sessions'),
              count: snapshot.sessions.length,
              icon: <Users className="w-3.5 h-3.5" />,
            },
            {
              id: 'CONTEXT_OW23',
              label: bi('Ngữ cảnh & Nối ca OW23', 'Context & OW23'),
              icon: <Gauge className="w-3.5 h-3.5" />,
            },
            {
              id: 'WORKBENCH',
              label: bi('Trạm Phân tích AI', 'AI Workbench'),
              icon: <Sparkles className="w-3.5 h-3.5" />,
            },
          ]}
          rightSlot={
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{bi('Xuất CSV', 'Export CSV')}</span>
            </button>
          }
        />

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-b-[var(--ui-radius)] overflow-hidden">
          {/* TAB 1: UNIFIED A2A MULTI-AGENT COMMAND & GANTT (MERGED FROM M13) */}
          {activeTab === 'A2A_COMMAND' && (
            <div className="p-4 sm:p-5 space-y-5 min-w-0 max-w-full overflow-hidden" data-testid="m04-a2a-command-panel">
              <FleetDirectorySection />
              <div className="grid grid-cols-1 2xl:grid-cols-2 gap-5 items-start min-w-0 max-w-full">
                <div className="min-w-0 max-w-full overflow-hidden">
                  <OrchestratorChatSection />
                </div>
                <div className="min-w-0 max-w-full overflow-hidden">
                  <TimelineTraceSection />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MULTI-SURFACE SESSIONS */}
          {activeTab === 'SESSIONS' && (
            <div>
              <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: `${t('report.all')} (${snapshot.sessions.length})` },
                      { id: 'CLI', label: 'CLI' },
                      { id: 'WEB', label: 'WEB' },
                      { id: 'APP', label: 'APP' },
                      { id: 'DAEMON', label: 'DAEMON' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setPlatformFilter(f.id)}
                      className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium border transition-colors cursor-pointer ${
                        platformFilter === f.id
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={bi('Tìm tên tác nhân, Actor ID, Work ID...', 'Search agent, Actor ID, Work ID...')}
                  className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] w-full md:w-64"
                />
              </div>

              <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 border-b border-[var(--border-hairline)]">
                {filteredSessions.map((ses) => {
                  const isSelected = selection?.type === 'SESSION' && selection.id === ses.id;
                  const level =
                    ses.status === 'ONLINE'
                      ? 'nominal'
                      : ses.status === 'DEGRADED'
                        ? 'critical'
                        : ses.status === 'IDLE'
                          ? 'warning'
                          : 'unknown';

                  return (
                    <SpotlightCard
                      key={ses.id}
                      onClick={() => selectEntity({ type: 'SESSION', id: ses.id }, true)}
                      className={`p-4 flex flex-col justify-between gap-3 ${
                        isSelected ? 'border-[var(--accent-primary)]' : ''
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Bot className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                            <h3 className="text-[14.5px] font-bold text-[var(--text-primary)] truncate">
                              {ses.aiHome}
                            </h3>
                          </div>
                          <StatusIndicator label={ses.status} level={level} />
                        </div>
                        <div className="font-mono-tech text-[11.5px] text-[var(--text-muted)] flex flex-wrap gap-x-2">
                          <span>{ses.platform}</span>
                          <span>·</span>
                          <span>{ses.chatId}</span>
                          <span>·</span>
                          <span>{ses.actorId}</span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="text-[var(--text-muted)] tabular-nums">
                            CTX ({formatNullableMetric(ses.contextWindow, ' tok')}) · T{formatNullableMetric(ses.turn)}
                          </span>
                          <span className="font-bold text-[var(--text-primary)] tabular-nums">
                            {formatNullableMetric(ses.contextPercent, '%')}
                          </span>
                        </div>
                        <div className="relative h-2 w-full rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden">
                          {ses.contextPercent !== null ? (
                            <div
                              className="h-full"
                              style={{
                                width: `${Math.min(100, ses.contextPercent)}%`,
                                backgroundColor:
                                  ses.contextPercent >= 80
                                    ? 'var(--data-coral)'
                                    : ses.contextPercent >= 55
                                      ? 'var(--accent-primary)'
                                      : 'var(--data-emerald)',
                              }}
                            />
                          ) : (
                            <div className="h-full w-full bg-[repeating-linear-gradient(45deg,transparent,transparent_5px,var(--border-strong)_5px,var(--border-strong)_10px)] opacity-55" />
                          )}
                          <div className="absolute top-0 bottom-0 w-[1.5px] bg-[var(--data-coral)]" style={{ left: '80%' }} />
                        </div>
                      </div>

                      <div className="space-y-1 text-[12.5px] pt-2 border-t border-[var(--border-hairline)]">
                        <div className="text-[var(--text-primary)] leading-snug">{ses.checkpoint}</div>
                        <div className="font-mono-tech text-[11.5px] text-[var(--text-muted)] flex items-center gap-1.5 truncate">
                          <Terminal className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{ses.lastTool}</span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[12px]">
                        {ses.workId ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate('M03_WORK', { type: 'WORK', id: ses.workId! }, true);
                            }}
                            className="inline-flex items-center gap-1 font-mono-tech text-[11.5px] text-[var(--accent-kicker)] hover:underline font-bold cursor-pointer"
                          >
                            <span>{ses.workId}</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        ) : (
                          <span className="text-[var(--text-muted)]">Work: UNKNOWN</span>
                        )}
                        <span className="text-[var(--text-secondary)] tabular-nums">Hop {formatNullableMetric(ses.hopCount)}/3</span>
                      </div>
                    </SpotlightCard>
                  );
                })}
              </div>

              {/* Epoch & Receipt Binding Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px] min-w-[700px]">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] font-semibold text-[var(--text-muted)]">
                      <th className="py-2.5 px-4">{bi('Phiên / Tác nhân', 'Session / Actor')}</th>
                      <th className="py-2.5 px-3">{bi('Kỷ nguyên hệ thống', 'System epoch')}</th>
                      <th className="py-2.5 px-3">{bi('Trạng thái gắn kết', 'Binding status')}</th>
                      <th className="py-2.5 px-3">{bi('Chuyển ca tới', 'Handoff target')}</th>
                      <th className="py-2.5 px-4">{bi('Work đang gắn', 'Work bound')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {filteredSessions.map((s) => (
                      <tr
                        key={`hf-${s.id}`}
                        onClick={() => selectEntity({ type: 'SESSION', id: s.id }, true)}
                        className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-[var(--text-primary)]">{s.aiHome}</div>
                          <div className="font-mono-tech text-[11.5px] text-[var(--text-muted)]">{s.actorId}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono-tech text-[12px] text-[var(--text-secondary)]">
                          {s.systemEpoch}
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusIndicator
                            label={s.bindingVerified ? 'VERIFIED' : bi('Chưa xác thực Receipt', 'UNVERIFIED RECEIPT')}
                            level={s.bindingVerified ? 'nominal' : 'warning'}
                          />
                        </td>
                        <td className="py-2.5 px-3 text-[12.5px] text-[var(--text-secondary)]">
                          {s.handoffTarget || bi('Không chuyển ca', 'No handoff')}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tech text-[12px] text-[var(--accent-kicker)]">
                          <span className="inline-flex items-center gap-1">
                            <Cpu className="w-3.5 h-3.5" />
                            {s.workId || 'UNKNOWN'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-[var(--border-hairline)]">
                {filteredSessions.map((s) => (
                  <button
                    key={`m-hf-${s.id}`}
                    type="button"
                    onClick={() => selectEntity({ type: 'SESSION', id: s.id }, true)}
                    className="w-full p-3.5 text-left flex items-center justify-between gap-2 min-h-[60px]"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[var(--text-primary)] truncate">
                        {s.aiHome} · <span className="font-mono-tech text-[11.5px]">{s.systemEpoch}</span>
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] truncate">
                        {s.bindingVerified ? 'VERIFIED' : bi('Chưa xác thực', 'UNVERIFIED')} · {s.handoffTarget || bi('Không chuyển ca', 'No handoff')}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: CONTEXT THRESHOLD & INTERACTIVE OW23 HANDOFF SIMULATOR */}
          {activeTab === 'CONTEXT_OW23' && (
            <div className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              <EditorialHorizontalBarsCard
                title={bi('Mức sử dụng ngữ cảnh theo phiên (Ngưỡng 80%)', 'Session context window usage (80% threshold)')}
                subtitle={
                  isDemo
                    ? bi(
                        '[Mẫu / Fixture] Vạch đỏ cảnh báo ngưỡng 80% nối ca A2A (OW23). Thanh gạch chéo = UNKNOWN.',
                        '[Demo / Fixture] Coral 80% line marks A2A handoff threshold (OW23). Hatched bar = UNKNOWN.'
                      )
                    : bi(
                        'Vạch đỏ cảnh báo ngưỡng 80% cần nối ca A2A (OW23). Thanh gạch chéo = UNKNOWN.',
                        'Coral 80% line marks mandatory A2A handoff threshold (OW23). Hatched bar = UNKNOWN.'
                      )
                }
                items={contextBars}
                warningThresholdPct={80}
                warningLabel={bi('Ngưỡng nối ca 80%', 'Handoff > 80%')}
              />

              <div className="p-4 sm:p-5 rounded-[var(--ui-radius)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-4 min-w-0 max-w-full overflow-hidden">
                <div className="space-y-1">
                  <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                    {bi('Mô phỏng Kích hoạt Chuyển ca A2A (OW23)', 'Interactive OW23 Context Handoff Simulator')}
                  </h3>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    {bi(
                      'Thử nghiệm ngưỡng ngữ cảnh ≥ 80% và giới hạn hop ≤ 3 để xem gói chuyển ca chuẩn Appendix C được sinh ra.',
                      'Simulate context ≥ 80% and hop count ≤ 3 to preview the generated Appendix C handoff packet.'
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0 max-w-full overflow-hidden">
                  <label className="space-y-1 text-[12px] text-[var(--text-muted)] min-w-0 max-w-full overflow-hidden block">
                    <span className="font-semibold">{bi('Phiên nguồn', 'Source session')}</span>
                    <select
                      value={simSessionId}
                      onChange={(e) => setSimSessionId(e.target.value)}
                      className="w-full max-w-full min-w-0 h-10 sm:h-9 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] sm:text-[12.5px] text-[var(--text-primary)] truncate"
                    >
                      {snapshot.sessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.aiHome} ({s.actorId})
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="space-y-1 text-[12px] text-[var(--text-muted)]">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{bi('Số bước chuyển ca (Hop)', 'Handoff Hop Count')}</span>
                      <span className="font-mono-tech font-bold text-[var(--text-primary)]">{simHopCount} / 3</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      value={simHopCount}
                      onChange={(e) => setSimHopCount(Number(e.target.value))}
                      className="w-full accent-[var(--accent-primary)]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 text-[12px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--text-muted)]">{bi('Dung lượng ngữ cảnh giả lập', 'Simulated context usage')}</span>
                    <span className="font-mono-tech font-bold text-[13px] text-[var(--text-primary)] tabular-nums">{simContextPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={simContextPct}
                    onChange={(e) => setSimContextPct(Number(e.target.value))}
                    className="w-full accent-[var(--accent-primary)]"
                  />
                </div>

                <div
                  className={`p-3 rounded-[var(--ui-radius-xs)] border text-[12.5px] font-semibold ${
                    maxHopExceeded
                      ? 'bg-[var(--data-coral)]/15 border-[var(--data-coral)]/50 text-[var(--data-coral)]'
                      : handoffTriggered
                        ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)]/50 text-[var(--accent-kicker)]'
                        : 'bg-[var(--data-emerald)]/15 border-[var(--data-emerald)]/50 text-[var(--data-emerald)]'
                  }`}
                >
                  {maxHopExceeded
                    ? bi('CHẶN FAIL-CLOSED: Vượt quá giới hạn tối đa 3 hop — phải bàn giao về chủ quyền Ron.', 'FAIL-CLOSED BLOCK: Exceeded max 3 hops — must escalate to Ron.')
                    : handoffTriggered
                      ? bi('KÍCH HOẠT OW23: Ngữ cảnh ≥ 80% — tự động đóng gói biên bản chuyển ca sang tác nhân kế tiếp.', 'OW23 TRIGGERED: Context ≥ 80% — packing Appendix C handoff envelope.')
                      : bi('AN TOÀN: Phiên tiếp tục chạy bình thường dưới ngưỡng 80%.', 'NOMINAL: Session continues normally under the 80% threshold.')}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[var(--text-muted)]">Appendix C Handoff Packet (JSON)</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(handoffPacketJson).catch(() => {});
                        setCopiedHandoff(true);
                        window.setTimeout(() => setCopiedHandoff(false), 1500);
                      }}
                      className="inline-flex items-center gap-1 text-[var(--accent-kicker)] hover:underline cursor-pointer"
                    >
                      {copiedHandoff ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedHandoff ? bi('Đã sao chép', 'Copied') : bi('Sao chép JSON', 'Copy JSON')}</span>
                    </button>
                  </div>
                  <pre className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--text-primary)] overflow-x-auto">
                    {handoffPacketJson}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: AI INTELLIGENCE WORKBENCH & DISTRIBUTION */}
          {activeTab === 'WORKBENCH' && (
            <div className="p-4 sm:p-5 space-y-4">
              <EditorialDonutCard
                title={bi('Phân bổ trạng thái Tác nhân AI', 'AI agent status distribution')}
                subtitle={bi('Tỷ lệ phiên ONLINE, IDLE và DEGRADED trên các bề mặt CLI, WEB, APP, DAEMON.', 'Breakdown of ONLINE, IDLE, and DEGRADED sessions across CLI, WEB, APP, and DAEMON.')}
                centerValue={snapshot.sessions.length}
                centerLabel={bi('Phiên', 'Sessions')}
                slices={[
                  { label: 'ONLINE', value: onlineCount, color: 'var(--data-emerald)' },
                  { label: 'IDLE', value: idleCount, color: 'var(--accent-primary)' },
                  { label: 'DEGRADED', value: degradedCount, color: 'var(--data-coral)' },
                ]}
              />
              <AiIntelligenceWorkbench />
            </div>
          )}
        </div>
      </section>

      <OneNextActionStrip
        directive={bi(
          'Xác thực Actor Receipt thật cho các phiên chưa xác minh và kiểm thử nối ca OW23',
          'Issue real allocator Actor Receipts for UNVERIFIED sessions and verify OW23 A2A handoff'
        )}
        detail={bi(
          'Đồng bộ system_epoch qua B04.sync_system_epoch và chặn mọi ghi đè stale token qua B06.',
          'Synchronize system_epoch via B04.sync_system_epoch and enforce stale-token rejection through B06.'
        )}
        primaryAction={{
          label: bi('Xem Quy trình OW23 (M10)', 'Open OW23 contract (M10)'),
          onClick: () => navigate('M10_KNOWLEDGE', { type: 'WORKFLOW', id: 'OW23' }, true),
        }}
        secondaryAction={{
          label: bi('Mở Hạ tầng & An ninh', 'Open Infrastructure & Security'),
          onClick: () => navigate('M05_SAFETY_LOCKS'),
        }}
      />
    </div>
  );
};

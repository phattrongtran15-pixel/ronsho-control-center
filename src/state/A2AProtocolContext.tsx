import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  A2A_LIVE_ENDPOINTS,
  buildOrchestrationRun,
  cancelA2ATask,
  createDemoA2ADataset,
  fetchLiveA2ADataset,
  retryDlqItem,
  validateAgentCardConformance,
} from '../data/a2aProtocol';
import { useAiosAdapter } from './AiosAdapterContext';
import type {
  A2AAgentCard,
  A2ACardValidationResult,
  A2AConnectionState,
  A2ADataMode,
  A2ADataset,
  A2AOrchestrationMessage,
  A2APushConfig,
} from '../types/a2a';

interface A2AProtocolContextValue {
  mode: A2ADataMode;
  connectionState: A2AConnectionState;
  fallbackNotice: string | null;
  reachableEndpoints: string[];
  dataset: A2ADataset;
  validations: Record<string, A2ACardValidationResult>;
  pushConfig: A2APushConfig;
  orchestrationMessages: A2AOrchestrationMessage[];
  activeTraceId: string;
  setActiveTraceId: (runId: string) => void;
  switchMode: (nextMode: A2ADataMode) => Promise<void>;
  refreshLive: () => Promise<void>;
  validateAgentCard: (actorId: string) => Promise<A2ACardValidationResult | null>;
  cancelTask: (taskId: string) => void;
  retryDlq: (dlqId: string) => void;
  updatePushConfig: (patch: Partial<A2APushConfig>) => void;
  testPushWebhook: () => void;
  simulateFailClosedProbe: () => void;
  addAgent: (agent: A2AAgentCard) => void;
  updateAgent: (actorId: string, patch: Partial<A2AAgentCard>) => void;
  deleteAgent: (actorId: string) => void;
  toggleAgentEnabled: (actorId: string) => void;
  pingAgent: (actorId: string) => Promise<number>;
  runOrchestratorCommand: (prompt: string) => { workId: string; runId: string };
  recordRpcArtifact: (params: {
    actorId: string;
    workId: string;
    method: 'SendMessage' | 'GetTask';
    latencyMs: number;
    artifactJson: Record<string, unknown>;
  }) => void;
}

const A2AProtocolContext = createContext<A2AProtocolContextValue | null>(null);

export const A2AProtocolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    adapter,
    config: bridgeConfig,
    connectionBadge,
    isWriteBlocked,
    recordActionReceipt,
  } = useAiosAdapter();

  const [mode, setMode] = useState<A2ADataMode>(() => (bridgeConfig.mode === 'LIVE' ? 'LIVE' : 'DEMO'));
  const [connectionState, setConnectionState] = useState<A2AConnectionState>('DEMO_READY');
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [reachableEndpoints, setReachableEndpoints] = useState<string[]>([]);
  const [dataset, setDataset] = useState<A2ADataset>(() => createDemoA2ADataset());
  const [validations, setValidations] = useState<Record<string, A2ACardValidationResult>>({});
  const [runCounter, setRunCounter] = useState(1);
  const [activeTraceId, setActiveTraceId] = useState<string>('TRC-2026-1206-01');

  const [pushConfig, setPushConfig] = useState<A2APushConfig>({
    webhook_url: 'http://127.0.0.1:8001/a2a/hooks/task-status',
    auth_header: 'Bearer a2a-ronsho.token',
    events: ['TASK_STATE_WORKING', 'TASK_STATE_COMPLETED', 'VERIFIED', 'ACCEPTED', 'DLQ_ALERT'],
    enabled: true,
    last_test_status: null,
  });

  const [orchestrationMessages, setOrchestrationMessages] = useState<A2AOrchestrationMessage[]>(() => {
    const initial = buildOrchestrationRun(
      'Kiểm toán tường lửa Fail-Closed cổng Bridge :8001 và đối chiếu GP-07 cho nhóm GRP-EXEC-CORE',
      createDemoA2ADataset().agents,
      0
    );
    return initial.messages;
  });

  const syncLive = useCallback(async () => {
    setConnectionState('LIVE_SYNCING');
    if (bridgeConfig.mode === 'LIVE') {
      const env = await adapter.listA2aState();
      if (env.ok && env.source === 'aios_db' && env.data) {
        setDataset(env.data);
        setReachableEndpoints([`${adapter.baseUrl}/api/v2/aios-adapter/a2a/state`]);
        setConnectionState('LIVE_CONNECTED');
        setFallbackNotice(null);
        return;
      }
      setReachableEndpoints([]);
      setConnectionState('LIVE_FALLBACK_DEMO');
      setFallbackNotice(
        env.error ?? `Không kết nối được A2A LIVE từ ${adapter.baseUrl} — đang giữ READ_ONLY_FALLBACK.`
      );
      return;
    }

    const result = await fetchLiveA2ADataset(dataset);
    if (result.connected) {
      setDataset(result.dataset);
      setReachableEndpoints(result.reachableEndpoints);
      setConnectionState('LIVE_CONNECTED');
      setFallbackNotice(null);
    } else {
      setReachableEndpoints([]);
      setConnectionState('LIVE_FALLBACK_DEMO');
      setFallbackNotice(result.errorMessage);
    }
  }, [adapter, bridgeConfig.mode, dataset]);

  // Automatically keep A2A Workspace in sync with global LIVE AIOS.db mode
  useEffect(() => {
    let cancelled = false;
    if (bridgeConfig.mode === 'LIVE' && connectionBadge === 'LIVE_AIOS_DB') {
      setMode('LIVE');
      setConnectionState('LIVE_SYNCING');
      void adapter.listA2aState().then((env) => {
        if (cancelled) return;
        if (env.ok && env.source === 'aios_db' && env.data) {
          setDataset(env.data);
          setReachableEndpoints([`${adapter.baseUrl}/api/v2/aios-adapter/a2a/state`]);
          setConnectionState('LIVE_CONNECTED');
          setFallbackNotice(null);
          setOrchestrationMessages([]);
        }
      });
    } else if (bridgeConfig.mode === 'MOCK') {
      setMode('DEMO');
      setConnectionState('DEMO_READY');
      setFallbackNotice(null);
      setReachableEndpoints([]);
      setDataset(createDemoA2ADataset());
    }
    return () => {
      cancelled = true;
    };
  }, [adapter, bridgeConfig.mode, connectionBadge]);

  const switchMode = useCallback(
    async (nextMode: A2ADataMode) => {
      setMode(nextMode);
      if (nextMode === 'DEMO') {
        setConnectionState('DEMO_READY');
        setFallbackNotice(null);
        setReachableEndpoints([]);
        setDataset(createDemoA2ADataset());
        return;
      }
      await syncLive();
    },
    [syncLive]
  );

  const refreshLive = useCallback(async () => {
    if (mode === 'LIVE') {
      await syncLive();
      return;
    }
    setDataset((prev) => ({
      ...prev,
      summary: {
        ...prev.summary,
        captured_at: new Date().toISOString(),
      },
    }));
  }, [mode, syncLive]);

  const validateAgentCard = useCallback(
    async (actorId: string): Promise<A2ACardValidationResult | null> => {
      const agent = dataset.agents.find((a) => a.actor_id === actorId);
      if (!agent) return null;

      let livePayload: Record<string, unknown> | null = null;
      let source: 'LIVE_ENDPOINT' | 'DEMO_SCHEMA' = 'DEMO_SCHEMA';

      if (mode === 'LIVE') {
        const url =
          actorId === 'OPENCLAW_EXEC' ? A2A_LIVE_ENDPOINTS.openclawAgentCard : agent.agent_card_url;
        try {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 2200);
          const resp = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
          window.clearTimeout(timer);
          if (resp.ok) {
            livePayload = (await resp.json()) as Record<string, unknown>;
            source = 'LIVE_ENDPOINT';
          }
        } catch {
          // Graceful fallback to schema check
        }
      }

      const result = validateAgentCardConformance(agent, source, livePayload);
      setValidations((prev) => ({ ...prev, [actorId]: result }));
      return result;
    },
    [dataset.agents, mode]
  );

  const cancelTask = useCallback(
    (taskId: string) => {
      if (bridgeConfig.mode === 'LIVE') {
        if (isWriteBlocked) {
          setFallbackNotice('READ_ONLY_FALLBACK: Bridge offline — chặn lệnh hủy tác vụ A2A.');
          return;
        }
        void adapter.actCancelA2aTask(taskId).then((env) => {
          if (env.data) recordActionReceipt(env.data);
          if (env.ok) {
            setDataset((prev) => cancelA2ATask(prev, taskId));
            void syncLive();
          } else {
            setFallbackNotice(env.error ?? `Không thể hủy tác vụ ${taskId} trên AIOS.db.`);
          }
        });
        return;
      }
      setDataset((prev) => cancelA2ATask(prev, taskId));
    },
    [adapter, bridgeConfig.mode, isWriteBlocked, recordActionReceipt, syncLive]
  );

  const retryDlq = useCallback(
    (dlqId: string) => {
      if (bridgeConfig.mode === 'LIVE') {
        if (isWriteBlocked) {
          setFallbackNotice('READ_ONLY_FALLBACK: Bridge offline — chặn lệnh Retry DLQ.');
          return;
        }
        void adapter.actRetryA2aDlq(dlqId).then((env) => {
          if (env.data) recordActionReceipt(env.data);
          if (env.ok) {
            setDataset((prev) => retryDlqItem(prev, dlqId));
            void syncLive();
          } else {
            setFallbackNotice(env.error ?? `Không thể thử lại DLQ ${dlqId} trên AIOS.db.`);
          }
        });
        return;
      }
      setDataset((prev) => retryDlqItem(prev, dlqId));
    },
    [adapter, bridgeConfig.mode, isWriteBlocked, recordActionReceipt, syncLive]
  );

  const updatePushConfig = useCallback((patch: Partial<A2APushConfig>) => {
    setPushConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const testPushWebhook = useCallback(() => {
    const ts = new Date().toLocaleTimeString('vi-VN', { hour12: false });
    setPushConfig((prev) => ({
      ...prev,
      last_test_status: `200 OK (mô phỏng ký HMAC) lúc ${ts} → ${prev.webhook_url}`,
    }));
  }, []);

  const simulateFailClosedProbe = useCallback(() => {
    const now = new Date().toISOString();
    setDataset((prev) => {
      const nextEvent = {
        event_id: `FW-${904 + prev.firewallEvents.length}`,
        timestamp: now,
        source_ip: `10.99.4.${20 + prev.firewallEvents.length}`,
        claimed_client: 'untrusted-agent-probe',
        downgraded_identity: 'UNKNOWN_CLIENT' as const,
        enforced_permission: 'READ_ONLY' as const,
        attempted_route: 'POST /a2a/v1 (SendMessage)',
        action: 'BLOCKED_MUTATION' as const,
        reason: 'Kiểm thử Fail-Closed: Không có Bearer Token a2a-ronsho.token hợp lệ → tự động hạ về UNKNOWN_CLIENT / READ_ONLY.',
      };
      return {
        ...prev,
        firewallEvents: [nextEvent, ...prev.firewallEvents],
      };
    });
  }, []);

  const addAgent = useCallback((agent: A2AAgentCard) => {
    setDataset((prev) => {
      const nextAgents = [...prev.agents, agent];
      return {
        ...prev,
        agents: nextAgents,
        group: {
          ...prev.group,
          active_actors: nextAgents.filter((a) => a.enabled).map((a) => a.actor_id),
        },
        summary: {
          ...prev.summary,
          actors: nextAgents.filter((a) => a.enabled).length,
        },
      };
    });
  }, []);

  const updateAgent = useCallback((actorId: string, patch: Partial<A2AAgentCard>) => {
    setDataset((prev) => {
      const nextAgents = prev.agents.map((a) => (a.actor_id === actorId ? { ...a, ...patch } : a));
      return {
        ...prev,
        agents: nextAgents,
        group: {
          ...prev.group,
          active_actors: nextAgents.filter((a) => a.enabled).map((a) => a.actor_id),
        },
        summary: {
          ...prev.summary,
          actors: nextAgents.filter((a) => a.enabled).length,
        },
      };
    });
  }, []);

  const deleteAgent = useCallback((actorId: string) => {
    setDataset((prev) => {
      const nextAgents = prev.agents.filter((a) => a.actor_id !== actorId);
      return {
        ...prev,
        agents: nextAgents,
        group: {
          ...prev.group,
          active_actors: nextAgents.filter((a) => a.enabled).map((a) => a.actor_id),
        },
        summary: {
          ...prev.summary,
          actors: nextAgents.filter((a) => a.enabled).length,
        },
      };
    });
  }, []);

  const toggleAgentEnabled = useCallback((actorId: string) => {
    setDataset((prev) => {
      const nextAgents = prev.agents.map((a) =>
        a.actor_id === actorId
          ? { ...a, enabled: !a.enabled, status: !a.enabled ? ('ONLINE' as const) : ('IDLE' as const) }
          : a
      );
      return {
        ...prev,
        agents: nextAgents,
        group: {
          ...prev.group,
          active_actors: nextAgents.filter((a) => a.enabled).map((a) => a.actor_id),
        },
        summary: {
          ...prev.summary,
          actors: nextAgents.filter((a) => a.enabled).length,
        },
      };
    });
  }, []);

  const pingAgent = useCallback(
    async (actorId: string): Promise<number> => {
      const agent = dataset.agents.find((a) => a.actor_id === actorId);
      let measured = agent ? Math.max(14, Math.min(95, agent.latency_ms + ((Date.now() % 17) - 8))) : 36;
      if (mode === 'LIVE' && agent && agent.endpoint.startsWith('http')) {
        const started = performance.now();
        try {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 1600);
          await fetch(agent.agent_card_url, { method: 'GET', signal: controller.signal });
          window.clearTimeout(timer);
          measured = Math.max(4, Math.round(performance.now() - started));
        } catch {
          // Keep deterministic RTT fallback
        }
      }
      const now = new Date().toISOString();
      setDataset((prev) => ({
        ...prev,
        agents: prev.agents.map((a) =>
          a.actor_id === actorId
            ? { ...a, latency_ms: measured, last_ping_at: now, status: a.enabled ? 'ONLINE' : 'IDLE' }
            : a
        ),
      }));
      return measured;
    },
    [dataset.agents, mode]
  );

  const runOrchestratorCommand = useCallback(
    (prompt: string): { workId: string; runId: string } => {
      if (bridgeConfig.mode === 'LIVE') {
        const pendingRunId = `LIVE-A2A-${Date.now().toString(36).toUpperCase()}`;
        if (isWriteBlocked) {
          setFallbackNotice('READ_ONLY_FALLBACK: Bridge offline — chặn điều phối A2A, không tự sinh WRK-* giả.');
          return { workId: 'BLOCKED_OFFLINE', runId: pendingRunId };
        }
        void adapter
          .actDispatchOrchestrator({ prompt, lead_actor_id: dataset.group.lead_actor_id })
          .then((env) => {
            if (env.data) recordActionReceipt(env.data);
            if (env.ok) {
              const serverWorkId = env.data?.server_assigned_id || 'SERVER_ASSIGNED';
              const nowIso = new Date().toISOString();
              setOrchestrationMessages((prev) => [
                ...prev,
                {
                  id: `MSG-LIVE-OP-${Date.now()}`,
                  timestamp: nowIso,
                  kind: 'OPERATOR_PROMPT',
                  actor_id: 'RON_T4',
                  work_id: serverWorkId,
                  title: 'Lệnh điều phối LIVE (AIOS.db)',
                  body: prompt,
                },
                {
                  id: `MSG-LIVE-RC-${Date.now() + 1}`,
                  timestamp: nowIso,
                  kind: 'FINAL_SUMMARY',
                  actor_id: dataset.group.lead_actor_id,
                  work_id: serverWorkId,
                  title: env.data?.verified ? 'Đã xác thực AIOS.db' : 'Đã gửi tới Bridge',
                  body: env.data?.message || `Bridge đã tiếp nhận lệnh điều phối (${serverWorkId}).`,
                },
              ]);
              void syncLive();
            } else {
              setFallbackNotice(env.error ?? 'Bridge từ chối lệnh điều phối A2A.');
            }
          });
        return { workId: 'PENDING_SERVER_ID', runId: pendingRunId };
      }

      const seq = runCounter;
      setRunCounter((c) => c + 1);
      const result = buildOrchestrationRun(prompt, dataset.agents, seq);

      setOrchestrationMessages((prev) => [...prev, ...result.messages]);
      setActiveTraceId(result.trace.run_id);

      setDataset((prev) => {
        const nextWire = [...result.newWireEvents, ...prev.wireEvents];
        const nextVerdicts = [result.newVerdict, ...prev.verdicts];
        const nextArtifacts = [result.newArtifact, ...prev.artifacts];
        const nextTasks = [result.newTask, ...prev.tasks];
        const nextTraces = [result.trace, ...prev.traces];
        return {
          ...prev,
          tasks: nextTasks,
          wireEvents: nextWire,
          verdicts: nextVerdicts,
          artifacts: nextArtifacts,
          traces: nextTraces,
          summary: {
            ...prev.summary,
            wire_events: nextWire.length,
            captured_at: new Date().toISOString(),
          },
        };
      });

      return { workId: result.workId, runId: result.trace.run_id };
    },
    [
      adapter,
      bridgeConfig.mode,
      dataset.agents,
      dataset.group.lead_actor_id,
      isWriteBlocked,
      recordActionReceipt,
      runCounter,
      syncLive,
    ]
  );

  const recordRpcArtifact = useCallback(
    (params: {
      actorId: string;
      workId: string;
      method: 'SendMessage' | 'GetTask';
      latencyMs: number;
      artifactJson: Record<string, unknown>;
    }) => {
      const now = new Date().toISOString();
      setDataset((prev) => {
        const nextWireEvent = {
          event_id: `WIR-${5500 + prev.wireEvents.length + 1}`,
          timestamp: now,
          work_id: params.workId,
          from_actor: 'GEMINI_EXEC',
          to_actor: params.actorId,
          method: params.method,
          transport: params.actorId === 'OPENCLAW_EXEC' ? 'A2A_JSONRPC_ASYNC' : 'BRIDGE_HTTP',
          hop: 1,
          status_code: 200,
          latency_ms: params.latencyMs,
          payload: params.artifactJson,
        };
        const nextWire = [nextWireEvent, ...prev.wireEvents];
        return {
          ...prev,
          wireEvents: nextWire,
          summary: {
            ...prev.summary,
            wire_events: nextWire.length,
            captured_at: now,
          },
        };
      });
    },
    []
  );

  const value = useMemo<A2AProtocolContextValue>(
    () => ({
      mode,
      connectionState,
      fallbackNotice,
      reachableEndpoints,
      dataset,
      validations,
      pushConfig,
      orchestrationMessages,
      activeTraceId,
      setActiveTraceId,
      switchMode,
      refreshLive,
      validateAgentCard,
      cancelTask,
      retryDlq,
      updatePushConfig,
      testPushWebhook,
      simulateFailClosedProbe,
      addAgent,
      updateAgent,
      deleteAgent,
      toggleAgentEnabled,
      pingAgent,
      runOrchestratorCommand,
      recordRpcArtifact,
    }),
    [
      mode,
      connectionState,
      fallbackNotice,
      reachableEndpoints,
      dataset,
      validations,
      pushConfig,
      orchestrationMessages,
      activeTraceId,
      switchMode,
      refreshLive,
      validateAgentCard,
      cancelTask,
      retryDlq,
      updatePushConfig,
      testPushWebhook,
      simulateFailClosedProbe,
      addAgent,
      updateAgent,
      deleteAgent,
      toggleAgentEnabled,
      pingAgent,
      runOrchestratorCommand,
      recordRpcArtifact,
    ]
  );

  return <A2AProtocolContext.Provider value={value}>{children}</A2AProtocolContext.Provider>;
};

export function useA2AProtocol(): A2AProtocolContextValue {
  const ctx = useContext(A2AProtocolContext);
  if (!ctx) {
    throw new Error('useA2AProtocol must be used inside A2AProtocolProvider');
  }
  return ctx;
}

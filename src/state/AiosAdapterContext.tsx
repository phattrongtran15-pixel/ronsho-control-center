import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  LiveBridgeAiosAdapter,
  MockAiosAdapter,
  UI_ACTION_CONTRACTS,
  buildSelfHealthReport,
  loadStoredBridgeConfig,
  normalizeBridgeBaseUrl,
  nowUtcIso,
  saveStoredBridgeConfig,
  type ActionReceipt,
  type AiosAdapterMode,
  type AiosBridgeConfig,
  type AiosConnectionBadgeState,
  type AiosDataAdapter,
  type AiosEnvelope,
  type BridgeHealthPayload,
  type SelfHealthDiagnosticReport,
} from '../adapters/aiosAdapter';
import { DEMO_SNAPSHOT } from '../data/demoSnapshot';

import type { ControlCenterSnapshot } from '../types/controlCenter';

export interface AiosAdapterContextValue {
  config: AiosBridgeConfig;
  adapter: AiosDataAdapter;
  connectionBadge: AiosConnectionBadgeState;
  lastError: string | null;
  lastHealth: AiosEnvelope<BridgeHealthPayload> | null;
  liveSnapshot: ControlCenterSnapshot | null;
  isHydratingLive: boolean;
  diagnosticReport: SelfHealthDiagnosticReport;
  isProbing: boolean;
  lastReceipt: ActionReceipt | null;
  /** True when mode === 'LIVE' and Bridge is unreachable — mutations MUST block with READ_ONLY_FALLBACK */
  isWriteBlocked: boolean;
  updateConfig: (patch: Partial<AiosBridgeConfig>) => void;
  switchMode: (mode: AiosAdapterMode) => void;
  testConnection: () => Promise<AiosEnvelope<BridgeHealthPayload>>;
  refreshLiveSnapshot: () => Promise<ControlCenterSnapshot | null>;
  runFullSelfCheck: () => Promise<SelfHealthDiagnosticReport>;
  probeSingleAction: (actionId: string) => Promise<ActionReceipt>;
  recordActionReceipt: (receipt: ActionReceipt | null) => void;
  clearLastReceipt: () => void;
}

const AiosAdapterContext = createContext<AiosAdapterContextValue | null>(null);

export const AiosAdapterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<AiosBridgeConfig>(() => loadStoredBridgeConfig());
  const [connectionBadge, setConnectionBadge] = useState<AiosConnectionBadgeState>(() =>
    loadStoredBridgeConfig().mode === 'LIVE' ? 'UNKNOWN_OFFLINE' : 'MOCK_ACTIVE'
  );
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastHealth, setLastHealth] = useState<AiosEnvelope<BridgeHealthPayload> | null>(null);
  const [liveSnapshot, setLiveSnapshot] = useState<ControlCenterSnapshot | null>(null);
  const [isHydratingLive, setIsHydratingLive] = useState(false);
  const [isProbing, setIsProbing] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<ActionReceipt | null>(null);
  const [diagnosticReport, setDiagnosticReport] = useState<SelfHealthDiagnosticReport>(() =>
    buildSelfHealthReport({
      mode: loadStoredBridgeConfig().mode,
      baseUrl: loadStoredBridgeConfig().baseUrl,
      connectionBadge: loadStoredBridgeConfig().mode === 'LIVE' ? 'UNKNOWN_OFFLINE' : 'MOCK_ACTIVE',
      bridgeReachable: false,
      bridgeLatencyMs: null,
      dataUpdatedAtUtc: loadStoredBridgeConfig().mode === 'MOCK' ? nowUtcIso() : null,
      truthState: loadStoredBridgeConfig().mode === 'MOCK' ? 'MOCK' : 'UNKNOWN',
      staleThresholdSeconds: loadStoredBridgeConfig().staleThresholdSeconds,
      snapshot: DEMO_SNAPSHOT,
    })
  );

  const probeSeqRef = useRef(0);
  const lastVerifiedUrlRef = useRef<string | null>(null);
  const prevModeRef = useRef<AiosAdapterMode>(config.mode);

  const handleStatusChange = useCallback(
    (badge: AiosConnectionBadgeState, errorMessage: string | null) => {
      setConnectionBadge(badge);
      setLastError(errorMessage);
    },
    []
  );

  const adapter = useMemo<AiosDataAdapter>(() => {
    if (config.mode === 'LIVE') {
      return new LiveBridgeAiosAdapter({
        baseUrl: config.baseUrl,
        apiKey: config.apiKey,
        bearerToken: config.bearerToken,
        onStatusChange: handleStatusChange,
      });
    }
    return new MockAiosAdapter(config.baseUrl);
  }, [config.mode, config.baseUrl, config.apiKey, config.bearerToken, handleStatusChange]);

  const updateConfig = useCallback((patch: Partial<AiosBridgeConfig>) => {
    setConfig((prev) => {
      const next: AiosBridgeConfig = {
        ...prev,
        ...patch,
      };
      saveStoredBridgeConfig(next);
      return next;
    });
  }, []);

  const refreshLiveSnapshot = useCallback(async (): Promise<ControlCenterSnapshot | null> => {
    if (config.mode !== 'LIVE') return null;
    setIsHydratingLive(true);
    try {
      const bundle = await adapter.fetchLiveSnapshotBundle(lastHealth?.data ?? null);
      if (bundle.ok && bundle.source === 'aios_db' && bundle.data) {
        setLiveSnapshot(bundle.data);
        setConnectionBadge('LIVE_AIOS_DB');
        setLastError(null);
        setDiagnosticReport(
          buildSelfHealthReport({
            mode: 'LIVE',
            baseUrl: adapter.baseUrl,
            connectionBadge: 'LIVE_AIOS_DB',
            bridgeReachable: true,
            bridgeLatencyMs: lastHealth?.latency_ms ?? bundle.latency_ms ?? null,
            dataUpdatedAtUtc: bundle.updated_at_utc,
            truthState: bundle.truth_state,
            staleThresholdSeconds: config.staleThresholdSeconds,
            snapshot: bundle.data,
          })
        );
        return bundle.data;
      }
      return null;
    } finally {
      setIsHydratingLive(false);
    }
  }, [adapter, config.mode, config.staleThresholdSeconds, lastHealth]);

  const switchMode = useCallback(
    (mode: AiosAdapterMode) => {
      updateConfig({ mode });
      if (mode === 'MOCK') {
        setConnectionBadge('MOCK_ACTIVE');
        setLastError(null);
        setLiveSnapshot(null);
      } else {
        const normalizedCurrent = normalizeBridgeBaseUrl(config.baseUrl);
        const alreadyVerified =
          Boolean(lastHealth?.ok && lastHealth.source === 'aios_db') &&
          lastVerifiedUrlRef.current === normalizedCurrent;

        if (alreadyVerified && lastHealth) {
          setConnectionBadge('LIVE_AIOS_DB');
          setLastError(null);
          setDiagnosticReport(
            buildSelfHealthReport({
              mode: 'LIVE',
              baseUrl: normalizedCurrent,
              connectionBadge: 'LIVE_AIOS_DB',
              bridgeReachable: true,
              bridgeLatencyMs: lastHealth.latency_ms ?? null,
              dataUpdatedAtUtc: lastHealth.updated_at_utc,
              truthState: lastHealth.truth_state,
              staleThresholdSeconds: config.staleThresholdSeconds,
              snapshot: liveSnapshot ?? DEMO_SNAPSHOT,
            })
          );
        } else {
          setConnectionBadge('UNKNOWN_OFFLINE');
        }
      }
    },
    [config.baseUrl, config.staleThresholdSeconds, lastHealth, liveSnapshot, updateConfig]
  );

  const testConnection = useCallback(async (): Promise<AiosEnvelope<BridgeHealthPayload>> => {
    const seq = ++probeSeqRef.current;
    setIsProbing(true);
    try {
      // Always probe the real configured Live Bridge URL when user clicks Test Connection
      const liveProbe = new LiveBridgeAiosAdapter({
        baseUrl: config.baseUrl,
        apiKey: config.apiKey,
        bearerToken: config.bearerToken,
      });
      const res = await liveProbe.getHealth();
      if (seq !== probeSeqRef.current) return res;

      setLastHealth(res);
      if (res.ok && res.source === 'aios_db') {
        lastVerifiedUrlRef.current = liveProbe.baseUrl;
        setConnectionBadge('LIVE_AIOS_DB');
        setLastError(null);

        // Immediately hydrate live AIOS.db snapshot so diagnostics & screens show real data
        let hydrated: ControlCenterSnapshot | null = liveSnapshot;
        if (config.mode === 'LIVE') {
          setIsHydratingLive(true);
          try {
            const bundle = await liveProbe.fetchLiveSnapshotBundle(res.data);
            if (seq === probeSeqRef.current && bundle.ok && bundle.data) {
              hydrated = bundle.data;
              setLiveSnapshot(bundle.data);
            }
          } finally {
            setIsHydratingLive(false);
          }
        }
        if (seq !== probeSeqRef.current) return res;

        setDiagnosticReport(
          buildSelfHealthReport({
            mode: config.mode,
            baseUrl: liveProbe.baseUrl,
            connectionBadge: 'LIVE_AIOS_DB',
            bridgeReachable: true,
            bridgeLatencyMs: res.latency_ms ?? null,
            dataUpdatedAtUtc: res.updated_at_utc,
            truthState: res.truth_state,
            staleThresholdSeconds: config.staleThresholdSeconds,
            snapshot: hydrated ?? DEMO_SNAPSHOT,
          })
        );
      } else if (config.mode === 'LIVE') {
        lastVerifiedUrlRef.current = null;
        setConnectionBadge('MOCK_FALLBACK');
        const errText = res.error ?? `Không thể kết nối RON-SHO Bridge tại ${liveProbe.baseUrl}`;
        setLastError(errText);
        setDiagnosticReport(
          buildSelfHealthReport({
            mode: 'LIVE',
            baseUrl: liveProbe.baseUrl,
            connectionBadge: 'MOCK_FALLBACK',
            bridgeReachable: false,
            bridgeLatencyMs: res.latency_ms ?? null,
            dataUpdatedAtUtc: null,
            truthState: 'UNKNOWN',
            staleThresholdSeconds: config.staleThresholdSeconds,
            snapshot: DEMO_SNAPSHOT,
          })
        );
      } else {
        setConnectionBadge('MOCK_ACTIVE');
        setLastError(
          res.error ??
            `Bridge ${liveProbe.baseUrl} chưa phản hồi — đang hoạt động ổn định trên chế độ MOCK Preview.`
        );
      }
      return res;
    } finally {
      if (seq === probeSeqRef.current) {
        setIsProbing(false);
      }
    }
  }, [config.baseUrl, config.apiKey, config.bearerToken, config.mode, config.staleThresholdSeconds, liveSnapshot]);

  const runFullSelfCheck = useCallback(async (): Promise<SelfHealthDiagnosticReport> => {
    const seq = ++probeSeqRef.current;
    setIsProbing(true);
    try {
      if (config.mode === 'LIVE') {
        const health = await adapter.getHealth();
        if (seq !== probeSeqRef.current) {
          return diagnosticReport;
        }
        setLastHealth(health);
        const reachable = health.ok && health.source === 'aios_db';
        lastVerifiedUrlRef.current = reachable ? adapter.baseUrl : null;
        const badge: AiosConnectionBadgeState = reachable ? 'LIVE_AIOS_DB' : 'MOCK_FALLBACK';

        let hydrated: ControlCenterSnapshot | null = null;
        if (reachable) {
          setIsHydratingLive(true);
          try {
            const bundle = await adapter.fetchLiveSnapshotBundle(health.data);
            if (seq === probeSeqRef.current && bundle.ok && bundle.data) {
              hydrated = bundle.data;
              setLiveSnapshot(bundle.data);
            }
          } finally {
            setIsHydratingLive(false);
          }
        } else {
          setLiveSnapshot(null);
        }

        if (seq !== probeSeqRef.current) {
          return diagnosticReport;
        }

        const report = buildSelfHealthReport({
          mode: 'LIVE',
          baseUrl: adapter.baseUrl,
          connectionBadge: badge,
          bridgeReachable: reachable,
          bridgeLatencyMs: health.latency_ms ?? null,
          dataUpdatedAtUtc: reachable ? health.updated_at_utc : null,
          truthState: reachable ? health.truth_state : 'UNKNOWN',
          staleThresholdSeconds: config.staleThresholdSeconds,
          snapshot: hydrated ?? DEMO_SNAPSHOT,
        });
        setDiagnosticReport(report);
        setConnectionBadge(badge);
        setLastError(
          reachable
            ? null
            : health.error ?? `Bridge ${adapter.baseUrl} offline — READ_ONLY_FALLBACK đang kích hoạt.`
        );
        return report;
      }

      setLiveSnapshot(null);
      const report = await adapter.runSelfDiagnostics(config.staleThresholdSeconds);
      if (seq === probeSeqRef.current) {
        setDiagnosticReport(report);
        setConnectionBadge(report.connection_badge);
        setLastError(null);
      }
      return report;
    } finally {
      if (seq === probeSeqRef.current) {
        setIsProbing(false);
      }
    }
  }, [adapter, config.mode, config.staleThresholdSeconds]);

  // Auto-run self diagnostics & live hydration when mode or Bridge URL changes (debounced only while editing URL)
  useEffect(() => {
    const modeChanged = prevModeRef.current !== config.mode;
    prevModeRef.current = config.mode;

    if (config.mode === 'MOCK') {
      void runFullSelfCheck();
      return;
    }
    const trimmed = config.baseUrl.trim();
    if (!/^https?:\/\/[^/\s]+/i.test(trimmed)) {
      return;
    }
    const delayMs = modeChanged ? 0 : 450;
    const timer = window.setTimeout(() => {
      void runFullSelfCheck();
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [config.mode, config.baseUrl, config.apiKey, config.bearerToken, runFullSelfCheck]);

  const probeSingleAction = useCallback(
    async (actionId: string): Promise<ActionReceipt> => {
      const spec = UI_ACTION_CONTRACTS.find((a) => a.action_id === actionId);
      const ts = nowUtcIso();
      if (!spec) {
        const missing: ActionReceipt = {
          action_id: actionId,
          executed: false,
          verified: false,
          accepted: false,
          readback_ok: false,
          requires_sovereign_approval: false,
          blocked_reason: 'VALIDATION_ERROR',
          truth_state: 'ERROR',
          source: 'unknown',
          updated_at_utc: ts,
          message: `Không tìm thấy hợp đồng cho nút ${actionId}.`,
        };
        setLastReceipt(missing);
        return missing;
      }

      let env: AiosEnvelope<ActionReceipt>;
      // In LIVE mode, never pollute real production AIOS.db with synthetic probe rows
      if (config.mode === 'LIVE') {
        const health = await adapter.getHealth();
        const isLiveOk = health.ok && health.source === 'aios_db';
        const receipt: ActionReceipt = {
          action_id: spec.action_id,
          executed: isLiveOk && !spec.requires_sovereign_approval,
          verified: isLiveOk,
          accepted: false,
          readback_ok: isLiveOk,
          requires_sovereign_approval: spec.requires_sovereign_approval,
          ...(isLiveOk
            ? spec.requires_sovereign_approval
              ? { blocked_reason: 'SOVEREIGN_APPROVAL_REQUIRED' as const }
              : {}
            : { blocked_reason: 'READ_ONLY_FALLBACK' as const }),
          truth_state: isLiveOk ? 'VERIFIED' : 'UNKNOWN',
          source: isLiveOk ? 'aios_db' : 'unknown',
          updated_at_utc: nowUtcIso(),
          message: isLiveOk
            ? spec.requires_sovereign_approval
              ? `[LIVE DRY-CHECK] ${spec.button_label} đạt chuẩn (${spec.method} ${spec.endpoint}) — khóa T4 chờ Ron xác nhận trực tiếp.`
              : `[LIVE DRY-CHECK] ${spec.button_label} sẵn sàng ghi AIOS.db (${spec.method} ${spec.endpoint}) — không tạo dữ liệu rác khi kiểm thử.`
            : `[READ_ONLY_FALLBACK] Bridge offline — ${spec.button_label} đang khóa ghi an toàn.`,
        };
        setLastReceipt(receipt);
        return receipt;
      }

      if (actionId === 'ACT_M02_DECISION_VERDICT') {
        env = await adapter.actDecisionVerdict({
          decision_id: 'DEC-PROBE-01',
          verdict: 'APPROVE',
          sovereign_confirmed: false,
        });
      } else if (actionId === 'ACT_M02_AUTO_VERIFY_SWEEP') {
        env = await adapter.actRunA2aAutoVerify();
      } else if (actionId === 'ACT_M04_ORCHESTRATOR_DISPATCH') {
        env = await adapter.actDispatchOrchestrator({ prompt: 'Self-health probe dispatch' });
      } else if (actionId === 'ACT_M15_CREATE_PROJECT') {
        env = await adapter.actCreateProject({ code: 'PROBE', name: 'Health Probe Project' });
      } else if (actionId === 'ACT_M15_ADD_PROJECT_TASK') {
        env = await adapter.actAddProjectTask('PRJ-PROBE', { title: 'Health Probe Task' });
      } else if (actionId === 'ACT_M15_MOVE_TASK_TO_DONE') {
        env = await adapter.actTransitionProjectTask({
          project_id: 'PRJ-PROBE',
          task_id: 'TSK-PROBE',
          target_column: 'DONE',
        });
      } else if (actionId === 'ACT_M15_RON_APPROVE_T4') {
        env = await adapter.actSovereignApproveTask({
          project_id: 'PRJ-PROBE',
          task_id: 'TSK-PROBE',
          sovereign_confirmed: false,
        });
      } else {
        // Read-only mock probe
        const receipt: ActionReceipt = {
          action_id: spec.action_id,
          executed: true,
          verified: false,
          accepted: false,
          readback_ok: false,
          requires_sovereign_approval: spec.requires_sovereign_approval,
          truth_state: 'MOCK',
          source: 'mock',
          updated_at_utc: nowUtcIso(),
          message: `[MOCK] ${spec.button_label} chạy mô phỏng ổn định (${spec.method} ${spec.endpoint}).`,
        };
        setLastReceipt(receipt);
        return receipt;
      }

      const receipt: ActionReceipt =
        env.data ?? {
          action_id: spec.action_id,
          executed: false,
          verified: false,
          accepted: false,
          readback_ok: false,
          requires_sovereign_approval: spec.requires_sovereign_approval,
          blocked_reason: 'READ_ONLY_FALLBACK',
          truth_state: env.truth_state,
          source: env.source,
          updated_at_utc: env.updated_at_utc,
          message: env.error ?? 'Không nhận được biên lai hành động từ Adapter.',
        };
      setLastReceipt(receipt);
      return receipt;
    },
    [adapter, config.mode]
  );

  const isWriteBlocked = config.mode === 'LIVE' && connectionBadge !== 'LIVE_AIOS_DB';

  const value = useMemo<AiosAdapterContextValue>(
    () => ({
      config,
      adapter,
      connectionBadge,
      lastError,
      lastHealth,
      liveSnapshot,
      isHydratingLive,
      diagnosticReport,
      isProbing,
      lastReceipt,
      isWriteBlocked,
      updateConfig,
      switchMode,
      testConnection,
      refreshLiveSnapshot,
      runFullSelfCheck,
      probeSingleAction,
      recordActionReceipt: setLastReceipt,
      clearLastReceipt: () => setLastReceipt(null),
    }),
    [
      config,
      adapter,
      connectionBadge,
      lastError,
      lastHealth,
      liveSnapshot,
      isHydratingLive,
      diagnosticReport,
      isProbing,
      lastReceipt,
      isWriteBlocked,
      updateConfig,
      switchMode,
      testConnection,
      refreshLiveSnapshot,
      runFullSelfCheck,
      probeSingleAction,
    ]
  );

  return <AiosAdapterContext.Provider value={value}>{children}</AiosAdapterContext.Provider>;
};

export function useAiosAdapter(): AiosAdapterContextValue {
  const ctx = useContext(AiosAdapterContext);
  if (!ctx) {
    throw new Error('useAiosAdapter must be used inside AiosAdapterProvider');
  }
  return ctx;
}

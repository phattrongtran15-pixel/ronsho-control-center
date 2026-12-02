import { useCallback, useEffect, useRef, useState } from 'react';
import type { ControlCenterSnapshot } from '../types/controlCenter';
import {
  advanceHealthTelemetry,
  buildInitialHealthTelemetry,
  type SystemHealthTelemetryState,
} from '../components/editorial/systemHealthPulse';

export interface UseSystemHealthPulseOptions {
  snapshot: ControlCenterSnapshot;
  maintenanceMode: boolean;
  intervalMs?: number;
  initialLive?: boolean;
}

export interface UseSystemHealthPulseResult {
  telemetry: SystemHealthTelemetryState;
  isLive: boolean;
  toggleLive: () => void;
  triggerScanPulse: () => void;
}

/**
 * Drives real-time sliding-window telemetry samples (CPU, Memory, Network)
 * for the M01 System Health Pulse panel. Responds immediately to Maintenance
 * Mode transitions and diagnostic scan pulses without layout jitter.
 */
export function useSystemHealthPulse({
  snapshot,
  maintenanceMode,
  intervalMs = 1500,
  initialLive = true,
}: UseSystemHealthPulseOptions): UseSystemHealthPulseResult {
  const [isLive, setIsLive] = useState(initialLive);
  const [telemetry, setTelemetry] = useState<SystemHealthTelemetryState>(() =>
    buildInitialHealthTelemetry(snapshot, maintenanceMode, { intervalMs })
  );

  const snapshotRef = useRef(snapshot);
  const maintenanceRef = useRef(maintenanceMode);
  const scanBoostUntilRef = useRef(0);
  const prevMaintenanceRef = useRef(maintenanceMode);

  snapshotRef.current = snapshot;
  maintenanceRef.current = maintenanceMode;

  // Immediate smooth telemetry response when Maintenance Mode is toggled.
  useEffect(() => {
    if (prevMaintenanceRef.current === maintenanceMode) return;
    prevMaintenanceRef.current = maintenanceMode;
    setTelemetry((prev) =>
      advanceHealthTelemetry(prev, snapshotRef.current, {
        maintenanceMode,
        scanBoost: Date.now() < scanBoostUntilRef.current,
        nowMs: Date.now(),
      })
    );
  }, [maintenanceMode]);

  // Continuous live telemetry stream interval.
  useEffect(() => {
    if (!isLive) return;
    const timer = window.setInterval(() => {
      const nowMs = Date.now();
      setTelemetry((prev) =>
        advanceHealthTelemetry(prev, snapshotRef.current, {
          maintenanceMode: maintenanceRef.current,
          scanBoost: nowMs < scanBoostUntilRef.current,
          nowMs,
        })
      );
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isLive, intervalMs]);

  const toggleLive = useCallback(() => {
    setIsLive((prev) => !prev);
  }, []);

  const triggerScanPulse = useCallback(() => {
    const nowMs = Date.now();
    scanBoostUntilRef.current = nowMs + 2800;
    setTelemetry((prev) =>
      advanceHealthTelemetry(prev, snapshotRef.current, {
        maintenanceMode: maintenanceRef.current,
        scanBoost: true,
        nowMs,
      })
    );
  }, []);

  return {
    telemetry,
    isLive,
    toggleLive,
    triggerScanPulse,
  };
}

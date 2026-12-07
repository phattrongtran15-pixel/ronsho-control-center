import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ControlCenterSnapshot } from '../types/controlCenter';
import {
  appendSimulatedEvent,
  createSimulatedTimelineEvent,
  type OperationalTimelineEvent,
} from '../components/editorial/operationalTimeline';

export interface UseOperationalTimelineLiveOptions {
  baseEvents: OperationalTimelineEvent[];
  snapshot: ControlCenterSnapshot;
  locale: 'vi' | 'en';
  /** Live simulation mode is enabled only when simulation/demo mode is permitted */
  simulationAllowed: boolean;
  /** Interval in milliseconds between appended simulated telemetry points */
  intervalMs?: number;
  /** Maximum retained timeline points in the horizontal buffer */
  maxPoints?: number;
}

export interface UseOperationalTimelineLiveResult {
  events: OperationalTimelineEvent[];
  isLive: boolean;
  canSimulateLive: boolean;
  appendedCount: number;
  latestThroughputRpm: number | null;
  toggleLive: () => void;
  startLive: () => void;
  stopLive: () => void;
  resetLive: () => void;
}

/**
 * Enables a toggleable "Live" simulation stream on the System Operational Timeline
 * that appends new throughput & status-transition events at regular intervals.
 */
export function useOperationalTimelineLive({
  baseEvents,
  snapshot,
  locale,
  simulationAllowed,
  intervalMs = 2000,
  maxPoints = 36,
}: UseOperationalTimelineLiveOptions): UseOperationalTimelineLiveResult {
  const [isLive, setIsLive] = useState(false);
  const [simulatedEvents, setSimulatedEvents] = useState<OperationalTimelineEvent[]>([]);
  const sequenceRef = useRef(0);
  const lastTimestampRef = useRef<number>(
    baseEvents[baseEvents.length - 1]?.timestampUtcMs ?? Date.parse('2026-11-28T12:34:00Z')
  );

  // Reset simulated stream cleanly when snapshot or locale changes so labels stay localized
  useEffect(() => {
    setSimulatedEvents([]);
    sequenceRef.current = 0;
    lastTimestampRef.current =
      baseEvents[baseEvents.length - 1]?.timestampUtcMs ?? Date.parse('2026-11-28T12:34:00Z');
  }, [baseEvents]);

  // Stop live mode automatically if simulation mode is turned off
  useEffect(() => {
    if (!simulationAllowed && isLive) {
      setIsLive(false);
    }
  }, [simulationAllowed, isLive]);

  useEffect(() => {
    if (!isLive || !simulationAllowed) return undefined;

    const timer = window.setInterval(() => {
      const nextEvent = createSimulatedTimelineEvent({
        snapshot,
        locale,
        sequence: sequenceRef.current,
        lastTimestampUtcMs: lastTimestampRef.current,
        stepSeconds: 20,
      });
      sequenceRef.current += 1;
      lastTimestampRef.current = nextEvent.timestampUtcMs;

      setSimulatedEvents((prev) => {
        const merged = appendSimulatedEvent([...baseEvents, ...prev], nextEvent, maxPoints);
        // Keep only the simulated suffix if buffer hasn't trimmed baseEvents, or keep tail
        const baseIds = new Set(baseEvents.map((e) => e.id));
        return merged.filter((e) => !baseIds.has(e.id));
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isLive, simulationAllowed, snapshot, locale, intervalMs, maxPoints, baseEvents]);

  const events = useMemo(() => {
    if (simulatedEvents.length === 0) return baseEvents;
    const combined = [...baseEvents, ...simulatedEvents];
    if (combined.length <= maxPoints) return combined;
    return combined.slice(combined.length - maxPoints);
  }, [baseEvents, simulatedEvents, maxPoints]);

  const latestThroughputRpm = useMemo<number | null>(() => {
    const last = events[events.length - 1];
    return typeof last?.throughputRpm === 'number' && Number.isFinite(last.throughputRpm)
      ? last.throughputRpm
      : null;
  }, [events]);

  const startLive = useCallback(() => {
    if (simulationAllowed) setIsLive(true);
  }, [simulationAllowed]);

  const stopLive = useCallback(() => {
    setIsLive(false);
  }, []);

  const toggleLive = useCallback(() => {
    if (!simulationAllowed) return;
    setIsLive((prev) => !prev);
  }, [simulationAllowed]);

  const resetLive = useCallback(() => {
    setIsLive(false);
    setSimulatedEvents([]);
    sequenceRef.current = 0;
    lastTimestampRef.current =
      baseEvents[baseEvents.length - 1]?.timestampUtcMs ?? Date.parse('2026-11-28T12:34:00Z');
  }, [baseEvents]);

  return {
    events,
    isLive,
    canSimulateLive: simulationAllowed,
    appendedCount: simulatedEvents.length,
    latestThroughputRpm,
    toggleLive,
    startLive,
    stopLive,
    resetLive,
  };
}

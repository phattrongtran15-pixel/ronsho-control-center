import type { AnomalyHeatmapModel, HeatmapIntensity } from './anomalyHeatmap';

export type AnomalyAudioVolume = 'low' | 'medium' | 'high';

export type CriticalPeakAlertReason =
  | 'new_peak_window'
  | 'new_critical_cell'
  | 'peak_intensified';

export interface CriticalPeakFingerprint {
  peakSlotIndex: number;
  peakWindowLabel: string;
  peakWindowTotal: number;
  peakCellId: string;
  peakCellCount: number;
  peakCellIntensity: HeatmapIntensity;
  criticalCellIds: string[];
}

export interface CriticalPeakAlertEvent {
  id: string;
  reason: CriticalPeakAlertReason;
  windowLabel: string;
  cellId: string;
  dayLabel: string;
  timeRangeLabel: string;
  count: number;
  delta: number;
  dominantAgent: string;
  detectedAtMs: number;
}

export interface SubtleChimeNoteSpec {
  freqHz: number;
  delaySec: number;
  durationSec: number;
  gainMultiplier: number;
}

export interface AudioPlaybackResult {
  played: boolean;
  reason?: 'ok' | 'unsupported' | 'blocked' | 'error';
}

/**
 * Deliberately conservative gain ceiling so alerts remain refined and
 * non-intrusive inside an operations control room.
 */
export const ANOMALY_AUDIO_GAIN_MAP: Record<AnomalyAudioVolume, number> = {
  low: 0.055,
  medium: 0.1,
  high: 0.16,
};

export const DEFAULT_ALERT_COOLDOWN_MS = 3000;

/**
 * Extracts a deterministic baseline fingerprint of the heatmap's current
 * critical peak-load windows for diffing against future updates.
 */
export function extractHeatmapPeakFingerprint(
  model: AnomalyHeatmapModel
): CriticalPeakFingerprint {
  const criticalCellIds: string[] = [];
  for (const row of model.rows) {
    for (const cell of row.cells) {
      if (cell.intensity >= 4) {
        criticalCellIds.push(cell.id);
      }
    }
  }
  criticalCellIds.sort();

  return {
    peakSlotIndex: model.peakSlotIndex,
    peakWindowLabel: model.peakWindowLabel,
    peakWindowTotal: model.peakWindowTotal,
    peakCellId: model.peakCell.id,
    peakCellCount: model.peakCell.activeCount,
    peakCellIntensity: model.peakCell.intensity,
    criticalCellIds,
  };
}

/**
 * Compares the previous heatmap fingerprint with a newly computed heatmap model
 * and returns a structured alert event only when a new critical peak-load
 * failure window emerges or intensifies. Returns null on initial baseline.
 */
export function detectCriticalPeakTransition(
  previous: CriticalPeakFingerprint | null,
  nextModel: AnomalyHeatmapModel,
  nowMs: number = Date.now()
): CriticalPeakAlertEvent | null {
  if (!previous) return null;
  if (nextModel.peakCell.intensity < 4 || nextModel.peakCell.activeCount <= 0) {
    return null;
  }

  // 1. Recurring time-of-day peak window shifted to a different slot at critical tier
  if (nextModel.peakSlotIndex !== previous.peakSlotIndex) {
    return {
      id: `PEAK-WIN-${nextModel.peakSlotIndex}-${nowMs}`,
      reason: 'new_peak_window',
      windowLabel: nextModel.peakWindowLabel,
      cellId: nextModel.peakCell.id,
      dayLabel: nextModel.peakCell.dayLabel,
      timeRangeLabel: nextModel.peakCell.timeRangeLabel,
      count: nextModel.peakWindowTotal,
      delta: Math.max(1, nextModel.peakWindowTotal - previous.peakWindowTotal),
      dominantAgent: nextModel.peakCell.dominantAgent,
      detectedAtMs: nowMs,
    };
  }

  // 2. A new day×slot cell newly crossed into critical (Tier-4) intensity
  const prevCriticalSet = new Set(previous.criticalCellIds);
  let newestCriticalCell = null as AnomalyHeatmapModel['peakCell'] | null;
  for (const row of nextModel.rows) {
    for (const cell of row.cells) {
      if (cell.intensity >= 4 && !prevCriticalSet.has(cell.id)) {
        if (!newestCriticalCell || cell.activeCount > newestCriticalCell.activeCount) {
          newestCriticalCell = cell;
        }
      }
    }
  }

  if (newestCriticalCell) {
    return {
      id: `PEAK-CELL-${newestCriticalCell.id}-${nowMs}`,
      reason: 'new_critical_cell',
      windowLabel: `${newestCriticalCell.timeRangeLabel} (+07)`,
      cellId: newestCriticalCell.id,
      dayLabel: newestCriticalCell.dayLabel,
      timeRangeLabel: newestCriticalCell.timeRangeLabel,
      count: newestCriticalCell.activeCount,
      delta: 1,
      dominantAgent: newestCriticalCell.dominantAgent,
      detectedAtMs: nowMs,
    };
  }

  // 3. The active critical peak-load failure window intensified further
  const windowDelta = nextModel.peakWindowTotal - previous.peakWindowTotal;
  const cellDelta = nextModel.peakCell.activeCount - previous.peakCellCount;
  if (windowDelta > 0 || cellDelta > 0) {
    return {
      id: `PEAK-SPIKE-${nextModel.peakCell.id}-${nowMs}`,
      reason: 'peak_intensified',
      windowLabel: nextModel.peakWindowLabel,
      cellId: nextModel.peakCell.id,
      dayLabel: nextModel.peakCell.dayLabel,
      timeRangeLabel: nextModel.peakCell.timeRangeLabel,
      count: nextModel.peakWindowTotal,
      delta: Math.max(windowDelta, cellDelta),
      dominantAgent: nextModel.peakCell.dominantAgent,
      detectedAtMs: nowMs,
    };
  }

  return null;
}

/**
 * Pure gate enforcing user preference and anti-spam cooldown before playback.
 */
export function shouldPlayAlertSound(params: {
  enabled: boolean;
  lastPlayedAtMs: number | null;
  nowMs: number;
  cooldownMs?: number;
}): boolean {
  if (!params.enabled) return false;
  const cooldown = params.cooldownMs ?? DEFAULT_ALERT_COOLDOWN_MS;
  if (params.lastPlayedAtMs === null) return true;
  return params.nowMs - params.lastPlayedAtMs >= cooldown;
}

/**
 * Produces a gentle two-tone harmonic chime recipe (pure soft musical intervals
 * in the mid-frequency vocal warmth band, avoiding shrill high-pitched alarms).
 */
export function buildSubtleChimeNotes(
  reason: CriticalPeakAlertReason | 'test'
): SubtleChimeNoteSpec[] {
  if (reason === 'new_peak_window' || reason === 'new_critical_cell') {
    // Soft minor-third / fifth studio pulse (E5 -> G5 -> D5 gentle resolve)
    return [
      { freqHz: 523.25, delaySec: 0, durationSec: 0.22, gainMultiplier: 0.9 },
      { freqHz: 659.25, delaySec: 0.12, durationSec: 0.34, gainMultiplier: 1.0 },
    ];
  }

  if (reason === 'peak_intensified') {
    // Warm double-tap chime (A4 -> C#5)
    return [
      { freqHz: 440.0, delaySec: 0, durationSec: 0.18, gainMultiplier: 0.85 },
      { freqHz: 554.37, delaySec: 0.11, durationSec: 0.28, gainMultiplier: 0.95 },
    ];
  }

  // Settings preview chime (C5 -> G5 soft confirmation)
  return [
    { freqHz: 523.25, delaySec: 0, durationSec: 0.2, gainMultiplier: 0.9 },
    { freqHz: 783.99, delaySec: 0.11, durationSec: 0.3, gainMultiplier: 0.85 },
  ];
}

type WebkitAudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let sharedAudioContext: AudioContext | null = null;

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext || (window as WebkitAudioWindow).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new AudioCtx();
  }
  return sharedAudioContext;
}

/**
 * Synthesizes a subtle, non-intrusive studio chime using the Web Audio API
 * (sine oscillator routed through a gentle low-pass filter and smooth ADSR
 * gain envelope to prevent clicks or harshness).
 */
export async function playSubtlePeakAlertChime(options?: {
  volume?: AnomalyAudioVolume;
  reason?: CriticalPeakAlertReason | 'test';
}): Promise<AudioPlaybackResult> {
  const ctx = getSharedAudioContext();
  if (!ctx) {
    return { played: false, reason: 'unsupported' };
  }

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') {
      return { played: false, reason: 'blocked' };
    }

    const volume = options?.volume ?? 'low';
    const baseGain = ANOMALY_AUDIO_GAIN_MAP[volume] ?? ANOMALY_AUDIO_GAIN_MAP.low;
    const notes = buildSubtleChimeNotes(options?.reason ?? 'new_peak_window');
    const startTime = ctx.currentTime + 0.01;

    // Gentle low-pass filter softens upper harmonics for a warm, quiet chime
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, startTime);
    filter.Q.setValueAtTime(0.7, startTime);
    filter.connect(ctx.destination);

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freqHz, startTime + note.delaySec);

      const noteStart = startTime + note.delaySec;
      const peakGain = Math.max(0.001, baseGain * note.gainMultiplier);
      const attackEnd = noteStart + 0.022;
      const noteEnd = noteStart + note.durationSec;

      gainNode.gain.setValueAtTime(0.0001, noteStart);
      gainNode.gain.linearRampToValueAtTime(peakGain, attackEnd);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, noteEnd);

      osc.connect(gainNode);
      gainNode.connect(filter);

      osc.start(noteStart);
      osc.stop(noteEnd + 0.02);
    }

    return { played: true, reason: 'ok' };
  } catch {
    return { played: false, reason: 'error' };
  }
}

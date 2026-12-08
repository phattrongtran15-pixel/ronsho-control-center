import React, { useEffect, useRef, useState } from 'react';
import { Languages, Mic, MicOff, ShieldAlert, Volume2 } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

const TARGET_LANGUAGES = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'vi-VN', label: 'Tiếng Việt' },
  { code: 'ja-JP', label: '日本語 (Japanese)' },
  { code: 'ko-KR', label: '한국어 (Korean)' },
  { code: 'fr-FR', label: 'Français (French)' },
  { code: 'de-DE', label: 'Deutsch (German)' },
  { code: 'es-ES', label: 'Español (Spanish)' },
  { code: 'zh-CN', label: '中文 (Mandarin)' },
];

interface TranscriptEntry {
  id: string;
  role: 'source' | 'translated';
  text: string;
}

function downsampleTo16kPcm(input: Float32Array, inputSampleRate: number): Int16Array {
  const targetRate = 16000;
  if (inputSampleRate === targetRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }
  const ratio = inputSampleRate / targetRate;
  const newLen = Math.round(input.length / ratio);
  const out = new Int16Array(newLen);
  for (let i = 0; i < newLen; i++) {
    const idx = Math.min(input.length - 1, Math.floor(i * ratio));
    const s = Math.max(-1, Math.min(1, input[idx]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToFloat32Pcm(b64: string): Float32Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

export const LiveTranslatePanel: React.FC = () => {
  const { bi } = useI18n();
  const [targetLang, setTargetLang] = useState('en-US');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const captureCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef<number>(0);

  const stopSession = () => {
    try {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'audio_end' }));
      }
      wsRef.current?.close();
    } catch {
      // ignore
    }
    wsRef.current = null;

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (captureCtxRef.current) {
      void captureCtxRef.current.close();
      captureCtxRef.current = null;
    }
    if (playbackCtxRef.current) {
      void playbackCtxRef.current.close();
      playbackCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    nextPlayTimeRef.current = 0;
    setStatus('idle');
  };

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, []);

  const scheduleAudioChunk = (b64: string) => {
    const ctx = playbackCtxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const samples = base64ToFloat32Pcm(b64);
    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.015, nextPlayTimeRef.current);
    source.start(startAt);
    nextPlayTimeRef.current = startAt + buffer.duration;
  };

  const appendTranscript = (role: 'source' | 'translated', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) {
        return [...prev.slice(0, -1), { ...last, text: `${last.text} ${clean}` }];
      }
      return [...prev.slice(-19), { id: `${Date.now()}-${Math.random()}`, role, text: clean }];
    });
  };

  const startSession = async () => {
    if (status !== 'idle') return;
    setError(null);
    setStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      mediaStreamRef.current = stream;

      const playbackCtx = new AudioContext({ sampleRate: 24000 });
      playbackCtxRef.current = playbackCtx;
      nextPlayTimeRef.current = playbackCtx.currentTime;

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${wsProto}//${window.location.host}/api/ws/live-translate?targetLang=${encodeURIComponent(targetLang)}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            data?: string;
            text?: string;
            message?: string;
          };
          if (msg.type === 'ready') {
            setStatus('live');
          } else if (msg.type === 'audio' && msg.data) {
            scheduleAudioChunk(msg.data);
          } else if (msg.type === 'input_transcript' && msg.text) {
            appendTranscript('source', msg.text);
          } else if (msg.type === 'output_transcript' && msg.text) {
            appendTranscript('translated', msg.text);
          } else if (msg.type === 'interrupted') {
            if (playbackCtxRef.current) {
              nextPlayTimeRef.current = playbackCtxRef.current.currentTime;
            }
          } else if (msg.type === 'error') {
            setError(msg.message || 'Live translation stream error.');
            stopSession();
          } else if (msg.type === 'closed') {
            stopSession();
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        setError('WebSocket connection to live translation endpoint failed.');
        stopSession();
      };

      ws.onopen = () => {
        const captureCtx = new AudioContext();
        captureCtxRef.current = captureCtx;
        const source = captureCtx.createMediaStreamSource(stream);
        const processor = captureCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (ev) => {
          if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
          const channelData = ev.inputBuffer.getChannelData(0);
          const pcm16 = downsampleTo16kPcm(channelData, captureCtx.sampleRate);
          wsRef.current.send(
            JSON.stringify({
              type: 'audio',
              data: int16ToBase64(pcm16),
              mimeType: 'audio/pcm;rate=16000',
            })
          );
        };

        source.connect(processor);
        processor.connect(captureCtx.destination);
      };
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start microphone translation.');
      stopSession();
    }
  };

  return (
    <div className="space-y-4" data-testid="ai-translate-panel">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0 max-w-full overflow-hidden">
        <label className="flex items-center gap-2.5 min-w-0 max-w-full overflow-hidden">
          <Languages className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
          <span className="font-mono-tech text-[11.5px] uppercase text-[var(--text-muted)] shrink-0">
            {bi('Ngôn ngữ đích:', 'Target language:')}
          </span>
          <select
            data-testid="ai-translate-lang"
            value={targetLang}
            disabled={status !== 'idle'}
            onChange={(e) => setTargetLang(e.target.value)}
            className="w-full max-w-full min-w-0 truncate h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)]"
          >
            {TARGET_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label} ({l.code})
              </option>
            ))}
          </select>
        </label>

        {status === 'idle' ? (
          <button
            type="button"
            data-testid="ai-translate-start-btn"
            onClick={() => void startSession()}
            className="h-9 px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11.5px] font-bold uppercase tracking-[0.06em] inline-flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>{bi('Bắt đầu phiên dịch trực tiếp', 'Start Live Translation')}</span>
          </button>
        ) : (
          <button
            type="button"
            data-testid="ai-translate-stop-btn"
            onClick={stopSession}
            className="h-9 px-4 bg-[var(--data-coral)] text-white font-mono-tech text-[11.5px] font-bold uppercase tracking-[0.06em] inline-flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer"
          >
            <MicOff className="w-3.5 h-3.5" />
            <span>{status === 'connecting' ? bi('Đang kết nối...', 'Connecting...') : bi('Dừng phiên dịch', 'Stop Translation')}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 border border-[var(--data-coral)] bg-[var(--bg-canvas)] text-[12.5px] text-[var(--data-coral)] flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="p-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] min-h-[160px] max-h-[280px] overflow-y-auto space-y-2.5">
        <div className="flex items-center justify-between text-[11px] font-mono-tech uppercase text-[var(--text-muted)]">
          <span>{bi('Phụ đề & Âm thanh trực tiếp (16kHz -> 24kHz)', 'Live Transcript & Audio Feed (16kHz -> 24kHz)')}</span>
          <span className="inline-flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>{status === 'live' ? 'LIVE' : status.toUpperCase()}</span>
          </span>
        </div>

        {transcripts.length === 0 ? (
          <div className="py-8 text-center text-[13px] text-[var(--text-muted)]">
            {bi(
              'Nhấn Bắt đầu và nói vào micro để nghe bản dịch giọng nói và văn bản thời gian thực.',
              'Click Start and speak into your microphone to hear real-time voice translation and live captions.'
            )}
          </div>
        ) : (
          transcripts.map((entry) => (
            <div
              key={entry.id}
              className={`p-2.5 border text-[13px] ${
                entry.role === 'translated'
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
              }`}
            >
              <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.06em] text-[var(--text-muted)] mr-2">
                {entry.role === 'translated' ? targetLang : bi('Gốc', 'Source')}:
              </span>
              <span>{entry.text}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

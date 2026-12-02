import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Gamepad2, Loader2, Play, Send, ShieldAlert, Square } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

const SUPPORTED_KEYS = new Set(['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

type GenieLiveSession = {
  send: (payload: Record<string, unknown>) => void;
  receive: () => AsyncIterable<unknown>;
  complete: () => Promise<void>;
};

export const GenieWorldPanel: React.FC = () => {
  const { bi } = useI18n();
  const [worldPrompt, setWorldPrompt] = useState(
    'An atmospheric cyber-architectural control terrace overlooking a glowing obsidian harbor at dusk, crisp volumetric lighting, first-person exploration.'
  );
  const [steerPrompt, setSteerPrompt] = useState('');
  const [status, setStatus] = useState<'idle' | 'minting' | 'active'>('idle');
  const [remainingSec, setRemainingSec] = useState(120);
  const [error, setError] = useState<string | null>(null);
  const [lastSteerAt, setLastSteerAt] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sessionRef = useRef<GenieLiveSession | null>(null);
  const countdownRef = useRef<number | null>(null);
  const pressedKeysRef = useRef<Set<string>>(new Set());

  const stopWorld = useCallback(async () => {
    if (countdownRef.current !== null) {
      window.clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    pressedKeysRef.current.clear();

    const sess = sessionRef.current;
    sessionRef.current = null;
    if (sess) {
      try {
        await sess.complete();
      } catch {
        // ignore close errors
      }
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStatus('idle');
    setRemainingSec(120);
  }, []);

  useEffect(() => {
    return () => {
      void stopWorld();
    };
  }, [stopWorld]);

  const sendKeyEvent = useCallback((key: string, action: 'key_down' | 'key_up') => {
    const sess = sessionRef.current;
    if (!sess) return;
    try {
      sess.send({
        user_action: {
          [action]: { key },
        },
      });
    } catch {
      // ignore if closing
    }
  }, []);

  useEffect(() => {
    if (status !== 'active') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (!SUPPORTED_KEYS.has(e.key) || e.repeat) return;
      e.preventDefault();
      pressedKeysRef.current.add(e.key);
      sendKeyEvent(e.key, 'key_down');
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!SUPPORTED_KEYS.has(e.key)) return;
      if (pressedKeysRef.current.has(e.key)) {
        pressedKeysRef.current.delete(e.key);
        sendKeyEvent(e.key, 'key_up');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [status, sendKeyEvent]);

  const launchWorld = async () => {
    if (!worldPrompt.trim() || status !== 'idle') return;
    setError(null);
    setStatus('minting');

    try {
      const resp = await fetch('/api/ai/genie/session', { method: 'POST' });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);

      const { interactionId, authToken } = data as { interactionId: string; authToken: string };
      const browserAi = new GoogleGenAI({
        apiKey: authToken,
        apiVersion: 'v1beta',
      });

      const connectFn = (
        browserAi.interactions as unknown as {
          connect: (id: string, opts: Record<string, unknown>) => Promise<GenieLiveSession>;
        }
      ).connect;

      const session = await connectFn.call(browserAi.interactions, interactionId, {
        transport: 'webrtc',
        videoElement: videoRef.current ?? undefined,
      });

      sessionRef.current = session;
      setStatus('active');
      setRemainingSec(120);

      // Drain incoming session events so the live transport remains healthy
      void (async () => {
        try {
          for await (const _event of session.receive()) {
            if (!sessionRef.current) break;
          }
        } catch {
          // stream closed
        }
      })();

      // Initialize the playable world (no `type` field inside world_prompt)
      session.send({
        world_setup: {
          world_prompt: {
            text: worldPrompt.trim(),
          },
        },
      });

      countdownRef.current = window.setInterval(() => {
        setRemainingSec((prev) => {
          if (prev <= 1) {
            void stopWorld();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to launch Genie 4 playable world.');
      await stopWorld();
    }
  };

  const handleSteer = () => {
    const now = Date.now();
    if (!sessionRef.current || !steerPrompt.trim() || now - lastSteerAt < 2000) return;
    setLastSteerAt(now);
    sessionRef.current.send({
      world_setup: {
        world_prompt: {
          text: steerPrompt.trim(),
        },
      },
    });
    setSteerPrompt('');
  };

  return (
    <div className="space-y-4" data-testid="ai-genie-panel">
      <div className="flex flex-col md:flex-row gap-2">
        <input
          type="text"
          data-testid="ai-genie-prompt"
          value={worldPrompt}
          disabled={status !== 'idle'}
          onChange={(e) => setWorldPrompt(e.target.value)}
          placeholder={bi('Mô tả thế giới tương tác 3D muốn khởi tạo...', 'Describe the interactive playable world to generate...')}
          className="flex-1 h-10 px-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
        />

        {status === 'idle' ? (
          <button
            type="button"
            data-testid="ai-genie-launch-btn"
            onClick={() => void launchWorld()}
            disabled={!worldPrompt.trim()}
            className="h-10 px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11.5px] font-bold uppercase tracking-[0.06em] inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-45 cursor-pointer shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{bi('Khởi tạo thế giới', 'Launch World')}</span>
          </button>
        ) : (
          <button
            type="button"
            data-testid="ai-genie-stop-btn"
            onClick={() => void stopWorld()}
            className="h-10 px-4 bg-[var(--data-coral)] text-white font-mono-tech text-[11.5px] font-bold uppercase tracking-[0.06em] inline-flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer shrink-0"
          >
            {status === 'minting' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Square className="w-3.5 h-3.5" />}
            <span>{status === 'minting' ? bi('Đang tạo phiên...', 'Connecting...') : `${bi('Dừng', 'Stop')} (${remainingSec}s)`}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 border border-[var(--data-coral)] bg-[var(--bg-canvas)] text-[12.5px] text-[var(--data-coral)] flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Video Viewport */}
      <div className="relative aspect-video w-full bg-[#09090b] border border-[var(--border-strong)] overflow-hidden flex items-center justify-center">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
        />
        {status === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center p-4 pointer-events-none">
            <Gamepad2 className="w-8 h-8 text-[var(--accent-primary)] opacity-80" />
            <div className="font-mono-tech text-[12px] text-[var(--text-secondary)]">
              {bi('Dùng phím WASD hoặc mũi tên để di chuyển sau khi khởi tạo WebRTC stream', 'Use WASD or Arrow keys to navigate once the WebRTC stream starts')}
            </div>
          </div>
        )}
      </div>

      {/* Controls & Mid-Session Steering */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {[
            { key: 'w', icon: <ArrowUp className="w-3.5 h-3.5" />, label: 'W' },
            { key: 'a', icon: <ArrowLeft className="w-3.5 h-3.5" />, label: 'A' },
            { key: 's', icon: <ArrowDown className="w-3.5 h-3.5" />, label: 'S' },
            { key: 'd', icon: <ArrowRight className="w-3.5 h-3.5" />, label: 'D' },
          ].map((ctrl) => (
            <button
              key={ctrl.key}
              type="button"
              disabled={status !== 'active'}
              onMouseDown={() => sendKeyEvent(ctrl.key, 'key_down')}
              onMouseUp={() => sendKeyEvent(ctrl.key, 'key_up')}
              onMouseLeave={() => sendKeyEvent(ctrl.key, 'key_up')}
              className="h-9 px-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-mono-tech text-[11.5px] inline-flex items-center gap-1 disabled:opacity-40 hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              {ctrl.icon}
              <span>{ctrl.label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 flex gap-2 max-w-md">
          <input
            type="text"
            value={steerPrompt}
            disabled={status !== 'active'}
            onChange={(e) => setSteerPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSteer();
            }}
            placeholder={bi('Điều hướng bối cảnh trực tiếp...', 'Steer world mid-session...')}
            className="flex-1 h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)] disabled:opacity-40"
          />
          <button
            type="button"
            disabled={status !== 'active' || !steerPrompt.trim()}
            onClick={handleSteer}
            className="h-9 px-3 border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{bi('Điều hướng', 'Steer')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

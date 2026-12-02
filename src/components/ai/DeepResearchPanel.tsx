import React, { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Check, Compass, Loader2, Search, ShieldAlert, Square } from 'lucide-react';
import { useAuth } from '../../state/AuthContext';
import { useI18n } from '../../i18n/I18nContext';

interface ResearchProgressStep {
  kind: 'thought' | 'search' | 'output' | 'step';
  summary: string;
}

interface ResearchSnapshot {
  id: string;
  status: string;
  progressSteps: ResearchProgressStep[];
  reportText: string;
}

export const DeepResearchPanel: React.FC<{ onSaved?: () => void }> = ({ onSaved }) => {
  const { bi } = useI18n();
  const { user, authFetch } = useAuth();

  const [prompt, setPrompt] = useState(
    'Compare best practices for fail-closed human-in-the-loop governance gates and distributed fencing tokens in multi-agent AI control planes.'
  );
  const [snapshot, setSnapshot] = useState<ResearchSnapshot | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);

  const pollTimerRef = useRef<number | null>(null);
  const clockTimerRef = useRef<number | null>(null);
  const activeIdRef = useRef<string | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (clockTimerRef.current !== null) {
      window.clearInterval(clockTimerRef.current);
      clockTimerRef.current = null;
    }
    setIsRunning(false);
  };

  useEffect(() => {
    return () => {
      stopPolling();
    };
  }, []);

  const pollOnce = async (id: string) => {
    try {
      const resp = await fetch(`/api/ai/deep-research/${encodeURIComponent(id)}`);
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      const next = data as ResearchSnapshot;
      setSnapshot(next);

      if (next.status === 'completed' || next.status === 'failed' || next.status === 'cancelled') {
        stopPolling();
        if (next.status === 'failed') {
          setError('Deep Research job ended with status: failed.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to poll research status.');
      stopPolling();
    }
  };

  const startResearch = async () => {
    if (!prompt.trim() || isRunning) return;
    stopPolling();
    setError(null);
    setSavedOk(false);
    setElapsedSec(0);
    setIsRunning(true);

    try {
      const resp = await fetch('/api/ai/deep-research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);

      const initial = data as ResearchSnapshot;
      setSnapshot(initial);
      activeIdRef.current = initial.id;

      if (initial.status === 'completed') {
        setIsRunning(false);
        return;
      }

      clockTimerRef.current = window.setInterval(() => {
        setElapsedSec((s) => s + 1);
      }, 1000);

      pollTimerRef.current = window.setInterval(() => {
        if (activeIdRef.current) {
          void pollOnce(activeIdRef.current);
        }
      }, 5000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to launch Deep Research.');
      stopPolling();
    }
  };

  const handleSave = async () => {
    if (!user || !snapshot?.reportText) return;
    const resp = await authFetch('/api/records', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        featureType: 'deep_research',
        title: prompt.slice(0, 120),
        inputSummary: `Status: ${snapshot.status} · Steps: ${snapshot.progressSteps.length}`,
        resultJson: JSON.stringify(snapshot),
      }),
    });
    if (resp.ok) {
      setSavedOk(true);
      onSaved?.();
    }
  };

  return (
    <div className="space-y-4" data-testid="ai-research-panel">
      <div className="space-y-2.5">
        <textarea
          rows={3}
          data-testid="ai-research-input"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={bi(
            'Nhập đề tài nghiên cứu chuyên sâu cần tổng hợp đa nguồn...',
            'Enter an in-depth research brief to investigate across multiple sources...'
          )}
          className="w-full p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
        />

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="ai-research-run-btn"
              onClick={() => void startResearch()}
              disabled={isRunning || !prompt.trim()}
              className="h-9 px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11.5px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-45 cursor-pointer"
            >
              {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Compass className="w-3.5 h-3.5" />}
              <span>{isRunning ? bi(`Đang nghiên cứu (${elapsedSec}s)`, `Researching (${elapsedSec}s)`) : bi('Bắt đầu nghiên cứu sâu', 'Start Deep Research')}</span>
            </button>

            {isRunning && (
              <button
                type="button"
                onClick={stopPolling}
                className="h-9 px-3 border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[12px] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3 h-3" />
                <span>{bi('Dừng theo dõi', 'Stop polling')}</span>
              </button>
            )}
          </div>

          {snapshot?.reportText && user && (
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={savedOk}
              className="h-9 px-3 border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[12px] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {savedOk ? <Check className="w-3.5 h-3.5 text-[var(--data-emerald)]" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
              <span>{savedOk ? bi('Đã lưu', 'Saved') : bi('Lưu báo cáo', 'Save report')}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 border border-[var(--data-coral)] bg-[var(--bg-canvas)] text-[12.5px] text-[var(--data-coral)] flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {snapshot && (
        <div className="space-y-3" data-testid="ai-research-result">
          <div className="px-3.5 py-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[12px] font-mono-tech">
            <span className="text-[var(--text-secondary)]">
              ID: <strong className="text-[var(--text-primary)]">{snapshot.id.slice(0, 18)}</strong>
            </span>
            <span className="text-[var(--accent-kicker)] uppercase font-bold">{snapshot.status}</span>
          </div>

          {snapshot.progressSteps.length > 0 && (
            <div className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2 max-h-[200px] overflow-y-auto">
              <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                {bi('Tiến trình truy xuất & lập luận', 'Live Research Trace')} ({snapshot.progressSteps.length})
              </div>
              {snapshot.progressSteps.map((step, i) => (
                <div key={i} className="text-[12.5px] text-[var(--text-secondary)] flex items-start gap-2">
                  {step.kind === 'search' ? (
                    <Search className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 mt-0.5" />
                  ) : (
                    <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)] shrink-0 mt-0.5">#{i + 1}</span>
                  )}
                  <span>{step.summary}</span>
                </div>
              ))}
            </div>
          )}

          {snapshot.reportText && (
            <div className="p-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13.5px] text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed max-h-[420px] overflow-y-auto">
              {snapshot.reportText}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

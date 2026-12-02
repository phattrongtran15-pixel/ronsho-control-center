import React, { useMemo, useState } from 'react';
import { BookmarkPlus, Check, Loader2, Scale, ShieldAlert } from 'lucide-react';
import { useControlCenter } from '../../state/ControlCenterContext';
import { useAuth } from '../../state/AuthContext';
import { useI18n } from '../../i18n/I18nContext';

interface NoulAnswer {
  type: 'noul';
  noul: number;
  confidence: number;
}

interface ChoiceAnswer {
  type: 'choice';
  choice: string;
  confidence: number;
  probabilities: Record<string, number>;
}

interface ScoreAnswer {
  type: 'score';
  score: number;
  confidence: number;
  legend: Record<string, string>;
  probabilities: Record<string, number>;
}

interface DecisionApiResponse {
  model: string;
  answers: {
    requires_t4_escalation?: NoulAnswer;
    routing_queue?: ChoiceAnswer;
    severity_score?: ScoreAnswer;
  };
}

interface DecisionTriagePanelProps {
  initialText?: string;
  compact?: boolean;
  onSaved?: () => void;
}

export const DecisionTriagePanel: React.FC<DecisionTriagePanelProps> = ({
  initialText,
  compact = false,
  onSaved,
}) => {
  const { bi } = useI18n();
  const { snapshot } = useControlCenter();
  const { user, authFetch } = useAuth();

  const defaultDossierText = useMemo(() => {
    if (initialText) return initialText;
    const first = snapshot.decisions[0];
    if (!first) return '';
    return `${first.id} (${first.priority} · ${first.workId}): ${first.mission}\nProblem: ${first.problem}\nExpected: ${first.expected}\nActual: ${first.actual}`;
  }, [initialText, snapshot.decisions]);

  const [dossierText, setDossierText] = useState(defaultDossierText);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DecisionApiResponse | null>(null);
  const [savedOk, setSavedOk] = useState(false);

  const runDecision = async () => {
    if (!dossierText.trim()) return;
    setLoading(true);
    setError(null);
    setSavedOk(false);
    try {
      const resp = await fetch('/api/ai/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: dossierText }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `HTTP ${resp.status}`);
      }
      setResult(data as DecisionApiResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Decision evaluation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user || !result) return;
    try {
      const resp = await authFetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          featureType: 'decision',
          title: dossierText.split('\n')[0].slice(0, 120),
          inputSummary: dossierText.slice(0, 400),
          resultJson: JSON.stringify(result),
        }),
      });
      if (resp.ok) {
        setSavedOk(true);
        onSaved?.();
      }
    } catch {
      // ignore
    }
  };

  const noul = result?.answers?.requires_t4_escalation;
  const choice = result?.answers?.routing_queue;
  const score = result?.answers?.severity_score;

  return (
    <div className="space-y-4" data-testid="ai-decision-panel">
      {/* Preset Selector */}
      {!compact && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-mono-tech text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)] mr-1">
            {bi('Nạp hồ sơ:', 'Load dossier:')}
          </span>
          {snapshot.decisions.slice(0, 4).map((dec) => (
            <button
              key={dec.id}
              type="button"
              onClick={() =>
                setDossierText(
                  `${dec.id} (${dec.priority} · ${dec.workId}): ${dec.mission}\nProblem: ${dec.problem}\nExpected: ${dec.expected}\nActual: ${dec.actual}`
                )
              }
              className="h-7 px-2.5 text-[11.5px] font-mono-tech border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              {dec.id} ({dec.priority})
            </button>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <textarea
          data-testid="ai-decision-input"
          rows={compact ? 3 : 4}
          value={dossierText}
          onChange={(e) => setDossierText(e.target.value)}
          placeholder={bi(
            'Nhập mô tả hồ sơ quyết định, sự cố hoặc yêu cầu cần chấm điểm ưu tiên...',
            'Enter decision dossier, incident, or operational brief to classify and score...'
          )}
          className="w-full p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
        />

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            data-testid="ai-decision-run-btn"
            onClick={() => void runDecision()}
            disabled={loading || !dossierText.trim()}
            className="h-9 px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11.5px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-45 cursor-pointer"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Scale className="w-3.5 h-3.5" />}
            <span>{bi('Chấm điểm & Phân tuyến', 'Score & Route')}</span>
          </button>

          {result && user && (
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={savedOk}
              className="h-9 px-3 border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[12px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {savedOk ? <Check className="w-3.5 h-3.5 text-[var(--data-emerald)]" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
              <span>{savedOk ? bi('Đã lưu', 'Saved') : bi('Lưu vào lịch sử', 'Save record')}</span>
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

      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5" data-testid="ai-decision-result">
          {/* 1. Noul (Yes / No) */}
          {noul && (
            <div className="p-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
              <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                {bi('Leo thang chủ quyền T4 (Noul)', 'T4 Escalation (Noul)')}
              </div>
              <div className="flex items-baseline justify-between">
                <span className="font-display text-[22px] font-bold text-[var(--text-primary)]">
                  {noul.noul >= 0.5 ? 'YES' : 'NO'}
                </span>
                <span className="font-mono-tech text-[12.5px] font-bold text-[var(--accent-kicker)] tabular-nums">
                  P(true) = {Math.round(noul.noul * 100)}%
                </span>
              </div>
              <div className="h-2 w-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${Math.round(noul.noul * 100)}%`,
                    backgroundColor: noul.noul >= 0.5 ? 'var(--data-coral)' : 'var(--data-emerald)',
                  }}
                />
              </div>
              <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
                {bi('Độ tin cậy hiệu chuẩn:', 'Calibrated confidence:')} {Math.round(noul.confidence * 100)}%
              </div>
            </div>
          )}

          {/* 2. Choice (Routing) */}
          {choice && (
            <div className="p-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
              <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                {bi('Phân tuyến xử lý (Choice)', 'Module Routing (Choice)')}
              </div>
              <div className="font-mono-tech text-[12.5px] font-bold text-[var(--accent-kicker)] break-all">
                {choice.choice}
              </div>
              <div className="space-y-1.5">
                {Object.entries(choice.probabilities)
                  .sort((a, b) => b[1] - a[1])
                  .map(([key, prob]) => (
                    <div key={key} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[11px] font-mono-tech">
                        <span className="text-[var(--text-secondary)] truncate pr-2">{key}</span>
                        <span className="text-[var(--text-primary)] tabular-nums">{Math.round(prob * 100)}%</span>
                      </div>
                      <div className="h-1.5 bg-[var(--bg-surface)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--accent-primary)]"
                          style={{ width: `${Math.round(prob * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 3. Score (Rubric 0..4) */}
          {score && (
            <div className="p-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
              <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                {bi('Thang điểm nghiêm trọng (0–4)', 'Severity Rubric (0–4)')}
              </div>
              <div className="flex items-baseline justify-between">
                <span className="font-display text-[22px] font-bold text-[var(--text-primary)] tabular-nums">
                  {score.score.toFixed(2)} / 4.00
                </span>
                <span className="font-mono-tech text-[12px] text-[var(--text-muted)] tabular-nums">
                  Conf {Math.round(score.confidence * 100)}%
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1 pt-1">
                {Object.entries(score.probabilities).map(([lvl, prob]) => (
                  <div key={lvl} className="text-center space-y-1">
                    <div className="h-10 bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-end overflow-hidden">
                      <div
                        className="w-full"
                        style={{
                          height: `${Math.max(4, Math.round(prob * 100))}%`,
                          backgroundColor: Number(lvl) >= 3 ? 'var(--data-coral)' : 'var(--accent-primary)',
                        }}
                      />
                    </div>
                    <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">L{lvl}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

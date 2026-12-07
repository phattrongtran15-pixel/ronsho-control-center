import React, { useMemo, useState } from 'react';
import { ArrowUpRight, BookmarkPlus, Check, Image as ImageIcon, Loader2, Search, ShieldAlert, X } from 'lucide-react';
import { useControlCenter } from '../../state/ControlCenterContext';
import { useAuth } from '../../state/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import type { InspectorSelection, ModuleId } from '../../types/controlCenter';

interface SemanticMatch {
  id: string;
  type: string;
  title: string;
  text: string;
  similarity: number;
  similarityPct: number;
}

interface SemanticMatchResponse {
  model: string;
  dimensions: number;
  matches: SemanticMatch[];
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      const idx = raw.indexOf(',');
      resolve(idx >= 0 ? raw.slice(idx + 1) : raw);
    };
    reader.onerror = () => reject(new Error('Failed to read media file.'));
    reader.readAsDataURL(file);
  });
}

export const SemanticSearchPanel: React.FC<{ onSaved?: () => void }> = ({ onSaved }) => {
  const { bi } = useI18n();
  const { snapshot, navigate } = useControlCenter();
  const { user, authFetch } = useAuth();

  const [queryText, setQueryText] = useState(
    'Human sovereignty conflict, fail-closed acceptance gate, and MCP tool exposure drift'
  );
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SemanticMatchResponse | null>(null);
  const [savedOk, setSavedOk] = useState(false);

  const corpus = useMemo(() => {
    const items: Array<{ id: string; type: string; title: string; text: string }> = [];
    snapshot.decisions.forEach((d) =>
      items.push({ id: d.id, type: 'DECISION', title: d.mission, text: `${d.problem} ${d.expected}` })
    );
    snapshot.gaps.forEach((g) =>
      items.push({ id: g.id, type: 'GAP', title: g.title, text: g.summary })
    );
    snapshot.incidents.forEach((i) =>
      items.push({ id: i.id, type: 'INCIDENT', title: i.title, text: i.rootCause })
    );
    snapshot.blocks.forEach((b) =>
      items.push({ id: b.id, type: 'BLOCK', title: b.name, text: `${b.layer} ${b.responsibility}` })
    );
    snapshot.workflows.slice(0, 12).forEach((w) =>
      items.push({ id: w.workflowId, type: 'WORKFLOW', title: w.name, text: `${w.macroCycle} ${w.process}` })
    );
    return items.slice(0, 36);
  }, [snapshot]);

  const jumpToEntity = (match: SemanticMatch) => {
    const map: Record<string, { mod: ModuleId; selType: InspectorSelection['type'] }> = {
      DECISION: { mod: 'M02_DECISIONS', selType: 'DECISION' },
      GAP: { mod: 'M06_RUNTIME_OPS', selType: 'GAP' },
      INCIDENT: { mod: 'M06_RUNTIME_OPS', selType: 'INCIDENT' },
      BLOCK: { mod: 'M08_ARCHITECTURE', selType: 'BLOCK' },
      WORKFLOW: { mod: 'M10_KNOWLEDGE', selType: 'WORKFLOW' },
    };
    const target = map[match.type];
    if (target) {
      navigate(target.mod, { type: target.selType, id: match.id }, true);
    }
  };

  const runMatch = async () => {
    if (!queryText.trim() && !mediaFile) return;
    setLoading(true);
    setError(null);
    setSavedOk(false);
    try {
      let queryMedia: { mimeType: string; dataBase64: string } | undefined;
      if (mediaFile) {
        queryMedia = {
          mimeType: mediaFile.type || 'image/png',
          dataBase64: await readAsBase64(mediaFile),
        };
      }

      const resp = await fetch('/api/ai/semantic-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queryText,
          queryMedia,
          candidates: corpus,
          topK: 8,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      setResult(data as SemanticMatchResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Semantic matching failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user || !result) return;
    const resp = await authFetch('/api/records', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        featureType: 'semantic_match',
        title: (queryText || mediaFile?.name || 'Multimodal match').slice(0, 120),
        inputSummary: `Top match: ${result.matches[0]?.id ?? 'N/A'} (${result.matches[0]?.similarityPct != null ? `${result.matches[0].similarityPct}%` : '—'})`,
        resultJson: JSON.stringify(result),
      }),
    });
    if (resp.ok) {
      setSavedOk(true);
      onSaved?.();
    }
  };

  return (
    <div className="space-y-4" data-testid="ai-semantic-panel">
      <div className="flex flex-col md:flex-row gap-2">
        <input
          type="text"
          data-testid="ai-semantic-input"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void runMatch();
          }}
          placeholder={bi(
            'Nhập mô tả ngữ nghĩa để tìm thực thể RON-SHO (Decision, GAP, Block, OW)...',
            'Search RON-SHO entities (Decisions, GAPs, Blocks, OWs) by semantic meaning...'
          )}
          className="flex-1 h-10 px-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
        />

        <label className="h-10 px-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer shrink-0">
          <ImageIcon className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span className="truncate max-w-[120px]">{mediaFile ? mediaFile.name : bi('Ảnh/Âm thanh', 'Image/Audio')}</span>
          <input
            type="file"
            accept="image/*,audio/*"
            onChange={(e) => setMediaFile(e.target.files?.[0] ?? null)}
            className="hidden"
          />
        </label>

        {mediaFile && (
          <button
            type="button"
            onClick={() => setMediaFile(null)}
            aria-label="Clear media attachment"
            className="h-10 w-10 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          data-testid="ai-semantic-run-btn"
          onClick={() => void runMatch()}
          disabled={loading || (!queryText.trim() && !mediaFile)}
          className="h-10 px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11.5px] font-bold uppercase tracking-[0.06em] inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-45 cursor-pointer shrink-0"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          <span>{bi('So khớp ngữ nghĩa', 'Match')}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 border border-[var(--data-coral)] bg-[var(--bg-canvas)] text-[12.5px] text-[var(--data-coral)] flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="space-y-2.5" data-testid="ai-semantic-result">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
              {bi('Xếp hạng độ tương đồng Cosine', 'Ranked Cosine Similarity')} · {result.dimensions}d
            </span>
            {user && (
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={savedOk}
                className="h-7 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11.5px] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savedOk ? <Check className="w-3 h-3 text-[var(--data-emerald)]" /> : <BookmarkPlus className="w-3 h-3" />}
                <span>{savedOk ? bi('Đã lưu', 'Saved') : bi('Lưu', 'Save')}</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            {result.matches.map((m) => (
              <button
                key={`${m.type}-${m.id}`}
                type="button"
                onClick={() => jumpToEntity(m)}
                className="w-full p-3 text-left hover:bg-[var(--bg-hover)] transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)]">
                      {m.id}
                    </span>
                    <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">{m.type}</span>
                    <span className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                      {m.title}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[var(--text-secondary)] truncate">{m.text}</p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="w-20 h-1.5 bg-[var(--bg-surface)] overflow-hidden hidden sm:block">
                    <div
                      className="h-full bg-[var(--accent-primary)]"
                      style={{ width: `${m.similarityPct}%` }}
                    />
                  </div>
                  <span className="font-mono-tech text-[12px] font-bold text-[var(--text-primary)] tabular-nums w-11 text-right">
                    {m.similarityPct}%
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

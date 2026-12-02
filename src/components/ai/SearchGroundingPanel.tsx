import React, { useState } from 'react';
import { BookmarkPlus, Check, ExternalLink, Globe, Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../state/AuthContext';
import { useI18n } from '../../i18n/I18nContext';

interface GroundingSource {
  title: string;
  uri: string;
}

interface SearchApiResponse {
  model: string;
  text: string;
  webSearchQueries: string[];
  sources: GroundingSource[];
}

export const SearchGroundingPanel: React.FC<{ onSaved?: () => void }> = ({ onSaved }) => {
  const { bi } = useI18n();
  const { user, authFetch } = useAuth();
  const [query, setQuery] = useState(
    'What are the latest Model Context Protocol (MCP) specification updates for tool discovery and health checks?'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchApiResponse | null>(null);
  const [savedOk, setSavedOk] = useState(false);

  const runSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setSavedOk(false);
    try {
      const resp = await fetch('/api/ai/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      setResult(data as SearchApiResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Search grounding request failed.');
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
        featureType: 'search',
        title: query.slice(0, 120),
        inputSummary: query.slice(0, 400),
        resultJson: JSON.stringify(result),
      }),
    });
    if (resp.ok) {
      setSavedOk(true);
      onSaved?.();
    }
  };

  return (
    <div className="space-y-4" data-testid="ai-search-panel">
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          data-testid="ai-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void runSearch();
          }}
          placeholder={bi('Đặt câu hỏi cần kiểm chứng bằng Google Search thời gian thực...', 'Ask a question grounded in live Google Search...')}
          className="flex-1 h-10 px-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
        />
        <button
          type="button"
          data-testid="ai-search-run-btn"
          onClick={() => void runSearch()}
          disabled={loading || !query.trim()}
          className="h-10 px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11.5px] font-bold uppercase tracking-[0.06em] inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-45 cursor-pointer shrink-0"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
          <span>{bi('Tra cứu Web', 'Run Search')}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 border border-[var(--data-coral)] bg-[var(--bg-canvas)] text-[12.5px] text-[var(--data-coral)] flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="space-y-3" data-testid="ai-search-result">
          <div className="p-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--accent-kicker)]">
                {bi('Kết quả đối chiếu web', 'Grounded Response')}
              </span>
              {user && (
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={savedOk}
                  className="h-7 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11.5px] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {savedOk ? <Check className="w-3 h-3 text-[var(--data-emerald)]" /> : <BookmarkPlus className="w-3 h-3" />}
                  <span>{savedOk ? bi('Đã lưu', 'Saved') : bi('Lưu', 'Save')}</span>
                </button>
              )}
            </div>
            <div className="text-[13.5px] text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
              {result.text}
            </div>
          </div>

          {result.sources.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                {bi('Nguồn trích dẫn Google Search', 'Google Search Citations')} ({result.sources.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {result.sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--accent-primary)] flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="text-[12.5px] font-medium text-[var(--text-primary)] truncate">
                      {src.title}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

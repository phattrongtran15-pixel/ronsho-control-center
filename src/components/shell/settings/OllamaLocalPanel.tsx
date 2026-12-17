import React, { useCallback, useEffect, useState } from 'react';
import { Cpu } from 'lucide-react';
import { PANEL_BUTTON_CLASS, PANEL_INPUT_CLASS, PanelNotice, SettingsPanelFrame, type PanelTone } from './SettingsPanelFrame';
import { workspaceFetch, type OllamaTagsResponse } from './workspaceLocalApi';

const STORAGE_URL = 'ronsho.cc.ollamaBaseUrl';
const STORAGE_MODEL = 'ronsho.cc.ollamaFallbackModel';

function readStore(key: string, fallback: string): string {
  try {
    return window.localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // storage unavailable (private mode) — keep in-memory only
  }
}

function formatGb(bytes: number): string {
  return bytes > 0 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : '—';
}

export function OllamaLocalPanel() {
  const [baseUrl, setBaseUrl] = useState(() => readStore(STORAGE_URL, 'http://127.0.0.1:11434'));
  const [fallbackModel, setFallbackModel] = useState(() => readStore(STORAGE_MODEL, ''));
  const [result, setResult] = useState<OllamaTagsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const probe = useCallback(async (url: string) => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ baseUrl: url }).toString();
      setResult(await workspaceFetch<OllamaTagsResponse>(`/api/workspace-local/ollama/tags?${qs}`, { timeoutMs: 6000 }));
      writeStore(STORAGE_URL, url);
    } catch (err) {
      setResult(null);
      setError(String((err as Error).message));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void probe(baseUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickModel = (name: string) => {
    setFallbackModel(name);
    writeStore(STORAGE_MODEL, name);
  };

  const tone: PanelTone = error ? 'alert' : result?.ok ? 'live' : result ? 'warn' : 'idle';
  const label = error ? 'ERROR' : result?.ok ? `${result.models.length} MODEL` : result ? 'NO SERVER' : 'CHECKING';

  return (
    <SettingsPanelFrame
      testId="settings-panel-ollama"
      title="Máy chủ AI cục bộ (Ollama)"
      subtitle="Chỉ cho phép địa chỉ loopback. Chọn model dự phòng khi mất mạng."
      icon={<Cpu className="w-4 h-4" />}
      tone={tone}
      statusLabel={label}
      loading={loading}
      onRefresh={() => void probe(baseUrl)}
    >
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          aria-label="Địa chỉ Ollama"
          className={PANEL_INPUT_CLASS}
        />
        <button type="button" onClick={() => void probe(baseUrl)} disabled={loading} className={PANEL_BUTTON_CLASS}>
          Kiểm tra
        </button>
      </div>
      {error && <PanelNotice text={error} tone="alert" />}
      {result && <PanelNotice text={result.detail} tone={result.ok ? 'live' : 'warn'} />}
      {result?.ok && result.models.length > 0 && (
        <ul className="space-y-1.5" data-testid="settings-panel-ollama-models">
          {result.models.map((m) => (
            <li key={m.name}>
              <button
                type="button"
                onClick={() => pickModel(m.name)}
                className={`w-full text-left px-2.5 py-2 border text-[12px] flex items-center justify-between gap-2 ${
                  fallbackModel === m.name
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-hover)]'
                    : 'border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <span className="font-semibold text-[var(--text-primary)] truncate">{m.name}</span>
                <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)] shrink-0">
                  {m.parameterSize || '—'} · {formatGb(m.sizeBytes)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {fallbackModel && <PanelNotice text={`Model dự phòng: ${fallbackModel}`} tone="idle" />}
    </SettingsPanelFrame>
  );
}

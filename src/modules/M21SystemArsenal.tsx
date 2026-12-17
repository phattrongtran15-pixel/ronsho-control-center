import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Lock, Play, RefreshCw, Search, ShieldCheck, Wrench } from 'lucide-react';
import {
  PLAYGROUND_DEFAULT_ARGS,
  executeArsenalToolTest,
  loadArsenalCapabilities,
  type ArsenalStateSnapshot,
  type PlaygroundRunResult,
} from '../components/system/arsenalApi';

type ArsenalTab = 'TOOLS' | 'SKILLS' | 'VAULT_FEATURES';

export const M21SystemArsenal: React.FC = () => {
  const [snap, setSnap] = useState<ArsenalStateSnapshot>({
    sourceState: 'CHECKING',
    payload: null,
    lastGoodReadUtc: null,
    errorDetail: null,
  });
  const [tab, setTab] = useState<ArsenalTab>('TOOLS');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [killSwitchLocked, setKillSwitchLocked] = useState(false);
  const [openTool, setOpenTool] = useState<string | null>(null);
  const [argsByTool, setArgsByTool] = useState<Record<string, string>>(PLAYGROUND_DEFAULT_ARGS);
  const [runByTool, setRunByTool] = useState<Record<string, PlaygroundRunResult>>({});
  const [runningTool, setRunningTool] = useState<string | null>(null);

  const refresh = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const ksResp = await fetch('/health/kill-switch', { cache: 'no-store' }).catch(() => null);
      if (ksResp && ksResp.ok) {
        const ksJson = (await ksResp.json()) as { enabled?: boolean };
        setKillSwitchLocked(Boolean(ksJson?.enabled));
      }
      setSnap(await loadArsenalCapabilities(force, false));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh(false);
  }, [refresh]);

  const isRunLocked = snap.sourceState !== 'LIVE' || killSwitchLocked;
  const badgeStyle =
    snap.sourceState === 'LIVE'
      ? 'border-[var(--status-ok)] text-[var(--status-ok)] bg-[var(--status-ok-bg)]'
      : snap.sourceState === 'STALE'
        ? 'border-[var(--status-warn)] text-[var(--status-warn)] bg-[var(--status-warn-bg)]'
        : snap.sourceState === 'QUERY_ERROR'
          ? 'border-[var(--status-danger)] text-[var(--status-danger)] bg-[var(--status-danger-bg)]'
          : 'border-[var(--border-strong)] text-[var(--text-muted)] bg-[var(--bg-elevated)]';

  const tools = useMemo(() => {
    const list = snap.payload?.tools ?? [];
    const q = query.trim().toLowerCase();
    return !q ? list : list.filter((t) => t.name.toLowerCase().includes(q) || t.tier.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
  }, [snap.payload?.tools, query]);

  const skills = useMemo(() => {
    const list = snap.payload?.skills ?? [];
    const q = query.trim().toLowerCase();
    return !q ? list : list.filter((s) => s.slug.toLowerCase().includes(q) || s.description.toLowerCase().includes(q));
  }, [snap.payload?.skills, query]);

  const handleRunTool = async (toolName: string) => {
    if (isRunLocked || runningTool) return;
    setRunningTool(toolName);
    try {
      const rawArgs = argsByTool[toolName] ?? PLAYGROUND_DEFAULT_ARGS[toolName] ?? '{}';
      const res = await executeArsenalToolTest(toolName, rawArgs);
      setRunByTool((prev) => ({ ...prev, [toolName]: res }));
    } catch {
      setSnap(await loadArsenalCapabilities(false, true));
    } finally {
      setRunningTool(null);
    }
  };

  const sum = snap.payload?.summary;

  return (
    <div data-testid="module-m21-system-arsenal" className="max-w-[1440px] mx-auto px-4 md:px-7 py-4 space-y-4">
      <header className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono-tech text-[10.5px] font-bold px-1.5 py-0.5 border border-[var(--accent-primary)] text-[var(--accent-kicker)]">SC-03B · SYS-09</span>
            <span data-testid="arsenal-source-badge" className={`font-mono-tech text-[10.5px] font-bold px-2 py-0.5 border ${badgeStyle}`}>
              {snap.sourceState}
              {snap.sourceState === 'STALE' && snap.lastGoodReadUtc ? ` · Mốc tốt cuối: ${snap.lastGoodReadUtc}` : ''}
            </span>
            {killSwitchLocked && (
              <span className="font-mono-tech text-[10.5px] font-bold px-2 py-0.5 border border-[var(--status-danger)] text-[var(--status-danger)]">KILL-SWITCH 423 LOCKED</span>
            )}
          </div>
          <h1 className="font-display text-[20px] sm:text-[22px] font-bold text-[var(--text-primary)]">System Arsenal &amp; Read-Only Tool Playground</h1>
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            Kho công cụ AI, kỹ năng SSOT và Vault SQLite qua proxy /api/v1/workspace/capabilities (tự khóa nút chạy thử khi nguồn STALE hoặc QUERY_ERROR).
          </p>
        </div>
        <button
          type="button"
          data-testid="arsenal-refresh-btn"
          onClick={() => void refresh(true)}
          disabled={loading}
          className="h-9 px-3.5 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11.5px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới nguồn</span>
        </button>
      </header>

      {(snap.errorDetail || killSwitchLocked) && (
        <div role="alert" data-testid="arsenal-failclosed-banner" className="p-3.5 border border-[var(--status-warn)] bg-[var(--bg-surface)] flex items-start gap-2.5 text-[12.5px]">
          <AlertTriangle className="w-4 h-4 text-[var(--status-warn)] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-semibold text-[var(--text-primary)]">
              {killSwitchLocked ? 'Đang đóng băng khẩn cấp (HTTP 423): Toàn bộ nút Chạy thử công cụ đã bị khóa.' : snap.errorDetail}
            </div>
            {snap.lastGoodReadUtc && <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">Mốc đọc tốt cuối cùng: {snap.lastGoodReadUtc}</div>}
          </div>
        </div>
      )}

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {[
          { label: 'AI Tools đang nối', val: sum ? String(sum.total_tools) : '—', sub: sum ? `${sum.tier1_tools} Tier-1 Read-Only` : snap.sourceState },
          { label: 'Skills SSOT đã cài', val: sum ? String(sum.total_skills) : '—', sub: '.agents/skills & capabilities' },
          { label: 'Vault SQLite Online', val: sum ? `${sum.dbs_online}/${snap.payload?.databases.length ?? 2}` : '—', sub: 'AIOS.db & gpt_search.db' },
          { label: 'Tính năng Workspace', val: sum ? `${sum.live_features} LIVE` : '—', sub: sum ? `${sum.mock_features} MOCK` : '—' },
        ].map((k) => (
          <div key={k.label} className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <div className="font-mono-tech text-[10.5px] uppercase text-[var(--text-muted)]">{k.label}</div>
            <div className="font-mono-tech text-[22px] font-bold text-[var(--text-primary)] tabular-nums mt-1">{k.val}</div>
            <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5 truncate">{k.sub}</div>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist">
          {([
            ['TOOLS', `AI Tools (${tools.length})`],
            ['SKILLS', `Skills (${skills.length})`],
            ['VAULT_FEATURES', 'Vault & Tính năng'],
          ] as [ArsenalTab, string][]).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`h-8 px-3 font-mono-tech text-[11px] font-semibold border cursor-pointer ${
                tab === id ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]' : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Lọc công cụ, TIER-1, skill..."
            className="w-full h-8 pl-8 pr-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
      </div>

      {!snap.payload ? (
        <div className="p-8 bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center text-[13px] text-[var(--text-muted)]">
          {snap.sourceState === 'CHECKING' ? 'Đang kiểm tra nguồn System Arsenal (:8791)...' : 'Không có dữ liệu System Arsenal (QUERY_ERROR) — nút chạy thử đã khóa an toàn.'}
        </div>
      ) : tab === 'TOOLS' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {tools.map((tool) => {
            const canPlayground = tool.name in PLAYGROUND_DEFAULT_ARGS;
            const isOpen = openTool === tool.name;
            const runRes = runByTool[tool.name];
            return (
              <article key={tool.name} data-testid={`arsenal-tool-${tool.name}`} className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Wrench className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                      <span className="font-mono-tech text-[13px] font-bold text-[var(--text-primary)]">{tool.name}</span>
                      <span className="font-mono-tech text-[10px] px-1.5 py-0.5 border border-[var(--border-hairline)] text-[var(--accent-kicker)]">{tool.tier}</span>
                    </div>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-1">{tool.description}</p>
                  </div>
                  {canPlayground && (
                    <button
                      type="button"
                      data-testid={`arsenal-toggle-run-${tool.name}`}
                      disabled={isRunLocked}
                      onClick={() => setOpenTool(isOpen ? null : tool.name)}
                      className="h-7 px-2.5 border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-tech text-[10.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isRunLocked ? <Lock className="w-3 h-3" /> : <Play className="w-3 h-3 text-[var(--accent-primary)]" />}
                      <span>{isRunLocked ? 'Đã khóa' : 'Chạy thử'}</span>
                    </button>
                  )}
                </div>
                {isOpen && (
                  <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
                    <textarea
                      rows={3}
                      value={argsByTool[tool.name] ?? PLAYGROUND_DEFAULT_ARGS[tool.name] ?? '{}'}
                      onChange={(e) => setArgsByTool((prev) => ({ ...prev, [tool.name]: e.target.value }))}
                      aria-label={`Tham số JSON cho ${tool.name}`}
                      className="w-full p-2 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      data-testid={`arsenal-exec-btn-${tool.name}`}
                      disabled={isRunLocked || runningTool === tool.name}
                      onClick={() => void handleRunTool(tool.name)}
                      className="h-8 px-3 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Play className="w-3 h-3" />
                      <span>{runningTool === tool.name ? 'Đang chạy...' : 'Chạy ngay (GP-04 Read-Only)'}</span>
                    </button>
                    {runRes && (
                      <div
                        data-testid={`arsenal-run-result-${tool.name}`}
                        className={`p-2.5 border font-mono-tech text-[11px] max-h-48 overflow-auto whitespace-pre-wrap ${
                          runRes.ok ? 'border-[var(--status-ok)] bg-[var(--bg-canvas)] text-[var(--text-primary)]' : 'border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                        }`}
                      >
                        <div className="font-bold mb-1">{runRes.ok ? 'OK' : 'TOOL_EXEC_ERROR (Cô lập tại tool · Bridge vẫn LIVE)'} · {runRes.elapsed_ms}ms</div>
                        {runRes.output_text}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : tab === 'SKILLS' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {skills.map((s) => (
            <div key={s.slug} className="p-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1">
              <div className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)]">{s.slug}</div>
              <div className="text-[12px] text-[var(--text-secondary)] line-clamp-2">{s.description}</div>
              <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">{s.path}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(snap.payload.databases ?? []).map((db) => (
            <div key={db.alias} className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <div><div className="font-mono-tech text-[12.5px] font-bold text-[var(--text-primary)]">{db.alias}</div><div className="font-mono-tech text-[11px] text-[var(--text-muted)]">{db.path || 'SQLite Vault'}</div></div>
              <span className={`font-mono-tech text-[11px] font-bold ${db.online ? 'text-[var(--status-ok)]' : 'text-[var(--status-danger)]'}`}>{db.online ? 'ONLINE' : 'OFFLINE'}</span>
            </div>
          ))}
          {(snap.payload.features ?? []).map((f) => (
            <div key={f.id} className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <div><div className="text-[13px] font-bold text-[var(--text-primary)]">{f.name}</div><div className="text-[11.5px] text-[var(--text-secondary)]">{f.detail}</div></div>
              <span className="font-mono-tech text-[10.5px] font-bold text-[var(--accent-kicker)] inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> {f.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

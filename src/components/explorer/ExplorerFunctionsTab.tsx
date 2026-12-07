import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, ExternalLink, FileCode2, RefreshCw, Search } from 'lucide-react';
import { useAiosAdapter } from '../../state/AiosAdapterContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  MOCK_EXPLORER_FUNCTIONS,
  filterExplorerFunctions,
  type ExplorerFunctionsPayload,
} from '../../data/systemExplorer';

export const ExplorerFunctionsTab: React.FC = () => {
  const { bi } = useI18n();
  const { adapter, config } = useAiosAdapter();
  const isLive = config.mode === 'LIVE';

  const [data, setData] = useState<ExplorerFunctionsPayload | null>(() =>
    isLive ? null : MOCK_EXPLORER_FUNCTIONS
  );
  const [sourceTag, setSourceTag] = useState<'aios_db' | 'mock' | 'unknown'>(isLive ? 'unknown' : 'mock');
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [blockFilter, setBlockFilter] = useState('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadFunctions = useCallback(async () => {
    setLoading(true);
    try {
      const env = await adapter.listExplorerFunctions();
      if (env.ok && env.data) {
        setData(env.data);
        setSourceTag(env.source);
        setNotice(null);
      } else {
        setData(null);
        setSourceTag('unknown');
        setNotice(
          env.error ??
            'Bridge chưa mở endpoint GET /api/v2/aios-adapter/explorer/functions — giữ trạng thái UNKNOWN theo TruthGuard.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [adapter]);

  useEffect(() => {
    void loadFunctions();
  }, [loadFunctions]);

  const handleCopyCmd = async (id: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      // ignore restricted clipboard errors
    }
  };

  const files = data?.files ?? [];
  const blockIds = useMemo(
    () => ['ALL', ...Array.from(new Set(files.map((f) => f.blockId)))],
    [files]
  );
  const filtered = useMemo(
    () => filterExplorerFunctions(files, query, blockFilter),
    [files, query, blockFilter]
  );

  return (
    <div className="p-4 space-y-3" data-testid="explorer-functions-tab">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
          <span className="px-2 py-1 rounded-[4px] bg-amber-500/12 border border-amber-500/35 text-amber-300 font-bold tabular-nums">
            {data?.python_files_count !== null && data?.python_files_count !== undefined
              ? `${data.python_files_count.toLocaleString('vi-VN')} File Python`
              : '— File Python'}
          </span>
          <span className="px-2 py-1 rounded-[4px] bg-sky-500/12 border border-sky-500/35 text-sky-300 font-bold tabular-nums">
            {data?.total_symbols_count !== null && data?.total_symbols_count !== undefined
              ? `${data.total_symbols_count.toLocaleString('vi-VN')} Function / Class`
              : '— Function / Class'}
          </span>
          <a
            href={data?.code_graph_url ?? 'https://ronaios.tailf358c7.ts.net:8447/'}
            target="_blank"
            rel="noopener noreferrer"
            className="h-7 px-2.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--accent-primary)] text-sky-400 font-semibold inline-flex items-center gap-1"
          >
            <span>Understand Anything (Code Graph :5173)</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <span className="px-2 py-0.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[10px] text-[var(--text-muted)] uppercase">
            {sourceTag}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
          <select
            aria-label="Lọc theo Core Block"
            value={blockFilter}
            onChange={(e) => setBlockFilter(e.target.value)}
            className="h-7.5 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11px] text-[var(--text-primary)] cursor-pointer"
          >
            {blockIds.map((b) => (
              <option key={b} value={b}>
                {b === 'ALL' ? 'Block: Tất cả' : b}
              </option>
            ))}
          </select>
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={bi('Tìm tên file, hàm, class, L22...', 'Search file, function, class, L22...')}
              className="w-full h-7.5 pl-8 pr-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[11.5px] text-[var(--text-primary)]"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadFunctions()}
            disabled={loading}
            className="h-7.5 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>{bi('Quét AST', 'Rescan AST')}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          data-testid="explorer-functions-unknown"
          className="px-3.5 py-2.5 rounded-[var(--ui-radius-xs)] border border-amber-500/45 bg-amber-500/10 text-[12px] text-amber-200 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {filtered.length === 0 && !notice ? (
        <div className="py-10 text-center text-[12.5px] text-[var(--text-muted)]">
          Không có hàm/class Python nào khớp bộ lọc.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((file) => (
            <article
              key={file.id}
              data-testid={`fn-file-${file.id}`}
              className="rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] font-mono-tech text-[10px] font-bold shrink-0">
                    {file.blockId}
                  </span>
                  <FileCode2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="font-mono-tech text-[12px] font-semibold text-[var(--text-primary)] truncate">
                    {file.filePath}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid={`copy-cmd-${file.id}`}
                  onClick={() => void handleCopyCmd(file.id, file.runCommand)}
                  className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] font-mono-tech text-[10.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedId === file.id ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400">Đã copy lệnh</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-[var(--text-muted)]" />
                      <span>Copy lệnh chạy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {file.symbols.map((sym) => {
                  const dotClass =
                    sym.health === 'HEALTHY'
                      ? 'bg-emerald-400'
                      : sym.health === 'DEGRADED'
                        ? 'bg-amber-400'
                        : sym.health === 'FAILING'
                          ? 'bg-rose-500'
                          : 'bg-slate-400';
                  return (
                    <span
                      key={`${file.id}-L${sym.line}-${sym.name}`}
                      title={`Function Health API :8768 = ${sym.health}${sym.callsCount !== null ? ` · ${sym.callsCount} calls` : ''}`}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[10.5px]"
                    >
                      <span className={`w-2 h-2 rounded-full ${dotClass} shrink-0`} />
                      <span className="text-[var(--text-muted)]">L{sym.line}</span>
                      <span className="text-[var(--accent-kicker)] font-semibold">
                        {sym.kind === 'async_def' ? 'async def' : sym.kind}
                      </span>
                      <span className="text-[var(--text-primary)] font-bold">{sym.name}</span>
                      {sym.callsCount !== null && (
                        <span className="text-[9.5px] text-[var(--text-muted)] tabular-nums">
                          ({sym.callsCount})
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

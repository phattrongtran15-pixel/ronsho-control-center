import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, FileCode, Folder, Lock, RefreshCw, Search } from 'lucide-react';
import { useAiosAdapter } from '../../state/AiosAdapterContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  MOCK_EXPLORER_FOLDERS,
  filterExplorerFolders,
  loadExplorerChecklist,
  saveExplorerChecklist,
  toggleChecklistItem,
  type ExplorerChecklistState,
  type ExplorerFoldersPayload,
} from '../../data/systemExplorer';

export const ExplorerFoldersTab: React.FC = () => {
  const { bi } = useI18n();
  const { adapter, config, recordActionReceipt } = useAiosAdapter();
  const isLive = config.mode === 'LIVE';

  const [data, setData] = useState<ExplorerFoldersPayload | null>(() =>
    isLive ? null : MOCK_EXPLORER_FOLDERS
  );
  const [sourceTag, setSourceTag] = useState<'aios_db' | 'mock' | 'unknown'>(isLive ? 'unknown' : 'mock');
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [checklist, setChecklist] = useState<ExplorerChecklistState>(() => loadExplorerChecklist());

  const loadFolders = useCallback(async () => {
    setLoading(true);
    try {
      const env = await adapter.listExplorerFolders();
      if (env.ok && env.data) {
        setData(env.data);
        setSourceTag(env.source);
        setNotice(null);
      } else {
        setData(null);
        setSourceTag('unknown');
        setNotice(
          env.error ??
            'Bridge chưa mở endpoint GET /api/v2/aios-adapter/explorer/folders — giữ trạng thái UNKNOWN theo TruthGuard.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [adapter]);

  useEffect(() => {
    void loadFolders();
  }, [loadFolders]);

  const handleToggle = async (folderId: string) => {
    const next = toggleChecklistItem(checklist, folderId);
    setChecklist(next);
    saveExplorerChecklist(next);
    const env = await adapter.toggleExplorerChecklist({
      item_id: folderId,
      checked: next.checkedIds.includes(folderId),
    });
    if (env.data) recordActionReceipt(env.data);
  };

  const folders = data?.folders ?? [];
  const filtered = useMemo(() => filterExplorerFolders(folders, query), [folders, query]);
  const checkedCount = folders.filter((f) => checklist.checkedIds.includes(f.id)).length;

  return (
    <div className="p-4 space-y-3" data-testid="explorer-folders-tab">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11.5px]">
          <span className="px-2 py-1 rounded-[4px] bg-emerald-500/12 border border-emerald-500/35 text-emerald-300 font-bold">
            {data?.loaded_count !== null && data?.loaded_count !== undefined
              ? `${data.loaded_count} / ${data.total_expected} Thư mục đã nạp`
              : '— / 8 (UNKNOWN)'}
          </span>
          <span className="px-2 py-1 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
            Ron đã tích: <strong className="text-[var(--accent-primary)]">{checkedCount}</strong>
          </span>
          <span className="px-2 py-0.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[10px] text-[var(--text-muted)] uppercase">
            {sourceTag}
          </span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={bi('Lọc thư mục, b01..b10, file niêm phong...', 'Filter folder, b01..b10, sealed file...')}
              className="w-full h-7.5 pl-8 pr-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[11.5px] text-[var(--text-primary)]"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadFolders()}
            disabled={loading}
            className="h-7.5 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>{bi('Quét lại', 'Rescan')}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          data-testid="explorer-folders-unknown"
          className="px-3.5 py-2.5 rounded-[var(--ui-radius-xs)] border border-amber-500/45 bg-amber-500/10 text-[12px] text-amber-200 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {filtered.length === 0 && !notice ? (
        <div className="py-10 text-center text-[12.5px] text-[var(--text-muted)]">
          Không có thư mục nào khớp từ khóa lọc.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {filtered.map((fld) => {
            const isChecked = checklist.checkedIds.includes(fld.id);
            return (
              <article
                key={fld.id}
                data-testid={`folder-card-${fld.id}`}
                className="rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      aria-label={`Tích kiểm tra thư mục ${fld.path}`}
                      checked={isChecked}
                      onChange={() => void handleToggle(fld.id)}
                      className="mt-1 w-4 h-4 accent-[var(--accent-primary)] cursor-pointer shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Folder className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                        <h3 className="font-mono-tech text-[13px] font-bold text-[var(--text-primary)]">
                          {fld.label}
                        </h3>
                        {fld.sealed && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-emerald-500/12 border border-emerald-500/35 font-mono-tech text-[9.5px] font-bold text-emerald-300">
                            <Lock className="w-2.5 h-2.5" />
                            SEALED
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                        {fld.roleVi}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono-tech text-[10.5px] text-[var(--text-muted)] shrink-0 tabular-nums">
                    <div className="font-bold text-[var(--text-primary)]">
                      {fld.fileCount !== null ? `${fld.fileCount.toLocaleString('vi-VN')} files` : '— files'}
                    </div>
                    <div>{fld.sizeMb !== null ? `${fld.sizeMb} MB` : '— MB'}</div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border-hairline)]/70">
                  {fld.children.map((ch) => (
                    <span
                      key={`${fld.id}-${ch.name}`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[10.5px] text-[var(--text-secondary)]"
                    >
                      {ch.kind === 'dir' ? (
                        <Folder className="w-3 h-3 text-amber-400/90 shrink-0" />
                      ) : (
                        <FileCode className="w-3 h-3 text-sky-400/90 shrink-0" />
                      )}
                      <span className="truncate max-w-[230px]">{ch.name}</span>
                      {ch.tag && (
                        <span
                          className={`px-1 rounded text-[9px] font-bold ${
                            ch.tag === 'DRIFT'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-[var(--bg-canvas)] text-[var(--accent-kicker)]'
                          }`}
                        >
                          {ch.tag}
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

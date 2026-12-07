import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, FileText, RefreshCw, Search } from 'lucide-react';
import { useAiosAdapter } from '../../state/AiosAdapterContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  MOCK_EXPLORER_REPORTS,
  filterExplorerReports,
  loadExplorerChecklist,
  saveExplorerChecklist,
  toggleChecklistItem,
  type ExplorerChecklistState,
  type ExplorerReportItem,
  type ExplorerReportsPayload,
} from '../../data/systemExplorer';

export const ExplorerReportsTab: React.FC = () => {
  const { bi } = useI18n();
  const { adapter, config, recordActionReceipt } = useAiosAdapter();
  const isLive = config.mode === 'LIVE';

  const [data, setData] = useState<ExplorerReportsPayload | null>(() =>
    isLive ? null : MOCK_EXPLORER_REPORTS
  );
  const [sourceTag, setSourceTag] = useState<'aios_db' | 'mock' | 'unknown'>(isLive ? 'unknown' : 'mock');
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ExplorerReportItem['status']>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [checklist, setChecklist] = useState<ExplorerChecklistState>(() => loadExplorerChecklist());

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const env = await adapter.listExplorerReports();
      if (env.ok && env.data) {
        setData(env.data);
        setSourceTag(env.source);
        setNotice(null);
      } else {
        setData(null);
        setSourceTag('unknown');
        setNotice(
          env.error ??
            'Bridge chưa mở endpoint GET /api/v2/aios-adapter/explorer/reports — giữ trạng thái UNKNOWN theo TruthGuard.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [adapter]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleToggleCheck = async (reportId: string) => {
    const next = toggleChecklistItem(checklist, reportId);
    setChecklist(next);
    saveExplorerChecklist(next);
    const env = await adapter.toggleExplorerChecklist({
      item_id: reportId,
      checked: next.checkedIds.includes(reportId),
    });
    if (env.data) recordActionReceipt(env.data);
  };

  const handleCopyPath = async (id: string, path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const reports = data?.reports ?? [];
  const filtered = useMemo(
    () => filterExplorerReports(reports, query, statusFilter),
    [reports, query, statusFilter]
  );
  const checkedCount = reports.filter((r) => checklist.checkedIds.includes(r.id)).length;

  return (
    <div className="p-4 space-y-3" data-testid="explorer-reports-tab">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
          <span className="px-2 py-1 rounded-[4px] bg-emerald-500/12 border border-emerald-500/35 text-emerald-300 font-bold tabular-nums">
            {data?.intact_count !== null && data?.intact_count !== undefined
              ? `${data.intact_count.toLocaleString('vi-VN')} / ${(data.total_expected ?? 0).toLocaleString('vi-VN')} Hồ sơ (${data.missing_count ?? 0} mất)`
              : '— / — (UNKNOWN)'}
          </span>
          <span className="px-2 py-1 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
            Ron đã tích: <strong className="text-[var(--accent-primary)]">{checkedCount}</strong>
          </span>
          <span className="px-2 py-0.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[10px] text-[var(--text-muted)] uppercase">
            {sourceTag}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
          <select
            aria-label="Lọc trạng thái toàn vẹn hồ sơ"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ExplorerReportItem['status'])}
            className="h-7.5 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11px] font-mono-tech text-[var(--text-primary)] cursor-pointer"
          >
            <option value="ALL">Trạng thái: Tất cả</option>
            <option value="INTACT">CÒN NGUYÊN</option>
            <option value="DRIFT">LỆCH</option>
            <option value="MISSING">THIẾU</option>
          </select>
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={bi('Tìm tên báo cáo, MASTER, PURGE...', 'Search report name, MASTER, PURGE...')}
              className="w-full h-7.5 pl-8 pr-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[11.5px] text-[var(--text-primary)]"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadReports()}
            disabled={loading}
            className="h-7.5 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>{bi('Kiểm kê lại', 'Re-verify')}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          data-testid="explorer-reports-unknown"
          className="px-3.5 py-2.5 rounded-[var(--ui-radius-xs)] border border-amber-500/45 bg-amber-500/10 text-[12px] text-amber-200 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      <div className="rounded-[var(--ui-radius-sm)] border border-[var(--border-hairline)] overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left text-[12px]">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[10.5px] uppercase tracking-[0.06em] text-[var(--accent-kicker)]">
              <th className="py-2 px-3 w-[44px] text-center">Tích</th>
              <th className="py-2 px-3">Hồ sơ & Báo cáo trọng yếu</th>
              <th className="py-2 px-3 w-[120px]">Trạng thái</th>
              <th className="py-2 px-3 w-[100px] text-right">Kích thước</th>
              <th className="py-2 px-3 w-[150px]">Đường dẫn</th>
              <th className="py-2 px-3 w-[130px] text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]/80">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[var(--text-muted)]">
                  {notice ? 'UNKNOWN / Chưa có dữ liệu kiểm kê từ Bridge.' : 'Không có hồ sơ nào khớp bộ lọc.'}
                </td>
              </tr>
            ) : (
              filtered.map((rpt) => {
                const isChecked = checklist.checkedIds.includes(rpt.id);
                const badgeClass =
                  rpt.status === 'INTACT'
                    ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300'
                    : rpt.status === 'MISSING'
                      ? 'border-rose-500/50 bg-rose-500/12 text-rose-300'
                      : 'border-amber-500/45 bg-amber-500/12 text-amber-300';
                const statusLabel =
                  rpt.status === 'INTACT'
                    ? 'CÒN NGUYÊN'
                    : rpt.status === 'MISSING'
                      ? 'THIẾU'
                      : rpt.status === 'DRIFT'
                        ? 'LỆCH'
                        : 'UNKNOWN';

                return (
                  <tr key={rpt.id} data-testid={`report-row-${rpt.id}`} className="hover:bg-[var(--bg-hover)]/60">
                    <td className="py-2 px-3 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Tích kiểm tra báo cáo ${rpt.fileName}`}
                        checked={isChecked}
                        onChange={() => void handleToggleCheck(rpt.id)}
                        className="w-4 h-4 accent-[var(--accent-primary)] cursor-pointer"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                        <span className="font-semibold text-[var(--text-primary)] truncate">
                          {rpt.fileName}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-[4px] border font-mono-tech text-[10px] font-bold ${badgeClass}`}>
                        {statusLabel}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono-tech text-[11px] tabular-nums text-right text-[var(--text-secondary)]">
                      {rpt.sizeKb !== null ? `${rpt.sizeKb} KB` : '—'}
                    </td>
                    <td className="py-2 px-3 font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate max-w-[200px]">
                      {rpt.relativePath}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void handleCopyPath(rpt.id, rpt.relativePath)}
                        className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] font-mono-tech text-[10.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === rpt.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span className="text-emerald-400">Đã copy</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-[var(--text-muted)]" />
                            <span>Copy path</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

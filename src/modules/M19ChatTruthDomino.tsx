import React, { useCallback, useEffect, useState } from 'react';
import { Activity, BookOpen, CheckCircle2, ChevronLeft, ChevronRight, Database, History, Info, LayoutGrid, Network, RefreshCw, Search, Sparkles, Table2, X } from 'lucide-react';
import { TAB_GUIDE, type EntityTypeFacet, type SubTab, fmtNum, platformLabel } from './chatTruthHelpers';
import { ChatTruthDetailDrawer, type DetailPayload } from './ChatTruthDetailDrawer';
import { ChatTruthMeshGraph, type MeshLink, type MeshNode } from './ChatTruthMeshGraph';
import { ChatTruthTables } from './ChatTruthTables';
import { ChatTruthDictionaryTab } from './ChatTruthDictionaryTab';
import { ChatTruthLlmTab } from './ChatTruthLlmTab';
import { ChatTruthExportBar } from './ChatTruthExportBar';
import { ChatTruthIssueRadar, type RadarPayload } from './ChatTruthIssueRadar';

interface SummaryStats {
  initialized: boolean;
  total_available_convs: number;
  sessions: number;
  total_tokens: number;
  events: number;
  active_events: number;
  superseded: number;
  edges: number;
  collisions: number;
  audit_rows: number;
  canonical_entities?: number;
  last_scanned_utc: string | null;
}

interface QueryPayload {
  ok: boolean;
  tab: SubTab;
  page: number;
  page_size: number;
  total_matched: number;
  total_pages: number;
  summary: SummaryStats;
  facets: { entities: string[]; types?: EntityTypeFacet[]; core_count?: number; aux_count?: number; platforms: string[]; relations: Record<string, number> };
  items: Record<string, unknown>[];
  graph?: { nodes: MeshNode[]; links: MeshLink[] } | null;
  radar?: RadarPayload | null;
  error?: string;
}

export const M19ChatTruthDomino: React.FC = () => {
  const [tab, setTab] = useState<SubTab>('llm');
  const [streamView, setStreamView] = useState<'table' | 'cards' | 'graph'>('table');
  const [searchInput, setSearchInput] = useState('');
  const [queryText, setQueryText] = useState('');
  const [platform, setPlatform] = useState('all');
  const [entity, setEntity] = useState('all');
  const [entityType, setEntityType] = useState('all');
  const [coreOnly, setCoreOnly] = useState(true);
  const [relation, setRelation] = useState('all');
  const [truth, setTruth] = useState('all');
  const [sort, setSort] = useState('recent');
  const [page, setPage] = useState(1);
  const [scanLimit, setScanLimit] = useState('200');
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<QueryPayload | null>(null);
  const [detail, setDetail] = useState<DetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchList = useCallback(async () => {
    if (tab === 'dictionary' || tab === 'llm') return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        tab, q: queryText, platform, entity, type: entityType, scope: coreOnly ? 'core' : 'all', relation, truth, sort,
        page: String(page), page_size: '50',
      });
      const res = await fetch(`/api/chat-truth/query?${qs.toString()}`);
      const json = (await res.json()) as QueryPayload;
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [tab, queryText, platform, entity, entityType, coreOnly, relation, truth, sort, page]);

  useEffect(() => { void fetchList(); }, [fetchList]);
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); setQueryText(searchInput.trim()); }, 280);
    return () => clearTimeout(t);
  }, [searchInput]);

  const handleScan = async () => {
    setScanning(true);
    setError(null);
    setScanMsg(null);
    try {
      const res = await fetch('/api/chat-truth/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: scanLimit }),
      });
      const json = (await res.json()) as { ok?: boolean; elapsed_ms?: number; summary?: SummaryStats; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setScanMsg(`Đã quét ${fmtNum(json.summary?.sessions)} / ${fmtNum(json.summary?.total_available_convs)} phiên chat trong ${(Number(json.elapsed_ms || 0) / 1000).toFixed(1)}s`);
      setPage(1);
      await fetchList();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setScanning(false);
    }
  };

  const openDetail = async (kind: 'session' | 'event' | 'entity', id: string) => {
    setDetailLoading(true);
    try {
      const qs =
        kind === 'session'
          ? `conv_id=${encodeURIComponent(id)}`
          : kind === 'entity'
            ? `cev_id=${encodeURIComponent(`ENT:${id}`)}`
            : `cev_id=${encodeURIComponent(id)}`;
      const res = await fetch(`/api/chat-truth/detail?${qs}`);
      const json = (await res.json()) as DetailPayload;
      setDetail(json);
    } catch (e) {
      setDetail({ ok: false, error: e instanceof Error ? e.message : String(e) });
    } finally {
      setDetailLoading(false);
    }
  };

  const s = data?.summary;
  const items = data?.items ?? [];
  const drawerOpen = Boolean(detail || detailLoading);

  return (
    <div className={`space-y-4 p-4 sm:p-5 text-slate-100 transition-all ${drawerOpen ? 'xl:pr-[490px]' : ''}`}>
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#12141a] p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-orange-500/15 border border-orange-500/35 px-2 py-0.5 text-[11px] font-semibold text-orange-300">
              PRJ-04 · CHAT-TO-TRUTH v2
            </span>
            <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
              GP-04 READ-ONLY · MÃ CHUẨN AAAA-NNNN · LIÊN KẾT SYS-02 WORK ID
            </span>
          </div>
          <h1 className="mt-1.5 text-lg font-bold text-white">Chat-to-Truth · Hiện trạng Sự thật &amp; Lưới Domino</h1>
          <p className="text-xs text-slate-400">
            Theo dõi phiên chat, đối tượng chuẩn hóa AAAA-NNNN, dòng sự kiện liên hoàn gắn Domino/Cánh bướm và móc nối Work ID.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={scanLimit} onChange={(e) => setScanLimit(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200">
            <option value="200">Quét 200 phiên mới nhất</option>
            <option value="500">Quét 500 phiên mới nhất</option>
            <option value="all">Quét toàn bộ ({fmtNum(s?.total_available_convs || 2137)} phiên)</option>
          </select>
          <button
            onClick={() => void handleScan()}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-60 px-3.5 py-2 text-xs font-bold text-slate-950 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? 'Đang quét...' : 'Quét kho chat'}
          </button>
          <ChatTruthExportBar />
        </div>
      </div>

      {scanMsg && <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">{scanMsg}</div>}
      {error && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">Lỗi: {error}</div>}
      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Phiên đã quét', val: `${fmtNum(s?.sessions)} / ${fmtNum(s?.total_available_convs)}`, sub: 'gpt_search.db', cls: 'text-white' },
          { label: 'Đối tượng chuẩn', val: fmtNum(s?.canonical_entities), sub: 'Quy cách AAAA-NNNN', cls: 'text-emerald-400' },
          { label: 'Thẻ sự kiện liên hoàn', val: fmtNum(s?.events), sub: `${fmtNum(s?.active_events)} hiệu lực · ${fmtNum(s?.superseded)} bản cũ`, cls: 'text-sky-400' },
          { label: 'Tương tác Domino', val: fmtNum(s?.edges), sub: `${fmtNum(s?.collisions)} xung đột va chạm`, cls: 'text-orange-400' },
          { label: 'Nhật ký Diff', val: fmtNum(s?.audit_rows), sub: 'SQLite Trigger tự ghi', cls: 'text-violet-400' },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-slate-800 bg-[#12141a] p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">{k.label}</div>
            <div className={`mt-1 font-mono text-lg font-bold ${k.cls}`}>{k.val}</div>
            <div className="text-[11px] text-slate-500">{k.sub}</div>
          </div>
        ))}
      </div>
      <ChatTruthIssueRadar radar={data?.radar} onSelectEntity={(id) => void openDetail("entity", id)} onQuickFilter={(pr) => { setPage(1); setEntity("all"); setTab(pr==="holds" ? "stream" : "truth"); setEntityType(pr==="issues" ? "ISS" : "all"); setSearchInput(pr==="holds" ? "HOLD" : pr==="verified" ? "LIVE_VERIFIED" : ""); }} />
      {/* Main Content */}
      <div className="rounded-xl border border-slate-800 bg-[#12141a] p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {([
              ['llm', 'Diễn giải LLM (Gen-3)', Sparkles], ['sessions', 'Danh sách Phiên chat', Database],
              ['truth', 'Hiện trạng Sự thật', CheckCircle2],
              ['dictionary', 'Từ điển 3 chiều', BookOpen],
              ['stream', 'Dòng sự kiện & Domino', Activity],
              ['audit', 'Nhật ký Diff', History],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => { setTab(id); setPage(1); }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  tab === id
                    ? 'border-orange-500/60 bg-orange-500/15 text-orange-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm mã, tên (Core B09, GP-07), phân loại (Kiến trúc, Hạ tầng), WRK-..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-8 py-2 text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
            />
            {searchInput && (
              <button onClick={() => setSearchInput('')} className="absolute right-2.5 top-2.5 text-slate-500 hover:text-white">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-1.5 text-[11px] text-slate-400">
          <Info className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span className="truncate">{TAB_GUIDE[tab]}</span>
        </div>

        {tab === 'llm' ? <ChatTruthLlmTab searchQuery={queryText} /> : tab === 'dictionary' ? <ChatTruthDictionaryTab searchQuery={queryText} /> : (<><div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {tab === 'sessions' && (
              <>
                <select value={platform} onChange={(e) => { setPlatform(e.target.value); setPage(1); }} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200">
                  <option value="all">Mọi nền tảng</option>
                  {(data?.facets.platforms ?? []).map((p) => <option key={p} value={p}>{platformLabel(p)}</option>)}
                </select>
                <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200">
                  <option value="recent">Sắp xếp: Mới nhất</option>
                  <option value="tokens">Sắp xếp: Nhiều Token nhất</option>
                  <option value="ctx">Sắp xếp: % Ngữ cảnh cao nhất</option>
                  <option value="conflicts">Sắp xếp: Nhiều xung đột nhất</option>
                </select>
              </>
            )}
            {(tab === 'truth' || tab === 'stream') && (
              <>
                {tab === 'truth' && (<button onClick={() => { setCoreOnly((v) => !v); setPage(1); }} className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${coreOnly ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200' : 'border-slate-700 bg-slate-900 text-slate-300'}`}>{coreOnly ? `Thực thể cốt lõi (${data?.facets.core_count ?? 0})` : `Tất cả (+${data?.facets.aux_count ?? 0} mã phụ)`}</button>)}
                <select value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200">
                  <option value="all">Mọi phân loại ({data?.facets.types?.length ?? 0})</option>
                  {(data?.facets.types ?? []).map((t) => <option key={`${t.code}-${t.type}`} value={t.type}>[{t.code}] {t.type} ({t.count})</option>)}
                </select>
                <select value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); }} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200">
                  <option value="all">Mọi đối tượng ({data?.facets.entities.length ?? 0})</option>
                  {(data?.facets.entities ?? []).map((ent) => <option key={ent} value={ent}>{ent}</option>)}
                </select>
              </>
            )}
            {tab === 'stream' && (
              <>
                <select value={truth} onChange={(e) => { setTruth(e.target.value); setPage(1); }} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200">
                  <option value="all">Mọi hiệu lực</option>
                  <option value="CURRENT_TRUTH">Đang hiệu lực</option>
                  <option value="SUPERSEDED">Đã bị thay thế</option>
                </select>
                <select value={relation} onChange={(e) => { setRelation(e.target.value); setPage(1); }} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200">
                  <option value="all">Mọi quan hệ Domino (7 trạng thái)</option>
                  <option value="SUPERSEDES">Thay thế trực tiếp (SUPERSEDES)</option>
                  <option value="REINFORCES">Hội tụ / Củng cố (REINFORCES)</option>
                  <option value="EXTENDS">Mở rộng / Kế thừa (EXTENDS)</option>
                  <option value="CONTRADICTS">Mâu thuẫn (CONTRADICTS)</option>
                  <option value="ANTAGONIZES">Đối kháng (ANTAGONIZES)</option>
                  <option value="CASCADES_TO">Lan truyền Cánh bướm (CASCADES_TO)</option>
                  <option value="CONSISTENT">Đồng thuận (CONSISTENT)</option>
                </select>
                <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5">
                  {([
                    ['table', 'Bảng', Table2],
                    ['cards', 'Thẻ bài', LayoutGrid],
                    ['graph', 'Đồ thị Lưới', Network],
                  ] as const).map(([mode, lbl, Icon]) => (
                    <button
                      key={mode}
                      onClick={() => setStreamView(mode)}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${
                        streamView === mode ? 'bg-orange-500/20 text-orange-200' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Icon className="h-3 w-3" /> {lbl}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="text-slate-400">
            Tìm thấy <strong className="text-white">{fmtNum(data?.total_matched)}</strong> kết quả · Trang {data?.page ?? 1}/{data?.total_pages ?? 1}
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">Đang tải dữ liệu...</div>
          ) : tab === 'stream' && streamView === 'graph' ? (
            <ChatTruthMeshGraph
              nodes={data?.graph?.nodes ?? []}
              links={data?.graph?.links ?? []}
              activeEntity={detail?.kind === 'entity' ? String(detail.entity?.canonical_entity || '') : null}
              onSelectEntity={(entId) => void openDetail('entity', entId)}
            />
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">Không có kết quả khớp bộ lọc hiện tại.</div>
          ) : (
            <ChatTruthTables tab={tab} streamView={streamView} items={items} onOpenDetail={(k, id) => void openDetail(k, id)} />
          )}
        </div>

        {(data?.total_pages ?? 1) > 1 && (
          <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
            <span>Trang {data?.page} / {data?.total_pages}</span>
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 hover:bg-slate-800 disabled:opacity-40">
                <ChevronLeft className="h-3.5 w-3.5" /> Trước
              </button>
              <button disabled={page >= (data?.total_pages ?? 1)} onClick={() => setPage((p) => p + 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 hover:bg-slate-800 disabled:opacity-40">
                Sau <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}</>)}
      </div>

      <ChatTruthDetailDrawer
        detail={detail}
        loading={detailLoading}
        onClose={() => setDetail(null)}
        onOpenEvent={(cevId) => void openDetail('event', cevId)}
        onOpenEntity={(entId) => void openDetail('entity', entId)}
      />
    </div>
  );
};

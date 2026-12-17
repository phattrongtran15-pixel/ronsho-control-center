import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowUpRight, Database, Layers, RefreshCw, RotateCcw, Search, ShieldAlert, ShieldCheck, Wrench } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { ASSET_TYPE_META, PLACEMENT_META, assetTypeLabel, type AssetConsoleTab, type SelectedAssetDetail, type UnifiedAssetCatalogPayload } from '../components/assets/unifiedAssetTypes';
import { AssetDbTable } from '../components/assets/AssetDbTable';
import { AssetPillarsTables } from '../components/assets/AssetPillarsTables';
import { AssetDetailDrawer } from '../components/assets/AssetDetailDrawer';
const MONO = { fontFamily: 'var(--font-mono)' };
const SERIF = { fontFamily: 'var(--font-display)' };
export const M09AssetControl: React.FC = () => {
  const { snapshot, navigate } = useControlCenter();
  const [catalog, setCatalog] = useState<UnifiedAssetCatalogPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [tab, setTab] = useState<AssetConsoleTab>('ASSETS_DB');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [placementFilter, setPlacementFilter] = useState('ALL');
  const [domainFilter, setDomainFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PRUNED'>('ALL');
  const [skillSource, setSkillSource] = useState<'SSOT_DISK' | 'DB_REGISTRY'>('SSOT_DISK');
  const [detail, setDetail] = useState<SelectedAssetDetail | null>(null);
  const loadCatalog = useCallback(async () => { setLoading(true); setLoadErr(null); try { const r = await fetch(`/unified_asset_catalog.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); const j = (await r.json()) as UnifiedAssetCatalogPayload; if (!j?.ok) throw new Error('Dữ liệu danh mục tài sản không hợp lệ'); setCatalog(j); } catch (e) { setLoadErr(e instanceof Error ? e.message : 'Không tải được danh mục tài sản'); } finally { setLoading(false); } }, []);
  useEffect(() => { void loadCatalog(); }, [loadCatalog]);
  const summary = catalog?.summary;
  const typeChart = useMemo(() => { if (!summary) return []; return Object.entries(summary.type_counts).sort((a, b) => b[1] - a[1]).map(([k, count]) => ({ key: k, name: assetTypeLabel(k), count, color: ASSET_TYPE_META[k]?.color ?? '#38BDF8' })); }, [summary]);
  const placementChart = useMemo(() => { if (!summary) return []; const order = ['CORRECTLY_PLACED','UNKNOWN','SANDBOX_ISOLATED','MISPLACED_RECOMMEND_MOVE','CANONICAL_PLACED']; return order.map((k) => ({ key: k, name: PLACEMENT_META[k]?.short ?? k, count: summary.placement_counts[k] ?? 0, color: PLACEMENT_META[k]?.color ?? '#64748B' })).filter((x) => x.count > 0); }, [summary]);
  const domainOptions = useMemo(() => (summary ? Object.keys(summary.domain_counts) : []), [summary]);
  const misplacedCount = summary?.placement_counts?.MISPLACED_RECOMMEND_MOVE ?? 0;
  const validPlacementCount = (summary?.placement_counts?.CORRECTLY_PLACED ?? 0) + (summary?.placement_counts?.CANONICAL_PLACED ?? 0);
  const runtimeServicesCnt = snapshot.services.length;
  const runtimeSessionsCnt = snapshot.sessions.length;
  const activeFilters = (typeFilter !== 'ALL' ? 1 : 0) + (placementFilter !== 'ALL' ? 1 : 0) + (domainFilter !== 'ALL' ? 1 : 0) + (statusFilter !== 'ALL' ? 1 : 0) + (search.trim() ? 1 : 0);
  const resetFilters = () => { setSearch(''); setTypeFilter('ALL'); setPlacementFilter('ALL'); setDomainFilter('ALL'); setStatusFilter('ALL'); };
  const cards = [
    { id: 'ASSETS_DB' as AssetConsoleTab, label: 'Sổ Tài sản AIOS.db', value: summary ? summary.db_assets_total.toLocaleString() : '—', sub: summary ? `${validPlacementCount} đúng chuẩn · ${misplacedCount} cần dời` : 'Đang tải...', warn: misplacedCount > 0 },
    { id: 'TOOLS' as AssetConsoleTab, label: 'Công cụ MCP', value: summary ? summary.tools_total : '—', sub: summary ? `${summary.tools_active} hoạt động · ${summary.tools_pruned} đã cắt tỉa` : 'tool_registry', warn: false },
    { id: 'SKILLS' as AssetConsoleTab, label: 'Kỹ năng SSOT', value: summary ? `${summary.skills_ssot_disk} / ${summary.skills_db_total}` : '—', sub: summary ? `${summary.skills_matched_both} khớp đĩa-DB · ${summary.skills_db_draft} draft` : 'capabilities/skills', warn: false },
    { id: 'FLOWS' as AssetConsoleTab, label: 'Quy trình Flow', value: summary ? summary.flows_total : '—', sub: summary ? `${summary.flows_active} hoạt động · ${summary.flows_pruned} stub cũ` : 'process_flow_registry', warn: false },
    { id: 'REGISTRY' as AssetConsoleTab, label: 'Registry và Lõi', value: summary ? `${summary.registry_valid}/${summary.registry_total}` : '—', sub: summary ? `${summary.products_total} sản phẩm · ${summary.core_blocks_total} khối (${summary.core_py_files} .py)` : 'MASTER_ASSET_REGISTRY', warn: (summary?.registry_invalid ?? 0) > 0 },
  ];
  return (
    <div data-testid="module-m09-asset-control" className="w-full min-h-[calc(100dvh-3.2rem)] bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-20 md:pb-8">
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 md:sticky md:top-12 md:z-20 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 md:px-7 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10.5px] uppercase tracking-[0.1em] text-[var(--accent-kicker)]" style={MONO}><span className="px-1.5 py-0.5 rounded-sm border border-[var(--accent-primary)]/40 font-bold">SYS-04</span><span>TRỤ TÀI SẢN THỐNG NHẤT · B09 SINGLE VAULT</span></div>
            <h1 className="mt-0.5 text-[20px] sm:text-[23px] font-semibold tracking-tight text-[var(--text-primary)]" style={SERIF}>Quản trị Tài sản Hệ thống</h1>
            <p className="text-[12px] text-[var(--text-secondary)]">Đối soát trọn vẹn sổ AIOS.db (2,115 tài sản), Công cụ MCP, Kỹ năng SSOT, Quy trình, Thẻ Registry, Sản phẩm và Khối lõi — tách bạch hoàn toàn khỏi tầng Runtime.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => navigate('M16_SELF_HEALTH')} className="h-8 px-3 rounded-sm border border-[var(--border-strong)] bg-transparent hover:bg-[var(--bg-hover)] text-[11.5px] font-medium text-[var(--accent-kicker)] inline-flex items-center gap-1.5 cursor-pointer" title="Phần Dịch vụ, Daemon, Worker và Phiên AI chạy sống đã tách sang SYS-05"><ShieldCheck className="w-3.5 h-3.5" /><span>Runtime sống ({runtimeServicesCnt} cổng · {runtimeSessionsCnt} AI) → SYS-05</span><ArrowUpRight className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => void loadCatalog()} disabled={loading} className="h-8 px-3 rounded-sm bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /><span>Đồng bộ sổ</span></button>
          </div>
        </div>
      </header>
      <div className="max-w-[1440px] mx-auto px-4 md:px-7 py-4 space-y-4">
        {loadErr && (<div className="px-3.5 py-2.5 rounded-md border border-[#F87171]/45 bg-amber-500/10 text-[12px] text-[var(--data-coral)]">Lỗi tải danh mục tài sản thống nhất: {loadErr}</div>)}
        {/* BAND 1: 5 PATTERNFLY AGGREGATE STATUS CARDS */}
        <section aria-label="Chỉ số tài sản chủ chốt" className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
          {cards.map((c) => { const active = tab === c.id; return (
            <button key={c.id} type="button" onClick={() => setTab(c.id)} className={`text-left rounded-md border px-3.5 py-3 transition-colors cursor-pointer ${active ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]' : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'}`}>
              <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-[0.07em] text-[var(--text-muted)]" style={MONO}><span className="truncate">{c.label}</span>{c.warn ? <ShieldAlert className="w-3.5 h-3.5 text-[var(--data-coral)] shrink-0" /> : <Database className="w-3 h-3 opacity-60 shrink-0" />}</div>
              <div className={`mt-1 text-[22px] font-semibold tabular-nums leading-tight ${c.warn ? 'text-[var(--data-coral)]' : 'text-[var(--accent-kicker)]'}`} style={MONO}>{c.value}</div>
              <div className="mt-1 text-[11px] text-[var(--text-secondary)] truncate">{c.sub}</div>
            </button>
          ); })}
        </section>
        {/* BAND 2: VISUAL INTELLIGENCE (2 PATTERNFLY UTILIZATION CHARTS, CLICK TO DRILL) */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2"><h2 className="text-[14.5px] text-[var(--text-primary)]" style={SERIF}>Phân bổ 8 Loại Tài sản (AIOS.db)</h2><span className="text-[10px] uppercase text-[var(--text-muted)]" style={MONO}>BẤM CỘT ĐỂ LỌC</span></div>
            <div className="h-[175px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={typeChart} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" /><XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 10 }} /><YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} allowDecimals={false} /><Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)', borderRadius: 8, fontSize: 11, color: 'var(--text-primary)' }} /><Bar dataKey="count" name="Số lượng" radius={[2, 2, 0, 0]} className="cursor-pointer" onClick={(e) => { if (e?.key) { setTab('ASSETS_DB'); setTypeFilter((prev) => (prev === e.key ? 'ALL' : String(e.key))); } }}>{typeChart.map((d) => (<Cell key={d.key} fill={d.color} />))}</Bar></BarChart></ResponsiveContainer></div>
          </div>
          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2"><h2 className="text-[14.5px] text-[var(--text-primary)]" style={SERIF}>Kiểm toán Quy hoạch Vị trí (B09)</h2><span className="text-[10px] uppercase text-[var(--data-coral)] font-semibold" style={MONO}>{misplacedCount} CẦN DI DỜI · {summary?.db_assets_hashed ?? 0} CÓ SHA-256</span></div>
            <div className="h-[175px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={placementChart} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" /><XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 10 }} /><YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} allowDecimals={false} /><Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)', borderRadius: 8, fontSize: 11, color: 'var(--text-primary)' }} /><Bar dataKey="count" name="Số tài sản" radius={[2, 2, 0, 0]} className="cursor-pointer" onClick={(e) => { if (e?.key) { setTab('ASSETS_DB'); setPlacementFilter((prev) => (prev === e.key ? 'ALL' : String(e.key))); } }}>{placementChart.map((d) => (<Cell key={d.key} fill={d.color} />))}</Bar></BarChart></ResponsiveContainer></div>
          </div>
        </section>
        {/* BAND 3: EXECUTIVE ASSET CONTROL CONSOLE (6 UNIFIED PILLARS) */}
        <section className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
            <div role="tablist" aria-label="6 phân khu tài sản tĩnh" className="flex flex-wrap items-center gap-1">
              {([
                ['ASSETS_DB', `Kho AIOS.db (${summary?.db_assets_total ?? 0})`],
                ['TOOLS', `Công cụ MCP (${summary?.tools_total ?? 0})`],
                ['SKILLS', `Kỹ năng (${summary?.skills_ssot_disk ?? 0}/${summary?.skills_db_total ?? 0})`],
                ['FLOWS', `Quy trình (${summary?.flows_total ?? 0})`],
                ['REGISTRY', `Registry (${summary?.registry_total ?? 0})`],
                ['PRODUCTS_BLOCKS', `Sản phẩm và Lõi (${summary ? summary.products_total + summary.core_blocks_total : 0})`],
              ] as Array<[AssetConsoleTab, string]>).map(([k, lbl]) => (<button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`h-7 px-2.5 rounded-sm border text-[11px] font-semibold cursor-pointer transition-colors ${tab === k ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]' : 'border-[var(--border-hairline)] bg-transparent text-[var(--text-secondary)] hover:border-[var(--border-strong)]'}`}>{lbl}</button>))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="relative"><Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" /><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm mã, tên, đường dẫn..." className="h-7 pl-7 pr-2.5 w-48 rounded-sm border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[11.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]" /></div>
              {tab === 'ASSETS_DB' && (<><select aria-label="Lọc loại tài sản" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="h-7 px-2 rounded-sm border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[11px]"><option value="ALL">Loại: Tất cả</option>{typeChart.map((x) => (<option key={x.key} value={x.key}>{x.name} ({x.count})</option>))}</select><select aria-label="Lọc quy hoạch vị trí" value={placementFilter} onChange={(e) => setPlacementFilter(e.target.value)} className="h-7 px-2 rounded-sm border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[11px]"><option value="ALL">Vị trí B09: Tất cả</option>{placementChart.map((x) => (<option key={x.key} value={x.key}>{x.name} ({x.count})</option>))}</select><select aria-label="Lọc miền quản trị" value={domainFilter} onChange={(e) => setDomainFilter(e.target.value)} className="h-7 px-2 rounded-sm border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[11px] max-w-[165px]"><option value="ALL">Miền: Tất cả</option>{domainOptions.map((d) => (<option key={d} value={d}>{d}</option>))}</select></>)}
              {(tab === 'TOOLS' || tab === 'FLOWS' || (tab === 'SKILLS' && skillSource === 'DB_REGISTRY')) && (<select aria-label="Lọc trạng thái" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'PRUNED')} className="h-7 px-2 rounded-sm border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[11px]"><option value="ALL">Trạng thái: Tất cả</option><option value="ACTIVE">Chỉ đang hoạt động</option><option value="PRUNED">Stub / Draft</option></select>)}
              {activeFilters > 0 && (<button type="button" onClick={resetFilters} className="h-7 px-2 rounded-sm border border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"><RotateCcw className="w-3 h-3" /><span>Xóa lọc ({activeFilters})</span></button>)}
            </div>
          </div>
          {!catalog ? (<div className="py-14 text-center text-[12.5px] text-[var(--text-muted)]">{loading ? 'Đang nạp sổ tài sản thống nhất từ B09 Single Vault...' : 'Chưa có dữ liệu danh mục tài sản.'}</div>) : tab === 'ASSETS_DB' ? (<AssetDbTable assets={catalog.assets} totalDb={catalog.summary.db_assets_total} search={search} typeFilter={typeFilter} placementFilter={placementFilter} domainFilter={domainFilter} onSelectDetail={setDetail} />) : (<AssetPillarsTables tab={tab} catalog={catalog} search={search} statusFilter={statusFilter} skillSource={skillSource} onChangeSkillSource={setSkillSource} onSelectDetail={setDetail} onNavigateArchitecture={() => navigate('M08_ARCHITECTURE')} />)}
          {catalog && (<div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)]" style={MONO}><span className="inline-flex items-center gap-1.5"><Wrench className="w-3 h-3" />NGUỒN CHUẨN: AIOS.DB (B09 READ-ONLY) · MASTER_ASSET_REGISTRY · CAPABILITIES/SKILLS</span><span className="inline-flex items-center gap-1.5"><Layers className="w-3 h-3" />CẬP NHẬT: {catalog.generated_at_utc} · CHẾ ĐỘ {catalog.db_mode}</span></div>)}
        </section>
      </div>
      <AssetDetailDrawer detail={detail} onClose={() => setDetail(null)} />
    </div>
  );
};

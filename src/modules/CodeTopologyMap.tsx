import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Code2, Database, Flame, GitBranch, Link2, RefreshCw, Server, X } from 'lucide-react';
import { fmtNum } from './chatTruthHelpers';
import {
  CODE_NODE_COLORS, CODE_SHORT_LABEL, CodeEdge, CodeNode, CodeTopologyPayload, computeCodeLayout,
} from './codeTopologyTypes';

type LayerFilter = 'ALL' | 'IMPORT' | 'API' | 'DB';

export const CodeTopologyMap: React.FC = () => {
  const [data, setData] = useState<CodeTopologyPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [layer, setLayer] = useState<LayerFilter>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<CodeEdge | null>(null);
  const [inspTab, setInspTab] = useState<'files' | 'api_db' | 'neighbors'>('files');

  const load = useCallback(async (force = false) => {
    force ? setRebuilding(true) : setLoading(true);
    setError(null);
    try {
      const qs = force ? '?board=code_topology&filter=rebuild' : '?board=code_topology';
      const r = await fetch(`/api/chat-truth/chessboard${qs}`);
      const d = (await r.json()) as CodeTopologyPayload & { error?: string };
      if (!r.ok || d.ok === false) throw new Error(d.error || 'Không tải được bản đồ Source Code');
      setData(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      setRebuilding(false);
    }
  }, []);

  useEffect(() => { void load(false); }, [load]);

  const nodes = data?.nodes || [];
  const allEdges = data?.edges || [];
  const nodeMap = useMemo(() => Object.fromEntries(nodes.map((n) => [n.node_id, n])), [nodes]);
  const pos = useMemo(() => computeCodeLayout(nodes), [nodes]);

  const edges = useMemo(() => {
    if (layer === 'ALL') return allEdges;
    return allEdges
      .map((e) => ({ ...e, weight: e.kinds[layer] || 0, links: e.links.filter((l) => l.kind === layer) }))
      .filter((e) => e.weight > 0);
  }, [allEdges, layer]);

  const activeFocus = hoverId || selectedId;
  const focusNeighbors = useMemo(() => {
    if (!activeFocus) return new Set<string>();
    const s = new Set<string>([activeFocus]);
    edges.forEach((e) => { if (e.src === activeFocus) s.add(e.dst); if (e.dst === activeFocus) s.add(e.src); });
    return s;
  }, [activeFocus, edges]);

  const bottlenecks = useMemo(() => {
    const deg: Record<string, number> = {};
    allEdges.forEach((e) => { deg[e.src] = (deg[e.src] || 0) + e.weight; deg[e.dst] = (deg[e.dst] || 0) + e.weight; });
    return [...nodes]
      .filter((n) => n.files_count > 0)
      .map((n) => ({ node: n, score: n.fan_in * 14 + n.over_sloc_count * 7 + n.cycles_count * 12 + Math.min(40, deg[n.node_id] || 0) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [nodes, allEdges]);

  const selectedNode = selectedId ? nodeMap[selectedId] : null;
  const maxW = Math.max(1, ...edges.map((e) => e.weight));

  const edgeStroke = (e: CodeEdge) => {
    if (e.is_cyclic) return '#fb7185';
    if (layer === 'API' || (layer === 'ALL' && e.kinds.API > 0 && e.kinds.API >= e.kinds.IMPORT)) return '#38bdf8';
    if (layer === 'DB' || (layer === 'ALL' && e.kinds.DB > 0 && e.kinds.DB >= e.kinds.IMPORT)) return '#fbbf24';
    return '#a78bfa';
  };

  if (loading && !data) {
    return <div className="p-8 text-center text-xs text-slate-400">Đang quét AST Python/TS, API routes và bảng SQLite toàn System_AIOS...</div>;
  }

  return (
    <div className="space-y-3">
      {error && <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-2.5 text-xs text-rose-200">{error}</div>}

      {/* Top stats + layer filter + rebuild */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 font-semibold text-cyan-200">
            <Code2 className="h-3.5 w-3.5 text-cyan-400" />
            Quét thật: {fmtNum(data?.summary.files_scanned || 0)} file · {data?.summary.edges_total || 0} mạch nối ({data?.scan_ms || 0}ms)
          </span>
          <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-violet-200">AST Import: {data?.summary.import_links || 0}</span>
          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-200">API Route: {data?.summary.api_links || 0}</span>
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-200">SQLite DB: {data?.summary.db_links || 0}</span>
          <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-200">Vượt 350 LOC: {data?.summary.over_sloc_total || 0}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['ALL', 'Tất cả'], ['IMPORT', 'AST Import'], ['API', 'API Route'], ['DB', 'SQLite DB'],
          ] as Array<[LayerFilter, string]>).map(([k, lbl]) => (
            <button key={k} type="button" onClick={() => { setLayer(k); setSelectedEdge(null); }}
              className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition ${layer === k ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100' : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:text-slate-200'}`}>
              {lbl}
            </button>
          ))}
          <button type="button" disabled={rebuilding} onClick={() => void load(true)}
            className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50">
            <RefreshCw className={`h-3 w-3 ${rebuilding ? 'animate-spin' : ''}`} />
            {rebuilding ? 'Đang quét...' : 'Quét lại Code'}
          </button>
        </div>
      </div>

      {/* Top 3 Blast Radius Bottleneck Radar */}
      {bottlenecks.length > 0 && (
        <div className="rounded-xl border border-rose-500/35 bg-gradient-to-r from-rose-950/35 via-slate-950/80 to-amber-950/25 p-3">
          <div className="mb-2 flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-rose-200">
              <Flame className="h-3.5 w-3.5 text-rose-400" />
              Radar Nút thắt Cổ chai Source Code (Blast Radius — bấm để Soi Mạch)
            </span>
            <span className="text-[10px] text-slate-400">Ưu tiên khối có nhiều nơi gọi tới (fan-in), vượt chuẩn 350 LOC hoặc có vòng lặp</span>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            {bottlenecks.map(({ node }, idx) => (
              <button key={node.node_id} type="button" onClick={() => { setSelectedId(node.node_id); setSelectedEdge(null); }}
                className={`rounded-lg border p-2 text-left transition ${selectedId === node.node_id ? 'border-cyan-400 bg-cyan-950/30' : 'border-rose-500/25 bg-slate-950/75 hover:border-rose-400/50'}`}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono font-bold text-rose-300">#{idx + 1} · {node.node_id}</span>
                  <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-200">
                    {node.fan_in} nơi gọi · {node.over_sloc_count} file &gt;350L
                  </span>
                </div>
                <div className="mt-0.5 truncate text-xs font-semibold text-white">{node.title}</div>
                <div className="mt-1 truncate text-[10px] text-slate-400">
                  {node.files_count} file · {fmtNum(node.total_loc)} LOC · {node.cycles_count} vòng lặp
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Hub-and-Spoke SVG */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#060914] p-2">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-2 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
            <GitBranch className="h-3.5 w-3.5 text-cyan-400" />
            Bản đồ Mạch sống Source Code (Hub-and-Spoke) · Rê/bấm nút để Soi Mạch · Bấm số trên dây xem hàm/route móc nối
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-violet-300">━ AST Import</span>
            <span className="text-sky-300">━ API Route</span>
            <span className="text-amber-300">━ SQLite DB</span>
            <span className="text-rose-300">╌ Vòng lặp (Cycle)</span>
          </div>
        </div>

        <svg viewBox="0 0 960 560" className="h-auto w-full select-none" style={{ maxHeight: 540 }}>
          <defs>
            <radialGradient id="codeHubBg" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#0e7490" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#060914" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="960" height="560" fill="url(#codeHubBg)" />
          <ellipse cx="480" cy="280" rx="165" ry="148" fill="none" stroke="#1e293b" strokeDasharray="4 6" strokeWidth="1" />
          <ellipse cx="480" cy="280" rx="375" ry="225" fill="none" stroke="#1e293b" strokeDasharray="3 8" strokeWidth="1" />

          {edges.map((e) => {
            const a = pos[e.src], b = pos[e.dst];
            if (!a || !b) return null;
            const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
            const cx = mx + (480 - mx) * 0.16, cy = my + (280 - my) * 0.16;
            const isActive = !activeFocus || e.src === activeFocus || e.dst === activeFocus;
            const isSel = selectedEdge?.src === e.src && selectedEdge?.dst === e.dst;
            const stroke = edgeStroke(e);
            const width = 1.4 + (e.weight / maxW) * 4.4;
            const lx = 0.25 * a.x + 0.5 * cx + 0.25 * b.x;
            const ly = 0.25 * a.y + 0.5 * cy + 0.25 * b.y;
            return (
              <g key={`${e.src}-${e.dst}`} style={{ opacity: isActive || isSel ? 0.95 : 0.12, cursor: 'pointer', transition: 'opacity 160ms' }}
                onClick={() => { setSelectedEdge(e); setSelectedId(null); }}>
                <path d={`M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`} fill="none" stroke="transparent" strokeWidth={Math.max(14, width + 8)} />
                <path d={`M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`} fill="none" stroke={isSel ? '#38bdf8' : stroke}
                  strokeWidth={isSel ? width + 1.6 : width} strokeDasharray={e.is_cyclic ? '7 4' : undefined} strokeLinecap="round" />
                {(isActive || isSel || e.weight >= 3) && (
                  <g transform={`translate(${lx}, ${ly})`}>
                    <rect x="-13" y="-9" width="26" height="18" rx="9" fill="#0f172a" stroke={isSel ? '#38bdf8' : stroke} strokeWidth="1.2" />
                    <text textAnchor="middle" dominantBaseline="central" fill="#f8fafc" fontSize="9.5" fontWeight="700">{e.weight}</text>
                  </g>
                )}
              </g>
            );
          })}

          {nodes.map((n) => {
            const p = pos[n.node_id];
            if (!p) return null;
            const st = CODE_NODE_COLORS[n.status] || CODE_NODE_COLORS.EMPTY;
            const isSel = selectedId === n.node_id;
            const isLit = !activeFocus || focusNeighbors.has(n.node_id);
            const isHub = n.node_id === 'B07';
            return (
              <g key={n.node_id} transform={`translate(${p.x}, ${p.y})`}
                style={{ opacity: isLit ? 1 : 0.18, cursor: 'pointer', transition: 'opacity 160ms' }}
                onMouseEnter={() => setHoverId(n.node_id)} onMouseLeave={() => setHoverId(null)}
                onClick={() => { setSelectedId(isSel ? null : n.node_id); setSelectedEdge(null); }}>
                {(isHub || isSel) && (
                  <circle r={p.r + 7} fill="none" stroke={isSel ? '#38bdf8' : st.stroke} strokeWidth="1.5" strokeDasharray="3 3" opacity="0.8" />
                )}
                <circle r={p.r} fill={st.fill} stroke={isSel ? '#38bdf8' : st.stroke} strokeWidth={isSel ? 3 : 2} />
                <text y="-3" textAnchor="middle" fill="#ffffff" fontSize={isHub ? '12' : '11'} fontWeight="800" fontFamily="monospace">{n.node_id}</text>
                <text y="11" textAnchor="middle" fill={st.text} fontSize="8.5">{n.files_count}f</text>
                <text y={p.r + 14} textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontWeight="600">{CODE_SHORT_LABEL[n.node_id] || n.node_id}</text>
                {n.over_sloc_count > 0 && (
                  <g transform={`translate(${p.r * 0.72}, ${-p.r * 0.72})`}>
                    <circle r="9.5" fill="#e11d48" stroke="#060914" strokeWidth="1.5" />
                    <text textAnchor="middle" dominantBaseline="central" fill="#ffffff" fontSize="8.5" fontWeight="800">{n.over_sloc_count}</text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Edge Click Panel: Exact imports / API routes / SQLite tables */}
      {selectedEdge && (
        <div className="rounded-xl border border-cyan-500/40 bg-slate-950/90 p-3.5">
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-cyan-200">
              <Link2 className="h-4 w-4 text-cyan-400" />
              Mạch Code: {selectedEdge.src} ↔ {selectedEdge.dst} ({selectedEdge.weight} liên kết)
              {selectedEdge.is_cyclic && <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-200">VÒNG LẶP 2 CHIỀU</span>}
            </div>
            <button type="button" onClick={() => setSelectedEdge(null)} className="text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-1.5 md:grid-cols-2">
            {selectedEdge.links.map((lk, i) => (
              <div key={i} className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-cyan-300">{lk.from} → {lk.to}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${lk.kind === 'API' ? 'bg-sky-500/20 text-sky-200' : lk.kind === 'DB' ? 'bg-amber-500/20 text-amber-200' : 'bg-violet-500/20 text-violet-200'}`}>{lk.kind}</span>
                </div>
                <div className="mt-1 truncate font-mono text-[10.5px] font-semibold text-white">{lk.symbol}</div>
                <div className="mt-0.5 truncate text-[10px] text-slate-400">{lk.src_file} → {lk.dst_file}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Node Inspector (3 Tabs) */}
      {selectedNode && (
        <div className="rounded-xl border border-cyan-500/35 bg-slate-950/90 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-cyan-300">{selectedNode.node_id}</span>
                <span className="text-sm font-bold text-white">{selectedNode.title}</span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">{selectedNode.path_hint}</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {selectedNode.files_count} file · {fmtNum(selectedNode.total_loc)} LOC · {selectedNode.over_sloc_count} file &gt;350 LOC · Fan-in: {selectedNode.fan_in} · Fan-out: {selectedNode.fan_out}
              </div>
            </div>
            <button type="button" onClick={() => setSelectedId(null)} className="text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
          </div>

          <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-2 text-[11px]">
            <button type="button" onClick={() => setInspTab('files')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${inspTab === 'files' ? 'bg-cyan-500/20 text-cyan-100' : 'text-slate-400 hover:text-slate-200'}`}>
              <AlertTriangle className="h-3 w-3" /> File nóng &amp; SLOC ({selectedNode.top_files.length})
            </button>
            <button type="button" onClick={() => setInspTab('api_db')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${inspTab === 'api_db' ? 'bg-sky-500/20 text-sky-100' : 'text-slate-400 hover:text-slate-200'}`}>
              <Database className="h-3 w-3" /> API &amp; SQLite ({selectedNode.api_defs.length + selectedNode.tables.length})
            </button>
            <button type="button" onClick={() => setInspTab('neighbors')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${inspTab === 'neighbors' ? 'bg-violet-500/20 text-violet-100' : 'text-slate-400 hover:text-slate-200'}`}>
              <Server className="h-3 w-3" /> Mạch nối trực tiếp ({edges.filter((e) => e.src === selectedNode.node_id || e.dst === selectedNode.node_id).length})
            </button>
          </div>

          {inspTab === 'files' && (
            <div className="max-h-56 space-y-1.5 overflow-y-auto">
              {selectedNode.top_files.map((f) => (
                <div key={f.path} className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-900/60 px-2.5 py-1.5 text-[11px]">
                  <span className="truncate font-mono text-slate-200">{f.path}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {f.fan_in > 0 && <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] text-cyan-200">{f.fan_in} import vào</span>}
                    <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${f.over_sloc ? 'bg-rose-500/25 text-rose-200' : 'bg-slate-800 text-slate-300'}`}>{f.loc} LOC</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {inspTab === 'api_db' && (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 text-[11px]">
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
                <div className="mb-1.5 font-semibold text-sky-200">API Routes mở ({selectedNode.api_defs.length})</div>
                {selectedNode.api_defs.length === 0 ? <div className="text-slate-500">Không mở HTTP route trực tiếp.</div> : (
                  <div className="space-y-1 font-mono text-[10px] text-slate-200">
                    {selectedNode.api_defs.map((r) => <div key={r} className="truncate">{r}</div>)}
                  </div>
                )}
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
                <div className="mb-1.5 font-semibold text-amber-200">SQLite DB &amp; Bảng ({selectedNode.dbs.join(', ') || 'không'})</div>
                {selectedNode.tables.length === 0 ? <div className="text-slate-500">Không truy vấn SQLite trực tiếp.</div> : (
                  <div className="flex flex-wrap gap-1">
                    {selectedNode.tables.map((t) => <span key={t} className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">{t}</span>)}
                  </div>
                )}
              </div>
            </div>
          )}

          {inspTab === 'neighbors' && (
            <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
              {edges.filter((e) => e.src === selectedNode.node_id || e.dst === selectedNode.node_id).map((e) => {
                const other = e.src === selectedNode.node_id ? e.dst : e.src;
                return (
                  <button key={`${e.src}-${e.dst}`} type="button" onClick={() => { setSelectedEdge(e); setSelectedId(null); }}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-2 text-left text-[11px] hover:border-cyan-400/50">
                    <span className="font-mono font-bold text-cyan-200">{other} · {CODE_SHORT_LABEL[other] || other}</span>
                    <span className="text-[10px] text-slate-300">{e.weight} nối (I:{e.kinds.IMPORT} · A:{e.kinds.API} · D:{e.kinds.DB})</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, FileCode2, GitCommitHorizontal, RefreshCw, ShieldAlert, Zap } from 'lucide-react';

type ProbeMode = 'automation' | 'core_chain' | 'core_files';

interface AutoRouteItem {
  route_code: string; name_vi: string; owner_block: string; trigger_code: string;
  lifecycle_state: string; block_chain: string[]; entrypoint: string; verdict: string; reason: string;
}
interface ChainLink { src: string; dst: string; verdict: string; reason: string }
interface CoreFileRow { file: string; loc: number; verdict: string; reason: string }
interface CoreContractRow {
  block_id: string; dir: string; verdict: string; facade_entry?: string; facade_ok: boolean;
  facade_error: string; files_total: number; files_fail: number; files_drift: number;
  orphans: string[]; files: CoreFileRow[];
}
interface ProbePayload {
  ok: boolean; probed_at_ict: string; probe_ms: number; error?: string;
  automation: {
    total: number; counts: Record<string, number>; ports_live: Record<string, boolean>;
    windows_tasks_ready: number; windows_tasks_disabled: number; items: AutoRouteItem[];
  };
  core_chain: {
    chain_verdict: string; b07_db_ok: boolean; b07_db_error: string;
    links_total: number; links_pass: number; links_broken: number; links: ChainLink[];
  };
  core_files: {
    cores_total: number; cores_pass: number; cores_fail: number; cores_drift: number;
    files_checked: number; file_counts: Record<string, number>; orphans_total: number; cores: CoreContractRow[];
  };
}

const CORE_POS: Record<string, { x: number; y: number; label: string }> = {
  B07: { x: 450, y: 175, label: 'DB Backplane (Hub)' },
  B01: { x: 450, y: 45, label: 'Bootstrap Soul' },
  B02: { x: 585, y: 75, label: 'Passive Gateway' },
  B03: { x: 660, y: 155, label: 'Lifecycle Firewall' },
  B04: { x: 630, y: 255, label: 'Core Loop Cache' },
  B05: { x: 525, y: 310, label: 'CF41 CodeMode' },
  B06: { x: 375, y: 310, label: 'Delegation A2A' },
  B08: { x: 270, y: 255, label: 'Immune Verifier' },
  B09: { x: 240, y: 155, label: 'Asset Hygiene' },
  B10: { x: 315, y: 75, label: 'E2E Supervisor' },
};

const VERDICT_STYLE: Record<string, { badge: string; stroke: string; fill: string; text: string }> = {
  PASS_LIVE: { badge: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200', stroke: '#10b981', fill: '#064e3b', text: 'SÁNG XANH' },
  THEATER_DEAD: { badge: 'border-rose-500/60 bg-rose-500/20 text-rose-200', stroke: '#f43f5e', fill: '#4c0519', text: 'QUY TRÌNH GIẢ' },
  FAIL_BROKEN: { badge: 'border-rose-500/60 bg-rose-500/20 text-rose-200', stroke: '#f43f5e', fill: '#4c0519', text: 'ĐỨT MẠCH · FAIL' },
  CAPABILITY_FAIL: { badge: 'border-rose-500/60 bg-rose-500/20 text-rose-200', stroke: '#f43f5e', fill: '#4c0519', text: 'CHỨC NĂNG FAIL' },
  WARN_PARTIAL: { badge: 'border-amber-500/50 bg-amber-500/15 text-amber-200', stroke: '#f59e0b', fill: '#451a03', text: 'CHẠY MỘT PHẦN' },
  DRIFT_WARN: { badge: 'border-amber-500/50 bg-amber-500/15 text-amber-200', stroke: '#f59e0b', fill: '#451a03', text: 'LỆCH HỢP ĐỒNG' },
};

export const CircuitProbePanel: React.FC = () => {
  const [mode, setMode] = useState<ProbeMode>('automation');
  const [data, setData] = useState<ProbePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [probing, setProbing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [selectedCore, setSelectedCore] = useState<string>('B07');

  const fetchProbe = useCallback(async (rebuild = false) => {
    if (rebuild) setProbing(true); else setLoading(true);
    setErr(null);
    try {
      const qs = rebuild ? 'board=circuit_probe&filter=rebuild' : 'board=circuit_probe';
      const res = await fetch(`/api/chat-truth/chessboard?${qs}`);
      const json = (await res.json()) as ProbePayload;
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setData(json);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      setProbing(false);
    }
  }, []);

  useEffect(() => { void fetchProbe(false); }, [fetchProbe]);

  const nodeColor = (bid: string) => {
    if (!data) return VERDICT_STYLE.WARN_PARTIAL;
    if (mode === 'core_files') {
      const c = data.core_files.cores.find((x) => x.block_id === bid);
      return VERDICT_STYLE[c?.verdict || 'WARN_PARTIAL'] || VERDICT_STYLE.WARN_PARTIAL;
    }
    if (mode === 'core_chain') {
      const c = data.core_files.cores.find((x) => x.block_id === bid);
      const ok = Boolean(c?.facade_ok) && (bid === 'B07' ? data.core_chain.b07_db_ok : true);
      return ok ? VERDICT_STYLE.PASS_LIVE : VERDICT_STYLE.FAIL_BROKEN;
    }
    const touched = data.automation.items.filter((r) => r.block_chain.includes(bid) || r.owner_block === bid);
    if (touched.some((r) => r.verdict === 'THEATER_DEAD')) return VERDICT_STYLE.THEATER_DEAD;
    if (touched.some((r) => r.verdict === 'PASS_LIVE')) return VERDICT_STYLE.PASS_LIVE;
    return VERDICT_STYLE.WARN_PARTIAL;
  };

  const activeEdges = (): Array<{ src: string; dst: string; verdict: string; key: string }> => {
    if (!data) return [];
    if (mode === 'core_chain') {
      return data.core_chain.links.map((l) => ({ src: l.src, dst: l.dst, verdict: l.verdict, key: `${l.src}-${l.dst}` }));
    }
    if (mode === 'automation') {
      const list = selectedRoute
        ? data.automation.items.filter((r) => r.route_code === selectedRoute)
        : data.automation.items;
      const out: Array<{ src: string; dst: string; verdict: string; key: string }> = [];
      const seen = new Set<string>();
      for (const r of list) {
        const ch = r.block_chain.filter((b) => CORE_POS[b]);
        for (let i = 0; i < ch.length - 1; i++) {
          const k = `${ch[i]}-${ch[i + 1]}-${r.verdict}`;
          if (!seen.has(k)) { seen.add(k); out.push({ src: ch[i], dst: ch[i + 1], verdict: r.verdict, key: k }); }
        }
      }
      return out;
    }
    return Object.keys(CORE_POS).filter((b) => b !== 'B07').map((b) => {
      const c = data.core_files.cores.find((x) => x.block_id === b);
      return { src: b, dst: 'B07', verdict: c?.verdict || 'WARN_PARTIAL', key: `${b}-B07` };
    });
  };

  const activeCoreObj = data?.core_files.cores.find((c) => c.block_id === selectedCore) || data?.core_files.cores[0];

  return (
    <div className="space-y-3">
      {/* Top Toolbar: 3 Mode Switches + Live Probe Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => { setMode('automation'); setSelectedRoute(null); }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${mode === 'automation' ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200' : 'border-slate-800 bg-slate-900 text-slate-300'}`}
          >
            <Zap className="h-3.5 w-3.5" /> 1. Automation (Thật/Giả)
            {data && <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] text-rose-200">{data.automation.counts.THEATER_DEAD || 0} giả</span>}
          </button>
          <button
            onClick={() => setMode('core_chain')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${mode === 'core_chain' ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200' : 'border-slate-800 bg-slate-900 text-slate-300'}`}
          >
            <GitCommitHorizontal className="h-3.5 w-3.5" /> 2. Tuyến 10 Core
            {data && <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-200">{data.core_chain.links_pass}/{data.core_chain.links_total}</span>}
          </button>
          <button
            onClick={() => setMode('core_files')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${mode === 'core_files' ? 'border-violet-500/60 bg-violet-500/15 text-violet-200' : 'border-slate-800 bg-slate-900 text-slate-300'}`}
          >
            <FileCode2 className="h-3.5 w-3.5" /> 3. File trong Core
            {data && <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200">{data.core_files.files_checked}f · {data.core_files.orphans_total} mồ côi</span>}
          </button>
        </div>
        <button
          onClick={() => void fetchProbe(true)}
          disabled={probing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/60 bg-emerald-500/20 px-3.5 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} />
          {probing ? 'Đang bơm xung thật...' : 'Bơm xung kiểm thử (Live Probe)'}
        </button>
      </div>

      {err && <div className="rounded-lg border border-rose-500/50 bg-rose-950/30 p-2.5 text-xs text-rose-200">{err}</div>}
      {loading && !data && <div className="p-6 text-center text-xs text-slate-400">Đang nạp kết quả mạch sống 3 chế độ...</div>}

      {data && (
        <>
          {/* Live Circuit SVG */}
          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                <Activity className="h-3.5 w-3.5 text-emerald-400" />
                Mạch sống Active Probe · Đo thật trong {data.probe_ms}ms · {data.probed_at_ict}
              </span>
              <span className="flex items-center gap-3">
                <span className="text-emerald-300">● Sáng xanh (PASS)</span>
                <span className="text-amber-300">● Lệch/Một phần</span>
                <span className="text-rose-300">● Chớp đỏ (Giả / FAIL)</span>
              </span>
            </div>
            <svg viewBox="0 0 900 355" className="h-[300px] w-full select-none">
              <ellipse cx="450" cy="175" rx="225" ry="135" fill="none" stroke="#1e293b" strokeDasharray="4 6" />
              {activeEdges().map((e) => {
                const p1 = CORE_POS[e.src]; const p2 = CORE_POS[e.dst];
                if (!p1 || !p2) return null;
                const st = VERDICT_STYLE[e.verdict] || VERDICT_STYLE.WARN_PARTIAL;
                const isBad = e.verdict === 'THEATER_DEAD' || e.verdict === 'FAIL_BROKEN' || e.verdict === 'CAPABILITY_FAIL';
                return (
                  <line
                    key={e.key} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                    stroke={st.stroke} strokeWidth={isBad ? 3 : 2.2}
                    strokeDasharray={isBad ? '6 5' : 'none'} opacity={isBad ? 0.95 : 0.72}
                  />
                );
              })}
              {Object.entries(CORE_POS).map(([bid, pos]) => {
                const st = nodeColor(bid);
                const isSel = mode === 'core_files' && selectedCore === bid;
                return (
                  <g key={bid} onClick={() => setSelectedCore(bid)} className="cursor-pointer">
                    <circle cx={pos.x} cy={pos.y} r={bid === 'B07' ? 30 : 23} fill={st.fill} stroke={isSel ? '#38bdf8' : st.stroke} strokeWidth={isSel ? 3.5 : 2.2} />
                    <text x={pos.x} y={pos.y + 4} textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="700">{bid}</text>
                    <text x={pos.x} y={pos.y + (bid === 'B07' ? 44 : 36)} textAnchor="middle" fill="#94a3b8" fontSize="10">{pos.label}</text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Mode 1 Table: Automation Real vs Theater */}
          {mode === 'automation' && (
            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-200">
                  {data.automation.total} tuyến Automation ({data.automation.counts.PASS_LIVE || 0} sáng xanh · {data.automation.counts.THEATER_DEAD || 0} quy trình giả · {data.automation.counts.WARN_PARTIAL || 0} một phần)
                </span>
                {selectedRoute && (
                  <button onClick={() => setSelectedRoute(null)} className="text-[11px] text-cyan-300 underline">Hiện tất cả tuyến</button>
                )}
              </div>
              <div className="grid gap-1.5 md:grid-cols-2">
                {data.automation.items.map((r) => {
                  const st = VERDICT_STYLE[r.verdict] || VERDICT_STYLE.WARN_PARTIAL;
                  return (
                    <button
                      key={r.route_code}
                      onClick={() => setSelectedRoute(selectedRoute === r.route_code ? null : r.route_code)}
                      className={`rounded-lg border p-2.5 text-left transition ${selectedRoute === r.route_code ? 'border-cyan-400 bg-slate-900' : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-slate-300">{r.route_code}</span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${st.badge}`}>{st.text}</span>
                      </div>
                      <div className="mt-1 text-xs font-medium text-slate-100">{r.name_vi}</div>
                      <div className="mt-1 text-[11px] text-slate-400">{r.reason} · Mạch: {r.block_chain.join(' → ')}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mode 2 Table: 10-Core E2E Continuity */}
          {mode === 'core_chain' && (
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">
                  Chuỗi liên mạch 10 Core Blocks (B01 → B10) · B07 AIOS.db: {data.core_chain.b07_db_ok ? 'ONLINE' : 'FAIL'}
                </span>
                <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${(VERDICT_STYLE[data.core_chain.chain_verdict] || VERDICT_STYLE.FAIL_BROKEN).badge}`}>
                  {data.core_chain.chain_verdict === 'PASS_LIVE' ? 'LIỀN MẠCH 9/9' : `ĐỨT ${data.core_chain.links_broken} MỐI NỐI`}
                </span>
              </div>
              <div className="grid gap-1.5 md:grid-cols-3">
                {data.core_chain.links.map((l) => {
                  const st = VERDICT_STYLE[l.verdict] || VERDICT_STYLE.FAIL_BROKEN;
                  return (
                    <div key={`${l.src}-${l.dst}`} className="rounded-lg border border-slate-800 bg-slate-900/50 p-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-100">{l.src} → {l.dst}</span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] ${st.badge}`}>{st.text}</span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">{l.reason}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mode 3 Table: Per-Core Registered Files & Capabilities */}
          {mode === 'core_files' && activeCoreObj && (
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-100">
                  {activeCoreObj.block_id} ({activeCoreObj.dir}) · {activeCoreObj.files_total} file đăng ký BOX_CONTRACT · {activeCoreObj.files_fail} FAIL · {activeCoreObj.files_drift} lệch · {activeCoreObj.orphans.length} mồ côi
                </span>
                <span className="text-[11px] text-slate-400">Bấm từng nút B01..B10 trên sơ đồ để soi file</span>
              </div>
              {activeCoreObj.orphans.length > 0 && (
                <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/20 px-2.5 py-1.5 text-[11px] text-amber-200">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  File mồ côi chưa đăng ký trong BOX_CONTRACT.json: {activeCoreObj.orphans.join(', ')}
                </div>
              )}
              <div className="grid gap-1.5 md:grid-cols-2">
                {activeCoreObj.files.map((f) => {
                  const st = VERDICT_STYLE[f.verdict] || VERDICT_STYLE.WARN_PARTIAL;
                  return (
                    <div key={f.file} className="flex items-start justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/50 px-2.5 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="truncate font-mono text-[11px] text-slate-200">{f.file} <span className="text-slate-500">({f.loc}L)</span></div>
                        <div className="text-[11px] text-slate-400">{f.reason}</div>
                      </div>
                      <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${st.badge}`}>
                        {f.verdict === 'PASS_LIVE' ? <CheckCircle2 className="inline h-3 w-3" /> : <ShieldAlert className="inline h-3 w-3" />} {st.text}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

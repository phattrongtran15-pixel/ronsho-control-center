import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpRight, CheckCircle2, Filter, GitBranch, Grid3X3, Lightbulb, RefreshCw, Scale, X, Zap } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { fmtNum } from './chatTruthHelpers';
import { ChatTruthTopologyMap, TopoEdge } from './ChatTruthTopologyMap';

interface CoreNeighbor { id: string; title: string; weight: number }
interface CoreTimelineItem { event_id: string; kind: string; lifecycle: string; entity: string; summary: string; valid_at: string; session: string }
interface CoreSquare {
  square_id: string; title: string; group_kind: string; status: string;
  mentions_count: number; open_issues_count: number; blocked_count: number;
  decisions_count: number; builds_count: number;
  latest_build: string; latest_decision: string; latest_issue: string; last_seen_ict: string;
  connected: CoreNeighbor[]; timeline: CoreTimelineItem[];
}
interface IdeaRow {
  canonical_key: string; display_name: string; kind: string; domain: string; bucket: string;
  mention_count: number; builds_count: number; decisions_count: number; open_issues_count: number;
  first_seen_ict: string; last_seen_ict: string; summary: string;
}
interface StatementRow {
  event_id: string; canonical_key: string; entity_name: string; domain: string;
  statement_status: string; summary: string; valid_at_ict: string; session_title: string;
  superseded_by_summary: string; superseded_at_ict: string;
}
interface ChessPayload {
  ok: boolean; cores: CoreSquare[]; edges?: TopoEdge[]; ideas: IdeaRow[];
  idea_counts: Record<string, number>; statements: StatementRow[];
  statement_counts: Record<string, number>; error?: string;
}

const SQ_STYLE: Record<string, { border: string; badge: string; label: string }> = {
  BLOCKED: { border: 'border-rose-500/50 bg-rose-950/20', badge: 'bg-rose-500/20 text-rose-200 border-rose-500/50', label: 'ĐANG CHẶN' },
  ISSUE_OPEN: { border: 'border-amber-500/45 bg-amber-950/15', badge: 'bg-amber-500/20 text-amber-200 border-amber-500/50', label: 'CÓ SỰ CỐ' },
  ACTIVE: { border: 'border-emerald-500/35 bg-emerald-950/10', badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/45', label: 'ỔN ĐỊNH' },
  IDLE: { border: 'border-[var(--border-hairline)] bg-slate-950/50', badge: 'bg-slate-800 text-[var(--text-muted)] border-slate-700', label: 'CHƯA CÓ SỰ KIỆN' },
};

const BUCKET_META: Array<[string, string, string]> = [
  ['SHIPPED', 'Đã thành hình (Build)', 'border-emerald-500/40 text-emerald-300'],
  ['ACTIVE_BLOCKED', 'Đang chạy / Bị tắc', 'border-amber-500/40 text-amber-300'],
  ['RETIRED', 'Đã dừng / Hoàn tác', 'border-rose-500/40 text-rose-300'],
  ['DORMANT', 'Ý tưởng ngủ quên (>21d)', 'border-slate-600 text-[var(--text-secondary)]'],
];

const STMT_BADGE: Record<string, { cls: string; label: string }> = {
  CONTRADICTION: { cls: 'border-rose-500/55 bg-rose-500/20 text-rose-200', label: 'CẢNH BÁO ĐÁ NHAU' },
  ACTIVE_RULE: { cls: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200', label: 'CÒN HIỆU LỰC' },
  SUPERSEDED: { cls: 'border-slate-600 bg-slate-800 text-[var(--text-secondary)]', label: 'ĐÃ BỊ GHI ĐÈ' },
};

const TOOL_NOISE = new Set(['google gemini','chatgpt','antigravity','kilo cli','goose cli','gemini cli','codex cli','codex','claude code','claude','opencode cli','microsoft excel','excel','google drive','dropbox','dropbox plugin','dall-e','obsidian','notion','github','vs code','tailscale','docker','ollama','remote desktop commander']);
const isToolNoise = (r: IdeaRow) => (r.kind || '').toUpperCase() === 'TOOL' || (r.domain || '').toUpperCase() === 'DEV_TOOL' || TOOL_NOISE.has((r.display_name || '').trim().toLowerCase());
export const ChatTruthChessboardTab: React.FC<{ searchQuery: string }> = ({ searchQuery }) => {
  const { navigate } = useControlCenter();
  const [board, setBoard] = useState<'cores' | 'ideas' | 'statements'>('cores');
  const [hideToolNoise, setHideToolNoise] = useState(true);
  const [savedCounts, setSavedCounts] = useState({ cores: 0, ideas: 0, statements: 0 });
  const [coreView, setCoreView] = useState<'map' | 'grid'>('map');
  const [stmtFilter, setStmtFilter] = useState<string>('all');
  const [selectedSq, setSelectedSq] = useState<CoreSquare | null>(null);
  const [loading, setLoading] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [data, setData] = useState<ChessPayload | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const qs = new URLSearchParams({ board, q: searchQuery, filter: board === 'statements' ? stmtFilter : 'all' });
      const res = await fetch(`/api/chat-truth/chessboard?${qs.toString()}`);
      const json = (await res.json()) as ChessPayload;
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setData(json);
      const cLen = (json.cores || []).length;
      const iSum = (json.idea_counts?.SHIPPED || 0) + (json.idea_counts?.ACTIVE_BLOCKED || 0) + (json.idea_counts?.RETIRED || 0) + (json.idea_counts?.DORMANT || 0);
      const sSum = (json.statement_counts?.ACTIVE_RULE || 0) + (json.statement_counts?.SUPERSEDED || 0) + (json.statement_counts?.CONTRADICTION || 0);
      setSavedCounts((prev) => ({ cores: cLen > 0 ? cLen : prev.cores, ideas: iSum > 0 ? iSum : prev.ideas, statements: sSum > 0 ? sSum : prev.statements }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [board, searchQuery, stmtFilter]);

  useEffect(() => { void load(); }, [load]);

  const handleRebuild = async () => {
    setRebuilding(true);
    setErr(null);
    try {
      const res = await fetch('/api/chat-truth/chessboard/rebuild', { method: 'POST' });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setRebuilding(false);
    }
  };

  const cores = data?.cores ?? [];
  const edges = data?.edges ?? [];
  const coreBlocks = cores.filter((c) => c.group_kind === 'CORE');
  const pillars = cores.filter((c) => c.group_kind !== 'CORE');
  const rawIdeas = data?.ideas ?? [];
  const hiddenNoiseCount = useMemo(() => rawIdeas.filter(isToolNoise).length, [rawIdeas]);
  const ideas = useMemo(() => (hideToolNoise ? rawIdeas.filter((r) => !isToolNoise(r)) : rawIdeas), [rawIdeas, hideToolNoise]);
  const jumpCodeTopo = () => { try { sessionStorage.setItem('ronsho_arch_initial_tab', 'CODE_TOPOLOGY'); } catch {} navigate('M08_ARCHITECTURE'); };
  const jumpCircuitProbe = () => { try { sessionStorage.setItem('ronsho_radar_initial_tab', 'CIRCUIT_PROBE'); } catch {} navigate('M16_SELF_HEALTH'); };
  const ic = data?.idea_counts ?? {};
  const sc = data?.statement_counts ?? {};
  const statements = data?.statements ?? [];

  const renderSquare = (sq: CoreSquare) => {
    const st = SQ_STYLE[sq.status] || SQ_STYLE.IDLE;
    const active = selectedSq?.square_id === sq.square_id;
    return (
      <button
        key={sq.square_id}
        type="button"
        onClick={() => setSelectedSq(active ? null : sq)}
        className={`text-left rounded-xl border p-3 transition hover:brightness-110 ${st.border} ${active ? 'ring-2 ring-violet-400' : ''}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)]">{sq.square_id}</span>
          <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${st.badge}`}>{st.label}</span>
        </div>
        <div className="mt-1 text-xs font-bold text-[var(--text-primary)] truncate">{sq.title}</div>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-mono">
          <span className="rounded bg-slate-900/90 px-1.5 py-0.5 text-cyan-300">{fmtNum(sq.mentions_count)} chat</span>
          {sq.open_issues_count > 0 && <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-200">{sq.open_issues_count} mở</span>}
          <span className="rounded bg-slate-900/90 px-1.5 py-0.5 text-emerald-300">{sq.builds_count} build</span>
          <span className="rounded bg-slate-900/90 px-1.5 py-0.5 text-sky-300">{sq.decisions_count} chốt</span>
        </div>
        <p className="mt-2 line-clamp-2 text-[11px] text-[var(--text-secondary)]">
          {sq.latest_issue || sq.latest_build || sq.latest_decision || 'Chưa ghi nhận biến động mới.'}
        </p>
        {sq.connected.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1 text-[10px] text-[var(--text-muted)]">
            <GitBranch className="h-3 w-3 text-violet-400 shrink-0" />
            {sq.connected.slice(0, 3).map((n) => (
              <span key={n.id} className="rounded bg-slate-900/80 px-1.5 py-0.5 font-mono text-violet-200">
                {n.id} ({n.weight})
              </span>
            ))}
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
        <div className="flex flex-wrap gap-1.5">
          {([
            ['cores', `Bàn cờ 10 Core & Trụ cột (${cores.length || savedCounts.cores})`, Grid3X3],
            ['ideas', `Kho Ý tưởng 4 cột (${fmtNum(((ic.SHIPPED || 0) + (ic.ACTIVE_BLOCKED || 0) + (ic.RETIRED || 0) + (ic.DORMANT || 0)) || savedCounts.ideas)})`, Lightbulb],
            ['statements', `Sổ Phát ngôn & Mâu thuẫn (${fmtNum(((sc.ACTIVE_RULE || 0) + (sc.SUPERSEDED || 0) + (sc.CONTRADICTION || 0)) || savedCounts.statements)})`, Scale],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => { setBoard(id); setSelectedSq(null); }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                board === id ? 'border-violet-400 bg-violet-500/25 text-[var(--text-primary)]' : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={jumpCodeTopo} className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer" title="Đã chuyển sang SYS-07 Kiến trúc Hệ thống"><GitBranch className="h-3.5 w-3.5 text-sky-400" /><span>Mạch Code → SYS-07</span><ArrowUpRight className="h-3 w-3" /></button>
          <button type="button" onClick={jumpCircuitProbe} className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer" title="Đã chuyển sang SYS-05 Giám sát Hệ thống"><Zap className="h-3.5 w-3.5 text-emerald-400" /><span>Bơm xung → SYS-05</span><ArrowUpRight className="h-3 w-3" /></button>
        <button
          type="button"
          onClick={() => void handleRebuild()}
          disabled={rebuilding || loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-1.5 text-xs font-semibold text-emerald-200 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${rebuilding || loading ? 'animate-spin' : ''}`} />
          {rebuilding ? 'Đang xếp lại bàn cờ...' : 'Cập nhật Bàn cờ'}
        </button>
        </div>
      </div>

      {err && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">Lỗi: {err}</div>}

      {board === 'cores' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-slate-900 p-0.5 text-xs">
              <button type="button" onClick={() => setCoreView('map')} className={`rounded-md px-3 py-1 font-semibold transition ${coreView === 'map' ? 'bg-violet-500/25 text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>Bản đồ Mạch Domino (SVG)</button>
              <button type="button" onClick={() => setCoreView('grid')} className={`rounded-md px-3 py-1 font-semibold transition ${coreView === 'grid' ? 'bg-violet-500/25 text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>Lưới thẻ (16 ô)</button>
            </div>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">{cores.length} nút · {edges.length} mạch nối thực</span>
          </div>
          {coreView === 'map' ? (
            <ChatTruthTopologyMap cores={cores} edges={edges} ideas={ideas} statements={statements} onJumpBoard={(b) => setBoard(b)} />
          ) : (<><div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">10 Core Blocks (B01 – B10) · Bấm vào từng ô để xem dòng tiến hóa</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">{coreBlocks.map(renderSquare)}</div>
          </div>
          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">6 Trụ cột Hệ thống &amp; Mục tiêu chính</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">{pillars.map(renderSquare)}</div>
          </div>

          {selectedSq && (
            <div className="rounded-xl border border-violet-500/45 bg-[var(--bg-surface)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">{selectedSq.square_id} · {selectedSq.title}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {fmtNum(selectedSq.mentions_count)} phiên chat · {selectedSq.open_issues_count} sự cố mở · {selectedSq.builds_count} build · {selectedSq.decisions_count} quyết định
                  </div>
                </div>
                <button type="button" onClick={() => setSelectedSq(null)} className="rounded-lg border border-slate-700 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"><X className="h-4 w-4" /></button>
              </div>
              {selectedSq.connected.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-[var(--text-muted)]">Quan hệ Domino thật:</span>
                  {selectedSq.connected.map((n) => (
                    <span key={n.id} className="rounded-full border border-violet-500/35 bg-violet-500/15 px-2 py-0.5 text-violet-200">{n.title} ({n.weight} phiên chung)</span>
                  ))}
                </div>
              )}
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {selectedSq.timeline.length === 0 && <div className="text-xs text-slate-500">Chưa có sự kiện chi tiết.</div>}
                {selectedSq.timeline.map((ev) => (
                  <div key={ev.event_id} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">{ev.kind}</span>
                        {ev.lifecycle === 'AUTO_CLOSED' && <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">ĐÃ TỰ KHÉP</span>}
                        <span className="font-semibold text-[var(--text-primary)]">{ev.entity}</span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500">{ev.valid_at}</span>
                    </div>
                    <p className="mt-1 text-slate-200">{ev.summary}</p>
                    <div className="mt-1 text-[10px] text-slate-500 truncate">Nguồn: {ev.session}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          </>)}
        </div>
      )}

      {board === 'ideas' && (
        <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[11px]">
          <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--text-secondary)]"><input type="checkbox" checked={hideToolNoise} onChange={(e) => setHideToolNoise(e.target.checked)} /><Filter className="h-3.5 w-3.5 text-[var(--accent-kicker)]" /><span>Ẩn tên công cụ / nền tảng nhiễu (đã lọc {fmtNum(hiddenNoiseCount)} mục · còn {fmtNum(ideas.length)} ý tưởng thật)</span></label>
          <button type="button" onClick={() => navigate('CMD_WORK')} className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--text-primary)] cursor-pointer"><span>Mở SYS-03 Điều độ</span><ArrowUpRight className="h-3 w-3" /></button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {BUCKET_META.map(([bKey, bLabel, bCls]) => {
            const rows = ideas.filter((i) => i.bucket === bKey);
            return (
              <div key={bKey} className={`rounded-xl border bg-[var(--bg-canvas)] p-3 flex flex-col gap-2 ${bCls.split(' ')[0]}`}>
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
                  <span className={`text-xs font-bold ${bCls.split(' ')[1]}`}>{bLabel}</span>
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--text-primary)]">{fmtNum(ic[bKey] || rows.length)}</span>
                </div>
                <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                  {rows.slice(0, 35).map((r) => (
                    <div key={r.canonical_key} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-[var(--text-primary)] truncate">{r.display_name}</span>
                        <span className="font-mono text-[10px] text-cyan-300 shrink-0">{r.mention_count}x</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1 text-[10px] text-[var(--text-muted)]">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5">{r.domain}</span>
                        {r.builds_count > 0 && <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">{r.builds_count} build</span>}
                        {r.open_issues_count > 0 && <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-300">{r.open_issues_count} mở</span>}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[11px] text-[var(--text-secondary)]">{r.summary}</p>
                      <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-[var(--text-muted)]"><span>Cập nhật: {(r.last_seen_ict || '').slice(0, 10)}</span><button type="button" onClick={() => navigate('CMD_WORK')} className="inline-flex items-center gap-0.5 text-[var(--accent-kicker)] hover:underline cursor-pointer"><span>SYS-03</span><ArrowUpRight className="h-2.5 w-2.5" /></button></div>
                    </div>
                  ))}
                  {rows.length === 0 && <div className="text-xs text-slate-500 py-4 text-center">Không có mục nào khớp bộ lọc.</div>}
                </div>
              </div>
            );
          })}
        </div>
        </div>
      )}

      {board === 'statements' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {([
              ['all', `Tất cả (${fmtNum((sc.ACTIVE_RULE || 0) + (sc.SUPERSEDED || 0) + (sc.CONTRADICTION || 0))})`],
              ['CONTRADICTION', `Cảnh báo đá nhau (${fmtNum(sc.CONTRADICTION || 0)})`],
              ['ACTIVE_RULE', `Đang có hiệu lực (${fmtNum(sc.ACTIVE_RULE || 0)})`],
              ['SUPERSEDED', `Đã bị ghi đè (${fmtNum(sc.SUPERSEDED || 0)})`],
            ] as const).map(([f, lbl]) => (
              <button
                key={f}
                type="button"
                onClick={() => setStmtFilter(f)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                  stmtFilter === f ? 'border-violet-400 bg-violet-500/20 text-[var(--text-primary)]' : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            {statements.map((st) => {
              const badge = STMT_BADGE[st.statement_status] || STMT_BADGE.ACTIVE_RULE;
              return (
                <div key={st.event_id} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                        {st.statement_status === 'CONTRADICTION' ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                        {badge.label}
                      </span>
                      <span className="font-bold text-[var(--text-primary)]">{st.entity_name}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">{st.domain}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">{(st.valid_at_ict || '').slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <p className="mt-1.5 text-slate-200">{st.summary}</p>
                  {st.superseded_by_summary && (
                    <div className="mt-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] text-sky-300">
                      Bị thay thế lúc {(st.superseded_at_ict || '').slice(0, 10)}: {st.superseded_by_summary}
                    </div>
                  )}
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]"><span className="truncate">Nguồn: {st.session_title}</span>{st.statement_status === 'CONTRADICTION' && (<button type="button" onClick={() => navigate('CMD_WORK')} className="shrink-0 inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold text-[var(--accent-kicker)] hover:underline cursor-pointer"><span>Xử lý ở SYS-03</span><ArrowUpRight className="h-3 w-3" /></button>)}</div>
                </div>
              );
            })}
            {statements.length === 0 && <div className="text-xs text-slate-500 py-6 text-center">Không có phát ngôn nào khớp bộ lọc.</div>}
          </div>
        </div>
      )}
    </div>
  );
};

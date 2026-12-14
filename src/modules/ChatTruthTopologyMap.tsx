import React, { useMemo, useState } from 'react';
import { AlertTriangle, Flame, GitBranch, Lightbulb, Link2, Scale, Sparkles, X } from 'lucide-react';
import { fmtNum } from './chatTruthHelpers';

import { TopoSquare, TopoEdge, TopoIdea, TopoStmt, TopoProps, NODE_COLORS, SHORT_LABEL, computeLayout } from './chatTruthTopologyLayout';
export type { TopoEdge };

export const ChatTruthTopologyMap: React.FC<TopoProps> = ({ cores, edges, ideas, statements, onJumpBoard }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<TopoEdge | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'timeline' | 'ideas' | 'statements'>('timeline');

  const coreMap = useMemo(() => Object.fromEntries(cores.map((c) => [c.square_id, c])), [cores]);
  const pos = useMemo(() => computeLayout(cores), [cores]);

  const degreeWeight = useMemo(() => {
    const m: Record<string, number> = {};
    edges.forEach((e) => { m[e.src] = (m[e.src] || 0) + e.weight; m[e.dst] = (m[e.dst] || 0) + e.weight; });
    return m;
  }, [edges]);

  const bottlenecks = useMemo(() => {
    return [...cores]
      .filter((c) => c.open_issues_count > 0 || c.blocked_count > 0)
      .map((c) => ({
        sq: c,
        linkForce: degreeWeight[c.square_id] || 0,
        score: c.open_issues_count * Math.max(2, degreeWeight[c.square_id] || 1) + c.blocked_count * 12,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [cores, degreeWeight]);

  const focusId = hoverId || selectedId;
  const activeNeighbors = useMemo(() => {
    const s = new Set<string>();
    if (!focusId) return s;
    s.add(focusId);
    edges.forEach((e) => {
      if (e.src === focusId) s.add(e.dst);
      if (e.dst === focusId) s.add(e.src);
    });
    return s;
  }, [focusId, edges]);

  const selectedSq = selectedId ? coreMap[selectedId] || null : null;

  const matchedIdeas = useMemo(() => {
    if (!selectedSq) return [];
    const tokens = [selectedSq.square_id.toLowerCase(), ...selectedSq.title.toLowerCase().split(/[^a-z0-9à-ỹ]+/).filter((t) => t.length >= 3)];
    return ideas.filter((i) => {
      const blob = `${i.display_name} ${i.summary} ${i.domain}`.toLowerCase();
      return tokens.some((tk) => blob.includes(tk));
    }).slice(0, 12);
  }, [selectedSq, ideas]);

  const matchedStmts = useMemo(() => {
    if (!selectedSq) return [];
    const tokens = [selectedSq.square_id.toLowerCase(), ...selectedSq.title.toLowerCase().split(/[^a-z0-9à-ỹ]+/).filter((t) => t.length >= 3)];
    return statements.filter((s) => {
      const blob = `${s.entity_name} ${s.summary} ${s.session_title}`.toLowerCase();
      return tokens.some((tk) => blob.includes(tk));
    }).slice(0, 12);
  }, [selectedSq, statements]);

  const maxW = Math.max(2, ...edges.map((e) => e.weight));

  return (
    <div className="space-y-3">
      {bottlenecks.length > 0 && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/15 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-200">
            <Flame className="h-3.5 w-3.5 text-rose-400" />
            Radar Nút thắt Cổ chai (Gỡ 1 nút → giải phóng nhiều mạch nhất)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {bottlenecks.map((b, idx) => (
              <button
                key={b.sq.square_id}
                type="button"
                onClick={() => { setSelectedEdge(null); setSelectedId(b.sq.square_id); }}
                className={`text-left rounded-lg border p-2.5 transition hover:brightness-110 ${
                  selectedId === b.sq.square_id ? 'border-violet-400 bg-violet-950/35' : 'border-rose-500/30 bg-slate-950/70'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono font-bold text-rose-300">#{idx + 1} · {b.sq.square_id}</span>
                  <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] text-rose-200">
                    {b.sq.open_issues_count} mở · lực nối {b.linkForce}
                  </span>
                </div>
                <div className="mt-0.5 text-xs font-semibold text-white truncate">{b.sq.title}</div>
                <div className="mt-1 text-[10px] text-slate-400 truncate">
                  Kéo theo: {b.sq.connected.slice(0, 4).map((n) => `${n.id}(${n.weight})`).join(' · ') || 'Cục bộ'}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-violet-400" />
            <span><strong className="text-slate-200">Bản đồ Mạch sống (Hub-and-Spoke)</strong> · Rê/bấm vào nút để Soi Mạch · Bấm vào số trên sợi dây để xem phiên chat chung</span>
          </div>
          <div className="flex items-center gap-3 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-400" />Đang chặn</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400" />Có sự cố</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-400" />Ổn định</span>
            <span className="inline-flex items-center gap-1 text-rose-300">━ Mạch Domino đỏ</span>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg viewBox="0 0 960 560" className="w-full min-w-[720px] h-auto select-none">
            <defs>
              <filter id="glowRed" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="3" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>
            <circle cx={480} cy={280} r={165} fill="none" stroke="#1e293b" strokeDasharray="4 6" strokeWidth={1} />
            <ellipse cx={480} cy={280} rx={380} ry={225} fill="none" stroke="#1e293b" strokeDasharray="2 6" strokeWidth={1} />

            {edges.map((e) => {
              const p1 = pos[e.src], p2 = pos[e.dst];
              if (!p1 || !p2) return null;
              const s1 = coreMap[e.src]?.status, s2 = coreMap[e.dst]?.status;
              const bothBlocked = s1 === 'BLOCKED' && s2 === 'BLOCKED';
              const anyIssue = s1 === 'BLOCKED' || s2 === 'BLOCKED' || s1 === 'ISSUE_OPEN' || s2 === 'ISSUE_OPEN';
              const stroke = bothBlocked ? '#fb7185' : anyIssue ? '#f59e0b' : '#34d399';
              const isEdgeActive = selectedEdge && selectedEdge.src === e.src && selectedEdge.dst === e.dst;
              const isSpotlight = !focusId || e.src === focusId || e.dst === focusId || isEdgeActive;
              const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
              const qx = mx + (480 - mx) * 0.14, qy = my + (280 - my) * 0.14;
              const lx = 0.25 * p1.x + 0.5 * qx + 0.25 * p2.x;
              const ly = 0.25 * p1.y + 0.5 * qy + 0.25 * p2.y;
              const sw = 1.6 + (e.weight / maxW) * 4.4;
              return (
                <g
                  key={`${e.src}-${e.dst}`}
                  className="cursor-pointer transition-opacity duration-200"
                  style={{ opacity: isSpotlight ? (bothBlocked || isEdgeActive ? 0.95 : 0.72) : 0.1 }}
                  onClick={() => { setSelectedId(null); setSelectedEdge(isEdgeActive ? null : e); }}
                >
                  <path
                    d={`M ${p1.x} ${p1.y} Q ${qx} ${qy} ${p2.x} ${p2.y}`}
                    fill="none"
                    stroke={isEdgeActive ? '#c4b5fd' : stroke}
                    strokeWidth={isEdgeActive ? sw + 2 : sw}
                    strokeDasharray={bothBlocked ? '8 5' : undefined}
                    filter={bothBlocked || isEdgeActive ? 'url(#glowRed)' : undefined}
                  />
                  <circle cx={lx} cy={ly} r={10} fill="#020617" stroke={isEdgeActive ? '#c4b5fd' : stroke} strokeWidth={1.3} />
                  <text x={lx} y={ly + 3.5} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#f8fafc" fontFamily="monospace">
                    {e.weight}
                  </text>
                </g>
              );
            })}

            {cores.map((sq) => {
              const p = pos[sq.square_id];
              if (!p) return null;
              const st = NODE_COLORS[sq.status] || NODE_COLORS.IDLE;
              const isSelected = selectedId === sq.square_id;
              const isEdgeEnd = selectedEdge && (selectedEdge.src === sq.square_id || selectedEdge.dst === sq.square_id);
              const isDim = (focusId && !activeNeighbors.has(sq.square_id)) || (selectedEdge && !isEdgeEnd);
              return (
                <g
                  key={sq.square_id}
                  transform={`translate(${p.x},${p.y})`}
                  className="cursor-pointer transition-opacity duration-200"
                  style={{ opacity: isDim ? 0.18 : 1 }}
                  onMouseEnter={() => setHoverId(sq.square_id)}
                  onMouseLeave={() => setHoverId(null)}
                  onClick={() => { setSelectedEdge(null); setSelectedId(isSelected ? null : sq.square_id); }}
                >
                  {(isSelected || isEdgeEnd || sq.square_id === 'B07') && (
                    <circle r={p.r + 7} fill="none" stroke={isSelected || isEdgeEnd ? '#a78bfa' : st.stroke} strokeWidth={1.5} strokeOpacity={0.65} strokeDasharray="3 3" />
                  )}
                  <circle r={p.r} fill={st.fill} stroke={isSelected ? '#c4b5fd' : st.stroke} strokeWidth={isSelected ? 3 : 2.2} />
                  <text y={-2} textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#ffffff" fontFamily="monospace">{sq.square_id}</text>
                  <text y={11} textAnchor="middle" fontSize="8.5" fill={st.text}>{sq.mentions_count}c</text>
                  {sq.open_issues_count > 0 && (
                    <g transform={`translate(${p.r - 4},${-p.r + 4})`}>
                      <circle r={10} fill="#e11d48" stroke="#020617" strokeWidth={1.5} />
                      <text y={3.5} textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff" fontFamily="monospace">{sq.open_issues_count}</text>
                    </g>
                  )}
                  <text y={p.r + 14} textAnchor="middle" fontSize="10" fontWeight="600" fill="#e2e8f0">
                    {SHORT_LABEL[sq.square_id] || sq.title.slice(0, 16)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {selectedEdge && (
        <div className="rounded-xl border border-violet-500/45 bg-slate-950/90 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Link2 className="h-4 w-4 text-violet-400" />
              Mạch Domino: {selectedEdge.src} ({SHORT_LABEL[selectedEdge.src]}) ↔ {selectedEdge.dst} ({SHORT_LABEL[selectedEdge.dst]}) · {selectedEdge.weight} phiên chung
            </div>
            <button type="button" onClick={() => setSelectedEdge(null)} className="rounded p-1 text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {selectedEdge.samples.length === 0 ? (
              <div className="text-xs text-slate-400">Bấm "Cập nhật Bàn cờ" để nạp danh sách phiên chung.</div>
            ) : selectedEdge.samples.map((s) => (
              <div key={s.conv_id} className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs">
                <div className="font-semibold text-slate-100 truncate">{s.title}</div>
                <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                  <span>{s.domain || 'AIOS'}</span>
                  <span>{s.time}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedSq && (
        <div className="rounded-xl border border-violet-500/45 bg-slate-950/95 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-white">{selectedSq.square_id} · {selectedSq.title}</div>
              <div className="text-[11px] text-slate-400">
                {fmtNum(selectedSq.mentions_count)} phiên · {selectedSq.open_issues_count} sự cố mở · {selectedSq.builds_count} build · {selectedSq.decisions_count} quyết định
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {([
                ['timeline', `Tiến hóa (${selectedSq.timeline.length})`, GitBranch],
                ['ideas', `Ý tưởng (${matchedIdeas.length})`, Lightbulb],
                ['statements', `Phát ngôn (${matchedStmts.length})`, Scale],
              ] as const).map(([tid, lbl, Icon]) => (
                <button
                  key={tid}
                  type="button"
                  onClick={() => setInspectorTab(tid)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                    inspectorTab === tid ? 'border-violet-400 bg-violet-500/25 text-white' : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3 w-3" /> {lbl}
                </button>
              ))}
              <button type="button" onClick={() => setSelectedId(null)} className="rounded p-1 text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
          </div>

          {inspectorTab === 'timeline' && (
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {selectedSq.timeline.length === 0 ? (
                <div className="text-xs text-slate-500">Chưa có sự kiện nào gắn với ô này.</div>
              ) : selectedSq.timeline.map((ev) => (
                <div key={ev.event_id} className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-200">{ev.kind}</span>
                      <span className="font-semibold text-white">{ev.entity}</span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-500">{ev.valid_at}</span>
                  </div>
                  <div className="mt-1 text-slate-300">{ev.summary}</div>
                </div>
              ))}
            </div>
          )}

          {inspectorTab === 'ideas' && (
            <div className="space-y-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                {matchedIdeas.length === 0 ? (
                  <div className="text-xs text-slate-500">Chưa khớp ý tưởng trực tiếp trong top 160.</div>
                ) : matchedIdeas.map((i) => (
                  <div key={i.canonical_key} className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white truncate">{i.display_name}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">{i.bucket}</span>
                    </div>
                    <div className="mt-1 line-clamp-2 text-[11px] text-slate-400">{i.summary}</div>
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => onJumpBoard('ideas')} className="text-[11px] font-semibold text-violet-300 hover:underline">
                Mở toàn bộ Kho Ý tưởng 4 cột →
              </button>
            </div>
          )}

          {inspectorTab === 'statements' && (
            <div className="space-y-2">
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {matchedStmts.length === 0 ? (
                  <div className="text-xs text-slate-500">Chưa khớp phát ngôn trực tiếp trong top 120.</div>
                ) : matchedStmts.map((s) => (
                  <div key={s.event_id} className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{s.entity_name}</span>
                      <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        s.statement_status === 'CONTRADICTION' ? 'bg-rose-500/20 text-rose-200' : 'bg-emerald-500/15 text-emerald-200'
                      }`}>{s.statement_status}</span>
                    </div>
                    <div className="mt-1 text-slate-300">{s.summary}</div>
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => onJumpBoard('statements')} className="text-[11px] font-semibold text-violet-300 hover:underline">
                Mở toàn bộ Sổ Phát ngôn &amp; Mâu thuẫn →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

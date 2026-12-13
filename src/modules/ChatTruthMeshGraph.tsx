import React, { useMemo, useState } from 'react';
import { stateBadge } from './chatTruthHelpers';

export interface MeshNode {
  id: string;
  name?: string;
  type?: string;
  type_code?: string;
  state: string;
  convergence: number;
  cards: number;
  work_id?: string;
  is_issue?: boolean;
}

export interface MeshLink {
  source: string;
  target: string;
  domino_type: string;
  weight: number;
}

interface Props {
  nodes: MeshNode[];
  links: MeshLink[];
  activeEntity?: string | null;
  onSelectEntity: (entityId: string) => void;
}

function nodeVisual(n: MeshNode): { stroke: string; glow: string; textCls: string } {
  const st = (n.state || '').toUpperCase();
  if (st === 'HOLD' || st === 'BLOCKED') {
    return { stroke: '#f59e0b', glow: 'url(#glowAmber)', textCls: 'fill-amber-300' };
  }
  if (st === 'NEEDS_TRIAGE' || st === 'ROLLED_BACK' || n.is_issue || n.type_code === 'ISS') {
    return { stroke: '#fb7185', glow: 'url(#glowRose)', textCls: 'fill-rose-300' };
  }
  if (st === 'LIVE_VERIFIED' || st === 'ACCEPTED') {
    return { stroke: '#10b981', glow: 'url(#glowEmerald)', textCls: 'fill-emerald-300' };
  }
  return { stroke: '#38bdf8', glow: 'url(#glowCyan)', textCls: 'fill-sky-300' };
}

function shortLabel(n: MeshNode): string {
  if (n.id.startsWith('0BLK-')) return `B${n.id.slice(-2)}`;
  if (n.id.startsWith('0MOD-')) return `M${n.id.slice(-2)}`;
  if (n.id.startsWith('0ISS-')) return `ISS-${Number(n.id.slice(-4))}`;
  if (n.id.startsWith('0SOP-')) return `SOP-${Number(n.id.slice(-4))}`;
  if (n.id.startsWith('0PRJ-')) return `PRJ-${n.id.slice(-2)}`;
  if (n.id.startsWith('00GP-')) return `GP-${n.id.slice(-2)}`;
  if (n.id.startsWith('0LAW-')) return `LAW-${n.id.slice(-2)}`;
  return n.id.length > 11 ? n.id.slice(0, 11) : n.id;
}

export const ChatTruthMeshGraph: React.FC<Props> = ({
  nodes,
  links,
  activeEntity,
  onSelectEntity,
}) => {
  const [issuesOnly, setIssuesOnly] = useState(false);

  const visibleNodes = useMemo(() => {
    const base = issuesOnly
      ? nodes.filter((n) => {
          const st = (n.state || '').toUpperCase();
          return n.is_issue || n.type_code === 'ISS' || st === 'HOLD' || st === 'NEEDS_TRIAGE' || st === 'ROLLED_BACK';
        })
      : nodes;
    return base.slice(0, 24);
  }, [nodes, issuesOnly]);

  const visibleSet = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);
  const issueCount = useMemo(
    () =>
      nodes.filter((n) => {
        const st = (n.state || '').toUpperCase();
        return n.is_issue || n.type_code === 'ISS' || st === 'HOLD' || st === 'NEEDS_TRIAGE' || st === 'ROLLED_BACK';
      }).length,
    [nodes],
  );

  if (!nodes.length) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 py-12 text-center text-xs text-slate-500">
        Chưa có đủ nút dữ liệu để vẽ Đồ thị Hội tụ Lưới.
      </div>
    );
  }

  const width = 920;
  const height = 480;
  const cx = width / 2;
  const cy = height / 2;

  const posMap = new Map<string, { x: number; y: number }>();
  visibleNodes.forEach((n, idx) => {
    if (idx === 0) {
      posMap.set(n.id, { x: cx, y: cy });
    } else if (idx <= 7) {
      const countInner = Math.min(visibleNodes.length - 1, 7);
      const angle = ((idx - 1) / countInner) * Math.PI * 2 - Math.PI / 2;
      posMap.set(n.id, { x: cx + Math.cos(angle) * 165, y: cy + Math.sin(angle) * 112 });
    } else {
      const outerTotal = Math.max(1, visibleNodes.length - 8);
      const angle = ((idx - 8) / outerTotal) * Math.PI * 2 - Math.PI / 3;
      posMap.set(n.id, { x: cx + Math.cos(angle) * 355, y: cy + Math.sin(angle) * 182 });
    }
  });

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b0d12] p-3">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-white">Đồ thị Hội tụ Lưới:</strong>
          <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-[10px]">
            <button
              onClick={() => setIssuesOnly(false)}
              className={`rounded-md px-2 py-0.5 font-semibold transition ${
                !issuesOnly ? 'bg-orange-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Top {Math.min(nodes.length, 24)} hội tụ
            </button>
            <button
              onClick={() => setIssuesOnly(true)}
              className={`rounded-md px-2 py-0.5 font-semibold transition ${
                issuesOnly ? 'bg-rose-500 text-white' : 'text-rose-300 hover:text-white'
              }`}
            >
              Chỉ Issue &amp; Chặn ({issueCount})
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[10px]">
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-400" /> Issue / Cần xử lý</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Tạm khóa (HOLD)</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Đã kiểm chứng</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Đang chạy</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-[440px] w-full min-w-[680px]">
          <defs>
            <radialGradient id="glowRose" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fb7185" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#fb7185" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="glowAmber" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="glowEmerald" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="glowCyan" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </radialGradient>
          </defs>

          {links.map((lk, i) => {
            if (!visibleSet.has(lk.source) || !visibleSet.has(lk.target)) return null;
            const p1 = posMap.get(lk.source);
            const p2 = posMap.get(lk.target);
            if (!p1 || !p2) return null;
            const hi = activeEntity && (lk.source === activeEntity || lk.target === activeEntity);
            return (
              <line
                key={i}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={hi ? '#f97316' : '#8b5cf6'}
                strokeOpacity={hi ? 0.9 : 0.28}
                strokeWidth={hi ? 2.2 : 1.1}
                strokeDasharray={lk.domino_type === 'CASCADES_TO' ? '4 3' : undefined}
              />
            );
          })}

          {visibleNodes.map((n) => {
            const pos = posMap.get(n.id);
            if (!pos) return null;
            const r = Math.min(28, 15 + Math.log2(Math.max(1, n.cards)) * 2.8);
            const selected = activeEntity === n.id;
            const vis = nodeVisual(n);
            const stInfo = stateBadge(n.state);
            return (
              <g
                key={n.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={() => onSelectEntity(n.id)}
                className="cursor-pointer"
              >
                <title>{`${n.name || n.id} (${n.id}) — ${stInfo.label} · ${n.cards} thẻ`}</title>
                <circle r={r + 14} fill={vis.glow} />
                <circle
                  r={r}
                  fill="#0f172a"
                  stroke={selected ? '#f97316' : vis.stroke}
                  strokeWidth={selected ? 3.2 : 2.2}
                />
                <text y={-2} textAnchor="middle" className="fill-white font-mono text-[10px] font-bold select-none">
                  {shortLabel(n)}
                </text>
                <text y={10} textAnchor="middle" className={`${vis.textCls} font-mono text-[9px] select-none`}>
                  {n.cards}t · ×{n.convergence}
                </text>
                <text y={r + 13} textAnchor="middle" className={`${vis.textCls} text-[9px] font-medium select-none`}>
                  {stInfo.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

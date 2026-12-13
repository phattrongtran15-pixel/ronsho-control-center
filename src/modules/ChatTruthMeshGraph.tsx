import React from 'react';

export interface MeshNode {
  id: string;
  state: string;
  convergence: number;
  cards: number;
  work_id?: string;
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

export const ChatTruthMeshGraph: React.FC<Props> = ({
  nodes,
  links,
  activeEntity,
  onSelectEntity,
}) => {
  if (!nodes.length) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 py-12 text-center text-xs text-slate-500">
        Chưa có đủ nút dữ liệu để vẽ Đồ thị Hội tụ Lưới.
      </div>
    );
  }

  const width = 820;
  const height = 400;
  const cx = width / 2;
  const cy = height / 2;

  // Hub-and-spoke + concentric ring layout: highest convergence node in center
  const posMap = new Map<string, { x: number; y: number }>();
  nodes.forEach((n, idx) => {
    if (idx === 0) {
      posMap.set(n.id, { x: cx, y: cy });
    } else if (idx <= 7) {
      const angle = ((idx - 1) / Math.min(nodes.length - 1, 7)) * Math.PI * 2 - Math.PI / 2;
      posMap.set(n.id, { x: cx + Math.cos(angle) * 155, y: cy + Math.sin(angle) * 118 });
    } else {
      const outerTotal = Math.max(1, nodes.length - 8);
      const angle = ((idx - 8) / outerTotal) * Math.PI * 2 - Math.PI / 3;
      posMap.set(n.id, { x: cx + Math.cos(angle) * 315, y: cy + Math.sin(angle) * 165 });
    }
  });

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b0d12] p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>
          <strong className="text-emerald-300">Đồ thị Hội tụ Lưới (Obsidian Mesh):</strong> Nút càng lớn = càng nhiều thẻ đồng thuận hội tụ; bấm vào nút để mở hồ sơ tiến hóa ở cột phải.
        </span>
        <div className="flex items-center gap-3 text-[10px]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Đang hiệu lực (Hội tụ cao)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-0.5 w-4 bg-violet-400" /> Lan truyền Domino / Cánh bướm
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-[380px] w-full min-w-[640px]">
          <defs>
            <radialGradient id="nodeGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Domino / Butterfly Links */}
          {links.map((lk, i) => {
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
                strokeOpacity={hi ? 0.85 : 0.35}
                strokeWidth={hi ? 2.2 : 1.3}
                strokeDasharray={lk.domino_type === 'CASCADES_TO' ? '4 3' : undefined}
              />
            );
          })}

          {/* Entity Hub Nodes */}
          {nodes.map((n) => {
            const pos = posMap.get(n.id);
            if (!pos) return null;
            const r = Math.min(30, 13 + n.convergence * 3.5);
            const selected = activeEntity === n.id;
            const verified = n.state === 'LIVE_VERIFIED' || n.state === 'ACCEPTED';
            const fill = verified ? '#10b981' : '#38bdf8';
            return (
              <g
                key={n.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={() => onSelectEntity(n.id)}
                className="cursor-pointer"
              >
                <circle r={r + 12} fill="url(#nodeGlow)" />
                <circle
                  r={r}
                  fill="#0f172a"
                  stroke={selected ? '#f97316' : fill}
                  strokeWidth={selected ? 3 : 2}
                />
                <text
                  y={-2}
                  textAnchor="middle"
                  className="fill-white font-mono text-[10px] font-bold select-none"
                >
                  {n.id}
                </text>
                <text
                  y={10}
                  textAnchor="middle"
                  className="fill-emerald-300 font-mono text-[9px] select-none"
                >
                  ×{n.convergence} · {n.cards}t
                </text>
                <text
                  y={r + 13}
                  textAnchor="middle"
                  className="fill-slate-400 font-mono text-[9px] select-none"
                >
                  {n.state}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

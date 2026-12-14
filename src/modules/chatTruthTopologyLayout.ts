export interface TopoSquare {
  square_id: string; title: string; group_kind: string; status: string;
  mentions_count: number; open_issues_count: number; blocked_count: number;
  decisions_count: number; builds_count: number;
  latest_build: string; latest_decision: string; latest_issue: string; last_seen_ict: string;
  connected: Array<{ id: string; title: string; weight: number }>;
  timeline: Array<{ event_id: string; kind: string; lifecycle: string; entity: string; summary: string; valid_at: string; session: string }>;
}
export interface TopoEdgeSample { conv_id: string; title: string; domain: string; time: string }
export interface TopoEdge { src: string; dst: string; weight: number; samples: TopoEdgeSample[] }
export interface TopoIdea {
  canonical_key: string; display_name: string; kind: string; domain: string; bucket: string;
  mention_count: number; builds_count: number; open_issues_count: number; summary: string;
}
export interface TopoStmt {
  event_id: string; entity_name: string; domain: string; statement_status: string;
  summary: string; valid_at_ict: string; session_title: string;
}

export interface TopoProps {
  cores: TopoSquare[];
  edges: TopoEdge[];
  ideas: TopoIdea[];
  statements: TopoStmt[];
  onJumpBoard: (board: 'ideas' | 'statements') => void;
}

export const NODE_COLORS: Record<string, { stroke: string; fill: string; text: string; label: string }> = {
  BLOCKED: { stroke: '#fb7185', fill: '#3b0a18', text: '#fecdd3', label: 'ĐANG CHẶN' },
  ISSUE_OPEN: { stroke: '#fbbf24', fill: '#332005', text: '#fde68a', label: 'CÓ SỰ CỐ' },
  ACTIVE: { stroke: '#34d399', fill: '#052e20', text: '#a7f3d0', label: 'ỔN ĐỊNH' },
  IDLE: { stroke: '#64748b', fill: '#0f172a', text: '#cbd5e1', label: 'CHƯA CÓ SỰ KIỆN' },
};

export const SHORT_LABEL: Record<string, string> = {
  B01: 'Bootstrap Soul', B02: 'Passive Gateway', B03: 'Lifecycle Firewall', B04: 'Core Loop Cache',
  B05: 'CF41 CodeMode', B06: 'Delegation A2A', B07: 'DB Backplane (Hub)', B08: 'Immune & GP-07',
  B09: 'Asset Hygiene', B10: 'E2E Supervisor',
  P01: 'MCP Cloud', P02: 'Control Center', P03: 'Workspace',
  P04: 'Chat-to-Truth', P05: 'Supply Chain', P06: 'Career 2027',
};

const INNER_RING = ['B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B08', 'B09', 'B10'];
const OUTER_POS: Record<string, [number, number]> = {
  P01: [118, 120], P02: [842, 120], P03: [88, 280],
  P04: [872, 280], P05: [130, 445], P06: [830, 445],
};

export function computeLayout(cores: TopoSquare[]): Record<string, { x: number; y: number; r: number }> {
  const pos: Record<string, { x: number; y: number; r: number }> = {};
  const cx = 480, cy = 280;
  pos.B07 = { x: cx, y: cy, r: 36 };
  INNER_RING.forEach((id, idx) => {
    const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / INNER_RING.length;
    pos[id] = { x: Math.round(cx + 165 * Math.cos(angle)), y: Math.round(cy + 148 * Math.sin(angle)), r: 28 };
  });
  Object.entries(OUTER_POS).forEach(([id, [x, y]]) => {
    pos[id] = { x, y, r: 30 };
  });
  cores.forEach((c, idx) => {
    if (!pos[c.square_id]) {
      pos[c.square_id] = { x: 100 + idx * 50, y: 520, r: 24 };
    }
  });
  return pos;
}


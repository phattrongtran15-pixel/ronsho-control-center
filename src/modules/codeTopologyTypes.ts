export interface CodeFileEntry {
  path: string;
  loc: number;
  over_sloc: boolean;
  fan_in: number;
}

export interface CodeNode {
  node_id: string;
  title: string;
  group_kind: string;
  path_hint: string;
  status: string;
  files_count: number;
  total_loc: number;
  over_sloc_count: number;
  fan_in: number;
  fan_out: number;
  cycles_count: number;
  api_defs: string[];
  api_calls: string[];
  dbs: string[];
  tables: string[];
  top_files: CodeFileEntry[];
}

export interface CodeEdgeLink {
  from: string;
  to: string;
  src_file: string;
  dst_file: string;
  symbol: string;
  kind: 'IMPORT' | 'API' | 'DB';
}

export interface CodeEdge {
  src: string;
  dst: string;
  weight: number;
  kinds: { IMPORT: number; API: number; DB: number };
  is_cyclic: boolean;
  links: CodeEdgeLink[];
}

export interface CodeTopologySummary {
  nodes_total: number;
  files_scanned: number;
  edges_total: number;
  import_links: number;
  api_links: number;
  db_links: number;
  over_sloc_total: number;
  cyclic_edges: number;
}

export interface CodeTopologyPayload {
  ok: boolean;
  generated_at_ict: string;
  scan_ms: number;
  summary: CodeTopologySummary;
  nodes: CodeNode[];
  edges: CodeEdge[];
}

export const CODE_NODE_COLORS: Record<string, { stroke: string; fill: string; text: string; label: string }> = {
  CRITICAL: { stroke: '#fb7185', fill: '#3b0a18', text: '#fecdd3', label: 'ĐIỂM NÓNG SLOC / CHÙM' },
  WARNING: { stroke: '#fbbf24', fill: '#332005', text: '#fde68a', label: 'CẢNH BÁO / VÒNG LẶP' },
  HEALTHY: { stroke: '#34d399', fill: '#052e20', text: '#a7f3d0', label: 'SẠCH CHUẨN' },
  EMPTY: { stroke: '#64748b', fill: '#0f172a', text: '#cbd5e1', label: 'TRỐNG' },
};

export const CODE_SHORT_LABEL: Record<string, string> = {
  B01: 'Bootstrap Soul', B02: 'Passive Gateway', B03: 'Lifecycle Firewall', B04: 'Core Loop Cache',
  B05: 'CF41 CodeMode', B06: 'Delegation A2A', B07: 'DB Backplane (Hub)', B08: 'Immune Evolution',
  B09: 'Asset Hygiene', B10: 'E2E Supervisor',
  P01: 'MCP Cloud & Bridge', P02: 'Control Center', P03: 'Workspace',
  P04: 'Chat-to-Truth', P05: 'Runtime Services', P06: 'Tools & Skills',
};

const INNER = ['B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B08', 'B09', 'B10'];
const OUTER: Record<string, [number, number]> = {
  P01: [118, 120], P02: [842, 120], P03: [88, 280],
  P04: [872, 280], P05: [130, 445], P06: [830, 445],
};

export function computeCodeLayout(nodes: CodeNode[]): Record<string, { x: number; y: number; r: number }> {
  const pos: Record<string, { x: number; y: number; r: number }> = {};
  const cx = 480, cy = 280;
  pos.B07 = { x: cx, y: cy, r: 36 };
  INNER.forEach((id, idx) => {
    const a = (-Math.PI / 2) + (idx * 2 * Math.PI) / INNER.length;
    pos[id] = { x: Math.round(cx + 165 * Math.cos(a)), y: Math.round(cy + 148 * Math.sin(a)), r: 28 };
  });
  Object.entries(OUTER).forEach(([id, [x, y]]) => { pos[id] = { x, y, r: 30 }; });
  nodes.forEach((n, i) => { if (!pos[n.node_id]) pos[n.node_id] = { x: 100 + i * 50, y: 520, r: 24 }; });
  return pos;
}

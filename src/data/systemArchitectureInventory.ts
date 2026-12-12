/**
 * Shared types & pure helpers for SYS-03 Asset Control and SYS-06 Master Architecture
 * backed by read-only live SSOT endpoints (/api/system/architecture-graph & /api/system/asset-inventory).
 */

export interface ArchGraphNode {
  id: string;
  group: string;
  label: string;
  canonical_dir: string;
  py_files: number;
}

export interface ArchAstEdge {
  source: string;
  target: string;
  count: number;
  sample_files?: string[];
}

export interface ArchSopEdge {
  source: string;
  target: string;
  sops: string[];
}

export interface LiveArchitectureInventory {
  core_modules: number;
  core_py_files: number;
  skills_ssot: number;
  master_cards_total: number;
  master_cards_valid: number;
  ai_surfaces: number;
  products_count: number;
}

export interface ArchitectureGraphPayload {
  ok: boolean;
  generated_utc: string;
  architecture_formula: string;
  source_of_truth: string;
  nodes: Record<string, Omit<ArchGraphNode, 'id'>>;
  ast_edges: ArchAstEdge[];
  sop_edges: ArchSopEdge[];
  core_block_mutual_cycles: unknown[];
  live_inventory: LiveArchitectureInventory;
}

export interface MasterAssetCardItem {
  asset_id: string;
  slug: string;
  valid: boolean;
  errors: string[];
  card_path: string;
  domain: string;
  name: string;
  status: string;
}

export interface PhysicalSkillItem {
  name: string;
  hasSkillMd: boolean;
  path: string;
}

export interface AssetInventoryPayload {
  ok: boolean;
  generated_at_utc: string;
  total_cards: number;
  valid_cards: number;
  invalid_cards: number;
  skills_ssot_check: {
    ok: boolean;
    ssot_relpath?: string;
    ssot_count?: number;
    alias_junction_count?: number;
  } | null;
  cards: MasterAssetCardItem[];
  skills: PhysicalSkillItem[];
  ai_surfaces: Array<{ id: string; name: string; status: string }>;
}

export interface FilteredBlockDependencies {
  incomingAst: ArchAstEdge[];
  outgoingAst: ArchAstEdge[];
  incomingSop: ArchSopEdge[];
  outgoingSop: ArchSopEdge[];
}

export function filterBlockDependencies(
  graph: Pick<ArchitectureGraphPayload, 'ast_edges' | 'sop_edges'> | null | undefined,
  blockId: string
): FilteredBlockDependencies {
  if (!graph) {
    return { incomingAst: [], outgoingAst: [], incomingSop: [], outgoingSop: [] };
  }
  const astEdges = Array.isArray(graph.ast_edges) ? graph.ast_edges : [];
  const sopEdges = Array.isArray(graph.sop_edges) ? graph.sop_edges : [];

  if (!blockId || blockId === 'ALL') {
    return {
      incomingAst: [],
      outgoingAst: astEdges,
      incomingSop: [],
      outgoingSop: sopEdges,
    };
  }

  return {
    incomingAst: astEdges.filter((e) => e.target === blockId),
    outgoingAst: astEdges.filter((e) => e.source === blockId),
    incomingSop: sopEdges.filter((e) => e.target === blockId),
    outgoingSop: sopEdges.filter((e) => e.source === blockId),
  };
}

export interface OperationalAssetIssueCandidate {
  id: string;
  group: 'RUNTIME' | 'SERVICE' | 'DAEMON' | 'WORKER' | 'SKILL' | 'FLOW';
  status: string;
  issue: boolean;
}

/**
 * F21 Deduplication Rule:
 * SYS-03 Asset Control Band 5 Review ONLY surfaces asset-integrity issues
 * (Hash Drift on SKILL/RUNTIME assets & P0 Flow gaps).
 * Service Degraded & AI Session Degraded alerts live exclusively in SYS-04 Radar Center.
 */
export function partitionAssetIssues<T extends OperationalAssetIssueCandidate>(
  rows: T[]
): { assetIntegrityIssues: T[]; delegatedToRadarCount: number } {
  const assetIntegrityIssues: T[] = [];
  let delegatedToRadarCount = 0;

  for (const row of rows) {
    if (!row.issue) continue;
    if (row.group === 'SERVICE' || row.group === 'DAEMON' || row.group === 'WORKER') {
      delegatedToRadarCount += 1;
    } else {
      assetIntegrityIssues.push(row);
    }
  }

  return { assetIntegrityIssues, delegatedToRadarCount };
}

export interface UnifiedDbAsset {
  asset_id: string;
  name_vi: string;
  name_en: string;
  domain: string;
  category_l1: string;
  asset_type: string;
  state: string;
  criticality: string;
  storage_zone: string;
  placement_status: string;
  placement_guidance: string;
  evidence_hash: string;
  location_endpoint: string;
  owner_raci: string;
  updated_at: string;
}

export interface UnifiedMcpTool {
  tool_id: string;
  name: string;
  status: string;
  version: string;
  canonical_path: string;
}

export interface UnifiedSsotSkill {
  name: string;
  path: string;
  has_skill_md: boolean;
  in_db: boolean;
  db_status: string;
  db_mode: string;
}

export interface UnifiedDbSkill {
  skill_id: string;
  capability_id: string;
  mode: string;
  executor_path: string;
  status: string;
  updated_at: string;
  on_disk: boolean;
}

export interface UnifiedProcessFlow {
  process_id: string;
  display_name: string;
  block_id: string;
  cf_id: string;
  linked_skill_id: string;
  linked_tool_name: string;
  status: string;
  updated_at_utc: string;
}

export interface UnifiedRegistryCard {
  asset_id: string;
  slug: string;
  name: string;
  domain: string;
  valid: boolean;
  status: string;
  card_path: string;
  errors: string[];
}

export interface UnifiedProductItem {
  slug: string;
  path: string;
  top_entries: number;
  has_readme: boolean;
  has_asset_card: boolean;
  has_box_contract: boolean;
}

export interface UnifiedCoreBlockItem {
  block_id: string;
  slug: string;
  path: string;
  py_files: number;
  has_asset_card: boolean;
  has_box_contract: boolean;
}

export interface UnifiedAssetCatalogPayload {
  ok: boolean;
  schema: string;
  generated_at_utc: string;
  db_mode: string;
  summary: {
    db_assets_total: number;
    db_assets_hashed: number;
    placement_counts: Record<string, number>;
    type_counts: Record<string, number>;
    domain_counts: Record<string, number>;
    tools_total: number;
    tools_active: number;
    tools_pruned: number;
    skills_ssot_disk: number;
    skills_db_total: number;
    skills_db_active: number;
    skills_db_draft: number;
    skills_matched_both: number;
    skills_ssot_check: {
      ok?: boolean;
      ssot_relpath?: string;
      ssot_count?: number;
      alias_junction_count?: number;
    } | null;
    flows_total: number;
    flows_active: number;
    flows_pruned: number;
    registry_total: number;
    registry_valid: number;
    registry_invalid: number;
    products_total: number;
    core_blocks_total: number;
    core_py_files: number;
  };
  assets: UnifiedDbAsset[];
  tools: UnifiedMcpTool[];
  skills_ssot: UnifiedSsotSkill[];
  skills_db: UnifiedDbSkill[];
  flows: UnifiedProcessFlow[];
  registry_cards: UnifiedRegistryCard[];
  products: UnifiedProductItem[];
  core_blocks: UnifiedCoreBlockItem[];
}

export type AssetConsoleTab =
  | 'ASSETS_DB'
  | 'TOOLS'
  | 'SKILLS'
  | 'FLOWS'
  | 'REGISTRY'
  | 'PRODUCTS_BLOCKS';

export interface SelectedAssetDetail {
  kind: 'DB_ASSET' | 'TOOL' | 'SKILL_SSOT' | 'SKILL_DB' | 'FLOW' | 'REGISTRY' | 'PRODUCT' | 'BLOCK';
  id: string;
  title: string;
  subtitle: string;
  statusLabel: string;
  statusTone: 'forest' | 'rust' | 'slate';
  fields: Array<{ label: string; value: string; mono?: boolean }>;
}

/**
 * Branch 1 — RON-SHO System Language palette (Forest / Obsidian Green / Mint / Rust / Paper)
 * Strictly reserves Rust (#F87171) for warnings/misplacement and Forest/Mint for healthy/verified states.
 */
export const ASSET_TYPE_META: Record<string, { label: string; color: string }> = {
  METADATA: { label: 'Metadata', color: '#38BDF8' },
  SYSTEM: { label: 'Hệ thống', color: '#10B981' },
  CODE: { label: 'Mã nguồn', color: '#8B5CF6' },
  DOC: { label: 'Tài liệu', color: '#0EA5E9' },
  CFG: { label: 'Cấu hình', color: '#A78BFA' },
  BLOCK_REPO: { label: 'Khối lõi', color: '#38BDF8' },
  DATA: { label: 'Dữ liệu', color: '#14B8A6' },
  PROJECT: { label: 'Dự án', color: '#F97316' },
};

export const PLACEMENT_META: Record<
  string,
  { label: string; short: string; color: string; tone: 'forest' | 'rust' | 'slate' }
> = {
  CORRECTLY_PLACED: { label: 'Đúng vị trí chuẩn', short: 'Đúng chuẩn', color: '#10B981', tone: 'forest' },
  CANONICAL_PLACED: { label: 'Đúng vị trí gốc', short: 'Vị trí gốc', color: '#10B981', tone: 'forest' },
  SANDBOX_ISOLATED: { label: 'Cách ly Sandbox', short: 'Sandbox', color: '#64748B', tone: 'slate' },
  UNKNOWN: { label: 'Chưa đối soát vị trí', short: 'Chưa đối soát', color: '#94A3B8', tone: 'slate' },
  MISPLACED_RECOMMEND_MOVE: { label: 'Sai vị trí · Cần di dời', short: 'Cần di dời', color: '#F87171', tone: 'rust' },
};

export function placementLabel(raw: string): string {
  return PLACEMENT_META[raw]?.label ?? raw;
}

export function placementTone(raw: string): 'forest' | 'rust' | 'slate' {
  return PLACEMENT_META[raw]?.tone ?? 'slate';
}

export function assetTypeLabel(raw: string): string {
  return ASSET_TYPE_META[raw]?.label ?? raw;
}

export function shortHash(h: string): string {
  const s = String(h || '').trim();
  if (!s || s.toUpperCase() === 'UNKNOWN') return '—';
  return s.length > 14 ? `${s.slice(0, 12)}…` : s;
}

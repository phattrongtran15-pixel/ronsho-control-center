export type CoreGroup = 'CORE' | 'SUPERVISOR' | 'FUNCTIONAL' | 'INDEPENDENT';

export interface Gen2ModuleSpec {
  id: string;
  group: CoreGroup;
  path: string;
  shortName: string;
  responsibility: string;
}

export const GEN2_MODULES: Record<string, Gen2ModuleSpec> = {
  B01: {
    id: 'B01',
    group: 'CORE',
    path: 'core/b01_bootstrap_soul',
    shortName: 'Bootstrap & Soul',
    responsibility: 'Khởi chạy, Căn cước phiên, Bản sắc & Phả hệ Đời 1→N',
  },
  B03: {
    id: 'B03',
    group: 'CORE',
    path: 'core/b03_lifecycle_firewall',
    shortName: 'Lifecycle Firewall',
    responsibility: 'Tường lửa vòng đời, 5 trạm Hook, Khóa FCFS & Tấm khiên Quota',
  },
  B04: {
    id: 'B04',
    group: 'CORE',
    path: 'core/b04_core_loop_cache',
    shortName: 'Core Loop & Memory',
    responsibility: 'Core Loop Cache & Ký ức sống 5 tầng (Compiled Living Memory)',
  },
  B06: {
    id: 'B06',
    group: 'SUPERVISOR',
    path: 'core/b06_delegation_worktree',
    shortName: 'Delegation & Worktree',
    responsibility: 'Single-Owner A2A, Điều phối hiện trường, Worktree & Lease',
  },
  B10: {
    id: 'B10',
    group: 'SUPERVISOR',
    path: 'core/b10_e2e_supervisor',
    shortName: 'E2E Supervisor',
    responsibility: 'Tổng quản dây chuyền E2E 7 trạm, Cổng GP-07 & Phòng cấp cứu DLQ',
  },
  B02: {
    id: 'B02',
    group: 'FUNCTIONAL',
    path: 'core/b02_passive_gateway',
    shortName: 'Passive Gateway',
    responsibility: 'Cửa khẩu đa kênh & Đọc trạng thái không xâm lấn',
  },
  B05: {
    id: 'B05',
    group: 'FUNCTIONAL',
    path: 'core/b05_cf41_lazy_codemode',
    shortName: 'Skills & MCP Factory',
    responsibility: 'CF41 Lazy CodeMode, Xưởng Skill/Tool/MCP & 0-AI Runner',
  },
  B08: {
    id: 'B08',
    group: 'FUNCTIONAL',
    path: 'core/b08_immune_evolution',
    shortName: 'Immune & Evolution',
    responsibility: 'Hệ miễn dịch, Trọng tài GP-07, Bài học GDPL & Tự tiến hóa',
  },
  B09: {
    id: 'B09',
    group: 'FUNCTIONAL',
    path: 'core/b09_asset_territory_hygiene',
    shortName: 'Asset Territory',
    responsibility: 'Địa chính tài sản, Quy hoạch lãnh thổ & Cách ly vệ sinh 7 ngày',
  },
  B07: {
    id: 'B07',
    group: 'INDEPENDENT',
    path: 'core/b07_db_backplane',
    shortName: 'Single Vault DB',
    responsibility: 'AIOS.db Single Vault, 10 Cầu dao ngắt mạch & Trục Data Broker',
  },
};

export const CORE_BLOCK_ORDER = ['B01', 'B03', 'B04', 'B06', 'B10', 'B02', 'B05', 'B08', 'B09', 'B07'] as const;

/**
 * Branch 1 — RON-SHO System Language palette (Forest / Sage / Mint / Slate / Rust)
 */
export const GROUP_COLOR: Record<CoreGroup, string> = {
  CORE: '#10B981',
  SUPERVISOR: '#8B5CF6',
  FUNCTIONAL: '#38BDF8',
  INDEPENDENT: '#F87171',
};

export const GROUP_LABEL: Record<CoreGroup, string> = {
  CORE: '3 CORE',
  SUPERVISOR: '2 SUPERVISOR',
  FUNCTIONAL: '4 FUNCTIONAL',
  INDEPENDENT: '+1 INDEPENDENT',
};

export const GEN2_CONTRACT_BASELINES = [
  { code: 'CB-01', scope: 'governance/', rule: 'Luật, Hợp đồng & Danh mục cấu hình (Cấm mã .py thực thi)' },
  { code: 'CB-02', scope: 'docs/', rule: 'Xuất bản 1 chiều từ governance/ (Sổ tay, Đồ thị & Kiến trúc)' },
  { code: 'CB-03', scope: 'core/', rule: '10 Core Modules (3-2-4+1) & 36 cơ chế MCH; cấm mở sqlite3 ngoài B07' },
  { code: 'CB-04', scope: 'runtime/', rule: 'Automation, Lifecycle Hooks & Bridge :8001 (A2A Adapter)' },
  { code: 'CB-05', scope: 'capabilities/', rule: 'Tool, Skill SSOT, MCP & 0-AI Runner' },
  { code: 'CB-06', scope: 'b04_memory/compiled/', rule: 'Compiled Living Memory (Đóng băng memory/ ở thư mục gốc)' },
  { code: 'CB-07', scope: 'tests/', rule: 'Temp DB cô lập, Anti-Mock & chuẩn GP-04' },
  { code: 'CB-08', scope: 'products/', rule: 'Sản phẩm độc lập gọi lõi qua runtime/Bridge (0 truy cập DB trực tiếp)' },
  { code: 'CB-09', scope: '.agents/ + ai_homes/', rule: 'Đồng bộ luật & cấu hình cho đa nền tảng AI (Junction SSOT)' },
  { code: 'CB-10', scope: '%LOCALAPPDATA%/RON_AIOS_VAULT', rule: 'Single Vault duy nhất: current_truth/AIOS.db, archive, quarantine' },
  { code: 'CB-11', scope: 'sandbox/ + worktrees/ + runtime/tmp/', rule: 'Vùng thử nghiệm, flow tạm và nhánh worktree cô lập' },
  { code: 'POL-TOPOLOGY-01', scope: '7+1 & Single Vault', rule: 'Chủ quyền RON_HUMAN_SOVEREIGN (T4) · Single-Owner A2A tại B06' },
  {
    code: 'POL-MCP-FLEET-01',
    scope: 'B01 / B02 / B06 · Bridge :8001',
    rule: 'Cầu nối MCP Đa phiên: Khóa riêng RLock (25–30 đọc / 4–6 ghi), soi trùng 4 chiều, khiên Reload 409 & khóa Git tuần tự',
  },
] as const;

export const GEN2_SSOT_FILES = [
  'governance/SYSTEM_LAW.yaml',
  'governance/CONTRACT_BASELINE.yaml',
  'governance/CORE_BLOCKS_REGISTRY.yaml',
  'governance/ROOT_TREE_CONTRACT.yaml',
  'docs/MCP_MULTI_SESSION_BRIDGE_RUNBOOK.md',
] as const;

import type { ModuleId } from '../types/controlCenter';
import type { WorkspaceDomainId } from './backendArchitectureSpec';

export type { WorkspaceDomainId };

export type ModuleClusterId =
  | 'TOP_WORK'
  | 'TOP_MISSION'
  | 'TOP_ASSET'
  | 'TOP_ARCH'
  | 'AI_CHAT'
  | 'PRJ_CORE'
  | 'PUB';

export interface WorkspaceDomainMeta {
  id: WorkspaceDomainId;
  shortCode: string;
  labelVi: string;
  labelEn: string;
  taglineVi: string;
  taglineEn: string;
  defaultModuleId: ModuleId;
}

export interface ModuleClusterMeta {
  id: ModuleClusterId;
  domainId: WorkspaceDomainId;
  groupKey: string;
  labelVi: string;
  labelEn: string;
  taglineVi: string;
  taglineEn: string;
}

export interface ModuleTaxonomyEntry {
  id: ModuleId;
  code: string;
  domainId: string;
  workspaceDomain: WorkspaceDomainId;
  reportCode: string;
  clusterId: ModuleClusterId;
  groupKey: string;
  group: string;
  label: string;
  shortLabel: string;
  description: string;
}

/**
 * RONSHO-CENTER CONTROL — Standardized 3-Domain Control Panel Architecture:
 * 1. System (REPORTS · SYS): 4 Top Models (Work Control, Mission Control, Asset Control, Kiến trúc Control)
 *    Each module = 1 single page (Top: 3s Visual Radar -> Middle: Review & Decision -> Bottom: Detail)
 * 2. AI (AI_WORKSPACE · AI): Streamlined 1 single AI Chat workspace (Kilo-style minimal layout)
 * 3. Project (PROJECTS · PRJ): Live Project Space (preserved untouched)
 */
export const WORKSPACE_DOMAINS: readonly WorkspaceDomainMeta[] = [
  {
    id: 'REPORTS',
    shortCode: 'SYS',
    labelVi: 'System',
    labelEn: 'System',
    taglineVi: 'Work Control · Mission Control · Asset Control · Kiến trúc Control',
    taglineEn: 'Work Control · Mission Control · Asset Control · Architecture Control',
    defaultModuleId: 'M03_WORK',
  },
  {
    id: 'AI_WORKSPACE',
    shortCode: 'AI',
    labelVi: 'AI',
    labelEn: 'AI',
    taglineVi: 'AI Chat tinh gọn (1 khung chat duy nhất)',
    taglineEn: 'Streamlined AI Chat workspace',
    defaultModuleId: 'M17_AI_STEWARD',
  },
  {
    id: 'PROJECTS',
    shortCode: 'PRJ',
    labelVi: 'Project',
    labelEn: 'Project',
    taglineVi: 'Các dự án vận hành · Tri thức & Xuất bản',
    taglineEn: 'Live Projects · Knowledge & Publishing',
    defaultModuleId: 'M15_PROJECT_HUB',
  },
] as const;

export const MODULE_CLUSTERS: readonly ModuleClusterMeta[] = [
  // DOMAIN 1 · SYSTEM (4 Top Models)
  {
    id: 'TOP_WORK',
    domainId: 'REPORTS',
    groupKey: 'group.top_work',
    labelVi: 'Work Control',
    labelEn: 'Work Control',
    taglineVi: 'Quản trị Work · Phán quyết & Rủi ro P0',
    taglineEn: 'Work Management · Risk & Decisions',
  },
  {
    id: 'TOP_MISSION',
    domainId: 'REPORTS',
    groupKey: 'group.top_mission',
    labelVi: 'Mission Control',
    labelEn: 'Mission Control',
    taglineVi: 'Tổng quan Điều hành · Hạ tầng Runtime · Sức khỏe AIOS',
    taglineEn: 'Executive · Runtime Ops · AIOS Self-Health',
  },
  {
    id: 'TOP_ASSET',
    domainId: 'REPORTS',
    groupKey: 'group.top_asset',
    labelVi: 'Asset Control',
    labelEn: 'Asset Control',
    taglineVi: 'Kho Tài sản & Năng lực · Đội AI & Phiên hoạt động',
    taglineEn: 'Asset Registry · AI Fleet & Active Sessions',
  },
  {
    id: 'TOP_ARCH',
    domainId: 'REPORTS',
    groupKey: 'group.top_arch',
    labelVi: 'Kiến trúc Control',
    labelEn: 'Architecture Control',
    taglineVi: 'Kiến trúc 5-Trụ & 10 Core Blocks · Giao thức A2A',
    taglineEn: '5-Pillar & 10 Core Blocks · A2A Protocol',
  },

  // DOMAIN 2 · AI (1 Top Model: AI Chat)
  {
    id: 'AI_CHAT',
    domainId: 'AI_WORKSPACE',
    groupKey: 'group.ai_chat',
    labelVi: 'AI Chat',
    labelEn: 'AI Chat',
    taglineVi: 'Khung Chat AI tinh gọn kiểu Kilo',
    taglineEn: 'Streamlined Kilo-style AI Chat',
  },

  // DOMAIN 3 · PROJECT (Untouched)
  {
    id: 'PRJ_CORE',
    domainId: 'PROJECTS',
    groupKey: 'group.prj',
    labelVi: 'Không gian Dự án Sống',
    labelEn: 'Live Project Space',
    taglineVi: 'Khởi tạo, nạp JSON & điều phối dự án sống qua A2A',
    taglineEn: 'Create, import JSON & run live projects via A2A',
  },
  {
    id: 'PUB',
    domainId: 'PROJECTS',
    groupKey: 'group.pub',
    labelVi: 'Tri thức & Xuất bản Dự án',
    labelEn: 'Knowledge & Project Publishing',
    taglineVi: '24 Quy trình OW/SOP & Studio Xuất bản HTML / CSV / JSON / PDF',
    taglineEn: '24 OWs/SOPs & Domain-Scoped Studio · HTML / CSV / JSON / PDF',
  },
] as const;

export const CANONICAL_MODULE_TAXONOMY: readonly ModuleTaxonomyEntry[] = [
  // ── SYSTEM · TOP MODEL 1: WORK CONTROL ──
  {
    id: 'M03_WORK',
    code: 'W1',
    domainId: 'SYS-W1',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-W1',
    clusterId: 'TOP_WORK',
    groupKey: 'group.top_work',
    group: 'Work Control',
    label: 'Tổng quan Work',
    shortLabel: 'Tổng quan Work',
    description: 'Bức tranh 3 giây trạng thái Work, hàng đợi tắc nghẽn cần xử lý và danh sách chi tiết.',
  },
  {
    id: 'M02_DECISIONS',
    code: 'W2',
    domainId: 'SYS-W2',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-W2',
    clusterId: 'TOP_WORK',
    groupKey: 'group.top_work',
    group: 'Work Control',
    label: 'Phán quyết & Rủi ro',
    shortLabel: 'Phán quyết & Rủi ro',
    description: 'Radar rủi ro P0/P1, hàng đợi cần anh Ron duyệt/từ chối và nhật ký kiểm định.',
  },

  // ── SYSTEM · TOP MODEL 2: MISSION CONTROL ──
  {
    id: 'M01_EXECUTIVE',
    code: 'M1',
    domainId: 'SYS-M1',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-M1',
    clusterId: 'TOP_MISSION',
    groupKey: 'group.top_mission',
    group: 'Mission Control',
    label: 'Tổng quan Điều hành',
    shortLabel: 'Tổng quan Điều hành',
    description: 'Toàn cảnh sức khỏe hệ thống trong 3 giây, điểm nóng cần quyết định và phiên bàn giao.',
  },
  {
    id: 'M06_RUNTIME_OPS',
    code: 'M2',
    domainId: 'SYS-M2',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-M2',
    clusterId: 'TOP_MISSION',
    groupKey: 'group.top_mission',
    group: 'Mission Control',
    label: 'Hạ tầng & Runtime Ops',
    shortLabel: 'Hạ tầng & Runtime',
    description: 'Giám sát cổng dịch vụ, sự cố hạ tầng cần xử lý và bảng nhật ký vận hành.',
  },
  {
    id: 'M16_SELF_HEALTH',
    code: 'M3',
    domainId: 'SYS-M3',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-M3',
    clusterId: 'TOP_MISSION',
    groupKey: 'group.top_mission',
    group: 'Mission Control',
    label: 'Sức khỏe & Hợp đồng AIOS',
    shortLabel: 'Sức khỏe AIOS',
    description: 'Kiểm định tự động 5-Trụ, phát hiện nút lỗi/chậm SLA và đối soát Adapter AIOS.db.',
  },

  // ── SYSTEM · TOP MODEL 3: ASSET CONTROL ──
  {
    id: 'M09_ASSETS',
    code: 'A1',
    domainId: 'SYS-A1',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-A1',
    clusterId: 'TOP_ASSET',
    groupKey: 'group.top_asset',
    group: 'Asset Control',
    label: 'Kho Tài sản & Năng lực',
    shortLabel: 'Kho Tài sản',
    description: 'Kiểm kê tài sản hệ thống (Blocks, Assets, Services, Workflows), phát hiện sai lệch SHA-256.',
  },
  {
    id: 'M04_AI_FLEET',
    code: 'A2',
    domainId: 'SYS-A2',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-A2',
    clusterId: 'TOP_ASSET',
    groupKey: 'group.top_asset',
    group: 'Asset Control',
    label: 'Đội AI & Phiên hoạt động',
    shortLabel: 'Đội AI & Phiên',
    description: 'Đèn trạng thái 4 hãng, phiên AI đang chạy, xung đột khóa file FCFS và nhật ký phiên.',
  },

  // ── SYSTEM · TOP MODEL 4: KIẾN TRÚC CONTROL ──
  {
    id: 'M08_ARCHITECTURE',
    code: 'K1',
    domainId: 'SYS-K1',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-K1',
    clusterId: 'TOP_ARCH',
    groupKey: 'group.top_arch',
    group: 'Kiến trúc Control',
    label: 'Kiến trúc 5-Trụ & 10 Core Blocks',
    shortLabel: '5-Trụ & Core Blocks',
    description: 'Sơ đồ 10 Core Blocks & 5-Trụ Backend, cảnh báo lệch cấu trúc và bảng hợp đồng khối.',
  },
  {
    id: 'M12_A2A_INSPECTOR',
    code: 'K2',
    domainId: 'SYS-K2',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-K2',
    clusterId: 'TOP_ARCH',
    groupKey: 'group.top_arch',
    group: 'Kiến trúc Control',
    label: 'Giao thức & Luồng A2A',
    shortLabel: 'Giao thức A2A',
    description: 'Trạng thái luồng A2A/DLQ, tác vụ lỗi cần can thiệp và bảng Agent Cards / Wire Log.',
  },

  // ── AI · TOP MODEL 1: AI CHAT ──
  {
    id: 'M17_AI_STEWARD',
    code: 'AI',
    domainId: 'AI-01',
    workspaceDomain: 'AI_WORKSPACE',
    reportCode: 'AI-01',
    clusterId: 'AI_CHAT',
    groupKey: 'group.ai_chat',
    group: 'AI Chat',
    label: 'AI Chat',
    shortLabel: 'AI Chat',
    description: 'Khung Chat AI tinh gọn theo phong cách Kilo, kết nối đầy đủ Provider & Model hệ thống.',
  },

  // ── PROJECT (UNTOUCHED) ──
  {
    id: 'M15_PROJECT_HUB',
    code: 'P1',
    domainId: 'PRJ-01',
    workspaceDomain: 'PROJECTS',
    reportCode: 'PRJ-01',
    clusterId: 'PRJ_CORE',
    groupKey: 'group.prj',
    group: 'Không gian Dự án Sống',
    label: 'Không gian Dự án Sống',
    shortLabel: 'Dự án Sống',
    description: 'Khu vực trống sẵn sàng tiếp nhận, nạp JSON và vận hành các dự án sống qua A2A.',
  },
  {
    id: 'M10_KNOWLEDGE',
    code: 'P2',
    domainId: 'PRJ-02',
    workspaceDomain: 'PROJECTS',
    reportCode: 'PRJ-02',
    clusterId: 'PUB',
    groupKey: 'group.pub',
    group: 'Tri thức & Xuất bản Dự án',
    label: 'Quy trình & Tri thức',
    shortLabel: 'Quy trình & SOP',
    description: '24 quy trình vận hành OW có thể chạy kiểm thử SOP và tạo mẫu dự án.',
  },
  {
    id: 'M11_REPORTS',
    code: 'P3',
    domainId: 'PRJ-03',
    workspaceDomain: 'PROJECTS',
    reportCode: 'PRJ-03',
    clusterId: 'PUB',
    groupKey: 'group.pub',
    group: 'Tri thức & Xuất bản Dự án',
    label: 'Xuất bản Báo cáo',
    shortLabel: 'Xuất bản Báo cáo',
    description: 'Studio xuất báo cáo theo miền (Toàn hệ thống / SYS / AI / PRJ) dạng HTML, CSV, JSON, PDF.',
  },
] as const;

export function getWorkspaceDomainMeta(domainId: WorkspaceDomainId): WorkspaceDomainMeta {
  return WORKSPACE_DOMAINS.find((d) => d.id === domainId) ?? WORKSPACE_DOMAINS[0];
}

export function getClustersByDomain(domainId: WorkspaceDomainId): ModuleClusterMeta[] {
  return MODULE_CLUSTERS.filter((c) => c.domainId === domainId);
}

export function getModulesByDomain(domainId: WorkspaceDomainId): ModuleTaxonomyEntry[] {
  return CANONICAL_MODULE_TAXONOMY.filter((m) => m.workspaceDomain === domainId);
}

export function getModuleWorkspaceDomain(moduleId: ModuleId): WorkspaceDomainId {
  if (moduleId === 'M18_AI_NOTES') return 'AI_WORKSPACE';
  if (
    moduleId === 'M05_SAFETY_LOCKS' ||
    moduleId === 'M07_VERIFICATION' ||
    moduleId === 'M13_A2A_FLEET_COMMAND' ||
    moduleId === 'M14_AGENT_LIVE_TRACE'
  ) {
    return 'REPORTS';
  }
  return (
    CANONICAL_MODULE_TAXONOMY.find((m) => m.id === moduleId)?.workspaceDomain ?? 'REPORTS'
  );
}

export function getClusterMeta(clusterId: ModuleClusterId): ModuleClusterMeta {
  return MODULE_CLUSTERS.find((c) => c.id === clusterId) ?? MODULE_CLUSTERS[0];
}

export function getModulesByCluster(clusterId: ModuleClusterId): ModuleTaxonomyEntry[] {
  return CANONICAL_MODULE_TAXONOMY.filter((m) => m.clusterId === clusterId);
}

export function getCanonicalModuleIndex(moduleId: ModuleId): number {
  const normalizedId =
    moduleId === 'M13_A2A_FLEET_COMMAND' || moduleId === 'M14_AGENT_LIVE_TRACE'
      ? 'M04_AI_FLEET'
      : moduleId === 'M07_VERIFICATION'
        ? 'M02_DECISIONS'
        : moduleId === 'M05_SAFETY_LOCKS'
          ? 'M06_RUNTIME_OPS'
          : moduleId === 'M18_AI_NOTES'
            ? 'M17_AI_STEWARD'
            : moduleId;
  const idx = CANONICAL_MODULE_TAXONOMY.findIndex((m) => m.id === normalizedId);
  return idx === -1 ? 0 : idx;
}

import type { ModuleId } from '../types/controlCenter';
import type { WorkspaceDomainId } from './backendArchitectureSpec';

export type { WorkspaceDomainId };

export type ModuleClusterId =
  | 'SYS_CORE'
  | 'SYS_CMD5'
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
 * RONSHO-CENTER CONTROL — Standardized 3-Domain Control Panel Architecture (v3.0):
 * 1. System (REPORTS · SYS): 5 Single-Page Top Models:
 *    - Overview (M01_EXECUTIVE)
 *    - Work Control (M03_WORK)
 *    - Asset Control (M09_ASSETS)
 *    - Radar Center (M16_SELF_HEALTH)
 *    - Master Architecture (M08_ARCHITECTURE)
 * 2. AI (AI_WORKSPACE · AI): AI Chat (managed separately — untouched)
 * 3. Project (PROJECTS · PRJ): Live Projects (managed separately — untouched)
 */
export const WORKSPACE_DOMAINS: readonly WorkspaceDomainMeta[] = [
  {
    id: 'REPORTS',
    shortCode: 'SYS',
    labelVi: 'System',
    labelEn: 'System',
    taglineVi: 'Overview · Work Control · Asset Control · Radar Center · Live Trace · Master Architecture',
    taglineEn: 'Overview · Work Control · Asset Control · Radar Center · Live Trace · Master Architecture',
    defaultModuleId: 'M01_EXECUTIVE',
  },
  {
    id: 'AI_WORKSPACE',
    shortCode: 'AI',
    labelVi: 'AI',
    labelEn: 'AI',
    taglineVi: 'AI Chat (1 khung chat duy nhất)',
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
  // DOMAIN 1 · SYSTEM (6 Single-Page Unified Control Models · Zero Overlap)
  {
    id: 'SYS_CORE',
    domainId: 'REPORTS',
    groupKey: 'group.sys_core',
    labelVi: 'Control System',
    labelEn: 'Control System',
    taglineVi: '6 trang điều hành hợp nhất (0 trùng lặp · chuẩn 15 khung)',
    taglineEn: '6 unified zero-overlap control modules',
  },

  // DOMAIN 2 · AI (Untouched)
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
  // ── SYSTEM · 7 SINGLE-PAGE CONTROL MODULES ──
  {
    id: 'M01_EXECUTIVE',
    code: 'S1',
    domainId: 'SYS-01',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-01',
    clusterId: 'SYS_CORE',
    groupKey: 'group.sys_core',
    group: 'Control System',
    label: 'Tổng quan Điều hành',
    shortLabel: 'Tổng quan Điều hành',
    description: 'Toàn cảnh 4 trụ cột vận hành, vòng đời 7 chặng công việc tiếng Việt và nhịp đập lưới 4×2 đủ 8 phân khu điều hành.',
  },
  {
    id: 'M03_WORK',
    code: 'S2',
    domainId: 'SYS-02',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-02',
    clusterId: 'SYS_CORE',
    groupKey: 'group.sys_core',
    group: 'Control System',
    label: 'Tổng quan Công việc',
    shortLabel: 'Tổng quan Công việc',
    description: 'Biểu đồ phân tích vòng đời công việc, hàng đợi phê duyệt ưu tiên và sổ kiểm định độc lập GP-07.',
  },
  {
    id: 'CMD_WORK',
    code: 'S3',
    domainId: 'SYS-03',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-03',
    clusterId: 'SYS_CORE',
    groupKey: 'group.sys_core',
    group: 'Control System',
    label: 'Điều độ Công việc',
    shortLabel: 'Điều độ Công việc',
    description: 'Bảng điều độ 8 trạm và 8 góc nhìn đa chiều: Kanban, Tiến độ, Gantt, Sự cố, Checklist, Mốc, RACI và KPI.',
  },
  {
    id: 'M09_ASSETS',
    code: 'S4',
    domainId: 'SYS-04',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-04',
    clusterId: 'SYS_CORE',
    groupKey: 'group.sys_core',
    group: 'Control System',
    label: 'Quản trị Tài sản',
    shortLabel: 'Quản trị Tài sản',
    description: 'Sổ tài sản thống nhất chuẩn B09: 2,115 tài sản AIOS.db, 55 công cụ MCP, 80 kỹ năng SSOT, 35 quy trình, 20 thẻ Registry, Sản phẩm và Khối lõi.',
  },
  {
    id: 'M16_SELF_HEALTH',
    code: 'S5',
    domainId: 'SYS-05',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-05',
    clusterId: 'SYS_CORE',
    groupKey: 'group.sys_core',
    group: 'Control System',
    label: 'Giám sát Hệ thống',
    shortLabel: 'Giám sát Hệ thống',
    description: 'Giám sát sức khỏe 5 trụ, Bơm xung Mạch sống 3 chế độ, phiên AI, khóa file FCFS, hạ tầng 4-Hop, OEE 24h và A2A DLQ.',
  },
  {
    id: 'M14_AGENT_LIVE_TRACE',
    code: 'S6',
    domainId: 'SYS-06',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-06',
    clusterId: 'SYS_CORE',
    groupKey: 'group.sys_core',
    group: 'Control System',
    label: 'Nhật ký Thực thi',
    shortLabel: 'Nhật ký Thực thi',
    description: 'Theo dõi luồng thực thi thời gian thực SSE của toàn bộ tác nhân AI theo 3 phân khu và xuất CSV.',
  },
  {
    id: 'M08_ARCHITECTURE',
    code: 'S7',
    domainId: 'SYS-07',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-07',
    clusterId: 'SYS_CORE',
    groupKey: 'group.sys_core',
    group: 'Control System',
    label: 'Kiến trúc Hệ thống',
    shortLabel: 'Kiến trúc Hệ thống',
    description: 'Bản đồ Hệ Điều Hành AI 4 Tầng + 2 Ray Dọc, Mạch Source Code (AST · API · DB · Blast Radius), Xuất C4/Archify, 13 hợp đồng và Cầu nối MCP.',
  },
  {
    id: 'M20_AUTOMATION_CONTROL',
    code: 'S8',
    domainId: 'SYS-08',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-08',
    clusterId: 'SYS_CORE',
    groupKey: 'group.sys_core',
    group: 'Control System',
    label: 'Điều khiển Automation',
    shortLabel: 'Điều khiển Automation',
    description: 'Giám sát 5 lớp kích hoạt tự động: Hook 5 trạm, Lịch Windows, Dịch vụ thường trực, A2A GP-07 và 14 tuyến định tuyến sống.',
  },
  {
    id: 'M21_SYSTEM_ARSENAL',
    code: 'S9',
    domainId: 'SC-03B',
    workspaceDomain: 'REPORTS',
    reportCode: 'SC-03B',
    clusterId: 'SYS_CORE',
    groupKey: 'group.sys_core',
    group: 'Control System',
    label: 'System Arsenal',
    shortLabel: 'System Arsenal',
    description: 'Kho vũ khí công cụ AI (Tier-1/Core/Lazy MCP), 80 kỹ năng SSOT, Vault SQLite và trạng thái nguồn trung thực (LIVE / STALE / QUERY_ERROR).',
  },

  // ── AI · UNTOUCHED ──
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

  // ── PROJECT · UNTOUCHED ──
  {
    id: 'M19_CHAT_TRUTH',
    code: 'P4',
    domainId: 'PRJ-04',
    workspaceDomain: 'PROJECTS',
    reportCode: 'PRJ-04',
    clusterId: 'PRJ_CORE',
    groupKey: 'group.prj',
    group: 'Không gian Dự án Sống',
    label: 'Chat-to-Truth & Domino',
    shortLabel: 'Chat-to-Truth',
    description: 'Khai khoáng Tri thức Ngữ nghĩa từ kho chat: Diễn giải LLM, Bàn cờ Domino, Kho Ý tưởng sạch và Sổ Phát ngôn / Mâu thuẫn.',
  },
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
    description: 'Kho quy trình hoạt động thực tế (ẩn stub cũ), 288 Hiến chương & SOP và hồ sơ bàn giao Gen-2.',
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
  if (moduleId === 'M18_AI_NOTES' || moduleId === 'M17_AI_STEWARD') return 'AI_WORKSPACE';
  if (moduleId === 'M15_PROJECT_HUB' || moduleId === 'M19_CHAT_TRUTH' || moduleId === 'M10_KNOWLEDGE' || moduleId === 'M11_REPORTS') {
    return 'PROJECTS';
  }
  return 'REPORTS';
}

export function getClusterMeta(clusterId: ModuleClusterId): ModuleClusterMeta {
  return MODULE_CLUSTERS.find((c) => c.id === clusterId) ?? MODULE_CLUSTERS[0];
}

export function getModulesByCluster(clusterId: ModuleClusterId): ModuleTaxonomyEntry[] {
  return CANONICAL_MODULE_TAXONOMY.filter((m) => m.clusterId === clusterId);
}

export function getCanonicalModuleIndex(moduleId: ModuleId): number {
  const normalizedId: ModuleId =
    moduleId === 'M02_DECISIONS' || moduleId === 'M07_VERIFICATION'
      ? 'M03_WORK'
      : moduleId === 'M04_AI_FLEET' ||
          moduleId === 'M05_SAFETY_LOCKS' ||
          moduleId === 'M06_RUNTIME_OPS' ||
          moduleId === 'M12_A2A_INSPECTOR' ||
          moduleId === 'M13_A2A_FLEET_COMMAND'
        ? 'M16_SELF_HEALTH'
        : moduleId === 'M18_AI_NOTES'
          ? 'M17_AI_STEWARD'
          : moduleId;
  const idx = CANONICAL_MODULE_TAXONOMY.findIndex((m) => m.id === normalizedId);
  return idx === -1 ? 0 : idx;
}

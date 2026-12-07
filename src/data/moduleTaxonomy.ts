import type { ModuleId } from '../types/controlCenter';
import type { WorkspaceDomainId } from './backendArchitectureSpec';

export type { WorkspaceDomainId };

export type ModuleClusterId = 'CMD' | 'OBS' | 'PUB' | 'AI_PLATFORM' | 'AI_CORE' | 'PRJ_CORE';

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
 * RONSHO-CENTER CONTROL — Scalable 3-Domain Enterprise Architecture:
 * 1. REPORTS (System Control · SYS): Executive Overview, Risk & A2A Auto-Verify, System Work Control (170 Works),
 *    Infra & Security, 5-Pillar Architecture, 24 OWs & SOPs, Report Publishing
 * 2. AI_WORKSPACE (AI Workspace · AI): Unified Glass-Box Orchestration Pipeline — AI Fleet & Lead Command,
 *    A2A Protocol Inspector, Agent Live Trace SSE
 * 3. PROJECTS (Không gian Dự án · PRJ): Clean empty-by-default Live Project Hub ready for incoming user projects
 */
export const WORKSPACE_DOMAINS: readonly WorkspaceDomainMeta[] = [
  {
    id: 'REPORTS',
    shortCode: 'SYS',
    labelVi: 'System Control',
    labelEn: 'System Control',
    taglineVi: 'Điều hành · Rủi ro · Quản trị Work · Hạ tầng · Sức khỏe',
    taglineEn: 'Executive · Risk · Work Control · Infra · Self-Health',
    defaultModuleId: 'M01_EXECUTIVE',
  },
  {
    id: 'AI_WORKSPACE',
    shortCode: 'AI',
    labelVi: 'AI Workspace',
    labelEn: 'AI Workspace',
    taglineVi: 'Khung Chat AI · Note & Canvas · Agent to Agent',
    taglineEn: 'AI Steward Chat · Note & Canvas · Agent to Agent',
    defaultModuleId: 'M17_AI_STEWARD',
  },
  {
    id: 'PROJECTS',
    shortCode: 'PRJ',
    labelVi: 'Không gian Dự án',
    labelEn: 'Live Projects',
    taglineVi: 'Dự án Sống · Tri thức & SOP · Xuất bản Báo cáo',
    taglineEn: 'Live Projects · Knowledge & SOPs · Report Publishing',
    defaultModuleId: 'M15_PROJECT_HUB',
  },
] as const;

export const MODULE_CLUSTERS: readonly ModuleClusterMeta[] = [
  {
    id: 'CMD',
    domainId: 'REPORTS',
    groupKey: 'group.cmd',
    labelVi: 'Điều hành & Quản trị Work',
    labelEn: 'Executive & Work Control',
    taglineVi: 'Tổng quan · Auto-Verify & Rủi ro · 170 Work hệ thống',
    taglineEn: 'Executive · Risk & Auto-Verify · 170 System Works',
  },
  {
    id: 'OBS',
    domainId: 'REPORTS',
    groupKey: 'group.obs',
    labelVi: 'Hạ tầng, Kiến trúc & Sức khỏe',
    labelEn: 'Infra, Arch & Health',
    taglineVi: 'Hạ tầng B03 · Backend 5-Trụ · Tự kiểm định AIOS',
    taglineEn: 'B03 Infra · 5-Pillar Backend · AIOS Self-Health',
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
  {
    id: 'AI_PLATFORM',
    domainId: 'AI_WORKSPACE',
    groupKey: 'group.ai_platform',
    labelVi: 'AI Platform & Note',
    labelEn: 'AI Platform & Notes',
    taglineVi: 'Người giữ nhà AI (Chat + CLI + Memory) & Note AI / Canvas',
    taglineEn: 'Resident Steward AI (Chat + CLI + Memory) & Note AI / Canvas',
  },
  {
    id: 'AI_CORE',
    domainId: 'AI_WORKSPACE',
    groupKey: 'group.ai',
    labelVi: 'Agent to Agent',
    labelEn: 'Agent to Agent',
    taglineVi: 'Tác nhân & Điều phối · Kiểm định A2A · Truy vết Live SSE',
    taglineEn: 'Agents & Orchestration · A2A Inspector · Live SSE Trace',
  },
  {
    id: 'PRJ_CORE',
    domainId: 'PROJECTS',
    groupKey: 'group.prj',
    labelVi: 'Không gian Dự án Sống',
    labelEn: 'Live Project Space',
    taglineVi: 'Khởi tạo, nạp JSON & điều phối dự án sống qua A2A',
    taglineEn: 'Create, import JSON & run live projects via A2A',
  },
] as const;

export const CANONICAL_MODULE_TAXONOMY: readonly ModuleTaxonomyEntry[] = [
  // DOMAIN 1 · REPORTS (System Control · SYS)
  {
    id: 'M01_EXECUTIVE',
    code: '01',
    domainId: 'SYS-01',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-01',
    clusterId: 'CMD',
    groupKey: 'group.cmd',
    group: 'Điều hành & Quản trị Work',
    label: 'Tổng quan Điều hành',
    shortLabel: 'Tổng quan',
    description: 'Toàn cảnh lãnh đạo 3 miền: KPI lõi, sức khỏe kiểm soát và bước tiếp theo.',
  },
  {
    id: 'M02_DECISIONS',
    code: '02',
    domainId: 'SYS-02',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-02',
    clusterId: 'CMD',
    groupKey: 'group.cmd',
    group: 'Điều hành & Quản trị Work',
    label: 'Rủi ro & Auto-Verify A2A',
    shortLabel: 'Rủi ro & Phán quyết',
    description: 'Tự động đẩy kiểm định qua A2A; chỉ highlight rủi ro & xung đột P0 lên Ron.',
  },
  {
    id: 'M03_WORK',
    code: '03',
    domainId: 'SYS-03',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-03',
    clusterId: 'CMD',
    groupKey: 'group.cmd',
    group: 'Điều hành & Quản trị Work',
    label: 'Quản trị Work & Điều hành',
    shortLabel: 'Quản trị Work',
    description: '170 Work điều hành hệ thống theo Danh sách, Kanban, DAG và Bàn giao ca.',
  },
  {
    id: 'M06_RUNTIME_OPS',
    code: '04',
    domainId: 'SYS-04',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-04',
    clusterId: 'OBS',
    groupKey: 'group.obs',
    group: 'Hạ tầng, Kiến trúc & SOP',
    label: 'Hạ tầng & An ninh',
    shortLabel: 'Hạ tầng & An ninh',
    description: 'Đo lường CPU/RAM/Mạng, bản đồ bất thường, 10 cổng, B03 & nhật ký.',
  },
  {
    id: 'M08_ARCHITECTURE',
    code: '05',
    domainId: 'SYS-05',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-05',
    clusterId: 'OBS',
    groupKey: 'group.obs',
    group: 'Hạ tầng, Kiến trúc & SOP',
    label: 'Kiến trúc & Backend 5-Trụ',
    shortLabel: 'Kiến trúc & 5-Trụ',
    description: 'Sơ đồ cụm Backend 5 chức năng, hợp đồng API từng nút bấm, C4 & 10 Core Blocks.',
  },
  {
    id: 'M16_SELF_HEALTH',
    code: '06',
    domainId: 'SYS-06',
    workspaceDomain: 'REPORTS',
    reportCode: 'SYS-06',
    clusterId: 'OBS',
    groupKey: 'group.obs',
    group: 'Hạ tầng, Kiến trúc & Sức khỏe',
    label: 'Sức khỏe & Hợp đồng AIOS',
    shortLabel: 'Sức khỏe & AIOS',
    description: 'Tự kiểm định từng nút bấm, chỉ rõ điểm lỗi 5-Trụ quy trình, đo On-Time SLA & Adapter AIOS.db.',
  },

  // DOMAIN 2 · AI_WORKSPACE (AI Platform & Note + Agent to Agent)
  {
    id: 'M17_AI_STEWARD',
    code: '07',
    domainId: 'AI-01',
    workspaceDomain: 'AI_WORKSPACE',
    reportCode: 'AI-01',
    clusterId: 'AI_PLATFORM',
    groupKey: 'group.ai_platform',
    group: 'AI Platform & Note',
    label: 'Khung Chat AI · Người giữ nhà',
    shortLabel: 'Khung Chat AI',
    description: 'AI sống bên trong RON-SHO: hiểu kiến trúc, có bộ nhớ dài hạn, tự chẩn đoán nút lỗi, hỗ trợ CLI & dán thẳng sang Note.',
  },
  {
    id: 'M18_AI_NOTES',
    code: '08',
    domainId: 'AI-02',
    workspaceDomain: 'AI_WORKSPACE',
    reportCode: 'AI-02',
    clusterId: 'AI_PLATFORM',
    groupKey: 'group.ai_platform',
    group: 'AI Platform & Note',
    label: 'Note AI & Bảng vẽ Canvas',
    shortLabel: 'Note AI & Canvas',
    description: 'Trang ghi chú trống theo màu hệ thống: soạn thảo block kiểu Notion, chèn ảnh, biểu đồ sống & vẽ sơ đồ Canvas.',
  },
  {
    id: 'M04_AI_FLEET',
    code: '09',
    domainId: 'AI-03',
    workspaceDomain: 'AI_WORKSPACE',
    reportCode: 'AI-03',
    clusterId: 'AI_CORE',
    groupKey: 'group.ai',
    group: 'Agent to Agent',
    label: 'Tác nhân AI & Điều phối A2A',
    shortLabel: 'Tác nhân & A2A',
    description: 'Phòng lệnh Lead AI, dòng suy nghĩ thấu thị, điều phối 6 AI & khóa file FCFS.',
  },
  {
    id: 'M12_A2A_INSPECTOR',
    code: '10',
    domainId: 'AI-04',
    workspaceDomain: 'AI_WORKSPACE',
    reportCode: 'AI-04',
    clusterId: 'AI_CORE',
    groupKey: 'group.ai',
    group: 'Agent to Agent',
    label: 'Kiểm định Giao thức A2A',
    shortLabel: 'Kiểm định A2A',
    description: 'Soi Agent Cards, gửi lệnh JSON-RPC Stream, Tasks/DLQ, /a2a/live/locks & Wire Log.',
  },
  {
    id: 'M14_AGENT_LIVE_TRACE',
    code: '11',
    domainId: 'AI-05',
    workspaceDomain: 'AI_WORKSPACE',
    reportCode: 'AI-05',
    clusterId: 'AI_CORE',
    groupKey: 'group.ai',
    group: 'Agent to Agent',
    label: 'Truy vết Live SSE',
    shortLabel: 'Truy vết Live SSE',
    description: 'Thấu thị dòng sự kiện Live SSE v2.9.2, chế độ toàn chiều rộng & nhảy thẳng sang A2A.',
  },

  // DOMAIN 3 · PROJECTS (Không gian Dự án · PRJ — Project Hub + Knowledge/SOP + Report Studio)
  {
    id: 'M15_PROJECT_HUB',
    code: '12',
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
    code: '13',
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
    code: '14',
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
  if (moduleId === 'M13_A2A_FLEET_COMMAND') return 'AI_WORKSPACE';
  if (moduleId === 'M05_SAFETY_LOCKS' || moduleId === 'M07_VERIFICATION' || moduleId === 'M09_ASSETS') {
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
    moduleId === 'M13_A2A_FLEET_COMMAND'
      ? 'M04_AI_FLEET'
      : moduleId === 'M07_VERIFICATION'
        ? 'M02_DECISIONS'
        : moduleId === 'M05_SAFETY_LOCKS'
          ? 'M06_RUNTIME_OPS'
          : moduleId === 'M09_ASSETS'
            ? 'M08_ARCHITECTURE'
            : moduleId;
  const idx = CANONICAL_MODULE_TAXONOMY.findIndex((m) => m.id === normalizedId);
  return idx === -1 ? 0 : idx;
}

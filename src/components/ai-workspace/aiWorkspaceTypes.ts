/**
 * Shared types & 9-card More catalog for Domain 2 — AI Workspace (:3000 -> proxy :8791).
 */

export type AiWorkspaceMainTab = 'comm' | 'note' | 'more';

export type AiExecutionMode =
  | 'single'
  | 'council_3'
  | 'council_5'
  | 'arena_gp07'
  | 'pipeline';

export type MoreToolId =
  | 'routing-models'
  | 'pipeline-chat'
  | 'spaces'
  | 'plan'
  | 'auto-247'
  | 'fleet'
  | 'plugins'
  | 'app-updates'
  | 'design-contract';

export interface MoreToolCardSpec {
  id: MoreToolId;
  titleVi: string;
  shortVi: string;
  badge: string;
  descriptionVi: string;
  endpointHint: string;
}

export const MORE_TOOLS_CATALOG: readonly MoreToolCardSpec[] = [
  {
    id: 'routing-models',
    titleVi: 'Định tuyến & Model Card (8 Key · L&D)',
    shortVi: '8 Key · Model Card',
    badge: 'BRAIN · L&D',
    descriptionVi: 'Quản trị bể 8 khóa đa hãng, bảng Model Cards (Active/Reserve), thứ tự ưu tiên và thống kê thắng/thua L&D.',
    endpointHint: '/api/v1/workspace/brain/overview',
  },
  {
    id: 'pipeline-chat',
    titleVi: 'Pipeline Chat (Chuỗi Chuyên Gia)',
    shortVi: 'Pipeline Chat',
    badge: 'PIPELINE',
    descriptionVi: 'Chạy dây chuyền chuyên gia nhiều trạm có Runbook Markdown và lưu vết từng bước.',
    endpointHint: '/api/v1/workspace/pipelines',
  },
  {
    id: 'spaces',
    titleVi: 'Spaces (Không gian Tri thức)',
    shortVi: 'Spaces',
    badge: 'SPACES',
    descriptionVi: 'Tổ chức không gian ngữ cảnh, tài liệu gắn kết và quy tắc riêng theo từng chuyên đề.',
    endpointHint: '/api/v1/workspace/spaces',
  },
  {
    id: 'plan',
    titleVi: 'Plan (Operating Pipeline)',
    shortVi: 'Plan',
    badge: 'PLAN',
    descriptionVi: 'Thiết lập các chặng lập kế hoạch và quy trình vận hành chuẩn của bộ não AI.',
    endpointHint: '/api/v1/workspace/brain/pipeline',
  },
  {
    id: 'auto-247',
    titleVi: 'Auto 24/7 (Lịch Tự hành)',
    shortVi: 'Auto 24/7',
    badge: 'CRON 24/7',
    descriptionVi: 'Quản lý công thức tự hành nền 24/7, kích hoạt chạy ngay và xem lịch sử thực thi.',
    endpointHint: '/api/v1/workspace/automations',
  },
  {
    id: 'fleet',
    titleVi: 'Fleet (Điều phối Đa Tác nhân)',
    shortVi: 'Fleet',
    badge: 'SWARM',
    descriptionVi: 'Giao mục tiêu đồng thời cho đội hình đa vai trò và theo dõi trạng thái hoàn thành.',
    endpointHint: '/api/v1/workspace/fleet/runs',
  },
  {
    id: 'plugins',
    titleVi: 'Plugins (MCP & Kết nối)',
    shortVi: 'Plugins',
    badge: 'MCP',
    descriptionVi: 'Danh mục MCP Plugins, máy chủ công cụ mở rộng và trạng thái kết nối.',
    endpointHint: '/api/v1/workspace/mcp/plugins',
  },
  {
    id: 'app-updates',
    titleVi: 'Cập nhật App & Changelog',
    shortVi: 'Cập nhật App',
    badge: 'RELEASE',
    descriptionVi: 'Theo dõi phiên bản hệ thống, lịch sử nâng cấp và biên bản thay đổi hợp nhất.',
    endpointHint: '/api/v1/workspace/changelog',
  },
  {
    id: 'design-contract',
    titleVi: 'Design Contract (v3.0 & 13 Ca)',
    shortVi: 'Design Contract',
    badge: 'SSOT v3.0',
    descriptionVi: 'Bảng chuẩn nhận diện RON AIOS, CSS Tokens sống, 13 ca Test Contract và quét Design Gate.',
    endpointHint: '/api/v1/workspace/design-gate',
  },
] as const;

export interface WsProjectItem {
  workspace_id: string;
  name: string;
  repo_path: string;
  default_branch: string;
  branches: string[];
  is_git: boolean;
}

export interface WsModelItem {
  model_id: string;
  provider: string;
  label?: string;
}

export interface WsSessionItem {
  session_id: string;
  title: string;
  workspace_id: string;
  branch: string;
  mode: string;
  model_id?: string;
  work_id?: string;
  saved?: boolean;
  updated_at?: string;
}

export interface WsToolCardEvent {
  title: string;
  command?: string;
  output?: string;
  status?: string;
  duration_ms?: number;
}

export interface WsChatMessage {
  message_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  reasoning_trace?: string | null;
  provider?: string;
  model_id?: string;
  latency_ms?: number;
  status?: string;
  tool_cards?: WsToolCardEvent[];
  sources?: Array<{ id?: string; title?: string; url?: string; snippet?: string }>;
  parallel_branches?: Array<{ branch_id: string; provider: string; model_id: string; status: string; output: string; latency_ms?: number }>;
}

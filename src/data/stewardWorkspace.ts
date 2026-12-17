import type { ControlCenterSnapshot, ModuleId } from '../types/controlCenter';
import type { SelfHealthDiagnosticReport } from '../adapters/aiosAdapter';
import { CANONICAL_12_SERVICES } from './systemExplorer';

export type StewardMemoryCategory =
  | 'OWNER_PROFILE'
  | 'SYSTEM_ARCH'
  | 'LONG_TERM_FACT'
  | 'DIAGNOSTIC_NOTE';

export interface StewardMemoryItem {
  id: string;
  category: StewardMemoryCategory;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StewardArtifactLink {
  id: string;
  noteId: string;
  noteTitle: string;
  changeSummary: string;
  blockIdsAdded: string[];
  appliedAt: string;
  undone?: boolean;
}

export type AssistantInteractionMode =
  | 'AUTO'
  | 'ASK'
  | 'CREATE'
  | 'ANALYZE'
  | 'REVIEW'
  | 'PLAN'
  | 'EXECUTE'
  | 'VERIFY';

export interface AssistantModeMeta {
  id: AssistantInteractionMode;
  label: string;
  shortVi: string;
  descVi: string;
}

export const ASSISTANT_INTERACTION_MODES: AssistantModeMeta[] = [
  { id: 'AUTO', label: 'AUTO', shortVi: 'Tự động theo Demand', descVi: 'Tự chọn Mode đúng nhu cầu & cho phép AI tự chuyển khi lệch' },
  { id: 'ASK', label: 'ASK', shortVi: 'Hỏi đáp', descVi: 'Tra cứu kiến trúc, dữ liệu và nguồn gốc' },
  { id: 'CREATE', label: 'CREATE', shortVi: 'Sáng tạo', descVi: 'Soạn tài liệu, báo cáo, sơ đồ vào Note' },
  { id: 'ANALYZE', label: 'ANALYZE', shortVi: 'Phân tích', descVi: 'Đọc dữ liệu, phát hiện bất thường & nút lỗi' },
  { id: 'REVIEW', label: 'REVIEW', shortVi: 'Phản biện', descVi: 'Đánh giá Expected vs Actual & thiếu Evidence' },
  { id: 'PLAN', label: 'PLAN', shortVi: 'Lập kế hoạch', descVi: 'Chia bước thực thi, dependency & blocker' },
  { id: 'EXECUTE', label: 'EXECUTE', shortVi: 'Thực thi', descVi: 'Gọi Skill/Gateway được phép (không tự T4)' },
  { id: 'VERIFY', label: 'VERIFY', shortVi: 'Kiểm chứng', descVi: 'Đối chiếu Evidence & trạng thái LIVE/UNKNOWN' },
];

export type ContextPinKind = 'WORK' | 'AGENT' | 'DOCUMENT' | 'SKILL' | 'EVIDENCE' | 'PAGE';

export interface StewardContextPin {
  id: string;
  kind: ContextPinKind;
  refId: string;
  label: string;
  summary: string;
  sourceState: 'LIVE' | 'DEMO' | 'UNKNOWN';
}

export type CapabilityStatus = 'LIVE' | 'PARTIAL' | 'NOT_CONNECTED' | 'UNKNOWN';

export interface CapabilityMatrixItem {
  num: string;
  group:
    | 'Context Intelligence'
    | 'Knowledge & Document'
    | 'Data Intelligence'
    | 'Operations Assistant'
    | 'Agentic Execution'
    | 'Verification & Continuity';
  title: string;
  status: CapabilityStatus;
  backingComponent: string;
  note: string;
}

export interface StewardExecutionReceipt {
  id: string;
  skillId: string;
  skillName: string;
  workId: string;
  actorId: string;
  runId: string;
  status: 'EXECUTED' | 'PENDING_VERIFY' | 'BLOCKED';
  dataSource: 'LIVE' | 'DEMO' | 'UNKNOWN';
  summary: string;
  evidenceRefs: string[];
  createdAt: string;
}

export interface StewardCheckpoint {
  id: string;
  title: string;
  conversationId: string;
  activeModule: ModuleId;
  interactionMode: AssistantInteractionMode;
  summary: string;
  pinnedContexts: StewardContextPin[];
  createdAt: string;
}

export interface StewardAssistantConfig {
  assistantName: string;
  roleTitle: string;
  personality: 'concise_operator' | 'strategic_architect' | 'strict_auditor';
  customInstructions: string;
  includeMemoryInPrompt: boolean;
  includeDiagnosticsInPrompt: boolean;
  autoAttachActivePage: boolean;
}

export interface DiscoveredServerCapabilities {
  discoveredAtUtc: string;
  provider: {
    name: string;
    status: CapabilityStatus;
    activeModel: string | null;
    availableModels: Array<{ id: string; purpose: string; status: CapabilityStatus }>;
  };
  gateways: Array<{
    id: string;
    label: string;
    status: CapabilityStatus;
    detail?: string;
  }>;
  mirror: {
    lastSyncUtc: string;
    activeModule: string;
    dataMode: string;
    memoryCount: number;
    noteCount: number;
  };
}

export interface StewardChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  model?: string;
  mode?: AssistantInteractionMode;
  resolvedMode?: Exclude<AssistantInteractionMode, 'AUTO'>;
  modeRoutingReason?: string;
  aiUpgradedMode?: boolean;
  suggestedMode?: Exclude<AssistantInteractionMode, 'AUTO'>;
  suggestedModeReason?: string;
  contextModule?: ModuleId;
  contextRefs?: string[];
  sources?: Array<{ label: string; ref: string; truthState: 'LIVE' | 'DEMO' | 'UNKNOWN' }>;
  executionReceipt?: StewardExecutionReceipt;
  artifactLink?: StewardArtifactLink;
}

export interface StewardConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  pinned: boolean;
  messages: StewardChatMessage[];
}

export type NoteBlockType =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'paragraph'
  | 'bullet'
  | 'numbered'
  | 'todo'
  | 'callout'
  | 'code'
  | 'divider'
  | 'image'
  | 'chart'
  | 'canvas';

export interface NoteChartRow {
  label: string;
  value: number;
}

export interface NoteBlock {
  id: string;
  type: NoteBlockType;
  content: string;
  checked?: boolean;
  language?: string;
  imageUrl?: string;
  imageCaption?: string;
  chartType?: 'bar' | 'line' | 'pie';
  chartTitle?: string;
  chartData?: NoteChartRow[];
  canvasDataUrl?: string;
  canvasCaption?: string;
}

export interface AiNoteDocument {
  id: string;
  title: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
  sourceConversationId?: string;
  blocks: NoteBlock[];
  canvasSnapshot?: string;
}

export type StewardDockMode = 'closed' | 'floating' | 'sidebar' | 'fullscreen';

export function makeStewardId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function createDefaultAssistantConfig(): StewardAssistantConfig {
  return {
    assistantName: 'RON-SHO Assistant',
    roleTitle: 'Workspace Agent · Người giữ nhà',
    personality: 'concise_operator',
    customInstructions:
      'Ưu tiên đối chiếu sự thật dữ liệu (TruthGuard), chỉ rõ nguồn Evidence, phân biệt LIVE / DEMO / UNKNOWN và không tự nghiệm thu T4 thay anh Ron.',
    includeMemoryInPrompt: true,
    includeDiagnosticsInPrompt: true,
    autoAttachActivePage: true,
  };
}

export function createDefaultStewardMemories(nowIso = new Date().toISOString()): StewardMemoryItem[] {
  return [
    {
      id: 'mem-owner-ron',
      category: 'OWNER_PROFILE',
      title: 'Anh Ron · Chủ quyền tối thượng (T4)',
      content:
        'Anh Ron là người thiết kế và giữ quyền nghiệm thu tối thượng (T4 Human Sovereign) của RON-SHO AIOS. Ưu tiên sự thật dữ liệu (TruthGuard: UNKNOWN != 0, DONE != VERIFIED != ACCEPTED), giao diện gọn rõ, trả lời tiếng Việt trực diện, đi thẳng vào nguyên nhân và giải pháp.',
      pinned: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'mem-house-arch',
      category: 'SYSTEM_ARCH',
      title: 'Bản đồ kiến trúc nhà RON-SHO Control Center',
      content:
        'Hệ thống gồm 3 miền: (1) System Control (SYS-01..SYS-08: Tổng quan, Rủi ro & T4, Quản trị Work, Hạ tầng & An ninh, Kiến trúc 5-Trụ & 10 Core Blocks B01..B10, Quy trình OW & SOP, Sức khỏe & Hợp đồng AIOS, Xuất bản Báo cáo), (2) AI Workspace (Khung Chat AI, Note AI & Canvas, Agent to Agent gồm Tác nhân, Kiểm định A2A, Truy vết Live SSE), (3) Không gian Dự án Sống (PRJ-01). Nguồn sự thật nằm tại SQLite vault AIOS.db qua RON-SHO HTTP Bridge :8001.',
      pinned: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'mem-steward-duty',
      category: 'DIAGNOSTIC_NOTE',
      title: 'Trách nhiệm Người giữ nhà (Resident Steward)',
      content:
        'Luôn tự theo dõi trạng thái từng nút bấm (UI Button Contracts), quy trình 5-Trụ, độ tươi dữ liệu On-Time SLA và 12 dịch vụ sống. Khi anh Ron hỏi hệ thống đang bị bệnh gì hoặc nút nào không hoạt động, phải chỉ đích danh nút/mô-đun/cổng lỗi và đề xuất bổ sung cụ thể.',
      pinned: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export function createInitialAiNotes(nowIso = new Date().toISOString()): AiNoteDocument[] {
  return [
    {
      id: 'note-ronsho-chart',
      title: 'Kiến trúc RON-SHO · Đường ray Tiến hóa & Core Loop',
      favorite: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      blocks: [
        {
          id: 'blk-intro-1',
          type: 'callout',
          content:
            'Đây là không gian Note AI & Canvas của anh Ron — mọi ý tưởng từ khung chat Steward AI có thể dán thẳng vào đây hoặc tạo thành Artifact mới chỉ với 1 bấm.',
        },
        {
          id: 'blk-h2-arch',
          type: 'h2',
          content: '1. Sơ đồ Đường ray Tiến hóa (Supreme Evolution Pipeline)',
        },
        {
          id: 'blk-ascii-1',
          type: 'code',
          language: 'diagram',
          content: [
            '                  ┌──────────────────────────────────────────┐',
            '                  │       HUMAN SOVEREIGN (Anh Ron · T4)     │',
            '                  │  Ý đồ · Tầm nhìn · Nghiệm thu tối thượng │',
            '                  └────────────────────┬─────────────────────┘',
            '                                       ▼',
            ' ┌─────────────────────────────────────────────────────────────────────────┐',
            ' │  [Tín hiệu / Gap] -> [CLOUD LAB 1] -> [CLOUD LAB 2] -> [LOCAL RUNTIME] │',
            ' │                                                             │           │',
            ' │                                                       [AIOS.db Vault]   │',
            ' └─────────────────────────────────────────────────────────────────────────┘',
          ].join('\n'),
        },
        {
          id: 'blk-h2-chart',
          type: 'h2',
          content: '2. Biểu đồ theo dõi phân bổ khối công việc',
        },
        {
          id: 'blk-chart-1',
          type: 'chart',
          content: '',
          chartType: 'bar',
          chartTitle: 'Mức độ hoàn thiện 4 trụ cột vận hành (%)',
          chartData: [
            { label: 'Bridge :8001', value: 96 },
            { label: 'AIOS.db WAL', value: 92 },
            { label: 'A2A GP-07', value: 78 },
            { label: 'Note & Steward', value: 100 },
          ],
        },
        {
          id: 'blk-todo-1',
          type: 'todo',
          content: 'Kiểm tra danh sách nút bấm đang lỗi qua Steward AI (/buttons)',
          checked: false,
        },
        {
          id: 'blk-todo-2',
          type: 'todo',
          content: 'Dùng bảng vẽ Canvas để phác thảo luồng tác nhân dự án tiếp theo',
          checked: false,
        },
      ],
    },
    {
      id: 'note-scratchpad',
      title: 'Trang nháp nhanh',
      favorite: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      blocks: [
        {
          id: 'blk-scratch-1',
          type: 'paragraph',
          content:
            'Gõ "/" ở đầu dòng để chèn tiêu đề, checklist, sơ đồ mã, hình ảnh, biểu đồ hoặc chuyển sang chế độ Bảng vẽ Canvas.',
        },
      ],
    },
  ];
}

export function createNewBlankNote(title = 'Trang mới', nowIso = new Date().toISOString()): AiNoteDocument {
  return {
    id: makeStewardId('note'),
    title,
    favorite: false,
    createdAt: nowIso,
    updatedAt: nowIso,
    blocks: [
      {
        id: makeStewardId('blk'),
        type: 'paragraph',
        content: '',
      },
    ],
  };
}

export function createNewConversation(
  title = 'Cuộc trò chuyện mới',
  nowIso = new Date().toISOString()
): StewardConversation {
  return {
    id: makeStewardId('conv'),
    title,
    createdAt: nowIso,
    updatedAt: nowIso,
    archived: false,
    pinned: false,
    messages: [],
  };
}

/**
 * Converts Markdown / plain text from an AI Steward reply into structured Notion-style NoteBlocks
 * so pasting chat output directly into a Note preserves headings, lists, checklists, and code/ASCII diagrams.
 */
export function parseMarkdownToNoteBlocks(markdown: string): NoteBlock[] {
  const raw = markdown.replace(/\r\n/g, '\n').trim();
  if (!raw) return [];

  const lines = raw.split('\n');
  const blocks: NoteBlock[] = [];
  let inCode = false;
  let codeLang = '';
  let codeLines: string[] = [];

  const flushCode = () => {
    if (codeLines.length > 0) {
      blocks.push({
        id: makeStewardId('blk'),
        type: 'code',
        language: codeLang || 'text',
        content: codeLines.join('\n'),
      });
    }
    codeLines = [];
    codeLang = '';
  };

  for (const line of lines) {
    const fenceMatch = line.match(/^```(\w*)\s*$/);
    if (fenceMatch) {
      if (inCode) {
        flushCode();
        inCode = false;
      } else {
        inCode = true;
        codeLang = fenceMatch[1] || 'text';
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) continue;

    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      blocks.push({ id: makeStewardId('blk'), type: 'divider', content: '' });
      continue;
    }

    const h1 = trimmed.match(/^#\s+(.+)$/);
    if (h1) {
      blocks.push({ id: makeStewardId('blk'), type: 'h1', content: h1[1].trim() });
      continue;
    }

    const h2 = trimmed.match(/^##\s+(.+)$/);
    if (h2) {
      blocks.push({ id: makeStewardId('blk'), type: 'h2', content: h2[1].trim() });
      continue;
    }

    const h3 = trimmed.match(/^###+\s+(.+)$/);
    if (h3) {
      blocks.push({ id: makeStewardId('blk'), type: 'h3', content: h3[1].trim() });
      continue;
    }

    const todo = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (todo) {
      blocks.push({
        id: makeStewardId('blk'),
        type: 'todo',
        checked: todo[1].toLowerCase() === 'x',
        content: todo[2].trim(),
      });
      continue;
    }

    const bullet = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bullet) {
      blocks.push({ id: makeStewardId('blk'), type: 'bullet', content: bullet[1].trim() });
      continue;
    }

    const numbered = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (numbered) {
      blocks.push({ id: makeStewardId('blk'), type: 'numbered', content: numbered[1].trim() });
      continue;
    }

    const quote = trimmed.match(/^>\s+(.+)$/);
    if (quote) {
      blocks.push({ id: makeStewardId('blk'), type: 'callout', content: quote[1].trim() });
      continue;
    }

    blocks.push({ id: makeStewardId('blk'), type: 'paragraph', content: trimmed });
  }

  if (inCode) {
    flushCode();
  }

  return blocks;
}

export function appendBlocksToNote(
  note: AiNoteDocument,
  newBlocks: NoteBlock[],
  nowIso = new Date().toISOString()
): { updatedNote: AiNoteDocument; addedIds: string[] } {
  const addedIds = newBlocks.map((b) => b.id);
  const existing =
    note.blocks.length === 1 && note.blocks[0].type === 'paragraph' && !note.blocks[0].content.trim()
      ? []
      : note.blocks;

  return {
    updatedNote: {
      ...note,
      updatedAt: nowIso,
      blocks: [...existing, ...newBlocks],
    },
    addedIds,
  };
}

export function undoBlocksFromNote(
  note: AiNoteDocument,
  blockIdsToRemove: string[],
  nowIso = new Date().toISOString()
): AiNoteDocument {
  const removeSet = new Set(blockIdsToRemove);
  const remaining = note.blocks.filter((b) => !removeSet.has(b.id));
  return {
    ...note,
    updatedAt: nowIso,
    blocks:
      remaining.length > 0
        ? remaining
        : [{ id: makeStewardId('blk'), type: 'paragraph', content: '' }],
  };
}

export function serializeNoteToMarkdown(note: AiNoteDocument): string {
  const lines: string[] = [`# ${note.title}`, ''];
  let numIdx = 1;

  for (const blk of note.blocks) {
    if (blk.type !== 'numbered') numIdx = 1;
    switch (blk.type) {
      case 'h1':
        lines.push(`# ${blk.content}`, '');
        break;
      case 'h2':
        lines.push(`## ${blk.content}`, '');
        break;
      case 'h3':
        lines.push(`### ${blk.content}`, '');
        break;
      case 'bullet':
        lines.push(`- ${blk.content}`);
        break;
      case 'numbered':
        lines.push(`${numIdx}. ${blk.content}`);
        numIdx += 1;
        break;
      case 'todo':
        lines.push(`- [${blk.checked ? 'x' : ' '}] ${blk.content}`);
        break;
      case 'callout':
        lines.push(`> ${blk.content}`, '');
        break;
      case 'code':
        lines.push(`\`\`\`${blk.language || ''}`, blk.content, '```', '');
        break;
      case 'divider':
        lines.push('---', '');
        break;
      case 'image':
        lines.push(`![${blk.imageCaption || 'Image'}](${blk.imageUrl || ''})`, '');
        break;
      case 'chart':
        lines.push(
          `### ${blk.chartTitle || 'Biểu đồ'}`,
          ...(blk.chartData ?? []).map((r) => `- ${r.label}: ${r.value}`),
          ''
        );
        break;
      case 'canvas':
        lines.push(`[Bảng vẽ Canvas: ${blk.canvasCaption || 'Sơ đồ kiến trúc'}]`, '');
        break;
      default:
        if (blk.content.trim()) lines.push(blk.content, '');
        break;
    }
  }

  return lines.join('\n').trim();
}

export function filterConversations(
  conversations: StewardConversation[],
  query: string,
  showArchived: boolean
): StewardConversation[] {
  const q = query.trim().toLowerCase();
  return conversations
    .filter((c) => c.archived === showArchived)
    .filter((c) => {
      if (!q) return true;
      if (c.title.toLowerCase().includes(q)) return true;
      return c.messages.some((m) => m.content.toLowerCase().includes(q));
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export interface StewardDossierInput {
  activeModule: ModuleId;
  activeModuleTitle: string;
  snapshot: ControlCenterSnapshot;
  diagnosticReport: SelfHealthDiagnosticReport;
  memories: StewardMemoryItem[];
  notes: AiNoteDocument[];
  activeNoteId?: string | null;
  selectedEntityLabel?: string | null;
  contextBasket?: StewardContextPin[];
  assistantConfig?: StewardAssistantConfig;
}

/**
 * Compiles the live, TruthGuard-verified system & memory dossier injected into
 * the Resident Workspace Agent so it knows where the user is, every button health status,
 * selected entity, Context Basket mentions, live AIOS.db counts, memories, and open Note.
 */
export function buildStewardSystemDossier(input: StewardDossierInput): string {
  const {
    activeModule,
    activeModuleTitle,
    snapshot,
    diagnosticReport,
    memories,
    notes,
    activeNoteId,
    selectedEntityLabel,
    contextBasket = [],
    assistantConfig,
  } = input;

  const sickButtons = diagnosticReport.button_probes.filter(
    (i) => i.health === 'SICK' || i.health === 'DEGRADED' || i.health === 'UNKNOWN'
  );
  const healthyButtons = diagnosticReport.button_probes.filter((i) => i.health === 'HEALTHY');
  const unknownButtons = diagnosticReport.button_probes.filter((i) => i.health === 'UNKNOWN');
  const p0Gaps = snapshot.gaps.filter((g) => g.severity === 'P0');
  const driftBlocks = snapshot.blocks.filter((b) => b.comparison === 'DRIFT');
  const degradedServices = snapshot.services.filter((s) => s.semanticStatus !== 'ONLINE');
  const activeNote = activeNoteId ? notes.find((n) => n.id === activeNoteId) : null;

  const includeMemory = assistantConfig?.includeMemoryInPrompt ?? true;
  const includeDiag = assistantConfig?.includeDiagnosticsInPrompt ?? true;

  const sections: string[] = [
    `=== VAI TRÒ: ${assistantConfig?.assistantName || 'RON-SHO Assistant'} (${assistantConfig?.roleTitle || 'Workspace Agent · Người giữ nhà'}) ===`,
    'Bạn là trợ lý vận hành và cá nhân sống trực tiếp trong RON-SHO Control Center của anh Ron (Chủ quyền tối thượng T4).',
    'Nguyên tắc bất biến (Trust & Governance): Mission Before Architecture · Evidence Before Claims · Capability != Authority · UNKNOWN != PASS · Executed != Verified != Accepted · AI Memory != Current Truth · Human Sovereignty.',
    'KHÔNG BAO GIỜ tự ACCEPT, sửa Policy, cấp quyền, xóa dữ liệu production hoặc bịa trạng thái thành công giả.',
    assistantConfig?.customInstructions
      ? `Chỉ dẫn cá nhân của anh Ron: ${assistantConfig.customInstructions}`
      : 'Phong cách: Tiếng Việt rõ ràng, thực chiến, cấu trúc Markdown gọn sạch, chỉ rõ nguồn Evidence và nút bấm/quy trình bị lỗi.',
    '',
    '=== 1. VỊ TRÍ & NGỮ CẢNH HIỆN HÀNH ===',
    `- Trang đang mở: ${activeModule} (${activeModuleTitle})`,
    selectedEntityLabel ? `- Đối tượng đang chọn: ${selectedEntityLabel}` : '- Đối tượng đang chọn: Chưa chọn bản ghi cụ thể',
    `- Chế độ dữ liệu: ${snapshot.meta.dataMode} (Freshness: ${snapshot.meta.freshness})`,
    `- Bridge/Host: ${snapshot.meta.connectedBaseUrl || snapshot.meta.host}`,
    `- Snapshot: ${snapshot.meta.captureAt}`,
  ];

  if (contextBasket.length > 0) {
    sections.push(
      '',
      '=== CONTEXT BASKET (ĐỐI TƯỢNG ĐƯỢC GHIM @MENTION) ===',
      ...contextBasket.map(
        (pin) => `- [@${pin.kind} · ${pin.refId} · ${pin.sourceState}] ${pin.label}: ${pin.summary}`
      )
    );
  }

  sections.push(
    '',
    '=== 2. TỔNG QUAN SỨC KHỎE & DỮ LIỆU SỐNG ===',
    (() => {
      const archived = snapshot.works.filter((w) => ['CANCELLED', 'CANCELED', 'SUPERSEDED', 'ARCHIVED'].includes(String(w.rawState ?? w.state ?? '').toUpperCase())).length;
      const activeValid = Math.max(0, snapshot.counts.totalWorks - archived);
      return `- Tổng Work: ${snapshot.counts.totalWorks} (Hiệu lực: ${activeValid} | Đã loại trừ CANCELLED/SUPERSEDED: ${archived} | ACCEPTED: ${snapshot.counts.accepted}, VERIFIED: ${snapshot.counts.verified}, DONE: ${snapshot.counts.done}, HOLD: ${snapshot.counts.holdPending})`;
    })(),
    `- Hồ sơ chờ Ron duyệt T4: ${snapshot.counts.needsRon} | Hàng đợi GP-07: ${snapshot.counts.openVerifierQueue} | Lỗ hổng P0: ${p0Gaps.length}`,
    `- Core Blocks: ${snapshot.blocks.length} khối (Lệch SHA: ${driftBlocks.length > 0 ? driftBlocks.map((b) => b.id).join(', ') : '0'})`,
    `- Quy trình OW: ${snapshot.workflows.length} | Phiên AI: ${snapshot.sessions.length} | Khóa file FCFS: ${snapshot.counts.activeLocks}`,
    `- Dịch vụ bất thường: ${degradedServices.length > 0 ? degradedServices.map((s) => `${s.name} (:${s.port})=${s.semanticStatus}`).join('; ') : 'Không có (100% ONLINE)'}`,
    `- Danh mục 12 dịch vụ chuẩn: ${CANONICAL_12_SERVICES.map((s) => `${s.name}(${s.portLabel})`).join(', ')}`
  );

  if (includeDiag) {
    sections.push(
      '',
      '=== 3. CHẨN ĐOÁN TỪNG NÚT BẤM & QUY TRÌNH 5-TRỤ (SELF-HEALTH) ===',
      `- Trạng thái Self-Health (TruthGuard): overall=${diagnosticReport.overall_state} · connectivity=${diagnosticReport.connectivity_state} · real_samples=${diagnosticReport.real_sample_count} · mock_simulated=${diagnosticReport.mock_simulated_count} | Khỏe thật: ${diagnosticReport.healthy_count} | Cảnh báo: ${diagnosticReport.degraded_count} | Lỗi (SICK): ${diagnosticReport.sick_count} | UNKNOWN: ${unknownButtons.length}`,
      `- Thời điểm kiểm tra: ${diagnosticReport.checked_at_utc}`,
      sickButtons.length > 0
        ? `- Chi tiết nút bấm/quy trình có vấn đề:\n${sickButtons
            .slice(0, 18)
            .map(
              (b) =>
                `  * [${b.health}] "${b.button_label}" (${b.screen_location} · ${b.action_id}) | Endpoint: ${b.method} ${b.endpoint} | Chi tiết: ${b.detail_vi}`
            )
            .join('\n')}`
        : '- Tất cả nút bấm và quy trình 5-Trụ hiện đều báo HEALTHY.'
    );
  }

  if (includeMemory) {
    sections.push(
      '',
      '=== 4. KIẾN TRÚC BỘ NHỚ DÀI HẠN (AI MEMORY != CURRENT TRUTH) ===',
      ...memories.map(
        (m) => `- [${m.category}${m.pinned ? ' · PINNED' : ''}] ${m.title}: ${m.content}`
      )
    );
  }

  sections.push(
    '',
    '=== 5. DANH SÁCH NOTE & ARTIFACTS ===',
    ...(notes.length > 0
      ? notes.map(
          (n) =>
            `- "${n.title}" (ID: ${n.id}, ${n.blocks.length} blocks${n.id === activeNote?.id ? ' · ĐANG MỞ' : ''})`
        )
      : ['- Chưa có trang Note nào.'])
  );

  if (activeNote) {
    const preview = serializeNoteToMarkdown(activeNote).slice(0, 1800);
    sections.push('', `=== NỘI DUNG TRANG NOTE ĐANG MỞ ("${activeNote.title}") ===`, preview);
  }

  return sections.join('\n');
}

export interface CapabilityRuntimeSignals {
  aiProviderStatus: CapabilityStatus;
  bridgeLive: boolean;
  bridgeMode: 'LIVE' | 'MOCK';
  a2aLive: boolean;
  cliReady: boolean;
  hasDiagnosticReport: boolean;
}

/**
 * Evaluates all 30 RON-SHO Workspace Agent capabilities truthfully against live
 * runtime signals. Never fabricates LIVE status when a gateway or provider is offline.
 */
export function buildCapabilityMatrix(signals: CapabilityRuntimeSignals): CapabilityMatrixItem[] {
  const ai = signals.aiProviderStatus;
  const db: CapabilityStatus = signals.bridgeLive
    ? 'LIVE'
    : signals.bridgeMode === 'LIVE'
      ? 'UNKNOWN'
      : 'PARTIAL';
  const a2a: CapabilityStatus = signals.a2aLive ? 'LIVE' : 'PARTIAL';
  const aiAndDb: CapabilityStatus =
    ai === 'LIVE' && db === 'LIVE' ? 'LIVE' : ai === 'NOT_CONNECTED' ? 'NOT_CONNECTED' : 'PARTIAL';

  return [
    // Context Intelligence (01-05)
    { num: '01', group: 'Context Intelligence', title: 'Nhận biết trang hiện hành', status: 'LIVE', backingComponent: 'ControlCenterContext', note: 'Tự động gắn @Page vào dossier mọi lượt chat' },
    { num: '02', group: 'Context Intelligence', title: 'Nhận biết đối tượng đang chọn', status: 'LIVE', backingComponent: 'InspectorPanel + selection', note: 'Tự đọc Work / Decision / Agent / Block đang mở' },
    { num: '03', group: 'Context Intelligence', title: 'Context Basket', status: 'LIVE', backingComponent: 'StewardContext.contextBasket', note: 'Ghim nhiều đối tượng cùng lúc để phân tích chéo' },
    { num: '04', group: 'Context Intelligence', title: 'Context Mention (@Work, @Agent, @Document, @Skill, @Evidence)', status: 'LIVE', backingComponent: 'Smart Composer @ Picker', note: 'Chèn trực tiếp tham chiếu thật từ snapshot & Notes' },
    { num: '05', group: 'Context Intelligence', title: 'Tìm kiếm và truy xuất tri thức liên quan', status: ai === 'LIVE' ? 'LIVE' : 'PARTIAL', backingComponent: '/api/ai/semantic-match + Notes', note: ai === 'LIVE' ? 'Sẵn sàng truy xuất ngữ nghĩa + từ khóa cục bộ' : 'Chỉ lọc cục bộ (chưa phát hiện GEMINI_API_KEY)' },

    // Knowledge & Document (06-10)
    { num: '06', group: 'Knowledge & Document', title: 'Hỏi đáp dựa trên nguồn', status: ai, backingComponent: '/api/ai/steward/chat', note: 'Trả lời kèm thẻ Source & Evidence đối chiếu' },
    { num: '07', group: 'Knowledge & Document', title: 'Tạo tài liệu', status: 'LIVE', backingComponent: 'M18 Note AI & Canvas', note: 'Tạo Artifact trực tiếp từ câu trả lời hoặc trang trắng' },
    { num: '08', group: 'Knowledge & Document', title: 'Chỉnh sửa trực tiếp nội dung', status: 'LIVE', backingComponent: 'Note Block Editor + Undo', note: 'Dán thẳng vào Note, chỉnh từng block và Hoàn tác' },
    { num: '09', group: 'Knowledge & Document', title: 'Tóm tắt và phân tích', status: ai, backingComponent: 'Steward ASK / ANALYZE', note: 'Hỗ trợ tóm tắt trang, Note hoặc đoạn chữ bôi đen' },
    { num: '10', group: 'Knowledge & Document', title: 'So sánh tài liệu và phiên bản', status: 'PARTIAL', backingComponent: 'Note & Artifact History', note: 'So sánh nội dung trong phiên; chưa có Git diff server cho Note' },

    // Data Intelligence (11-15)
    { num: '11', group: 'Data Intelligence', title: 'Đọc và phân tích database', status: db, backingComponent: 'AIOS.db Bridge Gateway', note: signals.bridgeLive ? 'Đọc trực tiếp qua /api/aios-proxy (AIOS.db)' : 'Đang đọc bản snapshot cục bộ / MOCK' },
    { num: '12', group: 'Data Intelligence', title: 'Tạo bảng và báo cáo', status: ai === 'LIVE' ? 'LIVE' : 'PARTIAL', backingComponent: 'StewardMarkdown + M11 Studio', note: 'Sinh bảng Markdown, checklist và xuất .md' },
    { num: '13', group: 'Data Intelligence', title: 'Phân tích biểu đồ', status: 'LIVE', backingComponent: 'M18 Recharts + M01 KPIs', note: 'Đọc số liệu biểu đồ Note & KPI điều hành' },
    { num: '14', group: 'Data Intelligence', title: 'Phát hiện bất thường', status: signals.hasDiagnosticReport ? 'LIVE' : 'UNKNOWN', backingComponent: 'M16 Self-Health + SHA Drift', note: 'Tự bắt nút SICK/DEGRADED, lỗ hổng P0, lệch SHA' },
    { num: '15', group: 'Data Intelligence', title: 'Đối chiếu dữ liệu với nguồn gốc', status: db, backingComponent: 'TruthGuard Provenance', note: 'Gắn nhãn LIVE / DEMO / UNKNOWN từng chỉ số' },

    // Operations Assistant (16-20)
    { num: '16', group: 'Operations Assistant', title: 'Quản lý Mission và Work', status: db, backingComponent: 'M03 Work Control + Gateway', note: 'Tra cứu toàn bộ Work, trạng thái HOLD/DONE/VERIFIED' },
    { num: '17', group: 'Operations Assistant', title: 'Lập kế hoạch thực thi', status: ai, backingComponent: 'Steward PLAN Mode', note: 'Chia bước hành động và dán thành Checklist vào Note' },
    { num: '18', group: 'Operations Assistant', title: 'Phân tích dependency và blocker', status: aiAndDb, backingComponent: 'Snapshot Blockers & Locks', note: 'Quét FCFS locks, blocker, GP-07 queue và T4 pending' },
    { num: '19', group: 'Operations Assistant', title: 'Kiểm tra trạng thái công việc', status: db, backingComponent: 'AIOS.db Adapter + M02/M03', note: 'Không gộp DONE = VERIFIED = ACCEPTED' },
    { num: '20', group: 'Operations Assistant', title: 'Chuẩn bị báo cáo điều hành', status: ai === 'LIVE' ? 'LIVE' : 'PARTIAL', backingComponent: 'CREATE Mode + M11 Reports', note: 'Tổng hợp Executive Brief có số liệu & Evidence' },

    // Agentic Execution (21-25)
    { num: '21', group: 'Agentic Execution', title: 'Tự động lựa chọn Skill phù hợp', status: 'LIVE', backingComponent: 'Skill Catalog & /Slash Router', note: 'Gợi ý Skill theo trang hiện hành & chế độ tương tác' },
    { num: '22', group: 'Agentic Execution', title: 'Gọi công cụ được cấp quyền', status: 'LIVE', backingComponent: 'Safe Skill Executor (Read/Probe)', note: 'Chạy Self-Health, Bridge Probe, Card Validation an toàn' },
    { num: '23', group: 'Agentic Execution', title: 'Điều phối và chuyển giao nhiệm vụ cho Actor', status: a2a, backingComponent: 'A2AProtocolContext Orchestrator', note: signals.a2aLive ? 'Gửi lệnh tới Actor thật qua A2A Bridge' : 'Chạy mô phỏng A2A Sandbox (ghi rõ DEMO)' },
    { num: '24', group: 'Agentic Execution', title: 'Theo dõi tiến độ thực thi', status: a2a, backingComponent: 'M14 Agent Live Trace + Receipts', note: 'Hiển thị Work ID, Actor ID, Run ID và trạng thái chạy' },
    { num: '25', group: 'Agentic Execution', title: 'Tạo Artifact thực tế', status: 'LIVE', backingComponent: 'Note Artifact + Canvas PNG', note: 'Sinh trang Note & bản vẽ Canvas có nút Hoàn tác' },

    // Verification & Continuity (26-30)
    { num: '26', group: 'Verification & Continuity', title: 'Kiểm tra Expected / Actual', status: 'LIVE', backingComponent: 'Inspector + VERIFY Mode', note: 'Đối chiếu Expected vs Actual cho từng Work/Block/Decision' },
    { num: '27', group: 'Verification & Continuity', title: 'Truy xuất Evidence và nguồn kiểm chứng', status: db, backingComponent: 'Evidence Drawer + AIOS.db', note: 'Mở rộng nguồn dữ liệu ngay dưới câu trả lời trợ lý' },
    { num: '28', group: 'Verification & Continuity', title: 'Lưu checkpoint và tiếp tục nhiệm vụ', status: 'LIVE', backingComponent: 'Steward Checkpoints (Local)', note: 'Lưu ngữ cảnh + Context Basket để tiếp tục bất kỳ lúc nào' },
    { num: '29', group: 'Verification & Continuity', title: 'Đề xuất cảnh báo và hành động khắc phục', status: signals.hasDiagnosticReport ? 'LIVE' : 'PARTIAL', backingComponent: 'Self-Health 5-Pillar Analyzer', note: 'Chỉ đích danh trụ lỗi (INPUT..PERSISTENCE) và cách vá' },
    { num: '30', group: 'Verification & Continuity', title: 'Đề xuất tái sử dụng tri thức và nâng cấp Skill', status: ai === 'LIVE' ? 'LIVE' : 'PARTIAL', backingComponent: 'Steward Memory + CLI Sync', note: signals.cliReady ? 'Đồng bộ sang CLI Gateway sẵn sàng' : 'Hoạt động trên web; CLI chờ kích hoạt passcode' },
  ];
}

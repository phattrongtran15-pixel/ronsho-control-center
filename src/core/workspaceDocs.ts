export type DocBlockType = 'h2' | 'paragraph' | 'todo' | 'callout' | 'code' | 'divider';

export interface DocBlock {
  id: string;
  type: DocBlockType;
  content: string;
  checked?: boolean;
}

export interface WorkspaceDocument {
  id: string;
  title: string;
  category: 'workspace' | 'meeting' | 'project';
  favorite: boolean;
  fullWidth: boolean;
  updatedAt: string;
  blocks: DocBlock[];
}

export interface SlashCommandItem {
  id: string;
  tier: 'ai' | 'basic';
  labelVi: string;
  labelEn: string;
  descriptionVi: string;
  descriptionEn: string;
  keywords: string;
  blockType?: DocBlockType;
  aiPromptVi?: string;
  aiPromptEn?: string;
}

export const SLASH_COMMANDS: SlashCommandItem[] = [
  // TIER 1: AI SUGGESTIONS (Always above Basic Blocks per Notion AI standard)
  {
    id: 'ai-summarize',
    tier: 'ai',
    labelVi: 'Tóm tắt tài liệu hiện tại',
    labelEn: 'Summarize this document',
    descriptionVi: 'Tạo bản tóm lược 3 điểm cốt lõi + hành động tiếp theo',
    descriptionEn: 'Generate a 3-bullet executive summary and next action',
    keywords: 'ai tom tat summarize brief overview',
    aiPromptVi: 'Hãy tóm tắt ngắn gọn tài liệu đang mở thành 3 điểm trọng tâm và đề xuất 1 hành động ưu tiên nhất.',
    aiPromptEn: 'Summarize the active document into 3 key takeaways and recommend one priority next action.',
  },
  {
    id: 'ai-audit-p0',
    tier: 'ai',
    labelVi: 'Phân tích 5 lỗ hổng P0 & Cổng Q0',
    labelEn: 'Analyze 5 P0 Gaps & Q0 Gate',
    descriptionVi: 'Đối soát GAP01–GAP05, xung đột luật nghiệm thu và lộ trình gỡ khóa',
    descriptionEn: 'Audit GAP01-GAP05, acceptance conflicts, and unblock checklist',
    keywords: 'ai p0 q0 gap audit phan tich lo hong',
    aiPromptVi: 'Hãy phân tích nguyên nhân gốc 5 lỗ hổng P0 hiện tại trên RON AIOS và lập checklist hoàn thành cổng Q0 trước khi chạy lát cắt E2E đầu tiên.',
    aiPromptEn: 'Perform a root-cause analysis of the 5 active P0 gaps on RON AIOS and draft a Q0 gate clearance checklist before First Slice E2E.',
  },
  {
    id: 'ai-draft-plan',
    tier: 'ai',
    labelVi: 'Soạn kế hoạch hành động từ ghi chú',
    labelEn: 'Draft action plan from notes',
    descriptionVi: 'Biến các gạch đầu dòng thành checklist có chủ sở hữu & tiêu chí GP-07',
    descriptionEn: 'Turn notes into an owner-assigned checklist with GP-07 criteria',
    keywords: 'ai plan checklist ke hoach hanh dong',
    aiPromptVi: 'Dựa trên nội dung tài liệu hiện tại, hãy soạn kế hoạch hành động từng bước kèm tiêu chí kiểm chứng độc lập GP-07.',
    aiPromptEn: 'Based on the active document, draft a step-by-step action plan with independent GP-07 verification criteria.',
  },
  {
    id: 'ai-ask-custom',
    tier: 'ai',
    labelVi: 'Hỏi AI Co-Pilot về trang này...',
    labelEn: 'Ask AI Co-Pilot about this page...',
    descriptionVi: 'Mở khung chat bên phải với toàn bộ ngữ cảnh tài liệu',
    descriptionEn: 'Open the right Co-Pilot panel with active page context',
    keywords: 'ai chat copilot ask hoi',
    aiPromptVi: 'Hãy đọc ngữ cảnh tài liệu hiện tại và liệt kê những câu hỏi phản biện quan trọng nhất Ron cần kiểm tra.',
    aiPromptEn: 'Review the active document context and list the most critical verification questions Ron should check.',
  },

  // TIER 2: BASIC BLOCKS
  {
    id: 'block-h2',
    tier: 'basic',
    labelVi: 'Tiêu đề mục (H2 · 22px)',
    labelEn: 'Section Heading (H2 · 22px)',
    descriptionVi: 'Tiêu đề phân đoạn cỡ 22px sắc nét',
    descriptionEn: 'Clean 22px section heading',
    keywords: 'h2 heading tieu de muc',
    blockType: 'h2',
  },
  {
    id: 'block-paragraph',
    tier: 'basic',
    labelVi: 'Đoạn văn bản (16px)',
    labelEn: 'Body Paragraph (16px)',
    descriptionVi: 'Văn bản nội dung chuẩn đọc 16px',
    descriptionEn: 'Standard 16px readable prose block',
    keywords: 'text paragraph van ban doan',
    blockType: 'paragraph',
  },
  {
    id: 'block-todo',
    tier: 'basic',
    labelVi: 'Danh sách kiểm tra (To-do)',
    labelEn: 'To-do Checklist Item',
    descriptionVi: 'Hộp kiểm công việc có thể đánh dấu hoàn thành',
    descriptionEn: 'Checkable task item for execution tracking',
    keywords: 'todo checkbox task danh sach kiem tra',
    blockType: 'todo',
  },
  {
    id: 'block-callout',
    tier: 'basic',
    labelVi: 'Khối ghi chú nổi bật (Callout)',
    labelEn: 'Callout Note Block',
    descriptionVi: 'Đánh dấu quy tắc bất biến, cảnh báo hoặc quyết định T4',
    descriptionEn: 'Highlight an invariant, warning, or T4 governance rule',
    keywords: 'callout note ghi chu canh bao',
    blockType: 'callout',
  },
  {
    id: 'block-code',
    tier: 'basic',
    labelVi: 'Khối mã / Lệnh kỹ thuật (Code)',
    labelEn: 'Code / Command Block',
    descriptionVi: 'Hiển thị lệnh, SHA-256 hoặc JSON bằng JetBrains Mono',
    descriptionEn: 'Display commands, SHA-256 hashes, or JSON in JetBrains Mono',
    keywords: 'code json sha command ma lenh',
    blockType: 'code',
  },
  {
    id: 'block-divider',
    tier: 'basic',
    labelVi: 'Đường phân tách ngang',
    labelEn: 'Horizontal Divider',
    descriptionVi: 'Đường kẻ 1px ngăn cách các phân đoạn nội dung',
    descriptionEn: 'Crisp 1px section separator',
    keywords: 'divider line hr duong ke',
    blockType: 'divider',
  },
];

export const WORKSPACE_DOCS_STORAGE_KEY = 'ronsho_workspace_docs_v1';

export const DEFAULT_WORKSPACE_DOCS: WorkspaceDocument[] = [
  {
    id: 'doc-aios-handbook',
    title: 'RON-SHO AIOS · Không gian điều hành hợp nhất',
    category: 'workspace',
    favorite: true,
    fullWidth: false,
    updatedAt: '28/11/2026 · 19:34 (+07)',
    blocks: [
      {
        id: 'b1',
        type: 'callout',
        content:
          'Trạng thái Fail-Closed hiện hành: 5 lỗ hổng P0 đang khóa cổng Q0, Pulse :8001 báo DEGRADED trong bản mẫu kiểm định và 9 hồ sơ chờ Ron phê duyệt cấp T4.',
      },
      {
        id: 'b2',
        type: 'h2',
        content: '1. Tổng quan ưu tiên cổng Q0 trước lát cắt E2E đầu tiên',
      },
      {
        id: 'b3',
        type: 'paragraph',
        content:
          'Mọi thao tác trên RON-SHO AIOS tuân thủ luồng nguồn Demand → Mission → Outcome → Work → Execution → Evidence → Verification → Acceptance. Gõ dấu gạch chéo "/" tại bất kỳ dòng nào để gọi Gợi ý AI hoặc chèn khối tài liệu mới.',
      },
      {
        id: 'b4',
        type: 'todo',
        checked: false,
        content: 'Giải quyết GAP01: Loại bỏ mâu thuẫn auto-ACCEPT giữa AGENTS.md §III và Master §0.2 C1.',
      },
      {
        id: 'b5',
        type: 'todo',
        checked: false,
        content: 'Đối chiếu lại SHA-256 trên 4 Core Blocks đang DRIFT (B03, B04, B07, B08) và bổ sung tiền tố cho B09/B10.',
      },
      {
        id: 'b6',
        type: 'todo',
        checked: true,
        content: 'Tách biệt sổ cái 170 Work khỏi 50 hàng đợi kiểm định độc lập GP-07 trên Shift Board.',
      },
      {
        id: 'b7',
        type: 'h2',
        content: '2. Cấu hình AI Co-Pilot đa nhà cung cấp (BYOK & Fallback Chain)',
      },
      {
        id: 'b8',
        type: 'paragraph',
        content:
          'Khung AI Co-Pilot ở cột phải hỗ trợ kết nối trực tiếp Google Gemini, Groq Free Tier, OpenRouter (:free & trả phí), DeepSeek và Custom OpenAI-compatible từ trình duyệt. Chế độ Auto tự chọn model Nhanh cho hỏi đáp ngắn và model Suy luận cho phân tích sâu, đồng thời tự động chuyển dự phòng khi gặp lỗi 429 hết quota.',
      },
      {
        id: 'b9',
        type: 'code',
        content: 'Fallback Chain mặc định: Google Gemini (gemini-4-hydrogen) -> Groq (llama-3.1-8b-instant) -> OpenRouter (gemma-3-27b-it:free)',
      },
    ],
  },
  {
    id: 'doc-q0-gate',
    title: 'Hồ sơ Cổng Q0 · Kế hoạch gỡ khóa 5 lỗ hổng P0',
    category: 'project',
    favorite: true,
    fullWidth: false,
    updatedAt: '28/11/2026 · 19:20 (+07)',
    blocks: [
      {
        id: 'q1',
        type: 'h2',
        content: 'Phạm vi kiểm định bắt buộc trước First Slice E2E (8 OW lõi)',
      },
      {
        id: 'q2',
        type: 'paragraph',
        content:
          'Chưa có lượt chạy E2E cô lập nào trong cửa sổ kiểm toán nên Độ phủ E2E toàn hệ giữ nguyên trạng thái NOT_SCORABLE. Cần cấp Work ID / Actor Receipt từ allocator thật trước khi mở khóa thực thi.',
      },
      {
        id: 'q3',
        type: 'todo',
        checked: false,
        content: 'DEC-001 (WRK-Q0-AUTH-001): Phê duyệt quy tắc chặn tuyệt đối tự nghiệm thu.',
      },
      {
        id: 'q4',
        type: 'todo',
        checked: false,
        content: 'DEC-004 (WRK-MCP-GATE-004): Chẩn đoán :8001 DEGRADED và khôi phục 24/37 MCP tools còn thiếu.',
      },
    ],
  },
  {
    id: 'doc-core-blocks',
    title: 'Kiến trúc 10 Core Blocks & Sổ cái đối soát SHA-256',
    category: 'project',
    favorite: false,
    fullWidth: false,
    updatedAt: '28/11/2026 · 18:55 (+07)',
    blocks: [
      {
        id: 'c1',
        type: 'h2',
        content: 'Tình trạng nhất quán mã nguồn tại Git HEAD 6022531944',
      },
      {
        id: 'c2',
        type: 'paragraph',
        content:
          'Bốn khối B01, B02, B05, B06 khớp tiền tố SHA-256 với bảng Master. Bốn khối B03, B04, B07, B08 ghi nhận DRIFT cần kiểm chứng lại. Hai khối B09 và B10 ở trạng thái NO_EXPLICIT_PREFIX_FOUND.',
      },
      {
        id: 'c3',
        type: 'code',
        content: 'HEAD=60225319440cd734d618d390b85dcdd747f61791 | Core Blocks=10 | Python Files=94 | Skill Cards=350',
      },
    ],
  },
  {
    id: 'doc-meetings-live',
    title: 'Live Voice & Biên bản điều hành ca (Meetings)',
    category: 'meeting',
    favorite: false,
    fullWidth: false,
    updatedAt: '28/11/2026 · 19:10 (+07)',
    blocks: [
      {
        id: 'm1',
        type: 'callout',
        content:
          'Không gian ghi chép nhanh phiên họp & tóm tắt hội thoại trực tiếp bằng AI Co-Pilot. Nhấn "/" để chèn mục hành động hoặc yêu cầu AI tổng hợp quyết định.',
      },
      {
        id: 'm2',
        type: 'h2',
        content: 'Phiên rà soát giao ca RON AIOS (19:00 ICT)',
      },
      {
        id: 'm3',
        type: 'todo',
        checked: false,
        content: 'Xác nhận trạng thái 9 phiên AI đang hoạt động trên đa bề mặt CLI/WEB/APP/DAEMON.',
      },
      {
        id: 'm4',
        type: 'todo',
        checked: false,
        content: 'Chạy diễn tập kiểm tra khóa file tranh chấp 2 tác nhân (OW09) trước khi khẳng định FCFS.',
      },
    ],
  },
];

export function loadWorkspaceDocs(): WorkspaceDocument[] {
  if (typeof window === 'undefined') return DEFAULT_WORKSPACE_DOCS;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_DOCS_STORAGE_KEY);
    if (!raw) return DEFAULT_WORKSPACE_DOCS;
    const parsed = JSON.parse(raw) as WorkspaceDocument[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_WORKSPACE_DOCS;
    return parsed;
  } catch {
    return DEFAULT_WORKSPACE_DOCS;
  }
}

export function saveWorkspaceDocs(docs: WorkspaceDocument[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WORKSPACE_DOCS_STORAGE_KEY, JSON.stringify(docs));
  } catch {
    // ignore storage quota errors
  }
}

export function createBlankDocument(category: WorkspaceDocument['category'] = 'workspace'): WorkspaceDocument {
  const id = `doc-${Date.now().toString(36)}`;
  const now = new Date();
  const vn = new Date(now.getTime() + 7 * 3600 * 1000);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const stamp = `${pad2(vn.getUTCDate())}/${pad2(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()} · ${pad2(vn.getUTCHours())}:${pad2(vn.getUTCMinutes())} (+07)`;

  return {
    id,
    title: category === 'meeting' ? 'Biên bản cuộc họp mới' : 'Trang tài liệu mới',
    category,
    favorite: false,
    fullWidth: false,
    updatedAt: stamp,
    blocks: [
      {
        id: `${id}-b1`,
        type: 'paragraph',
        content: '',
      },
    ],
  };
}

export function filterSlashCommands(query: string): {
  ai: SlashCommandItem[];
  basic: SlashCommandItem[];
} {
  const q = query.trim().toLowerCase().replace(/^\/+/, '');
  const matched = !q
    ? SLASH_COMMANDS
    : SLASH_COMMANDS.filter((item) =>
        `${item.labelVi} ${item.labelEn} ${item.descriptionVi} ${item.descriptionEn} ${item.keywords}`
          .toLowerCase()
          .includes(q)
      );
  return {
    ai: matched.filter((i) => i.tier === 'ai'),
    basic: matched.filter((i) => i.tier === 'basic'),
  };
}

export function serializeDocumentForAi(doc: WorkspaceDocument): string {
  const lines = doc.blocks
    .map((b) => {
      if (b.type === 'h2') return `## ${b.content}`;
      if (b.type === 'todo') return `- [${b.checked ? 'x' : ' '}] ${b.content}`;
      if (b.type === 'callout') return `> ${b.content}`;
      if (b.type === 'code') return `\`${b.content}\``;
      if (b.type === 'divider') return '---';
      return b.content;
    })
    .filter(Boolean);
  return `# ${doc.title}\n\n${lines.join('\n')}`;
}

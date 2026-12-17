import type { AssistantInteractionMode } from '../data/stewardWorkspace';

export type ModeAuthorityType = 'T1_READ' | 'T2_SAFE_EXEC' | 'GP07_AUDIT';

export interface ModeProcessDefinition {
  id: Exclude<AssistantInteractionMode, 'AUTO'>;
  label: string;
  labelVi: string;
  type: ModeAuthorityType;
  description: string;
  triggerKeywords: string[];
  flowSteps: string[];
  allowTools: boolean;
  allowWrite: boolean;
  maxLoops: number;
  autoSwitchTargets: Array<Exclude<AssistantInteractionMode, 'AUTO'>>;
  enabled: boolean;
}

export interface ModeStudioConfig {
  schemaVersion: 'ronsho.mode_studio/v1';
  defaultMode: AssistantInteractionMode;
  autoRouteEnabled: boolean;
  allowAiAutoUpgradeMode: boolean;
  modes: ModeProcessDefinition[];
}

export const MODE_STUDIO_STORAGE_KEY = 'ronsho_mode_studio_v1';

export const DEFAULT_MODE_PROCESSES: ModeProcessDefinition[] = [
  {
    id: 'ASK',
    label: 'Ask',
    labelVi: 'Hỏi đáp & Tra cứu',
    type: 'T1_READ',
    description: 'Trả lời nhanh, trực diện theo dữ liệu thật trên trang hiện tại và nêu rõ LIVE/DEMO/UNKNOWN.',
    triggerKeywords: ['là gì', 'ở đâu', 'bao nhiêu', 'tóm tắt nhanh', 'cho anh biết', 'giải thích'],
    flowSteps: [
      '1. Chốt đáp án trực diện ngay câu đầu tiên bằng dữ liệu thật.',
      '2. Gắn nguồn đối chiếu và nhãn LIVE/DEMO/UNKNOWN rõ ràng.',
      '3. Nếu phát hiện yêu cầu kiểm thử hoặc soi lỗi sâu -> tự chuyển sang VERIFY hoặc ANALYZE.',
    ],
    allowTools: true,
    allowWrite: false,
    maxLoops: 3,
    autoSwitchTargets: ['ANALYZE', 'VERIFY', 'REVIEW', 'PLAN'],
    enabled: true,
  },
  {
    id: 'ANALYZE',
    label: 'Analyze / Debug',
    labelVi: 'Phân tích & Truy vết gốc',
    type: 'T1_READ',
    description: 'Bóc tách nguyên nhân gốc, đối chiếu lệch số liệu AIOS.db, Worker DEGRADED, HOLD và nút lỗi.',
    triggerKeywords: ['tại sao', 'nguyên nhân', 'phân tích', 'lệch số', 'bất thường', 'debug', 'lỗi gốc', 'hold', 'degraded', '753', '940'],
    flowSteps: [
      '1. Khoanh vùng triệu chứng từ snapshot thật và sổ AIOS.db.',
      '2. Đối chiếu các giả thuyết gốc, chỉ rõ nguyên nhân kỹ thuật kèm tọa độ tệp/API.',
      '3. Đề xuất bản vá gọn và lớp phòng ngừa chống tái diễn.',
    ],
    allowTools: true,
    allowWrite: false,
    maxLoops: 5,
    autoSwitchTargets: ['VERIFY', 'REVIEW', 'PLAN'],
    enabled: true,
  },
  {
    id: 'VERIFY',
    label: 'Verify / Test',
    labelVi: 'Kiểm thử & Kiểm định GP-07',
    type: 'GP07_AUDIT',
    description: 'Tự kích hoạt kiểm thử trình duyệt thật (Desktop + iPhone 14/15 PM + S21 Ultra) và đối chiếu Expected vs Actual.',
    triggerKeywords: ['kiểm thử', 'test trang', 'review và kiểm thử', 'quét lỗi', 'audit', 'kiểm định', 'verify', 'gp-07', 'iphone', 'android', 'mobile'],
    flowSteps: [
      '1. Kích hoạt công cụ kiểm thử thật (Proactive Playwright + API/DB parity), tuyệt đối không đoán.',
      '2. Phân loại phát hiện theo P0 (chặn) / P1 / P2 kèm ảnh/bằng chứng đo được.',
      '3. Đưa ra nút tự xử lý lỗi nhẹ hoặc gói bàn giao Builder (không tự ký ACCEPTED).',
    ],
    allowTools: true,
    allowWrite: false,
    maxLoops: 5,
    autoSwitchTargets: ['ANALYZE', 'REVIEW'],
    enabled: true,
  },
  {
    id: 'REVIEW',
    label: 'Review',
    labelVi: 'Phản biện Độc lập',
    type: 'GP07_AUDIT',
    description: 'Soi lỗ hổng thiết kế, điểm chưa ổn trên UI/quy trình và thiếu bằng chứng theo chuẩn phản biện.',
    triggerKeywords: ['phản biện', 'review', 'chưa ổn', 'chấm điểm', 'nhận xét', 'soi lỗi', 'góp ý'],
    flowSteps: [
      '1. So sánh Kỳ vọng (Contract/Spec) với Thực tế đo được.',
      '2. Chỉ đích danh điểm yếu, rủi ro vận hành và hàng dỏm/mock nếu có.',
      '3. Xếp thứ tự ưu tiên xử lý gọn theo tác động thực tế cho anh Ron.',
    ],
    allowTools: true,
    allowWrite: false,
    maxLoops: 4,
    autoSwitchTargets: ['VERIFY', 'ANALYZE', 'PLAN'],
    enabled: true,
  },
  {
    id: 'PLAN',
    label: 'Plan',
    labelVi: 'Kế hoạch & Kiến trúc',
    type: 'T1_READ',
    description: 'Chia pha triển khai, ranh giới tệp, rủi ro và điều kiện nghiệm thu trước khi thi công.',
    triggerKeywords: ['kế hoạch', 'lộ trình', 'chia đợt', 'roadmap', 'phương án', 'kiến trúc', 'plan'],
    flowSteps: [
      '1. Chốt mục tiêu cuối, ranh giới an toàn và điểm nghẽn hiện tại.',
      '2. Chia 2–4 chặng thực thi nối tiếp, nêu rõ phương án A/B và đánh đổi.',
      '3. Đặt tiêu chí nghiệm thu đo được bằng máy cho từng chặng.',
    ],
    allowTools: true,
    allowWrite: false,
    maxLoops: 4,
    autoSwitchTargets: ['ANALYZE', 'REVIEW', 'CREATE'],
    enabled: true,
  },
  {
    id: 'CREATE',
    label: 'Create / Docs',
    labelVi: 'Soạn Tài liệu & Báo cáo',
    type: 'T1_READ',
    description: 'Soạn báo cáo điều hành, quy trình SOP, checklist kiểm thử và sơ đồ sẵn sàng dán vào Note.',
    triggerKeywords: ['viết báo cáo', 'soạn tài liệu', 'tạo checklist', 'tạo note', 'sop', 'runbook', 'artifact'],
    flowSteps: [
      '1. Xác định rõ mục tiêu, phạm vi và nguồn dữ liệu thật.',
      '2. Trình bày bằng bảng, danh sách đánh số và checklist gọn rõ trên Dark Mode.',
      '3. Đính kèm nguồn đối chiếu để có thể dán thẳng vào Note AI.',
    ],
    allowTools: true,
    allowWrite: false,
    maxLoops: 3,
    autoSwitchTargets: ['PLAN', 'REVIEW'],
    enabled: true,
  },
  {
    id: 'EXECUTE',
    label: 'Execute / Build',
    labelVi: 'Thực thi & Điều phối',
    type: 'T2_SAFE_EXEC',
    description: 'Chạy các Skill/Gateway được cấp quyền (làm mới, đo cổng, điều phối A2A); cấm tự ký T4 ACCEPTED.',
    triggerKeywords: ['chạy ngay', 'thực thi', 'đồng bộ ngay', 'dọn kho', 'xử lý ngay', 'làm luôn', 'lm lun', 'giao builder'],
    flowSteps: [
      '1. Kiểm tra trần quyền (T1/T2 được chạy thẳng; ghi code/T4 yêu cầu xác nhận anh Ron).',
      '2. Thực thi thao tác an toàn và ghi nhận biên lai Work/Run ID.',
      '3. Đọc ngược kết quả thật (returncode/HTTP 200) rồi mới báo DONE.',
    ],
    allowTools: true,
    allowWrite: true,
    maxLoops: 6,
    autoSwitchTargets: ['VERIFY', 'ANALYZE'],
    enabled: true,
  },
];

export function createDefaultModeStudioConfig(): ModeStudioConfig {
  return {
    schemaVersion: 'ronsho.mode_studio/v1',
    defaultMode: 'AUTO',
    autoRouteEnabled: true,
    allowAiAutoUpgradeMode: true,
    modes: DEFAULT_MODE_PROCESSES.map((m) => ({
      ...m,
      triggerKeywords: [...m.triggerKeywords],
      flowSteps: [...m.flowSteps],
      autoSwitchTargets: [...m.autoSwitchTargets],
    })),
  };
}

export function loadModeStudioConfig(): ModeStudioConfig {
  const defaults = createDefaultModeStudioConfig();
  try {
    const raw = window.localStorage.getItem(MODE_STUDIO_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ModeStudioConfig>;
    if (!parsed || !Array.isArray(parsed.modes) || parsed.modes.length === 0) return defaults;
    return {
      schemaVersion: 'ronsho.mode_studio/v1',
      defaultMode: parsed.defaultMode ?? 'AUTO',
      autoRouteEnabled: parsed.autoRouteEnabled ?? true,
      allowAiAutoUpgradeMode: parsed.allowAiAutoUpgradeMode ?? true,
      modes: parsed.modes,
    };
  } catch {
    return defaults;
  }
}

export function saveModeStudioConfig(cfg: ModeStudioConfig): void {
  try {
    window.localStorage.setItem(MODE_STUDIO_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    /* ignore storage quota errors */
  }
}

export function buildModeRegistryPromptBlock(
  cfg: ModeStudioConfig,
  activeResolvedMode: Exclude<AssistantInteractionMode, 'AUTO'>
): string {
  const activeSpec = cfg.modes.find((m) => m.id === activeResolvedMode);
  const lines: string[] = [
    '',
    '=== SỔ QUY TRÌNH MODE & QUYỀN TỰ CHUYỂN ĐỔI (MODE STUDIO SSOT) ===',
    `- Chế độ đang chạy: ${activeResolvedMode}${activeSpec ? ` (${activeSpec.labelVi} · ${activeSpec.type})` : ''}`,
    `- Quyền AI tự nâng Mode khi AUTO đoán lệch: ${cfg.allowAiAutoUpgradeMode ? 'ĐANG BẬT' : 'TẮT'}`,
  ];
  if (activeSpec) {
    lines.push('- Quy trình bắt buộc của Mode hiện tại:', ...activeSpec.flowSteps.map((s) => `  ${s}`));
    if (cfg.allowAiAutoUpgradeMode && activeSpec.autoSwitchTargets.length > 0) {
      lines.push(
        `- Nếu nhận thấy nhu cầu thật của anh Ron khớp Mode chỉ-đọc khác (${activeSpec.autoSwitchTargets.join(', ')}), HÃY CHỦ ĐỘNG chuyển ngay và mở đầu câu trả lời bằng dòng thẻ: [[AUTO_SWITCH:<MODE>|<lý do ngắn tiếng Việt>]] rồi trả lời đúng theo quy trình Mode mới.`,
        '- Nếu cần hành động thực thi/sửa đổi (EXECUTE), KHÔNG tự chạy chui mà chèn dòng thẻ: [[SUGGEST_MODE:EXECUTE|<lý do ngắn tiếng Việt>]] để giao diện hiện nút 1-chạm cho anh Ron bấm.'
      );
    }
  }
  lines.push(
    '- Danh mục Mode đang bật:',
    ...cfg.modes
      .filter((m) => m.enabled)
      .map((m) => `  * ${m.id} [${m.type}]: ${m.description}`)
  );
  return lines.join('\n');
}

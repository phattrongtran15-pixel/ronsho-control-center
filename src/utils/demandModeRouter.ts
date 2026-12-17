import type { AssistantInteractionMode } from '../data/stewardWorkspace';
import type { ModeProcessDefinition } from './modeRegistry';

export type ResolvedAssistantMode = Exclude<AssistantInteractionMode, 'AUTO'>;

export type AutoTriggerSkillId =
  | 'proactive-audit'
  | 'audit-health'
  | 'probe-bridge'
  | 'verify-expected'
  | null;

export interface DemandRouteResult {
  requestedMode: AssistantInteractionMode;
  resolvedMode: ResolvedAssistantMode;
  reasonVi: string;
  confidence: 'HIGH' | 'MEDIUM';
  autoTriggerSkill: AutoTriggerSkillId;
}

export interface ParsedAiModeDirective {
  cleanReply: string;
  upgradedToMode: ResolvedAssistantMode | null;
  upgradeReason: string | null;
  suggestedMode: ResolvedAssistantMode | null;
  suggestedReason: string | null;
}

const VALID_RESOLVED = new Set<ResolvedAssistantMode>([
  'ASK',
  'CREATE',
  'ANALYZE',
  'REVIEW',
  'PLAN',
  'EXECUTE',
  'VERIFY',
]);

const VERIFY_UI_RE =
  /(kiểm\s*thử|test\s*(trang|app|ui|nút|overview|hệ\s*thống|mobile|android|iphone)|review\s*(và\s*kiểm\s*thử\s*)?(trang|overview|hệ\s*thống|giao\s*diện|ui|3\s*miền)|quét\s*(lỗi|toàn\s*bộ|ui|app|trang)|audit[\s-]*(page|app|ui|full)|chụp\s*màn\s*hình\s*kiểm)/i;

const VERIFY_GENERAL_RE =
  /(kiểm\s*định|đối\s*chiếu\s*(expected|actual|sha|số\s*liệu|db)|xác\s*minh|verify|gp-07|self-health|nút\s*(nào\s*)?(lỗi|chết|bệnh))/i;

const EXECUTE_RE =
  /(chạy\s*(ngay|lệnh|skill|quét|test)|thực\s*thi|dọn\s*(kho|rác|lease)|thu\s*hồi\s*lease|đồng\s*bộ\s*ngay|refresh\s*ngay|xử\s*lý\s*ngay|tự\s*sửa|đẩy\s*(a2a|builder|codex)|giao\s*việc|làm\s*luôn|lm\s*lun)/i;

const PLAN_RE =
  /(lập\s*kế\s*hoạch|lộ\s*trình|chia\s*(đợt|pha|bước)|roadmap|kế\s*hoạch|ưu\s*tiên\s*làm|phương\s*án|thiết\s*kế\s*kiến\s*trúc|\bplan\b)/i;

const CREATE_RE =
  /(viết\s*(báo\s*cáo|tài\s*liệu|note|spec|prompt|checklist)|tạo\s*(báo\s*cáo|note|artifact|sơ\s*đồ|bảng|checklist)|soạn\s*(prompt|báo\s*cáo|kịch\s*bản|checklist))/i;

const REVIEW_RE =
  /(phản\s*biện|đánh\s*giá|chấm\s*điểm|nhận\s*xét|soi\s*lỗi|góp\s*ý|chưa\s*ổn|\breview\b)/i;

const ANALYZE_RE =
  /(tại\s*sao|nguyên\s*nhân|phân\s*tích|lệch\s*(số|sha|dữ\s*liệu)|bất\s*thường|đang\s*hỏng|điểm\s*nghẽn|\bhold\b|degraded|\bsick\b|worker|753|940|187|cổng\s*(8001|8791|3000))/i;

const BRIDGE_PROBE_RE = /(kiểm\s*tra\s*bridge|đo\s*bridge|probe\s*bridge|bridge\s*8001\s*có\s*sống)/i;

function matchCustomModeKeywords(
  textLower: string,
  customModes?: ModeProcessDefinition[]
): ModeProcessDefinition | null {
  if (!customModes || customModes.length === 0) return null;
  const priorityOrder: ResolvedAssistantMode[] = [
    'VERIFY',
    'EXECUTE',
    'PLAN',
    'CREATE',
    'REVIEW',
    'ANALYZE',
    'ASK',
  ];
  for (const modeId of priorityOrder) {
    const spec = customModes.find((m) => m.id === modeId && m.enabled);
    if (!spec) continue;
    for (const kw of spec.triggerKeywords) {
      const k = kw.trim().toLowerCase();
      if (k.length >= 2 && textLower.includes(k)) return spec;
    }
  }
  return null;
}

export function resolveModeByDemand(
  message: string,
  requestedMode: AssistantInteractionMode,
  customModes?: ModeProcessDefinition[]
): DemandRouteResult {
  if (requestedMode !== 'AUTO') {
    return {
      requestedMode,
      resolvedMode: requestedMode,
      reasonVi: `Chế độ ghim thủ công (${requestedMode})`,
      confidence: 'HIGH',
      autoTriggerSkill: null,
    };
  }

  const text = (message || '').trim();
  if (!text) {
    return {
      requestedMode: 'AUTO',
      resolvedMode: 'ASK',
      reasonVi: 'Mặc định hỏi đáp nhanh (ASK)',
      confidence: 'MEDIUM',
      autoTriggerSkill: null,
    };
  }

  if (VERIFY_UI_RE.test(text)) {
    return {
      requestedMode: 'AUTO',
      resolvedMode: 'VERIFY',
      reasonVi: 'Demand yêu cầu review/kiểm thử UI & hệ thống -> bật VERIFY + Tự kiểm thử thật',
      confidence: 'HIGH',
      autoTriggerSkill: 'proactive-audit',
    };
  }

  if (BRIDGE_PROBE_RE.test(text)) {
    return {
      requestedMode: 'AUTO',
      resolvedMode: 'VERIFY',
      reasonVi: 'Demand yêu cầu đo Bridge :8001 -> bật VERIFY + probe-bridge',
      confidence: 'HIGH',
      autoTriggerSkill: 'probe-bridge',
    };
  }

  if (VERIFY_GENERAL_RE.test(text)) {
    return {
      requestedMode: 'AUTO',
      resolvedMode: 'VERIFY',
      reasonVi: 'Demand kiểm định / đối chiếu Expected vs Actual -> bật VERIFY',
      confidence: 'HIGH',
      autoTriggerSkill: 'verify-expected',
    };
  }

  if (EXECUTE_RE.test(text)) {
    return {
      requestedMode: 'AUTO',
      resolvedMode: 'EXECUTE',
      reasonVi: 'Demand hành động / thực thi -> bật EXECUTE (trong trần quyền cho phép)',
      confidence: 'HIGH',
      autoTriggerSkill: null,
    };
  }

  if (PLAN_RE.test(text)) {
    return {
      requestedMode: 'AUTO',
      resolvedMode: 'PLAN',
      reasonVi: 'Demand lập kế hoạch / phân pha -> bật PLAN',
      confidence: 'HIGH',
      autoTriggerSkill: null,
    };
  }

  if (CREATE_RE.test(text)) {
    return {
      requestedMode: 'AUTO',
      resolvedMode: 'CREATE',
      reasonVi: 'Demand soạn tài liệu / báo cáo / checklist -> bật CREATE',
      confidence: 'HIGH',
      autoTriggerSkill: null,
    };
  }

  if (REVIEW_RE.test(text)) {
    return {
      requestedMode: 'AUTO',
      resolvedMode: 'REVIEW',
      reasonVi: 'Demand phản biện / rà điểm chưa ổn -> bật REVIEW',
      confidence: 'HIGH',
      autoTriggerSkill: null,
    };
  }

  if (ANALYZE_RE.test(text)) {
    return {
      requestedMode: 'AUTO',
      resolvedMode: 'ANALYZE',
      reasonVi: 'Demand chẩn đoán nguyên nhân / đối soát số liệu -> bật ANALYZE',
      confidence: 'HIGH',
      autoTriggerSkill: null,
    };
  }

  const customHit = matchCustomModeKeywords(text.toLowerCase(), customModes);
  if (customHit) {
    return {
      requestedMode: 'AUTO',
      resolvedMode: customHit.id,
      reasonVi: `Khớp từ khóa Mode Studio (${customHit.labelVi}) -> bật ${customHit.id}`,
      confidence: 'HIGH',
      autoTriggerSkill: customHit.id === 'VERIFY' ? 'proactive-audit' : null,
    };
  }

  return {
    requestedMode: 'AUTO',
    resolvedMode: 'ASK',
    reasonVi: 'Hỏi đáp nhanh theo ngữ cảnh trang hiện tại -> bật ASK',
    confidence: 'MEDIUM',
    autoTriggerSkill: null,
  };
}

export function parseAiModeDirective(reply: string): ParsedAiModeDirective {
  let cleanReply = reply || '';
  let upgradedToMode: ResolvedAssistantMode | null = null;
  let upgradeReason: string | null = null;
  let suggestedMode: ResolvedAssistantMode | null = null;
  let suggestedReason: string | null = null;

  const autoMatch = cleanReply.match(/\[\[AUTO_SWITCH:([A-Z]+)(?:\|([^\]]*))?\]\]/);
  if (autoMatch) {
    const candidate = autoMatch[1] as ResolvedAssistantMode;
    if (VALID_RESOLVED.has(candidate) && candidate !== 'EXECUTE') {
      upgradedToMode = candidate;
      upgradeReason = (autoMatch[2] || 'AI tự phát hiện nhu cầu sâu hơn').trim();
    }
    cleanReply = cleanReply.replace(autoMatch[0], '').trim();
  }

  const suggestMatch = cleanReply.match(/\[\[SUGGEST_MODE:([A-Z]+)(?:\|([^\]]*))?\]\]/);
  if (suggestMatch) {
    const candidate = suggestMatch[1] as ResolvedAssistantMode;
    if (VALID_RESOLVED.has(candidate)) {
      suggestedMode = candidate;
      suggestedReason = (suggestMatch[2] || 'Đề xuất đổi chế độ phù hợp hơn').trim();
    }
    cleanReply = cleanReply.replace(suggestMatch[0], '').trim();
  }

  return { cleanReply, upgradedToMode, upgradeReason, suggestedMode, suggestedReason };
}

export function formatAutoRouteBadge(
  requestedMode: AssistantInteractionMode,
  resolvedMode?: ResolvedAssistantMode | null
): string {
  if (requestedMode !== 'AUTO') return requestedMode;
  return resolvedMode ? `AUTO → ${resolvedMode}` : 'AUTO';
}

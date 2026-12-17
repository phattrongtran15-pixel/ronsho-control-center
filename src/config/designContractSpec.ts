/**
 * Single Source of Truth for RON AIOS Design System v3.0 & Feature Test Contract v1.
 * Mirrors docs/DESIGN_TOKENS.json (v3.0) and docs/FEATURE_TEST_CONTRACT.json.
 */

export const RON_AIOS_BRAND_TITLE =
  'RON AIOS · MISSION-GOVERNED CAPABILITY OPERATING SYSTEM';
export const RON_AIOS_DESIGN_VERSION = 'v3.0';
export const SETTINGS_SCOPE_PRECEDENCE = [
  'Policy',
  'Session',
  'Project',
  'User',
  'Default',
] as const;

export interface LiveTokenProbeSpec {
  cssVar: string;
  roleVi: string;
  expectedDark: string;
  expectedLight: string;
}

export const LIVE_CSS_TOKEN_SPECS: readonly LiveTokenProbeSpec[] = [
  { cssVar: '--bg-canvas', roleVi: 'Nền trang chính', expectedDark: '#08080A', expectedLight: '#F6F6F2' },
  { cssVar: '--bg-surface', roleVi: 'Nền bề mặt / Thẻ', expectedDark: '#111115', expectedLight: '#FFFFFF' },
  { cssVar: '--bg-elevated', roleVi: 'Bề mặt nổi', expectedDark: '#19191F', expectedLight: '#ECECE6' },
  { cssVar: '--text-primary', roleVi: 'Chữ chính', expectedDark: '#FAFAF8', expectedLight: '#111114' },
  { cssVar: '--text-secondary', roleVi: 'Chữ phụ', expectedDark: '#D0D0C8', expectedLight: '#3F3F46' },
  { cssVar: '--border-hairline', roleVi: 'Viền mảnh 1px', expectedDark: '#26262E', expectedLight: '#D4D4CE' },
  { cssVar: '--accent-primary', roleVi: 'Cam Tín hiệu', expectedDark: '#F97316', expectedLight: '#C2410C' },
  { cssVar: '--accent-kicker', roleVi: 'Nhãn nhấn Kicker', expectedDark: '#FB923C', expectedLight: '#9A3412' },
  { cssVar: '--status-ok', roleVi: 'Trạng thái Khỏe', expectedDark: '#34D399', expectedLight: '#059669' },
  { cssVar: '--status-warn', roleVi: 'Cảnh báo / Stale', expectedDark: '#FBBF24', expectedLight: '#D97706' },
  { cssVar: '--status-danger', roleVi: 'Lỗi / Đóng băng', expectedDark: '#F87171', expectedLight: '#DC2626' },
] as const;

export const THREE_DOMAIN_CONCEPT_MAP = [
  {
    code: 'MIỀN 1 · SYS',
    name: 'System Management (:3000 -> :8001 / :8791)',
    summary: '8 trang điều hành cốt lõi (SYS-01..08) + SC-03B System Arsenal trung thực nguồn (LIVE / STALE / QUERY_ERROR).',
  },
  {
    code: 'MIỀN 2 · AI',
    name: 'AI Workspace (3 Tab + Ghim Sidebar)',
    summary: 'Tab 1 AI Communication (SSE đa hãng, Hội đồng 3/5, GP-07, Pipeline) · Tab 2 Note & Soul 5-Tầng · Tab 3 More (9 thẻ + Ghim).',
  },
  {
    code: 'MIỀN 3 · PRJ',
    name: 'Project & Assets (MR-01) + Unified Settings (MR-02)',
    summary: 'Dự án sống + hộp Chưa phân loại, tài sản, phiên bản, biên lai GP-07, bài học và mở lại trực tiếp Work/Session.',
  },
] as const;

export const FIVE_V01_AUDIT_POINTS = [
  { id: 'AUD-01', title: 'M16 Self-Health', rule: 'Tách probe thật vs MOCK_SIMULATED; 0 mẫu thật -> NO_DATA & tỷ lệ trống (—); tách kết nối / quyền / kết quả.' },
  { id: 'AUD-02', title: 'System Arsenal SC-03B', rule: 'Bỏ LIVE cứng; lỗi/mất nguồn -> STALE (kèm mốc đọc tốt cuối) hoặc QUERY_ERROR & khóa nút chạy thử.' },
  { id: 'AUD-03', title: 'Quyền nghiệm thu', rule: 'Tách receipt / readback / GP-07 (CODEX_EXEC) / ACCEPTED duy nhất thuộc anh Ron (0 tự chốt).' },
  { id: 'AUD-04', title: 'Adapter Contract v3.0', rule: 'Đồng bộ 1 chuẩn duy nhất giữa governance/contracts và app khớp phản hồi thật Bridge :8001.' },
  { id: 'AUD-05', title: 'Settings 22 & Runbook', rule: 'Xóa sạch cổng cũ :8814; kiểm chứng đủ 22 mục Settings (đọc, ghi, tải lại, khôi phục).' },
] as const;

export const THIRTEEN_ACCEPTANCE_CASES = [
  { id: 'TC-01', name: 'Nguồn mô phỏng', expected: 'MOCK_SIMULATED tách riêng; healthy thật = 0 -> NO_DATA (—).' },
  { id: 'TC-02', name: 'Mất nguồn Arsenal', expected: 'Đổi sang STALE (mốc đọc tốt cuối) hoặc QUERY_ERROR + khóa chạy thử.' },
  { id: 'TC-03', name: 'Bridge còn công cụ lỗi', expected: 'Cô lập TOOL_EXEC_ERROR tại thẻ công cụ, không sập toàn trang.' },
  { id: 'TC-04', name: 'Không AI', expected: 'Báo NO_AI_AVAILABLE rõ ràng, không treo UI hoặc bịa phản hồi.' },
  { id: 'TC-05', name: 'Cô lập lỗi', expected: 'ErrorBoundary theo miền; lỗi cục bộ không ảnh hưởng 3 Miền & Settings.' },
  { id: 'TC-06', name: 'Khóa ghi', expected: 'Kill-Switch 423 & READ_ONLY_FALLBACK chặn ghi tuyệt đối (Fail-Closed).' },
  { id: 'TC-07', name: 'Giao lại', expected: 'Hủy run_id/client_run_id và giao lại trên Chat, DLQ & Parallel Branch.' },
  { id: 'TC-08', name: 'Hàng đợi', expected: 'Tách riêng Verifier Queue, Deferred Queue và DLQ khỏi tổng Work.' },
  { id: 'TC-09', name: 'Đổi phiên', expected: 'Đổi phiên/nhánh Git không rò lịch sử; mở lại phiên xuyên Miền 3 -> Miền 2.' },
  { id: 'TC-10', name: 'Thêm và gỡ module', expected: 'Ghim/Bỏ ghim từ More lên Sidebar Miền 2, bền vững sau reload.' },
  { id: 'TC-11', name: 'Settings và phục hồi', expected: 'Ưu tiên Policy > Session > Project > User > Default trên đủ 22 mục.' },
  { id: 'TC-12', name: 'Quyền nghiệm thu', expected: 'AI <= DONE; CODEX_EXEC -> VERIFIED; chỉ anh Ron chốt ACCEPTED.' },
  { id: 'TC-13', name: 'Dấu vết xuyên miền', expected: 'Liên thông WRK-*, session_id và VRF-* xuyên suốt 3 Miền.' },
] as const;

export const DESIGN_BAN_RULES = [
  '0% iframe trên toàn bộ 3 Miền (:3000 gọi trực tiếp proxy :8791 & :8001).',
  '100% biến CSS (--bg-*, --text-*, --border-*, --accent-*, --status-*, --data-*); cấm mã hex cứng.',
  'Cấm chữ xám tối cố định trên Dark Mode và cấm viền trắng mờ cứng.',
  'Phông chuẩn Plus Jakarta Sans + JetBrains Mono (tabular-nums); mỗi tệp mới <= 300 SLOC.',
] as const;

export function buildAiContractCopyText(): string {
  const lines = [
    `# ${RON_AIOS_BRAND_TITLE} (${RON_AIOS_DESIGN_VERSION})`,
    `Precedence MR-02: ${SETTINGS_SCOPE_PRECEDENCE.join(' > ')}`,
    'Viewports: Desktop 1440x900 | Mobile 390x844 (min-touch 44px, 0 horizontal overflow)',
    'Rules:',
    ...DESIGN_BAN_RULES.map((r) => `- ${r}`),
    '3 Domains:',
    ...THREE_DOMAIN_CONCEPT_MAP.map((d) => `- ${d.code}: ${d.name} — ${d.summary}`),
    '13 Test Contract Cases:',
    ...THIRTEEN_ACCEPTANCE_CASES.map((c) => `- ${c.id} (${c.name}): ${c.expected}`),
  ];
  return lines.join('\n');
}

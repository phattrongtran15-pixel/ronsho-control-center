export type SubTab = 'chessboard' | 'llm' | 'sessions' | 'truth' | 'dictionary' | 'stream' | 'audit';

export const fmtNum = (n: unknown) => Number(n || 0).toLocaleString('vi-VN');

export function platformLabel(p: string): string {
  if (p === 'gemini') return 'Gemini Web';
  if (p === 'chatgpt') return 'ChatGPT';
  if (p === 'ai_studio') return 'AI Studio';
  return p || 'Khác';
}

export function parseModelMeta(rawModel: string): { known: boolean; name: string; reasoning: string | null } {
  const cleaned = (rawModel || '').trim().replace(/^models\//i, '');
  const low = cleaned.toLowerCase();
  if (!cleaned || low === 'gemini-web' || low === 'gemini-aistudio' || low === 'unknown') {
    return { known: false, name: 'Chưa rõ trong DB', reasoning: null };
  }
  let reasoning: string | null = null;
  let base = cleaned;
  if (low.includes('thinking')) {
    reasoning = 'Thinking';
    base = cleaned.replace(/-?thinking/i, '');
  } else if (low.endsWith('-pro')) {
    reasoning = 'Pro';
    base = cleaned.replace(/-pro$/i, '');
  } else if (low.includes('instant')) {
    reasoning = 'Instant';
    base = cleaned.replace(/-?instant/i, '');
  } else if (low.includes('mini')) {
    reasoning = 'Mini';
  }
  return { known: true, name: base || cleaned, reasoning };
}

export function formatDateAndAge(bucket: string): { dateStr: string; ageStr: string } {
  if (!bucket || bucket.length < 10) return { dateStr: '—', ageStr: '—' };
  const datePart = bucket.slice(0, 10);
  const hourPart = bucket.length >= 13 ? bucket.slice(11, 13) : '';
  const [y, m, d] = datePart.split('-');
  const dateStr = y && m && d ? `${d}/${m}/${y}${hourPart ? ` · ${hourPart}h` : ''}` : bucket;
  const parsed = new Date(`${datePart}T${hourPart || '00'}:00:00+07:00`);
  if (Number.isNaN(parsed.getTime())) return { dateStr, ageStr: '—' };
  const diffDays = Math.max(0, Math.floor((Date.now() - parsed.getTime()) / 86_400_000));
  const ageStr = diffDays === 0 ? 'Hôm nay' : `${diffDays} ngày`;
  return { dateStr, ageStr };
}

export function dominoBadge(kind: string): { cls: string; label: string; short: string } {
  switch ((kind || '').toUpperCase()) {
    case 'SUPERSEDES':
      return { cls: 'bg-orange-500/15 text-orange-300 border-orange-500/40', label: 'Thay thế trực tiếp (SUPERSEDES)', short: 'Thay thế' };
    case 'REINFORCES':
      return { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', label: 'Hội tụ / Củng cố (REINFORCES)', short: 'Hội tụ' };
    case 'EXTENDS':
      return { cls: 'bg-teal-500/15 text-teal-300 border-teal-500/40', label: 'Mở rộng / Kế thừa (EXTENDS)', short: 'Mở rộng' };
    case 'CONTRADICTS':
      return { cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40', label: 'Mâu thuẫn trạng thái (CONTRADICTS)', short: 'Mâu thuẫn' };
    case 'ANTAGONIZES':
      return { cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40', label: 'Đối kháng trực diện (ANTAGONIZES)', short: 'Đối kháng' };
    case 'CASCADES_TO':
      return { cls: 'bg-violet-500/15 text-violet-300 border-violet-500/40', label: 'Lan truyền Domino / Cánh bướm (CASCADES_TO)', short: 'Lan truyền' };
    default:
      return { cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35', label: 'Đồng thuận (CONSISTENT)', short: 'Đồng thuận' };
  }
}

export const TAB_GUIDE: Record<SubTab, string> = {
  chessboard: 'Bàn cờ Sự thật (Gen-4.0): 10 Core Blocks (B01-B10) + 6 Trụ cột, Kho Ý tưởng 4 cột và Sổ Phát ngôn & Mâu thuẫn.',
  llm: 'Gen-3 LLM Semantic Interpreter: Doc va dien giai tung phien chat qua Tram Phu Free-Tier (0 quota chinh), trich xuat chu the ngu nghia va su co mo thuc te.',
  sessions: 'Danh sách phiên chat gắn kèm ngày trao đổi, số ngày cách hiện tại, tin/lượt qua lại, model thực & Work ID liên kết từ SYS-02. Bấm vào dòng để mở cột chi tiết bên phải mà không mất nhịp trang chính.',
  truth: 'Hiện trạng Sự thật (Current State): Mỗi đối tượng chuẩn AAAA-NNNN chỉ hiện 1 dòng đại diện trạng thái đang hiệu lực hiện tại, độ hội tụ lưới, Work ID xử lý và số lần biến đổi. Bấm vào dòng để xem toàn bộ tiến hóa ở cột phải.',
  stream: 'Dòng sự kiện liên hoàn & Tương tác Domino: Gộp chuỗi Supply–Demand (Ai → Làm gì → Đối tượng → Trạng thái sau) và Ma trận Domino / Cánh bướm vào 1 không gian chung. Hỗ trợ chuyển đổi Bảng ↔ Thẻ bài ↔ Đồ thị Hội tụ Lưới.',
  dictionary: 'Từ điển 3 chiều (Thực thể × Thuộc tính × Phạm vi): Quản lý Đè, Tách nhánh song song, Gộp, Ghim Chủ quyền & cảm biến soi lệch ổ cứng/port.',
  audit: 'Nhật ký Diff: Sổ cái tự ghi (SQLite Trigger) mọi lần máy vô hiệu hóa sự thật cũ hoặc cộng thêm điểm hội tụ bằng chứng.',
};

export interface EntityTypeFacet {
  type: string;
  code: string;
  count: number;
}

export function entityTypeBadge(code: string): { cls: string; code: string } {
  const c = (code || 'GEN').toUpperCase();
  switch (c) {
    case 'ARCH': return { cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40', code: 'ARCH' };
    case 'INFRA': return { cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40', code: 'INFRA' };
    case 'QA': return { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', code: 'QA' };
    case 'LAW': return { cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40', code: 'LAW' };
    case 'OPS': return { cls: 'bg-sky-500/15 text-sky-300 border-sky-500/40', code: 'OPS' };
    case 'PRJ': return { cls: 'bg-orange-500/15 text-orange-300 border-orange-500/40', code: 'PRJ' };
    case 'SOP': return { cls: 'bg-violet-500/15 text-violet-300 border-violet-500/40', code: 'SOP' };
    case 'MOD': return { cls: 'bg-teal-500/15 text-teal-300 border-teal-500/40', code: 'MOD' };
    case 'FLOW': return { cls: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/40', code: 'FLOW' };
    case 'ISS': case 'DEF': return { cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40', code: c };
    default: return { cls: 'bg-slate-700/60 text-slate-300 border-slate-600/60', code: c };
  }
}

export function stateBadge(state: string): { cls: string; label: string } {
  switch ((state || '').toUpperCase()) {
    case 'LIVE_VERIFIED': case 'ACCEPTED': return { cls: 'border-teal-400/50 bg-teal-500/15 text-teal-200', label: 'Đã kiểm chứng' };
    case 'ACTIVE': return { cls: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300', label: 'Đang chạy' };
    case 'ACTIVE_UNVERIFIED': return { cls: 'border-sky-500/40 bg-sky-500/15 text-sky-200', label: 'Chưa kiểm chứng' };
    case 'HOLD': case 'BLOCKED': return { cls: 'border-amber-500/45 bg-amber-500/15 text-amber-300', label: 'Tạm khóa (HOLD)' };
    case 'NEEDS_TRIAGE': return { cls: 'border-rose-500/50 bg-rose-500/15 text-rose-300', label: 'Cần xử lý' };
    case 'ROLLED_BACK': case 'RETIRED': return { cls: 'border-slate-600 bg-slate-800 text-slate-400', label: 'Đã thu hồi' };
    default: return { cls: 'border-slate-600 bg-slate-800 text-slate-300', label: state || '—' };
  }
}

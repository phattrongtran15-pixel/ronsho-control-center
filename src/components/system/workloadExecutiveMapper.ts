export type ExecutiveTone = 'GREEN' | 'AMBER' | 'RED' | 'SKY';

export interface CompactJobTitle {
  tag: string | null;
  shortTitle: string;
  fullTitle: string;
}

export interface TranslatedWorkLifecycle {
  labelVi: string;
  badgeClass: string;
  stageNum: 1 | 2 | 3 | 4;
  isDone: boolean;
  isVerified: boolean;
  isAccepted: boolean;
}

export interface HumanizedStep {
  actionVi: string;
  subjectVi: string;
  category: 'SURVEY' | 'BUILD' | 'VERIFY' | 'COMMIT' | 'GOVERN' | 'OPS';
  isTempScript: boolean;
}

export interface DiagnosedIncident {
  stepNum: number;
  bucket: 'INFRA_GATE' | 'SKILL_CONTEXT' | 'AI_REWORK';
  summaryVi: string;
  resolvedLater: boolean;
  tool: string;
}

export interface ExecutiveVerdict {
  tone: ExecutiveTone;
  headline: string;
  detail: string;
  nextAction: string;
}

export function parseCompactJobTitle(rawTitle: string): CompactJobTitle {
  const full = (rawTitle || '').replace(/\s+/g, ' ').trim();
  if (!full) {
    return { tag: null, shortTitle: 'Nhiệm vụ chưa đặt tên', fullTitle: '' };
  }

  let rest = full;
  let tag: string | null = null;

  // Extract leading [TAG ...] prefix
  const bracketMatch = rest.match(/^\[([^\]]+)\]\s*(.*)$/);
  if (bracketMatch) {
    const rawTag = bracketMatch[1].trim();
    const parts = rawTag.split(/\s+/);
    tag = parts[0].length <= 12 ? parts[0] : rawTag.slice(0, 12);
    rest = bracketMatch[2].trim() || rawTag;
  }

  // Remove parenthetical descriptions (complete or truncated at the end)
  rest = rest.replace(/\s*\([^)]*\)/g, '').replace(/\s*\([^)]*$/g, '').trim();

  // Remove trailing punctuation or dangling connectors
  rest = rest.replace(/[\s,.:;\-–—&+]+$/, '').trim();

  // Cap concise title length for single-line executive scan
  const shortTitle = rest.length > 68 ? `${rest.slice(0, 65).trim()}…` : rest || full;

  return { tag, shortTitle, fullTitle: full };
}

export function isTempScriptPath(path: string): boolean {
  const norm = path.replace(/\\/g, '/').toLowerCase().trim();
  if (!norm) return false;
  return (
    norm.includes('runtime/tmp/') ||
    norm.includes('/tmp/patch_') ||
    norm.startsWith('tmp/') ||
    /patch_[a-z0-9_]+\.py$/.test(norm)
  );
}

export function detectProductScope(path: string): string | null {
  const norm = path.replace(/\\/g, '/').trim();
  if (!norm || isTempScriptPath(norm)) return null;
  const prodMatch = norm.match(/products\/([^/]+)/i);
  if (prodMatch) return prodMatch[1];
  const featMatch = norm.match(/features\/([^/]+)/i);
  if (featMatch) return `features/${featMatch[1]}`;
  if (norm.startsWith('core/') || norm.includes('/core/')) return 'AIOS Core';
  if (norm.startsWith('governance/') || norm.includes('/governance/')) return 'Governance';
  if (norm.startsWith('docs/') || norm.includes('/docs/')) return 'Docs';
  return null;
}

export function extractRealProductPathsFromCommand(cmdText: string): string[] {
  if (!cmdText) return [];
  const found = new Set<string>();
  const regex = /(?:products|features|core|governance|docs|src)\/[a-zA-Z0-9_./-]+\.(?:tsx|ts|py|md|json|css|html)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(cmdText)) !== null) {
    const p = m[0];
    if (!isTempScriptPath(p)) {
      found.add(p);
    }
  }
  return Array.from(found);
}

export function shortFileName(path: string): string {
  const clean = path.replace(/\\/g, '/').trim();
  if (!clean) return '';
  const parts = clean.split('/').filter(Boolean);
  if (parts.length <= 2) return clean;
  return `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
}

export function humanizeOperationStep(
  tool: string,
  act: string,
  target: string
): HumanizedStep {
  const t = (tool || '').toLowerCase();
  const a = (act || '').toUpperCase();
  const tgt = (target || '').trim();
  const lowTgt = tgt.toLowerCase();

  if (t === 'bind_work') {
    return {
      actionVi: 'Mở Job',
      subjectVi: tgt ? parseCompactJobTitle(tgt).shortTitle : 'Khởi tạo ca thực thi',
      category: 'GOVERN',
      isTempScript: false,
    };
  }

  if (t === 'record_verification' || t === 'run_one_click_verify_all') {
    return {
      actionVi: 'Kiểm định',
      subjectVi: tgt || 'Kiểm định tổng thể',
      category: 'VERIFY',
      isTempScript: false,
    };
  }

  if (t === 'git_control' || (t === 'execute_command' && (lowTgt.includes('git commit') || lowTgt.includes('git add') || lowTgt.includes("'commit'")))) {
    const realPaths = extractRealProductPathsFromCommand(tgt);
    return {
      actionVi: 'Lưu bản',
      subjectVi:
        realPaths.length > 0
          ? realPaths.map(shortFileName).slice(0, 2).join(', ')
          : 'Git commit',
      category: 'COMMIT',
      isTempScript: false,
    };
  }

  if (
    t === 'execute_command' &&
    (lowTgt.includes('tsc') ||
      lowTgt.includes('vite build') ||
      lowTgt.includes('npm run build') ||
      lowTgt.includes('pytest') ||
      lowTgt.includes('unittest') || lowTgt.includes('py_compile') || lowTgt.includes('verify'))
  ) {
    return {
      actionVi: 'Kiểm tra',
      subjectVi: lowTgt.includes('tsc') && lowTgt.includes('build')
        ? 'TypeScript + Build'
        : lowTgt.includes('pytest') || lowTgt.includes('test')
          ? 'Kiểm thử tự động'
          : 'Biên dịch & Build',
      category: 'VERIFY',
      isTempScript: false,
    };
  }

  if (t === 'execute_command' && (lowTgt.includes('patch_') || lowTgt.includes('runtime/tmp'))) {
    return {
      actionVi: 'Cập nhật',
      subjectVi: 'Kịch bản tạm',
      category: 'BUILD',
      isTempScript: true,
    };
  }

  if (t === 'execute_command' && (lowTgt.includes('python.exe') || lowTgt.includes('ron-sho mcp bridge'))) { const m = tgt.match(/([a-zA-Z0-9_-]+\.py)\b/i); return { actionVi: 'Vận hành', subjectVi: m ? 'Chạy ' + m[1] : 'Xử lý tác vụ Python nội bộ', category: 'OPS', isTempScript: false }; }

  if (t === 'write_file' || t === 'edit_block' || t === 'move_file' || a === 'CODE' || a === 'DOC') {
    const isTmp = isTempScriptPath(tgt);
    return {
      actionVi: isTmp ? 'Tạm' : t === 'write_file' ? 'Cập nhật' : 'Chỉnh sửa',
      subjectVi: tgt ? shortFileName(tgt) : 'Tệp sản phẩm',
      category: 'BUILD',
      isTempScript: isTmp,
    };
  }

  if (
    t === 'read_file' ||
    t === 'multi_read' ||
    t === 'bounded_search' ||
    t === 'list_directory' ||
    t === 'execute_batch' ||
    t === 'context_bundle' ||
    a === 'READ'
  ) {
    return {
      actionVi: t === 'multi_read' ? 'Đối chiếu' : 'Khảo sát',
      subjectVi: tgt ? shortFileName(tgt) : 'Đọc nhiều tệp',
      category: 'SURVEY',
      isTempScript: false,
    };
  }

  if (t === 'delete_file') {
    return {
      actionVi: 'Dọn tệp tạm',
      subjectVi: tgt ? shortFileName(tgt) : 'Xóa tệp',
      category: 'OPS',
      isTempScript: isTempScriptPath(tgt),
    };
  }

  return {
    actionVi: 'Vận hành',
    subjectVi: tgt ? (tgt.length > 56 ? `${tgt.slice(0, 54)}…` : tgt) : tool || 'Lệnh hệ thống',
    category: 'OPS',
    isTempScript: isTempScriptPath(tgt),
  };
}

export function translateWorkLifecycle(
  rawStatus: string,
  isUnbound: boolean,
  hasGp07Pass: boolean,
  hasCleanDeliveryFinish: boolean,
  hasRunningStep: boolean
): TranslatedWorkLifecycle {
  if (isUnbound) {
    return {
      labelVi: 'Chưa gắn Job',
      badgeClass: 'border-amber-500/40 bg-amber-500/10 text-amber-400',
      stageNum: 1,
      isDone: false,
      isVerified: false,
      isAccepted: false,
    };
  }

  const st = (rawStatus || '').toUpperCase();
  if (st === 'ACCEPTED' || st === 'SHIPPED' || st === 'CLOSED') {
    return {
      labelVi: 'Đã chốt',
      badgeClass: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-400',
      stageNum: 4,
      isDone: true,
      isVerified: true,
      isAccepted: true,
    };
  }
  if (st === 'VERIFIED' || hasGp07Pass) {
    return {
      labelVi: 'Đã GP-07 · Chờ chốt',
      badgeClass: 'border-sky-500/45 bg-sky-500/15 text-sky-400',
      stageNum: 3,
      isDone: true,
      isVerified: true,
      isAccepted: false,
    };
  }
  if (st === 'DONE' || (!hasRunningStep && hasCleanDeliveryFinish)) {
    return {
      labelVi: 'Đã xong · Chờ GP-07',
      badgeClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400',
      stageNum: 2,
      isDone: true,
      isVerified: false,
      isAccepted: false,
    };
  }
  if (hasRunningStep) {
    return {
      labelVi: 'Đang chạy',
      badgeClass: 'border-amber-500/45 bg-amber-500/15 text-amber-400',
      stageNum: 1,
      isDone: false,
      isVerified: false,
      isAccepted: false,
    };
  }
  return {
    labelVi: 'Đang làm',
    badgeClass: 'border-sky-500/35 bg-sky-500/10 text-sky-400',
    stageNum: 1,
    isDone: false,
    isVerified: false,
    isAccepted: false,
  };
}

export function summarizeIncidentVi(
  bucket: 'INFRA_GATE' | 'SKILL_CONTEXT' | 'AI_REWORK',
  tool: string,
  status: string,
  errMsg: string
): string {
  const low = `${status} ${errMsg}`.toLowerCase();
  if (bucket === 'INFRA_GATE') {
    if (low.includes('lease')) return 'Xung đột khóa ca (Lease)';
    if (low.includes('policy') || status === 'BLOCKED') return 'Bị cổng an toàn chặn';
    if (low.includes('timeout')) return 'Quá thời gian phản hồi';
    return 'Lỗi kết nối hạ tầng';
  }
  if (bucket === 'SKILL_CONTEXT') {
    return `Thiếu ngữ cảnh / sai đường dẫn (${tool})`;
  }
  if (tool === 'execute_command') {
    return 'Lỗi kiểm tra / đóng gói';
  }
  return `Lỗi thao tác (${tool})`;
}

export function buildExecutiveVerdict(params: {
  isUnbound: boolean;
  lifecycle: TranslatedWorkLifecycle;
  productFilesCount: number;
  unresolvedIncidents: number;
  resolvedIncidents: number;
  hasRunning: boolean;
  mixedScopes: string[];
}): ExecutiveVerdict {
  const { isUnbound, lifecycle, productFilesCount, unresolvedIncidents, hasRunning } = params;
  if (isUnbound) {
    return { tone: 'AMBER', headline: 'Chưa gắn Job', detail: `${productFilesCount} tệp`, nextAction: 'Rà soát' };
  }
  if (hasRunning) {
    return { tone: 'SKY', headline: 'Đang chạy', detail: `${productFilesCount} tệp`, nextAction: 'Chờ hoàn tất' };
  }
  if (unresolvedIncidents > 0) {
    return { tone: 'RED', headline: `${unresolvedIncidents} lỗi tồn đọng`, detail: `${productFilesCount} tệp`, nextAction: 'Xử lý lỗi' };
  }
  if (lifecycle.isAccepted) {
    return { tone: 'GREEN', headline: 'Đã chốt', detail: `${productFilesCount} tệp`, nextAction: 'Lưu hồ sơ' };
  }
  if (lifecycle.isVerified) {
    return { tone: 'SKY', headline: 'Đã GP-07', detail: `${productFilesCount} tệp`, nextAction: 'Chờ chốt' };
  }
  if (lifecycle.isDone) {
    return { tone: 'GREEN', headline: 'Đã xong', detail: `${productFilesCount} tệp`, nextAction: 'Kiểm định GP-07' };
  }
  return { tone: 'AMBER', headline: 'Đang làm', detail: `${productFilesCount} tệp`, nextAction: 'Hoàn thiện' };
}

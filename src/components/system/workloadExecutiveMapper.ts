export type ExecutiveTone = 'GREEN' | 'AMBER' | 'RED' | 'SKY';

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
      actionVi: 'Mở phiếu giao việc (Work ID)',
      subjectVi: tgt ? tgt.slice(0, 72) : 'Khởi tạo ca thực thi',
      category: 'GOVERN',
      isTempScript: false,
    };
  }

  if (t === 'record_verification' || t === 'run_one_click_verify_all') {
    return {
      actionVi: 'Chạy kiểm định chất lượng (GP-07)',
      subjectVi: tgt || 'Kiểm định tổng thể hệ thống',
      category: 'VERIFY',
      isTempScript: false,
    };
  }

  if (t === 'git_control' || (t === 'execute_command' && (lowTgt.includes('git commit') || lowTgt.includes('git add')))) {
    const realPaths = extractRealProductPathsFromCommand(tgt);
    return {
      actionVi: 'Lưu phiên bản sản phẩm (Git Commit)',
      subjectVi:
        realPaths.length > 0
          ? realPaths.map(shortFileName).slice(0, 2).join(', ')
          : 'Đóng gói & lưu thay đổi vào kho mã nguồn',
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
      lowTgt.includes('unittest'))
  ) {
    return {
      actionVi: 'Kiểm tra kỹ thuật & Đóng gói bản chạy',
      subjectVi: lowTgt.includes('tsc') && lowTgt.includes('build')
        ? 'Kiểm tra TypeScript + Build giao diện'
        : lowTgt.includes('pytest') || lowTgt.includes('test')
          ? 'Chạy bộ kiểm thử tự động'
          : 'Kiểm tra biên dịch & đóng gói',
      category: 'VERIFY',
      isTempScript: false,
    };
  }

  if (t === 'execute_command' && (lowTgt.includes('patch_') || lowTgt.includes('runtime/tmp'))) {
    return {
      actionVi: 'Áp dụng bản cập nhật mã nguồn',
      subjectVi: 'Chạy kịch bản cập nhật tự động (tạm thời)',
      category: 'BUILD',
      isTempScript: true,
    };
  }

  if (t === 'write_file' || t === 'edit_block' || t === 'move_file' || a === 'CODE' || a === 'DOC') {
    const isTmp = isTempScriptPath(tgt);
    return {
      actionVi: isTmp
        ? 'Tạo kịch bản cập nhật tạm thời'
        : t === 'write_file'
          ? 'Tạo mới / cập nhật sản phẩm'
          : 'Chỉnh sửa sản phẩm',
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
      actionVi: t === 'multi_read' ? 'Đọc đối chiếu & xác thực SHA-256' : 'Khảo sát dữ liệu & mã nguồn',
      subjectVi: tgt ? shortFileName(tgt) : 'Kiểm tra nhiều tệp đồng loạt',
      category: 'SURVEY',
      isTempScript: false,
    };
  }

  if (t === 'delete_file') {
    return {
      actionVi: 'Dọn dẹp tệp tạm',
      subjectVi: tgt ? shortFileName(tgt) : 'Xóa tệp không còn dùng',
      category: 'OPS',
      isTempScript: isTempScriptPath(tgt),
    };
  }

  return {
    actionVi: 'Thao tác vận hành hệ thống',
    subjectVi: tgt ? (tgt.length > 68 ? `${tgt.slice(0, 68)}…` : tgt) : tool || 'Lệnh hệ thống',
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
      labelVi: 'Ngoài luồng (Chưa gắn Work)',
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
      labelVi: 'Đã chốt duyệt',
      badgeClass: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-400',
      stageNum: 4,
      isDone: true,
      isVerified: true,
      isAccepted: true,
    };
  }
  if (st === 'VERIFIED' || hasGp07Pass) {
    return {
      labelVi: 'Đã kiểm định GP-07 · Chờ anh chốt',
      badgeClass: 'border-sky-500/45 bg-sky-500/15 text-sky-400',
      stageNum: 3,
      isDone: true,
      isVerified: true,
      isAccepted: false,
    };
  }
  if (st === 'DONE' || (!hasRunningStep && hasCleanDeliveryFinish)) {
    return {
      labelVi: 'Đã xong bản dựng · Chờ GP-07',
      badgeClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400',
      stageNum: 2,
      isDone: true,
      isVerified: false,
      isAccepted: false,
    };
  }
  if (hasRunningStep) {
    return {
      labelVi: 'AI đang thực thi',
      badgeClass: 'border-amber-500/45 bg-amber-500/15 text-amber-400',
      stageNum: 1,
      isDone: false,
      isVerified: false,
      isAccepted: false,
    };
  }
  if (st === 'HOLD_PENDING' || st === 'PENDING') {
    return {
      labelVi: 'Đang thực hiện · Chờ chuyển bước',
      badgeClass: 'border-amber-500/40 bg-amber-500/10 text-amber-400',
      stageNum: 1,
      isDone: false,
      isVerified: false,
      isAccepted: false,
    };
  }
  return {
    labelVi: 'Đang triển khai',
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
    if (low.includes('lease')) return 'Xung đột khóa ca làm việc (Lease) — cần gia hạn hoặc gắn phiếu mới.';
    if (low.includes('policy') || status === 'BLOCKED') return 'Bị cổng an toàn hệ thống chặn thao tác ngoài phạm vi cho phép.';
    if (low.includes('timeout')) return 'Quá thời gian phản hồi từ hệ thống cục bộ.';
    return 'Vướng kết nối hạ tầng hoặc quyền truy cập cổng Bridge.';
  }
  if (bucket === 'SKILL_CONTEXT') {
    return `Không tìm thấy đúng tệp hoặc đoạn dữ liệu cần xử lý khi chạy ${tool}.`;
  }
  if (tool === 'execute_command') {
    return 'Lệnh kiểm tra/đóng gói trả về lỗi kỹ thuật ở lần chạy này.';
  }
  return `Thao tác ${tool} gặp lỗi thực thi và phải xử lý lại.`;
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
  const {
    isUnbound,
    lifecycle,
    productFilesCount,
    unresolvedIncidents,
    resolvedIncidents,
    hasRunning,
    mixedScopes,
  } = params;

  const scopeNote =
    mixedScopes.length > 1
      ? ` Lưu ý: Có dấu hiệu lẫn thao tác của ${mixedScopes.length} dự án (${mixedScopes.join(' & ')}).`
      : '';

  if (isUnbound) {
    return {
      tone: 'AMBER',
      headline: 'Nhóm thao tác rời chưa gắn phiếu công việc (Work ID)',
      detail: `Ghi nhận ${productFilesCount} tệp sản phẩm bị chạm ngoài luồng.${scopeNote}`,
      nextAction: 'Rà soát nhanh nếu cần gom vào một đề bài chính thức',
    };
  }

  if (hasRunning) {
    return {
      tone: 'SKY',
      headline: 'AI đang trực tiếp thực thi nhiệm vụ này',
      detail: `Đã cập nhật ${productFilesCount} sản phẩm chính · ${resolvedIncidents} sự cố đã tự khắc phục.${scopeNote}`,
      nextAction: 'Chờ AI chạy xong bước hiện tại để chốt kết quả',
    };
  }

  if (unresolvedIncidents > 0) {
    return {
      tone: 'RED',
      headline: `Cần chú ý: Còn ${unresolvedIncidents} sự cố chưa được khắc phục sau bước cuối`,
      detail: `Đầu ra hiện có ${productFilesCount} sản phẩm chính · ${resolvedIncidents} lỗi trước đó đã vượt qua.${scopeNote}`,
      nextAction: 'Xem mục Chẩn đoán bên dưới hoặc mở Log 14 cột để xử lý dứt điểm',
    };
  }

  if (lifecycle.isAccepted) {
    return {
      tone: 'GREEN',
      headline: 'Nhiệm vụ đã hoàn tất và được anh Ron chốt duyệt',
      detail: `Hoàn thiện ${productFilesCount} sản phẩm chính · 0 rủi ro tồn đọng.${scopeNote}`,
      nextAction: 'Có thể xuất Báo cáo .MD để lưu hồ sơ kế thừa',
    };
  }

  if (lifecycle.isVerified) {
    return {
      tone: 'SKY',
      headline: 'Đã vượt qua kiểm định độc lập GP-07 — Sẵn sàng chốt duyệt',
      detail: `Đầu ra gồm ${productFilesCount} sản phẩm chính · ${resolvedIncidents > 0 ? `${resolvedIncidents} sự cố giữa ca đã khắc phục sạch.` : 'Chạy sạch từ đầu đến cuối.'}${scopeNote}`,
      nextAction: 'Anh Ron xem kết quả & bấm duyệt CHỐT (ACCEPT) trong Inspector',
    };
  }

  if (lifecycle.isDone) {
    return {
      tone: 'GREEN',
      headline: 'AI đã dựng xong, kiểm tra đạt & lưu phiên bản sạch',
      detail: `Đầu ra gồm ${productFilesCount} sản phẩm chính · ${resolvedIncidents > 0 ? `${resolvedIncidents} lỗi nhỏ giữa ca đã được tự khắc phục.` : 'Không phát sinh lỗi tồn đọng.'}${scopeNote}`,
      nextAction: 'Chuyển sang bước kiểm định độc lập GP-07 hoặc xuất Báo cáo .MD',
    };
  }

  return {
    tone: 'AMBER',
    headline: 'Nhiệm vụ đang triển khai dở hoặc chờ hoàn thiện bước kiểm tra cuối',
    detail: `Đã chạm ${productFilesCount} sản phẩm chính · ${resolvedIncidents} sự cố đã xử lý.${scopeNote}`,
    nextAction: 'Tiếp tục hoàn thiện bản dựng hoặc chạy kiểm tra đóng gói',
  };
}

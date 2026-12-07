import type { ModuleId } from '../../types/controlCenter';

export type ExecutiveHeroTone = 'nominal' | 'accent' | 'alert';
export type ExecutivePillarTone = 'nominal' | 'accent' | 'alert' | 'neutral';

export interface ExecutiveHeroPillarModel {
  id: 'bridge' | 'works' | 'approvals' | 'integrity';
  label: string;
  value: string;
  tone: ExecutivePillarTone;
  targetModule: ModuleId;
}

export interface ExecutiveHeroMetaLabel {
  shortLabel: string;
  fullValue: string;
}

export interface ExecutiveSourceRevision {
  label: string;
  value: string;
  copyable?: string;
  isGitSha: boolean;
}

export interface ExecutiveHeroInput {
  locale: 'vi' | 'en';
  isDemo: boolean;
  pulseIsHealthy: boolean;
  pulseStatusLabel: string;
  p0Count: number;
  needsRon: number | null;
  totalWorks: number | null;
  openVerifierQueue: number | null;
  totalBlocks: number | null;
  driftBlocksCount: number;
}

export interface ExecutiveHeroModel {
  statusLabel: string;
  statusTone: ExecutiveHeroTone;
  verdictTitle: string;
  verdictBody: string;
  pillars: ExecutiveHeroPillarModel[];
}

function fmtCount(val: number | null): string {
  return typeof val === 'number' && Number.isFinite(val) ? String(val) : 'UNKNOWN';
}

/**
 * Formats a raw vault host string (Windows path, POSIX path, or HTTPS URL)
 * into a concise executive-readable label while retaining the exact full value
 * for hover tooltips.
 */
export function formatVaultNodeLabel(rawHost: string | null | undefined): ExecutiveHeroMetaLabel {
  const trimmed = (rawHost ?? '').trim();
  if (!trimmed) {
    return { shortLabel: 'UNKNOWN', fullValue: '' };
  }

  // HTTP/HTTPS URL -> extract clean hostname (and port if explicit)
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return {
        shortLabel: parsed.host || trimmed,
        fullValue: trimmed,
      };
    } catch {
      return { shortLabel: trimmed, fullValue: trimmed };
    }
  }

  // Windows or POSIX file path -> extract filename + meaningful parent folder
  if (trimmed.includes('\\') || trimmed.includes('/')) {
    const parts = trimmed.split(/[\\/]+/).filter(Boolean);
    const fileName = parts[parts.length - 1] ?? trimmed;
    const parentFolder = parts.length >= 2 ? parts[parts.length - 2] : '';
    const shortLabel =
      parentFolder && !/^[a-z]:$/i.test(parentFolder)
        ? `${fileName} (${parentFolder})`
        : fileName;
    return {
      shortLabel,
      fullValue: trimmed,
    };
  }

  return { shortLabel: trimmed, fullValue: trimmed };
}

/**
 * Distinguishes real Git commit SHAs from synthetic runtime sentinels
 * (such as "LIVE_AIOS_DB") so the UI never displays a fake Git HEAD hash.
 */
export function formatSourceRevision(
  gitHead: string | null | undefined,
  dbWalPresent: boolean | null | undefined,
  isDemo: boolean,
  locale: 'vi' | 'en'
): ExecutiveSourceRevision {
  const trimmed = (gitHead ?? '').trim();
  if (/^[0-9a-f]{7,40}$/i.test(trimmed)) {
    return {
      label: 'Git HEAD',
      value: trimmed.slice(0, 10),
      copyable: trimmed,
      isGitSha: true,
    };
  }

  if (isDemo) {
    return {
      label: locale === 'vi' ? 'Nguồn dữ liệu' : 'Data Source',
      value: locale === 'vi' ? 'Bản mẫu kiểm định' : 'Audit Fixture',
      isGitSha: false,
    };
  }

  const walLabel =
    dbWalPresent === true
      ? 'AIOS.db · WAL'
      : dbWalPresent === false
        ? 'AIOS.db · Direct'
        : 'AIOS.db · LIVE';

  return {
    label: locale === 'vi' ? 'Nguồn dữ liệu' : 'Data Source',
    value: walLabel,
    isGitSha: false,
  };
}

/**
 * Builds natural, human-first executive hero messaging and interactive
 * 4-pillar live status cards without robotic string concatenation.
 */
export function buildExecutiveHeroModel(input: ExecutiveHeroInput): ExecutiveHeroModel {
  const {
    locale,
    isDemo,
    pulseIsHealthy,
    pulseStatusLabel,
    p0Count,
    needsRon,
    totalWorks,
    openVerifierQueue,
    totalBlocks,
    driftBlocksCount,
  } = input;

  const bi = (vi: string, en: string) => (locale === 'vi' ? vi : en);
  const hasSafetyBlocker = isDemo || p0Count > 0 || !pulseIsHealthy;
  const safeNeedsRon = typeof needsRon === 'number' && Number.isFinite(needsRon) ? needsRon : null;
  const safeTotalWorks = typeof totalWorks === 'number' && Number.isFinite(totalWorks) ? totalWorks : null;
  const safeTotalBlocks = typeof totalBlocks === 'number' && Number.isFinite(totalBlocks) ? totalBlocks : null;
  const safeQueue =
    typeof openVerifierQueue === 'number' && Number.isFinite(openVerifierQueue)
      ? openVerifierQueue
      : null;

  let statusLabel: string;
  let statusTone: ExecutiveHeroTone;
  let verdictTitle: string;
  let verdictBody: string;

  if (hasSafetyBlocker) {
    statusTone = 'alert';
    statusLabel = isDemo
      ? bi('Chế độ bản mẫu · Đang giữ cổng Q0', 'Fixture Preview · Q0 Gate Held')
      : bi('Cảnh báo Fail-Closed · Đang chặn Q0', 'Fail-Closed Alert · Q0 Blocked');

    if (p0Count > 0 && !pulseIsHealthy) {
      verdictTitle = bi(
        `Cần xử lý ${p0Count} lỗ hổng P0 và khôi phục cầu nối :8001`,
        `Resolve ${p0Count} P0 gaps and restore Bridge :8001`
      );
      verdictBody = bi(
        'Hệ thống đang giữ cổng an toàn Q0 cho tới khi các điểm chặn P0 được đóng và dịch vụ lõi trực tuyến trở lại.',
        'Release gate Q0 remains held until P0 blockers are resolved and core Bridge services return online.'
      );
    } else if (p0Count > 0) {
      verdictTitle = bi(
        `${p0Count} lỗ hổng P0 đang chặn cổng phát hành Q0`,
        `${p0Count} P0 gaps currently blocking release gate Q0`
      );
      verdictBody = bi(
        'Ưu tiên rà soát hồ sơ rủi ro và phê duyệt phương án khắc phục trước khi mở khóa luồng bàn giao Work.',
        'Review open P0 risks and approve remediation before releasing queued Works.'
      );
    } else {
      verdictTitle = bi(
        `Cầu nối lõi :8001 đang báo trạng thái ${pulseStatusLabel}`,
        `Core Bridge :8001 currently reports ${pulseStatusLabel}`
      );
      verdictBody = bi(
        'Kiểm tra lại nhịp tim dịch vụ và hàng đợi kiểm định trước khi tiếp nhận thêm tác vụ mới.',
        'Inspect runtime health probes and verifier queues before dispatching new work items.'
      );
    }
  } else if (safeNeedsRon !== null && safeNeedsRon > 0) {
    statusTone = 'accent';
    statusLabel = bi('AIOS.db trực tuyến · Vận hành ổn định', 'AIOS.db Live · Operating Nominally');
    verdictTitle = bi(
      `Hệ thống vận hành ổn định, ${safeNeedsRon} hồ sơ đang chờ anh Ron duyệt`,
      `Systems nominal — ${safeNeedsRon} dossiers awaiting Ron approval`
    );
    verdictBody = bi(
      driftBlocksCount > 0
        ? `Cầu nối :8001 đang trực tuyến. Lưu ý có ${driftBlocksCount} khối kiến trúc lệch SHA cần đối chiếu cùng hàng đợi T4.`
        : `Cầu nối :8001 đang trực tuyến, toàn bộ khối lõi đồng bộ toàn vẹn và không có điểm chặn P0.`,
      driftBlocksCount > 0
        ? `Bridge :8001 is online. Note ${driftBlocksCount} architecture blocks with SHA drift alongside T4 sign-offs.`
        : `Bridge :8001 is online, all core blocks are synchronized, and zero P0 blockers are active.`
    );
  } else {
    statusTone = 'nominal';
    statusLabel = bi('AIOS.db trực tuyến · Toàn hệ thống xanh', 'AIOS.db Live · All Systems Clear');
    verdictTitle = bi(
      'Toàn bộ hệ thống vận hành ổn định, không có hồ sơ tồn đọng',
      'All systems operating nominally with zero pending approvals'
    );
    verdictBody = bi(
      'Cầu nối :8001 trực tuyến, toàn bộ cổng phê duyệt T4 đã thông và không phát hiện cảnh báo an toàn.',
      'Bridge :8001 is online, all T4 approval gates are clear, and no safety blockers are active.'
    );
  }

  const integrityValue =
    driftBlocksCount > 0
      ? bi(`${driftBlocksCount} lệch SHA`, `${driftBlocksCount} SHA drift`)
      : safeTotalBlocks !== null
        ? bi(`${safeTotalBlocks}/${safeTotalBlocks} chuẩn`, `${safeTotalBlocks}/${safeTotalBlocks} clean`)
        : 'UNKNOWN';

  const worksValue =
    safeTotalWorks !== null
      ? safeQueue !== null && safeQueue > 0
        ? `${safeTotalWorks} · ${safeQueue} GP-07`
        : bi(`${safeTotalWorks} Work`, `${safeTotalWorks} Works`)
      : 'UNKNOWN';

  const approvalsValue =
    safeNeedsRon !== null
      ? bi(`${safeNeedsRon} hồ sơ`, `${safeNeedsRon} pending`)
      : 'UNKNOWN';

  const pillars: ExecutiveHeroPillarModel[] = [
    {
      id: 'bridge',
      label: bi('Cầu nối :8001', 'Bridge :8001'),
      value: pulseStatusLabel || 'UNKNOWN',
      tone: pulseIsHealthy ? 'nominal' : 'alert',
      targetModule: 'M16_SELF_HEALTH',
    },
    {
      id: 'works',
      label: bi('Sổ Work', 'Work Ledger'),
      value: worksValue,
      tone: 'neutral',
      targetModule: 'M03_WORK',
    },
    {
      id: 'approvals',
      label: bi('Chờ Ron T4', 'Ron T4 Gate'),
      value: approvalsValue,
      tone: safeNeedsRon !== null && safeNeedsRon > 0 ? 'accent' : 'nominal',
      targetModule: 'M02_DECISIONS',
    },
    {
      id: 'integrity',
      label: bi('Toàn vẹn khối', 'Block Integrity'),
      value: integrityValue,
      tone: driftBlocksCount > 0 ? 'alert' : 'nominal',
      targetModule: 'M08_ARCHITECTURE',
    },
  ];

  return {
    statusLabel,
    statusTone,
    verdictTitle,
    verdictBody,
    pillars,
  };
}

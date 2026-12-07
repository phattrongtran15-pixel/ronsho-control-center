export type PageTransitionId =
  | 'apple-spring'
  | 'slide-x'
  | 'slide-y'
  | 'zoom-scale'
  | 'blur-morph'
  | 'perspective-flip'
  | 'fade-clean'
  | 'none';

export type TransitionSpeedId = 'fast' | 'normal' | 'smooth';

export type TransitionDirection = 'forward' | 'backward';

export interface PageTransitionPreset {
  id: PageTransitionId;
  nameVi: string;
  nameEn: string;
  taglineVi: string;
  taglineEn: string;
  easing: string;
  previewBadge: string;
}

export const PAGE_TRANSITION_PRESETS: readonly PageTransitionPreset[] = [
  {
    id: 'apple-spring',
    nameVi: 'Apple Spring',
    nameEn: 'Apple Spring',
    taglineVi: 'Nổi nhẹ đàn hồi chuẩn macOS Sequoia',
    taglineEn: 'Signature macOS spring lift & settle',
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    previewBadge: 'MAC',
  },
  {
    id: 'slide-x',
    nameVi: 'Lướt ngang',
    nameEn: 'Horizontal Slide',
    taglineVi: 'Chuyển trang trái/phải theo chiều điều hướng',
    taglineEn: 'Directional left/right navigation push',
    easing: 'cubic-bezier(0.25, 0.9, 0.3, 1)',
    previewBadge: 'H-SLIDE',
  },
  {
    id: 'slide-y',
    nameVi: 'Trượt nổi',
    nameEn: 'Vertical Lift',
    taglineVi: 'Tờ báo cáo trượt êm từ dưới lên',
    taglineEn: 'Editorial sheet rising smoothly upward',
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    previewBadge: 'V-LIFT',
  },
  {
    id: 'zoom-scale',
    nameVi: 'Phóng tiêu cự',
    nameEn: 'Depth Zoom',
    taglineVi: 'Thu phóng chiều sâu mượt mà vào tâm',
    taglineEn: 'Subtle optical zoom into focal plane',
    easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
    previewBadge: 'ZOOM',
  },
  {
    id: 'blur-morph',
    nameVi: 'Mờ kính Apple',
    nameEn: 'Glass Blur Morph',
    taglineVi: 'Chuyển cảnh lấy nét mờ kính kiểu visionOS',
    taglineEn: 'Frosted visionOS optical focus dissolve',
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    previewBadge: 'GLASS',
  },
  {
    id: 'perspective-flip',
    nameVi: 'Nghiêng 3D',
    nameEn: '3D Perspective',
    taglineVi: 'Hiệu ứng nghiêng không gian 3D tinh tế',
    taglineEn: 'Architectural 3D perspective tilt reveal',
    easing: 'cubic-bezier(0.19, 1, 0.22, 1)',
    previewBadge: '3D',
  },
  {
    id: 'fade-clean',
    nameVi: 'Mờ tối giản',
    nameEn: 'Clean Fade',
    taglineVi: 'Hòa tan trong suốt nhẹ nhàng, không dịch chuyển',
    taglineEn: 'Pure opacity cross-dissolve, zero shift',
    easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
    previewBadge: 'FADE',
  },
  {
    id: 'none',
    nameVi: 'Tắt chuyển cảnh',
    nameEn: 'Instant (Off)',
    taglineVi: 'Hiển thị tức thì không độ trễ',
    taglineEn: 'Zero animation instant switch',
    easing: 'linear',
    previewBadge: 'OFF',
  },
] as const;

export const TRANSITION_SPEED_MS: Record<TransitionSpeedId, number> = {
  fast: 170,
  normal: 280,
  smooth: 420,
};

export function normalizePageTransition(value: unknown): PageTransitionId {
  if (typeof value === 'string' && PAGE_TRANSITION_PRESETS.some((p) => p.id === value)) {
    return value as PageTransitionId;
  }
  return 'apple-spring';
}

export function normalizeTransitionSpeed(value: unknown): TransitionSpeedId {
  if (value === 'fast' || value === 'normal' || value === 'smooth') {
    return value;
  }
  return 'normal';
}

export function resolveEffectiveTransition(
  transition: PageTransitionId,
  reducedMotion: boolean
): PageTransitionId {
  if (reducedMotion) return 'none';
  return transition;
}

export function getTransitionPreset(id: PageTransitionId): PageTransitionPreset {
  return PAGE_TRANSITION_PRESETS.find((p) => p.id === id) ?? PAGE_TRANSITION_PRESETS[0];
}

export function getPageTransitionClassName(
  transition: PageTransitionId,
  direction: TransitionDirection,
  reducedMotion: boolean
): string {
  const effective = resolveEffectiveTransition(transition, reducedMotion);
  if (effective === 'none') return '';
  if (effective === 'slide-x') {
    return direction === 'backward' ? 'page-tx-slide-x-back' : 'page-tx-slide-x-fwd';
  }
  return `page-tx-${effective}`;
}

export function getPageTransitionDurationMs(
  transition: PageTransitionId,
  speed: TransitionSpeedId,
  reducedMotion: boolean
): number {
  const effective = resolveEffectiveTransition(transition, reducedMotion);
  if (effective === 'none') return 0;
  return TRANSITION_SPEED_MS[speed];
}

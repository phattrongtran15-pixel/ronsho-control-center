export type PointerGlowPresetId = 'off' | 'subtle' | 'spotlight' | 'vivid';
export type HoverSpringLiftId = 'none' | 'soft' | 'snappy' | 'bouncy';

export interface PointerGlowPresetMeta {
  id: PointerGlowPresetId;
  nameVi: string;
  nameEn: string;
  taglineVi: string;
  taglineEn: string;
  baseAlphaDark: number;
  baseAlphaLight: number;
  borderAlpha: number;
  radiusPx: number;
  accentMixPct: number;
}

export interface HoverSpringPresetMeta {
  id: HoverSpringLiftId;
  nameVi: string;
  nameEn: string;
  taglineVi: string;
  taglineEn: string;
  liftPx: number;
  scale: number;
  durationMs: number;
  easing: string;
  shadowBoost: number;
}

export const POINTER_GLOW_PRESETS: readonly PointerGlowPresetMeta[] = [
  {
    id: 'off',
    nameVi: 'Tắt ánh sáng',
    nameEn: 'Off',
    taglineVi: 'Giữ bề mặt tĩnh hoàn toàn',
    taglineEn: 'Pure flat surface with no pointer light',
    baseAlphaDark: 0,
    baseAlphaLight: 0,
    borderAlpha: 0,
    radiusPx: 320,
    accentMixPct: 0,
  },
  {
    id: 'subtle',
    nameVi: 'Tinh tế',
    nameEn: 'Subtle',
    taglineVi: 'Ánh bạc mỏng chuẩn Apple',
    taglineEn: 'Whisper-soft silver sheen',
    baseAlphaDark: 0.08,
    baseAlphaLight: 0.055,
    borderAlpha: 0.24,
    radiusPx: 360,
    accentMixPct: 18,
  },
  {
    id: 'spotlight',
    nameVi: 'Đèn rọi',
    nameEn: 'Spotlight',
    taglineVi: 'Đèn rọi theo trỏ + viền phát sáng',
    taglineEn: 'Focused cursor spotlight & rim highlight',
    baseAlphaDark: 0.16,
    baseAlphaLight: 0.1,
    borderAlpha: 0.42,
    radiusPx: 420,
    accentMixPct: 45,
  },
  {
    id: 'vivid',
    nameVi: 'Rực rỡ',
    nameEn: 'Vivid',
    taglineVi: 'Hào quang sắc màu đậm cá tính',
    taglineEn: 'Rich luminous accent glow halo',
    baseAlphaDark: 0.26,
    baseAlphaLight: 0.16,
    borderAlpha: 0.62,
    radiusPx: 480,
    accentMixPct: 78,
  },
] as const;

export const HOVER_SPRING_PRESETS: readonly HoverSpringPresetMeta[] = [
  {
    id: 'none',
    nameVi: 'Phẳng',
    nameEn: 'Flat',
    taglineVi: 'Không nâng khối khi trỏ chuột',
    taglineEn: 'No vertical elevation on hover',
    liftPx: 0,
    scale: 1,
    durationMs: 140,
    easing: 'cubic-bezier(0.2, 0, 0, 1)',
    shadowBoost: 0,
  },
  {
    id: 'soft',
    nameVi: 'Nhẹ nhàng',
    nameEn: 'Soft',
    taglineVi: 'Nâng nhẹ 2px, chuyển động êm',
    taglineEn: 'Gentle 2px lift with silky ease',
    liftPx: 2,
    scale: 1.005,
    durationMs: 220,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    shadowBoost: 0.45,
  },
  {
    id: 'snappy',
    nameVi: 'Bật rõ',
    nameEn: 'Snappy',
    taglineVi: 'Bật nổi 4px với lực lò xo sắc nét',
    taglineEn: 'Crisp 4px tactile spring pop',
    liftPx: 4,
    scale: 1.012,
    durationMs: 260,
    easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    shadowBoost: 0.78,
  },
  {
    id: 'bouncy',
    nameVi: 'Đàn hồi mạnh',
    nameEn: 'Bouncy',
    taglineVi: 'Nâng 6px + độ nảy đàn hồi rõ rệt',
    taglineEn: 'Expressive 6px elastic spring bounce',
    liftPx: 6,
    scale: 1.02,
    durationMs: 340,
    easing: 'cubic-bezier(0.34, 1.85, 0.52, 1)',
    shadowBoost: 1,
  },
] as const;

export function normalizePointerGlowPreset(raw: unknown): PointerGlowPresetId {
  if (raw === 'off' || raw === 'subtle' || raw === 'spotlight' || raw === 'vivid') {
    return raw;
  }
  return 'spotlight';
}

export function normalizeHoverSpringLift(raw: unknown): HoverSpringLiftId {
  if (raw === 'none' || raw === 'soft' || raw === 'snappy' || raw === 'bouncy') {
    return raw;
  }
  return 'snappy';
}

export function clampGlowIntensity(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return 65;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export interface HoverEffectInput {
  hoverEffects: boolean;
  reducedMotion: boolean;
  resolvedTheme: 'dark' | 'light';
  pointerGlowPreset: PointerGlowPresetId;
  pointerGlowIntensity: number;
  hoverSpringLift: HoverSpringLiftId;
  clickPressBounce: boolean;
}

export interface HoverCssVars {
  '--pointer-glow-alpha': string;
  '--pointer-glow-border-alpha': string;
  '--pointer-glow-size': string;
  '--pointer-glow-accent-mix': string;
  '--hover-lift-y': string;
  '--hover-scale': string;
  '--hover-spring-duration': string;
  '--hover-spring-ease': string;
  '--hover-press-scale': string;
  '--hover-glow-shadow-alpha': string;
}

export function resolveHoverCssVars(input: HoverEffectInput): HoverCssVars {
  const disabled = !input.hoverEffects || input.reducedMotion;
  if (disabled) {
    return {
      '--pointer-glow-alpha': '0',
      '--pointer-glow-border-alpha': '0',
      '--pointer-glow-size': '320px',
      '--pointer-glow-accent-mix': '0%',
      '--hover-lift-y': '0px',
      '--hover-scale': '1',
      '--hover-spring-duration': '0.01ms',
      '--hover-spring-ease': 'linear',
      '--hover-press-scale': '1',
      '--hover-glow-shadow-alpha': '0',
    };
  }

  const glowPreset =
    POINTER_GLOW_PRESETS.find((p) => p.id === input.pointerGlowPreset) ?? POINTER_GLOW_PRESETS[2];
  const springPreset =
    HOVER_SPRING_PRESETS.find((p) => p.id === input.hoverSpringLift) ?? HOVER_SPRING_PRESETS[2];

  const intensityFactor = clampGlowIntensity(input.pointerGlowIntensity) / 100;
  const baseAlpha =
    input.resolvedTheme === 'dark' ? glowPreset.baseAlphaDark : glowPreset.baseAlphaLight;

  const computedAlpha = Number((baseAlpha * (0.35 + intensityFactor * 1.15)).toFixed(3));
  const computedBorderAlpha = Number(
    (glowPreset.borderAlpha * (0.4 + intensityFactor * 0.9)).toFixed(3)
  );
  const computedShadowGlow =
    glowPreset.id === 'off'
      ? 0
      : Number((0.08 + springPreset.shadowBoost * 0.16 * Math.max(0.25, intensityFactor)).toFixed(3));

  const pressScale = !input.clickPressBounce
    ? '1'
    : springPreset.id === 'bouncy'
      ? '0.974'
      : springPreset.id === 'snappy'
        ? '0.982'
        : '0.99';

  return {
    '--pointer-glow-alpha': glowPreset.id === 'off' ? '0' : String(computedAlpha),
    '--pointer-glow-border-alpha': glowPreset.id === 'off' ? '0' : String(computedBorderAlpha),
    '--pointer-glow-size': `${glowPreset.radiusPx}px`,
    '--pointer-glow-accent-mix': `${glowPreset.accentMixPct}%`,
    '--hover-lift-y': `${-springPreset.liftPx}px`,
    '--hover-scale': String(springPreset.scale),
    '--hover-spring-duration': `${springPreset.durationMs}ms`,
    '--hover-spring-ease': springPreset.easing,
    '--hover-press-scale': pressScale,
    '--hover-glow-shadow-alpha': String(computedShadowGlow),
  };
}

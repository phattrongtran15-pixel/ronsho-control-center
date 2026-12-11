import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ModuleId } from '../types/controlCenter';
import type { AnomalyAudioVolume } from '../components/editorial/anomalyAudioAlert';
import {
  normalizePageTransition,
  normalizeTransitionSpeed,
  type PageTransitionId,
  type TransitionSpeedId,
} from './pageTransitions';
import {
  clampGlowIntensity,
  normalizeHoverSpringLift,
  normalizePointerGlowPreset,
  resolveHoverCssVars,
  type HoverSpringLiftId,
  type PointerGlowPresetId,
} from './hoverEffects';

export type ThemePreference = 'dark' | 'light' | 'system';
export type ColorPaletteId =
  | 'obsidian-signal'
  | 'sakura-rose'
  | 'royal-violet'
  | 'cyber-mint'
  | 'sunset-coral'
  | 'arctic-cobalt'
  | 'emerald-terminal'
  | 'warm-editorial'
  | 'swiss-monochrome';
export type SurfaceStyleId = 'soft' | 'sharp';
export type FontFamilyId = 'plus-jakarta-sans' | 'jetbrains-mono' | 'system-ui';
export type FontSizeScaleId = 'small' | 'default' | 'large' | 'xl';
export type LayoutDensityId = 'compact' | 'comfortable' | 'spacious';
export type TimezoneFormatId = 'LOCAL_ICT' | 'UTC';
export type DefaultVizModeId = 'LIFECYCLE' | 'PRIORITY' | 'OWNER' | 'TREND_AGING';
export type SlaWarnDaysId = 1 | 2 | 3 | 5;
export type SlaCriticalDaysId = 5 | 7 | 14 | 30;
export type SettingsSectionId =
  | 'profile'
  | 'general'
  | 'operations'
  | 'appearance'
  | 'shortcuts'
  | 'data'
  | 'integrations'
  | 'ai-providers'
  | 'ai-models'
  | 'ai-routing'
  | 'ai-agents'
  | 'ai-runtime'
  | 'ai-tools'
  | 'ai-memory'
  | 'ai-security'
  | 'ai-automation'
  | 'ai-usage'
  | 'ai-diagnostics';

export interface LocalServiceEndpoint {
  id: string;
  name: string;
  portLabel: string;
  url: string;
  healthPath: string;
}

export interface UserProfileSettings {
  displayName: string;
  handle: string;
  roleCeiling: string;
  workspace: string;
}

export interface ControlCenterSettings {
  profile: UserProfileSettings;
  defaultLandingModule: ModuleId;
  autoRefreshSeconds: 0 | 15 | 30 | 60;
  timezoneFormat: TimezoneFormatId;
  themePreference: ThemePreference;
  palette: ColorPaletteId;
  surfaceStyle: SurfaceStyleId;
  fontFamily: FontFamilyId;
  fontSizeScale: FontSizeScaleId;
  layoutDensity: LayoutDensityId;
  hoverEffects: boolean;
  pointerGlowPreset: PointerGlowPresetId;
  pointerGlowIntensity: number;
  hoverSpringLift: HoverSpringLiftId;
  clickPressBounce: boolean;
  pageTransition: PageTransitionId;
  transitionSpeed: TransitionSpeedId;
  reducedMotion: boolean;
  highContrastFocus: boolean;
  anomalyAudioAlerts: boolean;
  anomalyAudioVolume: AnomalyAudioVolume;
  defaultVizMode: DefaultVizModeId;
  defaultHideCancelled: boolean;
  showChartDataLabels: boolean;
  confirmLiveDecisions: boolean;
  confirmMockDecisions: boolean;
  slaWarnDays: SlaWarnDaysId;
  slaCriticalDays: SlaCriticalDaysId;
  minimalIconMode: boolean;
  endpoints: LocalServiceEndpoint[];
}

export interface PalettePresetMeta {
  id: ColorPaletteId;
  name: string;
  moodVi: string;
  moodEn: string;
  descriptionVi: string;
  descriptionEn: string;
  swatches: [string, string, string];
}

export const PALETTE_PRESETS: PalettePresetMeta[] = [
  {
    id: 'obsidian-signal',
    name: 'Obsidian Signal',
    moodVi: 'Kỹ thuật chuẩn mực',
    moodEn: 'Signature Tech',
    descriptionVi: 'Đen Obsidian sâu + Cam Tín hiệu #F97316 + Ngà ấm sắc nét',
    descriptionEn: 'Deep Obsidian + Signal Orange #F97316 + Warm Ivory',
    swatches: ['#08080A', '#F97316', '#F4F4EF'],
  },
  {
    id: 'sakura-rose',
    name: 'Sakura Rose',
    moodVi: 'Thanh lịch · Dịu mắt',
    moodEn: 'Vibrant Rose',
    descriptionVi: 'Tím than nhung + Hồng Sakura #F43F5E + Nền phớt hồng sáng nhẹ',
    descriptionEn: 'Velvet Plum-Black + Sakura Rose #F43F5E + Soft Blush Paper',
    swatches: ['#120B12', '#F43F5E', '#FFF1F2'],
  },
  {
    id: 'royal-violet',
    name: 'Royal Violet',
    moodVi: 'Cá tính · Sáng tạo',
    moodEn: 'Royal Amethyst',
    descriptionVi: 'Xanh đêm Indigo + Tím Thạch anh #A855F7 + Oải hương nhạt',
    descriptionEn: 'Midnight Indigo + Amethyst Violet #A855F7 + Soft Lavender',
    swatches: ['#0B0A16', '#A855F7', '#F5F3FF'],
  },
  {
    id: 'cyber-mint',
    name: 'Cyber Mint',
    moodVi: 'Tươi mát · Hiện đại',
    moodEn: 'Fresh Aurora',
    descriptionVi: 'Phiến đá Ngọc lam sâu + Bạc hà #2DD4BF + Trắng băng dịu',
    descriptionEn: 'Deep Teal Slate + Aurora Mint #2DD4BF + Crisp Ice',
    swatches: ['#071214', '#2DD4BF', '#F0FDFA'],
  },
  {
    id: 'sunset-coral',
    name: 'Sunset Coral',
    moodVi: 'Ấm áp · Năng lượng',
    moodEn: 'Warm Coral',
    descriptionVi: 'Than hoàng hôn + San hô đào #FB7185 + Kem nắng dịu mắt',
    descriptionEn: 'Dusk Charcoal + Coral Peach #FB7185 + Warm Cream',
    swatches: ['#140E0D', '#FB7185', '#FFF7ED'],
  },
  {
    id: 'arctic-cobalt',
    name: 'Arctic Cobalt',
    moodVi: 'Bắc Cực · Tinh gọn',
    moodEn: 'Arctic Sky',
    descriptionVi: 'Xanh Navy sâu + Ice Cyan #38BDF8 + Trắng sắc nét',
    descriptionEn: 'Deep Navy-Black + Ice Cyan #38BDF8 + Crisp White',
    swatches: ['#060912', '#38BDF8', '#F0F9FF'],
  },
  {
    id: 'emerald-terminal',
    name: 'Emerald Terminal',
    moodVi: 'Hệ thống · Chính xác',
    moodEn: 'Matrix Ops',
    descriptionVi: 'Obsidian + Xanh Ngọc lục bảo #10B981 + Slate kỹ thuật',
    descriptionEn: 'Obsidian + Matrix Emerald #10B981 + Technical Slate',
    swatches: ['#080B0A', '#10B981', '#ECFDF5'],
  },
  {
    id: 'warm-editorial',
    name: 'Warm Editorial',
    moodVi: 'Tạp chí · Hổ phách',
    moodEn: 'Amber Press',
    descriptionVi: 'Nâu Charcoal Espresso + Hổ phách #F59E0B + Cát Ngà',
    descriptionEn: 'Charcoal Espresso + Amber Gold #F59E0B + Sand Ivory',
    swatches: ['#0C0A08', '#F59E0B', '#FEFCE8'],
  },
  {
    id: 'swiss-monochrome',
    name: 'Swiss Monochrome',
    moodVi: 'Tối giản Thụy Sĩ',
    moodEn: 'Pure Swiss',
    descriptionVi: 'Đen/Trắng thuần túy + Xám Graphite + Đỏ Crimson sắc bén',
    descriptionEn: 'Pure Black/White + Graphite + Minimal Crimson accent',
    swatches: ['#08080A', '#DC2626', '#FAFAF8'],
  },
];

export const FONT_SIZE_PX: Record<FontSizeScaleId, string> = {
  small: '13px',
  default: '14.5px',
  large: '16px',
  xl: '17.5px',
};

export const DEFAULT_ENDPOINTS: LocalServiceEndpoint[] = [
  { id: 'bridge', name: 'Work Bridge & Command', portLabel: ':8001', url: 'http://127.0.0.1:8001', healthPath: '/health/pulse' },
  { id: 'artifacts', name: 'Master Artifact Hub', portLabel: ':5174', url: 'http://127.0.0.1:5174', healthPath: '/artifacts_hub/index.html' },
  { id: 'controlhub', name: 'Control Hub Runtime', portLabel: ':5188', url: 'http://127.0.0.1:5188', healthPath: '/report.json' },
  { id: 'lego', name: 'Visual Lego Studio', portLabel: ':8798', url: 'http://127.0.0.1:8798', healthPath: '/' },
  { id: 'atlas', name: 'Atlas Sandbox Control', portLabel: ':8814', url: 'http://127.0.0.1:8814', healthPath: '/report.json' },
  { id: 'explorer', name: 'System Explorer', portLabel: ':8809', url: 'http://127.0.0.1:8809', healthPath: '/health' },
];

export const DEFAULT_SETTINGS: ControlCenterSettings = {
  profile: {
    displayName: 'Ron',
    handle: '@ron-sovereign',
    roleCeiling: 'HUMAN_SOVEREIGN · ACCEPTED',
    workspace: 'RON-SHO AIOS',
  },
  defaultLandingModule: 'M01_EXECUTIVE',
  autoRefreshSeconds: 0,
  timezoneFormat: 'LOCAL_ICT',
  themePreference: 'dark',
  palette: 'obsidian-signal',
  surfaceStyle: 'soft',
  fontFamily: 'plus-jakarta-sans',
  fontSizeScale: 'default',
  layoutDensity: 'comfortable',
  hoverEffects: true,
  pointerGlowPreset: 'spotlight',
  pointerGlowIntensity: 65,
  hoverSpringLift: 'snappy',
  clickPressBounce: true,
  pageTransition: 'apple-spring',
  transitionSpeed: 'normal',
  reducedMotion: false,
  highContrastFocus: false,
  anomalyAudioAlerts: true,
  anomalyAudioVolume: 'low',
  defaultVizMode: 'LIFECYCLE',
  defaultHideCancelled: true,
  showChartDataLabels: true,
  confirmLiveDecisions: true,
  confirmMockDecisions: false,
  slaWarnDays: 3,
  slaCriticalDays: 7,
  minimalIconMode: true,
  endpoints: DEFAULT_ENDPOINTS,
};

const SETTINGS_STORAGE_KEY = 'ronsho_cc_settings_v2';

function normalizeSettingsPayload(
  parsed: Partial<ControlCenterSettings> & { fontFamily?: string }
): ControlCenterSettings {
  const normalizedFont: FontFamilyId =
    parsed.fontFamily === 'jetbrains-mono' || parsed.fontFamily === 'system-ui'
      ? parsed.fontFamily
      : 'plus-jakarta-sans';
  const normalizedVolume: AnomalyAudioVolume =
    parsed.anomalyAudioVolume === 'medium' || parsed.anomalyAudioVolume === 'high'
      ? parsed.anomalyAudioVolume
      : 'low';
  const normalizedSurface: SurfaceStyleId =
    parsed.surfaceStyle === 'sharp' ? 'sharp' : 'soft';
  const normalizedVizMode: DefaultVizModeId =
    parsed.defaultVizMode === 'PRIORITY' ||
    parsed.defaultVizMode === 'OWNER' ||
    parsed.defaultVizMode === 'TREND_AGING'
      ? parsed.defaultVizMode
      : 'LIFECYCLE';
  const normalizedSlaWarn: SlaWarnDaysId =
    parsed.slaWarnDays === 1 || parsed.slaWarnDays === 2 || parsed.slaWarnDays === 3 || parsed.slaWarnDays === 5
      ? parsed.slaWarnDays
      : DEFAULT_SETTINGS.slaWarnDays;
  const normalizedSlaCritical: SlaCriticalDaysId =
    parsed.slaCriticalDays === 5 ||
    parsed.slaCriticalDays === 7 ||
    parsed.slaCriticalDays === 14 ||
    parsed.slaCriticalDays === 30
      ? parsed.slaCriticalDays
      : DEFAULT_SETTINGS.slaCriticalDays;
  return {
    ...DEFAULT_SETTINGS,
    ...parsed,
    fontFamily: normalizedFont,
    surfaceStyle: normalizedSurface,
    pointerGlowPreset: normalizePointerGlowPreset(parsed.pointerGlowPreset),
    pointerGlowIntensity: clampGlowIntensity(parsed.pointerGlowIntensity),
    hoverSpringLift: normalizeHoverSpringLift(parsed.hoverSpringLift),
    clickPressBounce:
      typeof parsed.clickPressBounce === 'boolean'
        ? parsed.clickPressBounce
        : DEFAULT_SETTINGS.clickPressBounce,
    pageTransition: normalizePageTransition(parsed.pageTransition),
    transitionSpeed: normalizeTransitionSpeed(parsed.transitionSpeed),
    anomalyAudioAlerts:
      typeof parsed.anomalyAudioAlerts === 'boolean'
        ? parsed.anomalyAudioAlerts
        : DEFAULT_SETTINGS.anomalyAudioAlerts,
    anomalyAudioVolume: normalizedVolume,
    defaultVizMode: normalizedVizMode,
    defaultHideCancelled:
      typeof parsed.defaultHideCancelled === 'boolean'
        ? parsed.defaultHideCancelled
        : DEFAULT_SETTINGS.defaultHideCancelled,
    showChartDataLabels:
      typeof parsed.showChartDataLabels === 'boolean'
        ? parsed.showChartDataLabels
        : DEFAULT_SETTINGS.showChartDataLabels,
    confirmLiveDecisions:
      typeof parsed.confirmLiveDecisions === 'boolean'
        ? parsed.confirmLiveDecisions
        : DEFAULT_SETTINGS.confirmLiveDecisions,
    confirmMockDecisions:
      typeof parsed.confirmMockDecisions === 'boolean'
        ? parsed.confirmMockDecisions
        : DEFAULT_SETTINGS.confirmMockDecisions,
    slaWarnDays: normalizedSlaWarn,
    slaCriticalDays: normalizedSlaCritical,
    minimalIconMode:
      typeof parsed.minimalIconMode === 'boolean'
        ? parsed.minimalIconMode
        : DEFAULT_SETTINGS.minimalIconMode,
    profile: {
      ...DEFAULT_SETTINGS.profile,
      ...(parsed.profile || {}),
    },
    endpoints:
      Array.isArray(parsed.endpoints) && parsed.endpoints.length > 0
        ? parsed.endpoints
        : DEFAULT_ENDPOINTS,
  };
}

function loadSettings(): ControlCenterSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ControlCenterSettings> & { fontFamily?: string };
    return normalizeSettingsPayload(parsed);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface SettingsContextValue {
  settings: ControlCenterSettings;
  resolvedTheme: 'dark' | 'light';
  settingsOpen: boolean;
  settingsSection: SettingsSectionId;
  shortcutsOverlayOpen: boolean;
  openSettings: (section?: SettingsSectionId) => void;
  closeSettings: () => void;
  openShortcutsOverlay: () => void;
  closeShortcutsOverlay: () => void;
  setSettingsSection: (section: SettingsSectionId) => void;
  updateSettings: (patch: Partial<ControlCenterSettings>) => void;
  updateProfile: (patch: Partial<UserProfileSettings>) => void;
  updateEndpointUrl: (id: string, url: string) => void;
  toggleDarkLight: () => void;
  resetAllSettings: () => void;
  exportConfigJson: () => void;
  importConfigJson: (rawJson: string) => { ok: boolean; error?: string };
  clearLocalCache: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<ControlCenterSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSectionId>('appearance');
  const [shortcutsOverlayOpen, setShortcutsOverlayOpen] = useState(false);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: 'dark' | 'light' =
    settings.themePreference === 'system'
      ? systemPrefersDark
        ? 'dark'
        : 'light'
      : settings.themePreference;

  // Apply live CSS variables and root attributes immediately
  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-palette', settings.palette);
    root.setAttribute('data-surface-style', settings.surfaceStyle);
    root.setAttribute('data-font', settings.fontFamily);
    root.setAttribute('data-density', settings.layoutDensity);
    root.setAttribute('data-hover-effects', settings.hoverEffects && !settings.reducedMotion ? 'on' : 'off');
    root.setAttribute('data-pointer-glow', settings.reducedMotion || !settings.hoverEffects ? 'off' : settings.pointerGlowPreset);
    root.setAttribute('data-hover-spring', settings.reducedMotion || !settings.hoverEffects ? 'none' : settings.hoverSpringLift);
    root.setAttribute('data-click-bounce', settings.clickPressBounce && settings.hoverEffects && !settings.reducedMotion ? 'on' : 'off');
    root.setAttribute('data-page-transition', settings.reducedMotion ? 'none' : settings.pageTransition);
    root.setAttribute('data-transition-speed', settings.transitionSpeed);
    root.setAttribute('data-reduced-motion', settings.reducedMotion ? 'on' : 'off');
    root.setAttribute('data-high-contrast-focus', settings.highContrastFocus ? 'on' : 'off');
    root.setAttribute('data-minimal-icons', settings.minimalIconMode ? 'on' : 'off');
    root.style.setProperty('--ui-font-size', FONT_SIZE_PX[settings.fontSizeScale]);

    const hoverVars = resolveHoverCssVars({
      hoverEffects: settings.hoverEffects,
      reducedMotion: settings.reducedMotion,
      resolvedTheme,
      pointerGlowPreset: settings.pointerGlowPreset,
      pointerGlowIntensity: settings.pointerGlowIntensity,
      hoverSpringLift: settings.hoverSpringLift,
      clickPressBounce: settings.clickPressBounce,
    });
    (Object.entries(hoverVars) as Array<[string, string]>).forEach(([key, val]) => {
      root.style.setProperty(key, val);
    });

    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [resolvedTheme, settings]);

  // Lightweight delegated pointer tracking for all interactive cards, bento tiles, and blocks
  useEffect(() => {
    if (!settings.hoverEffects || settings.reducedMotion || settings.pointerGlowPreset === 'off') {
      return;
    }
    const handlePointerMove = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || typeof target.closest !== 'function') return;
      const surface = target.closest('.editorial-card, .bento-tile, .interactive-surface, .border-glow-surface') as HTMLElement | null;
      if (!surface) return;
      const rect = surface.getBoundingClientRect();
      surface.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      surface.style.setProperty('--my', `${e.clientY - rect.top}px`);
    };
    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      document.removeEventListener('pointermove', handlePointerMove);
    };
  }, [settings.hoverEffects, settings.reducedMotion, settings.pointerGlowPreset]);

  const openSettings = useCallback((section?: SettingsSectionId) => {
    if (section) setSettingsSection(section);
    setSettingsOpen(true);
  }, []);

  const closeSettings = useCallback(() => {
    setShortcutsOverlayOpen(false);
    setSettingsOpen(false);
  }, []);

  const openShortcutsOverlay = useCallback(() => {
    setShortcutsOverlayOpen(true);
  }, []);

  const closeShortcutsOverlay = useCallback(() => {
    setShortcutsOverlayOpen(false);
  }, []);

  const updateSettings = useCallback((patch: Partial<ControlCenterSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfileSettings>) => {
    setSettings((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const updateEndpointUrl = useCallback((id: string, url: string) => {
    setSettings((prev) => ({
      ...prev,
      endpoints: prev.endpoints.map((ep) => (ep.id === id ? { ...ep, url } : ep)),
    }));
  }, []);

  const toggleDarkLight = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      themePreference: resolvedTheme === 'dark' ? 'light' : 'dark',
    }));
  }, [resolvedTheme]);

  const resetAllSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    try {
      window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const clearLocalCache = useCallback(() => {
    try {
      const keepKeys = new Set([SETTINGS_STORAGE_KEY, 'ronsho_cc_locale']);
      Object.keys(window.localStorage).forEach((k) => {
        if ((k.startsWith('ronsho_') || k.startsWith('ron_sho_')) && !keepKeys.has(k)) {
          window.localStorage.removeItem(k);
        }
      });
    } catch {
      // ignore
    }
  }, []);

  const exportConfigJson = useCallback(() => {
    const payload = JSON.stringify(
      {
        schema: 'ronsho.control_center.config/v2',
        exportedAt: new Date().toISOString(),
        settings,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ronsho-control-center-config.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [settings]);

  const importConfigJson = useCallback((rawJson: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(rawJson) as {
        settings?: Partial<ControlCenterSettings> & { fontFamily?: string };
      } & Partial<ControlCenterSettings> & { fontFamily?: string };
      const candidate =
        parsed && typeof parsed === 'object' && parsed.settings && typeof parsed.settings === 'object'
          ? parsed.settings
          : parsed;
      if (!candidate || typeof candidate !== 'object') {
        return { ok: false, error: 'Định dạng JSON cấu hình không hợp lệ.' };
      }
      const next = normalizeSettingsPayload(candidate);
      setSettings(next);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể đọc tệp JSON cấu hình.',
      };
    }
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      resolvedTheme,
      settingsOpen,
      settingsSection,
      shortcutsOverlayOpen,
      openSettings,
      closeSettings,
      openShortcutsOverlay,
      closeShortcutsOverlay,
      setSettingsSection,
      updateSettings,
      updateProfile,
      updateEndpointUrl,
      toggleDarkLight,
      resetAllSettings,
      exportConfigJson,
      importConfigJson,
      clearLocalCache,
    }),
    [
      settings,
      resolvedTheme,
      settingsOpen,
      settingsSection,
      shortcutsOverlayOpen,
      openSettings,
      closeSettings,
      openShortcutsOverlay,
      closeShortcutsOverlay,
      updateSettings,
      updateProfile,
      updateEndpointUrl,
      toggleDarkLight,
      resetAllSettings,
      exportConfigJson,
      importConfigJson,
      clearLocalCache,
    ]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used inside SettingsProvider');
  }
  return ctx;
}

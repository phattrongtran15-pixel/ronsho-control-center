import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ModuleId } from '../types/controlCenter';

export type ThemePreference = 'dark' | 'light' | 'system';
export type ColorPaletteId =
  | 'obsidian-signal'
  | 'swiss-monochrome'
  | 'emerald-terminal'
  | 'arctic-cobalt'
  | 'warm-editorial';
export type FontFamilyId = 'plus-jakarta-sans' | 'jetbrains-mono' | 'system-ui';
export type FontSizeScaleId = 'small' | 'default' | 'large' | 'xl';
export type LayoutDensityId = 'compact' | 'comfortable' | 'spacious';
export type TimezoneFormatId = 'LOCAL_ICT' | 'UTC';
export type SettingsSectionId =
  | 'profile'
  | 'ai-providers'
  | 'general'
  | 'appearance'
  | 'data'
  | 'integrations'
  | 'shortcuts';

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
  fontFamily: FontFamilyId;
  fontSizeScale: FontSizeScaleId;
  layoutDensity: LayoutDensityId;
  hoverEffects: boolean;
  reducedMotion: boolean;
  highContrastFocus: boolean;
  endpoints: LocalServiceEndpoint[];
}

export interface PalettePresetMeta {
  id: ColorPaletteId;
  name: string;
  descriptionVi: string;
  descriptionEn: string;
  swatches: [string, string, string];
}

export const PALETTE_PRESETS: PalettePresetMeta[] = [
  {
    id: 'obsidian-signal',
    name: 'Obsidian Signal',
    descriptionVi: 'Mặc định · Đen Obsidian + Cam Tín hiệu #F97316 + Ngà ấm',
    descriptionEn: 'Default · Deep Obsidian + Signal Orange #F97316 + Warm Ivory',
    swatches: ['#08080A', '#F97316', '#F4F4EF'],
  },
  {
    id: 'swiss-monochrome',
    name: 'Swiss Monochrome',
    descriptionVi: 'Đen/Trắng thuần túy + Xám Graphite + Đỏ Crimson tối giản',
    descriptionEn: 'Pure Black/White + Graphite + Minimal Crimson accent',
    swatches: ['#08080A', '#DC2626', '#FAFAF8'],
  },
  {
    id: 'emerald-terminal',
    name: 'Emerald Terminal',
    descriptionVi: 'Obsidian + Xanh Matrix Emerald #10B981 + Slate kỹ thuật',
    descriptionEn: 'Obsidian + Matrix Emerald #10B981 + Technical Slate',
    swatches: ['#08080A', '#10B981', '#D0D0C8'],
  },
  {
    id: 'arctic-cobalt',
    name: 'Arctic Cobalt',
    descriptionVi: 'Xanh Navy sâu + Ice Cyan #38BDF8 + Trắng sắc nét',
    descriptionEn: 'Deep Navy-Black + Ice Cyan #38BDF8 + Crisp White',
    swatches: ['#060912', '#38BDF8', '#FAFAF8'],
  },
  {
    id: 'warm-editorial',
    name: 'Warm Editorial',
    descriptionVi: 'Nâu Charcoal Espresso + Hổ phách #F59E0B + Cát Ngà',
    descriptionEn: 'Charcoal Espresso + Amber Gold #F59E0B + Sand Ivory',
    swatches: ['#0C0A08', '#F59E0B', '#F4F4EF'],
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
  fontFamily: 'plus-jakarta-sans',
  fontSizeScale: 'default',
  layoutDensity: 'comfortable',
  hoverEffects: true,
  reducedMotion: false,
  highContrastFocus: false,
  endpoints: DEFAULT_ENDPOINTS,
};

const SETTINGS_STORAGE_KEY = 'ronsho_cc_settings_v2';

function loadSettings(): ControlCenterSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ControlCenterSettings> & { fontFamily?: string };
    const normalizedFont: FontFamilyId =
      parsed.fontFamily === 'jetbrains-mono' || parsed.fontFamily === 'system-ui'
        ? parsed.fontFamily
        : 'plus-jakarta-sans';
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      fontFamily: normalizedFont,
      profile: {
        ...DEFAULT_SETTINGS.profile,
        ...(parsed.profile || {}),
      },
      endpoints:
        Array.isArray(parsed.endpoints) && parsed.endpoints.length > 0
          ? parsed.endpoints
          : DEFAULT_ENDPOINTS,
    };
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
    root.setAttribute('data-font', settings.fontFamily);
    root.setAttribute('data-density', settings.layoutDensity);
    root.setAttribute('data-hover-effects', settings.hoverEffects && !settings.reducedMotion ? 'on' : 'off');
    root.setAttribute('data-reduced-motion', settings.reducedMotion ? 'on' : 'off');
    root.setAttribute('data-high-contrast-focus', settings.highContrastFocus ? 'on' : 'off');
    root.style.setProperty('--ui-font-size', FONT_SIZE_PX[settings.fontSizeScale]);

    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [resolvedTheme, settings]);

  const openSettings = useCallback((section?: SettingsSectionId) => {
    if (section) setSettingsSection(section);
    setSettingsOpen(true);
  }, []);

  const closeSettings = useCallback(() => {
    setShortcutsOverlayOpen(false);
    setSettingsOpen(false);
  }, []);

  const openShortcutsOverlay = useCallback(() => {
    setSettingsOpen(true);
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
        if (k.startsWith('ronsho_cc_') && !keepKeys.has(k)) {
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

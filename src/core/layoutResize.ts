export const SIDEBAR_MIN = 220;
export const SIDEBAR_MAX = 380;
export const SIDEBAR_DEFAULT = 270;

export const COPILOT_MIN = 320;
export const COPILOT_MAX = 600;
export const COPILOT_DEFAULT = 400;

export const MIN_CENTER_WIDTH = 420;

export const SIDEBAR_WIDTH_STORAGE_KEY = 'ronsho_sidebar_width_v1';
export const COPILOT_WIDTH_STORAGE_KEY = 'ronsho_copilot_width_v1';

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (max < min) return min;
  return Math.round(Math.min(max, Math.max(min, value)));
}

/**
 * Clamps left sidebar width within [220, 380] while protecting at least 420px
 * for the center document/workspace column when the right Co-Pilot panel is open.
 */
export function clampSidebarWidth(
  requested: number,
  viewportWidth: number,
  copilotOpen: boolean,
  copilotWidth: number
): number {
  const reservedRight = copilotOpen ? copilotWidth : 0;
  const maxAllowedByViewport = viewportWidth - MIN_CENTER_WIDTH - reservedRight;
  const effectiveMax = Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, maxAllowedByViewport));
  return clampNumber(requested, SIDEBAR_MIN, effectiveMax);
}

/**
 * Clamps right AI Co-Pilot panel width within [320, 600] while protecting at least 420px
 * for the center reading column.
 */
export function clampCopilotWidth(
  requested: number,
  viewportWidth: number,
  sidebarOpen: boolean,
  sidebarWidth: number
): number {
  const reservedLeft = sidebarOpen ? sidebarWidth : 0;
  const maxAllowedByViewport = viewportWidth - MIN_CENTER_WIDTH - reservedLeft;
  const effectiveMax = Math.min(COPILOT_MAX, Math.max(COPILOT_MIN, maxAllowedByViewport));
  return clampNumber(requested, COPILOT_MIN, effectiveMax);
}

/**
 * Resolves safe effective widths for both side panels so the center reading area
 * NEVER shrinks below MIN_CENTER_WIDTH (420px) on any desktop viewport resize.
 */
export function resolveSafePaneWidths(params: {
  viewportWidth: number;
  sidebarOpen: boolean;
  sidebarWidth: number;
  copilotOpen: boolean;
  copilotWidth: number;
}): {
  sidebarWidth: number;
  copilotWidth: number;
  centerWidth: number;
  canDockCopilot: boolean;
} {
  const { viewportWidth, sidebarOpen, copilotOpen } = params;
  let sidebar = sidebarOpen
    ? clampNumber(params.sidebarWidth, SIDEBAR_MIN, SIDEBAR_MAX)
    : 0;
  let copilot = copilotOpen
    ? clampNumber(params.copilotWidth, COPILOT_MIN, COPILOT_MAX)
    : 0;

  // Determine whether both panels can physically coexist with >= 420px center
  const minRequiredForDock = (sidebarOpen ? SIDEBAR_MIN : 0) + COPILOT_MIN + MIN_CENTER_WIDTH;
  const canDockCopilot = copilotOpen && viewportWidth >= minRequiredForDock;

  if (!canDockCopilot) {
    copilot = 0;
  }

  // If current widths squeeze center below MIN_CENTER_WIDTH, shrink copilot first, then sidebar
  let center = viewportWidth - sidebar - copilot;
  if (center < MIN_CENTER_WIDTH && copilot > 0) {
    const deficit = MIN_CENTER_WIDTH - center;
    copilot = Math.max(COPILOT_MIN, copilot - deficit);
    center = viewportWidth - sidebar - copilot;
  }
  if (center < MIN_CENTER_WIDTH && sidebar > 0) {
    const deficit = MIN_CENTER_WIDTH - center;
    sidebar = Math.max(SIDEBAR_MIN, sidebar - deficit);
    center = viewportWidth - sidebar - copilot;
  }

  return {
    sidebarWidth: sidebarOpen ? sidebar : clampNumber(params.sidebarWidth, SIDEBAR_MIN, SIDEBAR_MAX),
    copilotWidth: canDockCopilot ? copilot : clampNumber(params.copilotWidth, COPILOT_MIN, COPILOT_MAX),
    centerWidth: Math.max(0, center),
    canDockCopilot,
  };
}

export function loadStoredWidth(key: string, fallback: number, min: number, max: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return fallback;
    return clampNumber(parsed, min, max);
  } catch {
    return fallback;
  }
}

export function saveStoredWidth(key: string, width: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, String(Math.round(width)));
  } catch {
    // ignore storage quota errors
  }
}

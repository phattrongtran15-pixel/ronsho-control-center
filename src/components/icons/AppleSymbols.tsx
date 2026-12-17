import React from 'react';
import type { ModuleId } from '../../types/controlCenter';

export interface AppleSymbolProps {
  className?: string;
  size?: number;
  strokeWidth?: number;
  /** Render subtle SF-Symbols hierarchical dual-tone accent fill */
  duotone?: boolean;
}

const baseProps = (size: number, strokeWidth: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className: `shrink-0 ${className ?? ''}`.trim(),
  'aria-hidden': true as const,
});

/** Apple SF Symbol: square.grid.2x2 (Executive Overview) */
export const SfSquareGrid: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2.1" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.16 : 0} />
    <rect x="13.3" y="3.5" width="7.2" height="7.2" rx="2.1" />
    <rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2.1" />
    <rect x="13.3" y="13.3" width="7.2" height="7.2" rx="2.1" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.16 : 0} />
  </svg>
);

/** Apple SF Symbol: checkmark.seal (Approvals & GP-07 Verification) */
export const SfCheckmarkSeal: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path
      d="M12 2.75l2.2 1.35 2.58-.2 1.12 2.34 2.15 1.44-.42 2.55 1.37 2.2-1.37 2.2.42 2.55-2.15 1.44-1.12 2.34-2.58-.2L12 21.25l-2.2-1.35-2.58.2-1.12-2.34-2.15-1.44.42-2.55L3 12.43l1.37-2.2-.42-2.55 2.15-1.44 1.12-2.34 2.58.2L12 2.75z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.14 : 0}
    />
    <path d="M8.8 12.4l2.15 2.15 4.45-4.55" />
  </svg>
);

/** Apple SF Symbol: doc.richtext (Report Publishing Studio) */
export const SfDocRichtext: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path
      d="M6.5 3h7.6L19 7.9V18.5A2.5 2.5 0 0 1 16.5 21h-10A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.13 : 0}
    />
    <path d="M14 3v4.5a1 1 0 0 0 1 1H19" />
    <path d="M8 12.2h8" />
    <path d="M8 16h5.5" />
    <path d="M8 8.5h3" />
  </svg>
);

/** Apple SF Symbol: rectangle.3.group (Work Governance & Kanban) */
export const SfWorkColumns: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <rect x="3" y="4" width="18" height="16" rx="3" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.1 : 0} />
    <rect x="6" y="7.5" width="3.5" height="9" rx="1.1" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.22 : 0} />
    <rect x="11.2" y="7.5" width="3.5" height="5.8" rx="1.1" />
    <path d="M16.8 7.5v8.8" />
  </svg>
);

/** Apple SF Symbol: cpu / Apple Intelligence neural chip (AI Agents) */
export const SfAppleCpu: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <rect x="6" y="6" width="12" height="12" rx="3.2" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.15 : 0} />
    <rect x="9.5" y="9.5" width="5" height="5" rx="1.2" />
    <path d="M9.2 3v3M14.8 3v3M9.2 18v3M14.8 18v3M3 9.2h3M3 14.8h3M18 9.2h3M18 14.8h3" />
  </svg>
);

/** Apple SF Symbol: point.3.connected.trianglepath.dotted (A2A Multi-Agent Orchestration) */
export const SfPoint3Network: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path d="M10.4 7.7L6.7 14.2M13.6 7.7l3.7 6.5M8.8 16.8h6.4" />
    <circle cx="12" cy="5.5" r="2.5" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.2 : 0} />
    <circle cx="5.8" cy="16.8" r="2.5" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.14 : 0} />
    <circle cx="18.2" cy="16.8" r="2.5" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.14 : 0} />
  </svg>
);

/** Apple SF Symbol: checkmark.shield (Infrastructure, B03 Security & Locks) */
export const SfShieldCheck: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path
      d="M12 2.8L4.5 5.8v5.7c0 4.6 3.15 8.2 7.5 9.7 4.35-1.5 7.5-5.1 7.5-9.7V5.8L12 2.8z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.14 : 0}
    />
    <path d="M9 12.1l2 2 4.2-4.3" />
  </svg>
);

/** Apple SF Symbol: scope / precision inspector (A2A Protocol Inspector) */
export const SfScope: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <circle cx="12" cy="12" r="7.5" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.12 : 0} />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
  </svg>
);

/** Apple SF Symbol: waveform.path.ecg (Live SSE Agent Trace) */
export const SfWaveformPulse: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <rect x="2.5" y="4" width="19" height="16" rx="4" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.12 : 0} />
    <path d="M5.5 12.5h2.6l1.7-4.3 2.8 7.6 1.8-3.3h4.1" />
  </svg>
);

/** Apple SF Symbol: square.stack.3d.up (Architecture & Core Assets) */
export const SfStack3D: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path
      d="M12 3.2L20 7.6L12 12L4 7.6L12 3.2Z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.2 : 0}
    />
    <path d="M4 12l8 4.4 8-4.4" />
    <path d="M4 16.2l8 4.4 8-4.4" />
  </svg>
);

/** Apple SF Symbol: book.closed (Workflows & Knowledge) */
export const SfBookClosed: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path
      d="M5.5 4.2A2.2 2.2 0 0 1 7.7 2h9.8a1.5 1.5 0 0 1 1.5 1.5v15a1.5 1.5 0 0 1-1.5 1.5H7.7a2.2 2.2 0 0 1-2.2-2.2V4.2z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.14 : 0}
    />
    <path d="M5.5 17.5a2 2 0 0 1 2-2h11.5" />
    <path d="M9.5 6.8h5.5" />
  </svg>
);

/** Apple SF Symbol: magnifyingglass */
export const SfMagnifyingGlass: React.FC<AppleSymbolProps> = ({
  className,
  size = 15,
  strokeWidth = 1.8,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.4 15.4L20.5 20.5" />
  </svg>
);

/** Apple SF Symbol: sidebar.right */
export const SfSidebarRight: React.FC<AppleSymbolProps> = ({
  className,
  size = 15,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <path
      d="M15 4h3a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-3V4z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.16 : 0}
    />
    <path d="M15 4v16" />
  </svg>
);

/** Apple SF Symbol: gearshape */
export const SfGearShape: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.7,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <circle cx="12" cy="12" r="3" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.18 : 0} />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

/** Apple SF Symbol: sparkles / transition motion */
export const SfMotionSparkle: React.FC<AppleSymbolProps> = ({
  className,
  size = 15,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path
      d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.18 : 0}
    />
    <path d="M18.5 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z" />
  </svg>
);

/** Apple SF Symbol: paintpalette */
export const SfPaintPalette: React.FC<AppleSymbolProps> = ({
  className,
  size = 15,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path
      d="M12 3a9 9 0 0 0 0 18h1.4a2.1 2.1 0 0 0 1.55-3.52 1.6 1.6 0 0 1 1.18-2.68H18a3 3 0 0 0 3-3A8.8 8.8 0 0 0 12 3z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.14 : 0}
    />
    <circle cx="8" cy="11.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="10.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="8" r="1" fill="currentColor" stroke="none" />
  </svg>
);

/** Apple SF Symbol: doc.on.doc (Copy) */
export const SfDocOnDoc: React.FC<AppleSymbolProps> = ({
  className,
  size = 14,
  strokeWidth = 1.75,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <rect x="9" y="8" width="11" height="13" rx="2.2" />
    <path d="M5.8 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v.8" />
  </svg>
);

/** Apple SF Symbol: printer */
export const SfPrinter: React.FC<AppleSymbolProps> = ({
  className,
  size = 14,
  strokeWidth = 1.75,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path d="M7 8V4.5A1.5 1.5 0 0 1 8.5 3h7A1.5 1.5 0 0 1 17 4.5V8" />
    <rect x="3.5" y="8" width="17" height="8" rx="2.2" />
    <rect x="7" y="13.5" width="10" height="7" rx="1.4" />
  </svg>
);

/** Apple SF Symbol: ellipsis.circle (More) */
export const SfEllipsisCircle: React.FC<AppleSymbolProps> = ({
  className,
  size = 18,
  strokeWidth = 1.75,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="8.5" cy="12" r="1" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="12" r="1" fill="currentColor" stroke="none" />
  </svg>
);

/** Apple SF Symbol: play.fill */
export const SfPlayFill: React.FC<AppleSymbolProps> = ({
  className,
  size = 14,
  strokeWidth = 1.7,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path d="M7 5.5v13l11-6.5-11-6.5z" fill="currentColor" />
  </svg>
);

/** Apple SF Symbol: pause.fill */
export const SfPauseFill: React.FC<AppleSymbolProps> = ({
  className,
  size = 14,
  strokeWidth = 1.7,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor" />
    <rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor" />
  </svg>
);

/** Apple SF Symbol: arrow.clockwise (Reload / Re-verify) */
export const SfArrowClockwise: React.FC<AppleSymbolProps> = ({
  className,
  size = 14,
  strokeWidth = 1.85,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9" />
    <path d="M19.5 4.2V9h-4.8" />
  </svg>
);

/** Apple SF Symbol: arrow.down.doc (Export CSV / Download) */
export const SfArrowDownDoc: React.FC<AppleSymbolProps> = ({
  className,
  size = 14,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path
      d="M6.5 3h7.3L18.5 7.7V18.5A2.5 2.5 0 0 1 16 21H6.5A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.13 : 0}
    />
    <path d="M13.5 3v4.5a1 1 0 0 0 1 1H18.5" />
    <path d="M11.2 11.2v5.3" />
    <path d="M8.8 14.3l2.4 2.4 2.4-2.4" />
  </svg>
);

/** Apple SF Symbol: antenna.radiowaves.left.and.right (Live SSE) */
export const SfAntennaRadiowaves: React.FC<AppleSymbolProps> = ({
  className,
  size = 14,
  strokeWidth = 1.8,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    <path d="M8.5 8.5a5 5 0 0 0 0 7" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    <path d="M5.6 5.6a9 9 0 0 0 0 12.8" />
    <path d="M18.4 5.6a9 9 0 0 1 0 12.8" />
  </svg>
);

/** Apple SF Symbol: sidebar.left (Collapsible AI Sidebar) */
export const SfSidebarLeft: React.FC<AppleSymbolProps> = ({
  className,
  size = 15,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <path
      d="M6 4h3v16H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.18 : 0}
    />
    <path d="M9 4v16" />
  </svg>
);

/** Apple SF Symbol: line.3.horizontal.decrease.circle (Filter) */
export const SfFilterCircle: React.FC<AppleSymbolProps> = ({
  className,
  size = 14,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <circle cx="12" cy="12" r="9" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.12 : 0} />
    <path d="M7.5 9.5h9" />
    <path d="M9.2 12.5h5.6" />
    <path d="M10.8 15.5h2.4" />
  </svg>
);

/** Apple SF Symbol: checkmark.circle.fill (Pass / Verified) */
export const SfCheckmarkCircle: React.FC<AppleSymbolProps> = ({
  className,
  size = 15,
  strokeWidth = 1.8,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <circle cx="12" cy="12" r="9" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.16 : 0} />
    <path d="M8.5 12.3l2.3 2.3 4.8-4.9" />
  </svg>
);

/** Apple SF Symbol: xmark.circle.fill (Error / Close) */
export const SfXmarkCircle: React.FC<AppleSymbolProps> = ({
  className,
  size = 15,
  strokeWidth = 1.8,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <circle cx="12" cy="12" r="9" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.16 : 0} />
    <path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6" />
  </svg>
);

/** Apple SF Symbol: exclamationmark.triangle.fill (Warning / Anomaly) */
export const SfExclamationTriangle: React.FC<AppleSymbolProps> = ({
  className,
  size = 15,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path
      d="M10.3 4.3L3.1 17a2 2 0 0 0 1.7 3h14.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.16 : 0}
    />
    <path d="M12 9.2v4.3" />
    <circle cx="12" cy="16.5" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

/** Apple SF Symbol: checklist (Compliance Check) */
export const SfChecklist: React.FC<AppleSymbolProps> = ({
  className,
  size = 14,
  strokeWidth = 1.8,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path d="M4.5 7.5l1.6 1.6 3.1-3.3" />
    <path d="M4.5 15.5l1.6 1.6 3.1-3.3" />
    <path d="M12 7.5h7.5" />
    <path d="M12 15.5h7.5" />
  </svg>
);

/** Apple SF Symbol: lock.fill (Locks) */
export const SfLockFill: React.FC<AppleSymbolProps> = ({
  className,
  size = 13,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.18 : 0} />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
  </svg>
);

/** Apple SF Symbol: terminal (Raw JSON / Diff / Ops) */
export const SfTerminal: React.FC<AppleSymbolProps> = ({
  className,
  size = 14,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <rect x="3" y="4.5" width="18" height="15" rx="3" fill={duotone ? 'currentColor' : 'none'} fillOpacity={duotone ? 0.12 : 0} />
    <path d="M7.5 9.5l3 2.5-3 2.5" />
    <path d="M12.5 14.5h4" />
  </svg>
);

/** Apple SF Symbol: doc.text.magnifyingglass (Diff / Inspect) */
export const SfDocDiff: React.FC<AppleSymbolProps> = ({
  className,
  size = 14,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path
      d="M6.5 3h7.3L18.5 7.7V18.5A2.5 2.5 0 0 1 16 21H6.5A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.12 : 0}
    />
    <path d="M8.5 11.5h5" />
    <path d="M11 9v5" />
    <path d="M8.5 16.5h5" />
  </svg>
);

/** Apple SF Symbol: chevron.down */
export const SfChevronDown: React.FC<AppleSymbolProps> = ({
  className,
  size = 13,
  strokeWidth = 2,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path d="M6.5 9.5L12 15l5.5-5.5" />
  </svg>
);

/** Apple SF Symbol: chevron.right */
export const SfChevronRight: React.FC<AppleSymbolProps> = ({
  className,
  size = 13,
  strokeWidth = 2,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path d="M9.5 6.5L15 12l-5.5 5.5" />
  </svg>
);

/** Apple SF Symbol: checkmark */
export const SfCheckmark: React.FC<AppleSymbolProps> = ({
  className,
  size = 13,
  strokeWidth = 2.1,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path d="M5.5 12.5l4.2 4.2L18.5 7.5" />
  </svg>
);


/** Apple SF Symbol: folder.badge.plus (Live Project Hub) */
export const SfProjectFolder: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path
      d="M3.5 7.2A2.2 2.2 0 0 1 5.7 5h4.1l1.8 2.2h6.7a2.2 2.2 0 0 1 2.2 2.2v7.4a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2V7.2z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.15 : 0}
    />
    <path d="M12 10.6v4.6M9.7 12.9h4.6" />
  </svg>
);

/** Apple SF Symbol: heart.text.square / stethoscope pulse (Self-Health & AIOS Contract) */
export const SfStethoscopePulse: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <rect
      x="3"
      y="3.5"
      width="18"
      height="17"
      rx="4"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.14 : 0}
    />
    <path d="M6.2 12.2h2.4l1.6-3.8 2.6 7.1 1.7-3.3h3.3" />
  </svg>
);

/** Apple SF Symbol: bubble.left.and.sparkles (Resident AI Steward Platform) */
export const SfStewardChat: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <path
      d="M4.5 6.5A3.5 3.5 0 0 1 8 3h8a3.5 3.5 0 0 1 3.5 3.5v6A3.5 3.5 0 0 1 16 16h-4.6L7.5 19.5V16H8a3.5 3.5 0 0 1-3.5-3.5v-6z"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.14 : 0}
    />
    <path d="M9 9.5h6M9 12.5h3.8" />
  </svg>
);

/** Apple SF Symbol: doc.text.below.ecg / Note & Canvas Studio */
export const SfNoteCanvas: React.FC<AppleSymbolProps> = ({
  className,
  size = 16,
  strokeWidth = 1.75,
  duotone = true,
}) => (
  <svg {...baseProps(size, strokeWidth, className)}>
    <rect
      x="4"
      y="3"
      width="16"
      height="18"
      rx="3"
      fill={duotone ? 'currentColor' : 'none'}
      fillOpacity={duotone ? 0.14 : 0}
    />
    <path d="M8 8h8M8 12h5.5M8 16h4" />
    <path d="M15.5 14.5l2 2" />
  </svg>
);

/** Unified Apple SF Symbol mapper for all canonical & legacy module IDs */
export function renderAppleModuleIcon(moduleId: ModuleId, size = 16, className = ''): React.ReactNode {
  switch (moduleId) {
    case 'M01_EXECUTIVE':
      return <SfSquareGrid size={size} className={className} />;
    case 'M02_DECISIONS':
    case 'M07_VERIFICATION':
      return <SfCheckmarkSeal size={size} className={className} />;
    case 'M11_REPORTS':
      return <SfDocRichtext size={size} className={className} />;
    case 'M03_WORK':
      return <SfWorkColumns size={size} className={className} />;
    case 'M04_AI_FLEET':
      return <SfAppleCpu size={size} className={className} />;
    case 'M13_A2A_FLEET_COMMAND':
      return <SfPoint3Network size={size} className={className} />;
    case 'M05_SAFETY_LOCKS':
    case 'M06_RUNTIME_OPS':
      return <SfShieldCheck size={size} className={className} />;
    case 'M12_A2A_INSPECTOR':
      return <SfScope size={size} className={className} />;
    case 'M14_AGENT_LIVE_TRACE':
      return <SfWaveformPulse size={size} className={className} />;
    case 'M08_ARCHITECTURE':
    case 'M09_ASSETS':
      return <SfStack3D size={size} className={className} />;
    case 'M20_AUTOMATION_CONTROL':
      return <SfPoint3Network size={size} className={className} />;
    case 'M21_SYSTEM_ARSENAL':
      return <SfAppleCpu size={size} className={className} />;
    case 'M10_KNOWLEDGE':
      return <SfBookClosed size={size} className={className} />;
    case 'M19_CHAT_TRUTH':
    case 'M15_PROJECT_HUB':
      return <SfProjectFolder size={size} className={className} />;
    case 'M16_SELF_HEALTH':
      return <SfStethoscopePulse size={size} className={className} />;
    case 'M17_AI_STEWARD':
      return <SfStewardChat size={size} className={className} />;
    case 'M18_AI_NOTES':
      return <SfNoteCanvas size={size} className={className} />;
    case 'CMD_WORK':
      return <SfWorkColumns size={size} className={className} />;
    case 'CMD_SESSIONS':
      return <SfAppleCpu size={size} className={className} />;
    case 'CMD_HEALTH':
      return <SfStethoscopePulse size={size} className={className} />;
    case 'CMD_TRACES':
      return <SfWaveformPulse size={size} className={className} />;
    case 'CMD_AI_GUIDE':
      return <SfBookClosed size={size} className={className} />;
  }
}

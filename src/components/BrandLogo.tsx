import React from 'react';
import { useI18n } from '../i18n/I18nContext';

interface BrandLogoProps {
  compact?: boolean;
  size?: number;
  versionTag?: string;
  statusLabel?: string;
}

/**
 * Standardized RON-SHO brand lockup:
 * Unified flexbox container aligning the symmetrical 4-axis geometric emblem,
 * product title, and concise version/status metadata on a balanced optical grid.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  size = 28,
  versionTag,
  statusLabel,
}) => {
  const { t } = useI18n();

  return (
    <div
      data-testid="brand-lockup"
      className="inline-flex items-center gap-2.5 shrink-0 select-none min-w-0"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Symmetrical precision outer ring */}
        <circle
          cx="18"
          cy="18"
          r="13.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeOpacity="0.92"
        />
        {/* 4 symmetrical cardinal registration ticks */}
        <line x1="18" y1="2.5" x2="18" y2="8" stroke="var(--accent-primary)" strokeWidth="2.4" />
        <line
          x1="18"
          y1="28"
          x2="18"
          y2="33.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeOpacity="0.55"
        />
        <line
          x1="2.5"
          y1="18"
          x2="7.5"
          y2="18"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeOpacity="0.55"
        />
        <line
          x1="28.5"
          y1="18"
          x2="33.5"
          y2="18"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeOpacity="0.55"
        />
        {/* Optical center sovereign node */}
        <circle cx="18" cy="18" r="3.4" fill="var(--accent-primary)" />
      </svg>

      {!compact && (
        <div className="flex flex-col justify-center min-w-0 leading-none">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="font-display text-[14.5px] font-bold tracking-[-0.02em] text-[var(--text-primary)] whitespace-nowrap">
              {t('brand.name')}
            </span>
            <span className="font-display text-[14.5px] font-medium tracking-[-0.015em] text-[var(--text-secondary)] whitespace-nowrap">
              Control
            </span>
          </div>
          {(versionTag || statusLabel) && (
            <div
              data-testid="brand-version-status"
              className="mt-1 flex items-center gap-1.5 font-mono-tech text-[10.5px] leading-none text-[var(--text-muted)] whitespace-nowrap truncate tabular-nums"
            >
              {versionTag && <span>{versionTag}</span>}
              {versionTag && statusLabel && <span aria-hidden="true">·</span>}
              {statusLabel && (
                <span className="text-[var(--text-secondary)] truncate">{statusLabel}</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

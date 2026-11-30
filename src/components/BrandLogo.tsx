import React from 'react';
import { useI18n } from '../i18n/I18nContext';

interface BrandLogoProps {
  compact?: boolean;
  size?: number;
}

/**
 * RON AIOS geometric vector emblem:
 * - Precision circle with two symmetrical breaks (at 12 o'clock and 6 o'clock)
 * - Solid center point
 * - Dynamic Signal Accent directional triangle positioned at 12 o'clock
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, size = 26 }) => {
  const { t } = useI18n();

  return (
    <div className="flex items-center gap-2.5 shrink-0 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M14.2 31.4 A14 14 0 0 1 14.2 4.6"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="butt"
        />
        <path
          d="M21.8 4.6 A14 14 0 0 1 21.8 31.4"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="butt"
        />
        <circle cx="18" cy="18" r="3.2" fill="currentColor" />
        <polygon points="18,1.5 21.4,7.4 14.6,7.4" fill="var(--accent-primary)" />
      </svg>

      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-[15px] font-bold tracking-[0.06em] text-[var(--text-primary)] whitespace-nowrap">
            {t('brand.name')} <span className="text-[var(--accent-primary)]">{t('brand.control')}</span>
          </span>
          <span className="hidden sm:block font-mono-tech text-[10px] tracking-[0.11em] text-[var(--text-muted)] whitespace-nowrap mt-0.5 uppercase">
            {t('brand.sub')}
          </span>
        </div>
      )}
    </div>
  );
};

import React from 'react';

interface StewardGlyphProps {
  size?: number;
  variant?: 'badge' | 'plain';
  className?: string;
}

/**
 * RON-SHO Workspace Agent signature emblem: geometric four-point compass star
 * rendered inside a crisp RON-SHO orange rounded square or clean monochrome mark.
 */
export const StewardGlyph: React.FC<StewardGlyphProps> = ({
  size = 24,
  variant = 'badge',
  className = '',
}) => {
  const starSize = variant === 'badge' ? Math.round(size * 0.6) : size;
  const star = (
    <svg
      width={starSize}
      height={starSize}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={variant === 'plain' ? className : undefined}
    >
      <path
        d="M12 2.4L14.55 9.45L21.6 12L14.55 14.55L12 21.6L9.45 14.55L2.4 12L9.45 9.45L12 2.4Z"
        fill="currentColor"
      />
    </svg>
  );

  if (variant === 'plain') {
    return star;
  }

  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundColor: 'var(--accent-primary)',
        color: 'var(--accent-primary-ink)',
      }}
      className={`inline-flex items-center justify-center rounded-[8px] shrink-0 ${className}`}
    >
      {star}
    </span>
  );
};

import React from 'react';

interface ArcLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

export const ArcLogo: React.FC<ArcLogoProps> = ({
  size = 'md',
  showWordmark = true,
  className = '',
}) => {
  const dims =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-9 h-9' : 'w-8 h-8';
  const textClass =
    size === 'sm'
      ? 'text-lg'
      : size === 'lg'
        ? 'text-2xl'
        : 'text-xl';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${dims} shrink-0`}
        aria-hidden="true"
      >
        <rect
          x="1.5"
          y="1.5"
          width="61"
          height="61"
          rx="15"
          fill="#0B0B0D"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1.5"
        />
        <path
          d="M44.5 19.5A17.5 17.5 0 1 0 44.5 44.5"
          stroke="#FFFFFF"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M28.5 24.4L42 32L28.5 39.6V24.4Z"
          fill="var(--color-accent)"
        />
      </svg>
      {showWordmark && (
        <span
          className={`${textClass} font-bold tracking-tight leading-none lowercase`}
          style={{ color: 'var(--color-text-primary)' }}
        >
          arc
        </span>
      )}
    </div>
  );
};

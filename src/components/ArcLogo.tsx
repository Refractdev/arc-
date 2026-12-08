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
    size === 'sm' ? 'w-6 h-6' : size === 'lg' ? 'w-9 h-9' : 'w-7 h-7';
  const textClass =
    size === 'sm'
      ? 'text-lg'
      : size === 'lg'
        ? 'text-2xl'
        : 'text-xl';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${dims} shrink-0`}
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="10" fill="var(--color-surface-2)" />
        <path
          d="M9.5 26.5C13.5 14.5 26.5 14.5 30.5 26.5"
          stroke="var(--color-text-primary)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle cx="20" cy="24" r="2.6" fill="var(--color-accent)" />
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

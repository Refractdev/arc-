import React from 'react';

export const Skip10Icon: React.FC<{ direction: 'back' | 'forward'; className?: string }> = ({
  direction,
  className,
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 40 40"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {direction === 'back' ? (
      <>
        <path d="M12 12H5V5" />
        <path d="M6 12a15 15 0 1 1-1 13" />
      </>
    ) : (
      <>
        <path d="M28 12h7V5" />
        <path d="M34 12a15 15 0 1 0 1 13" />
      </>
    )}
    <text x="20" y="24" textAnchor="middle" fill="currentColor" stroke="none" fontSize="11" fontWeight="700">10</text>
  </svg>
);

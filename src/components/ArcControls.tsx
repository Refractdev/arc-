import React from 'react';
import { Check, ChevronLeft, Play, Plus, Settings, Share2 } from 'lucide-react';

interface ButtonBaseProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children?: React.ReactNode;
}

export const PrimaryButton: React.FC<ButtonBaseProps> = ({ children, className = '', type = 'button', ...props }) => (
  <button type={type} className={`arc-ui-primary ${className}`} {...props}>
    {children ?? <><Play className="arc-ui-icon" aria-hidden="true" /><span>Play</span></>}
  </button>
);

export const AccentButton: React.FC<ButtonBaseProps> = ({ children, className = '', type = 'button', ...props }) => (
  <button type={type} className={`arc-ui-accent ${className}`} {...props}>
    {children}
  </button>
);

export const SecondaryPill: React.FC<ButtonBaseProps> = ({ children, className = '', type = 'button', ...props }) => (
  <button type={type} className={`arc-ui-secondary ${className}`} {...props}>
    {children}
  </button>
);

interface CircleButtonProps extends ButtonBaseProps {
  active?: boolean;
  icon?: React.ReactNode;
}

export const CircleButton: React.FC<CircleButtonProps> = ({ active = false, icon, className = '', type = 'button', 'aria-label': ariaLabel, ...props }) => (
  <button
    type={type}
    className={`arc-ui-circle ${className}`}
    aria-pressed={active || undefined}
    aria-label={ariaLabel}
    {...props}
  >
    <span className="arc-ui-circle-face" aria-hidden="true">
      {icon ?? (active ? <Check className="arc-ui-icon" strokeWidth={2.5} /> : <Plus className="arc-ui-icon" strokeWidth={2.4} />)}
    </span>
  </button>
);

interface WatchTogetherButtonProps extends ButtonBaseProps {
  label?: string;
}

export const WatchTogetherButton: React.FC<WatchTogetherButtonProps> = ({ label, className = '', type = 'button', 'aria-label': ariaLabel, ...props }) => (
  <button type={type} className={`arc-ui-watch ${className}`} aria-label={ariaLabel ?? label} {...props}>
    <span className="arc-ui-watch-face" aria-hidden="true">
      <svg viewBox="0 0 24 24" className="arc-ui-watch-icon" fill="currentColor" aria-hidden="true">
        <path d="M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm6.5 1a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5ZM9.5 13c-3.5 0-6.5 1.85-6.5 4.4 0 .88.68 1.6 1.6 1.6h9.8c.92 0 1.6-.72 1.6-1.6C16 14.85 13 13 9.5 13Zm6.8.35c-.6 0-1.15.1-1.64.26 1.44.98 2.34 2.32 2.34 3.79 0 .56-.14 1.09-.38 1.6h3.28c.88 0 1.6-.72 1.6-1.6 0-2.15-2.3-4.05-5.2-4.05Z" />
      </svg>
    </span>
    {label ? <span className="arc-ui-watch-label">{label}</span> : null}
  </button>
);

interface GlassIconButtonProps extends ButtonBaseProps {
  variant?: 'back' | 'share' | 'settings' | 'close';
  icon?: React.ReactNode;
}

export const GlassIconButton: React.FC<GlassIconButtonProps> = ({ variant = 'back', icon, className = '', type = 'button', 'aria-label': ariaLabel, ...props }) => {
  const resolvedIcon = icon ?? (
    variant === 'share'
      ? <Share2 className="arc-ui-icon" />
      : variant === 'settings'
        ? <Settings className="arc-ui-icon" />
        : variant === 'close'
          ? <span aria-hidden="true">×</span>
          : <ChevronLeft className="arc-ui-icon" strokeWidth={2.4} />
  );
  return (
    <button type={type} className={`arc-ui-glass ${className}`} aria-label={ariaLabel} {...props}>
      {resolvedIcon}
    </button>
  );
};

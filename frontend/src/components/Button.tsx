import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './ui.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary';
  size?: 'md' | 'sm';
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={`kp-btn kp-btn--${variant} kp-btn--${size} ${
        fullWidth ? 'kp-btn--full' : ''
      } ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}

import type { CSSProperties } from 'react';

interface LogoProps {
  variant?: 'default' | 'on-brand';
}

export function Logo({ variant = 'default' }: LogoProps) {
  const isOnBrand = variant === 'on-brand';

  const markStyle: CSSProperties = {
    position: 'relative',
    width: 36,
    height: 36,
    borderRadius: 'var(--kp-radius-md)',
    backgroundColor: isOnBrand ? 'var(--kp-bg-surface)' : 'var(--kp-bg-brand)',
    color: isOnBrand ? 'var(--kp-text-brand)' : 'var(--kp-text-on-brand)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: 20,
    lineHeight: '28px',
    letterSpacing: '-0.2px',
    flexShrink: 0,
  };

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <div style={markStyle}>
        <span>K</span>
        <span
          style={{
            position: 'absolute',
            top: 4,
            right: 4,
            width: 8,
            height: 8,
            borderRadius: 'var(--kp-radius-full)',
            backgroundColor: 'var(--kp-bg-accent)',
          }}
        />
      </div>
      <span
        style={{
          fontWeight: 700,
          fontSize: 20,
          lineHeight: '28px',
          letterSpacing: '-0.2px',
          color: isOnBrand ? 'var(--kp-text-on-brand)' : 'var(--kp-text-primary)',
        }}
      >
        Kapanin
      </span>
    </div>
  );
}

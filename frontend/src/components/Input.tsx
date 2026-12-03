import type { InputHTMLAttributes } from 'react';
import './ui.css';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function Input({ label, id, className = '', ...rest }: InputProps) {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className={`kp-field ${className}`.trim()}>
      <label className="kp-field__label" htmlFor={inputId}>
        {label}
      </label>
      <input id={inputId} className="kp-field__input" {...rest} />
    </div>
  );
}

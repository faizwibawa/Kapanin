import type { RecommendationStatus } from '../types/kapanin';
import './ui.css';

interface StatusBadgeProps {
  status: RecommendationStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const key = status.toLowerCase();
  return (
    <span className={`kp-badge kp-badge--${key}`}>
      <span className="kp-badge__dot" />
      <span>{status}</span>
    </span>
  );
}

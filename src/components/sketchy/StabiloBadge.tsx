import type { ComponentChildren } from 'preact';
import type { StabiloColor } from '../../db/schema';

interface StabiloBadgeProps {
  color?: StabiloColor;
  children: ComponentChildren;
}

export function StabiloBadge({ color = 'yellow', children }: StabiloBadgeProps) {
  return <span class={`stabilo-badge stabilo-bg-${color}`}>{children}</span>;
}

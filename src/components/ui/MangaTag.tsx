import type { ReactNode } from 'react';
import { RARITY_BADGE_CLASS } from '../../game/characterAssets';
import type { CharacterRarity } from '../../game/types';

export type MangaTagVariant =
  | 'yellow'
  | 'dark'
  | 'primary'
  | 'cyan'
  | 'danger'
  | 'equipped'
  | 'soft'
  | 'white'
  | 'rarity';

export interface MangaTagProps {
  children: ReactNode;
  variant?: MangaTagVariant;
  rarity?: CharacterRarity;
  skew?: boolean;
  mono?: boolean;
  size?: 'xs' | 'sm';
  className?: string;
  title?: string;
}

const VARIANT_CLASS: Record<Exclude<MangaTagVariant, 'rarity'>, string> = {
  yellow: 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)]',
  dark: 'border-[var(--ui-ink)] bg-[var(--ui-ink)] text-[var(--ui-accent)]',
  primary: 'border-[var(--ui-ink)] bg-[var(--ui-primary)] text-white',
  cyan: 'border-[var(--ui-ink)] bg-[var(--ui-cyan)] text-[var(--ui-ink)]',
  danger: 'border-[var(--ui-ink)] bg-[var(--ui-danger)] text-white',
  equipped: 'border-[var(--ui-ink)] bg-[var(--ui-equipped)] text-white',
  soft: 'border-[var(--ui-ink)]/35 bg-[var(--ui-soft)] text-[var(--ui-ink)]',
  white: 'border-[var(--ui-ink)] bg-[var(--ui-surface)] text-[var(--ui-ink)]',
};

export function MangaTag({
  children,
  variant = 'yellow',
  rarity = 'A',
  skew = false,
  mono = false,
  size = 'xs',
  className = '',
  title,
}: MangaTagProps) {
  const colorClass =
    variant === 'rarity'
      ? `border-[var(--ui-ink)] ${RARITY_BADGE_CLASS[rarity]}`
      : VARIANT_CLASS[variant];

  return (
    <span
      title={title}
      className={`inline-flex shrink-0 items-center justify-center border-[1.5px] whitespace-nowrap font-black leading-none ${
        size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-[11px]'
      } ${skew ? '-skew-x-6' : ''} ${mono ? 'font-mono-num' : ''} ${colorClass} ${className}`}
    >
      {children}
    </span>
  );
}

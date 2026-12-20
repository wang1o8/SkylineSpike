import type { HTMLAttributes, ReactNode } from 'react';

export interface MangaCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: 'white' | 'dark' | 'soft' | 'claimable' | 'accent';
  shadow?: 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'accent' | 'cyan';
  border?: 'normal' | 'thick' | 'accent';
  tapeColor?: 'none' | 'cyan' | 'yellow' | 'red';
  tapePosition?: 'left' | 'right';
  indexNumber?: number | string;
  interactive?: boolean;
  tilt?: 'none' | 'left' | 'right';
}

const VARIANT_CLASS: Record<NonNullable<MangaCardProps['variant']>, string> = {
  white: 'bg-[var(--ui-surface)] text-[var(--ui-ink)]',
  dark: 'bg-[var(--ui-ink)] text-white',
  soft: 'bg-[var(--ui-soft)] text-[var(--ui-ink)]',
  claimable: 'bg-[var(--ui-claimable)] text-[var(--ui-ink)]',
  accent: 'bg-[var(--ui-accent)] text-[var(--ui-ink)]',
};

const SHADOW_CLASS: Record<NonNullable<MangaCardProps['shadow']>, string> = {
  none: '',
  xs: 'ui-shadow-xs',
  sm: 'ui-shadow-sm',
  md: 'ui-shadow-md',
  lg: 'ui-shadow-lg',
  accent: 'ui-shadow-accent',
  cyan: 'ui-shadow-cyan',
};

const BORDER_CLASS: Record<NonNullable<MangaCardProps['border']>, string> = {
  normal: 'ui-ink-border',
  thick: 'ui-ink-border-thick',
  accent: 'border-[2.5px] border-[var(--ui-accent)] ring-2 ring-[var(--ui-ink)]',
};

const TAPE_BG: Record<Exclude<NonNullable<MangaCardProps['tapeColor']>, 'none'>, string> = {
  cyan: 'bg-[var(--ui-cyan)]',
  yellow: 'bg-[var(--ui-accent)]',
  red: 'bg-[var(--ui-danger)]',
};

const TILT_CLASS: Record<NonNullable<MangaCardProps['tilt']>, string> = {
  none: '',
  left: '-rotate-[0.6deg]',
  right: 'rotate-[0.6deg]',
};

export function MangaCard({
  children,
  variant = 'white',
  shadow = 'sm',
  border = 'normal',
  tapeColor = 'none',
  tapePosition = 'left',
  indexNumber,
  interactive = false,
  tilt = 'none',
  className = '',
  ...rest
}: MangaCardProps) {
  return (
    <div
      className={`relative ${BORDER_CLASS[border]} ${VARIANT_CLASS[variant]} ${SHADOW_CLASS[shadow]} ${TILT_CLASS[tilt]} ${
        interactive ? 'ui-pressable cursor-pointer' : ''
      } ${className}`}
      {...rest}
    >
      {tapeColor !== 'none' && (
        <span
          aria-hidden="true"
          className={`ui-ink-border pointer-events-none absolute -top-2 z-20 h-2.5 w-8 ${
            tapePosition === 'left' ? 'left-3 -rotate-3' : 'right-8 rotate-2'
          } ${TAPE_BG[tapeColor]}`}
        />
      )}

      {indexNumber !== undefined && (
        <span
          aria-hidden="true"
          className={`font-mono-num pointer-events-none absolute -top-2.5 -right-2 z-20 flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-black ${
            variant === 'dark'
              ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)]'
              : 'border-white bg-[var(--ui-ink)] text-white ring-2 ring-[var(--ui-ink)]'
          }`}
        >
          {indexNumber}
        </span>
      )}

      {children}
    </div>
  );
}

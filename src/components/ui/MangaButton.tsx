import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from 'react';
import { playGlobalUiSfx } from '../../game/audio';
import type { UiSfxKind } from '../../game/audioConfig';

export type MangaButtonVariant =
  | 'primary'
  | 'cobalt'
  | 'soft'
  | 'white'
  | 'dark'
  | 'danger'
  | 'equipped';

export type MangaButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface MangaButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: MangaButtonVariant;
  size?: MangaButtonSize;
  font?: 'sans' | 'anton';
  shadow?: 'none' | 'xs' | 'sm' | 'md';
  fullWidth?: boolean;
  sfx?: UiSfxKind | 'none';
}

const VARIANT_CLASS: Record<MangaButtonVariant, string> = {
  primary:
    'ui-ink-border bg-[var(--ui-accent)] text-[var(--ui-ink)] hover:bg-[var(--ui-accent-hover)]',
  cobalt:
    'ui-ink-border bg-[var(--ui-primary)] text-white hover:brightness-105',
  soft:
    'border-2 border-[var(--ui-ink)] bg-[var(--ui-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-surface)]',
  white:
    'ui-ink-border bg-[var(--ui-surface)] text-[var(--ui-ink)] hover:bg-[var(--ui-claimable)]',
  dark:
    'ui-ink-border bg-[var(--ui-ink)] text-[var(--ui-accent)] hover:bg-[var(--ui-ink-hover)]',
  danger:
    'ui-ink-border bg-[var(--ui-danger)] text-white hover:brightness-105',
  equipped:
    'ui-ink-border bg-[var(--ui-equipped)] text-white hover:brightness-105',
};

const SIZE_CLASS: Record<MangaButtonSize, string> = {
  xs: 'min-h-[30px] px-2 py-1 text-[11px]',
  sm: 'sg-tap px-2.5 py-1.5 text-xs',
  md: 'sg-tap px-3.5 py-2 text-xs sm:text-sm',
  lg: 'sg-tap px-5 py-2.5 text-sm sm:text-base',
};

const SHADOW_CLASS: Record<NonNullable<MangaButtonProps['shadow']>, string> = {
  none: '',
  xs: 'ui-shadow-xs',
  sm: 'ui-shadow-sm',
  md: 'ui-shadow-md',
};

function defaultSfxForVariant(variant: MangaButtonVariant): UiSfxKind {
  if (variant === 'primary' || variant === 'cobalt' || variant === 'equipped') return 'confirm';
  if (variant === 'danger') return 'back';
  return 'click';
}

export function MangaButton({
  children,
  variant = 'primary',
  size = 'md',
  font = 'sans',
  shadow = 'xs',
  fullWidth = false,
  className = '',
  disabled,
  type = 'button',
  sfx,
  onClick,
  onMouseEnter,
  ...rest
}: MangaButtonProps) {
  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (!disabled && sfx !== 'none') {
      playGlobalUiSfx(sfx ?? defaultSfxForVariant(variant));
    }
    onClick?.(e);
  };

  const handleMouseEnter = (e: MouseEvent<HTMLButtonElement>) => {
    if (!disabled && sfx !== 'none') {
      playGlobalUiSfx('hover');
    }
    onMouseEnter?.(e);
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      onMouseEnter={handleMouseEnter}
      className={`ui-pressable inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap ${
        font === 'anton' ? 'font-anton tracking-wider uppercase' : 'font-extrabold'
      } ${VARIANT_CLASS[variant]} ${SIZE_CLASS[size]} ${SHADOW_CLASS[shadow]} ${
        fullWidth ? 'w-full' : ''
      } disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

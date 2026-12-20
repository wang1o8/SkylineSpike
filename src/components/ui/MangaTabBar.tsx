import type { ReactNode } from 'react';
import { playGlobalUiSfx } from '../../game/audio';

export interface MangaTabItem<T extends string = string> {
  id: T;
  label: string;
  badge?: number | string;
  badgeTone?: 'danger' | 'primary' | 'dark';
  icon?: ReactNode;
  testId?: string;
}

export interface MangaTabBarProps<T extends string = string> {
  items: readonly MangaTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  size?: 'sm' | 'md';
  tone?: 'yellow' | 'dark';
  ariaLabel?: string;
  className?: string;
}

/**
 * Square-cornered Neo-Brutalist tab bar matching the Figma mockups (white bordered bar,
 * yellow or dark ink active tab, crisp red/blue notification badges).
 */
export function MangaTabBar<T extends string = string>({
  items,
  activeId,
  onChange,
  size = 'md',
  tone = 'yellow',
  ariaLabel,
  className = '',
}: MangaTabBarProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`ui-ink-border ui-shadow-xs inline-flex shrink-0 items-center gap-1 bg-[var(--ui-surface)] p-1 short:gap-0.5 short:p-0.5 ${className}`}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        const activeClass =
          tone === 'dark'
            ? 'ui-ink-border bg-[var(--ui-ink)] text-[var(--ui-accent)]'
            : 'ui-ink-border bg-[var(--ui-accent)] text-[var(--ui-ink)]';
        const badgeBg =
          item.badgeTone === 'primary'
            ? 'bg-[var(--ui-primary)] text-white'
            : item.badgeTone === 'dark'
              ? 'bg-[var(--ui-ink)] text-[var(--ui-accent)]'
              : 'bg-[var(--ui-danger)] text-white';

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            data-testid={item.testId}
            onClick={() => {
              if (!active) playGlobalUiSfx('tab');
              onChange(item.id);
            }}
            className={`ui-pressable flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap font-extrabold transition-colors ${
              size === 'sm'
                ? 'min-h-[30px] px-2.5 py-1 text-[11px] short:min-h-[28px] short:px-2 short:py-0.5 short:text-[10px]'
                : 'sg-tap px-3 py-1.5 text-xs short:min-h-[30px] short:px-2 short:py-0.5 short:text-[11px]'
            } ${
              active
                ? activeClass
                : 'border-2 border-transparent bg-transparent text-[var(--ui-ink)] hover:bg-[var(--ui-soft)]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge !== 0 && item.badge !== '' && (
              <span
                className={`font-mono-num border border-[var(--ui-ink)] px-1 py-0.5 text-[10px] leading-none font-black ${badgeBg}`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

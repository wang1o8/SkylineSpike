import type { ReactNode } from 'react';

export interface MangaHazardStripProps {
  heightClass?: string;
  height?: string;
  className?: string;
}

export function MangaHazardStrip({
  heightClass,
  height,
  className = '',
}: MangaHazardStripProps) {
  const resolvedHeight = heightClass ?? height ?? 'h-2';
  return (
    <div
      aria-hidden="true"
      className={`ui-hazard-stripe w-full border-y border-[var(--ui-ink)] ${resolvedHeight} ${className}`}
    />
  );
}

export interface MangaSectionLabelProps {
  children: ReactNode;
  variant?: 'yellow-skew' | 'dark-bar' | 'ink-skew';
  right?: ReactNode;
  className?: string;
}

/**
 * Manga section header: either skewed yellow ribbon (Main Menu accent), skewed dark sticker,
 * or uniform dark header bar (used across all Settings groups and panel titles).
 */
export function MangaSectionLabel({
  children,
  variant = 'dark-bar',
  right,
  className = '',
}: MangaSectionLabelProps) {
  if (variant === 'yellow-skew') {
    return (
      <div className={`inline-flex items-center gap-2 ${className}`}>
        <span className="ui-ink-border ui-shadow-xs -skew-x-6 bg-[var(--ui-accent)] px-2.5 py-0.5 font-anton text-sm tracking-wider text-[var(--ui-ink)] uppercase">
          {children}
        </span>
        {right}
      </div>
    );
  }

  if (variant === 'ink-skew') {
    return (
      <div className={`inline-flex items-center gap-2 ${className}`}>
        <span className="ui-ink-border -skew-x-6 bg-[var(--ui-ink)] px-2.5 py-0.5 font-anton text-xs tracking-wider text-[var(--ui-accent)] uppercase">
          {children}
        </span>
        {right}
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-between gap-2 border-b-2 border-[var(--ui-ink)] bg-[var(--ui-ink)] px-3 py-1.5 text-white ${className}`}
    >
      <span className="font-anton text-sm tracking-wider text-[var(--ui-accent)] uppercase">
        {children}
      </span>
      {right}
    </div>
  );
}

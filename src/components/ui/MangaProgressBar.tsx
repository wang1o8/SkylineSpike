export interface MangaProgressBarProps {
  value: number;
  max?: number;
  tone?:
    | 'primary'
    | 'accent'
    | 'cyan'
    | 'danger'
    | 'equipped'
    | 'dark'
    | 'rarity-s'
    | 'rarity-s-plus'
    | 'rarity-ss';
  labelLeft?: string;
  labelRight?: string;
  heightClass?: string;
  trackDark?: boolean;
  className?: string;
}

const FILL_CLASS: Record<NonNullable<MangaProgressBarProps['tone']>, string> = {
  primary: 'bg-[var(--ui-primary)]',
  accent: 'bg-[var(--ui-accent)]',
  cyan: 'bg-[var(--ui-cyan)]',
  danger: 'bg-[var(--ui-danger)]',
  equipped: 'bg-[var(--ui-equipped)]',
  dark: 'bg-[var(--ui-ink)]',
  'rarity-s': 'bg-[#6d28d9]',
  'rarity-s-plus': 'ui-rarity-s-plus',
  'rarity-ss': 'bg-[#E11D48]',
};

export function MangaProgressBar({
  value,
  max = 100,
  tone = 'primary',
  labelLeft,
  labelRight,
  heightClass = 'h-2.5',
  trackDark = false,
  className = '',
}: MangaProgressBarProps) {
  const safeMax = Math.max(1, max);
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));

  return (
    <div className={`w-full ${className}`}>
      {(labelLeft || labelRight) && (
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-extrabold">
          {labelLeft && (
            <span className={trackDark ? 'text-white/90' : 'text-[var(--ui-ink)]'}>
              {labelLeft}
            </span>
          )}
          {labelRight && (
            <span
              className={`font-mono-num ${
                trackDark ? 'text-[var(--ui-accent)]' : 'text-[var(--ui-primary)]'
              }`}
            >
              {labelRight}
            </span>
          )}
        </div>
      )}
      <div
        className={`w-full overflow-hidden border-2 ${heightClass} ${
          trackDark
            ? 'border-white/25 bg-[var(--ui-ink-track)]'
            : 'border-[var(--ui-ink)] bg-[var(--ui-surface)]'
        }`}
      >
        <div
          className={`h-full transition-[width] duration-300 ${FILL_CLASS[tone]}`}
          style={{ width: `${value > 0 ? Math.max(3, pct) : 0}%` }}
        />
      </div>
    </div>
  );
}

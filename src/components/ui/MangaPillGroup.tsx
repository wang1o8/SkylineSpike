export interface MangaPillOption<T extends string = string> {
  id: T;
  label: string;
  toneClass?: string;
  testId?: string;
}

export interface MangaPillGroupProps<T extends string = string> {
  options: readonly MangaPillOption<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Sub-screens use 'square' per Figma mockups; 'pill' is reserved for Main Menu difficulty */
  shape?: 'square' | 'pill';
  activeStyle?: 'yellow' | 'dark';
  size?: 'xs' | 'sm';
  fullWidth?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function MangaPillGroup<T extends string = string>({
  options,
  value,
  onChange,
  shape = 'square',
  activeStyle = 'yellow',
  size = 'sm',
  fullWidth = false,
  ariaLabel,
  className = '',
}: MangaPillGroupProps<T>) {
  const radiusClass = shape === 'pill' ? 'rounded-full' : 'rounded-none';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex shrink-0 items-center gap-1 short:gap-0.5 ${
        shape === 'square' ? 'ui-ink-border ui-shadow-xs bg-[var(--ui-surface)] p-1 short:p-0.5' : ''
      } ${fullWidth ? 'grid w-full' : ''} ${className}`}
      style={
        fullWidth
          ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }
          : undefined
      }
    >
      {options.map((opt) => {
        const active = opt.id === value;
        const activeClasses =
          activeStyle === 'dark'
            ? 'border-2 border-[var(--ui-accent)] bg-[var(--ui-ink)] text-[var(--ui-accent)] shadow-[0_0_0_1.5px_var(--ui-ink)]'
            : 'border-2 border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)]';

        const inactiveClasses = opt.toneClass
          ? `border-2 border-[var(--ui-ink)] ${opt.toneClass} opacity-85 hover:opacity-100`
          : 'border-2 border-transparent bg-[var(--ui-soft)] text-[var(--ui-ink)] hover:border-[var(--ui-ink)]/40 hover:bg-white';

        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            data-testid={opt.testId}
            onClick={() => onChange(opt.id)}
            className={`ui-pressable cursor-pointer whitespace-nowrap font-extrabold ${radiusClass} ${
              size === 'xs'
                ? 'min-h-[28px] px-2 py-0.5 text-[11px] short:min-h-[26px] short:px-1.5 short:text-[10px]'
                : 'min-h-[34px] px-2.5 py-1 text-xs short:min-h-[28px] short:px-2 short:py-0.5 short:text-[11px]'
            } ${active ? activeClasses : inactiveClasses}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

import type { ReactNode } from 'react';

export interface MangaTwoPaneProps {
  left: ReactNode;
  right: ReactNode;
  /** Default 34%/1fr, or balanced 42%/1fr, 48%/52%, 28%/1fr */
  ratio?: 'standard' | 'wide-left' | 'half' | 'narrow-left';
  className?: string;
  leftClassName?: string;
  rightClassName?: string;
}

const RATIO_CLASS: Record<NonNullable<MangaTwoPaneProps['ratio']>, string> = {
  standard:
    'grid-cols-1 land:grid-cols-[minmax(185px,34%)_minmax(0,1fr)] lg:grid-cols-[minmax(calc(var(--ui)*240px),34%)_minmax(0,1fr)]',
  'wide-left':
    'grid-cols-1 land:grid-cols-[minmax(200px,42%)_minmax(0,1fr)] lg:grid-cols-[minmax(calc(var(--ui)*260px),42%)_minmax(0,1fr)]',
  half: 'grid-cols-1 land:grid-cols-2',
  'narrow-left':
    'grid-cols-1 land:grid-cols-[minmax(175px,26%)_minmax(0,1fr)] lg:grid-cols-[minmax(calc(var(--ui)*210px),26%)_minmax(0,1fr)]',
};

/**
 * Responsive two-column manga workspace that preserves flex-1 min-h-0 scrolling
 * without clipping hard shadows. Always keeps side-by-side layout in landscape.
 */
export function MangaTwoPane({
  left,
  right,
  ratio = 'standard',
  className = '',
  leftClassName = '',
  rightClassName = '',
}: MangaTwoPaneProps) {
  return (
    <div
      className={`grid min-h-0 flex-1 gap-2.5 overflow-hidden px-2.5 pt-2 pb-2.5 short:gap-1.5 short:pt-1.5 short:pb-1.5 sm:gap-3 sm:px-4 ${RATIO_CLASS[ratio]} ${className}`}
      style={{
        paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
        paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className={`flex min-h-0 min-w-0 flex-col overflow-hidden ${leftClassName}`}>
        {left}
      </div>
      <div className={`flex min-h-0 min-w-0 flex-col overflow-hidden ${rightClassName}`}>
        {right}
      </div>
    </div>
  );
}

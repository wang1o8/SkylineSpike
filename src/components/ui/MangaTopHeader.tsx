import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { playGlobalUiSfx } from '../../game/audio';

export interface MangaTopHeaderProps {
  title: string;
  badge?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  backTestId?: string;
  center?: ReactNode;
  right?: ReactNode;
  className?: string;
}

/**
 * Standard dark #14101a top bar with #ffd400 3px bottom border, yellow Back button,
 * Anton display title + optional blue/yellow status badge and right-aligned actions/resources.
 */
export function MangaTopHeader({
  title,
  badge,
  onBack,
  backLabel = 'Quay lại',
  backTestId,
  center,
  right,
  className = '',
}: MangaTopHeaderProps) {
  return (
    <header
      className={`relative z-30 flex h-[max(44px,3.1rem)] shrink-0 items-center justify-between gap-2 border-b-[3px] border-[var(--ui-accent)] bg-[var(--ui-ink)] px-2.5 text-white short:h-[38px] short:gap-1.5 short:border-b-2 sm:px-4 ${className}`}
      style={{
        paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
      }}
    >
      <div className="flex min-w-0 items-center gap-2 short:gap-1.5 sm:gap-2.5">
        {onBack && (
          <button
            type="button"
            data-testid={backTestId}
            onClick={() => {
              playGlobalUiSfx('back');
              onBack();
            }}
            className="ui-pressable sg-tap flex h-8 shrink-0 cursor-pointer items-center gap-1 border-2 border-[var(--ui-ink)] bg-[var(--ui-accent)] px-2.5 text-xs font-extrabold whitespace-nowrap text-[var(--ui-ink)] shadow-[2px_2px_0_var(--ui-primary)] hover:bg-[var(--ui-accent-hover)] short:h-[32px] short:min-h-[32px] short:px-2 short:text-[11px] sm:h-9 sm:px-3"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 short:h-3 short:w-3" strokeWidth={2.8} aria-hidden="true" />
            <span>{backLabel}</span>
          </button>
        )}

        <h1 className="font-anton truncate text-lg leading-none tracking-wider text-white uppercase drop-shadow-[2px_2px_0_var(--ui-primary)] short:text-base sm:text-xl">
          {title}
        </h1>

        {badge && <div className="hidden shrink-0 items-center land:flex sm:flex">{badge}</div>}
      </div>

      {center && <div className="hidden min-w-0 items-center land:flex lg:flex">{center}</div>}

      {right && <div className="flex shrink-0 items-center gap-1.5 short:gap-1 sm:gap-2">{right}</div>}
    </header>
  );
}

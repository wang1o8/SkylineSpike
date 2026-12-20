import type { ReactNode } from 'react';

export interface MangaScreenShellProps {
  children: ReactNode;
  header?: ReactNode;
  subBar?: ReactNode;
  className?: string;
  zIndexClass?: string;
  showSpeedlines?: boolean;
  showBlueprintFrame?: boolean;
  ariaLabel?: string;
  role?: 'region' | 'dialog' | 'main';
  testId?: string;
}

/**
 * Full-viewport Neo-Brutalist Sports Manga screen shell with 28px grid background,
 * optional diagonal speedlines and safe-area awareness for mobile landscape.
 */
export function MangaScreenShell({
  children,
  header,
  subBar,
  className = '',
  zIndexClass = 'z-30',
  showSpeedlines = true,
  showBlueprintFrame = false,
  ariaLabel,
  role = 'region',
  testId,
}: MangaScreenShellProps) {
  return (
    <div
      role={role}
      aria-label={ariaLabel}
      data-testid={testId}
      className={`pointer-events-auto fixed inset-0 ${zIndexClass} flex h-dvh w-screen flex-col overflow-hidden ui-manga-grid-bg text-[var(--ui-ink)] ${className}`}
    >
      {showSpeedlines && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 ui-manga-speedlines short:hidden"
        />
      )}
      {showBlueprintFrame && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-14 bottom-3 z-0 border-2 border-[var(--ui-primary)]/45 short:hidden sm:inset-x-5"
        />
      )}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
        {header}
        {subBar && (
          <div
            className="shrink-0 px-3 pt-2 short:px-2 short:pt-1 sm:px-4"
            style={{
              paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
              paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
            }}
          >
            {subBar}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

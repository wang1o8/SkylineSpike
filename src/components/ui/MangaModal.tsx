import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export interface MangaModalProps {
  isOpen: boolean;
  onClose?: () => void;
  title: string;
  kicker?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidthClass?: string;
  showHazard?: boolean;
  headerBadge?: ReactNode;
  ariaLabel?: string;
  testId?: string;
  zIndexClass?: string;
  backdropClose?: boolean;
}

/**
 * Centered Neo-Brutalist Sports Manga modal with #14101a header, crisp yellow border,
 * optional hazard strip, and safe max-h-[90dvh] scrolling for mobile landscape.
 */
export function MangaModal({
  isOpen,
  onClose,
  title,
  kicker,
  children,
  footer,
  maxWidthClass = 'max-w-lg',
  showHazard = false,
  headerBadge,
  ariaLabel,
  testId,
  zIndexClass = 'z-50',
  backdropClose = false,
}: MangaModalProps) {
  if (!isOpen) return null;

  return (
    <div
      data-testid={testId}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
      onClick={backdropClose && onClose ? onClose : undefined}
      className={`pointer-events-auto fixed inset-0 ${zIndexClass} flex items-center justify-center bg-[var(--ui-ink)]/78 p-3 backdrop-blur-xs short:p-2 sm:p-4`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`ui-ink-border-thick ui-shadow-lg flex max-h-[90dvh] w-full ${maxWidthClass} flex-col overflow-hidden bg-[var(--ui-surface)] text-[var(--ui-ink)]`}
      >
        {showHazard && <div className="ui-hazard-stripe h-2 w-full shrink-0 border-b-2 border-[var(--ui-ink)] short:h-1.5" />}

        <div className="flex shrink-0 items-center justify-between gap-2 border-b-[3px] border-[var(--ui-accent)] bg-[var(--ui-ink)] px-3.5 py-2.5 text-white short:border-b-2 short:px-3 short:py-1.5 sm:px-4 sm:py-3">
          <div className="min-w-0">
            {kicker && (
              <div className="text-[10px] font-black tracking-wider text-[var(--ui-accent)] uppercase short:text-[9px]">
                {kicker}
              </div>
            )}
            <div className="flex items-center gap-2">
              <h2 className="font-anton truncate text-lg leading-tight tracking-wide text-white uppercase short:text-base sm:text-xl">
                {title}
              </h2>
              {headerBadge}
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="ui-pressable sg-tap flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border-2 border-[var(--ui-ink)] bg-white text-[var(--ui-ink)] hover:bg-[var(--ui-accent)] short:h-8 short:w-8 sm:h-9 sm:w-9"
            >
              <X className="h-4 w-4" strokeWidth={2.8} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="sg-scroll min-h-0 flex-1 overflow-y-auto p-3.5 short:p-2.5 sm:p-4">{children}</div>

        {footer && (
          <div className="shrink-0 border-t-2 border-[var(--ui-ink)] bg-[var(--ui-soft)] px-3.5 py-2.5 short:px-3 short:py-1.5 sm:px-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

import { CircleDollarSign, Gem, Sparkles, Ticket } from 'lucide-react';

export interface ResourceBarProps {
  gems: number;
  recruitTickets: number;
  specialTickets?: number;
  coins: number;
  onClickGems?: () => void;
  onClickTickets?: () => void;
  onClickSpecialTickets?: () => void;
  onClickCoins?: () => void;
  compact?: boolean;
  className?: string;
}

function fmt(n: number): string {
  return n.toLocaleString('vi-VN');
}

/**
 * Shared dark resource strip (Gems, Recruit Tickets, SS Special Tickets, Club Coins) matching TitleOverlay Top Bar.
 */
export function ResourceBar({
  gems,
  recruitTickets,
  specialTickets,
  coins,
  onClickGems,
  onClickTickets,
  onClickSpecialTickets,
  onClickCoins,
  compact = false,
  className = '',
}: ResourceBarProps) {
  const ItemTag = (onClick?: () => void) => (onClick ? 'button' : 'div');
  const GemsEl = ItemTag(onClickGems);
  const TicketsEl = ItemTag(onClickTickets);
  const SpecialTicketsEl = ItemTag(onClickSpecialTickets);
  const CoinsEl = ItemTag(onClickCoins);
  const showSpecialTickets = typeof specialTickets === 'number';

  return (
    <div
      aria-label="Tài nguyên câu lạc bộ"
      className={`font-mono-num flex items-center border border-white/20 bg-[var(--ui-ink-elevated)] font-extrabold text-white short:h-7 short:gap-1 short:px-1.5 short:text-[10px] ${
        compact
          ? 'h-7 gap-1.5 px-2 text-[11px]'
          : 'h-8 gap-1.5 px-2 text-[11px] sm:h-9 sm:gap-2.5 sm:px-3 sm:text-xs'
      } ${className}`}
    >
      <GemsEl
        {...(onClickGems ? { type: 'button' as const, onClick: onClickGems } : {})}
        title="Ngọc Tinh Tú"
        className={`flex items-center gap-1 whitespace-nowrap text-white ${
          onClickGems ? 'cursor-pointer transition-colors hover:text-[#67e8f9]' : ''
        }`}
      >
        <Gem className="h-3.5 w-3.5 shrink-0 text-[var(--ui-sky)]" aria-hidden="true" />
        <span>{fmt(gems)}</span>
      </GemsEl>

      <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />

      <TicketsEl
        {...(onClickTickets ? { type: 'button' as const, onClick: onClickTickets } : {})}
        title="Vé Chiêu Mộ"
        className={`flex items-center gap-1 whitespace-nowrap text-white ${
          onClickTickets ? 'cursor-pointer transition-colors hover:text-[#93c5fd]' : ''
        }`}
      >
        <Ticket className="h-3.5 w-3.5 shrink-0 text-[#3b82f6]" aria-hidden="true" />
        <span>{fmt(recruitTickets)}</span>
      </TicketsEl>

      {showSpecialTickets && (
        <>
          <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />

          <SpecialTicketsEl
            {...(onClickSpecialTickets ? { type: 'button' as const, onClick: onClickSpecialTickets } : {})}
            title="Vé Gacha Đặc Biệt (SS)"
            data-testid="resource-special-tickets"
            className={`flex items-center gap-1 whitespace-nowrap text-white ${
              onClickSpecialTickets ? 'cursor-pointer transition-colors hover:text-[#fda4af]' : ''
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#fb7185]" aria-hidden="true" />
            <span className="bg-[#E11D48] px-1 text-[9px] font-black leading-none text-[#FFD400]">
              SS
            </span>
            <span>{fmt(specialTickets)}</span>
          </SpecialTicketsEl>
        </>
      )}

      <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />

      <CoinsEl
        {...(onClickCoins ? { type: 'button' as const, onClick: onClickCoins } : {})}
        title="Xu Câu Lạc Bộ"
        className={`flex items-center gap-1 whitespace-nowrap text-white ${
          onClickCoins ? 'cursor-pointer transition-colors hover:text-[var(--ui-accent)]' : ''
        }`}
      >
        <CircleDollarSign className="h-3.5 w-3.5 shrink-0 text-[var(--ui-accent)]" aria-hidden="true" />
        <span>{fmt(coins)}</span>
      </CoinsEl>
    </div>
  );
}

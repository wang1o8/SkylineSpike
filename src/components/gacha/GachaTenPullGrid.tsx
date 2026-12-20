import type { CharacterData, CharacterRarity, GachaPullBatchResult, GachaPullResultItem } from '../../game/types';
import { CharacterPortrait } from '../CharacterPortrait';
import { getRarityGlowHex } from './GachaBannerRail';

export interface GachaTenPullGridProps {
  batch: GachaPullBatchResult;
  onInspectCharacter: (char: CharacterData) => void;
  onClose: () => void;
  onPullAgain?: () => void;
  pullAgainLabel?: string;
  canPullAgain?: boolean;
}

function getStarString(rarity: CharacterRarity): string {
  switch (rarity) {
    case 'SS':
      return '✦✦✦✦✦✦';
    case 'S+':
      return '✦✦✦✦✦';
    case 'S':
      return '✦✦✦✦';
    case 'A':
      return '★★★';
    case 'B':
      return '★★';
    default:
      return '★';
  }
}

export function GachaTenPullGrid({
  batch,
  onInspectCharacter,
  onClose,
  onPullAgain,
  pullAgainLabel = 'CHIÊU MỘ THÊM x10',
  canPullAgain = false,
}: GachaTenPullGridProps) {
  const isMulti = batch.results.length > 1;
  const highestGlow = getRarityGlowHex(batch.highestRarity);

  return (
    <div
      data-testid="gacha-ten-pull-grid"
      className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden bg-slate-950 px-4 py-6 text-white sm:px-8"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 25%, ${highestGlow}26 0%, rgba(2,6,23,0.96) 62%, #020617 100%)`,
      }}
    >
      {/* Top Header */}
      <div className="flex w-full max-w-6xl items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="inline-block -skew-x-12 px-2.5 py-0.5 text-[10px] font-black tracking-widest text-slate-950 uppercase"
              style={{ backgroundColor: highestGlow }}
            >
              <span className="inline-block skew-x-12">HỢP ĐỒNG HOÀN TẤT</span>
            </span>
            <span className="font-mono-num text-xs font-bold text-slate-400">
              {batch.results.length} Lượt · Bậc cao nhất {batch.highestRarity}
            </span>
          </div>
          <h2 className="font-display mt-1 text-2xl font-black tracking-tight text-white uppercase italic sm:text-3xl">
            Tổng Kết Chiêu Mộ Skyline Spike
          </h2>
        </div>

        <div className="text-right text-[11px] font-semibold text-slate-400">
          Bấm vào thẻ bất kỳ để xem Hồ Sơ &amp; Kỹ Năng
        </div>
      </div>

      {/* Tiered Editorial (S) + Graphic Pop (A) + Foil (S+/SS) Card Grid */}
      <div
        className={`my-auto grid w-full max-w-6xl gap-3 py-4 ${
          isMulti ? 'grid-cols-2 sm:grid-cols-5' : 'max-w-[240px] grid-cols-1'
        }`}
      >
        {batch.results.map((item: GachaPullResultItem, idx: number) => {
          const glow = getRarityGlowHex(item.rarity);
          const isSS = item.rarity === 'SS';
          const isSPlus = item.rarity === 'S+';
          const isS = item.rarity === 'S';
          const isA = item.rarity === 'A';
          const charAccent = item.character.jerseyBase || glow;
          const jerseyNo = String(item.character.jerseyNumber ?? 1).padStart(2, '0');

          // Bright Editorial Card for Rank S (Image 1 reference)
          if (isS) {
            return (
              <button
                key={`${item.character.id}-${idx}`}
                type="button"
                data-rarity="S"
                onClick={() => onInspectCharacter(item.character)}
                className="group relative flex h-[212px] -skew-x-2 cursor-pointer flex-col justify-between overflow-hidden rounded-xl border-2 p-2.5 text-left transition-all duration-200 hover:-translate-y-1.5 hover:scale-[1.03] sm:h-[244px]"
                style={{
                  background: 'linear-gradient(145deg, #FAF8F3 0%, #F1EFEA 55%, #E7EDF8 100%)',
                  borderColor: glow,
                  boxShadow: `0 0 26px ${glow}66, 0 8px 20px rgba(0,0,0,0.45)`,
                  animation: `fadeInUp 0.34s ease-out ${idx * 45}ms both`,
                }}
              >
                {/* Diagonal accent corner wedges */}
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `linear-gradient(140deg, ${charAccent} 0%, ${charAccent} 14%, transparent 14.3%)`,
                  }}
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `linear-gradient(320deg, ${glow} 0%, ${glow} 15%, transparent 15.3%)`,
                  }}
                />
                {/* Faint oversized display name watermark */}
                <div className="pointer-events-none absolute inset-x-1 top-8 truncate text-center font-anton text-3xl tracking-tight text-slate-900/[0.08] uppercase italic">
                  {item.character.name}
                </div>

                {/* Top Rarity Tag & NEW / Fragments */}
                <div className="relative z-10 flex items-center justify-between skew-x-2">
                  <span
                    className="rounded px-1.5 py-0.5 text-[10px] font-black text-white uppercase shadow-sm"
                    style={{ backgroundColor: glow }}
                  >
                    S · RANK
                  </span>
                  {item.isNew ? (
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[9px] font-black text-amber-300 uppercase">
                      MỚI!
                    </span>
                  ) : (
                    <span className="font-mono-num rounded bg-slate-900/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
                      +{item.fragmentsGained}M
                    </span>
                  )}
                </div>

                {/* Portrait Frame */}
                <div className="relative z-10 mx-auto my-1 flex h-[116px] w-[98px] skew-x-2 items-center justify-center overflow-hidden rounded-lg border-2 border-slate-900/15 bg-white/80 shadow-inner sm:h-[140px] sm:w-[116px]">
                  <CharacterPortrait
                    data={item.character}
                    size={126}
                    className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                  />
                </div>

                {/* Editorial Name & Diamond Pips */}
                <div className="relative z-10 skew-x-2">
                  <div className="text-[10px] leading-none font-black tracking-tighter" style={{ color: glow }}>
                    {getStarString('S')}
                  </div>
                  <div className="mt-0.5 flex items-baseline justify-between gap-1">
                    <span className="truncate font-anton text-sm tracking-wide text-slate-900 uppercase italic">
                      {item.character.name}
                    </span>
                    <span className="font-mono-num text-[9px] font-black text-slate-600">
                      #{jerseyNo} {item.character.role}
                    </span>
                  </div>
                </div>
              </button>
            );
          }

          // Vibrant Graphic Pop Card for Rank A (Image 2 reference)
          if (isA) {
            return (
              <button
                key={`${item.character.id}-${idx}`}
                type="button"
                data-rarity="A"
                onClick={() => onInspectCharacter(item.character)}
                className="group relative flex h-[212px] -skew-x-3 cursor-pointer flex-col justify-between overflow-hidden rounded-xl border-2 p-2.5 text-left transition-all duration-200 hover:-translate-y-1.5 hover:scale-[1.03] sm:h-[244px]"
                style={{
                  background: `linear-gradient(132deg, #FFFDF7 0%, #FFF7E6 48%, ${charAccent}28 48.4%, #10203D 100%)`,
                  borderColor: '#38BDF8',
                  boxShadow: `0 0 18px rgba(56,189,248,0.4), inset 0 -30px 28px -14px rgba(56,189,248,0.35)`,
                  animation: `fadeInUp 0.34s ease-out ${idx * 45}ms both`,
                }}
              >
                {/* Halftone graphic overlay */}
                <div
                  className="pointer-events-none absolute inset-0 opacity-15"
                  style={{
                    backgroundImage: 'radial-gradient(#0F172A 1px, transparent 1px)',
                    backgroundSize: '10px 10px',
                  }}
                />

                {/* Top Graphic Badges */}
                <div className="relative z-10 flex items-center justify-between skew-x-3">
                  <span className="border border-slate-950 bg-[#FFD447] px-1.5 py-0.5 text-[10px] font-black text-slate-950 uppercase shadow-[2px_2px_0_#0F172A]">
                    A · {item.character.role}
                  </span>
                  {item.isNew ? (
                    <span className="border border-slate-950 bg-emerald-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950 uppercase">
                      MỚI!
                    </span>
                  ) : (
                    <span className="font-mono-num rounded bg-slate-950/90 px-1.5 py-0.5 text-[9px] font-bold text-cyan-200">
                      +{item.fragmentsGained}M
                    </span>
                  )}
                </div>

                {/* Portrait with Comic Frame */}
                <div className="relative z-10 mx-auto my-1 flex h-[116px] w-[98px] skew-x-3 items-center justify-center overflow-hidden rounded-lg border-2 border-slate-950 bg-white shadow-[3px_3px_0_#0F172A] sm:h-[140px] sm:w-[116px]">
                  <CharacterPortrait
                    data={item.character}
                    size={126}
                    className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                  />
                </div>

                {/* Pop Name Pill */}
                <div className="relative z-10 skew-x-3 rounded bg-slate-950/90 px-2 py-1">
                  <div className="flex items-center justify-between text-[9px] font-black text-sky-300">
                    <span>{getStarString('A')}</span>
                    <span className="font-mono-num">#{jerseyNo}</span>
                  </div>
                  <div className="truncate text-xs font-black tracking-tight text-white uppercase">
                    {item.character.name}
                  </div>
                </div>
              </button>
            );
          }

          // S+ / SS Legendary Foil & C / B Sleek Dark Cards
          const isHigh = isSS || isSPlus;
          return (
            <button
              key={`${item.character.id}-${idx}`}
              type="button"
              data-rarity={item.rarity}
              onClick={() => onInspectCharacter(item.character)}
              className="group relative flex h-[212px] -skew-x-3 cursor-pointer flex-col justify-between overflow-hidden rounded-xl border bg-slate-900/90 p-2.5 text-left transition-all duration-200 hover:-translate-y-1.5 hover:scale-[1.03] sm:h-[244px]"
              style={{
                borderColor: isHigh ? `${glow}EE` : 'rgba(255,255,255,0.14)',
                boxShadow: isHigh
                  ? `0 0 32px ${glow}70, inset 0 -42px 48px -20px ${glow}77`
                  : `inset 0 -28px 28px -20px ${glow}28`,
                animation: `fadeInUp 0.34s ease-out ${idx * 45}ms both`,
              }}
            >
              {/* Bottom-up Rarity Light Pillar */}
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 opacity-75 transition-opacity group-hover:opacity-100"
                style={{
                  background: isSS
                    ? 'linear-gradient(0deg, rgba(244,114,182,0.58) 0%, rgba(251,191,36,0.34) 45%, rgba(56,189,248,0.0) 100%)'
                    : `linear-gradient(0deg, ${glow}55 0%, ${glow}18 45%, transparent 100%)`,
                }}
              />

              {/* Top Rarity Tag & NEW / Fragments */}
              <div className="relative z-10 flex items-center justify-between skew-x-3">
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] font-black text-slate-950 uppercase"
                  style={{
                    background: isSS
                      ? 'linear-gradient(90deg, #F472B6, #FBBF24, #38BDF8)'
                      : glow,
                  }}
                >
                  {item.rarity}
                </span>
                {item.isNew ? (
                  <span className="rounded bg-emerald-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950 uppercase">
                    MỚI!
                  </span>
                ) : (
                  <span className="font-mono-num rounded bg-slate-950/80 px-1.5 py-0.5 text-[9px] font-bold text-slate-200">
                    +{item.fragmentsGained}M
                  </span>
                )}
              </div>

              {/* Character Portrait */}
              <div className="relative z-10 mx-auto my-1 flex h-[116px] w-[96px] skew-x-3 items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-slate-950/60 sm:h-[140px] sm:w-[116px]">
                <CharacterPortrait
                  data={item.character}
                  size={126}
                  className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                />
              </div>

              {/* Name & Stars */}
              <div className="relative z-10 skew-x-3">
                <div className="text-[10px] leading-none tracking-tighter" style={{ color: glow }}>
                  {getStarString(item.rarity)}
                </div>
                <div className="mt-0.5 truncate text-xs font-black tracking-tight text-white uppercase">
                  {item.character.name}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom Action Bar */}
      <div className="flex w-full max-w-6xl items-center justify-end gap-3">
        {onPullAgain && (
          <button
            type="button"
            disabled={!canPullAgain}
            onClick={onPullAgain}
            className="cursor-pointer rounded-lg border-2 border-amber-300 bg-amber-400 px-5 py-2.5 text-xs font-black tracking-wider text-slate-950 uppercase shadow-[0_0_24px_rgba(251,191,36,0.45)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {pullAgainLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-lg border border-white/25 bg-white/10 px-6 py-2.5 text-xs font-black tracking-wider text-white uppercase backdrop-blur transition hover:bg-white/20"
        >
          Xác nhận &amp; Đóng
        </button>
      </div>
    </div>
  );
}

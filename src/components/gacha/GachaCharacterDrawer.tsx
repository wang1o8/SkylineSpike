import { useEffect } from 'react';
import { ARCHETYPE_META, RARITY_META } from '../../game/characters';
import { getExpandedAttributes } from '../../game/characterSystem';
import type { CharacterData, PlayerRole } from '../../game/types';
import { CharacterPortrait } from '../CharacterPortrait';
import { getRarityGlowHex } from './GachaBannerRail';

export interface GachaCharacterDrawerProps {
  character: CharacterData | null;
  owned: boolean;
  onClose: () => void;
  onOpenCollection: (charId: string) => void;
}

const ROLE_LABELS: Record<PlayerRole, string> = {
  WS: 'Chủ công (WS)',
  S: 'Chuyền hai (S)',
  MB: 'Phụ công (MB)',
};

export function GachaCharacterDrawer({
  character,
  owned,
  onClose,
  onOpenCollection,
}: GachaCharacterDrawerProps) {
  useEffect(() => {
    if (!character) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [character, onClose]);

  if (!character) return null;

  const rarity = character.rarity ?? 'A';
  const rarityMeta = RARITY_META[rarity];
  const archMeta = character.archetype ? ARCHETYPE_META[character.archetype] : null;
  const glow = getRarityGlowHex(rarity);
  const attrs = getExpandedAttributes(character.attributes);

  const statRows = [
    { label: 'PWR · Lực đập', value: attrs.power, color: '#F97316' },
    { label: 'JMP · Bật nhảy', value: attrs.jump, color: '#FACC15' },
    { label: 'SPD · Tốc độ', value: attrs.speed, color: '#38BDF8' },
    { label: 'TEC · Kỹ thuật', value: attrs.technique, color: '#A78BFA' },
    { label: 'RCV · Đỡ bóng', value: attrs.reception, color: '#34D399' },
    { label: 'BLK · Chắn bóng', value: attrs.block, color: '#F472B6' },
  ];

  return (
    <div
      data-testid="gacha-character-drawer"
      role="dialog"
      aria-modal="true"
      aria-label={`Hồ sơ ${character.name}`}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex h-full w-full max-w-[400px] flex-col border-l border-white/15 bg-slate-950/94 text-white shadow-[-20px_0_60px_rgba(0,0,0,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Luminous Accent Strip */}
        <div
          className="h-1 w-full shrink-0"
          style={{
            background: `linear-gradient(90deg, ${glow}, transparent)`,
          }}
        />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span
              className="inline-block -skew-x-12 px-2 py-0.5 text-xs font-black tracking-wider text-slate-950 uppercase"
              style={{ backgroundColor: glow }}
            >
              <span className="inline-block skew-x-12">{rarityMeta.tier}</span>
            </span>
            <span className="text-xs font-extrabold tracking-widest text-slate-300 uppercase">
              Hồ Sơ & Kỹ Năng
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-slate-300 transition-colors hover:border-white/35 hover:bg-white/15 hover:text-white"
          >
            Đóng ✕
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="sg-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Identity Card */}
          <div className="flex items-center gap-3.5 rounded-xl border border-white/12 bg-white/[0.04] p-3">
            <div
              className="h-20 w-16 shrink-0 overflow-hidden rounded-lg border border-white/20 bg-slate-900"
              style={{ boxShadow: `0 0 20px ${glow}44` }}
            >
              <CharacterPortrait
                data={character}
                size={76}
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                {character.schoolName ?? 'CLB Bóng Chuyền'}
              </div>
              <h3 className="font-display truncate text-2xl font-black tracking-tight text-white uppercase italic">
                {character.name}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                <span className="rounded bg-white/10 px-2 py-0.5 text-slate-200">
                  {ROLE_LABELS[character.role]}
                </span>
                {archMeta && (
                  <span className="rounded border border-white/15 px-2 py-0.5 text-amber-300">
                    {archMeta.label}
                  </span>
                )}
                <span className="font-mono-num text-slate-400">
                  #{character.jerseyNumber} · {character.heightCm}cm
                </span>
              </div>
              <div className="mt-1.5">
                <span
                  className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                    owned
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {owned ? '✓ Đã sở hữu' : 'Chưa sở hữu'}
                </span>
              </div>
            </div>
          </div>

          {/* Signature Skill Card */}
          <div
            className="rounded-xl border p-3.5"
            style={{
              borderColor: `${glow}55`,
              background: `linear-gradient(135deg, ${glow}18 0%, rgba(15,23,42,0.85) 100%)`,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black tracking-widest text-amber-300 uppercase">
                Kỹ Năng Độc Quyền
              </span>
              <span className="font-mono-num rounded bg-black/40 px-2 py-0.5 text-[10px] font-bold text-slate-300 uppercase">
                {character.skill.trigger}
              </span>
            </div>
            <div className="mt-1 text-base font-black text-white">{character.skill.name}</div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {character.skill.description}
            </p>
          </div>

          {/* 6-Stat Breakdown */}
          <div className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
            <div className="flex items-center justify-between text-[10px] font-black tracking-widest text-slate-400 uppercase">
              <span>Chỉ Số Cơ Bản</span>
              <span className="font-mono-num text-slate-300">MAX 100</span>
            </div>
            {statRows.map((row) => {
              const pct = Math.max(8, Math.min(100, row.value));
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-300">{row.label}</span>
                    <span className="font-mono-num font-black text-white">{row.value}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: row.color,
                        boxShadow: `0 0 8px ${row.color}88`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="border-t border-white/10 bg-slate-950/90 px-5 py-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCollection(character.id);
            }}
            className="w-full cursor-pointer rounded-lg border border-amber-300/60 bg-gradient-to-r from-amber-400 to-yellow-300 py-2.5 text-xs font-black tracking-wider text-slate-950 uppercase transition-all hover:brightness-105"
          >
            Xem Chi Tiết Trong Bộ Sưu Tập →
          </button>
        </div>
      </div>
    </div>
  );
}

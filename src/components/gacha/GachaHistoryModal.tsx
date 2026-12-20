import { useEffect, useMemo, useState } from 'react';
import { getCharacterById } from '../../game/characters';
import {
  BASE_GACHA_RATES,
  GACHA_BANNERS,
  PITY_THRESHOLDS,
  SS_BANNER_RATES,
  S_BANNER_PITY,
  S_BANNER_RATES,
  type GachaBannerDef,
} from '../../game/gacha';
import { DUPLICATE_FRAGMENTS_BY_RARITY } from '../../game/gacha.config';
import type { CharacterRarity, GachaBannerId, GachaPullHistoryEntry } from '../../game/types';
import { CharacterPortrait } from '../CharacterPortrait';
import { getRarityGlowHex } from './GachaBannerRail';

export interface GachaHistoryModalProps {
  mode: 'history' | 'rates';
  activeBanner: GachaBannerDef;
  history: readonly GachaPullHistoryEntry[];
  onClose: () => void;
  onSwitchMode: (mode: 'history' | 'rates') => void;
}

const RARITY_FILTERS: ReadonlyArray<'ALL' | CharacterRarity> = ['ALL', 'SS', 'S+', 'S', 'A'];

export function GachaHistoryModal({
  mode,
  activeBanner,
  history,
  onClose,
  onSwitchMode,
}: GachaHistoryModalProps) {
  const [bannerFilter, setBannerFilter] = useState<'ALL' | GachaBannerId>('ALL');
  const [rarityFilter, setRarityFilter] = useState<'ALL' | CharacterRarity>('ALL');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const filteredHistory = useMemo(() => {
    return history.filter((entry) => {
      if (bannerFilter !== 'ALL' && entry.bannerId !== bannerFilter) return false;
      if (rarityFilter !== 'ALL' && entry.rarity !== rarityFilter) return false;
      return true;
    });
  }, [history, bannerFilter, rarityFilter]);

  const highTierCounts = useMemo(() => {
    let ss = 0;
    let sPlus = 0;
    let s = 0;
    for (const h of filteredHistory) {
      if (h.rarity === 'SS') ss += 1;
      else if (h.rarity === 'S+') sPlus += 1;
      else if (h.rarity === 'S') s += 1;
    }
    return { ss, sPlus, s };
  }, [filteredHistory]);

  const activeRates = activeBanner.hasSS
    ? SS_BANNER_RATES
    : activeBanner.hasSPlus
      ? BASE_GACHA_RATES
      : S_BANNER_RATES;

  return (
    <div
      data-testid="gacha-info-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Thông tin Chiêu mộ"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="flex max-h-[84vh] w-full max-w-[680px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950/95 text-white shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Tab Switcher */}
        <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSwitchMode('rates')}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-black tracking-wider uppercase transition-all ${
                mode === 'rates'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Tỷ Lệ & Pity
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('history')}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-black tracking-wider uppercase transition-all ${
                mode === 'history'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Lịch Sử Chiêu Mộ ({history.length})
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs font-bold text-slate-300 hover:bg-white/15 hover:text-white"
          >
            Đóng ✕
          </button>
        </div>

        {/* Body */}
        <div className="sg-scroll min-h-0 flex-1 overflow-y-auto p-5">
          {mode === 'rates' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
                <div className="text-[10px] font-black tracking-widest text-amber-300 uppercase">
                  Banner Đang Xem
                </div>
                <div className="mt-0.5 text-lg font-black text-white">{activeBanner.name}</div>
                <p className="mt-1 text-xs text-slate-300">{activeBanner.description}</p>
              </div>

              {/* Drop Rate Grid */}
              <div>
                <div className="mb-2 text-[11px] font-black tracking-widest text-slate-400 uppercase">
                  Tỷ Lệ Rơi Cơ Bản & Mảnh Trùng
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(['SS', 'S+', 'S', 'A', 'B', 'C'] as CharacterRarity[])
                    .filter((r) => activeRates[r] > 0)
                    .map((r) => {
                      const glow = getRarityGlowHex(r);
                      return (
                        <div
                          key={r}
                          className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5"
                          style={{ borderLeft: `3px solid ${glow}` }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black" style={{ color: glow }}>
                              Hạng {r}
                            </span>
                            <span className="font-mono-num text-sm font-black text-white">
                              {(activeRates[r] * 100).toFixed(1)}%
                            </span>
                          </div>
                          <div className="mt-1 text-[10px] font-semibold text-slate-400">
                            Trùng: +{DUPLICATE_FRAGMENTS_BY_RARITY[r]} Mảnh {r}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Pity Rules */}
              <div className="space-y-2 rounded-xl border border-amber-300/25 bg-amber-400/[0.06] p-4 text-xs text-slate-200">
                <div className="text-[11px] font-black tracking-widest text-amber-300 uppercase">
                  Quy Tắc Bảo Hiểm (Soft & Hard Pity)
                </div>
                <ul className="list-disc space-y-1.5 pl-4 text-slate-300">
                  <li>
                    <strong className="text-white">Mỗi 10 lượt:</strong> Chắc chắn nhận tối thiểu 1
                    nhân vật từ <strong className="text-sky-300">Hạng A trở lên</strong>.
                  </li>
                  {activeBanner.hasSPlus ? (
                    <>
                      <li>
                        <strong className="text-white">Bảo hiểm S/S+:</strong> Tăng dần tỷ lệ (Soft
                        Pity) từ lượt <strong className="text-amber-300">{PITY_THRESHOLDS.S_SOFT_START}</strong>, chắc chắn nổ ở lượt{' '}
                        <strong className="text-amber-300">{PITY_THRESHOLDS.S_HARD}</strong>.
                      </li>
                      <li>
                        <strong className="text-white">Bảo hiểm S+ Huyền Thoại:</strong> Soft Pity
                        từ lượt <strong className="text-amber-300">{PITY_THRESHOLDS.S_PLUS_SOFT_START}</strong>, chắc chắn nổ S+ ở lượt{' '}
                        <strong className="text-amber-300">{PITY_THRESHOLDS.S_PLUS_HARD}</strong>.
                      </li>
                    </>
                  ) : (
                    <li>
                      <strong className="text-white">Bảo hiểm Hạng S:</strong> Chắc chắn nhận nhân
                      vật Hạng S chậm nhất ở lượt{' '}
                      <strong className="text-violet-300">{S_BANNER_PITY.S_HARD}</strong>.
                    </li>
                  )}
                  {activeBanner.hasSS && (
                    <li>
                      <strong className="text-white">Bảo hiểm SS Đa Vũ Trụ:</strong> Soft Pity từ
                      lượt <strong className="text-fuchsia-300">{PITY_THRESHOLDS.SS_SOFT_START}</strong>, chắc chắn nổ SS ở lượt{' '}
                      <strong className="text-fuchsia-300">{PITY_THRESHOLDS.SS_HARD}</strong>.
                    </li>
                  )}
                  <li>
                    <strong className="text-white">Cơ chế 50/50 & Bảo Hiểm 100%:</strong> Khi nổ bậc
                    cao nhất có 50% ra nhân vật bạn chọn Rate-Up; nếu lệch, lần nổ tiếp theo{' '}
                    <strong className="text-emerald-300">đảm bảo 100%</strong> ra đúng nhân vật đã
                    chọn (đổi mục tiêu giữ nguyên Pity).
                  </li>
                </ul>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Filters */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                <select
                  aria-label="Lọc theo Banner"
                  value={bannerFilter}
                  onChange={(e) => setBannerFilter(e.target.value as 'ALL' | GachaBannerId)}
                  className="cursor-pointer rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white"
                >
                  <option value="ALL">Tất cả Banner</option>
                  {GACHA_BANNERS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap items-center gap-1">
                  {RARITY_FILTERS.map((rf) => (
                    <button
                      key={rf}
                      type="button"
                      onClick={() => setRarityFilter(rf)}
                      className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-black uppercase transition-colors ${
                        rarityFilter === rf
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white'
                      }`}
                    >
                      {rf === 'ALL' ? 'Tất cả' : rf}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-lg border border-white/10 bg-white/[0.03] py-2">
                  <div className="font-mono-num text-base font-black text-white">
                    {filteredHistory.length}
                  </div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Lượt lọc</div>
                </div>
                <div className="rounded-lg border border-fuchsia-400/25 bg-fuchsia-500/10 py-2">
                  <div className="font-mono-num text-base font-black text-fuchsia-300">
                    {highTierCounts.ss}
                  </div>
                  <div className="text-[10px] font-bold text-fuchsia-200/80 uppercase">SS</div>
                </div>
                <div className="rounded-lg border border-amber-400/25 bg-amber-500/10 py-2">
                  <div className="font-mono-num text-base font-black text-amber-300">
                    {highTierCounts.sPlus}
                  </div>
                  <div className="text-[10px] font-bold text-amber-200/80 uppercase">S+</div>
                </div>
                <div className="rounded-lg border border-violet-400/25 bg-violet-500/10 py-2">
                  <div className="font-mono-num text-base font-black text-violet-300">
                    {highTierCounts.s}
                  </div>
                  <div className="text-[10px] font-bold text-violet-200/80 uppercase">S</div>
                </div>
              </div>

              {/* Pull List */}
              {filteredHistory.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 py-10 text-center text-xs font-semibold text-slate-400">
                  Chưa có lượt chiêu mộ nào khớp bộ lọc.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {filteredHistory.map((entry, idx) => {
                    const ch = getCharacterById(entry.characterId);
                    const bannerDef = GACHA_BANNERS.find((b) => b.id === entry.bannerId);
                    const glow = getRarityGlowHex(entry.rarity);
                    return (
                      <div
                        key={entry.id || `${entry.timestampIso}-${entry.characterId}-${idx}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                        style={{ borderLeft: `3px solid ${glow}` }}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="font-mono-num w-6 text-[10px] font-bold text-slate-500">
                            #{filteredHistory.length - idx}
                          </span>
                          <div className="h-9 w-8 shrink-0 overflow-hidden rounded border border-white/15 bg-slate-900">
                            {ch && (
                              <CharacterPortrait
                                data={ch}
                                size={36}
                                className="h-full w-full object-cover object-top"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="rounded px-1.5 py-0.5 text-[9px] font-black text-slate-950 uppercase"
                                style={{ backgroundColor: glow }}
                              >
                                {entry.rarity}
                              </span>
                              <span className="truncate text-xs font-extrabold text-white">
                                {ch?.name ?? entry.characterId}
                              </span>
                            </div>
                            <div className="truncate text-[10px] text-slate-400">
                              {bannerDef?.name ?? entry.bannerId}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          {entry.isNew ? (
                            <span className="rounded bg-emerald-400/20 px-2 py-0.5 text-[10px] font-black text-emerald-300 uppercase">
                              MỚI
                            </span>
                          ) : (
                            <span className="font-mono-num rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                              +{entry.fragmentsGained} Mảnh
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

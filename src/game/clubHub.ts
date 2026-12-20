import { getCharacterById } from './characters';
import {
  FRAGMENT_EXCHANGE_CONFIG,
  SHOP_ITEMS,
  TRAINING_SHOP_REWARDS,
  type ClubShopItemId,
  type ShopItemConfig,
} from './gacha.config';
import {
  createDefaultTieredFragments,
  ensureResetPeriodCounters,
  grantCharacterTrainingExp,
  grantExpAndCoins,
  type SaveData,
} from './progression';
import type {
  BallSkinId,
  CharacterRarity,
  CharacterVisualStyleId,
  CourtSkinId,
  ShoeCosmeticId,
  ShopTabId,
  VfxPackId,
} from './types';
import { getCourtThemeDef, isCourtSkinId } from './courtThemes';

export type { ClubShopItemId, ShopItemConfig };
export const CLUB_SHOP_ITEMS = SHOP_ITEMS;
export type ClubShopItemDef = ShopItemConfig;

// Club Missions & 4-Tab Exchange Shop Engine for Spike Girls Main Hub:
// - 8 progression milestones auto-evaluated from SaveData
// - 4-tab shop: Chiêu mộ, Mảnh, Huấn luyện, Trang trí (with daily/weekly reset caps)
// - Tiered fragment exchange (3 C->B, 3 B->A, 3 A->S [3/wk shared], 5 S->S+ [2/wk])

export interface ClubMissionDef {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardGems: number;
  rewardTickets: number;
  rewardCoins: number;
  getProgress: (save: SaveData) => number;
}

export interface ClubMissionStatus {
  def: ClubMissionDef;
  progress: number;
  completed: boolean;
  claimed: boolean;
  canClaim: boolean;
}

export const CLUB_MISSIONS: readonly ClubMissionDef[] = [
  {
    id: 'mission_welcome_club',
    title: 'Chào sân CLB Hinatazaka',
    description: 'Nhận quà gia nhập câu lạc bộ bóng chuyền học đường.',
    target: 1,
    rewardGems: 160,
    rewardTickets: 1,
    rewardCoins: 80,
    getProgress: () => 1,
  },
  {
    id: 'mission_recruit_10',
    title: 'Tuyển trạch viên năng nổ',
    description: 'Thực hiện tổng cộng 10 lượt Chiêu mộ cầu thủ.',
    target: 10,
    rewardGems: 160,
    rewardTickets: 1,
    rewardCoins: 100,
    getProgress: (s) => s.gachaPity.totalPulls,
  },
  {
    id: 'mission_roster_5',
    title: 'Mở rộng đội hình I',
    description: 'Sở hữu ít nhất 5 cầu thủ khác nhau trong Bộ sưu tập.',
    target: 5,
    rewardGems: 200,
    rewardTickets: 0,
    rewardCoins: 150,
    getProgress: (s) => s.unlockedCharacterIds.length,
  },
  {
    id: 'mission_roster_10',
    title: 'Mở rộng đội hình II',
    description: 'Sở hữu ít nhất 10 cầu thủ khác nhau trong Bộ sưu tập.',
    target: 10,
    rewardGems: 320,
    rewardTickets: 2,
    rewardCoins: 200,
    getProgress: (s) => s.unlockedCharacterIds.length,
  },
  {
    id: 'mission_story_1',
    title: 'Chiến thắng mở màn',
    description: 'Hoàn thành 1 trận đấu trong chế độ Cốt truyện.',
    target: 1,
    rewardGems: 160,
    rewardTickets: 0,
    rewardCoins: 120,
    getProgress: (s) => s.storyCompletedMatchIds.length,
  },
  {
    id: 'mission_story_3',
    title: 'Vươn tầm khu vực',
    description: 'Hoàn thành 3 trận đấu trong chế độ Cốt truyện.',
    target: 3,
    rewardGems: 320,
    rewardTickets: 2,
    rewardCoins: 240,
    getProgress: (s) => s.storyCompletedMatchIds.length,
  },
  {
    id: 'mission_training_1',
    title: 'Rèn luyện cơ bản',
    description: 'Hoàn thành 1 buổi tập trong chế độ Luyện tập.',
    target: 1,
    rewardGems: 100,
    rewardTickets: 0,
    rewardCoins: 100,
    getProgress: (s) =>
      Object.values(s.trainingBests).reduce((sum, b) => sum + b.sessionsPlayed, 0),
  },
  {
    id: 'mission_bond_lv2',
    title: 'Đồng đội ăn ý',
    description: 'Nâng độ ăn ý của bất kỳ cặp cầu thủ nào lên Lv.2.',
    target: 2,
    rewardGems: 160,
    rewardTickets: 1,
    rewardCoins: 150,
    getProgress: (s) => {
      const levels = Object.values(s.relationships).map((r) => r.level);
      return levels.length > 0 ? Math.max(...levels) : 1;
    },
  },
];

export function evaluateClubMissions(save: SaveData): ClubMissionStatus[] {
  const claimedSet = new Set(save.claimedMissionIds ?? []);
  return CLUB_MISSIONS.map((def) => {
    const rawProgress = Math.max(0, Math.floor(def.getProgress(save)));
    const progress = Math.min(def.target, rawProgress);
    const completed = rawProgress >= def.target;
    const claimed = claimedSet.has(def.id);
    return {
      def,
      progress,
      completed,
      claimed,
      canClaim: completed && !claimed,
    };
  });
}

export function countClaimableMissions(save: SaveData): number {
  return evaluateClubMissions(save).filter((m) => m.canClaim).length;
}

export function claimClubMissionInSave(
  save: SaveData,
  missionId: string
): { save: SaveData; claimed: boolean; reason?: string } {
  const status = evaluateClubMissions(save).find((m) => m.def.id === missionId);
  if (!status) {
    return { save, claimed: false, reason: 'Nhiệm vụ không tồn tại' };
  }
  if (status.claimed) {
    return { save, claimed: false, reason: 'Đã nhận phần thưởng này' };
  }
  if (!status.completed) {
    return { save, claimed: false, reason: 'Chưa hoàn thành điều kiện nhiệm vụ' };
  }

  const nextSave: SaveData = {
    ...save,
    gems: save.gems + status.def.rewardGems,
    recruitTickets: save.recruitTickets + status.def.rewardTickets,
    coins: save.coins + status.def.rewardCoins,
    claimedMissionIds: [...(save.claimedMissionIds ?? []), missionId],
  };

  return { save: nextSave, claimed: true };
}

export function getShopItemsByTab(tab: ShopTabId): ShopItemConfig[] {
  return SHOP_ITEMS.filter((item) => item.tab === tab);
}

export interface ShopItemLimitStatus {
  limit: number | null;
  period: 'day' | 'week' | 'unlimited';
  used: number;
  remaining: number | null;
  ownedCosmetic: boolean;
  equippedCosmetic: boolean;
  label: string;
}

export function getShopItemLimitStatus(
  rawSave: SaveData,
  itemId: ClubShopItemId,
  now: Date = new Date()
): ShopItemLimitStatus {
  const save = ensureResetPeriodCounters(rawSave, now);
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) {
    return {
      limit: null,
      period: 'unlimited',
      used: 0,
      remaining: null,
      ownedCosmetic: false,
      equippedCosmetic: false,
      label: '',
    };
  }

  if (item.ballSkinId) {
    const owned = save.unlockedBallSkins.includes(item.ballSkinId);
    const equipped = save.equippedBallSkinId === item.ballSkinId;
    return {
      limit: null,
      period: 'unlimited',
      used: owned ? 1 : 0,
      remaining: null,
      ownedCosmetic: owned,
      equippedCosmetic: equipped,
      label: equipped ? 'Đang dùng' : owned ? 'Đã sở hữu' : 'Mua vĩnh viễn',
    };
  }

  if (item.shoeId) {
    const owned = save.unlockedShoes.includes(item.shoeId);
    const equipped = save.equippedShoeId === item.shoeId;
    return {
      limit: null,
      period: 'unlimited',
      used: owned ? 1 : 0,
      remaining: null,
      ownedCosmetic: owned,
      equippedCosmetic: equipped,
      label: equipped ? 'Đang mang' : owned ? 'Đã sở hữu' : 'Mua vĩnh viễn',
    };
  }

  if (item.vfxPackId) {
    const unlocked = save.unlockedVfxPacks ?? ['additive_atlas'];
    const owned = unlocked.includes(item.vfxPackId);
    const equipped = (save.equippedVfxPackId ?? 'additive_atlas') === item.vfxPackId;
    return {
      limit: null,
      period: 'unlimited',
      used: owned ? 1 : 0,
      remaining: null,
      ownedCosmetic: owned,
      equippedCosmetic: equipped,
      label: equipped ? 'Đang dùng' : owned ? 'Đã sở hữu' : 'Mua vĩnh viễn',
    };
  }

  if (item.charStyleId) {
    const unlocked = save.unlockedCharStyles ?? ['the_spike_puppet'];
    const owned = unlocked.includes(item.charStyleId);
    const equipped = (save.equippedCharStyleId ?? 'the_spike_puppet') === item.charStyleId;
    return {
      limit: null,
      period: 'unlimited',
      used: owned ? 1 : 0,
      remaining: null,
      ownedCosmetic: owned,
      equippedCosmetic: equipped,
      label: equipped ? 'Đang dùng' : owned ? 'Đã sở hữu' : 'Mua vĩnh viễn',
    };
  }

  if (item.limit === null || item.period === 'unlimited') {
    return {
      limit: null,
      period: 'unlimited',
      used: 0,
      remaining: null,
      ownedCosmetic: false,
      equippedCosmetic: false,
      label: 'Không giới hạn',
    };
  }

  const used =
    itemId === 'shop_frag_s'
      ? save.shopCounters.weeklySFromShopAndExchange
      : item.period === 'day'
        ? (save.shopCounters.dailyCounts[itemId] ?? 0)
        : (save.shopCounters.weeklyCounts[itemId] ?? 0);

  const remaining = Math.max(0, item.limit - used);
  const periodLabel = item.period === 'day' ? 'ngày' : 'tuần';

  return {
    limit: item.limit,
    period: item.period,
    used,
    remaining,
    ownedCosmetic: false,
    equippedCosmetic: false,
    label: `Còn ${remaining}/${item.limit} ${periodLabel}`,
  };
}

export interface PurchaseShopOptions {
  targetCharId?: string;
  quantity?: number;
  rng?: () => number;
  now?: Date;
}

export function purchaseClubShopItemInSave(
  rawSave: SaveData,
  itemId: ClubShopItemId,
  options: PurchaseShopOptions = {}
): { save: SaveData; purchased: boolean; message: string } {
  const now = options.now ?? new Date();
  const rng = options.rng ?? Math.random;
  const save = ensureResetPeriodCounters(rawSave, now);
  const item = SHOP_ITEMS.find((i) => i.id === itemId);

  if (!item) {
    return { save, purchased: false, message: 'Vật phẩm không hợp lệ' };
  }

  const status = getShopItemLimitStatus(save, itemId, now);
  if (status.ownedCosmetic) {
    return { save, purchased: false, message: 'Bạn đã sở hữu trang bị này rồi' };
  }
  if (status.remaining !== null && status.remaining <= 0) {
    const periodText = item.period === 'day' ? 'hôm nay' : 'tuần này';
    return {
      save,
      purchased: false,
      message: `Đã hết lượt mua ${periodText} (${status.limit}/${item.period === 'day' ? 'ngày' : 'tuần'})`,
    };
  }

  const canMultiBuy = item.limit === null && !item.ballSkinId && !item.shoeId;
  const qty = canMultiBuy
    ? Math.max(1, Math.min(99, Math.floor(options.quantity ?? 1)))
    : 1;
  const totalCost = item.cost * qty;

  if (item.currency === 'coins' && save.coins < totalCost) {
    return { save, purchased: false, message: `Không đủ Xu (cần ${totalCost.toLocaleString('vi-VN')} Xu)` };
  }
  if (item.currency === 'gems' && save.gems < totalCost) {
    return { save, purchased: false, message: `Không đủ Ngọc Tinh Tú (cần ${totalCost.toLocaleString('vi-VN')} Ngọc)` };
  }

  const nextCounters = {
    ...save.shopCounters,
    dailyCounts: { ...save.shopCounters.dailyCounts },
    weeklyCounts: { ...save.shopCounters.weeklyCounts },
  };
  if (item.period === 'day') {
    nextCounters.dailyCounts[itemId] = (nextCounters.dailyCounts[itemId] ?? 0) + qty;
  } else if (item.period === 'week') {
    nextCounters.weeklyCounts[itemId] = (nextCounters.weeklyCounts[itemId] ?? 0) + qty;
  }
  if (itemId === 'shop_frag_s') {
    nextCounters.weeklySFromShopAndExchange += qty;
  }

  let next: SaveData = {
    ...save,
    coins: item.currency === 'coins' ? save.coins - totalCost : save.coins,
    gems: item.currency === 'gems' ? save.gems - totalCost : save.gems,
    shopCounters: nextCounters,
  };

  if (itemId === 'shop_special_ticket_gems') {
    next = { ...next, specialTickets: (next.specialTickets ?? 0) + qty };
    return {
      save: next,
      purchased: true,
      message: `Đã nhận +${qty} Vé Gacha Đặc Biệt (SS)!`,
    };
  }

  if (itemId === 'shop_ticket_coins' || itemId === 'shop_ticket_gems') {
    next = { ...next, recruitTickets: next.recruitTickets + 1 };
    return { save: next, purchased: true, message: 'Đã nhận +1 Vé Chiêu Mộ!' };
  }

  if (item.fragmentTier) {
    const tier = item.fragmentTier;
    next = {
      ...next,
      tieredFragments: {
        ...(next.tieredFragments ?? createDefaultTieredFragments()),
        [tier]: (next.tieredFragments?.[tier] ?? 0) + 1,
      },
    };
    return {
      save: next,
      purchased: true,
      message: `Đã nhận +1 Mảnh Thức Tỉnh ${tier}!`,
    };
  }

  if (itemId === 'shop_exp_book') {
    const granted = grantExpAndCoins(next, TRAINING_SHOP_REWARDS.clubBookExp, 0, 0, 0);
    return {
      save: granted.save,
      purchased: true,
      message: granted.reward.leveledUp
        ? `Nhận +${TRAINING_SHOP_REWARDS.clubBookExp} EXP CLB · Lên Lv.${granted.reward.newLevel} (+${granted.reward.gemsGained ?? 0} Ngọc)!`
        : `Đã nhận +${TRAINING_SHOP_REWARDS.clubBookExp} EXP Câu lạc bộ!`,
    };
  }

  if (itemId === 'shop_training_headband') {
    const targetId =
      options.targetCharId && next.unlockedCharacterIds.includes(options.targetCharId)
        ? options.targetCharId
        : next.controlledCharacterId;
    const charName = getCharacterById(targetId).name;
    const trained = grantCharacterTrainingExp(
      next,
      targetId,
      TRAINING_SHOP_REWARDS.headbandCharExp
    );
    return {
      save: trained.save,
      purchased: true,
      message: trained.leveledUp
        ? `${charName} +${TRAINING_SHOP_REWARDS.headbandCharExp} EXP · Lên Huấn luyện Lv.${trained.newLevel}!`
        : `${charName} nhận +${TRAINING_SHOP_REWARDS.headbandCharExp} EXP Huấn luyện!`,
    };
  }

  if (itemId === 'shop_energy_drink') {
    next = {
      ...next,
      energyDrinkCount: Math.min(999, (next.energyDrinkCount ?? 0) + 1),
    };
    return {
      save: next,
      purchased: true,
      message: `Đã mua +1 Nước Tăng Lực (đang có ${next.energyDrinkCount} bình)!`,
    };
  }

  if (item.ballSkinId) {
    const skinId = item.ballSkinId;
    next = {
      ...next,
      unlockedBallSkins: next.unlockedBallSkins.includes(skinId)
        ? next.unlockedBallSkins
        : [...next.unlockedBallSkins, skinId],
      equippedBallSkinId: skinId,
    };
    return {
      save: next,
      purchased: true,
      message: `Đã mở khóa & trang bị ${item.name}!`,
    };
  }

  if (item.shoeId) {
    const shoeId = item.shoeId;
    next = {
      ...next,
      unlockedShoes: next.unlockedShoes.includes(shoeId)
        ? next.unlockedShoes
        : [...next.unlockedShoes, shoeId],
      equippedShoeId: shoeId,
    };
    return {
      save: next,
      purchased: true,
      message: `Đã mở khóa & mang ${item.name}!`,
    };
  }

  if (item.vfxPackId) {
    const vfxPackId = item.vfxPackId;
    const prevUnlocked = next.unlockedVfxPacks ?? ['additive_atlas'];
    next = {
      ...next,
      unlockedVfxPacks: prevUnlocked.includes(vfxPackId)
        ? prevUnlocked
        : [...prevUnlocked, vfxPackId],
      equippedVfxPackId: vfxPackId,
    };
    return {
      save: next,
      purchased: true,
      message: `Đã mở khóa & trang bị ${item.name}!`,
    };
  }

  if (item.charStyleId) {
    const charStyleId = item.charStyleId;
    const prevUnlocked = next.unlockedCharStyles ?? ['the_spike_puppet'];
    next = {
      ...next,
      unlockedCharStyles: prevUnlocked.includes(charStyleId)
        ? prevUnlocked
        : [...prevUnlocked, charStyleId],
      equippedCharStyleId: charStyleId,
    };
    return {
      save: next,
      purchased: true,
      message: `Đã mở khóa & trang bị ${item.name}!`,
    };
  }

  if (itemId === 'shop_mystery_box') {
    const unownedSkins = (['hinata_sun', 'kurogane_crimson', 'hoshizora_star'] as BallSkinId[]).filter(
      (s) => !next.unlockedBallSkins.includes(s)
    );
    const unownedShoes = (['lightning_wing', 'sakura_dash'] as ShoeCosmeticId[]).filter(
      (s) => !next.unlockedShoes.includes(s)
    );
    const roll = Math.max(0, Math.min(0.9999, rng()));

    if (roll < 0.35 && (unownedSkins.length > 0 || unownedShoes.length > 0)) {
      if (unownedSkins.length > 0 && (unownedShoes.length === 0 || roll < 0.22)) {
        const pickedSkin = unownedSkins[Math.floor(roll * 100) % unownedSkins.length];
        const skinItem = SHOP_ITEMS.find((i) => i.ballSkinId === pickedSkin);
        next = {
          ...next,
          unlockedBallSkins: [...next.unlockedBallSkins, pickedSkin],
          equippedBallSkinId: pickedSkin,
        };
        return {
          save: next,
          purchased: true,
          message: `Hộp Quà nổ hũ: Mở khóa ${skinItem?.name ?? pickedSkin}!`,
        };
      } else {
        const pickedShoe = unownedShoes[Math.floor(roll * 100) % unownedShoes.length];
        const shoeItem = SHOP_ITEMS.find((i) => i.shoeId === pickedShoe);
        next = {
          ...next,
          unlockedShoes: [...next.unlockedShoes, pickedShoe],
          equippedShoeId: pickedShoe,
        };
        return {
          save: next,
          purchased: true,
          message: `Hộp Quà nổ hũ: Mở khóa ${shoeItem?.name ?? pickedShoe}!`,
        };
      }
    }

    if (roll < 0.68) {
      next = { ...next, recruitTickets: next.recruitTickets + 1 };
      return {
        save: next,
        purchased: true,
        message: 'Hộp Quà mở ra +1 Vé Chiêu Mộ!',
      };
    }

    next = {
      ...next,
      tieredFragments: {
        ...(next.tieredFragments ?? createDefaultTieredFragments()),
        A: (next.tieredFragments?.A ?? 0) + 2,
      },
    };
    return {
      save: next,
      purchased: true,
      message: 'Hộp Quà mở ra +2 Mảnh Thức Tỉnh A!',
    };
  }

  return { save, purchased: false, message: 'Không thể hoàn tất giao dịch' };
}

export interface FragmentExchangeStepInfo {
  fromTier: 'C' | 'B' | 'A' | 'S';
  toTier: CharacterRarity;
  costPerOne: number;
  weeklyRemaining: number | null;
  weeklyCap: number | null;
}

export function getFragmentExchangeInfo(
  rawSave: SaveData,
  fromTier: 'C' | 'B' | 'A' | 'S',
  now: Date = new Date()
): FragmentExchangeStepInfo {
  const save = ensureResetPeriodCounters(rawSave, now);
  if (fromTier === 'C') {
    return { fromTier: 'C', toTier: 'B', costPerOne: FRAGMENT_EXCHANGE_CONFIG.ratioStandard, weeklyRemaining: null, weeklyCap: null };
  }
  if (fromTier === 'B') {
    return { fromTier: 'B', toTier: 'A', costPerOne: FRAGMENT_EXCHANGE_CONFIG.ratioStandard, weeklyRemaining: null, weeklyCap: null };
  }
  if (fromTier === 'A') {
    const cap = FRAGMENT_EXCHANGE_CONFIG.weeklySFromShopAndExchangeCap;
    const rem = Math.max(0, cap - save.shopCounters.weeklySFromShopAndExchange);
    return { fromTier: 'A', toTier: 'S', costPerOne: FRAGMENT_EXCHANGE_CONFIG.ratioStandard, weeklyRemaining: rem, weeklyCap: cap };
  }
  const cap = FRAGMENT_EXCHANGE_CONFIG.weeklySPlusFromExchangeCap;
  const rem = Math.max(0, cap - save.shopCounters.weeklySPlusFromExchange);
  return { fromTier: 'S', toTier: 'S+', costPerOne: FRAGMENT_EXCHANGE_CONFIG.ratioSToSPlus, weeklyRemaining: rem, weeklyCap: cap };
}

export function exchangeTieredFragmentsInSave(
  rawSave: SaveData,
  fromTier: 'C' | 'B' | 'A' | 'S',
  exchangeCount: number = 1,
  now: Date = new Date()
): { save: SaveData; exchanged: boolean; message: string } {
  const count = Math.max(1, Math.floor(exchangeCount));
  const save = ensureResetPeriodCounters(rawSave, now);
  const info = getFragmentExchangeInfo(save, fromTier, now);

  if (info.weeklyRemaining !== null && count > info.weeklyRemaining) {
    return {
      save,
      exchanged: false,
      message:
        fromTier === 'A'
          ? `Giới hạn Mảnh S từ Shop & Đổi là ${info.weeklyCap}/tuần (còn ${info.weeklyRemaining})`
          : `Giới hạn đổi Mảnh S+ là ${info.weeklyCap}/tuần (còn ${info.weeklyRemaining})`,
    };
  }

  const totalCost = info.costPerOne * count;
  const have = save.tieredFragments?.[fromTier] ?? 0;
  if (have < totalCost) {
    return {
      save,
      exchanged: false,
      message: `Cần ${totalCost} Mảnh ${fromTier} (đang có ${have})`,
    };
  }

  const nextCounters = { ...save.shopCounters };
  if (fromTier === 'A') {
    nextCounters.weeklySFromShopAndExchange += count;
  } else if (fromTier === 'S') {
    nextCounters.weeklySPlusFromExchange += count;
  }

  const nextTiered = {
    ...(save.tieredFragments ?? createDefaultTieredFragments()),
    [fromTier]: have - totalCost,
    [info.toTier]: (save.tieredFragments?.[info.toTier] ?? 0) + count,
  };

  return {
    save: {
      ...save,
      tieredFragments: nextTiered,
      shopCounters: nextCounters,
    },
    exchanged: true,
    message: `Đã đổi ${totalCost} Mảnh ${fromTier} → +${count} Mảnh ${info.toTier}!`,
  };
}

export function equipBallSkinInSave(save: SaveData, skinId: BallSkinId): SaveData {
  if (!save.unlockedBallSkins.includes(skinId)) return save;
  return { ...save, equippedBallSkinId: skinId };
}

export function equipShoeInSave(save: SaveData, shoeId: ShoeCosmeticId): SaveData {
  if (!save.unlockedShoes.includes(shoeId)) return save;
  return { ...save, equippedShoeId: shoeId };
}

export function equipVfxPackInSave(save: SaveData, vfxPackId: VfxPackId): SaveData {
  const unlocked = save.unlockedVfxPacks ?? ['additive_atlas'];
  if (!unlocked.includes(vfxPackId)) return save;
  return { ...save, equippedVfxPackId: vfxPackId };
}

export function equipCharStyleInSave(
  save: SaveData,
  charStyleId: CharacterVisualStyleId
): SaveData {
  const unlocked = save.unlockedCharStyles ?? ['the_spike_puppet'];
  if (!unlocked.includes(charStyleId)) return save;
  return { ...save, equippedCharStyleId: charStyleId };
}

export function purchaseCourtSkinInSave(
  save: SaveData,
  skinId: CourtSkinId
): { save: SaveData; purchased: boolean; message: string } {
  if (!isCourtSkinId(skinId)) {
    return { save, purchased: false, message: 'Skin sân đấu không hợp lệ' };
  }
  const def = getCourtThemeDef(skinId);
  const owned = save.ownedCourtSkins ?? ['skin_hinatazaka'];
  if (owned.includes(skinId)) {
    return { save, purchased: false, message: `Bạn đã sở hữu ${def.name} rồi` };
  }
  const price = def.price ?? 0;
  const currency = def.currency ?? 'coins';

  if (currency === 'coins' && save.coins < price) {
    return {
      save,
      purchased: false,
      message: `Không đủ Xu để mua ${def.name} (cần ${price.toLocaleString('vi-VN')} Xu)`,
    };
  }
  if (currency === 'gems' && save.gems < price) {
    return {
      save,
      purchased: false,
      message: `Không đủ Ngọc Tinh Tú để mua ${def.name} (cần ${price.toLocaleString('vi-VN')} Ngọc)`,
    };
  }

  const nextSave: SaveData = {
    ...save,
    coins: currency === 'coins' ? save.coins - price : save.coins,
    gems: currency === 'gems' ? save.gems - price : save.gems,
    ownedCourtSkins: [...owned, skinId],
    equippedCourtSkin: skinId,
  };

  return {
    save: nextSave,
    purchased: true,
    message: `Đã mở khóa & trang bị sân ${def.name}!`,
  };
}

export function equipCourtSkinInSave(
  save: SaveData,
  skinId: CourtSkinId | null
): { save: SaveData; equipped: boolean; message: string } {
  if (skinId === null) {
    return {
      save: { ...save, equippedCourtSkin: null },
      equipped: true,
      message: 'Đã gỡ trang bị Skin Sân (dùng sân mặc định của chế độ)',
    };
  }
  if (!isCourtSkinId(skinId)) {
    return { save, equipped: false, message: 'Skin sân đấu không hợp lệ' };
  }
  const owned = save.ownedCourtSkins ?? ['skin_hinatazaka'];
  if (!owned.includes(skinId)) {
    return { save, equipped: false, message: 'Bạn chưa sở hữu Skin Sân này' };
  }
  const def = getCourtThemeDef(skinId);
  return {
    save: { ...save, equippedCourtSkin: skinId },
    equipped: true,
    message: `Đã trang bị sân ${def.name}!`,
  };
}

export function setOverrideStoryCourtWithSkinInSave(
  save: SaveData,
  enabled: boolean
): SaveData {
  return {
    ...save,
    overrideStoryCourtWithSkin: Boolean(enabled),
  };
}


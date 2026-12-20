import type {
  BallSkinId,
  CharacterRarity,
  CharacterVisualStyleId,
  GachaBannerId,
  GachaCurrencyType,
  ShoeCosmeticId,
  ShopTabId,
  VfxPackId,
} from './types';

// Centralized configuration for Gacha banners, pity, unified ticket bonuses,
// tiered fragments, fragment exchange, 4-tab shop limits, and in-match cosmetics.

export const GACHA_BASE_RATES: Readonly<Record<CharacterRarity, number>> = {
  SS: 0,
  'S+': 0.015,
  S: 0.065,
  A: 0.22,
  B: 0.34,
  C: 0.36,
};

export const SS_BANNER_RATES: Readonly<Record<CharacterRarity, number>> = {
  SS: 0.008,
  'S+': 0.012,
  S: 0.06,
  A: 0.22,
  B: 0.34,
  C: 0.36,
};

export const S_BANNER_RATES: Readonly<Record<CharacterRarity, number>> = {
  SS: 0,
  'S+': 0,
  S: 0.08,
  A: 0.24,
  B: 0.33,
  C: 0.35,
};

export const HOSHIZORA_PITY = {
  A_PLUS: 10,
  S_SOFT_START: 65,
  S_HARD: 80,
  S_PLUS_SOFT_START: 140,
  S_PLUS_HARD: 160,
  SS_SOFT_START: 175,
  SS_HARD: 200,
} as const;

export const S_BANNER_PITY = {
  A_PLUS: 10,
  S_HARD: 50,
} as const;

export const DUPLICATE_FRAGMENTS_BY_RARITY: Readonly<Record<CharacterRarity, number>> = {
  C: 1,
  B: 2,
  A: 3,
  S: 5,
  'S+': 3,
  SS: 3,
};

// Fragment costs for ★1..★5 star-up per character rarity.
// S+ / SS steps from ★1→★5 are 2 / 3 / 4 / 6 (0→★1: 1, ★1→★2: 2, ★2→★3: 3, ★3→★4: 4, ★4→★5: 6).
export const STAR_UP_FRAGMENT_COSTS_BY_RARITY: Readonly<
  Record<CharacterRarity, readonly [number, number, number, number, number]>
> = {
  C: [5, 8, 12, 16, 22],
  B: [4, 7, 10, 14, 18],
  A: [3, 5, 8, 12, 16],
  S: [2, 4, 6, 8, 12],
  'S+': [1, 2, 3, 4, 6],
  SS: [1, 2, 3, 4, 6],
};

export const TICKET_BONUS_CONFIG = {
  nonHoshizoraBonusFragPerTicket: 1,
  weeklySBonusCap: 5,
  weeklyMilestoneTicketsTarget: 10,
  weeklyMilestoneRewardTickets: 1,
} as const;

export interface BannerDefinitionConfig {
  id: GachaBannerId;
  name: string;
  subtitle: string;
  badgeText: string;
  description: string;
  currency: GachaCurrencyType;
  acceptsTickets: boolean;
  usesSpecialTickets?: boolean;
  isHoshizora: boolean;
  hasSPlus: boolean;
  hasSS?: boolean;
  singleCost: number;
  multiCost: number;
  // Selectable featured main characters (SS on Multiverse, S+ on Hoshizora, S on Midori / Kurogane)
  featuredMainPool: readonly string[];
  // Rate-up A-tier characters (+70% weight within A tier)
  rateUpAIds: readonly string[];
  // Rate-up B-tier characters (for Club Scout Xu banner)
  rateUpBIds: readonly string[];
  mainFeaturedChance: number; // 0.5 (50/50 with guarantee)
  subTierRateBoost: number; // 0.7 (+70% weight in A/B tier)
  showcaseId: string;
  accentPrimary: string;
  accentSecondary: string;
  backdropFrom: string;
  backdropTo: string;
}

export const BANNER_DEFINITIONS: readonly BannerDefinitionConfig[] = [
  {
    id: 'multiverse_paradox',
    name: 'Nghịch Lý Đa Vũ Trụ',
    subtitle: 'Banner SS · NC_Nhan (#36) × CN_Nghiem (#67) Rate-Up',
    badgeText: 'SS Đa Vũ Trụ',
    description:
      'Dùng Vé Gacha Đặc Biệt (SS) hoặc 300 Ngọc/lượt. Chọn 1 trong 2 thực thể SS đa vũ trụ — NC_Nhan (#36) hoặc CN_Nghiem (#67) với bảo hiểm SS riêng 200 lượt.',
    currency: 'gems',
    acceptsTickets: false,
    usesSpecialTickets: true,
    isHoshizora: true,
    hasSPlus: true,
    hasSS: true,
    singleCost: 300,
    multiCost: 3000,
    featuredMainPool: ['nc_nhan', 'cn_nghiem'],
    rateUpAIds: ['hana', 'mio', 'rin'],
    rateUpBIds: [],
    mainFeaturedChance: 0.5,
    subTierRateBoost: 0.7,
    showcaseId: 'nc_nhan',
    accentPrimary: '#E11D48',
    accentSecondary: '#FFD66B',
    backdropFrom: '#17080E',
    backdropTo: '#3D1022',
  },
  {
    id: 'thunder_nishikawa',
    name: 'Lôi Đình Nishikawa',
    subtitle: 'Banner S+ Riêng · Chủ Công Energize Rate-Up',
    badgeText: 'S+ Riêng',
    description:
      'Banner S+ độc quyền của Nishikawa (Chủ công 1m88 — Energize & Thunder Spike) với tỉ lệ 50/50 và bảo hiểm riêng. Không ảnh hưởng các banner hiện có.',
    currency: 'gems',
    acceptsTickets: true,
    isHoshizora: true,
    hasSPlus: true,
    singleCost: 160,
    multiCost: 1600,
    featuredMainPool: ['nishikawa'],
    rateUpAIds: ['shiori', 'hinata', 'renka'],
    rateUpBIds: [],
    mainFeaturedChance: 0.5,
    subTierRateBoost: 0.7,
    showcaseId: 'nishikawa',
    accentPrimary: '#FFB400',
    accentSecondary: '#FFF4A3',
    backdropFrom: '#12151E',
    backdropTo: '#3D2B10',
  },
  {
    id: 'starlight_legends',
    name: 'Tuyển Chọn Hoshizora',
    subtitle: 'Banner S+ · Chọn 1/3 Huyền Thoại Rate-Up',
    badgeText: 'S+ Rate Up',
    description:
      'Chọn 1 trong 3 Huyền thoại S+ (Akira, Celeste, Valkyrie) làm mục tiêu chính 50/50. Đổi mục tiêu vẫn giữ nguyên Pity.',
    currency: 'gems',
    acceptsTickets: true,
    isHoshizora: true,
    hasSPlus: true,
    singleCost: 160,
    multiCost: 1600,
    featuredMainPool: ['akira', 'celeste', 'valkyrie'],
    rateUpAIds: ['shiori', 'hinata', 'renka'],
    rateUpBIds: [],
    mainFeaturedChance: 0.5,
    subTierRateBoost: 0.7,
    showcaseId: 'akira',
    accentPrimary: '#E04A6E',
    accentSecondary: '#F4C96B',
    backdropFrom: '#232442',
    backdropTo: '#4B2846',
  },
  {
    id: 'midori_wind',
    name: 'Gió Ngọc Midori',
    subtitle: 'Banner S · 50 lượt chắc chắn S · Không có S+',
    badgeText: 'S Midori',
    description:
      'Chọn 1 trong 3 ngôi sao S Midori (Aoi, Nana, Kuroe) với bảo hiểm riêng 50 lượt. Dùng Vé được +1 mảnh S & tính mốc 10 Vé!',
    currency: 'gems',
    acceptsTickets: true,
    isHoshizora: false,
    hasSPlus: false,
    singleCost: 120,
    multiCost: 1200,
    featuredMainPool: ['aoi', 'nana', 'kuroe'],
    rateUpAIds: ['hana', 'mio', 'rin'],
    rateUpBIds: [],
    mainFeaturedChance: 0.5,
    subTierRateBoost: 0.7,
    showcaseId: 'aoi',
    accentPrimary: '#2E9E76',
    accentSecondary: '#A8F0D4',
    backdropFrom: '#132B29',
    backdropTo: '#1F4E42',
  },
  {
    id: 'kurogane_rival',
    name: 'Học Viện Kurogane',
    subtitle: 'Banner S · Bộ Ba Đối Thủ · Bảo hiểm 50 lượt',
    badgeText: 'S Kurogane',
    description:
      'Chiêu mộ bộ ba Học viện Kurogane (Sora, Yuki, Kaya) làm đồng minh trong đội! Dùng Vé được +1 mảnh S & tích mốc tuần.',
    currency: 'gems',
    acceptsTickets: true,
    isHoshizora: false,
    hasSPlus: false,
    singleCost: 120,
    multiCost: 1200,
    featuredMainPool: ['sora', 'yuki', 'kaya'],
    rateUpAIds: ['shiori', 'fuyumi', 'hinata'],
    rateUpBIds: [],
    mainFeaturedChance: 0.5,
    subTierRateBoost: 0.7,
    showcaseId: 'sora',
    accentPrimary: '#B8334E',
    accentSecondary: '#F4C96B',
    backdropFrom: '#1E2542',
    backdropTo: '#471B2C',
  },
  {
    id: 'club_scout',
    name: 'Chiêu Mộ Câu Lạc Bộ',
    subtitle: 'Quay bằng Xu · Đủ 24 cầu thủ · Không nhận Vé',
    badgeText: 'Xu CLB',
    description:
      'Dùng Xu trận đấu để chiêu mộ toàn bộ 24 cầu thủ (Rate-Up A: Hana, Mio, Rin · Rate-Up B: Kairi, Sena, Reika, Tsubaki).',
    currency: 'coins',
    acceptsTickets: false,
    isHoshizora: false,
    hasSPlus: true,
    singleCost: 250,
    multiCost: 2250,
    featuredMainPool: [],
    rateUpAIds: ['hana', 'mio', 'rin'],
    rateUpBIds: ['kairi', 'sena', 'reika', 'tsubaki'],
    mainFeaturedChance: 0.5,
    subTierRateBoost: 0.7,
    showcaseId: 'hana',
    accentPrimary: '#2D9A6F',
    accentSecondary: '#F4C96B',
    backdropFrom: '#1E3438',
    backdropTo: '#284C48',
  },
];

export const FRAGMENT_SHOP_CONFIG: Readonly<
  Record<
    CharacterRarity,
    {
      sold: boolean;
      costCoins: number;
      limit: number;
      period: 'day' | 'week' | 'none';
      color: string;
      label: string;
    }
  >
> = {
  C: {
    sold: true,
    costCoins: 10,
    limit: 50,
    period: 'day',
    color: '#7C8BA1',
    label: 'Mảnh C',
  },
  B: {
    sold: true,
    costCoins: 30,
    limit: 30,
    period: 'day',
    color: '#2E9E76',
    label: 'Mảnh B',
  },
  A: {
    sold: true,
    costCoins: 90,
    limit: 10,
    period: 'day',
    color: '#3E7CC9',
    label: 'Mảnh A',
  },
  S: {
    sold: true,
    costCoins: 300,
    limit: 3,
    period: 'week',
    color: '#8B5CF6',
    label: 'Mảnh S',
  },
  'S+': {
    sold: false,
    costCoins: 0,
    limit: 0,
    period: 'none',
    color: '#F4B840',
    label: 'Mảnh S+',
  },
  SS: {
    sold: false,
    costCoins: 0,
    limit: 0,
    period: 'none',
    color: '#E11D48',
    label: 'Mảnh SS',
  },
};

export const FRAGMENT_EXCHANGE_CONFIG = {
  ratioStandard: 3, // 3 C->1 B, 3 B->1 A, 3 A->1 S
  ratioSToSPlus: 5, // 5 S->1 S+
  weeklySFromShopAndExchangeCap: 3, // Shared 3/week cap for buying S or exchanging A->S
  weeklySPlusFromExchangeCap: 2, // Max 2 S+/week via 5 S -> 1 S+
} as const;

export type ClubShopItemId =
  | 'shop_special_ticket_gems'
  | 'shop_ticket_coins'
  | 'shop_ticket_gems'
  | 'shop_frag_c'
  | 'shop_frag_b'
  | 'shop_frag_a'
  | 'shop_frag_s'
  | 'shop_exp_book'
  | 'shop_training_headband'
  | 'shop_energy_drink'
  | 'shop_skin_hinata_sun'
  | 'shop_skin_kurogane_crimson'
  | 'shop_skin_hoshizora_star'
  | 'shop_shoes_lightning_wing'
  | 'shop_shoes_sakura_dash'
  | 'shop_vfx_classic_cel'
  | 'shop_char_style_lineless_spike'
  | 'shop_char_style_classic_anime'
  | 'shop_mystery_box';

export interface ShopItemConfig {
  id: ClubShopItemId;
  tab: ShopTabId;
  name: string;
  description: string;
  currency: 'coins' | 'gems';
  cost: number;
  limit: number | null; // null = unlimited
  period: 'day' | 'week' | 'unlimited';
  badgeText: string;
  iconKind:
    | 'ticket_ss'
    | 'ticket_gold'
    | 'ticket_ribbon'
    | 'crystal_c'
    | 'crystal_b'
    | 'crystal_a'
    | 'crystal_s'
    | 'tactic_book'
    | 'headband'
    | 'energy_drink'
    | 'ball_skin'
    | 'shoes'
    | 'vfx_pack'
    | 'char_style'
    | 'mystery_box';
  accentColor: string;
  ballSkinId?: BallSkinId;
  shoeId?: ShoeCosmeticId;
  vfxPackId?: VfxPackId;
  charStyleId?: CharacterVisualStyleId;
  fragmentTier?: CharacterRarity;
}

export const BALL_SKIN_PALETTES: Readonly<
  Record<
    BallSkinId,
    {
      id: BallSkinId;
      name: string;
      base: string;
      panelA: string;
      panelB: string;
      seam: string;
    }
  >
> = {
  default: {
    id: 'default',
    name: 'Bóng Chuẩn Giải Đấu',
    base: '#FFFDF5',
    panelA: '#2E6BB0',
    panelB: '#F6C431',
    seam: '#3A2A2A',
  },
  hinata_sun: {
    id: 'hinata_sun',
    name: 'Bóng Nắng Hinatazaka',
    base: '#FFF7E9',
    panelA: '#E85D4A',
    panelB: '#F4C96B',
    seam: '#3A2A2A',
  },
  kurogane_crimson: {
    id: 'kurogane_crimson',
    name: 'Bóng Thép Kurogane',
    base: '#EEF2F8',
    panelA: '#222E50',
    panelB: '#B8334E',
    seam: '#222233',
  },
  hoshizora_star: {
    id: 'hoshizora_star',
    name: 'Bóng Tinh Tú Hoshizora',
    base: '#F5EEFF',
    panelA: '#35265E',
    panelB: '#FF4F7B',
    seam: '#2D1D48',
  },
};

export const SHOE_TRAIL_PALETTES: Readonly<
  Record<
    ShoeCosmeticId,
    {
      id: ShoeCosmeticId;
      name: string;
      primaryColor: string;
      secondaryColor: string;
    }
  >
> = {
  default: {
    id: 'default',
    name: 'Giày CLB Chuẩn',
    primaryColor: '#FFF5E1',
    secondaryColor: '#E8D3B8',
  },
  lightning_wing: {
    id: 'lightning_wing',
    name: 'Giày Tia Chớp Ngọc Lam',
    primaryColor: '#5CD6FF',
    secondaryColor: '#F4C96B',
  },
  sakura_dash: {
    id: 'sakura_dash',
    name: 'Giày Cánh Hoa Anh Đào',
    primaryColor: '#FF6B93',
    secondaryColor: '#FFD6E5',
  },
};

export const VFX_PACK_CATALOG: Readonly<
  Record<
    VfxPackId,
    {
      id: VfxPackId;
      name: string;
      shortLabel: string;
      description: string;
      accentColor: string;
      secondaryColor: string;
      defaultUnlocked: boolean;
    }
  >
> = {
  additive_atlas: {
    id: 'additive_atlas',
    name: 'VFX Additive Atlas + Impact Frame',
    shortLabel: 'Additive Atlas (Mới)',
    description:
      'Sprite mặt nạ Grayscale + Additive Blending cháy lõi trắng, 4 lớp lệch nhịp, đường cong Bezier và Impact Frame 3 cấp chuẩn The Spike.',
    accentColor: '#38D9FF',
    secondaryColor: '#FFD447',
    defaultUnlocked: true,
  },
  classic_cel: {
    id: 'classic_cel',
    name: 'VFX Classic Anime (Bộ Cũ)',
    shortLabel: 'Classic Anime (Cũ)',
    description:
      'Bộ hiệu ứng Cel-Shaded viền mực anime nguyên bản của Skyline Spike. Mua 1 lần để chuyển đổi qua lại bất kỳ lúc nào.',
    accentColor: '#FF6B6B',
    secondaryColor: '#FFE066',
    defaultUnlocked: false,
  },
};

export const CHAR_STYLE_CATALOG: Readonly<
  Record<
    CharacterVisualStyleId,
    {
      id: CharacterVisualStyleId;
      name: string;
      shortLabel: string;
      description: string;
      accentColor: string;
      secondaryColor: string;
      defaultUnlocked: boolean;
    }
  >
> = {
  the_spike_puppet: {
    id: 'the_spike_puppet',
    name: 'The Spike Puppet (Full PNG Mới)',
    shortLabel: 'The Spike PNG',
    description:
      'Đồ họa Full PNG 14 khớp xương độc lập chuẩn The Spike Cross (Body, Tay, Chân, Giày, Mặt, Tóc trước & Tóc sau tách lớp), không chồng hình.',
    accentColor: '#38BDF8',
    secondaryColor: '#FDE047',
    defaultUnlocked: true,
  },
  lineless_spike: {
    id: 'lineless_spike',
    name: 'The Spike Lineless (Canvas 2D Cũ)',
    shortLabel: 'Lineless Cũ',
    description:
      'Gói đồ họa Canvas 2D không viền trước đây (tô 2 mảng sáng–tối, mặt tối giản). Mua 1 lần để chuyển đổi tự do.',
    accentColor: '#22D3EE',
    secondaryColor: '#FDE047',
    defaultUnlocked: false,
  },
  classic_anime: {
    id: 'classic_anime',
    name: 'Ngoại Hình Anime Chi Tiết (Bộ Cũ)',
    shortLabel: 'Anime Chi Tiết (Cũ)',
    description:
      'Phong cách vẽ nhân vật Anime có viền mực màu & gương mặt mắt/miệng chi tiết trong trận nguyên bản. Mua 1 lần để chuyển đổi qua lại tự do cho cả 6 cầu thủ.',
    accentColor: '#F472B6',
    secondaryColor: '#FBBF24',
    defaultUnlocked: false,
  },
};

export const TRAINING_SHOP_REWARDS = {
  clubBookExp: 150,
  headbandCharExp: 120,
  energyDrinkStaminaBonusRatio: 0.25,
} as const;

export const SHOP_ITEMS: readonly ShopItemConfig[] = [
  // Tab 1: Chiêu mộ
  {
    id: 'shop_special_ticket_gems',
    tab: 'recruit',
    name: 'Vé Gacha Đặc Biệt (SS) ×1',
    description: 'Vé chuyên dụng để chiêu mộ nhân vật SS tại banner Nghịch Lý Đa Vũ Trụ (300 Ngọc / vé).',
    currency: 'gems',
    cost: 300,
    limit: null,
    period: 'unlimited',
    badgeText: 'Vé SS · 300 Ngọc',
    iconKind: 'ticket_ss',
    accentColor: '#E11D48',
  },
  {
    id: 'shop_ticket_coins',
    tab: 'recruit',
    name: 'Vé Chiêu Mộ ×1',
    description: 'Dùng trên mọi banner Ngọc. Ở banner S được +1 mảnh S & tích mốc 10 Vé!',
    currency: 'coins',
    cost: 300,
    limit: 5,
    period: 'week',
    badgeText: '5/tuần',
    iconKind: 'ticket_gold',
    accentColor: '#F4B840',
  },
  {
    id: 'shop_ticket_gems',
    tab: 'recruit',
    name: 'Gói Vé Ưu Đãi ×1',
    description: 'Đổi 1 Vé Chiêu Mộ bằng 150 Ngọc (rẻ hơn quay lẻ, tích được bonus mảnh S).',
    currency: 'gems',
    cost: 150,
    limit: 3,
    period: 'week',
    badgeText: '3/tuần',
    iconKind: 'ticket_ribbon',
    accentColor: '#E04A6E',
  },

  // Tab 2: Mảnh
  {
    id: 'shop_frag_c',
    tab: 'fragments',
    name: 'Mảnh Thức Tỉnh C ×1',
    description: 'Dùng nâng sao cho cầu thủ hạng C hoặc đổi lên bậc cao hơn.',
    currency: 'coins',
    cost: FRAGMENT_SHOP_CONFIG.C.costCoins,
    limit: FRAGMENT_SHOP_CONFIG.C.limit,
    period: 'day',
    badgeText: '50/ngày',
    iconKind: 'crystal_c',
    accentColor: '#7C8BA1',
    fragmentTier: 'C',
  },
  {
    id: 'shop_frag_b',
    tab: 'fragments',
    name: 'Mảnh Thức Tỉnh B ×1',
    description: 'Dùng nâng sao cho cầu thủ hạng B hoặc tích lũy đổi Mảnh A.',
    currency: 'coins',
    cost: FRAGMENT_SHOP_CONFIG.B.costCoins,
    limit: FRAGMENT_SHOP_CONFIG.B.limit,
    period: 'day',
    badgeText: '30/ngày',
    iconKind: 'crystal_b',
    accentColor: '#2E9E76',
    fragmentTier: 'B',
  },
  {
    id: 'shop_frag_a',
    tab: 'fragments',
    name: 'Mảnh Thức Tỉnh A ×1',
    description: 'Dùng nâng sao cho cầu thủ hạng A (Hinatazaka, Shirayuki, Akatsuki...).',
    currency: 'coins',
    cost: FRAGMENT_SHOP_CONFIG.A.costCoins,
    limit: FRAGMENT_SHOP_CONFIG.A.limit,
    period: 'day',
    badgeText: '10/ngày',
    iconKind: 'crystal_a',
    accentColor: '#3E7CC9',
    fragmentTier: 'A',
  },
  {
    id: 'shop_frag_s',
    tab: 'fragments',
    name: 'Mảnh Thức Tỉnh S ×1',
    description: 'Mảnh hiếm cho cầu thủ S. Giới hạn 3 mảnh/tuần (dùng chung với đổi A → S).',
    currency: 'coins',
    cost: FRAGMENT_SHOP_CONFIG.S.costCoins,
    limit: FRAGMENT_SHOP_CONFIG.S.limit,
    period: 'week',
    badgeText: '3/tuần',
    iconKind: 'crystal_s',
    accentColor: '#8B5CF6',
    fragmentTier: 'S',
  },

  // Tab 3: Huấn luyện
  {
    id: 'shop_exp_book',
    tab: 'training',
    name: 'Sổ Chiến Thuật CLB (+150 EXP)',
    description: 'Tăng 150 EXP Câu lạc bộ (mỗi lần lên cấp CLB nhận thêm +80 Ngọc).',
    currency: 'coins',
    cost: 180,
    limit: 3,
    period: 'week',
    badgeText: '3/tuần',
    iconKind: 'tactic_book',
    accentColor: '#3E7CC9',
  },
  {
    id: 'shop_training_headband',
    tab: 'training',
    name: 'Băng Đô Tập Luyện (+120 EXP)',
    description: 'Tăng 120 EXP cho 1 nhân vật được chọn (tăng cấp thưởng chỉ số chiến thuật).',
    currency: 'coins',
    cost: 120,
    limit: 5,
    period: 'week',
    badgeText: '5/tuần',
    iconKind: 'headband',
    accentColor: '#E85D4A',
  },
  {
    id: 'shop_energy_drink',
    tab: 'training',
    name: 'Nước Tăng Lực (+1 Bình)',
    description: 'Tự động dùng 1 bình khi vào trận để hồi đầy & tăng +25% thể lực tối đa.',
    currency: 'coins',
    cost: 60,
    limit: 10,
    period: 'day',
    badgeText: '10/ngày',
    iconKind: 'energy_drink',
    accentColor: '#0EA5E9',
  },

  // Tab 4: Trang trí
  {
    id: 'shop_skin_hinata_sun',
    tab: 'cosmetics',
    name: 'Skin Bóng Nắng Hinatazaka',
    description: 'Màu san hô & vàng nắng rực rỡ của CLB Hinatazaka, hiển thị trực tiếp trong trận.',
    currency: 'coins',
    cost: 400,
    limit: null,
    period: 'unlimited',
    badgeText: 'Vĩnh viễn',
    iconKind: 'ball_skin',
    accentColor: '#E85D4A',
    ballSkinId: 'hinata_sun',
  },
  {
    id: 'shop_skin_kurogane_crimson',
    tab: 'cosmetics',
    name: 'Skin Bóng Thép Kurogane',
    description: 'Sắc xanh đêm & đỏ đô đặc trưng của Học viện Kurogane.',
    currency: 'coins',
    cost: 500,
    limit: null,
    period: 'unlimited',
    badgeText: 'Vĩnh viễn',
    iconKind: 'ball_skin',
    accentColor: '#B8334E',
    ballSkinId: 'kurogane_crimson',
  },
  {
    id: 'shop_skin_hoshizora_star',
    tab: 'cosmetics',
    name: 'Skin Bóng Tinh Tú Hoshizora',
    description: 'Màu tím sao đêm & hồng tinh tú đẳng cấp quốc gia Hoshizora.',
    currency: 'coins',
    cost: 600,
    limit: null,
    period: 'unlimited',
    badgeText: 'Vĩnh viễn',
    iconKind: 'ball_skin',
    accentColor: '#FF4F7B',
    ballSkinId: 'hoshizora_star',
  },
  {
    id: 'shop_shoes_lightning_wing',
    tab: 'cosmetics',
    name: 'Giày Thi Đấu Tia Chớp',
    description: 'Tạo vệt bụi & tia sáng xanh vàng khi nhân vật của bạn bật nhảy trên sân.',
    currency: 'coins',
    cost: 500,
    limit: null,
    period: 'unlimited',
    badgeText: 'Hiệu ứng nhảy',
    iconKind: 'shoes',
    accentColor: '#38BDF8',
    shoeId: 'lightning_wing',
  },
  {
    id: 'shop_shoes_sakura_dash',
    tab: 'cosmetics',
    name: 'Giày Thi Đấu Anh Đào',
    description: 'Tạo vệt bụi & ánh sáng hồng anh đào mỗi khi bật nhảy lấy đà.',
    currency: 'coins',
    cost: 500,
    limit: null,
    period: 'unlimited',
    badgeText: 'Hiệu ứng nhảy',
    iconKind: 'shoes',
    accentColor: '#FF4F7B',
    shoeId: 'sakura_dash',
  },
  {
    id: 'shop_vfx_classic_cel',
    tab: 'cosmetics',
    name: 'Gói VFX Classic Anime (Bộ Cũ)',
    description:
      'Mở khóa lại bộ hiệu ứng Cel-Shaded viền mực anime nguyên bản để chuyển đổi tự do với bộ Additive Atlas mới.',
    currency: 'coins',
    cost: 1000,
    limit: null,
    period: 'unlimited',
    badgeText: 'Hiệu ứng VFX',
    iconKind: 'vfx_pack',
    accentColor: '#FF6B6B',
    vfxPackId: 'classic_cel',
  },
  {
    id: 'shop_char_style_lineless_spike',
    tab: 'cosmetics',
    name: 'The Spike Lineless (Canvas 2D Cũ)',
    description:
      'Mở khóa lại gói đồ họa Lineless Canvas 2D trước đây để chuyển đổi tự do với bộ The Spike Studio (SVG + Sprite) mới.',
    currency: 'coins',
    cost: 800,
    limit: null,
    period: 'unlimited',
    badgeText: 'Phong cách NV',
    iconKind: 'char_style',
    accentColor: '#22D3EE',
    charStyleId: 'lineless_spike',
  },
  {
    id: 'shop_char_style_classic_anime',
    tab: 'cosmetics',
    name: 'Ngoại Hình Anime Chi Tiết (Bộ Cũ)',
    description:
      'Mở khóa lại phong cách nhân vật Anime viền mực & gương mặt chi tiết nguyên bản để chuyển đổi tự do với bộ The Spike Studio mới.',
    currency: 'coins',
    cost: 800,
    limit: null,
    period: 'unlimited',
    badgeText: 'Phong cách NV',
    iconKind: 'char_style',
    accentColor: '#38BDF8',
    charStyleId: 'classic_anime',
  },
  {
    id: 'shop_mystery_box',
    tab: 'cosmetics',
    name: 'Hộp Quà Ngẫu Nhiên',
    description: 'Mở ngẫu nhiên Skin bóng/Giày chưa có, +1 Vé Chiêu Mộ, hoặc +2 Mảnh Thức Tỉnh A.',
    currency: 'coins',
    cost: 250,
    limit: 2,
    period: 'week',
    badgeText: '2/tuần',
    iconKind: 'mystery_box',
    accentColor: '#F472B6',
  },
];

export function getDailyResetKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeeklyResetKey(now: Date = new Date()): string {
  // Monday 00:00 local time reset key (YYYY-MM-DD of that Monday)
  const copy = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = copy.getDay(); // 0=Sun, 1=Mon, ... 6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diffToMonday);
  const y = copy.getFullYear();
  const m = String(copy.getMonth() + 1).padStart(2, '0');
  const d = String(copy.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

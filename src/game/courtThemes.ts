// Registry and resolvers for 3v3 Canvas 2D court architectures, lighting themes, and ambient particle behavior.
// Unified registry containing 6 Mode Arenas (ModeCourtThemeId) and 8 Club Court Skins (CourtSkinId).

export type ModeCourtThemeId =
  | 'gym_morning'
  | 'gym_sunset'
  | 'night_court'
  | 'regional_arena'
  | 'championship_hall'
  | 'sunny_arena';

export type CourtSkinId =
  | 'skin_hinatazaka'
  | 'skin_aoba'
  | 'skin_midori'
  | 'skin_kaze'
  | 'skin_akatsuki'
  | 'skin_shirayuki'
  | 'skin_kurogane'
  | 'skin_hoshizora';

export type CourtThemeId = ModeCourtThemeId | CourtSkinId;

export type CourtSkinTier = 'Thường' | 'Hiếm' | 'Sử Thi' | 'Huyền Thoại';

export type CourtSkinCurrency = 'coins' | 'gems';

export type AmbientMoteKind =
  | 'dust'
  | 'confetti'
  | 'spark'
  | 'leaf'
  | 'snow'
  | 'ember'
  | 'star';

export type CourtArchitectureKind =
  | 'school_gym'
  | 'regional_dome'
  | 'championship_coliseum'
  | 'sunny_open_arena'
  | 'outdoor_garden_dome'
  | 'outdoor_school_yard'
  | 'seaside_open_canopy'
  | 'winter_glass_dome'
  | 'hilltop_rooftop'
  | 'imperial_night_arena'
  | 'celestial_cloud_court';

export interface CourtThemeDefinition {
  id: CourtThemeId;
  category: 'mode_arena' | 'club_skin';
  name: string;
  shortLabel: string;
  swatchColor: string;
  subtitle: string;
  architecture: CourtArchitectureKind;
  moteKind: AmbientMoteKind;
  moteColors: readonly [string, string, string];
  spectatorTier: 'school' | 'regional' | 'championship';
  bannerColors: {
    leftPrimary: string;
    leftAccent: string;
    rightPrimary: string;
    rightAccent: string;
  };
  // Visibility flags controlling indoor gym / stadium furniture & fixtures
  showBalconySpectators: boolean;
  showBenches: boolean;
  showBallCart: boolean;
  showClock: boolean;
  showBanners: boolean;
  // Shop metadata for Club Court Skins (`category === 'club_skin'`)
  skinTier?: CourtSkinTier;
  price?: number;
  currency?: CourtSkinCurrency;
  defaultUnlocked?: boolean;
  clubTag?: string;
}

export const MODE_COURT_THEME_IDS: readonly ModeCourtThemeId[] = [
  'gym_morning',
  'gym_sunset',
  'night_court',
  'regional_arena',
  'championship_hall',
  'sunny_arena',
] as const;

export const COURT_SKIN_IDS: readonly CourtSkinId[] = [
  'skin_hinatazaka',
  'skin_aoba',
  'skin_midori',
  'skin_kaze',
  'skin_akatsuki',
  'skin_shirayuki',
  'skin_kurogane',
  'skin_hoshizora',
] as const;

export const COURT_THEME_REGISTRY: Record<CourtThemeId, CourtThemeDefinition> = {
  // ═══════════════════════════════════════════════════════════════════════════
  // 6 MODE ARENAS (Preserved 100% identically)
  // ═══════════════════════════════════════════════════════════════════════════
  gym_morning: {
    id: 'gym_morning',
    category: 'mode_arena',
    name: 'Nhà Thi Đấu Hinatazaka (Buổi Sáng)',
    shortLabel: 'Sáng',
    swatchColor: '#FFE1AE',
    subtitle: 'Sàn gỗ phong nắng sớm trong trẻo',
    architecture: 'school_gym',
    moteKind: 'dust',
    moteColors: ['#FFFBE6', '#FFEFA8', '#FFFFFF'],
    spectatorTier: 'school',
    bannerColors: {
      leftPrimary: '#E85D4A',
      leftAccent: '#FFD447',
      rightPrimary: '#3B568F',
      rightAccent: '#9BB6EC',
    },
    showBalconySpectators: true,
    showBenches: true,
    showBallCart: true,
    showClock: true,
    showBanners: true,
  },
  gym_sunset: {
    id: 'gym_sunset',
    category: 'mode_arena',
    name: 'Nhà Thi Đấu Hoàng Hôn',
    shortLabel: 'Hoàng Hôn',
    swatchColor: '#FF7D45',
    subtitle: 'Ánh chiều cam đỏ & bóng nắng xiên dài',
    architecture: 'school_gym',
    moteKind: 'ember',
    moteColors: ['#FFD27D', '#FF8E53', '#FFF3D1'],
    spectatorTier: 'school',
    bannerColors: {
      leftPrimary: '#D94E3B',
      leftAccent: '#FFC857',
      rightPrimary: '#4A437F',
      rightAccent: '#F2A679',
    },
    showBalconySpectators: true,
    showBenches: true,
    showBallCart: true,
    showClock: true,
    showBanners: true,
  },
  night_court: {
    id: 'night_court',
    category: 'mode_arena',
    name: 'Sân Tập Đèn Đêm',
    shortLabel: 'Đêm',
    swatchColor: '#53B8FF',
    subtitle: 'Đèn cao áp rực sáng giữa trời đêm xanh thẫm',
    architecture: 'school_gym',
    moteKind: 'spark',
    moteColors: ['#B8ECFF', '#E4F8FF', '#7FD4FF'],
    spectatorTier: 'school',
    bannerColors: {
      leftPrimary: '#C84B4B',
      leftAccent: '#7FD4FF',
      rightPrimary: '#243B6B',
      rightAccent: '#9EE6FF',
    },
    showBalconySpectators: true,
    showBenches: true,
    showBallCart: true,
    showClock: true,
    showBanners: true,
  },
  regional_arena: {
    id: 'regional_arena',
    category: 'mode_arena',
    name: 'Nhà Thi Đấu Khu Vực',
    shortLabel: 'Khu Vực',
    swatchColor: '#4FA9DC',
    subtitle: 'Mái vòm thép, khán đài hai tầng & bảng điểm LED',
    architecture: 'regional_dome',
    moteKind: 'dust',
    moteColors: ['#E6F4FF', '#FFF6D6', '#B3E0FF'],
    spectatorTier: 'regional',
    bannerColors: {
      leftPrimary: '#E04F44',
      leftAccent: '#FFD447',
      rightPrimary: '#1E5B94',
      rightAccent: '#70D6FF',
    },
    showBalconySpectators: true,
    showBenches: true,
    showBallCart: true,
    showClock: false, // Renders suspended Arena LED scoreboard instead
    showBanners: true,
  },
  championship_hall: {
    id: 'championship_hall',
    category: 'mode_arena',
    name: 'Đấu Trường Chung Kết Quốc Gia',
    shortLabel: 'Chung Kết',
    swatchColor: '#FFD447',
    subtitle: 'Sàn đấu 2 tông cam - navy, spotlight & mưa kim tuyến vàng',
    architecture: 'championship_coliseum',
    moteKind: 'confetti',
    moteColors: ['#FFD447', '#FFF6B3', '#FF7A59'],
    spectatorTier: 'championship',
    bannerColors: {
      leftPrimary: '#D93829',
      leftAccent: '#FFD700',
      rightPrimary: '#172A5A',
      rightAccent: '#FFD700',
    },
    showBalconySpectators: true,
    showBenches: true,
    showBallCart: true,
    showClock: false, // Renders Championship Jumbotron LED scoreboard instead
    showBanners: true,
  },
  sunny_arena: {
    id: 'sunny_arena',
    category: 'mode_arena',
    name: 'Đấu Trường Rực Nắng',
    shortLabel: 'Rực Nắng',
    swatchColor: '#E03131',
    subtitle: 'Nhà thi đấu nắng rực, rèm viền đỏ zigzag, cửa đỏ & bảng lật điểm',
    architecture: 'school_gym',
    moteKind: 'dust',
    moteColors: ['#FFFBE6', '#FFEFA8', '#FFFFFF'],
    spectatorTier: 'school',
    bannerColors: {
      leftPrimary: '#D9493E',
      leftAccent: '#FFD447',
      rightPrimary: '#3D68BD',
      rightAccent: '#9BB6EC',
    },
    showBalconySpectators: true,
    showBenches: true,
    showBallCart: true,
    showClock: true,
    showBanners: true,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 8 CLUB COURT SKINS (Purchasable & Equippable in Shop)
  // ═══════════════════════════════════════════════════════════════════════════
  skin_hinatazaka: {
    id: 'skin_hinatazaka',
    category: 'club_skin',
    name: 'Hinatazaka · Nắng Chiều Hoài Niệm',
    shortLabel: 'Hinatazaka',
    swatchColor: '#F27D52',
    subtitle: 'Nhà thi đấu nắng chiều hoàng hôn 2.5D, banner trắng, sàn gỗ phản chiếu & bảng lật điểm',
    architecture: 'school_gym',
    moteKind: 'dust',
    moteColors: ['#FFD494', '#F27D52', '#FFF4DC'],
    spectatorTier: 'school',
    bannerColors: {
      leftPrimary: '#D47B5A',
      leftAccent: '#F3C88B',
      rightPrimary: '#2F3A56',
      rightAccent: '#D9CDB8',
    },
    showBalconySpectators: false,
    showBenches: false,
    showBallCart: false,
    showClock: false,
    showBanners: false,
    skinTier: 'Thường',
    price: 0,
    currency: 'coins',
    defaultUnlocked: true,
    clubTag: 'CLB Hinatazaka',
  },
  skin_aoba: {
    id: 'skin_aoba',
    category: 'club_skin',
    name: 'Aoba · Sân Trường Mùa Xuân',
    shortLabel: 'Aoba',
    swatchColor: '#78B856',
    subtitle: 'Sân trường mùa xuân 2.5D hoa trắng, rào lưới B40, bóng tán lá & bảng lật điểm',
    architecture: 'outdoor_school_yard',
    moteKind: 'leaf',
    moteColors: ['#95DF6D', '#FFFDF8', '#CDE8B5'],
    spectatorTier: 'school',
    bannerColors: {
      leftPrimary: '#27453A',
      leftAccent: '#78B856',
      rightPrimary: '#27453A',
      rightAccent: '#CDE8B5',
    },
    showBalconySpectators: false,
    showBenches: false,
    showBallCart: false,
    showClock: false,
    showBanners: false,
    skinTier: 'Thường',
    price: 1200,
    currency: 'coins',
    defaultUnlocked: false,
    clubTag: 'THPT Aoba',
  },
  skin_midori: {
    id: 'skin_midori',
    category: 'club_skin',
    name: 'Midori · Vườn Kính Ban Mai',
    shortLabel: 'Midori',
    swatchColor: '#2E9E76',
    subtitle: 'Vườn kính vòm 2.5D, nắng vàng xuyên tán lá, giỏ dương xỉ & đồng hồ đồng bộ',
    architecture: 'outdoor_garden_dome',
    moteKind: 'leaf',
    moteColors: ['#2E9E76', '#FFBDD1', '#E5A93B'],
    spectatorTier: 'school',
    bannerColors: {
      leftPrimary: '#2E9E76',
      leftAccent: '#E5A93B',
      rightPrimary: '#1E6B52',
      rightAccent: '#FFF5D6',
    },
    showBalconySpectators: false,
    showBenches: false,
    showBallCart: false,
    showClock: false,
    showBanners: false,
    skinTier: 'Hiếm',
    price: 2200,
    currency: 'coins',
    defaultUnlocked: false,
    clubTag: 'Học Viện Midori',
  },
  skin_kaze: {
    id: 'skin_kaze',
    category: 'club_skin',
    name: 'Kaze · Học Viện Ven Biển',
    shortLabel: 'Kaze',
    swatchColor: '#2796A8',
    subtitle: 'Sân ven biển 2.5D mái buồm trắng, cờ xanh ngọc bay, sóng biển & bảng lật điểm',
    architecture: 'seaside_open_canopy',
    moteKind: 'spark',
    moteColors: ['#E6FBFF', '#7EE0F2', '#FFFFFF'],
    spectatorTier: 'school',
    bannerColors: {
      leftPrimary: '#FFFFFF',
      leftAccent: '#2796A8',
      rightPrimary: '#1C3B47',
      rightAccent: '#7EE0F2',
    },
    showBalconySpectators: false,
    showBenches: false,
    showBallCart: false,
    showClock: false,
    showBanners: false,
    skinTier: 'Hiếm',
    price: 2500,
    currency: 'coins',
    defaultUnlocked: false,
    clubTag: 'Học Viện Kaze',
  },
  skin_akatsuki: {
    id: 'skin_akatsuki',
    category: 'club_skin',
    name: 'Akatsuki · Sân Thượng Bình Minh',
    shortLabel: 'Akatsuki',
    swatchColor: '#D64830',
    subtitle: 'Sân thượng hoàng hôn 2.5D, thái dương đỏ cam rực rỡ & bảng lật điểm đồng bộ',
    architecture: 'hilltop_rooftop',
    moteKind: 'ember',
    moteColors: ['#FF6B3D', '#FFD166', '#D64830'],
    spectatorTier: 'school',
    bannerColors: {
      leftPrimary: '#4A1F1D',
      leftAccent: '#D64830',
      rightPrimary: '#D64830',
      rightAccent: '#FFD166',
    },
    showBalconySpectators: false,
    showBenches: false,
    showBallCart: false,
    showClock: false,
    showBanners: false,
    skinTier: 'Sử Thi',
    price: 220,
    currency: 'gems',
    defaultUnlocked: false,
    clubTag: 'THPT Akatsuki',
  },
  skin_shirayuki: {
    id: 'skin_shirayuki',
    category: 'club_skin',
    name: 'Shirayuki · Mái Vòm Tuyết Trắng',
    shortLabel: 'Shirayuki',
    swatchColor: '#9DB8E0',
    subtitle: 'Mái vòm kính tuyết trắng 2.5D, đèn lồng tuyết rơi, hoa trà đỏ & đồng hồ đồng bộ',
    architecture: 'winter_glass_dome',
    moteKind: 'snow',
    moteColors: ['#FFFFFF', '#D8EAFF', '#9DB8E0'],
    spectatorTier: 'school',
    bannerColors: {
      leftPrimary: '#2A3E5E',
      leftAccent: '#9DB8E0',
      rightPrimary: '#D9384A',
      rightAccent: '#FFFFFF',
    },
    showBalconySpectators: false,
    showBenches: false,
    showBallCart: false,
    showClock: false,
    showBanners: false,
    skinTier: 'Sử Thi',
    price: 260,
    currency: 'gems',
    defaultUnlocked: false,
    clubTag: 'Học Viện Shirayuki',
  },
  skin_kurogane: {
    id: 'skin_kurogane',
    category: 'club_skin',
    name: 'Kurogane · Đấu Trường Đêm Đế Chế',
    shortLabel: 'Kurogane',
    swatchColor: '#B8334E',
    subtitle: 'Đấu trường đêm đế chế 2.5D, spotlight đơn trung tâm, cờ đỏ & bảng LED đồng bộ',
    architecture: 'imperial_night_arena',
    moteKind: 'spark',
    moteColors: ['#FF4D6D', '#B8334E', '#FFD2DC'],
    spectatorTier: 'regional',
    bannerColors: {
      leftPrimary: '#B8334E',
      leftAccent: '#FFD460',
      rightPrimary: '#222E50',
      rightAccent: '#B8334E',
    },
    showBalconySpectators: false,
    showBenches: false,
    showBallCart: false,
    showClock: false,
    showBanners: false, // Replaced by signature vertical crimson imperial banners
    skinTier: 'Sử Thi',
    price: 380,
    currency: 'gems',
    defaultUnlocked: false,
    clubTag: 'Học Viện Kurogane',
  },
  skin_hoshizora: {
    id: 'skin_hoshizora',
    category: 'club_skin',
    name: 'Hoshizora · Đấu Trường Tinh Tú',
    shortLabel: 'Hoshizora',
    swatchColor: '#FF4F7B',
    subtitle: 'Sân đêm ngoài trời 2.5D, dải Ngân Hà, hai cột đèn cao áp & bảng LED đồng bộ',
    architecture: 'celestial_cloud_court',
    moteKind: 'star',
    moteColors: ['#FFE885', '#B8C8FF', '#D0B4FF'],
    spectatorTier: 'school',
    bannerColors: {
      leftPrimary: '#212245',
      leftAccent: '#FF4F7B',
      rightPrimary: '#212245',
      rightAccent: '#FFE885',
    },
    showBalconySpectators: false,
    showBenches: false,
    showBallCart: false,
    showClock: false,
    showBanners: false,
    skinTier: 'Huyền Thoại',
    price: 600,
    currency: 'gems',
    defaultUnlocked: false,
    clubTag: 'Học Viện Hoshizora',
  },
};

export const ALL_COURT_THEMES: readonly CourtThemeDefinition[] = Object.values(COURT_THEME_REGISTRY);

export const ALL_MODE_COURT_THEMES: readonly CourtThemeDefinition[] = MODE_COURT_THEME_IDS.map(
  (id) => COURT_THEME_REGISTRY[id]
);

export const ALL_COURT_SKINS: readonly CourtThemeDefinition[] = COURT_SKIN_IDS.map(
  (id) => COURT_THEME_REGISTRY[id]
);

export function isCourtSkinId(id: unknown): id is CourtSkinId {
  return typeof id === 'string' && (COURT_SKIN_IDS as readonly string[]).includes(id);
}

export function isModeCourtThemeId(id: unknown): id is ModeCourtThemeId {
  return typeof id === 'string' && (MODE_COURT_THEME_IDS as readonly string[]).includes(id);
}

export function isCourtThemeId(id: unknown): id is CourtThemeId {
  return typeof id === 'string' && id in COURT_THEME_REGISTRY;
}

export function getCourtThemeDef(themeId?: CourtThemeId | string | null): CourtThemeDefinition {
  if (themeId && themeId in COURT_THEME_REGISTRY) {
    return COURT_THEME_REGISTRY[themeId as CourtThemeId];
  }
  return COURT_THEME_REGISTRY.gym_morning;
}

/**
 * Maps a Story chapter/match `sceneBg` identifier to its corresponding playable 3v3 CourtThemeId.
 */
export function resolveStoryCourtTheme(sceneBg?: string): ModeCourtThemeId {
  switch (sceneBg) {
    case 'gym_sunset':
      return 'gym_sunset';
    case 'night_court':
      return 'night_court';
    case 'regional_arena':
      return 'regional_arena';
    case 'championship_hall':
      return 'championship_hall';
    case 'sunny_arena':
      return 'sunny_arena';
    case 'gym_morning':
    case 'clubroom':
    case 'rooftop':
    default:
      return 'gym_morning';
  }
}

/**
 * Maps a Tournament format ID to its corresponding playable 3v3 CourtThemeId.
 */
export function resolveTournamentCourtTheme(tournamentId?: string): ModeCourtThemeId {
  switch (tournamentId) {
    case 'cup_sprint_4':
      return 'gym_morning';
    case 'cup_summer_8':
      return 'regional_arena';
    case 'cup_champions_8':
      return 'championship_hall';
    default:
      return 'gym_morning';
  }
}

/**
 * Maps a Live Event ID to its corresponding playable 3v3 CourtThemeId.
 */
export function resolveEventCourtTheme(eventId?: string): ModeCourtThemeId {
  switch (eventId) {
    case 'evt_kurogane_rivalry':
      return 'sunny_arena';
    case 'evt_autumn_cup':
      return 'championship_hall';
    default:
      return 'gym_morning';
  }
}

/**
 * Returns the list of themes selectable by the player in Quick Match / Training:
 * all 6 default mode maps + all owned Court Skins.
 */
export function getSelectableCourtThemes(
  ownedCourtSkins: readonly CourtSkinId[] = ['skin_hinatazaka']
): CourtThemeDefinition[] {
  const ownedSet = new Set<CourtSkinId>(['skin_hinatazaka', ...ownedCourtSkins]);
  const skins = ALL_COURT_SKINS.filter((s) => ownedSet.has(s.id as CourtSkinId));
  return [...ALL_MODE_COURT_THEMES, ...skins];
}

/**
 * Resolves the effective court theme for a match according to mode priority rules:
 * - Quick / Training: uses `selectedTheme` if valid (in 6 default maps or `ownedCourtSkins`),
 *   otherwise falls back to `equippedCourtSkin ?? 'gym_morning'`.
 * - Story / Tournament / Event: uses the contextual map resolver UNLESS
 *   `overrideStoryCourtWithSkin === true` AND `equippedCourtSkin` is non-null & owned.
 */
export function resolveEffectiveCourtTheme(params: {
  mode: 'quick' | 'training' | 'story' | 'tournament' | 'event' | 'online';
  selectedTheme?: CourtThemeId | null;
  selectedCourtTheme?: CourtThemeId | null;
  modeDefaultTheme?: CourtThemeId;
  storySceneBg?: string;
  tournamentId?: string;
  eventId?: string;
  ownedCourtSkins?: readonly CourtSkinId[];
  equippedCourtSkin?: CourtSkinId | null;
  overrideStoryCourtWithSkin?: boolean;
}): CourtThemeId {
  const ownedSet = new Set<CourtSkinId>(['skin_hinatazaka', ...(params.ownedCourtSkins ?? [])]);
  const validEquipped =
    params.equippedCourtSkin && ownedSet.has(params.equippedCourtSkin)
      ? params.equippedCourtSkin
      : null;

  if (params.mode === 'quick' || params.mode === 'training') {
    const candidate = params.selectedTheme ?? params.selectedCourtTheme;
    if (candidate) {
      if (isModeCourtThemeId(candidate)) {
        return candidate;
      }
      if (isCourtSkinId(candidate) && ownedSet.has(candidate)) {
        return candidate;
      }
    }
    return validEquipped ?? params.modeDefaultTheme ?? 'gym_morning';
  }

  if (params.mode === 'online') {
    return validEquipped ?? params.modeDefaultTheme ?? 'regional_arena';
  }

  // Story / Tournament / Event modes
  if (params.overrideStoryCourtWithSkin && validEquipped) {
    return validEquipped;
  }

  if (params.modeDefaultTheme) {
    return params.modeDefaultTheme;
  }
  if (params.mode === 'story') {
    return resolveStoryCourtTheme(params.storySceneBg);
  }
  if (params.mode === 'tournament') {
    return resolveTournamentCourtTheme(params.tournamentId);
  }
  return resolveEventCourtTheme(params.eventId);
}


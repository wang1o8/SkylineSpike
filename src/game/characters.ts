import { APPEARANCE_BY_ID, resolveCharacterAppearance } from '../data/characters.ts';
import { CHARACTER_SKILLS_BY_ID } from '../data/skills.ts';
import { NISHIKAWA_CONFIG } from './config/nishikawa.ts';
import { registerAuthoritativeCharacterRanks } from './skillVfx.ts';
import type {
  AccessoryType,
  BangsStyle,
  CharacterAppearance,
  CharacterArchetype,
  CharacterAttributes,
  CharacterData,
  CharacterRarity,
  CharacterStats,
  EyebrowStyle,
  EyeShape,
  HairLength,
  HairStyle,
  LashStyle,
  OutfitBottomCut,
  OutfitKneePadCut,
  OutfitShoeCut,
  OutfitSleeveCut,
  OutfitSockCut,
  OutfitTopCut,
} from './types';

// Complete data-driven roster for Spike Girls:
// - 6 core starter/rival characters (CHARACTERS)
// - 3 original unlockables (UNLOCKABLE_CHARACTERS)
// - 15 expanded playable characters across 5 additional schools (EXPANDED_PLAYABLE_CHARACTERS)
// Total: 24 named playable characters across 8 schools, 5 rarity tiers, 8 archetypes.
// (Sora, Yuki, and Kaya also serve as the Kurogane AI opponent trio on the right side.)

export interface RarityMetadata {
  tier: CharacterRarity;
  label: string;
  badgeBg: string;
  badgeText: string;
  borderColor: string;
  glowColor: string;
  cardAccent: string;
  pullWeightLabel: string;
}

export const RARITY_META: Readonly<Record<CharacterRarity, RarityMetadata>> = {
  C: {
    tier: 'C',
    label: 'C · Cơ Bản',
    badgeBg: '#E6ECF2',
    badgeText: '#3A4A5E',
    borderColor: '#9FB0C4',
    glowColor: 'rgba(130, 152, 178, 0.35)',
    cardAccent: '#6B7E94',
    pullWeightLabel: 'Common',
  },
  B: {
    tier: 'B',
    label: 'B · Triển Vọng',
    badgeBg: '#DDF5EC',
    badgeText: '#1A6B52',
    borderColor: '#43B58E',
    glowColor: 'rgba(67, 181, 142, 0.4)',
    cardAccent: '#2E9E76',
    pullWeightLabel: 'Uncommon',
  },
  A: {
    tier: 'A',
    label: 'A · Chủ Lực',
    badgeBg: '#E0EEFF',
    badgeText: '#1E4F94',
    borderColor: '#4A8FE7',
    glowColor: 'rgba(74, 143, 231, 0.45)',
    cardAccent: '#3D82C4',
    pullWeightLabel: 'Rare',
  },
  S: {
    tier: 'S',
    label: 'S · Ngôi Sao',
    badgeBg: '#FFF1D6',
    badgeText: '#9C5708',
    borderColor: '#F2A93B',
    glowColor: 'rgba(242, 169, 59, 0.55)',
    cardAccent: '#E59424',
    pullWeightLabel: 'Super Rare',
  },
  'S+': {
    tier: 'S+',
    label: 'S+ · Huyền Thoại',
    badgeBg: '#FFE2EC',
    badgeText: '#9E1946',
    borderColor: '#FF4F7B',
    glowColor: 'rgba(255, 79, 123, 0.62)',
    cardAccent: '#FF4F7B',
    pullWeightLabel: 'Mythic Legend',
  },
  SS: {
    tier: 'SS',
    label: 'SS · Đa Vũ Trụ',
    badgeBg: '#1A080E',
    badgeText: '#FFD66B',
    borderColor: '#E11D48',
    glowColor: 'rgba(225, 29, 72, 0.72)',
    cardAccent: '#E11D48',
    pullWeightLabel: 'Multiverse Entity',
  },
};

export interface ArchetypeMetadata {
  id: CharacterArchetype;
  label: string;
  shortLabel: string;
  description: string;
  accentColor: string;
}

export const ARCHETYPE_META: Readonly<Record<CharacterArchetype, ArchetypeMetadata>> = {
  power_attacker: {
    id: 'power_attacker',
    label: 'Power Attacker',
    shortLabel: 'Power',
    description: 'Chủ công uy lực bùng nổ, chuyên đập cắm xuyên hàng chắn.',
    accentColor: '#E85D4A',
  },
  technical_attacker: {
    id: 'technical_attacker',
    label: 'Technical Attacker',
    shortLabel: 'Tech',
    description: 'Tấn công biến hóa, cắt góc hiểm hóc và xử lý Tip/Cut tinh tế.',
    accentColor: '#6EA8E8',
  },
  speed_attacker: {
    id: 'speed_attacker',
    label: 'Speed Attacker',
    shortLabel: 'Speed',
    description: 'Di chuyển chớp nhoáng, chạy đà thần tốc đánh đòn nhanh phá nhịp.',
    accentColor: '#2E9E76',
  },
  defensive_specialist: {
    id: 'defensive_specialist',
    label: 'Defensive Specialist',
    shortLabel: 'Defense',
    description: 'Bậc thầy đỡ bước 1 và cứu bóng lăn xả, biến thủ thành công.',
    accentColor: '#45A29E',
  },
  setter_specialist: {
    id: 'setter_specialist',
    label: 'Setter Specialist',
    shortLabel: 'Setter',
    description: 'Nhạc trưởng kiến tạo đường chuyền hai chuẩn xác, điều tiết toàn trận.',
    accentColor: '#4D8EC9',
  },
  block_specialist: {
    id: 'block_specialist',
    label: 'Block Specialist',
    shortLabel: 'Blocker',
    description: 'Bức tường thép trên lưới với tầm chắn rộng và khả năng đọc bài nhạy bén.',
    accentColor: '#5B62B8',
  },
  all_rounder: {
    id: 'all_rounder',
    label: 'All-Rounder',
    shortLabel: 'All-Round',
    description: 'Toàn diện công thủ, linh hoạt lấp mọi khoảng trống trong đội hình.',
    accentColor: '#E5A93B',
  },
  serve_specialist: {
    id: 'serve_specialist',
    label: 'Serve Specialist',
    shortLabel: 'Server',
    description: 'Chuyên gia phát bóng tấn công (Jump Power & Float) áp đảo ngay từ pha giao.',
    accentColor: '#F26430',
  },
};

export interface SchoolTeamInfo {
  id: string;
  name: string;
  motto: string;
  primaryColor: string;
  accentColor: string;
}

export const SCHOOL_TEAMS: readonly SchoolTeamInfo[] = [
  {
    id: 'hinatazaka',
    name: 'CLB Hinatazaka',
    motto: 'Ánh nắng không bao giờ tắt trên sân đấu',
    primaryColor: '#FFF9F0',
    accentColor: '#E85D4A',
  },
  {
    id: 'kurogane',
    name: 'Học Viện Kurogane',
    motto: 'Kỷ luật thép, chiến thắng tuyệt đối',
    primaryColor: '#222E50',
    accentColor: '#B8334E',
  },
  {
    id: 'midori',
    name: 'CLB Gió Ngọc Midori',
    motto: 'Tốc độ ngọc lục bảo xé toạc bầu trời',
    primaryColor: '#F2FBF7',
    accentColor: '#2E9E76',
  },
  {
    id: 'aoba',
    name: 'THPT Aoba',
    motto: 'Bền bỉ từ từng bước đỡ bóng cơ bản',
    primaryColor: '#F4FBF5',
    accentColor: '#4CC488',
  },
  {
    id: 'kaze',
    name: 'Học Viện Thể Thao Kaze',
    motto: 'Nhanh hơn gió, sắc hơn chớp',
    primaryColor: '#EFFAFB',
    accentColor: '#1FB6AA',
  },
  {
    id: 'shirayuki',
    name: 'Nữ Sinh Shirayuki',
    motto: 'Tĩnh lặng như tuyết, sắc bén như băng',
    primaryColor: '#F2F7FC',
    accentColor: '#6EA8E8',
  },
  {
    id: 'akatsuki',
    name: 'CLB Hỏa Bình Minh Akatsuki',
    motto: 'Đốt cháy mọi giới hạn bằng nhiệt huyết',
    primaryColor: '#FFF5F0',
    accentColor: '#F26430',
  },
  {
    id: 'hoshizora',
    name: 'Đội Tuyển Hoshizora',
    motto: 'Chạm tới đỉnh cao của bầu trời sao',
    primaryColor: '#212245',
    accentColor: '#FF4F7B',
  },
];

function deriveLegacyStats(a: CharacterAttributes): CharacterStats {
  return {
    speed: Number((0.74 + (a.speed / 100) * 0.34).toFixed(3)),
    jump: Number((0.76 + (a.jump / 100) * 0.33).toFixed(3)),
    power: Number((0.74 + (a.attack / 100) * 0.35).toFixed(3)),
    control: Number((0.76 + (a.technique / 100) * 0.36).toFixed(3)),
  };
}

const HANA_ATTR: CharacterAttributes = {
  attack: 91,
  defense: 72,
  jump: 87,
  speed: 82,
  technique: 76,
  serve: 85,
  block: 63,
  stamina: 78,
  setting: 72,
};

const MIO_ATTR: CharacterAttributes = {
  attack: 66,
  defense: 84,
  jump: 72,
  speed: 86,
  technique: 94,
  serve: 76,
  block: 68,
  stamina: 86,
  setting: 94,
};

const RIN_ATTR: CharacterAttributes = {
  attack: 82,
  defense: 76,
  jump: 92,
  speed: 70,
  technique: 72,
  serve: 70,
  block: 94,
  stamina: 78,
  setting: 70,
};

const SORA_ATTR: CharacterAttributes = {
  attack: 93,
  defense: 70,
  jump: 88,
  speed: 81,
  technique: 75,
  serve: 88,
  block: 62,
  stamina: 77,
  setting: 71,
};

const YUKI_ATTR: CharacterAttributes = {
  attack: 65,
  defense: 83,
  jump: 71,
  speed: 85,
  technique: 93,
  serve: 79,
  block: 69,
  stamina: 87,
  setting: 94,
};

const KAYA_ATTR: CharacterAttributes = {
  attack: 83,
  defense: 74,
  jump: 93,
  speed: 69,
  technique: 71,
  serve: 69,
  block: 95,
  stamina: 80,
  setting: 69,
};

export const CHARACTERS: readonly CharacterData[] = [
  // === PLAYER TEAM (Left Side — Hinatazaka High) ===
  {
    id: 'hana',
    name: 'Hana',
    title: 'Mũi Nhọn San Hô',
    team: 'left',
    role: 'WS',
    jerseyNumber: 4,
    isHuman: true,
    heightCm: 169,
    heightScale: 1.0,
    hairStyle: 'bob',
    hairBase: '#F27D52',
    hairShadow: '#C75834',
    hairHighlight: '#FFB997',
    skinBase: '#FFE5D4',
    skinShadow: '#F2C6AE',
    eyeColor: '#D95D39',
    eyeHighlight: '#FFF7EB',
    jerseyBase: '#FFF9F0',
    jerseyShadow: '#E8DAC8',
    jerseyAccent: '#E85D4A',
    shortsBase: '#2F3A56',
    shortsShadow: '#1F273B',
    shoeBase: '#FFFFFF',
    shoeAccent: '#E85D4A',
    accessory: 'headband',
    accessoryColor: '#FFFFFF',
    appearance: APPEARANCE_BY_ID.hana,
    attributes: HANA_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.hana,
    stats: deriveLegacyStats(HANA_ATTR),
    rarity: 'A',
    archetype: 'power_attacker',
    schoolId: 'hinatazaka',
    schoolName: 'CLB Hinatazaka',
    personality: 'Nhiệt huyết, thẳng thắn, không bao giờ chùn bước trước hàng chắn cao.',
    biography:
      'Chủ công số 4 đầy bùng nổ của CLB Hinatazaka. Dù không sở hữu chiều cao vượt trội, Hana bù lại bằng bước chạy đà táo bạo và cú đập San Hô làm rung chuyển sân đấu.',
    voiceProfile: {
      pitchMult: 1.08,
      timbre: 'energetic',
      catchphrase: 'Đường bóng này cứ để mình dứt điểm!',
    },
    relationships: [
      {
        targetId: 'mio',
        kind: 'partner',
        label: 'Bộ Đôi San Hô & Xanh Lam',
        synergyHint: 'Nhịp chuyền nhanh của Mio mở khóa tối đa lực đập của Hana.',
      },
      {
        targetId: 'sora',
        kind: 'rival',
        label: 'Kỳ Phùng Địch Thủ',
        synergyHint: 'Luôn bùng nổ khí thế mỗi khi đối đầu chủ công số 1 Kurogane.',
      },
      {
        targetId: 'rin',
        kind: 'partner',
        label: 'Tiên Phong & Hậu Thuẫn',
        synergyHint: 'Tin tưởng tuyệt đối vào bức tường chắn của Rin phía sau.',
      },
    ],
  },
  {
    id: 'mio',
    name: 'Mio',
    title: 'Nhạc Trưởng Xanh Lam',
    team: 'left',
    role: 'S',
    jerseyNumber: 2,
    isHuman: false,
    heightCm: 162,
    heightScale: 0.96,
    hairStyle: 'ponytail',
    hairBase: '#4D8EC9',
    hairShadow: '#336596',
    hairHighlight: '#9AD0FF',
    skinBase: '#FFE8DB',
    skinShadow: '#F0CBB6',
    eyeColor: '#2D6DA3',
    eyeHighlight: '#F0FAFF',
    jerseyBase: '#FFF9F0',
    jerseyShadow: '#E8DAC8',
    jerseyAccent: '#3D82C4',
    shortsBase: '#2F3A56',
    shortsShadow: '#1F273B',
    shoeBase: '#FFFFFF',
    shoeAccent: '#3D82C4',
    accessory: 'glasses',
    accessoryColor: '#4A3C3C',
    appearance: APPEARANCE_BY_ID.mio,
    attributes: MIO_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.mio,
    stats: deriveLegacyStats(MIO_ATTR),
    rarity: 'A',
    archetype: 'setter_specialist',
    schoolId: 'hinatazaka',
    schoolName: 'CLB Hinatazaka',
    personality: 'Điềm tĩnh, sắc sảo, luôn tính toán trước 3 nhịp bóng trên sân.',
    biography:
      'Chuyền hai chiến thuật của Hinatazaka với cặp kính thể thao đặc trưng. Mio đọc vị hàng chắn đối thủ chỉ trong tích tắc để tung ra những pha Blue Tempo hoàn hảo.',
    voiceProfile: {
      pitchMult: 1.0,
      timbre: 'calm',
      catchphrase: 'Góc chắn mở rồi — nhịp nhanh, lên nào!',
    },
    relationships: [
      {
        targetId: 'hana',
        kind: 'partner',
        label: 'Cặp Bài Trùng Hinatazaka',
        synergyHint: 'Độ ăn ý tuyệt đối trong những pha Quick & Open Spike.',
      },
      {
        targetId: 'yuki',
        kind: 'rival',
        label: 'Đấu Trí Nhạc Trưởng',
        synergyHint: 'Cuộc chiến chiến thuật không khoan nhượng giữa hai chuyền hai.',
      },
    ],
  },
  {
    id: 'rin',
    name: 'Rin',
    title: 'Bức Tường Tím Than',
    team: 'left',
    role: 'MB',
    jerseyNumber: 7,
    isHuman: false,
    heightCm: 180,
    heightScale: 1.1,
    hairStyle: 'long_straight',
    hairBase: '#51476B',
    hairShadow: '#352E4A',
    hairHighlight: '#8B7EB0',
    skinBase: '#FCE4D6',
    skinShadow: '#EBC3AC',
    eyeColor: '#6B5699',
    eyeHighlight: '#F7F0FF',
    jerseyBase: '#FFF9F0',
    jerseyShadow: '#E8DAC8',
    jerseyAccent: '#E85D4A',
    shortsBase: '#2F3A56',
    shortsShadow: '#1F273B',
    shoeBase: '#FFFFFF',
    shoeAccent: '#6B5699',
    accessory: 'hairpin',
    accessoryColor: '#F5B841',
    appearance: APPEARANCE_BY_ID.rin,
    attributes: RIN_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.rin,
    stats: deriveLegacyStats(RIN_ATTR),
    rarity: 'A',
    archetype: 'block_specialist',
    schoolId: 'hinatazaka',
    schoolName: 'CLB Hinatazaka',
    personality: 'Ít nói, trầm ổn nhưng vô cùng ấm áp và bảo vệ đồng đội hết mình.',
    biography:
      'Phụ công cao 1m80 kiêm lá chắn thép của Hinatazaka. Mỗi khi Rin bật nhảy ở trung tâm lưới, đối phương như đối diện với một bức tường tím than bất khả xâm phạm.',
    voiceProfile: {
      pitchMult: 0.92,
      timbre: 'cool',
      catchphrase: 'Cánh cửa này đã khép lại rồi.',
    },
    relationships: [
      {
        targetId: 'hana',
        kind: 'partner',
        label: 'Điểm Tựa Vững Chắc',
        synergyHint: 'Hóa giải đòn đánh đối thủ để mở phản công cho Hana.',
      },
      {
        targetId: 'kaya',
        kind: 'rival',
        label: 'Song Tường Đối Đầu',
        synergyHint: 'Màn đọ sức trên không giữa hai phụ công cao nhất giải.',
      },
    ],
  },

  // === OPPONENT TEAM (Right Side — Kurogane Academy) ===
  {
    id: 'sora',
    name: 'Sora',
    title: 'Sao Băng Đỏ Đô',
    team: 'right',
    role: 'WS',
    jerseyNumber: 1,
    isHuman: false,
    heightCm: 171,
    heightScale: 1.02,
    hairStyle: 'twintails',
    hairBase: '#9E2B40',
    hairShadow: '#6E192A',
    hairHighlight: '#DA6B80',
    skinBase: '#FFE6D6',
    skinShadow: '#EFC3AB',
    eyeColor: '#A62842',
    eyeHighlight: '#FFF2F4',
    jerseyBase: '#222E50',
    jerseyShadow: '#151E38',
    jerseyAccent: '#B8334E',
    shortsBase: '#691C2F',
    shortsShadow: '#4A1220',
    shoeBase: '#F2F4F8',
    shoeAccent: '#B8334E',
    accessory: 'ribbon',
    accessoryColor: '#F4D35E',
    appearance: APPEARANCE_BY_ID.sora,
    attributes: SORA_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.sora,
    stats: deriveLegacyStats(SORA_ATTR),
    rarity: 'S',
    archetype: 'power_attacker',
    schoolId: 'kurogane',
    schoolName: 'Học Viện Kurogane',
    personality: 'Kiêu hãnh, tham vọng chiến thắng nhưng tôn trọng đối thủ xứng tầm.',
    biography:
      'Đội trưởng kiêm chủ công số 1 của Học viện Kurogane. Nổi tiếng với cú đập Scarlet Meteor cắm sâu đầy uy lực từng thống trị giải khu vực.',
    voiceProfile: {
      pitchMult: 1.04,
      timbre: 'bright',
      catchphrase: 'Để xem hàng thủ của cậu chịu nổi sao băng này không!',
    },
    relationships: [
      {
        targetId: 'hana',
        kind: 'rival',
        label: 'Đối Thủ Định Mệnh',
        synergyHint: 'Ngọn lửa cạnh tranh không ngừng giữa hai chủ công hàng đầu.',
      },
      {
        targetId: 'yuki',
        kind: 'partner',
        label: 'Nữ Hoàng Kurogane',
        synergyHint: 'Sự ăn ý lạnh lùng giữa sức mạnh và chiến thuật.',
      },
    ],
  },
  {
    id: 'yuki',
    name: 'Yuki',
    title: 'Chiến Thuật Băng Giá',
    team: 'right',
    role: 'S',
    jerseyNumber: 6,
    isHuman: false,
    heightCm: 161,
    heightScale: 0.95,
    hairStyle: 'side_braid',
    hairBase: '#697B9C',
    hairShadow: '#475673',
    hairHighlight: '#A7B8D6',
    skinBase: '#FFF0E6',
    skinShadow: '#EED2C0',
    eyeColor: '#3C5482',
    eyeHighlight: '#F0F6FF',
    jerseyBase: '#222E50',
    jerseyShadow: '#151E38',
    jerseyAccent: '#B8334E',
    shortsBase: '#691C2F',
    shortsShadow: '#4A1220',
    shoeBase: '#F2F4F8',
    shoeAccent: '#3C5482',
    accessory: 'star_clip',
    accessoryColor: '#FFE082',
    appearance: APPEARANCE_BY_ID.yuki,
    attributes: YUKI_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.yuki,
    stats: deriveLegacyStats(YUKI_ATTR),
    rarity: 'S',
    archetype: 'setter_specialist',
    schoolId: 'kurogane',
    schoolName: 'Học Viện Kurogane',
    personality: 'Lạnh lùng, tinh tế, ghét sai số và luôn giữ cái đầu băng giá.',
    biography:
      'Bộ não chiến thuật của Kurogane. Yuki điều khiển trận đấu bằng những đường chuyền Pipe và Fast sắc như băng khiến đối phương không kịp trở tay.',
    voiceProfile: {
      pitchMult: 0.96,
      timbre: 'cool',
      catchphrase: 'Mọi khoảng trống đều nằm trong tính toán.',
    },
    relationships: [
      {
        targetId: 'mio',
        kind: 'rival',
        label: 'Băng & Lam Đối Lập',
        synergyHint: 'Luôn muốn chứng minh lối chuyền của mình chuẩn xác hơn Mio.',
      },
      {
        targetId: 'sora',
        kind: 'partner',
        label: 'Trục Xương Sống Kurogane',
        synergyHint: 'Biến mọi pha phòng thủ thành đường bóng quyết định cho Sora.',
      },
    ],
  },
  {
    id: 'kaya',
    name: 'Kaya',
    title: 'Khiên Thép Hàng Chắn',
    team: 'right',
    role: 'MB',
    jerseyNumber: 9,
    isHuman: false,
    heightCm: 182,
    heightScale: 1.11,
    hairStyle: 'high_bun',
    hairBase: '#2A3454',
    hairShadow: '#1A2138',
    hairHighlight: '#5F6F9E',
    skinBase: '#F7DBC8',
    skinShadow: '#E3B99E',
    eyeColor: '#8F2940',
    eyeHighlight: '#FFF0F3',
    jerseyBase: '#222E50',
    jerseyShadow: '#151E38',
    jerseyAccent: '#B8334E',
    shortsBase: '#691C2F',
    shortsShadow: '#4A1220',
    shoeBase: '#F2F4F8',
    shoeAccent: '#B8334E',
    accessory: 'visor_band',
    accessoryColor: '#D6455F',
    appearance: APPEARANCE_BY_ID.kaya,
    attributes: KAYA_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.kaya,
    stats: deriveLegacyStats(KAYA_ATTR),
    rarity: 'S',
    archetype: 'block_specialist',
    schoolId: 'kurogane',
    schoolName: 'Học Viện Kurogane',
    personality: 'Nghiêm khắc, kỷ luật thép, lấy việc khóa chết chủ công đối thủ làm niềm vui.',
    biography:
      'Phụ công cao nhất Học viện Kurogane (1m82). Với Iron Aegis, Kaya biến khu vực trên lưới thành pháo đài bất khả xâm phạm.',
    voiceProfile: {
      pitchMult: 0.89,
      timbre: 'cool',
      catchphrase: 'Không một trái bóng nào vượt qua được hàng chắn này.',
    },
    relationships: [
      {
        targetId: 'rin',
        kind: 'rival',
        label: 'Đỉnh Cao Hàng Chắn',
        synergyHint: 'Luôn tôn trọng và khao khát vượt qua sức bật của Rin.',
      },
    ],
  },
];

const AOI_ATTR: CharacterAttributes = {
  attack: 88,
  defense: 74,
  jump: 86,
  speed: 92,
  technique: 79,
  serve: 89,
  block: 60,
  stamina: 72,
  setting: 74,
};

const NANA_ATTR: CharacterAttributes = {
  attack: 68,
  defense: 86,
  jump: 74,
  speed: 85,
  technique: 95,
  serve: 77,
  block: 67,
  stamina: 88,
  setting: 95,
};

const KUROE_ATTR: CharacterAttributes = {
  attack: 83,
  defense: 75,
  jump: 93,
  speed: 71,
  technique: 71,
  serve: 71,
  block: 95,
  stamina: 81,
  setting: 70,
};

export const UNLOCKABLE_CHARACTERS: readonly CharacterData[] = [
  {
    id: 'aoi',
    name: 'Aoi',
    title: 'Cơn Lốc Ngọc Lục',
    team: 'left',
    role: 'WS',
    jerseyNumber: 11,
    isHuman: false,
    heightCm: 167,
    heightScale: 0.99,
    hairStyle: 'ponytail',
    hairBase: '#2E9E76',
    hairShadow: '#1D6B50',
    hairHighlight: '#7BE8BE',
    skinBase: '#FFE8DA',
    skinShadow: '#F0C7B0',
    eyeColor: '#1E7A58',
    eyeHighlight: '#EFFFF8',
    jerseyBase: '#FFF9F0',
    jerseyShadow: '#E8DAC8',
    jerseyAccent: '#2E9E76',
    shortsBase: '#2F3A56',
    shortsShadow: '#1F273B',
    shoeBase: '#FFFFFF',
    shoeAccent: '#2E9E76',
    accessory: 'visor_band',
    accessoryColor: '#FFD447',
    appearance: APPEARANCE_BY_ID.aoi,
    attributes: AOI_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.aoi,
    stats: deriveLegacyStats(AOI_ATTR),
    rarity: 'S',
    archetype: 'speed_attacker',
    schoolId: 'midori',
    schoolName: 'CLB Gió Ngọc Midori',
    personality: 'Năng động, phóng khoáng, yêu cảm giác tăng tốc cắt gió trên sân.',
    biography:
      'Chủ công siêu tốc của CLB Gió Ngọc Midori. Khả năng bứt tốc và ra tay nhanh như chớp khiến Aoi luôn là cơn ác mộng với các hàng chắn chậm chạp.',
    voiceProfile: {
      pitchMult: 1.12,
      timbre: 'energetic',
      catchphrase: 'Bắt kịp tốc độ ngọc lục này xem nào!',
    },
    relationships: [
      {
        targetId: 'nana',
        kind: 'partner',
        label: 'Gió & Ánh Dương',
        synergyHint: 'Những đường chuyền mượt của Nana giúp Aoi tăng tốc không điểm dừng.',
      },
      {
        targetId: 'kairi',
        kind: 'rival',
        label: 'Đua Tốc Độ',
        synergyHint: 'Hai chủ công tốc độ luôn thi xem ai chạm bóng nhanh hơn.',
      },
    ],
  },
  {
    id: 'nana',
    name: 'Nana',
    title: 'Ánh Dương Chuyền Hai',
    team: 'left',
    role: 'S',
    jerseyNumber: 8,
    isHuman: false,
    heightCm: 164,
    heightScale: 0.97,
    hairStyle: 'bob',
    hairBase: '#E5A93B',
    hairShadow: '#B57B1C',
    hairHighlight: '#FFE39C',
    skinBase: '#FFE8D8',
    skinShadow: '#F0C6AC',
    eyeColor: '#B87518',
    eyeHighlight: '#FFF9EB',
    jerseyBase: '#FFF9F0',
    jerseyShadow: '#E8DAC8',
    jerseyAccent: '#E5A93B',
    shortsBase: '#2F3A56',
    shortsShadow: '#1F273B',
    shoeBase: '#FFFFFF',
    shoeAccent: '#E5A93B',
    accessory: 'ribbon',
    accessoryColor: '#E85D4A',
    appearance: APPEARANCE_BY_ID.nana,
    attributes: NANA_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.nana,
    stats: deriveLegacyStats(NANA_ATTR),
    rarity: 'S',
    archetype: 'setter_specialist',
    schoolId: 'midori',
    schoolName: 'CLB Gió Ngọc Midori',
    personality: 'Rạng rỡ, ấm áp, luôn khuấy động tinh thần đồng đội bằng nụ cười.',
    biography:
      'Chuyền hai tỏa nắng của CLB Midori. Cảm giác bóng mềm mại và tầm nhìn rộng giúp Nana mở ra vùng Perfect cực thoáng cho mọi tay đập.',
    voiceProfile: {
      pitchMult: 1.14,
      timbre: 'warm',
      catchphrase: 'Bóng đẹp sẵn sàng rồi — bay cao lên nhé!',
    },
    relationships: [
      {
        targetId: 'aoi',
        kind: 'partner',
        label: 'Song Tấu Midori',
        synergyHint: 'Ăn ý hoàn hảo trong các pha phản công chớp nhoáng.',
      },
      {
        targetId: 'kuroe',
        kind: 'childhood_friend',
        label: 'Ánh Sáng & Ngân Hà',
        synergyHint: 'Hiểu ý nhau từ ánh mắt trong những tình huống chắn phản công.',
      },
    ],
  },
  {
    id: 'kuroe',
    name: 'Kuroe',
    title: 'Lá Chắn Ngân Hà',
    team: 'left',
    role: 'MB',
    jerseyNumber: 12,
    isHuman: false,
    heightCm: 181,
    heightScale: 1.11,
    hairStyle: 'high_bun',
    hairBase: '#3A4A73',
    hairShadow: '#222D4A',
    hairHighlight: '#859CD4',
    skinBase: '#FCE5D8',
    skinShadow: '#E9C1AA',
    eyeColor: '#3B5699',
    eyeHighlight: '#F0F5FF',
    jerseyBase: '#FFF9F0',
    jerseyShadow: '#E8DAC8',
    jerseyAccent: '#3A4A73',
    shortsBase: '#2F3A56',
    shortsShadow: '#1F273B',
    shoeBase: '#FFFFFF',
    shoeAccent: '#3A4A73',
    accessory: 'star_clip',
    accessoryColor: '#A8C5FF',
    appearance: APPEARANCE_BY_ID.kuroe,
    attributes: KUROE_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.kuroe,
    stats: deriveLegacyStats(KUROE_ATTR),
    rarity: 'S',
    archetype: 'block_specialist',
    schoolId: 'midori',
    schoolName: 'CLB Gió Ngọc Midori',
    personality: 'Trầm tĩnh, mê thiên văn học, luôn đọc quỹ đạo bóng như đọc chòm sao.',
    biography:
      'Phụ công chủ chốt của CLB Midori. Kuroe kết hợp sức bật cực đại với khả năng phán đoán góc cắt để khóa chặt mọi cú đập chéo.',
    voiceProfile: {
      pitchMult: 0.91,
      timbre: 'calm',
      catchphrase: 'Quỹ đạo đã lộ rõ giữa bầu trời sao.',
    },
    relationships: [
      {
        targetId: 'nana',
        kind: 'childhood_friend',
        label: 'Bạn Thân Thuở Nhỏ',
        synergyHint: 'Luôn bảo vệ phía trước để Nana tự do kiến tạo.',
      },
      {
        targetId: 'valkyrie',
        kind: 'mentor',
        label: 'Ngưỡng Mộ Đỉnh Cao',
        synergyHint: 'Học hỏi kỹ thuật chắn tầm cao từ huyền thoại Hoshizora.',
      },
    ],
  },
];

// === 15 EXPANDED PLAYABLE CHARACTERS (5 SCHOOLS × 3 POSITIONS) ===
const MEI_ATTR: CharacterAttributes = {
  attack: 78,
  defense: 79,
  jump: 77,
  speed: 81,
  technique: 79,
  serve: 76,
  block: 70,
  stamina: 80,
  setting: 78,
};

const HARU_ATTR: CharacterAttributes = {
  attack: 64,
  defense: 88,
  jump: 72,
  speed: 85,
  technique: 85,
  serve: 75,
  block: 68,
  stamina: 85,
  setting: 86,
};

const TOMA_ATTR: CharacterAttributes = {
  attack: 78,
  defense: 74,
  jump: 86,
  speed: 71,
  technique: 72,
  serve: 72,
  block: 88,
  stamina: 79,
  setting: 70,
};

const KAIRI_ATTR: CharacterAttributes = {
  attack: 84,
  defense: 73,
  jump: 84,
  speed: 92,
  technique: 78,
  serve: 80,
  block: 61,
  stamina: 76,
  setting: 74,
};

const SENA_ATTR: CharacterAttributes = {
  attack: 64,
  defense: 82,
  jump: 73,
  speed: 84,
  technique: 90,
  serve: 78,
  block: 68,
  stamina: 87,
  setting: 92,
};

const REIKA_ATTR: CharacterAttributes = {
  attack: 74,
  defense: 89,
  jump: 82,
  speed: 78,
  technique: 76,
  serve: 70,
  block: 83,
  stamina: 76,
  setting: 75,
};

const SHIORI_ATTR: CharacterAttributes = {
  attack: 85,
  defense: 78,
  jump: 83,
  speed: 82,
  technique: 91,
  serve: 81,
  block: 60,
  stamina: 74,
  setting: 82,
};

const TSUBAKI_ATTR: CharacterAttributes = {
  attack: 67,
  defense: 78,
  jump: 76,
  speed: 80,
  technique: 87,
  serve: 92,
  block: 67,
  stamina: 83,
  setting: 89,
};

const FUYUMI_ATTR: CharacterAttributes = {
  attack: 79,
  defense: 76,
  jump: 90,
  speed: 72,
  technique: 74,
  serve: 72,
  block: 93,
  stamina: 78,
  setting: 72,
};

const KAEDE_ATTR: CharacterAttributes = {
  attack: 88,
  defense: 71,
  jump: 86,
  speed: 82,
  technique: 79,
  serve: 95,
  block: 60,
  stamina: 77,
  setting: 74,
};

const HINATA_ATTR: CharacterAttributes = {
  attack: 74,
  defense: 82,
  jump: 78,
  speed: 84,
  technique: 88,
  serve: 80,
  block: 69,
  stamina: 79,
  setting: 89,
};

const RENKA_ATTR: CharacterAttributes = {
  attack: 90,
  defense: 70,
  jump: 90,
  speed: 72,
  technique: 70,
  serve: 76,
  block: 88,
  stamina: 80,
  setting: 68,
};

const AKIRA_ATTR: CharacterAttributes = {
  attack: 95,
  defense: 72,
  jump: 92,
  speed: 84,
  technique: 79,
  serve: 86,
  block: 58,
  stamina: 74,
  setting: 75,
};

const CELESTE_ATTR: CharacterAttributes = {
  attack: 66,
  defense: 85,
  jump: 75,
  speed: 86,
  technique: 95,
  serve: 80,
  block: 65,
  stamina: 88,
  setting: 95,
};

const VALKYRIE_ATTR: CharacterAttributes = {
  attack: 86,
  defense: 79,
  jump: 92,
  speed: 76,
  technique: 76,
  serve: 75,
  block: 93,
  stamina: 63,
  setting: 76,
};

const NISHIKAWA_ATTR: CharacterAttributes = {
  attack: 92,
  defense: 64,
  jump: 94,
  speed: 86,
  technique: 78,
  serve: 74,
  block: 72,
  stamina: 80,
  setting: 55,
};

const NC_NHAN_ATTR: CharacterAttributes = {
  attack: 96,
  defense: 74,
  jump: 96,
  speed: 96,
  technique: 86,
  serve: 84,
  block: 66,
  stamina: 70,
  setting: 78,
};

const CN_NGHIEM_ATTR: CharacterAttributes = {
  attack: 74,
  defense: 88,
  jump: 88,
  speed: 96,
  technique: 96,
  serve: 90,
  block: 64,
  stamina: 72,
  setting: 98,
};

export const EXPANDED_PLAYABLE_CHARACTERS: readonly CharacterData[] = [
  // === 4. AOBA HIGH (C-Tier Balanced Rising Stars) ===
  {
    id: 'mei',
    name: 'Mei',
    title: 'Mầm Xanh Toàn Diện',
    team: 'left',
    role: 'WS',
    jerseyNumber: 3,
    isHuman: false,
    heightCm: 165,
    heightScale: 0.98,
    hairStyle: 'pixie_short',
    hairBase: '#78B856',
    hairShadow: '#4E8235',
    hairHighlight: '#B8ED98',
    skinBase: '#FFE7D6',
    skinShadow: '#EFC2A8',
    eyeColor: '#4B8A32',
    eyeHighlight: '#F4FFF0',
    jerseyBase: '#F4FBF5',
    jerseyShadow: '#D7E8DA',
    jerseyAccent: '#4CC488',
    shortsBase: '#27453A',
    shortsShadow: '#1A3028',
    shoeBase: '#FFFFFF',
    shoeAccent: '#4CC488',
    accessory: 'wristband',
    accessoryColor: '#4CC488',
    appearance: APPEARANCE_BY_ID.mei,
    attributes: MEI_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.mei,
    stats: deriveLegacyStats(MEI_ATTR),
    rarity: 'C',
    archetype: 'all_rounder',
    schoolId: 'aoba',
    schoolName: 'THPT Aoba',
    personality: 'Chăm chỉ, lạc quan, luôn sẵn sàng lăn xả ở mọi vị trí.',
    biography:
      'Đội trưởng năm hai của THPT Aoba. Không có điểm yếu rõ rệt, Mei giữ nhịp công thủ cân bằng và bền bỉ đến tận điểm cuối cùng.',
    voiceProfile: {
      pitchMult: 1.1,
      timbre: 'bright',
      catchphrase: 'Từng điểm một, tụi mình sẽ làm được!',
    },
    relationships: [
      {
        targetId: 'haru',
        kind: 'partner',
        label: 'Bộ Đôi Aoba',
        synergyHint: 'Chơi ăn ý nhờ hàng nghìn giờ tập đỡ bóng cơ bản cùng nhau.',
      },
      {
        targetId: 'hana',
        kind: 'senpai_kouhai',
        label: 'Học Hỏi Chủ Công',
        synergyHint: 'Ngưỡng mộ tinh thần quả cảm của Hana trên sân.',
      },
    ],
  },
  {
    id: 'haru',
    name: 'Haru',
    title: 'Làn Gió Cứu Bóng',
    team: 'left',
    role: 'S',
    jerseyNumber: 5,
    isHuman: false,
    heightCm: 159,
    heightScale: 0.94,
    hairStyle: 'bob',
    hairBase: '#D98C6C',
    hairShadow: '#A65F43',
    hairHighlight: '#FFC2A8',
    skinBase: '#FFEAD9',
    skinShadow: '#F0C7AE',
    eyeColor: '#3C8C9E',
    eyeHighlight: '#F0FCFF',
    jerseyBase: '#F4FBF5',
    jerseyShadow: '#D7E8DA',
    jerseyAccent: '#48B8D0',
    shortsBase: '#27453A',
    shortsShadow: '#1A3028',
    shoeBase: '#FFFFFF',
    shoeAccent: '#48B8D0',
    accessory: 'hairpin',
    accessoryColor: '#48B8D0',
    appearance: APPEARANCE_BY_ID.haru,
    attributes: HARU_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.haru,
    stats: deriveLegacyStats(HARU_ATTR),
    rarity: 'C',
    archetype: 'defensive_specialist',
    schoolId: 'aoba',
    schoolName: 'THPT Aoba',
    personality: 'Hiền hòa, kiên nhẫn, cực kỳ lì lợm trong các pha bóng kéo dài.',
    biography:
      'Chuyền hai kiêm chuyên gia phòng thủ của THPT Aoba. Xuất thân từ vị trí Libero, Haru sở hữu kỹ năng đỡ bước 1 và cứu bóng đáng kinh ngạc.',
    voiceProfile: {
      pitchMult: 1.07,
      timbre: 'warm',
      catchphrase: 'Bóng chưa chạm sàn là vẫn còn cơ hội!',
    },
    relationships: [
      {
        targetId: 'mei',
        kind: 'partner',
        label: 'Hậu Phương Vững Vàng',
        synergyHint: 'Luôn cứu những pha bóng hiểm để Mei phản công.',
      },
      {
        targetId: 'toma',
        kind: 'partner',
        label: 'Phòng Tuyến Aoba',
        synergyHint: 'Phối hợp bọc lót nhịp nhàng ngay sau hàng chắn của Toma.',
      },
    ],
  },
  {
    id: 'toma',
    name: 'Toma',
    title: 'Tán Tùng Kiên Cố',
    team: 'left',
    role: 'MB',
    jerseyNumber: 10,
    isHuman: false,
    heightCm: 177,
    heightScale: 1.07,
    hairStyle: 'wolf_cut',
    hairBase: '#3A5E52',
    hairShadow: '#223B33',
    hairHighlight: '#6EA392',
    skinBase: '#F9DEC9',
    skinShadow: '#E5BC9E',
    eyeColor: '#2F6E59',
    eyeHighlight: '#EEFFF8',
    jerseyBase: '#F4FBF5',
    jerseyShadow: '#D7E8DA',
    jerseyAccent: '#3A8F6B',
    shortsBase: '#27453A',
    shortsShadow: '#1A3028',
    shoeBase: '#FFFFFF',
    shoeAccent: '#3A8F6B',
    accessory: 'headband',
    accessoryColor: '#3A8F6B',
    appearance: APPEARANCE_BY_ID.toma,
    attributes: TOMA_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.toma,
    stats: deriveLegacyStats(TOMA_ATTR),
    rarity: 'C',
    archetype: 'block_specialist',
    schoolId: 'aoba',
    schoolName: 'THPT Aoba',
    personality: 'Chắc chắn, điềm đạm, ít hoa mỹ nhưng luôn đúng vị trí.',
    biography:
      'Phụ công trụ cột của THPT Aoba. Toma rèn luyện khả năng chắn bóng bền bỉ giúp đội nhà trụ vững trước những trường mạnh hơn.',
    voiceProfile: {
      pitchMult: 0.93,
      timbre: 'calm',
      catchphrase: 'Đứng vững — đừng để đối thủ qua lưới dễ dàng.',
    },
    relationships: [
      {
        targetId: 'haru',
        kind: 'partner',
        label: 'Chắn & Cứu Đồng Bộ',
        synergyHint: 'Chặn góc chéo để Haru dễ dàng đọc đường bóng thẳng.',
      },
    ],
  },

  // === 5. KAZE SPORTS ACADEMY (B-Tier High-Tempo Squad) ===
  {
    id: 'kairi',
    name: 'Kairi',
    title: 'Tia Chớp Gió Biển',
    team: 'left',
    role: 'WS',
    jerseyNumber: 14,
    isHuman: false,
    heightCm: 168,
    heightScale: 1.0,
    hairStyle: 'wolf_cut',
    hairBase: '#2796A8',
    hairShadow: '#186370',
    hairHighlight: '#7CE3F2',
    skinBase: '#FFE6D5',
    skinShadow: '#EFC0A6',
    eyeColor: '#177587',
    eyeHighlight: '#E8FCFF',
    jerseyBase: '#EFFAFB',
    jerseyShadow: '#CFE6EB',
    jerseyAccent: '#1FB6AA',
    shortsBase: '#1C3B47',
    shortsShadow: '#122730',
    shoeBase: '#FFFFFF',
    shoeAccent: '#1FB6AA',
    accessory: 'visor_band',
    accessoryColor: '#1FB6AA',
    appearance: APPEARANCE_BY_ID.kairi,
    attributes: KAIRI_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.kairi,
    stats: deriveLegacyStats(KAIRI_ATTR),
    rarity: 'B',
    archetype: 'speed_attacker',
    schoolId: 'kaze',
    schoolName: 'Học Viện Thể Thao Kaze',
    personality: 'Táo bạo, ưa thử thách, thích những pha phản công không cho đối thủ thở.',
    biography:
      'Ngôi sao điền kinh chuyển sang bóng chuyền của Học viện Kaze. Kairi sở hữu bước chạy đà nhanh nhất giải khu vực.',
    voiceProfile: {
      pitchMult: 1.05,
      timbre: 'energetic',
      catchphrase: 'Chớp mắt một cái là bóng đã xuống sân rồi đấy!',
    },
    relationships: [
      {
        targetId: 'sena',
        kind: 'partner',
        label: 'Cơn Lốc Kaze',
        synergyHint: 'Nhịp chuyền thần tốc của Sena tối đa hóa tốc độ bứt phá của Kairi.',
      },
      {
        targetId: 'aoi',
        kind: 'rival',
        label: 'Kẻ So Kè Tốc Độ',
        synergyHint: 'Quyết tâm vượt qua tốc độ biên của Aoi.',
      },
    ],
  },
  {
    id: 'sena',
    name: 'Sena',
    title: 'Nhịp Điệu Cuốn Gió',
    team: 'left',
    role: 'S',
    jerseyNumber: 15,
    isHuman: false,
    heightCm: 160,
    heightScale: 0.95,
    hairStyle: 'double_bun',
    hairBase: '#E07FA8',
    hairShadow: '#A84E74',
    hairHighlight: '#FFBDDD',
    skinBase: '#FFF0E4',
    skinShadow: '#EFC9B3',
    eyeColor: '#B84B7A',
    eyeHighlight: '#FFF2F8',
    jerseyBase: '#EFFAFB',
    jerseyShadow: '#CFE6EB',
    jerseyAccent: '#36C2CF',
    shortsBase: '#1C3B47',
    shortsShadow: '#122730',
    shoeBase: '#FFFFFF',
    shoeAccent: '#E07FA8',
    accessory: 'hair_bow',
    accessoryColor: '#36C2CF',
    appearance: APPEARANCE_BY_ID.sena,
    attributes: SENA_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.sena,
    stats: deriveLegacyStats(SENA_ATTR),
    rarity: 'B',
    archetype: 'setter_specialist',
    schoolId: 'kaze',
    schoolName: 'Học Viện Thể Thao Kaze',
    personality: 'Tinh nghịch, lém lỉnh, thích dùng đường chuyền giả đánh lừa hàng chắn.',
    biography:
      'Chuyền hai tinh quái của Học viện Kaze với kiểu tóc búi đôi nổi bật. Sena biến lối chơi tốc độ của Kaze thành bản nhạc không thể đoán trước.',
    voiceProfile: {
      pitchMult: 1.18,
      timbre: 'bright',
      catchphrase: 'Đoán xem mình chuyền sang cánh nào nào~!',
    },
    relationships: [
      {
        targetId: 'kairi',
        kind: 'partner',
        label: 'Song Tấu Phản Công',
        synergyHint: 'Đánh đòn Quick không kịp trở tay cùng Kairi.',
      },
    ],
  },
  {
    id: 'reika',
    name: 'Reika',
    title: 'Màn Gió Phòng Thủ',
    team: 'left',
    role: 'MB',
    jerseyNumber: 16,
    isHuman: false,
    heightCm: 175,
    heightScale: 1.06,
    hairStyle: 'ponytail',
    hairBase: '#48607A',
    hairShadow: '#2C3D52',
    hairHighlight: '#89A8C7',
    skinBase: '#FADFC9',
    skinShadow: '#E6BC9F',
    eyeColor: '#2E6780',
    eyeHighlight: '#EEF9FF',
    jerseyBase: '#EFFAFB',
    jerseyShadow: '#CFE6EB',
    jerseyAccent: '#2B8FA3',
    shortsBase: '#1C3B47',
    shortsShadow: '#122730',
    shoeBase: '#FFFFFF',
    shoeAccent: '#2B8FA3',
    accessory: 'wristband',
    accessoryColor: '#2B8FA3',
    appearance: APPEARANCE_BY_ID.reika,
    attributes: REIKA_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.reika,
    stats: deriveLegacyStats(REIKA_ATTR),
    rarity: 'B',
    archetype: 'defensive_specialist',
    schoolId: 'kaze',
    schoolName: 'Học Viện Thể Thao Kaze',
    personality: 'Chững chạc, nhạy bén, luôn giữ đội hình Kaze không bị cuốn theo cảm xúc.',
    biography:
      'Phụ công thiên về phòng ngự toàn diện của Học viện Kaze. Reika nổi tiếng với những pha Soft Block nhẹ nhàng chuyển thẳng thành bóng phản công.',
    voiceProfile: {
      pitchMult: 0.94,
      timbre: 'calm',
      catchphrase: 'Chạm nhẹ làm chậm lực — phản công ngay!',
    },
    relationships: [
      {
        targetId: 'kairi',
        kind: 'senpai_kouhai',
        label: 'Đàn Chị Hậu Thuẫn',
        synergyHint: 'Giữ vững hàng sau để Kairi yên tâm lao lên tấn công.',
      },
    ],
  },

  // === 6. SHIRAYUKI GIRLS (Technical & Precision Squad) ===
  {
    id: 'shiori',
    name: 'Shiori',
    title: 'Đường Cắt Pha Lê',
    team: 'left',
    role: 'WS',
    jerseyNumber: 17,
    isHuman: false,
    heightCm: 170,
    heightScale: 1.01,
    hairStyle: 'curly_waves',
    hairBase: '#9DB8E0',
    hairShadow: '#6984AD',
    hairHighlight: '#D9EBFF',
    skinBase: '#FFF2EA',
    skinShadow: '#ECCFC0',
    eyeColor: '#4D72B0',
    eyeHighlight: '#F5FAFF',
    jerseyBase: '#F2F7FC',
    jerseyShadow: '#D4E1F0',
    jerseyAccent: '#6EA8E8',
    shortsBase: '#2A3E5E',
    shortsShadow: '#1B2A42',
    shoeBase: '#FFFFFF',
    shoeAccent: '#6EA8E8',
    accessory: 'hair_bow',
    accessoryColor: '#6EA8E8',
    appearance: APPEARANCE_BY_ID.shiori,
    attributes: SHIORI_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.shiori,
    stats: deriveLegacyStats(SHIORI_ATTR),
    rarity: 'A',
    archetype: 'technical_attacker',
    schoolId: 'shirayuki',
    schoolName: 'Nữ Sinh Shirayuki',
    personality: 'Thanh lịch, điềm đạm, coi mỗi cú đánh bóng như một nét vẽ hoàn mỹ.',
    biography:
      'Chủ công kỹ thuật bậc nhất của trường Nữ sinh Shirayuki. Shiori hạ gục đối thủ không chỉ bằng sức mạnh mà bằng những cú cắt góc và bỏ nhỏ lạnh lùng.',
    voiceProfile: {
      pitchMult: 1.02,
      timbre: 'warm',
      catchphrase: 'Một đường cắt mảnh vào sát vạch biên nhé.',
    },
    relationships: [
      {
        targetId: 'tsubaki',
        kind: 'partner',
        label: 'Song Tuyết Shirayuki',
        synergyHint: 'Kỹ thuật chuẩn xác tuyệt đối từ giao bóng đến dứt điểm.',
      },
      {
        targetId: 'fuyumi',
        kind: 'partner',
        label: 'Đóa Hoa Tuyết Trắng',
        synergyHint: 'Phối hợp phòng thủ và phản công thanh thoát đầy kỷ luật.',
      },
    ],
  },
  {
    id: 'tsubaki',
    name: 'Tsubaki',
    title: 'Hoa Tuyết Giao Bóng',
    team: 'left',
    role: 'S',
    jerseyNumber: 18,
    isHuman: false,
    heightCm: 165,
    heightScale: 0.98,
    hairStyle: 'side_braid',
    hairBase: '#6A5B8C',
    hairShadow: '#443861',
    hairHighlight: '#AD9ED1',
    skinBase: '#FFEEE5',
    skinShadow: '#ECC9B8',
    eyeColor: '#59458C',
    eyeHighlight: '#F7F2FF',
    jerseyBase: '#F2F7FC',
    jerseyShadow: '#D4E1F0',
    jerseyAccent: '#909CE8',
    shortsBase: '#2A3E5E',
    shortsShadow: '#1B2A42',
    shoeBase: '#FFFFFF',
    shoeAccent: '#909CE8',
    accessory: 'choker_band',
    accessoryColor: '#59458C',
    appearance: APPEARANCE_BY_ID.tsubaki,
    attributes: TSUBAKI_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.tsubaki,
    stats: deriveLegacyStats(TSUBAKI_ATTR),
    rarity: 'B',
    archetype: 'serve_specialist',
    schoolId: 'shirayuki',
    schoolName: 'Nữ Sinh Shirayuki',
    personality: 'Tỉ mỉ, kín đáo, sở hữu cú phát bóng lắc Float khiến mọi đối thủ e ngại.',
    biography:
      'Chuyền hai kiêm chuyên gia giao bóng của Shirayuki. Những cú phát bóng Snowdrop Float của Tsubaki đổi hướng bất ngờ ngay trước mặt người đỡ.',
    voiceProfile: {
      pitchMult: 0.98,
      timbre: 'cool',
      catchphrase: 'Gió lạnh đổi chiều rồi — cẩn thận bước một.',
    },
    relationships: [
      {
        targetId: 'shiori',
        kind: 'partner',
        label: 'Hòa Âm Băng Giá',
        synergyHint: 'Ép bước một đối thủ để Shiori chiếm thế thượng phong.',
      },
      {
        targetId: 'kaede',
        kind: 'rival',
        label: 'Băng & Lửa Giao Bóng',
        synergyHint: 'So tài giữa cú Float siêu hiểm và cú Jump Power hủy diệt.',
      },
    ],
  },
  {
    id: 'fuyumi',
    name: 'Fuyumi',
    title: 'Pháo Đài Băng Hà',
    team: 'left',
    role: 'MB',
    jerseyNumber: 19,
    isHuman: false,
    heightCm: 181,
    heightScale: 1.1,
    hairStyle: 'long_straight',
    hairBase: '#C8D8EC',
    hairShadow: '#8FA6C2',
    hairHighlight: '#F2F8FF',
    skinBase: '#FFF1E8',
    skinShadow: '#EBCDC0',
    eyeColor: '#3C6BA8',
    eyeHighlight: '#F5FAFF',
    jerseyBase: '#F2F7FC',
    jerseyShadow: '#D4E1F0',
    jerseyAccent: '#5A8AC4',
    shortsBase: '#2A3E5E',
    shortsShadow: '#1B2A42',
    shoeBase: '#FFFFFF',
    shoeAccent: '#5A8AC4',
    accessory: 'star_clip',
    accessoryColor: '#D4ECFF',
    appearance: APPEARANCE_BY_ID.fuyumi,
    attributes: FUYUMI_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.fuyumi,
    stats: deriveLegacyStats(FUYUMI_ATTR),
    rarity: 'A',
    archetype: 'block_specialist',
    schoolId: 'shirayuki',
    schoolName: 'Nữ Sinh Shirayuki',
    personality: 'Lặng lẽ, vững chãi như núi băng, không bao giờ nao núng trước áp lực.',
    biography:
      'Lá chắn trung tâm của Nữ sinh Shirayuki. Fuyumi hiếm khi bị đánh lừa bởi động tác giả và luôn chọn đúng đỉnh nhảy để khép lưới.',
    voiceProfile: {
      pitchMult: 0.9,
      timbre: 'cool',
      catchphrase: 'Băng giá không bao giờ nứt vỡ.',
    },
    relationships: [
      {
        targetId: 'shiori',
        kind: 'partner',
        label: 'Tuyết Sơn Shirayuki',
        synergyHint: 'Tạo bức tường chắn để Shiori tự do khai thác khoảng trống.',
      },
    ],
  },

  // === 7. AKATSUKI FIRE (Explosive Sunset Powerhouse) ===
  {
    id: 'kaede',
    name: 'Kaede',
    title: 'Hỏa Cầu Hoàng Hôn',
    team: 'left',
    role: 'WS',
    jerseyNumber: 20,
    isHuman: false,
    heightCm: 172,
    heightScale: 1.03,
    hairStyle: 'curly_waves',
    hairBase: '#D64830',
    hairShadow: '#962918',
    hairHighlight: '#FF9478',
    skinBase: '#FCDDC7',
    skinShadow: '#E5B698',
    eyeColor: '#C4381D',
    eyeHighlight: '#FFF2EB',
    jerseyBase: '#FFF5F0',
    jerseyShadow: '#EBD3C7',
    jerseyAccent: '#F26430',
    shortsBase: '#4A1F1D',
    shortsShadow: '#301211',
    shoeBase: '#FFFFFF',
    shoeAccent: '#F26430',
    accessory: 'choker_band',
    accessoryColor: '#D64830',
    appearance: APPEARANCE_BY_ID.kaede,
    attributes: KAEDE_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.kaede,
    stats: deriveLegacyStats(KAEDE_ATTR),
    rarity: 'S',
    archetype: 'serve_specialist',
    schoolId: 'akatsuki',
    schoolName: 'CLB Hỏa Bình Minh Akatsuki',
    personality: 'Rực lửa, hào sảng, yêu những cú phát bóng nhảy tốc độ cực đại.',
    biography:
      'Tay phát bóng hủy diệt số một giải đấu của CLB Akatsuki. Cú Jump Power Serve của Kaede thường xuyên đạt ngưỡng 115+ km/h ngay từ pha mở màn.',
    voiceProfile: {
      pitchMult: 1.03,
      timbre: 'energetic',
      catchphrase: 'Đón lấy ánh hoàng hôn rực cháy này đi!',
    },
    relationships: [
      {
        targetId: 'hinata',
        kind: 'partner',
        label: 'Ngọn Lửa Akatsuki',
        synergyHint: 'Tiếp sức nhiệt huyết cho cả sân đấu cùng Hinata.',
      },
      {
        targetId: 'tsubaki',
        kind: 'rival',
        label: 'Đỉnh Cao Giao Bóng',
        synergyHint: 'Đối cực giữa sức mạnh hỏa cầu và độ hiểm hóc băng giá.',
      },
    ],
  },
  {
    id: 'hinata',
    name: 'Hinata',
    title: 'Nhịp Chuyền Bình Minh',
    team: 'left',
    role: 'S',
    jerseyNumber: 21,
    isHuman: false,
    heightCm: 163,
    heightScale: 0.96,
    hairStyle: 'double_bun',
    hairBase: '#F09D38',
    hairShadow: '#B86E18',
    hairHighlight: '#FFD58A',
    skinBase: '#FFE6D1',
    skinShadow: '#ECC09E',
    eyeColor: '#C96D12',
    eyeHighlight: '#FFF9EB',
    jerseyBase: '#FFF5F0',
    jerseyShadow: '#EBD3C7',
    jerseyAccent: '#F59342',
    shortsBase: '#4A1F1D',
    shortsShadow: '#301211',
    shoeBase: '#FFFFFF',
    shoeAccent: '#F59342',
    accessory: 'ribbon',
    accessoryColor: '#F26430',
    appearance: APPEARANCE_BY_ID.hinata,
    attributes: HINATA_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.hinata,
    stats: deriveLegacyStats(HINATA_ATTR),
    rarity: 'A',
    archetype: 'all_rounder',
    schoolId: 'akatsuki',
    schoolName: 'CLB Hỏa Bình Minh Akatsuki',
    personality: 'Tràn đầy sức sống, đa năng, không ngại tự mình bật nhảy dứt điểm bước hai.',
    biography:
      'Chuyền hai toàn năng của CLB Akatsuki. Hinata vừa chuyền chuẩn xác vừa sẵn sàng tung cú tấn công bất ngờ khi hàng chắn đối thủ sơ hở.',
    voiceProfile: {
      pitchMult: 1.15,
      timbre: 'bright',
      catchphrase: 'Bình minh lên rồi — toàn đội tiến công!',
    },
    relationships: [
      {
        targetId: 'kaede',
        kind: 'partner',
        label: 'Ánh Lửa Tiên Phong',
        synergyHint: 'Chuyền những pha bóng cao cực bốc cho Kaede và Renka.',
      },
      {
        targetId: 'renka',
        kind: 'childhood_friend',
        label: 'Bạn Đồng Hành Akatsuki',
        synergyHint: 'Thấu hiểu nhịp nhảy mạnh mẽ của Renka.',
      },
    ],
  },
  {
    id: 'renka',
    name: 'Renka',
    title: 'Thiết Bích Hỏa Diệm',
    team: 'left',
    role: 'MB',
    jerseyNumber: 22,
    isHuman: false,
    heightCm: 179,
    heightScale: 1.09,
    hairStyle: 'pixie_short',
    hairBase: '#7D2832',
    hairShadow: '#52151D',
    hairHighlight: '#BD5965',
    skinBase: '#F5D3BA',
    skinShadow: '#DFB18F',
    eyeColor: '#A62936',
    eyeHighlight: '#FFF0F0',
    jerseyBase: '#FFF5F0',
    jerseyShadow: '#EBD3C7',
    jerseyAccent: '#D94336',
    shortsBase: '#4A1F1D',
    shortsShadow: '#301211',
    shoeBase: '#FFFFFF',
    shoeAccent: '#D94336',
    accessory: 'wristband',
    accessoryColor: '#D94336',
    appearance: APPEARANCE_BY_ID.renka,
    attributes: RENKA_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.renka,
    stats: deriveLegacyStats(RENKA_ATTR),
    rarity: 'A',
    archetype: 'power_attacker',
    schoolId: 'akatsuki',
    schoolName: 'CLB Hỏa Bình Minh Akatsuki',
    personality: 'Mạnh mẽ, dứt khoát, thích đánh những pha bóng nhanh trung tâm sấm sét.',
    biography:
      'Phụ công thiên về sức mạnh tấn công của Akatsuki. Renka biến khu vực giữa lưới thành bệ phóng cho những cú đánh nhanh uy lực không kém chủ công.',
    voiceProfile: {
      pitchMult: 0.9,
      timbre: 'energetic',
      catchphrase: 'Giữa lưới là lãnh địa của mình!',
    },
    relationships: [
      {
        targetId: 'hinata',
        kind: 'childhood_friend',
        label: 'Búa Tạ & Nhạc Trưởng',
        synergyHint: 'Đòn đánh nhanh trung tâm ăn ý bậc nhất giải đấu.',
      },
    ],
  },

  // === 8. HOSHIZORA NATIONAL (S+ Elite Legends — Strictly Balanced <= 640!) ===
  {
    id: 'akira',
    name: 'Akira',
    title: 'Siêu Tân Tinh Bầu Trời',
    team: 'left',
    role: 'WS',
    jerseyNumber: 1,
    isHuman: false,
    heightCm: 174,
    heightScale: 1.04,
    hairStyle: 'wolf_cut',
    hairBase: '#2F264A',
    hairShadow: '#19132B',
    hairHighlight: '#7D68B8',
    skinBase: '#FFE9DC',
    skinShadow: '#ECC3AE',
    eyeColor: '#E03E6C',
    eyeHighlight: '#FFF2F6',
    jerseyBase: '#212245',
    jerseyShadow: '#141530',
    jerseyAccent: '#FF4F7B',
    shortsBase: '#181A36',
    shortsShadow: '#0E1024',
    shoeBase: '#FFFDF5',
    shoeAccent: '#FF4F7B',
    accessory: 'choker_band',
    accessoryColor: '#FFE885',
    appearance: APPEARANCE_BY_ID.akira,
    attributes: AKIRA_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.akira,
    stats: deriveLegacyStats(AKIRA_ATTR),
    rarity: 'S+',
    archetype: 'power_attacker',
    schoolId: 'hoshizora',
    schoolName: 'Đội Tuyển Hoshizora',
    personality: 'Lạnh lùng đầy khí chất vương giả, nhưng trái tim rực cháy khát khao đỉnh cao.',
    biography:
      'Át chủ bài số 1 của Đội tuyển trẻ Hoshizora. Sở hữu sức bật đạt ngưỡng không tưởng và cú đập Supernova Break làm nín thở toàn bộ khán đài quốc gia.',
    voiceProfile: {
      pitchMult: 0.97,
      timbre: 'cool',
      catchphrase: 'Hãy ngước nhìn đỉnh cao của bầu trời sao.',
    },
    relationships: [
      {
        targetId: 'celeste',
        kind: 'partner',
        label: 'Song Tinh Hoshizora',
        synergyHint: 'Bản giao hưởng chuyền-đập đỉnh cao của bóng chuyền học đường.',
      },
      {
        targetId: 'valkyrie',
        kind: 'partner',
        label: 'Tam Trụ Quốc Gia',
        synergyHint: 'Bộ ba huyền thoại thống trị mọi giải đấu toàn quốc.',
      },
      {
        targetId: 'hana',
        kind: 'mentor',
        label: 'Ngọn Hải Đăng',
        synergyHint: 'Nhìn thấy tiềm năng bùng nổ đặc biệt ở Hana.',
      },
    ],
  },
  {
    id: 'celeste',
    name: 'Celeste',
    title: 'Nữ Hoàng Giao Hưởng Sao',
    team: 'left',
    role: 'S',
    jerseyNumber: 10,
    isHuman: false,
    heightCm: 166,
    heightScale: 0.99,
    hairStyle: 'curly_waves',
    hairBase: '#EEDB98',
    hairShadow: '#B89E54',
    hairHighlight: '#FFF8D6',
    skinBase: '#FFF2EB',
    skinShadow: '#ECD0C1',
    eyeColor: '#6854CC',
    eyeHighlight: '#F7F5FF',
    jerseyBase: '#212245',
    jerseyShadow: '#141530',
    jerseyAccent: '#7F6BFF',
    shortsBase: '#181A36',
    shortsShadow: '#0E1024',
    shoeBase: '#FFFDF5',
    shoeAccent: '#FFEFA8',
    accessory: 'star_clip',
    accessoryColor: '#FFEFA8',
    appearance: APPEARANCE_BY_ID.celeste,
    attributes: CELESTE_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.celeste,
    stats: deriveLegacyStats(CELESTE_ATTR),
    rarity: 'S+',
    archetype: 'setter_specialist',
    schoolId: 'hoshizora',
    schoolName: 'Đội Tuyển Hoshizora',
    personality: 'Tao nhã, sắc bén, luôn mỉm cười trước những thế trận căng thẳng nhất.',
    biography:
      'Nhạc trưởng thiên tài của Đội tuyển Hoshizora. Từng đường chuyền của Celeste chính xác đến từng centimet, khơi dậy sức mạnh tiềm ẩn của mọi đồng đội.',
    voiceProfile: {
      pitchMult: 1.06,
      timbre: 'warm',
      catchphrase: 'Bản giao hưởng ánh sao — bắt đầu chương cao trào!',
    },
    relationships: [
      {
        targetId: 'akira',
        kind: 'partner',
        label: 'Cặp Đôi Huyền Thoại',
        synergyHint: 'Biến mỗi cú nhảy của Akira thành khoảnh khắc không thể cản phá.',
      },
      {
        targetId: 'mio',
        kind: 'mentor',
        label: 'Hình Mẫu Chuyền Hai',
        synergyHint: 'Truyền cảm hứng về nhãn quan chiến thuật cho Mio.',
      },
    ],
  },
  {
    id: 'valkyrie',
    name: 'Valkyrie',
    title: 'Chiến Thần Bắc Đẩu',
    team: 'left',
    role: 'MB',
    jerseyNumber: 99,
    isHuman: false,
    heightCm: 183,
    heightScale: 1.12,
    hairStyle: 'double_bun',
    hairBase: '#3A468C',
    hairShadow: '#202859',
    hairHighlight: '#8596E0',
    skinBase: '#FCE7DC',
    skinShadow: '#E8C1AE',
    eyeColor: '#D9A626',
    eyeHighlight: '#FFFBEB',
    jerseyBase: '#212245',
    jerseyShadow: '#141530',
    jerseyAccent: '#4E5CE6',
    shortsBase: '#181A36',
    shortsShadow: '#0E1024',
    shoeBase: '#FFFDF5',
    shoeAccent: '#FFE27A',
    accessory: 'hair_bow',
    accessoryColor: '#FFE27A',
    appearance: APPEARANCE_BY_ID.valkyrie,
    attributes: VALKYRIE_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.valkyrie,
    stats: deriveLegacyStats(VALKYRIE_ATTR),
    rarity: 'S+',
    archetype: 'all_rounder',
    schoolId: 'hoshizora',
    schoolName: 'Đội Tuyển Hoshizora',
    personality: 'Oai phong, bản lĩnh, vừa là lá chắn thép vừa là mũi tấn công đáng gờm.',
    biography:
      'Phụ công toàn năng cao 1m83 của Đội tuyển Hoshizora. Valkyrie thống trị cả bầu trời trên lưới lẫn các pha dứt điểm trung tâm nhờ sức bật phi thường.',
    voiceProfile: {
      pitchMult: 0.91,
      timbre: 'cool',
      catchphrase: 'Dưới ánh sao Bắc Đẩu, không kẻ nào xuyên qua được ta!',
    },
    relationships: [
      {
        targetId: 'akira',
        kind: 'partner',
        label: 'Cánh Chim Hoshizora',
        synergyHint: 'Tạo nên cặp tấn công-chắn bóng mạnh nhất toàn quốc.',
      },
      {
        targetId: 'kuroe',
        kind: 'mentor',
        label: 'Người Dẫn Đường',
        synergyHint: 'Đánh giá cao tư duy chắn bóng thiên văn của Kuroe.',
      },
    ],
  },
  // === S+ THUNDER ACE (Dedicated S+ Banner) ===
  {
    id: NISHIKAWA_CONFIG.id,
    name: 'Nishikawa',
    title: 'Lôi Đình Không Trung',
    team: 'left',
    role: 'WS',
    jerseyNumber: NISHIKAWA_CONFIG.jerseyNumber,
    isHuman: false,
    heightCm: NISHIKAWA_CONFIG.heightCm,
    heightScale: NISHIKAWA_CONFIG.heightScale,
    hairStyle: 'pixie_short',
    hairBase: NISHIKAWA_CONFIG.visuals.hairBase,
    hairShadow: NISHIKAWA_CONFIG.visuals.hairShade,
    hairHighlight: NISHIKAWA_CONFIG.visuals.hairLight,
    skinBase: '#F6D9BE',
    skinShadow: '#DCA982',
    eyeColor: '#D88D22',
    eyeHighlight: '#FFFCE6',
    jerseyBase: NISHIKAWA_CONFIG.visuals.jerseyBase,
    jerseyShadow: NISHIKAWA_CONFIG.visuals.jerseyShadow,
    jerseyAccent: NISHIKAWA_CONFIG.visuals.jerseyAccent,
    shortsBase: NISHIKAWA_CONFIG.visuals.shortsBase,
    shortsShadow: NISHIKAWA_CONFIG.visuals.shortsShadow,
    shoeBase: NISHIKAWA_CONFIG.visuals.shoeBase,
    shoeAccent: NISHIKAWA_CONFIG.visuals.shoeAccent,
    accessory: 'wristband',
    accessoryColor: NISHIKAWA_CONFIG.visuals.wristbandColor,
    appearance: APPEARANCE_BY_ID.nishikawa,
    attributes: NISHIKAWA_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.nishikawa,
    stats: deriveLegacyStats(NISHIKAWA_ATTR),
    rarity: 'S+',
    archetype: 'power_attacker',
    schoolId: 'raiden',
    schoolName: 'CLB Sấm Chớp Raiden',
    personality: 'Tự tin, sắc lạnh, luôn kiểm soát nhịp lấy đà trước khi bùng nổ trên không.',
    biography:
      'Nam chủ công cao 1m88 nổi danh với bước chạy đà nạp lực Energize và những cú đập Sấm Sét từ độ cao trên 4 mét có thể xuyên qua hàng chắn dày nhất.',
    voiceProfile: {
      pitchMult: 0.78,
      timbre: 'cool',
      catchphrase: 'Ngước lên đi — sấm sét sắp giáng xuống rồi.',
    },
    relationships: [
      {
        targetId: 'akira',
        kind: 'rival',
        label: 'Đỉnh Cao Toàn Quốc',
        synergyHint: 'So kè uy lực trên không trung ở độ cao hơn 4 mét.',
      },
    ],
    spikeStyle: 'energize',
  },
  // === SS MULTIVERSE PARADOX DUO (#36 × #67) ===
  {
    id: 'nc_nhan',
    name: 'NC_Nhan',
    title: 'Cuồng Phong Hồng Liên #36',
    team: 'left',
    role: 'WS',
    jerseyNumber: 36,
    isHuman: false,
    heightCm: 170,
    heightScale: 1.02,
    hairStyle: 'pixie_short',
    hairBase: '#1F1B24',
    hairShadow: '#120F17',
    hairHighlight: '#4A3F55',
    skinBase: '#F5D6BE',
    skinShadow: '#DCA988',
    eyeColor: '#C91D38',
    eyeHighlight: '#FFF0F3',
    jerseyBase: '#18181F',
    jerseyShadow: '#0F0F14',
    jerseyAccent: '#E11D48',
    shortsBase: '#16161D',
    shortsShadow: '#0D0D12',
    shoeBase: '#1B1B22',
    shoeAccent: '#E11D48',
    accessory: 'wristband',
    accessoryColor: '#E11D48',
    appearance: APPEARANCE_BY_ID.nc_nhan,
    attributes: NC_NHAN_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.nc_nhan,
    stats: deriveLegacyStats(NC_NHAN_ATTR),
    rarity: 'SS',
    archetype: 'speed_attacker',
    schoolId: 'thuduc',
    schoolName: 'THPT Thủ Đức',
    personality: 'Trầm mặc sau lớp khẩu trang trắng, biến tốc độ thành áp lực nghiền nát trên không.',
    biography:
      'Chủ công đa vũ trụ cao 170 cm mang áo số 36. Dù không sở hữu thể hình khổng lồ, bước lao đà Phantom Gust chuyển hóa trực tiếp tốc độ thành tầm bật trên 4m và cú đập Crimson Execution xuyên thủng mọi hàng chắn.',
    voiceProfile: {
      pitchMult: 0.82,
      timbre: 'cool',
      catchphrase: 'Một bước gió lướt qua — khiên chắn của các người đã vỡ.',
    },
    relationships: [
      {
        targetId: 'cn_nghiem',
        kind: 'partner',
        label: 'Nghịch Lý Gương Soi (#36 × #67)',
        synergyHint: 'Phản chiếu hoàn hảo giữa cuồng phong dứt điểm và ảo ảnh điều phối đa vũ trụ.',
      },
      {
        targetId: 'nishikawa',
        kind: 'rival',
        label: 'Lãnh Địa Trên 4 Mét',
        synergyHint: 'Chứng minh chiều cao 170 cm vẫn có thể thống trị tầng không của bậc S+.',
      },
    ],
  },
  {
    id: 'cn_nghiem',
    name: 'CN_Nghiem',
    title: 'Ảo Ảnh Mèo Đêm #67',
    team: 'left',
    role: 'S',
    jerseyNumber: 67,
    isHuman: false,
    heightCm: 170,
    heightScale: 1.01,
    hairStyle: 'wolf_cut',
    hairBase: '#1E1A24',
    hairShadow: '#110E17',
    hairHighlight: '#FF7EB6',
    skinBase: '#FCE6DC',
    skinShadow: '#E8C2B2',
    eyeColor: '#E04D8B',
    eyeHighlight: '#FFF2F8',
    jerseyBase: '#1A1A22',
    jerseyShadow: '#101016',
    jerseyAccent: '#FF7EB6',
    shortsBase: '#17171E',
    shortsShadow: '#0E0E14',
    shoeBase: '#1C1C24',
    shoeAccent: '#FF7EB6',
    accessory: 'hairpin',
    accessoryColor: '#FF7EB6',
    appearance: APPEARANCE_BY_ID.cn_nghiem,
    attributes: CN_NGHIEM_ATTR,
    skill: CHARACTER_SKILLS_BY_ID.cn_nghiem,
    stats: deriveLegacyStats(CN_NGHIEM_ATTR),
    rarity: 'SS',
    archetype: 'setter_specialist',
    schoolId: 'thuduc',
    schoolName: 'THPT Thủ Đức',
    personality: 'Tinh quái, khó lường, điều khiển nhịp trận đấu bằng đôi tai mèo và những đường chuyền ảo ảnh.',
    biography:
      'Phiên bản femboy đa vũ trụ của Nhan, cao 170 cm mang số áo 67. CN_Nghiem xoay chuyển giữa hai nhịp chuyền Mirage và Phantom, tạo vòng Sweet Spot hồng-trắng nâng tầm đập cho đồng đội hoặc bất ngờ bỏ nhỏ Kitten Dump.',
    voiceProfile: {
      pitchMult: 1.08,
      timbre: 'bright',
      catchphrase: 'Nhìn đi đâu thế? Quả bóng đã nằm sau lưng hàng chắn rồi~',
    },
    relationships: [
      {
        targetId: 'nc_nhan',
        kind: 'partner',
        label: 'Nghịch Lý Gương Soi (#36 × #67)',
        synergyHint: 'Đường chuyền của CN_Nghiem nâng thêm +6% tầm bật cho NC_Nhan.',
      },
      {
        targetId: 'celeste',
        kind: 'rival',
        label: 'Ma Thuật Chuyền Hai',
        synergyHint: 'Cuộc đối đầu giữa nhạc trưởng ánh sao và kẻ điều khiển nhịp điệu đa vũ trụ.',
      },
    ],
  },
];

export const CHARACTER_UNLOCK_COSTS: Record<string, number> = {
  hana: 0,
  mio: 0,
  rin: 0,
  // S-tier Kurogane Academy (playable allies at 280 Xu each)
  sora: 280,
  yuki: 280,
  kaya: 280,
  // S-tier Midori Wind
  aoi: 160,
  nana: 220,
  kuroe: 280,
  // C-tier Aoba High
  mei: 100,
  haru: 100,
  toma: 100,
  // B-tier Kaze & Shirayuki
  kairi: 180,
  sena: 180,
  reika: 180,
  tsubaki: 200,
  // A-tier Shirayuki & Akatsuki
  shiori: 260,
  fuyumi: 260,
  hinata: 260,
  renka: 260,
  // S-tier Akatsuki
  kaede: 340,
  // S+-tier Hoshizora National
  akira: 480,
  celeste: 480,
  valkyrie: 480,
  // S+-tier Raiden Thunder Ace
  nishikawa: 480,
  // SS-tier Multiverse Paradox Duo
  nc_nhan: 640,
  cn_nghiem: 640,
};

export const LEFT_TEAM_CHARACTERS = CHARACTERS.filter((c) => c.team === 'left');
export const RIGHT_TEAM_CHARACTERS = CHARACTERS.filter((c) => c.team === 'right');

// All playable characters (3 Hinatazaka + 3 Kurogane + 3 Midori + expanded school & multiverse stars)
export const ALL_PLAYABLE_CHARACTERS: readonly CharacterData[] = [
  ...CHARACTERS,
  ...UNLOCKABLE_CHARACTERS,
  ...EXPANDED_PLAYABLE_CHARACTERS,
];

// Preserved original 9 characters for backward compatibility with existing tests & F3 skill debug
export const ALL_NINE_CHARACTERS: readonly CharacterData[] = [
  ...CHARACTERS,
  ...UNLOCKABLE_CHARACTERS,
];

// Complete catalog of all named characters
export const ALL_CHARACTERS: readonly CharacterData[] = [
  ...CHARACTERS,
  ...UNLOCKABLE_CHARACTERS,
  ...EXPANDED_PLAYABLE_CHARACTERS,
];
registerAuthoritativeCharacterRanks(
  Object.fromEntries(ALL_CHARACTERS.map((c) => [c.id, c.rarity ?? 'A']))
);

export interface CharacterAppearancePatch {
  palette?: Partial<CharacterAppearance['palette']>;
  hair?: Partial<CharacterAppearance['hair']>;
  eyes?: Partial<CharacterAppearance['eyes']>;
  outfit?: Partial<CharacterAppearance['outfit']>;
  number?: number;
}

const VALID_HAIR_STYLES = new Set<HairStyle>([
  'bob',
  'ponytail',
  'long_straight',
  'twintails',
  'side_braid',
  'high_bun',
  'curly_waves',
  'double_bun',
  'pixie_short',
  'wolf_cut',
]);
const VALID_HAIR_LENGTHS = new Set<HairLength>(['short', 'medium', 'long', 'extra_long']);
const VALID_BANGS_STYLES = new Set<BangsStyle>([
  'feathered',
  'split_part',
  'blunt_hime',
  'swept_side',
  'spiky_sport',
  'curtain',
]);
const VALID_EYE_SHAPES = new Set<EyeShape>([
  'bright_round',
  'gentle_droop',
  'sharp_cat',
  'cool_almond',
  'sparkle_wide',
]);
const VALID_LASH_STYLES = new Set<LashStyle>(['soft', 'winged', 'bold', 'long_sweep']);
const VALID_EYEBROW_STYLES = new Set<EyebrowStyle>([
  'arched',
  'soft_straight',
  'sharp_angled',
  'thick_sport',
]);
const VALID_TOP_CUTS = new Set<OutfitTopCut>([
  'v_neck',
  'crew_stripe',
  'collared_polo',
  'raglan_cut',
  'zip_track',
  'asym_slash',
]);
const VALID_SLEEVE_CUTS = new Set<OutfitSleeveCut>([
  'short_cap',
  'raglan_mid',
  'sleeveless',
  'long_cuff',
]);
const VALID_BOTTOM_CUTS = new Set<OutfitBottomCut>([
  'spandex_short',
  'pleated_skort',
  'track_short',
  'compression_mid',
]);
const VALID_SOCK_CUTS = new Set<OutfitSockCut>(['ankle', 'crew', 'knee_high', 'striped_high']);
const VALID_SHOE_CUTS = new Set<OutfitShoeCut>(['low_court', 'high_ankle', 'speed_runner']);
const VALID_KNEEPADS = new Set<OutfitKneePadCut>(['compact', 'padded_pro', 'sleeve_guard', 'none']);
const VALID_ACCESSORIES = new Set<AccessoryType>([
  'headband',
  'glasses',
  'hairpin',
  'ribbon',
  'star_clip',
  'visor_band',
  'wristband',
  'hair_bow',
  'choker_band',
]);

function darkenHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function defaultPonytailForStyle(
  style: HairStyle,
  prev?: CharacterAppearance['hair']['ponytail']
): CharacterAppearance['hair']['ponytail'] {
  if (style === 'ponytail') {
    if (prev && (prev.side === 'high' || prev.side === 'side' || prev.side === 'back')) {
      return prev;
    }
    return { side: 'high', volume: 1.1, curl: 0.25 };
  }
  if (style === 'twintails' || style === 'double_bun') {
    return { side: 'twin', volume: prev?.volume ?? 1.2, curl: prev?.curl ?? 0.4 };
  }
  if (style === 'side_braid') {
    return { side: 'side', volume: prev?.volume ?? 0.95 };
  }
  if (style === 'high_bun') {
    return { side: 'bun', volume: prev?.volume ?? 1.15 };
  }
  return undefined;
}

/**
 * Applies full modular appearance & palette overrides from the F4 Character Preview editor
 * cleanly onto both CharacterAppearance and legacy CharacterData fields without altering stats/gameplay.
 */
export function createAppearanceTunedCharacter(
  base: CharacterData,
  patch: CharacterAppearancePatch
): CharacterData {
  const currentApp = resolveCharacterAppearance(base);
  const nextPalette = {
    skin: patch.palette?.skin ?? currentApp.palette.skin,
    hairBase: patch.palette?.hairBase ?? currentApp.palette.hairBase,
    hairShade: patch.palette?.hairShade ?? currentApp.palette.hairShade,
    hairLight: patch.palette?.hairLight ?? currentApp.palette.hairLight,
    eye: patch.palette?.eye ?? currentApp.palette.eye,
    accent: patch.palette?.accent ?? currentApp.palette.accent,
  };

  const nextHairStyle = patch.hair?.style ?? currentApp.hair.style;
  const nextPonytail =
    patch.hair && 'ponytail' in patch.hair
      ? patch.hair.ponytail
      : patch.hair?.style && patch.hair.style !== currentApp.hair.style
        ? defaultPonytailForStyle(nextHairStyle, currentApp.hair.ponytail)
        : currentApp.hair.ponytail;

  const nextHair: CharacterAppearance['hair'] = {
    style: nextHairStyle,
    length: patch.hair?.length ?? currentApp.hair.length,
    ponytail: nextPonytail,
    bangs: patch.hair?.bangs ?? currentApp.hair.bangs,
  };

  const nextEyes: CharacterAppearance['eyes'] = {
    shape: patch.eyes?.shape ?? currentApp.eyes.shape,
    lashes: patch.eyes?.lashes ?? currentApp.eyes.lashes,
    eyebrows: patch.eyes?.eyebrows ?? currentApp.eyes.eyebrows,
  };

  const nextAccessories =
    patch.outfit?.accessories !== undefined
      ? [...patch.outfit.accessories]
      : [...currentApp.outfit.accessories];

  const nextOutfit: CharacterAppearance['outfit'] = {
    top: patch.outfit?.top ?? currentApp.outfit.top,
    sleeves: patch.outfit?.sleeves ?? currentApp.outfit.sleeves,
    bottom: patch.outfit?.bottom ?? currentApp.outfit.bottom,
    socks: patch.outfit?.socks ?? currentApp.outfit.socks,
    shoes: patch.outfit?.shoes ?? currentApp.outfit.shoes,
    kneePads: patch.outfit?.kneePads ?? currentApp.outfit.kneePads,
    accessories: nextAccessories,
  };

  const nextNumber =
    typeof patch.number === 'number' && Number.isFinite(patch.number)
      ? Math.max(0, Math.min(99, Math.round(patch.number)))
      : currentApp.number;

  return {
    ...base,
    hairStyle: nextHair.style,
    jerseyNumber: nextNumber,
    skinBase: nextPalette.skin,
    skinShadow: darkenHex(nextPalette.skin, 0.89),
    hairBase: nextPalette.hairBase,
    hairShadow: nextPalette.hairShade,
    hairHighlight: nextPalette.hairLight,
    eyeColor: nextPalette.eye,
    jerseyAccent: nextPalette.accent,
    shoeAccent: nextPalette.accent,
    accessory: nextAccessories[0] ?? base.accessory,
    appearance: {
      id: currentApp.id,
      bodyType: currentApp.bodyType,
      faceMask: currentApp.faceMask,
      catEars: currentApp.catEars,
      palette: nextPalette,
      hair: nextHair,
      eyes: nextEyes,
      outfit: nextOutfit,
      number: nextNumber,
    },
  };
}

/**
 * Applies a live palette update from the F4 Character Preview palette editor
 * cleanly onto both CharacterAppearance and CharacterData fields.
 */
export function createPaletteTunedCharacter(
  base: CharacterData,
  palettePatch: Partial<CharacterAppearance['palette']>
): CharacterData {
  return createAppearanceTunedCharacter(base, { palette: palettePatch });
}

function isHex6Color(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val.trim());
}

/**
 * Parses and validates an exported CharacterAppearance JSON string for F4 Import JSON.
 * Rejects malformed syntax, invalid hex colors, or unknown modular part enums.
 */
export function parseCharacterAppearanceJson(rawJson: string):
  | { ok: true; patch: CharacterAppearancePatch; targetId?: string }
  | { ok: false; error: string } {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return { ok: false, error: 'Vui lòng dán nội dung JSON trước khi áp dụng.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'JSON không hợp lệ (lỗi cú pháp).' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'JSON phải là một đối tượng cấu hình ngoại hình.' };
  }

  const obj = parsed as Record<string, unknown>;
  const patch: CharacterAppearancePatch = {};
  let hasAnyField = false;

  if (obj.palette !== undefined) {
    if (!obj.palette || typeof obj.palette !== 'object' || Array.isArray(obj.palette)) {
      return { ok: false, error: 'Trường palette không đúng định dạng.' };
    }
    const palObj = obj.palette as Record<string, unknown>;
    const palPatch: Partial<CharacterAppearance['palette']> = {};
    const palKeys: Array<keyof CharacterAppearance['palette']> = [
      'skin',
      'hairBase',
      'hairShade',
      'hairLight',
      'eye',
      'accent',
    ];
    for (const k of palKeys) {
      if (palObj[k] !== undefined) {
        if (!isHex6Color(palObj[k])) {
          return { ok: false, error: `Màu palette.${k} phải đúng dạng #RRGGBB.` };
        }
        palPatch[k] = (palObj[k] as string).trim().toUpperCase();
        hasAnyField = true;
      }
    }
    patch.palette = palPatch;
  }

  if (obj.hair !== undefined) {
    if (!obj.hair || typeof obj.hair !== 'object' || Array.isArray(obj.hair)) {
      return { ok: false, error: 'Trường hair không đúng định dạng.' };
    }
    const hairObj = obj.hair as Record<string, unknown>;
    const hairPatch: Partial<CharacterAppearance['hair']> = {};
    if (hairObj.style !== undefined) {
      if (!VALID_HAIR_STYLES.has(hairObj.style as HairStyle)) {
        return { ok: false, error: `Kiểu tóc không hợp lệ: ${String(hairObj.style)}.` };
      }
      hairPatch.style = hairObj.style as HairStyle;
      hasAnyField = true;
    }
    if (hairObj.length !== undefined) {
      if (!VALID_HAIR_LENGTHS.has(hairObj.length as HairLength)) {
        return { ok: false, error: `Độ dài tóc không hợp lệ: ${String(hairObj.length)}.` };
      }
      hairPatch.length = hairObj.length as HairLength;
      hasAnyField = true;
    }
    if (hairObj.bangs !== undefined) {
      if (!VALID_BANGS_STYLES.has(hairObj.bangs as BangsStyle)) {
        return { ok: false, error: `Kiểu mái không hợp lệ: ${String(hairObj.bangs)}.` };
      }
      hairPatch.bangs = hairObj.bangs as BangsStyle;
      hasAnyField = true;
    }
    if (hairObj.ponytail !== undefined && hairObj.ponytail !== null) {
      if (typeof hairObj.ponytail !== 'object' || Array.isArray(hairObj.ponytail)) {
        return { ok: false, error: 'Trường hair.ponytail không hợp lệ.' };
      }
      const pt = hairObj.ponytail as Record<string, unknown>;
      const validSides = new Set(['none', 'back', 'high', 'twin', 'side', 'bun']);
      if (!validSides.has(String(pt.side))) {
        return { ok: false, error: `hair.ponytail.side không hợp lệ.` };
      }
      const vol =
        typeof pt.volume === 'number' && Number.isFinite(pt.volume)
          ? Math.max(0.7, Math.min(1.4, pt.volume))
          : 1.05;
      const curl =
        typeof pt.curl === 'number' && Number.isFinite(pt.curl)
          ? Math.max(0, Math.min(1, pt.curl))
          : undefined;
      hairPatch.ponytail = {
        side: pt.side as NonNullable<CharacterAppearance['hair']['ponytail']>['side'],
        volume: vol,
        ...(curl !== undefined ? { curl } : {}),
      };
      hasAnyField = true;
    }
    patch.hair = hairPatch;
  }

  if (obj.eyes !== undefined) {
    if (!obj.eyes || typeof obj.eyes !== 'object' || Array.isArray(obj.eyes)) {
      return { ok: false, error: 'Trường eyes không đúng định dạng.' };
    }
    const eyesObj = obj.eyes as Record<string, unknown>;
    const eyesPatch: Partial<CharacterAppearance['eyes']> = {};
    if (eyesObj.shape !== undefined) {
      if (!VALID_EYE_SHAPES.has(eyesObj.shape as EyeShape)) {
        return { ok: false, error: `Dáng mắt không hợp lệ: ${String(eyesObj.shape)}.` };
      }
      eyesPatch.shape = eyesObj.shape as EyeShape;
      hasAnyField = true;
    }
    if (eyesObj.lashes !== undefined) {
      if (!VALID_LASH_STYLES.has(eyesObj.lashes as LashStyle)) {
        return { ok: false, error: `Kiểu mi mắt không hợp lệ: ${String(eyesObj.lashes)}.` };
      }
      eyesPatch.lashes = eyesObj.lashes as LashStyle;
      hasAnyField = true;
    }
    if (eyesObj.eyebrows !== undefined) {
      if (!VALID_EYEBROW_STYLES.has(eyesObj.eyebrows as EyebrowStyle)) {
        return { ok: false, error: `Kiểu chân mày không hợp lệ: ${String(eyesObj.eyebrows)}.` };
      }
      eyesPatch.eyebrows = eyesObj.eyebrows as EyebrowStyle;
      hasAnyField = true;
    }
    patch.eyes = eyesPatch;
  }

  if (obj.outfit !== undefined) {
    if (!obj.outfit || typeof obj.outfit !== 'object' || Array.isArray(obj.outfit)) {
      return { ok: false, error: 'Trường outfit không đúng định dạng.' };
    }
    const outObj = obj.outfit as Record<string, unknown>;
    const outPatch: Partial<CharacterAppearance['outfit']> = {};
    if (outObj.top !== undefined) {
      if (!VALID_TOP_CUTS.has(outObj.top as OutfitTopCut)) {
        return { ok: false, error: `Kiểu áo không hợp lệ: ${String(outObj.top)}.` };
      }
      outPatch.top = outObj.top as OutfitTopCut;
      hasAnyField = true;
    }
    if (outObj.sleeves !== undefined) {
      if (!VALID_SLEEVE_CUTS.has(outObj.sleeves as OutfitSleeveCut)) {
        return { ok: false, error: `Kiểu tay áo không hợp lệ: ${String(outObj.sleeves)}.` };
      }
      outPatch.sleeves = outObj.sleeves as OutfitSleeveCut;
      hasAnyField = true;
    }
    if (outObj.bottom !== undefined) {
      if (!VALID_BOTTOM_CUTS.has(outObj.bottom as OutfitBottomCut)) {
        return { ok: false, error: `Kiểu quần/váy không hợp lệ: ${String(outObj.bottom)}.` };
      }
      outPatch.bottom = outObj.bottom as OutfitBottomCut;
      hasAnyField = true;
    }
    if (outObj.socks !== undefined) {
      if (!VALID_SOCK_CUTS.has(outObj.socks as OutfitSockCut)) {
        return { ok: false, error: `Kiểu tất không hợp lệ: ${String(outObj.socks)}.` };
      }
      outPatch.socks = outObj.socks as OutfitSockCut;
      hasAnyField = true;
    }
    if (outObj.shoes !== undefined) {
      if (!VALID_SHOE_CUTS.has(outObj.shoes as OutfitShoeCut)) {
        return { ok: false, error: `Kiểu giày không hợp lệ: ${String(outObj.shoes)}.` };
      }
      outPatch.shoes = outObj.shoes as OutfitShoeCut;
      hasAnyField = true;
    }
    if (outObj.kneePads !== undefined) {
      if (!VALID_KNEEPADS.has(outObj.kneePads as OutfitKneePadCut)) {
        return { ok: false, error: `Kiểu băng gối không hợp lệ: ${String(outObj.kneePads)}.` };
      }
      outPatch.kneePads = outObj.kneePads as OutfitKneePadCut;
      hasAnyField = true;
    }
    if (outObj.accessories !== undefined) {
      if (!Array.isArray(outObj.accessories)) {
        return { ok: false, error: 'outfit.accessories phải là một mảng.' };
      }
      const accList: AccessoryType[] = [];
      for (const acc of outObj.accessories) {
        if (!VALID_ACCESSORIES.has(acc as AccessoryType)) {
          return { ok: false, error: `Phụ kiện không hợp lệ: ${String(acc)}.` };
        }
        if (!accList.includes(acc as AccessoryType)) {
          accList.push(acc as AccessoryType);
        }
      }
      outPatch.accessories = accList;
      hasAnyField = true;
    }
    patch.outfit = outPatch;
  }

  if (obj.number !== undefined) {
    if (
      typeof obj.number !== 'number' ||
      !Number.isFinite(obj.number) ||
      obj.number < 0 ||
      obj.number > 99
    ) {
      return { ok: false, error: 'Số áo (number) phải là số từ 0 đến 99.' };
    }
    patch.number = Math.round(obj.number);
    hasAnyField = true;
  }

  if (!hasAnyField) {
    return { ok: false, error: 'JSON không chứa dữ liệu ngoại hình hợp lệ nào.' };
  }

  const targetId = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : undefined;
  return { ok: true, patch, targetId };
}

export function getCharacterById(id: string): CharacterData {
  return (
    ALL_CHARACTERS.find((c) => c.id === id) ??
    ALL_PLAYABLE_CHARACTERS.find((c) => c.id === id) ??
    CHARACTERS[0]
  );
}

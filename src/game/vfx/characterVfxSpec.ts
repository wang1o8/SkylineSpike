// Canonical 27-Character VFX Specification (Single Source of Truth)
// Mirrors `character-vfx-spec.json` + Boards 01-03 (Aura Ranks, Speed Ribbons,
// 8 Signature Trails, 5 Elements, and 10 Crisp Particle Silhouettes).
// All balance thresholds are read from CONFIG.vfx.speedRibbons (zero hard-coded magic numbers).

import { CONFIG } from '../config.ts';
import type { CharacterRank } from './vfxMaterials.ts';

export type VfxCoreElement = 'lightning' | 'fire' | 'wind' | 'ice' | 'star';
export type VfxElementType = VfxCoreElement | 'iron';

export type VfxParticleType =
  | 'spark'
  | 'ice_shard'
  | 'leaf'
  | 'feather'
  | 'star'
  | 'petal'
  | 'note'
  | 'bolt'
  | 'diamond'
  | 'prism';

export type SpeedRibbonTier = 'low' | 'med' | 'fast' | 'peak';
export type CharacterTrajectoryBias = 'curved_pass' | 'straight_spike';

export type SignatureTrailOwnerId =
  | 'nishikawa'
  | 'akira'
  | 'celeste'
  | 'valkyrie'
  | 'nc_nhan'
  | 'cn_nghiem'
  | 'sora'
  | 'hana';

export interface RankAuraSpec {
  readonly rank: CharacterRank;
  readonly code: string;
  readonly title: string;
  readonly shortLabel: string;
  readonly motes: number;
  readonly monochromeOnly: boolean;
  readonly twoToneHardBand: boolean;
  readonly hasShoulderCrest: boolean;
  readonly shoulderEchoCount: number;
  readonly showcasePalette: readonly [string, string, string];
  readonly deepColor: string;
  readonly swatchColors: readonly string[];
  readonly summaryVi: string;
}

export const RANK_AURA_SPECS: Readonly<Record<CharacterRank, RankAuraSpec>> = {
  C: {
    rank: 'C',
    code: 'C / INK',
    title: 'C / INK',
    shortLabel: 'Hạng C — Nét Mực',
    motes: 0,
    monochromeOnly: true,
    twoToneHardBand: false,
    hasShoulderCrest: false,
    shoulderEchoCount: 0,
    showcasePalette: ['#F6F6F2', '#B7BABA', '#FFFFFF'],
    deepColor: '#5C6163',
    swatchColors: ['#F6F6F2', '#A8ACAC'],
    summaryVi: 'Viền áp lực trắng-xám mảnh ở vai và bắp chân, 0 hạt bay, không pha màu nguyên tố.',
  },
  B: {
    rank: 'B',
    code: 'B / DUOTONE',
    title: 'B / DUOTONE',
    shortLabel: 'Hạng B — Hai Tông',
    motes: 2,
    monochromeOnly: false,
    twoToneHardBand: true,
    hasShoulderCrest: false,
    shoulderEchoCount: 0,
    showcasePalette: ['#1FB6AA', '#CEFFF1', '#F7FFFC'],
    deepColor: '#13605B',
    swatchColors: ['#1FB6AA', '#CEFFF1'],
    summaryVi: 'Dải 2 tầng màu cel cứng tách lớp sau vai/hông, đúng 2 hạt mảnh nhỏ.',
  },
  A: {
    rank: 'A',
    code: 'A / SPARK',
    title: 'A / SPARK',
    shortLabel: 'Hạng A — Tia Bùng',
    motes: 4,
    monochromeOnly: false,
    twoToneHardBand: false,
    hasShoulderCrest: false,
    shoulderEchoCount: 0,
    showcasePalette: ['#F2B138', '#FFF2C2', '#FFFDF5'],
    deepColor: '#8A5612',
    swatchColors: ['#F2B138', '#FFF2C2'],
    summaryVi: 'Cụm lưỡi áp lực hướng lên ngắn tách khoảng gọn, 4 hạt góc cạnh.',
  },
  S: {
    rank: 'S',
    code: 'S / FLOW',
    title: 'S / FLOW',
    shortLabel: 'Hạng S — Dòng Chảy',
    motes: 6,
    monochromeOnly: false,
    twoToneHardBand: false,
    hasShoulderCrest: false,
    shoulderEchoCount: 0,
    showcasePalette: ['#2E9E76', '#B9F5D8', '#F2FFF9'],
    deepColor: '#165E44',
    swatchColors: ['#2E9E76', '#B9F5D8'],
    summaryVi: '3 lưỡi nét bút vươn mượt phía sau vai/hông kèm 6 hạt mang hướng chuyển động rõ.',
  },
  'S+': {
    rank: 'S+',
    code: 'S+ / SIGNATURE',
    title: 'S+ / SIGNATURE',
    shortLabel: 'Hạng S+ — Dấu Ấn',
    motes: 8,
    monochromeOnly: false,
    twoToneHardBand: false,
    hasShoulderCrest: true,
    shoulderEchoCount: 0,
    showcasePalette: ['#5D63C9', '#D6D8FF', '#FFFDF5'],
    deepColor: '#2E3178',
    swatchColors: ['#5D63C9', '#D6D8FF', '#FFFDF5'],
    summaryVi: 'Đường áp lực sắc cạnh + 1 chóp sáng tiết chế sau vai, 8 mảnh hạt góc cạnh.',
  },
  SS: {
    rank: 'SS',
    code: 'SS / OVERDRIVE',
    title: 'SS / OVERDRIVE',
    shortLabel: 'Hạng SS — Quá Tải',
    motes: 8,
    monochromeOnly: false,
    twoToneHardBand: false,
    hasShoulderCrest: true,
    shoulderEchoCount: 2,
    showcasePalette: ['#C92447', '#6E1329', '#FFF5F7'],
    deepColor: '#3B0816',
    swatchColors: ['#C92447', '#6E1329', '#FFF5F7'],
    summaryVi: 'Viền cắt xẻ không gian âm mạnh, 2 bóng dư ảnh vai lệch nhẹ, 8 mảnh hạt sắc nét.',
  },
};

export const RANK_AURA_ORDER: readonly CharacterRank[] = ['C', 'B', 'A', 'S', 'S+', 'SS'];

export interface SpeedRibbonTierSpec {
  readonly tier: SpeedRibbonTier;
  readonly label: string;
  readonly spikeHeader: string;
  readonly passHeader: string;
  readonly outerColor: string;
  readonly midColor: string;
  readonly coreColor: string;
  readonly outlineColor: string;
  readonly summaryVi: string;
}

export const SPEED_RIBBON_TIERS: Readonly<Record<SpeedRibbonTier, SpeedRibbonTierSpec>> = {
  low: {
    tier: 'low',
    label: 'LOW — Trắng Ngọc',
    spikeHeader: 'SPIKE / LOW',
    passHeader: 'PASS / LOW',
    outerColor: '#ECECE6',
    midColor: '#F7F7F2',
    coreColor: '#FFFFFF',
    outlineColor: '#4A433D',
    summaryVi: 'Tốc độ nhẹ — dải trắng ngọc ngắn và mảnh.',
  },
  med: {
    tier: 'med',
    label: 'MED — Vàng Bơ',
    spikeHeader: 'SPIKE / MED',
    passHeader: 'PASS / MED',
    outerColor: '#F3D86B',
    midColor: '#FBE99E',
    coreColor: '#FFFDF5',
    outlineColor: '#69531E',
    summaryVi: 'Tốc độ trung bình — dải vàng nhạt dài và rõ nét hơn.',
  },
  fast: {
    tier: 'fast',
    label: 'FAST — Cam Hổ Phách',
    spikeHeader: 'SPIKE / FAST',
    passHeader: 'PASS / FAST',
    outerColor: '#EF8423',
    midColor: '#F8B04A',
    coreColor: '#FFF9E3',
    outlineColor: '#6E3514',
    summaryVi: 'Tốc độ cao — mũi nêm cam hổ phách căng sắc với lõi kem sáng.',
  },
  peak: {
    tier: 'peak',
    label: 'PEAK — Đỏ Thẫm',
    spikeHeader: 'SPIKE / PEAK',
    passHeader: 'PASS / PEAK',
    outerColor: '#CE2335',
    midColor: '#E64652',
    coreColor: '#FFFDF5',
    outlineColor: '#4D121A',
    summaryVi: 'Tốc độ đỉnh — dải đỏ thẫm sắc lẹm cùng lõi trắng ngà mỏng.',
  },
};

export const SPEED_RIBBON_ORDER: readonly SpeedRibbonTier[] = ['low', 'med', 'fast', 'peak'];

export function resolveSpeedRibbonTier(speedPxPerSec: number): SpeedRibbonTier {
  const cfg = CONFIG.vfx.speedRibbons;
  if (speedPxPerSec >= cfg.peakSpeedPx) return 'peak';
  if (speedPxPerSec >= cfg.fastSpeedPx) return 'fast';
  if (speedPxPerSec >= cfg.medSpeedPx) return 'med';
  return 'low';
}

export interface SignatureTrailSpec {
  readonly ownerId: SignatureTrailOwnerId;
  readonly header: string;
  readonly titleVi: string;
  readonly trajectory: CharacterTrajectoryBias;
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly coreColor: string;
  readonly outlineColor: string;
  readonly summaryVi: string;
}

export const SIGNATURE_TRAIL_SPECS: Readonly<Record<SignatureTrailOwnerId, SignatureTrailSpec>> = {
  nishikawa: {
    ownerId: 'nishikawa',
    header: 'NISHIKAWA / CHAIN',
    titleVi: 'Nishikawa — Xích Sét',
    trajectory: 'straight_spike',
    primaryColor: '#FFE135',
    secondaryColor: '#F2B824',
    coreColor: '#FFFDF2',
    outlineColor: '#75530A',
    summaryVi: 'Trục vàng-trắng thẳng căng, nhánh sét mảnh bám song song trục chính.',
  },
  akira: {
    ownerId: 'akira',
    header: 'AKIRA / SOLAR',
    titleVi: 'Akira — Giáo Mặt Trời',
    trajectory: 'straight_spike',
    primaryColor: '#E63B32',
    secondaryColor: '#FF9B35',
    coreColor: '#FFF6B8',
    outlineColor: '#5E1A18',
    summaryVi: 'Mũi giáo lửa 3 tầng cel đỏ-cam-vàng có khe khoét không gian âm và cánh lửa thưa.',
  },
  celeste: {
    ownerId: 'celeste',
    header: 'CELESTE / ORBIT',
    titleVi: 'Celeste — Quỹ Đạo Sao',
    trajectory: 'curved_pass',
    primaryColor: '#9888F2',
    secondaryColor: '#D6CEFF',
    coreColor: '#FFF2A6',
    outlineColor: '#43387A',
    summaryVi: 'Dải cong tím oải hương mảnh điểm 3 nút sao 4 cánh vàng nhạt dọc cung bay.',
  },
  valkyrie: {
    ownerId: 'valkyrie',
    header: 'VALKYRIE / POLARIS',
    titleVi: 'Valkyrie — Bắc Đẩu',
    trajectory: 'straight_spike',
    primaryColor: '#5B84E8',
    secondaryColor: '#B8E5FF',
    coreColor: '#FFFFFF',
    outlineColor: '#26386B',
    summaryVi: 'Dải băng-chàm thẳng cứng đi kèm các mảnh lục giác nhỏ rải gọn dọc hai mép.',
  },
  nc_nhan: {
    ownerId: 'nc_nhan',
    header: 'NC_NHAN / PHANTOM',
    titleVi: 'NC_Nhan — Ảo Ảnh Huyết',
    trajectory: 'straight_spike',
    primaryColor: '#C41D3E',
    secondaryColor: '#5E1125',
    coreColor: '#FFF2F4',
    outlineColor: '#3B0A16',
    summaryVi: 'Mũi giáo đỏ rượu kèm 3 bóng mờ quả bóng đỏ sẫm và khe xé không gian mảnh.',
  },
  cn_nghiem: {
    ownerId: 'cn_nghiem',
    header: 'CN_NGHIEM / MIRAGE',
    titleVi: 'CN_Nghiem — Ảo Kính',
    trajectory: 'curved_pass',
    primaryColor: '#E57DC0',
    secondaryColor: '#C2A8F2',
    coreColor: '#FFFFFF',
    outlineColor: '#58295E',
    summaryVi: 'Dải cong hồng-tím-trắng kèm 2 lát cắt lăng kính lệch nhẹ gần đuôi cũ.',
  },
  sora: {
    ownerId: 'sora',
    header: 'SORA / ICE METEOR',
    titleVi: 'Sora — Thiên Thạch Băng',
    trajectory: 'straight_spike',
    primaryColor: '#6F89E3',
    secondaryColor: '#BEE3FF',
    coreColor: '#FFFFFF',
    outlineColor: '#2D3A6E',
    summaryVi: 'Dải thiên thạch băng xanh-tím có đầu chóp pha lê ôm quanh bóng và mảnh băng sắc.',
  },
  hana: {
    ownerId: 'hana',
    header: 'HANA / CRIMSON',
    titleVi: 'Hana — Xung Kích Đỏ',
    trajectory: 'straight_spike',
    primaryColor: '#E0423F',
    secondaryColor: '#FA9748',
    coreColor: '#FFF8E0',
    outlineColor: '#5E1C1A',
    summaryVi: 'Dải đỏ thẫm – cam lõi trắng kèm tia lửa và cánh hoa lửa gọn sắc.',
  },
};

export const SIGNATURE_TRAIL_OWNERS: readonly SignatureTrailOwnerId[] = [
  'nishikawa',
  'akira',
  'celeste',
  'valkyrie',
  'nc_nhan',
  'cn_nghiem',
  'sora',
  'hana',
];

export function isSignatureTrailOwner(charId: string | null | undefined): charId is SignatureTrailOwnerId {
  if (!charId) return false;
  return charId in SIGNATURE_TRAIL_SPECS;
}

export interface ElementFamilySpec {
  readonly element: VfxCoreElement;
  readonly header: string;
  readonly labelVi: string;
  readonly palette: readonly [string, string, string];
  readonly deepColor: string;
  readonly summaryVi: string;
}

export const ELEMENT_FAMILY_SPECS: Readonly<Record<VfxCoreElement, ElementFamilySpec>> = {
  lightning: {
    element: 'lightning',
    header: 'LIGHTNING',
    labelVi: 'Sét (Lightning)',
    palette: ['#F7C531', '#FFF2A6', '#FFFDF5'],
    deepColor: '#6E4C0E',
    summaryVi: 'Trục thẳng mảnh vàng-trắng kèm nhánh sét góc cạnh song song và vết nứt điện gọn.',
  },
  fire: {
    element: 'fire',
    header: 'FIRE',
    labelVi: 'Lửa (Fire)',
    palette: ['#E03D34', '#F79338', '#FFF2A8'],
    deepColor: '#5C1B17',
    summaryVi: '3 tầng cel đỏ-cam-vàng sắc nét, lõi kem gọn và chùm cánh lửa bất đối xứng.',
  },
  wind: {
    element: 'wind',
    header: 'WIND',
    labelVi: 'Gió (Wind)',
    palette: ['#52BDAF', '#CBF5EC', '#F7FFFD'],
    deepColor: '#255E57',
    summaryVi: 'Dải khí động học mở xanh ngọc – trắng kèm 2 vệt gió rời và nét quét áp lực thấp.',
  },
  ice: {
    element: 'ice',
    header: 'ICE',
    labelVi: 'Băng (Ice)',
    palette: ['#6D96DE', '#CBE8FF', '#FFFFFF'],
    deepColor: '#2A416E',
    summaryVi: 'Mũi giáo băng góc cạnh xanh-tím kèm mảnh pha lê và vương miện băng nứt không gian âm.',
  },
  star: {
    element: 'star',
    header: 'STAR / PRISM',
    labelVi: 'Sao / Lăng Kính',
    palette: ['#A680DE', '#E7D1FF', '#FFFDF8'],
    deepColor: '#48306E',
    summaryVi: 'Dải oải hương – trắng ngà điểm sao 4 cánh thưa và vụn kính đa diện tiết chế.',
  },
};

export const ELEMENT_FAMILY_ORDER: readonly VfxCoreElement[] = [
  'lightning',
  'fire',
  'wind',
  'ice',
  'star',
];

export interface ParticleShapeSpec {
  readonly index: string;
  readonly type: VfxParticleType;
  readonly header: string;
  readonly labelVi: string;
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly deepColor: string;
  readonly summaryVi: string;
}

export const PARTICLE_SHAPE_SPECS: readonly ParticleShapeSpec[] = [
  {
    index: '01',
    type: 'spark',
    header: '01 SPARK',
    labelVi: 'Tia Lửa Nhọn',
    primaryColor: '#FFFDF5',
    secondaryColor: '#F5BC42',
    deepColor: '#69440D',
    summaryVi: 'Kim tia sáng mảnh sắc và tia chẻ nhánh nhỏ.',
  },
  {
    index: '02',
    type: 'ice_shard',
    header: '02 ICE SHARD',
    labelVi: 'Mảnh Băng Dài',
    primaryColor: '#98C4F5',
    secondaryColor: '#E8F6FF',
    deepColor: '#2B4878',
    summaryVi: 'Mảnh tam giác pha lê dài với 1 mặt cắt tối sắc nét.',
  },
  {
    index: '03',
    type: 'leaf',
    header: '03 LEAF',
    labelVi: 'Lá Gió',
    primaryColor: '#9CE095',
    secondaryColor: '#D4F5CE',
    deepColor: '#295428',
    summaryVi: 'Lá nhọn xanh bạc hà có gân giữa sắc gọn.',
  },
  {
    index: '04',
    type: 'feather',
    header: '04 FEATHER',
    labelVi: 'Lông Vũ',
    primaryColor: '#CBF5F2',
    secondaryColor: '#F5FFFE',
    deepColor: '#27595A',
    summaryVi: 'Lông vũ cong mảnh với sống giữa và 3–4 khía gọn.',
  },
  {
    index: '05',
    type: 'star',
    header: '05 STAR',
    labelVi: 'Sao 4 Cánh',
    primaryColor: '#FFF9F0',
    secondaryColor: '#E5D5F7',
    deepColor: '#4A3163',
    summaryVi: 'Sao 4 cánh trắng ngà / oải hương tỷ lệ trục đa dạng.',
  },
  {
    index: '06',
    type: 'petal',
    header: '06 PETAL',
    labelVi: 'Cánh Hoa Lửa',
    primaryColor: '#F0757A',
    secondaryColor: '#FABAC0',
    deepColor: '#692026',
    summaryVi: 'Cánh hoa uốn cong màu san hô với 1 nếp gấp cel.',
  },
  {
    index: '07',
    type: 'note',
    header: '07 NOTE',
    labelVi: 'Nốt Nhạc',
    primaryColor: '#F7FAF5',
    secondaryColor: '#B8E8E0',
    deepColor: '#204542',
    summaryVi: 'Nốt móc đơn & móc kép viền sạch rõ nét.',
  },
  {
    index: '08',
    type: 'bolt',
    header: '08 BOLT',
    labelVi: 'Tia Sét Góc',
    primaryColor: '#FFFDF5',
    secondaryColor: '#F5C942',
    deepColor: '#6E4C0E',
    summaryVi: 'Mảnh sét ngắn 2–3 góc gãy sắc với đầu vuốt nhọn.',
  },
  {
    index: '09',
    type: 'diamond',
    header: '09 DIAMOND',
    labelVi: 'Viên Kim Cương',
    primaryColor: '#8FB7F0',
    secondaryColor: '#E8F3FF',
    deepColor: '#273D6B',
    summaryVi: 'Hình thoi gọn với 2 mặt phẳng cắt nét, tách biệt với mảnh băng dài.',
  },
  {
    index: '10',
    type: 'prism',
    header: '10 PRISM',
    labelVi: 'Lăng Kính 3 Mặt',
    primaryColor: '#D6B8ED',
    secondaryColor: '#B8EDE0',
    deepColor: '#432B59',
    summaryVi: 'Mảnh tam giác 3 mặt pastel oải hương / hồng phấn / bạc hà tiết chế.',
  },
];

export const PARTICLE_SHAPE_BY_TYPE: Readonly<Record<VfxParticleType, ParticleShapeSpec>> =
  Object.fromEntries(PARTICLE_SHAPE_SPECS.map((p) => [p.type, p])) as Record<
    VfxParticleType,
    ParticleShapeSpec
  >;

export interface CharacterVfxSpecEntry {
  readonly index: number;
  readonly id: string;
  readonly displayName: string;
  readonly rank: CharacterRank;
  readonly element: VfxElementType;
  readonly palette: readonly [string, string, string];
  readonly deepColor: string;
  readonly trajectory: CharacterTrajectoryBias;
  readonly impactId: string;
  readonly particles: readonly VfxParticleType[];
  readonly isSignatureTrail: boolean;
}

// Authoritative 27-character VFX specification directly matching `character-vfx-spec.json`.
export const CHARACTER_VFX_SPECS: readonly CharacterVfxSpecEntry[] = [
  // Board 04 (01-09)
  {
    index: 1,
    id: 'mei',
    displayName: 'MEI',
    rank: 'C',
    element: 'wind',
    palette: ['#F6F6F2', '#8E9292', '#FFFFFF'],
    deepColor: '#4D5254',
    trajectory: 'curved_pass',
    impactId: 'low_air_brush',
    particles: ['leaf'],
    isSignatureTrail: false,
  },
  {
    index: 2,
    id: 'haru',
    displayName: 'HARU',
    rank: 'C',
    element: 'wind',
    palette: ['#F6F6F2', '#8E9292', '#FFFFFF'],
    deepColor: '#4D5254',
    trajectory: 'curved_pass',
    impactId: 'pressure_pinch',
    particles: ['feather'],
    isSignatureTrail: false,
  },
  {
    index: 3,
    id: 'toma',
    displayName: 'TOMA',
    rank: 'C',
    element: 'iron',
    palette: ['#F6F6F2', '#8E9292', '#FFFFFF'],
    deepColor: '#464A4F',
    trajectory: 'straight_spike',
    impactId: 'broken_empty_plate',
    particles: ['diamond'],
    isSignatureTrail: false,
  },
  {
    index: 4,
    id: 'kairi',
    displayName: 'KAIRI',
    rank: 'B',
    element: 'wind',
    palette: ['#1FB6AA', '#CEFFF1', '#F7FFFC'],
    deepColor: '#12635D',
    trajectory: 'straight_spike',
    impactId: 'lateral_air_slash',
    particles: ['leaf'],
    isSignatureTrail: false,
  },
  {
    index: 5,
    id: 'sena',
    displayName: 'SENA',
    rank: 'B',
    element: 'wind',
    palette: ['#36C2CF', '#FFF8E0', '#FFFFFF'],
    deepColor: '#1B6870',
    trajectory: 'curved_pass',
    impactId: 'twin_pressure_ticks',
    particles: ['note'],
    isSignatureTrail: false,
  },
  {
    index: 6,
    id: 'reika',
    displayName: 'REIKA',
    rank: 'B',
    element: 'wind',
    palette: ['#8CAABB', '#FFF8E0', '#FFFFFF'],
    deepColor: '#3E5766',
    trajectory: 'straight_spike',
    impactId: 'deflection_fan',
    particles: ['feather'],
    isSignatureTrail: false,
  },
  {
    index: 7,
    id: 'tsubaki',
    displayName: 'TSUBAKI',
    rank: 'B',
    element: 'star',
    palette: ['#909CE8', '#FFF8E0', '#FFFFFF'],
    deepColor: '#444E8C',
    trajectory: 'curved_pass',
    impactId: 'four_point_star',
    particles: ['star'],
    isSignatureTrail: false,
  },
  {
    index: 8,
    id: 'hana',
    displayName: 'HANA',
    rank: 'A',
    element: 'fire',
    palette: ['#E34C48', '#F79848', '#FFF8E0'],
    deepColor: '#6E1E1D',
    trajectory: 'straight_spike',
    impactId: 'flame_petal',
    particles: ['spark', 'petal'],
    isSignatureTrail: true,
  },
  {
    index: 9,
    id: 'mio',
    displayName: 'MIO',
    rank: 'A',
    element: 'wind',
    palette: ['#48AFC4', '#BDEFF2', '#FFF8E0'],
    deepColor: '#215E6B',
    trajectory: 'curved_pass',
    impactId: 'rhythm_air_comb',
    particles: ['note', 'feather'],
    isSignatureTrail: false,
  },

  // Board 05 (10-18)
  {
    index: 10,
    id: 'rin',
    displayName: 'RIN',
    rank: 'A',
    element: 'wind',
    palette: ['#8B6CD9', '#D6C2FF', '#F7F2FF'],
    deepColor: '#3E2B6E',
    trajectory: 'straight_spike',
    impactId: 'paired_pressure_wedges',
    particles: ['feather', 'spark'],
    isSignatureTrail: false,
  },
  {
    index: 11,
    id: 'shiori',
    displayName: 'SHIORI',
    rank: 'A',
    element: 'wind',
    palette: ['#6EA8C8', '#DDF1FA', '#FFFFFF'],
    deepColor: '#2E5870',
    trajectory: 'straight_spike',
    impactId: 'needle_cross_cut',
    particles: ['feather', 'diamond'],
    isSignatureTrail: false,
  },
  {
    index: 12,
    id: 'fuyumi',
    displayName: 'FUYUMI',
    rank: 'A',
    element: 'ice',
    palette: ['#5A8AC4', '#D4ECFF', '#FFFFFF'],
    deepColor: '#2B4B75',
    trajectory: 'straight_spike',
    impactId: 'crystal_crown',
    particles: ['ice_shard', 'diamond'],
    isSignatureTrail: false,
  },
  {
    index: 13,
    id: 'hinata',
    displayName: 'HINATA',
    rank: 'A',
    element: 'fire',
    palette: ['#F59342', '#FFE6A8', '#FFFDF5'],
    deepColor: '#874814',
    trajectory: 'curved_pass',
    impactId: 'rising_flame_fan',
    particles: ['spark', 'petal'],
    isSignatureTrail: false,
  },
  {
    index: 14,
    id: 'renka',
    displayName: 'RENKA',
    rank: 'A',
    element: 'fire',
    palette: ['#D94336', '#FFB37B', '#FFF7ED'],
    deepColor: '#6E1C15',
    trajectory: 'straight_spike',
    impactId: 'lateral_flame_burst',
    particles: ['spark', 'petal'],
    isSignatureTrail: false,
  },
  {
    index: 15,
    id: 'sora',
    displayName: 'SORA',
    rank: 'S',
    element: 'ice',
    palette: ['#7774CF', '#A8D3FF', '#FFFFFF'],
    deepColor: '#313073',
    trajectory: 'straight_spike',
    impactId: 'ice_meteor_crown',
    particles: ['ice_shard', 'diamond'],
    isSignatureTrail: true,
  },
  {
    index: 16,
    id: 'yuki',
    displayName: 'YUKI',
    rank: 'S',
    element: 'ice',
    palette: ['#7DA8F0', '#DCEEFF', '#FFFFFF'],
    deepColor: '#34548A',
    trajectory: 'curved_pass',
    impactId: 'crystal_pinch',
    particles: ['ice_shard', 'note'],
    isSignatureTrail: false,
  },
  {
    index: 17,
    id: 'kaya',
    displayName: 'KAYA',
    rank: 'S',
    element: 'lightning',
    palette: ['#4B67B0', '#A8C5FF', '#FFF1A8'],
    deepColor: '#243563',
    trajectory: 'straight_spike',
    impactId: 'electric_cross',
    particles: ['bolt', 'diamond'],
    isSignatureTrail: false,
  },
  {
    index: 18,
    id: 'aoi',
    displayName: 'AOI',
    rank: 'S',
    element: 'star',
    palette: ['#2E9E76', '#9CF5D1', '#F0FFF8'],
    deepColor: '#165941',
    trajectory: 'curved_pass',
    impactId: 'stellar_fracture',
    particles: ['star', 'prism'],
    isSignatureTrail: false,
  },

  // Board 06 (19-27)
  {
    index: 19,
    id: 'nana',
    displayName: 'NANA',
    rank: 'S',
    element: 'star',
    palette: ['#E5A93B', '#FFF0B3', '#FFFDF5'],
    deepColor: '#7A5414',
    trajectory: 'curved_pass',
    impactId: 'sunlit_cross',
    particles: ['star', 'note'],
    isSignatureTrail: false,
  },
  {
    index: 20,
    id: 'kuroe',
    displayName: 'KUROE',
    rank: 'S',
    element: 'lightning',
    palette: ['#4B508A', '#B8ACFF', '#FFFFFF'],
    deepColor: '#252852',
    trajectory: 'straight_spike',
    impactId: 'electric_branch_crack',
    particles: ['bolt', 'diamond'],
    isSignatureTrail: false,
  },
  {
    index: 21,
    id: 'kaede',
    displayName: 'KAEDE',
    rank: 'S',
    element: 'fire',
    palette: ['#F26430', '#FFE066', '#FFFDF0'],
    deepColor: '#782A0E',
    trajectory: 'straight_spike',
    impactId: 'flame_cone',
    particles: ['petal', 'spark'],
    isSignatureTrail: false,
  },
  {
    index: 22,
    id: 'akira',
    displayName: 'AKIRA',
    rank: 'S+',
    element: 'fire',
    palette: ['#FF4F63', '#FFAE48', '#FFFFFF'],
    deepColor: '#781B29',
    trajectory: 'straight_spike',
    impactId: 'supernova_flame_star',
    particles: ['petal', 'spark'],
    isSignatureTrail: true,
  },
  {
    index: 23,
    id: 'celeste',
    displayName: 'CELESTE',
    rank: 'S+',
    element: 'star',
    palette: ['#7F6BFF', '#FFEFA8', '#FFFFFF'],
    deepColor: '#3A2C8A',
    trajectory: 'curved_pass',
    impactId: 'stellar_six_point',
    particles: ['star', 'note'],
    isSignatureTrail: true,
  },
  {
    index: 24,
    id: 'valkyrie',
    displayName: 'VALKYRIE',
    rank: 'S+',
    element: 'star',
    palette: ['#4E5CE6', '#AFE2FF', '#FFE27A'],
    deepColor: '#232B78',
    trajectory: 'straight_spike',
    impactId: 'polaris_empty_hex',
    particles: ['diamond', 'star'],
    isSignatureTrail: true,
  },
  {
    index: 25,
    id: 'nishikawa',
    displayName: 'NISHIKAWA',
    rank: 'S+',
    element: 'lightning',
    palette: ['#FFE135', '#B88900', '#FFFDF2'],
    deepColor: '#6E4E04',
    trajectory: 'straight_spike',
    impactId: 'forked_electric_snap',
    particles: ['bolt', 'spark'],
    isSignatureTrail: true,
  },
  {
    index: 26,
    id: 'nc_nhan',
    displayName: 'NC_NHAN',
    rank: 'SS',
    element: 'star',
    palette: ['#E11D48', '#4C1025', '#FFF0F3'],
    deepColor: '#380716',
    trajectory: 'straight_spike',
    impactId: 'ruby_star_slit',
    particles: ['star', 'prism'],
    isSignatureTrail: true,
  },
  {
    index: 27,
    id: 'cn_nghiem',
    displayName: 'CN_NGHIEM',
    rank: 'SS',
    element: 'lightning',
    palette: ['#FF7EB6', '#A584D9', '#FFFFFF'],
    deepColor: '#59234A',
    trajectory: 'curved_pass',
    impactId: 'electric_prism_cross',
    particles: ['bolt', 'prism'],
    isSignatureTrail: true,
  },
];

export const CHARACTER_VFX_SPEC_BY_ID: Readonly<Record<string, CharacterVfxSpecEntry>> =
  Object.fromEntries(CHARACTER_VFX_SPECS.map((entry) => [entry.id, entry]));

export function getCharacterVfxSpec(characterId: string | null | undefined): CharacterVfxSpecEntry {
  if (characterId && CHARACTER_VFX_SPEC_BY_ID[characterId]) {
    return CHARACTER_VFX_SPEC_BY_ID[characterId];
  }
  return CHARACTER_VFX_SPEC_BY_ID.mei;
}

export function mapSpecParticleToLegacyShard(
  p: VfxParticleType
): 'spark' | 'ice' | 'leaf' | 'feather' | 'star' | 'petal' | 'note' | 'bolt' | 'diamond' | 'prism' {
  return p === 'ice_shard' ? 'ice' : p;
}

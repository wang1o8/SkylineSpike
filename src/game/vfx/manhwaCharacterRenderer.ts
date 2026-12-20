// Procedural Smooth Cel-Shaded Sports Anime Character Renderer (Canvas 2D, 60Hz, zero ctx.shadowBlur).
// Implements the clean flat-shaded volleyball illustration look:
// 1. Continuous smooth anatomical limbs (no broken joint boxes) + sculpted open hands & fingers.
// 2. Subtle thin dark perimeter ink outlines (~1.05px) separating clean 2-3 tone cel planes.
// 3. Full athletic apparel: short-sleeve jersey, V-collar, twin curved side stripes, chest number,
//    fitted shorts, sculpted white knee pads, mid-crew socks, and detailed low-top volleyball shoes.
// 4. Unified 6-character JSON Roster supporting dual LOD:
//    - GAMEPLAY: Completely blank faceless plane (mặt trống hoàn toàn) + clean hair shadow.
//    - PORTRAIT: Refined anime eyes with vertical iris gradient, furrowed brows, nose & mouth.
// 5. Gentle velocity deformation + damped spring hair/hem secondary motion without joint distortion.

export type ManhwaCharacterId =
  | 'nishikawa'
  | 'akira'
  | 'celeste'
  | 'ren'
  | 'kuro'
  | 'daiki';

export type ManhwaLodMode = 'GAMEPLAY' | 'PORTRAIT';

export type ManhwaPoseId =
  | 'idle'
  | 'run'
  | 'jump'
  | 'spike_windup'
  | 'spike_swing'
  | 'block'
  | 'dive';

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export interface HairSpikeSpec {
  readonly baseOffset: Vec2; // relative to head center in H units
  readonly ctrlOffset: Vec2; // quadratic control in H units
  readonly tipOffset: Vec2; // tip in H units
  readonly baseWidthH: number;
  readonly windWeight: number;
  readonly tone?: 'base' | 'highlight' | 'shadow';
}

export interface HairStrandSpec {
  readonly startH: Vec2;
  readonly ctrlH: Vec2;
  readonly endH: Vec2;
  readonly wStartH: number;
  readonly wMidH: number;
  readonly windWeight: number;
}

export interface ManhwaCharacterSpec {
  readonly id: ManhwaCharacterId;
  readonly name: string;
  readonly number: number;
  readonly team: 'HINATAZAKA' | 'KUROGANE';
  readonly roleLabel: string;
  readonly skillLabel: string;
  readonly gender: 'male' | 'female';
  readonly proportions: {
    readonly unitH: number; // canonical pixel height of 1 head unit (24px)
    readonly totalHeightH: number; // 7.2 .. 7.5
    readonly legRatio: number; // ~0.52 of total height
    readonly shoulderWidthH: number; // ~2.1H
    readonly waistWidthH: number; // ~1.1H
    readonly hipWidthH: number;
    readonly neckWidthH: number;
    readonly headWidthH: number;
  };
  readonly palette: {
    readonly skinBase: string;
    readonly skinShadow: string;
    readonly skinDeepShadow: string;
    readonly hairBase: string;
    readonly hairShade: string;
    readonly hairHighlight: string;
    readonly jerseyBase: string;
    readonly jerseyShadow: string;
    readonly jerseyAccent: string;
    readonly jerseyNumberColor: string;
    readonly shortsBase: string;
    readonly shortsShadow: string;
    readonly kneePadBase: string;
    readonly kneePadShadow: string;
    readonly sockColor: string;
    readonly shoeUpper: string;
    readonly shoeAccent: string;
    readonly shoeSole: string;
    readonly inkDark: string;
    readonly inkLit: string;
    readonly rimLight: string;
    readonly auraGlow: string;
    readonly eyeIrisTop: string;
    readonly eyeIrisMid: string;
    readonly eyeIrisGlow: string;
  };
  readonly hair: {
    readonly crownOffsetH: number;
    readonly primarySpikes: readonly HairSpikeSpec[];
    readonly backSpikes: readonly HairSpikeSpec[];
    readonly secondaryStrands: readonly HairStrandSpec[];
  };
  readonly face: {
    readonly eyeSlantDeg: number;
    readonly browAngleDeg: number;
    readonly jawSharpness: number;
  };
  readonly spring: {
    readonly stiffness: number;
    readonly damping: number;
    readonly hairGain: number;
    readonly hemGain: number;
  };
}

export const MANHWA_CHARACTER_ROSTER: readonly ManhwaCharacterSpec[] = [
  {
    id: 'nishikawa',
    name: 'Nishikawa',
    number: 13,
    team: 'HINATAZAKA',
    roleLabel: 'WS · S+',
    skillLabel: 'SẤM SÉT ĐỈNH ĐIỂM',
    gender: 'male',
    proportions: {
      unitH: 24,
      totalHeightH: 7.45,
      legRatio: 0.52,
      shoulderWidthH: 2.12,
      waistWidthH: 1.08,
      hipWidthH: 1.24,
      neckWidthH: 0.48,
      headWidthH: 0.88,
    },
    palette: {
      skinBase: '#F7D0B5',
      skinShadow: '#DCA288',
      skinDeepShadow: '#B97868',
      hairBase: '#DFCB9F',
      hairShade: '#A2885F',
      hairHighlight: '#F7F1D6',
      jerseyBase: '#20263A',
      jerseyShadow: '#141827',
      jerseyAccent: '#E7ECF6',
      jerseyNumberColor: '#FFFFFF',
      shortsBase: '#181E30',
      shortsShadow: '#0F1321',
      kneePadBase: '#ECEFF5',
      kneePadShadow: '#C8D0DF',
      sockColor: '#F3F6FC',
      shoeUpper: '#F2F4F8',
      shoeAccent: '#232B42',
      shoeSole: '#9AA3B5',
      inkDark: '#1A1D28',
      inkLit: '#3D4459',
      rimLight: '#FFFDF0',
      auraGlow: '#FFD629',
      eyeIrisTop: '#593300',
      eyeIrisMid: '#FFB703',
      eyeIrisGlow: '#FFF59D',
    },
    hair: {
      crownOffsetH: -0.60,
      primarySpikes: [
        { baseOffset: { x: -0.34, y: -0.28 }, ctrlOffset: { x: -0.58, y: -0.32 }, tipOffset: { x: -0.66, y: -0.44 }, baseWidthH: 0.30, windWeight: 0.8, tone: 'base' },
        { baseOffset: { x: -0.22, y: -0.42 }, ctrlOffset: { x: -0.44, y: -0.58 }, tipOffset: { x: -0.56, y: -0.70 }, baseWidthH: 0.34, windWeight: 0.9, tone: 'highlight' },
        { baseOffset: { x: -0.04, y: -0.46 }, ctrlOffset: { x: -0.20, y: -0.66 }, tipOffset: { x: -0.30, y: -0.78 }, baseWidthH: 0.34, windWeight: 0.95, tone: 'highlight' },
        { baseOffset: { x: 0.16, y: -0.46 }, ctrlOffset: { x: 0.08, y: -0.66 }, tipOffset: { x: 0.14, y: -0.78 }, baseWidthH: 0.32, windWeight: 0.9, tone: 'highlight' },
        { baseOffset: { x: 0.30, y: -0.36 }, ctrlOffset: { x: 0.44, y: -0.48 }, tipOffset: { x: 0.50, y: -0.56 }, baseWidthH: 0.24, windWeight: 0.8, tone: 'base' },
        // Swept anime bangs parting across upper brow like the reference blonde spiker
        { baseOffset: { x: 0.22, y: -0.32 }, ctrlOffset: { x: 0.34, y: -0.20 }, tipOffset: { x: 0.32, y: -0.06 }, baseWidthH: 0.20, windWeight: 0.45, tone: 'highlight' },
        { baseOffset: { x: 0.02, y: -0.34 }, ctrlOffset: { x: 0.04, y: -0.20 }, tipOffset: { x: -0.06, y: -0.06 }, baseWidthH: 0.24, windWeight: 0.45, tone: 'base' },
        { baseOffset: { x: -0.20, y: -0.30 }, ctrlOffset: { x: -0.24, y: -0.14 }, tipOffset: { x: -0.28, y: 0.04 }, baseWidthH: 0.22, windWeight: 0.55, tone: 'shadow' },
      ],
      backSpikes: [
        { baseOffset: { x: -0.30, y: -0.14 }, ctrlOffset: { x: -0.52, y: -0.12 }, tipOffset: { x: -0.62, y: -0.02 }, baseWidthH: 0.26, windWeight: 0.95, tone: 'shadow' },
        { baseOffset: { x: -0.28, y: 0.04 }, ctrlOffset: { x: -0.44, y: 0.10 }, tipOffset: { x: -0.50, y: 0.22 }, baseWidthH: 0.22, windWeight: 1.0, tone: 'shadow' },
      ],
      secondaryStrands: [
        { startH: { x: -0.16, y: -0.42 }, ctrlH: { x: -0.34, y: -0.60 }, endH: { x: -0.46, y: -0.74 }, wStartH: 0.06, wMidH: 0.04, windWeight: 1.1 },
        { startH: { x: 0.18, y: -0.40 }, ctrlH: { x: 0.34, y: -0.52 }, endH: { x: 0.44, y: -0.60 }, wStartH: 0.055, wMidH: 0.036, windWeight: 1.05 },
      ],
    },
    face: { eyeSlantDeg: -9, browAngleDeg: -13, jawSharpness: 1.0 },
    spring: { stiffness: 170, damping: 16, hairGain: 0.72, hemGain: 0.65 },
  },
  {
    id: 'akira',
    name: 'Akira',
    number: 1,
    team: 'HINATAZAKA',
    roleLabel: 'WS · S+',
    skillLabel: 'NHẬT THỰC ĐỎ THẪM',
    gender: 'female',
    proportions: {
      unitH: 24,
      totalHeightH: 7.3,
      legRatio: 0.53,
      shoulderWidthH: 2.04,
      waistWidthH: 1.02,
      hipWidthH: 1.22,
      neckWidthH: 0.40,
      headWidthH: 0.82,
    },
    palette: {
      skinBase: '#FFE2D6',
      skinShadow: '#DEB1A6',
      skinDeepShadow: '#B98386',
      hairBase: '#422D5E',
      hairShade: '#25173B',
      hairHighlight: '#8363B5',
      jerseyBase: '#201B31',
      jerseyShadow: '#131020',
      jerseyAccent: '#FF4E7A',
      jerseyNumberColor: '#FFFFFF',
      shortsBase: '#161326',
      shortsShadow: '#0C0A17',
      kneePadBase: '#F2EFF8',
      kneePadShadow: '#CBC5DC',
      sockColor: '#F6F2FA',
      shoeUpper: '#F5F2FA',
      shoeAccent: '#D92B5A',
      shoeSole: '#9C94B0',
      inkDark: '#1A1D28',
      inkLit: '#4E386E',
      rimLight: '#FF8AA8',
      auraGlow: '#FF2A5F',
      eyeIrisTop: '#4A0620',
      eyeIrisMid: '#FF2A5F',
      eyeIrisGlow: '#FFA6BE',
    },
    hair: {
      crownOffsetH: -0.58,
      primarySpikes: [
        { baseOffset: { x: -0.32, y: -0.34 }, ctrlOffset: { x: -0.52, y: -0.38 }, tipOffset: { x: -0.60, y: -0.46 }, baseWidthH: 0.28, windWeight: 0.85, tone: 'base' },
        { baseOffset: { x: -0.14, y: -0.46 }, ctrlOffset: { x: -0.26, y: -0.62 }, tipOffset: { x: -0.32, y: -0.72 }, baseWidthH: 0.30, windWeight: 0.9, tone: 'highlight' },
        { baseOffset: { x: 0.08, y: -0.46 }, ctrlOffset: { x: 0.14, y: -0.62 }, tipOffset: { x: 0.26, y: -0.70 }, baseWidthH: 0.30, windWeight: 0.9, tone: 'highlight' },
        { baseOffset: { x: 0.26, y: -0.34 }, ctrlOffset: { x: 0.42, y: -0.38 }, tipOffset: { x: 0.48, y: -0.30 }, baseWidthH: 0.24, windWeight: 0.75, tone: 'base' },
        { baseOffset: { x: 0.20, y: -0.30 }, ctrlOffset: { x: 0.28, y: -0.14 }, tipOffset: { x: 0.24, y: 0.02 }, baseWidthH: 0.20, windWeight: 0.55, tone: 'highlight' },
        { baseOffset: { x: -0.02, y: -0.32 }, ctrlOffset: { x: 0.0, y: -0.16 }, tipOffset: { x: -0.08, y: -0.02 }, baseWidthH: 0.22, windWeight: 0.5, tone: 'base' },
        { baseOffset: { x: -0.24, y: -0.28 }, ctrlOffset: { x: -0.34, y: -0.04 }, tipOffset: { x: -0.36, y: 0.16 }, baseWidthH: 0.22, windWeight: 0.7, tone: 'shadow' },
      ],
      backSpikes: [
        { baseOffset: { x: -0.28, y: -0.12 }, ctrlOffset: { x: -0.56, y: 0.08 }, tipOffset: { x: -0.74, y: 0.42 }, baseWidthH: 0.34, windWeight: 1.25, tone: 'shadow' },
        { baseOffset: { x: -0.14, y: 0.08 }, ctrlOffset: { x: -0.42, y: 0.32 }, tipOffset: { x: -0.56, y: 0.64 }, baseWidthH: 0.30, windWeight: 1.35, tone: 'shadow' },
      ],
      secondaryStrands: [
        { startH: { x: -0.30, y: -0.06 }, ctrlH: { x: -0.52, y: 0.24 }, endH: { x: -0.68, y: 0.58 }, wStartH: 0.06, wMidH: 0.04, windWeight: 1.35 },
        { startH: { x: 0.24, y: -0.18 }, ctrlH: { x: 0.34, y: 0.08 }, endH: { x: 0.28, y: 0.34 }, wStartH: 0.055, wMidH: 0.038, windWeight: 1.0 },
      ],
    },
    face: { eyeSlantDeg: -11, browAngleDeg: -15, jawSharpness: 0.98 },
    spring: { stiffness: 150, damping: 14, hairGain: 0.92, hemGain: 0.7 },
  },
  {
    id: 'celeste',
    name: 'Celeste',
    number: 10,
    team: 'HINATAZAKA',
    roleLabel: 'WS · S+',
    skillLabel: 'XUNG KÍCH TINH HÀ',
    gender: 'female',
    proportions: {
      unitH: 24,
      totalHeightH: 7.45,
      legRatio: 0.525,
      shoulderWidthH: 2.06,
      waistWidthH: 1.05,
      hipWidthH: 1.22,
      neckWidthH: 0.40,
      headWidthH: 0.82,
    },
    palette: {
      skinBase: '#FFE5DA',
      skinShadow: '#DAB0A8',
      skinDeepShadow: '#B27E84',
      hairBase: '#DAE6F5',
      hairShade: '#889EC2',
      hairHighlight: '#FFFFFF',
      jerseyBase: '#192A4A',
      jerseyShadow: '#101C33',
      jerseyAccent: '#6CE3FF',
      jerseyNumberColor: '#FFFFFF',
      shortsBase: '#12203A',
      shortsShadow: '#0B1426',
      kneePadBase: '#EFF4FA',
      kneePadShadow: '#C7D3E3',
      sockColor: '#FFFFFF',
      shoeUpper: '#F5F8FC',
      shoeAccent: '#1D4E89',
      shoeSole: '#94A8C4',
      inkDark: '#1A1D28',
      inkLit: '#3B5E8C',
      rimLight: '#8CF0FF',
      auraGlow: '#38D9FF',
      eyeIrisTop: '#083A6E',
      eyeIrisMid: '#00C8FF',
      eyeIrisGlow: '#BDF7FF',
    },
    hair: {
      crownOffsetH: -0.58,
      primarySpikes: [
        { baseOffset: { x: -0.34, y: -0.34 }, ctrlOffset: { x: -0.54, y: -0.36 }, tipOffset: { x: -0.64, y: -0.44 }, baseWidthH: 0.28, windWeight: 0.9, tone: 'base' },
        { baseOffset: { x: -0.14, y: -0.46 }, ctrlOffset: { x: -0.26, y: -0.62 }, tipOffset: { x: -0.32, y: -0.74 }, baseWidthH: 0.30, windWeight: 0.95, tone: 'highlight' },
        { baseOffset: { x: 0.08, y: -0.46 }, ctrlOffset: { x: 0.14, y: -0.62 }, tipOffset: { x: 0.26, y: -0.70 }, baseWidthH: 0.30, windWeight: 0.95, tone: 'highlight' },
        { baseOffset: { x: 0.26, y: -0.34 }, ctrlOffset: { x: 0.42, y: -0.38 }, tipOffset: { x: 0.48, y: -0.26 }, baseWidthH: 0.24, windWeight: 0.8, tone: 'base' },
        { baseOffset: { x: 0.18, y: -0.30 }, ctrlOffset: { x: 0.24, y: -0.12 }, tipOffset: { x: 0.18, y: 0.02 }, baseWidthH: 0.20, windWeight: 0.55, tone: 'highlight' },
        { baseOffset: { x: -0.06, y: -0.32 }, ctrlOffset: { x: -0.10, y: -0.14 }, tipOffset: { x: -0.18, y: 0.0 }, baseWidthH: 0.21, windWeight: 0.5, tone: 'base' },
        { baseOffset: { x: -0.26, y: -0.26 }, ctrlOffset: { x: -0.34, y: -0.02 }, tipOffset: { x: -0.34, y: 0.18 }, baseWidthH: 0.20, windWeight: 0.7, tone: 'shadow' },
      ],
      backSpikes: [
        { baseOffset: { x: -0.26, y: -0.14 }, ctrlOffset: { x: -0.60, y: 0.08 }, tipOffset: { x: -0.80, y: 0.46 }, baseWidthH: 0.34, windWeight: 1.35, tone: 'shadow' },
        { baseOffset: { x: -0.14, y: 0.06 }, ctrlOffset: { x: -0.46, y: 0.34 }, tipOffset: { x: -0.62, y: 0.72 }, baseWidthH: 0.30, windWeight: 1.45, tone: 'shadow' },
      ],
      secondaryStrands: [
        { startH: { x: -0.28, y: -0.08 }, ctrlH: { x: -0.58, y: 0.24 }, endH: { x: -0.76, y: 0.62 }, wStartH: 0.06, wMidH: 0.04, windWeight: 1.45 },
        { startH: { x: 0.22, y: -0.18 }, ctrlH: { x: 0.30, y: 0.08 }, endH: { x: 0.22, y: 0.32 }, wStartH: 0.055, wMidH: 0.038, windWeight: 1.0 },
      ],
    },
    face: { eyeSlantDeg: -10, browAngleDeg: -12, jawSharpness: 0.96 },
    spring: { stiffness: 145, damping: 13, hairGain: 0.95, hemGain: 0.7 },
  },
  {
    id: 'ren',
    name: 'Ren',
    number: 4,
    team: 'KUROGANE',
    roleLabel: 'MB · S',
    skillLabel: 'BỨC TƯỜNG THÉP',
    gender: 'male',
    proportions: {
      unitH: 24,
      totalHeightH: 7.5,
      legRatio: 0.52,
      shoulderWidthH: 2.15,
      waistWidthH: 1.12,
      hipWidthH: 1.26,
      neckWidthH: 0.48,
      headWidthH: 0.88,
    },
    palette: {
      skinBase: '#F6CEB2',
      skinShadow: '#D79E87',
      skinDeepShadow: '#B37366',
      hairBase: '#2E364A',
      hairShade: '#181C28',
      hairHighlight: '#62739A',
      jerseyBase: '#EEF3FA',
      jerseyShadow: '#C7D3E6',
      jerseyAccent: '#2563EB',
      jerseyNumberColor: '#1E293B',
      shortsBase: '#1B253D',
      shortsShadow: '#101728',
      kneePadBase: '#E9EEF6',
      kneePadShadow: '#BEC9DB',
      sockColor: '#FFFFFF',
      shoeUpper: '#F5F7FB',
      shoeAccent: '#2563EB',
      shoeSole: '#8FA2C2',
      inkDark: '#1A1D28',
      inkLit: '#3B4866',
      rimLight: '#CFE8FF',
      auraGlow: '#38D9FF',
      eyeIrisTop: '#0F254A',
      eyeIrisMid: '#38BDF8',
      eyeIrisGlow: '#E0F7FF',
    },
    hair: {
      crownOffsetH: -0.58,
      primarySpikes: [
        { baseOffset: { x: -0.34, y: -0.32 }, ctrlOffset: { x: -0.50, y: -0.44 }, tipOffset: { x: -0.56, y: -0.58 }, baseWidthH: 0.28, windWeight: 0.8, tone: 'base' },
        { baseOffset: { x: -0.12, y: -0.46 }, ctrlOffset: { x: -0.20, y: -0.64 }, tipOffset: { x: -0.18, y: -0.76 }, baseWidthH: 0.30, windWeight: 0.85, tone: 'highlight' },
        { baseOffset: { x: 0.12, y: -0.46 }, ctrlOffset: { x: 0.16, y: -0.64 }, tipOffset: { x: 0.26, y: -0.74 }, baseWidthH: 0.29, windWeight: 0.85, tone: 'highlight' },
        { baseOffset: { x: 0.30, y: -0.34 }, ctrlOffset: { x: 0.44, y: -0.44 }, tipOffset: { x: 0.50, y: -0.50 }, baseWidthH: 0.24, windWeight: 0.75, tone: 'base' },
        { baseOffset: { x: 0.20, y: -0.30 }, ctrlOffset: { x: 0.26, y: -0.16 }, tipOffset: { x: 0.20, y: -0.04 }, baseWidthH: 0.18, windWeight: 0.45, tone: 'highlight' },
        { baseOffset: { x: -0.06, y: -0.32 }, ctrlOffset: { x: -0.08, y: -0.16 }, tipOffset: { x: -0.14, y: -0.03 }, baseWidthH: 0.20, windWeight: 0.45, tone: 'base' },
      ],
      backSpikes: [
        { baseOffset: { x: -0.30, y: -0.12 }, ctrlOffset: { x: -0.44, y: -0.08 }, tipOffset: { x: -0.54, y: 0.04 }, baseWidthH: 0.24, windWeight: 0.9, tone: 'shadow' },
      ],
      secondaryStrands: [
        { startH: { x: -0.24, y: -0.42 }, ctrlH: { x: -0.38, y: -0.62 }, endH: { x: -0.46, y: -0.76 }, wStartH: 0.055, wMidH: 0.038, windWeight: 1.0 },
        { startH: { x: 0.24, y: -0.32 }, ctrlH: { x: 0.34, y: -0.10 }, endH: { x: 0.28, y: 0.10 }, wStartH: 0.05, wMidH: 0.035, windWeight: 0.8 },
      ],
    },
    face: { eyeSlantDeg: -8, browAngleDeg: -14, jawSharpness: 1.02 },
    spring: { stiffness: 180, damping: 17, hairGain: 0.65, hemGain: 0.6 },
  },
  {
    id: 'kuro',
    name: 'Kuro',
    number: 7,
    team: 'KUROGANE',
    roleLabel: 'WS · A+',
    skillLabel: 'CẮT CHÉO ĐÊM ĐEN',
    gender: 'male',
    proportions: {
      unitH: 24,
      totalHeightH: 7.36,
      legRatio: 0.52,
      shoulderWidthH: 2.08,
      waistWidthH: 1.1,
      hipWidthH: 1.24,
      neckWidthH: 0.46,
      headWidthH: 0.85,
    },
    palette: {
      skinBase: '#F7CBAE',
      skinShadow: '#D79D86',
      skinDeepShadow: '#B17168',
      hairBase: '#33394A',
      hairShade: '#191D29',
      hairHighlight: '#6C7A99',
      jerseyBase: '#EEF3FA',
      jerseyShadow: '#C7D3E6',
      jerseyAccent: '#1D4ED8',
      jerseyNumberColor: '#1E293B',
      shortsBase: '#1C263D',
      shortsShadow: '#111828',
      kneePadBase: '#EBEFF6',
      kneePadShadow: '#C2CCE0',
      sockColor: '#FFFFFF',
      shoeUpper: '#F5F7FB',
      shoeAccent: '#1D4ED8',
      shoeSole: '#94A3B8',
      inkDark: '#1A1D28',
      inkLit: '#3F4A66',
      rimLight: '#E0F2FE',
      auraGlow: '#60A5FA',
      eyeIrisTop: '#1E293B',
      eyeIrisMid: '#60A5FA',
      eyeIrisGlow: '#DBEAFE',
    },
    hair: {
      crownOffsetH: -0.58,
      primarySpikes: [
        { baseOffset: { x: -0.34, y: -0.34 }, ctrlOffset: { x: -0.52, y: -0.36 }, tipOffset: { x: -0.62, y: -0.42 }, baseWidthH: 0.27, windWeight: 0.85, tone: 'base' },
        { baseOffset: { x: -0.16, y: -0.46 }, ctrlOffset: { x: -0.28, y: -0.60 }, tipOffset: { x: -0.38, y: -0.70 }, baseWidthH: 0.29, windWeight: 0.9, tone: 'highlight' },
        { baseOffset: { x: 0.08, y: -0.46 }, ctrlOffset: { x: 0.12, y: -0.62 }, tipOffset: { x: 0.20, y: -0.72 }, baseWidthH: 0.28, windWeight: 0.9, tone: 'highlight' },
        { baseOffset: { x: 0.26, y: -0.34 }, ctrlOffset: { x: 0.42, y: -0.38 }, tipOffset: { x: 0.50, y: -0.30 }, baseWidthH: 0.24, windWeight: 0.75, tone: 'base' },
        { baseOffset: { x: 0.18, y: -0.32 }, ctrlOffset: { x: 0.20, y: -0.12 }, tipOffset: { x: 0.10, y: 0.02 }, baseWidthH: 0.24, windWeight: 0.55, tone: 'base' },
        { baseOffset: { x: -0.12, y: -0.30 }, ctrlOffset: { x: -0.20, y: -0.14 }, tipOffset: { x: -0.26, y: 0.02 }, baseWidthH: 0.21, windWeight: 0.5, tone: 'shadow' },
      ],
      backSpikes: [
        { baseOffset: { x: -0.30, y: -0.12 }, ctrlOffset: { x: -0.48, y: -0.02 }, tipOffset: { x: -0.58, y: 0.14 }, baseWidthH: 0.25, windWeight: 0.95, tone: 'shadow' },
      ],
      secondaryStrands: [
        { startH: { x: 0.12, y: -0.28 }, ctrlH: { x: 0.18, y: -0.04 }, endH: { x: 0.08, y: 0.18 }, wStartH: 0.055, wMidH: 0.038, windWeight: 0.9 },
        { startH: { x: -0.24, y: -0.40 }, ctrlH: { x: -0.40, y: -0.58 }, endH: { x: -0.50, y: -0.70 }, wStartH: 0.055, wMidH: 0.038, windWeight: 1.05 },
      ],
    },
    face: { eyeSlantDeg: -10, browAngleDeg: -13, jawSharpness: 1.0 },
    spring: { stiffness: 165, damping: 15, hairGain: 0.75, hemGain: 0.65 },
  },
  {
    id: 'daiki',
    name: 'Daiki',
    number: 2,
    team: 'KUROGANE',
    roleLabel: 'L/S · A',
    skillLabel: 'PHẢN CÔNG THẦN TỐC',
    gender: 'male',
    proportions: {
      unitH: 24,
      totalHeightH: 7.22,
      legRatio: 0.518,
      shoulderWidthH: 2.02,
      waistWidthH: 1.1,
      hipWidthH: 1.24,
      neckWidthH: 0.44,
      headWidthH: 0.84,
    },
    palette: {
      skinBase: '#FAD2B6',
      skinShadow: '#DCA289',
      skinDeepShadow: '#B8766A',
      hairBase: '#63483F',
      hairShade: '#36241F',
      hairHighlight: '#9C7567',
      jerseyBase: '#DCE7F7',
      jerseyShadow: '#B1C4E2',
      jerseyAccent: '#0D9488',
      jerseyNumberColor: '#134E4A',
      shortsBase: '#1B253B',
      shortsShadow: '#101728',
      kneePadBase: '#EDF2F7',
      kneePadShadow: '#C3CEDE',
      sockColor: '#FFFFFF',
      shoeUpper: '#F5F8FB',
      shoeAccent: '#0F766E',
      shoeSole: '#94A3B8',
      inkDark: '#1A1D28',
      inkLit: '#4A3A35',
      rimLight: '#CCFBF1',
      auraGlow: '#2DD4BF',
      eyeIrisTop: '#134E4A',
      eyeIrisMid: '#14B8A6',
      eyeIrisGlow: '#99F6E4',
    },
    hair: {
      crownOffsetH: -0.58,
      primarySpikes: [
        { baseOffset: { x: -0.32, y: -0.34 }, ctrlOffset: { x: -0.50, y: -0.40 }, tipOffset: { x: -0.56, y: -0.50 }, baseWidthH: 0.25, windWeight: 0.85, tone: 'base' },
        { baseOffset: { x: -0.10, y: -0.46 }, ctrlOffset: { x: -0.16, y: -0.60 }, tipOffset: { x: -0.10, y: -0.72 }, baseWidthH: 0.28, windWeight: 0.9, tone: 'highlight' },
        { baseOffset: { x: 0.14, y: -0.44 }, ctrlOffset: { x: 0.24, y: -0.58 }, tipOffset: { x: 0.38, y: -0.64 }, baseWidthH: 0.27, windWeight: 0.9, tone: 'highlight' },
        { baseOffset: { x: 0.28, y: -0.32 }, ctrlOffset: { x: 0.44, y: -0.34 }, tipOffset: { x: 0.50, y: -0.22 }, baseWidthH: 0.22, windWeight: 0.8, tone: 'base' },
        { baseOffset: { x: 0.14, y: -0.30 }, ctrlOffset: { x: 0.20, y: -0.14 }, tipOffset: { x: 0.16, y: -0.02 }, baseWidthH: 0.18, windWeight: 0.45, tone: 'highlight' },
        { baseOffset: { x: -0.12, y: -0.30 }, ctrlOffset: { x: -0.16, y: -0.14 }, tipOffset: { x: -0.22, y: -0.02 }, baseWidthH: 0.19, windWeight: 0.45, tone: 'base' },
      ],
      backSpikes: [
        { baseOffset: { x: -0.28, y: -0.12 }, ctrlOffset: { x: -0.44, y: -0.04 }, tipOffset: { x: -0.52, y: 0.10 }, baseWidthH: 0.22, windWeight: 0.9, tone: 'shadow' },
      ],
      secondaryStrands: [
        { startH: { x: 0.04, y: -0.44 }, ctrlH: { x: 0.20, y: -0.60 }, endH: { x: 0.36, y: -0.68 }, wStartH: 0.055, wMidH: 0.038, windWeight: 1.1 },
        { startH: { x: -0.26, y: -0.20 }, ctrlH: { x: -0.34, y: 0.0 }, endH: { x: -0.32, y: 0.16 }, wStartH: 0.05, wMidH: 0.035, windWeight: 0.85 },
      ],
    },
    face: { eyeSlantDeg: -7, browAngleDeg: -11, jawSharpness: 0.98 },
    spring: { stiffness: 165, damping: 15, hairGain: 0.72, hemGain: 0.65 },
  },
];

export function getManhwaCharacterSpec(id: ManhwaCharacterId): ManhwaCharacterSpec {
  return MANHWA_CHARACTER_ROSTER.find((c) => c.id === id) ?? MANHWA_CHARACTER_ROSTER[0];
}

export const MANHWA_POSE_META: readonly { id: ManhwaPoseId; label: string; desc: string }[] = [
  { id: 'idle', label: 'Đứng thủ', desc: 'Thế thủ cân bằng, vai mở tự nhiên' },
  { id: 'run', label: 'Chạy đà', desc: 'Đổ thân lao tới, tay đánh đà' },
  { id: 'jump', label: 'Bật nhảy', desc: 'Rướn thân thẳng đứng kéo dãn' },
  { id: 'spike_windup', label: 'Vung tay', desc: 'Dáng bật đập mẫu: tay trước vươn, tay sau co' },
  { id: 'spike_swing', label: 'Đập bóng', desc: 'Quất tay hết tầm, vặn hông cực đại' },
  { id: 'block', label: 'Chắn lưới', desc: 'Hai tay vươn khóa trên đỉnh lưới' },
  { id: 'dive', label: 'Bay cứu', desc: 'Lao ngang sát sàn cứu bóng' },
];

export interface ManhwaSpringState {
  hairAngle: number;
  hairVel: number;
  hemAngle: number;
  hemVel: number;
}

export function createManhwaSpringState(): ManhwaSpringState {
  return { hairAngle: 0, hairVel: 0, hemAngle: 0, hemVel: 0 };
}

export function stepManhwaSpring(
  spring: ManhwaSpringState,
  spec: ManhwaCharacterSpec,
  vx: number,
  vy: number,
  dt: number
): void {
  const safeDt = Math.max(0.001, Math.min(0.05, dt));
  const targetHair = clamp((-vx * 0.00028 + vy * 0.00014) * spec.spring.hairGain, -0.34, 0.34);
  const targetHem = clamp((-vx * 0.00022 + vy * 0.00012) * spec.spring.hemGain, -0.26, 0.26);

  const k = spec.spring.stiffness;
  const c = spec.spring.damping;

  const hairAcc = (targetHair - spring.hairAngle) * k - spring.hairVel * c;
  spring.hairVel += hairAcc * safeDt;
  spring.hairAngle += spring.hairVel * safeDt;

  const hemAcc = (targetHem - spring.hemAngle) * (k * 0.85) - spring.hemVel * (c * 0.92);
  spring.hemVel += hemAcc * safeDt;
  spring.hemAngle += spring.hemVel * safeDt;
}

export interface ManhwaDrawOptions {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly facing: 1 | -1;
  readonly mode: ManhwaLodMode;
  readonly pose: ManhwaPoseId;
  readonly vx: number;
  readonly vy: number;
  readonly clockSec: number;
  readonly eyeTrail?: number;
  readonly chromaticEnabled?: boolean;
  readonly isReflection?: boolean;
  readonly showProportionOverlay?: boolean;
  readonly springState?: ManhwaSpringState;
  readonly leanOverrideRad?: number;
}

export interface VelocityDeformation {
  readonly stretch: number;
  readonly skewX: number;
  readonly skewY: number;
}

export function computeVelocityDeformation(
  vx: number,
  vy: number,
  facing: 1 | -1
): VelocityDeformation {
  const speed = Math.hypot(vx, vy);
  const verticalDominance = clamp(Math.abs(vy) / Math.max(200, speed), 0.3, 1.0);
  // Subtle natural athletic stretch (0..6.5%) so joints never look distorted
  const stretch = clamp((speed / 6000) * verticalDominance, 0, 0.065);
  const localVx = vx * facing;
  const skewX = clamp(-localVx / 11000, -0.09, 0.09);
  const skewY = clamp(vy / 16000, -0.035, 0.035);
  return { stretch, skewX, skewY };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

// ---------------------------------------------------------------------------
// 1. SUBTLE THIN INK OUTLINE + SMOOTH CURVE HELPERS
// ---------------------------------------------------------------------------

function strokeThinOutline(
  ctx: CanvasRenderingContext2D,
  H: number,
  color: string,
  factor = 1.0,
  alpha = 0.82
): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.8, H * 0.044 * factor);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

function fillTaperedBezier(
  ctx: CanvasRenderingContext2D,
  p0: Vec2,
  ctrl: Vec2,
  p2: Vec2,
  wStart: number,
  wMid: number,
  wEnd: number,
  color: string,
  steps = 8
): void {
  const left: Vec2[] = [];
  const right: Vec2[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const omt = 1 - t;
    const px = omt * omt * p0.x + 2 * omt * t * ctrl.x + t * t * p2.x;
    const py = omt * omt * p0.y + 2 * omt * t * ctrl.y + t * t * p2.y;

    let tx = 2 * omt * (ctrl.x - p0.x) + 2 * t * (p2.x - ctrl.x);
    let ty = 2 * omt * (ctrl.y - p0.y) + 2 * t * (p2.y - ctrl.y);
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;

    const w =
      t < 0.5
        ? wStart + (wMid - wStart) * (t * 2)
        : wMid + (wEnd - wMid) * ((t - 0.5) * 2);
    const hw = Math.max(0, w * 0.5);

    left.push({ x: px + nx * hw, y: py + ny * hw });
    right.push({ x: px - nx * hw, y: py - ny * hw });
  }

  ctx.beginPath();
  ctx.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < left.length; i++) ctx.lineTo(left[i].x, left[i].y);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawCleanHairLock(
  ctx: CanvasRenderingContext2D,
  H: number,
  spike: HairSpikeSpec,
  windAngleRad: number,
  pal: ManhwaCharacterSpec['palette'],
  isReflection: boolean,
  isBackLayer: boolean
): void {
  const bx = spike.baseOffset.x * H;
  const by = spike.baseOffset.y * H;

  const swing = windAngleRad * spike.windWeight;
  const cosS = Math.cos(swing);
  const sinS = Math.sin(swing);
  const rotPt = (dx: number, dy: number): Vec2 => ({
    x: bx + dx * cosS - dy * sinS,
    y: by + dx * sinS + dy * cosS,
  });

  const ctrl = rotPt((spike.ctrlOffset.x - spike.baseOffset.x) * H, (spike.ctrlOffset.y - spike.baseOffset.y) * H);
  const tip = rotPt((spike.tipOffset.x - spike.baseOffset.x) * H, (spike.tipOffset.y - spike.baseOffset.y) * H);

  const dirX = tip.x - bx;
  const dirY = tip.y - by;
  const len = Math.hypot(dirX, dirY) || 1;
  const nx = -dirY / len;
  const ny = dirX / len;
  const hw = spike.baseWidthH * H * 0.52;

  const pLeft: Vec2 = { x: bx + nx * hw, y: by + ny * hw };
  const pRight: Vec2 = { x: bx - nx * hw, y: by - ny * hw };
  const ctrlLeft: Vec2 = { x: ctrl.x + nx * hw * 0.48, y: ctrl.y + ny * hw * 0.48 };
  const ctrlRight: Vec2 = { x: ctrl.x - nx * hw * 0.48, y: ctrl.y - ny * hw * 0.48 };

  const traceLock = () => {
    ctx.beginPath();
    ctx.moveTo(pLeft.x, pLeft.y);
    ctx.quadraticCurveTo(ctrlLeft.x, ctrlLeft.y, tip.x, tip.y);
    ctx.quadraticCurveTo(ctrlRight.x, ctrlRight.y, pRight.x, pRight.y);
    ctx.closePath();
  };

  const lockColor = isBackLayer
    ? pal.hairShade
    : spike.tone === 'highlight'
    ? pal.hairHighlight
    : spike.tone === 'shadow'
    ? pal.hairShade
    : pal.hairBase;

  traceLock();
  ctx.fillStyle = lockColor;
  ctx.fill();

  if (!isReflection) {
    // Soft underside cel plane clipped cleanly inside lock
    if (!isBackLayer && spike.tone !== 'shadow') {
      ctx.save();
      traceLock();
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
      ctx.lineTo(pRight.x - nx * hw, pRight.y - ny * hw);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.closePath();
      ctx.fillStyle = spike.tone === 'highlight' ? pal.hairBase : pal.hairShade;
      ctx.fill();
      ctx.restore();
    }

    // Subtle thin dark contour on outer edges of lock (never thick needle blobs)
    ctx.beginPath();
    ctx.moveTo(pLeft.x, pLeft.y);
    ctx.quadraticCurveTo(ctrlLeft.x, ctrlLeft.y, tip.x, tip.y);
    ctx.quadraticCurveTo(ctrlRight.x, ctrlRight.y, pRight.x, pRight.y);
    strokeThinOutline(ctx, H, pal.inkDark, 0.72, 0.55);
  }
}

// ---------------------------------------------------------------------------
// 2. POSE KINEMATICS (NATURAL VOLLEYBALL ATHLETE RHYTHM)
// ---------------------------------------------------------------------------

interface PoseAngles {
  readonly torsoLean: number;
  readonly waistTwistShiftX: number;
  readonly frontThigh: number;
  readonly frontKneeBend: number;
  readonly backThigh: number;
  readonly backKneeBend: number;
  readonly frontUpperArm: number;
  readonly frontElbowBend: number;
  readonly backUpperArm: number;
  readonly backElbowBend: number;
  readonly headTilt: number;
}

function getPoseAngles(pose: ManhwaPoseId, clockSec: number): PoseAngles {
  // Convention in facing=+1 space (x = forward, y = down):
  // angle = 0 -> straight down (+y); angle > 0 -> forward (+x); angle < 0 -> backward (-x).
  // +/- PI -> straight up (-y).
  const breath = Math.sin(clockSec * 4.2) * 0.015;
  switch (pose) {
    case 'run':
      return {
        torsoLean: 0.20,
        waistTwistShiftX: 0.05,
        frontThigh: 0.52,
        frontKneeBend: 0.62,
        backThigh: -0.44,
        backKneeBend: 0.82,
        frontUpperArm: -0.58,
        frontElbowBend: 1.05,
        backUpperArm: 0.64,
        backElbowBend: 0.96,
        headTilt: -0.10,
      };
    case 'jump':
      return {
        torsoLean: -0.08,
        waistTwistShiftX: 0.03,
        frontThigh: 0.28,
        frontKneeBend: 0.58,
        backThigh: -0.24,
        backKneeBend: 0.68,
        frontUpperArm: 2.52,
        frontElbowBend: 0.22,
        backUpperArm: 2.24,
        backElbowBend: 0.34,
        headTilt: -0.12,
      };
    case 'spike_windup':
      // Matches reference volleyball spiker photo: arched chest, looking up-forward,
      // front guide arm sweeping smoothly up-forward, back hitting arm lifted & cocked.
      return {
        torsoLean: -0.17,
        waistTwistShiftX: 0.03,
        frontThigh: 0.28,
        frontKneeBend: 0.62,
        backThigh: -0.52,
        backKneeBend: 0.56,
        frontUpperArm: 2.12,
        frontElbowBend: 0.04,
        backUpperArm: -1.86,
        backElbowBend: -2.02,
        headTilt: -0.22,
      };
    case 'spike_swing':
      return {
        torsoLean: 0.24,
        waistTwistShiftX: 0.06,
        frontThigh: 0.42,
        frontKneeBend: 0.44,
        backThigh: -0.22,
        backKneeBend: 0.62,
        frontUpperArm: 1.62,
        frontElbowBend: 0.14,
        backUpperArm: -0.76,
        backElbowBend: 0.62,
        headTilt: -0.10,
      };
    case 'block':
      return {
        torsoLean: -0.04,
        waistTwistShiftX: 0.02,
        frontThigh: 0.14,
        frontKneeBend: 0.26,
        backThigh: -0.16,
        backKneeBend: 0.30,
        frontUpperArm: 2.88,
        frontElbowBend: 0.10,
        backUpperArm: 2.68,
        backElbowBend: 0.14,
        headTilt: -0.10,
      };
    case 'dive':
      return {
        torsoLean: 0.56,
        waistTwistShiftX: 0.08,
        frontThigh: -0.48,
        frontKneeBend: 0.34,
        backThigh: -0.78,
        backKneeBend: 0.22,
        frontUpperArm: 1.24,
        frontElbowBend: 0.08,
        backUpperArm: -0.72,
        backElbowBend: 0.36,
        headTilt: -0.32,
      };
    case 'idle':
    default:
      return {
        torsoLean: 0.05 + breath,
        waistTwistShiftX: 0.02,
        frontThigh: 0.18,
        frontKneeBend: 0.22,
        backThigh: -0.18,
        backKneeBend: 0.18,
        frontUpperArm: -0.22 + breath,
        frontElbowBend: 0.42,
        backUpperArm: 0.24,
        backElbowBend: 0.36,
        headTilt: -0.04,
      };
  }
}

// ---------------------------------------------------------------------------
// 3. CONTINUOUS SMOOTH LIMBS + SLEEVES + KNEE PADS + PRO VOLLEYBALL SHOES
// ---------------------------------------------------------------------------

interface ContinuousLimbResult {
  readonly p1: Vec2;
  readonly mid: Vec2;
  readonly p2: Vec2;
  readonly u1: Vec2;
  readonly u2: Vec2;
  readonly dirEnd: Vec2;
}

/**
 * Traces and fills a single continuous smooth limb contour across (p1 -> mid -> p2)
 * using quadratic joint rounding at the elbow/knee and smooth cel-shading via clip().
 */
function drawContinuousLimb(
  ctx: CanvasRenderingContext2D,
  p1: Vec2,
  mid: Vec2,
  p2: Vec2,
  wStart: number,
  wMid: number,
  wEnd: number,
  baseColor: string,
  shadowColor: string,
  inkColor: string,
  isReflection: boolean,
  H: number
): ContinuousLimbResult {
  const v1x = mid.x - p1.x;
  const v1y = mid.y - p1.y;
  const l1 = Math.hypot(v1x, v1y) || 1;
  const u1x = v1x / l1;
  const u1y = v1y / l1;
  const n1x = -u1y;
  const n1y = u1x;

  const v2x = p2.x - mid.x;
  const v2y = p2.y - mid.y;
  const l2 = Math.hypot(v2x, v2y) || 1;
  const u2x = v2x / l2;
  const u2y = v2y / l2;
  const n2x = -u2y;
  const n2y = u2x;

  // Determine bend direction cleanly so acute elbow/knee bends NEVER pinch or invert
  const diffX = u1x - u2x;
  const diffY = u1y - u2y;
  const diffLen = Math.hypot(diffX, diffY);
  const isNearlyStraight = diffLen < 0.08;
  const outX = isNearlyStraight ? n1x : diffX / diffLen;
  const outY = isNearlyStraight ? n1y : diffY / diffLen;
  const fIsOuter = !isNearlyStraight && n1x * outX + n1y * outY > 0;
  const bIsOuter = !isNearlyStraight && -n1x * outX + -n1y * outY > 0;

  const f1 = { x: p1.x + n1x * wStart, y: p1.y + n1y * wStart };
  const fUpperBulge = {
    x: p1.x + v1x * 0.38 + n1x * (wStart * 0.6 + wMid * 0.44),
    y: p1.y + v1y * 0.38 + n1y * (wStart * 0.6 + wMid * 0.44),
  };
  const fForeBulge = {
    x: mid.x + v2x * 0.34 + n2x * (wMid * 0.7 + wEnd * 0.38),
    y: mid.y + v2y * 0.34 + n2y * (wMid * 0.7 + wEnd * 0.38),
  };
  const fEnd = { x: p2.x + n2x * wEnd, y: p2.y + n2y * wEnd };

  const bEnd = { x: p2.x - n2x * wEnd, y: p2.y - n2y * wEnd };
  const bForeBulge = {
    x: mid.x + v2x * 0.34 - n2x * (wMid * 0.66 + wEnd * 0.36),
    y: mid.y + v2y * 0.34 - n2y * (wMid * 0.66 + wEnd * 0.36),
  };
  const bUpperBulge = {
    x: p1.x + v1x * 0.38 - n1x * (wStart * 0.56 + wMid * 0.42),
    y: p1.y + v1y * 0.38 - n1y * (wStart * 0.56 + wMid * 0.42),
  };
  const b1 = { x: p1.x - n1x * wStart, y: p1.y - n1y * wStart };

  const fJoint1 = { x: mid.x + n1x * wMid, y: mid.y + n1y * wMid };
  const fJoint2 = { x: mid.x + n2x * wMid, y: mid.y + n2y * wMid };
  const fOuterApex = { x: mid.x + outX * wMid * 1.18, y: mid.y + outY * wMid * 1.18 };
  const fInnerCrease = { x: mid.x - outX * wMid * 0.62, y: mid.y - outY * wMid * 0.62 };

  const bJoint1 = { x: mid.x - n1x * wMid, y: mid.y - n1y * wMid };
  const bJoint2 = { x: mid.x - n2x * wMid, y: mid.y - n2y * wMid };
  const bOuterApex = { x: mid.x + outX * wMid * 1.18, y: mid.y + outY * wMid * 1.18 };
  const bInnerCrease = { x: mid.x - outX * wMid * 0.62, y: mid.y - outY * wMid * 0.62 };

  const traceLimb = () => {
    ctx.beginPath();
    ctx.moveTo(f1.x, f1.y);
    if (isNearlyStraight) {
      ctx.quadraticCurveTo(fUpperBulge.x, fUpperBulge.y, fJoint1.x, fJoint1.y);
      ctx.quadraticCurveTo(fForeBulge.x, fForeBulge.y, fEnd.x, fEnd.y);
    } else if (fIsOuter) {
      ctx.quadraticCurveTo(fUpperBulge.x, fUpperBulge.y, fJoint1.x, fJoint1.y);
      ctx.quadraticCurveTo(fOuterApex.x, fOuterApex.y, fJoint2.x, fJoint2.y);
      ctx.quadraticCurveTo(fForeBulge.x, fForeBulge.y, fEnd.x, fEnd.y);
    } else {
      ctx.quadraticCurveTo(fUpperBulge.x, fUpperBulge.y, fInnerCrease.x, fInnerCrease.y);
      ctx.quadraticCurveTo(fForeBulge.x, fForeBulge.y, fEnd.x, fEnd.y);
    }

    ctx.lineTo(bEnd.x, bEnd.y);

    if (isNearlyStraight) {
      ctx.quadraticCurveTo(bForeBulge.x, bForeBulge.y, bJoint1.x, bJoint1.y);
      ctx.quadraticCurveTo(bUpperBulge.x, bUpperBulge.y, b1.x, b1.y);
    } else if (bIsOuter) {
      ctx.quadraticCurveTo(bForeBulge.x, bForeBulge.y, bJoint2.x, bJoint2.y);
      ctx.quadraticCurveTo(bOuterApex.x, bOuterApex.y, bJoint1.x, bJoint1.y);
      ctx.quadraticCurveTo(bUpperBulge.x, bUpperBulge.y, b1.x, b1.y);
    } else {
      ctx.quadraticCurveTo(bForeBulge.x, bForeBulge.y, bInnerCrease.x, bInnerCrease.y);
      ctx.quadraticCurveTo(bUpperBulge.x, bUpperBulge.y, b1.x, b1.y);
    }
    ctx.closePath();
  };

  traceLimb();
  ctx.fillStyle = baseColor;
  ctx.fill();

  if (!isReflection) {
    ctx.save();
    traceLimb();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(mid.x, mid.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(bEnd.x - n2x * wEnd * 2.4, bEnd.y - n2y * wEnd * 2.4);
    ctx.lineTo(mid.x - (n1x + n2x) * wMid * 2.2, mid.y - (n1y + n2y) * wMid * 2.2);
    ctx.lineTo(b1.x - n1x * wStart * 2.4, b1.y - n1y * wStart * 2.4);
    ctx.closePath();
    ctx.fillStyle = shadowColor;
    ctx.fill();
    ctx.restore();

    traceLimb();
    strokeThinOutline(ctx, H, inkColor, 0.88, 0.76);
  }

  return {
    p1,
    mid,
    p2,
    u1: { x: u1x, y: u1y },
    u2: { x: u2x, y: u2y },
    dirEnd: { x: u2x, y: u2y },
  };
}

function drawAnimeOpenHand(
  ctx: CanvasRenderingContext2D,
  wrist: Vec2,
  dir: Vec2,
  H: number,
  skin: string,
  skinShadow: string,
  inkColor: string,
  isBack: boolean,
  isReflection: boolean
): void {
  const ux = dir.x;
  const uy = dir.y;
  const nx = -uy;
  const ny = ux;

  // Palm + splayed thumb + sculpted slender fingers matching reference spiker hand
  const handPts: Vec2[] = [
    { x: wrist.x + nx * H * 0.088, y: wrist.y + ny * H * 0.088 },
    // Thumb splayed naturally forward/out
    { x: wrist.x + ux * H * 0.18 + nx * H * 0.19, y: wrist.y + uy * H * 0.18 + ny * H * 0.19 },
    { x: wrist.x + ux * H * 0.29 + nx * H * 0.22, y: wrist.y + uy * H * 0.29 + ny * H * 0.22 },
    { x: wrist.x + ux * H * 0.24 + nx * H * 0.11, y: wrist.y + uy * H * 0.24 + ny * H * 0.11 },
    // Index finger
    { x: wrist.x + ux * H * 0.44 + nx * H * 0.085, y: wrist.y + uy * H * 0.44 + ny * H * 0.085 },
    // Middle finger tip
    { x: wrist.x + ux * H * 0.48 + nx * H * 0.015, y: wrist.y + uy * H * 0.48 + ny * H * 0.015 },
    // Ring / pinky edge
    { x: wrist.x + ux * H * 0.41 - nx * H * 0.068, y: wrist.y + uy * H * 0.41 - ny * H * 0.068 },
    { x: wrist.x + ux * H * 0.22 - nx * H * 0.095, y: wrist.y + uy * H * 0.22 - ny * H * 0.095 },
    { x: wrist.x - nx * H * 0.085, y: wrist.y - ny * H * 0.085 },
  ];

  const traceHand = () => {
    ctx.beginPath();
    ctx.moveTo(handPts[0].x, handPts[0].y);
    for (let i = 1; i < handPts.length; i++) {
      ctx.lineTo(handPts[i].x, handPts[i].y);
    }
    ctx.closePath();
  };

  traceHand();
  ctx.fillStyle = skin;
  ctx.fill();

  if (!isReflection) {
    if (!isBack) {
      ctx.save();
      traceHand();
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(wrist.x, wrist.y);
      ctx.lineTo(handPts[5].x, handPts[5].y);
      ctx.lineTo(handPts[6].x - nx * H * 0.1, handPts[6].y - ny * H * 0.1);
      ctx.lineTo(handPts[8].x - nx * H * 0.1, handPts[8].y - ny * H * 0.1);
      ctx.closePath();
      ctx.fillStyle = skinShadow;
      ctx.fill();
      ctx.restore();
    }

    traceHand();
    strokeThinOutline(ctx, H, inkColor, 0.78, 0.72);
  }
}

function drawShortJerseySleeve(
  ctx: CanvasRenderingContext2D,
  shoulder: Vec2,
  elbow: Vec2,
  H: number,
  pal: ManhwaCharacterSpec['palette'],
  isBack: boolean,
  isReflection: boolean
): void {
  const dx = elbow.x - shoulder.x;
  const dy = elbow.y - shoulder.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const sleeveLen = len * 0.44;
  const topW = H * 0.265;
  const cuffW = H * 0.235;

  const p0 = { x: shoulder.x - ux * H * 0.08 + nx * topW, y: shoulder.y - uy * H * 0.08 + ny * topW };
  const p1 = { x: shoulder.x + ux * sleeveLen + nx * cuffW, y: shoulder.y + uy * sleeveLen + ny * cuffW };
  const p2 = { x: shoulder.x + ux * sleeveLen - nx * cuffW, y: shoulder.y + uy * sleeveLen - ny * cuffW };
  const p3 = { x: shoulder.x - ux * H * 0.08 - nx * topW, y: shoulder.y - uy * H * 0.08 - ny * topW };

  const traceSleeve = () => {
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.quadraticCurveTo(
      shoulder.x + ux * (sleeveLen + H * 0.03),
      shoulder.y + uy * (sleeveLen + H * 0.03),
      p2.x,
      p2.y
    );
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
  };

  traceSleeve();
  ctx.fillStyle = isBack ? pal.jerseyShadow : pal.jerseyBase;
  ctx.fill();

  if (!isReflection) {
    ctx.save();
    traceSleeve();
    ctx.clip();
    // Cel-shade lower fold of sleeve
    ctx.beginPath();
    ctx.moveTo(shoulder.x - ux * H * 0.1, shoulder.y - uy * H * 0.1);
    ctx.lineTo(shoulder.x + ux * (sleeveLen + H * 0.1), shoulder.y + uy * (sleeveLen + H * 0.1));
    ctx.lineTo(p2.x - nx * H * 0.2, p2.y - ny * H * 0.2);
    ctx.lineTo(p3.x - nx * H * 0.2, p3.y - ny * H * 0.2);
    ctx.closePath();
    ctx.fillStyle = pal.jerseyShadow;
    ctx.fill();

    // Clean raglan shoulder trim piping
    ctx.beginPath();
    ctx.moveTo(p0.x - nx * H * 0.04, p0.y - ny * H * 0.04);
    ctx.lineTo(p3.x + nx * H * 0.04, p3.y + ny * H * 0.04);
    ctx.strokeStyle = pal.jerseyAccent;
    ctx.lineWidth = Math.max(1.2, H * 0.045);
    ctx.stroke();
    ctx.restore();

    traceSleeve();
    strokeThinOutline(ctx, H, pal.inkDark, 0.85, 0.78);
  }
}

function drawAthleticLeg(
  ctx: CanvasRenderingContext2D,
  hip: Vec2,
  thighAngle: number,
  kneeBend: number,
  thighLen: number,
  calfLen: number,
  H: number,
  pal: ManhwaCharacterSpec['palette'],
  isBack: boolean,
  isReflection: boolean
): void {
  const knee: Vec2 = {
    x: hip.x + Math.sin(thighAngle) * thighLen,
    y: hip.y + Math.cos(thighAngle) * thighLen,
  };
  const calfAngle = thighAngle - kneeBend;
  const ankle: Vec2 = {
    x: knee.x + Math.sin(calfAngle) * calfLen,
    y: knee.y + Math.cos(calfAngle) * calfLen,
  };

  const skin = isBack ? pal.skinShadow : pal.skinBase;
  const skinShade = isBack ? pal.skinDeepShadow : pal.skinShadow;

  // 1. Continuous smooth leg silhouette (thigh -> knee -> calf -> ankle)
  drawContinuousLimb(
    ctx,
    hip,
    knee,
    ankle,
    H * 0.265,
    H * 0.172,
    H * 0.105,
    skin,
    skinShade,
    pal.inkDark,
    isReflection,
    H
  );

  // 2. Mid-crew volleyball sock on lower 35% of calf
  const dx = ankle.x - knee.x;
  const dy = ankle.y - knee.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const sockTop: Vec2 = { x: knee.x + dx * 0.64, y: knee.y + dy * 0.64 };
  const sockBot: Vec2 = { x: ankle.x + ux * H * 0.05, y: ankle.y + uy * H * 0.05 };
  const traceSock = () => {
    ctx.beginPath();
    ctx.moveTo(sockTop.x + nx * H * 0.135, sockTop.y + ny * H * 0.135);
    ctx.lineTo(sockBot.x + nx * H * 0.114, sockBot.y + ny * H * 0.114);
    ctx.lineTo(sockBot.x - nx * H * 0.114, sockBot.y - ny * H * 0.114);
    ctx.lineTo(sockTop.x - nx * H * 0.13, sockTop.y - ny * H * 0.13);
    ctx.closePath();
  };
  traceSock();
  ctx.fillStyle = isBack ? '#D2DAE6' : pal.sockColor;
  ctx.fill();

  if (!isReflection) {
    ctx.save();
    traceSock();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockBot.x, sockBot.y);
    ctx.lineTo(sockBot.x - nx * H * 0.3, sockBot.y - ny * H * 0.3);
    ctx.lineTo(sockTop.x - nx * H * 0.3, sockTop.y - ny * H * 0.3);
    ctx.closePath();
    ctx.fillStyle = '#B8C4D8';
    ctx.fill();
    ctx.restore();

    traceSock();
    strokeThinOutline(ctx, H, pal.inkDark, 0.78, 0.7);
  }

  // 3. Fitted Sculpted White Knee Pad wrapping the knee joint cleanly
  const kpTop = { x: knee.x - ux * H * 0.21, y: knee.y - uy * H * 0.21 };
  const kpBot = { x: knee.x + ux * H * 0.21, y: knee.y + uy * H * 0.21 };
  const traceKneePad = () => {
    ctx.beginPath();
    ctx.moveTo(kpTop.x + nx * H * 0.192, kpTop.y + ny * H * 0.192);
    ctx.quadraticCurveTo(knee.x + nx * H * 0.21, knee.y + ny * H * 0.21, kpBot.x + nx * H * 0.175, kpBot.y + ny * H * 0.175);
    ctx.quadraticCurveTo(kpBot.x, kpBot.y + uy * H * 0.035, kpBot.x - nx * H * 0.168, kpBot.y - ny * H * 0.168);
    ctx.quadraticCurveTo(knee.x - nx * H * 0.185, knee.y - ny * H * 0.185, kpTop.x - nx * H * 0.182, kpTop.y - ny * H * 0.182);
    ctx.quadraticCurveTo(kpTop.x, kpTop.y - uy * H * 0.025, kpTop.x + nx * H * 0.192, kpTop.y + ny * H * 0.192);
    ctx.closePath();
  };

  traceKneePad();
  ctx.fillStyle = isBack ? pal.kneePadShadow : pal.kneePadBase;
  ctx.fill();

  if (!isReflection) {
    ctx.save();
    traceKneePad();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(kpTop.x - nx * H * 0.01, kpTop.y - ny * H * 0.01);
    ctx.lineTo(kpBot.x + nx * H * 0.02, kpBot.y + ny * H * 0.02);
    ctx.lineTo(kpBot.x - nx * H * 0.35, kpBot.y - ny * H * 0.35);
    ctx.lineTo(kpTop.x - nx * H * 0.35, kpTop.y - ny * H * 0.35);
    ctx.closePath();
    ctx.fillStyle = pal.kneePadShadow;
    ctx.fill();
    ctx.restore();

    traceKneePad();
    strokeThinOutline(ctx, H, pal.inkDark, 0.82, 0.72);
  }

  // 4. Detailed Pro Volleyball Sneaker (midsole, dark heel counter, X-stripes, laces)
  // Airborne spiker feet angle cleanly forward-down (~38..66 deg) with plantarflexed toe like reference photo
  const isAirborneKick = calfAngle < -0.20;
  const footAngle = isAirborneKick
    ? clamp(0.66 + (-calfAngle - 0.20) * 0.42, 0.64, 1.15)
    : clamp(-calfAngle * 0.32 + 0.05, -0.06, 0.30);
  const fx = Math.cos(footAngle);
  const fy = Math.sin(footAngle);
  const sx = -fy;
  const sy = fx;

  const ptShoe = (fH: number, sH: number): Vec2 => ({
    x: ankle.x + fx * fH * H + sx * sH * H,
    y: ankle.y + fy * fH * H + sy * sH * H,
  });

  const sHeelTop = ptShoe(-0.23, -0.11);
  const sCollarFront = ptShoe(0.16, -0.07);
  const sVamp = ptShoe(0.48, 0.07);
  const sToeTop = ptShoe(0.76, 0.14);
  const sToeBot = ptShoe(0.74, 0.27);
  const sSoleMid = ptShoe(0.20, 0.27);
  const sHeelBot = ptShoe(-0.25, 0.23);

  const traceShoe = () => {
    ctx.beginPath();
    ctx.moveTo(sHeelTop.x, sHeelTop.y);
    ctx.lineTo(sCollarFront.x, sCollarFront.y);
    ctx.lineTo(sVamp.x, sVamp.y);
    ctx.quadraticCurveTo(sToeTop.x, sToeTop.y - sy * H * 0.02, sToeBot.x, sToeBot.y);
    ctx.lineTo(sSoleMid.x, sSoleMid.y);
    ctx.lineTo(sHeelBot.x, sHeelBot.y);
    ctx.closePath();
  };

  traceShoe();
  ctx.fillStyle = isBack ? '#D2D7E3' : pal.shoeUpper;
  ctx.fill();

  if (!isReflection) {
    ctx.save();
    traceShoe();
    ctx.clip();

    // Sole + Midsole bevel
    ctx.beginPath();
    ctx.moveTo(ptShoe(-0.28, 0.18).x, ptShoe(-0.28, 0.18).y);
    ctx.lineTo(ptShoe(0.78, 0.21).x, ptShoe(0.78, 0.21).y);
    ctx.lineTo(ptShoe(0.78, 0.32).x, ptShoe(0.78, 0.32).y);
    ctx.lineTo(ptShoe(-0.28, 0.32).x, ptShoe(-0.28, 0.32).y);
    ctx.closePath();
    ctx.fillStyle = pal.shoeSole;
    ctx.fill();

    // Dark athletic heel counter & collar trim
    ctx.beginPath();
    ctx.moveTo(sHeelTop.x, sHeelTop.y);
    ctx.lineTo(ptShoe(0.06, -0.02).x, ptShoe(0.06, -0.02).y);
    ctx.lineTo(ptShoe(-0.02, 0.19).x, ptShoe(-0.02, 0.19).y);
    ctx.lineTo(sHeelBot.x, sHeelBot.y);
    ctx.closePath();
    ctx.fillStyle = pal.shoeAccent;
    ctx.fill();

    // Signature Asics-style diagonal X-stripes on white side panel
    ctx.strokeStyle = pal.shoeAccent;
    ctx.lineWidth = Math.max(1.6, H * 0.058);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ptShoe(0.09, 0.04).x, ptShoe(0.09, 0.04).y);
    ctx.lineTo(ptShoe(0.35, 0.20).x, ptShoe(0.35, 0.20).y);
    ctx.moveTo(ptShoe(0.31, 0.05).x, ptShoe(0.31, 0.05).y);
    ctx.lineTo(ptShoe(0.11, 0.20).x, ptShoe(0.11, 0.20).y);
    ctx.stroke();

    // Crisp lace ticks on instep
    ctx.strokeStyle = pal.inkDark;
    ctx.lineWidth = Math.max(0.9, H * 0.028);
    ctx.beginPath();
    for (let li = 0; li < 3; li++) {
      const f = 0.19 + li * 0.075;
      const s = -0.01 + li * 0.032;
      ctx.moveTo(ptShoe(f, s).x, ptShoe(f, s).y);
      ctx.lineTo(ptShoe(f + 0.045, s + 0.032).x, ptShoe(f + 0.045, s + 0.032).y);
    }
    ctx.stroke();

    ctx.restore();

    traceShoe();
    strokeThinOutline(ctx, H, pal.inkDark, 0.86, 0.78);
  }
}

function drawAthleticArm(
  ctx: CanvasRenderingContext2D,
  shoulder: Vec2,
  upperAngle: number,
  elbowBend: number,
  upperLen: number,
  foreLen: number,
  H: number,
  pal: ManhwaCharacterSpec['palette'],
  isBack: boolean,
  isReflection: boolean
): void {
  const elbow: Vec2 = {
    x: shoulder.x + Math.sin(upperAngle) * upperLen,
    y: shoulder.y + Math.cos(upperAngle) * upperLen,
  };
  const foreAngle = upperAngle + elbowBend;
  const wrist: Vec2 = {
    x: elbow.x + Math.sin(foreAngle) * foreLen,
    y: elbow.y + Math.cos(foreAngle) * foreLen,
  };

  const skin = isBack ? pal.skinShadow : pal.skinBase;
  const skinShade = isBack ? pal.skinDeepShadow : pal.skinShadow;

  // 1. Continuous smooth arm (shoulder -> elbow -> wrist) with athletic fullness
  const limb = drawContinuousLimb(
    ctx,
    shoulder,
    elbow,
    wrist,
    H * 0.195,
    H * 0.145,
    H * 0.095,
    skin,
    skinShade,
    pal.inkDark,
    isReflection,
    H
  );

  // 2. Sculpted anime open hand with thumb & fingers
  drawAnimeOpenHand(ctx, wrist, limb.dirEnd, H, skin, skinShade, pal.inkDark, isBack, isReflection);

  // 3. Short-sleeve jersey cuff covering upper 44% of upper arm seamlessly
  drawShortJerseySleeve(ctx, shoulder, elbow, H, pal, isBack, isReflection);
}

// ---------------------------------------------------------------------------
// 4. HEAD + HAIR + DUAL LOD ('GAMEPLAY' FACELESS vs 'PORTRAIT' ANIME)
// ---------------------------------------------------------------------------

function drawManhwaHeadAndHair(
  ctx: CanvasRenderingContext2D,
  spec: ManhwaCharacterSpec,
  H: number,
  mode: ManhwaLodMode,
  eyeTrail: number,
  hairSwingRad: number,
  clockSec: number,
  chromaticEnabled: boolean,
  isReflection: boolean
): void {
  const pal = spec.palette;
  const hw = spec.proportions.headWidthH * H * 0.63;
  const jawSharp = spec.face.jawSharpness;

  // --- A. Clean Back Hair / Nape Cap ---
  const backSwingX = Math.sin(hairSwingRad) * H * 0.30;
  const traceBackHair = () => {
    ctx.beginPath();
    if (spec.gender === 'female') {
      ctx.moveTo(-hw * 1.06, -H * 0.28);
      ctx.quadraticCurveTo(-hw * 1.34 + backSwingX, H * 0.16, -hw * 1.10 + backSwingX * 1.2, H * 0.62);
      ctx.lineTo(-hw * 0.42 + backSwingX, H * 0.48);
      ctx.lineTo(hw * 0.40, H * 0.32);
      ctx.lineTo(hw * 0.78, -H * 0.12);
      ctx.lineTo(hw * 0.58, -H * 0.48);
      ctx.lineTo(-hw * 0.56, -H * 0.50);
    } else {
      ctx.moveTo(-hw * 1.02, -H * 0.28);
      ctx.quadraticCurveTo(-hw * 1.18 + backSwingX * 0.6, -H * 0.02, -hw * 0.86 + backSwingX, H * 0.26);
      ctx.lineTo(-hw * 0.24, H * 0.20);
      ctx.lineTo(hw * 0.48, H * 0.02);
      ctx.lineTo(hw * 0.66, -H * 0.42);
      ctx.lineTo(-hw * 0.50, -H * 0.48);
    }
    ctx.closePath();
  };
  traceBackHair();
  ctx.fillStyle = pal.hairShade;
  ctx.fill();
  if (!isReflection) {
    strokeThinOutline(ctx, H, pal.inkDark, 0.78, 0.65);
  }

  for (const spike of spec.hair.backSpikes) {
    drawCleanHairLock(ctx, H, spike, hairSwingRad, pal, isReflection, true);
  }

  // --- B. Clean 3/4 Anime Profile Head & Jaw Silhouette ---
  const pForeheadL: Vec2 = { x: -hw * 0.82, y: -H * 0.38 };
  const pForeheadR: Vec2 = { x: hw * 0.74, y: -H * 0.38 };
  const pBrowR: Vec2 = { x: hw * 0.84, y: -H * 0.06 };
  const pNoseHintR: Vec2 = { x: hw * 0.94, y: H * 0.08 };
  const pCheekR: Vec2 = { x: hw * 0.84, y: H * 0.19 };
  const pJawAngleR: Vec2 = { x: hw * 0.56, y: H * 0.32 };
  const pChin: Vec2 = { x: hw * 0.22, y: H * 0.42 * jawSharp };
  const pJawAngleL: Vec2 = { x: -hw * 0.54, y: H * 0.27 };
  const pEarL: Vec2 = { x: -hw * 0.86, y: H * 0.04 };

  const traceFace = () => {
    ctx.beginPath();
    ctx.moveTo(pForeheadL.x, pForeheadL.y);
    ctx.lineTo(pForeheadR.x, pForeheadR.y);
    ctx.lineTo(pBrowR.x, pBrowR.y);
    ctx.lineTo(pNoseHintR.x, pNoseHintR.y);
    ctx.lineTo(pCheekR.x, pCheekR.y);
    ctx.quadraticCurveTo(pJawAngleR.x + hw * 0.04, pJawAngleR.y, pChin.x, pChin.y);
    ctx.quadraticCurveTo(pJawAngleL.x, pJawAngleL.y + H * 0.02, pEarL.x, pEarL.y);
    ctx.closePath();
  };

  traceFace();
  ctx.fillStyle = pal.skinBase;
  ctx.fill();

  if (!isReflection) {
    ctx.save();
    traceFace();
    ctx.clip();

    // Clean flat cel shadow along left cheek / ear / under-jaw
    ctx.beginPath();
    ctx.moveTo(-hw * 1.1, -H * 0.55);
    ctx.lineTo(-hw * 0.30, -H * 0.55);
    ctx.lineTo(-hw * 0.22, H * 0.18);
    ctx.lineTo(pChin.x - hw * 0.10, H * 0.55);
    ctx.lineTo(-hw * 1.1, H * 0.55);
    ctx.closePath();
    ctx.fillStyle = pal.skinShadow;
    ctx.fill();

    // Soft forehead shadow cast by bangs
    ctx.beginPath();
    ctx.moveTo(-hw * 1.1, -H * 0.55);
    ctx.lineTo(hw * 1.1, -H * 0.55);
    ctx.lineTo(hw * 1.1, -H * 0.14);
    ctx.lineTo(0, -H * 0.10);
    ctx.lineTo(-hw * 1.1, -H * 0.12);
    ctx.closePath();
    ctx.fillStyle = pal.skinShadow;
    ctx.fill();

    ctx.restore();

    // Subtle thin dark perimeter outline around jaw/chin/profile
    traceFace();
    strokeThinOutline(ctx, H, pal.inkDark, 0.78, 0.72);
  }

  // --- C. LOD Facial Features ---
  // GAMEPLAY: Blank faceless plane ("mặt trống hoàn toàn") matching reference illustration!
  // PORTRAIT: Sharp anime eyes + brows + nose + broken-dash mouth for close-up inspection.
  if (mode === 'PORTRAIT' && !isReflection) {
    drawPortraitManhwaEye(ctx, H, -hw * 0.04, H * 0.045, 0.86, spec);
    drawPortraitManhwaEye(ctx, H, hw * 0.49, H * 0.045, 1.0, spec);

    const browRad = (spec.face.browAngleDeg * Math.PI) / 180;
    const drawBrow = (bx: number, by: number, len: number, dir: 1 | -1) => {
      const ex = bx + Math.cos(browRad * dir) * len * dir;
      const ey = by + Math.sin(browRad * dir) * len * dir;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo((bx + ex) * 0.5, (by + ey) * 0.5 - H * 0.015, ex, ey);
      ctx.strokeStyle = pal.hairShade;
      ctx.lineWidth = Math.max(1.2, H * 0.045);
      ctx.lineCap = 'round';
      ctx.stroke();
    };
    drawBrow(hw * 0.11, -H * 0.065, hw * 0.42, -1);
    drawBrow(hw * 0.31, -H * 0.065, hw * 0.46, 1);

    const noseTop: Vec2 = { x: hw * 0.25, y: H * 0.06 };
    const noseTip: Vec2 = { x: hw * 0.31, y: H * 0.18 };
    const noseWing: Vec2 = { x: hw * 0.20, y: H * 0.20 };
    ctx.beginPath();
    ctx.moveTo(noseTop.x, noseTop.y);
    ctx.lineTo(noseTip.x, noseTip.y);
    ctx.lineTo(noseWing.x, noseWing.y);
    ctx.closePath();
    ctx.fillStyle = pal.skinShadow;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(noseTop.x, noseTop.y);
    ctx.lineTo(noseTip.x, noseTip.y);
    strokeThinOutline(ctx, H, pal.inkDark, 0.58, 0.65);

    ctx.beginPath();
    ctx.moveTo(hw * 0.02, H * 0.285);
    ctx.lineTo(hw * 0.16, H * 0.280);
    ctx.moveTo(hw * 0.23, H * 0.283);
    ctx.lineTo(hw * 0.36, H * 0.290);
    strokeThinOutline(ctx, H, pal.inkDark, 0.65, 0.72);
  }

  // Optional glowing eye trail ONLY when explicitly toggled on (or active in PORTRAIT),
  // keeping GAMEPLAY completely blank-faced when eyeTrail === 0.
  if (!isReflection && eyeTrail > 0.04) {
    drawManhwaEyeTrail(ctx, H, hw * 0.38, H * 0.045, eyeTrail, pal, clockSec, chromaticEnabled);
  }

  // --- D. Clean Layered Hair Crown + Locks ---
  const traceCrown = () => {
    ctx.beginPath();
    ctx.moveTo(-hw * 0.96, -H * 0.08);
    ctx.lineTo(-hw * 0.92, -H * 0.40);
    ctx.lineTo(-hw * 0.52, -H * 0.56);
    ctx.lineTo(0, spec.hair.crownOffsetH * H);
    ctx.lineTo(hw * 0.56, -H * 0.52);
    ctx.lineTo(hw * 0.90, -H * 0.36);
    ctx.lineTo(hw * 0.82, -H * 0.20);
    ctx.lineTo(hw * 0.42, -H * 0.28);
    ctx.lineTo(0, -H * 0.26);
    ctx.lineTo(-hw * 0.48, -H * 0.22);
    ctx.closePath();
  };

  traceCrown();
  ctx.fillStyle = pal.hairBase;
  ctx.fill();

  if (!isReflection) {
    ctx.save();
    traceCrown();
    ctx.clip();

    // Cool hair shadow on back half of crown
    ctx.beginPath();
    ctx.moveTo(-hw * 1.2, -H * 0.85);
    ctx.lineTo(-hw * 0.08, -H * 0.85);
    ctx.lineTo(-hw * 0.22, -H * 0.1);
    ctx.lineTo(-hw * 1.2, -H * 0.1);
    ctx.closePath();
    ctx.fillStyle = pal.hairShade;
    ctx.fill();

    // Bright top-lit crown highlight chunk (clean flat cel shape matching reference blonde top)
    ctx.beginPath();
    ctx.moveTo(-hw * 0.40, -H * 0.48);
    ctx.lineTo(0, spec.hair.crownOffsetH * H);
    ctx.lineTo(hw * 0.68, -H * 0.46);
    ctx.lineTo(hw * 0.40, -H * 0.30);
    ctx.lineTo(-hw * 0.20, -H * 0.34);
    ctx.closePath();
    ctx.fillStyle = pal.hairHighlight;
    ctx.fill();

    ctx.restore();
    // Stroke only the outer top contour of the crown so hairline merges seamlessly into hair locks
    ctx.beginPath();
    ctx.moveTo(-hw * 0.96, -H * 0.08);
    ctx.lineTo(-hw * 0.92, -H * 0.40);
    ctx.lineTo(-hw * 0.52, -H * 0.56);
    ctx.lineTo(0, spec.hair.crownOffsetH * H);
    ctx.lineTo(hw * 0.56, -H * 0.52);
    ctx.lineTo(hw * 0.90, -H * 0.36);
    ctx.lineTo(hw * 0.82, -H * 0.20);
    strokeThinOutline(ctx, H, pal.inkDark, 0.72, 0.58);
  }

  for (const spike of spec.hair.primarySpikes) {
    drawCleanHairLock(ctx, H, spike, hairSwingRad, pal, isReflection, false);
  }

  if (mode === 'PORTRAIT' && !isReflection) {
    for (const strand of spec.hair.secondaryStrands) {
      const swing = hairSwingRad * strand.windWeight;
      const cosS = Math.cos(swing);
      const sinS = Math.sin(swing);
      const sx = strand.startH.x * H;
      const sy = strand.startH.y * H;
      const rot = (dx: number, dy: number): Vec2 => ({
        x: sx + dx * cosS - dy * sinS,
        y: sy + dx * sinS + dy * cosS,
      });
      const ctrl = rot((strand.ctrlH.x - strand.startH.x) * H, (strand.ctrlH.y - strand.startH.y) * H);
      const end = rot((strand.endH.x - strand.startH.x) * H, (strand.endH.y - strand.startH.y) * H);

      fillTaperedBezier(
        ctx,
        { x: sx, y: sy },
        ctrl,
        end,
        strand.wStartH * H,
        strand.wMidH * H,
        0,
        pal.hairHighlight,
        7
      );
    }
  }
}

function drawPortraitManhwaEye(
  ctx: CanvasRenderingContext2D,
  H: number,
  cx: number,
  cy: number,
  scaleX: number,
  spec: ManhwaCharacterSpec
): void {
  const pal = spec.palette;
  const slantRad = (spec.face.eyeSlantDeg * Math.PI) / 180;
  const ew = H * 0.14;
  const eh = H * 0.08;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(slantRad);
  ctx.scale(scaleX, 1);

  const traceSclera = () => {
    ctx.beginPath();
    ctx.moveTo(-ew, -eh * 0.15);
    ctx.lineTo(-ew * 0.2, -eh * 0.82);
    ctx.lineTo(ew, -eh * 0.48);
    ctx.lineTo(ew * 0.82, eh * 0.65);
    ctx.lineTo(-ew * 0.15, eh * 0.85);
    ctx.lineTo(-ew * 0.88, eh * 0.45);
    ctx.closePath();
  };

  traceSclera();
  ctx.fillStyle = '#F7F8FC';
  ctx.fill();

  ctx.save();
  traceSclera();
  ctx.clip();

  ctx.fillStyle = '#CBD3E6';
  ctx.fillRect(-ew * 1.2, -eh * 1.1, ew * 2.4, eh * 0.45);

  const irisR = H * 0.066;
  const irisGrad = ctx.createLinearGradient(0, -irisR, 0, irisR);
  irisGrad.addColorStop(0, pal.eyeIrisTop);
  irisGrad.addColorStop(0.52, pal.eyeIrisMid);
  irisGrad.addColorStop(1, pal.eyeIrisGlow);
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.ellipse(H * 0.01, 0, irisR * 0.84, irisR, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.inkDark;
  ctx.beginPath();
  ctx.ellipse(H * 0.01, 0, irisR * 0.34, irisR * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-irisR * 0.32, -irisR * 0.36, Math.max(1.2, H * 0.022), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(-ew * 1.08, -eh * 0.08);
  ctx.lineTo(-ew * 0.2, -eh * 0.86);
  ctx.lineTo(ew * 1.12, -eh * 0.50);
  ctx.strokeStyle = pal.inkDark;
  ctx.lineWidth = Math.max(1.3, H * 0.044);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawManhwaEyeTrail(
  ctx: CanvasRenderingContext2D,
  H: number,
  ex: number,
  ey: number,
  intensity: number,
  pal: ManhwaCharacterSpec['palette'],
  clockSec: number,
  chromaticEnabled: boolean
): void {
  const pulse = 0.9 + 0.1 * Math.sin(clockSec * 24);
  const len = H * (0.9 + 0.75 * clamp01(intensity)) * pulse;
  const ctrl: Vec2 = { x: ex - len * 0.48, y: ey - H * 0.14 };
  const tip: Vec2 = { x: ex - len, y: ey - H * 0.34 };

  if (chromaticEnabled) {
    fillTaperedBezier(
      ctx,
      { x: ex - H * 0.04, y: ey - H * 0.03 },
      { x: ctrl.x - H * 0.05, y: ctrl.y - H * 0.03 },
      { x: tip.x - H * 0.07, y: tip.y - H * 0.03 },
      H * 0.085,
      H * 0.055,
      0,
      'rgba(0, 232, 255, 0.45)',
      7
    );
    fillTaperedBezier(
      ctx,
      { x: ex + H * 0.03, y: ey + H * 0.03 },
      { x: ctrl.x + H * 0.04, y: ctrl.y + H * 0.03 },
      { x: tip.x + H * 0.06, y: tip.y + H * 0.03 },
      H * 0.085,
      H * 0.055,
      0,
      'rgba(255, 42, 95, 0.42)',
      7
    );
  }

  fillTaperedBezier(
    ctx,
    { x: ex + H * 0.02, y: ey },
    ctrl,
    tip,
    H * 0.105 * pulse,
    H * 0.065 * pulse,
    0,
    pal.auraGlow,
    8
  );
  fillTaperedBezier(
    ctx,
    { x: ex + H * 0.02, y: ey },
    ctrl,
    { x: ex - len * 0.75, y: ey - H * 0.25 },
    H * 0.048 * pulse,
    H * 0.028,
    0,
    '#FFFFFF',
    7
  );
}

// ---------------------------------------------------------------------------
// 5. MAIN CHARACTER RENDER ENTRY POINT + 7.4H PROPORTION OVERLAY
// ---------------------------------------------------------------------------

export function drawManhwaCharacter(
  ctx: CanvasRenderingContext2D,
  spec: ManhwaCharacterSpec,
  opts: ManhwaDrawOptions
): void {
  const H = spec.proportions.unitH;
  const totalPx = spec.proportions.totalHeightH * H;
  const legPx = totalPx * spec.proportions.legRatio;
  const thighLen = legPx * 0.50;
  const calfLen = legPx * 0.46;
  const hipY = -legPx;
  const torsoHeight = totalPx * 0.29;

  // Athletic proportions matching reference spiker: sturdy shoulders & natural athletic waist
  const chestHalfW = spec.proportions.shoulderWidthH * H * 0.44;
  const waistHalfW = spec.proportions.waistWidthH * H * 0.56;
  const hipHalfW = spec.proportions.hipWidthH * H * 0.54;

  const pal = spec.palette;
  const isReflection = Boolean(opts.isReflection);
  const chromatic = Boolean(opts.chromaticEnabled);
  const eyeTrail = opts.eyeTrail ?? 0;

  const angles = getPoseAngles(opts.pose, opts.clockSec);
  const torsoLean = opts.leanOverrideRad ?? angles.torsoLean;

  const deform = computeVelocityDeformation(opts.vx, opts.vy, opts.facing);

  const hairSwingRad = opts.springState
    ? opts.springState.hairAngle
    : clamp((-opts.vx * opts.facing * 0.00025 + opts.vy * 0.00012) * spec.spring.hairGain, -0.32, 0.32);
  const hemSwingX = opts.springState
    ? opts.springState.hemAngle * H * 0.4
    : clamp(-opts.vx * opts.facing * 0.0002 * H * 0.4, -H * 0.16, H * 0.16);

  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.scale(opts.facing * opts.scale, opts.scale);
  ctx.transform(1 - deform.stretch * 0.5, deform.skewY, deform.skewX, 1 + deform.stretch, 0, 0);

  const crouchDrop =
    opts.pose === 'run'
      ? H * 0.26
      : opts.pose === 'dive'
      ? H * 0.70
      : opts.pose === 'idle'
      ? H * 0.08
      : 0;
  ctx.translate(0, crouchDrop);

  const hipCenter: Vec2 = { x: 0, y: hipY };
  const rotTorso = (lx: number, ly: number): Vec2 => {
    const c = Math.cos(torsoLean);
    const s = Math.sin(torsoLean);
    return {
      x: hipCenter.x + lx * c - ly * s,
      y: hipCenter.y + lx * s + ly * c,
    };
  };

  const backHip: Vec2 = { x: -hipHalfW * 0.36, y: hipY + H * 0.06 };
  const frontHip: Vec2 = { x: hipHalfW * 0.40, y: hipY + H * 0.04 };
  const backShoulder = rotTorso(-chestHalfW * 0.86, -torsoHeight + H * 0.08);
  const frontShoulder = rotTorso(chestHalfW * 0.88, -torsoHeight + H * 0.08);
  const headCenter = rotTorso(H * 0.06, -torsoHeight - H * 0.73);

  const upperArmLen = H * 1.12;
  const foreArmLen = H * 1.04;

  // --- LAYER 1: Back Leg & Back Arm ---
  drawAthleticLeg(
    ctx,
    backHip,
    angles.backThigh,
    angles.backKneeBend,
    thighLen,
    calfLen,
    H,
    pal,
    true,
    isReflection
  );

  drawAthleticArm(
    ctx,
    backShoulder,
    angles.backUpperArm + torsoLean * 0.45,
    angles.backElbowBend,
    upperArmLen,
    foreArmLen,
    H,
    pal,
    true,
    isReflection
  );

  // --- LAYER 2: Back Shorts Leg Trunk (cleanly wraps upper 34% of back thigh + outer side stripes) ---
  const crotchPt = rotTorso(0, H * 0.26);
  const buildShortsTrunk = (hipPt: Vec2, thighAngle: number, lenRatio: number) => {
    const ux = Math.sin(thighAngle);
    const uy = Math.cos(thighAngle);
    const fx = Math.cos(thighAngle);
    const fy = -Math.sin(thighAngle);
    const topCenter = { x: hipPt.x - ux * H * 0.14, y: hipPt.y - uy * H * 0.14 };
    const botCenter = { x: hipPt.x + ux * thighLen * lenRatio, y: hipPt.y + uy * thighLen * lenRatio };
    const topHalf = H * 0.31;
    const botHalf = H * 0.295;
    return {
      topBack: { x: topCenter.x - fx * topHalf, y: topCenter.y - fy * topHalf },
      topFwd: { x: topCenter.x + fx * topHalf, y: topCenter.y + fy * topHalf },
      botFwd: { x: botCenter.x + fx * botHalf, y: botCenter.y + fy * botHalf },
      botBack: { x: botCenter.x - fx * botHalf, y: botCenter.y - fy * botHalf },
    };
  };

  const backTrunk = buildShortsTrunk(backHip, angles.backThigh, 0.34);
  const frontTrunk = buildShortsTrunk(frontHip, angles.frontThigh, 0.35);
  const sTopL = rotTorso(-hipHalfW * 0.98, -H * 0.14);
  const sTopMid = rotTorso(0, -H * 0.14);
  const sTopR = rotTorso(hipHalfW * 0.98, -H * 0.14);

  const traceBackShorts = () => {
    ctx.beginPath();
    ctx.moveTo(sTopL.x, sTopL.y);
    ctx.lineTo(sTopMid.x, sTopMid.y);
    ctx.lineTo(crotchPt.x, crotchPt.y);
    ctx.lineTo(backTrunk.botFwd.x, backTrunk.botFwd.y);
    ctx.lineTo(backTrunk.botBack.x, backTrunk.botBack.y);
    ctx.closePath();
  };
  traceBackShorts();
  ctx.fillStyle = pal.shortsShadow;
  ctx.fill();

  if (!isReflection) {
    ctx.save();
    traceBackShorts();
    ctx.clip();
    // Twin curved athletic side stripes continuing from jersey side seam down outer shorts hem
    for (const sOff of [-0.065, 0.045]) {
      const topPt = rotTorso(-hipHalfW * 0.54 + H * sOff + hemSwingX, -H * 0.14);
      const botPt = {
        x: backTrunk.botBack.x * 0.72 + backTrunk.botFwd.x * 0.28 + H * sOff,
        y: backTrunk.botBack.y * 0.72 + backTrunk.botFwd.y * 0.28,
      };
      const midPt = {
        x: (topPt.x + botPt.x) * 0.5 - H * 0.06,
        y: (topPt.y + botPt.y) * 0.5,
      };
      ctx.beginPath();
      ctx.moveTo(topPt.x, topPt.y);
      ctx.quadraticCurveTo(midPt.x, midPt.y, botPt.x, botPt.y);
      ctx.strokeStyle = pal.jerseyAccent;
      ctx.lineWidth = Math.max(1.2, H * 0.042);
      ctx.stroke();
    }
    ctx.restore();

    traceBackShorts();
    strokeThinOutline(ctx, H, pal.inkDark, 0.82, 0.76);
  }

  // --- LAYER 3: Front Leg (behind front shorts trunk so shorts overlap front thigh cleanly!) ---
  drawAthleticLeg(
    ctx,
    frontHip,
    angles.frontThigh,
    angles.frontKneeBend,
    thighLen,
    calfLen,
    H,
    pal,
    false,
    isReflection
  );

  // --- LAYER 4: Front Pelvis & Front Shorts Leg Trunk ---
  const traceFrontShorts = () => {
    ctx.beginPath();
    ctx.moveTo(sTopL.x + hipHalfW * 0.24, sTopL.y);
    ctx.lineTo(sTopR.x, sTopR.y);
    ctx.lineTo(frontTrunk.botFwd.x, frontTrunk.botFwd.y);
    ctx.lineTo(frontTrunk.botBack.x, frontTrunk.botBack.y);
    ctx.lineTo(crotchPt.x, crotchPt.y);
    ctx.closePath();
  };
  traceFrontShorts();
  ctx.fillStyle = pal.shortsBase;
  ctx.fill();

  if (!isReflection) {
    ctx.save();
    traceFrontShorts();
    ctx.clip();

    // Crisp cel shadow across pelvis fold
    ctx.beginPath();
    ctx.moveTo(sTopL.x, sTopL.y);
    ctx.lineTo(hipCenter.x + H * 0.06, hipY + H * 0.08);
    ctx.lineTo(frontTrunk.botBack.x + H * 0.12, frontTrunk.botBack.y + H * 0.1);
    ctx.lineTo(sTopL.x - H * 0.3, frontTrunk.botBack.y + H * 0.1);
    ctx.closePath();
    ctx.fillStyle = pal.shortsShadow;
    ctx.fill();
    ctx.restore();

    traceFrontShorts();
    strokeThinOutline(ctx, H, pal.inkDark, 0.85, 0.78);
  }

  // --- LAYER 5: Athletic Short-Sleeve Jersey Torso + Side Stripes + Chest Number ---
  const waistY = -torsoHeight * 0.40;
  const jNeckL = rotTorso(-spec.proportions.neckWidthH * H * 0.54, -torsoHeight - H * 0.02);
  const jNeckR = rotTorso(spec.proportions.neckWidthH * H * 0.54, -torsoHeight - H * 0.02);
  const jShoulderL = rotTorso(-chestHalfW, -torsoHeight + H * 0.04);
  const jShoulderR = rotTorso(chestHalfW, -torsoHeight + H * 0.04);
  const jWaistR = rotTorso(waistHalfW + angles.waistTwistShiftX * H, waistY);
  const jHemR = rotTorso(hipHalfW * 1.02 + hemSwingX, -H * 0.06);
  const jHemMid = rotTorso(hemSwingX, H * 0.01);
  const jHemL = rotTorso(-hipHalfW * 0.98 + hemSwingX, -H * 0.06);
  const jWaistL = rotTorso(-waistHalfW + angles.waistTwistShiftX * H, waistY);

  const traceTorso = () => {
    ctx.beginPath();
    ctx.moveTo(jShoulderL.x, jShoulderL.y);
    ctx.lineTo(jNeckL.x, jNeckL.y);
    ctx.lineTo(jNeckR.x, jNeckR.y);
    ctx.lineTo(jShoulderR.x, jShoulderR.y);
    ctx.quadraticCurveTo(jWaistR.x + H * 0.05, jWaistR.y, jHemR.x, jHemR.y);
    ctx.quadraticCurveTo(jHemMid.x, jHemMid.y, jHemL.x, jHemL.y);
    ctx.quadraticCurveTo(jWaistL.x - H * 0.04, jWaistL.y, jShoulderL.x, jShoulderL.y);
    ctx.closePath();
  };

  traceTorso();
  ctx.fillStyle = pal.jerseyBase;
  ctx.fill();

  if (!isReflection) {
    ctx.save();
    traceTorso();
    ctx.clip();

    // Clean cel shadow along back side & waist hem
    const midTop = rotTorso(-chestHalfW * 0.12, -torsoHeight - H * 0.2);
    const midBot = rotTorso(-waistHalfW * 0.26, H * 0.2);
    ctx.beginPath();
    ctx.moveTo(jShoulderL.x - H, jShoulderL.y - H * 0.2);
    ctx.lineTo(midTop.x, midTop.y);
    ctx.lineTo(midBot.x, midBot.y);
    ctx.lineTo(jHemL.x - H, jHemL.y + H * 0.2);
    ctx.closePath();
    ctx.fillStyle = pal.jerseyShadow;
    ctx.fill();

    // Subtle fabric fold shadow wedge near waist
    ctx.beginPath();
    ctx.moveTo(jWaistL.x, jWaistL.y + H * 0.12);
    ctx.lineTo(rotTorso(H * 0.22, waistY + H * 0.02).x, rotTorso(H * 0.22, waistY + H * 0.02).y);
    ctx.lineTo(jHemL.x + H * 0.1, jHemL.y);
    ctx.closePath();
    ctx.fillStyle = pal.jerseyShadow;
    ctx.fill();

    // Twin curved side piping stripes sweeping from collar/underarm down to shorts seam
    for (const sOff of [-0.065, 0.045]) {
      const stTop = rotTorso(-chestHalfW * 0.56 + H * sOff, -torsoHeight + H * 0.36);
      const stCtrl = rotTorso(-waistHalfW * 0.26 + H * sOff, waistY + H * 0.06);
      const stBot = rotTorso(-hipHalfW * 0.54 + H * sOff + hemSwingX, -H * 0.04);
      ctx.beginPath();
      ctx.moveTo(stTop.x, stTop.y);
      ctx.quadraticCurveTo(stCtrl.x, stCtrl.y, stBot.x, stBot.y);
      ctx.strokeStyle = pal.jerseyAccent;
      ctx.lineWidth = Math.max(1.2, H * 0.042);
      ctx.stroke();
    }

    // Crisp V-neck collar & piping
    const colTip = rotTorso(H * 0.08, -torsoHeight + H * 0.36);
    ctx.beginPath();
    ctx.moveTo(jNeckL.x, jNeckL.y);
    ctx.lineTo(colTip.x, colTip.y);
    ctx.lineTo(jNeckR.x, jNeckR.y);
    ctx.strokeStyle = pal.jerseyAccent;
    ctx.lineWidth = Math.max(1.4, H * 0.055);
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Clean chest jersey number (#13, #1, #10, #4, #7, #2)
    const numPos = rotTorso(chestHalfW * 0.28, -torsoHeight * 0.56);
    ctx.save();
    ctx.translate(numPos.x, numPos.y);
    ctx.rotate(torsoLean);
    ctx.font = `700 ${Math.round(H * 0.54)}px "Oswald", "Arial Narrow", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.jerseyNumberColor;
    ctx.fillText(String(spec.number), 0, 0);
    ctx.restore();

    ctx.restore();

    traceTorso();
    strokeThinOutline(ctx, H, pal.inkDark, 0.85, 0.78);
  }

  // --- LAYER 5: Sculpted Neck (connected seamlessly into head base) ---
  const neckW = spec.proportions.neckWidthH * H * 0.50;
  const nBL = rotTorso(-neckW, -torsoHeight + H * 0.06);
  const nCollarTip = rotTorso(H * 0.08, -torsoHeight + H * 0.32);
  const nBR = rotTorso(neckW, -torsoHeight + H * 0.06);
  const nTR = rotTorso(neckW * 0.90, -torsoHeight - H * 0.52);
  const nTL = rotTorso(-neckW * 0.90, -torsoHeight - H * 0.52);

  const traceNeck = () => {
    ctx.beginPath();
    ctx.moveTo(nBL.x, nBL.y);
    ctx.lineTo(nCollarTip.x, nCollarTip.y);
    ctx.lineTo(nBR.x, nBR.y);
    ctx.lineTo(nTR.x, nTR.y);
    ctx.lineTo(nTL.x, nTL.y);
    ctx.closePath();
  };
  traceNeck();
  ctx.fillStyle = pal.skinBase;
  ctx.fill();

  if (!isReflection) {
    ctx.save();
    traceNeck();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(nTL.x, nTL.y);
    ctx.lineTo(nTR.x, nTR.y);
    ctx.lineTo(nBR.x, nBR.y - H * 0.14);
    ctx.lineTo(nBL.x, nBL.y);
    ctx.closePath();
    ctx.fillStyle = pal.skinShadow;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(nBL.x, nBL.y);
    ctx.lineTo(nTL.x, nTL.y);
    ctx.moveTo(nTR.x, nTR.y);
    ctx.lineTo(nBR.x, nBR.y);
    strokeThinOutline(ctx, H, pal.inkDark, 0.78, 0.72);
  }

  // --- LAYER 6: Head & Hair ---
  ctx.save();
  ctx.translate(headCenter.x, headCenter.y);
  ctx.rotate(torsoLean * 0.55 + angles.headTilt);
  drawManhwaHeadAndHair(
    ctx,
    spec,
    H,
    opts.mode,
    eyeTrail,
    hairSwingRad,
    opts.clockSec,
    chromatic,
    isReflection
  );
  ctx.restore();

  // --- LAYER 7: Front Guide / Hitting Arm ---
  drawAthleticArm(
    ctx,
    frontShoulder,
    angles.frontUpperArm + torsoLean * 0.45,
    angles.frontElbowBend,
    upperArmLen,
    foreArmLen,
    H,
    pal,
    false,
    isReflection
  );

  ctx.restore();

  if (opts.showProportionOverlay && !isReflection) {
    drawProportionGuideOverlay(ctx, spec, opts.x, opts.y, opts.scale, crouchDrop);
  }
}

function drawProportionGuideOverlay(
  ctx: CanvasRenderingContext2D,
  spec: ManhwaCharacterSpec,
  anchorX: number,
  anchorY: number,
  scale: number,
  crouchDrop: number
): void {
  const H = spec.proportions.unitH * scale;
  const totalH = spec.proportions.totalHeightH;
  const totalPx = totalH * H;
  const baseY = anchorY + crouchDrop * scale;
  const legTopY = baseY - totalPx * spec.proportions.legRatio;
  const shoulderY = baseY - totalPx * 0.805;
  const headTopY = baseY - totalPx;

  const leftX = anchorX - 185;
  const rightX = anchorX + 185;

  ctx.save();
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';

  for (let h = 0; h <= Math.floor(totalH); h++) {
    const gy = baseY - h * H;
    ctx.fillStyle = h === 0 ? 'rgba(255, 214, 41, 0.55)' : 'rgba(148, 163, 184, 0.24)';
    ctx.fillRect(leftX, gy - 0.5, rightX - leftX, 1);

    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'right';
    ctx.fillText(`${h}H`, leftX - 8, gy);
  }

  ctx.fillStyle = '#FFD629';
  ctx.fillRect(leftX, headTopY - 1, rightX - leftX, 2);
  ctx.textAlign = 'left';
  ctx.fillText(`TOTAL ${totalH.toFixed(2)}H`, rightX + 8, headTopY);

  ctx.fillStyle = '#38D9FF';
  ctx.fillRect(leftX + 18, legTopY - 1, rightX - leftX - 36, 1.5);
  ctx.fillText(`CHÂN ${(spec.proportions.legRatio * 100).toFixed(0)}%`, rightX + 8, legTopY);

  ctx.fillStyle = '#FF2A5F';
  ctx.fillRect(leftX + 18, shoulderY - 1, rightX - leftX - 36, 1.5);
  ctx.fillText(`VAI ${spec.proportions.shoulderWidthH.toFixed(2)}H / EO ${spec.proportions.waistWidthH.toFixed(2)}H`, rightX + 8, shoulderY);

  ctx.restore();
}

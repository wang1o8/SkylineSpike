import type { CourtThemeId } from './courtThemes';
import type {
  CharacterVisualStyleId,
  FaultReason,
  TeamSide,
  VfxQualityPreset,
} from './types';
import { clearNpcSvgHairCache } from './npcSvgHairCache';
import { drawStyledVenueNpc, type VenueNpcRole } from './venueNpcRenderer';

type C = CanvasRenderingContext2D;
export type Cue = 'ready' | 'serve' | 'hit' | 'save' | 'block' | 'point' | 'win';
export type Atmosphere = {
  cue: Cue;
  team: TeamSide;
  age: number;
  out: boolean;
  critical: boolean;
  serial: number;
};

export const neutral = (): Atmosphere => ({
  cue: 'ready',
  team: 'left',
  age: 0,
  out: false,
  critical: false,
  serial: 0,
});

export function event(
  state: Atmosphere,
  cue: Cue,
  team: TeamSide,
  critical = false,
  reason?: FaultReason | null,
) {
  Object.assign(state, {
    cue,
    team,
    critical,
    out: reason === 'OUT_OF_BOUNDS',
    age: 0,
    serial: state.serial + 1,
  });
}

function theme(
  tint: string,
  light: string,
  rows: number,
  space: number,
  pitch: number,
) {
  return { tint, light, rows, space, pitch };
}

export const venues: Record<CourtThemeId, ReturnType<typeof theme>> = {
  gym_morning: theme('#493149', '#fff3b2', 1, 0.49, 0),
  gym_sunset: theme('#773342', '#ffa853', 1, 0.52, -3),
  night_court: theme('#121d47', '#94d5ff', 0, 0.55, -5),
  regional_arena: theme('#253366', '#ffbe51', 3, 0.75, 2),
  championship_hall: theme('#161338', '#47ccff', 6, 1, 4),
  sunny_arena: theme('#1a5775', '#c3ffff', 2, 0.64, 5),
  skin_hinatazaka: theme('#662c39', '#ffbf65', 1, 0.6, 0),
  skin_aoba: theme('#1b4941', '#fff59a', 1, 0.09, 4),
  skin_midori: theme('#143f36', '#ffed95', 1, 0.41, 5),
  skin_kaze: theme('#08627d', '#affaff', 1, 0.06, 2),
  skin_akatsuki: theme('#6b203d', '#ff9a46', 0, 0.04, -2),
  skin_shirayuki: theme('#244480', '#cceaff', 1, 0.07, 3),
  skin_kurogane: theme('#210f2d', '#ff4355', 4, 0.93, -4),
  skin_hoshizora: theme('#191339', '#a4b5ff', 1, 0.11, -5),
};

// ============================================================================
// PER-VENUE 14-COURT NPC & CROWD LAYOUT REGISTRY
// Converts 1600 x 900 reference preview coordinates into 1280 x 720 court space
// using the exact same uniform scale factor (0.8) as the court backgrounds.
// ============================================================================

export const REF_IMAGE_WIDTH = 1600;
export const REF_IMAGE_HEIGHT = 900;
export const REF_TO_CANVAS_SCALE = 1280 / REF_IMAGE_WIDTH; // 0.8

export function refX(x1600: number): number {
  return Math.round(x1600 * REF_TO_CANVAS_SCALE);
}

export function refY(y900: number): number {
  return Math.round(y900 * REF_TO_CANVAS_SCALE);
}

export type VenueCrowdLayerKind =
  | 'behind_railing'
  | 'bleacher_step'
  | 'upper_deck'
  | 'terrace';

export interface VenueSpectatorZone {
  id: string;
  layer: VenueCrowdLayerKind;
  xStart: number;
  xEnd: number;
  footY: number;
  railTopY?: number;
  railColor?: string;
  railHighlight?: string;
  scale: number;
  tier: 'near' | 'far';
  side: 'left' | 'right' | 'neutral';
  seatCount: number;
  seated?: boolean;
  groupId: number;
}

export interface VenueForbiddenZone {
  x1: number;
  x2: number;
  y1: number;
  y2: number;
  reason: string;
}

export interface VenueBenchZone {
  x1: number;
  x2: number;
  seatY: number;
  floorY: number;
  subCount: number;
}

export interface VenueSidelineLayout {
  benchLeft: VenueBenchZone;
  benchRight: VenueBenchZone;
  coachLeft: { x: number; floorY: number };
  coachRight: { x: number; floorY: number };
  refereeStand: { x: number; platformY: number; floorY: number };
  lineJudges: ReadonlyArray<{ x: number; floorY: number; side: 0 | 1 }>;
  ballCrew: ReadonlyArray<{ x: number; floorY: number; side: 0 | 1 }>;
  press: ReadonlyArray<{ x: number; floorY: number; side: 0 | 1 }>;
  drawBenchProps: boolean;
}

export interface VenueNpcLayout {
  id: CourtThemeId;
  hasReferenceImage: boolean;
  hasBakedBackgroundCrowd: boolean;
  architectureTag: string;
  spectatorZones: readonly VenueSpectatorZone[];
  forbiddenZones: readonly VenueForbiddenZone[];
  sideline: VenueSidelineLayout;
}

export interface VenueRenderOptions {
  visualStyle?: CharacterVisualStyleId;
  leftTeamColor?: string;
  rightTeamColor?: string;
  quality?: VfxQualityPreset;
  ballX?: number;
  ballY?: number;
}

function defaultClubSideline(includePress = false): VenueSidelineLayout {
  return {
    // Matches the exact wooden bench positions in the 8 club 1600x900 reference previews
    // Left bench ~ x=410..590 -> 328..472; Right bench ~ x=1060..1240 -> 848..992; floorY = 474
    benchLeft: { x1: refX(418), x2: refX(576), seatY: 454, floorY: 474, subCount: 3 },
    benchRight: { x1: refX(1068), x2: refX(1226), seatY: 454, floorY: 474, subCount: 3 },
    coachLeft: { x: refX(365), floorY: 474 },
    coachRight: { x: refX(1275), floorY: 474 },
    refereeStand: { x: 604, platformY: 410, floorY: 474 },
    lineJudges: [
      { x: 112, floorY: 478, side: 0 },
      { x: 1168, floorY: 478, side: 1 },
    ],
    ballCrew: [
      { x: 48, floorY: 476, side: 0 },
      { x: 1232, floorY: 476, side: 1 },
    ],
    press: includePress
      ? [
          { x: 204, floorY: 474, side: 0 },
          { x: 1076, floorY: 474, side: 1 },
        ]
      : [],
    drawBenchProps: false, // 2.5D club interiors already paint wooden benches on horizonY = 474
  };
}

function defaultGymSideline(includePress = false): VenueSidelineLayout {
  return {
    benchLeft: { x1: 274, x2: 394, seatY: 454, floorY: 474, subCount: 3 },
    benchRight: { x1: 886, x2: 1006, seatY: 454, floorY: 474, subCount: 3 },
    coachLeft: { x: 424, floorY: 474 },
    coachRight: { x: 856, floorY: 474 },
    refereeStand: { x: 604, platformY: 410, floorY: 474 },
    lineJudges: [
      { x: 114, floorY: 478, side: 0 },
      { x: 1166, floorY: 478, side: 1 },
    ],
    ballCrew: [
      { x: 52, floorY: 476, side: 0 },
      { x: 1228, floorY: 476, side: 1 },
    ],
    press: includePress
      ? [
          { x: 196, floorY: 474, side: 0 },
          { x: 1084, floorY: 474, side: 1 },
        ]
      : [],
    drawBenchProps: true,
  };
}

export const VENUE_NPC_LAYOUTS: Readonly<Record<CourtThemeId, VenueNpcLayout>> = {
  // ── 4 BALCONY CLUB VENUES (Hinatazaka, Shirayuki, Midori, Kurogane) ───────
  skin_hinatazaka: {
    id: 'skin_hinatazaka',
    hasReferenceImage: true,
    hasBakedBackgroundCrowd: true,
    architectureTag: 'balcony_gym',
    spectatorZones: [
      {
        id: 'hinatazaka_balcony_left',
        layer: 'behind_railing',
        xStart: refX(225),
        xEnd: refX(605),
        footY: 336,
        railTopY: 296,
        railColor: '#5B4C48',
        railHighlight: '#D4B9A2',
        scale: 0.56,
        tier: 'near',
        side: 'left',
        seatCount: 8,
        groupId: 0,
      },
      {
        id: 'hinatazaka_balcony_right',
        layer: 'behind_railing',
        xStart: refX(1005),
        xEnd: refX(1385),
        footY: 336,
        railTopY: 296,
        railColor: '#5B4C48',
        railHighlight: '#D4B9A2',
        scale: 0.56,
        tier: 'near',
        side: 'right',
        seatCount: 8,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 520, x2: 760, y1: 270, y2: 345, reason: 'Center clock & T-score flags' },
      { x1: 560, x2: 720, y1: 350, y2: 604, reason: 'Net corridor' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultClubSideline(false),
  },

  skin_shirayuki: {
    id: 'skin_shirayuki',
    hasReferenceImage: true,
    hasBakedBackgroundCrowd: true,
    architectureTag: 'balcony_ice_dome',
    spectatorZones: [
      {
        id: 'shirayuki_balcony_left',
        layer: 'behind_railing',
        xStart: refX(240),
        xEnd: refX(620),
        footY: 334,
        railTopY: 294,
        railColor: '#6F849C',
        railHighlight: '#DCE8F5',
        scale: 0.55,
        tier: 'near',
        side: 'left',
        seatCount: 8,
        groupId: 0,
      },
      {
        id: 'shirayuki_balcony_right',
        layer: 'behind_railing',
        xStart: refX(980),
        xEnd: refX(1360),
        footY: 334,
        railTopY: 294,
        railColor: '#6F849C',
        railHighlight: '#DCE8F5',
        scale: 0.55,
        tier: 'near',
        side: 'right',
        seatCount: 8,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 580, x2: 700, y1: 270, y2: 345, reason: 'Center dome clock' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultClubSideline(false),
  },

  skin_midori: {
    id: 'skin_midori',
    hasReferenceImage: true,
    hasBakedBackgroundCrowd: false,
    architectureTag: 'balcony_greenhouse',
    spectatorZones: [
      {
        id: 'midori_balcony_left',
        layer: 'behind_railing',
        xStart: refX(240),
        xEnd: refX(615),
        footY: 336,
        railTopY: 296,
        railColor: '#4A6E5C',
        railHighlight: '#C9E2CF',
        scale: 0.55,
        tier: 'near',
        side: 'left',
        seatCount: 8,
        groupId: 0,
      },
      {
        id: 'midori_balcony_center',
        layer: 'behind_railing',
        xStart: refX(730),
        xEnd: refX(870),
        footY: 336,
        railTopY: 296,
        railColor: '#4A6E5C',
        railHighlight: '#C9E2CF',
        scale: 0.54,
        tier: 'near',
        side: 'neutral',
        seatCount: 3,
        groupId: 2,
      },
      {
        id: 'midori_balcony_right',
        layer: 'behind_railing',
        xStart: refX(985),
        xEnd: refX(1360),
        footY: 336,
        railTopY: 296,
        railColor: '#4A6E5C',
        railHighlight: '#C9E2CF',
        scale: 0.55,
        tier: 'near',
        side: 'right',
        seatCount: 8,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 505, x2: 565, y1: 260, y2: 345, reason: 'Left greenhouse vine column' },
      { x1: 715, x2: 775, y1: 260, y2: 345, reason: 'Right greenhouse vine column' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultClubSideline(false),
  },

  skin_kurogane: {
    id: 'skin_kurogane',
    hasReferenceImage: true,
    hasBakedBackgroundCrowd: true,
    architectureTag: 'balcony_imperial_arena',
    spectatorZones: [
      {
        id: 'kurogane_far_left',
        layer: 'upper_deck',
        xStart: refX(285),
        xEnd: refX(615),
        footY: 304,
        scale: 0.48,
        tier: 'far',
        side: 'left',
        seatCount: 10,
        groupId: 0,
      },
      {
        id: 'kurogane_far_center',
        layer: 'upper_deck',
        xStart: refX(695),
        xEnd: refX(905),
        footY: 304,
        scale: 0.48,
        tier: 'far',
        side: 'neutral',
        seatCount: 6,
        groupId: 2,
      },
      {
        id: 'kurogane_far_right',
        layer: 'upper_deck',
        xStart: refX(985),
        xEnd: refX(1315),
        footY: 304,
        scale: 0.48,
        tier: 'far',
        side: 'right',
        seatCount: 10,
        groupId: 1,
      },
      {
        id: 'kurogane_near_left',
        layer: 'behind_railing',
        xStart: refX(285),
        xEnd: refX(615),
        footY: 336,
        railTopY: 304,
        railColor: '#48526B',
        railHighlight: '#9DAAC7',
        scale: 0.56,
        tier: 'near',
        side: 'left',
        seatCount: 8,
        groupId: 0,
      },
      {
        id: 'kurogane_near_center',
        layer: 'behind_railing',
        xStart: refX(700),
        xEnd: refX(900),
        footY: 336,
        railTopY: 304,
        railColor: '#48526B',
        railHighlight: '#9DAAC7',
        scale: 0.56,
        tier: 'near',
        side: 'neutral',
        seatCount: 5,
        groupId: 2,
      },
      {
        id: 'kurogane_near_right',
        layer: 'behind_railing',
        xStart: refX(985),
        xEnd: refX(1315),
        footY: 336,
        railTopY: 304,
        railColor: '#48526B',
        railHighlight: '#9DAAC7',
        scale: 0.56,
        tier: 'near',
        side: 'right',
        seatCount: 8,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 500, x2: 550, y1: 270, y2: 345, reason: 'Left imperial stairway & crimson banner' },
      { x1: 730, x2: 780, y1: 270, y2: 345, reason: 'Right imperial stairway & crimson banner' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultClubSideline(true),
  },

  // ── 4 UNIQUE OUTDOOR CLUB VENUES (Akatsuki, Kaze, Hoshizora, Aoba) ────────
  skin_akatsuki: {
    id: 'skin_akatsuki',
    hasReferenceImage: true,
    hasBakedBackgroundCrowd: true,
    architectureTag: 'two_flanking_stands',
    spectatorZones: [
      // Strictly two flanking rooftop stands — keep the entire glowing sunset center open!
      {
        id: 'akatsuki_left_far',
        layer: 'terrace',
        xStart: refX(28),
        xEnd: refX(205),
        footY: 308,
        scale: 0.48,
        tier: 'far',
        side: 'left',
        seatCount: 5,
        groupId: 0,
      },
      {
        id: 'akatsuki_left_near',
        layer: 'behind_railing',
        xStart: refX(35),
        xEnd: refX(230),
        footY: 342,
        railTopY: 312,
        railColor: '#5B4542',
        railHighlight: '#F4AE7A',
        scale: 0.56,
        tier: 'near',
        side: 'left',
        seatCount: 5,
        groupId: 0,
      },
      {
        id: 'akatsuki_right_far',
        layer: 'terrace',
        xStart: refX(1395),
        xEnd: refX(1572),
        footY: 308,
        scale: 0.48,
        tier: 'far',
        side: 'right',
        seatCount: 5,
        groupId: 1,
      },
      {
        id: 'akatsuki_right_near',
        layer: 'behind_railing',
        xStart: refX(1370),
        xEnd: refX(1565),
        footY: 342,
        railTopY: 312,
        railColor: '#5B4542',
        railHighlight: '#F4AE7A',
        scale: 0.56,
        tier: 'near',
        side: 'right',
        seatCount: 5,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 205, x2: 1075, y1: 240, y2: 390, reason: 'Open sunset horizon & rooftop skyline gap' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultClubSideline(false),
  },

  skin_kaze: {
    id: 'skin_kaze',
    hasReferenceImage: true,
    hasBakedBackgroundCrowd: true,
    architectureTag: 'right_offset_coastal_stand',
    spectatorZones: [
      // Asymmetric coastal layout matching kaze.png — NO auto-mirroring!
      // Small left deck (far left) + open ocean in center-left + right-offset stepped bleacher cluster
      {
        id: 'kaze_left_deck',
        layer: 'behind_railing',
        xStart: refX(68),
        xEnd: refX(210),
        footY: 334,
        railTopY: 302,
        railColor: '#698396',
        railHighlight: '#E6F4FA',
        scale: 0.54,
        tier: 'near',
        side: 'left',
        seatCount: 4,
        groupId: 0,
      },
      {
        id: 'kaze_right_bleacher_upper',
        layer: 'behind_railing',
        xStart: refX(1010),
        xEnd: refX(1200),
        footY: 344,
        railTopY: 316,
        railColor: '#698396',
        railHighlight: '#E6F4FA',
        scale: 0.52,
        tier: 'far',
        side: 'right',
        seatCount: 5,
        groupId: 1,
      },
      {
        id: 'kaze_right_bleacher_mid',
        layer: 'bleacher_step',
        xStart: refX(955),
        xEnd: refX(1215),
        footY: 384,
        scale: 0.56,
        tier: 'near',
        side: 'right',
        seatCount: 6,
        seated: true,
        groupId: 1,
      },
      {
        id: 'kaze_right_bleacher_front',
        layer: 'bleacher_step',
        xStart: refX(975),
        xEnd: refX(1215),
        footY: 408,
        scale: 0.6,
        tier: 'near',
        side: 'right',
        seatCount: 5,
        seated: true,
        groupId: 2,
      },
      {
        id: 'kaze_right_promenade',
        layer: 'behind_railing',
        xStart: refX(1320),
        xEnd: refX(1545),
        footY: 334,
        railTopY: 302,
        railColor: '#698396',
        railHighlight: '#E6F4FA',
        scale: 0.54,
        tier: 'near',
        side: 'right',
        seatCount: 5,
        groupId: 2,
      },
    ],
    forbiddenZones: [
      { x1: 185, x2: 735, y1: 250, y2: 425, reason: 'Open coastal ocean & sailboats view' },
      { x1: 990, x2: 1045, y1: 310, y2: 430, reason: 'Right coastal staircase' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultClubSideline(false),
  },

  skin_hoshizora: {
    id: 'skin_hoshizora',
    hasReferenceImage: true,
    hasBakedBackgroundCrowd: true,
    architectureTag: 'three_independent_clusters',
    spectatorZones: [
      // Three strictly separate clusters with clear walkways at x=290..395 and x=885..990
      {
        id: 'hoshizora_left_far',
        layer: 'upper_deck',
        xStart: refX(30),
        xEnd: refX(335),
        footY: 310,
        scale: 0.48,
        tier: 'far',
        side: 'left',
        seatCount: 7,
        groupId: 0,
      },
      {
        id: 'hoshizora_left_near',
        layer: 'behind_railing',
        xStart: refX(36),
        xEnd: refX(340),
        footY: 334,
        railTopY: 304,
        railColor: '#4A5678',
        railHighlight: '#B4C7F5',
        scale: 0.56,
        tier: 'near',
        side: 'left',
        seatCount: 6,
        groupId: 0,
      },
      {
        id: 'hoshizora_center_far',
        layer: 'upper_deck',
        xStart: refX(525),
        xEnd: refX(1075),
        footY: 310,
        scale: 0.48,
        tier: 'far',
        side: 'neutral',
        seatCount: 10,
        groupId: 2,
      },
      {
        id: 'hoshizora_center_near',
        layer: 'behind_railing',
        xStart: refX(535),
        xEnd: refX(1065),
        footY: 334,
        railTopY: 304,
        railColor: '#4A5678',
        railHighlight: '#B4C7F5',
        scale: 0.56,
        tier: 'near',
        side: 'neutral',
        seatCount: 9,
        groupId: 2,
      },
      {
        id: 'hoshizora_right_far',
        layer: 'upper_deck',
        xStart: refX(1265),
        xEnd: refX(1570),
        footY: 310,
        scale: 0.48,
        tier: 'far',
        side: 'right',
        seatCount: 7,
        groupId: 1,
      },
      {
        id: 'hoshizora_right_near',
        layer: 'behind_railing',
        xStart: refX(1260),
        xEnd: refX(1564),
        footY: 334,
        railTopY: 304,
        railColor: '#4A5678',
        railHighlight: '#B4C7F5',
        scale: 0.56,
        tier: 'near',
        side: 'right',
        seatCount: 6,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 285, x2: 400, y1: 280, y2: 360, reason: 'Left stadium walkway aisle' },
      { x1: 880, x2: 995, y1: 280, y2: 360, reason: 'Right stadium walkway aisle' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultClubSideline(false),
  },

  skin_aoba: {
    id: 'skin_aoba',
    hasReferenceImage: true,
    hasBakedBackgroundCrowd: false,
    architectureTag: 'steps_plus_courtside_benches',
    spectatorZones: [
      // Distinct spectators on the concrete courtyard steps (footY = 428) separated from
      // the sideline player benches (floorY = 474), leaving central gate & stairs (x=555..725) open!
      {
        id: 'aoba_steps_left',
        layer: 'bleacher_step',
        xStart: refX(280),
        xEnd: refX(650),
        footY: 426,
        scale: 0.58,
        tier: 'near',
        side: 'left',
        seatCount: 6,
        seated: true,
        groupId: 0,
      },
      {
        id: 'aoba_steps_right',
        layer: 'bleacher_step',
        xStart: refX(950),
        xEnd: refX(1320),
        footY: 426,
        scale: 0.58,
        tier: 'near',
        side: 'right',
        seatCount: 6,
        seated: true,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 545, x2: 735, y1: 350, y2: 465, reason: 'Center courtyard stairs & school gate' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultClubSideline(false),
  },

  // ── 6 MODE ARENAS (Aligned to sunlitGym25d & modeArenas25d geometry) ──────
  gym_morning: {
    id: 'gym_morning',
    hasReferenceImage: false,
    hasBakedBackgroundCrowd: false,
    architectureTag: 'school_gym_balcony',
    spectatorZones: [
      {
        id: 'gym_morning_balcony_left',
        layer: 'behind_railing',
        xStart: 118,
        xEnd: 506,
        footY: 336,
        railTopY: 296,
        railColor: '#5F5552',
        railHighlight: '#DFD2C3',
        scale: 0.56,
        tier: 'near',
        side: 'left',
        seatCount: 8,
        groupId: 0,
      },
      {
        id: 'gym_morning_balcony_right',
        layer: 'behind_railing',
        xStart: 774,
        xEnd: 1162,
        footY: 336,
        railTopY: 296,
        railColor: '#5F5552',
        railHighlight: '#DFD2C3',
        scale: 0.56,
        tier: 'near',
        side: 'right',
        seatCount: 8,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 555, x2: 725, y1: 265, y2: 345, reason: 'Center wall clock & banners' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultGymSideline(false),
  },

  gym_sunset: {
    id: 'gym_sunset',
    hasReferenceImage: false,
    hasBakedBackgroundCrowd: false,
    architectureTag: 'school_gym_balcony',
    spectatorZones: [
      {
        id: 'gym_sunset_balcony_left',
        layer: 'behind_railing',
        xStart: 118,
        xEnd: 506,
        footY: 336,
        railTopY: 296,
        railColor: '#6B4E49',
        railHighlight: '#F4B886',
        scale: 0.56,
        tier: 'near',
        side: 'left',
        seatCount: 8,
        groupId: 0,
      },
      {
        id: 'gym_sunset_balcony_right',
        layer: 'behind_railing',
        xStart: 774,
        xEnd: 1162,
        footY: 336,
        railTopY: 296,
        railColor: '#6B4E49',
        railHighlight: '#F4B886',
        scale: 0.56,
        tier: 'near',
        side: 'right',
        seatCount: 8,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 555, x2: 725, y1: 265, y2: 345, reason: 'Center wall clock & banners' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultGymSideline(false),
  },

  night_court: {
    id: 'night_court',
    hasReferenceImage: false,
    hasBakedBackgroundCrowd: false,
    architectureTag: 'night_practice_gym',
    spectatorZones: [
      // Quiet evening gym: sparse spectators only on outer wings
      {
        id: 'night_balcony_left',
        layer: 'behind_railing',
        xStart: 150,
        xEnd: 370,
        footY: 336,
        railTopY: 296,
        railColor: '#3B4866',
        railHighlight: '#8FBCE6',
        scale: 0.54,
        tier: 'near',
        side: 'left',
        seatCount: 4,
        groupId: 0,
      },
      {
        id: 'night_balcony_right',
        layer: 'behind_railing',
        xStart: 910,
        xEnd: 1130,
        footY: 336,
        railTopY: 296,
        railColor: '#3B4866',
        railHighlight: '#8FBCE6',
        scale: 0.54,
        tier: 'near',
        side: 'right',
        seatCount: 4,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 555, x2: 725, y1: 265, y2: 345, reason: 'Center clock & night lighting' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultGymSideline(false),
  },

  sunny_arena: {
    id: 'sunny_arena',
    hasReferenceImage: false,
    hasBakedBackgroundCrowd: false,
    architectureTag: 'sunny_school_arena',
    spectatorZones: [
      {
        id: 'sunny_balcony_left',
        layer: 'behind_railing',
        xStart: 112,
        xEnd: 512,
        footY: 336,
        railTopY: 296,
        railColor: '#694F4D',
        railHighlight: '#F7E7C8',
        scale: 0.56,
        tier: 'near',
        side: 'left',
        seatCount: 9,
        groupId: 0,
      },
      {
        id: 'sunny_balcony_right',
        layer: 'behind_railing',
        xStart: 768,
        xEnd: 1168,
        footY: 336,
        railTopY: 296,
        railColor: '#694F4D',
        railHighlight: '#F7E7C8',
        scale: 0.56,
        tier: 'near',
        side: 'right',
        seatCount: 9,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 555, x2: 725, y1: 265, y2: 345, reason: 'Center wall clock' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultGymSideline(false),
  },

  regional_arena: {
    id: 'regional_arena',
    hasReferenceImage: false,
    hasBakedBackgroundCrowd: true,
    architectureTag: 'regional_3_bank_dome',
    spectatorZones: [
      // 3 upper bleacher banks aligned with modeArenas25d stairs (395..460 & 820..885)
      {
        id: 'regional_far_left',
        layer: 'upper_deck',
        xStart: 96,
        xEnd: 382,
        footY: 292,
        scale: 0.46,
        tier: 'far',
        side: 'left',
        seatCount: 9,
        groupId: 0,
      },
      {
        id: 'regional_far_center',
        layer: 'upper_deck',
        xStart: 472,
        xEnd: 808,
        footY: 292,
        scale: 0.46,
        tier: 'far',
        side: 'neutral',
        seatCount: 10,
        groupId: 2,
      },
      {
        id: 'regional_far_right',
        layer: 'upper_deck',
        xStart: 898,
        xEnd: 1184,
        footY: 292,
        scale: 0.46,
        tier: 'far',
        side: 'right',
        seatCount: 9,
        groupId: 1,
      },
      {
        id: 'regional_near_left',
        layer: 'behind_railing',
        xStart: 96,
        xEnd: 382,
        footY: 322,
        railTopY: 294,
        railColor: '#485A7A',
        railHighlight: '#CBD8F0',
        scale: 0.54,
        tier: 'near',
        side: 'left',
        seatCount: 8,
        groupId: 0,
      },
      {
        id: 'regional_near_center',
        layer: 'behind_railing',
        xStart: 472,
        xEnd: 808,
        footY: 322,
        railTopY: 294,
        railColor: '#485A7A',
        railHighlight: '#CBD8F0',
        scale: 0.54,
        tier: 'near',
        side: 'neutral',
        seatCount: 9,
        groupId: 2,
      },
      {
        id: 'regional_near_right',
        layer: 'behind_railing',
        xStart: 898,
        xEnd: 1184,
        footY: 322,
        railTopY: 294,
        railColor: '#485A7A',
        railHighlight: '#CBD8F0',
        scale: 0.54,
        tier: 'near',
        side: 'right',
        seatCount: 8,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 392, x2: 462, y1: 260, y2: 340, reason: 'Left concrete bleacher stairway' },
      { x1: 818, x2: 888, y1: 260, y2: 340, reason: 'Right concrete bleacher stairway' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultGymSideline(true),
  },

  championship_hall: {
    id: 'championship_hall',
    hasReferenceImage: false,
    hasBakedBackgroundCrowd: true,
    architectureTag: 'championship_multi_tier_coliseum',
    spectatorZones: [
      {
        id: 'champ_far2_left',
        layer: 'upper_deck',
        xStart: 78,
        xEnd: 382,
        footY: 274,
        scale: 0.42,
        tier: 'far',
        side: 'left',
        seatCount: 11,
        groupId: 0,
      },
      {
        id: 'champ_far2_center',
        layer: 'upper_deck',
        xStart: 472,
        xEnd: 808,
        footY: 274,
        scale: 0.42,
        tier: 'far',
        side: 'neutral',
        seatCount: 12,
        groupId: 2,
      },
      {
        id: 'champ_far2_right',
        layer: 'upper_deck',
        xStart: 898,
        xEnd: 1202,
        footY: 274,
        scale: 0.42,
        tier: 'far',
        side: 'right',
        seatCount: 11,
        groupId: 1,
      },
      {
        id: 'champ_far1_left',
        layer: 'upper_deck',
        xStart: 86,
        xEnd: 382,
        footY: 304,
        scale: 0.48,
        tier: 'far',
        side: 'left',
        seatCount: 10,
        groupId: 0,
      },
      {
        id: 'champ_far1_center',
        layer: 'upper_deck',
        xStart: 472,
        xEnd: 808,
        footY: 304,
        scale: 0.48,
        tier: 'far',
        side: 'neutral',
        seatCount: 11,
        groupId: 2,
      },
      {
        id: 'champ_far1_right',
        layer: 'upper_deck',
        xStart: 898,
        xEnd: 1194,
        footY: 304,
        scale: 0.48,
        tier: 'far',
        side: 'right',
        seatCount: 10,
        groupId: 1,
      },
      {
        id: 'champ_near_left',
        layer: 'behind_railing',
        xStart: 90,
        xEnd: 382,
        footY: 338,
        railTopY: 308,
        railColor: '#3D4872',
        railHighlight: '#90E0FF',
        scale: 0.56,
        tier: 'near',
        side: 'left',
        seatCount: 8,
        groupId: 0,
      },
      {
        id: 'champ_near_center',
        layer: 'behind_railing',
        xStart: 472,
        xEnd: 808,
        footY: 338,
        railTopY: 308,
        railColor: '#3D4872',
        railHighlight: '#90E0FF',
        scale: 0.56,
        tier: 'near',
        side: 'neutral',
        seatCount: 9,
        groupId: 2,
      },
      {
        id: 'champ_near_right',
        layer: 'behind_railing',
        xStart: 898,
        xEnd: 1190,
        footY: 338,
        railTopY: 308,
        railColor: '#3D4872',
        railHighlight: '#90E0FF',
        scale: 0.56,
        tier: 'near',
        side: 'right',
        seatCount: 8,
        groupId: 1,
      },
    ],
    forbiddenZones: [
      { x1: 392, x2: 462, y1: 245, y2: 350, reason: 'Left coliseum aisle stairs' },
      { x1: 818, x2: 888, y1: 245, y2: 350, reason: 'Right coliseum aisle stairs' },
      { x1: 0, x2: 1280, y1: 486, y2: 720, reason: 'Active volleyball play floor' },
    ],
    sideline: defaultGymSideline(true),
  },
};

export function getVenueNpcLayout(id: CourtThemeId): VenueNpcLayout {
  return VENUE_NPC_LAYOUTS[id] ?? VENUE_NPC_LAYOUTS.gym_morning;
}

/**
 * Validates that every spectator seat & sideline NPC in a venue layout stays outside
 * forbidden zones, stays above the active court floor (`y <= 485`), and has zero overlap.
 */
export function validateVenueNpcLayout(id: CourtThemeId): {
  valid: boolean;
  violations: string[];
  totalSpectatorSeats: number;
} {
  const layout = getVenueNpcLayout(id);
  const violations: string[] = [];
  let totalSpectatorSeats = 0;

  for (const zone of layout.spectatorZones) {
    if (zone.seatCount <= 0) continue;
    totalSpectatorSeats += zone.seatCount;
    const span = zone.xEnd - zone.xStart;
    const step = zone.seatCount > 1 ? span / (zone.seatCount - 1) : 0;
    if (zone.seatCount > 1 && step < 16) {
      violations.push(`Zone ${zone.id} seat spacing too tight (${step.toFixed(1)}px)`);
    }
    for (let i = 0; i < zone.seatCount; i++) {
      const sx = zone.seatCount > 1 ? zone.xStart + step * i : (zone.xStart + zone.xEnd) * 0.5;
      const sy = zone.footY;
      if (sy >= 486) {
        violations.push(`Zone ${zone.id} seat ${i} intrudes play floor (y=${sy})`);
      }
      for (const f of layout.forbiddenZones) {
        if (sx >= f.x1 && sx <= f.x2 && sy >= f.y1 && sy <= f.y2) {
          violations.push(`Zone ${zone.id} seat ${i} (${sx},${sy}) overlaps forbidden zone: ${f.reason}`);
        }
      }
    }
  }

  const sl = layout.sideline;
  if (sl.benchLeft.floorY >= 486 || sl.benchRight.floorY >= 486) {
    violations.push(`Sideline bench intrudes active court floor`);
  }
  if (sl.refereeStand.floorY >= 486) {
    violations.push(`Referee stand intrudes active court floor`);
  }

  return { valid: violations.length === 0, violations, totalSpectatorSeats };
}

// ============================================================================
// LOW-LEVEL CANVAS PRIMITIVES (Zero shadowBlur, Zero clearRect)
// ============================================================================

function rect(c: C, x: number, y: number, w: number, h: number, col: string) {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}

function line(c: C, x: number, y: number, X: number, Y: number, col: string, w = 1) {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.stroke();
}

function oval(c: C, x: number, y: number, w: number, h: number, col: string, rot = 0) {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, w, h, rot, 0, Math.PI * 2);
  c.fill();
}

function glow(c: C, x: number, y: number, r: number, hue: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hue + '80');
  g.addColorStop(1, hue + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function band(c: C, y: number, h: number, top: string, bottom: string) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(-500, y, 2280, h);
}

export function architecture(c: C, id: CourtThemeId) {
  const v = venues[id];
  c.save();
  // Subtle ambient horizon wash & reflected floor light matching venue theme (zero overwrite of custom 2.5D stands!)
  band(c, 410, 64, '#12143200', '#15163544');
  band(c, 474, 248, v.tint + '48', v.tint + '0e');
  for (let i = 0; i < 10; i++) {
    const x = i * 151 - 50;
    const l = c.createLinearGradient(x - 55, 0, x + 55, 0);
    l.addColorStop(0, v.light + '00');
    l.addColorStop(0.5, v.light + (id === 'skin_shirayuki' ? '14' : '2c'));
    l.addColorStop(1, v.light + '00');
    c.fillStyle = l;
    c.fillRect(x - 55, 475, 110, 280);
  }
  if (
    id === 'gym_sunset' ||
    id === 'skin_hinatazaka' ||
    id === 'gym_morning' ||
    id === 'sunny_arena'
  ) {
    c.save();
    c.transform(1, 0, -1.5, 1, 740, 0);
    for (let i = 0; i < 9; i++) {
      rect(c, i * 205 - 140, 475, 173, 325, v.light + '30');
      rect(c, i * 205 - 57, 475, 4, 325, v.tint + '28');
    }
    c.restore();
  }
  c.restore();
}

export function grade(c: C, id: CourtThemeId) {
  const v = venues[id];
  c.save();
  band(c, 0, 200, v.tint + '40', v.tint + '00');
  band(c, 620, 100, v.tint + '00', v.tint + '3c');
  const night = v.pitch < 0;
  const x = night ? 990 : 265;
  glow(c, x, 60, night ? 135 : 238, v.light);
  if (
    id === 'skin_midori' ||
    id === 'skin_hinatazaka' ||
    id === 'gym_sunset' ||
    id === 'sunny_arena'
  ) {
    c.save();
    c.translate(x, 0);
    c.transform(1, 0, id === 'skin_midori' ? -0.46 : 0.73, 1, 0, 0);
    for (let j = 0; j < 5; j++) rect(c, j * 57 - 141, 0, j % 2 ? 12 : 43, 525, v.light + '1c');
    c.restore();
  }
  c.restore();
}

// ============================================================================
// STYLE-SYNCHRONIZED NPC RENDERER (LINELESS vs THE SPIKE) + FAR-CROWD CACHE
// Delegates all NPC rendering to venueNpcRenderer.ts (7.25-head athletic anime
// proportions + real shared SVG hair + Lineless / The Spike visual parity).
// ============================================================================

type Role = VenueNpcRole;

const DEFAULT_KITS = ['#e75545', '#458aca'] as const;

function drawVenueActor(
  c: C,
  role: Role,
  x: number,
  y: number,
  scale: number,
  num: number,
  side: 0 | 1 | 2,
  t: number,
  energy: number,
  state: Atmosphere,
  style: CharacterVisualStyleId,
  kits: readonly [string, string],
  seatedOverride: boolean = false,
  gazeOffsetX: number = 0,
  detailLod: 'high' | 'low' = 'high',
  clipLowerBody: boolean = false,
) {
  drawStyledVenueNpc(c, {
    role,
    x,
    y,
    scale,
    variantIndex: num,
    side,
    timeSec: t,
    energy,
    state,
    style,
    kits,
    seated: seatedOverride,
    gazeOffsetX,
    detailLod,
    clipLowerBody,
  });
}

export function crowdLayout(id: CourtThemeId, training: boolean) {
  const v = venues[id];
  const rows = training ? 0 : v.rows;
  return {
    rows,
    seats: rows >= 3 ? 18 : rows ? 7 : 0,
    base: rows >= 3 ? 418 : id.startsWith('skin_') ? 459 : 326,
  };
}

// Style-keyed distant spectator sprite cell cache.
// Invalidates immediately whenever the user switches between Lineless and The Spike!
const fanCells = new Map<string, HTMLCanvasElement>();
let activeCachedStyle: CharacterVisualStyleId | null = null;
let activeCachedKitsKey: string = '';

export function clearNpcSpriteCache(): void {
  for (const cell of fanCells.values()) {
    cell.width = 0;
    cell.height = 0;
  }
  fanCells.clear();
  clearNpcSvgHairCache();
  activeCachedStyle = null;
  activeCachedKitsKey = '';
}

export function getNpcSpriteCacheStats(): {
  size: number;
  activeStyle: CharacterVisualStyleId | null;
} {
  return {
    size: fanCells.size,
    activeStyle: activeCachedStyle,
  };
}

function ensureNpcCacheStyleSync(
  style: CharacterVisualStyleId,
  kits: readonly [string, string],
): void {
  const kitsKey = `${kits[0]}|${kits[1]}`;
  if (activeCachedStyle !== style || activeCachedKitsKey !== kitsKey) {
    clearNpcSpriteCache();
    activeCachedStyle = style;
    activeCachedKitsKey = kitsKey;
  }
}

function drawFarFanCached(
  c: C,
  x: number,
  y: number,
  scale: number,
  n: number,
  side: 0 | 1 | 2,
  t: number,
  energy: number,
  state: Atmosphere,
  style: CharacterVisualStyleId,
  kits: readonly [string, string],
  lowQuality: boolean,
) {
  // Low quality reduces pose animation frequency FIRST (1 Hz idle / 3 Hz cheer) before reducing count
  const animFreq = lowQuality ? (energy > 0.28 ? 3 : 1) : energy > 0.28 ? 6 : 2;
  const pose = energy > 0.28 ? 2 + (Math.floor(t * animFreq + n) % 2) : Math.floor(t * animFreq + n) % 2;
  const lod: 'high' | 'low' = lowQuality ? 'low' : 'high';
  const variant = n % 8;
  const key = `${style}:${side}:${variant}:${pose}:${lod}`;

  const effectiveScale = scale * 0.72;
  if (typeof document === 'undefined') {
    drawVenueActor(c, 'fan', x, y, effectiveScale, variant, side, pose % 2 ? 0.16 : 0.49, pose >= 2 ? 0.88 : 0, state, style, kits, false, 0, lod, true);
    return;
  }

  let cell = fanCells.get(key);
  if (!cell) {
    cell = document.createElement('canvas');
    cell.width = 58;
    cell.height = 84;
    const ctx = cell.getContext('2d');
    if (!ctx) return;
    drawVenueActor(
      ctx,
      'fan',
      29,
      80,
      0.52,
      variant,
      side,
      pose % 2 ? 0.16 : 0.49,
      pose >= 2 ? 0.88 : 0,
      state,
      style,
      kits,
      false,
      0,
      lod,
      true,
    );
    fanCells.set(key, cell);
  }
  const drawScale = effectiveScale / 0.52;
  const w = cell.width * drawScale;
  const h = cell.height * drawScale;
  c.drawImage(cell, x - w * 0.5, y - h * (80 / 84), w, h);
}

function drawRailingOverlay(
  c: C,
  x1: number,
  x2: number,
  topY: number,
  botY: number,
  railColor: string,
  highlightColor: string,
) {
  c.save();
  c.strokeStyle = railColor;
  c.lineWidth = 1.4;
  c.beginPath();
  for (let x = x1; x <= x2; x += 13) {
    c.moveTo(x, topY);
    c.lineTo(x, botY);
  }
  c.stroke();
  rect(c, x1, topY - 2, x2 - x1, 4, railColor);
  rect(c, x1, topY - 2, x2 - x1, 1.4, highlightColor);
  rect(c, x1, botY - 2, x2 - x1, 3, railColor);
  c.restore();
}

export function sidelines(
  c: C,
  id: CourtThemeId,
  t: number,
  state: Atmosphere,
  training: boolean,
  low: boolean,
  left: number,
  right: number,
  options: VenueRenderOptions = {},
) {
  const layout = getVenueNpcLayout(id);
  const style: CharacterVisualStyleId = options.visualStyle ?? 'the_spike_puppet';
  const kits: readonly [string, string] = [
    options.leftTeamColor ?? DEFAULT_KITS[0],
    options.rightTeamColor ?? DEFAULT_KITS[1],
  ];
  const lowQuality = low || options.quality === 'low';
  ensureNpcCacheStyleSync(style, kits);

  const point = state.cue === 'point' || state.cue === 'win';
  const cheer = point || ['hit', 'save', 'block'].includes(state.cue);
  const amount = cheer
    ? Math.min(1, state.age * 12) *
      Math.max(0, 1 - state.age / (point ? 2.4 : 1.05)) *
      (point ? 1 : state.critical ? 0.84 : 0.61)
    : 0;

  const ballX = options.ballX ?? 640;
  const computeGaze = (npcX: number) => Math.max(-1, Math.min(1, (ballX - npcX) / 280));

  c.save();

  // 1. SPECTATOR ZONES (strictly skipped in training mode to keep practice courts quiet)
  if (!training) {
    for (let zIdx = 0; zIdx < layout.spectatorZones.length; zIdx++) {
      const zone = layout.spectatorZones[zIdx];
      const sideIdx: 0 | 1 | 2 = zone.side === 'left' ? 0 : zone.side === 'right' ? 1 : 2;
      const winTeam =
        sideIdx === 2
          ? true
          : sideIdx === (state.team === 'left' ? 0 : 1);
      const zoneEnergy = amount * (winTeam ? 1 : point ? 0.12 : 0.44);

      const count = zone.seatCount;
      const span = zone.xEnd - zone.xStart;
      const step = count > 1 ? span / (count - 1) : 0;

      for (let i = 0; i < count; i++) {
        // On low quality, far crowd pose frequency is already lowered; skip only 1-in-3 on dense upper decks
        if (lowQuality && zone.tier === 'far' && count >= 10 && i % 3 === 2) continue;
        const x = count > 1 ? zone.xStart + step * i : (zone.xStart + zone.xEnd) * 0.5;
        const y = zone.footY;
        const n = zIdx * 23 + i * 7 + zone.groupId * 5;

        if (zone.tier === 'far') {
          drawFarFanCached(
            c,
            x,
            y,
            zone.scale,
            n,
            sideIdx,
            t,
            zoneEnergy,
            state,
            style,
            kits,
            lowQuality,
          );
        } else {
          const role: Role = i === Math.floor(count / 2) && zone.layer === 'behind_railing' ? 'flag' : 'fan';
          drawVenueActor(
            c,
            role,
            x,
            y,
            zone.scale * 0.78,
            n,
            sideIdx,
            t,
            zoneEnergy * (0.76 + 0.24 * Math.sin(n)),
            state,
            style,
            kits,
            Boolean(zone.seated),
            computeGaze(x),
            'high',
            zone.layer === 'behind_railing',
          );
        }
      }

      // Draw balcony railing cleanly IN FRONT of balcony spectators so they stand behind the rail!
      if (zone.layer === 'behind_railing' && typeof zone.railTopY === 'number') {
        drawRailingOverlay(
          c,
          zone.xStart - 16,
          zone.xEnd + 16,
          zone.railTopY,
          zone.footY,
          zone.railColor ?? '#4d5975',
          zone.railHighlight ?? '#d6e3f5',
        );
      }
    }
  }

  // 2. SIDELINE STAFF & TEAM BENCHES (grounded cleanly on floorY = 474..478, outside active court)
  const sl = layout.sideline;
  const drawBenchGroup = (bench: VenueBenchZone, side: 0 | 1) => {
    const win = side === (state.team === 'left' ? 0 : 1);
    const sideEnergy = amount * (win ? 1 : point ? 0.05 : 0.35);

    if (sl.drawBenchProps) {
      const w = bench.x2 - bench.x1;
      rect(c, bench.x1, bench.seatY, w, 6, '#233049');
      rect(c, bench.x1 + 1, bench.seatY, w - 2, 2, '#f2b071');
      rect(c, bench.x1 + 8, bench.seatY + 6, 4, bench.floorY - bench.seatY - 6, '#233049');
      rect(c, bench.x2 - 12, bench.seatY + 6, 4, bench.floorY - bench.seatY - 6, '#233049');
    }

    const subCount = training ? Math.min(2, bench.subCount) : bench.subCount;
    const span = bench.x2 - bench.x1 - 28;
    const subStep = subCount > 1 ? span / (subCount - 1) : 0;
    for (let j = 0; j < subCount; j++) {
      const sx = subCount > 1 ? bench.x1 + 14 + j * subStep : (bench.x1 + bench.x2) * 0.5;
      drawVenueActor(
        c,
        'sub',
        sx,
        bench.floorY,
        0.64,
        10 + j + side * 5,
        side,
        t,
        sideEnergy,
        state,
        style,
        kits,
        true,
        computeGaze(sx),
        'high',
        false,
      );
    }
  };

  drawBenchGroup(sl.benchLeft, 0);
  drawBenchGroup(sl.benchRight, 1);

  // Coaches
  for (const [side, pos] of [
    [0 as const, sl.coachLeft],
    [1 as const, sl.coachRight],
  ] as const) {
    const win = side === (state.team === 'left' ? 0 : 1);
    const sideEnergy = amount * (win ? 1 : point ? 0 : 0.35);
    drawVenueActor(
      c,
      'coach',
      pos.x,
      pos.floorY,
      0.72,
      1 + side,
      side,
      t,
      sideEnergy,
      state,
      style,
      kits,
      false,
      computeGaze(pos.x),
      'high',
      false,
    );
  }

  // Line judges, Press photographers & Referee stand (omitted in quiet training mode)
  if (!training) {
    for (const lj of sl.lineJudges) {
      drawVenueActor(
        c,
        'line',
        lj.x,
        lj.floorY,
        0.68,
        6 + lj.side,
        lj.side,
        t,
        0,
        state,
        style,
        kits,
        false,
        computeGaze(lj.x),
        'high',
        false,
      );
    }
    for (const pr of sl.press) {
      drawVenueActor(
        c,
        'press',
        pr.x,
        pr.floorY,
        0.66,
        15 + pr.side,
        pr.side,
        t,
        amount,
        state,
        style,
        kits,
        false,
        computeGaze(pr.x),
        'high',
        false,
      );
    }

    // Referee stand + Main Referee (grounded cleanly on platformY)
    const rs = sl.refereeStand;
    rect(c, rs.x - 16, rs.platformY, 32, 6, '#273556');
    for (const px of [rs.x - 14, rs.x + 11]) {
      rect(c, px, rs.platformY + 6, 3, rs.floorY - rs.platformY - 6, '#75869b');
    }
    for (let ry = rs.platformY + 14; ry < rs.floorY; ry += 12) {
      rect(c, rs.x - 14, ry, 26, 2, '#52637a');
    }
    drawVenueActor(
      c,
      'judge',
      rs.x,
      rs.platformY,
      0.7,
      0,
      0,
      t,
      0,
      state,
      style,
      kits,
      false,
      computeGaze(rs.x),
      'high',
      false,
    );
  }

  // Ball crew (tucked near corners; sweeps during point break)
  for (const bc of sl.ballCrew) {
    const activeSweep = (point && state.age < 2.2) || state.cue === 'ready';
    if (!activeSweep && training) continue;
    const sweepShift = activeSweep ? (bc.side === 0 ? 1 : -1) * Math.min(34, state.age * 14) : 0;
    drawVenueActor(
      c,
      'crew',
      bc.x + sweepShift,
      bc.floorY,
      0.64,
      2 + bc.side,
      bc.side,
      t,
      0,
      state,
      style,
      kits,
      false,
      computeGaze(bc.x),
      'high',
      false,
    );
  }

  // Scoreboard readout for large arena venues
  if (id === 'regional_arena' || id === 'championship_hall') {
    const sx = 640;
    const sy = 196;
    rect(c, sx - 46, sy - 16, 92, 32, '#0c1528');
    rect(c, sx - 46, sy - 16, 92, 2, venues[id].light);
    c.fillStyle = '#fff4c7';
    c.font = 'bold 19px monospace';
    c.textAlign = 'center';
    c.fillText(left + ' : ' + right, sx, sy + 6);
  }

  c.restore();
}

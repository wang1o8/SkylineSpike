import {
  deriveGarmentShade,
  deriveWarmSkinTones,
  drawLinelessProfileCraniumAndFace,
} from './lineless/helpers';
import {
  drawNpcSvgBackHair,
  drawNpcSvgFrontHair,
  isNpcSvgHairReady,
  preloadAllNpcSvgHair,
  type NpcHairId,
} from './npcSvgHairCache';
import { getActiveCourtRimColor } from './realisticRenderer';
import type { CharacterVisualStyleId } from './types';
import type { Atmosphere } from './venue';

export type VenueNpcRole =
  | 'fan'
  | 'flag'
  | 'judge'
  | 'line'
  | 'coach'
  | 'sub'
  | 'crew'
  | 'press';

export interface StyledVenueNpcParams {
  role: VenueNpcRole;
  x: number;
  y: number;
  /** World scale relative to 122px playable athlete height (e.g. 0.86 sideline, 0.56 balcony) */
  scale: number;
  variantIndex: number;
  side: 0 | 1 | 2; // 0 = left team, 1 = right team, 2 = neutral
  timeSec: number;
  energy: number;
  state: Atmosphere;
  style: CharacterVisualStyleId;
  kits: readonly [string, string];
  seated?: boolean;
  gazeOffsetX?: number;
  detailLod?: 'high' | 'low';
  /** Clip legs/lower body for balcony spectators standing behind railings */
  clipLowerBody?: boolean;
}

// Dedicated simple NPC SVG hairstyles (12 standalone SVGs under public/assets/npc-hair/)
const BENCH_SUB_HAIR_IDS: readonly NpcHairId[] = [
  'npc_twintails',
  'npc_blunt_bob',
  'npc_visor_ponytail',
];
const FAN_HAIR_IDS: readonly NpcHairId[] = [
  'npc_short_crop',
  'npc_wavy_mid',
  'npc_side_part',
  'npc_twintails',
  'npc_blunt_bob',
  'npc_fluffy_bob',
  'npc_cap_crew',
  'npc_odango_braid',
];

function resolveNpcHairForRole(role: VenueNpcRole, variantIndex: number): NpcHairId {
  switch (role) {
    case 'judge':
      return 'npc_ref_headband';
    case 'coach':
      return 'npc_coach_slick';
    case 'sub':
      return BENCH_SUB_HAIR_IDS[Math.abs(variantIndex) % BENCH_SUB_HAIR_IDS.length];
    case 'press':
      return variantIndex % 2 === 0 ? 'npc_cap_crew' : 'npc_low_bun';
    case 'line':
      return 'npc_fluffy_bob';
    case 'crew':
      return 'npc_odango_braid';
    case 'flag':
    case 'fan':
    default:
      return FAN_HAIR_IDS[Math.abs(variantIndex) % FAN_HAIR_IDS.length];
  }
}

const NPC_HAIR_COLORS = [
  '#2B263D',
  '#5A3936',
  '#35405C',
  '#8C4A3B',
  '#C4854E',
  '#4F3B63',
  '#243347',
  '#6E4738',
  '#3F544C',
  '#7D5844',
] as const;

const NPC_SKIN_BASES = [
  '#FBDAC3',
  '#F7D1B5',
  '#F4C7A6',
  '#E4B08B',
  '#FAD7BE',
  '#F2C5A4',
] as const;

const NEUTRAL_FAN_TOPS = ['#EFE8D8', '#D7E3F0', '#E6D6C7', '#C9DACF', '#DCE0EE'] as const;

const PUPPET_INK = '#231C2D';

// ============================================================================
// ANATOMICAL 7.25-HEAD LIMB PRIMITIVES (matches playable skeleton.json metrics)
// Total standing height at scale = 1.0: ~122 px, feet strictly grounded at y = 0
// ============================================================================

function drawTaperedSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r1: number,
  r2: number,
  fill: string,
  outline: string | null,
  lineWidth: number = 1.4
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return;
  const nx = -dy / len;
  const ny = dx / len;

  ctx.beginPath();
  ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
  ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
  ctx.arc(x2, y2, r2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
  ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
  ctx.arc(x1, y1, r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawAthleticLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  kneeX: number,
  kneeY: number,
  ankleX: number,
  ankleY: number,
  pantsColor: string,
  skinColor: string,
  shoeColor: string,
  hasShorts: boolean,
  hasKneePad: boolean,
  outline: string | null
): void {
  if (hasShorts) {
    // Upper thigh in skin + shorts hem + athletic knee pad + white sock + sneaker
    drawTaperedSegment(ctx, hipX, hipY, kneeX, kneeY, 5.4, 4.1, skinColor, outline, 1.3);
    // Shorts cuff covering upper 42% of thigh
    const sEndX = hipX + (kneeX - hipX) * 0.44;
    const sEndY = hipY + (kneeY - hipY) * 0.44;
    drawTaperedSegment(ctx, hipX, hipY, sEndX, sEndY, 6.2, 5.6, pantsColor, outline, 1.35);
    // Lower leg (calf)
    drawTaperedSegment(ctx, kneeX, kneeY, ankleX, ankleY, 3.8, 2.7, skinColor, outline, 1.25);
    // Sock covering bottom 35% of shin
    const sockX = kneeX + (ankleX - kneeX) * 0.62;
    const sockY = kneeY + (ankleY - kneeY) * 0.62;
    drawTaperedSegment(ctx, sockX, sockY, ankleX, ankleY, 3.2, 2.9, '#FAF7F0', outline, 1.15);
    if (hasKneePad) {
      ctx.fillStyle = '#252B3F';
      ctx.beginPath();
      ctx.ellipse(kneeX + 0.8, kneeY, 4.3, 4.8, 0.1, 0, Math.PI * 2);
      ctx.fill();
      if (outline) {
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.15;
        ctx.stroke();
      }
    }
  } else {
    // Full trousers / tracksuit pants (coach, referee, press, casual fans)
    drawTaperedSegment(ctx, hipX, hipY, kneeX, kneeY, 5.8, 4.6, pantsColor, outline, 1.35);
    drawTaperedSegment(ctx, kneeX, kneeY, ankleX, ankleY, 4.4, 3.4, pantsColor, outline, 1.3);
  }

  // Grounded athletic sneaker / dress shoe (bottom sits cleanly on y = 0)
  ctx.beginPath();
  ctx.moveTo(ankleX - 3.5, ankleY - 1.5);
  ctx.lineTo(ankleX + 7.2, ankleY - 0.5);
  ctx.quadraticCurveTo(ankleX + 9.2, ankleY + 2.4, ankleX + 6.5, ankleY + 3.2);
  ctx.lineTo(ankleX - 4.2, ankleY + 3.2);
  ctx.closePath();
  ctx.fillStyle = shoeColor;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
}

function drawAthleticArm(
  ctx: CanvasRenderingContext2D,
  shX: number,
  shY: number,
  elX: number,
  elY: number,
  handX: number,
  handY: number,
  sleeveColor: string,
  skinColor: string,
  longSleeve: boolean,
  outline: string | null
): void {
  if (longSleeve) {
    drawTaperedSegment(ctx, shX, shY, elX, elY, 4.2, 3.5, sleeveColor, outline, 1.25);
    drawTaperedSegment(ctx, elX, elY, handX, handY, 3.3, 2.5, sleeveColor, outline, 1.2);
  } else {
    // Short athletic jersey sleeve (upper 45%) + bare athletic forearm
    drawTaperedSegment(ctx, shX, shY, elX, elY, 3.7, 3.0, skinColor, outline, 1.2);
    const slX = shX + (elX - shX) * 0.52;
    const slY = shY + (elY - shY) * 0.52;
    drawTaperedSegment(ctx, shX, shY, slX, slY, 4.5, 4.0, sleeveColor, outline, 1.25);
    drawTaperedSegment(ctx, elX, elY, handX, handY, 2.9, 2.2, skinColor, outline, 1.15);
  }
  // Sculpted hand
  ctx.beginPath();
  ctx.arc(handX, handY, 2.9, 0, Math.PI * 2);
  ctx.fillStyle = skinColor;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
}

/**
 * Renders a style-synchronized NPC matching either:
 * - `the_spike_puppet`: crisp cel-inked athletic silhouette, puppet-shaded far limbs, real SVG anime hair
 * - `lineless_spike`: zero-outline 7.25-head athletic figure, warm lineless skin/garment shading, real SVG anime hair
 */
export function drawStyledVenueNpc(
  ctx: CanvasRenderingContext2D,
  params: StyledVenueNpcParams
): void {
  const {
    role,
    x,
    y,
    scale,
    variantIndex,
    side,
    timeSec,
    energy,
    state,
    style,
    kits,
    seated: seatedOverride = false,
    gazeOffsetX = 0,
    detailLod = 'high',
    clipLowerBody = false,
  } = params;

  const isLineless = style === 'lineless_spike';
  const outline = isLineless ? null : PUPPET_INK;
  const crowd = role === 'fan' || role === 'flag';
  const ref = role === 'judge' || role === 'line';

  const groupPhase = (variantIndex % 4) * 0.55;
  const beat = Math.sin(3.1 * timeSec + variantIndex * 1.37 + groupPhase);
  const wave = Math.sin(10.2 * timeSec + variantIndex * 2.15 + groupPhase);
  const point = state.cue === 'point' || state.cue === 'win';
  const celebrate = point && state.age < 2.1;

  // Resolve role-specific outfit palette
  const teamPrimary = side === 0 ? kits[0] : side === 1 ? kits[1] : NEUTRAL_FAN_TOPS[variantIndex % NEUTRAL_FAN_TOPS.length];
  const topColor = ref
    ? '#F7F5EE'
    : role === 'press'
      ? '#344156'
      : role === 'crew'
        ? '#2E9A94'
        : role === 'coach'
          ? '#222A42'
          : crowd && variantIndex % 3 === 1
            ? NEUTRAL_FAN_TOPS[variantIndex % NEUTRAL_FAN_TOPS.length]
            : teamPrimary;
  const topShade = deriveGarmentShade(topColor, 1);
  const topFar = deriveGarmentShade(topColor, 2);
  const pantsColor =
    role === 'sub'
      ? '#1E2438'
      : ref
        ? '#232B42'
        : role === 'coach'
          ? '#1C2235'
          : '#2C3449';
  const pantsFar = deriveGarmentShade(pantsColor, 1);
  const accentColor =
    role === 'coach'
      ? kits[side === 1 ? 1 : 0]
      : role === 'judge' || role === 'line'
        ? '#263B6E'
        : role === 'press'
          ? '#64C2FF'
          : '#FFF9EC';
  const shoeColor = role === 'sub' ? '#F8F4EB' : role === 'coach' ? '#2A3042' : '#ECE7DC';

  const skinBaseHex = NPC_SKIN_BASES[variantIndex % NPC_SKIN_BASES.length];
  const skinTones = deriveWarmSkinTones(skinBaseHex);
  const hairBaseHex = NPC_HAIR_COLORS[variantIndex % NPC_HAIR_COLORS.length];
  const hairColors = {
    base: hairBaseHex,
    shade: deriveGarmentShade(hairBaseHex, 1),
    deepShade: deriveGarmentShade(hairBaseHex, 2),
    light: hairBaseHex,
    angelRing: 'rgba(255, 252, 240, 0.34)',
  };
  const npcHairId = resolveNpcHairForRole(role, variantIndex);
  preloadAllNpcSvgHair();

  const seated = seatedOverride || (role === 'sub' && energy < 0.45);
  const hasShorts = role === 'sub';
  const longSleeve = role === 'coach' || role === 'press' || (crowd && variantIndex % 2 === 0);

  // Facing direction: left side faces +X (toward court center), right side faces -X, neutral tracks ball
  const flip =
    side === 1
      ? -1
      : side === 2
        ? gazeOffsetX < -0.15
          ? -1
          : 1
        : 1;

  const lift = crowd || role === 'sub' ? energy * (6.5 + wave * 3.5) : 0;
  const bounceY = -lift + beat * 0.7;

  // Anatomical joint coordinates in 122px character space (feet strictly at y = 0)
  const hipY = (seated ? -36 : -66) + bounceY;
  const hipX = 0;
  const shoulderY = hipY - 31;
  const neckY = hipY - 36;
  const headY = neckY - 11;

  // Arm pose computation by role
  let nearHandX = 6;
  let nearHandY = shoulderY + 34;
  let farHandX = 11;
  let farHandY = shoulderY + 32;

  if (ref) {
    nearHandX = -6;
    nearHandY = shoulderY + 33;
    farHandX = 10;
    farHandY = shoulderY + 32;
    if (celebrate && role === 'judge') {
      const pointSide = state.team === 'left' ? -1 : 1;
      if (pointSide * flip > 0) {
        farHandX = 34;
        farHandY = shoulderY - 4;
      } else {
        nearHandX = -32;
        nearHandY = shoulderY - 4;
      }
    } else if (role === 'judge' && state.cue === 'serve') {
      farHandX = 18;
      farHandY = shoulderY - 22;
    } else if (role === 'line') {
      farHandX = 22;
      farHandY = celebrate && state.out ? shoulderY - 28 : shoulderY + 18;
    }
  } else if (role === 'coach') {
    nearHandX = 12;
    nearHandY = shoulderY + 12; // Holding clipboard
    farHandX = energy > 0.14 ? 32 : 16;
    farHandY = energy > 0.14 ? shoulderY - 12 : shoulderY + 16;
  } else if (role === 'press') {
    nearHandX = 14;
    nearHandY = headY + 4;
    farHandX = 20;
    farHandY = headY + 4;
  } else if (role === 'crew') {
    nearHandX = 14;
    nearHandY = shoulderY + 18;
    farHandX = 19;
    farHandY = shoulderY + 16;
  } else if (role === 'flag') {
    nearHandX = -8 - energy * 6;
    nearHandY = shoulderY + 20 - energy * 38;
    farHandX = 22;
    farHandY = shoulderY - 14 - energy * 16;
  } else if (crowd || role === 'sub') {
    if (energy > 0.15) {
      nearHandX = -10 - energy * 7;
      nearHandY = shoulderY - 10 - energy * (24 + wave * 6);
      farHandX = 16 + energy * 7;
      farHandY = shoulderY - 12 - energy * (24 - wave * 5);
    } else {
      // Relaxed rhythmic clapping / attentive pose
      nearHandX = 6 + beat * 2.4;
      nearHandY = shoulderY + 14 + beat * 1.4;
      farHandX = 12 - beat * 2.2;
      farHandY = shoulderY + 13 - beat * 1.4;
    }
  }

  const nearElX = (hipX - 4 + nearHandX) * 0.5 - 3;
  const nearElY = (shoulderY + nearHandY) * 0.5 + 5;
  const farElX = (hipX + 5 + farHandX) * 0.5 + 2;
  const farElY = (shoulderY + farHandY) * 0.5 + 5;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * flip, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ground contact shadow
  if (!clipLowerBody) {
    ctx.fillStyle = 'rgba(18, 22, 42, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 15, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 1. FAR ARM (behind torso, slightly shaded like puppet far limbs)
  drawAthleticArm(
    ctx,
    hipX + 4.5,
    shoulderY + 2,
    farElX,
    farElY,
    farHandX,
    farHandY,
    topFar,
    skinTones.shade,
    longSleeve,
    outline
  );

  // Far hand role props (flag, pennant, line judge flag)
  if (role === 'line') {
    const flagDir = celebrate && state.out ? -1 : 1;
    ctx.strokeStyle = '#2B3046';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(farHandX, farHandY);
    ctx.lineTo(farHandX + 3, farHandY + flagDir * 22);
    ctx.stroke();
    ctx.fillStyle = '#E8443C';
    ctx.fillRect(farHandX + 3, farHandY + flagDir * 22, 16, -flagDir * 12);
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(farHandX + 3, farHandY + flagDir * 22, 16, -flagDir * 12);
    }
  } else if (role === 'flag') {
    ctx.save();
    ctx.translate(farHandX, farHandY);
    ctx.rotate(0.14 * beat + energy * wave * 0.28);
    ctx.strokeStyle = '#EFE1C1';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -40);
    ctx.stroke();
    ctx.fillStyle = teamPrimary;
    ctx.beginPath();
    ctx.moveTo(0, -39);
    ctx.lineTo(28, -32);
    ctx.lineTo(0, -24);
    ctx.closePath();
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.15;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. LEGS (far leg then near leg, feet anchored strictly on y = 0)
  if (!clipLowerBody) {
    if (seated) {
      drawAthleticLeg(
        ctx,
        hipX + 3,
        hipY + 2,
        hipX + 18,
        hipY + 8,
        hipX + 17,
        -3,
        pantsFar,
        skinTones.shade,
        shoeColor,
        hasShorts,
        hasShorts,
        outline
      );
      drawAthleticLeg(
        ctx,
        hipX - 2,
        hipY + 3,
        hipX + 13,
        hipY + 9,
        hipX + 12,
        -3,
        pantsColor,
        skinTones.base,
        shoeColor,
        hasShorts,
        hasShorts,
        outline
      );
    } else {
      drawAthleticLeg(
        ctx,
        hipX + 3.5,
        hipY + 1,
        hipX + 6.5,
        hipY * 0.5 + 1,
        hipX + 7.5,
        -3,
        pantsFar,
        skinTones.shade,
        shoeColor,
        hasShorts,
        hasShorts,
        outline
      );
      drawAthleticLeg(
        ctx,
        hipX - 3.5,
        hipY + 1,
        hipX - 4.5,
        hipY * 0.5 + 1,
        hipX - 5.5,
        -3,
        pantsColor,
        skinTones.base,
        shoeColor,
        hasShorts,
        hasShorts,
        outline
      );
    }
  }

  // 3. ATHLETIC TORSO (tapered 7.25-head silhouette with garment shadow plane & collar)
  ctx.beginPath();
  ctx.moveTo(-7.5, hipY + 3);
  ctx.quadraticCurveTo(-8.8, hipY - 12, -9.8, shoulderY);
  ctx.quadraticCurveTo(0, shoulderY - 5, 9.6, shoulderY);
  ctx.quadraticCurveTo(8.5, hipY - 12, 7.6, hipY + 3);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();

  // Cel garment shadow on rear half of torso
  ctx.beginPath();
  ctx.moveTo(-7.5, hipY + 3);
  ctx.quadraticCurveTo(-8.8, hipY - 12, -9.8, shoulderY);
  ctx.lineTo(-1.5, shoulderY - 2);
  ctx.lineTo(-2.5, hipY + 3);
  ctx.closePath();
  ctx.fillStyle = topShade;
  ctx.fill();

  if (outline) {
    ctx.beginPath();
    ctx.moveTo(-7.5, hipY + 3);
    ctx.quadraticCurveTo(-8.8, hipY - 12, -9.8, shoulderY);
    ctx.quadraticCurveTo(0, shoulderY - 5, 9.6, shoulderY);
    ctx.quadraticCurveTo(8.5, hipY - 12, 7.6, hipY + 3);
    ctx.closePath();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Role uniform detailing (V-collar, stripe, team jersey accent, whistle lanyard)
  if (detailLod === 'high') {
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-4, shoulderY - 1);
    ctx.lineTo(1, shoulderY + 5);
    ctx.lineTo(5.5, shoulderY - 1);
    ctx.stroke();

    if (role === 'sub' || role === 'coach') {
      ctx.fillStyle = accentColor;
      ctx.fillRect(-7.2, hipY - 4, 14.4, 2.8);
    } else if (role === 'judge') {
      // Referee whistle lanyard
      ctx.strokeStyle = '#263B6E';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-2, shoulderY + 1);
      ctx.lineTo(1.5, shoulderY + 13);
      ctx.lineTo(4.5, shoulderY + 1);
      ctx.stroke();
    }
  }

  // 4. NECK & HEAD WITH REAL SVG ANIME HAIR (shared with playable characters!)
  const headShiftX = Math.max(-2.4, Math.min(2.4, gazeOffsetX * flip * 2.2));
  ctx.save();
  ctx.translate(headShiftX, headY);

  // Neck
  ctx.fillStyle = skinTones.shade;
  ctx.fillRect(-2.6, 5.5, 5.2, 6.5);
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(-2.6, 5.5, 5.2, 6.5);
  }

  const hairReady = isNpcSvgHairReady(npcHairId, hairColors, accentColor, style);

  // 4a. Back hair (dedicated simple NPC SVG when loaded; sculpted vector fallback on first frame/headless)
  if (hairReady) {
    drawNpcSvgBackHair(ctx, npcHairId, hairColors, accentColor, style);
  } else {
    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.ellipse(-4.5, 2.5, 7.2, 11.5, -0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4b. Sculpted side-profile head & face (using real lineless helper for Lineless; cel-inked profile for The Spike)
  if (isLineless) {
    drawLinelessProfileCraniumAndFace(
      ctx,
      {
        skinTones,
        isBackTurn: false,
        rim: { color: getActiveCourtRimColor(), alpha: 0.25 },
        isGhost: false,
        hairColors,
      },
      { hairColors }
    );
  } else {
    // Crisp The Spike side-profile anime head matching shared/head.png
    ctx.fillStyle = skinTones.base;
    ctx.beginPath();
    ctx.ellipse(0.5, 0, 7.6, 8.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Subtle anime nose bridge + jaw contour
    ctx.fillStyle = skinTones.shade;
    ctx.beginPath();
    ctx.arc(-1.5, 3.2, 4.2, 0.2, Math.PI * 0.95);
    ctx.fill();
    ctx.strokeStyle = PUPPET_INK;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.ellipse(0.5, 0, 7.6, 8.6, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Expressive anime eye + eyebrow
    if (detailLod === 'high') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(4.4, 0.6, 1.9, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PUPPET_INK;
      ctx.beginPath();
      ctx.ellipse(4.7, 0.7, 1.15, 1.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(4.2, 0.0, 0.45, 0, Math.PI * 2);
      ctx.fill();
      // Upper lash & brow
      ctx.strokeStyle = PUPPET_INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(2.7, -1.3);
      ctx.lineTo(6.3, -1.0);
      ctx.stroke();
      if (energy > 0.35) {
        ctx.fillStyle = '#C95663';
        ctx.beginPath();
        ctx.ellipse(4.4, 4.8, 1.7, 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 4c. Front hair, bangs & role accessories (dedicated simple NPC SVG matched to visual style!)
  if (hairReady) {
    drawNpcSvgFrontHair(ctx, npcHairId, hairColors, accentColor, style);
  } else {
    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.arc(0, -2.5, 8.4, Math.PI * 0.95, Math.PI * 0.05, false);
    ctx.lineTo(7.8, 1.2);
    ctx.lineTo(4.2, -2.4);
    ctx.lineTo(1.2, 1.6);
    ctx.lineTo(-1.8, -2.6);
    ctx.lineTo(-5.5, 2.5);
    ctx.closePath();
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    // Angel-ring hair highlight
    ctx.strokeStyle = hairColors.angelRing;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-0.5, -4.5, 5.2, Math.PI * 1.15, Math.PI * 1.75);
    ctx.stroke();
  }

  ctx.restore();

  // 5. NEAR ARM & FOREGROUND ROLE PROPS
  drawAthleticArm(
    ctx,
    hipX - 4.5,
    shoulderY + 2,
    nearElX,
    nearElY,
    nearHandX,
    nearHandY,
    topColor,
    skinTones.base,
    longSleeve,
    outline
  );

  if (role === 'coach' && detailLod === 'high') {
    ctx.fillStyle = '#8C5B34';
    ctx.fillRect(nearHandX - 2, nearHandY - 8, 11, 14);
    ctx.fillStyle = '#F7F2E7';
    ctx.fillRect(nearHandX, nearHandY - 6, 7.5, 10.5);
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(nearHandX - 2, nearHandY - 8, 11, 14);
    }
  } else if (role === 'press') {
    ctx.fillStyle = '#1E2436';
    ctx.fillRect(nearHandX - 2, headY - 2, 15, 10);
    ctx.fillStyle = '#4B5B78';
    ctx.fillRect(nearHandX + 12, headY - 0.5, 8, 7);
    if (energy > 0.12 && state.age < 0.14) {
      ctx.fillStyle = '#FFFCE8';
      ctx.beginPath();
      ctx.arc(nearHandX + 21, headY + 2.5, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (role === 'crew') {
    if (state.cue === 'point' || state.cue === 'win') {
      ctx.strokeStyle = '#DFBA8F';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(nearHandX, nearHandY - 4);
      ctx.lineTo(nearHandX + 18, 0);
      ctx.stroke();
      ctx.fillStyle = '#F5EFE2';
      ctx.fillRect(nearHandX + 8, -3, 22, 4);
    } else {
      // Holding official yellow/blue volleyball
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(nearHandX + 4, nearHandY, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3674B8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(nearHandX + 4, nearHandY, 6.0, -0.5, 2.3);
      ctx.stroke();
      if (outline) {
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(nearHandX + 4, nearHandY, 6.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

import { resolveBaseCharacterId } from '../cutoutUniforms';
import {
  drawLinelessSvgBackHair, drawLinelessSvgBackTurn, drawLinelessSvgFrontHair, isLinelessSvgHairReady,
} from '../lineless/svgHairCache';
import skeletonData from './skeleton.json';
import { getBakedPuppetParts, type PuppetPalette, type PuppetSprite } from './puppetCache';
import {
  resolvePuppetCharacterSpec,
  type HairBackArchetypeKey,
  type HairFrontArchetypeKey,
} from './registry';

export interface HairPartOffset {
  readonly dx: number;
  readonly dy: number;
  readonly scale: number;
}

const HAIR_OFFSET_STORAGE_KEY = 'spike_girls_puppet_hair_offsets_v1';

// Per-archetype pixel-calibrated default offsets verified via 4.2x Contact Sheet against shared/head.png (64x64, origin 23,41)
const DEFAULT_HAIR_F_OFFSETS: Readonly<Record<HairFrontArchetypeKey, HairPartOffset>> = {
  hair_f_curtain: { dx: -0.3, dy: -0.5, scale: 1.0 },
  hair_f_fluffy: { dx: -0.7, dy: 0.3, scale: 1.0 },
  hair_f_long_side: { dx: -0.5, dy: -0.1, scale: 1.0 },
  hair_f_parted: { dx: -0.2, dy: -0.1, scale: 1.0 },
  hair_f_short: { dx: -0.3, dy: 0.1, scale: 1.0 },
  hair_f_spiky: { dx: 1.5, dy: 0.6, scale: 1.06 },
  hair_f_straight: { dx: 0.6, dy: -0.6, scale: 1.02 },
  hair_f_swept: { dx: 0.8, dy: -0.3, scale: 1.03 },
};

// Per-archetype default back-hair offsets verified via 4.2x Contact Sheet (s_part_hair_b origin 54,65, scale 0.33)
const DEFAULT_HAIR_B_OFFSETS: Readonly<Record<HairBackArchetypeKey, HairPartOffset>> = {
  hair_b_bob: { dx: -12.7, dy: 8.4, scale: 1.0 },
  hair_b_braid: { dx: -19.5, dy: 12.8, scale: 1.12 },
  hair_b_high_bun: { dx: -10.4, dy: 4.6, scale: 1.0 },
  hair_b_long: { dx: -18.7, dy: 13.1, scale: 1.15 },
  hair_b_ponytail: { dx: -10.8, dy: 10.5, scale: 1.14 },
  hair_b_short: { dx: -5.5, dy: 0.5, scale: 0.88 },
  hair_b_twintails: { dx: -14.2, dy: 11.2, scale: 1.24 },
};

const liveHairFrontOffsets: Record<HairFrontArchetypeKey, HairPartOffset> = {
  ...DEFAULT_HAIR_F_OFFSETS,
};
const liveHairBackOffsets: Record<HairBackArchetypeKey, HairPartOffset> = {
  ...DEFAULT_HAIR_B_OFFSETS,
};

function loadSavedHairOffsets(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(HAIR_OFFSET_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      hairFront?: Partial<Record<HairFrontArchetypeKey, Partial<HairPartOffset>>>;
      hairBack?: Partial<Record<HairBackArchetypeKey, Partial<HairPartOffset>>>;
    };
    if (parsed.hairFront) {
      for (const k of Object.keys(DEFAULT_HAIR_F_OFFSETS) as HairFrontArchetypeKey[]) {
        const v = parsed.hairFront[k];
        if (v && Number.isFinite(v.dx) && Number.isFinite(v.dy) && Number.isFinite(v.scale)) {
          liveHairFrontOffsets[k] = { dx: Number(v.dx), dy: Number(v.dy), scale: Number(v.scale) };
        }
      }
    }
    if (parsed.hairBack) {
      for (const k of Object.keys(DEFAULT_HAIR_B_OFFSETS) as HairBackArchetypeKey[]) {
        const v = parsed.hairBack[k];
        if (v && Number.isFinite(v.dx) && Number.isFinite(v.dy) && Number.isFinite(v.scale)) {
          liveHairBackOffsets[k] = { dx: Number(v.dx), dy: Number(v.dy), scale: Number(v.scale) };
        }
      }
    }
  } catch {
    // Ignore malformed localStorage entries
  }
}

function persistHairOffsets(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      HAIR_OFFSET_STORAGE_KEY,
      JSON.stringify({ hairFront: liveHairFrontOffsets, hairBack: liveHairBackOffsets })
    );
  } catch {
    // Ignore storage quota errors
  }
}

loadSavedHairOffsets();

export function getPuppetHairFrontOffset(key: HairFrontArchetypeKey): HairPartOffset {
  return liveHairFrontOffsets[key] ?? DEFAULT_HAIR_F_OFFSETS.hair_f_curtain;
}

export function getPuppetHairBackOffset(key: HairBackArchetypeKey): HairPartOffset {
  return liveHairBackOffsets[key] ?? DEFAULT_HAIR_B_OFFSETS.hair_b_long;
}

export function setPuppetHairFrontOffset(key: HairFrontArchetypeKey, next: HairPartOffset): void {
  liveHairFrontOffsets[key] = {
    dx: Math.round(next.dx * 100) / 100,
    dy: Math.round(next.dy * 100) / 100,
    scale: Math.round(next.scale * 100) / 100,
  };
  persistHairOffsets();
}

export function setPuppetHairBackOffset(key: HairBackArchetypeKey, next: HairPartOffset): void {
  liveHairBackOffsets[key] = {
    dx: Math.round(next.dx * 100) / 100,
    dy: Math.round(next.dy * 100) / 100,
    scale: Math.round(next.scale * 100) / 100,
  };
  persistHairOffsets();
}

export function resetPuppetHairOffset(
  kind: 'front' | 'back',
  key: HairFrontArchetypeKey | HairBackArchetypeKey
): void {
  if (kind === 'front') {
    const k = key as HairFrontArchetypeKey;
    liveHairFrontOffsets[k] = { ...DEFAULT_HAIR_F_OFFSETS[k] };
  } else {
    const k = key as HairBackArchetypeKey;
    liveHairBackOffsets[k] = { ...DEFAULT_HAIR_B_OFFSETS[k] };
  }
  persistHairOffsets();
}

export function resetAllPuppetHairOffsets(): void {
  for (const k of Object.keys(DEFAULT_HAIR_F_OFFSETS) as HairFrontArchetypeKey[]) {
    liveHairFrontOffsets[k] = { ...DEFAULT_HAIR_F_OFFSETS[k] };
  }
  for (const k of Object.keys(DEFAULT_HAIR_B_OFFSETS) as HairBackArchetypeKey[]) {
    liveHairBackOffsets[k] = { ...DEFAULT_HAIR_B_OFFSETS[k] };
  }
  persistHairOffsets();
}

export function exportPuppetHairOffsetsJson(): string {
  return JSON.stringify(
    { hairFront: liveHairFrontOffsets, hairBack: liveHairBackOffsets },
    null,
    2
  );
}

interface PartDef {
  width: number;
  height: number;
  xorigin: number;
  yorigin: number;
  scaleX: number;
  scaleY: number;
}

const PARTS = skeletonData.parts as Record<string, PartDef>;
const METRICS = skeletonData.metrics;
const HORIZONTAL_TO_DOWN = Math.PI / 2;

function drawSpikePart(
  ctx: CanvasRenderingContext2D,
  img: PuppetSprite,
  partKey: keyof typeof PARTS
): void {
  const def = PARTS[partKey];
  // Arms and legs face +X in the source art. Narrow only their transverse axis.
  const thickness = partKey.startsWith('arm_') || partKey.startsWith('leg_') ? 0.95 : 1;
  const scaleY = def.scaleY * thickness;
  ctx.drawImage(
    img,
    -def.xorigin * def.scaleX,
    -def.yorigin * scaleY,
    def.width * def.scaleX,
    def.height * scaleY
  );
}

export interface PuppetDrawInput {
  characterId: string;
  jerseyNumber: number;
  palette: PuppetPalette;
  bodyScaleX: number;
  hipX: number;
  hipY: number;
  spineRot: number;
  neckX: number;
  neckY: number;
  headRot: number;
  headYawSquash: number;
  hairSwayRad: number;
  isBackTurn: boolean;
  farHipX: number;
  nearHipX: number;
  legHipY: number;
  farIK: { hipFlex: number; kneeBend: number };
  nearIK: { hipFlex: number; kneeBend: number };
  farFootPitch: number;
  nearFootPitch: number;
  farShoulderX: number;
  farShoulderY: number;
  farShoulderRot: number;
  farElbowBend: number;
  farHandRot: number;
  nearShoulderX: number;
  nearShoulderY: number;
  nearShoulderRot: number;
  nearElbowBend: number;
  nearHandRot: number;
  handMode: 'open' | 'fist';
}

function drawPuppetLeg(
  ctx: CanvasRenderingContext2D,
  thighImg: PuppetSprite,
  thighKey: 'leg_l1' | 'leg_r1',
  shinImg: PuppetSprite,
  shinKey: 'leg_l2' | 'leg_r2',
  footImg: PuppetSprite,
  footKey: 'foot_l' | 'foot_r',
  hipX: number,
  hipY: number,
  hipFlex: number,
  kneeBend: number,
  footPitch: number
): void {
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(-hipFlex);

  // Draw shin + knee cap FIRST, then thigh + upper kneepad OVER it so the knee joint wraps seamlessly with zero split!
  ctx.save();
  ctx.translate(0, METRICS.thighLen);
  ctx.rotate(kneeBend);

  ctx.save();
  ctx.rotate(HORIZONTAL_TO_DOWN);
  drawSpikePart(ctx, shinImg, shinKey);
  ctx.restore();

  ctx.translate(0, METRICS.shinLen);
  ctx.rotate(hipFlex - kneeBend + footPitch);
  drawSpikePart(ctx, footImg, footKey);
  ctx.restore();

  ctx.save();
  ctx.rotate(HORIZONTAL_TO_DOWN);
  drawSpikePart(ctx, thighImg, thighKey);
  ctx.restore();

  ctx.restore();
}

function drawPuppetArm(
  ctx: CanvasRenderingContext2D,
  upperImg: PuppetSprite,
  upperKey: 'arm_l1' | 'arm_r1',
  forearmImg: PuppetSprite,
  forearmKey: 'arm_l2' | 'arm_r2',
  handImg: PuppetSprite,
  handKey: 'hand_l' | 'hand_r',
  shoulderX: number,
  shoulderY: number,
  shoulderRot: number,
  elbowBend: number,
  handRot: number
): void {
  ctx.save();
  ctx.translate(shoulderX, shoulderY);
  ctx.rotate(shoulderRot);

  ctx.save();
  ctx.rotate(HORIZONTAL_TO_DOWN);
  drawSpikePart(ctx, upperImg, upperKey);
  ctx.restore();

  ctx.translate(0, METRICS.upperArmLen);
  ctx.rotate(-elbowBend);

  ctx.save();
  ctx.rotate(HORIZONTAL_TO_DOWN);
  drawSpikePart(ctx, forearmImg, forearmKey);
  ctx.restore();

  ctx.translate(0, METRICS.foreArmLen);
  ctx.rotate(handRot * 0.35 + HORIZONTAL_TO_DOWN);
  drawSpikePart(ctx, handImg, handKey);
  ctx.restore();
}

export function drawTheSpikePuppet(ctx: CanvasRenderingContext2D, input: PuppetDrawInput): boolean {
  const characterId = resolveBaseCharacterId(input.characterId);
  const spec = resolvePuppetCharacterSpec(characterId);
  const transform = ctx.getTransform?.();
  const baked = getBakedPuppetParts({
    mirrored: !!transform && transform.a * transform.d < transform.b * transform.c,
    characterId,
    jerseyNumber: input.jerseyNumber,
    palette: input.palette,
  });
  const { palette } = input;
  const hair = {
    base: palette.hairBase, light: palette.hairLight, shade: palette.hairShade,
    deepShade: palette.hairShade, angelRing: palette.hairLight,
  };
  const accent = palette.jerseyAccent;
  const sway = { c0: 0, c1: input.hairSwayRad, c2: 0, acc: 0 };
  if (characterId !== 'akira' && !isLinelessSvgHairReady(characterId, hair, accent)) return false;
  if (!baked) return false;

  // Authentic 3/4 view (character facing +X right):
  // - NEAR shoulder (tay trước / gần camera) sits BACK on the left side of the torso (-shBack)
  // - FAR shoulder (tay sau / xa camera) sits FORWARD on the right side of the chest (+shFront)
  const cosS = Math.cos(input.spineRot);
  const sinS = Math.sin(input.spineRot);
  const bodyWidth = input.bodyScaleX * 0.92;
  const shY = -30.5;
  const nearLocalX = -5.8 * bodyWidth;
  const farLocalX = 5.4 * bodyWidth;
  const nearShX = input.hipX + nearLocalX * cosS - shY * sinS;
  const nearShY = input.hipY + nearLocalX * sinS + shY * cosS;
  const farShX = input.hipX + farLocalX * cosS - shY * sinS;
  const farShY = input.hipY + farLocalX * sinS + shY * cosS;

  // Head anchor along spine top
  const neckLocalY = -36.0;
  const neckWorldX = input.hipX - neckLocalY * sinS;
  const neckWorldY = input.hipY + neckLocalY * cosS;
  const headLocalY = -41.5;
  const headWorldX = input.hipX - headLocalY * sinS;
  const headWorldY = input.hipY + headLocalY * cosS;

  // Keep the existing preview controls relative to each archetype's original calibration.
  const positionHair = (live: HairPartOffset, initial: HairPartOffset) => {
    ctx.translate(live.dx - initial.dx, live.dy - initial.dy);
    const ratio = live.scale / initial.scale;
    ctx.scale(ratio, ratio);
    if (!baked.hairFront) {
      // The shared head is 64x64, anchored at (23,41), with the face centred near (32,32).
      ctx.translate(2.6, -2.6);
      ctx.scale(0.97, 0.97);
    }
  };

  const drawBackHairAttached = () => {
    ctx.save();
    ctx.translate(headWorldX, headWorldY);
    ctx.rotate(input.spineRot * 0.42 + input.headRot);
    ctx.scale(spec.headScale * input.headYawSquash, spec.headScale);
    positionHair(getPuppetHairBackOffset(spec.hairBack), DEFAULT_HAIR_B_OFFSETS[spec.hairBack]);
    if (baked.hairBack) {
      ctx.rotate(0.21 + input.hairSwayRad * 0.23);
      ctx.scale(4.15, 4.15);
      drawSpikePart(ctx, baked.hairBack, 'hair_b');
    } else if (input.isBackTurn) {
      drawLinelessSvgBackTurn(ctx, characterId, hair, accent, sway);
    } else {
      drawLinelessSvgBackHair(ctx, characterId, hair, accent, sway);
    }
    ctx.restore();
  };

  // 1. Back hair (behind body & head when not back-turned, locked to head origin)
  if (!input.isBackTurn) {
    drawBackHairAttached();
  }

  // 2. Far arm (tay sau tiến lên -> drawn BEHIND body at +shFront)
  drawPuppetArm(
    ctx,
    baked.armR1,
    'arm_r1',
    baked.armR2,
    'arm_r2',
    baked.handR,
    'hand_r',
    farShX,
    farShY,
    input.farShoulderRot,
    input.farElbowBend,
    input.farHandRot
  );

  // 3. Far leg (behind pelvis)
  drawPuppetLeg(
    ctx,
    baked.legR1,
    'leg_r1',
    baked.legR2,
    'leg_r2',
    baked.footR,
    'foot_r',
    input.farHipX + 1.5,
    input.legHipY,
    input.farIK.hipFlex,
    input.farIK.kneeBend,
    input.farFootPitch
  );

  // 4. Pelvis (shorts center hub tucked cleanly under waist hem so zero dark box sticks out behind back!)
  ctx.save();
  ctx.translate(input.hipX + 1.0, input.hipY + 1.5);
  ctx.rotate(input.spineRot * 0.88);
  ctx.scale(bodyWidth, 1);
  drawSpikePart(ctx, baked.pelvis, 'pelvis');
  ctx.restore();

  // 5. Near leg (shorts cuff & knee-pad integrated directly on leg_l1/l2)
  drawPuppetLeg(
    ctx,
    baked.legL1,
    'leg_l1',
    baked.legL2,
    'leg_l2',
    baked.footL,
    'foot_l',
    input.nearHipX - 1.5,
    input.legHipY,
    input.nearIK.hipFlex,
    input.nearIK.kneeBend,
    input.nearFootPitch
  );

  // 6. Waist & Upper Chest Body (segmented The Spike torso)
  ctx.save();
  ctx.translate(input.hipX, input.hipY);
  ctx.rotate(input.spineRot);
  ctx.scale(bodyWidth, 1);
  drawSpikePart(ctx, baked.waist, 'waist');
  ctx.translate(0, -17.5);
  drawSpikePart(ctx, baked.body, 'body');
  ctx.restore();

  // 7. Standalone Neck
  ctx.save();
  ctx.translate(neckWorldX, neckWorldY + 1.5);
  ctx.rotate(input.spineRot * 0.65 + input.headRot * 0.35);
  drawSpikePart(ctx, baked.neck, 'neck');
  ctx.restore();

  // 8. Head + Pixel-Calibrated Front Hair (zero fake ellipse, zero forehead/crown gap!)
  ctx.save();
  ctx.translate(headWorldX, headWorldY);
  ctx.rotate(input.spineRot * 0.42 + input.headRot);
  ctx.scale(spec.headScale * input.headYawSquash, spec.headScale);
  drawSpikePart(ctx, baked.head, 'head');

  ctx.save();
  positionHair(getPuppetHairFrontOffset(spec.hairFront), DEFAULT_HAIR_F_OFFSETS[spec.hairFront]);
  if (baked.hairFront) {
    ctx.rotate(input.hairSwayRad * 0.14);
    drawSpikePart(ctx, baked.hairFront, 'hair_f');
  } else if (!input.isBackTurn) {
    drawLinelessSvgFrontHair(ctx, characterId, hair, accent);
  }
  ctx.restore();
  ctx.restore();

  // 9. Back hair in front if back-turned
  if (input.isBackTurn) {
    drawBackHairAttached();
  }

  // 10. Near arm (tay trước lùi lại -> drawn IN FRONT of body at -shBack)
  drawPuppetArm(
    ctx,
    baked.armL1,
    'arm_l1',
    baked.armL2,
    'arm_l2',
    baked.handL,
    'hand_l',
    nearShX,
    nearShY,
    input.nearShoulderRot,
    input.nearElbowBend,
    input.nearHandRot
  );

  return true;
}


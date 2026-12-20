import type { LinelessCharacterProfile } from '../linelessProfiles';
import type { LegIKSolution } from '../realisticRenderer';
import type {
  CharacterAppearance,
  CharacterData,
} from '../types';

export type { LegIKSolution };

export type LinelessHandMode =
  | 'relaxed'
  | 'fist'
  | 'open_spread'
  | 'flat_strike'
  | 'cupped_set';

export interface LinelessRimLight {
  color: string;
  alpha: number;
}

export interface LinelessDelayedHair {
  c0: number;
  c1: number;
  c2: number;
  acc: number;
}

export interface LinelessSkinTones {
  light: string;
  base: string;
  backBase: string;
  backShade: string;
  shade: string;
  deepShade: string;
  ink: string;
}

export interface LinelessHairColors {
  base: string;
  shade: string;
  deepShade: string;
  light: string;
  angelRing: string;
}

export interface LinelessUniformColors {
  jerseyBase: string;
  jerseyShade1: string;
  jerseyShade2: string;
  jerseyAccent: string;
  accentShade1: string;
  accentShade2: string;
  shortsBase: string;
  shortsShade1: string;
  shortsShade2: string;
  accessoryColor: string;
}

/**
 * Executed in head-local space:
 * Caller translates to (neckAnchor.x + (coverFace ? -2.2 : 0), neckAnchor.y),
 * rotates by (effTorsoRot * 0.42 + headRot),
 * scales by (0.60 * headYawSquash, 0.65),
 * and translates (0, -10.5).
 * Face cranium center is at (-0.4, -2.6), radius ~9.6; neck base near y ≈ +10.5.
 */
export interface LinelessBackHairArgs {
  data: CharacterData;
  app: CharacterAppearance;
  profile: LinelessCharacterProfile;
  coverFace: boolean;
  delayedHair: LinelessDelayedHair;
  effTorsoRot: number;
  headRot: number;
  headYawSquash: number;
  facing: 1 | -1;
  hairColors: LinelessHairColors;
  rim: LinelessRimLight | null;
  isGhost?: boolean;
}

/**
 * Executed in head-local space (exact same transform stack as LinelessBackHairArgs,
 * without coverFace X shift):
 * Profile face spans roughly x in [-8.5, +9.0], y in [-9.6, +10.6],
 * crown center (-0.4, -2.6), radius ~9.6.
 */
export interface LinelessFrontHairArgs {
  data: CharacterData;
  app: CharacterAppearance;
  profile: LinelessCharacterProfile;
  isBackTurn: boolean;
  headYawSquash: number;
  facing: 1 | -1;
  hairColors: LinelessHairColors;
  skinTones: LinelessSkinTones;
  accentColor: string;
  rim: LinelessRimLight | null;
  isGhost?: boolean;
}

/**
 * Executed inside drawRealisticBody's hip-anchored, spine-rotated space:
 * ctx.translate(hipX + pose.hipShiftX * 0.35, hipY); ctx.rotate(spineRot);
 * Torso extends from y = hem (~0.5) up to y = -torsoLen (-36.0); neck to -torsoLen - neckLen (-40.0).
 */
export interface LinelessTorsoArgs {
  data: CharacterData;
  app: CharacterAppearance;
  profile: LinelessCharacterProfile;
  torsoLen: number;
  neckLen: number;
  twistPx: number;
  bend: number;
  waistX: number;
  hem: number;
  hipHalf: number;
  waistHalf: number;
  shoulderHalf: number;
  shL: number;
  shR: number;
  skirtSway: number;
  facing: 1 | -1;
  isBackTurn: boolean;
  skinTones: LinelessSkinTones;
  jerseyBase: string;
  jerseyAccent: string;
  shortsBase: string;
  accessoryColor: string;
  jerseyNumber: number;
  rim: LinelessRimLight | null;
  isGhost?: boolean;
}

/**
 * Executed inside drawRealisticArm's shoulder-anchored space:
 * ctx.translate(shoulderX, shoulderY); ctx.rotate(shoulderRot);
 * Upper arm runs y = 0..upperArmLen (21.8); forearm translates (0, upperArmLen), rotates -elbowBend,
 * runs y = 0..foreArmLen (20.8); hand translates (0, foreArmLen), rotates handRot.
 */
export interface LinelessArmArgs {
  data: CharacterData;
  app: CharacterAppearance;
  profile: LinelessCharacterProfile;
  upperArmLen: number;
  foreArmLen: number;
  elbowBend: number;
  handRot: number;
  handMode: LinelessHandMode;
  isBack: boolean;
  skinTones: LinelessSkinTones;
  jerseyBase: string;
  jerseyAccent: string;
  accessoryColor: string;
  rim: LinelessRimLight | null;
  isGhost?: boolean;
}

/**
 * Executed inside drawRealisticLegIK's hip-anchored leg-IK space:
 * ctx.translate(hipX, hipY); ctx.rotate(-ik.hipFlex); ctx.scale(legWidth, 1);
 * Thigh runs y = 0..thighLen (32.5); knee undoes scale(1/legWidth, 1), translates (0, thighLen),
 * rotates +ik.kneeBend, re-applies scale(legWidth, 1); foot undoes scale(1/legWidth, 1),
 * translates (0, shinLen), rotates (ik.hipFlex - ik.kneeBend + footPitch).
 */
export interface LinelessLegArgs {
  data: CharacterData;
  app: CharacterAppearance;
  profile: LinelessCharacterProfile;
  legWidth: number;
  thighLen: number;
  shinLen: number;
  ik: LegIKSolution;
  footPitch: number;
  isBack: boolean;
  skinTones: LinelessSkinTones;
  jerseyBase: string;
  jerseyAccent: string;
  shortsBase: string;
  accessoryColor: string;
  rim: LinelessRimLight | null;
  isGhost?: boolean;
  isReflection?: boolean;
}

export interface LinelessCharacterRenderSpec {
  readonly id: string;
  readonly profile: LinelessCharacterProfile;
  drawBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void;
  drawFrontHairAndExtras(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void;
  drawTorsoOutfit(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void;
  drawArmAndSleeve(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void;
  drawLegAndFootwear(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void;
}

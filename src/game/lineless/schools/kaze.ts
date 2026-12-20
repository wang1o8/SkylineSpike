import { APPEARANCE_BY_ID } from '../../../data/characters';
import { CONFIG } from '../../config';
import type { LinelessCharacterProfile } from '../../linelessProfiles';
import {
  clampNumber,
  deriveGarmentShade,
  drawAthleticShortsBase,
  drawJerseyNumber,
  drawLayeredAnimeBangs,
  drawLinelessArmBase,
  drawLinelessKneePad,
  drawLinelessProfileCraniumAndFace,
  drawLinelessShin,
  drawLinelessShoe,
  drawLinelessSleeveCap,
  drawLinelessSock,
  drawLinelessThigh,
  drawLinelessThighCuff,
  drawLinelessTorsoBase,
  drawLushBackHairSilhouette,
  drawLushCrownCap,
  drawPleatedSkortBase,
  drawSpringTail,
  drawTaperedLock,
  lerpNumber,
  mixHex,
  resolveUniformColors,
  withLegFootSpace,
  withLegKneeSpace,
} from '../helpers';
import type { CharacterAppearance, CharacterData } from '../../../game/types';
import type {
  LinelessArmArgs,
  LinelessBackHairArgs,
  LinelessCharacterRenderSpec,
  LinelessFrontHairArgs,
  LinelessLegArgs,
  LinelessTorsoArgs,
  LinelessUniformColors,
} from '../types';

function resolveHairAccessoryColor(args: {
  profile: LinelessCharacterProfile;
  app: CharacterAppearance;
  data: CharacterData;
  accentColor?: string;
}): string {
  const defaultApp = APPEARANCE_BY_ID[args.profile.id];
  const accentOverridden =
    defaultApp !== undefined &&
    Boolean(args.app.palette.accent) &&
    args.app.palette.accent.toUpperCase() !== defaultApp.palette.accent.toUpperCase();
  if (accentOverridden) {
    return args.app.palette.accent;
  }
  return args.profile.accessoryColor || args.accentColor || args.data.accessoryColor;
}

function getUniformPalette(args: {
  data: LinelessTorsoArgs['data'];
  app: LinelessTorsoArgs['app'];
  profile: LinelessTorsoArgs['profile'];
  jerseyBase: string;
  jerseyAccent: string;
  shortsBase?: string;
  accessoryColor: string;
}): LinelessUniformColors {
  const u = resolveUniformColors(args.data, args.app, args.profile);
  const jerseyBase = args.jerseyBase || u.jerseyBase;
  const jerseyAccent = args.jerseyAccent || u.jerseyAccent;
  const shortsBase = args.shortsBase || u.shortsBase;
  return {
    jerseyBase,
    jerseyShade1: deriveGarmentShade(jerseyBase, 1),
    jerseyShade2: deriveGarmentShade(jerseyBase, 2),
    jerseyAccent,
    accentShade1: deriveGarmentShade(jerseyAccent, 1),
    accentShade2: deriveGarmentShade(jerseyAccent, 2),
    shortsBase,
    shortsShade1: deriveGarmentShade(shortsBase, 1),
    shortsShade2: deriveGarmentShade(shortsBase, 2),
    accessoryColor: args.accessoryColor || u.accessoryColor,
  };
}

function drawVNeckCutout(
  ctx: CanvasRenderingContext2D,
  args: LinelessTorsoArgs,
  trimColor: string,
  depth: number = 5.8,
  innerTrimColor?: string
): void {
  const { torsoLen, twistPx, skinTones } = args;
  const colX = twistPx * 0.24;

  ctx.fillStyle = skinTones.base;
  ctx.beginPath();
  ctx.moveTo(-3.55 + colX, -torsoLen - 0.35);
  ctx.lineTo(3.55 + colX, -torsoLen - 0.35);
  ctx.lineTo(0.45 + colX, -torsoLen + depth);
  ctx.closePath();
  ctx.fill();

  // Subtle neck-to-clavicle cel shadow inside V-cut
  ctx.fillStyle = skinTones.shade;
  ctx.beginPath();
  ctx.moveTo(-3.3 + colX, -torsoLen - 0.35);
  ctx.lineTo(-0.9 + colX, -torsoLen - 0.35);
  ctx.lineTo(0.45 + colX, -torsoLen + depth - 1.1);
  ctx.closePath();
  ctx.fill();

  // Crisp lineless V-neck trim band (pure polygon fill)
  ctx.fillStyle = trimColor;
  ctx.beginPath();
  ctx.moveTo(-4.35 + colX, -torsoLen - 0.3);
  ctx.lineTo(-3.2 + colX, -torsoLen - 0.3);
  ctx.lineTo(0.45 + colX, -torsoLen + depth - 0.35);
  ctx.lineTo(3.2 + colX, -torsoLen - 0.3);
  ctx.lineTo(4.35 + colX, -torsoLen - 0.3);
  ctx.lineTo(0.45 + colX, -torsoLen + depth + 1.3);
  ctx.closePath();
  ctx.fill();

  if (innerTrimColor) {
    ctx.fillStyle = innerTrimColor;
    ctx.beginPath();
    ctx.moveTo(-3.55 + colX, -torsoLen - 0.3);
    ctx.lineTo(-3.0 + colX, -torsoLen - 0.3);
    ctx.lineTo(0.45 + colX, -torsoLen + depth + 0.25);
    ctx.lineTo(3.0 + colX, -torsoLen - 0.3);
    ctx.lineTo(3.55 + colX, -torsoLen - 0.3);
    ctx.lineTo(0.45 + colX, -torsoLen + depth + 0.8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSportWristband(
  ctx: CanvasRenderingContext2D,
  foreArmLen: number,
  wristHalf: number,
  color: string,
  isBack: boolean
): void {
  const base = isBack ? deriveGarmentShade(color, CONFIG.animation.farGarmentDarkTier) : color;
  const shade = deriveGarmentShade(base, 2);
  const bandW = wristHalf * 2 + 1.25;
  const y0 = foreArmLen - 4.2;

  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.roundRect(-bandW * 0.5, y0, bandW, 3.15, 0.9);
  ctx.fill();

  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.roundRect(-bandW * 0.5, y0, bandW * 0.42, 3.15, 0.7);
  ctx.fill();
}

// ============================================================================
// 1. KAIRI — Kaze Sports Academy (#14 WS)
//    Teal spiky wolf-cut + open-top sport visor, asymmetrical diagonal slash
//    sleeveless jersey, dark-teal spandex shorts w/ white stripe, compact knee
//    pads, twin-striped socks, teal speed-runner shoes & left-wrist teal band.
// ============================================================================

const KAIRI_PROFILE: LinelessCharacterProfile = {
  id: 'kairi',
  hairBase: '#238996',
  hairShade: '#145B66',
  hairLight: '#6AD4E0',
  bangsKind: 'spiky_sport',
  sideLockLen: 12,
  backHairKind: 'pixie',
  backHairLen: 15,
  volume: 1.18,
  accessory: 'visor_band',
  accessoryColor: '#33B4B8',
  isMale: false,
};

function drawKairiBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { profile, coverFace, delayedHair, hairColors } = args;
  const visorColor = resolveHairAccessoryColor(args);
  const sway = delayedHair.c1 * 1.4;
  const tipSway = delayedHair.c2 * 2.1;

  ctx.save();
  ctx.rotate(delayedHair.c0 * 0.2);

  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    visorColor
  );

  // Energetic wolf-cut crown & nape feathers
  drawTaperedLock(ctx, {
    x0: -9.0,
    y0: 2.0,
    tipX: -13.6 + sway * 0.6,
    tipY: 5.4,
    baseWidth: 3.4,
    bendX: -1.6,
    bendY: 0.8,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -7.4,
    y0: 6.4,
    tipX: -11.4 + sway * 0.8,
    tipY: 11.4,
    baseWidth: 3.4,
    bendX: -1.4,
    bendY: 1.2,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -3.2,
    y0: 8.6,
    tipX: -5.8 + tipSway * 0.8,
    tipY: 15.2,
    baseWidth: 3.2,
    bendX: -0.8,
    bendY: 1.4,
    fill: hairColors.shade,
    shadeFill: hairColors.deepShade,
  });
  // Spiky crown tufts peeking above visor from behind
  drawTaperedLock(ctx, {
    x0: -3.4,
    y0: -11.2,
    tipX: -7.8,
    tipY: -15.4,
    baseWidth: 3.2,
    bendX: -1.2,
    bendY: -1.2,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: 1.0,
    y0: -11.4,
    tipX: 4.8,
    tipY: -15.2,
    baseWidth: 3.0,
    bendX: 1.2,
    bendY: -1.0,
    fill: hairColors.base,
  });

  if (coverFace) {
    drawLushCrownCap(ctx, hairColors, { volume: profile.volume, isMale: profile.isMale });

    // Back of open-top sport visor strap wrapping around rear cranium
    const visorShade = deriveGarmentShade(visorColor, 2);
    ctx.fillStyle = visorColor;
    ctx.beginPath();
    ctx.ellipse(-1.0, -5.6, 9.4, 2.1, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = visorShade;
    ctx.beginPath();
    ctx.roundRect(-3.2, -6.5, 4.8, 1.8, 0.7);
    ctx.fill();
  }

  ctx.restore();
}

function drawKairiFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { profile, isBackTurn, hairColors } = args;
  const visorColor = resolveHairAccessoryColor(args);
  const visorShade = deriveGarmentShade(visorColor, 2);
  const visorLight = mixHex(visorColor, '#FFFFFF', 0.45);

  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.44,
  });

  if (isBackTurn) {
    drawLushCrownCap(ctx, hairColors, { volume: profile.volume, isMale: profile.isMale });
    return;
  }

  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Signature wolf-cut crown spikes flaring above the open-top sport visor
  drawTaperedLock(ctx, {
    x0: -3.2,
    y0: -11.4,
    tipX: -7.4,
    tipY: -15.6,
    baseWidth: 3.2,
    bendX: -1.4,
    bendY: -1.2,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: 0.4,
    y0: -11.8,
    tipX: 3.2,
    tipY: -15.8,
    baseWidth: 3.0,
    bendX: 0.8,
    bendY: -1.2,
    fill: hairColors.base,
  });
  drawTaperedLock(ctx, {
    x0: 3.2,
    y0: -10.6,
    tipX: 7.4,
    tipY: -13.4,
    baseWidth: 2.6,
    bendX: 1.4,
    bendY: -0.6,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });

  // Open-top sport visor (`visor_band`) fitted cleanly on the upgraded crown
  ctx.fillStyle = visorColor;
  ctx.beginPath();
  ctx.moveTo(-9.6, -5.4);
  ctx.quadraticCurveTo(-0.4, -9.4, 8.0, -6.2);
  ctx.lineTo(7.6, -4.0);
  ctx.quadraticCurveTo(-0.4, -7.0, -9.2, -3.2);
  ctx.closePath();
  ctx.fill();

  // Subtle light inner headband trim
  ctx.fillStyle = visorLight;
  ctx.beginPath();
  ctx.moveTo(-9.0, -5.0);
  ctx.quadraticCurveTo(-0.4, -8.7, 7.7, -5.8);
  ctx.lineTo(7.5, -5.1);
  ctx.quadraticCurveTo(-0.4, -8.0, -8.9, -4.4);
  ctx.closePath();
  ctx.fill();

  // Forward jutting visor brim
  ctx.fillStyle = visorColor;
  ctx.beginPath();
  ctx.moveTo(0.2, -5.6);
  ctx.quadraticCurveTo(8.4, -6.8, 13.0, -3.9);
  ctx.quadraticCurveTo(11.6, -2.5, 7.4, -3.5);
  ctx.quadraticCurveTo(3.6, -4.2, -0.4, -4.2);
  ctx.closePath();
  ctx.fill();

  // Brim underside shadow
  ctx.fillStyle = visorShade;
  ctx.beginPath();
  ctx.moveTo(0.4, -4.5);
  ctx.quadraticCurveTo(7.2, -4.6, 12.6, -3.8);
  ctx.quadraticCurveTo(11.2, -2.6, 7.4, -3.5);
  ctx.quadraticCurveTo(3.6, -4.2, -0.4, -4.2);
  ctx.closePath();
  ctx.fill();

  // Tiny spiky bangs tips peeking beneath visor brim edge
  drawTaperedLock(ctx, {
    x0: 4.4,
    y0: -4.4,
    tipX: 6.2,
    tipY: -0.4,
    baseWidth: 2.0,
    bendX: 0.4,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: 6.6,
    y0: -4.4,
    tipX: 8.6,
    tipY: -1.2,
    baseWidth: 1.7,
    bendX: 0.5,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
}

function drawKairiTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const u = getUniformPalette(args);
  const { torsoLen, shL, shR, waistHalf, waistX, isBackTurn } = args;
  const darkTeal = deriveGarmentShade(u.shortsBase, 1);

  drawAthleticShortsBase(ctx, args, {
    baseColor: u.shortsBase,
    shadeColor: u.shortsShade2,
  });

  // White vertical side stripe on outer shorts hip
  ctx.fillStyle = '#F2F8FA';
  ctx.beginPath();
  ctx.moveTo(-args.hipHalf + 1.0, -2.2);
  ctx.lineTo(-args.hipHalf + 2.5, -2.2);
  ctx.lineTo(-args.hipHalf + 2.1, 4.9);
  ctx.lineTo(-args.hipHalf + 0.7, 4.9);
  ctx.closePath();
  ctx.fill();

  drawLinelessTorsoBase(ctx, args, {
    baseColor: u.jerseyBase,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    drawInsideClip: (c) => {
      // Asymmetrical teal diagonal slash from left shoulder across upper chest
      c.fillStyle = u.jerseyAccent;
      c.beginPath();
      c.moveTo(shL - 1.0, -torsoLen + 6.5);
      c.lineTo(shR + 1.0, -torsoLen + 0.5);
      c.lineTo(shR + 1.0, -torsoLen + 3.0);
      c.lineTo(shL - 1.0, -torsoLen + 9.2);
      c.closePath();
      c.fill();

      // Armhole teal trim bands on both sleeveless shoulders
      c.fillStyle = u.jerseyAccent;
      c.beginPath();
      c.moveTo(shL - 1.5, -torsoLen + 1.0);
      c.quadraticCurveTo(shL + 2.6, -torsoLen + 5.5, shL - 0.5, -torsoLen + 11.2);
      c.lineTo(shL - 2.6, -torsoLen + 11.2);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR + 1.5, -torsoLen + 1.0);
      c.quadraticCurveTo(shR - 2.6, -torsoLen + 5.5, shR + 0.5, -torsoLen + 11.2);
      c.lineTo(shR + 2.6, -torsoLen + 11.2);
      c.closePath();
      c.fill();

      // Twin teal racing stripes running down far/left rib flank + dark-teal chevron wing
      c.fillStyle = u.jerseyAccent;
      c.beginPath();
      c.moveTo(shL + 0.5, -torsoLen + 9.5);
      c.quadraticCurveTo(-waistHalf + waistX + 0.6, -16, -args.hipHalf + 1.2, 1.5);
      c.lineTo(-args.hipHalf + 2.6, 1.5);
      c.quadraticCurveTo(-waistHalf + waistX + 2.0, -16, shL + 1.9, -torsoLen + 9.5);
      c.closePath();
      c.fill();

      c.fillStyle = mixHex(u.jerseyAccent, '#FFFFFF', 0.35);
      c.beginPath();
      c.moveTo(shL + 2.6, -torsoLen + 9.8);
      c.quadraticCurveTo(-waistHalf + waistX + 2.7, -16, -args.hipHalf + 3.2, 1.5);
      c.lineTo(-args.hipHalf + 4.3, 1.5);
      c.quadraticCurveTo(-waistHalf + waistX + 3.8, -16, shL + 3.7, -torsoLen + 9.8);
      c.closePath();
      c.fill();

      // Dark-teal sharp chevron notch on side waist
      c.fillStyle = darkTeal;
      c.beginPath();
      c.moveTo(-waistHalf + waistX - 1.5, -14.2);
      c.lineTo(-waistHalf + waistX + 3.4, -10.4);
      c.lineTo(-waistHalf + waistX + 0.2, -5.8);
      c.lineTo(-waistHalf + waistX - 2.0, -5.8);
      c.closePath();
      c.fill();
    },
  });

  if (!isBackTurn) {
    drawVNeckCutout(ctx, args, u.jerseyAccent, 5.4);
  }

  drawJerseyNumber(ctx, args, {
    fillColor: u.shortsBase,
    offsetX: 1.4,
    offsetY: 0.4,
  });
}

function drawKairiArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const defaultApp = APPEARANCE_BY_ID[args.profile.id];
  const accentOverridden =
    defaultApp !== undefined &&
    Boolean(args.app.palette.accent) &&
    args.app.palette.accent.toUpperCase() !== defaultApp.palette.accent.toUpperCase();
  const bandColor = accentOverridden ? u.jerseyAccent : u.accessoryColor;
  // In the Kairi PNG, the teal wristband is worn on her left/near wrist only (!isBack)
  drawLinelessArmBase(ctx, args, {
    drawWristAccessory: !args.isBack
      ? (c, m) => drawSportWristband(c, m.foreArmLen, m.wristHalf, bandColor, args.isBack)
      : undefined,
  });
}

function drawKairiLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const { isBack, thighLen } = args;

  drawLinelessThigh(ctx, args);
  drawLinelessThighCuff(ctx, args, {
    style: 'athletic_fitted',
    length: 11.4,
    baseColor: u.shortsBase,
    shadeColor: u.shortsShade2,
    trimColor: undefined,
  });

  // White outer side stripe on spandex shorts cuff
  ctx.fillStyle = isBack ? deriveGarmentShade('#F2F8FA', 2) : '#F2F8FA';
  ctx.beginPath();
  ctx.moveTo(-1.1, -0.5);
  ctx.lineTo(0.8, -0.5);
  ctx.lineTo(1.2, Math.min(11.1, thighLen));
  ctx.lineTo(-0.7, Math.min(11.1, thighLen));
  ctx.closePath();
  ctx.fill();

  withLegKneeSpace(ctx, args, () => {
    drawLinelessShin(ctx, args);
    drawLinelessSock(ctx, args, {
      style: 'striped_high',
      baseColor: '#FAFBFD',
      bands: [
        { offsetY: 1.2, height: 1.45, color: u.jerseyAccent },
        { offsetY: 3.5, height: 1.45, color: u.jerseyAccent },
      ],
    });
    drawLinelessKneePad(ctx, args, {
      style: 'compact',
      baseColor: '#363C4A',
      shadeColor: '#242934',
      highlightColor: '#525A6D',
    });

    withLegFootSpace(ctx, args, () => {
      drawLinelessShoe(ctx, args, {
        style: 'speed_runner',
        upperColor: '#FFFFFF',
        wingColor: u.jerseyAccent,
        soleColor: u.shortsBase,
        heelTabColor: u.jerseyAccent,
        toeCapColor: '#E1ECEF',
      });
    });
  });
}

// ============================================================================
// 2. SENA — Kaze Sports Academy (#15 S)
//    Warm rose-pink hair in twin high swirled buns (left sky-blue tie, right
//    sky-blue ribbon bow), feathered bangs + long cheek-framing side locks,
//    white V-neck cap-sleeve jersey w/ sky-blue stripes & dark-teal side
//    panels, dark-teal pleated skort w/ bright blue accent pleats & white hem,
//    no knee pads, knee-high twin-striped socks, sky-blue low-court sneakers.
// ============================================================================

const SENA_PROFILE: LinelessCharacterProfile = {
  id: 'sena',
  hairBase: '#D67B8E',
  hairShade: '#9B4A5D',
  hairLight: '#F7BCC8',
  bangsKind: 'feathered',
  sideLockLen: 18,
  backHairKind: 'high_bun',
  backHairLen: 14,
  volume: 1.18,
  accessory: 'hair_bow',
  accessoryColor: '#47AEE3',
  isMale: false,
};

function drawSwirledBun(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  hairColors: LinelessBackHairArgs['hairColors'],
  tieColor: string,
  drawBow: boolean
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Bun tie ring at base
  ctx.fillStyle = tieColor;
  ctx.beginPath();
  ctx.ellipse(-cx * 0.16, 1.8, r * 0.65, r * 0.36, cx < 0 ? 0.5 : -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Main bun sphere
  ctx.fillStyle = hairColors.base;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Under-bun cel shadow
  ctx.fillStyle = hairColors.shade;
  ctx.beginPath();
  ctx.arc(0, 0.3, r, 0.25, Math.PI * 1.12);
  ctx.fill();

  // Swirl crease & sheen arc
  ctx.fillStyle = hairColors.angelRing;
  ctx.beginPath();
  ctx.ellipse(-r * 0.15, -r * 0.38, r * 0.58, r * 0.24, -0.25, 0, Math.PI * 2);
  ctx.fill();

  if (drawBow) {
    const bowShade = deriveGarmentShade(tieColor, 2);
    const bowLight = mixHex(tieColor, '#FFFFFF', 0.38);
    ctx.save();
    ctx.translate(-r * 0.55, -r * 0.45);
    ctx.rotate(-0.42);
    // Left & right ribbon loops
    ctx.fillStyle = tieColor;
    ctx.beginPath();
    ctx.ellipse(-2.8, -0.3, 2.7, 1.55, -0.25, 0, Math.PI * 2);
    ctx.ellipse(2.8, 0.2, 2.6, 1.5, 0.25, 0, Math.PI * 2);
    ctx.fill();
    // Bow tails
    ctx.fillStyle = bowShade;
    ctx.beginPath();
    ctx.moveTo(-0.6, 0.6);
    ctx.lineTo(-2.8, 4.4);
    ctx.lineTo(-0.8, 3.8);
    ctx.lineTo(0.2, 0.8);
    ctx.moveTo(0.6, 0.6);
    ctx.lineTo(3.2, 4.2);
    ctx.lineTo(1.2, 4.0);
    ctx.closePath();
    ctx.fill();
    // Center knot
    ctx.fillStyle = bowLight;
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.15, 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawSenaBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { profile, coverFace, delayedHair, hairColors } = args;
  const bowColor = resolveHairAccessoryColor(args);
  const sway = delayedHair.c1 * 1.1;

  ctx.save();
  ctx.rotate(delayedHair.c0 * 0.18);

  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    Math.min(1.0, profile.volume),
    delayedHair,
    bowColor
  );

  if (coverFace) {
    // Back-turn: both twin high swirled buns symmetrically + lush rear crown + nape wisps
    drawSwirledBun(ctx, -8.2, -9.4, 5.2, hairColors, bowColor, false);
    drawSwirledBun(ctx, 7.2, -9.8, 5.0, hairColors, bowColor, true);

    drawLushCrownCap(ctx, hairColors, { volume: profile.volume, isMale: profile.isMale });

    drawTaperedLock(ctx, {
      x0: -6.2,
      y0: 4.2,
      tipX: -7.2 + sway * 0.5,
      tipY: 11.2,
      baseWidth: 3.0,
      bendX: -0.8,
      fill: hairColors.shade,
    });
    drawTaperedLock(ctx, {
      x0: 4.8,
      y0: 4.4,
      tipX: 5.8 + sway * 0.5,
      tipY: 10.8,
      baseWidth: 2.8,
      bendX: 0.8,
      fill: hairColors.shade,
    });
  } else {
    // Normal view: far swirled bun with sky-blue bow peeking at upper-front crown + nape wisps
    drawSwirledBun(ctx, 4.6, -12.4, 4.6, hairColors, bowColor, true);

    drawTaperedLock(ctx, {
      x0: -6.8,
      y0: 3.5,
      tipX: -8.2 + sway,
      tipY: 12.8,
      baseWidth: 3.4,
      bendX: -1.4,
      fill: hairColors.shade,
    });
    drawTaperedLock(ctx, {
      x0: -3.2,
      y0: 5.5,
      tipX: -3.8 + sway * 0.8,
      tipY: 11.8,
      baseWidth: 2.8,
      bendX: -0.8,
      fill: hairColors.deepShade,
    });
  }

  ctx.restore();
}

function drawSenaFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { profile, isBackTurn, hairColors } = args;
  const bowColor = resolveHairAccessoryColor(args);

  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.4,
    cheekTintColor: '#F69BA8',
    cheekTintAlpha: 0.25,
  });

  if (isBackTurn) {
    drawLushCrownCap(ctx, hairColors, { volume: profile.volume, isMale: profile.isMale });
    return;
  }

  // Near high swirled bun on upper-back crown with sky-blue tie
  drawSwirledBun(ctx, -8.0, -9.6, 5.1, hairColors, bowColor, false);

  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Flowing curved cheek/temple wispy locks framing face
  drawTaperedLock(ctx, {
    x0: -2.0,
    y0: 0.2,
    tipX: -4.0,
    tipY: 13.8,
    baseWidth: 2.8,
    bendX: 1.6,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -5.8,
    y0: -1.6,
    tipX: -9.6,
    tipY: 7.4,
    baseWidth: 1.9,
    bendX: -1.6,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
}

function drawSenaTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const u = getUniformPalette(args);
  const { torsoLen, shL, shR, waistHalf, waistX, hipHalf, skirtSway, isBackTurn } = args;
  const skyBlue = '#5CAEE2';
  const darkTeal = u.shortsBase;
  const swayPx = clampNumber(skirtSway * 9.5, -5.4, 5.4);
  const topW = hipHalf - 0.45;
  const botW = hipHalf + 2.85;
  const skortH = 10.4;

  // Pleated dark-teal skort with bright sky-blue accent pleats & crisp white hem stripe
  drawPleatedSkortBase(ctx, args, {
    baseColor: darkTeal,
    shadeColor: u.shortsShade1,
    deepShadeColor: u.shortsShade2,
    pleatCount: 5,
    length: skortH,
    hemTrimColor: '#F4F8FB',
  });

  // Two bright sky-blue accent pleats (matching Sena PNG)
  for (const pleatIdx of [1, 3]) {
    const t0 = (pleatIdx + 0.45) / 5;
    const t1 = (pleatIdx + 0.92) / 5;
    ctx.fillStyle = u.jerseyAccent || skyBlue;
    ctx.beginPath();
    ctx.moveTo(lerpNumber(-topW, topW, t0), -1.0);
    ctx.lineTo(lerpNumber(-topW, topW, t1), -1.0);
    ctx.lineTo(lerpNumber(-botW + swayPx * 0.4, botW + swayPx * 0.7, t1), skortH - 1.45);
    ctx.lineTo(lerpNumber(-botW + swayPx * 0.4, botW + swayPx * 0.7, t0), skortH - 1.45);
    ctx.closePath();
    ctx.fill();
  }

  // White athletic jersey with sky-blue V-neck + dark-teal curved waist side panels
  drawLinelessTorsoBase(ctx, args, {
    baseColor: u.jerseyBase,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    drawInsideClip: (c) => {
      // Dark-teal side panels tapering into waist (left & right)
      c.fillStyle = darkTeal;
      c.beginPath();
      c.moveTo(shL - 1.5, -torsoLen + 8.0);
      c.quadraticCurveTo(-waistHalf + waistX + 2.4, -17, -hipHalf - 1.2, 2.0);
      c.lineTo(-hipHalf - 3.0, 2.0);
      c.lineTo(shL - 3.0, -torsoLen + 8.0);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR + 1.5, -torsoLen + 8.0);
      c.quadraticCurveTo(waistHalf + waistX - 2.0, -17, hipHalf + 1.2, 2.0);
      c.lineTo(hipHalf + 3.0, 2.0);
      c.lineTo(shR + 3.0, -torsoLen + 8.0);
      c.closePath();
      c.fill();

      // Sky-blue shoulder-stripe continuation
      c.fillStyle = u.jerseyAccent || skyBlue;
      c.beginPath();
      c.moveTo(shL - 0.5, -torsoLen + 0.5);
      c.lineTo(shL + 2.5, -torsoLen + 1.2);
      c.lineTo(shL + 1.4, -torsoLen + 5.2);
      c.lineTo(shL - 1.2, -torsoLen + 4.4);
      c.closePath();
      c.fill();
    },
  });

  if (!isBackTurn) {
    drawVNeckCutout(ctx, args, u.jerseyAccent || skyBlue, 5.8);
  }

  drawJerseyNumber(ctx, args, {
    fillColor: darkTeal,
    offsetX: 1.2,
    offsetY: 0.4,
  });
}

function drawSenaArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const skyBlue = u.jerseyAccent || '#5CAEE2';
  const sleeveBase = args.isBack
    ? deriveGarmentShade(u.jerseyBase, CONFIG.animation.farGarmentDarkTier)
    : u.jerseyBase;
  const sleeveTrim = args.isBack ? deriveGarmentShade(skyBlue, 2) : skyBlue;

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      const len = 7.6;
      drawLinelessSleeveCap(c, m, {
        length: len,
        baseColor: sleeveBase,
        shadeColor: deriveGarmentShade(sleeveBase, 1),
        trimColor: sleeveTrim,
        trimHeight: 1.5,
        cuffFlare: 0.55,
      });

      // Twin sky-blue vertical stripes along the outer cap sleeve
      c.fillStyle = sleeveTrim;
      c.beginPath();
      c.roundRect(-0.85, -m.shHalf * 0.82, 0.95, len - 0.6, 0.3);
      c.roundRect(0.65, -m.shHalf * 0.82, 0.95, len - 0.6, 0.3);
      c.fill();
    },
  });
}

function drawSenaLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const skyBlue = u.jerseyAccent || '#5CAEE2';

  drawLinelessThigh(ctx, args);
  // Pleated skort covers upper thigh — no shorts cuff on thigh

  withLegKneeSpace(ctx, args, () => {
    drawLinelessShin(ctx, args);
    drawLinelessSock(ctx, args, {
      style: 'knee_high',
      baseColor: '#FFFFFF',
      bands: [
        { offsetY: 1.4, height: 1.45, color: skyBlue },
        { offsetY: 3.7, height: 1.45, color: skyBlue },
      ],
    });
    // No knee pads (kneePads: 'none')

    withLegFootSpace(ctx, args, () => {
      drawLinelessShoe(ctx, args, {
        style: 'low_court',
        upperColor: '#FFFFFF',
        wingColor: skyBlue,
        soleColor: skyBlue,
        heelTabColor: skyBlue,
      });
    });
  });
}

// ============================================================================
// 3. REIKA — Kaze Sports Academy (#16 MB)
//    Cool slate-blue high ponytail w/ white tie, center-parted curtain bangs,
//    white zip-up track jacket w/ dark-teal stand collar, shoulder gussets,
//    waist darts & 3/4 raglan sleeves (aqua stripes + dark-teal cuffs), steel
//    wristband, dark-teal mid-calf compression leggings w/ white side stripe,
//    padded-pro knee pads, plain white crew socks, high-ankle teal/white shoes.
// ============================================================================

const REIKA_PROFILE: LinelessCharacterProfile = {
  id: 'reika',
  hairBase: '#51637A',
  hairShade: '#313E52',
  hairLight: '#93A9C4',
  bangsKind: 'curtain',
  sideLockLen: 15,
  backHairKind: 'ponytail_high',
  backHairLen: 38,
  volume: 1.1,
  accessory: 'none',
  accessoryColor: '#DCE6EE',
  isMale: false,
};

function drawReikaBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { profile, coverFace, delayedHair, hairColors } = args;
  const tieColor = resolveHairAccessoryColor(args);

  ctx.save();
  ctx.rotate(delayedHair.c0 * 0.22);

  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    tieColor
  );

  if (coverFace) {
    drawLushCrownCap(ctx, hairColors, { volume: profile.volume, isMale: profile.isMale });
  }

  // Long high sweeping slate-blue ponytail wave + secondary wispy lock
  const tailX = coverFace ? -3.4 : -8.8;
  const tailY = coverFace ? -7.2 : -7.4;
  const tailAngle = coverFace ? 0.14 : 0.34;

  drawSpringTail(ctx, {
    anchorX: tailX,
    anchorY: tailY,
    baseAngle: tailAngle,
    delayedHair,
    swayScale: 0.65,
    curlScale: 7.5,
    length: 46,
    rootWidth: 5.2,
    midWidth: 10.6,
    tipSpread: 3.4,
    style: 'wave',
    baseColor: hairColors.base,
    shadeColor: hairColors.shade,
    lightColor: hairColors.angelRing,
    tieColor,
    tieRadius: 2.3,
  });

  drawSpringTail(ctx, {
    anchorX: tailX + 0.8,
    anchorY: tailY + 1.2,
    baseAngle: tailAngle + 0.14,
    delayedHair,
    swayScale: 0.78,
    curlScale: 8.8,
    length: 34,
    rootWidth: 2.8,
    midWidth: 4.8,
    style: 'tapered',
    baseColor: hairColors.shade,
    shadeColor: hairColors.deepShade,
  });

  ctx.restore();
}

function drawReikaFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { profile, isBackTurn, hairColors } = args;

  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.42,
  });

  if (isBackTurn) {
    drawLushCrownCap(ctx, hairColors, { volume: profile.volume, isMale: profile.isMale });
    return;
  }

  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Graceful curtain lock framing near cheek
  drawTaperedLock(ctx, {
    x0: -2.2,
    y0: -1.4,
    tipX: -4.2,
    tipY: 11.4,
    baseWidth: 2.5,
    bendX: 1.2,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
}

function drawReikaTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const u = getUniformPalette(args);
  const { torsoLen, twistPx, shL, shR, waistHalf, waistX, hipHalf, isBackTurn } = args;
  const colX = twistPx * 0.24;
  const darkTeal = u.shortsBase;
  const aquaStripe = mixHex(u.jerseyAccent, '#9EE8F0', 0.38);

  // Compression leggings pelvis bridge w/ white outer side stripe
  drawAthleticShortsBase(ctx, args, {
    baseColor: darkTeal,
    shadeColor: u.shortsShade2,
  });

  ctx.fillStyle = '#F2F8FA';
  ctx.beginPath();
  ctx.moveTo(-hipHalf + 1.0, -2.5);
  ctx.lineTo(-hipHalf + 2.4, -2.5);
  ctx.lineTo(-hipHalf + 2.1, 5.1);
  ctx.lineTo(-hipHalf + 0.7, 5.1);
  ctx.closePath();
  ctx.fill();

  drawLinelessTorsoBase(ctx, args, {
    baseColor: u.jerseyBase,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    drawInsideClip: (c) => {
      // Dark-teal raglan shoulder gussets at both shoulders
      c.fillStyle = darkTeal;
      c.beginPath();
      c.moveTo(shL - 1.5, -torsoLen - 1.0);
      c.lineTo(shL + 4.8, -torsoLen + 0.2);
      c.lineTo(shL + 1.4, -torsoLen + 7.2);
      c.lineTo(shL - 1.8, -torsoLen + 7.2);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR + 1.5, -torsoLen - 1.0);
      c.lineTo(shR - 4.8, -torsoLen + 0.2);
      c.lineTo(shR - 1.4, -torsoLen + 7.2);
      c.lineTo(shR + 1.8, -torsoLen + 7.2);
      c.closePath();
      c.fill();

      // Aqua shoulder stripe edge
      c.fillStyle = aquaStripe;
      c.beginPath();
      c.moveTo(shL - 1.0, -torsoLen - 0.5);
      c.lineTo(shL + 4.8, -torsoLen + 0.2);
      c.lineTo(shL + 4.3, -torsoLen + 1.3);
      c.lineTo(shL - 1.0, -torsoLen + 0.7);
      c.closePath();
      c.fill();

      // Dark-teal waist/rib contour darts (left & right lower flanks)
      c.fillStyle = darkTeal;
      c.beginPath();
      c.moveTo(-waistHalf + waistX - 1.2, -16.5);
      c.quadraticCurveTo(-waistHalf + waistX + 3.2, -12.5, -waistHalf + waistX + 0.4, -7.8);
      c.lineTo(-waistHalf + waistX - 2.0, -8.5);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(-hipHalf - 0.8, -5.2);
      c.lineTo(-hipHalf + 2.8, 1.5);
      c.lineTo(-hipHalf - 1.5, 1.5);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(hipHalf + 0.8, -5.2);
      c.lineTo(hipHalf - 2.8, 1.5);
      c.lineTo(hipHalf + 1.5, 1.5);
      c.closePath();
      c.fill();
    },
  });

  // High stand-up track jacket collar (always visible, front V-notch suppressed on back-turn)
  ctx.fillStyle = u.jerseyBase;
  ctx.beginPath();
  ctx.moveTo(-4.0 + colX, -torsoLen - 3.0);
  ctx.lineTo(4.0 + colX, -torsoLen - 3.0);
  ctx.lineTo(4.4 + colX, -torsoLen + 0.8);
  ctx.lineTo(-4.4 + colX, -torsoLen + 0.8);
  ctx.closePath();
  ctx.fill();

  // Dark-teal upper rim on stand-up collar
  ctx.fillStyle = darkTeal;
  ctx.beginPath();
  ctx.moveTo(-4.0 + colX, -torsoLen - 3.0);
  ctx.lineTo(4.0 + colX, -torsoLen - 3.0);
  ctx.lineTo(4.1 + colX, -torsoLen - 1.7);
  ctx.lineTo(-4.1 + colX, -torsoLen - 1.7);
  ctx.closePath();
  ctx.fill();

  if (!isBackTurn) {
    // Subtle open collar throat + full-length center metallic zipper track
    ctx.fillStyle = args.skinTones.shade;
    ctx.beginPath();
    ctx.moveTo(-1.4 + colX, -torsoLen - 2.6);
    ctx.lineTo(1.4 + colX, -torsoLen - 2.6);
    ctx.lineTo(0.2 + colX, -torsoLen + 1.2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#798C9E';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(0.2 + colX, -torsoLen + 0.6);
    ctx.quadraticCurveTo(waistX * 0.65, -torsoLen * 0.45, waistX * 0.25, 0.2);
    ctx.stroke();

    // Metallic zipper pull tab
    ctx.fillStyle = '#627487';
    ctx.beginPath();
    ctx.roundRect(-0.55 + colX, -torsoLen + 1.6, 1.4, 2.1, 0.4);
    ctx.fill();
  }

  drawJerseyNumber(ctx, args, {
    fillColor: darkTeal,
    offsetX: 2.0,
    offsetY: 0.4,
  });
}

function drawReikaArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const { isBack } = args;
  const sleeveBase = isBack
    ? deriveGarmentShade(u.jerseyBase, CONFIG.animation.farGarmentDarkTier)
    : u.jerseyBase;
  const sleeveShade = deriveGarmentShade(sleeveBase, 1);
  const darkTeal = isBack ? u.shortsShade2 : u.shortsBase;
  const aquaStripe = isBack
    ? deriveGarmentShade(u.jerseyAccent, 2)
    : mixHex(u.jerseyAccent, '#9EE8F0', 0.35);

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      const topW = m.shHalf + 0.55;
      const elbW = m.elbHalf + 0.7;
      // Full upper-arm jacket sleeve
      c.fillStyle = sleeveBase;
      c.beginPath();
      c.arc(0, 0, topW, Math.PI, 0, false);
      c.lineTo(elbW, m.upperArmLen + 1.2);
      c.lineTo(-elbW, m.upperArmLen + 1.2);
      c.closePath();
      c.fill();

      c.fillStyle = sleeveShade;
      c.beginPath();
      c.moveTo(-topW, 0);
      c.lineTo(-0.3, -1.5);
      c.lineTo(-0.5, m.upperArmLen + 1.2);
      c.lineTo(-elbW, m.upperArmLen + 1.2);
      c.closePath();
      c.fill();

      // Dark-teal raglan shoulder cap
      c.fillStyle = darkTeal;
      c.beginPath();
      c.arc(0, 0, topW, Math.PI, 0, false);
      c.lineTo(topW - 0.1, 4.2);
      c.quadraticCurveTo(0, 5.4, -topW + 0.1, 4.2);
      c.closePath();
      c.fill();

      // Twin aqua outer stripes down upper sleeve
      c.fillStyle = aquaStripe;
      c.beginPath();
      c.roundRect(-0.8, 1.0, 0.85, m.upperArmLen + 0.1, 0.3);
      c.roundRect(0.65, 1.0, 0.85, m.upperArmLen + 0.1, 0.3);
      c.fill();
    },
    drawForearmOverlay: (c, m) => {
      const sleeveEnd = m.foreArmLen * 0.54;
      const topW = m.foreTopHalf + 0.65;
      const midW = lerpNumber(m.foreTopHalf, m.wristHalf, 0.54) + 0.6;

      // 3/4 pushed-up sleeve covering upper half of forearm
      c.fillStyle = sleeveBase;
      c.beginPath();
      c.moveTo(-topW, -0.6);
      c.quadraticCurveTo(-topW - 0.8, sleeveEnd * 0.45, -midW, sleeveEnd);
      c.lineTo(midW, sleeveEnd);
      c.quadraticCurveTo(topW + 0.7, sleeveEnd * 0.45, topW, -0.6);
      c.closePath();
      c.fill();

      c.fillStyle = sleeveShade;
      c.beginPath();
      c.moveTo(-topW, -0.6);
      c.quadraticCurveTo(-topW - 0.8, sleeveEnd * 0.45, -midW, sleeveEnd);
      c.lineTo(-0.4, sleeveEnd);
      c.lineTo(-0.4, -0.6);
      c.closePath();
      c.fill();

      // Twin aqua stripes continuing onto upper forearm
      c.fillStyle = aquaStripe;
      c.beginPath();
      c.roundRect(-0.65, -0.2, 0.75, sleeveEnd - 1.5, 0.25);
      c.roundRect(0.5, -0.2, 0.75, sleeveEnd - 1.5, 0.25);
      c.fill();

      // Dark-teal ribbed 3/4 sleeve cuff band
      c.fillStyle = darkTeal;
      c.beginPath();
      c.roundRect(-midW - 0.1, sleeveEnd - 2.0, (midW + 0.1) * 2, 2.2, 0.5);
      c.fill();
    },
    drawWristAccessory: !isBack
      ? (c, m) => drawSportWristband(c, m.foreArmLen, m.wristHalf, '#3B82A6', isBack)
      : undefined,
  });
}

function drawReikaLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const { isBack, thighLen, shinLen } = args;
  const capriColor = isBack ? u.shortsShade2 : u.shortsBase;
  const capriShade = deriveGarmentShade(u.shortsBase, 2);
  const stripeColor = isBack ? deriveGarmentShade('#F2F8FA', 2) : '#F2F8FA';

  drawLinelessThigh(ctx, args);
  // Full-thigh dark-teal compression leggings
  drawLinelessThighCuff(ctx, args, {
    style: 'compression_mid',
    length: thighLen - 0.4,
    baseColor: u.shortsBase,
    shadeColor: capriShade,
    trimColor: undefined,
  });

  // White outer side stripe along compression thigh
  ctx.fillStyle = stripeColor;
  ctx.beginPath();
  ctx.moveTo(-1.1, -0.4);
  ctx.lineTo(0.8, -0.4);
  ctx.lineTo(0.55, thighLen - 0.4);
  ctx.lineTo(-1.05, thighLen - 0.4);
  ctx.closePath();
  ctx.fill();

  withLegKneeSpace(ctx, args, () => {
    drawLinelessShin(ctx, args);

    // 3/4 capri legging continuation from knee down to mid-calf (~0.56 of shin)
    const capriEnd = shinLen * 0.56;
    ctx.fillStyle = capriColor;
    ctx.beginPath();
    ctx.moveTo(-3.8, -1.2);
    ctx.bezierCurveTo(-5.8, capriEnd * 0.38, -5.2, capriEnd * 0.78, -3.25, capriEnd);
    ctx.lineTo(3.35, capriEnd);
    ctx.bezierCurveTo(4.35, capriEnd * 0.65, 4.35, capriEnd * 0.35, 3.7, -1.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = capriShade;
    ctx.beginPath();
    ctx.moveTo(-3.8, -1.2);
    ctx.bezierCurveTo(-5.8, capriEnd * 0.38, -5.2, capriEnd * 0.78, -3.25, capriEnd);
    ctx.lineTo(-1.1, capriEnd);
    ctx.lineTo(-1.1, -1.2);
    ctx.closePath();
    ctx.fill();

    // White vertical outer stripe continuing on capri calf
    ctx.fillStyle = stripeColor;
    ctx.beginPath();
    ctx.moveTo(-0.7, -0.6);
    ctx.lineTo(0.8, -0.6);
    ctx.lineTo(0.6, capriEnd);
    ctx.lineTo(-0.7, capriEnd);
    ctx.closePath();
    ctx.fill();

    // Plain white crew socks
    drawLinelessSock(ctx, args, {
      style: 'crew',
      baseColor: '#FFFFFF',
      bands: [],
    });

    // Heavy padded_pro knee pad over capri
    drawLinelessKneePad(ctx, args, {
      style: 'padded_pro',
      baseColor: '#363C4A',
      shadeColor: '#232732',
      highlightColor: '#535B6E',
    });

    withLegFootSpace(ctx, args, () => {
      drawLinelessShoe(ctx, args, {
        style: 'high_ankle',
        upperColor: '#FFFFFF',
        wingColor: u.jerseyAccent,
        soleColor: u.jerseyAccent,
        heelTabColor: u.jerseyAccent,
      });
    });
  });
}

export const KAZE_LINELESS_SPECS: Record<'kairi' | 'sena' | 'reika', LinelessCharacterRenderSpec> = {
  kairi: {
    id: 'kairi',
    profile: KAIRI_PROFILE,
    drawBackHair: drawKairiBackHair,
    drawFrontHairAndExtras: drawKairiFrontHair,
    drawTorsoOutfit: drawKairiTorso,
    drawArmAndSleeve: drawKairiArm,
    drawLegAndFootwear: drawKairiLeg,
  },
  sena: {
    id: 'sena',
    profile: SENA_PROFILE,
    drawBackHair: drawSenaBackHair,
    drawFrontHairAndExtras: drawSenaFrontHair,
    drawTorsoOutfit: drawSenaTorso,
    drawArmAndSleeve: drawSenaArm,
    drawLegAndFootwear: drawSenaLeg,
  },
  reika: {
    id: 'reika',
    profile: REIKA_PROFILE,
    drawBackHair: drawReikaBackHair,
    drawFrontHairAndExtras: drawReikaFrontHair,
    drawTorsoOutfit: drawReikaTorso,
    drawArmAndSleeve: drawReikaArm,
    drawLegAndFootwear: drawReikaLeg,
  },
};

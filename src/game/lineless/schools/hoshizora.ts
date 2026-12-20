import { APPEARANCE_BY_ID } from '../../../data/characters';
import type { LinelessCharacterProfile } from '../../linelessProfiles';
import {
  deriveGarmentShade,
  drawAthleticShortsBase,
  drawHairHighlightRibbon,
  drawJerseyNumber,
  drawLayeredAnimeBangs,
  drawLinelessArmBase,
  drawLinelessLegBase,
  drawLinelessProfileCraniumAndFace,
  drawLinelessSleeveCap,
  drawLinelessTorsoBase,
  drawLushBackHairSilhouette,
  drawLushCrownCap,
  drawSpringTail,
  drawTaperedLock,
  mixHex,
  resolveUniformColors,
} from '../helpers';
import type {
  LinelessArmArgs,
  LinelessBackHairArgs,
  LinelessCharacterRenderSpec,
  LinelessFrontHairArgs,
  LinelessHairColors,
  LinelessLegArgs,
  LinelessTorsoArgs,
  LinelessUniformColors,
} from '../types';

type HoshizoraId = 'akira' | 'celeste' | 'valkyrie';

const AKIRA_PROFILE: LinelessCharacterProfile = {
  id: 'akira',
  hairBase: '#422866',
  hairShade: '#21123B',
  hairLight: '#8E68C9',
  bangsKind: 'feathered',
  sideLockLen: 20,
  backHairKind: 'long_straight',
  backHairLen: 42,
  volume: 1.3,
  accessory: 'none',
  accessoryColor: '#E8C668',
  isMale: false,
};

const CELESTE_PROFILE: LinelessCharacterProfile = {
  id: 'celeste',
  hairBase: '#ECC664',
  hairShade: '#B88928',
  hairLight: '#FFF2A6',
  bangsKind: 'feathered',
  sideLockLen: 20,
  backHairKind: 'long_straight',
  backHairLen: 44,
  volume: 1.28,
  accessory: 'star_clip',
  accessoryColor: '#FFE270',
  isMale: false,
};

const VALKYRIE_PROFILE: LinelessCharacterProfile = {
  id: 'valkyrie',
  hairBase: '#3A4296',
  hairShade: '#1F245C',
  hairLight: '#7E8CE6',
  bangsKind: 'feathered',
  sideLockLen: 18,
  backHairKind: 'ponytail_high',
  backHairLen: 36,
  volume: 1.22,
  accessory: 'hair_bow',
  accessoryColor: '#F2C641',
  isMale: false,
};

function resolveFrontAccessoryColor(
  args: LinelessFrontHairArgs,
  defaultColor: string
): string {
  const defaultApp = APPEARANCE_BY_ID[args.profile.id];
  const accentOverridden =
    defaultApp !== undefined &&
    Boolean(args.app.palette.accent) &&
    args.app.palette.accent.toUpperCase() !== defaultApp.palette.accent.toUpperCase();
  if (accentOverridden) {
    return args.accentColor || args.app.palette.accent;
  }
  return defaultColor;
}

function resolveBackAccessoryColor(args: LinelessBackHairArgs): string {
  const defaultApp = APPEARANCE_BY_ID[args.profile.id];
  const accentOverridden =
    defaultApp !== undefined &&
    Boolean(args.app.palette.accent) &&
    args.app.palette.accent.toUpperCase() !== defaultApp.palette.accent.toUpperCase();
  if (accentOverridden) {
    return args.app.palette.accent;
  }
  return args.data.accessoryColor || args.profile.accessoryColor;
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

function drawBackTurnRearHairDome(
  ctx: CanvasRenderingContext2D,
  hc: LinelessHairColors,
  volume: number = 1.0,
  isMale: boolean = false
): void {
  drawLushCrownCap(ctx, hc, { volume, isMale });

  ctx.fillStyle = hc.shade;
  ctx.beginPath();
  ctx.ellipse(-1.2, 2.2, 8.6, 6.0, 0, 0, Math.PI);
  ctx.fill();
}

// ============================================================================
// 1. AKIRA (S+ · Hoshizora WS #1)
// Deep violet-indigo windswept extra-long wolf-cut hair + iconic curved top ahoge,
// golden choker, navy long-sleeve V-neck jersey w/ hot-pink diagonal sash & cuffs,
// navy shorts w/ hot-pink stripes, soft lavender-grey knee pads, double pink striped socks.
// ============================================================================

function drawAkiraBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { coverFace, delayedHair, hairColors: hc, profile } = args;
  const s0 = delayedHair.c0 * 4.2;
  const s1 = delayedHair.c1 * 8.0;
  const s2 = delayedHair.c2 * 12.2;
  const accessoryColor = resolveBackAccessoryColor(args);

  // Organic lush long-straight upper/mid silhouette
  drawLushBackHairSilhouette(
    ctx,
    hc,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    accessoryColor
  );

  // Signature extra-long windswept violet wolf-cut lower tail cascade
  ctx.fillStyle = hc.shade;
  ctx.beginPath();
  ctx.moveTo(-11.4 + s0 * 0.5, 22.0);
  ctx.bezierCurveTo(-15.5 + s1 * 0.7, 36.0, -14.8 + s2 * 0.85, 52.0, -10.2 + s2, 61.5);
  ctx.lineTo(-6.6 + s1, 49.0);
  ctx.quadraticCurveTo(-5.0 + s2 * 0.9, 57.5, -1.8 + s2 * 0.8, 63.0);
  ctx.lineTo(1.8 + s1 * 0.7, 47.5);
  ctx.quadraticCurveTo(4.4 + s1 * 0.8, 53.0, 7.2 + s1 * 0.7, 54.5);
  ctx.bezierCurveTo(8.2 + s0 * 0.6, 38.0, 6.8 + s0 * 0.4, 26.0, 4.6, 20.0);
  ctx.closePath();
  ctx.fill();

  // Windswept outer feathered wolf-cut tips
  drawTaperedLock(ctx, {
    x0: -9.6 + s0 * 0.4,
    y0: 14.0,
    tipX: -19.8 + s2,
    tipY: 36.0,
    baseWidth: 4.4,
    bendX: -4.2,
    bendY: 5.8,
    fill: hc.base,
    shadeFill: hc.shade,
  });
  drawTaperedLock(ctx, {
    x0: -5.4 + s1 * 0.4,
    y0: 35.0,
    tipX: -12.0 + s2,
    tipY: 62.0,
    baseWidth: 4.6,
    bendX: -2.6,
    bendY: 5.8,
    fill: hc.base,
    shadeFill: hc.shade,
  });

  if (coverFace) {
    drawBackTurnRearHairDome(ctx, hc, profile.volume, profile.isMale);
  }
}

function drawAkiraFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors: hc, profile } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors: hc,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.38,
    cheekTintColor: '#FF4F7B',
    cheekTintAlpha: 0.16,
  });

  if (isBackTurn) {
    drawBackTurnRearHairDome(ctx, hc, profile.volume, profile.isMale);
    // Dramatic curved crown ahoge remains cleanly layered on top of rear dome
    drawTaperedLock(ctx, {
      x0: -1.0,
      y0: -11.4,
      tipX: -8.0,
      tipY: -15.6,
      baseWidth: 2.5,
      bendX: 0.8,
      bendY: -4.0,
      fill: hc.base,
      shadeFill: hc.light,
    });
    return;
  }

  // Signature dramatic curved crown ahoge
  drawTaperedLock(ctx, {
    x0: -1.0,
    y0: -11.4,
    tipX: -8.0,
    tipY: -15.6,
    baseWidth: 2.5,
    bendX: 0.8,
    bendY: -4.0,
    fill: hc.base,
    shadeFill: hc.light,
  });

  drawLayeredAnimeBangs(ctx, hc, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Extra sleek wolf-cut collarbone-framing side lock
  drawTaperedLock(ctx, {
    x0: -5.4,
    y0: -4.2,
    tipX: -7.2,
    tipY: 17.2,
    baseWidth: 3.4,
    bendX: -2.0,
    bendY: 4.4,
    fill: hc.base,
    shadeFill: hc.shade,
  });
}

function drawAkiraTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { shL, shR, torsoLen, twistPx, isBackTurn, skinTones, waistX } = args;
  const u = getUniformPalette(args);
  const navy = u.jerseyBase;
  const pink = u.jerseyAccent;
  const pinkShade = u.accentShade1;
  const goldChoker = '#E8C668';

  drawLinelessTorsoBase(ctx, args, {
    baseColor: navy,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    neckOpts: {
      chokerColor: goldChoker,
    },
    drawInsideClip: (c) => {
      // Iconic diagonal hot-pink sash across torso + lower hip wedge
      c.fillStyle = pink;
      c.beginPath();
      c.moveTo(shL + 0.5, -torsoLen + 3.2);
      c.lineTo(shL + 5.2, -torsoLen + 3.2);
      c.quadraticCurveTo(2.0 + waistX * 0.4, -22.5, 11.5, -13.5);
      c.lineTo(11.5, -9.2);
      c.quadraticCurveTo(0.2 + waistX * 0.4, -18.5, shL + 0.5, -torsoLen + 7.5);
      c.closePath();
      c.fill();

      // Fold highlights cut across the satin sash.
      c.save();
      c.clip();
      c.fillStyle = 'rgba(255,210,236,0.42)';
      c.beginPath();
      c.moveTo(shL + 2, -torsoLen + 3);
      c.lineTo(shL + 5, -torsoLen + 3);
      c.lineTo(0, -19);
      c.closePath();
      c.fill();
      c.restore();
      c.fillStyle = pink;

      // Lower opposite pink diagonal wedge at hem
      c.beginPath();
      c.moveTo(-12.0, -10.5);
      c.lineTo(-1.0 + waistX * 0.5, -2.5);
      c.lineTo(-12.0, 3.0);
      c.closePath();
      c.fill();

      // Shading over far side of sash
      c.fillStyle = pinkShade;
      c.beginPath();
      c.moveTo(shL + 0.5, -torsoLen + 3.2);
      c.lineTo(-2.5, -24.5);
      c.lineTo(-4.0, -21.0);
      c.lineTo(shL + 0.5, -torsoLen + 7.5);
      c.closePath();
      c.fill();

      // V-neck collar pink piping
      c.fillStyle = pink;
      c.beginPath();
      c.moveTo(shL + 1.8, -torsoLen + 0.4);
      c.lineTo(twistPx * 0.22 + 0.5, -torsoLen + 7.2);
      c.lineTo(shR - 1.8, -torsoLen + 0.4);
      c.lineTo(shR - 1.8, -torsoLen + 2.2);
      c.lineTo(twistPx * 0.22 + 0.5, -torsoLen + 8.8);
      c.lineTo(shL + 1.8, -torsoLen + 2.2);
      c.closePath();
      c.fill();

      if (!isBackTurn) {
        const nx = twistPx * 0.25;
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(nx - 3.3, -torsoLen - 0.5);
        c.lineTo(nx + 0.4, -torsoLen + 6.4);
        c.lineTo(nx + 4.0, -torsoLen - 0.5);
        c.closePath();
        c.fill();
      }
    },
  });

  // Left-chest white #1 on front; centered & enlarged on back
  drawJerseyNumber(ctx, args, {
    fillColor: '#FFFDF8',
    outlineColor: null,
    offsetX: 6.3,
    offsetY: -3,
    fontSize: isBackTurn ? 10.6 : 6.8,
  });

  drawAthleticShortsBase(ctx, args, {
    baseColor: u.shortsBase,
    waistbandColor: deriveGarmentShade(u.shortsBase, 2),
  });
}

function drawAkiraArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const navy = args.isBack ? u.jerseyShade2 : u.jerseyBase;
  const navyShade = deriveGarmentShade(u.jerseyBase, 2);
  const pink = args.isBack ? deriveGarmentShade(u.jerseyAccent, 1) : u.jerseyAccent;

  drawLinelessArmBase(ctx, args, {
    forearmSleeveColor: navy,
    forearmSleeveShadeColor: navyShade,
    drawUpperSleeve: (c, m) => {
      // Full-length navy upper sleeve
      drawLinelessSleeveCap(c, m, {
        length: m.upperArmLen + 1.0,
        baseColor: navy,
        shadeColor: navyShade,
        cuffFlare: 0.35,
      });
    },
    drawForearmOverlay: (c, m) => {
      // Hot-pink wrist cuff at end of long sleeve
      const cuffW = m.wristHalf + 0.45;
      c.fillStyle = pink;
      c.beginPath();
      c.roundRect(-cuffW, m.foreArmLen - 3.0, cuffW * 2, 2.3, 0.55);
      c.fill();
      c.fillStyle = 'rgba(255,219,241,0.65)';
      c.fillRect(-cuffW + 0.4, m.foreArmLen - 2.9, cuffW * 1.4, 0.42);
    },
  });
}

function drawAkiraLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const shortsNavy = u.shortsBase;
  const pink = u.jerseyAccent;
  const padGrey = '#A8A0B0';
  const white = '#FFFDF8';

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'athletic_fitted',
      baseColor: shortsNavy,
      trimColor: pink,
      length: 11.2,
    },
    drawThighOverlay: (c) => {
      // Hot-pink side stripe along shorts outer seam
      c.fillStyle = args.isBack ? deriveGarmentShade(pink, 1) : pink;
      c.beginPath();
      c.moveTo(2.4, 0);
      c.lineTo(4.0, 0);
      c.lineTo(4.4, 9.6);
      c.lineTo(2.8, 9.6);
      c.closePath();
      c.fill();
    },
    sock: {
      style: 'knee_high',
      baseColor: white,
      bands: [
        { offsetY: 1.4, height: 1.35, color: pink },
        { offsetY: 3.6, height: 1.35, color: pink },
      ],
    },
    kneePad: {
      style: 'compact',
      baseColor: padGrey,
      trimColor: mixHex(padGrey, '#FFFFFF', 0.3),
    },
    shoe: {
      style: 'speed_runner',
      upperColor: white,
      wingColor: pink,
      soleColor: '#3A3252',
      toeCapColor: mixHex(pink, '#FFFFFF', 0.35),
      heelTabColor: pink,
    },
  });
}

// ============================================================================
// 2. CELESTE (S+ · Hoshizora S #10)
// Golden-blonde extra-long flowing wavy hair + golden 5-pointed star hair clip + top ahoge,
// navy short-sleeve V-neck jersey w/ violet-purple piping, navy shorts (per PNGs!) w/ violet trim,
// soft lavender-grey knee pads, white socks w/ double violet-magenta stripes.
// ============================================================================

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  rot: number,
  fill: string,
  shadeFill?: string,
  highlightFill?: string
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rot + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  if (shadeFill) {
    ctx.fillStyle = shadeFill;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let i = 4; i <= 7; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = rot + (i * Math.PI) / 5;
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  }

  if (highlightFill) {
    ctx.fillStyle = highlightFill;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let i = 8; i <= 11; i++) {
      const idx = i % 10;
      const r = (idx % 2 === 0 ? outerR : innerR) * 0.72;
      const a = rot + (idx * Math.PI) / 5;
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function drawCelesteBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { coverFace, delayedHair, hairColors: hc, profile } = args;
  const s0 = delayedHair.c0 * 4.2;
  const s1 = delayedHair.c1 * 8.0;
  const s2 = delayedHair.c2 * 12.2;
  const accessoryColor = resolveBackAccessoryColor(args);

  // Organic lush golden-blonde long-straight silhouette
  drawLushBackHairSilhouette(
    ctx,
    hc,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    accessoryColor
  );

  // Lush extra-long golden-blonde flowing lower cascade down past waist
  ctx.fillStyle = hc.shade;
  ctx.beginPath();
  ctx.moveTo(-11.4 + s0 * 0.5, 22.0);
  ctx.bezierCurveTo(-15.8 + s1 * 0.7, 38.0, -14.2 + s2 * 0.85, 54.0, -8.8 + s2, 64.0);
  ctx.lineTo(-5.2 + s1, 51.0);
  ctx.quadraticCurveTo(-3.0 + s2 * 0.85, 59.0, 0.4 + s2 * 0.75, 63.5);
  ctx.lineTo(3.2 + s1 * 0.7, 49.5);
  ctx.quadraticCurveTo(6.0 + s1 * 0.7, 54.0, 8.2 + s0 * 0.7, 50.5);
  ctx.bezierCurveTo(8.8 + s0 * 0.5, 36.0, 7.2 + s0 * 0.4, 24.0, 4.8, 20.0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = hc.base;
  ctx.beginPath();
  ctx.moveTo(-10.2 + s0 * 0.4, 22.0);
  ctx.bezierCurveTo(-13.2 + s1 * 0.6, 36.0, -10.8 + s1 * 0.8, 48.0, -7.2 + s1 * 0.8, 44.0);
  ctx.quadraticCurveTo(-3.8 + s1 * 0.7, 51.5, -0.4 + s1 * 0.6, 47.5);
  ctx.quadraticCurveTo(3.6 + s0 * 0.7, 49.0, 6.0 + s0 * 0.6, 39.5);
  ctx.bezierCurveTo(7.2 + s0 * 0.4, 28.0, 5.8, 22.0, 3.8, 19.0);
  ctx.closePath();
  ctx.fill();

  // Flowing golden S-wave outer ribbon
  drawTaperedLock(ctx, {
    x0: -9.4 + s0 * 0.4,
    y0: 16.0,
    tipX: -18.8 + s2,
    tipY: 42.0,
    baseWidth: 4.6,
    bendX: -4.0,
    bendY: 6.2,
    fill: hc.light,
    shadeFill: hc.base,
  });

  if (coverFace) {
    drawBackTurnRearHairDome(ctx, hc, profile.volume, profile.isMale);
  }
}

function drawCelesteFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors: hc, profile } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors: hc,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.34,
    cheekTintColor: '#F59A8E',
    cheekTintAlpha: 0.2,
  });

  if (isBackTurn) {
    drawBackTurnRearHairDome(ctx, hc, profile.volume, profile.isMale);
    return;
  }

  drawLayeredAnimeBangs(ctx, hc, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Delicate curved top ahoge anchored smoothly on crown
  drawTaperedLock(ctx, {
    x0: -1.0,
    y0: -11.4,
    tipX: -5.6,
    tipY: -13.6,
    baseWidth: 1.8,
    bendX: 0.6,
    bendY: -2.4,
    fill: hc.light,
  });

  // Iconic 5-pointed star hair clip cleanly anchored on upgraded crown
  const starBase = resolveFrontAccessoryColor(args, '#E8A824');
  const starShade = deriveGarmentShade(starBase, 2);
  const starLight = mixHex(starBase, '#FFFDF5', 0.55);
  drawStarShape(ctx, -3.6, -5.8, 3.15, 1.38, -0.2, starBase, starShade, starLight);
}

function drawCelesteTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { shL, shR, torsoLen, twistPx, isBackTurn, skinTones, waistX, waistHalf } = args;
  const u = getUniformPalette(args);
  const navy = u.jerseyBase;
  const violet = u.jerseyAccent;

  drawLinelessTorsoBase(ctx, args, {
    baseColor: navy,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    drawInsideClip: (c) => {
      // Violet V-neck collar piping
      c.fillStyle = violet;
      c.beginPath();
      c.moveTo(shL + 1.8, -torsoLen + 0.4);
      c.lineTo(twistPx * 0.22 + 0.5, -torsoLen + 7.2);
      c.lineTo(shR - 1.8, -torsoLen + 0.4);
      c.lineTo(shR - 1.8, -torsoLen + 2.2);
      c.lineTo(twistPx * 0.22 + 0.5, -torsoLen + 8.8);
      c.lineTo(shL + 1.8, -torsoLen + 2.2);
      c.closePath();
      c.fill();

      // Violet side-seam piping curves from underarm to hem
      c.beginPath();
      c.moveTo(shL + 1.6, -torsoLen + 6.5);
      c.quadraticCurveTo(-5.0 + waistX * 0.4, -20.0, -waistHalf + waistX + 1.2, 1.0);
      c.lineTo(-waistHalf + waistX + 2.6, 1.0);
      c.quadraticCurveTo(-3.8 + waistX * 0.4, -20.0, shL + 2.8, -torsoLen + 6.5);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR - 1.6, -torsoLen + 6.5);
      c.quadraticCurveTo(5.4 + waistX * 0.4, -20.0, waistHalf + waistX - 1.0, 1.0);
      c.lineTo(waistHalf + waistX - 2.4, 1.0);
      c.quadraticCurveTo(4.2 + waistX * 0.4, -20.0, shR - 2.8, -torsoLen + 6.5);
      c.closePath();
      c.fill();

      if (!isBackTurn) {
        const nx = twistPx * 0.25;
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(nx - 3.3, -torsoLen - 0.5);
        c.lineTo(nx + 0.4, -torsoLen + 6.4);
        c.lineTo(nx + 4.0, -torsoLen - 0.5);
        c.closePath();
        c.fill();
      }
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: '#FFFDF8',
    outlineColor: null,
  });

  drawAthleticShortsBase(ctx, args, {
    baseColor: u.shortsBase,
    waistbandColor: deriveGarmentShade(u.shortsBase, 2),
  });
}

function drawCelesteArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const navy = args.isBack ? u.jerseyShade2 : u.jerseyBase;
  const violet = args.isBack ? deriveGarmentShade(u.jerseyAccent, 1) : u.jerseyAccent;

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      drawLinelessSleeveCap(c, m, {
        length: 9.8,
        baseColor: navy,
        shadeColor: deriveGarmentShade(u.jerseyBase, 2),
        trimColor: violet,
        trimHeight: 1.5,
        cuffFlare: 0.55,
      });
    },
    drawWristAccessory: (c, m) => {
      // Thin dark wrist hairband seen on Celeste's wrist in PNG
      const w = m.wristHalf + 0.25;
      c.fillStyle = '#2A2638';
      c.beginPath();
      c.roundRect(-w, m.foreArmLen - 2.4, w * 2, 1.1, 0.4);
      c.fill();
    },
  });
}

function drawCelesteLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const shortsNavy = u.shortsBase;
  const violet = u.jerseyAccent;
  const sockStripe = mixHex(violet, '#FF4F7B', 0.35);
  const padGrey = '#A8A0B0';
  const white = '#FFFDF8';

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'athletic_fitted',
      baseColor: shortsNavy,
      trimColor: violet,
      length: 11.0,
    },
    drawThighOverlay: (c) => {
      c.fillStyle = args.isBack ? deriveGarmentShade(violet, 1) : violet;
      c.beginPath();
      c.moveTo(2.4, 0);
      c.lineTo(4.0, 0);
      c.lineTo(4.3, 9.4);
      c.lineTo(2.7, 9.4);
      c.closePath();
      c.fill();
    },
    sock: {
      style: 'knee_high',
      baseColor: white,
      bands: [
        { offsetY: 1.4, height: 1.35, color: sockStripe },
        { offsetY: 3.6, height: 1.35, color: sockStripe },
      ],
    },
    kneePad: {
      style: 'compact',
      baseColor: padGrey,
      trimColor: mixHex(padGrey, '#FFFFFF', 0.28),
    },
    shoe: {
      style: 'low_court',
      upperColor: white,
      wingColor: violet,
      soleColor: '#4B3E80',
      toeCapColor: mixHex(violet, '#FFFFFF', 0.3),
      heelTabColor: violet,
    },
  });
}

// ============================================================================
// 3. VALKYRIE (S+ · Hoshizora MB #99)
// Royal indigo-blue high bun + long flowing ponytail + large golden-yellow ribbon bow,
// navy short-sleeve jersey w/ royal-blue collar/yoke/side panels, navy shorts w/ blue trim,
// silver-grey padded_pro knee pads, white knee socks w/ double royal-blue stripes, high-ankle shoes.
// ============================================================================

function drawValkyrieBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { coverFace, delayedHair, hairColors: hc, profile } = args;
  const bowGold = resolveBackAccessoryColor(args) || '#F2C641';
  const bowShade = deriveGarmentShade(bowGold, 1);
  const bowSway = delayedHair.acc * 0.28;

  // Base organic high-ponytail silhouette
  drawLushBackHairSilhouette(
    ctx,
    hc,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    bowGold
  );

  // Rear cranium dome drawn BEFORE high bun, ponytail root, and golden ribbon bow so nothing is buried on back-turn renders
  if (coverFace) {
    drawBackTurnRearHairDome(ctx, hc, profile.volume, profile.isMale);
  }

  // High voluminous top/rear bun anchor at (-7.0, -8.8)
  ctx.fillStyle = hc.shade;
  ctx.beginPath();
  ctx.arc(-7.2, -8.4, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hc.base;
  ctx.beginPath();
  ctx.arc(-6.8, -8.8, 4.7, 0, Math.PI * 2);
  ctx.fill();
  drawHairHighlightRibbon(ctx, {
    cx: -6.6,
    cy: -9.2,
    rx: 3.1,
    ry: 2.5,
    startAngle: Math.PI * 1.1,
    endAngle: Math.PI * 1.85,
    thickness: 1.25,
    color: hc.light,
    alpha: 0.85,
  });

  // Flowing royal-indigo ponytail cascading from beneath the high bun (rim suppressed for clean lineless contour)
  drawSpringTail(ctx, {
    anchorX: -7.8,
    anchorY: -6.4,
    baseAngle: 0.14,
    delayedHair,
    swayScale: 0.58,
    curlScale: 7.2,
    length: 44.0,
    rootWidth: 10.5,
    midWidth: 13.0,
    tipSpread: 3.4,
    style: 'twin_fork',
    baseColor: hc.base,
    shadeColor: hc.shade,
    lightColor: hc.light,
    rim: null,
  });

  // Large golden-yellow ribbon bow tied at bun/ponytail junction!
  ctx.save();
  ctx.translate(-8.2, -6.4);
  ctx.rotate(-0.22 + bowSway);

  ctx.fillStyle = bowShade;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-6.2, 6.2);
  ctx.lineTo(-3.8, 7.2);
  ctx.lineTo(0.6, 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = bowGold;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-3.2, 7.8);
  ctx.lineTo(-0.8, 7.6);
  ctx.lineTo(1.0, 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = bowGold;
  ctx.beginPath();
  ctx.ellipse(-2.8, -1.8, 3.2, 1.8, -0.42, 0, Math.PI * 2);
  ctx.ellipse(2.2, -1.2, 2.8, 1.7, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mixHex(bowGold, '#FFFDF5', 0.38);
  ctx.beginPath();
  ctx.arc(-0.2, -0.8, 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawValkyrieFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors: hc, profile } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors: hc,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.38,
  });

  if (isBackTurn) {
    drawBackTurnRearHairDome(ctx, hc, profile.volume, profile.isMale);
    return;
  }

  drawLayeredAnimeBangs(ctx, hc, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Sleek face-framing royal indigo side lock
  drawTaperedLock(ctx, {
    x0: -5.6,
    y0: -4.2,
    tipX: -6.2,
    tipY: 14.5,
    baseWidth: 3.2,
    bendX: -1.8,
    bendY: 3.2,
    fill: hc.base,
    shadeFill: hc.shade,
  });
}

function drawValkyrieTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { shL, shR, torsoLen, twistPx, isBackTurn, skinTones, waistX, waistHalf } = args;
  const u = getUniformPalette(args);
  const navy = u.jerseyBase;
  const royalBlue = u.jerseyAccent;

  drawLinelessTorsoBase(ctx, args, {
    baseColor: navy,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    drawInsideClip: (c) => {
      // Bold royal-blue vertical side panels
      c.fillStyle = royalBlue;
      c.beginPath();
      c.moveTo(shL + 0.5, -torsoLen + 4.0);
      c.lineTo(shL + 3.4, -torsoLen + 4.0);
      c.quadraticCurveTo(-5.0 + waistX * 0.4, -20.0, -waistHalf + waistX + 2.2, 1.5);
      c.lineTo(-14, 1.5);
      c.lineTo(-14, -torsoLen + 4.0);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR - 0.5, -torsoLen + 4.0);
      c.lineTo(shR - 3.4, -torsoLen + 4.0);
      c.quadraticCurveTo(5.4 + waistX * 0.4, -20.0, waistHalf + waistX - 2.0, 1.5);
      c.lineTo(14, 1.5);
      c.lineTo(14, -torsoLen + 4.0);
      c.closePath();
      c.fill();

      // Royal-blue V-neck collar & shoulder yoke trim
      c.beginPath();
      c.moveTo(shL + 1.5, -torsoLen + 0.4);
      c.lineTo(twistPx * 0.22 + 0.5, -torsoLen + 7.4);
      c.lineTo(shR - 1.5, -torsoLen + 0.4);
      c.lineTo(shR - 1.5, -torsoLen + 2.5);
      c.lineTo(twistPx * 0.22 + 0.5, -torsoLen + 9.2);
      c.lineTo(shL + 1.5, -torsoLen + 2.5);
      c.closePath();
      c.fill();

      if (!isBackTurn) {
        const nx = twistPx * 0.25;
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(nx - 3.4, -torsoLen - 0.5);
        c.lineTo(nx + 0.4, -torsoLen + 6.5);
        c.lineTo(nx + 4.1, -torsoLen - 0.5);
        c.closePath();
        c.fill();
      }
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: '#FFFDF8',
    outlineColor: null,
  });

  drawAthleticShortsBase(ctx, args, {
    baseColor: u.shortsBase,
    waistbandColor: deriveGarmentShade(u.shortsBase, 2),
  });
}

function drawValkyrieArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const navy = args.isBack ? u.jerseyShade2 : u.jerseyBase;
  const royalBlue = args.isBack ? deriveGarmentShade(u.jerseyAccent, 1) : u.jerseyAccent;

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      drawLinelessSleeveCap(c, m, {
        length: 9.8,
        baseColor: navy,
        shadeColor: deriveGarmentShade(u.jerseyBase, 2),
        trimColor: royalBlue,
        trimHeight: 1.55,
        cuffFlare: 0.55,
      });
    },
  });
}

function drawValkyrieLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const shortsNavy = u.shortsBase;
  const royalBlue = u.jerseyAccent;
  const padGrey = '#A4A0B0';
  const white = '#FFFDF8';

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'athletic_fitted',
      baseColor: shortsNavy,
      trimColor: royalBlue,
      length: 11.2,
    },
    drawThighOverlay: (c) => {
      c.fillStyle = args.isBack ? deriveGarmentShade(royalBlue, 1) : royalBlue;
      c.beginPath();
      c.moveTo(2.4, 0);
      c.lineTo(4.2, 0);
      c.lineTo(4.6, 9.6);
      c.lineTo(2.8, 9.6);
      c.closePath();
      c.fill();
    },
    sock: {
      style: 'knee_high',
      baseColor: white,
      bands: [
        { offsetY: 1.4, height: 1.4, color: royalBlue },
        { offsetY: 3.7, height: 1.4, color: royalBlue },
      ],
    },
    kneePad: {
      style: 'padded_pro',
      baseColor: padGrey,
      trimColor: mixHex(padGrey, '#FFFFFF', 0.25),
    },
    shoe: {
      style: 'high_ankle',
      upperColor: white,
      wingColor: royalBlue,
      soleColor: '#252B5E',
      toeCapColor: mixHex(royalBlue, '#FFFFFF', 0.25),
      heelTabColor: royalBlue,
    },
  });
}

export const HOSHIZORA_LINELESS_SPECS: Record<HoshizoraId, LinelessCharacterRenderSpec> = {
  akira: {
    id: 'akira',
    profile: AKIRA_PROFILE,
    drawBackHair: drawAkiraBackHair,
    drawFrontHairAndExtras: drawAkiraFrontHair,
    drawTorsoOutfit: drawAkiraTorso,
    drawArmAndSleeve: drawAkiraArm,
    drawLegAndFootwear: drawAkiraLeg,
  },
  celeste: {
    id: 'celeste',
    profile: CELESTE_PROFILE,
    drawBackHair: drawCelesteBackHair,
    drawFrontHairAndExtras: drawCelesteFrontHair,
    drawTorsoOutfit: drawCelesteTorso,
    drawArmAndSleeve: drawCelesteArm,
    drawLegAndFootwear: drawCelesteLeg,
  },
  valkyrie: {
    id: 'valkyrie',
    profile: VALKYRIE_PROFILE,
    drawBackHair: drawValkyrieBackHair,
    drawFrontHairAndExtras: drawValkyrieFrontHair,
    drawTorsoOutfit: drawValkyrieTorso,
    drawArmAndSleeve: drawValkyrieArm,
    drawLegAndFootwear: drawValkyrieLeg,
  },
};

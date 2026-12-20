import { APPEARANCE_BY_ID } from '../../../data/characters';
import { CONFIG } from '../../config';
import type { LinelessCharacterProfile } from '../../linelessProfiles';
import {
  clampNumber,
  deriveGarmentShade,
  drawAthleticShortsBase,
  drawHairHighlightRibbon,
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

function drawIceDiamondMotif(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  highlight?: string
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
  ctx.fill();

  if (highlight) {
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry * 0.72);
    ctx.lineTo(cx + rx * 0.55, cy);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
  innerFill?: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 2);

  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 5;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  if (innerFill) {
    ctx.fillStyle = innerFill;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = (i % 2 === 0 ? outerR : innerR) * 0.52;
      const a = (i * Math.PI) / 5;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

// ============================================================================
// 1. SHIORI — Shirayuki Girls (#17 WS)
//    Pastel ice-periwinkle long voluminous curly waves w/ cobalt ribbon bow
//    & trailing tails, curtain bangs, white collared polo w/ sky-blue collar,
//    diagonal blue shard waves & chest ice-diamond, navy pleated skort w/
//    ice-blue pleat & double white hem stripes, compact knee pads w/ diamond,
//    knee-high twin-striped socks w/ diamond, cobalt low-court shoes.
// ============================================================================

const SHIORI_PROFILE: LinelessCharacterProfile = {
  id: 'shiori',
  hairBase: '#9CB8E2',
  hairShade: '#647FAD',
  hairLight: '#DCEBFF',
  bangsKind: 'curtain',
  sideLockLen: 17,
  backHairKind: 'long_straight',
  backHairLen: 42,
  volume: 1.34,
  accessory: 'hair_bow',
  accessoryColor: '#4679D1',
  isMale: false,
};

function drawCobaltRibbonBow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  bowColor: string,
  sway: number
): void {
  const shade = deriveGarmentShade(bowColor, 2);
  const light = mixHex(bowColor, '#FFFFFF', 0.36);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.28);

  // Two long fluttering ribbon tails trailing down alongside waves
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-1.0, 1.0);
  ctx.quadraticCurveTo(-5.8 + sway * 1.4, 7.0, -7.8 + sway * 2.2, 14.5);
  ctx.lineTo(-5.2 + sway * 2.0, 13.6);
  ctx.quadraticCurveTo(-3.4 + sway * 1.0, 7.2, 0.2, 1.4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = bowColor;
  ctx.beginPath();
  ctx.moveTo(0.8, 1.0);
  ctx.quadraticCurveTo(0.4 + sway * 1.2, 8.0, -1.6 + sway * 1.8, 15.8);
  ctx.lineTo(1.2 + sway * 1.6, 14.4);
  ctx.quadraticCurveTo(2.4 + sway * 1.0, 7.6, 1.8, 1.2);
  ctx.closePath();
  ctx.fill();

  // Sculpted upper bow loops
  ctx.fillStyle = bowColor;
  ctx.beginPath();
  ctx.ellipse(-3.6, -0.6, 3.6, 2.0, -0.32, 0, Math.PI * 2);
  ctx.ellipse(3.6, -0.2, 3.4, 1.9, 0.32, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.ellipse(-3.5, 0.1, 2.5, 1.1, -0.3, 0, Math.PI);
  ctx.ellipse(3.5, 0.4, 2.3, 1.05, 0.3, 0, Math.PI);
  ctx.fill();

  // Knot
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(0, 0, 1.35, 1.15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawShioriBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { profile, coverFace, delayedHair, hairColors } = args;
  const sway = delayedHair.c1;
  const bowColor = resolveHairAccessoryColor(args);

  ctx.save();
  ctx.rotate(delayedHair.c0 * 0.2);

  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    bowColor
  );

  // Fluffy ringlet wave curls cascading to waist alongside lush silhouette
  ctx.save();
  ctx.rotate(sway * 0.28);
  drawSpringTail(ctx, {
    anchorX: -9.6,
    anchorY: 2.5,
    baseAngle: 0.22,
    delayedHair,
    swayScale: 0.5,
    curlScale: 6.5,
    length: 44,
    rootWidth: 6.4,
    midWidth: 11.2,
    tipSpread: 4.5,
    style: 'wave',
    baseColor: hairColors.base,
    shadeColor: hairColors.shade,
    lightColor: hairColors.angelRing,
  });

  // Glossy wave sheen crescent down the cascade
  drawHairHighlightRibbon(ctx, {
    cx: -5.4,
    cy: 16.0,
    rx: 3.4,
    ry: 8.5,
    startAngle: Math.PI * 0.72,
    endAngle: Math.PI * 1.38,
    thickness: 1.45,
    color: hairColors.angelRing,
    alpha: 0.74,
  });
  ctx.restore();

  if (coverFace) {
    drawLushCrownCap(ctx, hairColors, { volume: profile.volume, isMale: profile.isMale });

    // Cobalt bow & flowing tails centered/upper-right on back of head
    drawCobaltRibbonBow(ctx, -3.6, -8.8, 1.02, bowColor, sway);
  }

  ctx.restore();
}

function drawShioriFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { profile, isBackTurn, hairColors } = args;
  const bowColor = resolveHairAccessoryColor(args);

  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.38,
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

  // S-curved wavy side lock framing cheek
  drawTaperedLock(ctx, {
    x0: -2.2,
    y0: -1.0,
    tipX: -4.4,
    tipY: 13.8,
    baseWidth: 2.8,
    bendX: 1.8,
    bendY: 1.2,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });

  // Cobalt-blue ribbon bow tied at upper-back crown with fluttering tails
  drawCobaltRibbonBow(ctx, -8.2, -9.0, 0.96, bowColor, 0.08);
}

function drawShioriTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const u = getUniformPalette(args);
  const { torsoLen, twistPx, shL, shR, waistHalf, waistX, hipHalf, skirtSway, isBackTurn } = args;
  const colX = twistPx * 0.24;
  const navy = u.shortsBase;
  const cobalt = '#4E85D6';
  const iceBlue = u.jerseyAccent || '#6EA8E8';
  const swayPx = clampNumber(skirtSway * 9.5, -5.4, 5.4);
  const topW = hipHalf - 0.45;
  const botW = hipHalf + 2.85;
  const skortH = 10.6;

  // Navy pleated skort w/ bright ice-blue accent pleat & double white hem stripes
  drawPleatedSkortBase(ctx, args, {
    baseColor: navy,
    shadeColor: u.shortsShade1,
    deepShadeColor: u.shortsShade2,
    pleatCount: 5,
    length: skortH,
    hemTrimColor: '#F4F8FD',
  });

  // Glowing ice-blue center-side pleat
  const t0 = 1.45 / 5;
  const t1 = 1.98 / 5;
  ctx.fillStyle = iceBlue;
  ctx.beginPath();
  ctx.moveTo(lerpNumber(-topW, topW, t0), -1.0);
  ctx.lineTo(lerpNumber(-topW, topW, t1), -1.0);
  ctx.lineTo(lerpNumber(-botW + swayPx * 0.4, botW + swayPx * 0.7, t1), skortH - 1.4);
  ctx.lineTo(lerpNumber(-botW + swayPx * 0.4, botW + swayPx * 0.7, t0), skortH - 1.4);
  ctx.closePath();
  ctx.fill();

  // Second crisp white pinstripe just above bottom hem
  ctx.fillStyle = '#F4F8FD';
  ctx.beginPath();
  ctx.moveTo(-botW + swayPx * 0.4 + 0.4, skortH - 2.65);
  ctx.lineTo(botW + swayPx * 0.7 - 0.4, skortH - 2.65);
  ctx.lineTo(botW + swayPx * 0.7 - 0.3, skortH - 2.0);
  ctx.lineTo(-botW + swayPx * 0.4 + 0.3, skortH - 2.0);
  ctx.closePath();
  ctx.fill();

  // Tiny ice-diamond motif on skort right side
  drawIceDiamondMotif(ctx, hipHalf * 0.56 + swayPx * 0.35, skortH - 4.4, 0.85, 1.35, iceBlue, '#E6F4FF');

  // White polo jersey w/ sweeping diagonal cobalt/ice-blue ribbon waves
  drawLinelessTorsoBase(ctx, args, {
    baseColor: u.jerseyBase,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    drawInsideClip: (c) => {
      // Sweeping diagonal cobalt & ice-blue ribbon waves across ribcage/waist
      c.fillStyle = iceBlue;
      c.beginPath();
      c.moveTo(shL - 1.0, -torsoLen + 10.5);
      c.quadraticCurveTo(-waistHalf + waistX + 3.5, -18, 2.4, -10.5);
      c.quadraticCurveTo(waistHalf + waistX + 1.5, -6.5, hipHalf + 1.5, -13.0);
      c.lineTo(hipHalf + 2.0, -9.8);
      c.quadraticCurveTo(waistHalf + waistX - 1.0, -4.0, -hipHalf + 0.5, 2.0);
      c.lineTo(-hipHalf - 2.5, 2.0);
      c.lineTo(shL - 2.5, -torsoLen + 14.0);
      c.closePath();
      c.fill();

      c.fillStyle = cobalt;
      c.beginPath();
      c.moveTo(-waistHalf + waistX + 0.2, -14.0);
      c.quadraticCurveTo(waistX + 2.5, -8.5, hipHalf + 1.5, -12.5);
      c.lineTo(hipHalf + 1.8, -10.2);
      c.quadraticCurveTo(waistX + 1.5, -5.5, -waistHalf + waistX - 1.8, -7.2);
      c.closePath();
      c.fill();

      // Subtle navy horizontal pinstripe near jersey hem
      c.fillStyle = navy;
      c.beginPath();
      c.moveTo(-hipHalf - 1.5, -1.6);
      c.lineTo(hipHalf + 1.5, -1.6);
      c.lineTo(hipHalf + 1.5, -0.75);
      c.lineTo(-hipHalf - 1.5, -0.75);
      c.closePath();
      c.fill();
    },
  });

  // Polo collar & lapels (front V-placket + lapels hidden on back-turn)
  if (!isBackTurn) {
    // V-placket skin opening
    ctx.fillStyle = args.skinTones.base;
    ctx.beginPath();
    ctx.moveTo(-2.8 + colX, -torsoLen - 0.3);
    ctx.lineTo(2.8 + colX, -torsoLen - 0.3);
    ctx.lineTo(0.4 + colX, -torsoLen + 4.8);
    ctx.closePath();
    ctx.fill();

    // Placket white/blue strip below V
    ctx.fillStyle = iceBlue;
    ctx.beginPath();
    ctx.roundRect(-0.35 + colX, -torsoLen + 4.0, 1.3, 2.4, 0.3);
    ctx.fill();

    // Sky-blue polo collar lapels
    ctx.fillStyle = iceBlue;
    ctx.beginPath();
    ctx.moveTo(-4.8 + colX, -torsoLen - 1.0);
    ctx.lineTo(-0.5 + colX, -torsoLen + 3.4);
    ctx.lineTo(-4.4 + colX, -torsoLen + 3.1);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(4.8 + colX, -torsoLen - 1.0);
    ctx.lineTo(1.2 + colX, -torsoLen + 3.4);
    ctx.lineTo(4.5 + colX, -torsoLen + 3.1);
    ctx.closePath();
    ctx.fill();

    // Small ice-diamond emblem on upper chest
    drawIceDiamondMotif(ctx, 4.4 + colX, -torsoLen + 7.2, 0.9, 1.4, iceBlue, '#E8F4FF');
  } else {
    // Back of folded polo collar
    ctx.fillStyle = iceBlue;
    ctx.beginPath();
    ctx.roundRect(-4.6 + colX, -torsoLen - 1.6, 9.2, 2.6, 0.8);
    ctx.fill();
  }

  drawJerseyNumber(ctx, args, {
    fillColor: navy,
    offsetX: 1.2,
    offsetY: 0.6,
  });
}

function drawShioriArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const iceBlue = u.jerseyAccent || '#6EA8E8';
  const sleeveBase = args.isBack
    ? deriveGarmentShade(u.jerseyBase, CONFIG.animation.farGarmentDarkTier)
    : u.jerseyBase;
  const sleeveTrim = args.isBack ? deriveGarmentShade(iceBlue, 2) : iceBlue;

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      drawLinelessSleeveCap(c, m, {
        length: 7.5,
        baseColor: sleeveBase,
        shadeColor: deriveGarmentShade(sleeveBase, 1),
        trimColor: sleeveTrim,
        trimHeight: 1.55,
        cuffFlare: 0.5,
      });

      if (!args.isBack) {
        drawIceDiamondMotif(c, 0.4, 3.2, 1.0, 1.55, sleeveTrim, '#E8F4FF');
      }
    },
  });
}

function drawShioriLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const navy = u.shortsBase;
  const iceBlue = u.jerseyAccent || '#6EA8E8';
  const { isBack, shinLen, isReflection } = args;

  drawLinelessThigh(ctx, args);
  // Skort covers upper thigh cleanly

  withLegKneeSpace(ctx, args, () => {
    drawLinelessShin(ctx, args);
    drawLinelessSock(ctx, args, {
      style: 'knee_high',
      baseColor: '#FFFFFF',
      bands: [
        { offsetY: 1.5, height: 1.35, color: iceBlue },
        { offsetY: 3.7, height: 1.35, color: iceBlue },
      ],
    });

    // Tiny ice-diamond motif on front of knee-high sock below stripes
    if (!isReflection) {
      const sockTopY = shinLen * (1 - 0.82);
      drawIceDiamondMotif(
        ctx,
        0.5,
        sockTopY + 6.9,
        0.85,
        1.4,
        isBack ? deriveGarmentShade(iceBlue, 2) : iceBlue,
        isBack ? undefined : '#E8F4FF'
      );
    }

    drawLinelessKneePad(ctx, args, {
      style: 'compact',
      baseColor: navy,
      shadeColor: u.shortsShade2,
      highlightColor: mixHex(navy, '#FFFFFF', 0.2),
    });

    // Ice-diamond emblem centered on knee pad (aligned with knee pad rotation)
    if (!isReflection) {
      ctx.save();
      ctx.rotate(-args.ik.kneeBend * 0.45);
      drawIceDiamondMotif(
        ctx,
        0.7,
        -0.5,
        0.85,
        1.35,
        isBack ? deriveGarmentShade(iceBlue, 2) : iceBlue,
        isBack ? undefined : '#E8F4FF'
      );
      ctx.restore();
    }

    withLegFootSpace(ctx, args, () => {
      drawLinelessShoe(ctx, args, {
        style: 'low_court',
        upperColor: '#FFFFFF',
        wingColor: '#4A7FD4',
        soleColor: '#4A7FD4',
        heelTabColor: '#4A7FD4',
      });
    });
  });
}

// ============================================================================
// 2. TSUBAKI — Shirayuki Girls (#18 S)
//    Dusty lavender-violet hair w/ straight blunt hime bangs + long hime side
//    locks + extra-long thick woven side braid tied w/ purple band, violet
//    choker, white long-sleeve V-neck jersey w/ lavender crystal shards,
//    striped ribbed hem & long cuffs, navy track shorts w/ lavender wing &
//    white piping, elongated sleeve_guard knee sleeves, striped_high socks
//    w/ diamond, violet speed-runner sneakers.
// ============================================================================

const TSUBAKI_PROFILE: LinelessCharacterProfile = {
  id: 'tsubaki',
  hairBase: '#705E91',
  hairShade: '#473963',
  hairLight: '#B4A3D4',
  bangsKind: 'blunt_hime',
  sideLockLen: 21,
  backHairKind: 'side_braid',
  backHairLen: 43,
  volume: 1.12,
  accessory: 'none',
  accessoryColor: '#7C64AD',
  isMale: false,
};

function drawTsubakiBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { profile, coverFace, delayedHair, hairColors } = args;
  const tieColor = resolveHairAccessoryColor(args);

  ctx.save();
  ctx.rotate(delayedHair.c0 * 0.2);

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

  // Extra-long thick woven side braid sweeping past chest & waist
  const braidX = coverFace ? -2.8 : -6.6;
  const braidY = coverFace ? 1.8 : 2.2;
  const braidAngle = coverFace ? 0.08 : 0.16;
  const braidLen = 52;
  drawSpringTail(ctx, {
    anchorX: braidX,
    anchorY: braidY,
    baseAngle: braidAngle,
    delayedHair,
    swayScale: 0.45,
    curlScale: 5.5,
    length: braidLen,
    rootWidth: 7.2,
    midWidth: 6.0,
    style: 'braid',
    baseColor: hairColors.base,
    shadeColor: hairColors.shade,
    tieColor,
    tieRadius: 2.35,
  });

  // Flared wavy tassel attached in the exact rotated braid frame
  ctx.save();
  ctx.translate(braidX, braidY);
  ctx.rotate(braidAngle + delayedHair.c1 * 0.45);
  const driftX = delayedHair.c2 * 5.5;
  drawTaperedLock(ctx, {
    x0: driftX,
    y0: braidLen - 1.2,
    tipX: driftX + delayedHair.c2 * 2.4 - 1.6,
    tipY: braidLen + 9.5,
    baseWidth: 3.6,
    bendX: 1.5,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  ctx.restore();

  ctx.restore();
}

function drawTsubakiFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { profile, isBackTurn, hairColors } = args;

  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.46,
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

  // Signature extra-long straight hime cheek lock for silhouette depth
  drawTaperedLock(ctx, {
    x0: -2.0,
    y0: -1.6,
    tipX: -3.2,
    tipY: 16.4,
    baseWidth: 2.8,
    bendX: 0.3,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
}

function drawTsubakiTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const u = getUniformPalette(args);
  const { torsoLen, twistPx, shL, shR, waistHalf, waistX, hipHalf, isBackTurn } = args;
  const colX = twistPx * 0.24;
  const navy = u.shortsBase;
  const violet = '#6F61AB';
  const lightViolet = u.jerseyAccent || '#909CE8';

  // Navy track shorts w/ lavender side wing & white piping
  drawAthleticShortsBase(ctx, args, {
    baseColor: navy,
    shadeColor: u.shortsShade2,
    trimColor: '#F2F5FC',
  });

  ctx.fillStyle = violet;
  ctx.beginPath();
  ctx.moveTo(-hipHalf + 0.8, -2.2);
  ctx.lineTo(-hipHalf + 2.8, -2.2);
  ctx.lineTo(-hipHalf + 2.0, 4.6);
  ctx.lineTo(-hipHalf + 0.6, 4.6);
  ctx.closePath();
  ctx.fill();

  drawLinelessTorsoBase(ctx, args, {
    baseColor: u.jerseyBase,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    neckOpts: {
      chokerColor: '#5B4882',
      chokerTrimColor: isBackTurn ? undefined : '#C8BFE6',
    },
    drawInsideClip: (c) => {
      // Sharp diagonal lavender-violet crystal shards sweeping inward from waist/sides
      c.fillStyle = violet;
      c.beginPath();
      c.moveTo(shL - 1.2, -torsoLen + 9.0);
      c.lineTo(-waistHalf + waistX + 3.2, -16.0);
      c.lineTo(-waistHalf + waistX + 0.4, -12.5);
      c.lineTo(shL - 2.0, -torsoLen + 13.5);
      c.closePath();
      c.fill();

      c.fillStyle = lightViolet;
      c.beginPath();
      c.moveTo(-waistHalf + waistX - 1.2, -14.2);
      c.lineTo(-waistHalf + waistX + 4.4, -10.8);
      c.lineTo(-hipHalf + 1.8, -2.2);
      c.lineTo(-hipHalf - 2.0, -2.2);
      c.closePath();
      c.fill();

      c.fillStyle = violet;
      c.beginPath();
      c.moveTo(waistHalf + waistX + 1.2, -13.5);
      c.lineTo(waistHalf + waistX - 3.6, -9.8);
      c.lineTo(hipHalf + 1.5, -2.2);
      c.lineTo(hipHalf + 2.5, -10.5);
      c.closePath();
      c.fill();

      // Ribbed white-and-violet striped bottom hem waistband
      c.fillStyle = '#E8ECF7';
      c.beginPath();
      c.moveTo(-hipHalf - 2.0, -2.8);
      c.lineTo(hipHalf + 2.0, -2.8);
      c.lineTo(hipHalf + 2.0, 2.0);
      c.lineTo(-hipHalf - 2.0, 2.0);
      c.closePath();
      c.fill();

      c.fillStyle = navy;
      c.beginPath();
      c.moveTo(-hipHalf - 2.0, -2.6);
      c.lineTo(hipHalf + 2.0, -2.6);
      c.lineTo(hipHalf + 2.0, -1.9);
      c.lineTo(-hipHalf - 2.0, -1.9);
      c.closePath();
      c.fill();

      c.fillStyle = violet;
      c.beginPath();
      c.moveTo(-hipHalf - 2.0, -1.0);
      c.lineTo(hipHalf + 2.0, -1.0);
      c.lineTo(hipHalf + 2.0, -0.3);
      c.lineTo(-hipHalf - 2.0, -0.3);
      c.closePath();
      c.fill();
    },
  });

  if (!isBackTurn) {
    // V-neck cutout w/ navy-violet collar trim + ice-diamond gem at base
    ctx.fillStyle = args.skinTones.base;
    ctx.beginPath();
    ctx.moveTo(-3.4 + colX, -torsoLen - 0.3);
    ctx.lineTo(3.4 + colX, -torsoLen - 0.3);
    ctx.lineTo(0.45 + colX, -torsoLen + 5.6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#4E447A';
    ctx.beginPath();
    ctx.moveTo(-4.3 + colX, -torsoLen - 0.3);
    ctx.lineTo(-3.1 + colX, -torsoLen - 0.3);
    ctx.lineTo(0.45 + colX, -torsoLen + 5.3);
    ctx.lineTo(3.1 + colX, -torsoLen - 0.3);
    ctx.lineTo(4.3 + colX, -torsoLen - 0.3);
    ctx.lineTo(0.45 + colX, -torsoLen + 7.0);
    ctx.closePath();
    ctx.fill();

    // Pale lavender inner V-stripe
    ctx.fillStyle = lightViolet;
    ctx.beginPath();
    ctx.moveTo(-3.6 + colX, -torsoLen - 0.3);
    ctx.lineTo(-3.2 + colX, -torsoLen - 0.3);
    ctx.lineTo(0.45 + colX, -torsoLen + 5.8);
    ctx.lineTo(3.2 + colX, -torsoLen - 0.3);
    ctx.lineTo(3.6 + colX, -torsoLen - 0.3);
    ctx.lineTo(0.45 + colX, -torsoLen + 6.4);
    ctx.closePath();
    ctx.fill();

    // Small ice-diamond gem at base of V + chest crest
    drawIceDiamondMotif(ctx, 0.45 + colX, -torsoLen + 6.1, 0.8, 1.15, '#78B6EE', '#EAF5FF');
    drawIceDiamondMotif(ctx, 4.4 + colX, -torsoLen + 7.5, 0.85, 1.35, '#78B6EE', '#EAF5FF');
  }

  drawJerseyNumber(ctx, args, {
    fillColor: navy,
    offsetX: 1.3,
    offsetY: 0.6,
  });
}

function drawTsubakiArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const { isBack } = args;
  const sleeveBase = isBack
    ? deriveGarmentShade(u.jerseyBase, CONFIG.animation.farGarmentDarkTier)
    : u.jerseyBase;
  const sleeveShade = deriveGarmentShade(sleeveBase, 1);
  const violetStripe = isBack ? deriveGarmentShade('#7062AB', 2) : '#7062AB';
  const cuffNavy = isBack ? u.shortsShade2 : '#3A416E';

  drawLinelessArmBase(ctx, args, {
    forearmSleeveColor: sleeveBase,
    forearmSleeveShadeColor: sleeveShade,
    drawUpperSleeve: (c, m) => {
      const topW = m.shHalf + 0.5;
      const elbW = m.elbHalf + 0.65;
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

      // Twin lavender-violet stripes down upper arm
      c.fillStyle = violetStripe;
      c.beginPath();
      c.roundRect(-0.85, -m.shHalf * 0.75, 0.85, m.upperArmLen + 2.0, 0.3);
      c.roundRect(0.65, -m.shHalf * 0.75, 0.85, m.upperArmLen + 2.0, 0.3);
      c.fill();
    },
    drawForearmOverlay: (c, m) => {
      // Twin lavender-violet stripes down forearm
      c.fillStyle = violetStripe;
      c.beginPath();
      c.roundRect(-0.7, 0.2, 0.75, m.foreArmLen - 3.6, 0.25);
      c.roundRect(0.55, 0.2, 0.75, m.foreArmLen - 3.6, 0.25);
      c.fill();

      // Navy-and-white striped ribbed wrist cuff
      const cw = m.wristHalf + 0.65;
      c.fillStyle = cuffNavy;
      c.beginPath();
      c.roundRect(-cw, m.foreArmLen - 3.3, cw * 2, 3.3, 0.6);
      c.fill();

      c.fillStyle = sleeveBase;
      c.beginPath();
      c.roundRect(-cw + 0.1, m.foreArmLen - 2.3, (cw - 0.1) * 2, 0.8, 0.25);
      c.roundRect(-cw + 0.1, m.foreArmLen - 1.0, (cw - 0.1) * 2, 0.6, 0.2);
      c.fill();
    },
  });
}

function drawTsubakiLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const navy = u.shortsBase;
  const violet = '#6F62AB';
  const { isBack, shinLen, isReflection } = args;

  drawLinelessThigh(ctx, args);
  drawLinelessThighCuff(ctx, args, {
    style: 'athletic_fitted',
    length: 11.4,
    baseColor: navy,
    shadeColor: u.shortsShade2,
    trimColor: '#E8EDF7',
  });

  // Lavender curved side panel on track short thigh cuff
  ctx.fillStyle = isBack ? deriveGarmentShade(violet, 2) : violet;
  ctx.beginPath();
  ctx.moveTo(-2.6, 0.2);
  ctx.quadraticCurveTo(-0.5, 4.8, -1.8, 9.6);
  ctx.lineTo(-4.4, 9.4);
  ctx.quadraticCurveTo(-4.8, 4.6, -4.0, 0.2);
  ctx.closePath();
  ctx.fill();

  withLegKneeSpace(ctx, args, () => {
    drawLinelessShin(ctx, args);

    drawLinelessSock(ctx, args, {
      style: 'striped_high',
      baseColor: '#FFFFFF',
      bands: [
        { offsetY: 1.2, height: 1.35, color: violet },
        { offsetY: 3.3, height: 1.35, color: violet },
        { offsetY: 5.4, height: 1.05, color: '#8DC4F0' },
      ],
    });

    if (!isReflection) {
      const sockTopY = shinLen * (1 - 0.82);
      drawIceDiamondMotif(
        ctx,
        0.5,
        sockTopY + 8.1,
        0.8,
        1.35,
        isBack ? deriveGarmentShade('#78B6EE', 2) : '#78B6EE',
        isBack ? undefined : '#EAF5FF'
      );
    }

    // Elongated sleeve_guard knee sleeve w/ diagonal lavender slash + ice-diamond
    drawLinelessKneePad(ctx, args, {
      style: 'sleeve_guard',
      baseColor: '#2F3452',
      shadeColor: '#1E2238',
      highlightColor: '#454C73',
      trimColor: '#E8EDF7',
    });

    if (!isReflection) {
      ctx.save();
      ctx.rotate(-args.ik.kneeBend * 0.45);
      ctx.fillStyle = isBack ? deriveGarmentShade(violet, 2) : violet;
      ctx.beginPath();
      ctx.moveTo(-3.4, -2.5);
      ctx.lineTo(1.8, 2.5);
      ctx.lineTo(0.2, 4.5);
      ctx.lineTo(-3.5, 0.6);
      ctx.closePath();
      ctx.fill();

      drawIceDiamondMotif(
        ctx,
        0.6,
        -3.5,
        0.75,
        1.15,
        isBack ? deriveGarmentShade('#78B6EE', 2) : '#78B6EE',
        isBack ? undefined : '#EAF5FF'
      );
      ctx.restore();
    }

    withLegFootSpace(ctx, args, () => {
      drawLinelessShoe(ctx, args, {
        style: 'speed_runner',
        upperColor: '#FFFFFF',
        wingColor: '#6A5DA8',
        soleColor: '#6A5DA8',
        heelTabColor: '#6A5DA8',
      });
    });
  });
}

// ============================================================================
// 3. FUYUMI — Shirayuki Girls (#19 MB)
//    Ice-silver long straight hair w/ center-split curtain bangs & frost-blue
//    5-pointed star hairpin, sleeveless white zip-up track vest w/ high
//    icy-blue stand collar, center silver zipper & faceted ice-crystal blue
//    side panels, navy mid-calf compression leggings w/ ice-blue & white
//    vertical stripes, heavy padded_pro knee pads w/ diamond, ankle socks,
//    high-ankle royal/ice-blue court sneakers.
// ============================================================================

const FUYUMI_PROFILE: LinelessCharacterProfile = {
  id: 'fuyumi',
  hairBase: '#C8D7EC',
  hairShade: '#8BA0BF',
  hairLight: '#F2F7FF',
  bangsKind: 'split_part',
  sideLockLen: 16,
  backHairKind: 'long_straight',
  backHairLen: 40,
  volume: 1.06,
  accessory: 'star_clip',
  accessoryColor: '#6FB3F2',
  isMale: false,
};

function drawFuyumiBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { profile, coverFace, delayedHair, hairColors } = args;
  const sway = delayedHair.c1;
  const starColor = resolveHairAccessoryColor(args);

  ctx.save();
  ctx.rotate(delayedHair.c0 * 0.2);

  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    starColor
  );

  // Silky long straight waist-length ice-silver cascade + vertical sheen ribbon
  ctx.save();
  ctx.rotate(sway * 0.24);
  drawSpringTail(ctx, {
    anchorX: -4.2,
    anchorY: 4.0,
    baseAngle: 0.06,
    delayedHair,
    swayScale: 0.38,
    curlScale: 4.5,
    length: 44,
    rootWidth: 7.8,
    midWidth: 9.2,
    tipSpread: 4.2,
    style: 'tapered',
    baseColor: hairColors.base,
    shadeColor: hairColors.shade,
    lightColor: hairColors.angelRing,
  });

  drawHairHighlightRibbon(ctx, {
    cx: -5.2,
    cy: 18.0,
    rx: 2.2,
    ry: 10.5,
    startAngle: Math.PI * 0.78,
    endAngle: Math.PI * 1.24,
    thickness: 1.35,
    color: hairColors.angelRing,
    alpha: 0.78,
  });
  ctx.restore();

  if (coverFace) {
    drawLushCrownCap(ctx, hairColors, { volume: profile.volume, isMale: profile.isMale });

    // Frost-blue 5-pointed star hairpin visible at right temple edge from behind
    drawFivePointStar(ctx, 5.8, -5.6, 2.9, 1.3, starColor, '#FFFFFF');
  }

  ctx.restore();
}

function drawFuyumiFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { profile, isBackTurn, hairColors } = args;
  const starColor = resolveHairAccessoryColor(args);

  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.36,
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

  // Slender cheek-framing straight ice-silver side lock
  drawTaperedLock(ctx, {
    x0: -2.0,
    y0: -1.4,
    tipX: -3.0,
    tipY: 13.6,
    baseWidth: 2.3,
    bendX: 0.6,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });

  // Frost-blue & white 5-pointed star hairpin cleanly anchored above temple on upgraded crown
  drawFivePointStar(ctx, -4.8, -6.0, 3.0, 1.35, starColor, '#FFFFFF');
}

function drawFuyumiTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const u = getUniformPalette(args);
  const { torsoLen, twistPx, shL, shR, waistHalf, waistX, hipHalf, isBackTurn } = args;
  const colX = twistPx * 0.24;
  const navy = u.shortsBase;
  const iceBlue = u.jerseyAccent || '#5A8AC4';
  const frostLight = mixHex(iceBlue, '#FFFFFF', 0.42);

  // Navy compression leggings pelvis bridge w/ ice-blue & white vertical side stripe
  drawAthleticShortsBase(ctx, args, {
    baseColor: navy,
    shadeColor: u.shortsShade2,
  });

  ctx.fillStyle = iceBlue;
  ctx.beginPath();
  ctx.moveTo(-hipHalf + 0.9, -2.5);
  ctx.lineTo(-hipHalf + 2.5, -2.5);
  ctx.lineTo(-hipHalf + 2.1, 5.1);
  ctx.lineTo(-hipHalf + 0.6, 5.1);
  ctx.closePath();
  ctx.fill();

  drawLinelessTorsoBase(ctx, args, {
    baseColor: u.jerseyBase,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    drawInsideClip: (c) => {
      // Navy armhole piping around sleeveless shoulders
      c.fillStyle = navy;
      c.beginPath();
      c.moveTo(shL - 1.5, -torsoLen + 0.8);
      c.quadraticCurveTo(shL + 2.4, -torsoLen + 5.6, shL - 0.6, -torsoLen + 11.4);
      c.lineTo(shL - 2.6, -torsoLen + 11.4);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR + 1.5, -torsoLen + 0.8);
      c.quadraticCurveTo(shR - 2.4, -torsoLen + 5.6, shR + 0.6, -torsoLen + 11.4);
      c.lineTo(shR + 2.6, -torsoLen + 11.4);
      c.closePath();
      c.fill();

      // Faceted geometric ice-crystal blue side panels sweeping along ribs & waist
      c.fillStyle = iceBlue;
      c.beginPath();
      c.moveTo(shL - 1.0, -torsoLen + 10.5);
      c.lineTo(-waistHalf + waistX + 3.4, -17.0);
      c.lineTo(-waistHalf + waistX + 1.8, -11.8);
      c.lineTo(-hipHalf + 2.8, 1.8);
      c.lineTo(-hipHalf - 2.0, 1.8);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR + 1.0, -torsoLen + 10.5);
      c.lineTo(waistHalf + waistX - 3.0, -17.0);
      c.lineTo(waistHalf + waistX - 1.4, -11.5);
      c.lineTo(hipHalf - 2.8, 1.8);
      c.lineTo(hipHalf + 2.0, 1.8);
      c.closePath();
      c.fill();

      // Lighter faceted frost highlight shards inside side panels
      c.fillStyle = frostLight;
      c.beginPath();
      c.moveTo(-waistHalf + waistX + 2.4, -15.5);
      c.lineTo(-waistHalf + waistX + 1.5, -11.4);
      c.lineTo(-hipHalf + 1.2, -3.5);
      c.lineTo(-hipHalf + 0.2, -8.5);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(waistHalf + waistX - 2.0, -15.2);
      c.lineTo(waistHalf + waistX - 1.1, -11.2);
      c.lineTo(hipHalf - 1.2, -3.5);
      c.lineTo(hipHalf - 0.2, -8.5);
      c.closePath();
      c.fill();
    },
  });

  // High stand-up icy-blue collar w/ white trim
  ctx.fillStyle = iceBlue;
  ctx.beginPath();
  ctx.moveTo(-4.1 + colX, -torsoLen - 3.2);
  ctx.lineTo(4.1 + colX, -torsoLen - 3.2);
  ctx.lineTo(4.4 + colX, -torsoLen + 0.8);
  ctx.lineTo(-4.4 + colX, -torsoLen + 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#F2F7FC';
  ctx.beginPath();
  ctx.moveTo(-4.1 + colX, -torsoLen - 3.2);
  ctx.lineTo(4.1 + colX, -torsoLen - 3.2);
  ctx.lineTo(4.15 + colX, -torsoLen - 2.4);
  ctx.lineTo(-4.15 + colX, -torsoLen - 2.4);
  ctx.closePath();
  ctx.fill();

  if (!isBackTurn) {
    // Open collar throat + center metallic zipper + small collar & chest ice-diamonds
    ctx.fillStyle = args.skinTones.shade;
    ctx.beginPath();
    ctx.moveTo(-1.3 + colX, -torsoLen - 2.8);
    ctx.lineTo(1.3 + colX, -torsoLen - 2.8);
    ctx.lineTo(0.2 + colX, -torsoLen + 1.1);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#7F8EA6';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(0.2 + colX, -torsoLen + 0.6);
    ctx.quadraticCurveTo(waistX * 0.65, -torsoLen * 0.45, waistX * 0.25, 0.2);
    ctx.stroke();

    ctx.fillStyle = '#4E5C73';
    ctx.beginPath();
    ctx.roundRect(-0.5 + colX, -torsoLen + 1.7, 1.35, 2.0, 0.4);
    ctx.fill();

    drawIceDiamondMotif(ctx, 2.5 + colX, -torsoLen - 1.5, 0.65, 1.0, '#EAF5FF');
    drawIceDiamondMotif(ctx, 4.2 + colX, -torsoLen + 6.6, 0.9, 1.4, iceBlue, '#EAF5FF');
  }

  drawJerseyNumber(ctx, args, {
    fillColor: navy,
    offsetX: 2.0,
    offsetY: 0.5,
  });
}

function drawFuyumiArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  // Sleeveless bare athletic arms
  drawLinelessArmBase(ctx, args);
}

function drawFuyumiLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const navy = u.shortsBase;
  const iceBlue = u.jerseyAccent || '#5A8AC4';
  const { isBack, thighLen, shinLen, isReflection } = args;
  const capriColor = isBack ? u.shortsShade2 : navy;
  const capriShade = deriveGarmentShade(navy, 2);
  const stripeIce = isBack ? deriveGarmentShade(iceBlue, 2) : iceBlue;
  const stripeWhite = isBack ? deriveGarmentShade('#F2F7FC', 2) : '#F2F7FC';

  drawLinelessThigh(ctx, args);
  // Full-thigh navy compression leggings
  drawLinelessThighCuff(ctx, args, {
    style: 'compression_mid',
    length: thighLen - 0.4,
    baseColor: navy,
    shadeColor: capriShade,
    trimColor: undefined,
  });

  // Faceted ice-blue & white vertical side stripes on compression thigh
  ctx.fillStyle = stripeIce;
  ctx.beginPath();
  ctx.moveTo(-1.3, -0.4);
  ctx.lineTo(1.1, -0.4);
  ctx.lineTo(0.8, thighLen - 0.4);
  ctx.lineTo(-1.2, thighLen - 0.4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = stripeWhite;
  ctx.beginPath();
  ctx.moveTo(-0.3, 4.0);
  ctx.lineTo(0.7, 4.0);
  ctx.lineTo(0.45, thighLen - 3.5);
  ctx.lineTo(-0.3, thighLen - 3.5);
  ctx.closePath();
  ctx.fill();

  withLegKneeSpace(ctx, args, () => {
    drawLinelessShin(ctx, args);

    // 3/4 capri continuation down to mid-calf (~0.58 of shin)
    const capriEnd = shinLen * 0.58;
    ctx.fillStyle = capriColor;
    ctx.beginPath();
    ctx.moveTo(-3.8, -1.2);
    ctx.bezierCurveTo(-5.8, capriEnd * 0.38, -5.2, capriEnd * 0.78, -3.2, capriEnd);
    ctx.lineTo(3.3, capriEnd);
    ctx.bezierCurveTo(4.35, capriEnd * 0.65, 4.35, capriEnd * 0.35, 3.7, -1.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = capriShade;
    ctx.beginPath();
    ctx.moveTo(-3.8, -1.2);
    ctx.bezierCurveTo(-5.8, capriEnd * 0.38, -5.2, capriEnd * 0.78, -3.2, capriEnd);
    ctx.lineTo(-1.0, capriEnd);
    ctx.lineTo(-1.0, -1.2);
    ctx.closePath();
    ctx.fill();

    // Ice-blue & white vertical side stripe continuing on capri calf
    ctx.fillStyle = stripeIce;
    ctx.beginPath();
    ctx.moveTo(-0.8, -0.6);
    ctx.lineTo(1.0, -0.6);
    ctx.lineTo(0.7, capriEnd);
    ctx.lineTo(-0.8, capriEnd);
    ctx.closePath();
    ctx.fill();

    // Low white ankle socks w/ sky-blue stripe
    drawLinelessSock(ctx, args, {
      style: 'ankle',
      baseColor: '#FFFFFF',
      bands: [{ offsetY: 0.9, height: 1.3, color: '#6BA7E8' }],
    });

    // Heavy padded_pro knee pad w/ ice-diamond motif
    drawLinelessKneePad(ctx, args, {
      style: 'padded_pro',
      baseColor: '#313752',
      shadeColor: '#1E2338',
      highlightColor: '#4A5278',
    });

    if (!isReflection) {
      ctx.save();
      ctx.rotate(-args.ik.kneeBend * 0.45);
      drawIceDiamondMotif(
        ctx,
        0.7,
        -3.2,
        0.8,
        1.25,
        isBack ? deriveGarmentShade('#74B8F0', 2) : '#74B8F0',
        isBack ? undefined : '#EAF5FF'
      );
      ctx.restore();
    }

    withLegFootSpace(ctx, args, () => {
      drawLinelessShoe(ctx, args, {
        style: 'high_ankle',
        upperColor: '#FFFFFF',
        wingColor: '#4E7CC4',
        soleColor: '#4E7CC4',
        heelTabColor: '#4E7CC4',
      });
    });
  });
}

export const SHIRAYUKI_LINELESS_SPECS: Record<
  'shiori' | 'tsubaki' | 'fuyumi',
  LinelessCharacterRenderSpec
> = {
  shiori: {
    id: 'shiori',
    profile: SHIORI_PROFILE,
    drawBackHair: drawShioriBackHair,
    drawFrontHairAndExtras: drawShioriFrontHair,
    drawTorsoOutfit: drawShioriTorso,
    drawArmAndSleeve: drawShioriArm,
    drawLegAndFootwear: drawShioriLeg,
  },
  tsubaki: {
    id: 'tsubaki',
    profile: TSUBAKI_PROFILE,
    drawBackHair: drawTsubakiBackHair,
    drawFrontHairAndExtras: drawTsubakiFrontHair,
    drawTorsoOutfit: drawTsubakiTorso,
    drawArmAndSleeve: drawTsubakiArm,
    drawLegAndFootwear: drawTsubakiLeg,
  },
  fuyumi: {
    id: 'fuyumi',
    profile: FUYUMI_PROFILE,
    drawBackHair: drawFuyumiBackHair,
    drawFrontHairAndExtras: drawFuyumiFrontHair,
    drawTorsoOutfit: drawFuyumiTorso,
    drawArmAndSleeve: drawFuyumiArm,
    drawLegAndFootwear: drawFuyumiLeg,
  },
};

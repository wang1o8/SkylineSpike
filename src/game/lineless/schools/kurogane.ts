import { APPEARANCE_BY_ID } from '../../../data/characters';
import type { LinelessCharacterProfile } from '../../linelessProfiles';
import {
  deriveGarmentShade,
  drawAthleticShortsBase,
  drawHairHighlightRibbon,
  drawJerseyNumber,
  drawLayeredAnimeBangs,
  drawLinelessArmBase,
  drawLinelessKneePad,
  drawLinelessLegBase,
  drawLinelessProfileCraniumAndFace,
  drawLinelessShin,
  drawLinelessShoe,
  drawLinelessSock,
  drawLinelessThigh,
  drawLinelessThighCuff,
  drawLinelessTorsoBase,
  drawLushBackHairSilhouette,
  drawPleatedSkortBase,
  drawSpringTail,
  drawTaperedLock,
  lerpNumber,
  withLegFootSpace,
  withLegKneeSpace,
} from '../helpers';
import type {
  LinelessArmArgs,
  LinelessBackHairArgs,
  LinelessCharacterRenderSpec,
  LinelessFrontHairArgs,
  LinelessLegArgs,
  LinelessTorsoArgs,
} from '../types';

export type KuroganeCharacterId = 'sora' | 'yuki' | 'kaya';

const KUROGANE_GOLD = '#DFC26D';
const KUROGANE_CREAM = '#F5F3EE';

function resolveSigColor(
  liveAccessory: string | undefined,
  defaultAccessoryHex: string,
  pngHex: string,
  livePaletteAccent?: string,
  defaultPaletteAccentHex?: string
): string {
  if (
    livePaletteAccent &&
    defaultPaletteAccentHex &&
    livePaletteAccent.toUpperCase() !== defaultPaletteAccentHex.toUpperCase()
  ) {
    return livePaletteAccent;
  }
  if (!liveAccessory) return pngHex;
  return liveAccessory.toUpperCase() === defaultAccessoryHex.toUpperCase() ? pngHex : liveAccessory;
}

function drawRearCraniumDome(
  ctx: CanvasRenderingContext2D,
  hairBase: string,
  hairShade: string,
  napeY: number = 9.5,
  widthExpand: number = 0
): void {
  ctx.fillStyle = hairBase;
  ctx.beginPath();
  ctx.ellipse(-0.5, -2.5, 9.8 + widthExpand, 9.8, 0, Math.PI * 0.92, Math.PI * 2.08);
  ctx.quadraticCurveTo(9.4 + widthExpand, 4.5, 7.6 + widthExpand * 0.6, napeY);
  ctx.quadraticCurveTo(0, napeY + 1.8, -8.0 - widthExpand * 0.6, napeY);
  ctx.quadraticCurveTo(-10.0 - widthExpand, 4.5, -10.3 - widthExpand, -2.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = hairShade;
  ctx.beginPath();
  ctx.moveTo(-9.6 - widthExpand, -1.5);
  ctx.quadraticCurveTo(-9.8 - widthExpand, 5.2, -7.8 - widthExpand * 0.6, napeY);
  ctx.quadraticCurveTo(-1.0, napeY + 1.6, 4.5, napeY - 0.5);
  ctx.quadraticCurveTo(-3.5, 6.0, -5.8 - widthExpand * 0.4, -2.2);
  ctx.closePath();
  ctx.fill();
}

function drawRibbonBow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string,
  scale: number = 1
): void {
  const shade = deriveGarmentShade(color, 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Hanging ribbon tails
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-0.5, 0.5);
  ctx.lineTo(-4.2, 6.8);
  ctx.lineTo(-1.8, 6.0);
  ctx.lineTo(0, 1.4);
  ctx.lineTo(2.4, 6.6);
  ctx.lineTo(4.4, 5.8);
  ctx.lineTo(0.8, 0.5);
  ctx.closePath();
  ctx.fill();

  // Left & right bow loops
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-4.8, -4.0, -6.4, 2.2, -0.4, 1.2);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(4.8, -4.0, 6.4, 2.2, 0.4, 1.2);
  ctx.closePath();
  ctx.fill();

  // Inner loop folds
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.ellipse(-2.5, -0.2, 1.5, 0.6, -0.25, 0, Math.PI * 2);
  ctx.ellipse(2.5, -0.2, 1.5, 0.6, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Center knot
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0.2, 1.35, 1.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// 1. SORA — Kurogane WS #1 (Crimson voluminous twintails, gold bows, sleeveless asym slash + pleated skort)
// ============================================================================

const SORA_PROFILE: LinelessCharacterProfile = {
  id: 'sora',
  hairBase: '#993044',
  hairShade: '#5E1826',
  hairLight: '#D9687C',
  bangsKind: 'swept_side',
  sideLockLen: 14,
  backHairKind: 'twintails',
  backHairLen: 38,
  volume: 1.3,
  accessory: 'hair_bow',
  accessoryColor: '#E6CC78',
  isMale: false,
};

function drawSoraBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { hairColors, delayedHair, coverFace, data, profile, app } = args;
  const bowColor = resolveSigColor(
    data.accessoryColor,
    '#F4D35E',
    profile.accessoryColor,
    app.palette.accent,
    APPEARANCE_BY_ID.sora?.palette.accent
  );

  ctx.save();
  if (coverFace) {
    drawRearCraniumDome(ctx, hairColors.base, hairColors.shade, 9.2, 0.4);
  }

  // Lush organic twintails base silhouette
  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    bowColor
  );

  // Far-side voluminous wavy crimson twintail
  drawSpringTail(ctx, {
    anchorX: 5.4,
    anchorY: -8.4,
    baseAngle: -0.34,
    delayedHair,
    swayScale: 0.56,
    curlScale: 6.4,
    length: 36,
    rootWidth: 7.4,
    midWidth: 11.4,
    tipSpread: 4.2,
    style: 'wave',
    baseColor: hairColors.shade,
    shadeColor: hairColors.deepShade,
    lightColor: hairColors.base,
  });

  // Near-side voluminous wavy crimson twintail + inner curl strand
  drawSpringTail(ctx, {
    anchorX: -6.2,
    anchorY: -8.4,
    baseAngle: 0.44,
    delayedHair,
    swayScale: 0.72,
    curlScale: 7.8,
    length: 38,
    rootWidth: 8.4,
    midWidth: 12.6,
    tipSpread: 4.6,
    style: 'wave',
    baseColor: hairColors.base,
    shadeColor: hairColors.shade,
    lightColor: hairColors.light,
  });

  drawSpringTail(ctx, {
    anchorX: -7.2,
    anchorY: -7.0,
    baseAngle: 0.65,
    delayedHair,
    swayScale: 0.85,
    curlScale: 8.5,
    length: 30,
    rootWidth: 5.0,
    midWidth: 7.8,
    tipSpread: 3.0,
    style: 'twin_fork',
    baseColor: hairColors.shade,
    shadeColor: hairColors.deepShade,
  });

  // Far-side champagne-gold ribbon bow (always visible behind/beside crown)
  drawRibbonBow(ctx, 5.2, -8.8, 0.3, bowColor, 0.92);

  if (coverFace) {
    drawRibbonBow(ctx, -6.0, -8.8, -0.36, bowColor, 1.0);
    drawHairHighlightRibbon(ctx, {
      cx: -0.5,
      cy: -2.4,
      rx: 7.4,
      ry: 5.0,
      startAngle: Math.PI * 1.15,
      endAngle: Math.PI * 1.85,
      thickness: 1.5,
      color: hairColors.angelRing,
      segments: 2,
    });
  }
  ctx.restore();
}

function drawSoraFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors, data, profile, app } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: true,
    bangsShadowAlpha: 0.42,
    cheekTintColor: '#F48A92',
    cheekTintAlpha: 0.18,
  });

  if (isBackTurn) {
    return;
  }

  const bowColor = resolveSigColor(
    data.accessoryColor,
    '#F4D35E',
    profile.accessoryColor,
    app.palette.accent,
    APPEARANCE_BY_ID.sora?.palette.accent
  );

  // Multi-layered voluminous crimson crown + swept-side feathered bangs + cheek locks
  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Top ahoge / swept crest strand
  drawTaperedLock(ctx, {
    x0: -1.8,
    y0: -11.4,
    tipX: 4.5,
    tipY: -14.6,
    baseWidth: 2.2,
    bendX: -0.6,
    bendY: -1.8,
    fill: hairColors.base,
  });

  // Near-side champagne-gold ribbon bow anchored cleanly on upgraded crown
  drawRibbonBow(ctx, -6.2, -8.6, -0.36, bowColor, 1.0);
}

function drawSoraTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const {
    torsoLen,
    twistPx,
    shL,
    shR,
    hipHalf,
    jerseyAccent,
    shortsBase,
    skinTones,
    isBackTurn,
  } = args;
  const crimson = jerseyAccent || '#8E2438';
  const crimsonDark = shortsBase || '#781D31';

  drawLinelessTorsoBase(ctx, args, {
    drawInsideClip: (c) => {
      // Upper chest asymmetrical crimson shoulder/chest band
      c.fillStyle = crimson;
      c.beginPath();
      c.moveTo(shL - 1.5, -torsoLen - 1.0);
      c.lineTo(shL + 8.0, -torsoLen - 1.0);
      c.quadraticCurveTo(0, -torsoLen + 9.0, shL - 1.5, -torsoLen + 12.2);
      c.closePath();
      c.fill();

      // Bold lower diagonal crimson slash sweeping from bottom-left waist toward right ribcage
      c.fillStyle = crimson;
      c.beginPath();
      c.moveTo(-hipHalf - 2.0, -4.5);
      c.lineTo(shR + 2.5, -torsoLen + 14.5);
      c.lineTo(shR + 2.5, -torsoLen + 20.0);
      c.lineTo(-hipHalf + 5.8, 2.5);
      c.lineTo(-hipHalf - 2.0, 2.5);
      c.closePath();
      c.fill();

      // Champagne-gold & cream piping along diagonal slash & armhole
      c.strokeStyle = KUROGANE_GOLD;
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(-hipHalf - 2.0, -4.5);
      c.lineTo(shR + 2.5, -torsoLen + 14.5);
      c.moveTo(shL + 8.0, -torsoLen - 1.0);
      c.quadraticCurveTo(0, -torsoLen + 9.0, shL - 1.5, -torsoLen + 12.2);
      c.stroke();

      c.strokeStyle = KUROGANE_CREAM;
      c.lineWidth = 0.65;
      c.beginPath();
      c.moveTo(-hipHalf + 5.8, 2.5);
      c.lineTo(shR + 2.5, -torsoLen + 20.0);
      c.stroke();

      // Sleeveless armhole crimson trim
      c.strokeStyle = crimson;
      c.lineWidth = 1.65;
      c.beginPath();
      c.moveTo(shL + 0.5, -torsoLen + 1.0);
      c.quadraticCurveTo(shL + 1.8, -torsoLen + 6.5, shL - 0.5, -torsoLen + 11.2);
      c.moveTo(shR - 0.5, -torsoLen + 1.0);
      c.quadraticCurveTo(shR - 1.8, -torsoLen + 6.5, shR + 0.5, -torsoLen + 11.2);
      c.stroke();

      // Collar neckline
      if (!isBackTurn) {
        const cx = twistPx * 0.22;
        c.fillStyle = crimson;
        c.beginPath();
        c.ellipse(cx, -torsoLen - 0.3, 5.2, 3.6, 0, 0, Math.PI);
        c.fill();

        c.fillStyle = skinTones.base;
        c.beginPath();
        c.ellipse(cx, -torsoLen - 0.7, 3.8, 2.6, 0, 0, Math.PI);
        c.fill();
      } else {
        c.fillStyle = crimson;
        c.beginPath();
        c.ellipse(twistPx * 0.15, -torsoLen - 0.3, 4.6, 2.1, 0, 0, Math.PI);
        c.fill();
      }
    },
  });

  // Crisp cream-white number "1"
  drawJerseyNumber(ctx, args, {
    fillColor: KUROGANE_CREAM,
    offsetX: 1.6,
    offsetY: 0.4,
  });

  // Deep crimson pleated skort with twin cream-white hem stripes
  drawPleatedSkortBase(ctx, args, {
    baseColor: crimsonDark,
    shadeColor: deriveGarmentShade(crimsonDark, 1),
    deepShadeColor: deriveGarmentShade(crimsonDark, 2),
    hemTrimColor: KUROGANE_CREAM,
    waistbandColor: deriveGarmentShade(crimsonDark, 2),
    pleatCount: 6,
    length: 10.6,
  });

  // Secondary thin cream-white stripe above hem band
  const swayPx = Math.max(-5.4, Math.min(5.4, args.skirtSway * 9.5));
  const botW = hipHalf + 2.85;
  ctx.strokeStyle = KUROGANE_CREAM;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(-botW + swayPx * 0.4 + 0.6, 8.2);
  ctx.lineTo(botW + swayPx * 0.7 - 0.6, 8.2);
  ctx.stroke();
}

function drawSoraArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  // Sleeveless bare athletic arm
  drawLinelessArmBase(ctx, args);
}

function drawSoraLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const { jerseyBase, jerseyAccent } = args;
  const navy = jerseyBase || '#232C4A';
  const crimson = jerseyAccent || '#8E2438';

  drawLinelessLegBase(ctx, args, {
    thighCuff: null, // pleated skort covers upper hip
    kneePad: {
      style: 'compact',
      baseColor: '#272D42',
    },
    sock: {
      style: 'striped_high',
      baseColor: '#272D42',
      bands: [
        { offsetY: 0.4, height: 2.0, color: crimson },
        { offsetY: 2.9, height: 1.3, color: KUROGANE_CREAM },
        { offsetY: 4.8, height: 1.0, color: crimson },
      ],
    },
    shoe: {
      style: 'speed_runner',
      upperColor: navy,
      wingColor: KUROGANE_GOLD,
      soleColor: crimson,
      toeCapColor: KUROGANE_CREAM,
      heelTabColor: crimson,
    },
  });
}

// ============================================================================
// 2. YUKI — Kurogane S #6 (Steel-blue side braid, gold star clip, zip track jacket + track shorts)
// ============================================================================

const YUKI_PROFILE: LinelessCharacterProfile = {
  id: 'yuki',
  hairBase: '#627594',
  hairShade: '#3B4961',
  hairLight: '#A2B6D6',
  bangsKind: 'curtain',
  sideLockLen: 14,
  backHairKind: 'side_braid',
  backHairLen: 32,
  volume: 1.05,
  accessory: 'star_clip',
  accessoryColor: '#F2D27A',
  isMale: false,
};

function drawStarClip(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  const shade = deriveGarmentShade(color, 1);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);

  ctx.fillStyle = shade;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r * 1.12 : r * 0.46;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(a) * rad + 0.25;
    const py = Math.sin(a) * rad + 0.35;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawYukiForwardSideBraid(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessFrontHairArgs, 'hairColors' | 'rim'>,
  tieColor: string
): void {
  const { hairColors, rim } = args;
  const links = 7;
  const startX = -5.8;
  const startY = 3.6;
  const endX = -2.8;
  const endY = 25.8;
  const stepY = (endY - startY) / links;

  ctx.save();
  for (let i = 0; i < links; i++) {
    const t = i / links;
    const cx = lerpNumber(startX, endX, Math.pow(t, 0.85)) - Math.sin(t * Math.PI) * 0.6;
    const cy = startY + i * stepY + stepY * 0.45;
    const w = lerpNumber(3.15, 1.85, t);
    const h = stepY * 0.72;

    ctx.fillStyle = i % 2 === 0 ? hairColors.base : hairColors.shade;
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.28, cy, w * 0.85, h, -0.34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = i % 2 === 0 ? hairColors.shade : hairColors.base;
    ctx.beginPath();
    ctx.ellipse(cx + w * 0.28, cy + stepY * 0.2, w * 0.82, h, 0.34, 0, Math.PI * 2);
    ctx.fill();

    if (i % 2 === 1) {
      ctx.fillStyle = hairColors.light;
      ctx.beginPath();
      ctx.ellipse(cx + w * 0.12, cy - h * 0.22, w * 0.35, h * 0.36, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tapered wispy tassel tip below tie
  ctx.fillStyle = hairColors.base;
  ctx.beginPath();
  ctx.moveTo(endX - 1.5, endY - 0.8);
  ctx.quadraticCurveTo(endX - 2.4, endY + 3.2, endX - 0.6, endY + 6.4);
  ctx.lineTo(endX + 0.5, endY + 4.2);
  ctx.lineTo(endX + 1.6, endY + 5.8);
  ctx.quadraticCurveTo(endX + 2.2, endY + 2.5, endX + 1.4, endY - 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = hairColors.shade;
  ctx.beginPath();
  ctx.moveTo(endX - 1.3, endY);
  ctx.quadraticCurveTo(endX - 2.0, endY + 3.0, endX - 0.6, endY + 6.4);
  ctx.lineTo(endX + 0.2, endY + 2.2);
  ctx.closePath();
  ctx.fill();

  // Champagne-gold braid tie band
  ctx.fillStyle = deriveGarmentShade(tieColor, 1);
  ctx.beginPath();
  ctx.ellipse(endX, endY - 0.3, 1.9, 1.2, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = tieColor;
  ctx.beginPath();
  ctx.ellipse(endX + 0.15, endY - 0.55, 1.75, 0.95, 0.12, 0, Math.PI * 2);
  ctx.fill();

  if (rim) {
    ctx.save();
    ctx.globalAlpha *= 0.48;
    ctx.strokeStyle = rim.color;
    ctx.lineWidth = 0.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX + 1.4, startY + 1.2);
    ctx.quadraticCurveTo(endX + 1.8, (startY + endY) * 0.5, endX + 1.3, endY - 1.0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawYukiBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { hairColors, delayedHair, coverFace, profile } = args;

  ctx.save();
  if (coverFace) {
    drawRearCraniumDome(ctx, hairColors.base, hairColors.shade, 9.6, 0.3);
  }

  // Lush gathered nape volume in side profile, or full side-braid rear silhouette on back-turn
  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    coverFace ? profile.backHairKind : 'bob',
    coverFace ? profile.backHairLen : 12,
    profile.volume,
    delayedHair,
    KUROGANE_GOLD
  );

  if (coverFace) {
    // Back-Turn view: full braided side plait visible down the back of the head
    drawSpringTail(ctx, {
      anchorX: -3.0,
      anchorY: 5.4,
      baseAngle: 0.12,
      delayedHair,
      swayScale: 0.55,
      curlScale: 5.2,
      length: 30,
      rootWidth: 6.4,
      midWidth: 5.2,
      style: 'braid',
      baseColor: hairColors.base,
      shadeColor: hairColors.shade,
      tieColor: KUROGANE_GOLD,
      tieRadius: 2.3,
    });

    drawHairHighlightRibbon(ctx, {
      cx: -0.5,
      cy: -2.2,
      rx: 7.2,
      ry: 4.8,
      startAngle: Math.PI * 1.15,
      endAngle: Math.PI * 1.85,
      thickness: 1.45,
      color: hairColors.angelRing,
      segments: 2,
    });
  }
  ctx.restore();
}

function drawYukiFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors, data, profile, app } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: true,
    bangsShadowAlpha: 0.38,
    cheekTintColor: '#F29A9E',
    cheekTintAlpha: 0.18,
  });

  if (isBackTurn) {
    return;
  }

  // Drape signature thick braided side plait forward over the shoulder/collarbone in front of torso
  drawYukiForwardSideBraid(ctx, args, KUROGANE_GOLD);

  // Multi-layered steel-blue crown + soft curtain bangs + cheek-framing locks
  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Signature 5-pointed gold star hair clip on temple
  const starColor = resolveSigColor(
    data.accessoryColor,
    '#FFE082',
    profile.accessoryColor,
    app.palette.accent,
    APPEARANCE_BY_ID.yuki?.palette.accent
  );
  drawStarClip(ctx, -4.6, -5.8, 2.35, starColor);
}

function drawYukiTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const {
    torsoLen,
    twistPx,
    hipHalf,
    waistHalf,
    waistX,
    jerseyBase,
    jerseyAccent,
    shortsBase,
    isBackTurn,
  } = args;
  const navy = jerseyBase || '#222E50';
  const navyDark = deriveGarmentShade(navy, 2);
  const crimson = jerseyAccent || '#882438';
  const shortsCrimson = shortsBase || '#781D31';

  drawLinelessTorsoBase(ctx, args, {
    drawInsideClip: (c) => {
      // Crimson contoured side-waist panels with crisp cream-white piping
      c.fillStyle = crimson;
      c.beginPath();
      c.moveTo(-waistHalf + waistX - 2.5, -20.5);
      c.quadraticCurveTo(-waistHalf + waistX + 3.2, -12.0, -hipHalf + 3.6, 1.5);
      c.lineTo(-hipHalf - 2.0, 1.5);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(waistHalf + waistX + 2.5, -20.5);
      c.quadraticCurveTo(waistHalf + waistX - 3.0, -12.0, hipHalf - 3.6, 1.5);
      c.lineTo(hipHalf + 2.0, 1.5);
      c.closePath();
      c.fill();

      c.strokeStyle = KUROGANE_CREAM;
      c.lineWidth = 0.75;
      c.beginPath();
      c.moveTo(-waistHalf + waistX - 1.5, -20.0);
      c.quadraticCurveTo(-waistHalf + waistX + 3.2, -12.0, -hipHalf + 3.6, 1.5);
      c.moveTo(waistHalf + waistX + 1.5, -20.0);
      c.quadraticCurveTo(waistHalf + waistX - 3.0, -12.0, hipHalf - 3.6, 1.5);
      c.stroke();

      // Ribbed bottom waistband on track jacket
      c.fillStyle = navyDark;
      c.beginPath();
      c.roundRect(-hipHalf - 1.5, -2.5, (hipHalf + 1.5) * 2, 2.5, 0.4);
      c.fill();

      // Center vertical gold zipper line (front only!)
      if (!isBackTurn) {
        const zx = twistPx * 0.28;
        c.strokeStyle = KUROGANE_GOLD;
        c.lineWidth = 0.95;
        c.beginPath();
        c.moveTo(zx, -torsoLen + 0.5);
        c.lineTo(zx * 0.5, 0);
        c.stroke();
      }
    },
  });

  // High ribbed stand-collar + gold zipper pull (drawn over neck base!)
  const collarX = twistPx * 0.18;
  ctx.fillStyle = navy;
  ctx.beginPath();
  ctx.roundRect(collarX - 3.6, -torsoLen - 4.2, 7.2, 4.6, 0.9);
  ctx.fill();

  ctx.fillStyle = navyDark;
  ctx.beginPath();
  ctx.roundRect(collarX - 3.6, -torsoLen - 4.2, 2.3, 4.6, 0.7);
  ctx.fill();

  if (!isBackTurn) {
    // Gold zipper pull tab at throat
    ctx.fillStyle = KUROGANE_GOLD;
    ctx.beginPath();
    ctx.roundRect(collarX + 0.1, -torsoLen - 3.6, 1.25, 2.4, 0.35);
    ctx.fill();
  }

  // Cream-white number "6"
  drawJerseyNumber(ctx, args, {
    fillColor: KUROGANE_CREAM,
    offsetX: 2.2,
    offsetY: 0.4,
  });

  // Crimson track shorts hip bridge with cream-white piping
  drawAthleticShortsBase(ctx, args, {
    baseColor: shortsCrimson,
    trimColor: KUROGANE_CREAM,
  });
}

function drawYukiArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const { jerseyBase, isBack } = args;
  const navy = jerseyBase || '#222E50';
  const sleeveFill = isBack ? deriveGarmentShade(navy, 2) : navy;
  const sleeveShade = deriveGarmentShade(navy, 2);
  const stripeWhite = isBack ? '#CBD0DC' : KUROGANE_CREAM;
  const goldTrim = isBack ? deriveGarmentShade(KUROGANE_GOLD, 1) : KUROGANE_GOLD;

  drawLinelessArmBase(ctx, args, {
    forearmSleeveColor: sleeveFill,
    forearmSleeveShadeColor: sleeveShade,
    drawUpperSleeve: (c, m) => {
      c.fillStyle = sleeveFill;
      c.beginPath();
      c.arc(0, 0, m.shHalf + 0.45, Math.PI, 0, false);
      c.lineTo(m.elbHalf + 0.5, m.upperArmLen + 0.4);
      c.lineTo(-m.elbHalf - 0.5, m.upperArmLen + 0.4);
      c.closePath();
      c.fill();

      c.fillStyle = sleeveShade;
      c.beginPath();
      c.moveTo(-m.shHalf - 0.45, 0);
      c.lineTo(-0.5, -1.5);
      c.lineTo(-0.6, m.upperArmLen + 0.4);
      c.lineTo(-m.elbHalf - 0.5, m.upperArmLen + 0.4);
      c.closePath();
      c.fill();

      // Twin cream-white outer track stripes
      c.fillStyle = stripeWhite;
      c.beginPath();
      c.roundRect(m.shHalf - 2.0, -0.5, 0.85, m.upperArmLen + 0.8, 0.25);
      c.roundRect(m.shHalf - 0.85, -0.3, 0.75, m.upperArmLen + 0.6, 0.25);
      c.fill();
    },
    drawForearmOverlay: (c, m) => {
      // Continuing twin cream-white stripes down forearm
      c.fillStyle = stripeWhite;
      c.beginPath();
      c.moveTo(m.foreTopHalf - 1.5, 0);
      c.lineTo(m.foreTopHalf - 0.55, 0);
      c.lineTo(m.wristHalf - 0.25, m.foreArmLen - 2.8);
      c.lineTo(m.wristHalf - 1.15, m.foreArmLen - 2.8);
      c.closePath();
      c.fill();

      // Ribbed navy + gold-piped wrist cuff
      c.fillStyle = sleeveShade;
      c.beginPath();
      c.roundRect(-m.wristHalf - 0.3, m.foreArmLen - 2.9, (m.wristHalf + 0.3) * 2, 2.7, 0.6);
      c.fill();

      c.fillStyle = goldTrim;
      c.beginPath();
      c.roundRect(-m.wristHalf - 0.2, m.foreArmLen - 3.0, (m.wristHalf + 0.2) * 2, 0.65, 0.2);
      c.fill();
    },
  });
}

function drawYukiLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const { jerseyBase, jerseyAccent, shortsBase, isBack } = args;
  const navy = jerseyBase || '#222E50';
  const crimson = shortsBase || '#781D31';
  const ringCrimson = jerseyAccent || '#882438';

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'athletic_fitted',
      baseColor: crimson,
      trimColor: KUROGANE_CREAM,
      length: 10.2,
    },
    drawThighOverlay: (c) => {
      // Dark navy notched side panel with cream-white piping on outer track shorts
      c.fillStyle = isBack ? deriveGarmentShade(navy, 2) : navy;
      c.beginPath();
      c.moveTo(-2.0, -0.4);
      c.lineTo(0.8, -0.4);
      c.lineTo(1.2, 8.6);
      c.lineTo(-1.8, 9.2);
      c.closePath();
      c.fill();

      c.strokeStyle = isBack ? '#CBD0DC' : KUROGANE_CREAM;
      c.lineWidth = 0.7;
      c.beginPath();
      c.moveTo(-2.0, -0.2);
      c.lineTo(-1.8, 9.2);
      c.stroke();
    },
    kneePad: {
      style: 'sleeve_guard',
      baseColor: '#293048',
      trimColor: KUROGANE_GOLD,
    },
    sock: {
      style: 'crew',
      baseColor: '#F4F2EE',
      bands: [
        { offsetY: 1.0, height: 1.1, color: ringCrimson },
        { offsetY: 2.8, height: 0.9, color: ringCrimson },
      ],
    },
    shoe: {
      style: 'low_court',
      upperColor: navy,
      wingColor: KUROGANE_GOLD,
      soleColor: KUROGANE_CREAM,
      toeCapColor: KUROGANE_CREAM,
      heelTabColor: ringCrimson,
    },
  });
}

// ============================================================================
// 3. KAYA — Kurogane MB #9 (Midnight high bun, crimson sun visor, sleeveless tank + 3/4 crimson tights)
// ============================================================================

const KAYA_PROFILE: LinelessCharacterProfile = {
  id: 'kaya',
  hairBase: '#2A314F',
  hairShade: '#181D33',
  hairLight: '#5A6794',
  bangsKind: 'spiky_sport',
  sideLockLen: 16,
  backHairKind: 'high_bun',
  backHairLen: 16,
  volume: 1.12,
  accessory: 'visor_band',
  accessoryColor: '#8F263B',
  isMale: false,
};

function drawKayaBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { hairColors, delayedHair, coverFace, data, profile, app } = args;
  const sway = delayedHair.c1 * 1.4;
  const bunX = -7.8 + sway * 0.4;
  const bunY = -9.2;
  const visorColor = resolveSigColor(
    data.accessoryColor,
    '#D6455F',
    profile.accessoryColor,
    app.palette.accent,
    APPEARANCE_BY_ID.kaya?.palette.accent
  );

  ctx.save();
  if (coverFace) {
    drawRearCraniumDome(ctx, hairColors.base, hairColors.shade, 9.2, 0.2);
  }

  // Lush organic high-bun rear silhouette
  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    visorColor
  );

  // Bun coil highlight arc
  drawHairHighlightRibbon(ctx, {
    cx: bunX + 0.4,
    cy: bunY - 0.4,
    rx: 3.4,
    ry: 2.6,
    startAngle: Math.PI * 1.1,
    endAngle: Math.PI * 1.9,
    thickness: 1.25,
    color: hairColors.light,
  });

  // Loose spiky wisps escaping from bun & nape
  drawTaperedLock(ctx, {
    x0: bunX - 2.2,
    y0: bunY + 1.8,
    tipX: bunX - 7.2 + delayedHair.c2 * 2.2,
    tipY: bunY + 9.0,
    baseWidth: 2.6,
    bendX: -2.0,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -7.4,
    y0: 2.5,
    tipX: -10.8 + delayedHair.c2 * 1.8,
    tipY: 11.4,
    baseWidth: 2.8,
    bendX: -1.4,
    fill: hairColors.shade,
  });

  if (coverFace) {
    // Crimson visor strap wrapping cleanly around rear head beneath the bun
    ctx.fillStyle = visorColor;
    ctx.beginPath();
    ctx.moveTo(-9.8, -5.2);
    ctx.quadraticCurveTo(-0.4, -8.8, 9.2, -5.2);
    ctx.lineTo(9.6, -2.6);
    ctx.quadraticCurveTo(-0.4, -6.2, -10.1, -2.6);
    ctx.closePath();
    ctx.fill();

    // Gold vertical visor stripes
    ctx.fillStyle = KUROGANE_GOLD;
    ctx.beginPath();
    ctx.roundRect(-5.6, -6.6, 1.0, 2.4, 0.2);
    ctx.roundRect(-3.8, -7.0, 0.85, 2.4, 0.2);
    ctx.fill();
  }
  ctx.restore();
}

function drawKayaFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors, data, profile, app } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: true,
    bangsShadowAlpha: 0.44,
  });

  if (isBackTurn) {
    return;
  }

  const visorColor = resolveSigColor(
    data.accessoryColor,
    '#D6455F',
    profile.accessoryColor,
    app.palette.accent,
    APPEARANCE_BY_ID.kaya?.palette.accent
  );
  const visorShade = deriveGarmentShade(visorColor, 2);

  // Multi-layered midnight crown + spiky sport bangs + jaw-framing side locks
  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Crimson-burgundy athletic sun visor band + protruding curved brim anchored on upgraded crown
  ctx.fillStyle = visorColor;
  ctx.beginPath();
  ctx.moveTo(-9.2, -5.2);
  ctx.quadraticCurveTo(-0.6, -10.0, 7.2, -6.2);
  ctx.lineTo(6.8, -3.7);
  ctx.quadraticCurveTo(-0.8, -7.5, -9.5, -2.7);
  ctx.closePath();
  ctx.fill();

  // Double champagne-gold vertical stripes on left side of visor band
  ctx.fillStyle = KUROGANE_GOLD;
  ctx.beginPath();
  ctx.roundRect(-5.8, -6.6, 0.95, 2.4, 0.2);
  ctx.roundRect(-4.0, -7.1, 0.85, 2.4, 0.2);
  ctx.fill();

  // Protruding curved visor brim
  ctx.fillStyle = visorColor;
  ctx.beginPath();
  ctx.moveTo(-1.0, -6.4);
  ctx.quadraticCurveTo(8.0, -7.2, 13.6, -3.4);
  ctx.quadraticCurveTo(8.8, -3.7, 5.0, -4.0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = visorShade;
  ctx.beginPath();
  ctx.moveTo(2.4, -4.8);
  ctx.quadraticCurveTo(8.4, -4.7, 13.6, -3.4);
  ctx.quadraticCurveTo(8.4, -3.1, 4.8, -3.9);
  ctx.closePath();
  ctx.fill();

  // Crisp spiky midnight bangs peeking cleanly under the visor band
  drawTaperedLock(ctx, {
    x0: 1.8,
    y0: -5.4,
    tipX: 7.2,
    tipY: -0.6,
    baseWidth: 2.8,
    bendX: 1.0,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -0.6,
    y0: -5.5,
    tipX: 3.4,
    tipY: 0.7,
    baseWidth: 2.7,
    bendX: 0.4,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
}

function drawKayaTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const {
    torsoLen,
    twistPx,
    shL,
    shR,
    hipHalf,
    waistHalf,
    waistX,
    jerseyAccent,
    skinTones,
    isBackTurn,
  } = args;
  const crimson = jerseyAccent || '#882438';

  drawLinelessTorsoBase(ctx, args, {
    drawInsideClip: (c) => {
      // Bold crimson shoulder-to-waist contoured side panels
      c.fillStyle = crimson;
      c.beginPath();
      c.moveTo(shL - 1.5, -torsoLen - 1.0);
      c.lineTo(shL + 4.8, -torsoLen + 1.0);
      c.quadraticCurveTo(-waistHalf + waistX + 3.4, -18.0, -hipHalf + 4.0, 2.0);
      c.lineTo(-hipHalf - 2.0, 2.0);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR + 1.5, -torsoLen - 1.0);
      c.lineTo(shR - 4.8, -torsoLen + 1.0);
      c.quadraticCurveTo(waistHalf + waistX - 3.2, -18.0, hipHalf - 4.0, 2.0);
      c.lineTo(hipHalf + 2.0, 2.0);
      c.closePath();
      c.fill();

      // Double champagne-gold vertical piping along crimson side panels
      c.strokeStyle = KUROGANE_GOLD;
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(shL + 4.8, -torsoLen + 1.0);
      c.quadraticCurveTo(-waistHalf + waistX + 3.4, -18.0, -hipHalf + 4.0, 2.0);
      c.moveTo(shR - 4.8, -torsoLen + 1.0);
      c.quadraticCurveTo(waistHalf + waistX - 3.2, -18.0, hipHalf - 4.0, 2.0);
      c.stroke();

      // Crimson armhole trim
      c.strokeStyle = crimson;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(shL + 0.5, -torsoLen + 1.2);
      c.quadraticCurveTo(shL + 1.6, -torsoLen + 6.8, shL - 0.5, -torsoLen + 11.4);
      c.moveTo(shR - 0.5, -torsoLen + 1.2);
      c.quadraticCurveTo(shR - 1.6, -torsoLen + 6.8, shR + 0.5, -torsoLen + 11.4);
      c.stroke();

      // V/crew neckline
      if (!isBackTurn) {
        const cx = twistPx * 0.22;
        c.fillStyle = crimson;
        c.beginPath();
        c.moveTo(cx - 4.8, -torsoLen - 0.9);
        c.lineTo(cx, -torsoLen + 5.2);
        c.lineTo(cx + 4.8, -torsoLen - 0.9);
        c.lineTo(cx + 3.2, -torsoLen - 1.2);
        c.lineTo(cx, -torsoLen + 3.2);
        c.lineTo(cx - 3.2, -torsoLen - 1.2);
        c.closePath();
        c.fill();

        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(cx - 3.2, -torsoLen - 1.2);
        c.lineTo(cx, -torsoLen + 3.2);
        c.lineTo(cx + 3.2, -torsoLen - 1.2);
        c.closePath();
        c.fill();
      } else {
        c.fillStyle = crimson;
        c.beginPath();
        c.ellipse(twistPx * 0.15, -torsoLen - 0.2, 4.5, 2.0, 0, 0, Math.PI);
        c.fill();
      }
    },
  });

  // Cream-white number "9"
  drawJerseyNumber(ctx, args, {
    fillColor: KUROGANE_CREAM,
    offsetX: 1.5,
    offsetY: 0.3,
  });

  // Crimson 3/4 compression leggings pelvis bridge with cream-gold waist trim
  drawAthleticShortsBase(ctx, args, {
    baseColor: args.shortsBase || '#7C2034',
    trimColor: KUROGANE_GOLD,
  });
}

function drawKayaArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  // Sleeveless bare athletic arm
  drawLinelessArmBase(ctx, args);
}

function drawKayaLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const { thighLen, shinLen, jerseyBase, jerseyAccent, shortsBase, isBack } = args;
  const navy = jerseyBase || '#232B45';
  const crimson = shortsBase || '#7C2034';
  const ringCrimson = jerseyAccent || '#882438';

  drawLinelessThigh(ctx, args);
  drawLinelessThighCuff(ctx, args, {
    style: 'compression_mid',
    baseColor: crimson,
    trimColor: KUROGANE_GOLD,
    length: thighLen - 1.2,
  });

  // Dark navy outer thigh panel with cream-gold vertical piping
  ctx.fillStyle = isBack ? deriveGarmentShade(navy, 2) : navy;
  ctx.beginPath();
  ctx.moveTo(-0.2, -0.4);
  ctx.quadraticCurveTo(3.8, thighLen * 0.35, 2.8, thighLen - 1.5);
  ctx.lineTo(0.4, thighLen - 1.5);
  ctx.quadraticCurveTo(1.2, thighLen * 0.35, -1.6, -0.4);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isBack ? deriveGarmentShade(KUROGANE_GOLD, 1) : KUROGANE_GOLD;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0.0, 1.5);
  ctx.quadraticCurveTo(1.4, thighLen * 0.35, 0.5, thighLen - 1.5);
  ctx.stroke();

  withLegKneeSpace(ctx, args, () => {
    drawLinelessShin(ctx, args);

    // 3/4 crimson compression leggings extending below knee pad to mid-calf
    const capriLen = shinLen * 0.56;
    const capriFill = isBack ? deriveGarmentShade(crimson, 2) : crimson;
    const capriShade = deriveGarmentShade(crimson, 2);
    ctx.fillStyle = capriFill;
    ctx.beginPath();
    ctx.moveTo(-3.9, -1.0);
    ctx.lineTo(3.9, -1.0);
    ctx.quadraticCurveTo(4.4, capriLen * 0.5, 3.3, capriLen);
    ctx.lineTo(-3.5, capriLen);
    ctx.quadraticCurveTo(-5.6, capriLen * 0.45, -3.9, -1.0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = capriShade;
    ctx.beginPath();
    ctx.moveTo(-3.9, -1.0);
    ctx.quadraticCurveTo(-5.6, capriLen * 0.45, -3.5, capriLen);
    ctx.lineTo(-1.1, capriLen);
    ctx.lineTo(-1.2, -1.0);
    ctx.closePath();
    ctx.fill();

    // Cream-gold outer stripe down calf section
    ctx.strokeStyle = isBack ? deriveGarmentShade(KUROGANE_GOLD, 1) : KUROGANE_GOLD;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(1.6, 0);
    ctx.lineTo(1.3, capriLen);
    ctx.stroke();

    drawLinelessSock(ctx, args, {
      style: 'ankle',
      baseColor: '#F4F2EE',
      bands: [
        { offsetY: 0.5, height: 0.9, color: ringCrimson },
        { offsetY: 1.9, height: 0.7, color: ringCrimson },
      ],
    });

    drawLinelessKneePad(ctx, args, {
      style: 'padded_pro',
      baseColor: '#292E42',
      trimColor: KUROGANE_GOLD,
    });

    withLegFootSpace(ctx, args, () => {
      drawLinelessShoe(ctx, args, {
        style: 'high_ankle',
        upperColor: navy,
        wingColor: KUROGANE_GOLD,
        soleColor: KUROGANE_CREAM,
        toeCapColor: KUROGANE_CREAM,
        heelTabColor: ringCrimson,
      });
    });
  });
}

export const KUROGANE_LINELESS_SPECS: Record<
  KuroganeCharacterId,
  LinelessCharacterRenderSpec
> = {
  sora: {
    id: 'sora',
    profile: SORA_PROFILE,
    drawBackHair: drawSoraBackHair,
    drawFrontHairAndExtras: drawSoraFrontHair,
    drawTorsoOutfit: drawSoraTorso,
    drawArmAndSleeve: drawSoraArm,
    drawLegAndFootwear: drawSoraLeg,
  },
  yuki: {
    id: 'yuki',
    profile: YUKI_PROFILE,
    drawBackHair: drawYukiBackHair,
    drawFrontHairAndExtras: drawYukiFrontHair,
    drawTorsoOutfit: drawYukiTorso,
    drawArmAndSleeve: drawYukiArm,
    drawLegAndFootwear: drawYukiLeg,
  },
  kaya: {
    id: 'kaya',
    profile: KAYA_PROFILE,
    drawBackHair: drawKayaBackHair,
    drawFrontHairAndExtras: drawKayaFrontHair,
    drawTorsoOutfit: drawKayaTorso,
    drawArmAndSleeve: drawKayaArm,
    drawLegAndFootwear: drawKayaLeg,
  },
};

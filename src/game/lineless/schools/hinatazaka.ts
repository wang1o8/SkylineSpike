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
  drawLinelessSleeveCap,
  drawLinelessSock,
  drawLinelessThigh,
  drawLinelessThighCuff,
  drawLinelessTorsoBase,
  drawLushBackHairSilhouette,
  drawPleatedSkortBase,
  drawSpringTail,
  drawTaperedLock,
  mixHex,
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

export type HinatazakaCharacterId = 'hana' | 'mio' | 'rin';

const HINATAZAKA_NAVY = '#26314D';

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
  napeY: number = 9.8,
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

// ============================================================================
// 1. HANA — Hinatazaka WS #4 (Coral messy bob, white headband, V-neck + diagonal coral slash)
// ============================================================================

const HANA_PROFILE: LinelessCharacterProfile = {
  id: 'hana',
  hairBase: '#D9694F',
  hairShade: '#9B3D2C',
  hairLight: '#F7A48A',
  bangsKind: 'feathered',
  sideLockLen: 16,
  backHairKind: 'bob',
  backHairLen: 18,
  volume: 1.14,
  accessory: 'headband',
  accessoryColor: '#F4F4F6',
  isMale: false,
};

function drawHanaBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { hairColors, delayedHair, coverFace, data, profile, app } = args;
  const sway = delayedHair.c1 * 1.4;
  const tipDrift = delayedHair.c2 * 2.6;
  const bandColor = resolveSigColor(
    data.accessoryColor,
    '#FFFFFF',
    profile.accessoryColor,
    app.palette.accent,
    APPEARANCE_BY_ID.hana?.palette.accent
  );

  ctx.save();
  if (coverFace) {
    drawRearCraniumDome(ctx, hairColors.base, hairColors.shade, 9.8, 0.8);
  }

  // Lush organic coral bob silhouette
  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    bandColor
  );

  // Energetic kicked-out feathered coral tips on back/sides
  drawTaperedLock(ctx, {
    x0: -9.8,
    y0: 3.4,
    tipX: -14.8 + tipDrift * 0.65,
    tipY: 9.8 + sway * 0.4,
    baseWidth: 3.4,
    bendX: -1.8,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -8.2,
    y0: 6.2,
    tipX: -12.6 + tipDrift * 0.5,
    tipY: 12.8 + sway * 0.3,
    baseWidth: 3.0,
    bendX: -1.4,
    fill: hairColors.shade,
  });
  if (coverFace) {
    drawTaperedLock(ctx, {
      x0: 8.6,
      y0: 2.6,
      tipX: 13.4 + tipDrift * 0.55,
      tipY: 8.8 + sway * 0.35,
      baseWidth: 3.2,
      bendX: 1.6,
      fill: hairColors.base,
      shadeFill: hairColors.shade,
    });

    // Back half of white headband across rear crown
    ctx.fillStyle = bandColor;
    ctx.beginPath();
    ctx.moveTo(-9.8, -5.0);
    ctx.quadraticCurveTo(-0.4, -9.2, 9.2, -5.2);
    ctx.lineTo(9.7, -2.8);
    ctx.quadraticCurveTo(-0.4, -6.8, -10.1, -2.6);
    ctx.closePath();
    ctx.fill();

    drawHairHighlightRibbon(ctx, {
      cx: -0.5,
      cy: -2.2,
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

function drawHanaFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors, data, profile, app } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: true,
    bangsShadowAlpha: 0.44,
    cheekTintColor: '#F28B72',
    cheekTintAlpha: 0.2,
  });

  if (isBackTurn) {
    return;
  }

  const bandColor = resolveSigColor(
    data.accessoryColor,
    '#FFFFFF',
    profile.accessoryColor,
    app.palette.accent,
    APPEARANCE_BY_ID.hana?.palette.accent
  );
  const bandShade = mixHex(bandColor, '#9BA4BC', 0.42);

  // Multi-layered lush feathered coral crown + bangs + jaw-framing side locks
  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Dynamic sweeping top strays / ahoge curving over crown
  drawTaperedLock(ctx, {
    x0: -1.8,
    y0: -11.4,
    tipX: 6.0,
    tipY: -15.2,
    baseWidth: 2.5,
    bendX: -0.5,
    bendY: -2.2,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -3.8,
    y0: -10.8,
    tipX: -8.6,
    tipY: -14.0,
    baseWidth: 2.0,
    bendX: 0.4,
    bendY: -2.0,
    fill: hairColors.light,
  });

  // White athletic headband curving cleanly across upgraded crown
  ctx.fillStyle = bandColor;
  ctx.beginPath();
  ctx.moveTo(-9.2, -5.0);
  ctx.quadraticCurveTo(-0.6, -10.4, 7.2, -6.2);
  ctx.lineTo(6.8, -3.9);
  ctx.quadraticCurveTo(-0.8, -8.0, -9.5, -2.6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = bandShade;
  ctx.beginPath();
  ctx.moveTo(-9.5, -2.6);
  ctx.quadraticCurveTo(-6.6, -4.5, -4.4, -5.6);
  ctx.lineTo(-4.8, -7.4);
  ctx.quadraticCurveTo(-7.2, -6.1, -9.2, -5.0);
  ctx.closePath();
  ctx.fill();

  // Light feathered front coral bang wisps falling naturally over headband edge
  drawTaperedLock(ctx, {
    x0: 1.6,
    y0: -7.6,
    tipX: 7.4,
    tipY: -0.8,
    baseWidth: 2.8,
    bendX: 1.3,
    bendY: -0.4,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -1.0,
    y0: -7.4,
    tipX: 3.4,
    tipY: 0.8,
    baseWidth: 2.6,
    bendX: 0.5,
    bendY: 0.2,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
}

function drawHanaTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const {
    torsoLen,
    twistPx,
    shL,
    shR,
    hipHalf,
    waistHalf,
    waistX,
    jerseyAccent,
    shortsBase,
    skinTones,
    isBackTurn,
  } = args;
  const navy = shortsBase || HINATAZAKA_NAVY;
  const coral = jerseyAccent;
  const coralShade = deriveGarmentShade(coral, 1);

  drawLinelessTorsoBase(ctx, args, {
    drawInsideClip: (c) => {
      // Diagonal bold coral-orange double-stripe slash rising from left waist to right ribcage
      c.fillStyle = coral;
      c.beginPath();
      c.moveTo(-hipHalf - 2.0, 2.0);
      c.lineTo(shR + 2.0, -torsoLen + 15.0);
      c.lineTo(shR + 2.0, -torsoLen + 18.8);
      c.lineTo(-hipHalf + 3.6, 2.5);
      c.closePath();
      c.fill();

      // Secondary thinner parallel coral stripe
      c.fillStyle = coralShade;
      c.beginPath();
      c.moveTo(-hipHalf - 2.0, -1.6);
      c.lineTo(shR + 2.0, -torsoLen + 12.2);
      c.lineTo(shR + 2.0, -torsoLen + 13.6);
      c.lineTo(-hipHalf - 1.5, -0.2);
      c.closePath();
      c.fill();

      // Navy curved princess/side-seam piping
      c.strokeStyle = navy;
      c.lineWidth = 0.95;
      c.beginPath();
      c.moveTo(shL + 3.0, -torsoLen + 2.0);
      c.quadraticCurveTo(-waistHalf + waistX + 3.2, -19.0, -hipHalf + 2.8, 1.0);
      c.moveTo(shR - 3.0, -torsoLen + 2.0);
      c.quadraticCurveTo(waistHalf + waistX - 3.0, -19.0, hipHalf - 2.8, 1.0);
      c.stroke();

      // Bottom hem navy + coral double trim
      c.fillStyle = navy;
      c.beginPath();
      c.roundRect(-hipHalf - 1.5, -1.6, (hipHalf + 1.5) * 2, 1.4, 0.3);
      c.fill();

      if (!isBackTurn) {
        // Coral V-neck collar trim + crisp white/navy inner piping + skin V-cutout
        c.fillStyle = coral;
        c.beginPath();
        c.moveTo(-5.2 + twistPx * 0.25, -torsoLen - 0.8);
        c.lineTo(0.4 + twistPx * 0.25, -torsoLen + 6.4);
        c.lineTo(5.8 + twistPx * 0.25, -torsoLen - 0.8);
        c.lineTo(3.9 + twistPx * 0.25, -torsoLen - 1.1);
        c.lineTo(0.4 + twistPx * 0.25, -torsoLen + 3.8);
        c.lineTo(-3.3 + twistPx * 0.25, -torsoLen - 1.1);
        c.closePath();
        c.fill();

        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(-3.3 + twistPx * 0.25, -torsoLen - 1.2);
        c.lineTo(0.4 + twistPx * 0.25, -torsoLen + 3.8);
        c.lineTo(3.9 + twistPx * 0.25, -torsoLen - 1.2);
        c.closePath();
        c.fill();
      } else {
        // Clean back crew collar trim
        c.fillStyle = coral;
        c.beginPath();
        c.ellipse(twistPx * 0.15, -torsoLen - 0.2, 4.6, 2.2, 0, 0, Math.PI);
        c.fill();
      }
    },
  });

  // Bold navy number "4"
  drawJerseyNumber(ctx, args, {
    fillColor: navy,
    offsetX: 1.6,
    offsetY: 0.4,
  });

  // Navy spandex shorts hip bridge with coral hem trim
  drawAthleticShortsBase(ctx, args, {
    baseColor: navy,
    trimColor: coral,
  });
}

function drawHanaArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const { jerseyBase, jerseyAccent, isBack } = args;
  const sleeveFill = isBack ? deriveGarmentShade(jerseyBase, 1) : jerseyBase;
  const ringFill = isBack ? deriveGarmentShade(jerseyAccent, 1) : jerseyAccent;

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      drawLinelessSleeveCap(c, m, {
        length: 8.6,
        baseColor: sleeveFill,
        trimColor: ringFill,
        trimHeight: 1.6,
        cuffFlare: 0.55,
      });
      // Second inner coral cuff ring matching PNG
      c.fillStyle = ringFill;
      c.beginPath();
      c.roundRect(-m.shHalf - 0.3, 5.4, (m.shHalf + 0.3) * 2, 1.05, 0.25);
      c.fill();
    },
  });
}

function drawHanaLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const { jerseyAccent, shortsBase, isBack } = args;
  const navy = shortsBase || HINATAZAKA_NAVY;
  const coral = jerseyAccent;

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'athletic_fitted',
      baseColor: navy,
      trimColor: coral,
      length: 10.4,
    },
    drawThighOverlay: (c) => {
      // Signature coral + crisp white curved side stripe on outer navy spandex shorts
      c.fillStyle = isBack ? deriveGarmentShade(coral, 1) : coral;
      c.beginPath();
      c.moveTo(-2.3, -0.6);
      c.lineTo(0.8, -0.6);
      c.lineTo(0.9, 9.2);
      c.lineTo(-2.1, 9.5);
      c.closePath();
      c.fill();

      c.fillStyle = isBack ? '#D8DCE6' : '#FFFFFF';
      c.beginPath();
      c.moveTo(-0.4, -0.6);
      c.lineTo(0.8, -0.6);
      c.lineTo(0.9, 9.2);
      c.lineTo(-0.3, 9.3);
      c.closePath();
      c.fill();
    },
    kneePad: {
      style: 'compact',
      baseColor: '#2B3248',
    },
    sock: {
      style: 'crew',
      baseColor: '#F9F8F5',
      bands: [
        { offsetY: 1.0, height: 1.3, color: coral },
        { offsetY: 3.1, height: 1.0, color: coral },
      ],
    },
    shoe: {
      style: 'low_court',
      upperColor: '#F8F8FA',
      wingColor: navy,
      soleColor: coral,
      toeCapColor: coral,
      heelTabColor: navy,
    },
  });
}

// ============================================================================
// 2. MIO — Hinatazaka S #2 (Cerulean high wavy ponytail, glasses, long-sleeve polo + pleated skort)
// ============================================================================

const MIO_PROFILE: LinelessCharacterProfile = {
  id: 'mio',
  hairBase: '#5678AE',
  hairShade: '#344B75',
  hairLight: '#9DC0EE',
  bangsKind: 'curtain',
  sideLockLen: 15,
  backHairKind: 'ponytail_high',
  backHairLen: 34,
  volume: 1.15,
  accessory: 'glasses',
  accessoryColor: '#262B38',
  isMale: false,
};

function drawMioBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { hairColors, delayedHair, coverFace, profile } = args;

  ctx.save();
  if (coverFace) {
    drawRearCraniumDome(ctx, hairColors.base, hairColors.shade, 9.4, 0.2);
  }

  // Lush organic high-ponytail base silhouette
  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    '#F2EFE9'
  );

  // Lush high-mounted wavy ponytail with cream scrunchie layered on top
  drawSpringTail(ctx, {
    anchorX: -5.4,
    anchorY: -8.2,
    baseAngle: 0.42,
    delayedHair,
    swayScale: 0.65,
    curlScale: 7.2,
    length: 34,
    rootWidth: 7.4,
    midWidth: 11.4,
    tipSpread: 3.8,
    style: 'wave',
    baseColor: hairColors.base,
    shadeColor: hairColors.shade,
    lightColor: hairColors.light,
    tieColor: '#F2EFE9',
    tieRadius: 2.6,
  });

  // Secondary overlapping wavy curl tail for PNG-faithful fullness
  drawSpringTail(ctx, {
    anchorX: -6.4,
    anchorY: -7.0,
    baseAngle: 0.64,
    delayedHair,
    swayScale: 0.78,
    curlScale: 8.0,
    length: 27,
    rootWidth: 5.0,
    midWidth: 7.6,
    tipSpread: 2.5,
    style: 'twin_fork',
    baseColor: hairColors.shade,
    shadeColor: hairColors.deepShade,
    lightColor: hairColors.base,
  });

  if (coverFace) {
    // Cream scrunchie visible cleanly on top of rear cranium
    ctx.fillStyle = '#F2EFE9';
    ctx.beginPath();
    ctx.ellipse(-5.0, -8.0, 2.8, 2.0, -0.35, 0, Math.PI * 2);
    ctx.fill();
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

function drawMioFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors, data, profile, app } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: true,
    bangsShadowAlpha: 0.4,
    cheekTintColor: '#F49E92',
    cheekTintAlpha: 0.18,
  });

  if (isBackTurn) {
    return;
  }

  // Multi-layered cerulean crown + soft center-parted curtain bangs + cheek framing locks
  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Delicate forward light-cerulean outer strand
  drawTaperedLock(ctx, {
    x0: 4.4,
    y0: -6.8,
    tipX: 8.6,
    tipY: 1.6,
    baseWidth: 1.9,
    bendX: 1.3,
    fill: hairColors.light,
  });

  // Signature rectangular dark glasses anchored cleanly on true side-profile nose bridge/ear
  const frameColor = resolveSigColor(
    data.accessoryColor,
    '#4A3C3C',
    profile.accessoryColor,
    app.palette.accent,
    APPEARANCE_BY_ID.mio?.palette.accent
  );
  ctx.save();
  ctx.fillStyle = '#B8DCFF';
  ctx.globalAlpha *= 0.28;
  ctx.beginPath();
  ctx.roundRect(2.3, -2.0, 4.6, 2.6, 0.45);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = frameColor;
  ctx.lineWidth = 0.85;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(2.3, -2.0, 4.6, 2.6, 0.45);
  ctx.moveTo(2.3, -1.0);
  ctx.lineTo(-3.8, 0.2); // temple arm toward tucked ear
  ctx.stroke();
  ctx.restore();
}

function drawMioTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const {
    torsoLen,
    twistPx,
    shL,
    shR,
    hipHalf,
    waistHalf,
    waistX,
    jerseyAccent,
    shortsBase,
    skinTones,
    isBackTurn,
  } = args;
  const navy = shortsBase || '#2B3654';
  const blue = jerseyAccent;

  drawLinelessTorsoBase(ctx, args, {
    drawInsideClip: (c) => {
      // Blue waist-side triangle/chevron accents matching PNG
      c.fillStyle = blue;
      c.beginPath();
      c.moveTo(waistHalf + waistX + 2.5, -14.5);
      c.lineTo(waistHalf + waistX - 3.6, -7.8);
      c.lineTo(hipHalf + 1.5, -1.8);
      c.lineTo(hipHalf + 2.5, -14.5);
      c.closePath();
      c.fill();

      c.fillStyle = deriveGarmentShade(blue, 1);
      c.beginPath();
      c.moveTo(-waistHalf + waistX - 2.5, -14.5);
      c.lineTo(-waistHalf + waistX + 3.4, -7.8);
      c.lineTo(-hipHalf - 1.5, -1.8);
      c.lineTo(-hipHalf - 2.5, -14.5);
      c.closePath();
      c.fill();

      // Dark navy princess seam lines & bottom hem stripe
      c.strokeStyle = navy;
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(shL + 3.2, -torsoLen + 2.2);
      c.quadraticCurveTo(-waistHalf + waistX + 3.0, -18.5, -hipHalf + 2.5, -1.0);
      c.moveTo(shR - 3.2, -torsoLen + 2.2);
      c.quadraticCurveTo(waistHalf + waistX - 2.8, -18.5, hipHalf - 2.5, -1.0);
      c.stroke();

      c.fillStyle = navy;
      c.beginPath();
      c.roundRect(-hipHalf - 1.5, -1.5, (hipHalf + 1.5) * 2, 1.35, 0.3);
      c.fill();

      // Dark navy pointed polo collar + open throat placket
      if (!isBackTurn) {
        const cx = twistPx * 0.25;
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(cx - 2.6, -torsoLen - 1.2);
        c.lineTo(cx + 0.3, -torsoLen + 5.0);
        c.lineTo(cx + 3.0, -torsoLen - 1.2);
        c.closePath();
        c.fill();

        c.fillStyle = navy;
        c.beginPath();
        c.moveTo(cx - 6.0, -torsoLen - 0.6);
        c.lineTo(cx - 2.2, -torsoLen + 3.6);
        c.lineTo(cx - 0.8, -torsoLen + 0.6);
        c.lineTo(cx + 1.0, -torsoLen + 0.6);
        c.lineTo(cx + 2.6, -torsoLen + 3.6);
        c.lineTo(cx + 6.2, -torsoLen - 0.6);
        c.lineTo(cx + 3.8, -torsoLen - 1.5);
        c.lineTo(cx - 3.8, -torsoLen - 1.5);
        c.closePath();
        c.fill();

        // Thin white collar trim edge
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 0.55;
        c.beginPath();
        c.moveTo(cx - 5.6, -torsoLen - 0.4);
        c.lineTo(cx - 2.2, -torsoLen + 3.2);
        c.moveTo(cx + 5.8, -torsoLen - 0.4);
        c.lineTo(cx + 2.6, -torsoLen + 3.2);
        c.stroke();
      } else {
        c.fillStyle = navy;
        c.beginPath();
        c.roundRect(twistPx * 0.15 - 5.2, -torsoLen - 1.6, 10.4, 2.8, 0.9);
        c.fill();
      }
    },
  });

  // Navy number "2"
  drawJerseyNumber(ctx, args, {
    fillColor: navy,
    offsetX: 1.8,
    offsetY: 0.3,
  });

  // Iconic Hinatazaka navy pleated skort with bright blue pleat peeks & crisp white hem stripe
  drawPleatedSkortBase(ctx, args, {
    baseColor: navy,
    shadeColor: deriveGarmentShade(navy, 1),
    deepShadeColor: blue,
    hemTrimColor: '#F8F8FA',
    waistbandColor: navy,
    pleatCount: 6,
    length: 10.8,
  });
}

function drawMioArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const { jerseyBase, jerseyAccent, isBack } = args;
  const sleeveFill = isBack ? deriveGarmentShade(jerseyBase, 1) : jerseyBase;
  const sleeveShade = deriveGarmentShade(sleeveFill, 1);
  const stripeFill = isBack ? deriveGarmentShade(jerseyAccent, 1) : jerseyAccent;
  const cuffNavy = isBack ? '#1A2238' : '#2B3654';

  drawLinelessArmBase(ctx, args, {
    forearmSleeveColor: sleeveFill,
    forearmSleeveShadeColor: sleeveShade,
    drawUpperSleeve: (c, m) => {
      drawLinelessSleeveCap(c, m, {
        length: m.upperArmLen + 0.4,
        baseColor: sleeveFill,
        shadeColor: sleeveShade,
        cuffFlare: 0.35,
      });
      // Two parallel cobalt-blue stripes running down upper sleeve
      c.fillStyle = stripeFill;
      c.beginPath();
      c.roundRect(m.shHalf - 2.1, -0.5, 0.95, m.upperArmLen + 0.6, 0.3);
      c.roundRect(m.shHalf - 0.85, -0.3, 0.8, m.upperArmLen + 0.4, 0.3);
      c.fill();
    },
    drawForearmOverlay: (c, m) => {
      // Continuing cobalt-blue stripes down forearm
      c.fillStyle = stripeFill;
      c.beginPath();
      c.moveTo(m.foreTopHalf - 1.5, 0);
      c.lineTo(m.foreTopHalf - 0.5, 0);
      c.lineTo(m.wristHalf - 0.25, m.foreArmLen - 2.6);
      c.lineTo(m.wristHalf - 1.15, m.foreArmLen - 2.6);
      c.closePath();
      c.fill();

      // Navy + white ribbed wrist cuff
      c.fillStyle = cuffNavy;
      c.beginPath();
      c.roundRect(-m.wristHalf - 0.25, m.foreArmLen - 2.9, (m.wristHalf + 0.25) * 2, 2.7, 0.6);
      c.fill();

      c.fillStyle = isBack ? '#D8DCE6' : '#FFFFFF';
      c.beginPath();
      c.roundRect(-m.wristHalf - 0.15, m.foreArmLen - 1.9, (m.wristHalf + 0.15) * 2, 0.75, 0.25);
      c.fill();
    },
  });
}

function drawMioLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const { jerseyAccent } = args;
  const navy = '#2B3654';

  drawLinelessLegBase(ctx, args, {
    thighCuff: null, // pleated skort covers upper hip
    kneePad: {
      style: 'none',
    },
    sock: {
      style: 'knee_high',
      baseColor: '#FAF9F6',
      bands: [
        { offsetY: 1.2, height: 1.35, color: jerseyAccent },
        { offsetY: 3.3, height: 1.0, color: jerseyAccent },
      ],
    },
    shoe: {
      style: 'low_court',
      upperColor: '#F8F8FA',
      wingColor: navy,
      soleColor: jerseyAccent,
      toeCapColor: jerseyAccent,
      heelTabColor: navy,
    },
  });
}

// ============================================================================
// 3. RIN — Hinatazaka MB #7 (Extra-long straight plum hair, gold hairpins, raglan 3/4 + 3/4 capri tights)
// ============================================================================

const RIN_PROFILE: LinelessCharacterProfile = {
  id: 'rin',
  hairBase: '#4B3E5E',
  hairShade: '#2D233B',
  hairLight: '#8B7AA3',
  bangsKind: 'blunt_hime',
  sideLockLen: 22,
  backHairKind: 'long_straight',
  backHairLen: 44,
  volume: 1.05,
  accessory: 'hairpin',
  accessoryColor: '#E8C05A',
  isMale: false,
};

function drawRinBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { hairColors, delayedHair, coverFace, profile } = args;
  const sway = delayedHair.c1 * 3.8;
  const tipDrift = delayedHair.c2 * 6.5;

  ctx.save();
  if (coverFace) {
    drawRearCraniumDome(ctx, hairColors.base, hairColors.shade, 9.4, 0);
  }

  // Lush organic long-straight upper/mid silhouette
  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    profile.accessoryColor
  );

  // Extra-long straight plum-violet hair reaching waist (y ≈ 44 in head-local space)
  ctx.fillStyle = hairColors.base;
  ctx.beginPath();
  ctx.moveTo(-9.2, -5.0);
  ctx.bezierCurveTo(-11.2, 10.0, -13.5 + sway, 28.0, -15.5 + tipDrift, 44.5);
  ctx.lineTo(-10.2 + tipDrift * 0.85, 38.5);
  ctx.lineTo(-9.6 + tipDrift * 0.9, 45.2);
  ctx.lineTo(-4.2 + tipDrift * 0.7, 39.0);
  ctx.lineTo(-1.8 + tipDrift * 0.75, 44.8);
  ctx.lineTo(3.2 + tipDrift * 0.55, 36.8);
  ctx.lineTo(6.2 + tipDrift * 0.6, 41.2);
  ctx.bezierCurveTo(8.8 + sway * 0.4, 24.0, 9.0, 8.0, 7.6, -6.5);
  ctx.closePath();
  ctx.fill();

  // Longitudinal straight cel shadow panels
  ctx.fillStyle = hairColors.shade;
  ctx.beginPath();
  ctx.moveTo(-8.8, 0);
  ctx.bezierCurveTo(-10.6, 14.0, -12.4 + sway, 30.0, -14.2 + tipDrift, 43.2);
  ctx.lineTo(-9.6 + tipDrift * 0.88, 37.8);
  ctx.lineTo(-6.2 + tipDrift * 0.75, 41.8);
  ctx.bezierCurveTo(-5.8 + sway * 0.6, 22.0, -4.8, 10.0, -4.0, 0);
  ctx.closePath();
  ctx.fill();

  // Delicate secondary sheen ribbon mid-back
  drawHairHighlightRibbon(ctx, {
    cx: -1.6 + sway * 0.35,
    cy: 16.0,
    rx: 7.0,
    ry: 10.0,
    startAngle: Math.PI * 0.15,
    endAngle: Math.PI * 0.82,
    thickness: 1.4,
    color: hairColors.light,
    alpha: 0.65,
  });

  if (coverFace) {
    drawHairHighlightRibbon(ctx, {
      cx: -0.5,
      cy: -2.2,
      rx: 7.4,
      ry: 5.0,
      startAngle: Math.PI * 1.15,
      endAngle: Math.PI * 1.85,
      thickness: 1.45,
      color: hairColors.angelRing,
      segments: 2,
    });
  }
  ctx.restore();
}

function drawRinFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors, data, profile, app } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: true,
    bangsShadowAlpha: 0.46,
  });

  if (isBackTurn) {
    return;
  }

  // Sleek crown + blunt hime-cut bangs + long hime side locks
  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Extra-long straight hime cheek lock past chin/collarbone
  drawTaperedLock(ctx, {
    x0: -6.0,
    y0: -4.2,
    tipX: -5.2,
    tipY: 18.8,
    baseWidth: 3.4,
    bendX: -0.9,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });

  // Two parallel gold bar hairpins anchored cleanly on the temple
  const pinColor = resolveSigColor(
    data.accessoryColor,
    '#F5B841',
    profile.accessoryColor,
    app.palette.accent,
    APPEARANCE_BY_ID.rin?.palette.accent
  );
  const pinShade = deriveGarmentShade(pinColor, 1);
  ctx.save();
  ctx.translate(-4.6, -4.6);
  ctx.rotate(-0.14);
  ctx.fillStyle = pinShade;
  ctx.beginPath();
  ctx.roundRect(-2.4, -0.9, 4.8, 0.72, 0.25);
  ctx.roundRect(-2.4, 0.35, 4.8, 0.72, 0.25);
  ctx.fill();
  ctx.fillStyle = pinColor;
  ctx.beginPath();
  ctx.roundRect(-2.4, -1.0, 4.6, 0.58, 0.22);
  ctx.roundRect(-2.4, 0.25, 4.6, 0.58, 0.22);
  ctx.fill();
  ctx.restore();
}

function drawRinTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const {
    torsoLen,
    twistPx,
    shL,
    shR,
    hipHalf,
    waistHalf,
    waistX,
    shortsBase,
    skinTones,
    isBackTurn,
    app,
  } = args;
  const navy = shortsBase || '#2B304D';
  const accentOverridden =
    app.palette.accent.toUpperCase() !== '#8B6CD9' ||
    args.jerseyAccent.toUpperCase() !== '#E85D4A';
  const purple = accentOverridden ? args.jerseyAccent : '#5C4487';
  const goldTrim = '#C49A52';

  drawLinelessTorsoBase(ctx, args, {
    drawInsideClip: (c) => {
      // Navy raglan shoulder yokes
      c.fillStyle = navy;
      c.beginPath();
      c.moveTo(shL - 2.5, -torsoLen - 1.5);
      c.lineTo(twistPx * 0.2 - 3.6, -torsoLen - 1.5);
      c.quadraticCurveTo(shL + 4.5, -torsoLen + 6.8, shL - 1.5, -torsoLen + 11.5);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR + 2.5, -torsoLen - 1.5);
      c.lineTo(twistPx * 0.2 + 3.6, -torsoLen - 1.5);
      c.quadraticCurveTo(shR - 4.5, -torsoLen + 6.8, shR + 1.5, -torsoLen + 11.5);
      c.closePath();
      c.fill();

      // Warm gold-tan curved raglan seam piping
      c.strokeStyle = goldTrim;
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(twistPx * 0.2 - 3.6, -torsoLen - 0.5);
      c.quadraticCurveTo(shL + 4.5, -torsoLen + 6.8, shL - 1.5, -torsoLen + 11.5);
      c.moveTo(twistPx * 0.2 + 3.6, -torsoLen - 0.5);
      c.quadraticCurveTo(shR - 4.5, -torsoLen + 6.8, shR + 1.5, -torsoLen + 11.5);
      c.stroke();

      // Deep purple contoured waist/rib side panels bordered by navy seam lines
      c.fillStyle = purple;
      c.beginPath();
      c.moveTo(-waistHalf + waistX - 2.5, -21.0);
      c.quadraticCurveTo(-waistHalf + waistX + 3.2, -13.0, -hipHalf + 3.5, 1.5);
      c.lineTo(-hipHalf - 2.0, 1.5);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(waistHalf + waistX + 2.5, -21.0);
      c.quadraticCurveTo(waistHalf + waistX - 3.0, -13.0, hipHalf - 3.5, 1.5);
      c.lineTo(hipHalf + 2.0, 1.5);
      c.closePath();
      c.fill();

      c.strokeStyle = navy;
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(-waistHalf + waistX - 1.2, -21.0);
      c.quadraticCurveTo(-waistHalf + waistX + 3.2, -13.0, -hipHalf + 3.5, 1.5);
      c.moveTo(waistHalf + waistX + 1.2, -21.0);
      c.quadraticCurveTo(waistHalf + waistX - 3.0, -13.0, hipHalf - 3.5, 1.5);
      c.stroke();

      // Bottom hem navy border
      c.fillStyle = navy;
      c.beginPath();
      c.roundRect(-hipHalf - 1.5, -1.5, (hipHalf + 1.5) * 2, 1.3, 0.3);
      c.fill();

      // V-neck collar
      if (!isBackTurn) {
        const cx = twistPx * 0.22;
        c.fillStyle = navy;
        c.beginPath();
        c.moveTo(cx - 4.8, -torsoLen - 1.0);
        c.lineTo(cx, -torsoLen + 5.6);
        c.lineTo(cx + 4.8, -torsoLen - 1.0);
        c.lineTo(cx + 3.1, -torsoLen - 1.2);
        c.lineTo(cx, -torsoLen + 3.4);
        c.lineTo(cx - 3.1, -torsoLen - 1.2);
        c.closePath();
        c.fill();

        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(cx - 3.1, -torsoLen - 1.2);
        c.lineTo(cx, -torsoLen + 3.4);
        c.lineTo(cx + 3.1, -torsoLen - 1.2);
        c.closePath();
        c.fill();
      } else {
        c.fillStyle = navy;
        c.beginPath();
        c.ellipse(twistPx * 0.15, -torsoLen - 0.2, 4.4, 2.0, 0, 0, Math.PI);
        c.fill();
      }
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: navy,
    offsetX: 1.5,
    offsetY: 0.3,
  });

  drawAthleticShortsBase(ctx, args, {
    baseColor: navy,
    trimColor: purple,
  });
}

function drawRinArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const { data, isBack } = args;
  const navy = data.shortsBase || '#2B304D';
  const sleeveFill = isBack ? deriveGarmentShade(navy, 2) : navy;
  const sleeveShade = deriveGarmentShade(navy, 2);
  const stripeWhite = isBack ? '#D0D4E0' : '#FFFFFF';

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      // Full navy raglan upper sleeve
      drawLinelessSleeveCap(c, m, {
        length: m.upperArmLen + 0.5,
        baseColor: sleeveFill,
        shadeColor: sleeveShade,
        cuffFlare: 0.35,
      });
      // Twin crisp white parallel stripes along outer upper sleeve
      c.fillStyle = stripeWhite;
      c.beginPath();
      c.roundRect(m.shHalf - 2.1, -0.5, 0.9, m.upperArmLen + 0.8, 0.3);
      c.roundRect(m.shHalf - 0.85, -0.3, 0.8, m.upperArmLen + 0.6, 0.3);
      c.fill();
    },
    drawForearmOverlay: (c, m) => {
      // 3/4 raglan sleeve extends past elbow onto upper ~52% of forearm
      const midLen = m.foreArmLen * 0.52;
      const midHalf = m.foreTopHalf * 0.84;
      c.fillStyle = sleeveFill;
      c.beginPath();
      c.moveTo(-m.foreTopHalf - 0.25, -0.5);
      c.lineTo(m.foreTopHalf + 0.25, -0.5);
      c.lineTo(midHalf + 0.3, midLen);
      c.lineTo(-midHalf - 0.3, midLen);
      c.closePath();
      c.fill();

      c.fillStyle = sleeveShade;
      c.beginPath();
      c.moveTo(-m.foreTopHalf - 0.25, -0.5);
      c.lineTo(-0.5, -0.5);
      c.lineTo(-0.6, midLen);
      c.lineTo(-midHalf - 0.3, midLen);
      c.closePath();
      c.fill();

      // White stripes + cuff ring on 3/4 sleeve hem
      c.fillStyle = stripeWhite;
      c.beginPath();
      c.roundRect(m.foreTopHalf - 1.7, -0.2, 0.75, midLen - 0.8, 0.25);
      c.roundRect(m.foreTopHalf - 0.75, -0.2, 0.65, midLen - 0.8, 0.25);
      c.roundRect(-midHalf - 0.3, midLen - 1.3, (midHalf + 0.3) * 2, 1.25, 0.3);
      c.fill();
    },
  });
}

function drawRinLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const { shinLen, shortsBase, isBack, app } = args;
  const navy = shortsBase || '#2B304D';
  const accentOverridden =
    app.palette.accent.toUpperCase() !== '#8B6CD9' ||
    args.jerseyAccent.toUpperCase() !== '#E85D4A';
  const purple = accentOverridden ? args.jerseyAccent : '#674A99';
  const goldTrim = '#C49A52';

  drawLinelessThigh(ctx, args);
  drawLinelessThighCuff(ctx, args, {
    style: 'compression_mid',
    baseColor: navy,
    trimColor: purple,
    length: args.thighLen - 1.2,
  });

  // Curved purple + white + gold outer thigh stripe
  ctx.fillStyle = isBack ? deriveGarmentShade(purple, 1) : purple;
  ctx.beginPath();
  ctx.moveTo(0.8, -0.4);
  cBezierThighStripe(ctx, args.thighLen);
  ctx.fill();

  ctx.fillStyle = isBack ? '#D0D4E0' : '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(1.7, 3.0);
  ctx.quadraticCurveTo(3.4, args.thighLen * 0.45, 2.2, args.thighLen - 2.0);
  ctx.lineTo(1.4, args.thighLen - 2.0);
  ctx.quadraticCurveTo(2.4, args.thighLen * 0.45, 1.0, 3.0);
  ctx.closePath();
  ctx.fill();

  withLegKneeSpace(ctx, args, () => {
    drawLinelessShin(ctx, args);

    // 3/4 capri compression leggings extending below knee pad to mid-calf
    const capriLen = shinLen * 0.56;
    const capriFill = isBack ? deriveGarmentShade(navy, 2) : navy;
    const capriShade = deriveGarmentShade(navy, 2);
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

    // Purple + gold outer stripe on capri shin section
    ctx.fillStyle = isBack ? deriveGarmentShade(purple, 1) : purple;
    ctx.beginPath();
    ctx.moveTo(1.1, 0);
    ctx.lineTo(2.7, 0);
    ctx.lineTo(2.3, capriLen);
    ctx.lineTo(1.0, capriLen);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isBack ? deriveGarmentShade(goldTrim, 1) : goldTrim;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(2.7, 0);
    ctx.lineTo(2.3, capriLen);
    ctx.stroke();

    drawLinelessSock(ctx, args, {
      style: 'ankle',
      baseColor: '#FAF9F6',
      bands: [{ offsetY: 0.9, height: 1.1, color: purple }],
    });

    drawLinelessKneePad(ctx, args, {
      style: 'padded_pro',
      baseColor: '#292D40',
      trimColor: purple,
    });

    withLegFootSpace(ctx, args, () => {
      drawLinelessShoe(ctx, args, {
        style: 'high_ankle',
        upperColor: '#F8F8FA',
        wingColor: purple,
        soleColor: purple,
        heelTabColor: purple,
      });
    });
  });
}

function cBezierThighStripe(ctx: CanvasRenderingContext2D, thighLen: number): void {
  ctx.moveTo(0.8, -0.4);
  ctx.quadraticCurveTo(4.2, thighLen * 0.35, 3.2, thighLen - 1.5);
  ctx.lineTo(1.2, thighLen - 1.5);
  ctx.quadraticCurveTo(2.2, thighLen * 0.35, -0.6, -0.4);
  ctx.closePath();
}

export const HINATAZAKA_LINELESS_SPECS: Record<
  HinatazakaCharacterId,
  LinelessCharacterRenderSpec
> = {
  hana: {
    id: 'hana',
    profile: HANA_PROFILE,
    drawBackHair: drawHanaBackHair,
    drawFrontHairAndExtras: drawHanaFrontHair,
    drawTorsoOutfit: drawHanaTorso,
    drawArmAndSleeve: drawHanaArm,
    drawLegAndFootwear: drawHanaLeg,
  },
  mio: {
    id: 'mio',
    profile: MIO_PROFILE,
    drawBackHair: drawMioBackHair,
    drawFrontHairAndExtras: drawMioFrontHair,
    drawTorsoOutfit: drawMioTorso,
    drawArmAndSleeve: drawMioArm,
    drawLegAndFootwear: drawMioLeg,
  },
  rin: {
    id: 'rin',
    profile: RIN_PROFILE,
    drawBackHair: drawRinBackHair,
    drawFrontHairAndExtras: drawRinFrontHair,
    drawTorsoOutfit: drawRinTorso,
    drawArmAndSleeve: drawRinArm,
    drawLegAndFootwear: drawRinLeg,
  },
};

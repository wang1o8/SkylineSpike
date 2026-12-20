import {
  clampNumber,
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

function resolveSigColor(live: string | undefined, defaultHex: string, pngHex: string): string {
  if (!live) return pngHex;
  return live.toUpperCase() === defaultHex.toUpperCase() ? pngHex : live;
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  rotRad: number = -Math.PI / 2
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rotRad + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// ============================================================================
// 1. AOI (WS #11 — Midori Wind Club)
// PNG Ref: aoi_23f413a3_64ea8260.png | SVG: aoi/layers.svg
// ============================================================================

const AOI_PROFILE = {
  id: 'aoi',
  hairBase: '#2E8E6E',
  hairShade: '#195441',
  hairLight: '#7AD4B4',
  bangsKind: 'spiky_sport',
  sideLockLen: 13,
  backHairKind: 'ponytail_high',
  backHairLen: 38,
  volume: 1.28,
  accessory: 'visor_band',
  accessoryColor: '#EBB938',
  isMale: false,
} as const;

function drawAoiBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { hairColors, delayedHair, coverFace, profile } = args;
  const tieColor = resolveSigColor(
    args.data.accessoryColor,
    '#FFD447',
    AOI_PROFILE.accessoryColor
  );
  const c0 = delayedHair.c0;
  const c1 = delayedHair.c1;
  const c2 = delayedHair.c2;

  ctx.save();
  ctx.rotate(c0 * 0.25);

  // Lush organic high-ponytail base silhouette
  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    tieColor
  );

  // Solid rear coverage & visor strap on back-turn
  if (coverFace) {
    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.ellipse(-0.4, -1.8, 9.8, 10.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.ellipse(-2.0, 1.4, 8.0, 7.2, 0, 0.1, Math.PI * 1.15);
    ctx.fill();

    ctx.strokeStyle = tieColor;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-0.4, -2.6, 9.3, -Math.PI * 0.88, -Math.PI * 0.12);
    ctx.stroke();
  }

  // Sweeping high fountain ponytail anchored at upper-back crown
  const anchorX = coverFace ? -3.4 : -7.8;
  const anchorY = -9.0;

  // Fountain crest bursting upward before cascading back
  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.rotate(-0.22 + c1 * 0.35);

  // Upper fountain arch
  ctx.fillStyle = hairColors.base;
  ctx.beginPath();
  ctx.moveTo(0.8, 1.0);
  ctx.bezierCurveTo(-2.8, -8.5, -12.5, -10.5, -19.5 + c2 * 4.5, 1.2);
  ctx.bezierCurveTo(-23.5 + c2 * 5.5, 10.5, -20.5 + c2 * 4.5, 21.0, -14.8 + c2 * 3.8, 28.5);
  ctx.quadraticCurveTo(-11.2 + c2 * 2.8, 20.0, -11.4 + c2 * 2.4, 13.0);
  ctx.quadraticCurveTo(-7.2, 5.2, -0.8, 2.2);
  ctx.closePath();
  ctx.fill();

  // Secondary wispy curling locks along ponytail crest & mid-tail
  drawTaperedLock(ctx, {
    x0: -6.2,
    y0: 1.5,
    tipX: -22.5 + c2 * 6.5,
    tipY: 16.5,
    baseWidth: 5.2,
    bendX: -5.5,
    bendY: -4.0,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });

  drawTaperedLock(ctx, {
    x0: -3.6,
    y0: -1.8,
    tipX: -16.8 + c2 * 5.0,
    tipY: -6.5,
    baseWidth: 4.0,
    bendX: -4.0,
    bendY: -5.2,
    fill: hairColors.light,
  });

  ctx.restore();

  // Dynamic lower tail stream sweeping backward behind head/shoulders
  drawSpringTail(ctx, {
    anchorX: anchorX - 1.2,
    anchorY: anchorY + 0.5,
    baseAngle: 0.48,
    delayedHair,
    swayScale: 0.55,
    curlScale: 7.5,
    length: 36,
    rootWidth: 7.4,
    midWidth: 11.6,
    tipSpread: 4.4,
    style: 'wave',
    baseColor: hairColors.base,
    shadeColor: hairColors.shade,
    lightColor: hairColors.light,
  });

  // Yellow hair tie band wrapping ponytail base
  ctx.fillStyle = deriveGarmentShade(tieColor, 2);
  ctx.beginPath();
  ctx.ellipse(anchorX + 0.4, anchorY + 0.6, 2.7, 2.0, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = tieColor;
  ctx.beginPath();
  ctx.ellipse(anchorX + 0.6, anchorY + 0.2, 2.5, 1.75, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawAoiFrontHairAndExtras(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors, accentColor, profile } = args;
  const visorColor = resolveSigColor(
    accentColor || args.data.accessoryColor,
    '#FFD447',
    AOI_PROFILE.accessoryColor
  );
  const visorShade = deriveGarmentShade(visorColor, 2);

  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadowAlpha: 0.44,
    cheekTintColor: '#F6A896',
    cheekTintAlpha: 0.18,
  });

  if (isBackTurn) {
    return;
  }

  // Multi-layered emerald crown + spiky sport bangs + side locks
  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Energetic crown cowlick tufts peeking above visor
  drawTaperedLock(ctx, {
    x0: -2.2,
    y0: -10.8,
    tipX: -5.8,
    tipY: -15.4,
    baseWidth: 3.4,
    bendX: -1.2,
    bendY: -1.8,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: 0.5,
    y0: -11.2,
    tipX: 3.2,
    tipY: -14.8,
    baseWidth: 2.8,
    bendX: 1.2,
    bendY: -1.2,
    fill: hairColors.base,
  });

  // Golden-yellow athletic visor band & protruding visor brim anchored cleanly on upgraded crown
  ctx.fillStyle = visorColor;
  ctx.beginPath();
  ctx.moveTo(-9.2, -6.0);
  ctx.quadraticCurveTo(-0.2, -10.8, 7.8, -6.2);
  ctx.lineTo(7.4, -4.4);
  ctx.quadraticCurveTo(-0.4, -8.6, -8.8, -4.3);
  ctx.closePath();
  ctx.fill();

  // Protruding curved visor brim
  ctx.fillStyle = visorShade;
  ctx.beginPath();
  ctx.moveTo(2.2, -5.6);
  ctx.quadraticCurveTo(9.2, -7.2, 14.2, -4.2);
  ctx.quadraticCurveTo(9.4, -4.6, 2.8, -4.2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = visorColor;
  ctx.beginPath();
  ctx.moveTo(1.8, -6.2);
  ctx.quadraticCurveTo(9.0, -8.5, 14.4, -4.4);
  ctx.quadraticCurveTo(9.4, -5.6, 2.2, -5.1);
  ctx.closePath();
  ctx.fill();

  // Specular visor highlight strip
  ctx.fillStyle = mixHex(visorColor, '#FFFDF2', 0.55);
  ctx.beginPath();
  ctx.ellipse(7.6, -6.3, 3.0, 0.55, 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Sharp forward spiky bangs tufts peeking cleanly under visor edge
  drawTaperedLock(ctx, {
    x0: 4.4,
    y0: -5.8,
    tipX: 9.2,
    tipY: -0.6,
    baseWidth: 2.5,
    bendX: 1.3,
    bendY: -0.5,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: 1.2,
    y0: -5.6,
    tipX: 3.4,
    tipY: 1.8,
    baseWidth: 2.4,
    bendX: 0.7,
    bendY: 0.4,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
}

function drawAoiTorsoOutfit(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { torsoLen, shL, shR, isBackTurn, skinTones, jerseyBase, jerseyAccent, shortsBase } = args;
  const emerald = resolveSigColor(jerseyAccent, '#2E9E76', '#2B8E6A');
  const navy = resolveSigColor(shortsBase, '#2F3A56', '#283352');

  drawLinelessTorsoBase(ctx, args, {
    baseColor: jerseyBase,
    drawInsideClip: (c) => {
      // Emerald green shoulder yoke patches
      c.fillStyle = emerald;
      c.beginPath();
      c.moveTo(shL - 1, -torsoLen - 2);
      c.lineTo(shL + 5.2, -torsoLen - 2);
      c.lineTo(shL + 3.2, -torsoLen + 5.2);
      c.lineTo(shL - 1.5, -torsoLen + 4.8);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR + 1, -torsoLen - 2);
      c.lineTo(shR - 5.2, -torsoLen - 2);
      c.lineTo(shR - 3.2, -torsoLen + 5.2);
      c.lineTo(shR + 1.5, -torsoLen + 4.8);
      c.closePath();
      c.fill();

      // Asymmetric diagonal emerald + navy double-stripe slash across jersey
      c.fillStyle = emerald;
      c.beginPath();
      c.moveTo(shR - 0.5, -torsoLen + 6.5);
      c.lineTo(shR + 2.5, -torsoLen + 9.5);
      c.lineTo(-4.0, 1.5);
      c.lineTo(-7.8, 1.5);
      c.closePath();
      c.fill();

      // Thin navy piping parallel to diagonal emerald slash
      c.fillStyle = navy;
      c.beginPath();
      c.moveTo(shR - 1.5, -torsoLen + 5.4);
      c.lineTo(shR - 0.6, -torsoLen + 6.4);
      c.lineTo(-8.0, 1.5);
      c.lineTo(-9.2, 1.5);
      c.closePath();
      c.fill();

      // Asymmetric V-neck / collar trim (front with exposed collarbone skin) vs clean emerald collar (back-turn)
      if (!isBackTurn) {
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(-3.4, -torsoLen - 1.4);
        c.lineTo(0.8, -torsoLen + 4.3);
        c.lineTo(3.6, -torsoLen - 1.4);
        c.closePath();
        c.fill();

        c.fillStyle = emerald;
        c.beginPath();
        c.moveTo(-4.8, -torsoLen - 1.2);
        c.lineTo(0.8, -torsoLen + 6.2);
        c.lineTo(5.0, -torsoLen - 1.2);
        c.lineTo(3.4, -torsoLen - 1.2);
        c.lineTo(0.8, -torsoLen + 4.0);
        c.lineTo(-3.2, -torsoLen - 1.2);
        c.closePath();
        c.fill();
      } else {
        c.fillStyle = emerald;
        c.beginPath();
        c.ellipse(0.4, -torsoLen + 0.5, 4.4, 2.2, 0, 0, Math.PI);
        c.fill();
      }
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: navy,
    offsetX: 1.0,
    offsetY: -0.2,
  });

  drawAthleticShortsBase(ctx, args, {
    baseColor: navy,
    trimColor: '#F6F7FA',
  });
}

function drawAoiArmAndSleeve(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const emerald = resolveSigColor(args.jerseyAccent, '#2E9E76', '#2B8E6A');

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      const capLen = 8.4;
      const cuffW = m.shHalf + 0.55;
      drawLinelessSleeveCap(c, m, {
        length: capLen,
        baseColor: args.jerseyBase,
        trimColor: emerald,
        trimHeight: 1.35,
      });

      // Emerald shoulder panel on top of sleeve
      c.fillStyle = args.isBack ? deriveGarmentShade(emerald, 1) : emerald;
      c.beginPath();
      c.arc(0, 0, cuffW, Math.PI * 1.05, Math.PI * 1.95, false);
      c.lineTo(cuffW * 0.6, 2.6);
      c.lineTo(-cuffW * 0.6, 2.6);
      c.closePath();
      c.fill();

      // Second emerald cuff stripe above bottom trim
      c.fillStyle = args.isBack ? deriveGarmentShade(emerald, 1) : emerald;
      c.beginPath();
      c.moveTo(-cuffW + 0.2, capLen - 3.3);
      c.lineTo(cuffW - 0.2, capLen - 3.3);
      c.lineTo(cuffW - 0.2, capLen - 2.2);
      c.lineTo(-cuffW + 0.2, capLen - 2.2);
      c.closePath();
      c.fill();
    },
  });
}

function drawAoiLegAndFootwear(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const emerald = resolveSigColor(args.jerseyAccent, '#2E9E76', '#2B8E6A');
  const navy = resolveSigColor(args.shortsBase, '#2F3A56', '#283352');
  const yellow = resolveSigColor(args.accessoryColor, '#FFD447', AOI_PROFILE.accessoryColor);

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'athletic_fitted',
      baseColor: navy,
      trimColor: '#F6F7FA',
      length: 10.6,
    },
    drawThighOverlay: (c) => {
      // Emerald hip accent panel + crisp white diagonal chevron on outer thigh
      c.fillStyle = args.isBack ? deriveGarmentShade(emerald, 1) : emerald;
      c.beginPath();
      c.moveTo(2.4, -0.5);
      c.lineTo(6.3, 0.2);
      c.lineTo(6.7, 6.8);
      c.lineTo(3.2, 4.4);
      c.closePath();
      c.fill();

      c.fillStyle = args.isBack ? '#CBD5E1' : '#FFFFFF';
      c.beginPath();
      c.moveTo(3.5, 4.2);
      c.lineTo(6.6, 6.2);
      c.lineTo(6.5, 7.6);
      c.lineTo(3.0, 5.4);
      c.closePath();
      c.fill();
    },
    kneePad: {
      style: 'compact',
      baseColor: '#30344A',
    },
    sock: {
      style: 'striped_high',
      baseColor: '#FAF9F5',
      bands: [
        { offsetY: 1.5, height: 1.4, color: emerald },
        { offsetY: 4.1, height: 1.4, color: emerald },
      ],
    },
    shoe: {
      style: 'speed_runner',
      upperColor: '#FFFFFF',
      wingColor: emerald,
      soleColor: yellow,
      toeCapColor: emerald,
      heelTabColor: yellow,
    },
  });
}

// ============================================================================
// 2. NANA (S #8 — Midori Wind Club)
// PNG Ref: nana_260fbb5f_777a3103.png | SVG: nana/layers.svg
// ============================================================================

const NANA_PROFILE = {
  id: 'nana',
  hairBase: '#D99B3E',
  hairShade: '#9B641D',
  hairLight: '#FFE08A',
  bangsKind: 'curtain',
  sideLockLen: 16,
  backHairKind: 'bob',
  backHairLen: 18,
  volume: 1.15,
  accessory: 'ribbon',
  accessoryColor: '#D9574A',
  isMale: false,
} as const;

function drawNanaRibbonBow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  scale: number = 1
): void {
  const shade = deriveGarmentShade(color, 2);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Two trailing ribbon tails
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-0.5, 0.5);
  ctx.quadraticCurveTo(-5.5, 4.2, -7.8, 7.8);
  ctx.lineTo(-5.4, 7.5);
  ctx.quadraticCurveTo(-3.2, 4.5, 0.2, 1.2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0.4, 0.8);
  ctx.quadraticCurveTo(-2.5, 5.2, -3.5, 9.2);
  ctx.lineTo(-1.2, 8.2);
  ctx.quadraticCurveTo(-0.2, 4.6, 1.0, 1.2);
  ctx.closePath();
  ctx.fill();

  // Butterfly loops
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(-2.6, -1.2, 3.0, 1.65, -0.42, 0, Math.PI * 2);
  ctx.ellipse(2.0, -1.6, 2.7, 1.5, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Center knot
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(0, -0.8, 1.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawNanaBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { hairColors, delayedHair, coverFace, profile } = args;
  const ribbonColor = resolveSigColor(args.data.accessoryColor, '#E85D4A', NANA_PROFILE.accessoryColor);
  const c0 = delayedHair.c0;

  ctx.save();
  ctx.rotate(c0 * 0.25);

  // Lush organic curled-in shoulder bob silhouette
  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    ribbonColor
  );

  // Clean solid back-turn curled-in bob coverage (zero skin poke-through right)
  if (coverFace) {
    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.arc(-0.4, -2.4, 10.0, Math.PI * 0.92, Math.PI * 2.08);
    ctx.bezierCurveTo(11.6, 4.5, 9.8, 12.2, 4.2, 13.4);
    ctx.quadraticCurveTo(0, 12.6, -4.8, 13.6);
    ctx.bezierCurveTo(-10.4, 12.4, -12.0, 4.5, -10.2, -2.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.moveTo(-8.8, 7.0);
    ctx.quadraticCurveTo(-5.2, 13.6, 3.8, 12.6);
    ctx.quadraticCurveTo(0.4, 10.2, -6.2, 6.2);
    ctx.closePath();
    ctx.fill();
  }

  // Half-up side-back ponytail pouf + coral ribbon bow
  const poufX = coverFace ? -3.8 : -7.6;
  const poufY = -7.6;
  drawSpringTail(ctx, {
    anchorX: poufX,
    anchorY: poufY,
    baseAngle: 0.72,
    delayedHair,
    swayScale: 0.45,
    curlScale: 3.5,
    length: 13.5,
    rootWidth: 5.4,
    midWidth: 7.4,
    tipSpread: 2.2,
    style: 'wave',
    baseColor: hairColors.base,
    shadeColor: hairColors.shade,
    lightColor: hairColors.light,
  });

  drawNanaRibbonBow(ctx, poufX + 0.8, poufY + 0.6, ribbonColor, 0.95);

  ctx.restore();
}

function drawNanaFrontHairAndExtras(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors, accentColor, profile } = args;
  const ribbonColor = resolveSigColor(
    accentColor || args.data.accessoryColor,
    '#E85D4A',
    NANA_PROFILE.accessoryColor
  );

  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadowAlpha: 0.38,
    cheekTintColor: '#F59C8A',
    cheekTintAlpha: 0.24,
  });

  if (isBackTurn) {
    return;
  }

  // Multi-layered voluminous golden crown + soft curtain bangs + curled cheek locks
  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Playful top hair tuft
  drawTaperedLock(ctx, {
    x0: -1.4,
    y0: -11.4,
    tipX: -4.4,
    tipY: -14.6,
    baseWidth: 2.4,
    bendX: -0.6,
    bendY: -1.4,
    fill: hairColors.base,
  });

  // Coral ribbon peeking cleanly at upper-back crown
  drawNanaRibbonBow(ctx, -7.8, -7.2, ribbonColor, 0.75);
}

function drawNanaTorsoOutfit(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { torsoLen, waistX, waistHalf, hem, shL, shR, isBackTurn, skinTones, jerseyBase, jerseyAccent, shortsBase } = args;
  const gold = resolveSigColor(jerseyAccent, '#E5A93B', '#DF9F32');
  const navy = resolveSigColor(shortsBase, '#2F3A56', '#2B3657');

  drawLinelessTorsoBase(ctx, args, {
    baseColor: jerseyBase,
    drawInsideClip: (c) => {
      // Golden-amber side waist panels bordered by crisp navy piping
      c.fillStyle = gold;
      c.beginPath();
      c.moveTo(-waistHalf + waistX - 1.5, -18.0);
      c.quadraticCurveTo(-waistHalf + waistX + 3.2, -10.5, -waistHalf + waistX + 2.4, hem + 2);
      c.lineTo(-16, hem + 2);
      c.lineTo(-16, -18.0);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(waistHalf + waistX + 1.5, -18.0);
      c.quadraticCurveTo(waistHalf + waistX - 3.2, -10.5, waistHalf + waistX - 2.4, hem + 2);
      c.lineTo(16, hem + 2);
      c.lineTo(16, -18.0);
      c.closePath();
      c.fill();

      // Navy raglan seam & side-panel piping
      c.strokeStyle = navy;
      c.lineWidth = 0.95;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-3.8, -torsoLen);
      c.quadraticCurveTo(shL + 3.2, -torsoLen + 4.5, shL - 0.5, -torsoLen + 9.0);
      c.moveTo(3.8, -torsoLen);
      c.quadraticCurveTo(shR - 3.2, -torsoLen + 4.5, shR + 0.5, -torsoLen + 9.0);
      c.moveTo(-waistHalf + waistX + 2.6, -15.5);
      c.quadraticCurveTo(-waistHalf + waistX + 3.6, -9.5, -waistHalf + waistX + 2.5, hem + 2);
      c.moveTo(waistHalf + waistX - 2.6, -15.5);
      c.quadraticCurveTo(waistHalf + waistX - 3.6, -9.5, waistHalf + waistX - 2.5, hem + 2);
      c.stroke();

      // Golden-amber V-neck collar trim (front with exposed collarbone skin) vs round collar on back-turn
      if (!isBackTurn) {
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(-3.2, -torsoLen - 1.4);
        c.lineTo(0.3, -torsoLen + 3.5);
        c.lineTo(3.5, -torsoLen - 1.4);
        c.closePath();
        c.fill();

        c.fillStyle = gold;
        c.beginPath();
        c.moveTo(-4.6, -torsoLen - 1.2);
        c.lineTo(0.3, -torsoLen + 5.2);
        c.lineTo(5.0, -torsoLen - 1.2);
        c.lineTo(3.3, -torsoLen - 1.2);
        c.lineTo(0.3, -torsoLen + 3.2);
        c.lineTo(-3.0, -torsoLen - 1.2);
        c.closePath();
        c.fill();
      } else {
        c.fillStyle = gold;
        c.beginPath();
        c.ellipse(0.2, -torsoLen + 0.6, 4.4, 2.2, 0, 0, Math.PI);
        c.closePath();
        c.fill();
      }
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: navy,
    offsetX: 1.0,
  });

  // Navy pleated skort with golden inner pleat pops & double crisp white hem stripes
  drawPleatedSkortBase(ctx, args, {
    baseColor: navy,
    pleatCount: 6,
    length: 10.8,
    waistbandColor: navy,
  });

  // Inner golden pleat triangle accents + double white hem stripes
  const swayPx = clampNumber(args.skirtSway * 9.5, -5.4, 5.4);
  const botW = args.hipHalf + 2.85;
  const skortH = 10.8;
  ctx.fillStyle = gold;
  for (const frac of [0.22, 0.54, 0.82]) {
    const bx = -botW + swayPx * 0.4 + (botW * 2 + swayPx * 0.3) * frac;
    ctx.beginPath();
    ctx.moveTo(bx, 2.2);
    ctx.lineTo(bx + 1.5, skortH - 1.8);
    ctx.lineTo(bx - 1.2, skortH - 1.8);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#FFFFFF';
  for (const offset of [2.1, 0.85]) {
    ctx.beginPath();
    ctx.moveTo(-botW + swayPx * 0.4 + 0.15, skortH - offset);
    ctx.lineTo(botW + swayPx * 0.7 - 0.15, skortH - offset);
    ctx.lineTo(botW + swayPx * 0.7 - 0.1, skortH - offset + 0.55);
    ctx.lineTo(-botW + swayPx * 0.4 + 0.1, skortH - offset + 0.55);
    ctx.closePath();
    ctx.fill();
  }
}

function drawNanaArmAndSleeve(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const gold = resolveSigColor(args.jerseyAccent, '#E5A93B', '#DF9F32');
  const sleeveBase = args.isBack ? deriveGarmentShade(args.jerseyBase, 1) : args.jerseyBase;
  const sleeveShade = deriveGarmentShade(args.jerseyBase, 2);
  const goldFill = args.isBack ? deriveGarmentShade(gold, 1) : gold;

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      // Full upper-arm raglan sleeve in cream with double gold outer stripe
      c.fillStyle = sleeveBase;
      c.beginPath();
      c.arc(0, 0, m.shHalf + 0.6, Math.PI, 0, false);
      c.lineTo(m.elbHalf + 0.65, m.upperArmLen + 0.5);
      c.lineTo(-m.elbHalf - 0.65, m.upperArmLen + 0.5);
      c.closePath();
      c.fill();

      c.fillStyle = sleeveShade;
      c.beginPath();
      c.moveTo(-m.shHalf - 0.6, 0);
      c.lineTo(-0.5, 0);
      c.lineTo(-0.7, m.upperArmLen + 0.5);
      c.lineTo(-m.elbHalf - 0.65, m.upperArmLen + 0.5);
      c.closePath();
      c.fill();

      // Double golden track stripe down outer upper arm
      c.fillStyle = goldFill;
      c.beginPath();
      c.moveTo(0.4, -2.5);
      c.lineTo(1.5, -2.5);
      c.lineTo(1.4, m.upperArmLen + 0.5);
      c.lineTo(0.3, m.upperArmLen + 0.5);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(2.0, -2.0);
      c.lineTo(3.0, -1.6);
      c.lineTo(2.4, m.upperArmLen + 0.5);
      c.lineTo(1.8, m.upperArmLen + 0.5);
      c.closePath();
      c.fill();
    },
    drawForearmOverlay: (c, m) => {
      // Pushed-up 3/4 sleeve covering upper 46% of forearm + ribbed gold/white cuff
      const cuffEnd = m.foreArmLen * 0.46;
      const topW = m.foreTopHalf + 0.7;
      const endW = (m.foreTopHalf + m.wristHalf) * 0.5 + 0.7;

      c.fillStyle = sleeveBase;
      c.beginPath();
      c.moveTo(-topW, -0.8);
      c.lineTo(topW, -0.8);
      c.lineTo(endW, cuffEnd);
      c.lineTo(-endW, cuffEnd);
      c.closePath();
      c.fill();

      c.fillStyle = sleeveShade;
      c.beginPath();
      c.moveTo(-topW, -0.8);
      c.lineTo(-0.5, -0.8);
      c.lineTo(-0.6, cuffEnd);
      c.lineTo(-endW, cuffEnd);
      c.closePath();
      c.fill();

      // Continuing double gold track stripe on forearm sleeve
      c.fillStyle = goldFill;
      c.beginPath();
      c.moveTo(0.3, -0.8);
      c.lineTo(1.3, -0.8);
      c.lineTo(1.1, cuffEnd);
      c.lineTo(0.2, cuffEnd);
      c.closePath();
      c.fill();

      // Ribbed golden-amber 3/4 cuff with thin cream center ring
      c.fillStyle = goldFill;
      c.beginPath();
      c.roundRect(-endW - 0.15, cuffEnd - 2.4, (endW + 0.15) * 2, 2.5, 0.6);
      c.fill();

      c.fillStyle = sleeveBase;
      c.beginPath();
      c.roundRect(-endW - 0.1, cuffEnd - 1.4, (endW + 0.1) * 2, 0.55, 0.2);
      c.fill();
    },
  });
}

function drawNanaLegAndFootwear(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const gold = resolveSigColor(args.jerseyAccent, '#E5A93B', '#DF9F32');
  const coral = resolveSigColor(args.accessoryColor, '#E85D4A', NANA_PROFILE.accessoryColor);

  drawLinelessLegBase(ctx, args, {
    thighCuff: null, // Pleated skort covers upper hip/thigh
    kneePad: {
      style: 'sleeve_guard',
      baseColor: '#353B56',
      trimColor: '#B8C4E0',
    },
    sock: {
      style: 'knee_high',
      baseColor: '#FAF9F5',
      bands: [
        { offsetY: 1.5, height: 1.4, color: gold },
        { offsetY: 4.0, height: 1.3, color: gold },
      ],
    },
    shoe: {
      style: 'low_court',
      upperColor: '#FFFFFF',
      wingColor: coral,
      soleColor: gold,
      heelTabColor: coral,
    },
  });
}

// ============================================================================
// 3. KUROE (MB #12 — Midori Wind Club)
// PNG Ref: kuroe_7e6fe273_c39fbb56.png | SVG: kuroe/layers.svg
// ============================================================================

const KUROE_PROFILE = {
  id: 'kuroe',
  hairBase: '#3A3E6E',
  hairShade: '#202247',
  hairLight: '#8289C4',
  bangsKind: 'blunt_hime',
  sideLockLen: 21,
  backHairKind: 'ponytail_high',
  backHairLen: 42,
  volume: 1.12,
  accessory: 'star_clip',
  accessoryColor: '#A6C8F5',
  isMale: false,
} as const;

function drawKuroeBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { hairColors, delayedHair, coverFace, profile } = args;
  const tieBlue = resolveSigColor(args.data.accessoryColor, '#A8C5FF', KUROE_PROFILE.accessoryColor);
  const c0 = delayedHair.c0;
  const c1 = delayedHair.c1;
  const c2 = delayedHair.c2;

  ctx.save();
  ctx.rotate(c0 * 0.22);

  // Lush organic high-ponytail base silhouette
  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    tieBlue
  );

  // Solid rear cranium coverage on back-turn
  if (coverFace) {
    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.ellipse(-0.4, -2.0, 9.8, 10.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.ellipse(-2.0, 1.2, 8.0, 7.2, 0, 0.1, Math.PI * 1.15);
    ctx.fill();
  }

  const tailAnchorX = coverFace ? -2.0 : -7.2;
  const tailAnchorY = -8.0;

  // Long sleek straight-tapered ponytail cascading down past waist (below bun)
  ctx.save();
  ctx.translate(tailAnchorX, tailAnchorY);
  ctx.rotate(0.24 + c1 * 0.45);
  const tailLen = 46;
  const drift = c2 * 6.5;

  // Main long cascading ponytail body
  ctx.fillStyle = hairColors.base;
  ctx.beginPath();
  ctx.moveTo(-2.6, 0);
  ctx.bezierCurveTo(-6.2, tailLen * 0.3, -9.2 + drift * 0.5, tailLen * 0.7, -4.5 + drift, tailLen);
  ctx.lineTo(-1.8 + drift * 0.9, tailLen * 0.84);
  ctx.lineTo(1.2 + drift, tailLen * 0.96);
  ctx.lineTo(3.2 + drift * 0.8, tailLen * 0.78);
  ctx.lineTo(5.6 + drift * 0.9, tailLen * 0.9);
  ctx.bezierCurveTo(6.2 + drift * 0.4, tailLen * 0.52, 4.8, tailLen * 0.2, 2.8, 0);
  ctx.closePath();
  ctx.fill();

  // Deep midnight cel shadow split along ponytail underside
  ctx.fillStyle = hairColors.shade;
  ctx.beginPath();
  ctx.moveTo(-0.4, 1.5);
  ctx.quadraticCurveTo(2.4 + drift * 0.4, tailLen * 0.5, 1.2 + drift, tailLen * 0.96);
  ctx.lineTo(3.2 + drift * 0.8, tailLen * 0.78);
  ctx.lineTo(5.6 + drift * 0.9, tailLen * 0.9);
  ctx.bezierCurveTo(6.2 + drift * 0.4, tailLen * 0.52, 4.8, tailLen * 0.2, 2.8, 0);
  ctx.closePath();
  ctx.fill();

  // Subtle violet-indigo sheen streaks down ponytail
  drawHairHighlightRibbon(ctx, {
    cx: -1.4,
    cy: tailLen * 0.36,
    rx: 2.8,
    ry: tailLen * 0.18,
    startAngle: Math.PI * 0.15,
    endAngle: Math.PI * 0.85,
    thickness: 1.3,
    color: hairColors.light,
    alpha: 0.72,
  });
  ctx.restore();

  // Large sculpted coiled top-back bun + pale ice-blue hair tie
  const bunX = coverFace ? -2.2 : -7.4;
  const bunY = -10.6;

  // Ice-blue hair tie collar around bun base
  ctx.fillStyle = tieBlue;
  ctx.beginPath();
  ctx.ellipse(bunX + 1.2, bunY + 2.0, 4.6, 2.3, 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Coiled bun dome
  ctx.fillStyle = hairColors.base;
  ctx.beginPath();
  ctx.ellipse(bunX, bunY, 5.6, 4.9, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Coiled twist shadow & highlight crescent inside bun
  ctx.fillStyle = hairColors.shade;
  ctx.beginPath();
  ctx.arc(bunX - 0.8, bunY + 1.0, 4.2, 0.25, Math.PI * 1.15);
  ctx.fill();

  drawHairHighlightRibbon(ctx, {
    cx: bunX + 0.4,
    cy: bunY - 0.6,
    rx: 3.4,
    ry: 2.6,
    startAngle: -Math.PI * 0.85,
    endAngle: -Math.PI * 0.15,
    thickness: 1.3,
    color: hairColors.light,
    alpha: 0.85,
  });

  ctx.restore();
}

function drawKuroeFrontHairAndExtras(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors, accentColor, profile } = args;
  const starBlue = resolveSigColor(
    accentColor || args.data.accessoryColor,
    '#A8C5FF',
    KUROE_PROFILE.accessoryColor
  );

  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadowAlpha: 0.48,
    cheekTintColor: '#EFA69C',
    cheekTintAlpha: 0.16,
  });

  if (isBackTurn) {
    return;
  }

  // Multi-layered sleek indigo crown + blunt hime-cut bangs + long hime side locks
  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Extra-long sharp hime cheek lock down past jawline
  drawTaperedLock(ctx, {
    x0: -4.8,
    y0: -4.4,
    tipX: -1.8,
    tipY: 16.0,
    baseWidth: 3.2,
    bendX: -1.0,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });

  // Pale ice-blue 5-pointed star hairclip anchored cleanly on side of bangs
  ctx.fillStyle = deriveGarmentShade(starBlue, 2);
  drawFivePointStar(ctx, 0.8, -5.5, 2.45, 1.05, -0.3);
  ctx.fill();
  ctx.fillStyle = starBlue;
  drawFivePointStar(ctx, 0.95, -5.7, 2.3, 0.98, -0.3);
  ctx.fill();
}

function drawKuroeTorsoOutfit(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { torsoLen, waistX, waistHalf, hem, shL, shR, isBackTurn, jerseyBase, jerseyAccent, shortsBase } = args;
  const indigo = resolveSigColor(jerseyAccent, '#3A4A73', '#383F6E');
  const tightsNavy = resolveSigColor(shortsBase, '#2F3A56', '#2D3254');

  drawLinelessTorsoBase(ctx, args, {
    baseColor: jerseyBase,
    drawInsideClip: (c) => {
      // Bold geometric jagged indigo side panels on both ribs/waist (PNG silhouette)
      c.fillStyle = indigo;
      // Left side geometric flash
      c.beginPath();
      c.moveTo(shL - 1.5, -torsoLen + 4.5);
      c.lineTo(shL + 4.2, -torsoLen + 11.5);
      c.lineTo(-waistHalf + waistX + 3.2, -16.5);
      c.lineTo(-waistHalf + waistX + 1.2, -14.2);
      c.lineTo(-waistHalf + waistX + 4.0, -9.2);
      c.lineTo(-waistHalf + waistX + 2.4, hem + 2);
      c.lineTo(-16, hem + 2);
      c.lineTo(-16, -torsoLen);
      c.closePath();
      c.fill();

      // Right side geometric flash
      c.beginPath();
      c.moveTo(shR + 1.5, -torsoLen + 4.5);
      c.lineTo(shR - 4.2, -torsoLen + 11.5);
      c.lineTo(waistHalf + waistX - 3.2, -16.5);
      c.lineTo(waistHalf + waistX - 1.2, -14.2);
      c.lineTo(waistHalf + waistX - 4.0, -9.2);
      c.lineTo(waistHalf + waistX - 2.4, hem + 2);
      c.lineTo(16, hem + 2);
      c.lineTo(16, -torsoLen);
      c.closePath();
      c.fill();

      // Crisp white inner chevron line along side panels
      c.strokeStyle = '#FFFFFF';
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(-waistHalf + waistX + 2.4, -15.5);
      c.lineTo(-waistHalf + waistX + 4.2, -9.0);
      c.lineTo(-waistHalf + waistX + 2.6, hem + 1);
      c.moveTo(waistHalf + waistX - 2.4, -15.5);
      c.lineTo(waistHalf + waistX - 4.2, -9.0);
      c.lineTo(waistHalf + waistX - 2.6, hem + 1);
      c.stroke();

      // Sleeveless armhole indigo binding
      c.strokeStyle = indigo;
      c.lineWidth = 1.65;
      c.beginPath();
      c.moveTo(shL + 0.5, -torsoLen + 1.0);
      c.quadraticCurveTo(shL - 1.2, -torsoLen + 6.8, shL + 1.8, -torsoLen + 10.5);
      c.moveTo(shR - 0.5, -torsoLen + 1.0);
      c.quadraticCurveTo(shR + 1.2, -torsoLen + 6.8, shR - 1.8, -torsoLen + 10.5);
      c.stroke();

      // Fold-over pointed indigo polo collar with white edge trim + front placket (front only)
      if (!isBackTurn) {
        c.fillStyle = indigo;
        c.beginPath();
        c.moveTo(-4.8, -torsoLen - 1.2);
        c.lineTo(-3.2, -torsoLen + 4.2);
        c.lineTo(0.4, -torsoLen + 2.2);
        c.lineTo(4.0, -torsoLen + 4.2);
        c.lineTo(5.2, -torsoLen - 1.2);
        c.closePath();
        c.fill();

        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 0.65;
        c.beginPath();
        c.moveTo(-4.5, -torsoLen + 0.2);
        c.lineTo(-3.2, -torsoLen + 4.0);
        c.lineTo(0.4, -torsoLen + 2.1);
        c.lineTo(4.0, -torsoLen + 4.0);
        c.lineTo(5.0, -torsoLen + 0.2);
        c.stroke();

        // Buttoned polo placket at throat
        c.fillStyle = indigo;
        c.beginPath();
        c.roundRect(-0.85, -torsoLen + 2.0, 2.2, 5.2, 0.5);
        c.fill();

        c.fillStyle = '#E2E8F0';
        c.beginPath();
        c.arc(0.25, -torsoLen + 4.2, 0.42, 0, Math.PI * 2);
        c.arc(0.25, -torsoLen + 5.9, 0.42, 0, Math.PI * 2);
        c.fill();
      } else {
        // Clean flat rear polo collar band on back-turn
        const backCollarX = args.twistPx * 0.15;
        c.fillStyle = indigo;
        c.beginPath();
        c.roundRect(backCollarX - 5.2, -torsoLen - 1.6, 10.4, 2.8, 0.9);
        c.fill();

        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 0.6;
        c.beginPath();
        c.moveTo(backCollarX - 4.7, -torsoLen + 0.8);
        c.lineTo(backCollarX + 4.7, -torsoLen + 0.8);
        c.stroke();
      }
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: indigo,
    offsetX: 1.0,
    offsetY: 0.8,
  });

  drawAthleticShortsBase(ctx, args, {
    baseColor: tightsNavy,
    trimColor: '#FFFFFF',
  });
}

function drawKuroeArmAndSleeve(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  // Sleeveless collared polo: bare athletic arms
  drawLinelessArmBase(ctx, args);
}

function drawKuroeLegAndFootwear(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const indigo = resolveSigColor(args.jerseyAccent, '#3A4A73', '#383F6E');
  const tightsNavy = resolveSigColor(args.shortsBase, '#2F3A56', '#2D3254');
  const iceBlue = resolveSigColor(args.accessoryColor, '#A8C5FF', '#92B4EC');

  const tightsFill = args.isBack ? deriveGarmentShade(tightsNavy, 2) : tightsNavy;
  const tightsShade = deriveGarmentShade(tightsNavy, 2);
  const iceFill = args.isBack ? deriveGarmentShade(iceBlue, 1) : iceBlue;
  const whiteLine = args.isBack ? '#CBD5E1' : '#FFFFFF';

  drawLinelessThigh(ctx, args);

  // Full-thigh compression leggings with white vertical seam & diagonal ice-blue stripes
  drawLinelessThighCuff(ctx, args, {
    style: 'compression_mid',
    baseColor: tightsNavy,
    length: args.thighLen + 1.2,
    trimColor: '',
  });

  // Diagonal ice-blue + white athletic thigh slashes & vertical seam
  ctx.fillStyle = iceFill;
  ctx.beginPath();
  ctx.moveTo(1.8, 1.5);
  ctx.lineTo(5.6, 3.2);
  ctx.lineTo(5.1, 14.5);
  ctx.lineTo(3.4, 9.5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = whiteLine;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(0.2, 0);
  ctx.lineTo(0.4, args.thighLen);
  ctx.stroke();

  withLegKneeSpace(ctx, args, () => {
    drawLinelessShin(ctx, args);

    // Below-knee 3/4 compression tights down to mid-calf (shinLen * 0.56)
    const calfEnd = args.shinLen * 0.56;
    const calfWTop = 3.7;
    const calfWBot = 3.55;

    ctx.fillStyle = tightsFill;
    ctx.beginPath();
    ctx.moveTo(-calfWTop, -0.8);
    ctx.bezierCurveTo(-5.8, calfEnd * 0.42, -5.2, calfEnd * 0.85, -calfWBot, calfEnd);
    ctx.lineTo(calfWBot, calfEnd);
    ctx.bezierCurveTo(4.6, calfEnd * 0.7, 4.4, calfEnd * 0.35, calfWTop, -0.8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = tightsShade;
    ctx.beginPath();
    ctx.moveTo(-calfWTop, -0.8);
    ctx.bezierCurveTo(-5.8, calfEnd * 0.42, -5.2, calfEnd * 0.85, -calfWBot, calfEnd);
    ctx.lineTo(-1.0, calfEnd);
    ctx.lineTo(-1.1, -0.8);
    ctx.closePath();
    ctx.fill();

    // Diagonal ice-blue flash & white seam on lower calf cuff
    ctx.fillStyle = iceFill;
    ctx.beginPath();
    ctx.moveTo(2.4, calfEnd * 0.45);
    ctx.lineTo(3.9, calfEnd * 0.35);
    ctx.lineTo(3.4, calfEnd);
    ctx.lineTo(1.0, calfEnd);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = whiteLine;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(0.4, 0);
    ctx.lineTo(0.6, calfEnd);
    ctx.stroke();

    // White crew socks below 3/4 tights
    drawLinelessSock(ctx, args, {
      style: 'crew',
      baseColor: '#FAF9F5',
      bands: [{ offsetY: 0.6, height: 0.9, color: '#D7DFEC' }],
    });

    // Padded pro knee pads worn over the 3/4 tights
    drawLinelessKneePad(ctx, args, {
      style: 'padded_pro',
      baseColor: '#2E3148',
      trimColor: '#7682B8',
    });

    withLegFootSpace(ctx, args, () => {
      drawLinelessShoe(ctx, args, {
        style: 'high_ankle',
        upperColor: '#FFFFFF',
        wingColor: indigo,
        soleColor: indigo,
        heelTabColor: indigo,
      });
    });
  });
}

export const MIDORI_LINELESS_SPECS: Record<'aoi' | 'nana' | 'kuroe', LinelessCharacterRenderSpec> = {
  aoi: {
    id: 'aoi',
    profile: AOI_PROFILE,
    drawBackHair: drawAoiBackHair,
    drawFrontHairAndExtras: drawAoiFrontHairAndExtras,
    drawTorsoOutfit: drawAoiTorsoOutfit,
    drawArmAndSleeve: drawAoiArmAndSleeve,
    drawLegAndFootwear: drawAoiLegAndFootwear,
  },
  nana: {
    id: 'nana',
    profile: NANA_PROFILE,
    drawBackHair: drawNanaBackHair,
    drawFrontHairAndExtras: drawNanaFrontHairAndExtras,
    drawTorsoOutfit: drawNanaTorsoOutfit,
    drawArmAndSleeve: drawNanaArmAndSleeve,
    drawLegAndFootwear: drawNanaLegAndFootwear,
  },
  kuroe: {
    id: 'kuroe',
    profile: KUROE_PROFILE,
    drawBackHair: drawKuroeBackHair,
    drawFrontHairAndExtras: drawKuroeFrontHairAndExtras,
    drawTorsoOutfit: drawKuroeTorsoOutfit,
    drawArmAndSleeve: drawKuroeArmAndSleeve,
    drawLegAndFootwear: drawKuroeLegAndFootwear,
  },
};

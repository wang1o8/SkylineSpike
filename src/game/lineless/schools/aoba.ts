import {
  deriveGarmentShade,
  drawAthleticShortsBase,
  drawJerseyNumber,
  drawLayeredAnimeBangs,
  drawLinelessArmBase,
  drawLinelessLegBase,
  drawLinelessProfileCraniumAndFace,
  drawLinelessSleeveCap,
  drawLinelessTorsoBase,
  drawLushBackHairSilhouette,
  drawLushCrownCap,
  drawTaperedLock,
  mixHex,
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

// ============================================================================
// 4. MEI (WS #3 — Aoba High)
// PNG Ref: rei_c7972741_f543b97d.png | SVG: mei/layers.svg
// ============================================================================

const MEI_PROFILE = {
  id: 'mei',
  hairBase: '#6BAE4E',
  hairShade: '#3F732B',
  hairLight: '#AEE38D',
  bangsKind: 'spiky_sport',
  sideLockLen: 10,
  backHairKind: 'pixie',
  backHairLen: 12,
  volume: 1.05,
  accessory: 'none',
  accessoryColor: '#3A7C54',
  isMale: false,
} as const;

function drawMeiBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { profile, hairColors, delayedHair, coverFace } = args;
  const c0 = delayedHair.c0;
  const c1 = delayedHair.c1;

  ctx.save();
  ctx.rotate(c0 * 0.2);

  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    profile.accessoryColor
  );

  // Energetic choppy pixie nape feathers
  drawTaperedLock(ctx, {
    x0: -8.6,
    y0: 1.8,
    tipX: -12.6 + c1 * 1.4,
    tipY: 5.4,
    baseWidth: 3.4,
    bendX: -1.4,
    bendY: 0.8,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -6.2,
    y0: 5.0,
    tipX: -9.0 + c1 * 1.6,
    tipY: 9.8,
    baseWidth: 3.1,
    bendX: -1.0,
    bendY: 1.2,
    fill: hairColors.shade,
    shadeFill: hairColors.deepShade,
  });

  // Tousled crown cowlick tufts visible from behind & profile
  drawTaperedLock(ctx, {
    x0: -2.4,
    y0: -10.8,
    tipX: -6.6,
    tipY: -15.4,
    baseWidth: 3.4,
    bendX: -1.6,
    bendY: -1.4,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: 0.6,
    y0: -11.0,
    tipX: 3.8,
    tipY: -14.8,
    baseWidth: 3.0,
    bendX: 1.4,
    bendY: -1.2,
    fill: hairColors.base,
  });

  if (coverFace) {
    drawLushCrownCap(ctx, hairColors, { volume: profile.volume, isMale: profile.isMale });
  }

  ctx.restore();
}

function drawMeiFrontHairAndExtras(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { profile, isBackTurn, hairColors } = args;

  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.42,
    cheekTintColor: '#F6A594',
    cheekTintAlpha: 0.2,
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

  // Signature leaf-green crown cowlick tufts & energetic brow feather
  drawTaperedLock(ctx, {
    x0: -1.6,
    y0: -11.2,
    tipX: -5.6,
    tipY: -15.6,
    baseWidth: 3.2,
    bendX: -1.2,
    bendY: -1.6,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: 1.6,
    y0: -10.8,
    tipX: 5.2,
    tipY: -14.0,
    baseWidth: 2.6,
    bendX: 1.4,
    bendY: -0.8,
    fill: hairColors.base,
  });
}

function drawMeiTorsoOutfit(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { torsoLen, waistX, waistHalf, hem, jerseyBase, jerseyAccent, shortsBase } = args;
  const forest = resolveSigColor(jerseyAccent, '#4CC488', '#3A7C54');
  const shortGreen = resolveSigColor(shortsBase, '#27453A', '#264738');

  drawLinelessTorsoBase(ctx, args, {
    baseColor: jerseyBase,
    drawInsideClip: (c) => {
      // Crisp vertical forest-green side rib stripes
      c.fillStyle = forest;
      c.beginPath();
      c.moveTo(-waistHalf + waistX - 1.2, -torsoLen + 8.0);
      c.lineTo(-waistHalf + waistX + 1.4, -torsoLen + 8.0);
      c.quadraticCurveTo(-waistHalf + waistX + 1.8, -10.0, -waistHalf + waistX + 1.2, hem + 2);
      c.lineTo(-waistHalf + waistX - 1.4, hem + 2);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(waistHalf + waistX - 1.4, -torsoLen + 8.0);
      c.lineTo(waistHalf + waistX + 1.2, -torsoLen + 8.0);
      c.lineTo(waistHalf + waistX + 1.4, hem + 2);
      c.quadraticCurveTo(waistHalf + waistX - 1.2, -10.0, waistHalf + waistX - 1.4, -torsoLen + 8.0);
      c.closePath();
      c.fill();

      // Forest-green crew-neck collar ring
      c.fillStyle = forest;
      c.beginPath();
      c.ellipse(0.3, -torsoLen + 0.5, 4.9, 2.5, 0, 0, Math.PI);
      c.fill();

      c.fillStyle = args.skinTones.base;
      c.beginPath();
      c.ellipse(0.3, -torsoLen + 0.2, 3.4, 1.35, 0, 0, Math.PI);
      c.fill();
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: forest,
    offsetX: 0.9,
    offsetY: 0.2,
  });

  drawAthleticShortsBase(ctx, args, {
    baseColor: shortGreen,
  });
}

function drawMeiArmAndSleeve(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const forest = resolveSigColor(args.jerseyAccent, '#4CC488', '#3A7C54');
  const wristGreen = resolveSigColor(args.accessoryColor, '#4CC488', '#3E8258');
  const bandFill = args.isBack ? deriveGarmentShade(wristGreen, 1) : wristGreen;
  const bandShade = deriveGarmentShade(wristGreen, 2);

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      drawLinelessSleeveCap(c, m, {
        length: 8.2,
        baseColor: args.jerseyBase,
        trimColor: forest,
        trimHeight: 1.45,
      });
    },
    drawWristAccessory: (c, m) => {
      // Forest-green athletic wristbands on both wrists (PNG detail)
      const bandTop = m.foreArmLen - 3.6;
      const bandH = 3.0;
      const w = m.wristHalf + 0.45;
      c.fillStyle = bandFill;
      c.beginPath();
      c.roundRect(-w, bandTop, w * 2, bandH, 0.55);
      c.fill();

      c.fillStyle = bandShade;
      c.beginPath();
      c.roundRect(-w, bandTop, w * 0.72, bandH, 0.45);
      c.fill();
    },
  });
}

function drawMeiLegAndFootwear(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const forest = resolveSigColor(args.jerseyAccent, '#4CC488', '#3A7C54');
  const shortGreen = resolveSigColor(args.shortsBase, '#27453A', '#264738');

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'athletic_fitted',
      baseColor: shortGreen,
      trimColor: '',
      length: 10.4,
    },
    drawThighOverlay: (c) => {
      // Crisp white vertical outer side stripe on forest-green spandex shorts
      c.fillStyle = args.isBack ? '#CBD5E1' : '#FFFFFF';
      c.beginPath();
      c.moveTo(4.0, -0.5);
      c.lineTo(5.8, -0.2);
      c.lineTo(6.3, 10.0);
      c.lineTo(4.5, 9.7);
      c.closePath();
      c.fill();
    },
    kneePad: {
      style: 'compact',
      baseColor: '#343946',
    },
    sock: {
      style: 'ankle',
      baseColor: '#FAF9F5',
      bands: [],
    },
    shoe: {
      style: 'speed_runner',
      upperColor: '#FFFFFF',
      wingColor: forest,
      soleColor: forest,
      toeCapColor: forest,
      heelTabColor: forest,
    },
  });
}

// ============================================================================
// 5. HARU (S #5 — Aoba High)
// PNG Ref: haru_66f9b462_df545725.png | SVG: haru/layers.svg
// ============================================================================

const HARU_PROFILE = {
  id: 'haru',
  hairBase: '#CC805E',
  hairShade: '#8E4E35',
  hairLight: '#F4B898',
  bangsKind: 'split_part',
  sideLockLen: 16,
  backHairKind: 'bob',
  backHairLen: 17,
  volume: 1.08,
  accessory: 'hairpin',
  accessoryColor: '#4BA89E',
  isMale: false,
} as const;

function drawHaruBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { profile, hairColors, delayedHair, coverFace } = args;
  const c0 = delayedHair.c0;

  ctx.save();
  ctx.rotate(c0 * 0.2);

  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    profile.accessoryColor
  );

  // Soft inward-curling chin-length bob roundness at nape
  ctx.fillStyle = hairColors.shade;
  ctx.beginPath();
  ctx.moveTo(-9.4, 5.2);
  ctx.quadraticCurveTo(-5.2, 13.0, 3.6, 12.0);
  ctx.quadraticCurveTo(-0.4, 9.6, -6.8, 4.8);
  ctx.closePath();
  ctx.fill();

  if (coverFace) {
    drawLushCrownCap(ctx, hairColors, { volume: profile.volume, isMale: profile.isMale });
  }

  ctx.restore();
}

function drawHaruFrontHairAndExtras(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { profile, isBackTurn, hairColors, accentColor } = args;
  const pinColor = resolveSigColor(
    accentColor || args.data.accessoryColor,
    '#48B8D0',
    HARU_PROFILE.accessoryColor
  );

  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.38,
    cheekTintColor: '#F59E8C',
    cheekTintAlpha: 0.28,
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

  // Soft inward-curling terracotta cheek-framing tendril
  drawTaperedLock(ctx, {
    x0: -2.2,
    y0: -4.2,
    tipX: 0.8,
    tipY: 11.4,
    baseWidth: 2.8,
    bendX: -1.6,
    bendY: 2.2,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });

  // Seafoam-teal rectangular hairpin clipped diagonally on side of crown
  ctx.save();
  ctx.translate(0.4, -6.4);
  ctx.rotate(-0.42);
  ctx.fillStyle = deriveGarmentShade(pinColor, 2);
  ctx.beginPath();
  ctx.roundRect(-2.1, -0.75, 4.2, 1.55, 0.45);
  ctx.fill();
  ctx.fillStyle = pinColor;
  ctx.beginPath();
  ctx.roundRect(-2.0, -0.9, 4.0, 1.35, 0.4);
  ctx.fill();
  ctx.fillStyle = mixHex(pinColor, '#FFFFFF', 0.65);
  ctx.beginPath();
  ctx.roundRect(-1.4, -0.55, 2.6, 0.42, 0.2);
  ctx.fill();
  ctx.restore();
}

function drawHaruTorsoOutfit(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { torsoLen, waistX, waistHalf, hem, isBackTurn, jerseyBase, jerseyAccent, shortsBase } = args;
  const teal = resolveSigColor(jerseyAccent, '#48B8D0', '#3C8B7B');
  const shortGreen = resolveSigColor(shortsBase, '#27453A', '#264738');

  drawLinelessTorsoBase(ctx, args, {
    baseColor: jerseyBase,
    drawInsideClip: (c) => {
      // Teal-green vertical side seam stripes
      c.fillStyle = teal;
      c.beginPath();
      c.moveTo(-waistHalf + waistX - 1.2, -torsoLen + 8.0);
      c.lineTo(-waistHalf + waistX + 1.2, -torsoLen + 8.0);
      c.quadraticCurveTo(-waistHalf + waistX + 1.5, -10.0, -waistHalf + waistX + 1.0, hem + 2);
      c.lineTo(-waistHalf + waistX - 1.4, hem + 2);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(waistHalf + waistX - 1.2, -torsoLen + 8.0);
      c.lineTo(waistHalf + waistX + 1.2, -torsoLen + 8.0);
      c.lineTo(waistHalf + waistX + 1.4, hem + 2);
      c.quadraticCurveTo(waistHalf + waistX - 1.0, -10.0, waistHalf + waistX - 1.2, -torsoLen + 8.0);
      c.closePath();
      c.fill();

      // Full-length center silver-gray zipper track + metal pull tab (front only!)
      if (!isBackTurn) {
        c.fillStyle = '#9BA7B4';
        c.beginPath();
        c.roundRect(-0.55, -torsoLen + 2.0, 1.35, torsoLen + hem, 0.35);
        c.fill();

        c.fillStyle = '#CBD5E1';
        c.beginPath();
        c.roundRect(-0.2, -torsoLen + 2.0, 0.5, torsoLen + hem, 0.2);
        c.fill();

        // Metal zipper pull tab at upper chest
        c.fillStyle = '#64748B';
        c.beginPath();
        c.roundRect(-0.7, -torsoLen + 5.2, 1.65, 2.2, 0.45);
        c.fill();
      }

      // Fold-over teal-green polo collar
      c.fillStyle = teal;
      c.beginPath();
      if (!isBackTurn) {
        c.moveTo(-4.9, -torsoLen - 1.2);
        c.lineTo(-3.4, -torsoLen + 4.4);
        c.lineTo(0.2, -torsoLen + 2.4);
        c.lineTo(3.8, -torsoLen + 4.4);
        c.lineTo(5.1, -torsoLen - 1.2);
      } else {
        c.ellipse(0.2, -torsoLen + 0.8, 4.8, 2.4, 0, 0, Math.PI);
      }
      c.closePath();
      c.fill();
    },
  });

  // Number #5 sits clear of the center zipper on chest, or centered/enlarged on back when isBackTurn
  drawJerseyNumber(ctx, args, {
    fillColor: teal,
    offsetX: 4.8,
    offsetY: -0.4,
    fontSize: isBackTurn ? 10.6 : 8.0,
  });

  drawAthleticShortsBase(ctx, args, {
    baseColor: shortGreen,
    trimColor: '#FFFFFF',
  });
}

function drawHaruArmAndSleeve(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const teal = resolveSigColor(args.jerseyAccent, '#48B8D0', '#3C8B7B');

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      drawLinelessSleeveCap(c, m, {
        length: 8.4,
        baseColor: args.jerseyBase,
        trimColor: teal,
        trimHeight: 1.45,
      });
    },
  });
}

function drawHaruLegAndFootwear(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const teal = resolveSigColor(args.jerseyAccent, '#48B8D0', '#3C8B7B');
  const shortGreen = resolveSigColor(args.shortsBase, '#27453A', '#264738');

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'athletic_fitted',
      baseColor: shortGreen,
      trimColor: '#FFFFFF',
      length: 10.4,
    },
    drawThighOverlay: (c) => {
      // Crisp white curved side-seam piping connecting to rounded bottom hem trim
      c.strokeStyle = args.isBack ? '#CBD5E1' : '#FFFFFF';
      c.lineWidth = 0.85;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(4.8, -0.5);
      c.quadraticCurveTo(5.6, 5.2, 5.8, 8.6);
      c.stroke();
    },
    kneePad: {
      style: 'padded_pro',
      baseColor: '#363B48',
    },
    sock: {
      style: 'crew',
      baseColor: '#FAF9F5',
      bands: [], // Clean solid white crew socks per PNG
    },
    shoe: {
      style: 'low_court',
      upperColor: '#FFFFFF',
      wingColor: teal,
      soleColor: teal,
      heelTabColor: teal,
    },
  });
}

// ============================================================================
// 6. TOMA (MB #10 — Aoba High)
// PNG Ref: toma_3d7b455b_7bc4d3b8.png | SVG: toma/layers.svg
// ============================================================================

const TOMA_PROFILE = {
  id: 'toma',
  hairBase: '#33574D',
  hairShade: '#1D332D',
  hairLight: '#659688',
  bangsKind: 'swept_side',
  sideLockLen: 15,
  backHairKind: 'bob',
  backHairLen: 22,
  volume: 1.15,
  accessory: 'headband',
  accessoryColor: '#4FA86E',
  isMale: false,
} as const;

function drawTomaBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { profile, hairColors, delayedHair, coverFace } = args;
  const headbandColor = resolveSigColor(
    args.data.accessoryColor,
    '#3A8F6B',
    TOMA_PROFILE.accessoryColor
  );
  const c0 = delayedHair.c0;
  const c1 = delayedHair.c1;

  ctx.save();
  ctx.rotate(c0 * 0.22);

  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    headbandColor
  );

  // Shaggy layered wolf-cut outward-flicked nape feathers
  drawTaperedLock(ctx, {
    x0: -9.4,
    y0: 4.8,
    tipX: -13.4 + c1 * 2.0,
    tipY: 9.8,
    baseWidth: 3.4,
    bendX: -2.0,
    bendY: 1.0,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -7.4,
    y0: 9.2,
    tipX: -12.2 + c1 * 2.5,
    tipY: 15.8,
    baseWidth: 3.5,
    bendX: -2.0,
    bendY: 1.5,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -3.2,
    y0: 11.4,
    tipX: -6.4 + c1 * 2.2,
    tipY: 17.6,
    baseWidth: 3.2,
    bendX: -1.4,
    bendY: 1.4,
    fill: hairColors.shade,
    shadeFill: hairColors.deepShade,
  });

  if (coverFace) {
    drawLushCrownCap(ctx, hairColors, { volume: profile.volume, isMale: profile.isMale });

    // Medium-green athletic headband wrapping cleanly across back of skull
    ctx.strokeStyle = headbandColor;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-1.2, -3.2, 9.6, -Math.PI * 0.86, -Math.PI * 0.14);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTomaFrontHairAndExtras(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { profile, isBackTurn, hairColors, accentColor } = args;
  const headbandColor = resolveSigColor(
    accentColor || args.data.accessoryColor,
    '#3A8F6B',
    TOMA_PROFILE.accessoryColor
  );

  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.44,
    cheekTintColor: '#F39E8C',
    cheekTintAlpha: 0.18,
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

  // Medium-green athletic headband fitted cleanly across the upgraded crown
  ctx.fillStyle = deriveGarmentShade(headbandColor, 2);
  ctx.beginPath();
  ctx.moveTo(-9.6, -5.8);
  ctx.quadraticCurveTo(-0.4, -10.8, 7.6, -6.0);
  ctx.lineTo(7.1, -4.1);
  ctx.quadraticCurveTo(-0.4, -8.5, -9.2, -3.9);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = headbandColor;
  ctx.beginPath();
  ctx.moveTo(-9.6, -6.0);
  ctx.quadraticCurveTo(-0.4, -11.0, 7.6, -6.2);
  ctx.lineTo(7.3, -4.6);
  ctx.quadraticCurveTo(-0.4, -9.0, -9.2, -4.4);
  ctx.closePath();
  ctx.fill();

  // Signature shaggy wolf-cut locks layering OVER the green headband + tousled crown tuft
  drawTaperedLock(ctx, {
    x0: -2.0,
    y0: -9.8,
    tipX: 8.6,
    tipY: -1.0,
    baseWidth: 3.4,
    bendX: 3.2,
    bendY: -2.2,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -3.2,
    y0: -8.8,
    tipX: 4.8,
    tipY: 1.6,
    baseWidth: 3.0,
    bendX: 1.8,
    bendY: -1.4,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -5.6,
    y0: -2.2,
    tipX: -0.2,
    tipY: 12.6,
    baseWidth: 3.4,
    bendX: -2.2,
    bendY: 3.0,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -1.6,
    y0: -11.6,
    tipX: -5.8,
    tipY: -15.0,
    baseWidth: 3.0,
    bendX: -1.2,
    bendY: -1.4,
    fill: hairColors.base,
  });
}

function drawTomaTorsoOutfit(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { torsoLen, waistX, waistHalf, hem, shL, shR, jerseyBase, jerseyAccent, shortsBase } = args;
  const forest = resolveSigColor(jerseyAccent, '#3A8F6B', '#2B6348');
  const shortGreen = resolveSigColor(shortsBase, '#27453A', '#264738');

  drawLinelessTorsoBase(ctx, args, {
    baseColor: jerseyBase,
    drawInsideClip: (c) => {
      // Bold forest-green raglan shoulder panels (PNG sleeveless cut)
      c.fillStyle = forest;
      c.beginPath();
      c.moveTo(shL - 1.5, -torsoLen - 2);
      c.lineTo(-3.2, -torsoLen - 2);
      c.quadraticCurveTo(shL + 2.8, -torsoLen + 4.5, shL - 1.2, -torsoLen + 8.5);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR + 1.5, -torsoLen - 2);
      c.lineTo(3.2, -torsoLen - 2);
      c.quadraticCurveTo(shR - 2.8, -torsoLen + 4.5, shR + 1.2, -torsoLen + 8.5);
      c.closePath();
      c.fill();

      // Forest-green armhole piping continuing down into vertical side seam stripes
      c.fillStyle = forest;
      c.beginPath();
      c.moveTo(-waistHalf + waistX - 1.2, -torsoLen + 7.5);
      c.lineTo(-waistHalf + waistX + 1.2, -torsoLen + 7.5);
      c.quadraticCurveTo(-waistHalf + waistX + 1.4, -10.0, -waistHalf + waistX + 1.0, hem + 2);
      c.lineTo(-waistHalf + waistX - 1.4, hem + 2);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(waistHalf + waistX - 1.2, -torsoLen + 7.5);
      c.lineTo(waistHalf + waistX + 1.2, -torsoLen + 7.5);
      c.lineTo(waistHalf + waistX + 1.4, hem + 2);
      c.quadraticCurveTo(waistHalf + waistX - 1.0, -10.0, waistHalf + waistX - 1.2, -torsoLen + 7.5);
      c.closePath();
      c.fill();

      c.strokeStyle = forest;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(shL + 0.5, -torsoLen + 1.2);
      c.quadraticCurveTo(shL - 1.2, -torsoLen + 6.5, shL + 1.6, -torsoLen + 9.8);
      c.moveTo(shR - 0.5, -torsoLen + 1.2);
      c.quadraticCurveTo(shR + 1.2, -torsoLen + 6.5, shR - 1.6, -torsoLen + 9.8);
      c.stroke();

      // Forest-green crew-neck collar ring
      c.fillStyle = forest;
      c.beginPath();
      c.ellipse(0.3, -torsoLen + 0.5, 4.9, 2.5, 0, 0, Math.PI);
      c.fill();

      c.fillStyle = args.skinTones.base;
      c.beginPath();
      c.ellipse(0.3, -torsoLen + 0.2, 3.4, 1.35, 0, 0, Math.PI);
      c.fill();
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: forest,
    offsetX: 1.0,
    offsetY: 0.2,
  });

  drawAthleticShortsBase(ctx, args, {
    baseColor: shortGreen,
  });
}

function drawTomaArmAndSleeve(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  // Sleeveless raglan top: clean bare athletic arms
  drawLinelessArmBase(ctx, args);
}

function drawTomaLegAndFootwear(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const forest = resolveSigColor(args.jerseyAccent, '#3A8F6B', '#2B6348');
  const shortGreen = resolveSigColor(args.shortsBase, '#27453A', '#264738');

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'athletic_fitted',
      baseColor: shortGreen,
      trimColor: '',
      length: 10.6,
    },
    drawThighOverlay: (c) => {
      // Bold crisp white vertical outer side stripe on forest-green shorts
      c.fillStyle = args.isBack ? '#CBD5E1' : '#FFFFFF';
      c.beginPath();
      c.moveTo(3.8, -0.5);
      c.lineTo(5.8, -0.2);
      c.lineTo(6.3, 10.2);
      c.lineTo(4.3, 9.9);
      c.closePath();
      c.fill();
    },
    kneePad: {
      style: 'sleeve_guard',
      baseColor: '#363B47',
    },
    sock: {
      style: 'crew',
      baseColor: '#FAF9F5',
      bands: [], // Solid white crew socks per PNG
    },
    shoe: {
      style: 'high_ankle',
      upperColor: '#FFFFFF',
      wingColor: forest,
      soleColor: forest,
      heelTabColor: forest,
    },
  });
}

export const AOBA_LINELESS_SPECS: Record<'mei' | 'haru' | 'toma', LinelessCharacterRenderSpec> = {
  mei: {
    id: 'mei',
    profile: MEI_PROFILE,
    drawBackHair: drawMeiBackHair,
    drawFrontHairAndExtras: drawMeiFrontHairAndExtras,
    drawTorsoOutfit: drawMeiTorsoOutfit,
    drawArmAndSleeve: drawMeiArmAndSleeve,
    drawLegAndFootwear: drawMeiLegAndFootwear,
  },
  haru: {
    id: 'haru',
    profile: HARU_PROFILE,
    drawBackHair: drawHaruBackHair,
    drawFrontHairAndExtras: drawHaruFrontHairAndExtras,
    drawTorsoOutfit: drawHaruTorsoOutfit,
    drawArmAndSleeve: drawHaruArmAndSleeve,
    drawLegAndFootwear: drawHaruLegAndFootwear,
  },
  toma: {
    id: 'toma',
    profile: TOMA_PROFILE,
    drawBackHair: drawTomaBackHair,
    drawFrontHairAndExtras: drawTomaFrontHairAndExtras,
    drawTorsoOutfit: drawTomaTorsoOutfit,
    drawArmAndSleeve: drawTomaArmAndSleeve,
    drawLegAndFootwear: drawTomaLegAndFootwear,
  },
};

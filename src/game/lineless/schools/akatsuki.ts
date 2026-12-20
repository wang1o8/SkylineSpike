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

type AkatsukiId = 'kaede' | 'hinata' | 'renka';

const KAEDE_PROFILE: LinelessCharacterProfile = {
  id: 'kaede',
  hairBase: '#C84B31',
  hairShade: '#8A2818',
  hairLight: '#F28E70',
  bangsKind: 'swept_side',
  sideLockLen: 16,
  backHairKind: 'bob',
  backHairLen: 22,
  volume: 1.25,
  accessory: 'none',
  accessoryColor: '#D64830',
  isMale: false,
};

const HINATA_PROFILE: LinelessCharacterProfile = {
  id: 'hinata',
  hairBase: '#EB9434',
  hairShade: '#AD5A16',
  hairLight: '#FFD27A',
  bangsKind: 'feathered',
  sideLockLen: 16,
  backHairKind: 'high_bun',
  backHairLen: 14,
  volume: 1.15,
  accessory: 'ribbon',
  accessoryColor: '#C9382E',
  isMale: false,
};

const RENKA_PROFILE: LinelessCharacterProfile = {
  id: 'renka',
  hairBase: '#8A2835',
  hairShade: '#52151D',
  hairLight: '#C45A68',
  bangsKind: 'spiky_sport',
  sideLockLen: 10,
  backHairKind: 'pixie',
  backHairLen: 12,
  volume: 1.05,
  accessory: 'none',
  accessoryColor: '#B83028',
  isMale: false,
};

// ============================================================================
// Shared Akatsuki Helpers
// ============================================================================

function resolveBackAccessoryColor(args: LinelessBackHairArgs): string {
  const defaultApp = APPEARANCE_BY_ID[args.profile.id];
  const accentOverridden =
    defaultApp !== undefined &&
    Boolean(args.app.palette.accent) &&
    args.app.palette.accent.toUpperCase() !== defaultApp.palette.accent.toUpperCase();
  if (accentOverridden) {
    return args.app.palette.accent;
  }
  return args.profile.accessoryColor || args.data.accessoryColor;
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
  hairColors: LinelessHairColors,
  volume: number = 1.0,
  isMale: boolean = false
): void {
  drawLushCrownCap(ctx, hairColors, { volume, isMale });

  ctx.fillStyle = hairColors.shade;
  ctx.beginPath();
  ctx.ellipse(-1.2, 2.2, 8.6, 6.0, 0, 0, Math.PI);
  ctx.fill();
}

function drawAkatsukiChestFlame(
  ctx: CanvasRenderingContext2D,
  args: LinelessTorsoArgs,
  flamePrimary: string,
  flameGold: string
): void {
  const { shL, shR, torsoLen, waistX, waistHalf, hem } = args;
  // Sweeping side flame tongues climbing from lower hem toward underarms
  ctx.fillStyle = flamePrimary;
  ctx.beginPath();
  ctx.moveTo(shL + 1.2, -torsoLen + 7.2);
  ctx.quadraticCurveTo(-5.2 + waistX * 0.4, -20.5, -waistHalf + waistX + 2.8, -11.5);
  ctx.quadraticCurveTo(-waistHalf + waistX + 0.5, -5.0, -waistHalf - 2.5, hem + 0.5);
  ctx.lineTo(-14, hem + 1);
  ctx.lineTo(-14, -torsoLen + 4);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(shR - 1.2, -torsoLen + 7.8);
  ctx.quadraticCurveTo(6.5 + waistX * 0.4, -20.2, waistHalf + waistX - 2.6, -11.2);
  ctx.quadraticCurveTo(waistHalf + waistX - 0.5, -4.8, waistHalf + 2.6, hem + 0.5);
  ctx.lineTo(14, hem + 1);
  ctx.lineTo(14, -torsoLen + 4);
  ctx.closePath();
  ctx.fill();

  // Sharp golden-amber inner flame highlights along the edges
  ctx.fillStyle = flameGold;
  ctx.beginPath();
  ctx.moveTo(-waistHalf + waistX + 2.8, -11.5);
  ctx.quadraticCurveTo(-4.0 + waistX * 0.4, -18.5, shL + 2.6, -torsoLen + 8.6);
  ctx.quadraticCurveTo(-3.2 + waistX * 0.4, -16.8, -waistHalf + waistX + 3.9, -10.4);
  ctx.quadraticCurveTo(-waistHalf + waistX + 2.2, -4.5, -waistHalf - 0.2, hem + 0.5);
  ctx.lineTo(-waistHalf - 1.4, hem + 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(waistHalf + waistX - 2.6, -11.2);
  ctx.quadraticCurveTo(5.0 + waistX * 0.4, -18.0, shR - 2.6, -torsoLen + 9.0);
  ctx.quadraticCurveTo(4.2 + waistX * 0.4, -16.5, waistHalf + waistX - 3.7, -10.2);
  ctx.quadraticCurveTo(waistHalf + waistX - 2.0, -4.5, waistHalf + 0.3, hem + 0.5);
  ctx.lineTo(waistHalf + 1.5, hem + 0.5);
  ctx.closePath();
  ctx.fill();
}

function drawGoldChevronMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
  scale: number = 1
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - 1.5 * scale, cy - 0.6 * scale);
  ctx.lineTo(cx, cy + 0.9 * scale);
  ctx.lineTo(cx + 1.5 * scale, cy - 0.6 * scale);
  ctx.lineTo(cx + 0.75 * scale, cy - 0.6 * scale);
  ctx.lineTo(cx, cy + 0.15 * scale);
  ctx.lineTo(cx - 0.75 * scale, cy - 0.6 * scale);
  ctx.closePath();
  ctx.fill();
}

// ============================================================================
// 1. KAEDE (S · Akatsuki WS #20)
// Copper-red wavy medium bob, crimson choker, white 3/4 raglan jersey w/ double orange forearm stripes,
// maroon shorts w/ flame side chevron, maroon knee pads w/ gold chevron, white striped flame socks.
// ============================================================================

function drawKaedeBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { coverFace, delayedHair, hairColors, profile } = args;
  const sway = delayedHair.c1 * 3.4;
  const curl = delayedHair.c2 * 4.6;
  const accessoryColor = resolveBackAccessoryColor(args);

  // Lush organic wavy bob silhouette
  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    accessoryColor
  );

  // Signature outward-curling copper-red wavy bob clusters
  const waveClusters = [
    { x0: -7.4, y0: 2.2, tipX: -14.2 + curl * 0.8, tipY: 12.6, w: 5.0, bx: -3.8, by: 2.6 },
    { x0: -5.8, y0: 6.8, tipX: -11.2 + curl * 0.9, tipY: 18.4, w: 4.6, bx: -3.0, by: 3.2 },
    { x0: -1.8, y0: 7.4, tipX: -4.8 + curl * 0.7, tipY: 18.8, w: 4.2, bx: -1.6, by: 2.4 },
    { x0: 3.2, y0: 6.4, tipX: 6.2 + sway * 0.55, tipY: 17.4, w: 4.2, bx: 2.4, by: 2.4 },
  ];
  for (const wv of waveClusters) {
    drawTaperedLock(ctx, {
      x0: wv.x0,
      y0: wv.y0,
      tipX: wv.tipX,
      tipY: wv.tipY,
      baseWidth: wv.w,
      bendX: wv.bx,
      bendY: wv.by,
      fill: hairColors.base,
      shadeFill: hairColors.shade,
    });
  }

  if (coverFace) {
    drawBackTurnRearHairDome(ctx, hairColors, profile.volume, profile.isMale);
  }
}

function drawKaedeFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors, profile } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.36,
    cheekTintColor: '#E86B4A',
    cheekTintAlpha: 0.18,
  });

  if (isBackTurn) {
    drawBackTurnRearHairDome(ctx, hairColors, profile.volume, profile.isMale);
    return;
  }

  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Playful outward-curling copper side-wave accent + swept crown cowlick
  drawTaperedLock(ctx, {
    x0: -6.2,
    y0: -3.8,
    tipX: -9.2,
    tipY: 11.4,
    baseWidth: 3.6,
    bendX: -2.8,
    bendY: 2.8,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -1.2,
    y0: -11.2,
    tipX: -7.4,
    tipY: -12.4,
    baseWidth: 2.6,
    bendX: 1.0,
    bendY: -2.6,
    fill: hairColors.light,
  });

  // Small gold hoop earring anchored cleanly on tucked ear lobe
  ctx.fillStyle = '#F2C15A';
  ctx.beginPath();
  ctx.arc(-3.6, 4.5, 0.9, 0, Math.PI * 2);
  ctx.fill();
}

function drawKaedeTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { shL, shR, torsoLen, twistPx, isBackTurn, skinTones } = args;
  const u = getUniformPalette(args);
  const flameOrange = u.jerseyAccent;
  const flameGold = '#F5A638';
  const maroon = u.shortsBase;

  drawLinelessTorsoBase(ctx, args, {
    baseColor: u.jerseyBase,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    neckOpts: {
      chokerColor: '#B83828',
      chokerTrimColor: isBackTurn ? undefined : '#F2C15A',
    },
    drawInsideClip: (c) => {
      // Sweeping Akatsuki side flame streaks
      drawAkatsukiChestFlame(c, args, flameOrange, flameGold);

      // Wide orange-red collar & raglan shoulder yoke bands
      c.fillStyle = flameOrange;
      c.beginPath();
      c.moveTo(shL + 0.5, -torsoLen + 0.6);
      c.quadraticCurveTo(0, -torsoLen + 4.8, shR - 0.5, -torsoLen + 0.6);
      c.lineTo(shR - 0.5, -torsoLen + 2.8);
      c.quadraticCurveTo(0, -torsoLen + 7.0, shL + 0.5, -torsoLen + 2.8);
      c.closePath();
      c.fill();

      // Raglan shoulder seam lines
      c.fillStyle = deriveGarmentShade(flameOrange, 1);
      c.beginPath();
      c.moveTo(shL + 2.8, -torsoLen + 2.4);
      c.quadraticCurveTo(-5.2, -29.0, -7.8, -24.5);
      c.lineTo(-6.6, -24.2);
      c.quadraticCurveTo(-4.2, -28.2, shL + 3.8, -torsoLen + 2.6);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR - 2.8, -torsoLen + 2.4);
      c.quadraticCurveTo(5.6, -29.0, 8.2, -24.5);
      c.lineTo(7.0, -24.2);
      c.quadraticCurveTo(4.6, -28.2, shR - 3.8, -torsoLen + 2.6);
      c.closePath();
      c.fill();

      if (!isBackTurn) {
        // Wide athletic boat/scoop neck skin cutout
        const nx = twistPx * 0.25;
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(nx - 4.2, -torsoLen - 0.5);
        c.quadraticCurveTo(nx + 0.8, -torsoLen + 4.4, nx + 5.0, -torsoLen - 0.5);
        c.closePath();
        c.fill();
      }
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: maroon,
    outlineColor: null,
  });

  // Dark maroon shorts pelvis bridge with white bottom edge trim
  drawAthleticShortsBase(ctx, args, {
    baseColor: maroon,
    waistbandColor: deriveGarmentShade(maroon, 2),
  });
}

function drawKaedeArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const orange = args.isBack ? deriveGarmentShade(u.jerseyAccent, 1) : u.jerseyAccent;
  const sleeveWhite = args.isBack ? u.jerseyShade1 : u.jerseyBase;

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      // 3/4 raglan upper sleeve: white with orange shoulder crest
      drawLinelessSleeveCap(c, m, {
        length: m.upperArmLen + 0.5,
        baseColor: sleeveWhite,
        shadeColor: u.jerseyShade2,
        cuffFlare: 0.45,
      });
      // Orange top shoulder band
      c.fillStyle = orange;
      c.beginPath();
      c.arc(0, 0, m.shHalf + 0.45, Math.PI * 1.1, Math.PI * 1.9, false);
      c.lineTo(m.shHalf - 0.4, 2.2);
      c.lineTo(-m.shHalf + 0.4, 2.2);
      c.closePath();
      c.fill();
    },
    drawForearmOverlay: (c, m) => {
      // 3/4 sleeve covers upper 55% of forearm with DOUBLE orange stripes + solid orange cuff!
      const sleeveEnd = m.foreArmLen * 0.54;
      const topW = m.foreTopHalf + 0.5;
      const botW = m.foreTopHalf - 0.1;

      c.fillStyle = sleeveWhite;
      c.beginPath();
      c.moveTo(-topW, -0.5);
      c.lineTo(topW, -0.5);
      c.lineTo(botW, sleeveEnd);
      c.lineTo(-botW, sleeveEnd);
      c.closePath();
      c.fill();

      c.fillStyle = u.jerseyShade2;
      c.beginPath();
      c.moveTo(-topW, -0.5);
      c.lineTo(-0.4, -0.5);
      c.lineTo(-0.6, sleeveEnd);
      c.lineTo(-botW, sleeveEnd);
      c.closePath();
      c.fill();

      // Double orange stripes + cuff band
      const stripes = [
        { y: sleeveEnd - 5.0, h: 1.15 },
        { y: sleeveEnd - 3.2, h: 1.15 },
        { y: sleeveEnd - 1.5, h: 1.55 },
      ];
      c.fillStyle = orange;
      for (const st of stripes) {
        c.beginPath();
        c.roundRect(-botW - 0.1, st.y, (botW + 0.1) * 2, st.h, 0.35);
        c.fill();
      }
    },
  });
}

function drawKaedeLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const maroon = u.shortsBase;
  const orange = u.jerseyAccent;
  const gold = '#F5A638';
  const white = '#F7F3F2';

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'athletic_fitted',
      baseColor: maroon,
      trimColor: white,
      length: 11.4,
    },
    drawThighOverlay: (c) => {
      // Bold orange-gold flame chevron on outer thigh of shorts
      c.fillStyle = args.isBack ? deriveGarmentShade(orange, 1) : orange;
      c.beginPath();
      c.moveTo(2.4, 0.2);
      c.lineTo(6.3, 1.0);
      c.lineTo(6.0, 9.6);
      c.lineTo(3.2, 6.2);
      c.closePath();
      c.fill();

      c.fillStyle = args.isBack ? deriveGarmentShade(gold, 1) : gold;
      c.beginPath();
      c.moveTo(2.6, 0.5);
      c.lineTo(3.9, 0.8);
      c.lineTo(3.8, 6.8);
      c.lineTo(2.9, 5.8);
      c.closePath();
      c.fill();
    },
    sock: {
      style: 'knee_high',
      baseColor: white,
      bands: [
        { offsetY: 1.4, height: 1.35, color: orange },
        { offsetY: 3.6, height: 1.35, color: orange },
      ],
    },
    drawShinOverlay: (c) => {
      // Flame tongue curving down outer white sock
      c.fillStyle = args.isBack ? deriveGarmentShade(orange, 1) : orange;
      c.beginPath();
      c.moveTo(3.4, args.shinLen * 0.36);
      c.quadraticCurveTo(0.2, args.shinLen * 0.48, -0.8, args.shinLen * 0.64);
      c.quadraticCurveTo(1.2, args.shinLen * 0.5, 3.2, args.shinLen * 0.41);
      c.closePath();
      c.fill();
    },
    kneePad: {
      style: 'compact',
      baseColor: maroon,
      trimColor: gold,
    },
    shoe: {
      style: 'speed_runner',
      upperColor: white,
      wingColor: maroon,
      soleColor: orange,
      toeCapColor: orange,
      heelTabColor: maroon,
    },
  });
}

// ============================================================================
// 2. HINATA (A · Akatsuki S #21)
// Warm amber-orange DOUBLE BUNS + crimson double-tailed ribbon bow, feathered bangs,
// white crew jersey w/ double orange sleeve stripes, maroon curved shorts,
// dark maroon sleeve_guard knee pads, white crew socks w/ double orange bands.
// ============================================================================

function drawHinataBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { coverFace, delayedHair, hairColors, profile } = args;
  const bunColor = hairColors.base;
  const bunShade = hairColors.shade;
  const bunLight = hairColors.light;
  const ribbonCol = resolveBackAccessoryColor(args) || '#C9382E';
  const ribbonShade = deriveGarmentShade(ribbonCol, 2);
  const tailSway = delayedHair.c1 * 0.35;

  // Base organic high-bun rear silhouette
  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    ribbonCol
  );

  // Rear cranium dome drawn BEFORE double buns & ribbon bow so accessories sit cleanly on top in back-turn renders
  if (coverFace) {
    drawBackTurnRearHairDome(ctx, hairColors, profile.volume, profile.isMale);
  }

  // Signature Double Buns!
  const drawBun = (bx: number, by: number, r: number) => {
    ctx.fillStyle = bunShade;
    ctx.beginPath();
    ctx.arc(bx - 0.5, by + 0.6, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bunColor;
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.94, 0, Math.PI * 2);
    ctx.fill();
    drawHairHighlightRibbon(ctx, {
      cx: bx + 0.3,
      cy: by - 0.3,
      rx: r * 0.62,
      ry: r * 0.52,
      startAngle: Math.PI * 1.1,
      endAngle: Math.PI * 1.85,
      thickness: 1.25,
      color: bunLight,
      alpha: 0.85,
    });
  };

  // Far-side bun & near-side bun anchored cleanly to crown
  drawBun(6.2, -9.2, 4.5);
  drawBun(-7.6, -8.2, 5.0);

  // Crimson double-tailed ribbon bow tied around the rear/side bun!
  ctx.save();
  ctx.translate(-8.2, -5.6);
  ctx.rotate(-0.2 + tailSway);
  ctx.fillStyle = ribbonShade;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-5.8, 4.2);
  ctx.lineTo(-3.8, 5.4);
  ctx.lineTo(0.4, 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = ribbonCol;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-4.6, 6.2);
  ctx.lineTo(-2.2, 6.6);
  ctx.lineTo(0.8, 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = ribbonCol;
  ctx.beginPath();
  ctx.ellipse(-2.0, -1.6, 2.5, 1.4, -0.45, 0, Math.PI * 2);
  ctx.ellipse(1.6, -1.0, 2.2, 1.3, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mixHex(ribbonCol, '#FFFFFF', 0.25);
  ctx.beginPath();
  ctx.arc(0, -0.6, 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHinataFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors, profile } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.38,
    cheekTintColor: '#F27D52',
    cheekTintAlpha: 0.24,
  });

  if (isBackTurn) {
    drawBackTurnRearHairDome(ctx, hairColors, profile.volume, profile.isMale);
    return;
  }

  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Cute small top curl anchored smoothly on crown
  drawTaperedLock(ctx, {
    x0: -1.4,
    y0: -11.2,
    tipX: -5.2,
    tipY: -13.2,
    baseWidth: 2.0,
    bendX: 0.6,
    bendY: -2.2,
    fill: hairColors.light,
  });

  // Crimson double-tailed ribbon bow anchored visibly on near-side bun above crown
  const ribbonCol = args.data.accessoryColor || profile.accessoryColor || '#C9382E';
  const ribbonShade = deriveGarmentShade(ribbonCol, 2);
  ctx.save();
  ctx.translate(-8.0, -6.2);
  ctx.rotate(-0.18);
  ctx.fillStyle = ribbonShade;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-5.6, 4.4);
  ctx.lineTo(-3.6, 5.5);
  ctx.lineTo(0.4, 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = ribbonCol;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-4.4, 6.2);
  ctx.lineTo(-2.0, 6.6);
  ctx.lineTo(0.8, 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = ribbonCol;
  ctx.beginPath();
  ctx.ellipse(-2.0, -1.6, 2.5, 1.4, -0.45, 0, Math.PI * 2);
  ctx.ellipse(1.6, -1.0, 2.2, 1.3, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mixHex(ribbonCol, '#FFFFFF', 0.25);
  ctx.beginPath();
  ctx.arc(0, -0.6, 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHinataTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { shL, shR, torsoLen, twistPx, isBackTurn, skinTones } = args;
  const u = getUniformPalette(args);
  const orange = u.jerseyAccent;
  const crimsonFlame = '#D94336';
  const goldFlame = '#F5A638';
  const maroon = u.shortsBase;

  drawLinelessTorsoBase(ctx, args, {
    baseColor: u.jerseyBase,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    drawInsideClip: (c) => {
      drawAkatsukiChestFlame(c, args, crimsonFlame, goldFlame);

      // Crew neck bright orange collar
      c.fillStyle = orange;
      c.beginPath();
      c.moveTo(shL + 1.8, -torsoLen + 0.4);
      c.quadraticCurveTo(0, -torsoLen + 5.8, shR - 1.8, -torsoLen + 0.4);
      c.lineTo(shR - 1.8, -torsoLen + 2.5);
      c.quadraticCurveTo(0, -torsoLen + 7.9, shL + 1.8, -torsoLen + 2.5);
      c.closePath();
      c.fill();

      // Maroon raglan/shoulder piping lines
      c.fillStyle = maroon;
      c.beginPath();
      c.moveTo(shL + 3.0, -torsoLen + 2.2);
      c.quadraticCurveTo(-5.0, -29.0, -7.6, -24.5);
      c.lineTo(-6.7, -24.2);
      c.quadraticCurveTo(-4.2, -28.4, shL + 3.8, -torsoLen + 2.3);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR - 3.0, -torsoLen + 2.2);
      c.quadraticCurveTo(5.4, -29.0, 8.0, -24.5);
      c.lineTo(7.1, -24.2);
      c.quadraticCurveTo(4.6, -28.4, shR - 3.8, -torsoLen + 2.3);
      c.closePath();
      c.fill();

      if (!isBackTurn) {
        const nx = twistPx * 0.25;
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(nx - 3.6, -torsoLen - 0.5);
        c.quadraticCurveTo(nx + 0.4, -torsoLen + 4.4, nx + 4.2, -torsoLen - 0.5);
        c.closePath();
        c.fill();
      }
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: maroon,
    outlineColor: null,
  });

  drawAthleticShortsBase(ctx, args, {
    baseColor: maroon,
    waistbandColor: deriveGarmentShade(maroon, 2),
  });
}

function drawHinataArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const orange = args.isBack ? deriveGarmentShade(u.jerseyAccent, 1) : u.jerseyAccent;
  const sleeveWhite = args.isBack ? u.jerseyShade1 : u.jerseyBase;

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      const capLen = 10.2;
      drawLinelessSleeveCap(c, m, {
        length: capLen,
        baseColor: sleeveWhite,
        shadeColor: u.jerseyShade2,
        trimColor: orange,
        trimHeight: 1.4,
        cuffFlare: 0.6,
      });
      // Double orange stripe near sleeve cuff (from PNG)
      const w = m.shHalf + 0.55;
      c.fillStyle = orange;
      c.beginPath();
      c.roundRect(-w + 0.2, capLen - 3.6, (w - 0.2) * 2, 1.15, 0.35);
      c.fill();
    },
  });
}

function drawHinataLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const maroon = u.shortsBase;
  const orange = u.jerseyAccent;
  const white = '#F7F3F2';

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'athletic_fitted',
      baseColor: maroon,
      trimColor: white,
      length: 10.6,
    },
    drawThighOverlay: (c) => {
      // Curved orange side flame arc on shorts
      c.fillStyle = args.isBack ? deriveGarmentShade(orange, 1) : orange;
      c.beginPath();
      c.moveTo(2.4, 0.2);
      c.quadraticCurveTo(5.8, 3.5, 5.4, 8.8);
      c.lineTo(3.4, 5.5);
      c.closePath();
      c.fill();
    },
    sock: {
      style: 'crew',
      baseColor: white,
      bands: [
        { offsetY: 1.2, height: 1.3, color: orange },
        { offsetY: 3.3, height: 1.3, color: orange },
      ],
    },
    kneePad: {
      style: 'sleeve_guard',
      baseColor: maroon,
      trimColor: white,
    },
    drawShinOverlay: (c) => {
      // Orange diagonal slash on outer knee sleeve guard
      c.fillStyle = args.isBack ? deriveGarmentShade(orange, 1) : orange;
      c.beginPath();
      c.moveTo(-2.5, 3.2);
      c.lineTo(2.8, 4.6);
      c.lineTo(2.6, 5.7);
      c.lineTo(-2.7, 4.3);
      c.closePath();
      c.fill();
    },
    shoe: {
      style: 'low_court',
      upperColor: white,
      wingColor: maroon,
      soleColor: orange,
      toeCapColor: orange,
      heelTabColor: maroon,
    },
  });
}

// ============================================================================
// 3. RENKA (A · Akatsuki MB #22)
// Deep burgundy spiky pixie cut, sleeveless white tank w/ crimson V-neck & side flames,
// crimson wristbands on both wrists, long maroon compression capris past knees w/ flame stripe,
// heavy maroon padded_pro knee pads w/ gold trim, ankle socks, high_ankle sneakers.
// ============================================================================

function drawRenkaBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { coverFace, delayedHair, hairColors, profile } = args;
  const sway = delayedHair.c1 * 1.4;
  const accessoryColor = resolveBackAccessoryColor(args);

  // Organic layered pixie back silhouette
  drawLushBackHairSilhouette(
    ctx,
    hairColors,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    accessoryColor
  );

  // Feathered spiky nape locks
  drawTaperedLock(ctx, {
    x0: -7.4,
    y0: 1.2,
    tipX: -11.2 + sway * 0.5,
    tipY: 6.8,
    baseWidth: 3.4,
    bendX: -1.4,
    bendY: 1.2,
    fill: hairColors.base,
    shadeFill: hairColors.shade,
  });
  drawTaperedLock(ctx, {
    x0: -5.0,
    y0: 3.2,
    tipX: -6.8 + sway * 0.4,
    tipY: 9.8,
    baseWidth: 3.0,
    bendX: -1.0,
    bendY: 1.4,
    fill: hairColors.shade,
  });

  if (coverFace) {
    drawBackTurnRearHairDome(ctx, hairColors, profile.volume, profile.isMale);
    drawTaperedLock(ctx, {
      x0: -4.2,
      y0: -1.0,
      tipX: -7.4 + sway,
      tipY: 7.2,
      baseWidth: 3.2,
      bendX: -1.4,
      bendY: 1.4,
      fill: hairColors.shade,
    });
    drawTaperedLock(ctx, {
      x0: 1.2,
      y0: -0.5,
      tipX: 3.2 + sway,
      tipY: 7.4,
      baseWidth: 3.0,
      bendX: 1.2,
      bendY: 1.4,
      fill: hairColors.shade,
    });
  }
}

function drawRenkaFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors, profile } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.38,
  });

  if (isBackTurn) {
    drawBackTurnRearHairDome(ctx, hairColors, profile.volume, profile.isMale);
    return;
  }

  drawLayeredAnimeBangs(ctx, hairColors, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Tousled burgundy crown tuft
  drawTaperedLock(ctx, {
    x0: -2.0,
    y0: -10.8,
    tipX: -6.8,
    tipY: -12.2,
    baseWidth: 2.4,
    bendX: 0.6,
    bendY: -2.0,
    fill: hairColors.light,
  });
}

function drawRenkaTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { shL, shR, torsoLen, twistPx, isBackTurn, skinTones } = args;
  const u = getUniformPalette(args);
  const crimson = u.jerseyAccent;
  const goldFlame = '#F5A638';
  const maroon = u.shortsBase;

  drawLinelessTorsoBase(ctx, args, {
    baseColor: u.jerseyBase,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    drawInsideClip: (c) => {
      drawAkatsukiChestFlame(c, args, crimson, goldFlame);

      // Crimson V-neck collar & sleeveless armhole piping
      c.fillStyle = crimson;
      c.beginPath();
      c.moveTo(shL + 1.5, -torsoLen + 0.5);
      c.lineTo(twistPx * 0.2 + 0.5, -torsoLen + 7.2);
      c.lineTo(shR - 1.5, -torsoLen + 0.5);
      c.lineTo(shR - 1.5, -torsoLen + 2.6);
      c.lineTo(twistPx * 0.2 + 0.5, -torsoLen + 9.0);
      c.lineTo(shL + 1.5, -torsoLen + 2.6);
      c.closePath();
      c.fill();

      // Armhole crimson trim
      c.beginPath();
      c.moveTo(shL, -torsoLen + 1.5);
      c.quadraticCurveTo(shL + 2.0, -28.0, shL - 0.5, -23.0);
      c.lineTo(shL + 1.2, -23.0);
      c.quadraticCurveTo(shL + 3.4, -28.0, shL + 1.4, -torsoLen + 1.5);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR, -torsoLen + 1.5);
      c.quadraticCurveTo(shR - 2.0, -28.0, shR + 0.5, -23.0);
      c.lineTo(shR - 1.2, -23.0);
      c.quadraticCurveTo(shR - 3.4, -28.0, shR - 1.4, -torsoLen + 1.5);
      c.closePath();
      c.fill();

      if (!isBackTurn) {
        const nx = twistPx * 0.25;
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(nx - 3.4, -torsoLen - 0.5);
        c.lineTo(nx + 0.4, -torsoLen + 6.4);
        c.lineTo(nx + 4.2, -torsoLen - 0.5);
        c.closePath();
        c.fill();
      }
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: maroon,
    outlineColor: null,
  });

  drawAthleticShortsBase(ctx, args, {
    baseColor: maroon,
    waistbandColor: deriveGarmentShade(maroon, 2),
  });
}

function drawRenkaArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const crimson = args.isBack ? deriveGarmentShade(u.jerseyAccent, 2) : u.accessoryColor;

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      // Sleeveless crimson armhole band at shoulder
      c.fillStyle = crimson;
      c.beginPath();
      c.arc(0, 0, m.shHalf + 0.2, Math.PI, 0, false);
      c.lineTo(m.shHalf + 0.2, 1.5);
      c.lineTo(-m.shHalf - 0.2, 1.5);
      c.closePath();
      c.fill();
    },
    drawWristAccessory: (c, m) => {
      // Signature crimson athletic wristbands on both wrists!
      const w = m.wristHalf + 0.4;
      c.fillStyle = crimson;
      c.beginPath();
      c.roundRect(-w, m.foreArmLen - 4.2, w * 2, 3.1, 0.7);
      c.fill();
      c.fillStyle = deriveGarmentShade(crimson, 2);
      c.beginPath();
      c.roundRect(-w, m.foreArmLen - 4.2, w * 0.8, 3.1, 0.5);
      c.fill();
    },
  });
}

function drawRenkaLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const maroon = u.shortsBase;
  const crimson = u.jerseyAccent;
  const gold = '#F5A638';
  const white = '#F7F3F2';

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'compression_mid',
      baseColor: maroon,
      trimColor: undefined,
      length: args.thighLen + 1.0,
    },
    drawThighOverlay: (c) => {
      // Fiery orange-red outer flame panel + white vertical seam line on compression tights!
      c.fillStyle = args.isBack ? deriveGarmentShade(crimson, 1) : crimson;
      c.beginPath();
      c.moveTo(3.2, 1.2);
      c.quadraticCurveTo(6.6, 8.5, 4.4, args.thighLen * 0.55);
      c.lineTo(3.6, args.thighLen - 1.0);
      c.quadraticCurveTo(3.8, 12.0, 2.2, 1.2);
      c.closePath();
      c.fill();

      c.fillStyle = args.isBack ? deriveGarmentShade(white, 2) : white;
      c.beginPath();
      c.moveTo(2.0, 0.5);
      c.lineTo(2.7, 0.5);
      c.lineTo(1.7, args.thighLen);
      c.lineTo(1.0, args.thighLen);
      c.closePath();
      c.fill();
    },
    sock: {
      style: 'ankle',
      baseColor: white,
      bands: [{ offsetY: 0.7, height: 1.0, color: maroon }],
    },
    drawShinOverlay: (c) => {
      // Compression capri leg continues down past knee to mid-calf!
      const capriLen = args.shinLen * 0.44;
      const topW = 3.7;
      const botW = 3.6;
      const fill = args.isBack ? deriveGarmentShade(maroon, 1) : maroon;
      const shade = deriveGarmentShade(maroon, 2);

      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(-topW, -0.5);
      c.lineTo(topW, -0.5);
      c.quadraticCurveTo(4.5, capriLen * 0.5, botW, capriLen);
      c.lineTo(-botW, capriLen);
      c.quadraticCurveTo(-4.8, capriLen * 0.5, -topW, -0.5);
      c.closePath();
      c.fill();

      c.fillStyle = shade;
      c.beginPath();
      c.moveTo(-topW, -0.5);
      c.lineTo(-0.8, -0.5);
      c.lineTo(-1.1, capriLen);
      c.lineTo(-botW, capriLen);
      c.closePath();
      c.fill();

      // Crimson stripe & white pinstripe down compression calf
      c.fillStyle = args.isBack ? deriveGarmentShade(crimson, 1) : crimson;
      c.beginPath();
      c.moveTo(1.6, 0);
      c.lineTo(3.8, 0);
      c.lineTo(3.5, capriLen);
      c.lineTo(1.5, capriLen);
      c.closePath();
      c.fill();

      c.fillStyle = args.isBack ? deriveGarmentShade(white, 2) : white;
      c.beginPath();
      c.moveTo(1.0, 0);
      c.lineTo(1.6, 0);
      c.lineTo(1.5, capriLen);
      c.lineTo(0.9, capriLen);
      c.closePath();
      c.fill();
    },
    kneePad: {
      style: 'padded_pro',
      baseColor: maroon,
      trimColor: gold,
    },
    shoe: {
      style: 'high_ankle',
      upperColor: white,
      wingColor: maroon,
      soleColor: crimson,
      toeCapColor: crimson,
      heelTabColor: maroon,
    },
  });

  // Subtle gold chevron on knee pad top when in knee space
  if (!args.isBack) {
    ctx.save();
    ctx.scale(1 / args.legWidth, 1);
    ctx.translate(0, args.thighLen);
    ctx.rotate(args.ik.kneeBend);
    ctx.scale(args.legWidth, 1);
    drawGoldChevronMark(ctx, 0.2, -3.2, gold, 0.9);
    ctx.restore();
  }
}

export const AKATSUKI_LINELESS_SPECS: Record<AkatsukiId, LinelessCharacterRenderSpec> = {
  kaede: {
    id: 'kaede',
    profile: KAEDE_PROFILE,
    drawBackHair: drawKaedeBackHair,
    drawFrontHairAndExtras: drawKaedeFrontHair,
    drawTorsoOutfit: drawKaedeTorso,
    drawArmAndSleeve: drawKaedeArm,
    drawLegAndFootwear: drawKaedeLeg,
  },
  hinata: {
    id: 'hinata',
    profile: HINATA_PROFILE,
    drawBackHair: drawHinataBackHair,
    drawFrontHairAndExtras: drawHinataFrontHair,
    drawTorsoOutfit: drawHinataTorso,
    drawArmAndSleeve: drawHinataArm,
    drawLegAndFootwear: drawHinataLeg,
  },
  renka: {
    id: 'renka',
    profile: RENKA_PROFILE,
    drawBackHair: drawRenkaBackHair,
    drawFrontHairAndExtras: drawRenkaFrontHair,
    drawTorsoOutfit: drawRenkaTorso,
    drawArmAndSleeve: drawRenkaArm,
    drawLegAndFootwear: drawRenkaLeg,
  },
};

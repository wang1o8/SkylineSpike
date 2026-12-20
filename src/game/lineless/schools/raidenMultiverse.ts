import { APPEARANCE_BY_ID } from '../../../data/characters';
import type { LinelessCharacterProfile } from '../../linelessProfiles';
import {
  deriveGarmentShade,
  drawAthleticShortsBase,
  drawJerseyNumber,
  drawLayeredAnimeBangs,
  drawLinelessArmBase,
  drawLinelessLegBase,
  drawLinelessNeckBase,
  drawLinelessProfileCraniumAndFace,
  drawLinelessSleeveCap,
  drawLinelessTorsoBase,
  drawLushBackHairSilhouette,
  drawLushCrownCap,
  drawTaperedLock,
  resolveUniformColors,
  traceLinelessTorsoPath,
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

type RaidenMultiverseId = 'nishikawa' | 'nc_nhan' | 'cn_nghiem';

const NISHIKAWA_PROFILE: LinelessCharacterProfile = {
  id: 'nishikawa',
  hairBase: '#EFA93A',
  hairShade: '#B9721B',
  hairLight: '#FFE28A',
  bangsKind: 'spiky_male',
  sideLockLen: 12,
  backHairKind: 'spiky_male',
  backHairLen: 14,
  volume: 1.22,
  accessory: 'none',
  accessoryColor: '#E2BD6B',
  isMale: true,
};

const NC_NHAN_PROFILE: LinelessCharacterProfile = {
  id: 'nc_nhan',
  hairBase: '#1F1B24',
  hairShade: '#120F17',
  hairLight: '#52424A',
  bangsKind: 'spiky_male',
  sideLockLen: 10,
  backHairKind: 'spiky_male',
  backHairLen: 11,
  volume: 1.05,
  accessory: 'face_mask',
  accessoryColor: '#F2F4F8',
  isMale: true,
};

const CN_NGHIEM_PROFILE: LinelessCharacterProfile = {
  id: 'cn_nghiem',
  hairBase: '#1E1A24',
  hairShade: '#110E17',
  hairLight: '#FF7EB6',
  bangsKind: 'curtain',
  sideLockLen: 14,
  backHairKind: 'spiky_male',
  backHairLen: 16,
  volume: 1.25,
  accessory: 'cat_ears',
  accessoryColor: '#FF7EB6',
  isMale: true,
};

// ============================================================================
// Shared Face Mask, Uniform & Back-Turn Helpers
// ============================================================================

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
  isMale: boolean = true
): void {
  drawLushCrownCap(ctx, hc, { volume, isMale });

  ctx.fillStyle = hc.shade;
  ctx.beginPath();
  ctx.ellipse(-1.2, 2.2, 8.6, 5.8, 0, 0, Math.PI);
  ctx.fill();
}

function drawWhiteFaceMask(ctx: CanvasRenderingContext2D, maskColor: string): void {
  const shade = deriveGarmentShade(maskColor, 1);

  // Thin ear-loop strap curving cleanly back to the tucked side-profile ear (-3.6, 2.5)
  ctx.save();
  ctx.strokeStyle = maskColor;
  ctx.lineWidth = 0.65;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0.8, 2.5);
  ctx.quadraticCurveTo(-1.4, 2.2, -3.6, 2.5);
  ctx.moveTo(0.4, 5.4);
  ctx.quadraticCurveTo(-1.6, 4.4, -3.5, 3.1);
  ctx.stroke();
  ctx.restore();

  // Fitted surgical/athletic mask hugging nose bridge (7.8, 1.4) -> chin (5.6, 7.8)
  ctx.fillStyle = maskColor;
  ctx.beginPath();
  ctx.moveTo(0.6, 2.3);
  ctx.quadraticCurveTo(4.6, 1.6, 7.8, 1.4);
  ctx.bezierCurveTo(8.3, 2.6, 7.6, 4.9, 6.8, 6.2);
  ctx.quadraticCurveTo(6.3, 7.2, 5.6, 7.8);
  ctx.bezierCurveTo(3.4, 8.6, 1.0, 7.8, 0.1, 5.5);
  ctx.quadraticCurveTo(-0.2, 3.8, 0.6, 2.3);
  ctx.closePath();
  ctx.fill();

  // Subtle lower pleat cel shadow following the chin contour
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(0.2, 4.7);
  ctx.quadraticCurveTo(4.0, 4.5, 7.3, 4.5);
  ctx.quadraticCurveTo(6.6, 6.5, 5.6, 7.8);
  ctx.bezierCurveTo(3.4, 8.6, 1.0, 7.8, 0.1, 5.5);
  ctx.closePath();
  ctx.fill();
}

// ============================================================================
// 1. NISHIKAWA (S+ · Raiden WS #13)
// Golden-amber radial spiky hair, black short-sleeve V-neck w/ crimson inner collar & gold chest crest,
// gold lightning side stripes, white #13, black loose shorts w/ gold lightning bolt,
// black crew socks w/ gold V-chevron band, black/gold speed-runner shoes.
// ============================================================================

function drawNishikawaBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { coverFace, delayedHair, hairColors: hc, profile } = args;
  const sway = delayedHair.c1 * 1.6;

  // Organic spiky male base silhouette
  drawLushBackHairSilhouette(
    ctx,
    hc,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    profile.accessoryColor
  );

  // Signature sunlit radial lightning crown spikes
  const crownSpikes = [
    { x0: -4.4, y0: -9.4, tipX: -9.2 + sway * 0.3, tipY: -15.4, w: 3.8 },
    { x0: -0.6, y0: -10.0, tipX: -2.2 + sway * 0.3, tipY: -16.2, w: 4.0 },
    { x0: 3.0, y0: -9.2, tipX: 5.8, tipY: -14.2, w: 3.4 },
  ];
  for (const sp of crownSpikes) {
    drawTaperedLock(ctx, {
      x0: sp.x0,
      y0: sp.y0,
      tipX: sp.tipX,
      tipY: sp.tipY,
      baseWidth: sp.w,
      fill: hc.base,
      shadeFill: hc.shade,
    });
  }

  if (coverFace) {
    drawBackTurnRearHairDome(ctx, hc, profile.volume, profile.isMale);
  }
}

function drawNishikawaFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors: hc, profile } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors: hc,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.38,
  });

  if (isBackTurn) {
    drawBackTurnRearHairDome(ctx, hc, profile.volume, profile.isMale);
    // Keep spiky lightning crown silhouette cleanly layered on top of rear dome
    drawTaperedLock(ctx, {
      x0: -2.6,
      y0: -10.6,
      tipX: -7.8,
      tipY: -15.0,
      baseWidth: 3.0,
      bendX: -0.8,
      bendY: -2.0,
      fill: hc.light,
    });
    drawTaperedLock(ctx, {
      x0: 1.0,
      y0: -10.2,
      tipX: 5.2,
      tipY: -14.0,
      baseWidth: 2.8,
      fill: hc.base,
      shadeFill: hc.shade,
    });
    return;
  }

  drawLayeredAnimeBangs(ctx, hc, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Signature forward-jutting golden lightning top spike
  drawTaperedLock(ctx, {
    x0: -2.4,
    y0: -10.8,
    tipX: -7.6,
    tipY: -14.8,
    baseWidth: 3.0,
    bendX: -0.8,
    bendY: -1.8,
    fill: hc.light,
  });
}

function drawNishikawaTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { shL, shR, torsoLen, twistPx, isBackTurn, skinTones, waistX, waistHalf } = args;
  const u = getUniformPalette(args);
  const black = u.jerseyBase;
  const gold = u.jerseyAccent;
  const collarCrimson = '#C92A2A';

  drawLinelessTorsoBase(ctx, args, {
    baseColor: black,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    drawInsideClip: (c) => {
      // Bold golden lightning/jagged side stripes sweeping down both sides
      c.fillStyle = gold;
      c.beginPath();
      c.moveTo(shL + 1.2, -torsoLen + 4.8);
      c.lineTo(shL + 3.4, -torsoLen + 4.8);
      c.lineTo(-4.8 + waistX * 0.4, -18.5);
      c.lineTo(-6.2 + waistX * 0.4, -17.5);
      c.lineTo(-waistHalf + waistX + 1.2, 1.5);
      c.lineTo(-waistHalf + waistX - 1.2, 1.5);
      c.lineTo(-7.8 + waistX * 0.4, -16.5);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR - 1.2, -torsoLen + 4.8);
      c.lineTo(shR - 3.4, -torsoLen + 4.8);
      c.lineTo(5.2 + waistX * 0.4, -18.5);
      c.lineTo(6.6 + waistX * 0.4, -17.5);
      c.lineTo(waistHalf + waistX - 1.0, 1.5);
      c.lineTo(waistHalf + waistX + 1.4, 1.5);
      c.lineTo(8.2 + waistX * 0.4, -16.5);
      c.closePath();
      c.fill();

      // V-neck crimson-red inner collar trim + crisp white outer edge
      c.fillStyle = '#D8DCE4';
      c.beginPath();
      c.moveTo(shL + 1.6, -torsoLen + 0.4);
      c.lineTo(twistPx * 0.22 + 0.4, -torsoLen + 7.6);
      c.lineTo(shR - 1.6, -torsoLen + 0.4);
      c.lineTo(shR - 1.6, -torsoLen + 2.8);
      c.lineTo(twistPx * 0.22 + 0.4, -torsoLen + 9.4);
      c.lineTo(shL + 1.6, -torsoLen + 2.8);
      c.closePath();
      c.fill();

      c.fillStyle = collarCrimson;
      c.beginPath();
      c.moveTo(shL + 2.2, -torsoLen + 0.4);
      c.lineTo(twistPx * 0.22 + 0.4, -torsoLen + 6.8);
      c.lineTo(shR - 2.2, -torsoLen + 0.4);
      c.lineTo(shR - 2.2, -torsoLen + 1.9);
      c.lineTo(twistPx * 0.22 + 0.4, -torsoLen + 8.1);
      c.lineTo(shL + 2.2, -torsoLen + 1.9);
      c.closePath();
      c.fill();

      if (!isBackTurn) {
        const nx = twistPx * 0.25;
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(nx - 3.6, -torsoLen - 0.5);
        c.lineTo(nx + 0.4, -torsoLen + 6.2);
        c.lineTo(nx + 4.3, -torsoLen - 0.5);
        c.closePath();
        c.fill();

        // Iconic golden-white 4-point diamond crest on left chest
        const cx = 4.6 + twistPx * 0.2;
        const cy = -torsoLen + 8.2;
        c.fillStyle = '#FFFDF5';
        c.beginPath();
        c.moveTo(cx, cy - 1.7);
        c.lineTo(cx + 1.5, cy);
        c.lineTo(cx, cy + 1.7);
        c.lineTo(cx - 1.5, cy);
        c.closePath();
        c.fill();
        c.fillStyle = gold;
        c.beginPath();
        c.moveTo(cx, cy - 0.7);
        c.lineTo(cx + 1.3, cy + 0.5);
        c.lineTo(cx, cy + 1.7);
        c.lineTo(cx - 1.3, cy + 0.5);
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

function drawNishikawaArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const black = args.isBack ? u.jerseyShade2 : u.jerseyBase;
  const gold = args.isBack ? deriveGarmentShade(u.jerseyAccent, 1) : u.jerseyAccent;
  const whiteTrim = args.isBack ? '#AEB6C4' : '#EEF2F8';

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      const capLen = 10.6;
      drawLinelessSleeveCap(c, m, {
        length: capLen,
        baseColor: black,
        shadeColor: deriveGarmentShade(u.jerseyBase, 2),
        trimColor: gold,
        trimHeight: 1.55,
        cuffFlare: 0.6,
      });
      // Crisp white accent wedge on sleeve cuff (matching PNGs)
      const w = m.shHalf + 0.55;
      c.fillStyle = whiteTrim;
      c.beginPath();
      c.moveTo(0.2, capLen - 1.6);
      c.lineTo(w - 0.1, capLen - 1.6);
      c.lineTo(w - 0.1, capLen);
      c.lineTo(1.2, capLen);
      c.closePath();
      c.fill();
    },
  });
}

function drawNishikawaLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const black = u.shortsBase;
  const gold = u.jerseyAccent;

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'basketball_loose',
      baseColor: black,
      length: args.thighLen * 0.5,
    },
    drawThighOverlay: (c) => {
      // Jagged golden lightning-bolt stripe down outer basketball shorts!
      const len = args.thighLen * 0.5;
      c.fillStyle = args.isBack ? deriveGarmentShade(gold, 1) : gold;
      c.beginPath();
      c.moveTo(2.4, -0.5);
      c.lineTo(4.2, -0.5);
      c.lineTo(4.8, len * 0.52);
      c.lineTo(3.2, len * 0.52);
      c.lineTo(5.6, len);
      c.lineTo(3.3, len);
      c.lineTo(1.4, len * 0.45);
      c.lineTo(2.9, len * 0.45);
      c.closePath();
      c.fill();
    },
    sock: {
      style: 'crew',
      baseColor: '#191B22',
      bands: [{ offsetY: 2.2, height: 1.15, color: gold }],
    },
    kneePad: {
      style: 'compact',
      baseColor: '#191B22',
      trimColor: gold,
    },
    shoe: {
      style: 'speed_runner',
      upperColor: '#202430',
      wingColor: gold,
      soleColor: gold,
      laceColor: gold,
      toeCapColor: '#141720',
      heelTabColor: gold,
    },
  });
}

// ============================================================================
// 2. NC_NHAN (SS · Thu Duc WS #36)
// Short neat charcoal-black spiky hair, crisp white surgical face mask (suppressed on back turn),
// sleeveless black tank w/ crimson double V-neck & side blade slashes, crimson #36,
// black loose shorts w/ crimson side stripe, black padded_pro knee pads,
// white crew socks w/ double black // marks, black/crimson speed-runner sneakers.
// ============================================================================

function drawNcNhanBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { coverFace, delayedHair, hairColors: hc, profile } = args;

  // Tight athletic spiky male back silhouette
  drawLushBackHairSilhouette(
    ctx,
    hc,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    profile.accessoryColor
  );

  if (coverFace) {
    drawBackTurnRearHairDome(ctx, hc, profile.volume, profile.isMale);
  }
}

function drawNcNhanFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors: hc, profile } = args;
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors: hc,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.36,
  });

  if (isBackTurn) {
    drawBackTurnRearHairDome(ctx, hc, profile.volume, profile.isMale);
    return;
  }

  // Tightened crisp white surgical face mask (ONLY when facing forward/3-4!)
  drawWhiteFaceMask(ctx, '#F2F4F8');

  drawLayeredAnimeBangs(ctx, hc, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });
}

function drawNcNhanTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { shL, shR, torsoLen, twistPx, isBackTurn, skinTones, waistX, waistHalf } = args;
  const u = getUniformPalette(args);
  const black = u.jerseyBase;
  const crimson = u.jerseyAccent;

  drawLinelessTorsoBase(ctx, args, {
    baseColor: black,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    drawInsideClip: (c) => {
      // Sharp crimson-red diagonal wing/blade slashes on sides
      c.fillStyle = crimson;
      c.beginPath();
      c.moveTo(shL + 0.8, -torsoLen + 7.5);
      c.lineTo(-4.8 + waistX * 0.4, -17.5);
      c.lineTo(-waistHalf + waistX + 1.5, 1.5);
      c.lineTo(-waistHalf + waistX - 1.0, 1.5);
      c.lineTo(-8.2 + waistX * 0.4, -17.2);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR - 0.8, -torsoLen + 7.5);
      c.lineTo(5.2 + waistX * 0.4, -17.5);
      c.lineTo(waistHalf + waistX - 1.2, 1.5);
      c.lineTo(waistHalf + waistX + 1.2, 1.5);
      c.lineTo(8.5 + waistX * 0.4, -17.2);
      c.closePath();
      c.fill();

      // Crimson V-neck double collar trim & armhole piping
      c.beginPath();
      c.moveTo(shL + 1.6, -torsoLen + 0.4);
      c.lineTo(twistPx * 0.22 + 0.4, -torsoLen + 7.4);
      c.lineTo(shR - 1.6, -torsoLen + 0.4);
      c.lineTo(shR - 1.6, -torsoLen + 2.5);
      c.lineTo(twistPx * 0.22 + 0.4, -torsoLen + 9.2);
      c.lineTo(shL + 1.6, -torsoLen + 2.5);
      c.closePath();
      c.fill();

      // Armhole crimson trim
      c.beginPath();
      c.moveTo(shL, -torsoLen + 1.5);
      c.quadraticCurveTo(shL + 2.0, -28.0, shL - 0.4, -22.5);
      c.lineTo(shL + 1.3, -22.5);
      c.quadraticCurveTo(shL + 3.4, -28.0, shL + 1.4, -torsoLen + 1.5);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(shR, -torsoLen + 1.5);
      c.quadraticCurveTo(shR - 2.0, -28.0, shR + 0.4, -22.5);
      c.lineTo(shR - 1.3, -22.5);
      c.quadraticCurveTo(shR - 3.4, -28.0, shR - 1.4, -torsoLen + 1.5);
      c.closePath();
      c.fill();

      if (!isBackTurn) {
        const nx = twistPx * 0.25;
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(nx - 3.6, -torsoLen - 0.5);
        c.lineTo(nx + 0.4, -torsoLen + 6.4);
        c.lineTo(nx + 4.3, -torsoLen - 0.5);
        c.closePath();
        c.fill();

        // Crisp crimson nameplate bar motif above #36 (matching PNG chest "NC.NHAN")
        c.fillStyle = crimson;
        c.beginPath();
        c.roundRect(-3.4 + twistPx * 0.22, -torsoLen + 9.8, 9.2, 1.5, 0.4);
        c.fill();
      }
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: crimson,
    outlineColor: null,
    offsetY: isBackTurn ? 0 : 2.2,
  });

  drawAthleticShortsBase(ctx, args, {
    baseColor: u.shortsBase,
    waistbandColor: deriveGarmentShade(u.shortsBase, 2),
  });
}

function drawNcNhanArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const crimson = args.isBack ? deriveGarmentShade(u.jerseyAccent, 2) : u.jerseyAccent;

  drawLinelessArmBase(ctx, args, {
    drawUpperSleeve: (c, m) => {
      // Sleeveless tank armhole crimson trim
      c.fillStyle = crimson;
      c.beginPath();
      c.arc(0, 0, m.shHalf + 0.2, Math.PI, 0, false);
      c.lineTo(m.shHalf + 0.2, 1.5);
      c.lineTo(-m.shHalf - 0.2, 1.5);
      c.closePath();
      c.fill();
    },
  });
}

function drawNcNhanLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const black = u.shortsBase;
  const crimson = u.jerseyAccent;
  const white = '#F4F5F8';

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'basketball_loose',
      baseColor: black,
      sideStripeColor: crimson,
      trimColor: crimson,
      length: args.thighLen * 0.49,
    },
    sock: {
      style: 'crew',
      baseColor: white,
      bands: [],
    },
    drawShinOverlay: (c) => {
      // Two small angled black parallelogram marks (`//`) near top of white crew sock!
      const sockTopY = args.shinLen * (1 - 0.52);
      c.fillStyle = args.isBack ? '#3A3A48' : '#18181F';
      for (let i = 0; i < 2; i++) {
        const x = -0.8 + i * 1.65;
        const y = sockTopY + 2.2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 1.0, y);
        c.lineTo(x + 0.4, y + 2.1);
        c.lineTo(x - 0.6, y + 2.1);
        c.closePath();
        c.fill();
      }
    },
    kneePad: {
      style: 'padded_pro',
      baseColor: '#191B22',
      trimColor: '#3A3C48',
    },
    shoe: {
      style: 'speed_runner',
      upperColor: '#1B1B22',
      wingColor: white,
      soleColor: crimson,
      laceColor: crimson,
      toeCapColor: '#14141A',
      heelTabColor: crimson,
    },
  });
}

// ============================================================================
// 3. CN_NGHIEM (SS · Thu Duc S #67)
// Jet-black wolf-cut w/ sakura-pink tips, black/pink cat ears + pink hairpin + white mask,
// silver chain necklace, oversized black cropped tee w/ chest graphic + diamond fishnet midriff,
// long B&W horizontal-striped undersleeves, high-waisted black shorts w/ grommet belt + O-ring chain,
// black knee-high socks, chunky black platform shoes w/ pink tongue & stripe.
// ============================================================================

function drawCnNghiemBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { coverFace, delayedHair, hairColors: hc, profile } = args;
  const pinkTip = hc.light;
  const sway = delayedHair.c1 * 2.4;

  // Messy wolf-cut mullet nape locks with vivid sakura-pink underlayer tips!
  const pinkTips = [
    { x0: -6.8, y0: 2.0, tipX: -11.4 + sway * 0.6, tipY: 11.4, w: 3.2 },
    { x0: -4.2, y0: 4.5, tipX: -6.6 + sway * 0.5, tipY: 14.2, w: 3.0 },
    { x0: 1.4, y0: 4.5, tipX: 3.0 + sway * 0.4, tipY: 13.4, w: 2.8 },
  ];
  for (const pt of pinkTips) {
    drawTaperedLock(ctx, {
      x0: pt.x0,
      y0: pt.y0,
      tipX: pt.tipX,
      tipY: pt.tipY,
      baseWidth: pt.w,
      bendX: -1.0,
      bendY: 2.0,
      fill: pinkTip,
    });
  }

  // Organic spiky wolf-cut back silhouette
  drawLushBackHairSilhouette(
    ctx,
    hc,
    profile.backHairKind,
    profile.backHairLen,
    profile.volume,
    delayedHair,
    pinkTip
  );

  // Rear cranium dome drawn BEFORE cat ears so ears stay cleanly layered on top during back-turn renders
  if (coverFace) {
    drawBackTurnRearHairDome(ctx, hc, profile.volume, profile.isMale);
  }

  // Cat ears cleanly anchored on upgraded crown (dark outer shell + fluffy pink inner fur)
  const drawCatEar = (ex: number, ey: number, tilt: number) => {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(tilt);
    ctx.fillStyle = hc.shade;
    ctx.beginPath();
    ctx.moveTo(-3.6, 2.2);
    ctx.quadraticCurveTo(-2.6, -4.6, 0.2, -7.2);
    ctx.quadraticCurveTo(3.2, -4.0, 3.8, 2.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pinkTip;
    ctx.beginPath();
    ctx.moveTo(-2.0, 1.4);
    ctx.quadraticCurveTo(-1.2, -3.0, 0.2, -4.8);
    ctx.quadraticCurveTo(1.8, -2.8, 2.2, 1.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawCatEar(4.0, -10.2, 0.36);
  drawCatEar(-5.4, -9.8, -0.34);
}

function drawCnNghiemFrontHair(ctx: CanvasRenderingContext2D, args: LinelessFrontHairArgs): void {
  const { isBackTurn, hairColors: hc, profile } = args;
  const pink = resolveFrontAccessoryColor(args, hc.light);
  drawLinelessProfileCraniumAndFace(ctx, args, {
    hairColors: hc,
    bangsShadow: !isBackTurn,
    bangsShadowAlpha: 0.38,
    cheekTintColor: pink,
    cheekTintAlpha: 0.2,
  });

  if (isBackTurn) {
    drawBackTurnRearHairDome(ctx, hc, profile.volume, profile.isMale);
    return;
  }

  // Tightened crisp white face mask (suppressed when isBackTurn === true)
  drawWhiteFaceMask(ctx, '#F4F2F6');

  drawLayeredAnimeBangs(ctx, hc, profile.bangsKind, {
    sideLockLen: profile.sideLockLen,
    volume: profile.volume,
    isMale: profile.isMale,
  });

  // Fluffy wolf-cut side lock with sakura-pink under-tip
  drawTaperedLock(ctx, {
    x0: -6.0,
    y0: -4.0,
    tipX: -7.8,
    tipY: 11.4,
    baseWidth: 3.4,
    bendX: -2.0,
    bendY: 2.4,
    fill: hc.base,
    shadeFill: pink,
  });

  // Pink oval hairpin clipped cleanly onto crown bangs
  ctx.save();
  ctx.translate(-2.4, -6.2);
  ctx.rotate(-0.35);
  ctx.strokeStyle = pink;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.roundRect(-2.1, -0.75, 4.2, 1.5, 0.75);
  ctx.stroke();
  ctx.restore();
}

function drawCnNghiemTorso(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { torsoLen, twistPx, isBackTurn, skinTones, waistX, waistHalf, hipHalf } = args;
  const u = getUniformPalette(args);
  const teeBlack = u.jerseyBase;
  const pink = u.jerseyAccent;
  const shortsBlack = u.shortsBase;
  const cropHemY = -12.5;

  // 1. Bare neck + exposed midriff skin under cropped tee
  drawLinelessNeckBase(ctx, args, { neckWidth: 5.0 });

  ctx.save();
  traceLinelessTorsoPath(ctx, args, { bottomY: -4.0 });
  ctx.fillStyle = skinTones.base;
  ctx.fill();
  ctx.clip();

  // Midriff side cel shade
  ctx.fillStyle = skinTones.shade;
  ctx.beginPath();
  ctx.moveTo(-14, -14);
  ctx.lineTo(-2.5 + waistX * 0.4, -14);
  ctx.lineTo(-3.2 + waistX * 0.4, -2);
  ctx.lineTo(-14, -2);
  ctx.closePath();
  ctx.fill();

  // Diamond fishnet mesh across midriff!
  ctx.strokeStyle = '#181820';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  for (let i = -3; i <= 4; i++) {
    const x0 = i * 3.4 + waistX * 0.4;
    ctx.moveTo(x0 - 4.0, cropHemY);
    ctx.lineTo(x0 + 4.0, -4.5);
    ctx.moveTo(x0 + 4.0, cropHemY);
    ctx.lineTo(x0 - 4.0, -4.5);
  }
  ctx.stroke();
  ctx.restore();

  // 2. Oversized cropped black t-shirt (torsoLen -> cropHemY)
  drawLinelessTorsoBase(ctx, args, {
    baseColor: teeBlack,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    skipNeck: true,
    bottomY: cropHemY,
    drawInsideClip: (c) => {
      if (!isBackTurn) {
        const nx = twistPx * 0.22;
        // Crew neck skin & silver chain necklace!
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(nx - 3.6, -torsoLen - 0.5);
        c.quadraticCurveTo(nx + 0.3, -torsoLen + 4.2, nx + 4.0, -torsoLen - 0.5);
        c.closePath();
        c.fill();

        c.strokeStyle = '#D4DAE6';
        c.lineWidth = 0.85;
        c.beginPath();
        c.moveTo(nx - 3.4, -torsoLen + 0.4);
        c.quadraticCurveTo(nx + 0.4, -torsoLen + 5.6, nx + 3.9, -torsoLen + 0.6);
        c.stroke();

        // Monochrome anime graphic print box on front chest!
        c.fillStyle = '#EAECEF';
        c.beginPath();
        c.roundRect(-3.6 + twistPx * 0.25, -torsoLen + 8.5, 9.6, 7.6, 0.5);
        c.fill();
        c.fillStyle = '#262632';
        c.beginPath();
        c.roundRect(-3.0 + twistPx * 0.25, -torsoLen + 9.2, 8.4, 6.2, 0.3);
        c.fill();
        // Stylized face silhouette inside graphic print
        c.fillStyle = '#F2F4F8';
        c.beginPath();
        c.ellipse(1.2 + twistPx * 0.25, -torsoLen + 12.6, 2.5, 2.8, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#262632';
        c.beginPath();
        c.moveTo(-1.0 + twistPx * 0.25, -torsoLen + 11.4);
        c.lineTo(3.4 + twistPx * 0.25, -torsoLen + 11.4);
        c.lineTo(1.2 + twistPx * 0.25, -torsoLen + 9.6);
        c.closePath();
        c.fill();
      }
    },
  });

  // On back turn, draw enlarged #67 on cropped tee; on front turn, small pink #67 on lower chest
  if (isBackTurn) {
    drawJerseyNumber(ctx, args, {
      fillColor: pink,
      outlineColor: '#FFFDF8',
      fontSize: 10.6,
    });
  } else {
    drawJerseyNumber(ctx, args, {
      fillColor: pink,
      outlineColor: null,
      offsetX: 1.4,
      offsetY: 6.4,
      fontSize: 6.5,
    });
  }

  // 3. High-waisted black shorts + grommeted belt + dangling tail + O-ring hip chain!
  drawAthleticShortsBase(ctx, args, {
    baseColor: shortsBlack,
    waistbandColor: '#252632',
  });

  // High-waisted belt sitting over lower midriff (-6.2..-3.5)
  const beltW = Math.max(waistHalf, hipHalf - 0.8);
  ctx.fillStyle = '#1D1E28';
  ctx.beginPath();
  ctx.roundRect(-beltW + waistX * 0.4, -6.4, beltW * 2, 2.8, 0.6);
  ctx.fill();

  // Grommet eyelets along belt + buckle
  ctx.fillStyle = '#CFD6E4';
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(i * 2.1 + waistX * 0.4, -5.0, 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!isBackTurn) {
    // Dangling belt strap tail + silver O-ring hip chain
    ctx.fillStyle = '#181822';
    ctx.beginPath();
    ctx.moveTo(1.8 + waistX * 0.4, -4.0);
    ctx.lineTo(3.4 + waistX * 0.4, -4.0);
    ctx.lineTo(4.6 + waistX * 0.4, 3.8);
    ctx.lineTo(2.9 + waistX * 0.4, 3.8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#CFD6E4';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-beltW + 0.5, -2.5);
    ctx.quadraticCurveTo(-1.0, 0.8, 0.2, 0.6);
    ctx.moveTo(1.6, 0.5);
    ctx.quadraticCurveTo(4.0, 0.2, beltW - 0.5, -2.2);
    ctx.stroke();

    // Central silver O-ring
    ctx.beginPath();
    ctx.arc(0.9, 0.6, 1.35, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawCnNghiemArm(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const u = getUniformPalette(args);
  const teeBlack = args.isBack ? u.jerseyShade2 : u.jerseyBase;
  const sleeveWhite = args.isBack ? '#B8BCC8' : '#ECEEF4';
  const sleeveBlack = args.isBack ? '#121218' : '#1E1E26';

  drawLinelessArmBase(ctx, args, {
    forearmSleeveColor: sleeveWhite,
    forearmSleeveShadeColor: deriveGarmentShade(sleeveWhite, 1),
    drawUpperSleeve: (c, m) => {
      // B&W horizontal-striped undersleeve under black oversized tee cap sleeve
      const capLen = 11.2;
      c.fillStyle = sleeveWhite;
      c.beginPath();
      c.arc(0, 0, m.shHalf, Math.PI, 0, false);
      c.lineTo(m.elbHalf, m.upperArmLen);
      c.lineTo(-m.elbHalf, m.upperArmLen);
      c.closePath();
      c.fill();

      // Stripes on lower upper-arm
      c.fillStyle = sleeveBlack;
      for (let y = capLen - 0.5; y < m.upperArmLen - 1.0; y += 3.2) {
        c.beginPath();
        c.roundRect(-m.elbHalf - 0.3, y, (m.elbHalf + 0.3) * 2, 1.5, 0.3);
        c.fill();
      }

      // Oversized black tee short sleeve over upper arm
      drawLinelessSleeveCap(c, m, {
        length: capLen,
        baseColor: teeBlack,
        shadeColor: deriveGarmentShade(u.jerseyBase, 2),
        cuffFlare: 0.95,
      });
    },
    drawForearmOverlay: (c, m) => {
      // Crisp horizontal black stripes down entire white undersleeve forearm!
      c.fillStyle = sleeveBlack;
      for (let y = 1.2; y < m.foreArmLen - 1.2; y += 3.2) {
        const t = y / m.foreArmLen;
        const w = m.foreTopHalf * (1 - t) + m.wristHalf * t + 0.15;
        c.beginPath();
        c.roundRect(-w, y, w * 2, 1.55, 0.3);
        c.fill();
      }
    },
  });
}

function drawCnNghiemLeg(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = getUniformPalette(args);
  const black = u.shortsBase;
  const pink = u.jerseyAccent;

  drawLinelessLegBase(ctx, args, {
    thighCuff: {
      style: 'basketball_loose',
      baseColor: black,
      trimColor: '#2C2E3C',
      length: args.thighLen * 0.52,
    },
    drawThighOverlay: (c) => {
      if (!args.isBack) {
        // White-bordered small #67 thigh patch on front shorts cuff!
        c.fillStyle = '#ECEEF4';
        c.beginPath();
        c.roundRect(-0.5, args.thighLen * 0.3, 4.4, 3.2, 0.4);
        c.fill();
        c.fillStyle = '#14141C';
        c.beginPath();
        c.roundRect(-0.1, args.thighLen * 0.3 + 0.4, 3.6, 2.4, 0.25);
        c.fill();
        c.fillStyle = pink;
        c.beginPath();
        c.roundRect(0.6, args.thighLen * 0.3 + 1.2, 2.2, 0.8, 0.2);
        c.fill();
      }
    },
    sock: {
      style: 'knee_high',
      baseColor: '#191922',
      shadeColor: '#101018',
      bands: [],
    },
    kneePad: {
      style: 'none',
    },
    shoe: {
      style: 'high_ankle',
      upperColor: '#1B1B24',
      shadeColor: '#101016',
      wingColor: pink,
      soleColor: '#111118',
      laceColor: '#363646',
      toeCapColor: '#252532',
      heelTabColor: pink,
    },
  });
}

export const RAIDEN_MULTIVERSE_LINELESS_SPECS: Record<
  RaidenMultiverseId,
  LinelessCharacterRenderSpec
> = {
  nishikawa: {
    id: 'nishikawa',
    profile: NISHIKAWA_PROFILE,
    drawBackHair: drawNishikawaBackHair,
    drawFrontHairAndExtras: drawNishikawaFrontHair,
    drawTorsoOutfit: drawNishikawaTorso,
    drawArmAndSleeve: drawNishikawaArm,
    drawLegAndFootwear: drawNishikawaLeg,
  },
  nc_nhan: {
    id: 'nc_nhan',
    profile: NC_NHAN_PROFILE,
    drawBackHair: drawNcNhanBackHair,
    drawFrontHairAndExtras: drawNcNhanFrontHair,
    drawTorsoOutfit: drawNcNhanTorso,
    drawArmAndSleeve: drawNcNhanArm,
    drawLegAndFootwear: drawNcNhanLeg,
  },
  cn_nghiem: {
    id: 'cn_nghiem',
    profile: CN_NGHIEM_PROFILE,
    drawBackHair: drawCnNghiemBackHair,
    drawFrontHairAndExtras: drawCnNghiemFrontHair,
    drawTorsoOutfit: drawCnNghiemTorso,
    drawArmAndSleeve: drawCnNghiemArm,
    drawLegAndFootwear: drawCnNghiemLeg,
  },
};

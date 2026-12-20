import { resolveBaseCharacterId } from '../cutoutUniforms';
import { resolveLinelessProfile } from '../linelessProfiles';
import type { CharacterAppearance, CharacterData } from '../types';
import {
  deriveGarmentShade,
  drawAthleticShortsBase,
  drawHairHighlightRibbon,
  drawHairRim,
  drawJerseyNumber,
  drawLinelessArmBase,
  drawLinelessLegBase,
  drawLinelessProfileCraniumAndFace,
  drawLinelessSleeveCap,
  drawLinelessTorsoBase,
  drawPleatedSkortBase,
  drawSpringTail,
  drawTaperedLock,
  resolveHairPalette,
  resolveUniformColors,
} from './helpers';
import { AKATSUKI_LINELESS_SPECS } from './schools/akatsuki';
import { AOBA_LINELESS_SPECS } from './schools/aoba';
import { HINATAZAKA_LINELESS_SPECS } from './schools/hinatazaka';
import { HOSHIZORA_LINELESS_SPECS } from './schools/hoshizora';
import { KAZE_LINELESS_SPECS } from './schools/kaze';
import { KUROGANE_LINELESS_SPECS } from './schools/kurogane';
import { MIDORI_LINELESS_SPECS } from './schools/midori';
import { RAIDEN_MULTIVERSE_LINELESS_SPECS } from './schools/raidenMultiverse';
import { SHIRAYUKI_LINELESS_SPECS } from './schools/shirayuki';
import type {
  LinelessArmArgs,
  LinelessBackHairArgs,
  LinelessCharacterRenderSpec,
  LinelessFrontHairArgs,
  LinelessLegArgs,
  LinelessTorsoArgs,
} from './types';

export const LINELESS_CHARACTER_SPECS: Readonly<Record<string, LinelessCharacterRenderSpec>> = {
  ...HINATAZAKA_LINELESS_SPECS,
  ...KUROGANE_LINELESS_SPECS,
  ...MIDORI_LINELESS_SPECS,
  ...AOBA_LINELESS_SPECS,
  ...KAZE_LINELESS_SPECS,
  ...SHIRAYUKI_LINELESS_SPECS,
  ...AKATSUKI_LINELESS_SPECS,
  ...HOSHIZORA_LINELESS_SPECS,
  ...RAIDEN_MULTIVERSE_LINELESS_SPECS,
};

export function getLinelessCharacterSpec(id: string): LinelessCharacterRenderSpec | undefined {
  return Object.prototype.hasOwnProperty.call(LINELESS_CHARACTER_SPECS, id)
    ? LINELESS_CHARACTER_SPECS[id]
    : undefined;
}

function drawNpcBackHair(ctx: CanvasRenderingContext2D, args: LinelessBackHairArgs): void {
  const { app, profile, coverFace, delayedHair, hairColors, rim } = args;
  const style = app.hair.style;
  const len =
    app.hair.length === 'extra_long'
      ? 36
      : app.hair.length === 'long'
        ? 30
        : app.hair.length === 'medium'
          ? 20
          : 12;

  ctx.save();
  if (coverFace) {
    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.ellipse(-0.4, -2.4, 9.6, 9.9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.ellipse(-2.0, -0.6, 8.2, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (style === 'ponytail') {
    drawSpringTail(ctx, {
      anchorX: -8.6,
      anchorY: -4.2,
      baseAngle: 0.36,
      delayedHair,
      length: Math.max(20, len),
      rootWidth: 7.4,
      midWidth: 9.2,
      style: 'tapered',
      baseColor: hairColors.base,
      shadeColor: hairColors.shade,
      lightColor: hairColors.light,
      tieColor: args.data.accessoryColor || args.data.jerseyAccent,
      rim,
    });
  } else if (style === 'twintails') {
    for (const side of [-1, 1] as const) {
      drawSpringTail(ctx, {
        anchorX: side * 7.8 - 1.2,
        anchorY: -3.8,
        baseAngle: side * 0.25,
        delayedHair,
        length: Math.max(18, len * 0.92),
        rootWidth: 5.8,
        midWidth: 7.4,
        style: 'tapered',
        baseColor: side === -1 ? hairColors.base : hairColors.shade,
        shadeColor: hairColors.deepShade,
        lightColor: side === -1 ? hairColors.light : undefined,
        tieColor: args.data.accessoryColor || args.data.jerseyAccent,
        rim: side === -1 ? rim : null,
      });
    }
  } else if (style === 'side_braid') {
    drawSpringTail(ctx, {
      anchorX: -7.2,
      anchorY: 1.5,
      baseAngle: 0.16,
      delayedHair,
      length: Math.max(22, len),
      rootWidth: 6.4,
      midWidth: 5.8,
      style: 'braid',
      baseColor: hairColors.base,
      shadeColor: hairColors.shade,
      tieColor: args.data.accessoryColor || args.data.jerseyAccent,
      rim,
    });
  } else if (style === 'high_bun' || style === 'double_bun') {
    const buns = style === 'double_bun' ? [-6.2, 5.2] : [-7.2];
    for (const bx of buns) {
      ctx.fillStyle = hairColors.base;
      ctx.beginPath();
      ctx.arc(bx, -9.4, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hairColors.shade;
      ctx.beginPath();
      ctx.arc(bx - 0.8, -8.3, 3.3, 0.2, Math.PI * 1.15);
      ctx.fill();
    }
  } else if (style === 'long_straight' || style === 'curly_waves') {
    drawSpringTail(ctx, {
      anchorX: -1.6,
      anchorY: -1.8,
      baseAngle: 0.08,
      delayedHair,
      length: Math.max(24, len),
      rootWidth: 15.0,
      midWidth: 16.4,
      style: style === 'curly_waves' ? 'wave' : 'tapered',
      baseColor: hairColors.base,
      shadeColor: hairColors.shade,
      lightColor: hairColors.light,
      rim,
    });
  } else if (style === 'pixie_short' || profile.isMale) {
    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.arc(-1.2, -2.4, 9.4, 0, Math.PI * 2);
    ctx.fill();
    drawTaperedLock(ctx, {
      x0: -9.2,
      y0: 0.2,
      tipX: -13.2,
      tipY: 4.4 + delayedHair.c1 * 1.6,
      baseWidth: 4.2,
      fill: hairColors.base,
      shadeFill: hairColors.shade,
    });
  } else {
    const bobLen = Math.max(12, Math.min(22, len * 0.72));
    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.moveTo(-9.6, -4.5);
    ctx.bezierCurveTo(-11.4, bobLen * 0.42, -9.8, bobLen * 0.9, -4.4, bobLen);
    ctx.lineTo(4.2, bobLen * 0.86);
    ctx.quadraticCurveTo(6.2, bobLen * 0.35, 5.2, -4.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.moveTo(-7.5, bobLen * 0.35);
    ctx.quadraticCurveTo(-5.5, bobLen * 0.92, 4.2, bobLen * 0.86);
    ctx.lineTo(3.5, bobLen * 0.45);
    ctx.closePath();
    ctx.fill();
  }

  drawHairRim(ctx, {
    cx: -1.0,
    cy: -2.0,
    rx: 9.6,
    startAngle: -Math.PI * 0.88,
    endAngle: -Math.PI * 0.25,
    rim,
  });
  ctx.restore();
}

function drawNpcFrontHairAndExtras(
  ctx: CanvasRenderingContext2D,
  args: LinelessFrontHairArgs
): void {
  const { app, profile, isBackTurn, hairColors, accentColor, rim } = args;

  drawLinelessProfileCraniumAndFace(ctx, args, {
    bangsShadow: !isBackTurn,
    drawFaceRim: !isBackTurn,
  });

  const bangs = app.hair.bangs;
  const lockBottom = Math.min(18, Math.max(6, profile.sideLockLen * 0.72));

  ctx.fillStyle = hairColors.base;
  ctx.beginPath();
  ctx.arc(-0.4, -2.6, profile.isMale ? 9.4 : 9.7, Math.PI * 0.96, Math.PI * 2.08);
  if (!isBackTurn) {
    if (bangs === 'blunt_hime') {
      ctx.lineTo(8.5, -2.0);
      ctx.lineTo(2.4, -1.6);
      ctx.lineTo(1.2, -3.4);
    } else if (bangs === 'spiky_sport' || profile.isMale) {
      ctx.lineTo(10.6, -3.6);
      ctx.lineTo(7.4, -1.2);
      ctx.lineTo(9.2, 0.2);
      ctx.lineTo(4.2, -1.4);
      ctx.lineTo(2.0, 0.4);
    } else if (bangs === 'swept_side' || bangs === 'curtain') {
      ctx.quadraticCurveTo(9.2, -1.2, 7.6, 1.4);
      ctx.quadraticCurveTo(4.4, -1.0, 1.8, 0.8);
    } else {
      ctx.lineTo(8.9, -1.4);
      ctx.lineTo(6.2, -2.2);
      ctx.lineTo(5.6, 0.2);
      ctx.lineTo(2.8, -2.0);
      ctx.lineTo(1.4, 0.4);
    }
  } else {
    ctx.lineTo(6.8, -1.5);
  }
  ctx.lineTo(-0.4, lockBottom);
  ctx.quadraticCurveTo(-4.4, lockBottom * 0.72, -5.4, 2.2);
  ctx.quadraticCurveTo(-9.2, 1.2, -9.8, -3.0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = hairColors.shade;
  ctx.beginPath();
  ctx.moveTo(-9.4, -2.5);
  ctx.quadraticCurveTo(-7.2, 2.4, -1.4, lockBottom * 0.92);
  ctx.lineTo(-0.4, lockBottom);
  ctx.quadraticCurveTo(-4.4, lockBottom * 0.72, -5.4, 2.2);
  ctx.quadraticCurveTo(-8.8, 1.0, -9.4, -2.5);
  ctx.closePath();
  ctx.fill();

  drawHairHighlightRibbon(ctx, {
    cx: -0.4,
    cy: -2.8,
    rx: 7.2,
    ry: 6.8,
    startAngle: -Math.PI * 0.78,
    endAngle: -Math.PI * 0.22,
    thickness: 1.7,
    color: hairColors.angelRing,
    segments: 2,
  });

  const acc = app.outfit.accessories[0];
  if (acc === 'headband' || acc === 'visor_band') {
    ctx.save();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = acc === 'visor_band' ? 2.3 : 1.85;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-0.4, -2.6, 8.8, -Math.PI * 0.85, -Math.PI * 0.14);
    ctx.stroke();
    ctx.restore();
  } else if (acc === 'glasses' && !isBackTurn) {
    ctx.save();
    ctx.strokeStyle = '#262B36';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.roundRect(2.6, -2.0, 4.8, 3.0, 0.9);
    ctx.moveTo(-2.5, -0.8);
    ctx.lineTo(2.6, -0.8);
    ctx.stroke();
    ctx.restore();
  } else if (acc === 'hair_bow' || acc === 'ribbon') {
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.ellipse(-7.8, -7.2, 3.1, 1.8, -0.35, 0, Math.PI * 2);
    ctx.ellipse(-6.2, -9.1, 2.7, 1.6, 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else if (acc === 'star_clip' || acc === 'hairpin') {
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(2.6, -5.6, acc === 'star_clip' ? 1.8 : 1.25, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!isBackTurn) {
    drawHairRim(ctx, {
      cx: 0,
      cy: -2.6,
      rx: 9.5,
      startAngle: -Math.PI * 0.42,
      endAngle: Math.PI * 0.08,
      rim,
    });
  }
}

function drawNpcTorsoOutfit(ctx: CanvasRenderingContext2D, args: LinelessTorsoArgs): void {
  const { app, torsoLen, twistPx, shL, shR, isBackTurn, skinTones } = args;
  const u = resolveUniformColors(args.data, app, args.profile);

  if (app.outfit.bottom === 'pleated_skort') {
    drawPleatedSkortBase(ctx, args, {
      baseColor: u.shortsBase,
      shadeColor: u.shortsShade1,
      deepShadeColor: u.shortsShade2,
      hemTrimColor: u.jerseyAccent,
      waistbandColor: u.shortsShade2,
    });
  } else {
    drawAthleticShortsBase(ctx, args, {
      baseColor: u.shortsBase,
      shadeColor: u.shortsShade2,
      waistbandColor: u.shortsShade1,
      trimColor: u.jerseyAccent,
    });
  }

  const hasChoker = app.outfit.accessories.includes('choker_band');
  drawLinelessTorsoBase(ctx, args, {
    baseColor: u.jerseyBase,
    shade1Color: u.jerseyShade1,
    shade2Color: u.jerseyShade2,
    neckOpts: hasChoker
      ? { chokerColor: u.shortsBase, chokerTrimColor: u.jerseyAccent }
      : undefined,
    drawInsideClip: (c) => {
      const top = app.outfit.top;
      const colX = twistPx * 0.24;

      if (top === 'raglan_cut') {
        c.fillStyle = u.jerseyAccent;
        c.beginPath();
        c.moveTo(shL - 1, -torsoLen - 2);
        c.lineTo(-3.8 + colX, -torsoLen - 2);
        c.lineTo(shL + 1.4, -torsoLen + 11.5);
        c.lineTo(shL - 2, -torsoLen + 11.5);
        c.closePath();
        c.fill();

        c.beginPath();
        c.moveTo(shR + 1, -torsoLen - 2);
        c.lineTo(4.0 + colX, -torsoLen - 2);
        c.lineTo(shR - 1.4, -torsoLen + 11.5);
        c.lineTo(shR + 2, -torsoLen + 11.5);
        c.closePath();
        c.fill();
      } else if (top === 'asym_slash') {
        c.fillStyle = u.jerseyAccent;
        c.beginPath();
        c.moveTo(-12, -torsoLen + 10);
        c.lineTo(13, -torsoLen + 2);
        c.lineTo(13, -torsoLen + 6.5);
        c.lineTo(-12, -torsoLen + 14.5);
        c.closePath();
        c.fill();
      } else if (top === 'crew_stripe') {
        c.fillStyle = u.jerseyAccent;
        c.beginPath();
        c.roundRect(-12, -torsoLen + 6.2, 24, 2.6, 0.4);
        c.fill();
      }

      if (!isBackTurn) {
        c.fillStyle = skinTones.base;
        c.beginPath();
        c.moveTo(-3.4 + colX, -torsoLen - 0.5);
        c.lineTo(3.4 + colX, -torsoLen - 0.5);
        c.lineTo(0.8 + colX, -torsoLen + (top === 'v_neck' ? 5.6 : 3.4));
        c.closePath();
        c.fill();

        if (top === 'collared_polo') {
          c.fillStyle = u.jerseyAccent;
          c.beginPath();
          c.moveTo(-4.4 + colX, -torsoLen - 0.5);
          c.lineTo(-0.8 + colX, -torsoLen + 3.4);
          c.lineTo(-4.0 + colX, -torsoLen + 2.8);
          c.closePath();
          c.fill();

          c.beginPath();
          c.moveTo(4.4 + colX, -torsoLen - 0.5);
          c.lineTo(1.2 + colX, -torsoLen + 3.4);
          c.lineTo(4.0 + colX, -torsoLen + 2.8);
          c.closePath();
          c.fill();
        } else if (top === 'zip_track') {
          c.strokeStyle = u.jerseyAccent;
          c.lineWidth = 1.1;
          c.beginPath();
          c.moveTo(0.6 + colX, -torsoLen + 3.0);
          c.lineTo(0.6 + colX, -1.5);
          c.stroke();
        } else {
          c.strokeStyle = u.jerseyAccent;
          c.lineWidth = 1.15;
          c.beginPath();
          c.moveTo(-3.8 + colX, -torsoLen + 0.2);
          c.lineTo(0.8 + colX, -torsoLen + (top === 'v_neck' ? 5.9 : 3.6));
          c.lineTo(3.8 + colX, -torsoLen + 0.2);
          c.stroke();
        }
      }
    },
  });

  drawJerseyNumber(ctx, args, {
    fillColor: u.jerseyAccent,
    outlineColor: '#FFFDF7',
  });
}

function drawNpcArmAndSleeve(ctx: CanvasRenderingContext2D, args: LinelessArmArgs): void {
  const { app, isBack } = args;
  const u = resolveUniformColors(args.data, app, args.profile);
  const sleeveStyle = app.outfit.sleeves;
  const sleeveBase = isBack ? u.jerseyShade1 : u.jerseyBase;
  const accentFill = isBack ? u.accentShade1 : u.jerseyAccent;

  drawLinelessArmBase(ctx, args, {
    forearmSleeveColor: sleeveStyle === 'long_cuff' ? sleeveBase : undefined,
    forearmSleeveShadeColor:
      sleeveStyle === 'long_cuff' ? deriveGarmentShade(u.jerseyBase, 2) : undefined,
    drawUpperSleeve:
      sleeveStyle === 'sleeveless'
        ? undefined
        : (c, m) => {
            drawLinelessSleeveCap(c, m, {
              length: sleeveStyle === 'short_cap' ? 6.8 : 9.8,
              baseColor: sleeveStyle === 'raglan_mid' ? accentFill : sleeveBase,
              trimColor: sleeveStyle === 'raglan_mid' ? sleeveBase : accentFill,
              trimHeight: 1.4,
            });
          },
    drawWristAccessory: app.outfit.accessories.includes('wristband')
      ? (c, m) => {
          c.fillStyle = isBack ? u.accentShade1 : u.accessoryColor;
          c.beginPath();
          c.roundRect(-1.95, m.foreArmLen - 4.4, 3.9, 3.2, 0.9);
          c.fill();
        }
      : undefined,
  });
}

function drawNpcLegAndFootwear(ctx: CanvasRenderingContext2D, args: LinelessLegArgs): void {
  const u = resolveUniformColors(args.data, args.app, args.profile);
  drawLinelessLegBase(ctx, args, {
    thighCuff:
      args.app.outfit.bottom === 'pleated_skort'
        ? null
        : {
            baseColor: u.shortsBase,
            shadeColor: u.shortsShade2,
            trimColor: u.jerseyAccent,
          },
    sock: {
      baseColor: '#FBF9F5',
    },
    kneePad: {
      baseColor: '#343850',
      trimColor: u.jerseyAccent,
    },
    shoe: {
      upperColor: '#FFFFFF',
      wingColor: u.jerseyAccent,
    },
  });
}

function createNpcLinelessSpec(
  data: CharacterData,
  app: CharacterAppearance
): LinelessCharacterRenderSpec {
  const profile = resolveLinelessProfile(data, app);
  return {
    id: data.id,
    profile,
    drawBackHair: drawNpcBackHair,
    drawFrontHairAndExtras: drawNpcFrontHairAndExtras,
    drawTorsoOutfit: drawNpcTorsoOutfit,
    drawArmAndSleeve: drawNpcArmAndSleeve,
    drawLegAndFootwear: drawNpcLegAndFootwear,
  };
}

export function resolveLinelessSpec(
  data: CharacterData,
  app: CharacterAppearance
): LinelessCharacterRenderSpec {
  const bespoke = getLinelessCharacterSpec(resolveBaseCharacterId(data.id));
  if (bespoke) return bespoke;
  return createNpcLinelessSpec(data, app);
}

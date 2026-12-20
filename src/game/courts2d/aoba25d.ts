import {
  DEFAULT_MATCH_BOARD_STATE,
  SUNLIT_GYM_LAYOUT,
  paintPerspectiveCourtLines,
  type MatchBoardState,
} from '../sunlitGym25d';
import {
  OUTLINE,
  paintAnimeCloud,
  paintChainLinkSpan,
  paintCompactCourtFlipBoard,
  paintSoftGlow,
} from './shared25d';

// Procedural 2.5D anime outdoor spring schoolyard court for Aoba High ('aoba').
// 100% Canvas 2D vector/gradient rendering: zero external images, zero ctx.shadowBlur, finite geometry, Zero-GC live pass.

interface DriftingPetal {
  baseX: number;
  baseY: number;
  speedX: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  rotSpeed: number;
  phase: number;
  rx: number;
  ry: number;
  color: string;
}

const DRIFTING_PETALS: readonly DriftingPetal[] = (() => {
  const palette = ['#FFDCE8', '#F9C4D6', '#FFF0F5', '#F4B4C9', '#FFE8F0'];
  const list: DriftingPetal[] = [];
  for (let i = 0; i < 26; i++) {
    const s = (i * 73 + 19) % 100;
    list.push({
      baseX: ((i * 149 + 64) % 1280),
      baseY: ((i * 97 + 28) % 640),
      speedX: 14 + (i % 5) * 4.2,
      speedY: 16 + (i % 4) * 5.4,
      swayAmp: 12 + (s % 16),
      swayFreq: 1.0 + (i % 6) * 0.24,
      rotSpeed: (i % 2 === 0 ? 1 : -1) * (1.2 + (i % 4) * 0.45),
      phase: i * 0.91,
      rx: 3.2 + (i % 3) * 1.15,
      ry: 1.7 + (i % 2) * 0.65,
      color: palette[i % palette.length],
    });
  }
  return list;
})();

const FALLEN_PETALS: ReadonlyArray<{ x: number; y: number; rx: number; ry: number; a: number; c: string }> = (() => {
  const colors = ['#FCE0EA', '#F4B8CB', '#FFF1F6', '#EAA6BC'];
  const list: Array<{ x: number; y: number; rx: number; ry: number; a: number; c: string }> = [];
  const seeds = [
    [52, 502], [96, 518], [134, 492], [178, 536], [216, 488], [262, 512], [118, 578],
    [186, 616], [78, 646], [244, 658], [322, 496], [386, 508], [452, 488], [516, 496],
    [578, 486], [712, 488], [768, 496], [834, 490], [906, 504], [974, 492], [1036, 514],
    [1092, 494], [1148, 526], [1196, 506], [1234, 542], [1124, 574], [1184, 608], [1240, 644],
    [1048, 636], [964, 668], [342, 676], [148, 686], [892, 684], [478, 662], [798, 656],
    [64, 558], [1214, 574], [292, 542], [1018, 552], [536, 512], [744, 516],
  ];
  for (let i = 0; i < seeds.length; i++) {
    const [x, y] = seeds[i];
    list.push({
      x,
      y,
      rx: 2.6 + (i % 3) * 0.9,
      ry: 1.2 + (i % 2) * 0.45,
      a: ((i * 53) % 314) / 100,
      c: colors[i % colors.length],
    });
  }
  return list;
})();

const SWAY_TWIG_TIPS: ReadonlyArray<{ x: number; y: number; r: number; phase: number; color: string }> = [
  { x: 256, y: 84, r: 9, phase: 0.2, color: '#FFE4EE' },
  { x: 312, y: 66, r: 7.5, phase: 1.1, color: '#F9C4D6' },
  { x: 184, y: 124, r: 8.5, phase: 2.0, color: '#FFF0F6' },
  { x: 988, y: 74, r: 8, phase: 0.7, color: '#FFE4EE' },
  { x: 1054, y: 112, r: 9.5, phase: 1.8, color: '#F9C4D6' },
  { x: 1138, y: 146, r: 8, phase: 2.6, color: '#FFF0F6' },
];

// ============================================================================
// 1. FAR SKY LAYER
// ============================================================================

export function paintAobaFarSky(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  padX: number,
  padTop: number
): void {
  const skyGrad = ctx.createLinearGradient(0, -padTop, 0, Math.min(H, 490));
  skyGrad.addColorStop(0, '#5EA5E7');
  skyGrad.addColorStop(0.28, '#87C2F2');
  skyGrad.addColorStop(0.58, '#B8DDF7');
  skyGrad.addColorStop(0.84, '#E4F1F7');
  skyGrad.addColorStop(1, '#F6F1E9');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, H + padTop + 40);

  // Soft spring sunlight bloom from upper-left sky
  paintSoftGlow(ctx, 260, 74, 340, 210, 'rgba(255, 252, 236, 0.42)', 'rgba(255, 252, 236, 0)');
  paintSoftGlow(ctx, 640, 340, 420, 150, 'rgba(255, 248, 238, 0.34)', 'rgba(255, 248, 238, 0)');

  // Sculpted anime spring cumulus clouds
  paintAnimeCloud(ctx, 434, 48, 1.32, 0.92, '#FFFFFF', 'rgba(156, 192, 226, 0.56)');
  paintAnimeCloud(ctx, 512, 92, 0.88, 0.68, '#FFFDF9', 'rgba(164, 198, 230, 0.48)');
  paintAnimeCloud(ctx, 326, 138, 0.72, 0.54, '#FFFFFF', 'rgba(168, 200, 232, 0.44)');
  paintAnimeCloud(ctx, 846, 86, 1.18, 0.82, '#FFFFFF', 'rgba(158, 194, 228, 0.54)');
  paintAnimeCloud(ctx, 944, 126, 0.96, 0.66, '#FFFDF9', 'rgba(166, 200, 232, 0.48)');
  paintAnimeCloud(ctx, 644, 198, 0.86, 0.46, 'rgba(255, 255, 255, 0.84)', 'rgba(182, 210, 236, 0.34)');
  paintAnimeCloud(ctx, 538, 224, 0.66, 0.38, 'rgba(255, 253, 250, 0.78)', 'rgba(186, 212, 236, 0.28)');

  // Distant campus buildings visible across the spring courtyard
  paintDistantCampusSkyline(ctx);
}

function paintDistantCampusSkyline(ctx: CanvasRenderingContext2D): void {
  ctx.save();

  // Far-left distant school wing behind left hero building
  ctx.fillStyle = '#D8DCE0';
  ctx.strokeStyle = 'rgba(72, 76, 88, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(318, 178);
  ctx.lineTo(400, 178);
  ctx.lineTo(436, 198);
  ctx.lineTo(436, 354);
  ctx.lineTo(318, 354);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Side shade on far-left distant wing
  ctx.fillStyle = '#C4CBD4';
  ctx.fillRect(400, 182, 36, 170);

  // Subtle horizontal concrete bands & windows on far-left wing
  ctx.fillStyle = '#92A9BD';
  for (let row = 0; row < 3; row++) {
    const wy = 200 + row * 38;
    ctx.fillRect(328, wy, 62, 18);
    ctx.fillStyle = '#B8CEDE';
    ctx.fillRect(328, wy, 62, 5);
    ctx.fillStyle = '#8299AE';
    ctx.fillRect(406, wy + 5, 22, 16);
    ctx.fillStyle = '#92A9BD';
  }

  // Tiny distant utility pole & power lines in center gap
  ctx.strokeStyle = 'rgba(116, 130, 146, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(646, 254);
  ctx.lineTo(646, 336);
  ctx.moveTo(638, 266);
  ctx.lineTo(654, 266);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(120, 134, 150, 0.34)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(602, 272);
  ctx.quadraticCurveTo(626, 278, 646, 266);
  ctx.quadraticCurveTo(672, 278, 702, 269);
  ctx.stroke();

  // Far-center small pale annex
  ctx.fillStyle = '#D7DEE2';
  ctx.fillRect(654, 266, 48, 78);
  ctx.fillStyle = '#A8BAC8';
  ctx.fillRect(660, 278, 36, 10);
  ctx.fillRect(660, 296, 36, 10);

  // Center-right distant 3-story campus building
  ctx.fillStyle = '#E5E1D8';
  ctx.strokeStyle = 'rgba(78, 74, 72, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.fillRect(694, 220, 232, 142);
  ctx.strokeRect(694, 220, 232, 142);

  // Roof parapet & shadow strip
  ctx.fillStyle = '#CFCBC1';
  ctx.fillRect(690, 214, 240, 8);
  ctx.strokeRect(690, 214, 240, 8);

  // Distant rows of muted blue classroom windows
  for (let row = 0; row < 3; row++) {
    const wy = 234 + row * 36;
    for (let col = 0; col < 5; col++) {
      const wx = 706 + col * 42;
      ctx.fillStyle = '#8FA7B8';
      ctx.fillRect(wx, wy, 32, 19);
      ctx.fillStyle = '#C4D9E6';
      ctx.fillRect(wx + 2, wy + 2, 14, 7);
      ctx.strokeStyle = 'rgba(92, 98, 108, 0.45)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(wx, wy, 32, 19);
    }
  }

  // Soft misty distant foliage & pale pink sakura behind central gate
  const mistSakura = [
    [606, 314, 34, 24],
    [640, 304, 38, 26],
    [676, 314, 34, 22],
    [572, 326, 28, 20],
  ];
  for (const [cx, cy, rx, ry] of mistSakura) {
    ctx.fillStyle = 'rgba(244, 204, 218, 0.72)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 236, 243, 0.75)';
    ctx.beginPath();
    ctx.ellipse(cx - 4, cy - 5, rx * 0.72, ry * 0.64, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant soft green tree line behind perimeter wall
  ctx.fillStyle = 'rgba(136, 174, 134, 0.56)';
  ctx.fillRect(540, 326, 220, 34);

  ctx.restore();
}

// ============================================================================
// 2. INTERIOR LAYER (Buildings, Courtyard, Trees, Fence, Court & Overhangs)
// ============================================================================

export function paintAobaInterior(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  padTop: number,
  padBottom: number
): void {
  // Background left & right 3-story cream-beige Japanese school buildings
  paintLeftSchoolBuilding(ctx, padX, horizonY);
  paintRightSchoolBuilding(ctx, W, padX, horizonY);

  // Courtyard, distant gate, walkway, bike sheds, trees, bleachers & central stairs
  paintMidgroundCourtyard(ctx, W, horizonY, padX);

  // Green B40 chain-link perimeter fence wings (left & right of central stairs)
  paintPerimeterFence(ctx, W, horizonY, padX);

  // Muted sage-green outdoor court surface, dappled shadows, fallen petals & perspective court lines
  paintCourtSurface(ctx, W, H, floorY, horizonY, padX, padBottom);

  // Overarching dark-bark sakura branches heavy with pink blossoms in upper-left & upper-right corners
  paintOverhangingSakuraBranches(ctx, W, padX, padTop);
}

// --- Left 3-Story Cream-Beige School Building with Exterior Zig-Zag Staircase ---
function paintLeftSchoolBuilding(
  ctx: CanvasRenderingContext2D,
  padX: number,
  horizonY: number
): void {
  ctx.save();

  const bTop = 88;
  const bBot = horizonY - 70;
  const frontRight = 270;
  const sideRight = 334;

  // Main sunlit front facade
  const frontGrad = ctx.createLinearGradient(-padX, bTop, frontRight, bBot);
  frontGrad.addColorStop(0, '#F3E9D8');
  frontGrad.addColorStop(0.6, '#E8DEC9');
  frontGrad.addColorStop(1, '#DBD0BB');
  ctx.fillStyle = frontGrad;
  ctx.fillRect(-padX, bTop, frontRight + padX, bBot - bTop);

  // Angled shaded side return wall on right
  const sideGrad = ctx.createLinearGradient(frontRight, bTop, sideRight, bBot);
  sideGrad.addColorStop(0, '#CFC3B0');
  sideGrad.addColorStop(1, '#B7AB98');
  ctx.fillStyle = sideGrad;
  ctx.beginPath();
  ctx.moveTo(frontRight, bTop);
  ctx.lineTo(sideRight, bTop + 36);
  ctx.lineTo(sideRight, bBot);
  ctx.lineTo(frontRight, bBot);
  ctx.closePath();
  ctx.fill();

  // Rooftop cornice & parapet cap
  ctx.fillStyle = '#EFE5D3';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-padX, bTop - 8);
  ctx.lineTo(frontRight + 4, bTop - 8);
  ctx.lineTo(sideRight + 4, bTop + 30);
  ctx.lineTo(sideRight + 4, bTop + 42);
  ctx.lineTo(frontRight, bTop + 8);
  ctx.lineTo(-padX, bTop + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Building outline edges
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(frontRight, bTop + 8);
  ctx.lineTo(frontRight, bBot);
  ctx.moveTo(sideRight, bTop + 42);
  ctx.lineTo(sideRight, bBot);
  ctx.stroke();

  // Concrete horizontal floor bands & vertical structural piers
  const floorYs = [bTop + 88, bTop + 178, bTop + 266];
  ctx.fillStyle = '#DDD2BE';
  for (const fy of floorYs) {
    ctx.fillRect(-padX, fy, 174 + padX, 11);
    ctx.strokeStyle = 'rgba(58, 42, 42, 0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-padX, fy);
    ctx.lineTo(174, fy);
    ctx.moveTo(-padX, fy + 11);
    ctx.lineTo(174, fy + 11);
    ctx.stroke();
  }

  // Classroom windows (3 floors x 2 wide bays left of stairwell)
  const bayXs = [-6, 86];
  const winRows = [bTop + 26, bTop + 114, bTop + 204];
  for (let r = 0; r < winRows.length; r++) {
    const wy = winRows[r];
    for (const bx of bayXs) {
      paintSchoolWindowBay(ctx, bx, wy, 78, 52, 3);
    }
  }

  // Side return wall small corridor windows (perspective)
  for (let r = 0; r < 3; r++) {
    const wy = bTop + 56 + r * 86;
    ctx.fillStyle = '#708494';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(frontRight + 10, wy);
    ctx.lineTo(frontRight + 28, wy + 10);
    ctx.lineTo(frontRight + 28, wy + 40);
    ctx.lineTo(frontRight + 10, wy + 31);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#8FA6B7';
    ctx.beginPath();
    ctx.moveTo(frontRight + 40, wy + 16);
    ctx.lineTo(frontRight + 54, wy + 24);
    ctx.lineTo(frontRight + 54, wy + 52);
    ctx.lineTo(frontRight + 40, wy + 45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Open Exterior Zig-Zag Concrete Staircase Bay (x: 176..258)
  const stL = 176;
  const stR = 258;
  const stTop = bTop + 22;
  const stBot = bBot;

  // Deep shaded stairwell recess
  const recessGrad = ctx.createLinearGradient(stL, stTop, stR, stTop);
  recessGrad.addColorStop(0, '#7B736A');
  recessGrad.addColorStop(0.55, '#92897F');
  recessGrad.addColorStop(1, '#A59B90');
  ctx.fillStyle = recessGrad;
  ctx.fillRect(stL, stTop, stR - stL, stBot - stTop);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(stL, stTop, stR - stL, stBot - stTop);

  // Subtle recessed interior doorways on landings
  ctx.fillStyle = '#605A54';
  ctx.fillRect(stL + 8, stTop + 18, 22, 46);
  ctx.fillRect(stL + 8, stTop + 106, 22, 46);
  ctx.fillRect(stL + 8, stTop + 194, 22, 46);

  // Zig-zag concrete stair flights & landings (3 levels)
  const paintStairFlight = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    thickness: number
  ) => {
    // Concrete stringer slab
    ctx.fillStyle = '#DDD2C0';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x2, y2 + thickness);
    ctx.lineTo(x1, y1 + thickness);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Underside shade
    ctx.fillStyle = '#AFA494';
    ctx.beginPath();
    ctx.moveTo(x1, y1 + thickness * 0.55);
    ctx.lineTo(x2, y2 + thickness * 0.55);
    ctx.lineTo(x2, y2 + thickness);
    ctx.lineTo(x1, y1 + thickness);
    ctx.closePath();
    ctx.fill();

    // Steel handrail & vertical balusters
    const railH = 22;
    ctx.strokeStyle = '#62686E';
    ctx.lineWidth = 1.1;
    const steps = 6;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const rx = x1 + (x2 - x1) * f;
      const ry = y1 + (y2 - y1) * f;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx, ry - railH);
    }
    ctx.stroke();

    ctx.strokeStyle = '#4B5056';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1 - railH);
    ctx.lineTo(x2, y2 - railH);
    ctx.stroke();
  };

  // Level 3 landing & flight down-right then down-left
  paintStairFlight(stL, stTop + 68, stL + 28, stTop + 68, 10);
  paintStairFlight(stL + 28, stTop + 68, stR, stTop + 108, 11);
  paintStairFlight(stR, stTop + 108, stL + 16, stTop + 150, 11);
  // Level 2 landing & flight
  paintStairFlight(stL, stTop + 152, stL + 28, stTop + 152, 10);
  paintStairFlight(stL + 28, stTop + 152, stR, stTop + 194, 11);
  paintStairFlight(stR, stTop + 194, stL + 16, stTop + 238, 11);
  // Level 1 landing & flight to ground
  paintStairFlight(stL, stTop + 240, stL + 28, stTop + 240, 10);
  paintStairFlight(stL + 28, stTop + 240, stR, stTop + 282, 11);

  ctx.restore();
}

function paintSchoolWindowBay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  panes: number
): void {
  // Recessed shadow frame
  ctx.fillStyle = '#BFB5A4';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 6);

  // Glass gradient
  const glassGrad = ctx.createLinearGradient(x, y, x, y + h);
  glassGrad.addColorStop(0, '#6B8296');
  glassGrad.addColorStop(0.55, '#89A4B8');
  glassGrad.addColorStop(1, '#586E80');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(x, y, w, h);

  // Diagonal sky reflection highlight
  ctx.fillStyle = 'rgba(202, 226, 240, 0.36)';
  ctx.beginPath();
  ctx.moveTo(x + 4, y + 2);
  ctx.lineTo(x + w * 0.56, y + 2);
  ctx.lineTo(x + w * 0.34, y + h - 2);
  ctx.lineTo(x + 4, y + h - 2);
  ctx.closePath();
  ctx.fill();

  // Horizontal transom & vertical mullions
  ctx.strokeStyle = '#DADCE0';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.34);
  ctx.lineTo(x + w, y + h * 0.34);
  for (let i = 1; i < panes; i++) {
    const mx = x + (w * i) / panes;
    ctx.moveTo(mx, y);
    ctx.lineTo(mx, y + h);
  }
  ctx.stroke();

  // Outer ink outline & concrete sill
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#E8DFCE';
  ctx.fillRect(x - 3, y + h, w + 6, 4.5);
  ctx.strokeRect(x - 3, y + h, w + 6, 4.5);
}

// --- Right 3-Story Cream-Beige School Building in Perspective ---
function paintRightSchoolBuilding(
  ctx: CanvasRenderingContext2D,
  W: number,
  padX: number,
  horizonY: number
): void {
  ctx.save();

  const x0 = 916;
  const x1 = W + padX;
  const topY0 = 182;
  const topY1 = 42;
  const botY = horizonY - 68;

  const roofYAt = (x: number) => topY0 + ((x - x0) / (x1 - x0)) * (topY1 - topY0);

  // Perspective rooftop safety railing
  ctx.strokeStyle = '#6C8492';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = x0 + 8; x <= x1; x += 18) {
    const ry = roofYAt(x) - 4;
    ctx.moveTo(x, ry);
    ctx.lineTo(x, ry - 20);
  }
  ctx.stroke();

  ctx.strokeStyle = '#5B7280';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0 + 6, roofYAt(x0 + 6) - 24);
  ctx.lineTo(x1, roofYAt(x1) - 24);
  ctx.moveTo(x0 + 6, roofYAt(x0 + 6) - 14);
  ctx.lineTo(x1, roofYAt(x1) - 14);
  ctx.stroke();

  // Main facade polygon
  const wallGrad = ctx.createLinearGradient(x0, topY0, x1, botY);
  wallGrad.addColorStop(0, '#E3D9C7');
  wallGrad.addColorStop(0.5, '#EFE6D5');
  wallGrad.addColorStop(1, '#E0D5C2');
  ctx.fillStyle = wallGrad;
  ctx.beginPath();
  ctx.moveTo(x0, topY0);
  ctx.lineTo(x1, topY1);
  ctx.lineTo(x1, botY);
  ctx.lineTo(x0, botY);
  ctx.closePath();
  ctx.fill();

  // Narrow far-left return edge of right building
  ctx.fillStyle = '#C9BEAC';
  ctx.beginPath();
  ctx.moveTo(x0 - 12, topY0 + 8);
  ctx.lineTo(x0, topY0);
  ctx.lineTo(x0, botY);
  ctx.lineTo(x0 - 12, botY);
  ctx.closePath();
  ctx.fill();

  // Perspective roofline cornice band
  ctx.fillStyle = '#DDD2BF';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x0 - 6, topY0 - 6);
  ctx.lineTo(x1, topY1 - 8);
  ctx.lineTo(x1, topY1 + 8);
  ctx.lineTo(x0 - 6, topY0 + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horizontal perspective floor bands (3 stories)
  const bayXs = [928, 976, 1030, 1094, 1166, 1246, x1];
  const floorFracs = [0.12, 0.42, 0.72];

  // Vertical concrete structural piers
  for (let i = 0; i < bayXs.length - 1; i++) {
    const bx = bayXs[i];
    const pierW = 8 + i * 1.4;
    ctx.fillStyle = '#E5DAC6';
    ctx.fillRect(bx - pierW * 0.5, roofYAt(bx) + 6, pierW, botY - roofYAt(bx) - 6);
    ctx.strokeStyle = 'rgba(58, 42, 42, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(bx - pierW * 0.5, roofYAt(bx) + 6);
    ctx.lineTo(bx - pierW * 0.5, botY);
    ctx.stroke();
  }

  // Perspective classroom windows across bays & 3 floors
  for (let b = 0; b < bayXs.length - 1; b++) {
    const lx = bayXs[b] + 6;
    const rx = bayXs[b + 1] - 6;
    if (rx - lx < 16) continue;

    for (let f = 0; f < floorFracs.length; f++) {
      const frac0 = floorFracs[f];
      const frac1 = frac0 + 0.21;
      const lyTop = roofYAt(lx) + 12 + (botY - roofYAt(lx) - 16) * frac0;
      const ryTop = roofYAt(rx) + 12 + (botY - roofYAt(rx) - 16) * frac0;
      const lyBot = roofYAt(lx) + 12 + (botY - roofYAt(lx) - 16) * frac1;
      const ryBot = roofYAt(rx) + 12 + (botY - roofYAt(rx) - 16) * frac1;

      // Glass quad
      ctx.fillStyle = '#758FA2';
      ctx.beginPath();
      ctx.moveTo(lx, lyTop);
      ctx.lineTo(rx, ryTop);
      ctx.lineTo(rx, ryBot);
      ctx.lineTo(lx, lyBot);
      ctx.closePath();
      ctx.fill();

      // Sky reflection sheen
      ctx.fillStyle = 'rgba(196, 222, 238, 0.38)';
      ctx.beginPath();
      ctx.moveTo(lx + 2, lyTop + 2);
      ctx.lineTo(lx + (rx - lx) * 0.55, lyTop + (ryTop - lyTop) * 0.55 + 2);
      ctx.lineTo(lx + (rx - lx) * 0.35, lyBot + (ryBot - lyBot) * 0.35 - 2);
      ctx.lineTo(lx + 2, lyBot - 2);
      ctx.closePath();
      ctx.fill();

      // Window mullions (2-3 vertical + 1 transom)
      const midX = (lx + rx) * 0.5;
      const midTopY = (lyTop + ryTop) * 0.5;
      const midBotY = (lyBot + ryBot) * 0.5;
      ctx.strokeStyle = '#DFE2E6';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(midX, midTopY);
      ctx.lineTo(midX, midBotY);
      ctx.moveTo(lx, lyTop + (lyBot - lyTop) * 0.36);
      ctx.lineTo(rx, ryTop + (ryBot - ryTop) * 0.36);
      ctx.stroke();

      // Window frame outline
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(lx, lyTop);
      ctx.lineTo(rx, ryTop);
      ctx.lineTo(rx, ryBot);
      ctx.lineTo(lx, lyBot);
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Ground-floor school entrance canopy around x: 1054..1122
  ctx.fillStyle = '#CFC5B4';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(1054, botY - 56, 68, 10);
  ctx.strokeRect(1054, botY - 56, 68, 10);
  ctx.fillStyle = '#5E7280';
  ctx.fillRect(1062, botY - 46, 52, 46);
  ctx.strokeRect(1062, botY - 46, 52, 46);

  ctx.restore();
}

// --- Midground Courtyard, Gate, Bike Sheds, Sakura/Green Trees, Bleachers & Stairs ---
function paintMidgroundCourtyard(
  ctx: CanvasRenderingContext2D,
  W: number,
  horizonY: number,
  padX: number
): void {
  ctx.save();

  // Warm sunlit courtyard ground terrace behind bleachers
  const terraceGrad = ctx.createLinearGradient(0, 344, 0, horizonY);
  terraceGrad.addColorStop(0, '#E2CCBA');
  terraceGrad.addColorStop(0.55, '#D8BFA9');
  terraceGrad.addColorStop(1, '#C9B4A0');
  ctx.fillStyle = terraceGrad;
  ctx.fillRect(-padX, 346, W + padX * 2, horizonY - 346);

  // Distant brick/concrete perimeter wall & central school gate
  const wallY = 348;
  const wallH = 30;
  ctx.fillStyle = '#D5CFC3';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.fillRect(530, wallY, 72, wallH);
  ctx.strokeRect(530, wallY, 72, wallH);
  ctx.fillRect(694, wallY, 72, wallH);
  ctx.strokeRect(694, wallY, 72, wallH);

  // Bright sunlit road opening behind the gate
  ctx.fillStyle = '#EFF3F0';
  ctx.fillRect(602, wallY - 2, 92, wallH + 4);

  // Brick school gate pillars
  const drawGatePillar = (px: number) => {
    ctx.fillStyle = '#B8927E';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.fillRect(px, wallY - 6, 14, wallH + 8);
    ctx.strokeRect(px, wallY - 6, 14, wallH + 8);
    ctx.fillStyle = '#E4DDD2';
    ctx.fillRect(px - 2, wallY - 9, 18, 4.5);
    ctx.strokeRect(px - 2, wallY - 9, 18, 4.5);
  };
  drawGatePillar(596);
  drawGatePillar(686);

  // Twin iron-bar school gates (partially open at center)
  const drawGateLeaf = (gx: number, gw: number) => {
    ctx.strokeStyle = '#5B6770';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(gx, wallY + 2, gw, wallH - 3);
    ctx.beginPath();
    for (let x = gx + 5; x < gx + gw; x += 5) {
      ctx.moveTo(x, wallY + 2);
      ctx.lineTo(x, wallY + wallH - 1);
    }
    ctx.moveTo(gx, wallY + 11);
    ctx.lineTo(gx + gw, wallY + 11);
    ctx.moveTo(gx, wallY + 22);
    ctx.lineTo(gx + gw, wallY + 22);
    ctx.stroke();
  };
  drawGateLeaf(611, 24);
  drawGateLeaf(661, 24);

  // Central sunlit terracotta-beige paved stone walkway leading from gate to stairs
  ctx.fillStyle = '#E8CBB6';
  ctx.beginPath();
  ctx.moveTo(604, 378);
  ctx.lineTo(692, 378);
  ctx.lineTo(754, 412);
  ctx.lineTo(544, 412);
  ctx.closePath();
  ctx.fill();

  // Subtle stone walkway joint lines
  ctx.strokeStyle = 'rgba(136, 102, 82, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(576, 392);
  ctx.lineTo(722, 392);
  ctx.moveTo(558, 404);
  ctx.lineTo(740, 404);
  ctx.moveTo(648, 378);
  ctx.lineTo(648, 412);
  ctx.stroke();

  // Covered bicycle parking sheds (left & right behind fence)
  paintBikeShed(ctx, 366, 340, 140, 62);
  paintBikeShed(ctx, 818, 340, 138, 62);

  // Midground fresh green trees (flanking the hero sakura trees)
  paintTreeTrunk(ctx, 356, 406, 98, 12, -4);
  paintGreenTreeCrown(ctx, 354, 286, 62, 54, 1);

  paintTreeTrunk(ctx, 948, 406, 90, 11, 4);
  paintGreenTreeCrown(ctx, 950, 304, 52, 46, 2);

  // Lush pink cherry-blossom (sakura) trees behind the fence
  // Far-left sakura
  paintTreeTrunk(ctx, 56, 406, 116, 14, -6);
  paintSakuraCrown(ctx, 54, 272, 92, 68, 11);

  // Left-center hero sakura
  paintTreeTrunk(ctx, 514, 404, 132, 16, -6);
  paintSakuraCrown(ctx, 510, 248, 116, 82, 23);

  // Right-center hero sakura
  paintTreeTrunk(ctx, 812, 404, 132, 16, 5);
  paintSakuraCrown(ctx, 814, 246, 118, 82, 37);

  // Far-right sakura
  paintTreeTrunk(ctx, 1236, 406, 112, 14, 6);
  paintSakuraCrown(ctx, 1232, 276, 88, 66, 49);

  // Trimmed courtyard hedges behind the bleachers
  paintHedgeStrip(ctx, -padX, 112, 384, 416);
  paintHedgeStrip(ctx, 326, 548, 386, 412);
  paintHedgeStrip(ctx, 752, 974, 386, 412);
  paintHedgeStrip(ctx, 1178, W + padX, 384, 416);

  // Angled concrete retaining walls at far-left & far-right wings
  ctx.fillStyle = '#B8B8B2';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-padX, 424);
  ctx.lineTo(108, 406);
  ctx.lineTo(108, horizonY);
  ctx.lineTo(-padX, horizonY + 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(W + padX, 424);
  ctx.lineTo(1184, 406);
  ctx.lineTo(1184, horizonY);
  ctx.lineTo(W + padX, horizonY + 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Concrete stepped bleachers on left & right wings (behind chain-link fence)
  paintConcreteBleachers(ctx, 108, 548, 410, horizonY);
  paintConcreteBleachers(ctx, 752, 1184, 410, horizonY);

  // Two subtle blue Japanese school club banners behind the fence
  paintClubBanner(ctx, 282, 352);
  paintClubBanner(ctx, 790, 354);

  // Wide central concrete stairs leading down to the court
  paintCentralConcreteStairs(ctx, 548, 752, 408, horizonY);

  ctx.restore();
}

function paintBikeShed(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.save();

  // Steel support posts
  ctx.strokeStyle = '#53626A';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i <= 3; i++) {
    const px = x + 10 + ((w - 20) * i) / 3;
    ctx.moveTo(px, y + 10);
    ctx.lineTo(px, y + h);
  }
  ctx.stroke();

  // Parked bicycle wheel & frame silhouettes underneath
  ctx.strokeStyle = 'rgba(66, 78, 86, 0.58)';
  ctx.lineWidth = 1.3;
  for (let bx = x + 16; bx < x + w - 14; bx += 14) {
    ctx.beginPath();
    ctx.arc(bx, y + h - 8, 7, 0, Math.PI * 2);
    ctx.moveTo(bx, y + h - 8);
    ctx.lineTo(bx + 4, y + h - 20);
    ctx.lineTo(bx + 9, y + h - 22);
    ctx.stroke();
  }

  // Sloped corrugated roof canopy
  ctx.fillStyle = '#7D8E98';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x - 4, y + 8);
  ctx.lineTo(x + 14, y);
  ctx.lineTo(x + w - 14, y);
  ctx.lineTo(x + w + 4, y + 8);
  ctx.lineTo(x + w + 2, y + 14);
  ctx.lineTo(x - 2, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Roof sunlit highlight strip
  ctx.fillStyle = '#A8B8C2';
  ctx.fillRect(x + 12, y + 2, w - 24, 3.5);

  ctx.restore();
}

function paintTreeTrunk(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  height: number,
  baseW: number,
  leanX: number
): void {
  const topX = baseX + leanX;
  const topY = baseY - height;

  ctx.save();
  ctx.fillStyle = '#5D443B';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.moveTo(baseX - baseW * 0.55, baseY);
  ctx.quadraticCurveTo(baseX - baseW * 0.3, baseY - height * 0.5, topX - baseW * 0.25, topY);
  ctx.lineTo(topX + baseW * 0.25, topY);
  ctx.quadraticCurveTo(baseX + baseW * 0.32, baseY - height * 0.5, baseX + baseW * 0.58, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Forked upper branches into crown
  ctx.strokeStyle = '#5D443B';
  ctx.lineWidth = Math.max(3, baseW * 0.34);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(topX, topY + 12);
  ctx.lineTo(topX - 34, topY - 26);
  ctx.moveTo(topX, topY + 10);
  ctx.lineTo(topX + 36, topY - 22);
  ctx.moveTo(topX - 4, topY + 6);
  ctx.lineTo(topX + 4, topY - 34);
  ctx.stroke();

  // Sunlit left bark edge
  ctx.strokeStyle = '#846559';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(baseX - baseW * 0.34, baseY - 4);
  ctx.quadraticCurveTo(baseX - baseW * 0.2, baseY - height * 0.5, topX - baseW * 0.14, topY + 4);
  ctx.stroke();
  ctx.restore();
}

function paintSakuraCrown(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number
): void {
  ctx.save();
  const puffs = [
    [-0.58, 0.18, 0.42, 0.38],
    [0.56, 0.16, 0.44, 0.38],
    [-0.36, -0.22, 0.46, 0.42],
    [0.34, -0.2, 0.46, 0.42],
    [0.0, -0.38, 0.48, 0.44],
    [-0.18, 0.16, 0.46, 0.38],
    [0.2, 0.18, 0.44, 0.36],
    [0.0, -0.02, 0.52, 0.44],
  ];

  // Deep rose-pink underside shadow puffs
  ctx.fillStyle = '#D592A8';
  for (let i = 0; i < puffs.length; i++) {
    const [ox, oy, prx, pry] = puffs[i];
    const jitter = ((seed + i * 17) % 9 - 4) * 1.4;
    ctx.beginPath();
    ctx.ellipse(cx + ox * rx + jitter, cy + oy * ry + 9, prx * rx, pry * ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mid sakura pink body
  ctx.fillStyle = '#F5BCCE';
  for (let i = 0; i < puffs.length; i++) {
    const [ox, oy, prx, pry] = puffs[i];
    const jitter = ((seed + i * 13) % 7 - 3) * 1.3;
    ctx.beginPath();
    ctx.ellipse(cx + ox * rx + jitter, cy + oy * ry + 1, prx * rx * 0.94, pry * ry * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bright sunlit upper-left blossom puffs
  ctx.fillStyle = '#FFE2EC';
  for (let i = 0; i < puffs.length; i++) {
    const [ox, oy, prx, pry] = puffs[i];
    ctx.beginPath();
    ctx.ellipse(
      cx + ox * rx - rx * 0.06,
      cy + oy * ry - ry * 0.1,
      prx * rx * 0.72,
      pry * ry * 0.68,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Crisp white-pink petal highlights on crown top
  ctx.fillStyle = '#FFF6F9';
  for (let i = 0; i < 5; i++) {
    const [ox, oy, prx, pry] = puffs[i];
    ctx.beginPath();
    ctx.ellipse(
      cx + ox * rx - rx * 0.1,
      cy + oy * ry - ry * 0.18,
      prx * rx * 0.42,
      pry * ry * 0.36,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  ctx.restore();
}

function paintGreenTreeCrown(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number
): void {
  ctx.save();
  const puffs = [
    [-0.46, 0.2, 0.46, 0.42],
    [0.44, 0.18, 0.46, 0.4],
    [-0.24, -0.22, 0.48, 0.44],
    [0.24, -0.2, 0.46, 0.42],
    [0.0, -0.36, 0.46, 0.42],
    [0.0, 0.04, 0.54, 0.44],
  ];

  ctx.fillStyle = '#538047';
  for (let i = 0; i < puffs.length; i++) {
    const [ox, oy, prx, pry] = puffs[i];
    const j = ((seed * 11 + i * 7) % 7) - 3;
    ctx.beginPath();
    ctx.ellipse(cx + ox * rx + j, cy + oy * ry + 7, prx * rx, pry * ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#7CAE60';
  for (let i = 0; i < puffs.length; i++) {
    const [ox, oy, prx, pry] = puffs[i];
    ctx.beginPath();
    ctx.ellipse(cx + ox * rx - 2, cy + oy * ry, prx * rx * 0.9, pry * ry * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#B2DA86';
  for (let i = 0; i < 4; i++) {
    const [ox, oy, prx, pry] = puffs[i + 1];
    ctx.beginPath();
    ctx.ellipse(cx + ox * rx - 5, cy + oy * ry - 8, prx * rx * 0.56, pry * ry * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function paintHedgeStrip(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  topY: number,
  botY: number
): void {
  ctx.save();
  ctx.fillStyle = '#4F7745';
  ctx.fillRect(x1, topY + 6, x2 - x1, botY - topY - 6);

  // Scalloped sunlit bush tops
  for (let x = x1 + 12; x <= x2 - 8; x += 22) {
    ctx.fillStyle = '#6B9958';
    ctx.beginPath();
    ctx.ellipse(x, topY + 10, 16, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8FC070';
    ctx.beginPath();
    ctx.ellipse(x - 3, topY + 6, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function paintConcreteBleachers(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  topY: number,
  bottomY: number
): void {
  const steps = 5;
  const totalH = bottomY - topY;
  const stepH = totalH / steps;

  ctx.save();
  for (let i = 0; i < steps; i++) {
    const sy = topY + i * stepH;
    // Tread (sunlit warm light gray)
    ctx.fillStyle = i % 2 === 0 ? '#D4D1C9' : '#CECBC3';
    ctx.fillRect(x1, sy, x2 - x1, stepH * 0.55);

    // Riser (cooler shaded concrete)
    ctx.fillStyle = '#A4A19B';
    ctx.fillRect(x1, sy + stepH * 0.55, x2 - x1, stepH * 0.45);

    ctx.strokeStyle = 'rgba(58, 42, 42, 0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, sy);
    ctx.lineTo(x2, sy);
    ctx.moveTo(x1, sy + stepH * 0.55);
    ctx.lineTo(x2, sy + stepH * 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

function paintClubBanner(ctx: CanvasRenderingContext2D, cx: number, topY: number): void {
  ctx.save();
  // Pole
  ctx.strokeStyle = '#5E646C';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, topY - 4);
  ctx.lineTo(cx, topY + 66);
  ctx.moveTo(cx - 10, topY);
  ctx.lineTo(cx + 10, topY);
  ctx.stroke();

  // Blue fabric banner
  ctx.fillStyle = '#4B74A6';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.1;
  ctx.fillRect(cx - 8, topY + 1, 16, 42);
  ctx.strokeRect(cx - 8, topY + 1, 16, 42);

  // Stylized white vertical calligraphy marks
  ctx.fillStyle = 'rgba(255, 253, 248, 0.88)';
  ctx.fillRect(cx - 2.5, topY + 7, 5, 5);
  ctx.fillRect(cx - 3.5, topY + 15, 7, 4);
  ctx.fillRect(cx - 2, topY + 22, 4, 6);
  ctx.fillRect(cx - 3, topY + 31, 6, 5);
  ctx.restore();
}

function paintCentralConcreteStairs(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  topY: number,
  bottomY: number
): void {
  ctx.save();
  const steps = 6;
  const totalH = bottomY - topY;
  const stepH = totalH / steps;

  // Steps widening subtly toward court
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const sy0 = topY + t0 * totalH;
    const syMid = sy0 + stepH * 0.54;
    const sy1 = topY + t1 * totalH;

    const lx0 = x1 + 8 - t0 * 8;
    const rx0 = x2 - 8 + t0 * 8;
    const lx1 = x1 + 8 - t1 * 8;
    const rx1 = x2 - 8 + t1 * 8;

    // Tread
    ctx.fillStyle = '#DDD9D1';
    ctx.beginPath();
    ctx.moveTo(lx0, sy0);
    ctx.lineTo(rx0, sy0);
    ctx.lineTo(rx1, syMid);
    ctx.lineTo(lx1, syMid);
    ctx.closePath();
    ctx.fill();

    // Riser
    ctx.fillStyle = '#A8A49C';
    ctx.fillRect(lx1, syMid, rx1 - lx1, sy1 - syMid);

    ctx.strokeStyle = 'rgba(58, 42, 42, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lx0, sy0);
    ctx.lineTo(rx0, sy0);
    ctx.moveTo(lx1, syMid);
    ctx.lineTo(rx1, syMid);
    ctx.stroke();
  }

  // Left & right angled concrete cheek walls
  const drawCheekWall = (topX: number, botX: number, w: number) => {
    ctx.fillStyle = '#CFCBC3';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(topX, topY - 4);
    ctx.lineTo(topX + w, topY - 4);
    ctx.lineTo(botX + w, bottomY);
    ctx.lineTo(botX, bottomY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  drawCheekWall(x1 - 2, x1 - 10, 12);
  drawCheekWall(x2 - 10, x2 - 2, 12);

  ctx.restore();
}

// --- Green B40 Chain-Link Perimeter Fence ---
function paintPerimeterFence(
  ctx: CanvasRenderingContext2D,
  W: number,
  horizonY: number,
  padX: number
): void {
  const postColor = '#4D7C5E';
  const wireColor = 'rgba(54, 84, 66, 0.34)';

  // Perspective far-left angled chain-link return
  paintPerspectiveFenceWing(ctx, -padX, 108, 282, 300, horizonY + 26, horizonY, postColor, wireColor);

  // Straight left & right back chain-link spans using shared B40 primitive
  paintChainLinkSpan(ctx, 108, 550, 300, horizonY, postColor, wireColor, 110);
  paintChainLinkSpan(ctx, 752, 1184, 300, horizonY, postColor, wireColor, 108);

  // Perspective far-right angled chain-link return
  paintPerspectiveFenceWing(ctx, 1184, W + padX, 300, 282, horizonY, horizonY + 26, postColor, wireColor);

  // Clean sunlit top-rail highlight & concrete base curb along back fence
  ctx.save();
  ctx.strokeStyle = '#7AA98A';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(108, 299);
  ctx.lineTo(550, 299);
  ctx.moveTo(752, 299);
  ctx.lineTo(1184, 299);
  ctx.stroke();

  ctx.fillStyle = '#B7B9B2';
  ctx.fillRect(106, horizonY - 4, 446, 5);
  ctx.fillRect(750, horizonY - 4, 436, 5);
  ctx.restore();
}

function paintPerspectiveFenceWing(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  topY1: number,
  topY2: number,
  botY1: number,
  botY2: number,
  postColor: string,
  wireColor: string
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x1, topY1);
  ctx.lineTo(x2, topY2);
  ctx.lineTo(x2, botY2);
  ctx.lineTo(x1, botY1);
  ctx.closePath();
  ctx.clip();

  const minTop = Math.min(topY1, topY2);
  const maxBot = Math.max(botY1, botY2);
  const h = maxBot - minTop;

  ctx.strokeStyle = wireColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = x1 - h; x <= x2 + h; x += 11) {
    ctx.moveTo(x, minTop);
    ctx.lineTo(x + h * 0.72, maxBot);
    ctx.moveTo(x + h * 0.72, minTop);
    ctx.lineTo(x, maxBot);
  }
  ctx.stroke();
  ctx.restore();

  // Top & bottom angled rails
  ctx.save();
  ctx.strokeStyle = postColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x1, topY1);
  ctx.lineTo(x2, topY2);
  ctx.moveTo(x1, botY1);
  ctx.lineTo(x2, botY2);
  ctx.stroke();

  // Intermediate vertical post
  const midX = (x1 + x2) * 0.5;
  const midTopY = (topY1 + topY2) * 0.5;
  const midBotY = (botY1 + botY2) * 0.5;
  ctx.fillStyle = postColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.fillRect(midX - 2.5, midTopY - 2, 5, midBotY - midTopY + 2);
  ctx.strokeRect(midX - 2.5, midTopY - 2, 5, midBotY - midTopY + 2);
  ctx.restore();
}

// --- Muted Sage-Green Outdoor Court Surface, Dappled Shadows & Fallen Petals ---
function paintCourtSurface(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  padBottom: number
): void {
  ctx.save();

  const courtGrad = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
  courtGrad.addColorStop(0, '#95AA9A');
  courtGrad.addColorStop(0.36, '#879E8D');
  courtGrad.addColorStop(0.76, '#7A9181');
  courtGrad.addColorStop(1, '#6C8273');
  ctx.fillStyle = courtGrad;
  ctx.fillRect(-padX, horizonY, W + padX * 2, H - horizonY + padBottom);

  // Subtle warm spring sunlit patch across center court
  paintSoftGlow(ctx, 520, 562, 410, 124, 'rgba(246, 244, 224, 0.16)', 'rgba(246, 244, 224, 0)');

  // Subtle asphalt/concrete expansion joints & weathered hairline cracks
  ctx.strokeStyle = 'rgba(48, 62, 54, 0.14)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-padX, 536);
  ctx.lineTo(W + padX, 536);
  ctx.moveTo(-padX, 616);
  ctx.lineTo(W + padX, 616);
  // Subtle organic hairline cracks near foreground
  ctx.moveTo(192, 654);
  ctx.lineTo(214, 672);
  ctx.lineTo(206, 696);
  ctx.moveTo(998, 648);
  ctx.lineTo(1018, 668);
  ctx.lineTo(1042, 682);
  ctx.moveTo(862, 546);
  ctx.lineTo(880, 558);
  ctx.stroke();

  // Soft dappled tree shadows cast onto left & right court margins (zero shadowBlur)
  const dappleClusters: ReadonlyArray<[number, number, number, number, number]> = [
    // Upper-left tree shadow near fence
    [34, 496, 120, 26, 0.18],
    [118, 514, 92, 20, 0.14],
    [72, 534, 84, 18, 0.12],
    // Lower-left overarching sakura canopy shadow
    [52, 652, 175, 48, 0.2],
    [168, 682, 136, 36, 0.16],
    [264, 698, 96, 24, 0.12],
    [112, 618, 108, 22, 0.13],
    // Far-right tree shadow margin
    [1218, 534, 114, 28, 0.16],
    [1186, 586, 132, 34, 0.16],
    [1224, 656, 152, 44, 0.19],
    [1106, 684, 94, 24, 0.12],
  ];
  for (const [cx, cy, rx, ry, alpha] of dappleClusters) {
    ctx.fillStyle = `rgba(38, 56, 48, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, -0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft sunlit gaps poking through dappled shadow
  ctx.fillStyle = 'rgba(218, 232, 214, 0.14)';
  ctx.beginPath();
  ctx.ellipse(86, 660, 26, 9, -0.1, 0, Math.PI * 2);
  ctx.ellipse(156, 676, 22, 7, 0.08, 0, Math.PI * 2);
  ctx.ellipse(1196, 640, 24, 8, -0.12, 0, Math.PI * 2);
  ctx.fill();

  // Scattered fallen pink sakura petals on the sage-green court
  for (let i = 0; i < FALLEN_PETALS.length; i++) {
    const p = FALLEN_PETALS[i];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  // Mandatory regulation perspective court lines aligned with CONFIG.court physics
  paintPerspectiveCourtLines(ctx, floorY, 'rgba(255, 250, 240, 0.14)');
}

// --- Overarching Dark-Bark Sakura Branches in Upper-Left & Upper-Right Corners ---
function paintOverhangingSakuraBranches(
  ctx: CanvasRenderingContext2D,
  W: number,
  padX: number,
  padTop: number
): void {
  ctx.save();

  // UPPER-LEFT dark-bark branch sweeping inward
  paintDarkBranch(ctx, -padX - 10, 128, 122, 42, 326, 28, 16, 4);
  paintDarkBranch(ctx, 44, 80, 146, 108, 214, 136, 9, 2.5);
  paintDarkBranch(ctx, 118, 44, 184, 24, 242, -padTop + 12, 8, 2.5);

  // Upper-left lush blossom clusters
  const leftClusters: ReadonlyArray<[number, number, number, number]> = [
    [14, 12, 68, 44],
    [94, 18, 72, 42],
    [176, 14, 66, 38],
    [252, 22, 58, 34],
    [318, 32, 42, 26],
    [48, 74, 52, 34],
    [136, 96, 54, 34],
    [198, 128, 38, 24],
    [264, 72, 34, 22],
  ];
  for (let i = 0; i < leftClusters.length; i++) {
    const [cx, cy, rx, ry] = leftClusters[i];
    paintOverhangBlossomCluster(ctx, cx, cy, rx, ry, i);
  }

  // UPPER-RIGHT dark-bark branch sweeping inward
  paintDarkBranch(ctx, W + padX + 10, 134, W - 120, 48, W - 332, 30, 16, 4);
  paintDarkBranch(ctx, W - 46, 84, W - 148, 114, W - 210, 148, 9, 2.5);
  paintDarkBranch(ctx, W - 118, 46, W - 188, 22, W - 252, -padTop + 10, 8, 2.5);

  // Upper-right lush blossom clusters
  const rightClusters: ReadonlyArray<[number, number, number, number]> = [
    [W - 14, 18, 70, 46],
    [W - 96, 22, 74, 44],
    [W - 182, 18, 66, 38],
    [W - 262, 26, 56, 32],
    [W - 326, 36, 40, 24],
    [W - 56, 86, 56, 36],
    [W - 134, 114, 54, 34],
    [W - 196, 144, 38, 24],
    [W - 254, 82, 34, 22],
  ];
  for (let i = 0; i < rightClusters.length; i++) {
    const [cx, cy, rx, ry] = rightClusters[i];
    paintOverhangBlossomCluster(ctx, cx, cy, rx, ry, i + 10);
  }

  ctx.restore();
}

function paintDarkBranch(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  w0: number,
  w1: number
): void {
  ctx.save();
  // Tapered organic branch polygon
  ctx.fillStyle = '#533931';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x0, y0 - w0 * 0.5);
  ctx.quadraticCurveTo(cx, cy - (w0 + w1) * 0.28, x1, y1 - w1 * 0.5);
  ctx.lineTo(x1, y1 + w1 * 0.5);
  ctx.quadraticCurveTo(cx, cy + (w0 + w1) * 0.28, x0, y0 + w0 * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm sunlit bark highlight edge
  ctx.strokeStyle = '#7E5E52';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x0, y0 - w0 * 0.28);
  ctx.quadraticCurveTo(cx, cy - (w0 + w1) * 0.14, x1, y1 - w1 * 0.22);
  ctx.stroke();
  ctx.restore();
}

function paintOverhangBlossomCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number
): void {
  // Deep rose shadow base
  ctx.fillStyle = '#D993A8';
  ctx.beginPath();
  ctx.ellipse(cx + 3, cy + 5, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mid sakura pink
  ctx.fillStyle = '#F7C0D1';
  ctx.beginPath();
  ctx.ellipse(cx - 2, cy, rx * 0.9, ry * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright sunlit blossom puffs
  ctx.fillStyle = '#FFE3ED';
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.22, cy - ry * 0.2, rx * 0.62, ry * 0.58, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + rx * 0.2, cy - ry * 0.1, rx * 0.48, ry * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 5-petal sakura blossom accents
  const blossomOffsets = [
    [-0.4, 0.18],
    [0.05, -0.24],
    [0.42, 0.12],
  ];
  for (let i = 0; i < blossomOffsets.length; i++) {
    const bx = cx + blossomOffsets[i][0] * rx;
    const by = cy + blossomOffsets[i][1] * ry;
    const r = 4.6 + ((seed + i) % 3) * 1.1;
    ctx.fillStyle = '#FFF6F9';
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + seed * 0.4;
      ctx.beginPath();
      ctx.ellipse(bx + Math.cos(a) * r * 0.72, by + Math.sin(a) * r * 0.72, r * 0.52, r * 0.34, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#D96B8C';
    ctx.beginPath();
    ctx.arc(bx, by, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ============================================================================
// 3. BEAMS LAYER (Soft Diagonal Spring Sun Shafts)
// ============================================================================

export function paintAobaBeams(
  ctx: CanvasRenderingContext2D,
  W: number,
  floorY: number
): void {
  ctx.save();

  // Soft spring sun bloom from upper-left canopy
  paintSoftGlow(ctx, 210, 46, 360, 190, 'rgba(255, 250, 232, 0.22)', 'rgba(255, 250, 232, 0)');

  // Diagonal spring sun shafts slanting from upper-left onto court
  const shafts: ReadonlyArray<[number, number, number, number, number]> = [
    [136, 216, 342, 468, 0.13],
    [258, 356, 488, 636, 0.15],
    [408, 492, 660, 788, 0.11],
    [548, 618, 818, 926, 0.08],
  ];

  const endY = Math.min(720, floorY + 78);
  for (const [xTop1, xTop2, xBot1, xBot2, alpha] of shafts) {
    const grad = ctx.createLinearGradient(xTop1, 0, xBot1, endY);
    grad.addColorStop(0, `rgba(255, 252, 236, ${alpha})`);
    grad.addColorStop(0.55, `rgba(255, 248, 224, ${alpha * 0.52})`);
    grad.addColorStop(1, 'rgba(255, 248, 224, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(xTop1, 0);
    ctx.lineTo(xTop2, 0);
    ctx.lineTo(xBot2, endY);
    ctx.lineTo(xBot1, endY);
    ctx.closePath();
    ctx.fill();
  }

  // Gentle sunlit air wash across upper court
  paintSoftGlow(ctx, W * 0.44, floorY - 36, 320, 90, 'rgba(255, 249, 232, 0.10)', 'rgba(255, 249, 232, 0)');

  ctx.restore();
}

// ============================================================================
// 4. LIVE LAYER (Swaying Blossom Tips, Drifting Petals & Compact Flip Board)
// ============================================================================

export function drawAobaLiveLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  animTime: number,
  cheerTimer: number,
  board: Readonly<MatchBoardState> = DEFAULT_MATCH_BOARD_STATE
): void {
  const safeTime = Number.isFinite(animTime) ? animTime : 0;
  const safeCheer = Number.isFinite(cheerTimer) ? Math.max(0, cheerTimer) : 0;
  const cheerBoost = safeCheer > 0 ? 1.45 : 1.0;

  ctx.save();

  // Gently swaying sakura blossom clusters at overhanging branch tips
  for (let i = 0; i < SWAY_TWIG_TIPS.length; i++) {
    const tip = SWAY_TWIG_TIPS[i];
    const dx = Math.sin(safeTime * 1.45 * cheerBoost + tip.phase) * 3.2;
    const dy = Math.cos(safeTime * 1.15 * cheerBoost + tip.phase) * 1.6;
    ctx.fillStyle = tip.color;
    ctx.beginPath();
    ctx.ellipse(tip.x + dx, tip.y + dy, tip.r, tip.r * 0.72, dx * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drifting pink sakura petals floating across the spring breeze (Zero-GC)
  const spanW = W + 80;
  const spanH = 660;
  for (let i = 0; i < DRIFTING_PETALS.length; i++) {
    const p = DRIFTING_PETALS[i];
    const rawX = p.baseX + safeTime * p.speedX * cheerBoost + Math.sin(safeTime * p.swayFreq + p.phase) * p.swayAmp;
    const rawY = p.baseY + safeTime * p.speedY * cheerBoost;
    const px = ((rawX % spanW) + spanW) % spanW - 40;
    const py = ((rawY % spanH) + spanH) % spanH - 12;
    const rot = safeTime * p.rotSpeed + p.phase;
    const flutter = 0.55 + 0.45 * Math.abs(Math.sin(safeTime * 2.4 + p.phase));

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.rx, p.ry * flutter, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  // Compact outdoor court flip scoreboard placed cleanly at x = 804, y = horizonY
  paintCompactCourtFlipBoard(
    ctx,
    804,
    SUNLIT_GYM_LAYOUT.horizonY,
    board,
    '#346850',
    '#234A38'
  );
}

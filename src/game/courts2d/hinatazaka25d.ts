import {
  DEFAULT_MATCH_BOARD_STATE,
  SUNLIT_GYM_LAYOUT,
  drawStandingFlipScoreboard25d,
  getWindowStartX,
  paintPerspectiveCourtLines,
  type MatchBoardState,
} from '../sunlitGym25d';
import {
  OUTLINE,
  drawSyncedAnalogClock25d,
  isLegacyBakedCrowdSuppressed,
  paintAnimeCloud,
  paintBalconyRailing,
  paintPerspectivePlankGrid,
  paintPerspectiveVerticalPlanks,
  paintSoftGlow,
  paintTrafficCone,
} from './shared25d';

// Procedural 2.5D anime gymnasium renderer for 'hinatazaka' (Hinatazaka High Gym — Golden Sunset).
// 100% pure Canvas 2D vector/gradient rendering: zero external images, zero ctx.shadowBlur, finite geometry.

const DOME_LAMP_POSITIONS: ReadonlyArray<{ x: number; y: number; scale: number }> = [
  { x: 172, y: 58, scale: 0.96 },
  { x: 492, y: 58, scale: 0.96 },
  { x: 828, y: 58, scale: 0.96 },
  { x: 1146, y: 58, scale: 0.96 },
  { x: 334, y: 82, scale: 0.78 },
  { x: 964, y: 82, scale: 0.78 },
];

interface BalconyViewer {
  x: number;
  seated: boolean;
  scale: number;
  shirt: string;
  shade: string;
  hair: string;
  hairStyle: 0 | 1 | 2;
  hasPennant: boolean;
  pennantSide: -1 | 1;
}

// Deterministic balcony spectator silhouette roster matching hinatazaka.png (flanking the center clock & T banners)
const HINATAZAKA_VIEWERS: ReadonlyArray<BalconyViewer> = [
  { x: 68, seated: false, scale: 0.96, shirt: '#4B5563', shade: '#353D47', hair: '#2D2424', hairStyle: 0, hasPennant: false, pennantSide: 1 },
  { x: 92, seated: false, scale: 0.94, shirt: '#4A6FA5', shade: '#365480', hair: '#4A362C', hairStyle: 1, hasPennant: false, pennantSide: 1 },
  { x: 114, seated: false, scale: 0.96, shirt: '#3B485E', shade: '#2A3445', hair: '#2A2730', hairStyle: 2, hasPennant: false, pennantSide: 1 },
  { x: 138, seated: false, scale: 0.95, shirt: '#6C849E', shade: '#50647A', hair: '#5A4336', hairStyle: 0, hasPennant: false, pennantSide: 1 },
  { x: 162, seated: false, scale: 0.98, shirt: '#F0EBE1', shade: '#CFC7B8', hair: '#3B2D28', hairStyle: 0, hasPennant: true, pennantSide: 1 },
  { x: 238, seated: false, scale: 0.94, shirt: '#EDE8DF', shade: '#CFC8BC', hair: '#3A2E2B', hairStyle: 0, hasPennant: false, pennantSide: 1 },
  { x: 266, seated: true, scale: 0.9, shirt: '#7A8694', shade: '#5B6570', hair: '#4D3B32', hairStyle: 1, hasPennant: false, pennantSide: 1 },
  { x: 294, seated: false, scale: 0.95, shirt: '#E5DFD5', shade: '#C5BEB2', hair: '#2E2A32', hairStyle: 2, hasPennant: false, pennantSide: 1 },
  { x: 338, seated: false, scale: 0.96, shirt: '#546170', shade: '#3D4754', hair: '#47362D', hairStyle: 0, hasPennant: false, pennantSide: 1 },
  { x: 368, seated: true, scale: 0.9, shirt: '#9A8C7D', shade: '#786B5E', hair: '#322929', hairStyle: 1, hasPennant: false, pennantSide: 1 },
  { x: 398, seated: false, scale: 0.95, shirt: '#495264', shade: '#343B4A', hair: '#3D2E28', hairStyle: 2, hasPennant: false, pennantSide: 1 },
  { x: 426, seated: false, scale: 0.97, shirt: '#A84844', shade: '#843430', hair: '#2E2525', hairStyle: 0, hasPennant: false, pennantSide: 1 },
  { x: 454, seated: false, scale: 0.96, shirt: '#8C6E76', shade: '#6B5259', hair: '#4A3832', hairStyle: 1, hasPennant: false, pennantSide: 1 },
  { x: 488, seated: false, scale: 0.94, shirt: '#5E646C', shade: '#454A52', hair: '#2C282C', hairStyle: 0, hasPennant: false, pennantSide: 1 },
  { x: 834, seated: false, scale: 0.94, shirt: '#E8E3D9', shade: '#C8C1B4', hair: '#3A2C2A', hairStyle: 2, hasPennant: false, pennantSide: -1 },
  { x: 868, seated: false, scale: 0.96, shirt: '#5C6978', shade: '#444E5A', hair: '#4A362C', hairStyle: 0, hasPennant: false, pennantSide: -1 },
  { x: 898, seated: false, scale: 0.95, shirt: '#EAE5DC', shade: '#C9C2B6', hair: '#2F282C', hairStyle: 1, hasPennant: false, pennantSide: -1 },
  { x: 926, seated: false, scale: 0.95, shirt: '#4C5A6E', shade: '#364152', hair: '#3C2D28', hairStyle: 2, hasPennant: false, pennantSide: -1 },
  { x: 992, seated: false, scale: 0.95, shirt: '#505B68', shade: '#3A434E', hair: '#342A2A', hairStyle: 0, hasPennant: false, pennantSide: -1 },
  { x: 1018, seated: true, scale: 0.9, shirt: '#E7E1D6', shade: '#C7BFB2', hair: '#4C3930', hairStyle: 1, hasPennant: false, pennantSide: -1 },
  { x: 1054, seated: false, scale: 0.98, shirt: '#8F634C', shade: '#6E4A38', hair: '#5A453A', hairStyle: 0, hasPennant: true, pennantSide: -1 },
  { x: 1090, seated: false, scale: 0.96, shirt: '#565D68', shade: '#3E444D', hair: '#7D746D', hairStyle: 0, hasPennant: false, pennantSide: -1 },
  { x: 1160, seated: false, scale: 0.94, shirt: '#3B4252', shade: '#2A303D', hair: '#2D272B', hairStyle: 2, hasPennant: false, pennantSide: -1 },
  { x: 1184, seated: false, scale: 0.96, shirt: '#7A8694', shade: '#5C6673', hair: '#45352E', hairStyle: 0, hasPennant: false, pennantSide: -1 },
  { x: 1208, seated: false, scale: 0.95, shirt: '#8D7B6C', shade: '#6D5E52', hair: '#362B28', hairStyle: 1, hasPennant: false, pennantSide: -1 },
  { x: 1232, seated: false, scale: 0.97, shirt: '#3A475C', shade: '#283242', hair: '#2A262B', hairStyle: 0, hasPennant: false, pennantSide: -1 },
];

/**
 * Layer 0 (Offscreen Cached, Parallax):
 * Golden-orange sunset panorama visible through the 5 wide upper gym windows:
 * warm sunset sky gradient, glowing cumulus clouds, rolling hills, neighborhood Japanese roofs,
 * backlit trees, and utility poles with drooping catenary power lines.
 */
export function paintHinatazakaFarSky(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  padX: number,
  padTop: number
): void {
  const skyGrad = ctx.createLinearGradient(0, Math.max(-padTop, 110), 0, 296);
  skyGrad.addColorStop(0, '#C96D4B');
  skyGrad.addColorStop(0.24, '#E4894D');
  skyGrad.addColorStop(0.54, '#F6B15B');
  skyGrad.addColorStop(0.82, '#FFD77E');
  skyGrad.addColorStop(1, '#FFF0B2');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, H + padTop);

  // Soft golden sunset horizon glow centered behind the middle windows
  paintSoftGlow(ctx, W * 0.5, 248, 380, 120, 'rgba(255, 244, 186, 0.62)', 'rgba(255, 178, 86, 0)');
  paintSoftGlow(ctx, W * 0.25, 250, 220, 90, 'rgba(255, 232, 162, 0.36)', 'rgba(255, 168, 76, 0)');
  paintSoftGlow(ctx, W * 0.78, 250, 220, 90, 'rgba(255, 232, 162, 0.36)', 'rgba(255, 168, 76, 0)');

  // Warm peach horizontal sunset cloud wisps behind the main cumulus
  ctx.fillStyle = 'rgba(232, 124, 78, 0.34)';
  const wisps: ReadonlyArray<[number, number, number, number]> = [
    [195, 176, 110, 12],
    [418, 168, 125, 13],
    [640, 162, 130, 11],
    [872, 172, 118, 12],
    [1045, 166, 122, 13],
  ];
  for (let i = 0; i < wisps.length; i++) {
    const [wx, wy, ww, wh] = wisps[i];
    ctx.beginPath();
    ctx.ellipse(wx, wy, ww * 0.5, wh * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing anime cumulus clouds positioned cleanly inside each of the 5 windows
  paintAnimeCloud(ctx, 272, 192, 0.84, 0.72, '#FFF1CC', '#E89B64');
  paintAnimeCloud(ctx, 512, 178, 0.88, 0.74, '#FFF2CE', '#E5965E');
  paintAnimeCloud(ctx, 738, 196, 0.74, 0.62, '#FFEEC4', '#E4945C');
  paintAnimeCloud(ctx, 822, 192, 0.86, 0.72, '#FFF2CE', '#E59760');
  paintAnimeCloud(ctx, 1082, 184, 0.88, 0.74, '#FFF2CE', '#E69962');
  paintAnimeCloud(ctx, 916, 224, 0.62, 0.52, '#FFE9B8', '#DF8E56');

  // Distant sunlit mountain & neighborhood ridge silhouettes
  ctx.fillStyle = '#D59862';
  ctx.beginPath();
  ctx.moveTo(-padX, 278);
  ctx.quadraticCurveTo(180, 240, 390, 258);
  ctx.quadraticCurveTo(640, 232, 895, 256);
  ctx.quadraticCurveTo(1115, 236, W + padX, 262);
  ctx.lineTo(W + padX, 310);
  ctx.lineTo(-padX, 310);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#BF8352';
  ctx.beginPath();
  ctx.moveTo(-padX, 286);
  ctx.quadraticCurveTo(250, 252, 510, 266);
  ctx.quadraticCurveTo(790, 244, 1060, 268);
  ctx.quadraticCurveTo(1220, 256, W + padX, 274);
  ctx.lineTo(W + padX, 310);
  ctx.lineTo(-padX, 310);
  ctx.closePath();
  ctx.fill();

  // Neighborhood Japanese hipped-roof houses visible through windows 1, 3, and 5
  const paintJapaneseHouse = (cx: number, roofPeakY: number, width: number, eaveY: number) => {
    const halfW = width * 0.5;
    // House wall
    ctx.fillStyle = '#E6B87E';
    ctx.fillRect(cx - halfW * 0.8, eaveY, width * 0.8, 38);
    // Under-eave shadow
    ctx.fillStyle = '#9C6842';
    ctx.fillRect(cx - halfW * 0.8, eaveY, width * 0.8, 5);
    // Warm sunlit hipped roof
    ctx.fillStyle = '#B8784E';
    ctx.beginPath();
    ctx.moveTo(cx - halfW, eaveY + 1);
    ctx.lineTo(cx - halfW * 0.34, roofPeakY);
    ctx.lineTo(cx + halfW * 0.34, roofPeakY);
    ctx.lineTo(cx + halfW, eaveY + 1);
    ctx.closePath();
    ctx.fill();
    // Sunlit roof ridge highlight
    ctx.fillStyle = '#E2A46D';
    ctx.beginPath();
    ctx.moveTo(cx - halfW * 0.34, roofPeakY);
    ctx.lineTo(cx + halfW * 0.34, roofPeakY);
    ctx.lineTo(cx + halfW * 0.56, eaveY - 4);
    ctx.lineTo(cx - halfW * 0.56, eaveY - 4);
    ctx.closePath();
    ctx.fill();
    // Subtle dark-ochre roof outline & window slits
    ctx.strokeStyle = 'rgba(110, 68, 42, 0.58)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - halfW, eaveY + 1);
    ctx.lineTo(cx - halfW * 0.34, roofPeakY);
    ctx.lineTo(cx + halfW * 0.34, roofPeakY);
    ctx.lineTo(cx + halfW, eaveY + 1);
    ctx.stroke();

    ctx.fillStyle = '#A8744B';
    ctx.fillRect(cx - halfW * 0.45, eaveY + 9, 14, 11);
    ctx.fillRect(cx + halfW * 0.12, eaveY + 9, 14, 11);
  };

  paintJapaneseHouse(288, 224, 118, 246);
  paintJapaneseHouse(684, 218, 128, 241);
  paintJapaneseHouse(1078, 232, 108, 252);

  // Utility poles & crossarms across the neighborhood horizon
  const poles: ReadonlyArray<{ x: number; topY: number }> = [
    { x: 226, topY: 204 },
    { x: 468, topY: 214 },
    { x: 598, topY: 218 },
    { x: 816, topY: 216 },
    { x: 1114, topY: 212 },
  ];

  ctx.strokeStyle = 'rgba(126, 80, 48, 0.72)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < poles.length; i++) {
    const p = poles[i];
    ctx.beginPath();
    ctx.moveTo(p.x, p.topY);
    ctx.lineTo(p.x, 290);
    ctx.stroke();

    // Double crossarms
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(p.x - 11, p.topY + 9);
    ctx.lineTo(p.x + 11, p.topY + 9);
    ctx.moveTo(p.x - 9, p.topY + 18);
    ctx.lineTo(p.x + 9, p.topY + 18);
    ctx.stroke();
    ctx.lineWidth = 2.4;
  }

  // Sweeping catenary power lines linking utility poles across all 5 windows
  ctx.strokeStyle = 'rgba(130, 82, 48, 0.48)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  for (let i = 0; i < poles.length - 1; i++) {
    const a = poles[i];
    const b = poles[i + 1];
    const midX = (a.x + b.x) * 0.5;
    ctx.moveTo(a.x, a.topY + 9);
    ctx.quadraticCurveTo(midX, Math.max(a.topY, b.topY) + 27, b.x, b.topY + 9);
    ctx.moveTo(a.x, a.topY + 18);
    ctx.quadraticCurveTo(midX, Math.max(a.topY, b.topY) + 36, b.x, b.topY + 18);
  }
  // Left & right edge lead-out wires
  ctx.moveTo(100, 218);
  ctx.quadraticCurveTo(165, 232, poles[0].x, poles[0].topY + 9);
  ctx.moveTo(poles[poles.length - 1].x, poles[poles.length - 1].topY + 9);
  ctx.quadraticCurveTo(1180, 234, 1245, 222);
  ctx.stroke();

  // Backlit golden-olive neighborhood trees & bushes along the window sill line
  const treeClusters: ReadonlyArray<[number, number, number]> = [
    [196, 266, 24],
    [224, 272, 20],
    [346, 270, 22],
    [392, 268, 25],
    [432, 260, 26],
    [462, 268, 22],
    [516, 266, 26],
    [572, 272, 21],
    [612, 268, 24],
    [742, 264, 25],
    [786, 270, 23],
    [846, 266, 25],
    [906, 264, 24],
    [944, 272, 22],
    [1010, 268, 24],
    [1048, 274, 20],
    [1132, 268, 23],
  ];
  for (let i = 0; i < treeClusters.length; i++) {
    const [tx, ty, tr] = treeClusters[i];
    ctx.fillStyle = '#9D8849';
    ctx.beginPath();
    ctx.arc(tx, ty + 4, tr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#C9AC5E';
    ctx.beginPath();
    ctx.arc(tx - tr * 0.18, ty - tr * 0.14, tr * 0.78, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Layer 1 (Offscreen Cached):
 * Complete Hinatazaka High gymnasium interior:
 * - 1-point perspective steel roof trusses & corrugated metal ceiling with dome lamps + fluorescent bars
 * - Warm cream upper plaster wall with vertical panel seams & 5 clearRect recessed windows
 * - Full-width balcony deck, spectators behind vertical steel railing, Red "T" & Blue "T" team score flags
 * - Warm vertical-slat hardwood wainscot paneling & 4 green double gym doors
 * - Court-side props: orange traffic cone, gym bag, water bottles, wheeled blue volleyball cart
 * - Glossy golden-amber perspective hardwood floor, 4 warm specular light pools, & regulation court lines
 */
export function paintHinatazakaInterior(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  padTop: number,
  padBottom: number
): void {
  const {
    ceilingBeamBottomY,
    windowTopY,
    windowBottomY,
    windowCount,
    windowWidth,
    windowGap,
    balconyRailTopY,
    balconyDeckY,
    balconyTrimBottomY,
  } = SUNLIT_GYM_LAYOUT;

  const startX = getWindowStartX(W);

  // =========================================================================
  // 1. CEILING & 1-POINT PERSPECTIVE STEEL ROOF TRUSSES (-padTop .. 110)
  // =========================================================================
  const ceilGrad = ctx.createLinearGradient(0, -padTop, 0, ceilingBeamBottomY);
  ceilGrad.addColorStop(0, '#443E3B');
  ceilGrad.addColorStop(0.45, '#5E5752');
  ceilGrad.addColorStop(1, '#756D67');
  ctx.fillStyle = ceilGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, ceilingBeamBottomY + padTop);

  const vpX = W * 0.5;
  const vpY = 305;

  // Corrugated metal ceiling panels & horizontal purlins
  const purlinYs = [-padTop + 10, 6, 26, 48, 72, 92];
  for (let i = 0; i < purlinYs.length; i++) {
    const py = purlinYs[i];
    ctx.strokeStyle = 'rgba(42, 36, 34, 0.45)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-padX, py);
    ctx.lineTo(W + padX, py);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(218, 206, 192, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-padX, py + 2);
    ctx.lineTo(W + padX, py + 2);
    ctx.stroke();
  }

  // Subtle corrugated panel ribs converging toward vanishing point
  ctx.strokeStyle = 'rgba(38, 32, 30, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -20; i <= 20; i++) {
    const botX = vpX + i * 44;
    const topX = vpX + (botX - vpX) * ((vpY + padTop) / (vpY - ceilingBeamBottomY));
    ctx.moveTo(topX, -padTop);
    ctx.lineTo(botX, ceilingBeamBottomY);
  }
  ctx.stroke();

  // Horizontal X-bracing tension rods between ceiling trusses
  const trussBottomXs = [-160, 108, 364, 640, 916, 1172, 1440];
  ctx.strokeStyle = 'rgba(62, 54, 50, 0.52)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < trussBottomXs.length - 1; i++) {
    const bx0 = trussBottomXs[i];
    const bx1 = trussBottomXs[i + 1];
    const tx0 = vpX + (bx0 - vpX) * ((vpY - 12) / (vpY - ceilingBeamBottomY));
    const tx1 = vpX + (bx1 - vpX) * ((vpY - 12) / (vpY - ceilingBeamBottomY));
    ctx.moveTo(tx0, 12);
    ctx.lineTo(bx1, ceilingBeamBottomY - 8);
    ctx.moveTo(tx1, 12);
    ctx.lineTo(bx0, ceilingBeamBottomY - 8);
  }
  ctx.stroke();

  // Open-web 1-point perspective steel roof trusses
  for (let i = 0; i < trussBottomXs.length; i++) {
    const botX = trussBottomXs[i];
    const isCenter = Math.abs(botX - vpX) < 10;
    const topScale = (vpY + padTop) / (vpY - ceilingBeamBottomY);
    const topX = vpX + (botX - vpX) * topScale;

    if (isCenter) {
      // Center vertical steel box beam
      ctx.fillStyle = '#9D968F';
      ctx.fillRect(botX - 6, -padTop, 12, ceilingBeamBottomY + padTop);
      ctx.fillStyle = '#C7C0B6';
      ctx.fillRect(botX - 4, -padTop, 4, ceilingBeamBottomY + padTop);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(botX - 6, -padTop, 12, ceilingBeamBottomY + padTop);
    } else {
      const side = botX < vpX ? -1 : 1;
      const webOffsetTop = side * 24;
      const webOffsetBot = side * 12;

      // Diagonal zigzag web struts
      ctx.strokeStyle = '#8C857E';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      const segs = 7;
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const y0 = -padTop + t0 * (ceilingBeamBottomY + padTop);
        const y1 = -padTop + t1 * (ceilingBeamBottomY + padTop);
        const x0a = topX + (botX - topX) * t0;
        const x1a = topX + (botX - topX) * t1;
        const off0 = webOffsetTop + (webOffsetBot - webOffsetTop) * t0;
        const off1 = webOffsetTop + (webOffsetBot - webOffsetTop) * t1;
        ctx.moveTo(x0a, y0);
        ctx.lineTo(x1a + off1, y1);
        ctx.moveTo(x0a + off0, y0);
        ctx.lineTo(x1a, y1);
      }
      ctx.stroke();

      // Back chord
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(topX + webOffsetTop, -padTop);
      ctx.lineTo(botX + webOffsetBot, ceilingBeamBottomY);
      ctx.stroke();
      ctx.strokeStyle = '#7E7770';
      ctx.lineWidth = 3.6;
      ctx.stroke();

      // Front chord (lit warm steel)
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 7.4;
      ctx.beginPath();
      ctx.moveTo(topX, -padTop);
      ctx.lineTo(botX, ceilingBeamBottomY);
      ctx.stroke();
      ctx.strokeStyle = '#B8B0A7';
      ctx.lineWidth = 4.6;
      ctx.stroke();
    }
  }

  // Hanging industrial dome lamps
  for (let i = 0; i < DOME_LAMP_POSITIONS.length; i++) {
    const lamp = DOME_LAMP_POSITIONS[i];
    const s = lamp.scale;

    // Suspension rod
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lamp.x, lamp.y - 28 * s);
    ctx.lineTo(lamp.x, lamp.y - 8 * s);
    ctx.stroke();

    // Subtle warm radial glow around bulb (no shadowBlur)
    paintSoftGlow(ctx, lamp.x, lamp.y + 4 * s, 32 * s, 18 * s, 'rgba(255, 244, 198, 0.34)', 'rgba(255, 210, 128, 0)');

    // Dome shade
    ctx.fillStyle = '#5B544F';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lamp.x - 13 * s, lamp.y + 2 * s);
    ctx.quadraticCurveTo(lamp.x - 10 * s, lamp.y - 10 * s, lamp.x, lamp.y - 11 * s);
    ctx.quadraticCurveTo(lamp.x + 10 * s, lamp.y - 10 * s, lamp.x + 13 * s, lamp.y + 2 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Luminous bulb underside
    ctx.fillStyle = '#FFF9DF';
    ctx.beginPath();
    ctx.ellipse(lamp.x, lamp.y + 2.5 * s, 9.5 * s, 3.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Ceiling header beam fascia
  ctx.fillStyle = '#8B8177';
  ctx.fillRect(-padX, ceilingBeamBottomY - 7, W + padX * 2, 10);
  ctx.fillStyle = '#6A6159';
  ctx.fillRect(-padX, ceilingBeamBottomY + 1, W + padX * 2, 3);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-padX, ceilingBeamBottomY - 7);
  ctx.lineTo(W + padX, ceilingBeamBottomY - 7);
  ctx.moveTo(-padX, ceilingBeamBottomY + 4);
  ctx.lineTo(W + padX, ceilingBeamBottomY + 4);
  ctx.stroke();

  // =========================================================================
  // 2. WARM CREAM UPPER PLASTER WALL & 5 RECESSED WINDOWS (110 .. 336)
  // =========================================================================
  const wallGrad = ctx.createLinearGradient(0, ceilingBeamBottomY, 0, balconyDeckY);
  wallGrad.addColorStop(0, '#AFA292');
  wallGrad.addColorStop(0.14, '#CEC0AC');
  wallGrad.addColorStop(0.58, '#DFD2BD');
  wallGrad.addColorStop(1, '#CFC0A9');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-padX, ceilingBeamBottomY + 4, W + padX * 2, balconyDeckY - ceilingBeamBottomY);

  // Subtle top shadow cast by the ceiling beam
  const ceilShadow = ctx.createLinearGradient(0, ceilingBeamBottomY + 4, 0, ceilingBeamBottomY + 26);
  ceilShadow.addColorStop(0, 'rgba(54, 42, 34, 0.24)');
  ceilShadow.addColorStop(1, 'rgba(54, 42, 34, 0)');
  ctx.fillStyle = ceilShadow;
  ctx.fillRect(-padX, ceilingBeamBottomY + 4, W + padX * 2, 22);

  // Vertical architectural plaster panel seams
  ctx.strokeStyle = 'rgba(92, 76, 62, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const seamXs = [108, 250, 444, 640, 836, 1030, 1172];
  for (let i = 0; i < seamXs.length; i++) {
    ctx.moveTo(seamXs[i], ceilingBeamBottomY + 4);
    ctx.lineTo(seamXs[i], balconyDeckY);
  }
  ctx.stroke();

  // Horizontal fluorescent light bars mounted beneath the ceiling beam
  const fluorXs = [0, 260, 524, 796, 1060, 1280];
  for (let i = 0; i < fluorXs.length; i++) {
    const fx = fluorXs[i];
    const fy = ceilingBeamBottomY + 6;
    const fw = 48;
    const fh = 8;

    paintSoftGlow(ctx, fx, fy + 8, 42, 18, 'rgba(255, 248, 214, 0.30)', 'rgba(255, 232, 164, 0)');

    ctx.fillStyle = '#706861';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(fx - fw * 0.5, fy, fw, fh, 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFCE8';
    ctx.fillRect(fx - fw * 0.5 + 3, fy + 3.5, fw - 6, 3.5);
  }

  // 5 wide recessed sunset windows cut out via clearRect so FarSky shines through
  const winH = windowBottomY - windowTopY;
  for (let i = 0; i < windowCount; i++) {
    const wx = startX + i * (windowWidth + windowGap);

    // Warm golden ambient bounce on wall around window
    paintSoftGlow(
      ctx,
      wx + windowWidth * 0.5,
      windowTopY + winH * 0.5,
      windowWidth * 0.72,
      winH * 0.72,
      'rgba(255, 206, 124, 0.24)',
      'rgba(255, 190, 102, 0)'
    );

    // Cut out interior wall to expose Layer 0 FarSky
    ctx.clearRect(wx, windowTopY, windowWidth, winH);

    // Subtle warm glass diagonal sheen
    ctx.save();
    ctx.beginPath();
    ctx.rect(wx, windowTopY, windowWidth, winH);
    ctx.clip();
    const glassSheen = ctx.createLinearGradient(wx, windowTopY, wx + windowWidth * 0.7, windowBottomY);
    glassSheen.addColorStop(0, 'rgba(255, 248, 224, 0.14)');
    glassSheen.addColorStop(0.45, 'rgba(255, 242, 200, 0.03)');
    glassSheen.addColorStop(1, 'rgba(255, 215, 140, 0.08)');
    ctx.fillStyle = glassSheen;
    ctx.fillRect(wx, windowTopY, windowWidth, winH);
    ctx.restore();

    // Inner recessed bevel shadow (top & sides) + golden sunlit bottom sill
    ctx.fillStyle = 'rgba(72, 52, 36, 0.34)';
    ctx.fillRect(wx, windowTopY, windowWidth, 4.5);
    ctx.fillRect(wx, windowTopY, 4, winH);
    ctx.fillStyle = '#E8C188';
    ctx.fillRect(wx - 2, windowBottomY - 3, windowWidth + 4, 5);

    // Outer bronze-brown window frame
    ctx.strokeStyle = '#6B5544';
    ctx.lineWidth = 4.6;
    ctx.strokeRect(wx - 1, windowTopY - 1, windowWidth + 2, winH + 2);

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(wx - 3, windowTopY - 3, windowWidth + 6, winH + 6);

    // Window mullions (1 center vertical + 1 horizontal transom bar)
    const midX = wx + windowWidth * 0.5;
    const transomY = windowTopY + winH * 0.56;

    ctx.fillStyle = '#755E4B';
    ctx.fillRect(midX - 2.2, windowTopY, 4.4, winH);
    ctx.fillRect(wx, transomY - 2.0, windowWidth, 4.0);

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(midX - 2.2, windowTopY, 4.4, winH);
    ctx.strokeRect(wx, transomY - 2.0, windowWidth, 4.0);
  }

  // =========================================================================
  // 3. BALCONY DECK, VIEWERS, VERTICAL STEEL RAILING & RED/BLUE 'T' FLAGS
  // =========================================================================
  // Balcony deck floor band
  ctx.fillStyle = '#8F7D6B';
  ctx.fillRect(-padX, balconyDeckY - 6, W + padX * 2, 10);

  // Spectators behind the railing (matching hinatazaka.png)
  if (!isLegacyBakedCrowdSuppressed()) {
    for (let i = 0; i < HINATAZAKA_VIEWERS.length; i++) {
      paintBalconyViewer(ctx, HINATAZAKA_VIEWERS[i], balconyDeckY);
    }
  }

  // Full-width vertical steel balcony railing
  paintBalconyRailing(
    ctx,
    -padX,
    W + padX,
    balconyRailTopY,
    balconyDeckY,
    '#6B6E73',
    '#C4C8CE',
    11
  );

  // Red "T" and Blue "T" team score flags flanking center clock
  const centerX = W * 0.5;
  const railH = balconyDeckY - balconyRailTopY;
  paintTeamTFlag(ctx, centerX - 110, balconyRailTopY + 1, 38, railH - 1, '#D8483B', '#B33429');
  paintTeamTFlag(ctx, centerX + 72, balconyRailTopY + 1, 38, railH - 1, '#3B65B8', '#2A4E94');

  // Molded warm hardwood balcony fascia trim
  const trimGrad = ctx.createLinearGradient(0, balconyDeckY, 0, balconyTrimBottomY + 4);
  trimGrad.addColorStop(0, '#B57239');
  trimGrad.addColorStop(0.5, '#965928');
  trimGrad.addColorStop(1, '#6D3E1A');
  ctx.fillStyle = trimGrad;
  ctx.fillRect(-padX, balconyDeckY, W + padX * 2, balconyTrimBottomY - balconyDeckY + 3);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-padX, balconyDeckY);
  ctx.lineTo(W + padX, balconyDeckY);
  ctx.moveTo(-padX, balconyTrimBottomY + 3);
  ctx.lineTo(W + padX, balconyTrimBottomY + 3);
  ctx.stroke();

  // =========================================================================
  // 4. WARM VERTICAL-SLAT HARDWOOD WAINSCOT PANELING (344 .. horizonY)
  // =========================================================================
  const wainscotTop = balconyTrimBottomY + 3;
  const wainscotH = horizonY - wainscotTop;
  const wainscotGrad = ctx.createLinearGradient(0, wainscotTop, 0, horizonY);
  wainscotGrad.addColorStop(0, '#A8622A');
  wainscotGrad.addColorStop(0.2, '#C8803F');
  wainscotGrad.addColorStop(0.76, '#BE7638');
  wainscotGrad.addColorStop(1, '#9E5D28');
  ctx.fillStyle = wainscotGrad;
  ctx.fillRect(-padX, wainscotTop, W + padX * 2, wainscotH);

  // Alternating vertical wood slat tonal variation + crisp plank seams
  const slatW = 18;
  for (let sx = -padX; sx <= W + padX; sx += slatW) {
    const idx = Math.floor((sx + padX) / slatW);
    if (idx % 3 === 0) {
      ctx.fillStyle = 'rgba(255, 224, 168, 0.08)';
      ctx.fillRect(sx, wainscotTop, slatW, wainscotH);
    } else if (idx % 5 === 0) {
      ctx.fillStyle = 'rgba(72, 36, 12, 0.08)';
      ctx.fillRect(sx, wainscotTop, slatW, wainscotH);
    }
  }

  ctx.strokeStyle = 'rgba(84, 46, 18, 0.34)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let sx = -padX; sx <= W + padX; sx += slatW) {
    ctx.moveTo(sx, wainscotTop);
    ctx.lineTo(sx, horizonY);
  }
  ctx.stroke();

  // Balcony overhang drop shadow on wainscot
  const overhangShadow = ctx.createLinearGradient(0, wainscotTop, 0, wainscotTop + 20);
  overhangShadow.addColorStop(0, 'rgba(48, 26, 10, 0.36)');
  overhangShadow.addColorStop(1, 'rgba(48, 26, 10, 0)');
  ctx.fillStyle = overhangShadow;
  ctx.fillRect(-padX, wainscotTop, W + padX * 2, 20);

  // Dark walnut baseboard along horizonY
  ctx.fillStyle = '#5F371A';
  ctx.fillRect(-padX, horizonY - 7, W + padX * 2, 7);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-padX, horizonY - 7);
  ctx.lineTo(W + padX, horizonY - 7);
  ctx.moveTo(-padX, horizonY);
  ctx.lineTo(W + padX, horizonY);
  ctx.stroke();

  // =========================================================================
  // 5. 4 GREEN DOUBLE GYM DOORS (CLEAR OF BENCH ZONES 264..386 & 894..1016)
  // =========================================================================
  paintGreenDoubleDoor(ctx, -10, horizonY, 122, 94);
  paintGreenDoubleDoor(ctx, 136, horizonY, 112, 94);
  paintGreenDoubleDoor(ctx, 1032, horizonY, 112, 94);
  paintGreenDoubleDoor(ctx, 1168, horizonY, 122, 94);

  // =========================================================================
  // 6. GLOSSY GOLDEN-AMBER HARDWOOD FLOOR (horizonY .. H + padBottom)
  // =========================================================================
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
  floorGrad.addColorStop(0, '#B56928');
  floorGrad.addColorStop(0.24, '#D28337');
  floorGrad.addColorStop(0.62, '#E49946');
  floorGrad.addColorStop(0.88, '#D5873A');
  floorGrad.addColorStop(1, '#BA6E2A');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-padX, horizonY, W + padX * 2, H - horizonY + padBottom);

  // Perspective horizontal plank rows & vertical plank seams
  paintPerspectivePlankGrid(
    ctx,
    W,
    H,
    horizonY,
    padX,
    padBottom,
    'rgba(128, 68, 22, 0.28)',
    'rgba(255, 222, 152, 0.08)',
    15
  );
  paintPerspectiveVerticalPlanks(
    ctx,
    W,
    H,
    horizonY,
    padBottom,
    'rgba(120, 62, 20, 0.24)',
    12
  );

  // Subtle glossy reflection band along back wall & ambient occlusion contact line
  const floorAO = ctx.createLinearGradient(0, horizonY, 0, horizonY + 18);
  floorAO.addColorStop(0, 'rgba(66, 34, 12, 0.34)');
  floorAO.addColorStop(1, 'rgba(66, 34, 12, 0)');
  ctx.fillStyle = floorAO;
  ctx.fillRect(-padX, horizonY, W + padX * 2, 18);

  // 4 warm specular overhead/sunset light pools across the polished hardwood court
  paintSoftGlow(ctx, 360, 548, 128, 34, 'rgba(255, 240, 182, 0.42)', 'rgba(255, 212, 126, 0)');
  paintSoftGlow(ctx, 524, 548, 118, 32, 'rgba(255, 240, 182, 0.38)', 'rgba(255, 212, 126, 0)');
  paintSoftGlow(ctx, 756, 548, 118, 32, 'rgba(255, 240, 182, 0.38)', 'rgba(255, 212, 126, 0)');
  paintSoftGlow(ctx, 920, 548, 128, 34, 'rgba(255, 240, 182, 0.42)', 'rgba(255, 212, 126, 0)');

  // Secondary foreground warm sheen along court center
  paintSoftGlow(ctx, W * 0.5, floorY + 18, 390, 56, 'rgba(255, 232, 168, 0.16)', 'rgba(255, 205, 120, 0)');

  // =========================================================================
  // 7. COURT-SIDE PROPS (CONE, GYM BAG/BOTTLES, BLUE VOLLEYBALL CART)
  // =========================================================================
  paintTrafficCone(ctx, 254, horizonY + 2, 1.02);
  paintGymBagAndBottles(ctx, 412, horizonY + 2);
  paintVolleyballCart(ctx, 510, horizonY + 2);
  paintWaterBottlePair(ctx, 876, horizonY + 1);

  // =========================================================================
  // 8. REGULATION PERSPECTIVE COURT LINES (EXACT CONFIG.court ALIGNMENT)
  // =========================================================================
  paintPerspectiveCourtLines(ctx, floorY, 'rgba(255, 232, 178, 0.14)');
}

/**
 * Layer 2b (Offscreen Cached):
 * Diagonal golden sunset sunbeams streaming from the 5 high windows down onto the floor,
 * plus soft warm overhead dome-lamp & fluorescent light halos.
 */
export function paintHinatazakaBeams(
  ctx: CanvasRenderingContext2D,
  W: number,
  floorY: number
): void {
  const { windowTopY, windowBottomY, windowCount, windowWidth, windowGap } = SUNLIT_GYM_LAYOUT;
  const startX = getWindowStartX(W);
  const beamEndY = floorY + 56;
  const slantShift = 245;

  // 5 diagonal golden sunset light shafts
  for (let i = 0; i < windowCount; i++) {
    const wx = startX + i * (windowWidth + windowGap);

    const beamGrad = ctx.createLinearGradient(
      wx + 22,
      windowTopY + 28,
      wx + slantShift + 80,
      beamEndY
    );
    beamGrad.addColorStop(0, 'rgba(255, 214, 138, 0.25)');
    beamGrad.addColorStop(0.36, 'rgba(255, 178, 92, 0.16)');
    beamGrad.addColorStop(0.74, 'rgba(255, 148, 66, 0.08)');
    beamGrad.addColorStop(1, 'rgba(255, 130, 52, 0)');

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(wx + 2, windowBottomY - 24);
    ctx.lineTo(wx + windowWidth - 2, windowTopY + 22);
    ctx.lineTo(wx + windowWidth + slantShift + 22, beamEndY);
    ctx.lineTo(wx + slantShift - 34, beamEndY);
    ctx.closePath();
    ctx.fill();

    // Brighter warm-gold core shaft
    const coreGrad = ctx.createLinearGradient(
      wx + 40,
      windowBottomY - 12,
      wx + slantShift + 48,
      beamEndY - 26
    );
    coreGrad.addColorStop(0, 'rgba(255, 238, 178, 0.18)');
    coreGrad.addColorStop(0.55, 'rgba(255, 198, 114, 0.08)');
    coreGrad.addColorStop(1, 'rgba(255, 162, 82, 0)');

    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(wx + 32, windowBottomY - 12);
    ctx.lineTo(wx + windowWidth - 26, windowBottomY - 22);
    ctx.lineTo(wx + windowWidth + slantShift - 18, beamEndY - 16);
    ctx.lineTo(wx + slantShift + 10, beamEndY - 16);
    ctx.closePath();
    ctx.fill();
  }

  // Soft overhead dome lamp halos
  for (let i = 0; i < DOME_LAMP_POSITIONS.length; i++) {
    const lamp = DOME_LAMP_POSITIONS[i];
    const s = lamp.scale;
    paintSoftGlow(
      ctx,
      lamp.x,
      lamp.y + 8 * s,
      78 * s,
      44 * s,
      'rgba(255, 240, 186, 0.18)',
      'rgba(255, 206, 120, 0)'
    );
  }
}

/**
 * Live Layer (60Hz, Zero-GC):
 * - Synced round analog wall clock centered on the balcony fascia (x = W * 0.5, y = 318)
 * - Subtle warm overhead lamp shimmer & drifting golden sunset dust motes
 * - Live wheeled standing mechanical flip scoreboard at (804, SUNLIT_GYM_LAYOUT.horizonY)
 */
export function drawHinatazakaLiveLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  animTime: number,
  cheerTimer: number,
  board: Readonly<MatchBoardState> = DEFAULT_MATCH_BOARD_STATE
): void {
  const safeTime = Number.isFinite(animTime) ? animTime : 0;
  const safeCheer = Number.isFinite(cheerTimer) ? Math.max(0, cheerTimer) : 0;
  const cheerBoost = safeCheer > 0 ? 0.08 : 0;

  // 1. Subtle warm overhead lamp shimmer
  ctx.save();
  for (let i = 0; i < DOME_LAMP_POSITIONS.length; i++) {
    const lamp = DOME_LAMP_POSITIONS[i];
    const pulse = 0.08 + 0.045 * Math.sin(safeTime * 2.1 + i * 1.17) + cheerBoost * 0.5;
    paintSoftGlow(
      ctx,
      lamp.x,
      lamp.y + 4 * lamp.scale,
      44 * lamp.scale,
      24 * lamp.scale,
      `rgba(255, 246, 204, ${pulse.toFixed(3)})`,
      'rgba(255, 214, 130, 0)'
    );
  }

  // 2. Drifting golden sunset dust motes inside the diagonal sunbeams (zero-GC deterministic loop)
  for (let i = 0; i < 16; i++) {
    const mx = 180 + ((i * 73 + safeTime * (9 + (i % 4) * 3)) % (W - 260));
    const my = 210 + ((i * 41) % 240) + Math.sin(safeTime * 1.4 + i * 0.9) * 8;
    const alpha = (0.18 + 0.14 * Math.sin(safeTime * 2.4 + i * 1.3)) + cheerBoost;
    const radius = i % 3 === 0 ? 2.1 : 1.35;
    ctx.fillStyle = `rgba(255, 244, 196, ${Math.min(0.48, alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mx, my, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. Synced round analog wall clock centered on the balcony fascia
  drawSyncedAnalogClock25d(
    ctx,
    W * 0.5,
    318,
    16,
    board.elapsedSec,
    '#FFFDF6',
    '#5C4A40'
  );

  // 4. Live standing mechanical flip scoreboard (cleanly clear of benches at 264..386 and 894..1016)
  drawStandingFlipScoreboard25d(ctx, 804, SUNLIT_GYM_LAYOUT.horizonY, board);
}

// =========================================================================
// Internal Architectural & Prop Helpers
// =========================================================================

function paintBalconyViewer(
  ctx: CanvasRenderingContext2D,
  v: BalconyViewer,
  balconyDeckY: number
): void {
  const s = v.scale;
  const torsoTopY = v.seated ? balconyDeckY - 34 : balconyDeckY - 46;
  const headY = torsoTopY - 7 * s;

  ctx.save();
  // Legs
  ctx.fillStyle = v.seated ? '#464E5C' : '#394252';
  ctx.fillRect(v.x - 5 * s, torsoTopY + 18 * s, 4.2 * s, balconyDeckY - (torsoTopY + 18 * s));
  ctx.fillRect(v.x + 0.9 * s, torsoTopY + 18 * s, 4.2 * s, balconyDeckY - (torsoTopY + 18 * s));

  // Torso
  ctx.fillStyle = v.shirt;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(v.x - 7.4 * s, torsoTopY, 14.8 * s, 20 * s, 4.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = v.shade;
  ctx.fillRect(v.x + 2 * s, torsoTopY + 2 * s, 4.5 * s, 16.5 * s);

  // Head
  ctx.fillStyle = '#F7D7BE';
  ctx.beginPath();
  ctx.arc(v.x, headY, 5.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair
  ctx.fillStyle = v.hair;
  ctx.beginPath();
  ctx.arc(v.x, headY - 1.1 * s, 6.1 * s, Math.PI * 0.95, Math.PI * 0.05, false);
  if (v.hairStyle === 1) {
    ctx.lineTo(v.x + 6.2 * s, headY + 5.5 * s);
    ctx.lineTo(v.x + 3.6 * s, headY + 4.5 * s);
    ctx.lineTo(v.x + 3.6 * s, headY - 1.0 * s);
    ctx.lineTo(v.x - 3.6 * s, headY - 1.0 * s);
    ctx.lineTo(v.x - 3.6 * s, headY + 4.5 * s);
    ctx.lineTo(v.x - 6.2 * s, headY + 5.5 * s);
  } else if (v.hairStyle === 2) {
    ctx.lineTo(v.x + 6.4 * s, headY + 7.2 * s);
    ctx.lineTo(v.x + 3.8 * s, headY + 7.2 * s);
    ctx.lineTo(v.x + 3.2 * s, headY - 1.0 * s);
    ctx.lineTo(v.x - 3.2 * s, headY - 1.0 * s);
    ctx.lineTo(v.x - 3.8 * s, headY + 6.5 * s);
    ctx.lineTo(v.x - 6.2 * s, headY + 6.5 * s);
  } else {
    ctx.lineTo(v.x + 5.2 * s, headY + 0.5 * s);
    ctx.lineTo(v.x - 5.2 * s, headY + 0.5 * s);
  }
  ctx.closePath();
  ctx.fill();

  // Optional cheering white pennant flag
  if (v.hasPennant) {
    const sx = v.x + v.pennantSide * 6.4 * s;
    const sy = torsoTopY + 3 * s;
    ctx.strokeStyle = v.shirt;
    ctx.lineWidth = 2.8 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + v.pennantSide * 3 * s, sy - 13 * s);
    ctx.stroke();

    ctx.strokeStyle = '#5C4B42';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx + v.pennantSide * 3 * s, sy - 12 * s);
    ctx.lineTo(sx + v.pennantSide * 5 * s, sy - 26 * s);
    ctx.stroke();

    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx + v.pennantSide * 5 * s, sy - 26 * s);
    ctx.lineTo(sx + v.pennantSide * 17 * s, sy - 21 * s);
    ctx.lineTo(sx + v.pennantSide * 4 * s, sy - 17 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function paintTeamTFlag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  mainColor: string,
  shadeColor: string
): void {
  ctx.save();
  ctx.fillStyle = mainColor;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = shadeColor;
  ctx.fillRect(x + w * 0.62, y, w * 0.38, h);

  // Crisp white "T" emblem
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(x + 4, y + 4.5, w - 8, 5.5);
  ctx.fillRect(x + w * 0.5 - 3, y + 4.5, 6, h - 7.5);

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function paintGreenDoubleDoor(
  ctx: CanvasRenderingContext2D,
  x: number,
  horizonY: number,
  w: number,
  h: number
): void {
  const topY = horizonY - h;
  const midX = x + w * 0.5;

  ctx.save();
  // Outer recessed door frame
  ctx.fillStyle = '#335443';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.fillRect(x, topY, w, h);
  ctx.strokeRect(x, topY, w, h);

  // Two sage-emerald steel door leaves
  const leafGrad = ctx.createLinearGradient(x, topY, x, horizonY);
  leafGrad.addColorStop(0, '#5A8B70');
  leafGrad.addColorStop(0.55, '#4A7860');
  leafGrad.addColorStop(1, '#3D6550');
  ctx.fillStyle = leafGrad;
  ctx.fillRect(x + 4, topY + 4, w - 8, h - 4);

  // Subtle warm top-left sheen on door panels
  ctx.fillStyle = 'rgba(255, 240, 198, 0.10)';
  ctx.fillRect(x + 5, topY + 5, (w - 10) * 0.45, h - 10);

  // Center meeting seam
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(midX, topY + 4);
  ctx.lineTo(midX, horizonY);
  ctx.stroke();

  // Narrow vertical glass vision slits on upper inner edges of each leaf
  const slitW = 7;
  const slitH = 26;
  const slitY = topY + 14;
  for (const sx of [midX - 18, midX + 11]) {
    ctx.fillStyle = '#2B4739';
    ctx.fillRect(sx, slitY, slitW, slitH);
    ctx.fillStyle = 'rgba(220, 242, 230, 0.28)';
    ctx.fillRect(sx + 1.2, slitY + 1.5, 2.2, slitH - 3);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(sx, slitY, slitW, slitH);
  }

  // Brushed steel pull handles flanking center seam
  const handleY = topY + h * 0.52;
  ctx.fillStyle = '#C9D2D8';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.1;
  ctx.fillRect(midX - 7.5, handleY, 3.2, 13);
  ctx.strokeRect(midX - 7.5, handleY, 3.2, 13);
  ctx.fillRect(midX + 4.3, handleY, 3.2, 13);
  ctx.strokeRect(midX + 4.3, handleY, 3.2, 13);

  ctx.restore();
}

function paintGymBagAndBottles(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number
): void {
  ctx.save();
  // Ground contact shadow
  ctx.fillStyle = 'rgba(54, 30, 14, 0.26)';
  ctx.beginPath();
  ctx.ellipse(cx + 8, baseY + 1.5, 28, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dark slate sports duffle bag
  ctx.fillStyle = '#4B5563';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - 18, baseY - 17, 34, 17, 5);
  ctx.fill();
  ctx.stroke();

  // Bag side pocket & piping accent
  ctx.fillStyle = '#374151';
  ctx.fillRect(cx - 12, baseY - 12, 22, 9);
  ctx.strokeStyle = '#D5DCE4';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - 15, baseY - 13);
  ctx.lineTo(cx + 13, baseY - 13);
  ctx.stroke();

  // Arched carry straps
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx - 1, baseY - 17, 7, Math.PI, 0, false);
  ctx.stroke();

  // Two water bottles beside bag
  paintWaterBottlePair(ctx, cx + 26, baseY);
  ctx.restore();
}

function paintWaterBottlePair(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number
): void {
  ctx.save();
  // White sports squeeze bottle
  ctx.fillStyle = '#F7F5EE';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x - 4, baseY - 14, 7, 14, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4384C9';
  ctx.fillRect(x - 3, baseY - 17, 5, 3);

  // Blue sports squeeze bottle
  ctx.fillStyle = '#3E7EC4';
  ctx.beginPath();
  ctx.roundRect(x + 5, baseY - 15, 7, 15, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F5F7FA';
  ctx.fillRect(x + 6, baseY - 18, 5, 3);
  ctx.restore();
}

function paintVolleyballCart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number
): void {
  const w = 34;
  const binTop = baseY - 38;
  const binH = 22;

  ctx.save();
  // Floor shadow
  ctx.fillStyle = 'rgba(54, 30, 14, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2, 20, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tubular steel frame legs & crossbars
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 14, binTop + 2);
  ctx.lineTo(cx - 14, baseY - 2);
  ctx.moveTo(cx + 14, binTop + 2);
  ctx.lineTo(cx + 14, baseY - 2);
  ctx.moveTo(cx - 14, baseY - 8);
  ctx.lineTo(cx + 14, baseY - 8);
  ctx.stroke();

  ctx.strokeStyle = '#B8C2CE';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Caster wheels
  ctx.fillStyle = '#323842';
  for (const wx of [cx - 14, cx - 7, cx + 7, cx + 14]) {
    ctx.beginPath();
    ctx.arc(wx, baseY, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Volleyballs peeking over the top rim of the cart
  const balls: ReadonlyArray<[number, number]> = [
    [cx - 7, binTop - 2],
    [cx + 6, binTop - 2.5],
    [cx - 1, binTop - 5],
  ];
  for (let i = 0; i < balls.length; i++) {
    const [bx, by] = balls[i];
    ctx.fillStyle = '#F7D754';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#3B6EC2';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(bx, by, 4.2, -0.5, 1.8);
    ctx.stroke();
  }

  // Royal-blue canvas ball bin
  const binGrad = ctx.createLinearGradient(cx - w * 0.5, 0, cx + w * 0.5, 0);
  binGrad.addColorStop(0, '#3C6DC2');
  binGrad.addColorStop(0.55, '#2C56A3');
  binGrad.addColorStop(1, '#204282');
  ctx.fillStyle = binGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.5, binTop, w, binH, 3);
  ctx.fill();
  ctx.stroke();

  // Top canvas hem highlight
  ctx.fillStyle = '#5787DA';
  ctx.fillRect(cx - w * 0.5 + 2, binTop + 2, w - 4, 3);
  ctx.restore();
}

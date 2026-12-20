// Character Art Lab Procedural Renderer (`src/game/artLabRenderer.ts`).
// Extensible 6-style character rendering sandbox built for two benchmark characters:
//   - `nishikawa` (Male Ace #13: spiky golden hair, amber eyes, sleeveless V-neck, track shorts)
//   - `akira`     (Female Ace #1: dark-violet layered wolf-cut, crimson cat eyes, asym long-cuff top, mid compression shorts)
// All 6 styles articulate directly from the live game CharacterRig & BonePose!
// The baseline uses the shared match renderer.

import { drawCharacter } from './characterRenderer.ts';
import {
  drawVectorSampleCharacter,
  evaluateVectorAnimation,
  mapPoseToVectorAnim,
  type VectorResolvedFrame,
} from './artLabVectorCharacter.ts';
import type { BonePose, CharacterData, CharacterRig, ExpressionName } from './types.ts';
import { hexWithAlpha } from './vfxShapes.ts';

export type ArtLabSubjectId = 'nishikawa' | 'akira' | 'vector_sample';

export type ArtLabStyleId =
  | 'baseline'
  | 'hd_current'
  | 'sports_sharp'
  | 'modern_fine'
  | 'manga_hatch'
  | 'flat_vector';

export interface ArtLabStyleDescriptor {
  id: ArtLabStyleId;
  name: string;
  shortLabel: string;
  headRatioLabel: string;
  lineStyleLabel: string;
  shadingLabel: string;
  tagline: string;
  matchReadabilityNote: string;
  perfNote: string;
  isBaseline?: boolean;
}

export const ART_LAB_STYLES: ReadonlyArray<ArtLabStyleDescriptor> = [
  {
    id: 'baseline',
    name: 'Hiện tại (Baseline)',
    shortLabel: 'Baseline',
    headRatioLabel: '~6.2 đầu',
    lineStyleLabel: 'Nét nâu tối 1.6px',
    shadingLabel: 'Cel 2 tầng cơ bản',
    tagline: 'Bản vẽ nhân vật hiện đang chạy trong trận đấu để đối chiếu 1:1.',
    matchReadabilityNote: 'Mốc chuẩn hiện tại về kích thước, tỉ lệ thân và tương phản sân gym.',
    perfNote: 'Rất nhẹ (đã tối ưu cache).',
    isBaseline: true,
  },
  {
    id: 'hd_current',
    name: 'Hiện tại — Chi tiết cao (HD)',
    shortLabel: 'HD Chi tiết',
    headRatioLabel: '~6.2 đầu',
    lineStyleLabel: 'Viền nâu đa độ dày + chi tiết nếp áo',
    shadingLabel: 'Cel 2.5 tầng + Rim Light nắng gym',
    tagline: 'Nâng cấp trực tiếp từ bản hiện tại: thêm xương đòn, nếp gấp vải, tóc nhiều lớp 2 dải sáng, mắt 3 lớp sâu & giày chi tiết.',
    matchReadabilityNote: 'Giữ nguyên cảm giác quen thuộc của game nhưng sắc nét, cao cấp hơn rõ rệt ở cả cận mặt và 1:1.',
    perfNote: 'Nhẹ-Trung bình (+20% nét chi tiết, vẫn 60fps ổn định).',
  },
  {
    id: 'sports_sharp',
    name: 'Anime Thể Thao Sắc Nét',
    shortLabel: 'Sports Sharp',
    headRatioLabel: '~6.6 đầu',
    lineStyleLabel: 'Viền đậm góc cạnh #241C20',
    shadingLabel: 'Bóng tam giác gắt tương phản cao',
    tagline: 'Tỉ lệ vận động viên cao gầy, cằm & vai sắc cạnh, nếp áo dứt khoát và mái tóc nhọn giàu động lực kiểu anime bóng chuyền.',
    matchReadabilityNote: 'Cực kỳ mạnh về dáng động (silhouette) khi nhảy đập và chắn trên lưới.',
    perfNote: 'Nhẹ — hình khối góc cạnh ít đường cong phức tạp.',
  },
  {
    id: 'modern_fine',
    name: 'Modern Anime Nét Mảnh',
    shortLabel: 'Modern Fine',
    headRatioLabel: '~6.3 đầu',
    lineStyleLabel: 'Viền mảnh đổi màu theo da/tóc/áo',
    shadingLabel: 'Chuyển sắc mềm + phản quang viền',
    tagline: 'Phong cách anime hiện đại nét thanh mảnh có màu, tóc bóng mịn có vòng sáng halo và đôi mắt lung linh có chiều sâu.',
    matchReadabilityNote: 'Đẹp nổi bật ở màn hình chọn tướng & cận mặt; ở tỉ lệ 1:1 cần tăng nhẹ tương phản viền.',
    perfNote: 'Trung bình (dùng thêm gradient tuyến tính nhẹ trên da & tóc).',
  },
  {
    id: 'manga_hatch',
    name: 'Manga Bút Mực (Hatch)',
    shortLabel: 'Manga Hatch',
    headRatioLabel: '~6.4 đầu',
    lineStyleLabel: 'Nét bút sắt đen đậm-nhạt',
    shadingLabel: 'Gạch bóng song song + 1 màu nhấn',
    tagline: 'Phong cách truyện tranh mực đen-trắng có nét gạch bóng cross-hatch thủ công, giữ lại đúng 1 màu nhấn đặc trưng.',
    matchReadabilityNote: 'Tương phản cực gắt trên nền sàn gỗ sáng; cực hợp nếu kết hợp VFX Manga Ink hoặc Sumi-e.',
    perfNote: 'Trung bình (các nét gạch bóng đều cắt gọn trong vùng clip).',
  },
  {
    id: 'flat_vector',
    name: 'Flat Vector Hiện Đại',
    shortLabel: 'Flat Vector',
    headRatioLabel: '~6.1 đầu',
    lineStyleLabel: 'Không viền (Lineless)',
    shadingLabel: 'Mảng màu phẳng chồng lớp hình học',
    tagline: 'Minh họa phẳng hiện đại không viền đen, dùng tương phản hình khối và mảng bóng dứt khoát tạo chiều sâu.',
    matchReadabilityNote: 'Gọn mắt, hiện đại kiểu áp phích thể thao; rất sạch khi ghép với VFX Vector hoặc Gouache.',
    perfNote: 'Rất nhẹ (không cần pass stroke ngoài).',
  },
];

export function getArtLabStyleDescriptor(id: ArtLabStyleId): ArtLabStyleDescriptor {
  return ART_LAB_STYLES.find((s) => s.id === id) ?? ART_LAB_STYLES[1];
}

interface SubjectSpec {
  id: ArtLabSubjectId;
  isMale: boolean;
  jerseyNumber: string;
  skin: string;
  skinShade: string;
  skinDeep: string;
  skinLine: string;
  hairBase: string;
  hairShade: string;
  hairLight: string;
  hairLine: string;
  eyeBase: string;
  eyeDark: string;
  eyeLight: string;
  jerseyMain: string;
  jerseyShade: string;
  jerseyAccent: string;
  jerseyTrim: string;
  shortsMain: string;
  shortsShade: string;
  sockColor: string;
  shoeMain: string;
  shoeAccent: string;
}

const SUBJECT_SPECS: Record<ArtLabSubjectId, SubjectSpec> = {
  nishikawa: {
    id: 'nishikawa',
    isMale: true,
    jerseyNumber: '13',
    skin: '#F6D9BE',
    skinShade: '#DFB08C',
    skinDeep: '#C68C64',
    skinLine: '#8D583F',
    hairBase: '#EFA93A',
    hairShade: '#B9721B',
    hairLight: '#FFE594',
    hairLine: '#7C4810',
    eyeBase: '#D88D22',
    eyeDark: '#6B3E07',
    eyeLight: '#FFE89A',
    jerseyMain: '#1E2538',
    jerseyShade: '#111624',
    jerseyAccent: '#F2B84B',
    jerseyTrim: '#FFF4D2',
    shortsMain: '#181E2E',
    shortsShade: '#0E121D',
    sockColor: '#F5F2EB',
    shoeMain: '#FFFDF7',
    shoeAccent: '#EFA93A',
  },
  akira: {
    id: 'akira',
    isMale: false,
    jerseyNumber: '1',
    skin: '#FFE9DC',
    skinShade: '#EAC1AE',
    skinDeep: '#CE9983',
    skinLine: '#9A6355',
    hairBase: '#31264E',
    hairShade: '#19122D',
    hairLight: '#8B74CC',
    hairLine: '#1B1330',
    eyeBase: '#E03E6C',
    eyeDark: '#6B132F',
    eyeLight: '#FFABC4',
    jerseyMain: '#231D36',
    jerseyShade: '#141022',
    jerseyAccent: '#FF4F7B',
    jerseyTrim: '#FFE1EA',
    shortsMain: '#1C172B',
    shortsShade: '#100D1A',
    sockColor: '#FFF9FB',
    shoeMain: '#262038',
    shoeAccent: '#FF4F7B',
  },
  vector_sample: {
    id: 'vector_sample',
    isMale: false,
    jerseyNumber: '01',
    skin: '#f2c9a5',
    skinShade: '#d9a77e',
    skinDeep: '#be8359',
    skinLine: '#222222',
    hairBase: '#3a2a4a',
    hairShade: '#261b32',
    hairLight: '#5a4572',
    hairLine: '#222222',
    eyeBase: '#4a7bd0',
    eyeDark: '#243f70',
    eyeLight: '#a6c4ff',
    jerseyMain: '#3a2a4a',
    jerseyShade: '#271c33',
    jerseyAccent: '#e8506a',
    jerseyTrim: '#ffffff',
    shortsMain: '#3a2a4a',
    shortsShade: '#261b32',
    sockColor: '#ffffff',
    shoeMain: '#ffffff',
    shoeAccent: '#e8506a',
  },
};

interface StyleParams {
  headScale: number;
  bodyScaleY: number;
  shoulderWidth: number;
  waistWidth: number;
  hipWidth: number;
  limbWidthMult: number;
  outlineWidth: number;
  innerLineWidth: number;
  useColoredOutline: boolean;
  lineless: boolean;
  mangaMode: boolean;
  sharpAngles: boolean;
  hdDetails: boolean;
  softShading: boolean;
  rimLight: boolean;
  inkColor: string;
}

function getStyleParams(style: Exclude<ArtLabStyleId, 'baseline'>, isMale: boolean): StyleParams {
  const baseShoulder = isMale ? 15.8 : 12.2;
  const baseWaist = isMale ? 11.4 : 8.4;
  const baseHip = isMale ? 11.8 : 11.6;

  switch (style) {
    case 'hd_current':
      return {
        headScale: 1.0,
        bodyScaleY: 1.0,
        shoulderWidth: baseShoulder,
        waistWidth: baseWaist,
        hipWidth: baseHip,
        limbWidthMult: isMale ? 1.06 : 0.94,
        outlineWidth: 1.65,
        innerLineWidth: 0.95,
        useColoredOutline: false,
        lineless: false,
        mangaMode: false,
        sharpAngles: false,
        hdDetails: true,
        softShading: false,
        rimLight: true,
        inkColor: '#3A2A2A',
      };
    case 'sports_sharp':
      return {
        headScale: 0.92,
        bodyScaleY: 1.06,
        shoulderWidth: baseShoulder * 1.08,
        waistWidth: baseWaist * 0.96,
        hipWidth: baseHip * 0.96,
        limbWidthMult: isMale ? 1.08 : 0.92,
        outlineWidth: 1.85,
        innerLineWidth: 1.05,
        useColoredOutline: false,
        lineless: false,
        mangaMode: false,
        sharpAngles: true,
        hdDetails: true,
        softShading: false,
        rimLight: true,
        inkColor: '#241C20',
      };
    case 'modern_fine':
      return {
        headScale: 0.99,
        bodyScaleY: 1.02,
        shoulderWidth: baseShoulder * 0.98,
        waistWidth: baseWaist * 0.96,
        hipWidth: baseHip * 1.0,
        limbWidthMult: isMale ? 1.02 : 0.92,
        outlineWidth: 1.15,
        innerLineWidth: 0.72,
        useColoredOutline: true,
        lineless: false,
        mangaMode: false,
        sharpAngles: false,
        hdDetails: true,
        softShading: true,
        rimLight: true,
        inkColor: '#5B4046',
      };
    case 'manga_hatch':
      return {
        headScale: 0.96,
        bodyScaleY: 1.03,
        shoulderWidth: baseShoulder * 1.04,
        waistWidth: baseWaist * 0.98,
        hipWidth: baseHip * 0.98,
        limbWidthMult: isMale ? 1.04 : 0.93,
        outlineWidth: 1.95,
        innerLineWidth: 0.9,
        useColoredOutline: false,
        lineless: false,
        mangaMode: true,
        sharpAngles: true,
        hdDetails: true,
        softShading: false,
        rimLight: false,
        inkColor: '#161218',
      };
    case 'flat_vector':
      return {
        headScale: 1.02,
        bodyScaleY: 1.0,
        shoulderWidth: baseShoulder * 1.02,
        waistWidth: baseWaist * 1.0,
        hipWidth: baseHip * 1.02,
        limbWidthMult: isMale ? 1.08 : 0.96,
        outlineWidth: 0,
        innerLineWidth: 0,
        useColoredOutline: false,
        lineless: true,
        mangaMode: false,
        sharpAngles: true,
        hdDetails: false,
        softShading: false,
        rimLight: false,
        inkColor: 'transparent',
      };
  }
}

function resolveColor(hex: string, mangaMode: boolean, mangaReplacement: string): string {
  return mangaMode ? mangaReplacement : hex;
}

function strokeIfAllowed(
  ctx: CanvasRenderingContext2D,
  p: StyleParams,
  color: string,
  widthMult: number = 1
): void {
  if (p.lineless || p.outlineWidth <= 0) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = p.outlineWidth * widthMult;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

/**
 * Draws parallel dip-pen cross-hatching clipped inside the active path (for Manga Hatch style).
 * Re-traces nothing outside clip and clears the path defensively afterward.
 */
function fillHatchInCurrentPath(
  ctx: CanvasRenderingContext2D,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  step: number,
  color: string,
  cross: boolean = false
): void {
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  const h = maxY - minY;
  for (let x = minX - h; x <= maxX + h; x += step) {
    ctx.moveTo(x, maxY);
    ctx.lineTo(x + h * 0.72, minY);
  }
  if (cross) {
    for (let x = minX - h; x <= maxX + h; x += step * 1.35) {
      ctx.moveTo(x, minY);
      ctx.lineTo(x + h * 0.65, maxY);
    }
  }
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
}

/**
 * Draws a tapered anatomical limb segment (upper/lower arm or thigh/calf) with 2-tone shading,
 * optional Manga hatching, optional HD rim light, and clean outline control.
 */
function drawTaperedLimbSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r1: number,
  r2: number,
  fill: string,
  shade: string,
  outlineColor: string,
  p: StyleParams
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(0.001, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;

  const traceBody = () => {
    ctx.beginPath();
    ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
    ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
    ctx.arc(x2, y2, r2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
    ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
    ctx.arc(x1, y1, r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
    ctx.closePath();
  };

  traceBody();
  if (p.softShading) {
    const g = ctx.createLinearGradient(x1 - nx * r1, y1 - ny * r1, x1 + nx * r1, y1 + ny * r1);
    g.addColorStop(0, shade);
    g.addColorStop(0.45, fill);
    g.addColorStop(1, fill);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = fill;
  }
  ctx.fill();

  // Cel shadow strip on trailing side
  ctx.save();
  traceBody();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(x1 - nx * r1 * 1.1, y1 - ny * r1 * 1.1);
  ctx.lineTo(x2 - nx * r2 * 1.1, y2 - ny * r2 * 1.1);
  ctx.lineTo(x2 - nx * r2 * 0.1, y2 - ny * r2 * 0.1);
  ctx.lineTo(x1 - nx * r1 * 0.12, y1 - ny * r1 * 0.12);
  ctx.closePath();
  if (p.mangaMode) {
    fillHatchInCurrentPath(
      ctx,
      Math.min(x1, x2) - r1 - 4,
      Math.min(y1, y2) - r1 - 4,
      Math.max(x1, x2) + r1 + 4,
      Math.max(y1, y2) + r1 + 4,
      3.4,
      '#161218'
    );
  } else {
    ctx.fillStyle = shade;
    ctx.fill();
  }

  // Sunlit leading-edge rim light for HD / Sports Sharp / Modern Fine
  if (p.rimLight && !p.mangaMode) {
    ctx.beginPath();
    ctx.moveTo(x1 + nx * r1 * 0.72, y1 + ny * r1 * 0.72);
    ctx.lineTo(x2 + nx * r2 * 0.72, y2 + ny * r2 * 0.72);
    ctx.strokeStyle = 'rgba(255, 248, 224, 0.52)';
    ctx.lineWidth = Math.max(1.0, r2 * 0.32);
    ctx.stroke();
  }
  ctx.restore();

  traceBody();
  strokeIfAllowed(ctx, p, outlineColor, 0.78);
}

function drawDetailedSneaker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  spec: SubjectSpec,
  p: StyleParams
): void {
  const shoeOutline = p.useColoredOutline ? '#423648' : p.inkColor;
  const shoeBase = resolveColor(spec.shoeMain, p.mangaMode, '#FFFDF9');
  const shoeAccent = p.mangaMode ? spec.jerseyAccent : spec.shoeAccent;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle * 0.45);

  const traceShoe = () => {
    ctx.beginPath();
    ctx.moveTo(-6.2, -4.5);
    ctx.lineTo(4.2, -4.5);
    ctx.quadraticCurveTo(10.5, -2.5, 11.8, 1.4);
    ctx.lineTo(11.4, 4.4);
    ctx.lineTo(-6.8, 4.4);
    ctx.closePath();
  };

  traceShoe();
  ctx.fillStyle = shoeBase;
  ctx.fill();

  // Midsole + rubber court gum tread
  ctx.save();
  traceShoe();
  ctx.clip();
  ctx.fillStyle = p.mangaMode ? '#161218' : '#D98E54';
  ctx.fillRect(-8, 2.2, 22, 3);
  // Athletic diagonal accent wing
  ctx.fillStyle = shoeAccent;
  ctx.beginPath();
  ctx.moveTo(-3.5, 2.0);
  ctx.lineTo(4.5, -3.5);
  ctx.lineTo(8.0, -2.0);
  ctx.lineTo(1.8, 2.0);
  ctx.closePath();
  ctx.fill();

  if (p.hdDetails) {
    // Crisp shoelace ticks
    ctx.strokeStyle = p.mangaMode ? '#161218' : spec.jerseyTrim;
    ctx.lineWidth = 0.9;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(2.2 + i * 2.1, -3.6 + i * 0.7);
      ctx.lineTo(4.0 + i * 2.1, -2.1 + i * 0.7);
      ctx.stroke();
    }
  }
  ctx.restore();

  traceShoe();
  strokeIfAllowed(ctx, p, shoeOutline, 0.85);
  ctx.restore();
}

function drawLegChain(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  hipRot: number,
  kneeRot: number,
  spec: SubjectSpec,
  p: StyleParams,
  isBackLeg: boolean
): void {
  const thighLen = 28.5 * p.bodyScaleY;
  const calfLen = 29.0 * p.bodyScaleY;
  const kneeX = hipX + Math.sin(hipRot) * thighLen;
  const kneeY = hipY + Math.cos(hipRot) * thighLen;
  const calfAngle = hipRot + kneeRot;
  const ankleX = kneeX + Math.sin(calfAngle) * calfLen;
  const ankleY = kneeY + Math.cos(calfAngle) * calfLen;

  const skinFill = resolveColor(isBackLeg ? spec.skinShade : spec.skin, p.mangaMode, '#FFFDF9');
  const skinSh = resolveColor(isBackLeg ? spec.skinDeep : spec.skinShade, p.mangaMode, '#E6E2DC');
  const skinOutline = p.useColoredOutline ? spec.skinLine : p.inkColor;
  const shortFill = resolveColor(isBackLeg ? spec.shortsShade : spec.shortsMain, p.mangaMode, '#201C24');
  const shortOutline = p.useColoredOutline ? '#3A314A' : p.inkColor;

  // Thigh
  drawTaperedLimbSegment(
    ctx,
    hipX,
    hipY,
    kneeX,
    kneeY,
    6.4 * p.limbWidthMult,
    4.7 * p.limbWidthMult,
    skinFill,
    skinSh,
    skinOutline,
    p
  );

  // Athletic shorts leg cuff over upper thigh
  const cuffFrac = spec.isMale ? 0.56 : 0.44;
  const cuffX = hipX + (kneeX - hipX) * cuffFrac;
  const cuffY = hipY + (kneeY - hipY) * cuffFrac;
  drawTaperedLimbSegment(
    ctx,
    hipX,
    hipY,
    cuffX,
    cuffY,
    7.6 * p.limbWidthMult,
    (spec.isMale ? 7.1 : 5.6) * p.limbWidthMult,
    shortFill,
    resolveColor(spec.shortsShade, p.mangaMode, '#121016'),
    shortOutline,
    p
  );

  // Calf
  drawTaperedLimbSegment(
    ctx,
    kneeX,
    kneeY,
    ankleX,
    ankleY,
    4.5 * p.limbWidthMult,
    3.1 * p.limbWidthMult,
    skinFill,
    skinSh,
    skinOutline,
    p
  );

  // Knee pad for Akira
  if (!spec.isMale) {
    ctx.save();
    ctx.translate(kneeX, kneeY);
    ctx.rotate(-calfAngle * 0.5);
    ctx.beginPath();
    ctx.ellipse(0.8, 0, 4.4 * p.limbWidthMult, 5.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = resolveColor('#1C172B', p.mangaMode, '#1B1720');
    ctx.fill();
    if (p.hdDetails) {
      ctx.strokeStyle = spec.jerseyAccent;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-2.5, -2.5);
      ctx.lineTo(3.2, -2.5);
      ctx.stroke();
    }
    strokeIfAllowed(ctx, p, shortOutline, 0.72);
    ctx.restore();
  }

  // Sock sleeve (high striped for Akira, athletic ankle sock for Nishikawa)
  const sockStartFrac = spec.isMale ? 0.74 : 0.42;
  const sx = kneeX + (ankleX - kneeX) * sockStartFrac;
  const sy = kneeY + (ankleY - kneeY) * sockStartFrac;
  drawTaperedLimbSegment(
    ctx,
    sx,
    sy,
    ankleX,
    ankleY,
    (spec.isMale ? 3.5 : 4.1) * p.limbWidthMult,
    3.2 * p.limbWidthMult,
    resolveColor(spec.sockColor, p.mangaMode, '#FFFFFF'),
    resolveColor('#DDD8CE', p.mangaMode, '#DCD7D0'),
    shortOutline,
    p
  );

  // Sock accent stripes (Akira)
  if (!spec.isMale && (p.hdDetails || p.sharpAngles || p.softShading)) {
    const stX = kneeX + (ankleX - kneeX) * (sockStartFrac + 0.08);
    const stY = kneeY + (ankleY - kneeY) * (sockStartFrac + 0.08);
    ctx.save();
    ctx.translate(stX, stY);
    ctx.rotate(-calfAngle);
    ctx.fillStyle = spec.jerseyAccent;
    ctx.fillRect(-3.6 * p.limbWidthMult, -1.0, 7.2 * p.limbWidthMult, 2.0);
    ctx.restore();
  }

  // Sneaker
  drawDetailedSneaker(ctx, ankleX, ankleY + 1.5, calfAngle, spec, p);
}

function drawArmChain(
  ctx: CanvasRenderingContext2D,
  shX: number,
  shY: number,
  shRot: number,
  elRot: number,
  spec: SubjectSpec,
  p: StyleParams,
  isBackArm: boolean
): void {
  const upperLen = 22.5 * p.bodyScaleY;
  const foreLen = 21.5 * p.bodyScaleY;
  const elX = shX + Math.sin(shRot) * upperLen;
  const elY = shY + Math.cos(shRot) * upperLen;
  const foreAngle = shRot + elRot;
  const handX = elX + Math.sin(foreAngle) * foreLen;
  const handY = elY + Math.cos(foreAngle) * foreLen;

  const skinFill = resolveColor(isBackArm ? spec.skinShade : spec.skin, p.mangaMode, '#FFFDF9');
  const skinSh = resolveColor(isBackArm ? spec.skinDeep : spec.skinShade, p.mangaMode, '#E6E2DC');
  const skinOutline = p.useColoredOutline ? spec.skinLine : p.inkColor;
  const sleeveFill = resolveColor(isBackArm ? spec.jerseyShade : spec.jerseyMain, p.mangaMode, '#201C24');
  const sleeveOutline = p.useColoredOutline ? '#3A314A' : p.inkColor;

  if (!spec.isMale) {
    // Akira wears long-cuff compression sleeves down to wrist
    drawTaperedLimbSegment(
      ctx,
      shX,
      shY,
      elX,
      elY,
      4.4 * p.limbWidthMult,
      3.4 * p.limbWidthMult,
      sleeveFill,
      resolveColor(spec.jerseyShade, p.mangaMode, '#121016'),
      sleeveOutline,
      p
    );
    drawTaperedLimbSegment(
      ctx,
      elX,
      elY,
      handX,
      handY,
      3.3 * p.limbWidthMult,
      2.5 * p.limbWidthMult,
      sleeveFill,
      resolveColor(spec.jerseyShade, p.mangaMode, '#121016'),
      sleeveOutline,
      p
    );
    // Coral wrist cuff accent
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(-foreAngle);
    ctx.fillStyle = spec.jerseyAccent;
    ctx.fillRect(-2.7 * p.limbWidthMult, -3.5, 5.4 * p.limbWidthMult, 2.4);
    ctx.restore();
  } else {
    // Nishikawa sleeveless athletic arms with subtle bicep/forearm taper
    drawTaperedLimbSegment(
      ctx,
      shX,
      shY,
      elX,
      elY,
      5.1 * p.limbWidthMult,
      3.9 * p.limbWidthMult,
      skinFill,
      skinSh,
      skinOutline,
      p
    );
    drawTaperedLimbSegment(
      ctx,
      elX,
      elY,
      handX,
      handY,
      3.9 * p.limbWidthMult,
      2.8 * p.limbWidthMult,
      skinFill,
      skinSh,
      skinOutline,
      p
    );
    if (p.hdDetails) {
      // Subtle deltoid muscle contour line
      ctx.strokeStyle = hexWithAlpha(skinOutline, 0.45);
      ctx.lineWidth = Math.max(0.7, p.innerLineWidth);
      ctx.beginPath();
      ctx.moveTo(shX + 2.2, shY + 5.5);
      ctx.quadraticCurveTo(shX + 3.5, shY + 10, elX + 1.2, elY - 4);
      ctx.stroke();
    }
  }

  // Hand silhouette (articulated palm + thumb in HD / Sports Sharp)
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(-foreAngle);
  ctx.beginPath();
  if (p.hdDetails || p.sharpAngles) {
    ctx.moveTo(-2.6, -1.2);
    ctx.lineTo(2.8, -1.2);
    ctx.lineTo(3.8, 3.6);
    ctx.lineTo(1.2, 5.4);
    ctx.lineTo(-2.2, 4.8);
    ctx.lineTo(-3.6, 1.8);
    ctx.closePath();
  } else {
    ctx.ellipse(0, 2.0, 3.3, 4.0, 0, 0, Math.PI * 2);
  }
  ctx.fillStyle = skinFill;
  ctx.fill();
  strokeIfAllowed(ctx, p, skinOutline, 0.72);
  ctx.restore();
}

function drawTorsoAndJersey(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  torsoRot: number,
  spec: SubjectSpec,
  p: StyleParams
): { shoulderX: number; shoulderY: number; neckX: number; neckY: number } {
  const torsoLen = 36 * p.bodyScaleY;
  const sinT = Math.sin(torsoRot);
  const cosT = Math.cos(torsoRot);
  const shoulderX = hipX + sinT * torsoLen;
  const shoulderY = hipY - cosT * torsoLen;
  const neckX = hipX + sinT * (torsoLen + 7 * p.bodyScaleY);
  const neckY = hipY - cosT * (torsoLen + 7 * p.bodyScaleY);

  const jerseyMain = resolveColor(spec.jerseyMain, p.mangaMode, '#231F28');
  const jerseyShade = resolveColor(spec.jerseyShade, p.mangaMode, '#120F16');
  const jerseyOutline = p.useColoredOutline ? '#342B44' : p.inkColor;
  const skinFill = resolveColor(spec.skin, p.mangaMode, '#FFFDF9');
  const skinShade = resolveColor(spec.skinShade, p.mangaMode, '#E6E2DC');
  const skinOutline = p.useColoredOutline ? spec.skinLine : p.inkColor;

  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(torsoRot);

  const shW = p.shoulderWidth;
  const waW = p.waistWidth;
  const hiW = p.hipWidth;
  const tH = torsoLen;

  // Pelvis / Shorts top block
  const tracePelvis = () => {
    ctx.beginPath();
    ctx.moveTo(-waW * 0.92, -4);
    ctx.lineTo(waW * 0.92, -4);
    ctx.lineTo(hiW, 7);
    ctx.lineTo(0, 9.5);
    ctx.lineTo(-hiW, 7);
    ctx.closePath();
  };
  tracePelvis();
  ctx.fillStyle = resolveColor(spec.shortsMain, p.mangaMode, '#1C1822');
  ctx.fill();
  strokeIfAllowed(ctx, p, jerseyOutline, 0.85);

  // Main athletic jersey torso shape
  const traceTorso = () => {
    ctx.beginPath();
    ctx.moveTo(-shW, -tH);
    ctx.lineTo(shW, -tH);
    if (p.sharpAngles) {
      ctx.lineTo(waW, -tH * 0.32);
      ctx.lineTo(hiW * 0.96, 1.5);
      ctx.lineTo(-hiW * 0.96, 1.5);
      ctx.lineTo(-waW, -tH * 0.32);
    } else {
      ctx.quadraticCurveTo(shW * 0.84, -tH * 0.55, waW, -tH * 0.25);
      ctx.lineTo(hiW * 0.95, 1.5);
      ctx.lineTo(-hiW * 0.95, 1.5);
      ctx.lineTo(-waW, -tH * 0.25);
      ctx.quadraticCurveTo(-shW * 0.84, -tH * 0.55, -shW, -tH);
    }
    ctx.closePath();
  };

  traceTorso();
  if (p.softShading) {
    const g = ctx.createLinearGradient(-shW, -tH, shW, 0);
    g.addColorStop(0, jerseyShade);
    g.addColorStop(0.5, jerseyMain);
    g.addColorStop(1, jerseyMain);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = jerseyMain;
  }
  ctx.fill();

  // Inside jersey clip: graphic pattern, shading, fabric folds, jersey number
  ctx.save();
  traceTorso();
  ctx.clip();

  // Signature graphic jersey pattern
  if (spec.isMale) {
    // Nishikawa golden V-trim & vertical side athletic stripe
    ctx.fillStyle = spec.jerseyAccent;
    ctx.fillRect(-shW - 2, -tH, 4.8, tH + 6);
    ctx.fillRect(shW - 3.6, -tH, 4.8, tH + 6);
    // Bold golden chest chevron
    ctx.beginPath();
    ctx.moveTo(-shW, -tH + 10);
    ctx.lineTo(0, -tH + 17);
    ctx.lineTo(shW, -tH + 10);
    ctx.lineTo(shW, -tH + 14.5);
    ctx.lineTo(0, -tH + 21.5);
    ctx.lineTo(-shW, -tH + 14.5);
    ctx.closePath();
    ctx.fillStyle = hexWithAlpha(spec.jerseyAccent, 0.92);
    ctx.fill();
  } else {
    // Akira asymmetrical diagonal slash + coral piping
    ctx.beginPath();
    ctx.moveTo(-shW - 2, -tH + 7);
    ctx.lineTo(shW + 2, -tH + 21);
    ctx.lineTo(shW + 2, -tH + 29);
    ctx.lineTo(-shW - 2, -tH + 15);
    ctx.closePath();
    ctx.fillStyle = spec.jerseyAccent;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-shW - 2, -tH + 16.5);
    ctx.lineTo(shW + 2, -tH + 30.5);
    ctx.strokeStyle = spec.jerseyTrim;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Trailing cel shadow band or Manga hatching
  ctx.beginPath();
  ctx.moveTo(-shW - 2, -tH - 2);
  ctx.lineTo(-shW * 0.12, -tH - 2);
  ctx.lineTo(-waW * 0.25, 4);
  ctx.lineTo(-hiW - 2, 4);
  ctx.closePath();
  if (p.mangaMode) {
    fillHatchInCurrentPath(ctx, -shW - 2, -tH - 2, 0, 4, 3.2, '#000000', true);
  } else {
    ctx.fillStyle = hexWithAlpha(jerseyShade, 0.56);
    ctx.fill();
  }

  // HD dynamic jersey fabric tension folds
  if (p.hdDetails) {
    ctx.strokeStyle = p.mangaMode ? '#FFFDF9' : hexWithAlpha(spec.jerseyTrim, 0.28);
    ctx.lineWidth = Math.max(0.85, p.innerLineWidth);
    ctx.beginPath();
    ctx.moveTo(-waW * 0.65, -8);
    ctx.quadraticCurveTo(0, -11 + torsoRot * 8, waW * 0.6, -5);
    ctx.moveTo(-waW * 0.4, -2);
    ctx.quadraticCurveTo(2, -4.5, waW * 0.72, -1);
    ctx.stroke();
  }

  // Crisp jersey number
  ctx.font = `900 ${p.headScale > 1.2 ? 12 : 11.5}px "Anton", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const numY = -tH * 0.42;
  if (p.hdDetails) {
    ctx.strokeStyle = jerseyShade;
    ctx.lineWidth = 2.4;
    ctx.strokeText(spec.jerseyNumber, 1.5, numY);
  }
  ctx.fillStyle = spec.jerseyTrim;
  ctx.fillText(spec.jerseyNumber, 1.5, numY);

  // Leading-edge sunlit rim highlight
  if (p.rimLight && !p.mangaMode) {
    ctx.strokeStyle = 'rgba(255, 248, 224, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(shW - 1, -tH + 2);
    ctx.lineTo(waW - 1, -tH * 0.28);
    ctx.stroke();
  }
  ctx.restore();

  traceTorso();
  strokeIfAllowed(ctx, p, jerseyOutline, 0.92);

  // V-neck collar cutout & clavicles (neck & upper chest skin)
  ctx.beginPath();
  ctx.moveTo(-5.8, -tH);
  ctx.lineTo(5.8, -tH);
  ctx.lineTo(0, -tH + (spec.isMale ? 9.5 : 7.5));
  ctx.closePath();
  ctx.fillStyle = skinFill;
  ctx.fill();
  strokeIfAllowed(ctx, p, p.mangaMode ? '#161218' : spec.jerseyTrim, 0.75);

  // Neck column
  const neckW = spec.isMale ? 4.3 : 3.4;
  ctx.beginPath();
  ctx.moveTo(-neckW, -tH - 8.5 * p.bodyScaleY);
  ctx.lineTo(neckW, -tH - 8.5 * p.bodyScaleY);
  ctx.lineTo(neckW * 1.12, -tH + 1.5);
  ctx.lineTo(-neckW * 1.12, -tH + 1.5);
  ctx.closePath();
  ctx.fillStyle = skinFill;
  ctx.fill();
  // Cast chin shadow under head
  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.moveTo(-neckW, -tH - 8.5 * p.bodyScaleY);
  ctx.lineTo(neckW, -tH - 8.5 * p.bodyScaleY);
  ctx.lineTo(neckW * 0.5, -tH - 2.2 * p.bodyScaleY);
  ctx.lineTo(-neckW, -tH - 1.4 * p.bodyScaleY);
  ctx.closePath();
  ctx.fill();
  strokeIfAllowed(ctx, p, skinOutline, 0.72);

  // HD clavicle & neck tendon lines
  if (p.hdDetails && !p.lineless) {
    ctx.strokeStyle = hexWithAlpha(skinOutline, 0.55);
    ctx.lineWidth = Math.max(0.75, p.innerLineWidth * 0.85);
    ctx.beginPath();
    ctx.moveTo(-4.8, -tH + 1.8);
    ctx.quadraticCurveTo(-2.0, -tH + 3.2, -0.8, -tH + 2.8);
    ctx.moveTo(4.8, -tH + 1.8);
    ctx.quadraticCurveTo(2.0, -tH + 3.2, 0.8, -tH + 2.8);
    ctx.stroke();
  }

  // Akira's signature choker band
  if (!spec.isMale) {
    ctx.fillStyle = resolveColor('#191426', p.mangaMode, '#161218');
    ctx.fillRect(-neckW - 0.6, -tH - 3.6, (neckW + 0.6) * 2, 2.6);
    ctx.fillStyle = spec.jerseyAccent;
    ctx.beginPath();
    ctx.arc(0.8, -tH - 2.3, 1.25, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return { shoulderX, shoulderY, neckX, neckY };
}

function drawStylizedHeadAndHair(
  ctx: CanvasRenderingContext2D,
  neckX: number,
  neckY: number,
  headRot: number,
  hairSway: number,
  expr: ExpressionName,
  isBlinking: boolean,
  spec: SubjectSpec,
  p: StyleParams
): void {
  const hs = p.headScale;
  const skinFill = resolveColor(spec.skin, p.mangaMode, '#FFFDF9');
  const skinShade = resolveColor(spec.skinShade, p.mangaMode, '#E6E2DC');
  const skinOutline = p.useColoredOutline ? spec.skinLine : p.inkColor;
  const hairBase = resolveColor(spec.hairBase, p.mangaMode, spec.isMale ? '#F4EDE0' : '#241E2B');
  const hairShade = resolveColor(spec.hairShade, p.mangaMode, spec.isMale ? '#161218' : '#110D16');
  const hairLight = resolveColor(spec.hairLight, p.mangaMode, '#FFFFFF');
  const hairOutline = p.useColoredOutline ? spec.hairLine : p.inkColor;

  ctx.save();
  ctx.translate(neckX, neckY - 10.5 * hs);
  ctx.rotate(headRot);

  // 1. BACK HAIR LAYER (Akira long layered wolf-cut vs Nishikawa spiky nape)
  if (!spec.isMale) {
    const swayPx = hairSway * 12;
    const traceBackHair = () => {
      ctx.beginPath();
      ctx.moveTo(-12.5 * hs, -8 * hs);
      ctx.quadraticCurveTo(-18 * hs + swayPx * 0.4, 8 * hs, -15 * hs + swayPx, 28 * hs);
      ctx.lineTo(-9 * hs + swayPx * 0.9, 23 * hs);
      ctx.lineTo(-5 * hs + swayPx * 1.1, 32 * hs);
      ctx.lineTo(1 * hs + swayPx * 0.8, 24 * hs);
      ctx.lineTo(7 * hs + swayPx * 0.7, 29 * hs);
      ctx.quadraticCurveTo(13 * hs + swayPx * 0.3, 12 * hs, 11 * hs, -8 * hs);
      ctx.closePath();
    };
    traceBackHair();
    ctx.fillStyle = hairShade;
    ctx.fill();
    strokeIfAllowed(ctx, p, hairOutline, 0.9);
  } else {
    // Nishikawa short spiky nape tufts
    ctx.beginPath();
    ctx.moveTo(-11 * hs, -4 * hs);
    ctx.lineTo(-16.5 * hs + hairSway * 4, 2 * hs);
    ctx.lineTo(-11.5 * hs, 4.5 * hs);
    ctx.lineTo(-14.5 * hs + hairSway * 5, 9 * hs);
    ctx.lineTo(-7.5 * hs, 8 * hs);
    ctx.closePath();
    ctx.fillStyle = hairShade;
    ctx.fill();
    strokeIfAllowed(ctx, p, hairOutline, 0.85);
  }

  // 2. FACE / JAW SILHOUETTE
  const traceFace = () => {
    ctx.beginPath();
    const w = (spec.isMale ? 10.4 : 9.8) * hs;
    const h = (spec.isMale ? 11.4 : 10.8) * hs;
    ctx.moveTo(-w, -h * 0.62);
    ctx.quadraticCurveTo(-w * 0.92, -h * 1.08, 0, -h * 1.04);
    ctx.quadraticCurveTo(w * 0.95, -h * 1.0, w * 0.96, -h * 0.3);
    if (p.sharpAngles || spec.isMale) {
      // Crisp athletic jawline
      ctx.lineTo(w * 0.88, h * 0.36);
      ctx.lineTo(w * 0.2, h * 0.96);
      ctx.lineTo(-w * 0.45, h * 0.62);
      ctx.lineTo(-w * 0.95, h * 0.05);
    } else {
      ctx.quadraticCurveTo(w * 0.96, h * 0.42, w * 0.18, h * 0.92);
      ctx.quadraticCurveTo(-w * 0.72, h * 0.72, -w * 0.98, 0);
    }
    ctx.closePath();
  };

  traceFace();
  if (p.softShading) {
    const fg = ctx.createLinearGradient(-10 * hs, -8 * hs, 10 * hs, 10 * hs);
    fg.addColorStop(0, skinShade);
    fg.addColorStop(0.42, skinFill);
    fg.addColorStop(1, skinFill);
    ctx.fillStyle = fg;
  } else {
    ctx.fillStyle = skinFill;
  }
  ctx.fill();

  // Cheek shadow + soft blush inside face clip
  ctx.save();
  traceFace();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(-12 * hs, -12 * hs);
  ctx.lineTo(-3.2 * hs, -12 * hs);
  ctx.lineTo(-4.8 * hs, 12 * hs);
  ctx.lineTo(-12 * hs, 12 * hs);
  ctx.closePath();
  if (p.mangaMode) {
    fillHatchInCurrentPath(ctx, -12 * hs, -10 * hs, -2 * hs, 12 * hs, 3.0, '#161218');
  } else {
    ctx.fillStyle = hexWithAlpha(skinShade, 0.72);
    ctx.fill();
  }

  // Subtle athletic blush on Akira / Modern Fine
  if (!p.mangaMode && (!spec.isMale || p.softShading)) {
    ctx.fillStyle = 'rgba(255, 118, 146, 0.24)';
    ctx.beginPath();
    ctx.ellipse(5.5 * hs, 3.2 * hs, 2.8 * hs, 1.4 * hs, 0, 0, Math.PI * 2);
    ctx.ellipse(-2.0 * hs, 3.4 * hs, 2.2 * hs, 1.2 * hs, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  traceFace();
  strokeIfAllowed(ctx, p, skinOutline, 0.85);

  // Ear on trailing side
  ctx.beginPath();
  ctx.ellipse(-9.6 * hs, 1.2 * hs, 2.1 * hs, 3.1 * hs, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = skinFill;
  ctx.fill();
  strokeIfAllowed(ctx, p, skinOutline, 0.65);

  // 3. ANIME EYES (3-layer detailed iris vs crisp simplified depending on style)
  const eyePairs: ReadonlyArray<{ ex: number; rx: number; ry: number }> = [
    { ex: 0.4 * hs, rx: (spec.isMale ? 2.5 : 2.95) * hs, ry: (spec.isMale ? 2.15 : 3.25) * hs },
    { ex: 6.7 * hs, rx: (spec.isMale ? 2.1 : 2.5) * hs, ry: (spec.isMale ? 2.1 : 3.15) * hs },
  ];
  const eyeY = 0.2 * hs;

  for (const eye of eyePairs) {
    if (isBlinking) {
      ctx.strokeStyle = p.lineless ? spec.hairShade : p.inkColor;
      ctx.lineWidth = Math.max(1.5, p.outlineWidth * 0.9);
      ctx.beginPath();
      ctx.moveTo(eye.ex - eye.rx, eyeY);
      ctx.quadraticCurveTo(eye.ex, eyeY + 1.4 * hs, eye.ex + eye.rx, eyeY);
      ctx.stroke();
      continue;
    }

    // Sclera
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(eye.ex, eyeY, eye.rx, eye.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris with vertical depth gradient
    const irisR = eye.rx * 0.74;
    const irisY = eyeY + 0.25 * hs;
    const irisGrad = ctx.createLinearGradient(eye.ex, irisY - irisR, eye.ex, irisY + irisR);
    irisGrad.addColorStop(0, p.mangaMode ? '#161218' : spec.eyeDark);
    irisGrad.addColorStop(0.55, p.mangaMode ? spec.eyeBase : spec.eyeBase);
    irisGrad.addColorStop(1, p.mangaMode ? '#FFFFFF' : spec.eyeLight);
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(eye.ex + 0.35 * hs, irisY, irisR, eye.ry * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pupil core
    ctx.fillStyle = p.mangaMode ? '#161218' : spec.eyeDark;
    ctx.beginPath();
    ctx.ellipse(eye.ex + 0.45 * hs, irisY, irisR * 0.46, eye.ry * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Twin anime specular catchlights (3-layer crisp pop!)
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(eye.ex - 0.35 * hs, irisY - eye.ry * 0.32, Math.max(0.85, 1.15 * hs), 0, Math.PI * 2);
    ctx.fill();
    if (p.hdDetails || p.softShading || p.headScale > 1.15) {
      ctx.beginPath();
      ctx.arc(eye.ex + 0.9 * hs, irisY + eye.ry * 0.28, Math.max(0.5, 0.65 * hs), 0, Math.PI * 2);
      ctx.fill();
    }

    // Upper lash line (bold cat-wing for Akira, focused athletic bar for Nishikawa)
    ctx.strokeStyle = p.lineless ? spec.hairShade : p.inkColor;
    ctx.lineWidth = (spec.isMale ? 1.85 : 2.25) * Math.max(0.75, hs * 0.85);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(eye.ex - eye.rx * 1.12, eyeY - eye.ry * 0.35);
    ctx.quadraticCurveTo(eye.ex, eyeY - eye.ry * 1.18, eye.ex + eye.rx * 1.18, eyeY - eye.ry * (spec.isMale ? 0.45 : 0.68));
    ctx.stroke();

    // Expressive eyebrow above eye
    const browTilt = expr === 'determined' || expr === 'effort' ? 0.26 : expr === 'shocked' ? -0.25 : 0.08;
    const browY = eyeY - eye.ry * 1.48 - (expr === 'shocked' ? 1.5 * hs : 0);
    ctx.strokeStyle = p.mangaMode ? '#161218' : spec.hairShade;
    ctx.lineWidth = (spec.isMale ? 1.9 : 1.3) * hs;
    ctx.beginPath();
    ctx.moveTo(eye.ex - eye.rx, browY - browTilt * 3 * hs);
    ctx.lineTo(eye.ex + eye.rx, browY + browTilt * 3 * hs);
    ctx.stroke();
  }

  // Nose & expressive mouth
  ctx.fillStyle = skinOutline;
  ctx.beginPath();
  ctx.arc(4.8 * hs, 3.2 * hs, 0.72 * hs, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = p.lineless ? spec.skinLine : skinOutline;
  ctx.lineWidth = 1.2 * hs;
  ctx.beginPath();
  if (expr === 'effort' || expr === 'shocked') {
    ctx.fillStyle = p.mangaMode ? '#161218' : '#A64652';
    ctx.ellipse(3.8 * hs, 6.2 * hs, 2.2 * hs, (expr === 'shocked' ? 2.4 : 1.5) * hs, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'happy') {
    ctx.moveTo(1.5 * hs, 5.4 * hs);
    ctx.quadraticCurveTo(3.8 * hs, 7.8 * hs, 6.2 * hs, 5.2 * hs);
    ctx.stroke();
  } else {
    ctx.moveTo(2.0 * hs, 6.0 * hs);
    ctx.quadraticCurveTo(4.0 * hs, 6.5 * hs, 5.6 * hs, 5.7 * hs);
    ctx.stroke();
  }

  // 4. FRONT HAIR CROWN & BANGS (character-specific silhouettes!)
  const traceFrontHair = () => {
    ctx.beginPath();
    if (spec.isMale) {
      // Nishikawa iconic spiky golden hair sweeps
      ctx.moveTo(-12.5 * hs, -2 * hs);
      ctx.lineTo(-14.2 * hs, -10.5 * hs);
      ctx.lineTo(-9.5 * hs, -16.8 * hs);
      ctx.lineTo(-3.2 * hs, -14.2 * hs);
      ctx.lineTo(2.2 * hs, -18.5 * hs);
      ctx.lineTo(7.8 * hs, -13.5 * hs);
      ctx.lineTo(13.8 * hs + hairSway * 4, -10.8 * hs);
      ctx.lineTo(10.6 * hs, -4.8 * hs);
      ctx.lineTo(13.2 * hs + hairSway * 3, -1.6 * hs);
      // Spiky forehead bangs
      ctx.lineTo(8.2 * hs, -2.5 * hs);
      ctx.lineTo(5.8 * hs, 0.8 * hs);
      ctx.lineTo(3.2 * hs, -4.6 * hs);
      ctx.lineTo(-0.2 * hs, 0.4 * hs);
      ctx.lineTo(-3.4 * hs, -5.2 * hs);
      ctx.lineTo(-6.8 * hs, 1.4 * hs);
      ctx.lineTo(-9.2 * hs, -3.5 * hs);
      ctx.closePath();
    } else {
      // Akira sleek dark-violet layered wolf-cut crown & feathered bangs
      ctx.moveTo(-12.5 * hs, 1.5 * hs);
      ctx.quadraticCurveTo(-15.5 * hs, -11.5 * hs, -2.5 * hs, -15.8 * hs);
      ctx.quadraticCurveTo(10.5 * hs, -15.5 * hs, 12.6 * hs, -4.2 * hs);
      // Forward framing lock + feathered bangs
      ctx.lineTo(11.4 * hs + hairSway * 3, 5.5 * hs);
      ctx.lineTo(8.5 * hs, -2.2 * hs);
      ctx.lineTo(6.2 * hs, 0.6 * hs);
      ctx.lineTo(4.0 * hs, -4.4 * hs);
      ctx.lineTo(0.8 * hs, 0.4 * hs);
      ctx.lineTo(-2.4 * hs, -4.8 * hs);
      ctx.lineTo(-5.8 * hs, 1.5 * hs);
      ctx.lineTo(-8.8 * hs + hairSway * 3, 12.2 * hs);
      ctx.lineTo(-12.2 * hs + hairSway * 2, 7.5 * hs);
      ctx.closePath();
    }
  };

  traceFrontHair();
  if (p.softShading) {
    const hg = ctx.createLinearGradient(-10 * hs, -16 * hs, 10 * hs, 6 * hs);
    hg.addColorStop(0, hairShade);
    hg.addColorStop(0.45, hairBase);
    hg.addColorStop(1, hairBase);
    ctx.fillStyle = hg;
  } else {
    ctx.fillStyle = hairBase;
  }
  ctx.fill();

  // Hair cel shadows, Manga hatching & dual specular highlight ribbons inside clip
  ctx.save();
  traceFrontHair();
  ctx.clip();

  // Lower shadow depth
  ctx.fillStyle = hexWithAlpha(hairShade, 0.55);
  ctx.beginPath();
  ctx.moveTo(-16 * hs, -4 * hs);
  ctx.quadraticCurveTo(-6 * hs, -9 * hs, -2 * hs, 14 * hs);
  ctx.lineTo(-16 * hs, 14 * hs);
  ctx.closePath();
  if (p.mangaMode) {
    fillHatchInCurrentPath(ctx, -16 * hs, -14 * hs, 2 * hs, 12 * hs, 2.8, '#161218');
  } else {
    ctx.fill();
  }

  // Angel-ring hair highlight band (double segmented in HD / Modern Fine!)
  ctx.fillStyle = p.mangaMode ? '#FFFFFF' : hexWithAlpha(hairLight, p.softShading ? 0.78 : 0.88);
  ctx.beginPath();
  ctx.moveTo(-6.5 * hs, -10.8 * hs);
  ctx.quadraticCurveTo(1.5 * hs, -12.6 * hs, 8.8 * hs, -8.5 * hs);
  ctx.lineTo(7.4 * hs, -6.2 * hs);
  ctx.quadraticCurveTo(1.2 * hs, -9.8 * hs, -5.8 * hs, -8.2 * hs);
  ctx.closePath();
  ctx.fill();

  if (p.hdDetails || p.softShading) {
    // Secondary crisp upper crown rim sheen
    ctx.strokeStyle = 'rgba(255, 252, 236, 0.72)';
    ctx.lineWidth = 1.4 * hs;
    ctx.beginPath();
    ctx.moveTo(-4.5 * hs, -13.6 * hs);
    ctx.quadraticCurveTo(2.0 * hs, -15.0 * hs, 7.6 * hs, -11.4 * hs);
    ctx.stroke();
  }
  ctx.restore();

  traceFrontHair();
  strokeIfAllowed(ctx, p, hairOutline, 0.92);

  ctx.restore();
}

export interface ArtLabRenderOptions {
  x: number;
  y: number;
  facing: 1 | -1;
  vectorFrame?: VectorResolvedFrame;
  showJointGuides?: boolean;
}

/**
 * Renders Nishikawa (male #13), Akira (female #1), or the normalized Vector Sample rig (#01)
 * in any of the 7 Art Lab styles, articulated from live animation state.
 */
export function drawArtLabCharacter(
  ctx: CanvasRenderingContext2D,
  styleId: ArtLabStyleId,
  subjectId: ArtLabSubjectId,
  rig: CharacterRig,
  pose: BonePose,
  charData: CharacterData,
  opts: ArtLabRenderOptions
): void {
  if (subjectId === 'vector_sample') {
    const resolvedFrame =
      opts.vectorFrame ??
      evaluateVectorAnimation(mapPoseToVectorAnim(rig.currentPose), 0.25, rig.currentPose);
    drawVectorSampleCharacter(ctx, resolvedFrame, {
      x: opts.x,
      y: opts.y,
      facing: opts.facing,
      heightScale: charData.heightScale,
      lineless: styleId === 'flat_vector',
      mangaMode: styleId === 'manga_hatch',
      strokeWidthMult:
        styleId === 'modern_fine'
            ? 0.72
            : styleId === 'sports_sharp' || styleId === 'hd_current'
              ? 1.15
              : 1.0,
      inkOverride:
        styleId === 'hd_current'
          ? '#3A2A2A'
          : styleId === 'sports_sharp'
            ? '#241C20'
            : styleId === 'manga_hatch'
              ? '#16161A'
              : null,
      showJointGuides: opts.showJointGuides,
      expression: rig.expression,
      isBlinking: rig.isBlinking,
    });
    return;
  }

  if (styleId === 'baseline') {
    drawCharacter(ctx, rig, pose, charData, {
      x: opts.x,
      y: opts.y,
      facing: opts.facing,
      vfxQuality: 'high',
    });
    return;
  }

  const spec = SUBJECT_SPECS[subjectId];
  const p = getStyleParams(styleId, spec.isMale);
  const scale = charData.heightScale;
  const hipX = pose.torsoX;
  const hipY = -57 * p.bodyScaleY + pose.torsoY;
  const hairSway = rig.hairSpring?.angle ?? 0;

  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.scale(opts.facing * scale * pose.scaleX * rig.squashX, scale * pose.scaleY * rig.squashY);

  // Compute shoulder joint coordinates matching drawTorsoAndJersey
  const torsoLen = 36 * p.bodyScaleY;
  const sinT = Math.sin(pose.torsoRot);
  const cosT = Math.cos(pose.torsoRot);
  const backShX = hipX + sinT * torsoLen - cosT * (p.shoulderWidth * 0.72);
  const backShY = hipY - cosT * torsoLen - sinT * (p.shoulderWidth * 0.72);
  const frontShX = hipX + sinT * torsoLen + cosT * (p.shoulderWidth * 0.72);
  const frontShY = hipY - cosT * torsoLen + sinT * (p.shoulderWidth * 0.72);

  // 1. Back arm & back leg
  drawArmChain(ctx, backShX, backShY, pose.leftShoulderRot, pose.leftElbowRot, spec, p, true);
  drawLegChain(ctx, hipX - 3.6, hipY + 4, pose.leftHipRot, pose.leftKneeRot, spec, p, true);

  // 2. Front leg
  drawLegChain(ctx, hipX + 3.6, hipY + 4, pose.rightHipRot, pose.rightKneeRot, spec, p, false);

  // 3. Torso + jersey + neck
  const { neckX, neckY } = drawTorsoAndJersey(ctx, hipX, hipY, pose.torsoRot, spec, p);

  // 4. Head + stylized hair + facial expression
  drawStylizedHeadAndHair(
    ctx,
    neckX,
    neckY,
    pose.headRot,
    hairSway,
    rig.expression,
    rig.isBlinking,
    spec,
    p
  );

  // 5. Front arm (on top of torso for spike/block clarity)
  drawArmChain(ctx, frontShX, frontShY, pose.rightShoulderRot, pose.rightElbowRot, spec, p, false);

  ctx.restore();
}

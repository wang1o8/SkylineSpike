// Modular VFX Style Lab Engine (`src/game/vfx/vfxStyleLab.ts`).
// Extensible plugin registry for prototyping new VFX art directions directly on Canvas 2D
// without touching live match VFX:
//   - `baseline`      : Current Skyline Spike VFX engine (reference comparison)
//   - `manga_ink`     : Manga Ink (bold dark-brown/black linework, halftone dots, radial focus needles, manga SFX)
//   - `anime_sakuga`  : Anime Sakuga FX (hard 2-tone cel-shaded smoke/flames, Nakamura cubes & shards, flat smear ribbons)
//   - `paper_sticker` : Paper Cut / Sticker (layered die-cut polygons, thick white sticker rims, hard offset drop shadows)
//   - `sumi_e_ink`    : Japanese Calligraphy / Sumi-e (tapered brush strokes, dry-brush streaks, ink splatters, vermilion seal)
//   - `comic_pop`     : Pop-Art / American Comic (CMYK high-contrast starbursts, chunky Ben-Day dots, skewed comic onomatopoeia)
// Strictly ZERO ctx.shadowBlur, ZERO external images, deterministic 60Hz fixed-timestep stepping.

import { CONFIG } from '../config.ts';
import { resolveSkillVfxSignature } from '../skillVfx.ts';
import type { CharacterData, ExpressionName, PoseName } from '../types.ts';
import { hexWithAlpha } from '../vfxShapes.ts';
import {
  PREVIEW_WORLD_FLOOR_Y,
  PREVIEW_WORLD_ORIGIN_X,
  VfxPreviewDirector,
  type PreviewFramePose,
  type UpgradePreviewMode,
} from './vfxPreviewDirector.ts';

import {
  drawCelHybridBack,
  drawCelHybridFront,
  drawCyberVectorBack,
  drawCyberVectorFront,
  drawExtraScenarioBack,
  drawExtraScenarioFront,
  drawGouachePaintBack,
  drawGouachePaintFront,
  drawSportsKineticBack,
  drawSportsKineticFront,
} from './vfxStyleLabExtras.ts';
import {
  drawArena25dStyleBack,
  drawArena25dStyleFront,
  drawMissingScenariosBack,
  drawMissingScenariosFront,
  drawStyleLabScreenOverlay,
} from './vfxStyleLabArena25d.ts';

export type VfxStyleId =
  | 'baseline'
  | 'arena_25d_cinematic'
  | 'sports_kinetic'
  | 'cel_hybrid'
  | 'manga_ink'
  | 'anime_sakuga'
  | 'cyber_vector'
  | 'gouache_paint'
  | 'paper_sticker'
  | 'sumi_e_ink'
  | 'comic_pop';

export type StyleLabScenarioId =
  | 'aura'
  | 'spike_impact'
  | 'smear_slash'
  | 'ball_trail'
  | 'shield_break'
  | 'charge_windup'
  | 'block_wall'
  | 'floor_slam'
  | 'lightning_strike'
  | 'air_step'
  | 'impact_frame'
  | 'dive_save';

export type StylePaletteMode = 'character' | 'style_native';

export interface StyleLabTuning {
  scale: number;       // 0.65..1.5
  density: number;     // 0.5..1.5
  lineWeight: number;  // 0.6..1.8
  paletteMode: StylePaletteMode;
}

export interface StylePaletteResolved {
  ink: string;
  primary: string;
  secondary: string;
  highlight: string;
  paper: string;
}

export interface StyleLabDescriptor {
  id: VfxStyleId;
  name: string;
  shortLabel: string;
  tagline: string;
  technique: string;
  courtHarmonyNote: string;
  nativePalette: StylePaletteResolved;
  isBaseline?: boolean;
}

export const STYLE_LAB_SCENARIOS: ReadonlyArray<{
  id: StyleLabScenarioId;
  label: string;
  cycleSec: number;
}> = [
  { id: 'spike_impact', label: 'Spike Impact', cycleSec: 1.45 },
  { id: 'lightning_strike', label: 'Sét Cắm Sàn', cycleSec: 1.55 },
  { id: 'floor_slam', label: 'Floor Slam', cycleSec: 1.5 },
  { id: 'impact_frame', label: 'Impact & Khúc Xạ', cycleSec: 1.6 },
  { id: 'aura', label: 'Aura', cycleSec: 2.2 },
  { id: 'smear_slash', label: 'Smear Slash', cycleSec: 1.15 },
  { id: 'ball_trail', label: 'Ball Trail', cycleSec: 1.55 },
  { id: 'air_step', label: 'Đạp Khí 2 Nhịp', cycleSec: 1.45 },
  { id: 'block_wall', label: 'Block Wall', cycleSec: 1.45 },
  { id: 'shield_break', label: 'Shield Break', cycleSec: 1.55 },
  { id: 'charge_windup', label: 'Charge / Windup', cycleSec: 1.5 },
  { id: 'dive_save', label: 'Bay Cứu / Bụi Sân', cycleSec: 1.5 },
];

export const VFX_STYLE_REGISTRY: ReadonlyArray<StyleLabDescriptor> = [
  {
    id: 'baseline',
    name: 'Baseline (VFX Hiện Tại)',
    shortLabel: 'Baseline',
    tagline: 'Hệ VFX 2-Pass Additive hiện đang chạy trong trận để đối chiếu trực tiếp.',
    technique: 'Offscreen sprite atlas + 2-Pass lighter glow + 3-Layer flow aura.',
    courtHarmonyNote: 'Dùng làm mốc so sánh về độ sáng, diện tích che nhân vật và độ nổi trên sân gym.',
    nativePalette: {
      ink: '#3A2A2A',
      primary: '#FF4D2D',
      secondary: '#FFD400',
      highlight: '#FFFFFF',
      paper: '#FFFDF8',
    },
    isBaseline: true,
  },
  {
    id: 'arena_25d_cinematic',
    name: 'Arena 2.5D Điện Ảnh (Manhwa FX)',
    shortLabel: 'Arena 2.5D',
    tagline: 'Phong cách Webtoon/Manhwa hành động (giống The Spike): sét lõi trắng, bóng vọng tối, tán sắc RGB, sóng sàn 2.5D & Impact Frame.',
    technique: 'Đa lớp năng lượng không shadowBlur · Bóng vọng tối offset · Tán sắc Xanh–Đỏ (RGB) · Khúc xạ khí · Impact Frame B&W.',
    courtHarmonyNote: 'Độ kịch tính và lực đập cao nhất; rất nổi bật trên sân 2.5D nhà thi đấu hoặc sân tối tương phản cao.',
    nativePalette: {
      ink: '#12141E',
      primary: '#FF8C00',
      secondary: '#FFD629',
      highlight: '#FFFFFF',
      paper: '#FFFDF0',
    },
  },
  {
    id: 'sports_kinetic',
    name: 'Sports Anime Động Học',
    shortLabel: 'Sports Kinetic',
    tagline: 'Khí nén trắng-vàng sắc cạnh, tia gió mảnh & chớp viền gọn kiểu anime bóng chuyền chuyên nghiệp.',
    technique: 'Vòng áp suất nghiêng theo hướng bóng · Tia gió nhọn có viền · Không che mặt nhân vật.',
    courtHarmonyNote: 'Hợp nhất với sân gỗ ấm & tốc độ trận đấu cao: sạch, sáng, đọc quỹ đạo bóng cực rõ.',
    nativePalette: {
      ink: '#3A2A2A',
      primary: '#F97316',
      secondary: '#FACC15',
      highlight: '#FFFDF7',
      paper: '#FFF7E8',
    },
  },
  {
    id: 'cel_hybrid',
    name: 'Cel-Shaded Hybrid',
    shortLabel: 'Cel Hybrid',
    tagline: 'Lõi cel-shaded 2 tầng có viền #3A2A2A sắc nét kết hợp quầng rim sáng mỏng kiểm soát chặt.',
    technique: 'Khối cel 2 tông + viền nâu tối + quầng sáng rìa bán kính khóa gọn (alpha <= 0.32).',
    courtHarmonyNote: 'Cân bằng giữa độ gọn của vector phẳng và lực bùng nổ của kỹ năng hạng S/S+.',
    nativePalette: {
      ink: '#3A2A2A',
      primary: '#FF4D2D',
      secondary: '#FFD447',
      highlight: '#FFFDF5',
      paper: '#FFF8EC',
    },
  },
  {
    id: 'cyber_vector',
    name: 'Vector Hình Học / Cyber',
    shortLabel: 'Cyber Vector',
    tagline: 'Lưới lục giác khóa mục tiêu, mũi tên chevron cắt lớp & dải băng vector đứt đoạn hiện đại.',
    technique: 'Đa giác đều · Chevron định hướng · Góc ngắm reticle sắc nét · 100% vector phẳng.',
    courtHarmonyNote: 'Phù hợp chất arcade tốc độ cao và nhân vật công nghệ/đa vũ trụ mà không bị lóa mềm.',
    nativePalette: {
      ink: '#1C2233',
      primary: '#0EA5E9',
      secondary: '#F59E0B',
      highlight: '#E0F7FF',
      paper: '#F8FAFC',
    },
  },
  {
    id: 'gouache_paint',
    name: 'Gouache / Màu Sơn Thể Thao',
    shortLabel: 'Gouache Paint',
    tagline: 'Nét cọ sơn đục màu ấm kiểu áp phích thể thao Nhật, vệt cọ vát cạnh giàu năng lượng.',
    technique: 'Nét cọ dẹt vát đầu (chisel brush) chồng lớp màu đục ấm, không viền đen nặng.',
    courtHarmonyNote: 'Tạo cảm giác thủ công ấm áp hòa cùng sàn gỗ gym, không bị cứng hay chói neon.',
    nativePalette: {
      ink: '#3A2A2A',
      primary: '#E84A2F',
      secondary: '#F2B705',
      highlight: '#FFF5E1',
      paper: '#F9EEDB',
    },
  },
  {
    id: 'manga_ink',
    name: 'Manga Ink',
    shortLabel: 'Manga Ink',
    tagline: 'Nét mực đen-nâu sắc lẹm, lưới chấm halftone, tia focus line & SFX truyện tranh Nhật.',
    technique: '100% source-over vector · Chấm halftone · Tia tốc độ nhọn · Không phát sáng mềm.',
    courtHarmonyNote: 'Rất đồng bộ với viền nhân vật #3A2A2A; độ tương phản cực cao trên nền sàn gỗ sáng.',
    nativePalette: {
      ink: '#1A1418',
      primary: '#2A1E24',
      secondary: '#E63946',
      highlight: '#FFFDF7',
      paper: '#FFF8EB',
    },
  },
  {
    id: 'anime_sakuga',
    name: 'Anime Sakuga FX',
    shortLabel: 'Sakuga FX',
    tagline: 'Khối khói cel-shaded 2 tầng sắc cạnh, khối vỡ Nakamura & vệt smear phẳng tương phản mạnh.',
    technique: 'Đa giác cel 2 tông phẳng · Khối lập phương xoay · Dải smear 3 lớp cắt nét.',
    courtHarmonyNote: 'Hòa hợp trực tiếp với phong cách cel-shading 2 tầng của nhân vật, gọn và đầy lực.',
    nativePalette: {
      ink: '#2C1E22',
      primary: '#FF5A2C',
      secondary: '#FFD13B',
      highlight: '#FFFDF2',
      paper: '#F4EDE1',
    },
  },
  {
    id: 'paper_sticker',
    name: 'Paper Cut / Sticker',
    shortLabel: 'Sticker',
    tagline: 'Hình cắt giấy xếp lớp có viền trắng sticker dày, bóng đổ cứng offset & mảnh cắt góc cạnh.',
    technique: 'Die-cut white stroke + bóng cứng #14101A + giấy màu phẳng nhiều tầng.',
    courtHarmonyNote: 'Tạo chiều sâu thủ công rất nổi bật trên sân gym ấm mà không làm lóa mắt hay chìm màu.',
    nativePalette: {
      ink: '#1E1824',
      primary: '#FF4D6D',
      secondary: '#FFBE0B',
      highlight: '#FFFFFF',
      paper: '#FFFDF8',
    },
  },
  {
    id: 'sumi_e_ink',
    name: 'Cọ Mực Nhật (Sumi-e)',
    shortLabel: 'Sumi-e',
    tagline: 'Nét cọ thư pháp thuôn đầu đuôi, vệt mực xước khô (dry brush), giọt mực & dấu triện đỏ son.',
    technique: 'Đường cong cọ biến thiên bề rộng + sợi xước song song + giọt mực hữu cơ + ấn đỏ.',
    courtHarmonyNote: 'Đậm chất nghệ thuật Nhật, giữ nhân vật sạch sẽ ở trung tâm và bùng lực theo đường vung.',
    nativePalette: {
      ink: '#171419',
      primary: '#242028',
      secondary: '#D62828',
      highlight: '#F6F0E6',
      paper: '#FBF6EC',
    },
  },
  {
    id: 'comic_pop',
    name: 'Pop-Art / Truyện Tranh Mỹ',
    shortLabel: 'Pop-Art',
    tagline: 'Khối nổ starburst viền đen dày, chấm Ben-Day cỡ lớn, bảng màu CMYK & chữ hành động comic.',
    technique: 'Starburst đa đỉnh viền đen + Ben-Day polka pattern + chữ nghiêng có bóng khối cứng.',
    courtHarmonyNote: 'Nhấn mạnh tính arcade vui nhộn, đọc rõ tức thì từng cú đánh và pha vỡ khiên.',
    nativePalette: {
      ink: '#121016',
      primary: '#FF2A54',
      secondary: '#FFE600',
      highlight: '#00D4FF',
      paper: '#FFFFFF',
    },
  },
];

export function getStyleDescriptor(id: VfxStyleId): StyleLabDescriptor {
  return VFX_STYLE_REGISTRY.find((s) => s.id === id) ?? VFX_STYLE_REGISTRY[1];
}

export interface StyleRenderContext {
  ctx: CanvasRenderingContext2D;
  style: VfxStyleId;
  scenario: StyleLabScenarioId;
  palette: StylePaletteResolved;
  tuning: StyleLabTuning;
  localT: number;
  cycleSec: number;
  elapsed: number;
  frame: PreviewFramePose;
  charHeightScale: number;
  trailHistory: ReadonlyArray<{ x: number; y: number; vx: number; vy: number }>;
  seed: number;
}

const TAU = Math.PI * 2;

function pseudoRand(seed: number, idx: number): number {
  let h = (seed ^ Math.imul(idx + 1, 374761393)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function resolveStylePalette(
  desc: StyleLabDescriptor,
  ch: CharacterData,
  mode: StylePaletteMode
): StylePaletteResolved {
  if (mode === 'style_native') return desc.nativePalette;
  const sig = resolveSkillVfxSignature(ch.id, ch.skill.id);
  if (desc.id === 'manga_ink') {
    return {
      ink: CONFIG.art.outlineColor,
      primary: '#1E171D',
      secondary: sig.primaryColor,
      highlight: '#FFFDF8',
      paper: '#FFF7EA',
    };
  }
  if (desc.id === 'sumi_e_ink') {
    return {
      ink: '#171419',
      primary: '#231E26',
      secondary: sig.primaryColor,
      highlight: '#F8F3E9',
      paper: '#FBF6EC',
    };
  }
  return {
    ink: desc.nativePalette.ink,
    primary: sig.primaryColor,
    secondary: sig.secondaryColor,
    highlight: sig.coreColor,
    paper: desc.nativePalette.paper,
  };
}

/**
 * Draws a crisp multi-point starburst polygon centered at (cx, cy).
 */
function traceStarburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
  rot: number,
  seed: number,
  jitter: number = 0.22
): void {
  ctx.beginPath();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const a = rot + (i / total) * TAU;
    const isOuter = i % 2 === 0;
    const j = 1 + (pseudoRand(seed, i) - 0.5) * jitter;
    const r = (isOuter ? outerR : innerR) * j;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Draws a tapered crescent/brush ribbon along an arc (used by Manga, Sakuga, Sumi-e, Sticker).
 */
function traceTaperedArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startA: number,
  endA: number,
  maxWidth: number,
  steps: number = 14
): void {
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = startA + (endA - startA) * u;
    const w = Math.sin(u * Math.PI) * maxWidth * 0.5;
    const px = cx + Math.cos(a) * (radius + w);
    const py = cy + Math.sin(a) * (radius + w);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const a = startA + (endA - startA) * u;
    const w = Math.sin(u * Math.PI) * maxWidth * 0.5;
    const px = cx + Math.cos(a) * (radius - w);
    const py = cy + Math.sin(a) * (radius - w);
    ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Fills a shape, clips halftone / Ben-Day dots strictly inside it, then re-traces the
 * shape silhouette to apply an outer ink stroke (Canvas 2D save/restore does NOT preserve
 * the active path, so re-tracing prevents stroking the dot grid outside the clip!).
 */
function fillHalftoneShape(
  ctx: CanvasRenderingContext2D,
  traceShape: () => void,
  cx: number,
  cy: number,
  radius: number,
  spacing: number,
  dotRadius: number,
  fillColor: string,
  dotColor: string,
  strokeColor?: string,
  strokeWidth?: number
): void {
  traceShape();
  ctx.fillStyle = fillColor;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = dotColor;
  const startX = Math.floor((cx - radius) / spacing) * spacing;
  const startY = Math.floor((cy - radius) / spacing) * spacing;
  ctx.beginPath();
  for (let y = startY; y <= cy + radius; y += spacing) {
    const rowShift = ((Math.round(y / spacing) & 1) * spacing) * 0.5;
    for (let x = startX; x <= cx + radius; x += spacing) {
      const px = x + rowShift;
      ctx.moveTo(px + dotRadius, y);
      ctx.arc(px, y, dotRadius, 0, TAU);
    }
  }
  ctx.fill();
  ctx.restore();

  if (strokeColor && strokeWidth && strokeWidth > 0) {
    traceShape();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth;
    ctx.stroke();
  }
  // Clear active path so no dot subpaths can ever leak to subsequent strokes
  ctx.beginPath();
}

// ============================================================================
// STYLE 1: MANGA INK RENDERER
// ============================================================================
function drawMangaInkBack(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, frame, elapsed, charHeightScale, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const cx = frame.worldX;
  const torsoY = frame.worldY - 64 * charHeightScale;

  if (scenario === 'aura') {
    // Screentone vertical manga power field + crisp ink shock-needles rising behind character
    ctx.save();
    const rx = 46 * sc;
    const ry = 76 * sc;
    fillHalftoneShape(
      ctx,
      () => {
        ctx.beginPath();
        ctx.ellipse(cx, torsoY, rx, ry, 0, 0, TAU);
      },
      cx,
      torsoY,
      ry,
      7,
      1.5,
      hexWithAlpha(palette.paper, 0.42),
      hexWithAlpha(palette.ink, 0.34)
    );

    // Crisp outer jagged manga aura silhouette (no soft blur!)
    const spikes = Math.round(14 * tuning.density);
    ctx.beginPath();
    for (let i = 0; i < spikes; i++) {
      const u = i / spikes;
      const a = -Math.PI + u * TAU;
      const wobble = Math.sin(elapsed * 9 + i * 2.1) * 7 * sc;
      const rX = (38 + (i % 2 === 0 ? 18 : 2)) * sc + wobble * 0.6;
      const rY = (66 + (i % 2 === 0 ? 24 : 3)) * sc + wobble;
      const px = cx + Math.cos(a) * rX;
      const py = torsoY + Math.sin(a) * rY;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 2.2 * lw;
    ctx.stroke();

    // Vertical manga speed streaks rising past the figure
    const lineCount = Math.round(10 * tuning.density);
    ctx.strokeStyle = palette.ink;
    for (let i = 0; i < lineCount; i++) {
      const lx = cx + (pseudoRand(seed, i) - 0.5) * 116 * sc;
      const phase = ((elapsed * 1.9 + pseudoRand(seed, i + 40)) % 1);
      const ly = PREVIEW_WORLD_FLOOR_Y - phase * 145 * sc;
      const len = (24 + pseudoRand(seed, i + 90) * 32) * sc;
      ctx.lineWidth = (i % 3 === 0 ? 2.2 : 1.1) * lw;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, ly - len);
      ctx.stroke();
    }

    // Crisp ink floor ellipse
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 2 * lw;
    ctx.beginPath();
    ctx.ellipse(cx, PREVIEW_WORLD_FLOOR_Y, 44 * sc, 11 * sc, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

function drawMangaInkFront(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, localT, frame, charHeightScale, trailHistory, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const hitX = frame.worldX + 26;
  const hitY = frame.worldY - 94 * charHeightScale;

  ctx.save();

  if (scenario === 'spike_impact' || scenario === 'shield_break') {
    const startT = 0.26;
    const dur = 0.58;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const ease = 1 - Math.pow(1 - u, 3);
      const alpha = u < 0.72 ? 1 : Math.max(0, 1 - (u - 0.72) / 0.28);
      ctx.globalAlpha = alpha;

      // Stark white + ink starburst flash
      const outerR = (34 + ease * 58) * sc;
      const innerR = outerR * 0.34;
      traceStarburst(ctx, hitX, hitY, outerR, innerR, Math.round(11 * tuning.density), u * 0.5, seed, 0.38);
      ctx.fillStyle = scenario === 'shield_break' ? palette.secondary : palette.highlight;
      ctx.fill();
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 2.6 * lw;
      ctx.stroke();

      // Radial focus needles (classic manga impact lines)
      const needles = Math.round(18 * tuning.density);
      for (let i = 0; i < needles; i++) {
        const a = (i / needles) * TAU + pseudoRand(seed, i) * 0.16;
        const r0 = (20 + ease * 28) * sc;
        const r1 = (54 + ease * 78 + pseudoRand(seed, i + 20) * 32) * sc;
        ctx.fillStyle = i % 4 === 0 ? palette.secondary : palette.ink;
        ctx.beginPath();
        ctx.moveTo(hitX + Math.cos(a) * r0, hitY + Math.sin(a) * r0);
        ctx.lineTo(hitX + Math.cos(a + 0.03) * r1, hitY + Math.sin(a + 0.03) * r1);
        ctx.lineTo(hitX + Math.cos(a - 0.03) * r1, hitY + Math.sin(a - 0.03) * r1);
        ctx.closePath();
        ctx.fill();
      }

      // Shield break cracks
      if (scenario === 'shield_break') {
        const shards = Math.round(7 * tuning.density);
        for (let i = 0; i < shards; i++) {
          const a = Math.PI * 0.7 + (pseudoRand(seed, i + 5) - 0.5) * 1.6;
          const dist = (18 + ease * 82) * sc;
          const sx = hitX + Math.cos(a) * dist;
          const sy = hitY + Math.sin(a) * dist + u * u * 30;
          const sz = (10 + pseudoRand(seed, i + 33) * 8) * sc * (1 - u * 0.4);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(a + u * 4);
          ctx.fillStyle = i % 2 === 0 ? palette.paper : palette.secondary;
          ctx.strokeStyle = palette.ink;
          ctx.lineWidth = 2 * lw;
          ctx.beginPath();
          ctx.moveTo(-sz, -sz * 0.4);
          ctx.lineTo(sz * 0.8, -sz * 0.2);
          ctx.lineTo(sz * 0.2, sz * 0.7);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Bold graphic manga SFX katakana / sound word
      ctx.save();
      ctx.translate(hitX + 26 * sc, hitY - 40 * sc - ease * 10);
      ctx.rotate(-0.18);
      ctx.font = `900 ${Math.round(22 * sc)}px "Anton", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5 * lw;
      ctx.strokeStyle = palette.highlight;
      const sfx = scenario === 'shield_break' ? 'バキッ!!' : 'ドン!!';
      ctx.strokeText(sfx, 0, 0);
      ctx.fillStyle = palette.ink;
      ctx.fillText(sfx, 0, 0);
      ctx.restore();
    }
  } else if (scenario === 'smear_slash') {
    const startT = 0.28;
    const dur = 0.36;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const alpha = 1 - u * u;
      ctx.globalAlpha = alpha;
      const r = (48 + u * 16) * sc;
      // Primary crisp ink crescent filled with halftone + clean ink outline
      fillHalftoneShape(
        ctx,
        () => traceTaperedArc(ctx, hitX - 4, hitY + 4, r, -1.65 + u * 0.3, 0.85 + u * 0.2, 24 * sc),
        hitX,
        hitY,
        r + 24 * sc,
        5.5,
        1.4,
        palette.highlight,
        palette.ink,
        palette.ink,
        2.4 * lw
      );

      // Parallel ink motion lines inside arc
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.arc(hitX - 4, hitY + 4, r + k * 7 * sc, -1.35 + u * 0.3, 0.55 + u * 0.2);
        ctx.strokeStyle = k === 0 ? palette.secondary : palette.ink;
        ctx.lineWidth = (k === 0 ? 2.4 : 1.2) * lw;
        ctx.stroke();
      }
    }
  } else if (scenario === 'ball_trail' && trailHistory.length > 2) {
    // Manga parallel ink speed streaks + halftone wake behind ball
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      for (let i = 0; i < trailHistory.length; i++) {
        const pt = trailHistory[i];
        const off = s * 7 * sc;
        if (i === 0) ctx.moveTo(pt.x, pt.y + off);
        else ctx.lineTo(pt.x, pt.y + off);
      }
      ctx.strokeStyle = s === 0 ? palette.ink : hexWithAlpha(palette.ink, 0.55);
      ctx.lineWidth = (s === 0 ? 3.2 : 1.4) * lw;
      ctx.stroke();
    }
    // Sharp trailing manga motion ticks
    const step = Math.max(1, Math.round(3 / tuning.density));
    for (let i = 2; i < trailHistory.length; i += step) {
      const pt = trailHistory[i];
      const frac = i / trailHistory.length;
      ctx.fillStyle = i % 2 === 0 ? palette.ink : palette.secondary;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y + (pseudoRand(seed, i) - 0.5) * 16 * sc, (1.5 + frac * 2.5) * sc, 0, TAU);
      ctx.fill();
    }
  }

  ctx.restore();
}

// ============================================================================
// STYLE 2: ANIME SAKUGA FX RENDERER (Hard 2-Tone Cel + Nakamura Cubes)
// ============================================================================
function drawSakugaBack(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, frame, elapsed, charHeightScale, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const cx = frame.worldX;
  const floorY = PREVIEW_WORLD_FLOOR_Y;

  if (scenario === 'aura') {
    ctx.save();
    // 2-tone hard-edged cel flame tongues rising cleanly behind character
    const tongues = Math.round(7 * tuning.density);
    for (let i = 0; i < tongues; i++) {
      const norm = (i / Math.max(1, tongues - 1)) * 2 - 1;
      const bx = cx + norm * 38 * sc;
      const sway = Math.sin(elapsed * 7.5 + i * 1.4) * 9 * sc;
      const h = (82 + (1 - Math.abs(norm)) * 54 + Math.sin(elapsed * 6 + i) * 12) * sc;
      const w = (16 + (1 - Math.abs(norm)) * 10) * sc;

      // Outer cel tone
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.6, floorY - 4);
      ctx.quadraticCurveTo(bx - w + sway * 0.4, floorY - h * 0.45, bx + sway, floorY - h);
      ctx.quadraticCurveTo(bx + w + sway * 0.4, floorY - h * 0.45, bx + w * 0.6, floorY - 4);
      ctx.closePath();
      ctx.fillStyle = palette.primary;
      ctx.fill();
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 2.0 * lw;
      ctx.stroke();

      // Inner crisp highlight flame core (no gradient — strict 2-tone cel!)
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.28, floorY - 6);
      ctx.quadraticCurveTo(bx - w * 0.45 + sway * 0.3, floorY - h * 0.36, bx + sway * 0.72, floorY - h * 0.68);
      ctx.quadraticCurveTo(bx + w * 0.45 + sway * 0.3, floorY - h * 0.36, bx + w * 0.28, floorY - 6);
      ctx.closePath();
      ctx.fillStyle = palette.secondary;
      ctx.fill();
    }

    // Rising Yutaka-Nakamura style flat faceted cubes
    const cubes = Math.round(6 * tuning.density);
    for (let i = 0; i < cubes; i++) {
      const p = (elapsed * 0.9 + pseudoRand(seed, i)) % 1;
      const qx = cx + (pseudoRand(seed, i + 12) - 0.5) * 98 * sc;
      const qy = floorY - 12 - p * 128 * sc;
      const s = (7 + pseudoRand(seed, i + 25) * 6) * sc * (1 - p * 0.45);
      ctx.save();
      ctx.translate(qx, qy);
      ctx.rotate(elapsed * 4 + i);
      ctx.fillStyle = i % 2 === 0 ? palette.secondary : palette.highlight;
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.6 * lw;
      ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
      ctx.strokeRect(-s * 0.5, -s * 0.5, s, s);
      ctx.restore();
    }
    ctx.restore();
  }
}

function drawSakugaFront(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, localT, frame, charHeightScale, trailHistory, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const hitX = frame.worldX + 26;
  const hitY = frame.worldY - 94 * charHeightScale;

  ctx.save();

  if (scenario === 'spike_impact' || scenario === 'shield_break') {
    const startT = 0.26;
    const dur = 0.62;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const ease = 1 - Math.pow(1 - u, 3);
      ctx.globalAlpha = u < 0.78 ? 1 : Math.max(0, 1 - (u - 0.78) / 0.22);

      // Sharp 4-point sakuga cross flash (first 30% of impact)
      if (u < 0.38) {
        const fScale = (1 - u / 0.38) * sc;
        ctx.fillStyle = palette.highlight;
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 2.2 * lw;
        traceStarburst(ctx, hitX, hitY, 74 * fScale, 12 * fScale, 4, 0.2, seed, 0.05);
        ctx.fill();
        ctx.stroke();
      }

      // Hard-edged 2-tone cel smoke puffs expanding outward
      const puffs = Math.round(6 * tuning.density);
      for (let i = 0; i < puffs; i++) {
        const a = (i / puffs) * TAU + 0.4;
        const dist = (16 + ease * 58) * sc;
        const px = hitX + Math.cos(a) * dist;
        const py = hitY + Math.sin(a) * dist;
        const pr = (14 + pseudoRand(seed, i) * 8) * sc * (1 - u * 0.55);

        ctx.beginPath();
        ctx.arc(px, py, pr, 0, TAU);
        ctx.fillStyle = palette.primary;
        ctx.fill();
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 2.0 * lw;
        ctx.stroke();

        // Crisp offset cel highlight inside puff
        ctx.beginPath();
        ctx.arc(px - pr * 0.24, py - pr * 0.24, pr * 0.54, 0, TAU);
        ctx.fillStyle = palette.secondary;
        ctx.fill();
      }

      // Iconic Nakamura flying perspective cubes & diamond shards
      const cubes = Math.round(10 * tuning.density);
      for (let i = 0; i < cubes; i++) {
        const a = (scenario === 'shield_break' ? Math.PI : 0.25) + (pseudoRand(seed, i + 30) - 0.5) * 2.2;
        const dist = (22 + ease * (86 + pseudoRand(seed, i + 70) * 44)) * sc;
        const cx = hitX + Math.cos(a) * dist;
        const cy = hitY + Math.sin(a) * dist + u * u * 36;
        const s = (9 + pseudoRand(seed, i + 9) * 8) * sc * (1 - u * 0.45);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a + u * 5.2);
        // Faceted 2-tone cube (front face + shadow side)
        ctx.fillStyle = i % 3 === 0 ? palette.highlight : palette.secondary;
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.8 * lw;
        ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
        ctx.fillStyle = palette.primary;
        ctx.fillRect(0, -s * 0.5, s * 0.5, s);
        ctx.strokeRect(-s * 0.5, -s * 0.5, s, s);
        ctx.restore();
      }
    }
  } else if (scenario === 'smear_slash') {
    const startT = 0.28;
    const dur = 0.34;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      ctx.globalAlpha = 1 - u * u;
      const r = (48 + u * 18) * sc;
      // 3 stacked razor-flat cel smear bands (Primary -> Secondary -> Pure White)
      const bands = [
        { rad: r, width: 26 * sc, color: palette.primary, stroke: true },
        { rad: r + 3 * sc, width: 15 * sc, color: palette.secondary, stroke: false },
        { rad: r + 5 * sc, width: 6 * sc, color: palette.highlight, stroke: false },
      ];
      for (const b of bands) {
        traceTaperedArc(ctx, hitX - 4, hitY + 4, b.rad, -1.7 + u * 0.35, 0.92 + u * 0.25, b.width);
        ctx.fillStyle = b.color;
        ctx.fill();
        if (b.stroke) {
          ctx.strokeStyle = palette.ink;
          ctx.lineWidth = 2.2 * lw;
          ctx.stroke();
        }
      }
    }
  } else if (scenario === 'ball_trail' && trailHistory.length > 2) {
    // Crisp 2-tone tapered flat cel ribbon + trailing Nakamura cubes
    const drawRibbon = (halfW: number, color: string, outline: boolean) => {
      ctx.beginPath();
      for (let i = 0; i < trailHistory.length; i++) {
        const pt = trailHistory[i];
        const frac = i / (trailHistory.length - 1);
        const w = frac * halfW * sc;
        if (i === 0) ctx.moveTo(pt.x, pt.y - w);
        else ctx.lineTo(pt.x, pt.y - w);
      }
      for (let i = trailHistory.length - 1; i >= 0; i--) {
        const pt = trailHistory[i];
        const frac = i / (trailHistory.length - 1);
        const w = frac * halfW * sc;
        ctx.lineTo(pt.x, pt.y + w);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      if (outline) {
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 2.0 * lw;
        ctx.stroke();
      }
    };
    drawRibbon(12, palette.primary, true);
    drawRibbon(6.5, palette.secondary, false);
    drawRibbon(2.8, palette.highlight, false);

    // Trailing faceted cubes
    for (let i = 2; i < trailHistory.length; i += Math.max(2, Math.round(4 / tuning.density))) {
      const pt = trailHistory[i];
      const s = 6.5 * sc * (i / trailHistory.length);
      ctx.save();
      ctx.translate(pt.x, pt.y + (pseudoRand(seed, i) - 0.5) * 18 * sc);
      ctx.rotate(i * 0.7);
      ctx.fillStyle = palette.highlight;
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.5 * lw;
      ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
      ctx.strokeRect(-s * 0.5, -s * 0.5, s, s);
      ctx.restore();
    }
  }

  ctx.restore();
}

// ============================================================================
// STYLE 3: PAPER CUT / STICKER RENDERER
// ============================================================================
function drawStickerShape(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  fill: string,
  ink: string,
  paper: string,
  lw: number
): void {
  // 1. Hard offset drop shadow (cut-paper depth without any blur!)
  ctx.save();
  ctx.translate(3.5, 4);
  traceFn();
  ctx.fillStyle = hexWithAlpha(ink, 0.42);
  ctx.fill();
  ctx.restore();

  // 2. Thick white die-cut sticker rim
  traceFn();
  ctx.strokeStyle = paper;
  ctx.lineWidth = 6.2 * lw;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // 3. Outer dark hairline around sticker edge
  ctx.strokeStyle = hexWithAlpha(ink, 0.75);
  ctx.lineWidth = 1.4 * lw;
  ctx.stroke();

  // 4. Crisp colored paper fill
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawPaperStickerBack(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, frame, elapsed, charHeightScale, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const cx = frame.worldX;
  const torsoY = frame.worldY - 62 * charHeightScale;

  if (scenario === 'aura') {
    ctx.save();
    // Layered cut-paper scalloped starburst silhouette behind character
    drawStickerShape(
      ctx,
      () => traceStarburst(ctx, cx, torsoY, 64 * sc, 48 * sc, 10, elapsed * 0.65, seed, 0.1),
      palette.secondary,
      palette.ink,
      palette.paper,
      lw
    );
    drawStickerShape(
      ctx,
      () => traceStarburst(ctx, cx, torsoY, 48 * sc, 36 * sc, 8, -elapsed * 0.9, seed + 5, 0.08),
      palette.primary,
      palette.ink,
      palette.paper,
      lw * 0.85
    );

    // Floating paper cutout triangles & confetti around character
    const bits = Math.round(8 * tuning.density);
    for (let i = 0; i < bits; i++) {
      const a = (i / bits) * TAU + elapsed * 1.1;
      const rx = (58 + Math.sin(elapsed * 3 + i) * 8) * sc;
      const ry = (68 + Math.cos(elapsed * 2.5 + i) * 8) * sc;
      const px = cx + Math.cos(a) * rx;
      const py = torsoY + Math.sin(a) * ry;
      const sz = (9 + (i % 3) * 3) * sc;
      drawStickerShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(px, py - sz);
          ctx.lineTo(px + sz * 0.9, py + sz * 0.6);
          ctx.lineTo(px - sz * 0.85, py + sz * 0.4);
          ctx.closePath();
        },
        i % 2 === 0 ? palette.primary : palette.secondary,
        palette.ink,
        palette.paper,
        lw * 0.72
      );
    }
    ctx.restore();
  }
}

function drawPaperStickerFront(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, localT, frame, charHeightScale, trailHistory, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const hitX = frame.worldX + 26;
  const hitY = frame.worldY - 94 * charHeightScale;

  ctx.save();

  if (scenario === 'spike_impact' || scenario === 'shield_break') {
    const startT = 0.26;
    const dur = 0.62;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const pop = u < 0.22 ? 0.55 + (u / 0.22) * 0.55 : 1.1 - (u - 0.22) * 0.25;
      ctx.globalAlpha = u < 0.78 ? 1 : Math.max(0, 1 - (u - 0.78) / 0.22);

      // Multi-layered paper-cut burst stickers
      drawStickerShape(
        ctx,
        () => traceStarburst(ctx, hitX, hitY, 54 * sc * pop, 24 * sc * pop, 9, u * 0.4, seed, 0.24),
        palette.primary,
        palette.ink,
        palette.paper,
        lw
      );
      drawStickerShape(
        ctx,
        () => traceStarburst(ctx, hitX, hitY, 30 * sc * pop, 13 * sc * pop, 7, -u * 0.6, seed + 3, 0.2),
        palette.secondary,
        palette.ink,
        palette.paper,
        lw * 0.75
      );

      // Flying paper-cut shards / sticker confetti
      const shards = Math.round(9 * tuning.density);
      for (let i = 0; i < shards; i++) {
        const a = (i / shards) * TAU + 0.3;
        const dist = (26 + Math.pow(u, 0.7) * 76) * sc;
        const px = hitX + Math.cos(a) * dist;
        const py = hitY + Math.sin(a) * dist + u * u * 26;
        const sz = (10 + pseudoRand(seed, i) * 7) * sc;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a + u * 4.5);
        drawStickerShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-sz * 0.7, -sz * 0.45);
            ctx.lineTo(sz * 0.8, -sz * 0.2);
            ctx.lineTo(sz * 0.3, sz * 0.65);
            ctx.lineTo(-sz * 0.5, sz * 0.35);
            ctx.closePath();
          },
          i % 3 === 0 ? palette.highlight : i % 2 === 0 ? palette.secondary : palette.primary,
          palette.ink,
          palette.paper,
          lw * 0.68
        );
        ctx.restore();
      }
    }
  } else if (scenario === 'smear_slash') {
    const startT = 0.28;
    const dur = 0.36;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      ctx.globalAlpha = 1 - u * u;
      const r = (48 + u * 14) * sc;
      drawStickerShape(
        ctx,
        () => traceTaperedArc(ctx, hitX - 4, hitY + 4, r, -1.65 + u * 0.3, 0.88 + u * 0.25, 22 * sc),
        palette.primary,
        palette.ink,
        palette.paper,
        lw
      );
      drawStickerShape(
        ctx,
        () => traceTaperedArc(ctx, hitX - 2, hitY + 2, r + 5 * sc, -1.35 + u * 0.32, 0.58 + u * 0.22, 11 * sc),
        palette.secondary,
        palette.ink,
        palette.paper,
        lw * 0.65
      );
    }
  } else if (scenario === 'ball_trail' && trailHistory.length > 2) {
    // Stepping die-cut paper sticker shapes trailing the ball
    const step = Math.max(1, Math.round(3 / tuning.density));
    for (let i = 1; i < trailHistory.length; i += step) {
      const pt = trailHistory[i];
      const frac = i / trailHistory.length;
      const r = (5 + frac * 10) * sc;
      drawStickerShape(
        ctx,
        () => {
          if (i % 2 === 0) {
            traceStarburst(ctx, pt.x, pt.y, r * 1.25, r * 0.58, 5, i * 0.6, seed + i, 0.08);
          } else {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, r * 0.85, 0, TAU);
          }
        },
        i % 2 === 0 ? palette.secondary : palette.primary,
        palette.ink,
        palette.paper,
        lw * 0.65
      );
    }
  }

  ctx.restore();
}

// ============================================================================
// STYLE 4: JAPANESE CALLIGRAPHY / SUMI-E INK RENDERER
// ============================================================================
function drawDryBrushArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startA: number,
  endA: number,
  width: number,
  ink: string,
  lw: number
): void {
  // Main bold calligraphic brush body
  traceTaperedArc(ctx, cx, cy, radius, startA, endA, width, 16);
  ctx.fillStyle = ink;
  ctx.fill();

  // Parallel dry-brush bristle streaks (kasure effect)
  for (let b = -2; b <= 2; b++) {
    if (b === 0) continue;
    ctx.beginPath();
    ctx.arc(
      cx,
      cy,
      radius + b * width * 0.24,
      startA + Math.abs(b) * 0.08,
      endA + (b > 0 ? 0.14 : -0.08)
    );
    ctx.strokeStyle = hexWithAlpha(ink, 0.72 - Math.abs(b) * 0.16);
    ctx.lineWidth = Math.max(1, (2.2 - Math.abs(b) * 0.45) * lw);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function drawVermilionSeal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.08);
  ctx.fillStyle = color;
  ctx.fillRect(-size * 0.5, -size * 0.5, size, size);
  ctx.strokeStyle = '#FFF9EE';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-size * 0.36, -size * 0.36, size * 0.72, size * 0.72);
  ctx.fillStyle = '#FFF9EE';
  ctx.font = `900 ${Math.round(size * 0.56)}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('撃', 0, 1);
  ctx.restore();
}

function drawSumiEBack(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, frame, elapsed, charHeightScale, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const cx = frame.worldX;
  const torsoY = frame.worldY - 64 * charHeightScale;

  if (scenario === 'aura') {
    ctx.save();
    // Classic Enso ink brush circle swirling behind character
    drawDryBrushArc(
      ctx,
      cx,
      torsoY,
      58 * sc,
      elapsed * 1.1,
      elapsed * 1.1 + Math.PI * 1.68,
      14 * sc,
      palette.ink,
      lw
    );
    // Secondary vermilion brush whisper arc
    drawDryBrushArc(
      ctx,
      cx,
      torsoY,
      46 * sc,
      -elapsed * 0.9,
      -elapsed * 0.9 + Math.PI * 1.05,
      6 * sc,
      palette.secondary,
      lw * 0.8
    );

    // Floating organic ink droplets
    const drops = Math.round(10 * tuning.density);
    for (let i = 0; i < drops; i++) {
      const a = (i / drops) * TAU + elapsed * 0.8;
      const r = (66 + Math.sin(elapsed * 2.5 + i * 2) * 10) * sc;
      const dx = cx + Math.cos(a) * r;
      const dy = torsoY + Math.sin(a) * r;
      const dr = (2.2 + pseudoRand(seed, i) * 4.2) * sc;
      ctx.fillStyle = i % 4 === 0 ? palette.secondary : palette.ink;
      ctx.beginPath();
      ctx.ellipse(dx, dy, dr * 1.3, dr * 0.85, a, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSumiEFront(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, localT, frame, charHeightScale, trailHistory, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const hitX = frame.worldX + 26;
  const hitY = frame.worldY - 94 * charHeightScale;

  ctx.save();

  if (scenario === 'spike_impact' || scenario === 'shield_break') {
    const startT = 0.26;
    const dur = 0.65;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const ease = 1 - Math.pow(1 - u, 3);
      ctx.globalAlpha = u < 0.72 ? 1 : Math.max(0, 1 - (u - 0.72) / 0.28);

      // Explosive calligraphic ring slash
      drawDryBrushArc(
        ctx,
        hitX,
        hitY,
        (24 + ease * 42) * sc,
        -0.8 + u * 0.5,
        Math.PI * 1.35 + u * 0.5,
        15 * sc * (1 - u * 0.45),
        palette.ink,
        lw
      );

      // Organic radial ink splatters (streaks + trailing droplets)
      const splatters = Math.round(14 * tuning.density);
      for (let i = 0; i < splatters; i++) {
        const a = (i / splatters) * TAU + pseudoRand(seed, i) * 0.3;
        const r0 = (14 + ease * 16) * sc;
        const r1 = (38 + ease * (62 + pseudoRand(seed, i + 18) * 34)) * sc;
        ctx.strokeStyle = i % 4 === 0 ? palette.secondary : palette.ink;
        ctx.lineWidth = (1.5 + pseudoRand(seed, i + 5) * 3.4) * lw * (1 - u * 0.4);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hitX + Math.cos(a) * r0, hitY + Math.sin(a) * r0);
        ctx.lineTo(hitX + Math.cos(a) * r1, hitY + Math.sin(a) * r1);
        ctx.stroke();

        // Droplet head beyond streak tip
        const dotR = (2.4 + pseudoRand(seed, i + 44) * 4.0) * sc * (1 - u * 0.35);
        ctx.fillStyle = i % 4 === 0 ? palette.secondary : palette.ink;
        ctx.beginPath();
        ctx.arc(hitX + Math.cos(a) * (r1 + 8 * sc), hitY + Math.sin(a) * (r1 + 8 * sc), dotR, 0, TAU);
        ctx.fill();
      }

      // Signature vermilion hanko stamp accent
      drawVermilionSeal(ctx, hitX + 46 * sc, hitY - 38 * sc, 22 * sc, palette.secondary);
    }
  } else if (scenario === 'smear_slash') {
    const startT = 0.28;
    const dur = 0.38;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      ctx.globalAlpha = 1 - u * u;
      drawDryBrushArc(
        ctx,
        hitX - 6,
        hitY + 6,
        (50 + u * 16) * sc,
        -1.75 + u * 0.28,
        0.95 + u * 0.24,
        24 * sc,
        palette.ink,
        lw
      );
      drawDryBrushArc(
        ctx,
        hitX - 6,
        hitY + 6,
        (42 + u * 16) * sc,
        -1.45 + u * 0.32,
        0.65 + u * 0.22,
        7 * sc,
        palette.secondary,
        lw * 0.8
      );
    }
  } else if (scenario === 'ball_trail' && trailHistory.length > 2) {
    // Tapered calligraphy stroke + dry bristle scratch lines + flying ink dots
    ctx.beginPath();
    for (let i = 0; i < trailHistory.length; i++) {
      const pt = trailHistory[i];
      const w = (i / trailHistory.length) * 10 * sc;
      if (i === 0) ctx.moveTo(pt.x, pt.y - w);
      else ctx.lineTo(pt.x, pt.y - w);
    }
    for (let i = trailHistory.length - 1; i >= 0; i--) {
      const pt = trailHistory[i];
      const w = (i / trailHistory.length) * 10 * sc;
      ctx.lineTo(pt.x, pt.y + w);
    }
    ctx.closePath();
    ctx.fillStyle = palette.ink;
    ctx.fill();

    // Vermilion accent thread
    ctx.beginPath();
    for (let i = 0; i < trailHistory.length; i++) {
      const pt = trailHistory[i];
      if (i === 0) ctx.moveTo(pt.x, pt.y - 5 * sc);
      else ctx.lineTo(pt.x, pt.y - 5 * sc);
    }
    ctx.strokeStyle = palette.secondary;
    ctx.lineWidth = 2.2 * lw;
    ctx.stroke();

    // Ink splatter droplets off the trail
    for (let i = 2; i < trailHistory.length; i += Math.max(1, Math.round(3 / tuning.density))) {
      const pt = trailHistory[i];
      const offY = (pseudoRand(seed, i + 7) - 0.5) * 26 * sc;
      ctx.fillStyle = i % 3 === 0 ? palette.secondary : palette.ink;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y + offY, (1.8 + pseudoRand(seed, i) * 3.2) * sc, 0, TAU);
      ctx.fill();
    }
  }

  ctx.restore();
}

// ============================================================================
// STYLE 5: POP-ART / AMERICAN COMIC RENDERER
// ============================================================================
function drawComicPopBack(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, frame, elapsed, charHeightScale, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const cx = frame.worldX;
  const torsoY = frame.worldY - 64 * charHeightScale;

  if (scenario === 'aura') {
    ctx.save();
    // Chunky Pop-Art cyan circle + Ben-Day yellow halftone dots + crisp black outline
    fillHalftoneShape(
      ctx,
      () => {
        ctx.beginPath();
        ctx.arc(cx, torsoY, 64 * sc, 0, TAU);
      },
      cx,
      torsoY,
      64 * sc,
      9,
      2.7 * sc,
      palette.highlight,
      palette.secondary,
      palette.ink,
      3.2 * lw
    );

    // Jagged inner comic starburst pulsing behind character
    const pulse = 1 + Math.sin(elapsed * 8) * 0.06;
    traceStarburst(ctx, cx, torsoY, 56 * sc * pulse, 34 * sc * pulse, 12, elapsed * 0.45, seed, 0.16);
    ctx.fillStyle = palette.primary;
    ctx.fill();
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 2.6 * lw;
    ctx.stroke();
    ctx.restore();
  }
}

function drawComicPopFront(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, localT, frame, charHeightScale, trailHistory, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const hitX = frame.worldX + 26;
  const hitY = frame.worldY - 94 * charHeightScale;

  ctx.save();

  if (scenario === 'spike_impact' || scenario === 'shield_break') {
    const startT = 0.26;
    const dur = 0.65;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const pop = u < 0.2 ? 0.5 + (u / 0.2) * 0.65 : 1.15 - (u - 0.2) * 0.2;
      ctx.globalAlpha = u < 0.78 ? 1 : Math.max(0, 1 - (u - 0.78) / 0.22);

      // Offset hard black comic drop shadow behind starburst
      ctx.save();
      ctx.translate(4.5 * sc, 5 * sc);
      traceStarburst(ctx, hitX, hitY, 62 * sc * pop, 28 * sc * pop, 12, 0.2, seed, 0.25);
      ctx.fillStyle = palette.ink;
      ctx.fill();
      ctx.restore();

      // Main yellow/crimson comic starburst with chunky Ben-Day dots + clean black outline
      fillHalftoneShape(
        ctx,
        () => traceStarburst(ctx, hitX, hitY, 62 * sc * pop, 28 * sc * pop, 12, 0.2, seed, 0.25),
        hitX,
        hitY,
        66 * sc * pop,
        8,
        2.3 * sc,
        palette.secondary,
        palette.primary,
        palette.ink,
        3.2 * lw
      );

      // Inner bright cyan star flash
      traceStarburst(ctx, hitX, hitY, 32 * sc * pop, 14 * sc * pop, 8, -0.3, seed + 11, 0.16);
      ctx.fillStyle = palette.highlight;
      ctx.fill();
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 2.2 * lw;
      ctx.stroke();

      // Bold comic onomatopoeia word ("SMASH!" / "CRACK!")
      const word = scenario === 'shield_break' ? 'CRACK!' : 'SMASH!';
      ctx.save();
      ctx.translate(hitX + 20 * sc, hitY - 42 * sc);
      ctx.rotate(-0.14);
      ctx.font = `900 ${Math.round(25 * sc * pop)}px "Anton", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Hard 3D block shadow
      ctx.fillStyle = palette.ink;
      ctx.fillText(word, 3.5 * sc, 3.5 * sc);
      ctx.lineWidth = 4.6 * lw;
      ctx.strokeStyle = palette.ink;
      ctx.strokeText(word, 0, 0);
      ctx.fillStyle = palette.secondary;
      ctx.fillText(word, 0, 0);
      ctx.restore();
    }
  } else if (scenario === 'smear_slash') {
    const startT = 0.28;
    const dur = 0.36;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      ctx.globalAlpha = 1 - u * u;
      const r = (50 + u * 14) * sc;
      // Bold comic-outlined crescent with Ben-Day dots
      fillHalftoneShape(
        ctx,
        () => traceTaperedArc(ctx, hitX - 4, hitY + 4, r, -1.65 + u * 0.3, 0.9 + u * 0.22, 26 * sc),
        hitX,
        hitY,
        r + 28 * sc,
        7.5,
        2.2 * sc,
        palette.secondary,
        palette.primary,
        palette.ink,
        3.0 * lw
      );

      // Mini "ZAP!" callout
      ctx.save();
      ctx.translate(hitX + 34 * sc, hitY - 26 * sc);
      ctx.rotate(-0.16);
      ctx.font = `900 ${Math.round(16 * sc)}px "Anton", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.6 * lw;
      ctx.strokeStyle = palette.ink;
      ctx.strokeText('WHOOSH!', 0, 0);
      ctx.fillStyle = palette.highlight;
      ctx.fillText('WHOOSH!', 0, 0);
      ctx.restore();
    }
  } else if (scenario === 'ball_trail' && trailHistory.length > 2) {
    // Chunky CMYK offset comic trail with Ben-Day polka dots & bold black outline
    const firstPt = trailHistory[0];
    const lastPt = trailHistory[trailHistory.length - 1];
    const midX = (firstPt.x + lastPt.x) * 0.5;
    const midY = (firstPt.y + lastPt.y) * 0.5;
    const spanR = Math.hypot(lastPt.x - firstPt.x, lastPt.y - firstPt.y) * 0.6 + 32 * sc;
    fillHalftoneShape(
      ctx,
      () => {
        ctx.beginPath();
        for (let i = 0; i < trailHistory.length; i++) {
          const pt = trailHistory[i];
          const w = (i / trailHistory.length) * 13 * sc;
          if (i === 0) ctx.moveTo(pt.x, pt.y - w);
          else ctx.lineTo(pt.x, pt.y - w);
        }
        for (let i = trailHistory.length - 1; i >= 0; i--) {
          const pt = trailHistory[i];
          const w = (i / trailHistory.length) * 13 * sc;
          ctx.lineTo(pt.x, pt.y + w);
        }
        ctx.closePath();
      },
      midX,
      midY,
      spanR,
      8,
      2.2 * sc,
      palette.secondary,
      palette.primary,
      palette.ink,
      2.8 * lw
    );
  }

  ctx.restore();
}

// Plugin renderer map — adding a new future VFX style only requires registering a descriptor + pair of functions here!
const STYLE_RENDERERS: Record<
  Exclude<VfxStyleId, 'baseline'>,
  { drawBack: (rc: StyleRenderContext) => void; drawFront: (rc: StyleRenderContext) => void }
> = {
  arena_25d_cinematic: { drawBack: drawArena25dStyleBack, drawFront: drawArena25dStyleFront },
  sports_kinetic: { drawBack: drawSportsKineticBack, drawFront: drawSportsKineticFront },
  cel_hybrid: { drawBack: drawCelHybridBack, drawFront: drawCelHybridFront },
  cyber_vector: { drawBack: drawCyberVectorBack, drawFront: drawCyberVectorFront },
  gouache_paint: { drawBack: drawGouachePaintBack, drawFront: drawGouachePaintFront },
  manga_ink: { drawBack: drawMangaInkBack, drawFront: drawMangaInkFront },
  anime_sakuga: { drawBack: drawSakugaBack, drawFront: drawSakugaFront },
  paper_sticker: { drawBack: drawPaperStickerBack, drawFront: drawPaperStickerFront },
  sumi_e_ink: { drawBack: drawSumiEBack, drawFront: drawSumiEFront },
  comic_pop: { drawBack: drawComicPopBack, drawFront: drawComicPopFront },
};

/**
 * Stateful Style Lab Director supporting fixed 60Hz stepping, Pause / +1F,
 * Baseline comparison, and all 5 prototype VFX styles across 5 action scenarios.
 */
export class VfxStyleLabDirector {
  public readonly baselineDirector: VfxPreviewDirector;

  private styleId: VfxStyleId = 'manga_ink';
  private scenarioId: StyleLabScenarioId = 'spike_impact';
  private elapsed: number = 0;
  private frameIndex: number = 0;
  private ballRot: number = 0;
  private trailHistory: Array<{ x: number; y: number; vx: number; vy: number }> = [];

  constructor() {
    this.baselineDirector = new VfxPreviewDirector();
  }

  public configure(styleId: VfxStyleId, scenarioId: StyleLabScenarioId, characterId: string): void {
    const changed = this.styleId !== styleId || this.scenarioId !== scenarioId;
    this.styleId = styleId;
    this.scenarioId = scenarioId;
    if (styleId === 'baseline') {
      const mappedMode: UpgradePreviewMode =
        scenarioId === 'aura'
          ? 'aura'
          : scenarioId === 'smear_slash'
            ? 'smear'
            : scenarioId === 'ball_trail'
              ? 'trail'
              : 'vfx_skill';
      this.baselineDirector.setModeAndCharacter(mappedMode, characterId);
    }
    if (changed) {
      this.reset();
    }
  }

  public reset(): void {
    this.elapsed = 0;
    this.frameIndex = 0;
    this.ballRot = 0;
    this.trailHistory = [];
    this.baselineDirector.reset();
  }

  public getFrameIndex(): number {
    return this.frameIndex;
  }

  public getElapsedSec(): number {
    return this.elapsed;
  }

  public step(ch: CharacterData, dt: number, loop: boolean): PreviewFramePose {
    this.elapsed += dt;
    this.frameIndex += 1;

    if (this.styleId === 'baseline') {
      return this.baselineDirector.step(ch, dt);
    }

    const scDef = STYLE_LAB_SCENARIOS.find((s) => s.id === this.scenarioId) ?? STYLE_LAB_SCENARIOS[0];
    const localT = loop ? this.elapsed % scDef.cycleSec : Math.min(scDef.cycleSec, this.elapsed);

    const frame: PreviewFramePose = {
      pose: 'idle',
      expr: 'normal',
      worldX: PREVIEW_WORLD_ORIGIN_X,
      worldY: PREVIEW_WORLD_FLOOR_Y,
      elevationPx: 0,
      vx: 0,
      vy: 0,
      grounded: true,
      aura: 0,
      walkCycleDelta: 0,
      gaugeProgress: 0.9,
      stance: null,
      stackCount: 0,
      overdriveActive: false,
      ball: {
        visible: false,
        x: PREVIEW_WORLD_ORIGIN_X + 28,
        y: PREVIEW_WORLD_FLOOR_Y - 96,
        vx: 0,
        vy: 0,
        rotation: this.ballRot,
        radius: 12.5,
      },
    };

    if (this.scenarioId === 'aura') {
      frame.pose = ch.role === 'S' ? 'set' : 'skill_impact';
      frame.expr = 'determined';
      this.trailHistory = [];
      return frame;
    }

    if (this.scenarioId === 'spike_impact') {
      frame.elevationPx = localT < 0.85 ? Math.sin((localT / 0.85) * Math.PI) * 42 : 0;
      frame.worldY = PREVIEW_WORLD_FLOOR_Y - frame.elevationPx;
      frame.grounded = frame.elevationPx < 2;
      frame.pose = localT < 0.26 ? 'spike_windup' : localT < 0.68 ? 'spike_swing' : 'spike_follow';
      frame.expr = 'effort';
      frame.ball.visible = localT >= 0.22 && localT < 0.78;
      const post = Math.max(0, localT - 0.26);
      frame.ball.x = frame.worldX + 26 + post * 310;
      frame.ball.y = frame.worldY - 94 * ch.heightScale + post * 125;
      this.ballRot += dt * 16;
      frame.ball.rotation = this.ballRot;
      this.trailHistory = [];
      return frame;
    }

    if (this.scenarioId === 'shield_break') {
      frame.pose = localT < 0.24 ? 'receive' : localT < 0.82 ? 'stagger' : 'idle';
      frame.expr = localT < 0.86 ? 'shocked' : 'normal';
      frame.worldX =
        localT >= 0.26 && localT < 0.8
          ? PREVIEW_WORLD_ORIGIN_X - Math.sin(((localT - 0.26) / 0.54) * Math.PI) * 24
          : PREVIEW_WORLD_ORIGIN_X;
      this.trailHistory = [];
      return frame;
    }

    if (this.scenarioId === 'smear_slash') {
      frame.elevationPx = localT < 0.76 ? Math.sin((localT / 0.76) * Math.PI) * 40 : 0;
      frame.worldY = PREVIEW_WORLD_FLOOR_Y - frame.elevationPx;
      frame.grounded = frame.elevationPx < 2;
      frame.pose = localT < 0.28 ? 'spike_windup' : localT < 0.6 ? 'spike_swing' : 'spike_follow';
      frame.expr = 'effort';
      this.trailHistory = [];
      return frame;
    }

    if (this.scenarioId === 'charge_windup') {
      const jumpPhase = localT > 0.78 ? Math.sin(Math.min(1, (localT - 0.78) / 0.65) * Math.PI) : 0;
      frame.elevationPx = jumpPhase * 46;
      frame.worldY = PREVIEW_WORLD_FLOOR_Y - frame.elevationPx;
      frame.grounded = frame.elevationPx < 2;
      frame.pose = localT < 0.78 ? 'spike_windup' : 'jump';
      frame.expr = 'determined';
      this.trailHistory = [];
      return frame;
    }

    if (this.scenarioId === 'block_wall') {
      frame.elevationPx = localT < 0.92 ? Math.sin((localT / 0.92) * Math.PI) * 52 : 0;
      frame.worldY = PREVIEW_WORLD_FLOOR_Y - frame.elevationPx;
      frame.grounded = frame.elevationPx < 2;
      frame.pose = localT < 0.95 ? 'block' : 'idle';
      frame.expr = 'determined';
      frame.ball.visible = localT >= 0.14 && localT < 0.85;
      const hitT = 0.24;
      if (localT < hitT) {
        const approach = (localT - 0.14) / 0.1;
        frame.ball.x = frame.worldX + 96 - approach * 54;
        frame.ball.y = frame.worldY - 102 * ch.heightScale + approach * 12;
      } else {
        const rebound = localT - hitT;
        frame.ball.x = frame.worldX + 42 + rebound * 220;
        frame.ball.y = frame.worldY - 90 * ch.heightScale + rebound * 155;
      }
      this.ballRot += dt * 15;
      frame.ball.rotation = this.ballRot;
      this.trailHistory = [];
      return frame;
    }

    if (this.scenarioId === 'floor_slam') {
      frame.elevationPx = localT < 0.65 ? Math.sin((localT / 0.65) * Math.PI) * 34 : 0;
      frame.worldY = PREVIEW_WORLD_FLOOR_Y - frame.elevationPx;
      frame.grounded = frame.elevationPx < 2;
      frame.pose = localT < 0.2 ? 'spike_windup' : localT < 0.52 ? 'spike_power' : 'spike_follow';
      frame.expr = 'effort';
      const impactT = 0.34;
      frame.ball.visible = localT >= 0.14 && localT < 1.1;
      if (localT < impactT) {
        const u = Math.max(0, (localT - 0.14) / (impactT - 0.14));
        frame.ball.x = frame.worldX + 26 + u * 42;
        frame.ball.y = PREVIEW_WORLD_FLOOR_Y - 115 + u * 102;
      } else {
        const reb = localT - impactT;
        frame.ball.x = frame.worldX + 68 + reb * 145;
        frame.ball.y = PREVIEW_WORLD_FLOOR_Y - 13 - reb * 210 + reb * reb * 290;
      }
      this.ballRot += dt * 20;
      frame.ball.rotation = this.ballRot;
      this.trailHistory = [];
      return frame;
    }

    if (this.scenarioId === 'lightning_strike') {
      frame.elevationPx = localT < 0.92 ? Math.sin((localT / 0.92) * Math.PI) * 56 : 0;
      frame.worldY = PREVIEW_WORLD_FLOOR_Y - frame.elevationPx;
      frame.grounded = frame.elevationPx < 2;
      frame.pose = localT < 0.28 ? 'spike_windup' : localT < 0.65 ? 'spike_power' : 'spike_follow';
      frame.expr = 'effort';
      const strikeT = 0.30;
      frame.ball.visible = localT >= 0.12 && localT < 1.15;
      if (localT < strikeT) {
        const u = Math.max(0, (localT - 0.12) / (strikeT - 0.12));
        frame.ball.x = frame.worldX + 26;
        frame.ball.y = frame.worldY - 108 * ch.heightScale + u * 12;
      } else {
        const post = localT - strikeT;
        if (post < 0.12) {
          const u = post / 0.12;
          frame.ball.x = frame.worldX + 26 + u * 68;
          frame.ball.y = frame.worldY - 96 * ch.heightScale + u * (PREVIEW_WORLD_FLOOR_Y - (frame.worldY - 96 * ch.heightScale) - 12);
        } else {
          const reb = post - 0.12;
          frame.ball.x = frame.worldX + 94 + reb * 140;
          frame.ball.y = PREVIEW_WORLD_FLOOR_Y - 12 - reb * 220 + reb * reb * 310;
        }
      }
      this.ballRot += dt * 24;
      frame.ball.rotation = this.ballRot;
      this.trailHistory = [];
      return frame;
    }

    if (this.scenarioId === 'air_step') {
      // Double-jump trajectory: initial takeoff + secondary mid-air boost at 0.42s
      let elev = 0;
      if (localT < 0.42) {
        elev = Math.sin((localT / 0.42) * Math.PI * 0.65) * 40;
      } else if (localT < 1.18) {
        const u = (localT - 0.42) / 0.76;
        elev = 36 + Math.sin(u * Math.PI) * 52;
      }
      frame.elevationPx = Math.max(0, elev);
      frame.worldY = PREVIEW_WORLD_FLOOR_Y - frame.elevationPx;
      frame.grounded = frame.elevationPx < 2;
      frame.pose = localT < 0.42 ? 'jump' : localT < 0.78 ? 'spike_windup' : 'spike_swing';
      frame.expr = 'determined';
      frame.vy = localT < 0.65 ? -360 : 240;
      this.trailHistory = [];
      return frame;
    }

    if (this.scenarioId === 'impact_frame') {
      frame.elevationPx = localT < 0.95 ? Math.sin((localT / 0.95) * Math.PI) * 48 : 0;
      frame.worldY = PREVIEW_WORLD_FLOOR_Y - frame.elevationPx;
      frame.grounded = frame.elevationPx < 2;
      frame.pose = localT < 0.28 ? 'spike_windup' : localT < 0.56 ? 'spike_power' : 'spike_follow';
      frame.expr = 'effort';
      frame.ball.visible = localT >= 0.18 && localT < 0.9;
      if (localT < 0.42) {
        frame.ball.x = frame.worldX + 26;
        frame.ball.y = frame.worldY - 94 * ch.heightScale;
      } else {
        const post = localT - 0.42;
        frame.ball.x = frame.worldX + 26 + post * 320;
        frame.ball.y = frame.worldY - 94 * ch.heightScale + post * 135;
      }
      this.ballRot += dt * 22;
      frame.ball.rotation = this.ballRot;
      this.trailHistory = [];
      return frame;
    }

    if (this.scenarioId === 'dive_save') {
      const slideU = localT < 0.85 ? Math.min(1, localT / 0.85) : 1;
      const slideEase = 1 - Math.pow(1 - slideU, 3);
      frame.worldX = PREVIEW_WORLD_ORIGIN_X - 42 + slideEase * 68;
      frame.elevationPx = localT > 0.12 && localT < 0.44 ? Math.sin(((localT - 0.12) / 0.32) * Math.PI) * 14 : 0;
      frame.worldY = PREVIEW_WORLD_FLOOR_Y - frame.elevationPx;
      frame.grounded = frame.elevationPx < 2;
      frame.vx = localT < 0.72 ? 320 : 0;
      frame.pose = localT < 0.95 ? 'dive' : 'receive';
      frame.expr = 'effort';
      frame.ball.visible = localT >= 0.14 && localT < 1.2;
      if (localT < 0.34) {
        const u = (localT - 0.14) / 0.2;
        frame.ball.x = frame.worldX + 52 - u * 8;
        frame.ball.y = PREVIEW_WORLD_FLOOR_Y - 120 + u * 88;
      } else {
        const post = localT - 0.34;
        frame.ball.x = frame.worldX + 44 + post * 68;
        frame.ball.y = PREVIEW_WORLD_FLOOR_Y - 32 - post * 235 + post * post * 220;
      }
      this.ballRot += dt * 14;
      frame.ball.rotation = this.ballRot;
      this.trailHistory = [];
      return frame;
    }

    // Scenario: ball_trail
    const baseCharX = PREVIEW_WORLD_ORIGIN_X - 46;
    frame.worldX = baseCharX;
    const launchStart = 0.18;
    const flightDur = 0.96;
    if (localT < launchStart) {
      frame.pose = 'spike_windup';
      frame.expr = 'determined';
      this.trailHistory = [];
    } else if (localT <= launchStart + flightDur) {
      const u = (localT - launchStart) / flightDur;
      frame.pose = localT < 0.58 ? 'spike_swing' : 'spike_follow';
      frame.expr = 'effort';
      const p0x = baseCharX + 24;
      const p0y = PREVIEW_WORLD_FLOOR_Y - 100;
      const p1x = PREVIEW_WORLD_ORIGIN_X + 18;
      const p1y = PREVIEW_WORLD_FLOOR_Y - 178;
      const p2x = PREVIEW_WORLD_ORIGIN_X + 104;
      const p2y = PREVIEW_WORLD_FLOOR_Y - 28;
      const inv = 1 - u;
      const bx = inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x;
      const by = inv * inv * p0y + 2 * inv * u * p1y + u * u * p2y;
      const bvx = (2 * inv * (p1x - p0x) + 2 * u * (p2x - p1x)) / flightDur;
      const bvy = (2 * inv * (p1y - p0y) + 2 * u * (p2y - p1y)) / flightDur;
      this.ballRot += dt * 16;
      frame.ball.visible = true;
      frame.ball.x = bx;
      frame.ball.y = by;
      frame.ball.vx = bvx;
      frame.ball.vy = bvy;
      frame.ball.rotation = this.ballRot;
      this.trailHistory.push({ x: bx, y: by, vx: bvx, vy: bvy });
      if (this.trailHistory.length > 26) {
        this.trailHistory.shift();
      }
    } else {
      frame.pose = 'idle';
      if (this.trailHistory.length > 0) {
        this.trailHistory.shift();
      }
    }

    return frame;
  }

  private buildRenderContext(
    ctx: CanvasRenderingContext2D,
    ch: CharacterData,
    frame: PreviewFramePose,
    tuning: StyleLabTuning,
    loop: boolean
  ): StyleRenderContext {
    const desc = getStyleDescriptor(this.styleId);
    const scDef = STYLE_LAB_SCENARIOS.find((s) => s.id === this.scenarioId) ?? STYLE_LAB_SCENARIOS[0];
    return {
      ctx,
      style: this.styleId,
      scenario: this.scenarioId,
      palette: resolveStylePalette(desc, ch, tuning.paletteMode),
      tuning,
      localT: loop ? this.elapsed % scDef.cycleSec : Math.min(scDef.cycleSec, this.elapsed),
      cycleSec: scDef.cycleSec,
      elapsed: this.elapsed,
      frame,
      charHeightScale: ch.heightScale,
      trailHistory: this.trailHistory,
      seed: 1337 + this.styleId.length * 97,
    };
  }

  public drawStyleBack(
    ctx: CanvasRenderingContext2D,
    ch: CharacterData,
    frame: PreviewFramePose,
    tuning: StyleLabTuning,
    loop: boolean
  ): void {
    if (this.styleId === 'baseline') return;
    const rc = this.buildRenderContext(ctx, ch, frame, tuning, loop);
    STYLE_RENDERERS[this.styleId].drawBack(rc);
    if (this.styleId !== 'arena_25d_cinematic') {
      drawExtraScenarioBack(rc);
      drawMissingScenariosBack(rc);
    }
  }

  public drawStyleFront(
    ctx: CanvasRenderingContext2D,
    ch: CharacterData,
    frame: PreviewFramePose,
    tuning: StyleLabTuning,
    loop: boolean
  ): void {
    if (this.styleId === 'baseline') return;
    const rc = this.buildRenderContext(ctx, ch, frame, tuning, loop);
    STYLE_RENDERERS[this.styleId].drawFront(rc);
    if (this.styleId !== 'arena_25d_cinematic') {
      drawExtraScenarioFront(rc);
      drawMissingScenariosFront(rc);
    }
  }

  public drawStyleScreenOverlay(
    ctx: CanvasRenderingContext2D,
    cssW: number,
    cssH: number,
    ch: CharacterData,
    frame: PreviewFramePose,
    tuning: StyleLabTuning,
    loop: boolean
  ): void {
    if (this.styleId === 'baseline') return;
    const rc = this.buildRenderContext(ctx, ch, frame, tuning, loop);
    drawStyleLabScreenOverlay(rc, cssW, cssH);
  }
}

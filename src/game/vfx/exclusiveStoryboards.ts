// Board 07 — 24 Exclusive Skill Storyboard States & Hard-Edged Cel World-Overlay Primitives.
// Covers all 6 S+ & SS Signature Characters (4 states each = 24 states total):
// 1. NISHIKAWA: Energize, 4.0m Altitude, Double Spike, Thunder Hit
// 2. AKIRA:     Supernova, Eclipse Feint, Starburst Slash, Ember Drain
// 3. CELESTE:   Symphony, Orbit Set, Skyball, Stellar Touch
// 4. VALKYRIE:  Aegis Build, Polaris Lock, Rebound, Shield Drain
// 5. NC_NHAN:   Silent Pressure, Phantom Gust, Red Overdrive, Crimson Invert (SS Impact Frame)
// 6. CN_NGHIEM: Sweet Spot, Kitten Dump, Chaos Float, Prism Glitch (SS Impact Frame)
// Strictly 100% procedural Canvas 2D — zero ctx.shadowBlur, zero external images, Zero-GC hot paths.

import { drawCharacter } from '../characterRenderer.ts';
import { updatePreviewRig } from '../rig.ts';
import type { CharacterData, CharacterRig, PoseName } from '../types.ts';
import {
  drawSoftContactTicks,
  drawSoftDustCloud,
  drawSoftFloorCrack,
  drawSoftFloorSplash,
  drawSoftImpactFrame,
  SOFT_COLOR_PALETTE,
} from './baseVfxSoftColor.ts';
import { drawSoftColorGymBackdrop } from './baseVfxDemo.ts';
import {
  CEL_INK_DEFAULT,
  CEL_IVORY_CORE,
  drawCelParticle,
  drawSignatureBallTrail,
} from './characterVfxCore.ts';
import { drawBespokeCharacterImpact } from './characterVfxRecipes.ts';
import { getCharacterVfxSpec } from './characterVfxSpec.ts';
import { drawPreviewVolleyball } from './vfxPreviewDirector.ts';

const TAU = Math.PI * 2;

export type ExclusiveOwnerId =
  | 'nishikawa'
  | 'akira'
  | 'celeste'
  | 'valkyrie'
  | 'nc_nhan'
  | 'cn_nghiem';

export type Board07StateId =
  | 'nishikawa_energize'
  | 'nishikawa_4m'
  | 'nishikawa_double_spike'
  | 'nishikawa_thunder_hit'
  | 'akira_supernova'
  | 'akira_eclipse_feint'
  | 'akira_starburst_slash'
  | 'akira_ember_drain'
  | 'celeste_symphony'
  | 'celeste_orbit_set'
  | 'celeste_skyball'
  | 'celeste_stellar_touch'
  | 'valkyrie_aegis_build'
  | 'valkyrie_polaris_lock'
  | 'valkyrie_rebound'
  | 'valkyrie_shield_drain'
  | 'nc_nhan_silent_pressure'
  | 'nc_nhan_phantom_gust'
  | 'nc_nhan_red_overdrive'
  | 'nc_nhan_crimson_invert'
  | 'cn_nghiem_sweet_spot'
  | 'cn_nghiem_kitten_dump'
  | 'cn_nghiem_chaos_float'
  | 'cn_nghiem_prism_glitch';

export interface Board07StateSpec {
  readonly id: Board07StateId;
  readonly ownerId: ExclusiveOwnerId;
  readonly ownerLabel: string;
  readonly rank: 'S+' | 'SS';
  readonly row: number;
  readonly col: number;
  readonly header: string;
  readonly titleVi: string;
  readonly summaryVi: string;
  readonly pose: PoseName;
  readonly showNet: boolean;
  readonly hasImpactFrame: boolean;
}

export const BOARD07_EXCLUSIVE_STATES: readonly Board07StateSpec[] = [
  // Row 0 — NISHIKAWA (S+)
  {
    id: 'nishikawa_energize',
    ownerId: 'nishikawa',
    ownerLabel: 'NISHIKAWA',
    rank: 'S+',
    row: 0,
    col: 0,
    header: 'NISHIKAWA / ENERGIZE',
    titleVi: 'Nishikawa — Tích Điện',
    summaryVi: 'Tư thế tụ lực thấp, tia sét vàng-trắng bám dọc vai và cổ chân trước cú bật.',
    pose: 'run',
    showNet: false,
    hasImpactFrame: false,
  },
  {
    id: 'nishikawa_4m',
    ownerId: 'nishikawa',
    ownerLabel: 'NISHIKAWA',
    rank: 'S+',
    row: 0,
    col: 1,
    header: 'NISHIKAWA / 4.0m',
    titleVi: 'Nishikawa — Ngưỡng 4.0m',
    summaryVi: 'Bật nhảy vượt lưới, vạch đứt nét vàng 4.0m kèm tia sét đánh dấu điểm đập tối đa.',
    pose: 'spike_swing',
    showNet: true,
    hasImpactFrame: false,
  },
  {
    id: 'nishikawa_double_spike',
    ownerId: 'nishikawa',
    ownerLabel: 'NISHIKAWA',
    rank: 'S+',
    row: 0,
    col: 2,
    header: 'NISHIKAWA / DOUBLE SPIKE',
    titleVi: 'Nishikawa — Đập Kép Trên Không',
    summaryVi: 'Nhịp 1 chớp sao vàng trên không → nhịp 2 tung cú đập chốt tia sét vàng sắc lẹm.',
    pose: 'spike_swing',
    showNet: false,
    hasImpactFrame: false,
  },
  {
    id: 'nishikawa_thunder_hit',
    ownerId: 'nishikawa',
    ownerLabel: 'NISHIKAWA',
    rank: 'S+',
    row: 0,
    col: 3,
    header: 'NISHIKAWA / THUNDER HIT',
    titleVi: 'Nishikawa — Sấm Nện Sàn',
    summaryVi: 'Bóng nện sàn nổ vương miện trắng + bụi ấm và mạng nứt sàn rực tia điện vàng.',
    pose: 'idle',
    showNet: false,
    hasImpactFrame: false,
  },
  // Row 1 — AKIRA (S+)
  {
    id: 'akira_supernova',
    ownerId: 'akira',
    ownerLabel: 'AKIRA',
    rank: 'S+',
    row: 1,
    col: 0,
    header: 'AKIRA / SUPERNOVA',
    titleVi: 'Akira — Siêu Tân Tinh',
    summaryVi: 'Điểm chạm đập nổ chùm sao nhọn 3 tầng đỏ-cam-vàng rực rỡ quanh quả bóng.',
    pose: 'spike_swing',
    showNet: false,
    hasImpactFrame: false,
  },
  {
    id: 'akira_eclipse_feint',
    ownerId: 'akira',
    ownerLabel: 'AKIRA',
    rank: 'S+',
    row: 1,
    col: 1,
    header: 'AKIRA / ECLIPSE FEINT',
    titleVi: 'Akira — Nhật Thực Bỏ Nhỏ',
    summaryVi: 'Bỏ nhỏ qua lưới với tia lóe vàng nhỏ bên trái và vầng nhật thực đỏ thẫm ôm bóng.',
    pose: 'spike_swing',
    showNet: true,
    hasImpactFrame: false,
  },
  {
    id: 'akira_starburst_slash',
    ownerId: 'akira',
    ownerLabel: 'AKIRA',
    rank: 'S+',
    row: 1,
    col: 2,
    header: 'AKIRA / STARBURST SLASH',
    titleVi: 'Akira — Nhát Chém Tinh Bùng',
    summaryVi: 'Dải mũi giáo trắng viền cam rực kèm 2 lưỡi lửa cel sắc bay song song.',
    pose: 'spike_swing',
    showNet: false,
    hasImpactFrame: false,
  },
  {
    id: 'akira_ember_drain',
    ownerId: 'akira',
    ownerLabel: 'AKIRA',
    rank: 'S+',
    row: 1,
    col: 3,
    header: 'AKIRA / EMBER DRAIN',
    titleVi: 'Akira — Tàn Tro Thu Hồi',
    summaryVi: 'Tiếp đất bật cụm bụi ấm, các cánh tàn lửa cam-đỏ bay ngược về phía sau khi hồi nhịp.',
    pose: 'receive',
    showNet: false,
    hasImpactFrame: false,
  },
  // Row 2 — CELESTE (S+)
  {
    id: 'celeste_symphony',
    ownerId: 'celeste',
    ownerLabel: 'CELESTE',
    rank: 'S+',
    row: 2,
    col: 0,
    header: 'CELESTE / SYMPHONY',
    titleVi: 'Celeste — Giao Hưởng Chuyền',
    summaryVi: 'Chuyền hai tay trên đầu tỏa 2 cụm sao 4 cánh vàng nhạt và đôi nốt nhạc tím trắng.',
    pose: 'set',
    showNet: false,
    hasImpactFrame: false,
  },
  {
    id: 'celeste_orbit_set',
    ownerId: 'celeste',
    ownerLabel: 'CELESTE',
    rank: 'S+',
    row: 2,
    col: 1,
    header: 'CELESTE / ORBIT SET',
    titleVi: 'Celeste — Đường Chuyền Quỹ Đạo',
    summaryVi: 'Cung bóng oải hương mượt điểm 3 ngôi sao 4 cánh vàng thẳng hàng dọc quỹ đạo.',
    pose: 'set',
    showNet: false,
    hasImpactFrame: false,
  },
  {
    id: 'celeste_skyball',
    ownerId: 'celeste',
    ownerLabel: 'CELESTE',
    rank: 'S+',
    row: 2,
    col: 2,
    header: 'CELESTE / SKYBALL',
    titleVi: 'Celeste — Cầu Vồng Thiên Cầu',
    summaryVi: 'Quỹ đạo vòng cung cao vượt lưới mang sắc oải hương-trắng và 3 nút sao cân xứng.',
    pose: 'set',
    showNet: true,
    hasImpactFrame: false,
  },
  {
    id: 'celeste_stellar_touch',
    ownerId: 'celeste',
    ownerLabel: 'CELESTE',
    rank: 'S+',
    row: 2,
    col: 3,
    header: 'CELESTE / STELLAR TOUCH',
    titleVi: 'Celeste — Điểm Chạm Tinh Tú',
    summaryVi: 'Chạm bóng 1 tay bung chùm sao tím-trắng 6 cánh sắc nét cùng nốt nhạc hồng-tím.',
    pose: 'set',
    showNet: false,
    hasImpactFrame: false,
  },
  // Row 3 — VALKYRIE (S+)
  {
    id: 'valkyrie_aegis_build',
    ownerId: 'valkyrie',
    ownerLabel: 'VALKYRIE',
    rank: 'S+',
    row: 3,
    col: 0,
    header: 'VALKYRIE / AEGIS BUILD',
    titleVi: 'Valkyrie — Dựng Khiên Aegis',
    summaryVi: '3 ô lục giác băng xanh-trắng rỗng ruột xếp liền nhau dọc mép trên của lưới chắn.',
    pose: 'block',
    showNet: true,
    hasImpactFrame: false,
  },
  {
    id: 'valkyrie_polaris_lock',
    ownerId: 'valkyrie',
    ownerLabel: 'VALKYRIE',
    rank: 'S+',
    row: 3,
    col: 1,
    header: 'VALKYRIE / POLARIS LOCK',
    titleVi: 'Valkyrie — Khóa Bắc Đẩu',
    summaryVi: 'Khiên lục giác viền vàng kim khóa chặt mặt lưới, chặn đứng bóng kèm vạch chấn động.',
    pose: 'block',
    showNet: true,
    hasImpactFrame: false,
  },
  {
    id: 'valkyrie_rebound',
    ownerId: 'valkyrie',
    ownerLabel: 'VALKYRIE',
    rank: 'S+',
    row: 3,
    col: 2,
    header: 'VALKYRIE / REBOUND',
    titleVi: 'Valkyrie — Phản Đòn Dội Lưới',
    summaryVi: 'Ô khiên trung tâm lóe sáng đẩy bật bóng lao chéo xuống sân đối thủ bằng vệt băng trắng.',
    pose: 'block',
    showNet: true,
    hasImpactFrame: false,
  },
  {
    id: 'valkyrie_shield_drain',
    ownerId: 'valkyrie',
    ownerLabel: 'VALKYRIE',
    rank: 'S+',
    row: 3,
    col: 3,
    header: 'VALKYRIE / SHIELD DRAIN',
    titleVi: 'Valkyrie — Xả Khiên Băng',
    summaryVi: 'Các ô lục giác thu nhỏ và tách rời thành mảnh băng mảnh khi năng lượng khiên hạ dần.',
    pose: 'block',
    showNet: true,
    hasImpactFrame: false,
  },
  // Row 4 — NC_NHAN (SS)
  {
    id: 'nc_nhan_silent_pressure',
    ownerId: 'nc_nhan',
    ownerLabel: 'NC_NHAN',
    rank: 'SS',
    row: 4,
    col: 0,
    header: 'NC_NHAN / SILENT PRESSURE',
    titleVi: 'NC_Nhan — Áp Lực Tĩnh Lặng',
    summaryVi: 'Lưỡi cắt đỏ thẫm trượt sát mặt sàn gỗ cuốn theo vệt bụi ấm sắc lạnh.',
    pose: 'receive',
    showNet: false,
    hasImpactFrame: false,
  },
  {
    id: 'nc_nhan_phantom_gust',
    ownerId: 'nc_nhan',
    ownerLabel: 'NC_NHAN',
    rank: 'SS',
    row: 4,
    col: 1,
    header: 'NC_NHAN / PHANTOM GUST',
    titleVi: 'NC_Nhan — Cuồng Phong Ảo Ảnh',
    summaryVi: 'Tăng tốc bứt phá để lại 2 dư ảnh đỏ rượu mờ và đường xé tốc độ đỏ-trắng ngang hông.',
    pose: 'run',
    showNet: false,
    hasImpactFrame: false,
  },
  {
    id: 'nc_nhan_red_overdrive',
    ownerId: 'nc_nhan',
    ownerLabel: 'NC_NHAN',
    rank: 'SS',
    row: 4,
    col: 2,
    header: 'NC_NHAN / RED OVERDRIVE',
    titleVi: 'NC_Nhan — Quá Tải Huyết Sắc',
    summaryVi: 'Trạng thái SS quá tải với dải không gian âm đỏ thẫm cắt sắc cùng các điểm sao huyết.',
    pose: 'run',
    showNet: false,
    hasImpactFrame: false,
  },
  {
    id: 'nc_nhan_crimson_invert',
    ownerId: 'nc_nhan',
    ownerLabel: 'NC_NHAN',
    rank: 'SS',
    row: 4,
    col: 3,
    header: 'NC_NHAN / CRIMSON INVERT',
    titleVi: 'NC_Nhan — Khung Đảo Huyết (SS)',
    summaryVi: 'Impact Frame SS 4 khung hình: nền đỏ rượu sẫm, bóng nhân vật tương phản và chớp đỏ-trắng.',
    pose: 'spike_swing',
    showNet: false,
    hasImpactFrame: true,
  },
  // Row 5 — CN_NGHIEM (SS)
  {
    id: 'cn_nghiem_sweet_spot',
    ownerId: 'cn_nghiem',
    ownerLabel: 'CN_NGHIEM',
    rank: 'SS',
    row: 5,
    col: 0,
    header: 'CN_NGHIEM / SWEET SPOT',
    titleVi: 'CN_Nghiem — Điểm Ngọt Ảo Kính',
    summaryVi: 'Khung ngoặc nhọn < > hồng-trắng bắt dính tâm quả bóng ngay trên tầm tay chuyền.',
    pose: 'set',
    showNet: false,
    hasImpactFrame: false,
  },
  {
    id: 'cn_nghiem_kitten_dump',
    ownerId: 'cn_nghiem',
    ownerLabel: 'CN_NGHIEM',
    rank: 'SS',
    row: 5,
    col: 1,
    header: 'CN_NGHIEM / KITTEN DUMP',
    titleVi: 'CN_Nghiem — Bỏ Nhỏ Ảo Ảnh',
    summaryVi: 'Dư ảnh hồng-tím giả động tác chuyền cao trong khi tay thật đẩy nhẹ bóng qua lưới.',
    pose: 'set',
    showNet: true,
    hasImpactFrame: false,
  },
  {
    id: 'cn_nghiem_chaos_float',
    ownerId: 'cn_nghiem',
    ownerLabel: 'CN_NGHIEM',
    rank: 'SS',
    row: 5,
    col: 2,
    header: 'CN_NGHIEM / CHAOS FLOAT',
    titleVi: 'CN_Nghiem — Bóng Lắc Lăng Kính',
    summaryVi: 'Dải sóng điện gãy khúc hồng-tím bám đuôi bóng cùng 2 phiến lăng kính nghiêng.',
    pose: 'set',
    showNet: false,
    hasImpactFrame: false,
  },
  {
    id: 'cn_nghiem_prism_glitch',
    ownerId: 'cn_nghiem',
    ownerLabel: 'CN_NGHIEM',
    rank: 'SS',
    row: 5,
    col: 3,
    header: 'CN_NGHIEM / PRISM GLITCH',
    titleVi: 'CN_Nghiem — Khung Nhiễu Lăng Kính (SS)',
    summaryVi: 'Impact Frame SS 4 khung hình: nền đen tuyền, lát quét glitch hồng-trắng và vụ nổ sắc cạnh.',
    pose: 'spike_swing',
    showNet: false,
    hasImpactFrame: true,
  },
];

export const BOARD07_STATE_BY_ID: Readonly<Record<Board07StateId, Board07StateSpec>> =
  BOARD07_EXCLUSIVE_STATES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<Board07StateId, Board07StateSpec>
  );

// Pre-allocated scratch buffers for zero-GC trails inside Board 07 scenes
const b07Xs = new Float32Array(28);
const b07Ys = new Float32Array(28);

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

// ============================================================================
// REUSABLE HARD-EDGED CEL EXCLUSIVE OVERLAY PRIMITIVES
// (Used directly in live 3v3 matches via ExclusiveSkillWorldOverlays AND Board 07!)
// ============================================================================

/**
 * Nishikawa `4.0m` horizontal dashed golden altitude marker + mini crisp lightning bolt.
 */
export function drawCelAltitude4mLine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  spanPx: number,
  alpha: number,
  showLabel: boolean = true
): void {
  if (alpha <= 0.015) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = clamp(alpha, 0, 1);

  const leftX = x - spanPx * 0.5;
  const rightX = x + spanPx * 0.5;

  // Crisp dark backing dash for readability on sunlit gym wall
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = '#6B4C0A';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(leftX, y);
  ctx.lineTo(rightX, y);
  ctx.stroke();

  // Golden foreground dash
  ctx.strokeStyle = '#FFE135';
  ctx.lineWidth = 1.9;
  ctx.stroke();
  ctx.setLineDash([]);

  if (showLabel) {
    const labelX = rightX - 18;
    const labelY = y - 10;
    ctx.font = 'italic 900 13px Outfit, "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#4A3408';
    ctx.lineWidth = 3.2;
    ctx.strokeText('4.0m', labelX, labelY);
    ctx.fillStyle = '#FFE866';
    ctx.fillText('4.0m', labelX, labelY);

    // Mini crisp lightning bolt next to 4.0m
    ctx.save();
    ctx.translate(rightX - 4, labelY);
    drawCelParticle(ctx, 'bolt', 14, '#FFE135', CEL_IVORY_CORE, '#5C4008', alpha, 0);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Nishikawa `ENERGIZE` crisp golden lightning arcs crackling around shoulder/arm & legs.
 */
export function drawCelEnergizeArcs(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  alpha: number,
  phase: number
): void {
  if (alpha <= 0.015) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';

  const drawArc = (pts: ReadonlyArray<[number, number]>, thick: number) => {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const px = cx + pts[i][0] * scale;
      const py = cy + pts[i][1] * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#75530A';
    ctx.lineWidth = thick + 2.0;
    ctx.stroke();
    ctx.strokeStyle = '#FFE135';
    ctx.lineWidth = thick;
    ctx.stroke();
    ctx.strokeStyle = CEL_IVORY_CORE;
    ctx.lineWidth = Math.max(1.1, thick * 0.48);
    ctx.stroke();
  };

  const j = Math.sin(phase * 16) * 2.2;
  // Upper-right shoulder arc
  drawArc(
    [
      [18, -32],
      [34, -40 + j],
      [42, -31],
      [58, -36 - j],
      [66, -24],
    ],
    2.5
  );
  // Lower-right leg arc
  drawArc(
    [
      [16, 22],
      [32, 16 - j],
      [40, 26],
      [54, 18 + j],
    ],
    2.4
  );
  // Rear-left shoe arc
  drawArc(
    [
      [-24, 24],
      [-36, 14 + j],
      [-48, 22],
    ],
    2.2
  );
  // Short cream tension ticks near rear elbow
  ctx.strokeStyle = CEL_IVORY_CORE;
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 3; i++) {
    const ty = cy - 28 * scale + i * 9 * scale;
    ctx.beginPath();
    ctx.moveTo(cx - 32 * scale, ty);
    ctx.lineTo(cx - 46 * scale, ty + (i - 1) * 5 * scale);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Nishikawa `THUNDER HIT` floor impact: white splash crown + dust puffs + glowing golden floor cracks.
 */
export function drawCelThunderFloorHit(
  ctx: CanvasRenderingContext2D,
  x: number,
  floorY: number,
  radius: number,
  alpha: number
): void {
  if (alpha <= 0.015) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  // Dark floor cracks first
  ctx.save();
  ctx.translate(x, floorY + 2);
  drawSoftFloorCrack(ctx, radius * 1.18, radius * 0.28, alpha * 0.92, 8);
  ctx.restore();

  // Golden lightning veins glowing along the floor crack branches
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';
  const veins: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [
      [0, 0],
      [-0.36, 0.05],
      [-0.64, 0.14],
      [-0.98, 0.08],
    ],
    [
      [0, 0],
      [-0.24, 0.14],
      [-0.44, 0.27],
    ],
    [
      [0, 0],
      [0.34, 0.06],
      [0.62, 0.15],
      [1.0, 0.07],
    ],
    [
      [0, 0],
      [0.24, 0.16],
      [0.46, 0.28],
    ],
  ];
  for (let v = 0; v < veins.length; v++) {
    const pts = veins[v];
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const px = x + pts[i][0] * radius * 1.05;
      const py = floorY + 2 + pts[i][1] * radius * 0.85;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#75530A';
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.strokeStyle = '#FFE135';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.strokeStyle = CEL_IVORY_CORE;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  // Upward crisp white splash crown
  ctx.save();
  ctx.translate(x, floorY);
  drawSoftFloorSplash(ctx, radius * 1.15, alpha);
  ctx.restore();

  // Twin warm dust clouds flanking impact
  ctx.save();
  ctx.translate(x - radius * 0.62, floorY - 6);
  drawSoftDustCloud(ctx, radius * 0.32, alpha * 0.92, 11, -1);
  ctx.restore();
  ctx.save();
  ctx.translate(x + radius * 0.62, floorY - 6);
  drawSoftDustCloud(ctx, radius * 0.32, alpha * 0.92, 19, 1);
  ctx.restore();

  ctx.restore();
}

/**
 * Akira `ECLIPSE FEINT`: small golden tap spark on left of ball + deep crimson crescent eclipse on right.
 */
export function drawCelEclipseFeint(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  ballR: number,
  alpha: number
): void {
  if (alpha <= 0.015) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Left mini golden spark ticks at fingertip
  ctx.save();
  ctx.translate(bx - ballR * 1.35, by - ballR * 0.2);
  drawCelParticle(ctx, 'bolt', ballR * 0.95, '#FFE866', CEL_IVORY_CORE, '#6E3514', alpha, 0);
  ctx.restore();

  // Deep crimson eclipse crescent cupping right side of ball
  const rOut = ballR * 1.72;
  const rIn = ballR * 1.34;
  ctx.beginPath();
  ctx.arc(bx + ballR * 0.16, by, rOut, -1.18, 1.18, false);
  ctx.arc(bx - ballR * 0.12, by, rIn, 1.02, -1.02, true);
  ctx.closePath();
  ctx.fillStyle = '#B82534';
  ctx.fill();
  ctx.strokeStyle = '#4A1018';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();
}

/**
 * Valkyrie `AEGIS BUILD` / `POLARIS LOCK` / `REBOUND` / `SHIELD DRAIN`:
 * 3 clean interlocking hollow cel hexagons mounted along the net top — ZERO glowing block towers!
 */
export function drawCelPolarisHexShield(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hexR: number,
  mode: 'build' | 'lock' | 'rebound' | 'drain',
  alpha: number,
  chargeRatio: number = 1
): void {
  if (alpha <= 0.015 || hexR <= 3) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = 'miter';

  const drawHex = (
    hx: number,
    hy: number,
    r: number,
    fillHex: string,
    fillAlpha: number,
    strokeHex: string,
    rimGold: boolean,
    a: number
  ) => {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      // Pointy-top hex matching Board 07 reference
      const ang = (k * Math.PI) / 3 - Math.PI / 2;
      const px = hx + Math.cos(ang) * r;
      const py = hy + Math.sin(ang) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    if (fillAlpha > 0.01) {
      ctx.globalAlpha = clamp(a * fillAlpha, 0, 1);
      ctx.fillStyle = fillHex;
      ctx.fill();
    }

    // Crisp outer dark contour
    ctx.globalAlpha = clamp(a * 0.9, 0, 1);
    ctx.strokeStyle = '#25396B';
    ctx.lineWidth = 4.2;
    ctx.stroke();

    // Clean crisp white-blue or ice border
    ctx.strokeStyle = strokeHex;
    ctx.lineWidth = 2.3;
    ctx.stroke();

    // Golden lock bottom-rim glow when Polaris Lock is active
    if (rimGold) {
      ctx.beginPath();
      for (let k = 2; k <= 4; k++) {
        const ang = (k * Math.PI) / 3 - Math.PI / 2;
        const px = hx + Math.cos(ang) * (r + 1.2);
        const py = hy + Math.sin(ang) * (r + 1.2);
        if (k === 2) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  };

  const spacing = hexR * 1.76;

  if (mode === 'drain') {
    // 4 shrinking, scattered fading hollow hex outlines
    const specs: ReadonlyArray<[number, number, number, number]> = [
      [-spacing * 0.85, 6, hexR * 0.72, 0.85],
      [-spacing * 0.15, -10, hexR * 0.56, 0.72],
      [spacing * 0.42, 8, hexR * 0.62, 0.62],
      [spacing * 0.96, -8, hexR * 0.34, 0.48],
    ];
    for (let i = 0; i < specs.length; i++) {
      const [ox, oy, sr, mul] = specs[i];
      drawHex(cx + ox, cy + oy, sr, '#7FB2F5', 0.24, '#E8F7FF', false, alpha * mul);
    }
  } else {
    const fillStrength = mode === 'rebound' ? 0.52 : mode === 'lock' ? 0.44 : 0.32 + chargeRatio * 0.12;
    const strokeCol = mode === 'lock' ? '#FFFCE8' : '#EBF8FF';
    for (let i = -1; i <= 1; i++) {
      const hx = cx + i * spacing;
      const isCenter = i === 0;
      drawHex(
        hx,
        cy,
        hexR,
        isCenter && mode === 'rebound' ? '#BCE6FF' : '#7AA8EB',
        fillStrength,
        strokeCol,
        mode === 'lock',
        alpha
      );
    }
  }

  ctx.restore();
}

/**
 * NC_Nhan `SILENT PRESSURE`: sharp crimson-wine floor slash darting along the court floor + warm dust cloud.
 */
export function drawCelSilentPressureSlash(
  ctx: CanvasRenderingContext2D,
  originX: number,
  tipX: number,
  floorY: number,
  alpha: number,
  scale: number = 1
): void {
  if (alpha <= 0.015) return;
  const dir = tipX >= originX ? 1 : -1;
  const len = Math.max(24, Math.abs(tipX - originX));
  const gy = floorY - 5 * scale;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Warm dust puff kicked up right at leading tip
  ctx.save();
  ctx.translate(tipX + dir * 4 * scale, floorY - 4 * scale);
  drawSoftDustCloud(ctx, 20 * scale, alpha * 0.94, 27, dir as 1 | -1);
  ctx.restore();

  // Razor-tapered crimson-wine floor slash needle
  ctx.beginPath();
  ctx.moveTo(originX, gy);
  ctx.lineTo(tipX - dir * len * 0.14, gy - 4.4 * scale);
  ctx.lineTo(tipX + dir * 8 * scale, gy + 1.2 * scale);
  ctx.lineTo(tipX - dir * len * 0.22, gy + 4.0 * scale);
  ctx.closePath();

  ctx.fillStyle = '#B81D3A';
  ctx.fill();
  ctx.strokeStyle = '#3B0816';
  ctx.lineWidth = 1.6 * scale;
  ctx.stroke();

  // Sharp inner crimson-white glint line
  ctx.beginPath();
  ctx.moveTo(originX + dir * len * 0.2, gy);
  ctx.lineTo(tipX, gy);
  ctx.strokeStyle = '#FFD6DE';
  ctx.lineWidth = 1.4 * scale;
  ctx.stroke();

  ctx.restore();
}

/**
 * NC_Nhan `RED OVERDRIVE`: sharp negative-space crimson jagged pressure ribbons + 4-point crimson star glints.
 */
export function drawCelRedOverdriveFrame(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha: number,
  phase: number
): void {
  if (alpha <= 0.015) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = clamp(alpha, 0, 1);

  const pulse = 1 + Math.sin(phase * 10) * 0.04;
  // Jagged negative-space ribbon wrapping around shoulders
  const ribbons: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [
      [-1.08, 0.22],
      [-0.86, -0.35],
      [-0.44, -0.78],
      [-0.08, -0.96],
      [-0.36, -0.62],
      [-0.7, -0.22],
    ],
    [
      [0.42, -0.84],
      [0.82, -0.42],
      [1.04, 0.18],
      [0.72, -0.28],
      [0.34, -0.66],
    ],
  ];

  for (let r = 0; r < ribbons.length; r++) {
    const pts = ribbons[r];
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const px = cx + pts[i][0] * rx * pulse;
      const py = cy + pts[i][1] * ry * pulse;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#C41D3E';
    ctx.fill();
    ctx.strokeStyle = '#FFF2F4';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // 4 sharp crimson-ivory 4-point stars framing overdrive
  const stars: ReadonlyArray<[number, number, number]> = [
    [-0.78, -0.52, 16],
    [0.72, -0.66, 18],
    [0.88, -0.06, 15],
    [-0.92, 0.48, 13],
  ];
  for (let i = 0; i < stars.length; i++) {
    ctx.save();
    ctx.translate(cx + stars[i][0] * rx, cy + stars[i][1] * ry);
    drawCelParticle(ctx, 'star', stars[i][2], '#C41D3E', CEL_IVORY_CORE, '#3B0816', alpha, 0);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * CN_Nghiem `SWEET SPOT`: crisp pink-white chevron brackets `< >` + thin bottom arc framing the target point.
 */
export function drawCelSweetSpotBrackets(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  alpha: number,
  pulsePhase: number = 0
): void {
  if (alpha <= 0.015 || radius <= 4) return;
  const r = radius * (1 + Math.sin(pulsePhase * 5) * 0.05);

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';

  const drawChevron = (side: -1 | 1) => {
    const tipX = cx + side * r * 1.48;
    const armX = cx + side * r * 0.94;
    const armY = r * 0.64;

    ctx.beginPath();
    ctx.moveTo(armX, cy - armY);
    ctx.lineTo(tipX, cy);
    ctx.lineTo(armX, cy + armY);

    // Dark plum contour
    ctx.strokeStyle = '#4A1846';
    ctx.lineWidth = 5.4;
    ctx.stroke();

    // Hot pink cel body
    ctx.strokeStyle = '#FF69B4';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Pure white inner highlight
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.35;
    ctx.stroke();
  };

  drawChevron(-1);
  drawChevron(1);

  // Subtle curved pink-white sweet-spot cradle arc underneath ball
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.12, Math.PI * 0.24, Math.PI * 0.76);
  ctx.strokeStyle = '#4A1846';
  ctx.lineWidth = 4.0;
  ctx.stroke();
  ctx.strokeStyle = '#FF7EB6';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.restore();
}

/**
 * CN_Nghiem `KITTEN DUMP`: translucent pink-lavender cel ghost silhouette lingering behind setter.
 */
export function drawCelKittenDumpGhost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  scale: number,
  alpha: number
): void {
  if (alpha <= 0.015) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);

  // Clean anime silhouette of head + ponytail + raised fake-set shoulder/arms
  ctx.beginPath();
  // Head & ponytail silhouette
  ctx.arc(-6, -54, 15, 0, TAU);
  ctx.moveTo(-18, -56);
  ctx.quadraticCurveTo(-36, -62, -46, -42);
  ctx.quadraticCurveTo(-32, -44, -18, -46);
  // Torso & raised set arms
  ctx.moveTo(-16, -38);
  ctx.lineTo(8, -38);
  ctx.lineTo(36, -54);
  ctx.lineTo(34, -44);
  ctx.lineTo(10, -24);
  ctx.lineTo(6, 4);
  ctx.lineTo(-18, 4);
  ctx.closePath();

  ctx.globalAlpha = clamp(alpha * 0.34, 0, 1);
  ctx.fillStyle = '#E57DC0';
  ctx.fill();

  ctx.globalAlpha = clamp(alpha * 0.88, 0, 1);
  ctx.strokeStyle = '#FFB6E1';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();
}

/**
 * CN_Nghiem `CHAOS FLOAT`: jagged electric pink-lavender wavy wake + 2 tilted prism parallelogram plates.
 */
export function drawCelChaosFloatWake(
  ctx: CanvasRenderingContext2D,
  tailX: number,
  headX: number,
  y: number,
  amp: number,
  alpha: number,
  phase: number
): void {
  if (alpha <= 0.015) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';

  const len = headX - tailX;
  const drawZig = (yOff: number, ampMul: number, phaseOff: number, widthPx: number) => {
    const segs = 9;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const px = tailX + f * len;
      const jag =
        i === segs
          ? 0
          : ((i & 1) === 0 ? -1 : 1) * amp * ampMul * (0.45 + 0.55 * Math.sin(f * Math.PI)) +
            Math.sin(phase * 8 + phaseOff + i) * amp * 0.2;
      const py = y + yOff + jag;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#58295E';
    ctx.lineWidth = widthPx + 2.4;
    ctx.stroke();
    ctx.strokeStyle = '#E57DC0';
    ctx.lineWidth = widthPx;
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.2, widthPx * 0.45);
    ctx.stroke();
  };

  drawZig(-amp * 0.25, 0.85, 0, 3.0);
  drawZig(amp * 0.42, 0.72, 2.2, 2.5);

  // 2 crisp tilted prism parallelogram plates near tail
  const plates: ReadonlyArray<[number, number, number]> = [
    [tailX - 24, y - amp * 0.35, 1.0],
    [tailX - 10, y + amp * 0.52, 0.92],
  ];
  for (let i = 0; i < plates.length; i++) {
    const [px, py, sc] = plates[i];
    const pw = 22 * sc;
    const ph = 8.5 * sc;
    const sk = 7 * sc;
    ctx.beginPath();
    ctx.moveTo(px - pw * 0.5 + sk, py - ph * 0.5);
    ctx.lineTo(px + pw * 0.5 + sk, py - ph * 0.5);
    ctx.lineTo(px + pw * 0.5 - sk, py + ph * 0.5);
    ctx.lineTo(px - pw * 0.5 - sk, py + ph * 0.5);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#D4B8FA' : '#F4D8FF';
    ctx.fill();
    ctx.strokeStyle = '#58295E';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.restore();
}

// ============================================================================
// INTERNAL HELPERS FOR BOARD 07 SCENE COMPOSITION
// ============================================================================

function drawBoard07Net(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  topY: number,
  floorY: number
): void {
  const netBottomY = floorY - 4;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  // Mesh grid
  ctx.strokeStyle = '#332C28';
  ctx.lineWidth = 1.1;
  ctx.globalAlpha = 0.68;
  const cell = 11;
  for (let gx = x0; gx <= x1; gx += cell) {
    ctx.beginPath();
    ctx.moveTo(gx, topY + 6);
    ctx.lineTo(gx, netBottomY);
    ctx.stroke();
  }
  for (let gy = topY + 6; gy <= netBottomY; gy += cell) {
    ctx.beginPath();
    ctx.moveTo(x0, gy);
    ctx.lineTo(x1, gy);
    ctx.stroke();
  }

  // Crisp white top net tape
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#FAF8F2';
  ctx.fillRect(x0, topY, x1 - x0, 6);
  ctx.strokeStyle = CEL_INK_DEFAULT;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x0, topY, x1 - x0, 6);

  // Left net post
  ctx.fillStyle = '#D9D3C7';
  ctx.fillRect(x0 - 3, topY - 4, 6, netBottomY - topY + 8);
  ctx.strokeRect(x0 - 3, topY - 4, 6, netBottomY - topY + 8);
  ctx.restore();
}

function drawRigActor(
  ctx: CanvasRenderingContext2D,
  actorChar: CharacterData,
  rig: CharacterRig,
  x: number,
  y: number,
  scale: number,
  facing: 1 | -1,
  pose: PoseName,
  poseTime: number
): void {
  const isAirborne = pose === 'spike_swing' || pose === 'spike_tip' || pose === 'block';
  updatePreviewRig(rig, pose, 1 / 60, poseTime, 0, 0, 0, 'determined');
  rig.skillAuraIntensity = 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawCharacter(ctx, rig, rig.blendPose, actorChar, {
    x: 0,
    y: 0,
    facing,
    grounded: !isAirborne,
  });
  ctx.restore();
}

function fillArcPoints(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  count: number
): void {
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const inv = 1 - t;
    b07Xs[i] = inv * inv * x0 + 2 * inv * t * cx + t * t * x1;
    b07Ys[i] = inv * inv * y0 + 2 * inv * t * cy + t * t * y1;
  }
}

function fillLinePoints(x0: number, y0: number, x1: number, y1: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    b07Xs[i] = x0 + (x1 - x0) * t;
    b07Ys[i] = y0 + (y1 - y0) * t;
  }
}

// ============================================================================
// FULL 24-STATE BOARD 07 SCENE RENDERER (Sheet Cells & Full 1280x720 60Hz Stage)
// ============================================================================

/**
 * Renders any of the 24 Board 07 Exclusive Skill storyboard states inside rect (x, y, w, h)
 * with floor at `floorY`. Works identically in 4x6 sheet cells and full 1280x720 live 60Hz stage!
 */
export function renderBoard07StateScene(
  ctx: CanvasRenderingContext2D,
  stateId: Board07StateId,
  x: number,
  y: number,
  w: number,
  h: number,
  floorY: number,
  timeSec: number,
  cycleNorm: number,
  actorChar: CharacterData,
  rig: CharacterRig
): void {
  const spec = getCharacterVfxSpec(actorChar.id);
  const unit = Math.min(w, h);
  const scale = clamp(unit / 235, 0.55, 2.35);
  const ballR = clamp(unit * 0.082, 12, 34);
  const charScale = clamp((h * 0.62) / 138, 0.65, 2.45);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Impact Frame cells replace the gym backdrop with the SS Impact Frame directly!
  const isImpactFrameCell =
    stateId === 'nc_nhan_crimson_invert' || stateId === 'cn_nghiem_prism_glitch';

  if (!isImpactFrameCell) {
    ctx.save();
    ctx.translate(x, y);
    drawSoftColorGymBackdrop(ctx, w, h, floorY - y, false);
    ctx.restore();
  }

  switch (stateId) {
    // ------------------------------------------------------------------------
    // ROW 0: NISHIKAWA
    // ------------------------------------------------------------------------
    case 'nishikawa_energize': {
      const px = x + w * 0.48;
      const py = floorY - 2;
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 0.96, 1, 'run', 0.35 + timeSec * 0.3);
      drawCelEnergizeArcs(ctx, px, py - 56 * charScale, scale * 1.05, 0.96, timeSec);
      break;
    }

    case 'nishikawa_4m': {
      drawBoard07Net(ctx, x + w * 0.36, x + w - 4, y + h * 0.62, floorY);
      const px = x + w * 0.31;
      const py = y + h * 0.64;
      const bx = x + w * 0.58;
      const by = y + h * 0.24;
      // Takeoff dust at bottom-left
      ctx.save();
      ctx.translate(x + w * 0.16, floorY - 4);
      drawSoftDustCloud(ctx, 18 * scale, 0.9, 5, -1);
      ctx.restore();
      // Dashed golden 4.0m altitude line
      drawCelAltitude4mLine(ctx, x + w * 0.68, by + 18 * scale, w * 0.56, 0.98, true);
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 0.86, 1, 'spike_swing', 0.38);
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.88, timeSec * 3);
      break;
    }

    case 'nishikawa_double_spike': {
      const p1x = x + w * 0.24;
      const p2x = x + w * 0.63;
      const py = floorY - h * 0.16;
      const b1x = x + w * 0.37;
      const b1y = y + h * 0.27;
      const b2x = x + w * 0.88;
      const b2y = y + h * 0.25;

      // Step 1 actor + mid-air golden flash burst
      drawRigActor(ctx, actorChar, rig, p1x, py, charScale * 0.74, 1, 'spike_swing', 0.24);
      drawBespokeCharacterImpact(ctx, spec.impactId, b1x, b1y, ballR * 1.9, spec, 0.95, 0, 1);
      drawPreviewVolleyball(ctx, b1x, b1y, ballR * 0.78, 0.5);

      // Crisp white sequence arrow ->
      const ax = x + w * 0.44;
      const ay = y + h * 0.52;
      ctx.save();
      ctx.fillStyle = CEL_IVORY_CORE;
      ctx.strokeStyle = CEL_INK_DEFAULT;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ax - 12 * scale, ay - 4 * scale);
      ctx.lineTo(ax + 2 * scale, ay - 4 * scale);
      ctx.lineTo(ax + 2 * scale, ay - 9 * scale);
      ctx.lineTo(ax + 14 * scale, ay);
      ctx.lineTo(ax + 2 * scale, ay + 9 * scale);
      ctx.lineTo(ax + 2 * scale, ay + 4 * scale);
      ctx.lineTo(ax - 12 * scale, ay + 4 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Step 2 actor + golden chain-spike launch trail
      drawRigActor(ctx, actorChar, rig, p2x, py, charScale * 0.74, 1, 'spike_swing', 0.48);
      fillLinePoints(p2x + 14 * scale, b1y + 10 * scale, b2x, b2y, 16);
      drawSignatureBallTrail(ctx, 'nishikawa', b07Xs, b07Ys, 16, timeSec * 6, ballR * 0.76, 0.78);
      drawPreviewVolleyball(ctx, b2x, b2y, ballR * 0.78, timeSec * 6);
      break;
    }

    case 'nishikawa_thunder_hit': {
      const bx = x + w * 0.5;
      const by = floorY - ballR * 0.96;
      drawCelThunderFloorHit(ctx, bx, floorY, unit * 0.34, 0.98);
      drawPreviewVolleyball(ctx, bx, by, ballR * 1.12, 0.6);
      break;
    }

    // ------------------------------------------------------------------------
    // ROW 1: AKIRA
    // ------------------------------------------------------------------------
    case 'akira_supernova': {
      const px = x + w * 0.3;
      const py = floorY - 2;
      const bx = x + w * 0.72;
      const by = y + h * 0.28;
      drawBespokeCharacterImpact(
        ctx,
        spec.impactId,
        bx,
        by,
        unit * 0.36,
        spec,
        0.98,
        -0.35,
        2
      );
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 0.92, 1, 'spike_swing', 0.36);
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.92, timeSec * 4);
      break;
    }

    case 'akira_eclipse_feint': {
      drawBoard07Net(ctx, x + 4, x + w - 4, y + h * 0.52, floorY);
      const px = x + w * 0.31;
      const py = floorY - 2;
      const bx = x + w * 0.66;
      const by = y + h * 0.34;
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 0.9, 1, 'spike_swing', 0.26);
      drawCelEclipseFeint(ctx, bx, by, ballR * 0.95, 0.96);
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.95, 0.3);
      break;
    }

    case 'akira_starburst_slash': {
      const px = x + w * 0.28;
      const py = floorY - 2;
      const bx = x + w * 0.84;
      const by = y + h * 0.25;
      fillLinePoints(px + 24 * scale, y + h * 0.44, bx, by, 18);
      drawSignatureBallTrail(ctx, 'akira', b07Xs, b07Ys, 18, timeSec * 5, ballR * 0.92, 1.0);
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 0.9, 1, 'spike_swing', 0.44);
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.92, timeSec * 5);
      break;
    }

    case 'akira_ember_drain': {
      const px = x + w * 0.34;
      const py = floorY - 2;
      ctx.save();
      ctx.translate(x + w * 0.14, floorY - 6);
      drawSoftDustCloud(ctx, 18 * scale, 0.92, 7, -1);
      ctx.restore();
      ctx.save();
      ctx.translate(x + w * 0.72, floorY - 8);
      drawSoftDustCloud(ctx, 26 * scale, 0.94, 15, 1);
      ctx.restore();
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 0.9, 1, 'receive', 0.45);
      // Drifting ember petals returning gently
      const embers: ReadonlyArray<[number, number, number, number]> = [
        [0.64, 0.42, 14, -0.5],
        [0.75, 0.32, 12, -0.3],
        [0.86, 0.39, 15, -0.6],
        [0.68, 0.56, 11, -0.2],
      ];
      for (let i = 0; i < embers.length; i++) {
        const [ex, ey, sz, rot] = embers[i];
        const drift = Math.sin(timeSec * 3 + i * 1.4) * 4 * scale;
        ctx.save();
        ctx.translate(x + w * ex + drift, y + h * ey - drift * 0.6);
        ctx.rotate(rot);
        drawCelParticle(ctx, 'petal', sz * scale, '#E63B32', '#FF9B35', '#5E1A18', 0.95, (i % 3) as 0 | 1 | 2);
        ctx.restore();
      }
      break;
    }

    // ------------------------------------------------------------------------
    // ROW 2: CELESTE
    // ------------------------------------------------------------------------
    case 'celeste_symphony': {
      const px = x + w * 0.5;
      const py = floorY + h * 0.12;
      const bx = x + w * 0.5;
      const by = y + h * 0.2;
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 1.08, 1, 'set', 0.36);
      // 2 golden 4-pt stars on fingertips
      ctx.save();
      ctx.translate(px - 26 * scale, by + 28 * scale);
      drawCelParticle(ctx, 'star', 20 * scale, '#FFF2A6', CEL_IVORY_CORE, '#75530A', 0.98, 0);
      ctx.restore();
      ctx.save();
      ctx.translate(px + 26 * scale, by + 28 * scale);
      drawCelParticle(ctx, 'star', 20 * scale, '#FFF2A6', CEL_IVORY_CORE, '#75530A', 0.98, 0);
      ctx.restore();
      // Floating eighth notes left & right
      const bob = Math.sin(timeSec * 4) * 3 * scale;
      ctx.save();
      ctx.translate(x + w * 0.22, y + h * 0.44 + bob);
      drawCelParticle(ctx, 'note', 22 * scale, '#C9B8FF', CEL_IVORY_CORE, '#43387A', 0.96, 1);
      ctx.restore();
      ctx.save();
      ctx.translate(x + w * 0.78, y + h * 0.44 - bob);
      drawCelParticle(ctx, 'note', 22 * scale, '#C9B8FF', CEL_IVORY_CORE, '#43387A', 0.96, 0);
      ctx.restore();
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.98, timeSec * 2);
      break;
    }

    case 'celeste_orbit_set': {
      const px = x + w * 0.24;
      const py = floorY + h * 0.08;
      const bx = x + w * 0.84;
      const by = y + h * 0.22;
      fillArcPoints(x + w * 0.22, y + h * 0.5, x + w * 0.48, y + h * 0.14, bx, by, 22);
      drawSignatureBallTrail(ctx, 'celeste', b07Xs, b07Ys, 22, timeSec * 4, ballR * 0.9, 1.0);
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 1.0, 1, 'set', 0.42);
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.9, timeSec * 2.5);
      break;
    }

    case 'celeste_skyball': {
      drawBoard07Net(ctx, x + 4, x + w - 4, y + h * 0.58, floorY);
      const bx = x + w * 0.5;
      const by = y + h * 0.22;
      // Full high symmetrical arch over net
      fillArcPoints(x + w * 0.14, y + h * 0.54, x + w * 0.5, y + h * 0.02, x + w * 0.86, y + h * 0.54, 24);
      drawSignatureBallTrail(ctx, 'celeste', b07Xs, b07Ys, 24, timeSec * 3.5, ballR * 0.86, 0.95);
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.9, timeSec * 2);
      break;
    }

    case 'celeste_stellar_touch': {
      const px = x + w * 0.3;
      const py = floorY + h * 0.06;
      const bx = x + w * 0.64;
      const by = y + h * 0.34;
      drawBespokeCharacterImpact(ctx, spec.impactId, bx, by, unit * 0.28, spec, 0.98, 0.12, 5);
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 1.02, 1, 'set', 0.5);
      ctx.save();
      ctx.translate(x + w * 0.86, y + h * 0.48);
      drawCelParticle(ctx, 'note', 20 * scale, '#E8A8FF', CEL_IVORY_CORE, '#43387A', 0.95, 0);
      ctx.restore();
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.96, timeSec * 3);
      break;
    }

    // ------------------------------------------------------------------------
    // ROW 3: VALKYRIE
    // ------------------------------------------------------------------------
    case 'valkyrie_aegis_build': {
      drawBoard07Net(ctx, x + 4, x + w - 4, y + h * 0.48, floorY);
      const px = x + w * 0.24;
      const py = floorY + h * 0.08;
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 1.04, 1, 'block', 0.35);
      drawCelPolarisHexShield(ctx, x + w * 0.66, y + h * 0.44, 18 * scale, 'build', 0.96, 0.85);
      break;
    }

    case 'valkyrie_polaris_lock': {
      drawBoard07Net(ctx, x + 4, x + w - 4, y + h * 0.48, floorY);
      const px = x + w * 0.24;
      const py = floorY + h * 0.08;
      const bx = x + w * 0.66;
      const by = y + h * 0.34;
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 1.04, 1, 'block', 0.4);
      drawCelPolarisHexShield(ctx, x + w * 0.66, y + h * 0.44, 18 * scale, 'lock', 0.98, 1.0);
      ctx.save();
      ctx.translate(bx, by);
      drawSoftContactTicks(ctx, ballR * 1.45, 0.94, 'block_stop');
      ctx.restore();
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.92, 0.2);
      break;
    }

    case 'valkyrie_rebound': {
      drawBoard07Net(ctx, x + 4, x + w - 4, y + h * 0.48, floorY);
      const px = x + w * 0.24;
      const py = floorY + h * 0.08;
      const bx = x + w * 0.8;
      const by = y + h * 0.72;
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 1.04, 1, 'block', 0.48);
      drawCelPolarisHexShield(ctx, x + w * 0.64, y + h * 0.44, 18 * scale, 'rebound', 0.96, 1.0);
      fillLinePoints(x + w * 0.64, y + h * 0.46, bx, by, 14);
      drawSignatureBallTrail(ctx, 'valkyrie', b07Xs, b07Ys, 14, timeSec * 6, ballR * 0.84, 0.9);
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.86, timeSec * 5);
      break;
    }

    case 'valkyrie_shield_drain': {
      drawBoard07Net(ctx, x + 4, x + w - 4, y + h * 0.48, floorY);
      const px = x + w * 0.24;
      const py = floorY + h * 0.08;
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 1.04, 1, 'block', 0.6);
      drawCelPolarisHexShield(ctx, x + w * 0.66, y + h * 0.44, 18 * scale, 'drain', 0.92, 0.35);
      break;
    }

    // ------------------------------------------------------------------------
    // ROW 4: NC_NHAN (SS)
    // ------------------------------------------------------------------------
    case 'nc_nhan_silent_pressure': {
      const px = x + w * 0.26;
      const py = floorY - 2;
      const sweep = 0.75 + Math.sin(cycleNorm * Math.PI) * 0.25;
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 0.92, 1, 'receive', 0.38);
      drawCelSilentPressureSlash(
        ctx,
        x + w * 0.44,
        x + w * (0.48 + 0.4 * sweep),
        floorY,
        0.96,
        scale * 0.95
      );
      break;
    }

    case 'nc_nhan_phantom_gust': {
      const px = x + w * 0.66;
      const py = floorY - 2;
      // 2 wine-maroon afterimage silhouettes behind runner
      for (let g = 2; g >= 1; g--) {
        ctx.save();
        ctx.globalAlpha = g === 2 ? 0.22 : 0.36;
        drawRigActor(
          ctx,
          actorChar,
          rig,
          px - g * 34 * scale,
          py,
          charScale * 0.92,
          1,
          'run',
          0.3 - g * 0.08
        );
        ctx.restore();
      }
      // Horizontal crimson-white dash slash across waist
      drawCelSilentPressureSlash(
        ctx,
        x + w * 0.14,
        x + w * 0.72,
        floorY - 46 * charScale,
        0.94,
        scale * 0.85
      );
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 0.92, 1, 'run', 0.44);
      break;
    }

    case 'nc_nhan_red_overdrive': {
      const px = x + w * 0.5;
      const py = floorY + h * 0.24;
      drawCelRedOverdriveFrame(ctx, px, y + h * 0.56, w * 0.34, h * 0.34, 0.98, timeSec);
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 1.32, 1, 'run', 0.48);
      break;
    }

    case 'nc_nhan_crimson_invert': {
      const bx = x + w * 0.78;
      const by = y + h * 0.24;
      // Authentic Board 07 SS Crimson Invert full backdrop & burst
      ctx.save();
      ctx.translate(x, y);
      drawSoftImpactFrame(ctx, w, h, 'crimson_invert', bx - x, by - y, true);
      ctx.restore();

      // High-contrast silhouette character striking ball
      const px = x + w * 0.34;
      const py = floorY + h * 0.14;
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 1.15, 1, 'spike_swing', 0.42);
      // Crisp ball drawn on top of impact frame
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.96, 0.2);
      break;
    }

    // ------------------------------------------------------------------------
    // ROW 5: CN_NGHIEM (SS)
    // ------------------------------------------------------------------------
    case 'cn_nghiem_sweet_spot': {
      const px = x + w * 0.5;
      const py = floorY + h * 0.14;
      const bx = x + w * 0.5;
      const by = y + h * 0.21;
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 1.08, 1, 'set', 0.35);
      drawCelSweetSpotBrackets(ctx, bx, by, ballR * 1.08, 0.98, timeSec);
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.96, timeSec * 2);
      break;
    }

    case 'cn_nghiem_kitten_dump': {
      drawBoard07Net(ctx, x + 4, x + w - 4, y + h * 0.56, floorY);
      const px = x + w * 0.34;
      const py = floorY + h * 0.08;
      const bx = x + w * 0.82;
      const by = y + h * 0.44;
      // Pink-lavender fake-set ghost silhouette lingering slightly behind & higher
      drawCelKittenDumpGhost(ctx, px + 16 * scale, py - 42 * charScale, 1, charScale * 0.95, 0.94);
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 1.02, 1, 'set', 0.5);
      ctx.save();
      ctx.translate(bx, by);
      drawSoftContactTicks(ctx, ballR * 1.38, 0.92, 'normal_spike');
      ctx.restore();
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.92, 0.3);
      break;
    }

    case 'cn_nghiem_chaos_float': {
      const bx = x + w * 0.82;
      const by = y + h * 0.48;
      drawCelChaosFloatWake(ctx, x + w * 0.28, bx - ballR * 0.7, by, 14 * scale, 0.98, timeSec);
      drawPreviewVolleyball(ctx, bx, by, ballR * 1.02, timeSec * 4);
      break;
    }

    case 'cn_nghiem_prism_glitch': {
      const bx = x + w * 0.82;
      const by = y + h * 0.24;
      ctx.save();
      ctx.translate(x, y);
      drawSoftImpactFrame(ctx, w, h, 'prism_glitch', bx - x, by - y, true);
      ctx.restore();

      const px = x + w * 0.36;
      const py = floorY + h * 0.14;
      drawRigActor(ctx, actorChar, rig, px, py, charScale * 1.15, 1, 'spike_swing', 0.42);
      drawPreviewVolleyball(ctx, bx, by, ballR * 0.96, 0.2);
      break;
    }
  }

  ctx.restore();
}

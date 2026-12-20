// 25 Base Volleyball VFX (Soft Color) procedural anime/manga Canvas 2D renderer and catalog.
// Strictly 100% vector Canvas 2D (zero external images, zero ctx.shadowBlur, Zero-GC draw helpers).

import type { FloorInteractionKind, GroundDecalKind } from '../effects';

export type BaseVfxId =
  | '01_normal_floor'
  | '02_hard_floor'
  | '03_skill_floor'
  | '04_power_serve'
  | '05_receive'
  | '06_set'
  | '07_block_contact'
  | '08_net_touch'
  | '09_score'
  | '10_perfect_spike'
  | '11_good_spike'
  | '12_normal_spike'
  | '13_shield_break_1'
  | '14_shield_break_2'
  | '15_shield_break_3'
  | '16_block'
  | '17_kill_block'
  | '18_ground_decals'
  | '19_floor_interactions'
  | '20_float_serve'
  | '21_speed_lines'
  | '22_impact_bw'
  | '23_impact_invert'
  | '24_impact_glitch'
  | '25_callouts_cinema';

export type BaseVfxGroupId =
  | 'floor_court'
  | 'touch_rally'
  | 'spikes_blocks'
  | 'shield_breaks'
  | 'cinema_frames';

export type BaseSoftParticleKind =
  | 'soft_floor_ring'
  | 'soft_dust_cloud'
  | 'soft_floor_crack'
  | 'soft_fan_burst'
  | 'soft_motion_streak'
  | 'soft_contact_ticks'
  | 'soft_set_halo'
  | 'soft_score_pillar'
  | 'soft_shield_shard'
  | 'soft_float_ribbon'
  | 'soft_floor_splash';

export type BaseVfxSceneKind =
  | 'ball_floor'
  | 'power_serve'
  | 'receive'
  | 'set'
  | 'block_net'
  | 'net_touch'
  | 'score'
  | 'spike'
  | 'shield_break'
  | 'ground_decals'
  | 'floor_interactions'
  | 'float_serve'
  | 'speed_lines'
  | 'impact_frame'
  | 'callouts_cinema';

export interface BaseVfxCatalogEntry {
  id: BaseVfxId;
  number: string;
  enTitle: string;
  viTitle: string;
  group: BaseVfxGroupId;
  scene: BaseVfxSceneKind;
  description: string;
  calloutText?: string;
}

export const SOFT_COLOR_PALETTE = {
  coreWhite: '#FFFDF6',
  creamFill: '#FFF7E4',
  softGold: '#FCE9A6',
  goldShade: '#E8CA72',
  dustLight: '#F3E7D3',
  dustShade: '#D7C0A0',
  ink: '#3A2A2A',
  deepInk: '#171313',
  pureWhite: '#FFFFFF',
  pureBlack: '#0C0B0B',
  plateBg: '#231E1C',
  plateBorder: '#FFF9EB',
  scorchCore: '#3E2E26',
  scorchEdge: '#5B4539',
  frostFill: '#F7F8F5',
  frostShade: '#DDE5E6',
  skidMark: '#8A6342',
} as const;

export const BASE_VFX_GROUPS: ReadonlyArray<{ id: BaseVfxGroupId; label: string }> = [
  { id: 'floor_court', label: 'Sân & Mặt Đất' },
  { id: 'touch_rally', label: 'Phát, Đỡ, Chuyền & Lưới' },
  { id: 'spikes_blocks', label: 'Đập & Chắn Bóng' },
  { id: 'shield_breaks', label: 'Phá Giáp 3 Cấp' },
  { id: 'cinema_frames', label: 'Cinema & Khung Va Chạm' },
];

export const BASE_VFX_CATALOG: ReadonlyArray<BaseVfxCatalogEntry> = [
  {
    id: '01_normal_floor',
    number: '01',
    enTitle: 'NORMAL FLOOR',
    viTitle: 'Bóng Chạm Sàn Nhẹ',
    group: 'floor_court',
    scene: 'ball_floor',
    description: '1 vòng trắng phối cảnh mở rộng + 2 cụm bụi cát ấm cuộn sang hai bên.',
  },
  {
    id: '02_hard_floor',
    number: '02',
    enTitle: 'HARD FLOOR',
    viTitle: 'Bóng Đập Sàn Mạnh',
    group: 'floor_court',
    scene: 'ball_floor',
    description: '2 vòng trắng đứt đoạn đồng tâm + vết nứt sàn nâu tối + 2 cột bụi cát lớn.',
  },
  {
    id: '03_skill_floor',
    number: '03',
    enTitle: 'SKILL FLOOR',
    viTitle: 'Bóng Tuyệt Kỹ Đập Sàn',
    group: 'floor_court',
    scene: 'ball_floor',
    description: 'Quạt gai trắng kem bùng lên phía sau bóng + mạng nứt sâu + bụi dày đặc.',
  },
  {
    id: '04_power_serve',
    number: '04',
    enTitle: 'POWER SERVE',
    viTitle: 'Phát Bóng Uy Lực',
    group: 'touch_rally',
    scene: 'power_serve',
    description: 'Chớp sao trắng gọn ở tay phát + 3–4 vệt tốc độ trắng thon kéo dài sau bóng.',
  },
  {
    id: '05_receive',
    number: '05',
    enTitle: 'RECEIVE',
    viTitle: 'Đỡ Bóng Bước 1',
    group: 'touch_rally',
    scene: 'receive',
    description: 'Cụm bụi nhỏ ở gót chân trụ + 2–3 vòng rung cong trắng ôm sát bóng.',
  },
  {
    id: '06_set',
    number: '06',
    enTitle: 'SET',
    viTitle: 'Chuyền Hai',
    group: 'touch_rally',
    scene: 'set',
    description: '1 vòng elip trắng thanh thoát phía trên tay chuyền + 2 ngôi sao 4 cánh hai bên.',
  },
  {
    id: '07_block_contact',
    number: '07',
    enTitle: 'BLOCK CONTACT',
    viTitle: 'Chạm Tay Chắn',
    group: 'spikes_blocks',
    scene: 'block_net',
    description: '2 chùm tia tiếp xúc sắc nhọn đối xứng hai bên tay chắn và bóng trên mép lưới.',
  },
  {
    id: '08_net_touch',
    number: '08',
    enTitle: 'NET TOUCH',
    viTitle: 'Bóng Chạm Lưới',
    group: 'touch_rally',
    scene: 'net_touch',
    description: 'Cặp gạch rung cong hai bên bóng + 3 tia bật trắng hướng lên trên mép lưới.',
  },
  {
    id: '09_score',
    number: '09',
    enTitle: 'SCORE',
    viTitle: 'Ghi Điểm / ACE!',
    group: 'cinema_frames',
    scene: 'score',
    description: 'Cột sáng trắng bắn thẳng từ điểm rơi + tia vàng nhạt tỏa quanh chữ ACE! nghiêng.',
    calloutText: 'ACE!',
  },
  {
    id: '10_perfect_spike',
    number: '10',
    enTitle: 'PERFECT SPIKE',
    viTitle: 'Đập Hoàn Hảo',
    group: 'spikes_blocks',
    scene: 'spike',
    description: 'Chớp sao manga trắng kem cỡ lớn + tia cắt + bảng PERFECT! nghiêng.',
    calloutText: 'PERFECT!',
  },
  {
    id: '11_good_spike',
    number: '11',
    enTitle: 'GOOD SPIKE',
    viTitle: 'Đập Tốt',
    group: 'spikes_blocks',
    scene: 'spike',
    description: 'Chớp sao định hướng vừa phải + 2–3 vệt lực phóng tới + bảng GOOD.',
    calloutText: 'GOOD',
  },
  {
    id: '12_normal_spike',
    number: '12',
    enTitle: 'NORMAL SPIKE',
    viTitle: 'Đập Thường',
    group: 'spikes_blocks',
    scene: 'spike',
    description: '4–5 tia xung ngắn sạch quanh bóng, gọn mắt và không kèm bảng chữ.',
  },
  {
    id: '13_shield_break_1',
    number: '13',
    enTitle: 'SHIELD BREAK I',
    viTitle: 'Phá Giáp Cấp I',
    group: 'shield_breaks',
    scene: 'shield_break',
    description: '3–4 tia nứt trắng bật ra từ tay đỡ + bụi gót chân + bảng SHIELD BREAK!.',
    calloutText: 'SHIELD BREAK!',
  },
  {
    id: '14_shield_break_2',
    number: '14',
    enTitle: 'SHIELD BREAK II',
    viTitle: 'Phá Giáp Cấp II',
    group: 'shield_breaks',
    scene: 'shield_break',
    description: 'Chớp gai trắng + 5–6 mảnh kính đa giác viền nâu văng ra + bảng GUARD SHATTERED!.',
    calloutText: 'GUARD SHATTERED!',
  },
  {
    id: '15_shield_break_3',
    number: '15',
    enTitle: 'SHIELD BREAK III',
    viTitle: 'Phá Giáp Cấp III',
    group: 'shield_breaks',
    scene: 'shield_break',
    description: 'Chớp trắng lớn trộn gai mực đen tương phản + mảnh vỡ nảy sàn + bảng GUARD COLLAPSE!.',
    calloutText: 'GUARD COLLAPSE!',
  },
  {
    id: '16_block',
    number: '16',
    enTitle: 'BLOCK',
    viTitle: 'Chắn Bóng Thường',
    group: 'spikes_blocks',
    scene: 'block_net',
    description: '2 gạch dừng dọc trên tay chắn + 1 vệt đẩy bóng bật hướng ra ngoài.',
  },
  {
    id: '17_kill_block',
    number: '17',
    enTitle: 'KILL BLOCK',
    viTitle: 'Chắn Sập Sàn',
    group: 'spikes_blocks',
    scene: 'block_net',
    description: 'Chớp sao lớn ở tay chắn + chùm vệt dội chéo xuống sàn + quạt bật sàn + SHUT DOWN!.',
    calloutText: 'SHUT DOWN!',
  },
  {
    id: '18_ground_decals',
    number: '18',
    enTitle: 'GROUND DECALS',
    viTitle: '4 Dấu Ấn Mặt Sân',
    group: 'floor_court',
    scene: 'ground_decals',
    description: '4 dấu ấn phối cảnh trên sàn gỗ: SCORCH (cháy), FROST (băng), WIND (xoáy), CRACK (nứt).',
  },
  {
    id: '19_floor_interactions',
    number: '19',
    enTitle: 'FLOOR INTERACTIONS',
    viTitle: '5 Tương Tác Bước Chân',
    group: 'floor_court',
    scene: 'floor_interactions',
    description: 'Bộ 5 hiệu ứng sàn: TURN (đổi hướng), JUMP (bật nhảy), LAND (tiếp đất), DIVE (cứu bóng), SLAM (đập sàn).',
  },
  {
    id: '20_float_serve',
    number: '20',
    enTitle: 'FLOAT SERVE',
    viTitle: 'Phát Bóng Lắc',
    group: 'touch_rally',
    scene: 'float_serve',
    description: '2–3 dải gió uốn sóng hình sin màu trắng kem trôi mềm sau quả bóng.',
  },
  {
    id: '21_speed_lines',
    number: '21',
    enTitle: 'SPEED LINES',
    viTitle: 'Đường Tốc Độ Manga',
    group: 'cinema_frames',
    scene: 'speed_lines',
    description: 'Các nêm tốc độ trắng và nét mực nâu tối tụ tâm từ 4 cạnh vào quả bóng.',
  },
  {
    id: '22_impact_bw',
    number: '22',
    enTitle: 'IMPACT FRAME / B&W',
    viTitle: 'Khung Va Chạm Trắng Đen',
    group: 'cinema_frames',
    scene: 'impact_frame',
    description: 'Nền trắng chói 1–2 khung với chùm gai mực đen sắc tại tâm va chạm.',
  },
  {
    id: '23_impact_invert',
    number: '23',
    enTitle: 'IMPACT FRAME / INVERT',
    viTitle: 'Khung Va Chạm Đảo Màu',
    group: 'cinema_frames',
    scene: 'impact_frame',
    description: 'Nền đen tuyền 1–2 khung với chùm gai trắng sắc rực tại điểm đập bóng.',
  },
  {
    id: '24_impact_glitch',
    number: '24',
    enTitle: 'IMPACT FRAME / GLITCH',
    viTitle: 'Khung Va Chạm Nhiễu Ngang',
    group: 'cinema_frames',
    scene: 'impact_frame',
    description: 'Nền đen với các dải xé ngang trắng và chớp va chạm lệch pha kiểu anime.',
  },
  {
    id: '25_callouts_cinema',
    number: '25',
    enTitle: 'CALLOUTS / CINEMA',
    viTitle: 'Bảng Chữ & Thanh Cinema',
    group: 'cinema_frames',
    scene: 'callouts_cinema',
    description: 'Thanh đen điện ảnh trên/dưới cùng cụm bảng chữ nghiêng PERFECT! · ACE! · BLOCK!.',
    calloutText: 'PERFECT!',
  },
];

export const BASE_VFX_BY_ID: Readonly<Record<BaseVfxId, BaseVfxCatalogEntry>> = BASE_VFX_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BaseVfxId, BaseVfxCatalogEntry>
);

// Deterministic pseudo-random helper in [0, 1) without allocating objects.
function hash01(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * 01 / 02 / 19 SLAM: Perspective warm-white floor ring with dark-brown anime ink hairline.
 * `brokenSegments > 0` draws crisp broken arc segments matching 02 HARD FLOOR.
 */
export function drawSoftFloorRing(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  alpha: number,
  brokenSegments: number = 0,
  lineWidth: number = 3.2
): void {
  if (alpha <= 0.01 || rx <= 1 || ry <= 0.5) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawRingPath = () => {
    ctx.beginPath();
    if (brokenSegments <= 0) {
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    } else {
      const step = (Math.PI * 2) / brokenSegments;
      const gap = step * 0.24;
      for (let i = 0; i < brokenSegments; i++) {
        const a0 = i * step + gap * 0.5;
        const a1 = (i + 1) * step - gap * 0.5;
        ctx.moveTo(Math.cos(a0) * rx, Math.sin(a0) * ry);
        ctx.ellipse(0, 0, rx, ry, 0, a0, a1);
      }
    }
  };

  // Subtle ink rim under the bright warm-white band for readability on bright wood floor
  drawRingPath();
  ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
  ctx.lineWidth = lineWidth + 2.2;
  ctx.stroke();

  drawRingPath();
  ctx.strokeStyle = SOFT_COLOR_PALETTE.coreWhite;
  ctx.lineWidth = lineWidth;
  ctx.stroke();

  ctx.restore();
}

/**
 * 01 / 02 / 03 / 05 / 13-15 / 19: Cel-shaded 2-tier puffy sand-beige anime dust cloud
 * with crisp #3A2A2A outline and flat underside shade.
 */
export function drawSoftDustCloud(
  ctx: CanvasRenderingContext2D,
  radius: number,
  alpha: number,
  seed: number = 1,
  dirX: number = 1
): void {
  if (alpha <= 0.01 || radius <= 1.2) return;
  const s = dirX >= 0 ? 1 : -1;
  const wobble = (hash01(seed + 3) - 0.5) * 0.16;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.scale(s, 1);

  // Build organic 4-lobe anime puff silhouette (wider flat bottom, curled upper plume)
  const r = radius;
  ctx.beginPath();
  ctx.moveTo(-r * 1.12, r * 0.36);
  ctx.quadraticCurveTo(-r * 1.25, -r * 0.14, -r * 0.62, -r * (0.28 + wobble));
  ctx.quadraticCurveTo(-r * 0.38, -r * 0.94, r * 0.22, -r * 0.72);
  ctx.quadraticCurveTo(r * 0.94, -r * (0.86 - wobble), r * 1.18, -r * 0.14);
  ctx.quadraticCurveTo(r * 1.32, r * 0.34, r * 0.84, r * 0.44);
  ctx.quadraticCurveTo(0, r * 0.52, -r * 1.12, r * 0.36);
  ctx.closePath();

  // Tier 1: Warm sunlit sand-beige body
  ctx.fillStyle = SOFT_COLOR_PALETTE.dustLight;
  ctx.fill();

  // Tier 2: Cel-shaded bottom shadow crescent
  ctx.save();
  ctx.clip();
  ctx.fillStyle = SOFT_COLOR_PALETTE.dustShade;
  ctx.beginPath();
  ctx.ellipse(r * 0.05, r * 0.38, r * 1.35, r * 0.36, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp dark-brown anime line art
  ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
  ctx.lineWidth = Math.max(1.3, Math.min(2.2, r * 0.12));
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Inner curl contour line for authentic manga puff depth
  ctx.beginPath();
  ctx.arc(r * 0.18, -r * 0.08, r * 0.34, 0.35, 2.35);
  ctx.lineWidth = Math.max(1.0, r * 0.08);
  ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
  ctx.globalAlpha = alpha * 0.68;
  ctx.stroke();

  ctx.restore();
}

/**
 * 02 HARD FLOOR / 03 SKILL FLOOR: Sharp dark-brown radiating perspective floor cracks.
 */
export function drawSoftFloorCrack(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  branches: number,
  alpha: number,
  seed: number = 7,
  heavy: boolean = false
): void {
  if (alpha <= 0.01 || rx <= 2) return;
  const count = Math.max(4, Math.min(10, Math.round(branches)));

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';

  for (let i = 0; i < count; i++) {
    const baseAngle = (i / count) * Math.PI * 2 + (hash01(seed + i * 7) - 0.5) * 0.38;
    const reach = (0.72 + hash01(seed + i * 13) * 0.38) * (heavy ? 1.15 : 0.94);
    const midFrac = 0.42 + hash01(seed + i * 19) * 0.18;
    const kink = (hash01(seed + i * 29) - 0.5) * 0.34;

    const x0 = Math.cos(baseAngle) * rx * 0.12;
    const y0 = Math.sin(baseAngle) * ry * 0.12;
    const xm = Math.cos(baseAngle + kink) * rx * reach * midFrac;
    const ym = Math.sin(baseAngle + kink) * ry * reach * midFrac;
    const x1 = Math.cos(baseAngle - kink * 0.45) * rx * reach;
    const y1 = Math.sin(baseAngle - kink * 0.45) * ry * reach;

    // Subtle warm-white fissure highlight edge
    ctx.strokeStyle = SOFT_COLOR_PALETTE.creamFill;
    ctx.lineWidth = heavy ? 3.2 : 2.1;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 1);
    ctx.lineTo(xm, ym + 1);
    ctx.lineTo(x1, y1 + 0.8);
    ctx.stroke();

    // Primary jagged dark-brown fissure
    ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
    ctx.lineWidth = heavy ? 2.6 : 1.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(xm, ym);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Secondary fork branch on heavy/skill impacts
    if (heavy || i % 2 === 0) {
      const forkAngle = baseAngle + (i % 2 === 0 ? 0.52 : -0.52);
      const xf = xm + Math.cos(forkAngle) * rx * reach * 0.36;
      const yf = ym + Math.sin(forkAngle) * ry * reach * 0.36;
      ctx.lineWidth = heavy ? 1.7 : 1.25;
      ctx.beginPath();
      ctx.moveTo(xm, ym);
      ctx.lineTo(xf, yf);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * 03 SKILL FLOOR (upward fan) / 04 POWER SERVE / 10 PERFECT SPIKE / 11 GOOD SPIKE /
 * 14 SHIELD BREAK II / 15 SHIELD BREAK III (white + dark-ink spikes) / 17 KILL BLOCK.
 */
export function drawSoftFanBurst(
  ctx: CanvasRenderingContext2D,
  radius: number,
  rays: number,
  alpha: number,
  seed: number = 11,
  mode: 'full' | 'upward_fan' | 'directional' | 'dark_collapse' = 'full',
  accentColor: string = SOFT_COLOR_PALETTE.coreWhite
): void {
  if (alpha <= 0.01 || radius <= 2) return;
  const count = Math.max(5, Math.min(16, Math.round(rays)));

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'round';

  if (mode === 'upward_fan') {
    // 03 SKILL FLOOR: dramatic upward spiky white-cream fan rising from hardwood floor
    const fanRays = Math.max(7, count);
    ctx.beginPath();
    ctx.moveTo(-radius * 0.72, 2);
    for (let i = 0; i < fanRays; i++) {
      const frac = i / (fanRays - 1);
      // Angle sweeps from -168 deg (left-up) to -12 deg (right-up)
      const tipAngle = -Math.PI * (0.93 - frac * 0.86);
      const centerBoost = 1 - Math.abs(frac - 0.5) * 0.55;
      const jitter = 0.84 + hash01(seed + i * 17) * 0.32;
      const outerR = radius * centerBoost * jitter * 1.18;
      const tipX = Math.cos(tipAngle) * outerR;
      const tipY = Math.sin(tipAngle) * outerR;
      ctx.lineTo(tipX, tipY);

      if (i < fanRays - 1) {
        const nextFrac = (i + 0.5) / (fanRays - 1);
        const valleyAngle = -Math.PI * (0.93 - nextFrac * 0.86);
        const valleyR = radius * (0.28 + centerBoost * 0.14);
        ctx.lineTo(Math.cos(valleyAngle) * valleyR, Math.sin(valleyAngle) * valleyR);
      }
    }
    ctx.lineTo(radius * 0.72, 2);
    ctx.closePath();

    ctx.fillStyle = accentColor;
    ctx.fill();
    ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Inner bright warm core flash
    ctx.beginPath();
    ctx.arc(0, -radius * 0.08, radius * 0.28, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = SOFT_COLOR_PALETTE.pureWhite;
    ctx.fill();
    ctx.restore();
    return;
  }

  // Build jagged irregular anime starburst polygon
  ctx.beginPath();
  for (let i = 0; i < count * 2; i++) {
    const isTip = i % 2 === 0;
    const baseAngle = (i / (count * 2)) * Math.PI * 2;
    let rMult = isTip
      ? 0.78 + hash01(seed + i * 13) * 0.42
      : 0.24 + hash01(seed + i * 7) * 0.16;
    if (mode === 'directional' && isTip) {
      // Elongate forward along +X axis
      const forward = Math.cos(baseAngle);
      rMult *= forward > 0.25 ? 1.32 : 0.72;
    }
    const r = radius * rMult;
    const px = Math.cos(baseAngle) * r;
    const py = Math.sin(baseAngle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.fillStyle = accentColor;
  ctx.fill();
  ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
  ctx.lineWidth = Math.max(1.5, Math.min(2.4, radius * 0.04));
  ctx.stroke();

  // For 15 SHIELD BREAK III ('dark_collapse'): overlay dramatic contrasting black ink spikes!
  if (mode === 'dark_collapse') {
    const darkSpikes = 7;
    ctx.fillStyle = SOFT_COLOR_PALETTE.deepInk;
    for (let k = 0; k < darkSpikes; k++) {
      const a = (k / darkSpikes) * Math.PI * 2 + 0.24 + (hash01(seed + k * 23) - 0.5) * 0.2;
      const tipR = radius * (1.02 + hash01(seed + k * 31) * 0.38);
      const baseR = radius * 0.16;
      const halfSpread = 0.135;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * tipR, Math.sin(a) * tipR);
      ctx.lineTo(Math.cos(a - halfSpread) * baseR, Math.sin(a - halfSpread) * baseR);
      ctx.lineTo(Math.cos(a + halfSpread) * baseR, Math.sin(a + halfSpread) * baseR);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Crisp inner white core accent
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = SOFT_COLOR_PALETTE.pureWhite;
  ctx.fill();

  ctx.restore();
}

/**
 * 04 POWER SERVE / 11 GOOD SPIKE / 16 BLOCK / 17 KILL BLOCK:
 * Tapered parallel white-cream anime motion streaks with crisp #3A2A2A hairline outline.
 */
export function drawSoftMotionStreak(
  ctx: CanvasRenderingContext2D,
  length: number,
  width: number,
  alpha: number,
  streakCount: number = 1
): void {
  if (alpha <= 0.01 || length <= 3) return;
  const n = Math.max(1, Math.min(4, Math.round(streakCount)));

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';

  for (let i = 0; i < n; i++) {
    const offsetIndex = i - (n - 1) * 0.5;
    const yOff = offsetIndex * (width * 1.45);
    const lenScale = 1 - Math.abs(offsetIndex) * 0.16;
    const l = length * lenScale;
    const w = Math.max(2.0, width * (1 - Math.abs(offsetIndex) * 0.18));

    ctx.beginPath();
    ctx.moveTo(l * 0.5, yOff);
    ctx.quadraticCurveTo(0, yOff - w * 0.55, -l * 0.5, yOff - w * 0.08);
    ctx.lineTo(-l * 0.5, yOff + w * 0.08);
    ctx.quadraticCurveTo(0, yOff + w * 0.55, l * 0.5, yOff);
    ctx.closePath();

    ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
    ctx.fill();
    ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
    ctx.lineWidth = 1.35;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 05 RECEIVE / 07 BLOCK CONTACT / 08 NET TOUCH / 12 NORMAL SPIKE /
 * 13 SHIELD BREAK I / 16 BLOCK / 19 JUMP:
 * Crisp anime manga impact ticks, vibration arcs, and radial shock dashes.
 */
export function drawSoftContactTicks(
  ctx: CanvasRenderingContext2D,
  radius: number,
  alpha: number,
  variant:
    | 'receive_arcs'
    | 'block_flank'
    | 'net_touch'
    | 'normal_spike'
    | 'shield_ticks'
    | 'block_stop'
    | 'jump_ticks'
): void {
  if (alpha <= 0.01 || radius <= 2) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawOutlinedStroke = (drawFn: () => void, width: number) => {
    ctx.beginPath();
    drawFn();
    ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
    ctx.lineWidth = width + 2.2;
    ctx.stroke();

    ctx.beginPath();
    drawFn();
    ctx.strokeStyle = SOFT_COLOR_PALETTE.coreWhite;
    ctx.lineWidth = width;
    ctx.stroke();
  };

  if (variant === 'receive_arcs') {
    // 05 RECEIVE: 2 curved vibration arcs hugging the ball + 2 tiny shock ticks
    drawOutlinedStroke(() => {
      ctx.arc(0, 0, radius * 0.92, -0.78, 0.42);
    }, 2.4);
    drawOutlinedStroke(() => {
      ctx.arc(0, 0, radius * 1.18, -0.52, 0.25);
    }, 1.8);
    drawOutlinedStroke(() => {
      ctx.moveTo(radius * 0.72, -radius * 0.78);
      ctx.lineTo(radius * 1.12, -radius * 1.12);
      ctx.moveTo(radius * 0.92, -radius * 0.42);
      ctx.lineTo(radius * 1.32, -radius * 0.56);
    }, 2.0);
  } else if (variant === 'block_flank') {
    // 07 BLOCK CONTACT: symmetric sharp flanking burst ticks on both left & right of hands
    for (const side of [-1, 1] as const) {
      drawOutlinedStroke(() => {
        for (let k = -1; k <= 1; k++) {
          const a = (side === 1 ? 0 : Math.PI) + k * 0.34;
          const r0 = radius * 0.58;
          const r1 = radius * (k === 0 ? 1.24 : 1.02);
          ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        }
      }, 2.4);
    }
  } else if (variant === 'net_touch') {
    // 08 NET TOUCH: 2 pairs of curved side vibration ticks + 3 upward impact ticks above net tape
    drawOutlinedStroke(() => {
      ctx.arc(0, 0, radius * 0.84, Math.PI * 0.78, Math.PI * 1.18);
      ctx.moveTo(Math.cos(-0.2) * radius * 0.84, Math.sin(-0.2) * radius * 0.84);
      ctx.arc(0, 0, radius * 0.84, -0.2, 0.22);
    }, 2.0);
    drawOutlinedStroke(() => {
      const angles = [-Math.PI * 0.68, -Math.PI * 0.5, -Math.PI * 0.32];
      for (let i = 0; i < angles.length; i++) {
        const a = angles[i];
        const r0 = radius * 0.72;
        const r1 = radius * (i === 1 ? 1.32 : 1.16);
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      }
    }, 2.6);
  } else if (variant === 'normal_spike') {
    // 12 NORMAL SPIKE: clean minimal 5 radial shock ticks around ball
    drawOutlinedStroke(() => {
      const angles = [-2.2, -1.45, -0.55, 0.15, 0.95];
      for (let i = 0; i < angles.length; i++) {
        const a = angles[i];
        const r0 = radius * 0.62;
        const r1 = radius * (i % 2 === 0 ? 1.18 : 0.98);
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      }
    }, 2.4);
  } else if (variant === 'shield_ticks') {
    // 13 SHIELD BREAK I: 4 sharp wedge shock spikes bursting outward from forearms
    for (let i = 0; i < 4; i++) {
      const a = -0.95 + i * 0.52;
      const r0 = radius * 0.42;
      const r1 = radius * (i === 1 || i === 2 ? 1.32 : 1.04);
      const perp = a + Math.PI * 0.5;
      const w = 3.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1 + Math.cos(perp) * w, Math.sin(a) * r1 + Math.sin(perp) * w);
      ctx.lineTo(Math.cos(a) * r1 - Math.cos(perp) * w, Math.sin(a) * r1 - Math.sin(perp) * w);
      ctx.closePath();
      ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
      ctx.fill();
      ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  } else if (variant === 'block_stop') {
    // 16 BLOCK: 2 short crisp vertical stop-ticks above blocker's hands
    drawOutlinedStroke(() => {
      ctx.moveTo(-radius * 0.24, -radius * 0.35);
      ctx.lineTo(-radius * 0.32, -radius * 0.95);
      ctx.moveTo(radius * 0.18, -radius * 0.4);
      ctx.lineTo(radius * 0.24, -radius * 1.0);
    }, 2.8);
  } else if (variant === 'jump_ticks') {
    // 19 JUMP: 3 crisp vertical takeoff lines under jumping shoes
    drawOutlinedStroke(() => {
      ctx.moveTo(-radius * 0.42, 0);
      ctx.lineTo(-radius * 0.46, -radius * 0.65);
      ctx.moveTo(0, radius * 0.08);
      ctx.lineTo(0, -radius * 0.82);
      ctx.moveTo(radius * 0.42, 0);
      ctx.lineTo(radius * 0.46, -radius * 0.65);
    }, 2.4);
  }

  ctx.restore();
}

/**
 * 06 SET: Clean floating white horizontal ellipse ring under ball + twin 4-point diamond sparkles.
 */
export function drawSoftSetHalo(
  ctx: CanvasRenderingContext2D,
  rx: number,
  alpha: number
): void {
  if (alpha <= 0.01 || rx <= 2) return;
  const ry = rx * 0.28;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Crisp floating ring
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
  ctx.lineWidth = 4.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = SOFT_COLOR_PALETTE.coreWhite;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Twin flanking 4-point anime sparkles
  const drawSparkle = (sx: number, sy: number, s: number) => {
    ctx.beginPath();
    ctx.moveTo(sx, sy - s);
    ctx.quadraticCurveTo(sx, sy, sx + s * 0.85, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy + s);
    ctx.quadraticCurveTo(sx, sy, sx - s * 0.85, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy - s);
    ctx.closePath();
    ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
    ctx.fill();
    ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  };

  drawSparkle(-rx * 1.48, -ry * 1.15, Math.max(5.5, rx * 0.34));
  drawSparkle(rx * 1.48, -ry * 1.15, Math.max(5.5, rx * 0.34));

  ctx.restore();
}

/**
 * 09 SCORE: Vertical bright white light-beam pillar shooting straight up from floor impact +
 * 10 radiating pale-gold trapezoidal rays surrounding the score point.
 */
export function drawSoftScorePillar(
  ctx: CanvasRenderingContext2D,
  radius: number,
  alpha: number,
  progress: number
): void {
  if (alpha <= 0.01 || radius <= 4) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1. Vertical white light pillar anchored at floor (y = 0) rising upward (-Y)
  const pillarH = radius * (1.35 + Math.min(0.65, progress * 1.2));
  const baseHalfW = radius * 0.24;
  const topHalfW = radius * 0.07;

  ctx.beginPath();
  ctx.moveTo(-baseHalfW, 0);
  ctx.lineTo(-topHalfW, -pillarH);
  ctx.lineTo(topHalfW, -pillarH);
  ctx.lineTo(baseHalfW, 0);
  ctx.closePath();
  ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
  ctx.fill();

  // Subtle internal vertical streaks inside pillar
  ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = alpha * 0.45;
  ctx.beginPath();
  ctx.moveTo(-baseHalfW * 0.88, 0);
  ctx.lineTo(-topHalfW * 1.1, -pillarH * 0.92);
  ctx.moveTo(baseHalfW * 0.88, 0);
  ctx.lineTo(topHalfW * 1.1, -pillarH * 0.92);
  ctx.stroke();

  // 2. Radiating pale-gold trapezoidal manga burst rays centered mid-air around ACE!
  const centerY = -pillarH * 0.72;
  const rayCount = 10;
  ctx.globalAlpha = alpha * 0.94;
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * Math.PI * 2 + 0.18;
    const r0 = radius * (0.48 + (i % 2) * 0.08);
    const r1 = radius * (0.86 + (i % 3) * 0.14);
    const w0 = 0.032;
    const w1 = 0.072;

    ctx.beginPath();
    ctx.moveTo(Math.cos(a - w0) * r0, centerY + Math.sin(a - w0) * r0 * 0.76);
    ctx.lineTo(Math.cos(a - w1) * r1, centerY + Math.sin(a - w1) * r1 * 0.76);
    ctx.lineTo(Math.cos(a + w1) * r1, centerY + Math.sin(a + w1) * r1 * 0.76);
    ctx.lineTo(Math.cos(a + w0) * r0, centerY + Math.sin(a + w0) * r0 * 0.76);
    ctx.closePath();

    ctx.fillStyle = i % 2 === 0 ? SOFT_COLOR_PALETTE.softGold : SOFT_COLOR_PALETTE.coreWhite;
    ctx.fill();
    ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 14 SHIELD BREAK II & 15 SHIELD BREAK III:
 * Polygonal/diamond white-cream shattering guard shards with crisp #3A2A2A ink outlines.
 */
export function drawSoftShieldShard(
  ctx: CanvasRenderingContext2D,
  size: number,
  alpha: number,
  seed: number = 1,
  isDarkShard: boolean = false
): void {
  if (alpha <= 0.01 || size <= 1.2) return;
  const s = size;
  const shapeIdx = Math.floor(hash01(seed * 11) * 3);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  if (shapeIdx === 0) {
    // Crisp diamond shard
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.78, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.78, 0);
  } else if (shapeIdx === 1) {
    // Sharp angular glass triangle
    ctx.moveTo(-s * 0.88, -s * 0.52);
    ctx.lineTo(s * 0.96, -s * 0.12);
    ctx.lineTo(-s * 0.14, s * 0.88);
  } else {
    // Broken trapezoid facet
    ctx.moveTo(-s * 0.75, -s * 0.62);
    ctx.lineTo(s * 0.65, -s * 0.78);
    ctx.lineTo(s * 0.92, s * 0.44);
    ctx.lineTo(-s * 0.56, s * 0.68);
  }
  ctx.closePath();

  ctx.fillStyle = isDarkShard ? SOFT_COLOR_PALETTE.deepInk : SOFT_COLOR_PALETTE.coreWhite;
  ctx.fill();
  ctx.strokeStyle = isDarkShard ? SOFT_COLOR_PALETTE.coreWhite : SOFT_COLOR_PALETTE.ink;
  ctx.lineWidth = 1.65;
  ctx.lineJoin = 'miter';
  ctx.stroke();

  ctx.restore();
}

/**
 * 20 FLOAT SERVE: Soft wavy sinusoidal white-cream air ribbon trailing behind floating ball.
 */
export function drawSoftFloatRibbon(
  ctx: CanvasRenderingContext2D,
  length: number,
  amplitude: number,
  phase: number,
  alpha: number
): void {
  if (alpha <= 0.01 || length <= 4) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const steps = 10;
  const halfL = length * 0.5;

  // Tapered sinusoidal wave ribbon (thick near front, pointed tail)
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const x = -halfL + f * length;
    const taper = Math.sin(f * Math.PI) * 3.6;
    const y = Math.sin(f * Math.PI * 2.2 + phase) * amplitude - taper;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const f = i / steps;
    const x = -halfL + f * length;
    const taper = Math.sin(f * Math.PI) * 3.6;
    const y = Math.sin(f * Math.PI * 2.2 + phase) * amplitude + taper;
    ctx.lineTo(x, y);
  }
  ctx.closePath();

  ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
  ctx.fill();
  ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
  ctx.lineWidth = 1.15;
  ctx.globalAlpha = alpha * 0.68;
  ctx.stroke();

  ctx.restore();
}

/**
 * 17 KILL BLOCK floor impact: sharp upward splash fan at landing point.
 */
export function drawSoftFloorSplash(
  ctx: CanvasRenderingContext2D,
  radius: number,
  alpha: number
): void {
  if (alpha <= 0.01 || radius <= 3) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const spikes = 7;
  ctx.beginPath();
  ctx.moveTo(-radius * 0.85, 0);
  for (let i = 0; i < spikes; i++) {
    const frac = i / (spikes - 1);
    const a = -Math.PI * (0.94 - frac * 0.88);
    const outer = radius * (i % 2 === 0 ? 1.05 : 0.72);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer * 0.88);
    if (i < spikes - 1) {
      const midA = -Math.PI * (0.94 - ((i + 0.5) / (spikes - 1)) * 0.88);
      ctx.lineTo(Math.cos(midA) * radius * 0.25, Math.sin(midA) * radius * 0.2);
    }
  }
  ctx.lineTo(radius * 0.85, 0);
  ctx.closePath();
  ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
  ctx.fill();
  ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
  ctx.lineWidth = 1.85;
  ctx.stroke();

  ctx.restore();
}

/**
 * 18 GROUND DECALS: Renders all 4 Soft Color perspective court decals directly matching Panel 18:
 * - 'scorch': irregular charred brown-black streak smudge
 * - 'frost_patch': flat perspective cluster of sharp white-cream broken ice shards
 * - 'wind_swirl': flat perspective swirling tapered white-cream wind vortex ring
 * - 'crack_ring': perspective spiky white-cream circular crack ring with #3A2A2A outline
 */
export function drawSoftGroundDecal(
  ctx: CanvasRenderingContext2D,
  kind: GroundDecalKind,
  rx: number,
  ry: number,
  alpha: number,
  seed: number = 1,
  t: number = 0.25
): void {
  if (alpha <= 0.01 || rx <= 2) return;
  ctx.save();

  switch (kind) {
    case 'scorch': {
      // Irregular charred smear bands on wood floor
      ctx.globalAlpha = alpha * 0.82;
      ctx.fillStyle = SOFT_COLOR_PALETTE.scorchEdge;
      const bands = 6;
      for (let i = 0; i < bands; i++) {
        const yOff = ((i / (bands - 1)) - 0.5) * ry * 1.65;
        const w = rx * (0.62 + hash01(seed + i * 11) * 0.48);
        const xOff = (hash01(seed + i * 17) - 0.5) * rx * 0.44;
        ctx.beginPath();
        ctx.ellipse(xOff, yOff, w, Math.max(2.0, ry * 0.22), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = SOFT_COLOR_PALETTE.scorchCore;
      for (let i = 0; i < 4; i++) {
        const yOff = ((i / 3) - 0.5) * ry * 1.1;
        const w = rx * (0.42 + hash01(seed + i * 29) * 0.34);
        const xOff = (hash01(seed + i * 23) - 0.5) * rx * 0.32;
        ctx.beginPath();
        ctx.ellipse(xOff, yOff, w, Math.max(1.5, ry * 0.14), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'frost_patch': {
      // Perspective mosaic of sharp white-cream ice polygons with dark-brown ink lines
      ctx.globalAlpha = alpha * 0.94;
      const shards: ReadonlyArray<[number, number, number, number]> = [
        [-0.58, -0.25, 0.36, 0.28],
        [-0.12, -0.35, 0.42, 0.32],
        [0.42, -0.24, 0.38, 0.28],
        [-0.45, 0.22, 0.44, 0.32],
        [0.08, 0.18, 0.48, 0.36],
        [0.56, 0.16, 0.34, 0.26],
        [-0.08, 0.56, 0.32, 0.24],
      ];
      for (let i = 0; i < shards.length; i++) {
        const [ox, oy, sx, sy] = shards[i];
        const cx = ox * rx;
        const cy = oy * ry;
        const w = sx * rx;
        const h = sy * ry;
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.72, cy - h * 0.3);
        ctx.lineTo(cx + w * 0.15, cy - h * 0.82);
        ctx.lineTo(cx + w * 0.84, cy - h * 0.08);
        ctx.lineTo(cx + w * 0.28, cy + h * 0.75);
        ctx.lineTo(cx - w * 0.68, cy + h * 0.45);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? SOFT_COLOR_PALETTE.frostFill : SOFT_COLOR_PALETTE.frostShade;
        ctx.fill();
        ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      break;
    }

    case 'wind_swirl': {
      // Perspective swirling tapered white-cream crescent vortex ring
      ctx.globalAlpha = alpha * 0.92;
      const rotBase = t * 2.8 + seed * 0.4;
      for (let w = 0; w < 2; w++) {
        const scale = w === 0 ? 1.0 : 0.64;
        const startA = rotBase + w * Math.PI;
        const sweep = w === 0 ? Math.PI * 1.45 : Math.PI * 1.15;
        const segs = 14;
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const f = i / segs;
          const a = startA + f * sweep;
          const thick = Math.sin(f * Math.PI) * (w === 0 ? 0.24 : 0.16);
          const rOut = scale * (1 + thick);
          const x = Math.cos(a) * rx * rOut;
          const y = Math.sin(a) * ry * rOut;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = segs; i >= 0; i--) {
          const f = i / segs;
          const a = startA + f * sweep;
          const thick = Math.sin(f * Math.PI) * (w === 0 ? 0.24 : 0.16);
          const rIn = scale * Math.max(0.25, 1 - thick);
          const x = Math.cos(a) * rx * rIn;
          const y = Math.sin(a) * ry * rIn;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
        ctx.fill();
        ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
        ctx.lineWidth = 1.35;
        ctx.stroke();
      }
      break;
    }

    case 'crack_ring': {
      // Perspective spiky white-cream circular ring radiating jagged outer ticks
      ctx.globalAlpha = alpha * 0.95;
      const spikes = 12;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const isTip = i % 2 === 0;
        const a = (i / (spikes * 2)) * Math.PI * 2 + seed * 0.2;
        const rMult = isTip ? 1.08 + (i % 4 === 0 ? 0.18 : 0.04) : 0.72;
        const px = Math.cos(a) * rx * rMult;
        const py = Math.sin(a) * ry * rMult;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      // Inner ellipse cutout via even-odd fill so ring center stays transparent over wood
      ctx.moveTo(rx * 0.62, 0);
      ctx.ellipse(0, 0, rx * 0.62, ry * 0.62, 0, 0, Math.PI * 2, true);

      ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
      ctx.fill('evenodd');
      ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

/**
 * 21 SPEED LINES: Dense sharp white + #3A2A2A dark-brown ink radial manga wedges
 * framing all 4 edges pointing inward to focus point / ball.
 */
export function drawSoftSpeedLines(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  focusX: number,
  focusY: number,
  alpha: number,
  seed: number = 1
): void {
  if (alpha <= 0.01) return;
  const maxR = Math.hypot(width, height) * 0.95;
  const minDim = Math.min(width, height);
  // 4-Corner Anime Speedlines: keep central ~68% court ellipse completely clear for ball tracking,
  // concentrating dense razor wedges in the 4 outer corners with subtle bias toward impact focus!
  const cx = width * 0.5 + (focusX - width * 0.5) * 0.16;
  const cy = height * 0.5 + (focusY - height * 0.5) * 0.14;
  const count = 56;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = 'miter';

  for (let i = 0; i < count; i++) {
    const baseAngle = (i / count) * Math.PI * 2 + (hash01(seed + i * 7) - 0.5) * 0.042;
    const cosA = Math.cos(baseAngle);
    const sinA = Math.sin(baseAngle);
    // Boost density & reach toward the 4 diagonal corners (|cosA * sinA| peaks at 45° corners)
    const cornerWeight = Math.min(1, Math.abs(cosA * sinA) * 2.2);
    const isMajor = i % 3 === 0 || cornerWeight > 0.72;
    const innerScale = (isMajor ? 0.36 : 0.42) - cornerWeight * 0.045 + hash01(seed + i * 13) * 0.07;
    const innerRx = width * innerScale;
    const innerRy = height * (innerScale + 0.02);
    const spread = (isMajor ? 0.026 : 0.014) * (0.85 + cornerWeight * 0.35);

    const ix = cx + cosA * innerRx;
    const iy = cy + sinA * innerRy;
    const ox1 = cx + Math.cos(baseAngle - spread) * maxR;
    const oy1 = cy + Math.sin(baseAngle - spread) * maxR;
    const ox2 = cx + Math.cos(baseAngle + spread) * maxR;
    const oy2 = cy + Math.sin(baseAngle + spread) * maxR;

    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(ox1, oy1);
    ctx.lineTo(ox2, oy2);
    ctx.closePath();

    const cornerAlpha = alpha * (0.62 + cornerWeight * 0.38);
    if (i % 4 === 2) {
      ctx.globalAlpha = cornerAlpha * 0.82;
      ctx.fillStyle = SOFT_COLOR_PALETTE.ink;
      ctx.fill();
    } else {
      ctx.globalAlpha = cornerAlpha * (isMajor ? 0.96 : 0.82);
      ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
      ctx.fill();
      ctx.globalAlpha = cornerAlpha * 0.68;
      ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
      ctx.lineWidth = Math.max(1.0, minDim * 0.0022);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export type BaseImpactFrameKind = 'bw' | 'invert' | 'glitch' | 'crimson_invert' | 'prism_glitch';

/**
 * 22 IMPACT FRAME / B&W, 23 IMPACT FRAME / INVERT, 24 IMPACT FRAME / GLITCH,
 * plus Board 07 SS Impact Frames (`crimson_invert` for NC_Nhan & `prism_glitch` for CN_Nghiem).
 * Scales cleanly across both full 1280x720 court and compact sheet thumbnails. Zero shadowBlur.
 */
export function drawSoftImpactFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  kind: BaseImpactFrameKind,
  focusX: number,
  focusY: number,
  isFirstFrame: boolean = true
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  const maxR = Math.hypot(width, height);
  const unit = Math.min(width, height);
  const outerLong = unit * 0.42;
  const outerShort = unit * 0.28;
  const innerValley = unit * 0.11;
  const coreRingR = Math.max(14, unit * 0.072);

  if (kind === 'bw') {
    // 22 IMPACT FRAME / B&W: stark pure white backdrop + sharp black ink starburst & corner wedges
    ctx.globalAlpha = isFirstFrame ? 0.96 : 0.78;
    ctx.fillStyle = SOFT_COLOR_PALETTE.pureWhite;
    ctx.fillRect(0, 0, width, height);

    ctx.globalAlpha = 0.98;
    ctx.fillStyle = SOFT_COLOR_PALETTE.pureBlack;
    const spikes = 13;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const isTip = i % 2 === 0;
      const a = (i / (spikes * 2)) * Math.PI * 2 + 0.12;
      const r = isTip ? (i % 4 === 0 ? outerLong : outerShort) : innerValley;
      const px = focusX + Math.cos(a) * r;
      const py = focusY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Crisp outer black corner wedges pointing toward contact
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.22;
      const r0 = unit * (0.48 + (i % 3) * 0.08);
      const sp = 0.028;
      ctx.beginPath();
      ctx.moveTo(focusX + Math.cos(a) * r0, focusY + Math.sin(a) * r0);
      ctx.lineTo(focusX + Math.cos(a - sp) * maxR, focusY + Math.sin(a - sp) * maxR);
      ctx.lineTo(focusX + Math.cos(a + sp) * maxR, focusY + Math.sin(a + sp) * maxR);
      ctx.closePath();
      ctx.fill();
    }

    // Bright white inner ball contact ring
    ctx.fillStyle = SOFT_COLOR_PALETTE.pureWhite;
    ctx.beginPath();
    ctx.arc(focusX, focusY, coreRingR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = SOFT_COLOR_PALETTE.pureBlack;
    ctx.lineWidth = Math.max(2.2, unit * 0.008);
    ctx.stroke();
  } else if (kind === 'invert') {
    // 23 IMPACT FRAME / INVERT: stark pure black backdrop + blazing pure white spiky starburst
    ctx.globalAlpha = isFirstFrame ? 0.96 : 0.8;
    ctx.fillStyle = SOFT_COLOR_PALETTE.pureBlack;
    ctx.fillRect(0, 0, width, height);

    ctx.globalAlpha = 1.0;
    ctx.fillStyle = SOFT_COLOR_PALETTE.pureWhite;
    const spikes = 13;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const isTip = i % 2 === 0;
      const a = (i / (spikes * 2)) * Math.PI * 2 - 0.08;
      const r = isTip ? (i % 4 === 0 ? outerLong * 1.12 : outerShort * 1.05) : innerValley * 1.05;
      const px = focusX + Math.cos(a) * r;
      const py = focusY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Inner black ball outline cutout for instant focal readability
    ctx.strokeStyle = SOFT_COLOR_PALETTE.pureBlack;
    ctx.lineWidth = Math.max(2.4, unit * 0.009);
    ctx.beginPath();
    ctx.arc(focusX, focusY, coreRingR, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'crimson_invert') {
    // Board 07 SS Impact Frame — NC_Nhan CRIMSON INVERT:
    // Deep wine-maroon backdrop (#340814) + jagged crimson outer starburst + pure ivory inner spikes
    ctx.globalAlpha = isFirstFrame ? 0.96 : 0.82;
    ctx.fillStyle = '#340814';
    ctx.fillRect(0, 0, width, height);

    ctx.globalAlpha = 0.98;
    ctx.fillStyle = '#E11D48';
    const spikes = 11;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const isTip = i % 2 === 0;
      const a = (i / (spikes * 2)) * Math.PI * 2 - 0.14;
      const r = isTip
        ? i % 4 === 0
          ? outerLong * 1.48
          : outerShort * 1.24
        : innerValley * 1.12;
      const px = focusX + Math.cos(a) * r;
      const py = focusY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FFFDF8';
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const isTip = i % 2 === 0;
      const a = (i / (spikes * 2)) * Math.PI * 2 - 0.14;
      const r = isTip
        ? i % 4 === 0
          ? outerLong * 0.92
          : outerShort * 0.72
        : innerValley * 0.78;
      const px = focusX + Math.cos(a) * r;
      const py = focusY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#340814';
    ctx.lineWidth = Math.max(2.6, unit * 0.01);
    ctx.beginPath();
    ctx.arc(focusX, focusY, coreRingR, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'prism_glitch') {
    // Board 07 SS Impact Frame — CN_Nghiem PRISM GLITCH:
    // Charcoal-black backdrop (#120F16) + hot-pink outer burst + pure-white core + pink/white horizontal scan-slices
    ctx.globalAlpha = isFirstFrame ? 0.96 : 0.82;
    ctx.fillStyle = '#120F16';
    ctx.fillRect(0, 0, width, height);

    const spikes = 13;
    ctx.globalAlpha = 0.98;
    ctx.fillStyle = '#FF7EB6';
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const isTip = i % 2 === 0;
      const a = (i / (spikes * 2)) * Math.PI * 2 + 0.06;
      const r = isTip
        ? i % 4 === 0
          ? outerLong * 1.28
          : outerShort * 1.06
        : innerValley * 1.1;
      const shearX = Math.sin(a * 4) * (unit * 0.022);
      const px = focusX + Math.cos(a) * r + shearX;
      const py = focusY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = SOFT_COLOR_PALETTE.pureWhite;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const isTip = i % 2 === 0;
      const a = (i / (spikes * 2)) * Math.PI * 2 + 0.06;
      const r = isTip
        ? i % 4 === 0
          ? outerLong * 0.84
          : outerShort * 0.68
        : innerValley * 0.72;
      const px = focusX + Math.cos(a) * r;
      const py = focusY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    const glitchBands: ReadonlyArray<[number, number, number, number, string]> = [
      [-0.58, -0.18, 0.74, 0.016, '#FF7EB6'],
      [-0.72, -0.08, 0.92, 0.022, '#FFFFFF'],
      [-0.44, 0.02, 0.82, 0.015, '#D8B4FE'],
      [-0.86, 0.14, 1.08, 0.02, '#FF7EB6'],
      [-0.68, 0.24, 0.86, 0.018, '#FFFFFF'],
      [-0.78, 0.34, 0.96, 0.016, '#FF7EB6'],
      [-0.52, -0.26, 0.64, 0.014, '#FFFFFF'],
    ];
    for (let i = 0; i < glitchBands.length; i++) {
      const [ox, oy, bw, bh, col] = glitchBands[i];
      ctx.fillStyle = col;
      ctx.fillRect(focusX + ox * unit, focusY + oy * unit, bw * unit, Math.max(2, bh * unit));
    }

    ctx.strokeStyle = '#120F16';
    ctx.lineWidth = Math.max(2.6, unit * 0.01);
    ctx.beginPath();
    ctx.arc(focusX, focusY, coreRingR, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // 24 IMPACT FRAME / GLITCH: stark black backdrop + horizontal white scanline shear bars & jagged burst
    ctx.globalAlpha = isFirstFrame ? 0.96 : 0.8;
    ctx.fillStyle = SOFT_COLOR_PALETTE.pureBlack;
    ctx.fillRect(0, 0, width, height);

    ctx.globalAlpha = 0.98;
    ctx.fillStyle = SOFT_COLOR_PALETTE.pureWhite;
    const spikes = 12;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const isTip = i % 2 === 0;
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const r = isTip ? (i % 4 === 0 ? outerLong : outerShort) : innerValley;
      const shearX = Math.sin(a * 3) * (unit * 0.036);
      const px = focusX + Math.cos(a) * r + shearX;
      const py = focusY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Crisp horizontal anime glitch shear slices ripping across focus Y
    const bands: ReadonlyArray<[number, number, number, number]> = [
      [-0.36, -0.14, 0.72, 0.022],
      [-0.52, -0.06, 0.96, 0.028],
      [-0.24, 0.01, 0.78, 0.018],
      [-0.58, 0.08, 1.04, 0.026],
      [-0.4, 0.16, 0.74, 0.018],
      [-0.44, -0.22, 0.62, 0.016],
    ];
    for (let i = 0; i < bands.length; i++) {
      const [ox, oy, bw, bh] = bands[i];
      ctx.fillStyle = i % 2 === 0 ? SOFT_COLOR_PALETTE.pureWhite : SOFT_COLOR_PALETTE.pureBlack;
      ctx.fillRect(focusX + ox * unit, focusY + oy * unit, bw * unit, Math.max(2, bh * unit));
    }

    ctx.strokeStyle = SOFT_COLOR_PALETTE.pureBlack;
    ctx.lineWidth = Math.max(2.4, unit * 0.009);
    ctx.beginPath();
    ctx.arc(focusX, focusY, coreRingR, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export type SoftCalloutVariant = 'gold' | 'cream' | 'alert' | 'bad';

/**
 * 25 CALLOUTS / CINEMA: Tilted dark-charcoal comic callout plate matching Panels 09–17 & 25.
 */
export function drawSoftCalloutPlate(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  scale: number,
  alpha: number,
  variant: SoftCalloutVariant = 'cream',
  isScoreAceHero: boolean = false
): void {
  if (alpha <= 0.01 || !text) return;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  ctx.rotate(-0.09); // Signature anime tilted callout angle
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  if (isScoreAceHero) {
    // 09 SCORE special hero ACE! lettering (bold pale gold + thick dark-brown anime outline)
    ctx.font = 'italic 900 34px Outfit, "Be Vietnam Pro", sans-serif';
    ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
    ctx.lineWidth = 7.5;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = SOFT_COLOR_PALETTE.softGold;
    ctx.fillText(text, 0, 0);
    ctx.restore();
    return;
  }

  const fontSize = variant === 'gold' ? 23 : variant === 'alert' ? 21 : 19;
  ctx.font = `italic 900 ${fontSize}px Outfit, "Be Vietnam Pro", sans-serif`;
  const textW = ctx.measureText(text).width;
  const padX = 14;
  const boxW = textW + padX * 2;
  const boxH = fontSize + 12;
  const skew = 7;

  const tracePlate = (ox: number, oy: number) => {
    ctx.beginPath();
    ctx.moveTo(-boxW * 0.5 + skew + ox, -boxH * 0.5 + oy);
    ctx.lineTo(boxW * 0.5 + skew + ox, -boxH * 0.5 + oy);
    ctx.lineTo(boxW * 0.5 - skew + ox, boxH * 0.5 + oy);
    ctx.lineTo(-boxW * 0.5 - skew + ox, boxH * 0.5 + oy);
    ctx.closePath();
  };

  // Crisp comic drop shadow plate
  tracePlate(3, 3);
  ctx.fillStyle = SOFT_COLOR_PALETTE.ink;
  ctx.fill();

  // Warm charcoal comic plate body
  tracePlate(0, 0);
  ctx.fillStyle = variant === 'bad' ? '#362B29' : SOFT_COLOR_PALETTE.plateBg;
  ctx.fill();

  // Outer crisp cream border
  ctx.strokeStyle =
    variant === 'gold'
      ? SOFT_COLOR_PALETTE.softGold
      : variant === 'bad'
        ? '#D9B6A8'
        : SOFT_COLOR_PALETTE.plateBorder;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Bold comic text
  ctx.fillStyle =
    variant === 'gold'
      ? SOFT_COLOR_PALETTE.softGold
      : variant === 'bad'
        ? '#F0C5B8'
        : SOFT_COLOR_PALETTE.coreWhite;
  ctx.fillText(text, 1, 1);

  ctx.restore();
}

/**
 * Renders any Base Soft Color pooled particle inside EffectsManager's Zero-GC loop.
 */
export function renderBaseSoftParticle(
  ctx: CanvasRenderingContext2D,
  kind: BaseSoftParticleKind,
  x: number,
  y: number,
  curSize: number,
  aspectY: number,
  rot: number,
  alpha: number,
  seed: number,
  variantVal: number,
  t: number,
  facing: 1 | -1 = 1,
  accentColor: string = SOFT_COLOR_PALETTE.coreWhite
): void {
  if (alpha <= 0.015 || curSize <= 0.5) return;

  ctx.save();
  ctx.translate(x, y);
  if (rot !== 0) ctx.rotate(rot);

  switch (kind) {
    case 'soft_floor_ring': {
      const broken = Math.round(variantVal);
      drawSoftFloorRing(ctx, curSize, curSize * Math.max(0.18, aspectY), alpha, broken, broken > 0 ? 3.4 : 3.0);
      break;
    }
    case 'soft_dust_cloud': {
      drawSoftDustCloud(ctx, curSize, alpha, seed, facing);
      break;
    }
    case 'soft_floor_crack': {
      const heavy = variantVal >= 7;
      drawSoftFloorCrack(
        ctx,
        curSize,
        curSize * Math.max(0.2, aspectY),
        Math.max(5, Math.round(variantVal || 6)),
        alpha,
        seed,
        heavy
      );
      break;
    }
    case 'soft_fan_burst': {
      const mode =
        variantVal === 1
          ? 'upward_fan'
          : variantVal === 3
            ? 'directional'
            : variantVal === 5
              ? 'dark_collapse'
              : 'full';
      const rays = variantVal === 1 ? 9 : variantVal === 2 ? 12 : variantVal === 3 ? 7 : variantVal === 5 ? 11 : 9;
      drawSoftFanBurst(ctx, curSize, rays, alpha, seed, mode, accentColor);
      break;
    }
    case 'soft_motion_streak': {
      const count = Math.max(1, Math.min(4, Math.round(variantVal || 1)));
      drawSoftMotionStreak(ctx, curSize * 2.4, Math.max(2.6, curSize * 0.16), alpha, count);
      break;
    }
    case 'soft_contact_ticks': {
      const map: Record<number, Parameters<typeof drawSoftContactTicks>[3]> = {
        1: 'receive_arcs',
        2: 'block_flank',
        3: 'net_touch',
        4: 'normal_spike',
        5: 'shield_ticks',
        6: 'block_stop',
        7: 'jump_ticks',
      };
      drawSoftContactTicks(ctx, curSize, alpha, map[Math.round(variantVal)] ?? 'normal_spike');
      break;
    }
    case 'soft_set_halo': {
      drawSoftSetHalo(ctx, curSize, alpha);
      break;
    }
    case 'soft_score_pillar': {
      drawSoftScorePillar(ctx, curSize, alpha, t);
      break;
    }
    case 'soft_shield_shard': {
      drawSoftShieldShard(ctx, curSize, alpha, seed, variantVal >= 1);
      break;
    }
    case 'soft_float_ribbon': {
      drawSoftFloatRibbon(ctx, curSize * 2.8, Math.max(3.5, curSize * 0.24), t * 5.2 + seed, alpha);
      break;
    }
    case 'soft_floor_splash': {
      drawSoftFloorSplash(ctx, curSize, alpha);
      break;
    }
  }

  ctx.restore();
}

/**
 * Helper used by both the live 3v3 match and the 25 Base VFX Studio preview
 * to ensure all 5 Floor Interactions match Panel 19 cleanly.
 */
export function resolveFloorInteractionLabel(kind: FloorInteractionKind): string {
  switch (kind) {
    case 'step_turn':
      return 'TURN';
    case 'jump_takeoff':
      return 'JUMP';
    case 'land':
      return 'LAND';
    case 'dive':
      return 'DIVE';
    case 'spike_slam':
      return 'SLAM';
  }
}

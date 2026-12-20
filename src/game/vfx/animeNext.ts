import { drawCelParticle } from './characterVfxCore.ts';
import type { VfxQualityPreset } from '../types';
import type { PreviewFramePose } from './vfxPreviewDirector';
import { getCharacterVfxSpec as spec } from './characterVfxSpec.ts';
import { drawBespokeCharacterImpact } from './characterVfxRecipes.ts';

type C = CanvasRenderingContext2D;
type Point = { x: number; y: number };
type Motion = Point & { vx: number; vy: number };
type Action = 'serve' | 'receive' | 'set' | 'spike' | 'block' | 'dive' | 'floor' | 'charge' | 'net';
type Pulse = Motion & {
  kind: Action;
  age: number;
  life: number;
  owner?: string;
  opponent?: string;
  passive: boolean;
};
const tau = Math.PI * 2;
const colors = {
  serve: '#ffc544',
  receive: '#35deee',
  set: '#84ffe0',
  spike: '#ff683d',
  block: '#659bff',
  floor: '#ffd68c',
  dive: '#fff0cf',
  charge: '#ffffba',
  net: '#dffbff',
};
const count = { low: 5, medium: 9, high: 14 };
function arc(c: C, r: number, a: number, b: number, w: number, color: string) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.arc(0, 0, r, a, b);
  c.stroke();
}
function shard(c: C, x: number, y: number, l: number, w: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + l * 0.24, y - w);
  c.lineTo(x + l, y - w * 0.4);
  c.lineTo(x + l * 0.32, y + w);
  c.fill();
}

// One continuous, distance-tapered strip. Each section follows the path normal.
export function ribbon(
  c: C,
  points: readonly Point[],
  head: number,
  n: number,
  x: number,
  y: number,
  speed: number,
  id?: string | null,
  quality: VfxQualityPreset = 'high',
  action: 'attack' | 'pass' = 'pass',
) {
  if (!n || !points.length || speed <= 0) return;
  const sig = id ? spec(id) : null;
  const power = Math.min(1, speed / 1350);
  const reach = 29 + power * (sig ? 255 : action === 'attack' ? 213 : 180);
  const path = [{ x, y, d: 0 }];
  let ux = 0,
    uy = 0,
    d = 0;
  for (let i = 1; i <= Math.min(n, points.length); i++) {
    const p = points[(head - i + points.length) % points.length],
      last = path[path.length - 1];
    const dx = p.x - last.x,
      dy = p.y - last.y,
      len = Math.hypot(dx, dy);
    if (len < 0.0001) continue;
    if (len > 85 || dx * ux + dy * uy < -0.08 * len) break;
    ux = dx / len;
    uy = dy / len;
    const step = Math.min(reach - d, len);
    d += step;
    path.push({ x: last.x + ux * step, y: last.y + uy * step, d });
    if (d >= reach) break;
  }
  if (!d) return;
  if (d < 29) {
    const last = path[path.length - 1];
    path.push({ x: last.x + ux * (29 - d), y: last.y + uy * (29 - d), d: 29 });
    d = 29;
  }
  const width = 3.8 + power * (sig ? 7.8 : 5.9);
  const hue =
    sig?.palette[0] ??
    (power < 0.34 ? '#fffdf6' : power < 0.63 ? '#ffe198' : power < 0.88 ? '#ffab51' : '#e84c48');
  const strip = path.map((p, i) => {
    const a = path[Math.max(0, i - 1)],
      b = path[Math.min(i + 1, path.length - 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { ...p, nx: (a.y - b.y) / len, ny: (b.x - a.x) / len, u: p.d / d };
  });
  const opacity = c.globalAlpha;
  c.save();
  function band(offset: number, size: number, color: string, alpha: number) {
    c.beginPath();
    for (const side of [1, -1]) {
      for (let j = 0; j < strip.length; j++) {
        const p = strip[side === 1 ? j : strip.length - 1 - j];
        const w = width * (offset * Math.sin(p.u * Math.PI) + side * size * (1 - p.u) ** 0.84);
        const px = p.x + w * p.nx,
          py = p.y + w * p.ny;
        if (!j && side === 1) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
    }
    c.closePath();
    c.globalAlpha = opacity * alpha;
    c.fillStyle = color;
    c.fill();
  }
  band(0, 1.13, sig?.deepColor ?? '#483b31', 0.19);
  band(0, 1, hue, 0.73 + 0.23 * power);
  band(-0.07, 0.36, '#fffefa', 0.98);
  if (quality !== 'low' && d > 60) {
    band(1.06, 0.079, '#fff', 0.78);
    if (sig) {
      band(-1.22, 0.12, hue, 0.86);
      for (let j = 2; j < strip.length - 1; j += quality === 'high' ? 3 : 6) {
        const p = strip[j],
          side = j % 2 ? 1 : -1;
        c.save();
        c.translate(p.x, p.y);
        c.rotate(Math.atan2(-p.nx, p.ny));
        c.translate(0, side * width * (1.1 + 0.18 * Math.sin(j)));
        c.globalAlpha = opacity * (1 - p.u);
        if (id === 'nishikawa' || sig.element === 'lightning') {
          c.beginPath();
          c.moveTo(-16, 1);
          c.lineTo(1, -side * 5);
          c.lineTo(-2, 0);
          c.lineTo(21, -side * 3);
          c.strokeStyle = hue;
          c.lineWidth = 1.8;
          c.stroke();
        } else if (id === 'celeste' || id === 'valkyrie' || id === 'nc_nhan') {
          drawCelParticle(
            c,
            sig.particles[j % 2],
            5 + power * 4,
            hue,
            sig.palette[2],
            sig.deepColor,
            opacity * (1 - p.u),
          );
        } else {
          c.rotate(side * (id === 'akira' ? 0.23 : 0.09));
          shard(c, -16, 0, 18 + 13 * power, id === 'cn_nghiem' ? 4 : 2.3, hue);
          shard(c, -10, 0, 16, 1, '#fff');
        }
        c.restore();
      }
    }
  }
  c.restore();
}

// Overlapping ink, color and ivory wedges follow the actual sampled path.
function signatureStroke(
  c: C,
  points: readonly Point[],
  head: number,
  n: number,
  x: number,
  y: number,
  speed: number,
  id?: string | null,
  quality: VfxQualityPreset = 'high',
  tint = '#20c9fc',
) {
  if (n < 1 || !points.length) return;
  const opacity = c.globalAlpha;
  const s = id ? spec(id) : null,
    power = Math.min(1, speed / 1150);
  const limit = Math.min(n, Math.ceil(5 + power * 11));
  const width = (s ? 10 : 7) * (0.45 + 0.65 * power);
  c.save();
  let ax = x,
    ay = y,
    dist = 0,
    ux = 0,
    uy = 0;
  for (let i = 1; i <= limit; i++) {
    const b = points[(head - i + points.length) % points.length];
    const dx = ax - b.x,
      dy = ay - b.y,
      d = Math.hypot(dx, dy);
    if (d < 0.001) continue;
    if (d > 85 || dx * ux + dy * uy < -d * 0.1) break;
    ux = dx / d;
    uy = dy / d;
    const t = 1 - dist / (32 + power * (s ? 215 : 155));
    if (t <= 0) break;
    c.save();
    c.translate(ax, ay);
    c.rotate(Math.atan2(dy, dx));
    const w = width * t,
      end = w * Math.max(0, 1 - d / (32 + power * 170));
    for (let layer = quality === 'low' ? 1 : 0; layer < 3; layer++) {
      const scale = [1.48, 1, 0.4][layer];
      c.globalAlpha = opacity * t * [0.37, 0.88, 0.99][layer];
      c.fillStyle =
        layer === 0
          ? (s?.deepColor ?? '#1356b4')
          : layer === 1
            ? (s?.palette[0] ?? tint)
            : '#fffef2';
      c.beginPath();
      c.moveTo(1, -w * scale);
      c.lineTo(-d - 1, -end * scale);
      c.lineTo(-d - 1, end * scale);
      c.lineTo(1, w * scale);
      c.fill();
    }
    if (quality !== 'low' && i % 2 === 0) {
      const side = i % 4 ? 1 : -1;
      shard(c, -d * 1.65, side * (w + 3 + i * 0.36), d * 1.7, 1.05, s?.palette[2] ?? '#fff');
      if (s && i % 4 === 0) {
        c.save();
        c.translate(-d, side * (w + 8));
        c.rotate(i * 0.69);
        drawCelParticle(
          c,
          s.particles[(i / 4) % 2],
          7 + 4 * t,
          s.palette[0],
          s.palette[2],
          s.deepColor,
          t,
        );
        c.restore();
      }
      if (s?.element === 'lightning') shard(c, -d, side * (w + 7), d * 1.4, 2.5, s.palette[0]);
    }
    c.restore();
    ax = b.x;
    ay = b.y;
    dist += d;
  }
  // A short, tapered wake stays outside the ball disc at the apex.
  if (dist > 0 && dist < 24) {
    c.save();
    c.translate(ax, ay);
    c.rotate(Math.atan2(uy, ux));
    const length = 25 - dist;
    c.globalAlpha = opacity * 0.76;
    shard(c, -length, 0, length + 3, width * 0.84, s?.palette[0] ?? tint);
    shard(c, -length + 2, 0, length + 1, width * 0.34, '#fffef6');
    c.restore();
  }
  c.restore();
}

export function aura(
  c: C,
  id: string,
  x: number,
  y: number,
  time: number,
  quality: VfxQualityPreset,
) {
  const s = spec(id),
    phase = time * (1.8 + (s.index % 5) * 0.24) + s.index;
  c.save();
  c.translate(x, y);
  c.scale(1, 0.32);
  c.rotate(phase);
  for (let j = 0; j < 3; j++) {
    c.rotate(tau / 3);
    arc(c, 31 + 3 * Math.sin(phase), 0, 1.66, 3, s.palette[0]);
    arc(c, 37, 0.24, 1.22, 1.7, s.palette[2]);
    shard(c, 0, 31, 12, 3, '#fff');
  }
  c.restore();
  c.save();
  c.translate(x, y);
  for (let j = 0; j < count[quality]; j++) {
    const f = (time * (0.73 + (s.index % 4) * 0.1) + j * 0.618) % 1;
    const dx = (j % 2 ? -1 : 1) * (20 + 11 * Math.sin(j + phase + f));
    c.globalAlpha = 0.88 * Math.sin(Math.PI * f);
    c.save();
    c.translate(dx, -110 * f);
    c.rotate(-1.57 + 0.22 * Math.cos(phase + j));
    if (j % 3 === 0) {
      drawCelParticle(
        c,
        s.particles[j % 2],
        10 + 3 * Math.sin(phase + j),
        s.palette[0],
        s.palette[2],
        s.deepColor,
        c.globalAlpha,
      );
      c.restore();
      continue;
    }
    const size = 5 + 12 * (j % 3);
    shard(c, 0, 0, size, 2.6, s.palette[0]);
    if (s.element === 'lightning' || s.element === 'wind')
      shard(c, size * 0.45, 2, size * 0.9, 1.1, s.palette[2]);
    if (s.element === 'star' || s.element === 'ice') {
      c.rotate(1.57);
      shard(c, -5, 0, 10, 1.4, 'white');
    }
    c.restore();
  }
  c.restore();
}

// Give each element a distinct silhouette even in a monochrome replay.
function signature(c: C, s: ReturnType<typeof spec>, r: number, t: number) {
  const [light, , core] = s.palette;
  const petals = 3 + (s.index % 4);
  c.save();
  c.rotate((s.index % 2 ? 1 : -1) * t * 0.65);
  for (let i = 0; i < petals; i++) {
    c.rotate(tau / petals);
    c.fillStyle = light;
    c.strokeStyle = s.deepColor;
    c.lineWidth = 1.5;
    const d = r * (1.32 + 0.19 * Math.sin(i * 7 + s.index));
    switch (s.element) {
      case 'lightning':
        c.beginPath();
        c.moveTo(r * 0.27, 0);
        c.lineTo(0.86 * r, -r * 0.22);
        c.lineTo(0.8 * r, -0.05 * r);
        c.lineTo(d, -r * 0.33);
        c.lineTo(0.68 * r, 0.09 * r);
        c.lineTo(0.71 * r, -r * 0.08);
        c.closePath();
        c.fill();
        c.stroke();
        shard(c, 0.76 * r, 0, 0.27 * r, 1, core);
        break;
      case 'fire':
        c.beginPath();
        c.moveTo(0.32 * r, 0);
        c.bezierCurveTo(0.6 * r, -0.44 * r, 1.17 * r, 0.1 * r, d, -0.52 * r);
        c.bezierCurveTo(d * 0.88, 0.24 * r, 0.7 * r, 0.36 * r, 0.32 * r, 0);
        c.fill();
        c.stroke();
        shard(c, 0.4 * r, 0, 0.69 * r, 0.07 * r, '#fff7a0');
        break;
      case 'ice':
      case 'iron':
        c.beginPath();
        c.moveTo(0.5 * r, 0);
        c.lineTo(0.94 * r, -0.19 * r);
        c.lineTo(d, 0);
        c.lineTo(0.94 * r, 0.19 * r);
        c.closePath();
        c.fill();
        c.stroke();
        shard(c, 0.52 * r, 0, d - 0.52 * r, 0.09 * r, core);
        break;
      case 'star':
        shard(c, 0.27 * r, 0, d, 0.13 * r, light);
        shard(c, 0.3 * r, 0, d * 0.93, 0.04 * r, core);
        arc(c, d, 0, 0.14, 2, core);
        break;
      default:
        c.beginPath();
        c.moveTo(r, -r * 0.72);
        c.quadraticCurveTo(1.54 * r, 0.38 * r, 0, r);
        c.quadraticCurveTo(1.15 * r, 0.38 * r, r, -r * 0.72);
        c.fill();
        c.stroke();
    }
  }
  c.restore();
}

function drawPulse(c: C, p: Pulse, quality: VfxQualityPreset) {
  const t = p.age / p.life,
    ease = 1 - (1 - t) ** 3,
    fade = 1 - t * t;
  const s = p.owner ? spec(p.owner) : null,
    other = p.opponent ? spec(p.opponent) : null;
  // Ordinary contacts are already painted by CourtInk.
  if (!s && p.kind !== 'charge') return;
  const color = s?.palette[0] ?? colors[p.kind],
    ink = s?.deepColor ?? '#182454';
  const ground = p.kind === 'floor' || p.kind === 'dive',
    soft = p.kind === 'set' || p.kind === 'receive';
  const contrast =
    other &&
    Math.abs(parseInt(color.slice(1, 3), 16) - parseInt(other.palette[0].slice(1, 3), 16)) < 45;
  const opposite = other?.palette[contrast ? 1 : 0] ?? color;
  const r =
    (other ? 111 : p.passive ? 32 : s ? 62 : ground ? 59 : soft ? 31 : 46) * (0.16 + 0.84 * ease);
  c.save();
  c.translate(p.x, p.y);
  if (ground) c.scale(1, 0.24);
  else c.rotate(Math.atan2(p.vy, p.vx));
  if (other) {
    c.translate(52 * t * t, 0);
    // Two converging crescents split along the outgoing ball direction.
    for (let side = 0; side < 2; side++) {
      c.save();
      c.rotate(side * Math.PI);
      c.globalAlpha = fade;
      const hue = side ? opposite : color;
      const d = r * 0.8;
      c.fillStyle = hue;
      c.beginPath();
      c.moveTo(0, -d);
      c.bezierCurveTo(d * 1.5, -d * 0.62, d * 1.12, d * 0.94, -d * 0.48, d * 1.05);
      c.quadraticCurveTo(d * 1.05, d * 0.3, 0, -d);
      c.fill();
      arc(c, d, -1.35, 0.89, 2, '#fffee4');
      c.restore();
    }
  }
  c.globalAlpha = fade;
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.25);
  glow.addColorStop(0, '#fffdebdd');
  glow.addColorStop(0.34, color + '88');
  glow.addColorStop(1, color + '00');
  c.fillStyle = glow;
  c.fillRect(-r * 1.25, -r * 1.25, r * 2.5, r * 2.5);
  if (s) {
    if (!other && !ground) signature(c, s, r, t);
    drawBespokeCharacterImpact(
      c,
      s.impactId,
      0,
      0,
      r * 0.7,
      s,
      fade * 0.76,
      t * (s.index % 2 ? 1 : -1) * 0.32,
    );
  }
  c.save();
  if (p.kind === 'block' || p.kind === 'net') c.scale(0.46, 1.16);
  if (p.kind === 'serve' || p.kind === 'spike') c.scale(0.68, 1);
  const sides = other ? 2 : s && !ground && !soft ? 0 : 1;
  for (let k = 0; k < sides; k++) {
    const hue = k && other ? opposite : color;
    const start = other ? k * Math.PI - Math.PI / 2 : soft ? Math.PI * 0.52 : -0.45 + t;
    const end = start + (other ? Math.PI : soft ? Math.PI * 0.96 : 5.6);
    arc(c, r, start, end, 5 * fade + 1, k && other ? other.deepColor : ink);
    arc(c, r, start, end, 4 * fade, hue);
    arc(c, r - 2, start, end - 0.12, 1.55, '#fff');
    arc(c, r * 1.15, start + 0.3, end - 0.76, 1.4, hue);
    if (soft) arc(c, r * 0.68, start + 0.2, end - 0.2, 2, '#fff');
  }
  c.restore();
  const rays = soft
    ? 4
    : other
      ? count[quality] * 2
      : s
        ? Math.ceil(count[quality] * 0.46)
        : count[quality];
  for (let i = 0; i < rays; i++) {
    const a = (i * tau) / rays + 0.13 * Math.sin(i * 43 + (s?.index ?? 0));
    const hue = other && Math.cos(a) < 0 ? opposite : color;
    c.save();
    c.rotate(a);
    const length = r * (0.25 + 0.61 * Math.abs(Math.cos(i * 3.7))) * fade;
    const base = r * (0.55 + (i % 4) * 0.13);
    shard(c, base, 0, length, 3.4, hue);
    shard(c, base, 0, length * 0.86, 1.27, '#fff');
    if (s && quality !== 'low' && i % 3 === 1) {
      const src = other && Math.cos(a) < 0 ? other : s;
      c.save();
      c.translate(base + length + 5, 0);
      c.rotate(t * 4);
      drawCelParticle(
        c,
        src.particles[i % 2],
        7 + 6 * fade,
        src.palette[0],
        src.palette[2],
        src.deepColor,
        fade,
      );
      c.restore();
    }
    if (other && i % 3 === 0) shard(c, r * 1.4, 5, 12, 2.6, hue);
    c.restore();
  }
  if (other) {
    // A light edge keeps the split visible even with matching palettes.
    c.rotate(0.22);
    shard(c, -r * 0.15, -r * 1.45, r * 0.33, 4, '#fff');
    c.rotate(Math.PI * 0.5);
    shard(c, -r * 1.48, 0, r * 3, 5 * fade, '#fff');
  }
  c.restore();
}

// Preserve the incoming segment briefly on deflection. Never bridge a new serve.
export class TrailTail {
  private path: Point[] = [];
  private life = 0;
  private id: string | null = null;
  private speed = 0;
  clear() {
    this.life = 0;
    this.path.length = 0;
  }
  capture(pool: readonly Point[], head: number, n: number, id: string | null, speed: number) {
    if (n < 2) return;
    this.clear();
    for (let i = Math.min(n, 16); i > 0; i--) {
      const p = pool[(head - i + pool.length) % pool.length];
      this.path.push({ x: p.x, y: p.y });
    }
    this.life = 0.115;
    this.id = id;
    this.speed = speed;
  }
  step(dt: number) {
    this.life = Math.max(0, this.life - dt);
  }
  draw(c: C, q: VfxQualityPreset) {
    if (this.life <= 0) return;
    const last = this.path[this.path.length - 1];
    c.save();
    c.globalAlpha *= (0.55 * this.life) / 0.115;
    ribbon(c, this.path, 0, this.path.length, last.x, last.y, this.speed, this.id, q);
    c.restore();
  }
}

export class AnimeEffects {
  private pulses: Pulse[] = [];
  time = 0;
  clear() {
    this.pulses.length = 0;
    this.time = 0;
  }
  emit(kind: Action, b: Motion, owner?: string | null, opponent?: string | null, passive = false) {
    if (this.pulses.length >= 18) this.pulses.shift();
    const clash = kind === 'block' && owner && opponent ? opponent : undefined;
    this.pulses.push({
      x: b.x,
      y: b.y,
      vx: b.vx,
      vy: b.vy,
      age: 0,
      life: passive ? 0.21 : clash ? 0.42 : owner ? 0.28 + (spec(owner).index % 5) * 0.021 : 0.23,
      kind,
      owner: owner ?? undefined,
      opponent: clash,
      passive,
    });
  }
  step(dt: number) {
    this.time += dt;
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.age += dt;
      if (p.age >= p.life) this.pulses.splice(i, 1);
    }
  }
  lines(c: C, q: VfxQualityPreset) {
    const p =
      this.pulses.find((p) => p.opponent) ??
      this.pulses.find((p) => p.kind === 'spike' || p.kind === 'serve');
    if (!p || p.passive || !p.owner) return;
    const progress = p.age / p.life;
    const n = count[q] * (p.owner ? 3 : 2);
    c.save();
    c.translate(p.x, p.y);
    for (let j = 0; j < n; j++) {
      const a = (tau * j) / n + 0.06 * Math.sin(j * 13);
      c.save();
      c.rotate(a);
      const d = 215 + 90 * (1 + Math.sin(j * 345)) + 135 * progress;
      const color =
        p.opponent && Math.cos(a) < 0
          ? spec(p.opponent).palette[0]
          : p.owner
            ? spec(p.owner).palette[0]
            : '#d3ffff';
      c.globalAlpha = (1 - progress) ** 2 * (p.owner ? 0.76 : 0.4);
      shard(c, d, 0, 980, 3 + (j % 5), color);
      shard(c, d - 26, -2, 720, 3, '#fff');
      c.restore();
    }
    c.restore();
  }
  camera(c: C) {
    const p = this.pulses.find((p) => p.opponent);
    if (!p) return;
    const k = 1 + 0.042 * (1 - p.age / p.life) ** 3;
    c.translate(p.x, p.y);
    c.scale(k, k);
    c.translate(-p.x, -p.y);
  }
  draw(c: C, q: VfxQualityPreset) {
    for (const p of this.pulses) drawPulse(c, p, q);
  }
}

export class AnimePreview {
  private fx = new AnimeEffects();
  private points: Point[] = [];
  private id = '';
  clear() {
    this.fx.clear();
    this.points.length = 0;
  }
  draw(
    c: C,
    id: string,
    f: PreviewFramePose,
    dt: number,
    showAura = true,
    q: VfxQualityPreset = 'high',
    kind: Action = 'spike',
    signatureOnly = false,
  ) {
    if (id !== this.id) {
      this.clear();
      this.id = id;
    }
    this.fx.step(dt);
    if (showAura && f.aura > 0) aura(c, id, f.worldX, f.worldY, this.fx.time, q);
    const b = f.ball,
      prev = this.points.at(-1);
    if (!b.visible) this.points.length = 0;
    else if (dt > 0) {
      if (!prev || Math.hypot(b.x - prev.x, b.y - prev.y) > 85) this.points.length = 0;
      if (!this.points.length && Math.hypot(b.vx, b.vy) > 100) this.fx.emit(kind, b, id);
      this.points.push({ x: b.x, y: b.y });
      if (this.points.length > 17) this.points.shift();
    }
    if (b.visible)
      (signatureOnly ? signatureStroke : ribbon)(
        c,
        this.points,
        this.points.length,
        this.points.length,
        b.x,
        b.y,
        Math.hypot(b.vx, b.vy),
        id,
        q,
      );
    this.fx.draw(c, q);
  }
}

import * as art from './baseVfxSoftColor';
import type { GroundDecalKind, FloorInteractionKind } from '../effects';
import type { ExclusiveSkillTriggerPayload } from './exclusiveSkills';
import { getCharacterVfxSpec } from './characterVfxSpec';
import { BASE_VFX_CATALOG, type BaseVfxId } from './baseVfxSoftColor';

type C = CanvasRenderingContext2D;
type Mark = {
  variant?: GroundDecalKind | FloorInteractionKind;
  size: number;
  id: BaseVfxId;
  x: number;
  y: number;
  angle: number;
  time: number;
  duration: number;
};
const tau = Math.PI * 2;
function stroke(c: C, col: string, width: number) {
  c.strokeStyle = col;
  c.lineWidth = width;
  c.stroke();
}
function arc(c: C, r: number, a: number, b: number, col: string, w: number) {
  c.beginPath();
  c.arc(0, 0, r, a, b);
  stroke(c, col, w);
}
function slash(c: C, d: number, len: number, w: number, col: string) {
  c.beginPath();
  c.moveTo(d, 0);
  c.lineTo(d + len * 0.25, -w);
  c.lineTo(d + len, w * 0.3);
  c.lineTo(d + len * 0.33, w * 0.5);
  c.closePath();
  c.fillStyle = col;
  c.fill();
}
const paper = '#fffdf6';
function paint(c: C, p: Mark) {
  const n = Number(p.id.slice(0, 2)),
    t = p.time / p.duration;
  const advance = 1 - (1 - t) ** 3,
    pop = 1 - (1 - Math.min(1, t * 4)) ** 3;
  const fade = Math.min(1, (1 - t) * 1.72),
    flash = Math.max(0, Math.min(1, (0.79 - t) * 2.15));
  const dir = Math.cos(p.angle) < 0 ? -1 : 1;
  const r = 16 + 14 * advance;
  c.save();
  c.translate(p.x, p.y);
  function smoke(side: number, strength: number, start = 15) {
    c.save();
    c.scale(side, 1);
    for (let j = 0; j < 3; j++) {
      const u = Math.max(0, t - 0.055 * j);
      if (!u) continue;
      const k = 1 - (1 - u) ** 3;
      c.save();
      c.translate(
        start + strength * (k * (42 + 24 * j) + 7*j),
        -strength * (6 + 16 * j) * Math.sin(Math.PI * u),
      );
      c.scale(1.23, 1.16);
      art.drawSoftDustCloud(
        c,
        (7 + 9 * pop) * (1 - 0.22 * j) * strength,
        fade * (0.95 - j * 0.11),
        8 + j * 11 + side,
        1,
      );
      c.restore();
    }
    c.restore();
  }
  function streak(length: number, w: number, count: number) {
    c.save();
    c.rotate(p.angle);
    c.translate(length * (0.44 + t * 0.67), 0);
    art.drawSoftMotionStreak(c, length * (1 - t * 0.4), w, flash, count);
    c.restore();
  }
  if (n <= 3) {
    const force = [0, 0.76, 1.06, 1.34][n];
    const radius = force * (26 + 60 * advance);
    if (n > 1)
      art.drawSoftFloorCrack(c, radius * 1.32, radius * 0.62, n === 3 ? 8 : 4, fade, 71, n === 3);
    if (n === 3) art.drawSoftFanBurst(c, 62 * pop + 23, 9, flash, 25, 'upward_fan');
    art.drawSoftFloorRing(c, radius, radius * 0.17, fade, 3, 3.5 * (1 - t) + 1);
    if (n === 2) art.drawSoftFloorRing(c, radius * 0.72, radius * 0.105, flash, 2, 1.7);
    smoke(-1, force);
    smoke(1, force);
  } else if (n === 4) {
    streak(107, 4.3, 3);
    art.drawSoftFanBurst(c, 22 + 17 * pop, 9, flash, 27);
  } else if (n === 5) {
    c.rotate(p.angle + 0.48);
    art.drawSoftContactTicks(c, r, fade, 'receive_arcs');
  } else if (n === 6) {
    c.translate(0, 10 - 14 * advance);
    art.drawSoftSetHalo(c, 16 + 16 * advance, fade);
  } else if (n === 7 || n === 8 || n === 12 || n === 16) {
    c.scale(dir, 1);
    art.drawSoftContactTicks(
      c,
      r,
      fade,
      n === 7 ? 'block_flank' : n === 8 ? 'net_touch' : n === 16 ? 'block_stop' : 'normal_spike',
    );
  } else if (n === 9) {
    art.drawSoftScorePillar(c, 58 + 24 * pop, fade, t);
  } else if (n === 10 || n === 11 || n === 17 || n >= 22) {
    const perfect = n === 10 || n >= 22;
    streak(perfect ? 144 : n === 17 ? 124 : 84, perfect ? 6 : 4, perfect ? 4 : 2);
    c.rotate(p.angle);
    c.scale(perfect ? 1.25 : 1, 0.91);
    art.drawSoftFanBurst(
      c,
      (0.6 + 0.4 * pop) * (perfect ? 54 : n === 17 ? 44 : 32),
      perfect ? 15 : 9,
      flash,
      47,
    );
    if (perfect) art.drawSoftFanBurst(c, 23 + pop * 10, 10, flash, 19);
  } else if (n >= 13 && n <= 15) {
    const level = n - 12;
    c.scale(dir, 1);
    if (level === 1) art.drawSoftContactTicks(c, r, fade, 'shield_ticks');
    if (level === 3) art.drawSoftFanBurst(c, 70 * pop, 11, flash, 7, 'dark_collapse');
    for (let j = 0; j < level * 3; j++) {
      const a = ((j * 0.73 - 1.1) % (Math.PI * 1.24)) - 0.47;
      const length = (18 + advance * (28 + level * 12)) * (1 + 0.35 * Math.sin(j * 13));
      c.save();
      c.translate(length * Math.cos(a), length * Math.sin(a) + t * t * 69);
      c.rotate(0.82 * j + t * (j % 2 ? 3 : -4));
      art.drawSoftShieldShard(
        c,
        (6 + level * 2.8) * (1 - 0.35 * t),
        fade,
        3 + j,
        level === 3 && j % 4 === 0,
      );
      c.restore();
    }
  } else if (n === 18) {
    const radius = p.size * (0.7 + pop * 0.3);
    art.drawSoftGroundDecal(c, p.variant as GroundDecalKind, radius, radius * 0.32, fade, 14, t);
  } else if (n === 19) {
    if (p.variant === 'jump_takeoff') {
      art.drawSoftContactTicks(c, r, fade, 'jump_ticks');
      art.drawSoftFloorSplash(c, r, flash);
    } else if (p.variant === 'land') {
      smoke(1, 0.84, 7);
      smoke(-1, 0.84, 7);
    } else {
      smoke(-dir, p.variant === 'dive' ? 1.26 : 0.78, 5);
      if (p.variant === 'dive') {
        c.scale(-dir, 0.22);
        c.translate(32, 0);
        art.drawSoftMotionStreak(c, 83, 7, fade, 2);
      }
    }
  } else if (n === 20) {
    c.rotate(p.angle);
    c.translate(-24 - 25 * advance, 0);
    art.drawSoftFloatRibbon(c, 78 + 28 * advance, 6, t * 5, fade * 0.92);
  } else if (n === 21) {
    art.drawSoftSpeedLines(c, 1280, 720, 0, 0, fade * 0.74, 27);
  }
  c.restore();
}

// One clock for court accents and the lab. No simulation RNG is consumed.
export class CourtInk {
  private marks: Mark[] = [];
  private specials: { p: ExclusiveSkillTriggerPayload; time: number }[] = [];
  clear() {
    this.marks.length = 0;
    this.specials.length = 0;
  }
  add(
    code: number,
    x: number,
    y: number,
    dx = 1,
    dy = 0,
    variant?: Mark['variant'],
    size = 48,
    lifetime?: number,
  ) {
    const id = BASE_VFX_CATALOG[code - 1].id;
    // Do not stack two contact stamps from the same hit.
    if (
      code <= 12 &&
      this.marks.some(
        (m) =>
          m.time < 0.014 &&
          Math.hypot(m.x - x, m.y - y) < 8 &&
          (id === m.id || (code >= 10 && Number(m.id.slice(0, 2)) >= 4)),
      )
    )
      return;
    if (this.marks.length >= 30) this.marks.shift();
    this.marks.push({
      id,
      x,
      y,
      angle: Math.atan2(dy, dx),
      variant,
      size,
      time: 0,
      duration:
        lifetime ??
        (code <= 3
          ? 0.39
          : code === 9
            ? 0.52
            : code >= 13 && code <= 15
              ? 0.36
              : code === 19
                ? 0.28
                : code >= 22
                  ? 0.12
                  : 0.24),
    });
  }
  special(p: ExclusiveSkillTriggerPayload) {
    if (this.specials.length >= 6) this.specials.shift();
    this.specials.push({ p: { ...p }, time: 0 });
  }
  step(dt: number) {
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const p = this.marks[i];
      if ((p.time += dt) >= p.duration) this.marks.splice(i, 1);
    }
    for (let i = this.specials.length - 1; i >= 0; i--)
      if ((this.specials[i].time += dt) >= 0.48) this.specials.splice(i, 1);
  }
  draw(c: C, layer: 'back' | 'front' | 'all' = 'all') {
    for (const p of this.marks) {
      const code = Number(p.id.slice(0, 2));
      const behind = code <= 4 || code === 10 || code === 11 || code === 15 || code >= 17;
      if (layer === 'all' || behind === (layer === 'back')) paint(c, p);
    }
    if (layer === 'back') return;
    for (const { p, time } of this.specials) {
      const id = p.skillId ?? p.skillVfxId;
      if (!id) continue;
      const hue = getCharacterVfxSpec(p.characterId).palette[0],
        t = time / 0.48,
        r = 19 + 52 * (1 - (1 - t) ** 3);
      c.save();
      c.translate(p.x, p.y);
      c.globalAlpha = (1 - t) ** 1.4;
      c.rotate(Math.atan2(p.dirY ?? 0, p.dirX ?? 1));
      if (id.endsWith('orbit') || id.endsWith('stance') || id.endsWith('skyball')) {
        c.rotate(t * 3);
        const n = id.endsWith('orbit') ? 3 : id.endsWith('stance') ? 2 : 1;
        for (let i = 0; i < n; i++) {
          c.rotate(Math.PI / n);
          c.save();
          c.scale(1, 0.38);
          arc(c, r, 0, tau, hue, 4);
          arc(c, r - 2, 0, tau, paper, 1.8);
          c.restore();
          c.save();
          c.translate(r, 0);
          for (let a = 0; a < 4; a++) {
            c.rotate(Math.PI / 2);
            slash(c, 0, 11, 3, paper);
          }
          c.restore();
        }
      } else if (id.includes('north_star') || id.includes('aegis') || id.includes('overdrive')) {
        const n = id.includes('north_star') ? 4 : id.includes('aegis') ? 6 : 8;
        c.rotate(t * (n === 8 ? -2 : 1));
        for (let i = 0; i < n; i++) {
          c.rotate(tau / n);
          arc(c, r, 0.04, tau / n - 0.05, hue, 4);
          slash(c, r * 0.48, r * 0.82, 5, hue);
          slash(c, r * 0.55, r * 0.61, 2, paper);
        }
      } else {
        const n =
          id.includes('double') || id.includes('phantom')
            ? 2
            : id.includes('eclipse') || id.includes('kitten')
              ? 1
              : 3;
        for (let i = 0; i < n; i++) {
          c.save();
          c.translate(-r * 0.25, i * 11 - 5 * (n - 1));
          c.rotate((i - (n - 1) / 2) * 0.36);
          slash(c, 0, r * 1.57, 6, hue);
          slash(c, 0, r * 1.46, 2, paper);
          c.restore();
        }
      }
      c.restore();
    }
  }
}

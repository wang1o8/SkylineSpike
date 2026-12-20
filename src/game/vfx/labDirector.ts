import { BASE_VFX_CATALOG } from './baseVfxSoftColor';
import {
  BASE_STAGE_FLOOR_Y,
  evaluateBaseVfxStagePose,
  triggerBaseVfxScenario,
  drawSoftColorGymBackdrop,
  drawSoftColorPreviewNet,
} from './baseVfxDemo';
import { BOARD07_EXCLUSIVE_STATES } from './exclusiveStoryboards';
import { CHARACTER_VFX_SPECS } from './characterVfxSpec';
import { VfxPreviewDirector, drawPreviewVolleyball } from './vfxPreviewDirector';
import { AnimeEffects, AnimePreview, aura, ribbon, TrailTail } from './animeNext';
import { getCharacterById } from '../characters';
import { CourtRenderer } from '../courtRenderer';
import { CONFIG } from '../config';
import { drawCharacter } from '../characterRenderer';
import { createInitialRig, updatePreviewRig } from '../rig';
import type { CharacterData, PoseName, VfxQualityPreset } from '../types';
import type { ExclusiveSkillTriggerPayload } from './exclusiveSkills';
import type { ExclusiveVfxSkillId } from '../skillVfx';

export const tabs = [
  'Base VFX',
  'Ball Trail',
  'Character VFX',
  'Exclusive',
  'Exclusive Skill',
  'Clash',
  'Match Preview',
] as const;
export const skills = [
  ['nishikawa', 'energize', 'takeoff'],
  ['nishikawa', 'double_spike', 'second_swing'],
  ['nishikawa', 'thunder_spike', 'impact'],
  ['akira', 'supernova_break', 'impact'],
  ['akira', 'eclipse_feint', 'feint'],
  ['akira', 'starburst_swing', 'second_swing'],
  ['celeste', 'symphony_stance', 'set_release'],
  ['celeste', 'celestial_orbit', 'set_release'],
  ['celeste', 'skyball', 'flight'],
  ['valkyrie', 'aegis_polaris', 'block_hold'],
  ['valkyrie', 'north_star', 'block_hold'],
  ['valkyrie', 'starlight_crush', 'impact'],
  ['nc_nhan', 'phantom_gust', 'takeoff'],
  ['nc_nhan', 'red_overdrive', 'overdrive'],
  ['nc_nhan', 'crimson_execution', 'impact'],
  ['cn_nghiem', 'multiverse_tempo', 'set_release'],
  ['cn_nghiem', 'sweet_spot', 'set_release'],
  ['cn_nghiem', 'kitten_dump', 'feint'],
  ['cn_nghiem', 'chaos_float', 'flight'],
] as const;
// Index into the same skill recipes as the match, in the order of the 24 state cards.
const exclusiveScenes = [
  0, 2, 1, 2, 3, 4, 5, 3, 6, 7, 8, 7, 9, 10, 11, 9, 12, 12, 13, 14, 16, 17, 18, 15,
] as const;
export type Item = { name: string; owner?: string; note?: string };
export const catalog: Item[][] = [
  BASE_VFX_CATALOG.map((b) => ({ name: b.viTitle, note: b.enTitle })),
  [
    'Tung bóng chậm',
    'Chuyền bổng',
    'Phát bóng lắc',
    'Đập nhanh',
    'Đổi hướng khi chắn',
    'Vệt độc quyền',
  ].map((name) => ({ name })),
  CHARACTER_VFX_SPECS.map((s) => ({
    name: s.displayName,
    owner: s.id,
    note: s.rank + '  /  ' + s.element,
  })),
  BOARD07_EXCLUSIVE_STATES.map((s) => ({ name: s.titleVi, owner: s.ownerId, note: s.ownerLabel })),
  skills.map(([owner, name]) => ({
    owner,
    name: name
      .split('_')
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(' '),
    note: owner.toUpperCase(),
  })),
  [
    ['nishikawa', 'valkyrie'],
    ['hana', 'rin'],
    ['akira', 'kaya'],
    ['nc_nhan', 'valkyrie'],
    ['sora', 'rin'],
  ].map(([owner, note]) => ({
    owner,
    name: owner.toUpperCase() + ' × ' + note.toUpperCase(),
    note,
  })),
  [
    'Phát bóng',
    'Đập bóng',
    'Chắn bóng',
    'Đánh qua lại',
    'Kỹ năng độc quyền',
    'Đối đầu',
    'Nhiều hiệu ứng',
  ].map((name) => ({ name })),
];
const dt = 1 / 60,
  radius = CONFIG.physics.ballVisualRadius;
type C = CanvasRenderingContext2D;
export class LabDirector {
  private director = new VfxPreviewDirector();
  private fx = this.director.effects;

  private preview = new AnimePreview();
  private next = new AnimeEffects();
  private tail = new TrailTail();
  private history: { x: number; y: number }[] = [];
  private rigs = Array.from({ length: 6 }, () => createInitialRig(0));
  private court?: CourtRenderer;
  private owner: string | null = null;
  frame = 0;
  get length() {
    if (this.tab === 1 && (this.index === 3 || this.index === 5)) return 48;
    return this.tab === 6 && this.index === 3 ? 216 : this.tab === 0 ? 92 : 144;
  }
  constructor(
    readonly tab: number,
    readonly index: number,
    readonly player: CharacterData,
    readonly quality: VfxQualityPreset,
    readonly solo = false,
  ) {
    if (tab === 6 || tab === 5) this.court = new CourtRenderer();
    this.fx.setQualityPreset(quality);
    this.fx.setRenderBackdrop('court');
    this.director.setModeAndCharacter('vfx_skill', player.id);
    this.reset();
  }
  reset() {
    this.frame = 0;
    this.landed = null;
    this.director.reset();
    this.fx.reseed(1732);
    this.preview.clear();
    this.next.clear();
    this.tail.clear();
    this.history = [];
    this.owner = null;
    this.rigs = this.rigs.map(() => createInitialRig(0));
  }
  dispose() {
    this.director.dispose();
    this.court?.releaseCaches();
  }
  private actor(
    c: C,
    i: number,
    ch: CharacterData,
    x: number,
    y: number,
    pose: PoseName,
    facing: 1 | -1 = 1,
    powered = false,
  ) {
    const rig = this.rigs[i];
    updatePreviewRig(rig, pose, dt, this.frame * dt, 0, 0, powered ? 0.8 : 0, 'focused');
    if (powered) aura(c, ch.id, x, y, this.frame * dt, this.quality);
    drawCharacter(c, rig, rig.blendPose, ch, {
      x,
      y,
      facing,
      grounded: y >= CONFIG.court.floorY - 5,
      vfxQuality: this.quality,
      vfxBackdrop: 'court',
    });
  }
  private split(id: string | null) {
    this.tail.capture(this.history, 0, this.history.length, this.owner, 820);
    this.history = [];
    this.owner = id;
  }
  private ball(c: C, x: number, y: number) {
    const prev = this.history.at(-1);
    const b = {
      x,
      y,
      vx: prev ? (x - prev.x) * 60 : 0,
      vy: prev ? (y - prev.y) * 60 : 0,
      active: true,
    };
    this.tail.draw(c, this.quality);
    ribbon(
      c,
      this.history,
      0,
      this.history.length,
      x,
      y,
      Math.hypot(b.vx, b.vy),
      this.owner,
      this.quality,
      this.tab === 1 && this.index === 3 ? 'attack' : 'pass',
    );
    this.history.push({ x, y });
    if (this.history.length > 24) this.history.shift();
    drawPreviewVolleyball(c, x, y, radius, this.frame * 0.16);
  }
  private front(c: C) {
    this.next.lines(c, this.quality);
    this.fx.drawParticlesFront(c);
    this.next.draw(c, this.quality);
  }
  private screen(c: C) {
    this.fx.drawCallouts(c, true);
    this.fx.drawImpactFrame(c);
  }
  private trigger(i: number, x: number, y: number) {
    const [characterId, key, phase] = skills[i];
    const skillId: ExclusiveVfxSkillId = `exc_${characterId}_${key}` as ExclusiveVfxSkillId;
    const p: ExclusiveSkillTriggerPayload = {
      characterId,
      skillId,
      phase,
      x,
      y,
      dirX: 740,
      dirY: 210,
      netX: 640,
      netTopY: CONFIG.court.netTopY,
      floorY: CONFIG.court.floorY,
      targetX: x + 210,
      targetY: y - 40,
      chargeRatio: 1,
      contactHeightMeters: 4.2,
      stackCount: 4,
      isSweetSpot: true,
      isSecondSwing: true,
      overdriveActive: true,
      stance: 'allegro',
      team: 'left',
    };
    this.fx.triggerExclusiveSkillVfx(p);
  }
  advance(c: C) {
    if (this.frame >= this.length) this.reset();
    const f = this.frame++,
      t = f / this.length,
      i = this.index,
      ch = this.player;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (this.tab !== 2) this.fx.update(dt);
    this.next.step(dt);
    this.tail.step(dt);
    if (this.tab === 3) {
      this.match(c, f);
    } else if (this.tab === 0) {
      const id = BASE_VFX_CATALOG[i].id;
      const pose = evaluateBaseVfxStagePose(id, Math.max(0, (f - 14) / 78));
      if (f === (i < 3 ? 20 : 14)) triggerBaseVfxScenario(this.fx, id);
      const wide = i === 17 || i === 18 || i === 20;
      const centerX =
        i >= 12 && i <= 14
          ? 676
          : i === 3
            ? 550
            : i === 16 || i === 24
              ? 690
              : i === 19
                ? 625
                : 640;
      const centerY =
        i < 3
          ? 557
          : i === 19
            ? 403
            : i === 8 || i === 4 || i === 5 || (i >= 12 && i <= 14)
              ? 474
              : i === 16 || i === 24
                ? 390
                : 418;
      const zoom = wide
        ? 1
        : i < 3 || i === 19
          ? 3.65
          : i === 16 || i === 24
            ? 2.18
            : i >= 9 && i <= 14
              ? 2.38
              : 2.72;
      c.save();
      c.translate(640, 360);
      c.scale(zoom, zoom);
      c.translate(-centerX, wide ? -360 : -centerY);
      drawSoftColorGymBackdrop(c, 1280, 720, BASE_STAGE_FLOOR_Y, false);
      if (pose.showNet)
        drawSoftColorPreviewNet(c, pose.netX, pose.netTopY, BASE_STAGE_FLOOR_Y, 440);
      this.fx.drawParticlesBack(c);
      if (pose.showPlayer) {
        const anchor = evaluateBaseVfxStagePose(id, 0);
        const strike = i === 3 || (i >= 9 && i <= 11) || i >= 21;
        const block = i === 6 || i === 15 || i === 16;
        const dx = strike ? 43 : block ? 15 : i === 5 ? 6 : 47;
        const h = strike ? 119 : block ? 133 : i === 5 ? 139 : 82;
        const elapsed = f - 14;
        const y = Math.min(
          BASE_STAGE_FLOOR_Y,
          anchor.ballY + h + (strike || block ? Math.min(115, 0.12 * elapsed * elapsed) : 0),
        );
        const rig = this.rigs[0];
        rig.animActionId = strike
          ? i === 3
            ? 'serve_hit'
            : 'swing'
          : block
            ? 'block'
            : i === 4
              ? 'receive'
              : i === 5
                ? 'set'
                : null;
        rig.animFrameCursor = rig.animActionId
          ? Math.min(5, Math.max(0, 2.35 + elapsed * 0.117))
          : null;
        rig.strikeTarget =
          strike && Math.abs(elapsed) < 12
            ? { x: anchor.ballX, y: anchor.ballY, remaining: 0.115 * (1 - Math.abs(elapsed) / 12) }
            : undefined;
        c.save();
        if (i >= 21 && i <= 23 && this.fx.getImpactFrameState().active) c.filter = 'brightness(0)';
        this.actor(
          c,
          0,
          ch,
          anchor.ballX - dx,
          y,
          strike && elapsed < -3
            ? 'spike_windup'
            : strike && elapsed > 9
              ? 'spike_follow'
              : pose.pose,
          pose.facing,
        );
        c.restore();
      }
      this.front(c);
      if (pose.showBall) this.ball(c, pose.ballX, pose.ballY);
      this.fx.drawCallouts(c, false);
      c.restore();
      this.fx.drawImpactFrame(c, zoom, 360 - centerY * zoom);
      if (pose.cinemaAmount > 0) this.fx.drawCinemaBars(c, pose.cinemaAmount);
    } else if (this.tab === 2) {
      const a = this.director.step(ch, dt);
      drawSoftColorGymBackdrop(c, 1280, 720, 604, true);
      c.save();
      c.translate(640, 360);
      c.scale(2.15, 2.15);
      c.translate(-640, -480);
      if (!this.solo) {
        this.actor(c, 0, ch, a.worldX, a.worldY, a.pose);
      }
      this.preview.draw(c, ch.id, a, dt, true, this.quality, ch.skill.trigger, this.solo);
      if (!this.solo) {
        this.front(c);
        if (a.ball.visible) drawPreviewVolleyball(c, a.ball.x, a.ball.y, radius, a.ball.rotation);
        this.fx.drawCallouts(c, true);
      }
      c.restore();
    } else if (this.tab === 1) {
      drawSoftColorGymBackdrop(c, 1280, 720, 600, true);
      const u = t * 2 - 1;
      const x = i === 0 ? 640 + u * 32 : i === 4 ? 740 - 510 * Math.abs(u) : 145 + 990 * t;
      const y =
        i === 0
          ? 290 + 170 * u * u
          : i === 1
            ? 189 + 300 * u * u
            : i === 2
              ? 355 + 16 * Math.sin(t * 19)
              : i === 4
                ? 259 + 200 * Math.abs(u)
                : 230 + 0.23 * (x - 145);
      if (f === 0 || (i === 4 && f === 72)) this.split(i === 5 ? ch.id : null);
      if (i === 4 && f === 72) this.fx.spawnBlockEventVfx(x, y, -1);
      this.front(c);
      this.ball(c, x, y);
    } else this.match(c, f);
    c.restore();
  }
  private match(c: C, f: number) {
    const { index: i, tab, player: ch } = this;
    const clash = tab === 5 || (tab === 6 && (i === 5 || i === 6));
    const skill = tab === 3 ? exclusiveScenes[i] : tab === 4 ? i : tab === 6 && i === 4 ? 2 : -1;
    const defense = tab === 5 ? catalog[5][i].note! : 'valkyrie';
    const hitter = skill >= 0 ? getCharacterById(skills[skill][0]) : ch;
    const blocker = getCharacterById(defense);
    const rally = tab === 6 && i === 3,
      serve = tab === 6 && i === 0,
      block = clash || (tab === 6 && i === 2);
    const a = skill >= 0 ? skills[skill][2] : null;
    const set = a === 'set_release',
      guard = a === 'block_hold',
      launch = a === 'flight' || serve;
    const contact = rally ? f % 54 : Math.max(0, f - 40);
    const net = CONFIG.court.netX,
      floor = CONFIG.court.floorY;
    const ox = launch ? 220 : guard ? 650 : 548,
      oy =
        skill === 2
          ? floor - CONFIG.units.pxPerVerticalMeter * 4.05
          : launch
            ? 394
            : guard
              ? 292
              : 271;
    let x = ox,
      y = oy;
    if (rally) {
      x = 640 - 393 * Math.cos((Math.PI * f) / 54);
      y = 466 - 245 * Math.sin((Math.PI * contact) / 54);
      if (contact === 0) {
        this.split(null);
        this.next.emit('receive', { x, y, vx: 0, vy: -600 });
        this.fx.spawnReceiveEventVfx(x, y, 0, -1);
      }
    } else if (f < 40) {
      x = ox - (40 - f) * 3;
      y = oy + (40 - f) ** 2 * 0.095;
    } else {
      const v = contact / 60;
      x = ox + v * (launch ? 510 : set ? 265 : 705);
      y = oy + v * (launch ? -420 : set ? -350 : 140) + v * v * (launch ? 386 : 255);
      if (f === 40) {
        this.split(skill >= 0 || clash ? hitter.id : null);
        const kind = launch ? 'serve' : set ? 'set' : guard ? 'block' : 'spike';
        this.next.emit(kind, { x, y, vx: 700, vy: set ? -320 : 150 }, this.owner);
        if (tab === 3 && (i === 7 || i === 15)) this.fx.spawnShieldBreakShatter(x, y, -1, 2);
        else if (tab === 3 && i === 11) this.fx.spawnSetEventVfx(x, y);
        else if (tab === 3 && i === 16)
          this.next.emit('charge', { x: x - 38, y: y + 60, vx: 1, vy: 0 }, hitter.id);
        else if (tab === 3 && i === 1) this.fx.triggerSpeedLines(x, y, 1, 700, 150);
        else if (skill >= 0) this.trigger(skill, x, y);
        else if (serve) this.fx.spawnPowerServeVfx(x, y, 510, -420);
        else this.fx.spawnImpactBurst(x, y, 'PERFECT', true, 1, undefined, 700, 140);
      }
      if (block && f >= 48) {
        x = 642 - (f - 48) * 8;
        y = 294 + 5 * (f - 48) + 0.09 * (f - 48) ** 2;
        if (f === 48) {
          this.split(clash ? blocker.id : null);
          this.next.emit(
            'block',
            { x, y, vx: -490, vy: 300 },
            this.owner,
            clash ? hitter.id : null,
          );
          this.fx.spawnBlockEventVfx(x, y, -1, '#fff', true, 'block', -490, 300);
          if (tab === 6 && i === 6)
            for (const j of [2, 5, 7, 10, 14, 16])
              this.trigger(j, 310 + j * 38, 310 + (j % 3) * 48);
        }
      }
      if (skill === 8) {
        x = ox + 490 * v;
        y = oy - 655 * v + 440 * v * v;
      }
      if (skill === 18) {
        y += 18 * Math.sin(v * 16);
        x += 12 * Math.sin(v * 22);
      }
      if (a === 'feint') {
        x = ox + 240 * v;
        y = oy - 65 * v + 590 * v * v;
      }
      if (y >= floor - radius && !this.landed) {
        this.landed = { x, y: floor - radius };
        this.fx.spawnFloorSlam(x, floor, skill >= 0 ? 'skill' : 'heavy');
      }
      if (this.landed) ({ x, y } = this.landed);
    }
    if (tab === 4 || tab === 3) drawSoftColorGymBackdrop(c, 1280, 720, floor, true);
    else {
      this.court!.update(dt);
      this.court!.drawBackground(c, 0);
    }
    c.save();
    this.next.camera(c);
    if (tab === 4 || tab === 3) {
      c.translate(640, 360);
      c.scale(1.5, 1.5);
      c.translate(-ox, -(oy + 57));
    }
    this.fx.drawParticlesBack(c);
    if (tab !== 4 && tab !== 3) {
      for (const [j, id] of ['mio', 'kaya', 'sora', 'yuki'].entries()) {
        this.actor(
          c,
          j + 2,
          getCharacterById(id),
          [245, 405, 903, 1045][j],
          floor,
          rally && contact < 12 ? 'receive' : 'idle',
          j < 2 ? 1 : -1,
        );
      }
    }
    const rise = Math.max(0, 1 - ((f - 40) / 35) ** 2);
    const px = rally ? 508 : ox - 34;
    const pose: PoseName = rally
      ? 'idle'
      : f < 20
        ? 'jump'
        : f < 40
          ? 'spike_windup'
          : f < 55
            ? set
              ? 'set'
              : guard
                ? 'block'
                : launch
                  ? 'serve_hit'
                  : 'spike_swing'
            : f < 74
              ? 'spike_follow'
              : 'idle';
    this.actor(
      c,
      0,
      hitter,
      px,
      floor - (floor - oy - 110) * rise,
      pose,
      1,
      (skill >= 0 || clash) && f < 65,
    );
    if (tab !== 4 && tab !== 3)
      this.actor(
        c,
        1,
        blocker,
        677,
        floor - (block ? 200 * Math.max(0, 1 - ((f - 48) / 29) ** 2) : 0),
        block && f > 26 && f < 70 ? 'block' : 'idle',
        -1,
        clash && f < 66,
      );
    if (this.court) this.court.drawNet(c, 0);
    this.front(c);
    this.ball(c, x, y);
    c.restore();
    this.screen(c);
  }
  private landed: { x: number; y: number } | null = null;
}

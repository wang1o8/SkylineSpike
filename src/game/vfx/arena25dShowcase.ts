// 2.5D Flat-Shaded Volleyball Arena Diorama + High-Impact VFX & Camera Director.
// 100% procedural Canvas 2D vector/gradient rendering (zero external assets, zero ctx.shadowBlur).
// Fixed 60Hz deterministic simulation supporting Pause, +1F single-step, Slow-mo, and live layer toggles.

import {
  ARENA_25D_ACES,
  drawWebtoonCutIn,
  getArena25dAce,
  type Arena25dAceId,
  type Arena25dAceProfile,
} from './arena25dCutIn';
import {
  MANHWA_CHARACTER_ROSTER,
  MANHWA_POSE_META,
  computeVelocityDeformation,
  createManhwaSpringState,
  drawManhwaCharacter,
  getManhwaCharacterSpec,
  stepManhwaSpring,
  type ManhwaCharacterId,
  type ManhwaLodMode,
  type ManhwaPoseId,
  type ManhwaSpringState,
} from './manhwaCharacterRenderer';

export type Arena25dStageMode = 'arena' | 'lod_lab';

export interface LodInspectorConfig {
  readonly charId: ManhwaCharacterId;
  readonly lodMode: ManhwaLodMode;
  readonly pose: ManhwaPoseId;
  readonly vx: number;
  readonly vy: number;
  readonly eyeTrailEnabled: boolean;
  readonly showProportionOverlay: boolean;
  readonly autoOscillateVelocity: boolean;
}

export const DEFAULT_LOD_INSPECTOR_CONFIG: LodInspectorConfig = {
  charId: 'nishikawa',
  lodMode: 'GAMEPLAY',
  pose: 'spike_windup',
  vx: 180,
  vy: -380,
  eyeTrailEnabled: false,
  showProportionOverlay: false,
  autoOscillateVelocity: false,
};

export type Arena25dThemeId = 'pro_blue_green' | 'gym_maple_25d' | 'colosseum_night';
export type Arena25dPresetId =
  | 'thunder_spike'
  | 'double_jump_boom'
  | 'kill_block'
  | 'cutin_showcase';

export interface Arena25dLayers {
  dutchTilt: boolean;
  hitStop: boolean;
  impactFrame: boolean;
  chromaticAberration: boolean;
  airRefraction: boolean;
  webtoonCutIn: boolean;
  floorReflection: boolean;
  matchHud: boolean;
}

export const DEFAULT_ARENA_25D_LAYERS: Arena25dLayers = {
  dutchTilt: true,
  hitStop: true,
  impactFrame: true,
  chromaticAberration: true,
  airRefraction: true,
  webtoonCutIn: true,
  floorReflection: true,
  matchHud: true,
};

export interface Arena25dThemeMeta {
  readonly id: Arena25dThemeId;
  readonly label: string;
  readonly shortDesc: string;
}

export const ARENA_25D_THEMES: readonly Arena25dThemeMeta[] = [
  {
    id: 'pro_blue_green',
    label: 'Nhà thi đấu Xanh–Lục',
    shortDesc: 'Viền xanh dương, lòng sân lục mint, khán đài đỏ & bảng LED',
  },
  {
    id: 'gym_maple_25d',
    label: 'Gym Gỗ Ấm 2.5D',
    shortDesc: 'Sàn gỗ bóng phối cảnh, tia nắng cửa sổ volumetric',
  },
  {
    id: 'colosseum_night',
    label: 'Đấu trường Đêm',
    shortDesc: 'Tương phản cao, đèn spotlight chiếu điểm làm bật VFX',
  },
];

export interface Arena25dPresetMeta {
  readonly id: Arena25dPresetId;
  readonly label: string;
  readonly shortDesc: string;
  readonly durationSec: number;
}

export const ARENA_25D_PRESETS: readonly Arena25dPresetMeta[] = [
  {
    id: 'thunder_spike',
    label: 'Đập Uy Lực (Apex)',
    shortDesc: 'Bật 3.69m → Cut-in → Hit-stop → Sét cắm sàn & Sóng xung kích',
    durationSec: 3.15,
  },
  {
    id: 'double_jump_boom',
    label: 'Đập 2 Nhịp (Boom)',
    shortDesc: 'Nhịp nhá trên không + cú quất kép nén sóng khí mạnh',
    durationSec: 3.35,
  },
  {
    id: 'kill_block',
    label: 'Chắn Nổ Lưới',
    shortDesc: 'Pha khóa bóng trên đỉnh lưới kèm chấn động ngược',
    durationSec: 2.95,
  },
  {
    id: 'cutin_showcase',
    label: 'Cận cảnh Cut-in',
    shortDesc: 'Soi nét vẽ Korean Webtoon, mắt phát sáng & hào quang',
    durationSec: 2.8,
  },
];

export interface Arena25dTelemetry {
  readonly frameIndex: number;
  readonly timeSec: number;
  readonly durationSec: number;
  readonly phaseLabel: string;
  readonly speedKmh: number;
  readonly jumpHeightM: number;
  readonly dutchAngleDeg: number;
  readonly isHitStop: boolean;
  readonly isImpactFrame: boolean;
  readonly isCutInActive: boolean;
}

interface AthletePose25d {
  readonly slotKey: string;
  readonly charId: ManhwaCharacterId;
  readonly role: 'ace' | 'setter' | 'wing' | 'blocker' | 'defender' | 'libero';
  readonly team: 'left' | 'right';
  readonly x: number; // 1280 virtual court X
  readonly floorY: number; // 2.5D depth ground Y (495..635)
  readonly liftY: number; // height above floorY
  readonly vx: number; // horizontal velocity for motion skew
  readonly vy: number; // vertical velocity for squash & stretch (negative = upward)
  readonly scale: number;
  readonly facing: 1 | -1;
  readonly lean: number; // radians
  readonly armPose: 'ready' | 'set' | 'windup' | 'swing' | 'block' | 'dive' | 'recoil';
  readonly nameTag: string;
  readonly eyeGlow: number; // 0..1
  readonly glowColor: string;
}

interface TrailPoint {
  x: number;
  y: number;
  r: number;
}

const VIRTUAL_W = 1280;
const VIRTUAL_H = 720;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export class Arena25dDirector {
  private stageMode: Arena25dStageMode = 'arena';
  private themeId: Arena25dThemeId = 'pro_blue_green';
  private aceId: Arena25dAceId = 'nishikawa';
  private presetId: Arena25dPresetId = 'thunder_spike';
  private layers: Arena25dLayers = { ...DEFAULT_ARENA_25D_LAYERS };
  private inspector: LodInspectorConfig = { ...DEFAULT_LOD_INSPECTOR_CONFIG };

  private timeSec = 0;
  private clockSec = 0;
  private frameIndex = 0;
  private manualCutInTimer = 0;
  private readonly courtSprings = new Map<string, ManhwaSpringState>();
  private readonly inspectorSpring: ManhwaSpringState = createManhwaSpringState();

  setStageMode(mode: Arena25dStageMode): void {
    this.stageMode = mode;
  }

  configureInspector(config: LodInspectorConfig): void {
    this.inspector = { ...config };
  }

  configure(
    themeId: Arena25dThemeId,
    aceId: Arena25dAceId,
    presetId: Arena25dPresetId,
    layers: Arena25dLayers
  ): void {
    const presetChanged = this.presetId !== presetId;
    this.themeId = themeId;
    this.aceId = aceId;
    this.presetId = presetId;
    this.layers = { ...layers };
    if (presetChanged) {
      this.reset();
    }
  }

  setLayers(layers: Arena25dLayers): void {
    this.layers = { ...layers };
  }

  reset(): void {
    this.timeSec = 0;
    this.frameIndex = 0;
    this.manualCutInTimer = 0;
    this.courtSprings.clear();
  }

  triggerCutInNow(): void {
    this.manualCutInTimer = 0.72;
  }

  getPresetMeta(): Arena25dPresetMeta {
    return ARENA_25D_PRESETS.find((p) => p.id === this.presetId) ?? ARENA_25D_PRESETS[0];
  }

  getInspectorEffectiveVelocity(): { vx: number; vy: number } {
    if (!this.inspector.autoOscillateVelocity) {
      return { vx: this.inspector.vx, vy: this.inspector.vy };
    }
    const waveX = Math.sin(this.clockSec * 3.1) * 980;
    const waveY = Math.cos(this.clockSec * 2.4) * 1150;
    return { vx: waveX, vy: waveY };
  }

  step(dt: number, loop: boolean): Arena25dTelemetry {
    const safeDt = Math.max(0, Math.min(0.05, dt));
    const duration = this.getPresetMeta().durationSec;
    this.clockSec += safeDt;
    this.frameIndex += 1;

    if (this.manualCutInTimer > 0) {
      this.manualCutInTimer = Math.max(0, this.manualCutInTimer - safeDt);
    }

    if (this.stageMode === 'lod_lab') {
      const spec = getManhwaCharacterSpec(this.inspector.charId);
      const vel = this.getInspectorEffectiveVelocity();
      stepManhwaSpring(this.inspectorSpring, spec, vel.vx, vel.vy, safeDt);
      return this.getTelemetry();
    }

    // Apply dramatic bullet-time slowdown during Cut-in & freeze during Hit-stop
    const rawT = this.timeSec;
    let timeScale = 1.0;
    if (this.presetId !== 'cutin_showcase') {
      const hitStopStart = this.presetId === 'double_jump_boom' ? 1.38 : 1.18;
      const hitStopEnd = hitStopStart + 0.11;
      const cutStart = this.presetId === 'double_jump_boom' ? 0.74 : 0.56;
      const cutEnd = cutStart + 0.56;

      if (this.layers.hitStop && rawT >= hitStopStart && rawT < hitStopEnd) {
        timeScale = 0.08;
      } else if (this.layers.webtoonCutIn && rawT >= cutStart && rawT < cutEnd) {
        timeScale = 0.55;
      }
    }

    this.timeSec += safeDt * timeScale;
    if (this.timeSec >= duration) {
      this.timeSec = loop ? this.timeSec % duration : duration;
    }

    // Step damped secondary spring physics for all 6 court athletes
    const ace = getArena25dAce(this.aceId);
    const scene = computeDioramaState(this.presetId, ace, this.timeSec, this.clockSec);
    for (const p of scene.athletes) {
      let sp = this.courtSprings.get(p.slotKey);
      if (!sp) {
        sp = createManhwaSpringState();
        this.courtSprings.set(p.slotKey, sp);
      }
      stepManhwaSpring(sp, getManhwaCharacterSpec(p.charId), p.vx, p.vy, safeDt * timeScale);
    }

    return this.getTelemetry();
  }

  getTelemetry(): Arena25dTelemetry {
    const ace = getArena25dAce(this.aceId);
    const meta = this.getPresetMeta();
    const t = this.timeSec;

    if (this.stageMode === 'lod_lab') {
      const spec = getManhwaCharacterSpec(this.inspector.charId);
      return {
        frameIndex: this.frameIndex,
        timeSec: this.clockSec,
        durationSec: meta.durationSec,
        phaseLabel: `LOD LAB · ${spec.name.toUpperCase()} (${this.inspector.lodMode})`,
        speedKmh: ace.peakSpeedKmh,
        jumpHeightM: ace.peakJumpM,
        dutchAngleDeg: 0,
        isHitStop: false,
        isImpactFrame: false,
        isCutInActive: false,
      };
    }

    if (this.presetId === 'cutin_showcase') {
      return {
        frameIndex: this.frameIndex,
        timeSec: t,
        durationSec: meta.durationSec,
        phaseLabel: 'CUT-IN SHOWCASE',
        speedKmh: ace.peakSpeedKmh,
        jumpHeightM: ace.peakJumpM,
        dutchAngleDeg: 0,
        isHitStop: false,
        isImpactFrame: false,
        isCutInActive: true,
      };
    }

    const hitStart = this.presetId === 'double_jump_boom' ? 1.38 : 1.18;
    const hitEnd = hitStart + 0.11;
    const impactEnd = hitEnd + 0.08;
    const cutStart = this.presetId === 'double_jump_boom' ? 0.74 : 0.56;
    const cutEnd = cutStart + 0.56;

    const isHitStop = this.layers.hitStop && t >= hitStart && t < hitEnd;
    const isImpactFrame = this.layers.impactFrame && t >= hitEnd && t < impactEnd;
    const isCutInActive =
      (this.layers.webtoonCutIn && t >= cutStart && t < cutEnd) || this.manualCutInTimer > 0;

    let phaseLabel = 'LẤY ĐÀ & CHUYỀN BÓNG';
    if (isCutInActive) phaseLabel = 'WEBTOON CUT-IN';
    else if (isHitStop) phaseLabel = 'HIT-STOP (KHỰNG CHẠM)';
    else if (isImpactFrame) phaseLabel = 'IMPACT FRAME';
    else if (t >= impactEnd && t < impactEnd + 0.55) phaseLabel = 'VA CHẠM & SÓNG XUNG KÍCH';
    else if (t >= impactEnd + 0.55) phaseLabel = 'POINT SCORED';

    const speedMultiplier =
      this.presetId === 'double_jump_boom' ? 1.06 : this.presetId === 'kill_block' ? 0.8 : 1.0;
    const jumpMultiplier =
      this.presetId === 'double_jump_boom' ? 1.04 : this.presetId === 'kill_block' ? 0.93 : 1.0;

    const dutchAngleDeg = this.computeDutchAngleDeg(t);

    return {
      frameIndex: this.frameIndex,
      timeSec: t,
      durationSec: meta.durationSec,
      phaseLabel,
      speedKmh: Number((ace.peakSpeedKmh * speedMultiplier).toFixed(2)),
      jumpHeightM: Number((ace.peakJumpM * jumpMultiplier).toFixed(2)),
      dutchAngleDeg: Number(dutchAngleDeg.toFixed(1)),
      isHitStop,
      isImpactFrame,
      isCutInActive,
    };
  }

  private computeDutchAngleDeg(t: number): number {
    if (!this.layers.dutchTilt || this.presetId === 'cutin_showcase') return 0;
    const hitStart = this.presetId === 'double_jump_boom' ? 1.38 : 1.18;
    const sign = this.presetId === 'kill_block' ? 1 : -1;
    if (t < hitStart - 0.5) {
      return lerp(0, sign * 2.2, t / Math.max(0.01, hitStart - 0.5));
    }
    if (t < hitStart) {
      return lerp(sign * 2.2, sign * 5.2, (t - (hitStart - 0.5)) / 0.5);
    }
    if (t < hitStart + 0.95) {
      const surge = easeOutCubic((t - hitStart) / 0.16);
      return lerp(sign * 5.2, sign * 8.4, surge);
    }
    return lerp(sign * 8.4, sign * 3.8, (t - (hitStart + 0.95)) / 0.95);
  }

  render(ctx: CanvasRenderingContext2D, cssW: number, cssH: number): void {
    const ace = getArena25dAce(this.aceId);
    const tel = this.getTelemetry();
    const t = this.timeSec;

    // Fit 1280x720 into available stage cleanly (cover-preserve 16:9 letterbox-free fill)
    const scaleX = cssW / VIRTUAL_W;
    const scaleY = cssH / VIRTUAL_H;
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (cssW - VIRTUAL_W * scale) * 0.5;
    const offsetY = (cssH - VIRTUAL_H * scale) * 0.5;

    ctx.save();
    ctx.fillStyle = '#0B0F1A';
    ctx.fillRect(0, 0, cssW, cssH);

    // Clip to 16:9 viewport frame
    ctx.beginPath();
    ctx.rect(offsetX, offsetY, VIRTUAL_W * scale, VIRTUAL_H * scale);
    ctx.clip();

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    if (this.stageMode === 'lod_lab') {
      drawLodInspectorStage(
        ctx,
        this.inspector,
        this.getInspectorEffectiveVelocity(),
        this.inspectorSpring,
        this.clockSec,
        this.layers.chromaticAberration
      );
      ctx.restore();
      return;
    }

    // Compute dynamic camera transform (Dutch Tilt + Zoom + Directional Shake)
    const hitStart = this.presetId === 'double_jump_boom' ? 1.38 : 1.18;
    const impactStart = hitStart + 0.11;
    const impactAge = t - impactStart;

    let camZoom = 1.03;
    let shakeX = 0;
    let shakeY = 0;
    const dutchRad = (tel.dutchAngleDeg * Math.PI) / 180;

    if (this.layers.dutchTilt && this.presetId !== 'cutin_showcase') {
      if (t >= hitStart - 0.45 && t < impactStart + 0.85) {
        const zoomEnv = easeOutCubic(clamp01((t - (hitStart - 0.45)) / 0.45));
        camZoom = 1.03 + zoomEnv * 0.085;
      } else if (t >= impactStart + 0.85) {
        camZoom = lerp(1.115, 1.04, (t - (impactStart + 0.85)) / 0.9);
      }
      if (impactAge >= 0 && impactAge < 0.34) {
        const decay = 1 - impactAge / 0.34;
        const amp = 14 * decay * decay;
        shakeX = Math.sin(this.frameIndex * 2.7) * amp;
        shakeY = Math.cos(this.frameIndex * 3.4) * amp * 0.72;
      }
    }

    // --- WORLD LAYER (with Dutch Tilt & Camera Zoom) ---
    ctx.save();
    ctx.translate(VIRTUAL_W * 0.5 + shakeX, VIRTUAL_H * 0.52 + shakeY);
    ctx.rotate(dutchRad);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-VIRTUAL_W * 0.5, -VIRTUAL_H * 0.52);

    // 1. 2.5D Arena Backdrop, Bleachers, LED Scoreboard, Dasher Boards & Perspective Court
    drawArena25dEnvironment(ctx, this.themeId, this.clockSec, ace);

    // 2. Compute 3v3 athletes + volleyball + impact coordinates
    const scene = computeDioramaState(this.presetId, ace, t, this.clockSec);

    // 3. Floor Shockwave Ring (flat 2.5D perspective ellipse ON the court surface beneath players)
    if (scene.floorShockProgress > 0) {
      drawFloorShockwave25d(
        ctx,
        scene.impactX,
        scene.impactY,
        scene.floorShockProgress,
        ace,
        this.layers.chromaticAberration
      );
    }

    // 4. Glossy Floor Reflections under players & net pole
    if (this.layers.floorReflection) {
      drawCourtFloorReflections(ctx, scene.athletes, this.themeId, this.clockSec);
    }

    // 5. Back-half athletes (sorted by floorY), then Net, then Front-half athletes
    const sorted = [...scene.athletes].sort((a, b) => a.floorY - b.floorY);
    for (const p of sorted) {
      if (p.floorY < 548) {
        drawManhwaCourtAthlete(
          ctx,
          p,
          this.courtSprings.get(p.slotKey),
          this.clockSec,
          this.layers.chromaticAberration
        );
      }
    }

    // 2.5D Volleyball Net + Padded Blue Pole
    drawArena25dNet(ctx, this.themeId, this.layers.floorReflection, scene.netRattle);

    for (const p of sorted) {
      if (p.floorY >= 548) {
        drawManhwaCourtAthlete(
          ctx,
          p,
          this.courtSprings.get(p.slotKey),
          this.clockSec,
          this.layers.chromaticAberration
        );
      }
    }

    // 6. Mid-Air Spike Flash, Energy Lightning Bolt / Slash Arc, Ball Trail & Volleyball
    drawBallEnergyTrail(ctx, scene.ballTrail, ace, this.layers.chromaticAberration);

    if (scene.boltAlpha > 0.01) {
      drawSpikeLightningBolt(
        ctx,
        scene.boltStartX,
        scene.boltStartY,
        scene.impactX,
        scene.impactY,
        scene.boltAlpha,
        ace,
        this.clockSec,
        this.presetId === 'double_jump_boom',
        this.layers.chromaticAberration
      );
    }

    if (scene.doubleJumpRing > 0) {
      drawAirStepRing(ctx, scene.aceHandX, scene.aceHandY + 42, scene.doubleJumpRing, ace);
    }

    if (scene.blockBurst > 0) {
      drawNetBlockBurst(ctx, scene.impactX, scene.impactY - 190, scene.blockBurst, ace);
    }

    drawVolleyball25d(ctx, scene.ballX, scene.ballY, scene.ballRadius, scene.ballSpin, scene.ballHeat, ace);

    // 7. Air Refraction Distortion Rings around impact / spike hand
    if (this.layers.airRefraction && scene.refractionStrength > 0.01) {
      drawAirRefractionOverlay(
        ctx,
        scene.refractionX,
        scene.refractionY,
        scene.refractionStrength,
        ace
      );
    }

    // 8. Volumetric Overhead Arena Rim Beams (subtle front pass for atmospheric depth)
    drawVolumetricArenaBeams(ctx, this.themeId, this.clockSec);

    ctx.restore(); // end World Camera Transform

    // --- SCREEN-SPACE POST-PROCESSING & JUICE LAYERS ---

    // 9. Impact Frame (high-contrast stark B&W + inverted flash + jagged strike silhouette)
    if (tel.isImpactFrame) {
      drawImpactFrameOverlay(ctx, ace, scene.impactX, scene.impactY, this.clockSec);
    }

    // 10. Screen-edge Chromatic Aberration Fringes + Dynamic Speed Lines on impact
    if (this.layers.chromaticAberration && scene.screenJuice > 0.02) {
      drawChromaticScreenFringes(ctx, scene.screenJuice, ace);
    }

    // 11. Korean Webtoon / Manhwa Cut-in Illustration
    if (this.presetId === 'cutin_showcase') {
      drawWebtoonCutIn(
        ctx,
        ace,
        Math.min(1, t / 0.35),
        this.clockSec,
        'showcase',
        this.layers.chromaticAberration
      );
    } else if (this.layers.webtoonCutIn || this.manualCutInTimer > 0) {
      const cutStart = this.presetId === 'double_jump_boom' ? 0.74 : 0.56;
      const cutDur = 0.56;
      let cutProgress = -1;
      if (this.manualCutInTimer > 0) {
        cutProgress = 1 - this.manualCutInTimer / 0.72;
      } else if (t >= cutStart && t <= cutStart + cutDur) {
        cutProgress = (t - cutStart) / cutDur;
      }
      if (cutProgress >= 0 && cutProgress <= 1) {
        drawWebtoonCutIn(
          ctx,
          ace,
          cutProgress,
          this.clockSec,
          'banner',
          this.layers.chromaticAberration
        );
      }
    }

    // 12. Reference-style Minimal Match HUD (VS hex bar + km/h + m + Point Scored banner)
    if (this.layers.matchHud && this.presetId !== 'cutin_showcase') {
      drawArena25dMatchHud(ctx, ace, tel, scene.pointBannerAlpha);
    }

    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// 1. 2.5D ARENA ENVIRONMENT RENDERER (3 SWITCHABLE THEMES)
// ---------------------------------------------------------------------------

function drawArena25dEnvironment(
  ctx: CanvasRenderingContext2D,
  theme: Arena25dThemeId,
  clockSec: number,
  ace: Arena25dAceProfile
): void {
  const W = VIRTUAL_W;
  const H = VIRTUAL_H;

  if (theme === 'pro_blue_green') {
    // Upper tiered crimson spectator bleachers (soft-focus depth look)
    const upperGrad = ctx.createLinearGradient(0, -120, 0, 260);
    upperGrad.addColorStop(0, '#3D121D');
    upperGrad.addColorStop(0.55, '#681E30');
    upperGrad.addColorStop(1, '#4C1725');
    ctx.fillStyle = upperGrad;
    ctx.fillRect(-160, -140, W + 320, 390);

    // Bleacher seat rows & soft-focus crowd silhouettes
    for (let row = 0; row < 5; row++) {
      const ry = -18 + row * 46;
      ctx.fillStyle = row % 2 === 0 ? '#7A253A' : '#651C2F';
      ctx.fillRect(-160, ry, W + 320, 34);
      ctx.fillStyle = 'rgba(22, 8, 14, 0.36)';
      ctx.fillRect(-160, ry + 32, W + 320, 12);

      // Soft-focus spectators
      for (let sx = -100; sx < W + 120; sx += 58) {
        const hash = Math.abs(Math.sin(sx * 0.13 + row * 3.7));
        if (hash < 0.28) continue;
        const bob = Math.sin(clockSec * 2.2 + sx * 0.05 + row) * 1.4;
        const cx = sx + (row % 2) * 24;
        ctx.fillStyle = hash > 0.72 ? 'rgba(220, 210, 200, 0.28)' : 'rgba(26, 22, 34, 0.42)';
        ctx.beginPath();
        ctx.roundRect(cx - 11, ry + 10 + bob, 22, 22, 6);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, ry + 4 + bob, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle yellow aisle stair dividers in bleachers
    for (const ax of [480, 910]) {
      ctx.fillStyle = 'rgba(226, 178, 56, 0.48)';
      ctx.fillRect(ax - 8, -40, 16, 260);
    }

    // Soft atmospheric depth-of-field haze over bleachers
    const dofWash = ctx.createLinearGradient(0, 0, 0, 225);
    dofWash.addColorStop(0, 'rgba(32, 14, 24, 0.25)');
    dofWash.addColorStop(1, 'rgba(225, 215, 225, 0.18)');
    ctx.fillStyle = dofWash;
    ctx.fillRect(-160, -100, W + 320, 325);

    // Mid-level gallery fascia & warm gold trim strip
    ctx.fillStyle = '#E6E9F0';
    ctx.fillRect(-160, 212, W + 320, 44);
    ctx.fillStyle = '#E5B23A';
    ctx.fillRect(-160, 204, W + 320, 8);
    ctx.fillStyle = '#C4CBD8';
    ctx.fillRect(-160, 244, W + 320, 12);

    // Lower dark arena concourse back wall
    const wallGrad = ctx.createLinearGradient(0, 256, 0, 430);
    wallGrad.addColorStop(0, '#3D3736');
    wallGrad.addColorStop(0.55, '#2E2A2B');
    wallGrad.addColorStop(1, '#211F22');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(-160, 256, W + 320, 180);

    // Framed exit double-doors & glowing green exit signs
    for (const dx of [158, 695]) {
      ctx.fillStyle = '#1B1A1F';
      ctx.fillRect(dx - 6, 304, 146, 114);
      ctx.fillStyle = '#D9DDE6';
      ctx.fillRect(dx, 310, 64, 108);
      ctx.fillRect(dx + 70, 310, 64, 108);
      ctx.fillStyle = '#5B677B';
      ctx.fillRect(dx + 14, 326, 34, 42);
      ctx.fillRect(dx + 86, 326, 34, 42);
      // Green exit sign
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(dx + 56, 282, 22, 13);
    }

    // Hanging vertical tournament banner on right wall
    ctx.fillStyle = '#D95367';
    ctx.fillRect(1188, 258, 56, 152);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(1216, 294, 16, 0, Math.PI * 2);
    ctx.fill();

    // Suspended matte-black LED Scoreboard above the net
    drawOverheadScoreboard(ctx, 378, 174, 248, 122, '#222630', '#FF3B30');

    // Alternating Blue & White courtside dasher boards
    const boardY = 412;
    const boardH = 54;
    const segW = 132;
    for (let i = -2; i < 13; i++) {
      const bx = i * segW;
      const isBlue = i % 2 === 0;
      ctx.fillStyle = isBlue ? '#48A3F5' : '#F3F7FC';
      ctx.fillRect(bx, boardY, segW, boardH);
      ctx.fillStyle = isBlue ? '#2A7CD2' : '#DCE4F0';
      ctx.fillRect(bx, boardY + boardH - 10, segW, 10);
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-160, boardY, W + 320, 4);

    // 2.5D Court Surface: Royal Blue outer apron + Mint Green inner court
    drawPerspectiveCourt(ctx, {
      outerTop: '#2D85E6',
      outerBottom: '#1F64BF',
      innerTop: '#8BD3AA',
      innerBottom: '#65B88B',
      lineColor: '#FFFFFF',
      glossAlpha: 0.14,
      woodPlanks: false,
    });
  } else if (theme === 'gym_maple_25d') {
    // Sunlit warm Japanese/East-Asian school gymnasium 2.5D
    const wallGrad = ctx.createLinearGradient(0, -100, 0, 460);
    wallGrad.addColorStop(0, '#D4DFDF');
    wallGrad.addColorStop(0.5, '#E9E2D2');
    wallGrad.addColorStop(1, '#C4B399');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(-160, -140, W + 320, 610);

    // Tall sunlit clerestory windows streaming golden daylight
    for (let i = 0; i < 6; i++) {
      const wx = 40 + i * 212;
      const winGrad = ctx.createLinearGradient(wx, 20, wx, 210);
      winGrad.addColorStop(0, '#FFFDF0');
      winGrad.addColorStop(1, '#FFE8B0');
      ctx.fillStyle = winGrad;
      ctx.fillRect(wx, 24, 152, 162);
      ctx.strokeStyle = '#7E8791';
      ctx.lineWidth = 4;
      ctx.strokeRect(wx, 24, 152, 162);
      ctx.beginPath();
      ctx.moveTo(wx + 76, 24);
      ctx.lineTo(wx + 76, 186);
      ctx.moveTo(wx, 105);
      ctx.lineTo(wx + 152, 105);
      ctx.stroke();
    }

    // Wooden gym gallery rail & warm wainscot panels
    ctx.fillStyle = '#8C5B35';
    ctx.fillRect(-160, 210, W + 320, 18);
    ctx.fillStyle = '#B87D4B';
    ctx.fillRect(-160, 260, W + 320, 208);
    ctx.strokeStyle = 'rgba(72, 42, 20, 0.24)';
    ctx.lineWidth = 2;
    for (let px = -120; px < W + 160; px += 64) {
      ctx.beginPath();
      ctx.moveTo(px, 260);
      ctx.lineTo(px, 468);
      ctx.stroke();
    }

    // Wall-mounted gym scoreboard
    drawOverheadScoreboard(ctx, 412, 266, 216, 104, '#1F2A26', '#FFB703');

    // Warm maple 2.5D court with subtle plank perspective
    drawPerspectiveCourt(ctx, {
      outerTop: '#C98A4E',
      outerBottom: '#A66B36',
      innerTop: '#EAB97A',
      innerBottom: '#D49A56',
      lineColor: '#FFFDF7',
      glossAlpha: 0.18,
      woodPlanks: true,
    });
  } else {
    // High-contrast Championship Night Colosseum
    const skyGrad = ctx.createLinearGradient(0, -140, 0, 460);
    skyGrad.addColorStop(0, '#070A14');
    skyGrad.addColorStop(0.55, '#11182C');
    skyGrad.addColorStop(1, '#1A233A');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-160, -140, W + 320, 610);

    // Dark stadium tiers with sparse camera flash pinpoints
    for (let row = 0; row < 5; row++) {
      const ry = 4 + row * 44;
      ctx.fillStyle = row % 2 === 0 ? '#141B30' : '#0F1526';
      ctx.fillRect(-160, ry, W + 320, 32);
    }

    // Glowing arena ring LED ribbon tinted subtly by active Ace element
    ctx.fillStyle = ace.palette.energyMain;
    ctx.fillRect(-160, 224, W + 320, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(-160, 226, W + 320, 2);

    // Overhead dark colosseum jumbotron
    drawOverheadScoreboard(ctx, 386, 178, 244, 118, '#0D1322', ace.palette.energyMain);

    // Sleek charcoal & neon-accent dasher boards
    ctx.fillStyle = '#121A2E';
    ctx.fillRect(-160, 412, W + 320, 54);
    ctx.fillStyle = ace.palette.energyMain + '99';
    ctx.fillRect(-160, 412, W + 320, 4);

    // Dark high-contrast championship court
    drawPerspectiveCourt(ctx, {
      outerTop: '#1A2847',
      outerBottom: '#0F182D',
      innerTop: '#1F5666',
      innerBottom: '#153B48',
      lineColor: '#EAF6FF',
      glossAlpha: 0.17,
      woodPlanks: false,
    });
  }
}

function drawOverheadScoreboard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bodyColor: string,
  digitColor: string
): void {
  // Metallic frame
  ctx.fillStyle = '#0F1118';
  ctx.fillRect(x - 6, y - 6, w + 12, h + 12);
  ctx.fillStyle = bodyColor;
  ctx.fillRect(x, y, w, h);

  // Inner LED panels
  ctx.fillStyle = '#0B0D12';
  ctx.fillRect(x + 14, y + 18, w - 28, h - 36);

  // Glowing digits
  ctx.font = '900 44px "JetBrains Mono", monospace';
  ctx.fillStyle = digitColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('2', x + w * 0.3, y + h * 0.54);
  ctx.fillText('1', x + w * 0.7, y + h * 0.54);

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(x + w * 0.5 - 2, y + 26, 4, h - 52);

  // Subtle top bevel highlight
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x, y, w, 3);
}

interface CourtPalette {
  outerTop: string;
  outerBottom: string;
  innerTop: string;
  innerBottom: string;
  lineColor: string;
  glossAlpha: number;
  woodPlanks: boolean;
}

function drawPerspectiveCourt(ctx: CanvasRenderingContext2D, c: CourtPalette): void {
  const floorTopY = 466;
  const floorBotY = 860;

  // Outer apron
  const outerGrad = ctx.createLinearGradient(0, floorTopY, 0, VIRTUAL_H);
  outerGrad.addColorStop(0, c.outerTop);
  outerGrad.addColorStop(1, c.outerBottom);
  ctx.fillStyle = outerGrad;
  ctx.fillRect(-200, floorTopY, VIRTUAL_W + 400, floorBotY - floorTopY);

  // 2.5D Trapezoidal inner court polygon
  const topLeftX = 118;
  const topRightX = 1138;
  const topY = 510;
  const botLeftX = -32;
  const botRightX = 1265;
  const botY = 648;

  ctx.beginPath();
  ctx.moveTo(topLeftX, topY);
  ctx.lineTo(topRightX, topY);
  ctx.lineTo(botRightX, botY);
  ctx.lineTo(botLeftX, botY);
  ctx.closePath();

  const innerGrad = ctx.createLinearGradient(0, topY, 0, botY);
  innerGrad.addColorStop(0, c.innerTop);
  innerGrad.addColorStop(1, c.innerBottom);
  ctx.fillStyle = innerGrad;
  ctx.fill();

  // Optional wood plank perspective lines for Gym 2.5D
  if (c.woodPlanks) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(topLeftX, topY);
    ctx.lineTo(topRightX, topY);
    ctx.lineTo(botRightX, botY);
    ctx.lineTo(botLeftX, botY);
    ctx.closePath();
    ctx.clip();

    ctx.strokeStyle = 'rgba(112, 64, 24, 0.14)';
    ctx.lineWidth = 1.4;
    for (let i = 1; i <= 7; i++) {
      const y = lerp(topY, botY, i / 8);
      ctx.beginPath();
      ctx.moveTo(-60, y);
      ctx.lineTo(VIRTUAL_W + 60, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Glossy diagonal stadium sheen across court floor
  const sheen = ctx.createLinearGradient(220, floorTopY, 1080, VIRTUAL_H);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.42, `rgba(255,255,255,${c.glossAlpha.toFixed(2)})`);
  sheen.addColorStop(0.56, 'rgba(255,255,255,0.03)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-160, floorTopY, VIRTUAL_W + 320, 320);

  // Crisp perspective court markings
  ctx.strokeStyle = c.lineColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(topLeftX, topY);
  ctx.lineTo(topRightX, topY);
  ctx.lineTo(botRightX, botY);
  ctx.lineTo(botLeftX, botY);
  ctx.closePath();
  ctx.stroke();

  // Center line (under the net)
  const netTopX = 562;
  const netBotX = 528;
  ctx.beginPath();
  ctx.moveTo(netTopX, topY);
  ctx.lineTo(netBotX, botY);
  ctx.stroke();

  // 3m Attack lines (left & right)
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(356, topY);
  ctx.lineTo(286, botY);
  ctx.moveTo(770, topY);
  ctx.lineTo(790, botY);
  ctx.stroke();

  // Dashed attack-line extensions on outer apron (authentic pro court detail)
  ctx.setLineDash([10, 9]);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(286, botY + 6);
  ctx.lineTo(256, botY + 52);
  ctx.moveTo(790, botY + 6);
  ctx.lineTo(800, botY + 52);
  // Subtle foreground apron dashed boundary
  ctx.moveTo(-40, 682);
  ctx.lineTo(VIRTUAL_W + 40, 682);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawArena25dNet(
  ctx: CanvasRenderingContext2D,
  theme: Arena25dThemeId,
  floorReflection: boolean,
  rattle: number
): void {
  // Back pole (smaller, higher Y for 2.5D depth)
  const backX = 562;
  const backFloorY = 508;
  const backTopY = 342;

  // Front pole (larger, closer to camera)
  const frontX = 526;
  const frontFloorY = 646;
  const frontTopY = 408;

  const rattleX = Math.sin(rattle * 36) * rattle * 4;
  const poleColor = theme === 'gym_maple_25d' ? '#2A5EA8' : '#1E70DC';
  const poleLight = theme === 'gym_maple_25d' ? '#6AA2EE' : '#58AEFF';

  // Floor reflection of front padded pole
  if (floorReflection) {
    const refGrad = ctx.createLinearGradient(frontX, frontFloorY, frontX, frontFloorY + 95);
    refGrad.addColorStop(0, 'rgba(24, 92, 196, 0.34)');
    refGrad.addColorStop(1, 'rgba(24, 92, 196, 0)');
    ctx.fillStyle = refGrad;
    ctx.fillRect(frontX - 10, frontFloorY, 20, 95);
  }

  // Contact shadows at pole bases
  ctx.fillStyle = 'rgba(10, 18, 34, 0.35)';
  ctx.beginPath();
  ctx.ellipse(frontX + 26, frontFloorY + 4, 62, 11, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Back pole
  ctx.fillStyle = '#184A94';
  ctx.fillRect(backX - 5, backTopY, 10, backFloorY - backTopY);

  // Net mesh quadrilateral (semi-transparent perspective grid)
  const netBotBackY = backTopY + 86;
  const netBotFrontY = frontTopY + 114;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(backX, backTopY);
  ctx.lineTo(frontX + rattleX, frontTopY);
  ctx.lineTo(frontX + rattleX * 0.4, netBotFrontY);
  ctx.lineTo(backX, netBotBackY);
  ctx.closePath();

  ctx.fillStyle = 'rgba(14, 18, 28, 0.28)';
  ctx.fill();
  ctx.clip();

  // Perspective mesh lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 7; i++) {
    const f = i / 8;
    ctx.beginPath();
    ctx.moveTo(backX, lerp(backTopY, netBotBackY, f));
    ctx.lineTo(frontX + rattleX, lerp(frontTopY, netBotFrontY, f));
    ctx.stroke();
  }
  for (let j = 1; j <= 8; j++) {
    const f = j / 9;
    ctx.beginPath();
    ctx.moveTo(lerp(backX, frontX + rattleX, f), lerp(backTopY, frontTopY, f));
    ctx.lineTo(lerp(backX, frontX + rattleX * 0.4, f), lerp(netBotBackY, netBotFrontY, f));
    ctx.stroke();
  }
  ctx.restore();

  // Crisp white top net tape
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(backX, backTopY);
  ctx.lineTo(frontX + rattleX, frontTopY);
  ctx.stroke();

  // Red/white fiberglass antennas
  for (const [ax, ay, ah] of [
    [backX, backTopY - 38, 38],
    [frontX + rattleX, frontTopY - 48, 48],
  ]) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax, ay + ah);
    ctx.stroke();
    ctx.strokeStyle = '#EF4444';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax, ay + ah);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Foreground padded blue pole (cylinder shaded)
  const poleW = 20;
  const poleGrad = ctx.createLinearGradient(frontX - poleW * 0.5, 0, frontX + poleW * 0.5, 0);
  poleGrad.addColorStop(0, '#134696');
  poleGrad.addColorStop(0.35, poleLight);
  poleGrad.addColorStop(0.7, poleColor);
  poleGrad.addColorStop(1, '#0F3370');
  ctx.fillStyle = poleGrad;
  ctx.beginPath();
  ctx.roundRect(frontX - poleW * 0.5, frontTopY + 18, poleW, frontFloorY - frontTopY - 18, 6);
  ctx.fill();

  // Upper metal pole neck above padding
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(frontX - 5, frontTopY - 4, 10, 24);
}

function drawVolumetricArenaBeams(
  ctx: CanvasRenderingContext2D,
  theme: Arena25dThemeId,
  clockSec: number
): void {
  const sway = Math.sin(clockSec * 0.9) * 14;
  ctx.save();
  if (theme === 'gym_maple_25d') {
    // Warm sunlit window shafts
    for (let i = 0; i < 3; i++) {
      const bx = 180 + i * 320 + sway;
      const g = ctx.createLinearGradient(bx, 0, bx + 220, 620);
      g.addColorStop(0, 'rgba(255, 244, 198, 0.22)');
      g.addColorStop(0.65, 'rgba(255, 232, 168, 0.08)');
      g.addColorStop(1, 'rgba(255, 232, 168, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 140, 0);
      ctx.lineTo(bx + 360, 660);
      ctx.lineTo(bx + 150, 660);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const beamAlpha = theme === 'colosseum_night' ? 0.17 : 0.1;
    const beamColor = theme === 'colosseum_night' ? '160, 224, 255' : '255, 250, 240';
    for (const [topX, botX, spread] of [
      [340 + sway, 480, 175],
      [740 - sway * 0.6, 860, 210],
    ]) {
      const g = ctx.createLinearGradient(topX, -60, botX, 640);
      g.addColorStop(0, `rgba(${beamColor}, ${beamAlpha.toFixed(2)})`);
      g.addColorStop(0.7, `rgba(${beamColor}, ${(beamAlpha * 0.35).toFixed(2)})`);
      g.addColorStop(1, `rgba(${beamColor}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(topX - 42, -80);
      ctx.lineTo(topX + 42, -80);
      ctx.lineTo(botX + spread, 680);
      ctx.lineTo(botX - spread, 680);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 2. DIORAMA CHOREOGRAPHY (3v3 ATHLETES, VOLLEYBALL, LIGHTNING & SHOCKWAVE)
// ---------------------------------------------------------------------------

interface DioramaSceneState {
  athletes: AthletePose25d[];
  ballX: number;
  ballY: number;
  ballRadius: number;
  ballSpin: number;
  ballHeat: number;
  ballTrail: TrailPoint[];
  aceHandX: number;
  aceHandY: number;
  impactX: number;
  impactY: number;
  boltStartX: number;
  boltStartY: number;
  boltAlpha: number;
  floorShockProgress: number;
  doubleJumpRing: number;
  blockBurst: number;
  refractionX: number;
  refractionY: number;
  refractionStrength: number;
  screenJuice: number;
  netRattle: number;
  pointBannerAlpha: number;
}

function computeDioramaState(
  preset: Arena25dPresetId,
  ace: Arena25dAceProfile,
  t: number,
  clockSec: number
): DioramaSceneState {
  const isDouble = preset === 'double_jump_boom';
  const isBlock = preset === 'kill_block';
  const hitT = isDouble ? 1.38 : 1.18;
  const impactT = hitT + 0.11;
  const landT = impactT + 0.16; // when lightning spike strikes court floor

  // Ace leap trajectory (dramatic high-altitude arc above the net)
  let aceX = 362;
  let aceLift = 0;
  let aceLean = 0.08;
  let aceArm: AthletePose25d['armPose'] = 'ready';
  let aceGlow = 0;
  let doubleJumpRing = 0;

  if (preset === 'cutin_showcase') {
    aceX = 415;
    aceLift = 278 + Math.sin(clockSec * 3.2) * 8;
    aceLean = -0.34;
    aceArm = 'windup';
    aceGlow = 1;
  } else if (t < 0.28) {
    const p = t / 0.28;
    aceX = lerp(285, 382, easeOutCubic(p));
    aceLift = 0;
    aceLean = 0.26;
    aceArm = 'ready';
  } else if (t < hitT) {
    const p = (t - 0.28) / (hitT - 0.28);
    aceX = lerp(382, 424, easeOutCubic(p));
    if (isDouble && p > 0.45) {
      // Secondary mid-air burst higher!
      const p2 = (p - 0.45) / 0.55;
      aceLift = 228 + easeOutCubic(p2) * 76;
      doubleJumpRing = clamp01(p2 * 1.9);
    } else {
      aceLift = easeOutCubic(p) * (isDouble ? 240 : 284);
    }
    aceLean = lerp(0.18, -0.38, p);
    aceArm = p > 0.35 ? 'windup' : 'ready';
    aceGlow = clamp01((p - 0.22) * 1.5);
  } else if (t < impactT + 0.65) {
    const p = clamp01((t - hitT) / 0.65);
    aceX = lerp(424, 446, p);
    aceLift = lerp(isDouble ? 304 : 284, 155, p * p);
    aceLean = lerp(-0.36, 0.42, easeOutCubic(clamp01((t - hitT) / 0.22)));
    aceArm = 'swing';
    aceGlow = 1 - p * 0.45;
  } else {
    const p = clamp01((t - (impactT + 0.65)) / 0.55);
    aceX = lerp(446, 456, p);
    aceLift = lerp(155, 0, easeInOutQuad(p));
    aceLean = lerp(0.32, 0.06, p);
    aceArm = 'ready';
    aceGlow = 0;
  }

  const aceFloorY = 548;
  const aceHandX = aceX + 28;
  const aceHandY = aceFloorY - aceLift - 98;

  // Impact landing point on court floor
  const impactX = isBlock ? 452 : isDouble ? 758 : 792;
  const impactY = isBlock ? 574 : 582;

  // Blocker jump
  const blockPeak = isBlock ? 188 : 138;
  let blockerLift = 0;
  let blockerArm: AthletePose25d['armPose'] = 'ready';
  if (t > 0.55 && t < impactT + 0.72) {
    const bp = (t - 0.55) / (impactT + 0.72 - 0.55);
    blockerLift = Math.sin(clamp01(bp) * Math.PI) * blockPeak;
    blockerArm = 'block';
  }

  // Defender dive/recoil on opponent court
  const afterLand = t >= landT;
  const diveT = afterLand ? clamp01((t - landT) / 0.55) : 0;

  // Compute real per-frame velocities for Ace, Blocker, and Defender so Squash & Stretch + Motion Skew stay vivid
  const dtStep = 1 / 60;
  const prevT = Math.max(0, t - dtStep);
  const sampleAce = (st: number) => {
    if (preset === 'cutin_showcase') return { x: 415, lift: 278 + Math.sin(clockSec * 3.2) * 8 };
    if (st < 0.28) return { x: lerp(285, 382, easeOutCubic(st / 0.28)), lift: 0 };
    if (st < hitT) {
      const sp = (st - 0.28) / (hitT - 0.28);
      const lift = isDouble && sp > 0.45
        ? 228 + easeOutCubic((sp - 0.45) / 0.55) * 76
        : easeOutCubic(sp) * (isDouble ? 240 : 284);
      return { x: lerp(382, 424, easeOutCubic(sp)), lift };
    }
    if (st < impactT + 0.65) {
      const sp = clamp01((st - hitT) / 0.65);
      return { x: lerp(424, 446, sp), lift: lerp(isDouble ? 304 : 284, 155, sp * sp) };
    }
    const sp = clamp01((st - (impactT + 0.65)) / 0.55);
    return { x: lerp(446, 456, sp), lift: lerp(155, 0, easeInOutQuad(sp)) };
  };
  const prevAce = sampleAce(prevT);
  const aceVx = preset === 'cutin_showcase' ? 140 : ((aceX - prevAce.x) / dtStep) * 4.2;
  const aceVy = preset === 'cutin_showcase' ? -320 : -((aceLift - prevAce.lift) / dtStep) * 1.15;

  const prevBlockerLift =
    prevT > 0.55 && prevT < impactT + 0.72
      ? Math.sin(clamp01((prevT - 0.55) / (impactT + 0.72 - 0.55)) * Math.PI) * blockPeak
      : 0;
  const blockerVy = -((blockerLift - prevBlockerLift) / dtStep) * 1.1;

  const prevDiveT = prevT >= landT ? clamp01((prevT - landT) / 0.55) : 0;
  const defX = isBlock ? 772 : lerp(788, 842, easeOutCubic(diveT));
  const prevDefX = isBlock ? 772 : lerp(788, 842, easeOutCubic(prevDiveT));
  const defVx = ((defX - prevDefX) / dtStep) * 4.5;

  // Map the 6 JSON roster characters onto the 3v3 court (3 Hinatazaka Aces left, 3 Kurogane rivals right)
  const hinataTeammates = (['nishikawa', 'akira', 'celeste'] as const).filter((id) => id !== ace.id);
  const leftWingId: ManhwaCharacterId = hinataTeammates[0] ?? 'akira';
  const leftSetterId: ManhwaCharacterId = hinataTeammates[1] ?? 'celeste';

  const athletes: AthletePose25d[] = [
    {
      slotKey: 'left_wing',
      charId: leftWingId,
      role: 'wing',
      team: 'left',
      x: 192,
      floorY: 576,
      liftY: Math.abs(Math.sin(clockSec * 2.5)) * 3,
      vx: Math.cos(clockSec * 2.5) * 35,
      vy: 0,
      scale: 0.92,
      facing: 1,
      lean: 0.12,
      armPose: 'ready',
      nameTag: getManhwaCharacterSpec(leftWingId).name,
      eyeGlow: 0,
      glowColor: getManhwaCharacterSpec(leftWingId).palette.auraGlow,
    },
    {
      slotKey: 'left_setter',
      charId: leftSetterId,
      role: 'setter',
      team: 'left',
      x: 472,
      floorY: 562,
      liftY: t < 0.45 ? Math.sin((t / 0.45) * Math.PI) * 34 : 0,
      vx: 0,
      vy: t < 0.45 ? -Math.cos((t / 0.45) * Math.PI) * 280 : 0,
      scale: 0.88,
      facing: -1,
      lean: t < 0.45 ? -0.14 : 0.08,
      armPose: t < 0.55 ? 'set' : 'ready',
      nameTag: getManhwaCharacterSpec(leftSetterId).name,
      eyeGlow: 0,
      glowColor: getManhwaCharacterSpec(leftSetterId).palette.auraGlow,
    },
    {
      slotKey: 'left_ace',
      charId: ace.id,
      role: 'ace',
      team: 'left',
      x: aceX,
      floorY: aceFloorY,
      liftY: aceLift,
      vx: aceVx,
      vy: aceVy,
      scale: 0.96,
      facing: 1,
      lean: aceLean,
      armPose: aceArm,
      nameTag: ace.name,
      eyeGlow: aceGlow,
      glowColor: ace.palette.energyMain,
    },
    {
      slotKey: 'right_blocker',
      charId: 'ren',
      role: 'blocker',
      team: 'right',
      x: isBlock ? 566 : 586,
      floorY: 552,
      liftY: blockerLift,
      vx: 0,
      vy: blockerVy,
      scale: 0.92,
      facing: -1,
      lean: afterLand && !isBlock ? 0.24 : -0.06,
      armPose: afterLand && !isBlock ? 'recoil' : blockerArm,
      nameTag: 'Ren',
      eyeGlow: isBlock && t > hitT - 0.1 && t < impactT + 0.3 ? 0.95 : 0,
      glowColor: '#38D9FF',
    },
    {
      slotKey: 'right_defender',
      charId: 'kuro',
      role: 'defender',
      team: 'right',
      x: defX,
      floorY: 576,
      liftY: afterLand && !isBlock ? Math.sin(diveT * Math.PI) * 18 : 0,
      vx: defVx,
      vy: afterLand && !isBlock ? -Math.cos(diveT * Math.PI) * 160 : 0,
      scale: 0.94,
      facing: -1,
      lean: afterLand && !isBlock ? 0.56 * diveT : -0.1,
      armPose: afterLand && !isBlock ? 'dive' : 'ready',
      nameTag: 'Kuro',
      eyeGlow: 0,
      glowColor: '#60A5FA',
    },
    {
      slotKey: 'right_libero',
      charId: 'daiki',
      role: 'libero',
      team: 'right',
      x: lerp(962, 996, easeOutCubic(diveT)),
      floorY: 598,
      liftY: 0,
      vx: afterLand && !isBlock ? 180 : 0,
      vy: 0,
      scale: 0.98,
      facing: -1,
      lean: afterLand && !isBlock ? 0.22 * diveT : -0.08,
      armPose: afterLand && !isBlock ? 'recoil' : 'ready',
      nameTag: 'Daiki',
      eyeGlow: 0,
      glowColor: '#2DD4BF',
    },
  ];

  // Volleyball position & trail
  let ballX = 468;
  let ballY = 446;
  let ballHeat = 0;
  const ballTrail: TrailPoint[] = [];

  const contactX = isBlock ? 548 : aceHandX + 12;
  const contactY = isBlock ? 344 : aceHandY - 8;

  if (preset === 'cutin_showcase') {
    ballX = contactX + 8;
    ballY = contactY;
    ballHeat = 0.85;
  } else if (t < hitT) {
    // High toss arc from Setter to Ace contact point
    const p = clamp01(t / hitT);
    ballX = lerp(474, contactX, p);
    const arcY = lerp(455, contactY, p) - Math.sin(p * Math.PI) * 145;
    ballY = arcY;
    ballHeat = p > 0.7 ? (p - 0.7) * 2.5 : 0;
    for (let i = 1; i <= 6; i++) {
      const tp = clamp01(p - i * 0.025);
      ballTrail.push({
        x: lerp(474, contactX, tp),
        y: lerp(455, contactY, tp) - Math.sin(tp * Math.PI) * 145,
        r: Math.max(3, 13 - i * 1.6),
      });
    }
  } else if (t < impactT) {
    // Frozen/compressed right at contact during Hit-stop
    ballX = contactX;
    ballY = contactY;
    ballHeat = 1;
  } else if (t < landT) {
    // Blistering diagonal slam into opponent court
    const p = clamp01((t - impactT) / (landT - impactT));
    ballX = lerp(contactX, impactX, p);
    ballY = lerp(contactY, impactY - 12, p);
    ballHeat = 1;
    for (let i = 0; i <= 10; i++) {
      const tp = clamp01(p - i * 0.085);
      ballTrail.push({
        x: lerp(contactX, impactX, tp),
        y: lerp(contactY, impactY - 12, tp),
        r: Math.max(4, 17 - i * 1.25),
      });
    }
  } else {
    // High ricochet bounce after shattering the court floor
    const p = clamp01((t - landT) / 1.1);
    const bounceDir = isBlock ? -1 : 1;
    ballX = impactX + bounceDir * p * 175;
    ballY = impactY - 12 - Math.sin(Math.min(1, p * 1.25) * Math.PI * 0.62) * 148 + p * p * 54;
    ballHeat = Math.max(0, 1 - p * 1.2);
    for (let i = 1; i <= 8; i++) {
      const tp = clamp01(p - i * 0.028);
      ballTrail.push({
        x: impactX + bounceDir * tp * 175,
        y: impactY - 12 - Math.sin(Math.min(1, tp * 1.25) * Math.PI * 0.62) * 148 + tp * tp * 54,
        r: Math.max(3, 14 - i * 1.3),
      });
    }
  }

  // VFX Envelopes
  const boltAge = t - impactT;
  const boltAlpha =
    preset !== 'cutin_showcase' && !isBlock && boltAge >= 0 && boltAge < 0.72
      ? Math.max(0, 1 - boltAge / 0.72)
      : 0;

  const shockAge = t - landT;
  const floorShockProgress =
    preset !== 'cutin_showcase' && shockAge >= 0 && shockAge < 0.85
      ? clamp01(shockAge / 0.85)
      : 0;

  const blockBurst =
    isBlock && boltAge >= 0 && boltAge < 0.65 ? clamp01(boltAge / 0.65) : 0;

  const refractionAge = t - impactT;
  const refractionStrength =
    preset !== 'cutin_showcase' && refractionAge >= 0 && refractionAge < 0.58
      ? Math.sin(clamp01(refractionAge / 0.58) * Math.PI)
      : 0;

  const screenJuice =
    preset !== 'cutin_showcase' && refractionAge >= 0 && refractionAge < 0.68
      ? Math.max(0, 1 - refractionAge / 0.68)
      : 0;

  const netRattle =
    isBlock && boltAge >= 0 && boltAge < 0.55
      ? 1 - boltAge / 0.55
      : boltAge >= 0 && boltAge < 0.35
      ? (1 - boltAge / 0.35) * 0.35
      : 0;

  const bannerStart = landT + 0.14;
  const pointBannerAlpha =
    preset !== 'cutin_showcase' && t >= bannerStart
      ? easeOutCubic(clamp01((t - bannerStart) / 0.22)) *
        (t > bannerStart + 1.2 ? clamp01(1 - (t - (bannerStart + 1.2)) / 0.35) : 1)
      : 0;

  return {
    athletes,
    ballX,
    ballY,
    ballRadius: 15,
    ballSpin: clockSec * (ballHeat > 0.5 ? 24 : 7),
    ballHeat,
    ballTrail,
    aceHandX,
    aceHandY,
    impactX,
    impactY,
    boltStartX: contactX,
    boltStartY: contactY,
    boltAlpha,
    floorShockProgress,
    doubleJumpRing,
    blockBurst,
    refractionX: shockAge >= 0 ? impactX : contactX,
    refractionY: shockAge >= 0 ? impactY - 14 : contactY,
    refractionStrength,
    screenJuice,
    netRattle,
    pointBannerAlpha,
  };
}

// ---------------------------------------------------------------------------
// 3. MANHWA 2D COURT ATHLETES (GAMEPLAY LOD) + GLOSSY FLOOR REFLECTIONS + LOD LAB
// ---------------------------------------------------------------------------

function mapArmPoseToManhwaPose(armPose: AthletePose25d['armPose'], liftY: number, vx: number): ManhwaPoseId {
  switch (armPose) {
    case 'windup':
      return 'spike_windup';
    case 'swing':
      return 'spike_swing';
    case 'block':
      return 'block';
    case 'dive':
    case 'recoil':
      return 'dive';
    case 'set':
      return 'jump';
    case 'ready':
    default:
      if (liftY > 24) return 'jump';
      if (Math.abs(vx) > 220) return 'run';
      return 'idle';
  }
}

function drawCourtFloorReflections(
  ctx: CanvasRenderingContext2D,
  athletes: readonly AthletePose25d[],
  theme: Arena25dThemeId,
  clockSec: number
): void {
  const baseAlpha = theme === 'colosseum_night' ? 0.24 : 0.18;
  for (const p of athletes) {
    const heightFade = clamp01(1 - p.liftY / 340);
    if (heightFade <= 0.05) continue;

    // Ground contact shadow ellipse
    ctx.fillStyle = `rgba(10, 18, 34, ${(0.34 * heightFade).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.floorY + 3, 24 * p.scale * (0.65 + 0.35 * heightFade), 6 * p.scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft mirrored Manhwa silhouette reflection on glossy court surface
    const spec = getManhwaCharacterSpec(p.charId);
    const courtScale = p.scale * 0.64;
    ctx.save();
    ctx.globalAlpha = baseAlpha * heightFade;
    ctx.translate(p.x, p.floorY + 6 + p.liftY * 0.18);
    ctx.scale(1, -0.58);
    drawManhwaCharacter(ctx, spec, {
      x: 0,
      y: 0,
      scale: courtScale,
      facing: p.facing,
      mode: 'GAMEPLAY',
      pose: mapArmPoseToManhwaPose(p.armPose, p.liftY, p.vx),
      vx: p.vx,
      vy: p.vy,
      clockSec,
      isReflection: true,
      leanOverrideRad: p.lean,
    });
    ctx.restore();
  }
}

function drawManhwaCourtAthlete(
  ctx: CanvasRenderingContext2D,
  p: AthletePose25d,
  spring: ManhwaSpringState | undefined,
  clockSec: number,
  chromaticEnabled: boolean
): void {
  const spec = getManhwaCharacterSpec(p.charId);
  const courtScale = p.scale * 0.64;

  drawManhwaCharacter(ctx, spec, {
    x: p.x,
    y: p.floorY - p.liftY,
    scale: courtScale,
    facing: p.facing,
    mode: 'GAMEPLAY',
    pose: mapArmPoseToManhwaPose(p.armPose, p.liftY, p.vx),
    vx: p.vx,
    vy: p.vy,
    clockSec,
    // Keep GAMEPLAY court faces completely blank like the reference illustration
    eyeTrail: 0,
    chromaticEnabled,
    springState: spring,
    leanOverrideRad: p.lean,
  });

  // Crisp subtle floor name tag beneath player
  ctx.save();
  ctx.font = '700 11px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10, 14, 24, 0.72)';
  ctx.fillText(p.nameTag, p.x + 1, p.floorY + 20);
  ctx.fillStyle = p.role === 'ace' ? '#FFF8CC' : 'rgba(255, 255, 255, 0.86)';
  ctx.fillText(p.nameTag, p.x, p.floorY + 19);
  ctx.restore();
}

function drawLodInspectorStage(
  ctx: CanvasRenderingContext2D,
  config: LodInspectorConfig,
  vel: { vx: number; vy: number },
  spring: ManhwaSpringState,
  clockSec: number,
  chromaticEnabled: boolean
): void {
  const W = VIRTUAL_W;
  const H = VIRTUAL_H;
  const spec = getManhwaCharacterSpec(config.charId);
  const pal = spec.palette;
  const deform = computeVelocityDeformation(vel.vx, vel.vy, 1);

  // 1. Clean high-contrast studio backdrop
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.44, 40, W * 0.5, H * 0.5, 760);
  bg.addColorStop(0, '#1B243B');
  bg.addColorStop(0.55, '#0F1526');
  bg.addColorStop(1, '#080B14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural lab grid
  ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
  for (let gx = 80; gx < W; gx += 80) {
    ctx.fillRect(gx, 0, 1, H);
  }
  for (let gy = 80; gy < H; gy += 80) {
    ctx.fillRect(0, gy, W, 1);
  }

  // Spotlight floor ellipse & horizon line
  const floorY = 602;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(140, floorY, W - 280, 2);

  const spotGrad = ctx.createRadialGradient(W * 0.5, floorY, 10, W * 0.5, floorY, 210);
  spotGrad.addColorStop(0, pal.auraGlow + '33');
  spotGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.translate(W * 0.5, floorY);
  ctx.scale(1, 0.25);
  ctx.fillStyle = spotGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Hero Character Render in LOD Lab (large 2.25x scale so strokes, cel-shading, and face LOD are crystal clear)
  const heroX = W * 0.47;
  const heroY = floorY;
  drawManhwaCharacter(ctx, spec, {
    x: heroX,
    y: heroY,
    scale: 2.25,
    facing: 1,
    mode: config.lodMode,
    pose: config.pose,
    vx: vel.vx,
    vy: vel.vy,
    clockSec,
    eyeTrail: config.eyeTrailEnabled ? 0.95 : 0,
    chromaticEnabled,
    showProportionOverlay: config.showProportionOverlay,
    springState: spring,
  });

  // 3. Velocity Vector Indicator & Deformation Telemetry Box (Bottom-Right inside canvas, non-overlapping)
  const vecOriginX = W - 220;
  const vecOriginY = 472;
  ctx.save();
  ctx.fillStyle = 'rgba(11, 16, 30, 0.86)';
  ctx.fillRect(W - 332, 336, 304, 240);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(W - 332, 336, 304, 240);

  ctx.font = '800 12px "Inter", system-ui, sans-serif';
  ctx.fillStyle = pal.auraGlow;
  ctx.textAlign = 'left';
  ctx.fillText('BIẾN DẠNG VẬN TỐC & LÒ XO', W - 316, 358);

  // Axis circle for (Vx, Vy)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(vecOriginX, vecOriginY, 56, 0, Math.PI * 2);
  ctx.moveTo(vecOriginX - 66, vecOriginY);
  ctx.lineTo(vecOriginX + 66, vecOriginY);
  ctx.moveTo(vecOriginX, vecOriginY - 66);
  ctx.lineTo(vecOriginX, vecOriginY + 66);
  ctx.stroke();

  const arrowEndX = vecOriginX + clamp(vel.vx / 1400, -1, 1) * 56;
  const arrowEndY = vecOriginY + clamp(vel.vy / 1400, -1, 1) * 56;
  ctx.strokeStyle = pal.auraGlow;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(vecOriginX, vecOriginY);
  ctx.lineTo(arrowEndX, arrowEndY);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(arrowEndX, arrowEndY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillStyle = '#E2E8F0';
  ctx.fillText(`Vx: ${Math.round(vel.vx)}  Vy: ${Math.round(vel.vy)}`, W - 316, 548);
  ctx.fillStyle = '#94A3B8';
  ctx.fillText(
    `Stretch ${(deform.stretch * 100).toFixed(1)}% · SkewX ${deform.skewX.toFixed(2)} · Hair ${(
      (spring.hairAngle * 180) /
      Math.PI
    ).toFixed(1)}°`,
    W - 316,
    566
  );

  // 4. Top-Right 1:1 Match Scale Comparison Box (shows GAMEPLAY vs current LOD at real court scale)
  ctx.fillStyle = 'rgba(11, 16, 30, 0.86)';
  ctx.fillRect(W - 332, 34, 304, 278);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(W - 332, 34, 304, 278);

  ctx.font = '800 12px "Inter", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`SO SÁNH TỶ LỆ THỰC CHIẾN (${config.lodMode})`, W - 316, 56);

  ctx.font = '600 11px "Inter", system-ui, sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('Trên sân 2.5D (0.64x)', W - 316, 78);
  ctx.fillText('Cận cảnh PORTRAIT', W - 168, 78);

  // Match-scale sprite (GAMEPLAY faceless reference style)
  drawManhwaCharacter(ctx, spec, {
    x: W - 252,
    y: 276,
    scale: 0.64,
    facing: 1,
    mode: 'GAMEPLAY',
    pose: config.pose,
    vx: vel.vx,
    vy: vel.vy,
    clockSec,
    eyeTrail: 0,
    chromaticEnabled,
    springState: spring,
  });

  // Cropped portrait-zoom preview clipped cleanly inside right half
  ctx.save();
  ctx.beginPath();
  ctx.rect(W - 174, 90, 134, 206);
  ctx.clip();
  ctx.fillStyle = pal.jerseyShadow;
  ctx.fillRect(W - 174, 90, 134, 206);
  drawManhwaCharacter(ctx, spec, {
    x: W - 110,
    y: 444,
    scale: 1.98,
    facing: 1,
    mode: 'PORTRAIT',
    pose: 'idle',
    vx: 0,
    vy: 0,
    clockSec,
    eyeTrail: config.eyeTrailEnabled ? 0.65 : 0,
    chromaticEnabled,
    springState: spring,
  });
  ctx.restore();
  ctx.beginPath();

  // 5. Left-Top Character Spec Identity Header
  ctx.fillStyle = pal.auraGlow;
  ctx.fillRect(28, 34, 6, 68);
  ctx.font = 'italic 900 32px "Anton", Impact, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`#${spec.number} ${spec.name.toUpperCase()}`, 46, 64);

  ctx.font = '700 12px "Inter", system-ui, sans-serif';
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(
    `${spec.team} · ${spec.roleLabel} · ${spec.proportions.totalHeightH.toFixed(2)}H · Vai ${spec.proportions.shoulderWidthH.toFixed(
      2
    )}H · Eo ${spec.proportions.waistWidthH.toFixed(2)}H`,
    46,
    92
  );
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 4. HIGH-IMPACT VFX: LIGHTNING BOLT, 2.5D FLOOR SHOCKWAVE, REFRACTION, IMPACT FRAME
// ---------------------------------------------------------------------------

function drawSpikeLightningBolt(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  alpha: number,
  ace: Arena25dAceProfile,
  clockSec: number,
  isForked: boolean,
  chromaticEnabled: boolean
): void {
  const pal = ace.palette;
  const seed = Math.floor(clockSec * 24);

  const buildBolt = (sx: number, sy: number, ex: number, ey: number, jitterScale: number) => {
    const pts: { x: number; y: number }[] = [{ x: sx, y: sy }];
    const steps = 7;
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const baseX = lerp(sx, ex, f);
      const baseY = lerp(sy, ey, f);
      const jag = ((i % 2 === 0 ? 1 : -1) * (18 + ((i * 29 + seed * 13) % 24))) * jitterScale;
      pts.push({ x: baseX + jag, y: baseY - jag * 0.25 });
    }
    pts.push({ x: ex, y: ey });
    return pts;
  };

  const mainPts = buildBolt(x0, y0, x1, y1, 1.0);

  const strokePoly = (pts: { x: number; y: number }[], dx: number, dy: number, color: string, width: number) => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x + dx, pts[0].y + dy);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x + dx, pts[i].y + dy);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  ctx.save();
  ctx.globalAlpha = clamp01(alpha);

  // Dark atmospheric echo trail offset behind the bolt (signature dramatic graphic contrast)
  strokePoly(mainPts, -26, 8, 'rgba(28, 18, 10, 0.42)', 16);

  if (chromaticEnabled) {
    strokePoly(mainPts, -5, -2, 'rgba(0, 232, 255, 0.72)', 11);
    strokePoly(mainPts, 5, 2, 'rgba(255, 42, 95, 0.72)', 11);
  }

  // Wide outer energy aura stroke (no shadowBlur!)
  strokePoly(mainPts, 0, 0, pal.energyDeep + 'AA', 19);
  strokePoly(mainPts, 0, 0, pal.energyMain, 10.5);
  strokePoly(mainPts, 0, 0, pal.energyCore, 4.2);

  // Secondary rebound bounce fork rising off the floor
  const bouncePts = [
    { x: x1, y: y1 },
    { x: x1 + 48, y: y1 - 38 },
    { x: x1 + 92, y: y1 - 66 },
  ];
  strokePoly(bouncePts, 0, 0, pal.energyMain, 6.5);
  strokePoly(bouncePts, 0, 0, pal.energyCore, 2.5);

  if (isForked) {
    const forkPts = buildBolt(x0 + 18, y0 + 24, x1 - 74, y1 - 12, 0.75);
    strokePoly(forkPts, 0, 0, pal.energyMain, 5.5);
    strokePoly(forkPts, 0, 0, pal.energyCore, 2.0);
  }

  ctx.restore();
}

function drawFloorShockwave25d(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  ace: Arena25dAceProfile,
  chromaticEnabled: boolean
): void {
  const pal = ace.palette;
  const p = clamp01(progress);
  const expand = easeOutCubic(p);
  const fade = Math.max(0, 1 - p * p);

  const rx = 38 + expand * 205;
  const ry = rx * 0.34; // flattened 2.5D court perspective ellipse!

  ctx.save();
  ctx.globalAlpha = fade;

  // Bright impact core glow pool flat on court
  const poolGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx * 0.92);
  poolGrad.addColorStop(0, pal.energyCore + 'EE');
  poolGrad.addColorStop(0.45, pal.energyMain + '88');
  poolGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.34);
  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 0.92, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Chromatic outer ring split
  if (chromaticEnabled) {
    ctx.strokeStyle = 'rgba(0, 232, 255, 0.58)';
    ctx.lineWidth = Math.max(2, 16 * (1 - p * 0.6));
    ctx.beginPath();
    ctx.ellipse(cx - 5, cy, rx + 5, ry + 2, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 42, 95, 0.58)';
    ctx.beginPath();
    ctx.ellipse(cx + 5, cy, rx + 5, ry + 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Primary bold white-hot perspective shockwave ring (matches reference screenshot!)
  ctx.strokeStyle = pal.energyMain;
  ctx.lineWidth = Math.max(3, 22 * (1 - p * 0.55));
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2, 14 * (1 - p * 0.55));
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Inner sharp secondary compression ellipse
  ctx.strokeStyle = pal.energyCore;
  ctx.lineWidth = Math.max(1.5, 5 * (1 - p * 0.5));
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.62, ry * 0.62, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Flying radial sparks & court dust shards
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + 0.2;
    const dist = 24 + expand * (120 + (i % 3) * 42);
    const sx = cx + Math.cos(ang) * dist;
    const sy = cy + Math.sin(ang) * dist * 0.34 - (1 - p) * (16 + (i % 4) * 14);
    ctx.strokeStyle = i % 2 === 0 ? '#FFFFFF' : pal.energyMain;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - Math.cos(ang) * 18, sy - Math.sin(ang) * 7 + 8);
    ctx.stroke();
  }

  ctx.restore();
}

function drawAirStepRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  ace: Arena25dAceProfile
): void {
  const p = clamp01(progress);
  const alpha = 1 - p;
  if (alpha <= 0.02) return;
  const rx = 20 + easeOutCubic(p) * 78;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = ace.palette.energyMain;
  ctx.lineWidth = 6 * alpha;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, rx * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.5 * alpha;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.72, rx * 0.22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawNetBlockBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  ace: Arena25dAceProfile
): void {
  const p = clamp01(progress);
  const alpha = 1 - p;
  if (alpha <= 0.02) return;
  const r = 24 + easeOutCubic(p) * 145;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#38D9FF';
  ctx.lineWidth = 10 * alpha;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4 * alpha;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.76, 0, Math.PI * 2);
  ctx.stroke();

  // Sharp radial block spikes
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? '#FFFFFF' : ace.palette.energyMain;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r * 0.45, cy + Math.sin(ang) * r * 0.45);
    ctx.lineTo(cx + Math.cos(ang) * (r + 28), cy + Math.sin(ang) * (r + 28));
    ctx.stroke();
  }
  ctx.restore();
}

function drawBallEnergyTrail(
  ctx: CanvasRenderingContext2D,
  trail: readonly TrailPoint[],
  ace: Arena25dAceProfile,
  chromaticEnabled: boolean
): void {
  if (trail.length < 2) return;
  const pal = ace.palette;
  ctx.save();
  for (let i = 0; i < trail.length - 1; i++) {
    const a = trail[i];
    const b = trail[i + 1];
    const fade = 1 - i / trail.length;
    if (chromaticEnabled) {
      ctx.strokeStyle = `rgba(0, 232, 255, ${(0.35 * fade).toFixed(3)})`;
      ctx.lineWidth = a.r * 1.65;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x - 4, a.y - 2);
      ctx.lineTo(b.x - 4, b.y - 2);
      ctx.stroke();
    }
    ctx.strokeStyle = pal.energyMain;
    ctx.globalAlpha = fade * 0.62;
    ctx.lineWidth = a.r * 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.strokeStyle = pal.energyCore;
    ctx.globalAlpha = fade * 0.85;
    ctx.lineWidth = a.r * 0.72;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVolleyball25d(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  spin: number,
  heat: number,
  ace: Arena25dAceProfile
): void {
  ctx.save();
  ctx.translate(x, y);

  // Additive halo bloom around heated ball (pure radial gradient, zero shadowBlur)
  if (heat > 0.05) {
    const g = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * (2.2 + heat * 1.4));
    g.addColorStop(0, ace.palette.energyCore + 'DD');
    g.addColorStop(0.45, ace.palette.energyMain + '77');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * (2.2 + heat * 1.4), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(spin);

  // Base crisp white/yellow-blue pro volleyball panels
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFDF5';
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  // Blue & gold curved Mikasa-inspired pro stripes
  ctx.fillStyle = '#1D5FD6';
  ctx.beginPath();
  ctx.arc(-r * 0.65, -r * 0.4, r * 0.95, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F7C928';
  ctx.beginPath();
  ctx.arc(r * 0.75, r * 0.45, r * 0.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#141722';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.quadraticCurveTo(0, -r * 0.45, r, 0);
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.4, 0, 0, r);
  ctx.stroke();

  ctx.restore();

  ctx.strokeStyle = '#141722';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawAirRefractionOverlay(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  strength: number,
  ace: Arena25dAceProfile
): void {
  const s = clamp01(strength);
  ctx.save();
  ctx.globalAlpha = s * 0.72;

  // Concentric refracted heat-shimmer glass arcs bending air around the impact zone
  for (let i = 0; i < 3; i++) {
    const r = 56 + i * 54 + (1 - s) * 85;
    ctx.strokeStyle = i === 0 ? 'rgba(255, 255, 255, 0.82)' : ace.palette.energyCore + '66';
    ctx.lineWidth = 4 - i;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -0.7 + i * 0.5, 1.3 + i * 0.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 226, 255, 0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx + 3, cy - 2, r + 4, Math.PI - 0.5 + i * 0.4, Math.PI + 1.4 + i * 0.4);
    ctx.stroke();
  }

  // Subtle refractive glass lens ring highlight
  const ringGrad = ctx.createRadialGradient(cx, cy, 42, cx, cy, 185);
  ringGrad.addColorStop(0, 'rgba(255,255,255,0)');
  ringGrad.addColorStop(0.68, 'rgba(255,255,255,0.16)');
  ringGrad.addColorStop(0.84, 'rgba(120,230,255,0.12)');
  ringGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 185, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawImpactFrameOverlay(
  ctx: CanvasRenderingContext2D,
  ace: Arena25dAceProfile,
  impactX: number,
  impactY: number,
  clockSec: number
): void {
  const W = VIRTUAL_W;
  const H = VIRTUAL_H;
  const flip = Math.floor(clockSec * 60) % 2 === 0;

  ctx.save();
  // High-contrast stark B&W / inverted impact flash
  ctx.fillStyle = flip ? 'rgba(12, 12, 18, 0.88)' : 'rgba(248, 250, 255, 0.86)';
  ctx.fillRect(0, 0, W, H);

  const cx = clamp(impactX, 240, W - 240);
  const cy = clamp(impactY - 90, 180, H - 180);

  // Explosive manga black-and-white starburst rays
  const rayCount = 26;
  ctx.fillStyle = flip ? '#FFFFFF' : '#0B0B12';
  for (let i = 0; i < rayCount; i++) {
    const ang = (i / rayCount) * Math.PI * 2;
    const spread = i % 3 === 0 ? 0.065 : 0.028;
    const innerR = i % 2 === 0 ? 38 : 90;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
    ctx.lineTo(cx + Math.cos(ang - spread) * 1400, cy + Math.sin(ang - spread) * 1400);
    ctx.lineTo(cx + Math.cos(ang + spread) * 1400, cy + Math.sin(ang + spread) * 1400);
    ctx.closePath();
    ctx.fill();
  }

  // Sharp elemental accent lightning slash cutting across the impact frame
  ctx.strokeStyle = ace.palette.energyMain;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(cx - 340, cy - 260);
  ctx.lineTo(cx - 50, cy - 20);
  ctx.lineTo(cx + 28, cy + 12);
  ctx.lineTo(cx + 310, cy + 220);
  ctx.stroke();

  ctx.strokeStyle = flip ? '#0B0B12' : '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.restore();
}

function drawChromaticScreenFringes(
  ctx: CanvasRenderingContext2D,
  intensity: number,
  ace: Arena25dAceProfile
): void {
  const s = clamp01(intensity);
  const W = VIRTUAL_W;
  const H = VIRTUAL_H;

  ctx.save();
  // Cyan left edge chromatic bleed
  const leftGrad = ctx.createLinearGradient(0, 0, 86, 0);
  leftGrad.addColorStop(0, `rgba(0, 232, 255, ${(0.34 * s).toFixed(3)})`);
  leftGrad.addColorStop(1, 'rgba(0, 232, 255, 0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, 86, H);

  // Crimson-red right edge chromatic bleed
  const rightGrad = ctx.createLinearGradient(W, 0, W - 86, 0);
  rightGrad.addColorStop(0, `rgba(255, 42, 95, ${(0.34 * s).toFixed(3)})`);
  rightGrad.addColorStop(1, 'rgba(255, 42, 95, 0)');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(W - 86, 0, 86, H);

  // Subtle corner radial speed lines framing the impact
  ctx.strokeStyle = ace.palette.energyCore;
  ctx.globalAlpha = s * 0.45;
  ctx.lineWidth = 2;
  const cx = W * 0.54;
  const cy = H * 0.56;
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * 510, cy + Math.sin(ang) * 320);
    ctx.lineTo(cx + Math.cos(ang) * 780, cy + Math.sin(ang) * 490);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 5. REFERENCE-INSPIRED COMPACT MATCH HUD (VS HEX + KM/H + M + POINT SCORED)
// ---------------------------------------------------------------------------

function drawArena25dMatchHud(
  ctx: CanvasRenderingContext2D,
  ace: Arena25dAceProfile,
  tel: Arena25dTelemetry,
  pointBannerAlpha: number
): void {
  const W = VIRTUAL_W;
  const cx = W * 0.5;

  ctx.save();

  // Top translucent VS Scoreboard Bar
  ctx.fillStyle = 'rgba(12, 16, 26, 0.78)';
  ctx.beginPath();
  ctx.moveTo(cx - 260, 14);
  ctx.lineTo(cx + 260, 14);
  ctx.lineTo(cx + 242, 56);
  ctx.lineTo(cx - 242, 56);
  ctx.closePath();
  ctx.fill();

  // Team names & stamina/shield sleek bars
  ctx.font = '800 13px "Inter", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(ace.teamName, cx - 54, 28);

  ctx.textAlign = 'left';
  ctx.fillText('KUROGANE', cx + 54, 28);

  // Sleek white/accent gauges
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(cx - 234, 38, 178, 5);
  ctx.fillRect(cx + 56, 38, 178, 5);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cx - 196, 38, 140, 5);
  ctx.fillRect(cx + 56, 38, 134, 5);

  // Score numbers flanking yellow VS hexagon
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('2', cx - 44, 48);
  ctx.fillText('1', cx + 44, 48);

  // Yellow hexagonal VS emblem
  ctx.fillStyle = '#FFD629';
  ctx.beginPath();
  ctx.moveTo(cx - 20, 12);
  ctx.lineTo(cx + 20, 12);
  ctx.lineTo(cx + 32, 36);
  ctx.lineTo(cx + 20, 60);
  ctx.lineTo(cx - 20, 60);
  ctx.lineTo(cx - 32, 36);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#141722';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#141722';
  ctx.font = '900 17px "Anton", Impact, sans-serif';
  ctx.fillText('VS', cx, 38);

  // Velocity (km/h) & Jump Apex (m) telemetry directly under VS bar
  ctx.font = '900 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillText(`${tel.speedKmh.toFixed(2)} km/h`, cx - 15, 86);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`${tel.speedKmh.toFixed(2)} km/h`, cx - 17, 84);

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillText(`${tel.jumpHeightM.toFixed(2)} m`, cx + 22, 86);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`${tel.jumpHeightM.toFixed(2)} m`, cx + 20, 84);

  // Translucent horizontal "Point Scored" slash banner (appears after court slam)
  if (pointBannerAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = pointBannerAlpha;
    const by = 342;
    const bg = ctx.createLinearGradient(cx - 260, by, cx + 260, by);
    bg.addColorStop(0, 'rgba(14, 18, 30, 0)');
    bg.addColorStop(0.2, 'rgba(14, 18, 30, 0.78)');
    bg.addColorStop(0.8, 'rgba(14, 18, 30, 0.78)');
    bg.addColorStop(1, 'rgba(14, 18, 30, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(cx - 280, by - 18, 560, 36);

    ctx.fillStyle = ace.palette.energyMain;
    ctx.fillRect(cx - 190, by + 16, 128, 3);

    ctx.font = '800 15px "Inter", system-ui, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(`${ace.teamName} [ ${ace.name} ]  Point Scored`, cx, by + 1);
    ctx.restore();
  }

  ctx.restore();
}

export {
  ARENA_25D_ACES,
  MANHWA_CHARACTER_ROSTER,
  MANHWA_POSE_META,
  getArena25dAce,
  type Arena25dAceId,
  type Arena25dAceProfile,
  type ManhwaCharacterId,
  type ManhwaLodMode,
  type ManhwaPoseId,
};

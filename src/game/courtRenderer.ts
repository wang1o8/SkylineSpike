import {
  architecture,
  clearNpcSpriteCache,
  grade,
  neutral,
  sidelines,
  venues,
  type Atmosphere,
} from './venue';
import { setLegacyBakedCrowdSuppressed } from './courts2d/shared25d';
import { getActiveCharacterVisualStyle } from './realisticRenderer';
import type { CharacterVisualStyleId, VfxQualityPreset } from './types';
import { CONFIG } from './config';
import {
  type AmbientMoteKind,
  type CourtThemeId,
  getCourtThemeDef,
  isCourtSkinId,
} from './courtThemes';
import {
  DEFAULT_MATCH_BOARD_STATE,
  type MatchBoardState,
  type Net25dStyleOptions,
  drawStandingFlipScoreboard25d,
  drawSunlitGymNet25d,
  drawSunlitGymSpectatorsAndRailing,
  paintSunlitGymFarSky,
  paintSunlitGymInterior,
  paintSunlitGymSunBeams,
} from './sunlitGym25d';
import {
  drawChampionshipLiveLayer,
  drawRegionalArenaLiveLayer,
  paintChampionshipBeams,
  paintChampionshipFarSky,
  paintChampionshipInterior,
  paintRegionalArenaBeams,
  paintRegionalArenaFarSky,
  paintRegionalArenaInterior,
} from './modeArenas25d';
import {
  drawAkatsukiLiveLayer,
  drawAobaLiveLayer,
  drawKazeLiveLayer,
  drawMidoriLiveLayer,
  paintAkatsukiBeams,
  paintAkatsukiFarSky,
  paintAkatsukiInterior,
  paintAobaBeams,
  paintAobaFarSky,
  paintAobaInterior,
  paintKazeBeams,
  paintKazeFarSky,
  paintKazeInterior,
  paintMidoriBeams,
  paintMidoriFarSky,
  paintMidoriInterior,
} from './clubSkinsOutdoor25d';
import {
  drawHinatazakaLiveLayer,
  drawHoshizoraLiveLayer,
  drawKuroganeLiveLayer,
  drawShirayukiLiveLayer,
  paintHinatazakaBeams,
  paintHinatazakaFarSky,
  paintHinatazakaInterior,
  paintHoshizoraBeams,
  paintHoshizoraFarSky,
  paintHoshizoraInterior,
  paintKuroganeBeams,
  paintKuroganeFarSky,
  paintKuroganeInterior,
  paintShirayukiBeams,
  paintShirayukiFarSky,
  paintShirayukiInterior,
} from './clubSkinsArena25d';

// Multi-layer Japanese volleyball court & arena renderer.
// Uses 3 offscreen canvas cache layers (farSkyCache + gymInteriorCache + sunBeamCache)
// and a fixed 36-particle Zero-GC polymorphic ambient mote pool for 60 FPS performance.

export interface CourtCacheLayerVisibility {
  farSky: boolean;
  interior: boolean;
  beams: boolean;
}

interface AmbientMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  rot: number;
  vRot: number;
  colorIndex: number;
}

interface SpectatorSil {
  x: number;
  baseY: number;
  color: string;
  hairColor: string;
  phase: number;
  scale: number;
  hasFlag: boolean;
  flagColor: string;
  tier: 0 | 1;
}

// Module-level 1-shot thumbnail cache so Shop cards render static DataURLs without live 60fps loops
const COURT_THUMBNAIL_CACHE = new Map<CourtThemeId, string>();

export class CourtRenderer {
  public atmosphere = neutral();
  public replayAtmosphere: Atmosphere | null = null;
  public training = false;
  public low = false;
  public visualStyle: CharacterVisualStyleId = getActiveCharacterVisualStyle();
  public leftTeamColor: string = '#E75545';
  public rightTeamColor: string = '#458ACA';
  public qualityPreset: VfxQualityPreset = 'high';
  public ballTrackX: number = 640;
  public ballTrackY: number = 320;
  public ready: Promise<void> = Promise.resolve();
  public currentTheme: CourtThemeId = 'gym_morning';
  private cachedTheme: CourtThemeId | null = null;
  private cachedWidth: number = 0;
  private cachedHeight: number = 0;
  private cachedFarHeight: number = 0;
  private cachedDpr: number = 0;

  private farSkyCache: HTMLCanvasElement | null = null;
  private gymInteriorCache: HTMLCanvasElement | null = null;
  private sunBeamCache: HTMLCanvasElement | null = null;

  private layerVisibility: CourtCacheLayerVisibility = {
    farSky: true,
    interior: true,
    beams: true,
  };

  // Pre-allocated 36-element ambient mote pool (reused across all 14 themes, 100% Zero-GC)
  private readonly dustMotes: AmbientMote[] = [];
  private readonly spectators: SpectatorSil[] = [];
  private activeSpectatorCount: number = 16;
  private cheerTimer: number = 0;
  private animTime: number = 0;
  private matchBoardState: MatchBoardState = { ...DEFAULT_MATCH_BOARD_STATE };

  constructor(initialTheme: CourtThemeId = 'gym_morning') {
    this.currentTheme = initialTheme;
    this.initDustMotes();
    this.initSpectators();
    this.syncThemeParticles();
  }

  public setMatchBoardState(patch: Partial<MatchBoardState>): void {
    if (typeof patch.leftScore === 'number') this.matchBoardState.leftScore = patch.leftScore;
    if (typeof patch.rightScore === 'number') this.matchBoardState.rightScore = patch.rightScore;
    if (typeof patch.targetScore === 'number') this.matchBoardState.targetScore = patch.targetScore;
    if (typeof patch.leftSets === 'number') this.matchBoardState.leftSets = patch.leftSets;
    if (typeof patch.rightSets === 'number') this.matchBoardState.rightSets = patch.rightSets;
    if (typeof patch.elapsedSec === 'number') this.matchBoardState.elapsedSec = patch.elapsedSec;
    if (patch.servingTeam === 'left' || patch.servingTeam === 'right') {
      this.matchBoardState.servingTeam = patch.servingTeam;
    }
  }

  public getMatchBoardState(): MatchBoardState {
    return { ...this.matchBoardState };
  }

  /**
   * Switches the active court theme. Releases previous theme offscreen caches immediately
   * so only the active theme's 3 cache canvases stay allocated.
   */
  public setTheme(themeId: CourtThemeId): void {
    const resolved = getCourtThemeDef(themeId).id;
    if (this.currentTheme === resolved && this.cachedTheme === resolved) {
      return;
    }
    this.currentTheme = resolved;
    if (this.cachedTheme !== resolved) {
      this.releaseCaches();
      this.syncThemeParticles();
    }
  }

  public getTheme(): CourtThemeId {
    return this.currentTheme;
  }

  /**
   * Synchronizes NPC visual style (Lineless vs The Spike) and immediately clears stale cached NPC cells.
   */
  public setVisualStyle(style: CharacterVisualStyleId): void {
    if (this.visualStyle !== style) {
      this.visualStyle = style;
      clearNpcSpriteCache();
    }
  }

  public setTeamColors(leftColor: string, rightColor: string): void {
    if (this.leftTeamColor !== leftColor || this.rightTeamColor !== rightColor) {
      this.leftTeamColor = leftColor;
      this.rightTeamColor = rightColor;
      clearNpcSpriteCache();
    }
  }

  public setBallTracking(ballX: number, ballY: number): void {
    if (Number.isFinite(ballX)) this.ballTrackX = ballX;
    if (Number.isFinite(ballY)) this.ballTrackY = ballY;
  }

  public setQualityPreset(preset: VfxQualityPreset): void {
    this.qualityPreset = preset;
    this.low = preset === 'low';
  }

  public setLayerVisibility(patch: Partial<CourtCacheLayerVisibility>): void {
    if (typeof patch.farSky === 'boolean') this.layerVisibility.farSky = patch.farSky;
    if (typeof patch.interior === 'boolean') this.layerVisibility.interior = patch.interior;
    if (typeof patch.beams === 'boolean') this.layerVisibility.beams = patch.beams;
  }

  public getLayerVisibility(): CourtCacheLayerVisibility {
    return {
      farSky: this.layerVisibility.farSky,
      interior: this.layerVisibility.interior,
      beams: this.layerVisibility.beams,
    };
  }

  /**
   * Explicitly frees backing GPU/memory buffers of old offscreen cache canvases.
   */
  public releaseCaches(): void {
    if (this.farSkyCache) {
      this.farSkyCache.width = 0;
      this.farSkyCache.height = 0;
      this.farSkyCache = null;
    }
    if (this.gymInteriorCache) {
      this.gymInteriorCache.width = 0;
      this.gymInteriorCache.height = 0;
      this.gymInteriorCache = null;
    }
    if (this.sunBeamCache) {
      this.sunBeamCache.width = 0;
      this.sunBeamCache.height = 0;
      this.sunBeamCache = null;
    }
    this.cachedTheme = null;
    this.cachedWidth = 0;
    this.cachedHeight = 0;
    this.cachedFarHeight = 0;
    this.cachedDpr = 0;
  }

  private initDustMotes(): void {
    this.dustMotes.length = 0;
    for (let i = 0; i < 36; i++) {
      this.dustMotes.push({
        x: ((i * 37) % 100) * 0.01 * CONFIG.canvas.width,
        y: 70 + ((i * 53) % 100) * 0.01 * 440,
        r: 1.4 + (i % 5) * 0.48,
        vx: 7 + (i % 7) * 1.6,
        vy: 2.5 + (i % 6) * 0.95,
        alpha: 0.22 + (i % 5) * 0.065,
        phase: (i * 0.77) % (Math.PI * 2),
        rot: (i * 1.13) % (Math.PI * 2),
        vRot: (i % 2 === 0 ? 1 : -1) * (1.2 + (i % 4) * 0.55),
        colorIndex: i % 3,
      });
    }
  }

  private initSpectators(): void {
    this.spectators.length = 0;
    const jerseyPalette = ['#E85D4A', '#4B72B8', '#FFFDF8', '#528A78', '#D98C45', '#68598A'];
    const hairPalette = ['#3A2A2A', '#4F372F', '#2E364D', '#6E4535', '#3B2F44'];

    // Tier 0: 16 primary lower-balcony cheering students along left & right wings
    const lowerSpots = [
      115, 152, 192, 232, 274, 336, 376, 418, 862, 902, 944, 1006, 1046, 1088, 1128, 1166,
    ];
    for (let i = 0; i < lowerSpots.length; i++) {
      const isLeft = lowerSpots[i] < 640;
      this.spectators.push({
        x: lowerSpots[i],
        baseY: 294,
        color: jerseyPalette[i % jerseyPalette.length],
        hairColor: hairPalette[i % hairPalette.length],
        phase: i * 0.85,
        scale: 0.9 + (i % 3) * 0.06,
        hasFlag: i % 4 === 1,
        flagColor: isLeft ? '#FF7A59' : '#4E72C4',
        tier: 0,
      });
    }

    // Tier 1: 16 upper-deck arena spectators activated in regional_arena, sunny_arena, championship_hall & skin_kurogane
    const upperSpots = [
      96, 134, 172, 212, 254, 298, 356, 398, 882, 924, 982, 1026, 1068, 1108, 1148, 1184,
    ];
    for (let i = 0; i < upperSpots.length; i++) {
      const isLeft = upperSpots[i] < 640;
      this.spectators.push({
        x: upperSpots[i],
        baseY: 254,
        color: jerseyPalette[(i + 2) % jerseyPalette.length],
        hairColor: hairPalette[(i + 1) % hairPalette.length],
        phase: (i + 3) * 0.72,
        scale: 0.78 + (i % 3) * 0.05,
        hasFlag: i % 3 === 0,
        flagColor: isLeft ? '#FFD447' : '#58B4FF',
        tier: 1,
      });
    }
  }

  /**
   * Adjusts particle kinematics and active spectator count in-place (Zero-GC) when changing themes.
   */
  private syncThemeParticles(): void {
    const def = getCourtThemeDef(this.currentTheme);
    this.activeSpectatorCount = !def.showBalconySpectators
      ? 0
      : def.spectatorTier === 'championship'
        ? 32
        : def.spectatorTier === 'regional'
          ? 28
          : 16;

    const kind = def.moteKind;
    const isKaze = this.currentTheme === 'skin_kaze';
    const isKurogane = this.currentTheme === 'skin_kurogane';
    const isAkatsuki = this.currentTheme === 'skin_akatsuki';

    for (let i = 0; i < this.dustMotes.length; i++) {
      const m = this.dustMotes[i];
      m.colorIndex = i % 3;
      if (isKaze) {
        // Seaside high-wind horizontal sea-spray / wind sparks
        m.r = 1.6 + (i % 4) * 0.5;
        m.vx = 68 + (i % 6) * 14.0;
        m.vy = -1.5 + (i % 5) * 0.8;
        m.alpha = 0.36 + (i % 4) * 0.09;
      } else if (isKurogane) {
        // Slow small crimson embers/sparks drifting upwards in Imperial night arena
        m.r = 1.3 + (i % 4) * 0.42;
        m.vx = 2.2 + (i % 5) * 0.9;
        m.vy = -3.4 - (i % 4) * 0.85;
        m.alpha = 0.32 + (i % 4) * 0.08;
      } else if (isAkatsuki) {
        // Rising glowing dawn embers floating from bottom to top
        m.r = 1.7 + (i % 4) * 0.55;
        m.vx = 6 + (i % 5) * 1.8;
        m.vy = -9.5 - (i % 5) * 2.2;
        m.alpha = 0.38 + (i % 4) * 0.1;
      } else if (kind === 'confetti') {
        m.r = 2.6 + (i % 4) * 0.75;
        m.vx = 10 + (i % 6) * 2.5;
        m.vy = 14 + (i % 5) * 3.2;
        m.alpha = 0.48 + (i % 4) * 0.1;
      } else if (kind === 'ember') {
        m.r = 1.6 + (i % 4) * 0.55;
        m.vx = 8 + (i % 5) * 2.0;
        m.vy = -5.5 - (i % 5) * 1.6;
        m.alpha = 0.32 + (i % 4) * 0.09;
      } else if (kind === 'spark') {
        m.r = 1.5 + (i % 4) * 0.45;
        m.vx = 4 + (i % 5) * 1.4;
        m.vy = -2.2 + (i % 5) * 1.1;
        m.alpha = 0.28 + (i % 5) * 0.08;
      } else if (kind === 'star') {
        m.r = 2.0 + (i % 4) * 0.55;
        m.vx = 6 + (i % 6) * 1.8;
        m.vy = 3.0 + (i % 4) * 1.2;
        m.alpha = 0.34 + (i % 4) * 0.09;
      } else if (kind === 'leaf') {
        m.r = 2.8 + (i % 4) * 0.7;
        m.vx = 14 + (i % 6) * 3.0;
        m.vy = 9 + (i % 5) * 2.2;
        m.alpha = 0.45 + (i % 4) * 0.08;
      } else if (kind === 'snow') {
        m.r = 1.8 + (i % 4) * 0.6;
        m.vx = 5 + (i % 5) * 1.5;
        m.vy = 11 + (i % 5) * 2.4;
        m.alpha = 0.42 + (i % 4) * 0.09;
      } else {
        // 'dust'
        m.r = 1.4 + (i % 5) * 0.46;
        m.vx = 7 + (i % 7) * 1.5;
        m.vy = 2.5 + (i % 6) * 0.9;
        m.alpha = 0.2 + (i % 5) * 0.065;
      }
    }

    // Update spectator flag colors for themed rivalries
    for (let i = 0; i < this.spectators.length; i++) {
      const s = this.spectators[i];
      const isLeft = s.x < 640;
      if (this.currentTheme === 'sunny_arena' || this.currentTheme === 'skin_kurogane') {
        s.flagColor = isLeft ? '#B8334E' : '#8F1D35';
      } else if (this.currentTheme === 'championship_hall') {
        s.flagColor = isLeft ? '#FFD447' : '#58B4FF';
      } else {
        s.flagColor = isLeft ? '#FF7A59' : '#4E72C4';
      }
    }
  }

  public triggerCrowdCheer(duration: number = 1.4): void {
    this.cheerTimer = Math.max(this.cheerTimer, duration);
    if (this.atmosphere.cue === 'ready') {
      this.atmosphere.cue = 'hit';
      this.atmosphere.age = 0;
    }
  }

  private readonly cachePadX = 360;
  private readonly cachePadTop = 220;
  private readonly cachePadBottom = 120;

  private getEffectiveDpr(): number {
    if (typeof window === 'undefined') return 1;
    return Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  }

  public ensureCaches(): void {
    const W = CONFIG.canvas.width;
    const H = CONFIG.canvas.height;
    const dpr = this.getEffectiveDpr();
    const farH = isCourtSkinId(this.currentTheme) ? 480 : 310;
    if (
      this.farSkyCache &&
      this.gymInteriorCache &&
      this.sunBeamCache &&
      this.cachedTheme === this.currentTheme &&
      this.cachedWidth === W &&
      this.cachedHeight === H &&
      this.cachedFarHeight === farH &&
      this.cachedDpr === dpr
    ) {
      return;
    }

    if (
      this.cachedTheme !== null &&
      (this.cachedTheme !== this.currentTheme ||
        this.cachedWidth !== W ||
        this.cachedHeight !== H ||
        this.cachedFarHeight !== farH ||
        this.cachedDpr !== dpr)
    ) {
      this.releaseCaches();
    }

    const padX = this.cachePadX;
    const padTop = this.cachePadTop;
    const padBottom = this.cachePadBottom;

    // Layer 0: Oversized far outdoor sky, cityscape or stadium dome backdrop for smooth horizontal parallax
    const farCanvas = this.farSkyCache ?? document.createElement('canvas');
    farCanvas.width = W + padX * 2 + 160;
    farCanvas.height = farH + padTop;
    const fCtx = farCanvas.getContext('2d')!;
    fCtx.clearRect(0, 0, farCanvas.width, farCanvas.height);
    fCtx.save();
    fCtx.translate(padX + 80, padTop);
    this.paintFarOutdoorLayer(fCtx, W, farH, padX + 80, padTop);
    fCtx.restore();
    this.farSkyCache = farCanvas;

    // Layer 1 & 2: Gym/Arena/Outdoor architecture, transparent window cutouts, banners, benches & regulation court
    const gymCanvas = this.gymInteriorCache ?? document.createElement('canvas');
    gymCanvas.width = W + padX * 2;
    gymCanvas.height = H + padTop + padBottom;
    const gCtx = gymCanvas.getContext('2d')!;
    gCtx.clearRect(0, 0, gymCanvas.width, gymCanvas.height);
    gCtx.save();
    gCtx.translate(padX, padTop);
    setLegacyBakedCrowdSuppressed(true);
    try {
      this.paintGymInterior(gCtx, padX, padTop, padBottom);
    } finally {
      setLegacyBakedCrowdSuppressed(false);
    }
    architecture(gCtx, this.currentTheme);
    gCtx.restore();
    this.gymInteriorCache = gymCanvas;

    // Layer 2b: Cached diagonal sunlight shafts, floodlight cones, or championship spotlights
    const beamCanvas = this.sunBeamCache ?? document.createElement('canvas');
    beamCanvas.width = W + padX * 2;
    beamCanvas.height = H;
    const bCtx = beamCanvas.getContext('2d')!;
    bCtx.clearRect(0, 0, beamCanvas.width, beamCanvas.height);
    bCtx.save();
    bCtx.translate(padX, 0);
    this.paintSunBeams(bCtx);
    grade(bCtx, this.currentTheme);
    // Reflections are painted once on the cached lighting layer.
    if (!['skin_shirayuki', 'skin_aoba', 'skin_akatsuki'].includes(this.currentTheme)) {
      bCtx.save();
      bCtx.translate(0, 474);
      bCtx.scale(1, -0.46);
      bCtx.translate(0, -474);
      bCtx.globalAlpha = 0.13;
      bCtx.drawImage(farCanvas, -padX - 80, -padTop);
      bCtx.drawImage(
        gymCanvas,
        0,
        0,
        gymCanvas.width,
        padTop + 474,
        -padX,
        -padTop,
        gymCanvas.width,
        padTop + 474,
      );
      bCtx.restore();
    }
    bCtx.restore();
    this.sunBeamCache = beamCanvas;

    this.cachedTheme = this.currentTheme;
    this.cachedWidth = W;
    this.cachedHeight = H;
    this.cachedFarHeight = farH;
    this.cachedDpr = dpr;
  }

  public getCachedLayers(): {
    farSkyCache: HTMLCanvasElement | null;
    gymInteriorCache: HTMLCanvasElement | null;
    sunBeamCache: HTMLCanvasElement | null;
  } {
    this.ensureCaches();
    return {
      farSkyCache: this.farSkyCache,
      gymInteriorCache: this.gymInteriorCache,
      sunBeamCache: this.sunBeamCache,
    };
  }

  private paintFarOutdoorLayer(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    padX: number = 0,
    padTop: number = 0,
  ): void {
    const theme = this.currentTheme;

    if (theme === 'skin_hinatazaka') {
      paintHinatazakaFarSky(ctx, W, H, padX, padTop);
      return;
    }

    if (theme === 'skin_aoba') {
      paintAobaFarSky(ctx, W, H, padX, padTop);
      return;
    }
    if (theme === 'skin_midori') {
      paintMidoriFarSky(ctx, W, H, padX, padTop);
      return;
    }
    if (theme === 'skin_kaze') {
      paintKazeFarSky(ctx, W, H, padX, padTop);
      return;
    }
    if (theme === 'skin_akatsuki') {
      paintAkatsukiFarSky(ctx, W, H, padX, padTop);
      return;
    }
    if (theme === 'skin_shirayuki') {
      paintShirayukiFarSky(ctx, W, H, padX, padTop);
      return;
    }
    if (theme === 'skin_kurogane') {
      paintKuroganeFarSky(ctx, W, H, padX, padTop);
      return;
    }
    if (theme === 'skin_hoshizora') {
      paintHoshizoraFarSky(ctx, W, H, padX, padTop);
      return;
    }

    if (theme === 'gym_sunset' || theme === 'night_court' || theme === 'sunny_arena') {
      paintSunlitGymFarSky(ctx, W, H, padX, padTop, theme);
      return;
    }

    if (theme === 'regional_arena') {
      paintRegionalArenaFarSky(ctx, W, H, padX, padTop);
      return;
    }

    if (theme === 'championship_hall') {
      paintChampionshipFarSky(ctx, W, H, padX, padTop);
      return;
    }

    // Default: 'gym_morning' — Upgraded 2.5D sunlit Japanese gymnasium outdoor panorama
    paintSunlitGymFarSky(ctx, W, H, padX, padTop, 'gym_morning');
  }

  private paintGymInterior(
    ctx: CanvasRenderingContext2D,
    padX: number = 0,
    padTop: number = 0,
    padBottom: number = 0,
  ): void {
    const W = CONFIG.canvas.width;
    const H = CONFIG.canvas.height;
    const floorY = CONFIG.court.floorY;
    const horizonY = 474;
    const theme = this.currentTheme;

    // Upgraded 2.5D school gymnasium architecture for 'gym_morning', 'gym_sunset', 'night_court', and 'sunny_arena'
    if (
      theme === 'gym_morning' ||
      theme === 'gym_sunset' ||
      theme === 'night_court' ||
      theme === 'sunny_arena'
    ) {
      paintSunlitGymInterior(ctx, W, H, floorY, horizonY, padX, padTop, padBottom, theme);
      return;
    }

    if (theme === 'regional_arena') {
      paintRegionalArenaInterior(ctx, W, H, floorY, horizonY, padX, padTop, padBottom);
      return;
    }

    if (theme === 'championship_hall') {
      paintChampionshipInterior(ctx, W, H, floorY, horizonY, padX, padTop, padBottom);
      return;
    }

    // Dispatch modular 2.5D renderers for all 8 rebuilt Club Court Skins
    if (theme === 'skin_hinatazaka') {
      paintHinatazakaInterior(ctx, W, H, floorY, horizonY, padX, padTop, padBottom);
      return;
    }
    if (theme === 'skin_aoba') {
      paintAobaInterior(ctx, W, H, floorY, horizonY, padX, padTop, padBottom);
      return;
    }
    if (theme === 'skin_midori') {
      paintMidoriInterior(ctx, W, H, floorY, horizonY, padX, padTop, padBottom);
      return;
    }
    if (theme === 'skin_kaze') {
      paintKazeInterior(ctx, W, H, floorY, horizonY, padX, padTop, padBottom);
      return;
    }
    if (theme === 'skin_akatsuki') {
      paintAkatsukiInterior(ctx, W, H, floorY, horizonY, padX, padTop, padBottom);
      return;
    }
    if (theme === 'skin_shirayuki') {
      paintShirayukiInterior(ctx, W, H, floorY, horizonY, padX, padTop, padBottom);
      return;
    }
    if (theme === 'skin_kurogane') {
      paintKuroganeInterior(ctx, W, H, floorY, horizonY, padX, padTop, padBottom);
      return;
    }
    if (theme === 'skin_hoshizora') {
      paintHoshizoraInterior(ctx, W, H, floorY, horizonY, padX, padTop, padBottom);
      return;
    }

    // Fallback to morning sunlit school gym
    paintSunlitGymInterior(ctx, W, H, floorY, horizonY, padX, padTop, padBottom, 'gym_morning');
  }

  private paintSunBeams(ctx: CanvasRenderingContext2D): void {
    const W = CONFIG.canvas.width;
    const floorY = CONFIG.court.floorY;
    const theme = this.currentTheme;

    if (theme === 'skin_hinatazaka') {
      paintHinatazakaBeams(ctx, W, floorY);
      return;
    }

    if (theme === 'skin_aoba') {
      paintAobaBeams(ctx, W, floorY);
      return;
    }
    if (theme === 'skin_midori') {
      paintMidoriBeams(ctx, W, floorY);
      return;
    }
    if (theme === 'skin_kaze') {
      paintKazeBeams(ctx, W, floorY);
      return;
    }
    if (theme === 'skin_akatsuki') {
      paintAkatsukiBeams(ctx, W, floorY);
      return;
    }
    if (theme === 'skin_shirayuki') {
      paintShirayukiBeams(ctx, W, floorY);
      return;
    }
    if (theme === 'skin_kurogane') {
      paintKuroganeBeams(ctx, W, floorY);
      return;
    }
    if (theme === 'skin_hoshizora') {
      paintHoshizoraBeams(ctx, W, floorY);
      return;
    }

    if (
      theme === 'gym_morning' ||
      theme === 'gym_sunset' ||
      theme === 'night_court' ||
      theme === 'sunny_arena'
    ) {
      paintSunlitGymSunBeams(ctx, W, floorY, theme);
      return;
    }

    if (theme === 'regional_arena') {
      paintRegionalArenaBeams(ctx, W, floorY);
      return;
    }

    if (theme === 'championship_hall') {
      paintChampionshipBeams(ctx, W, floorY);
      return;
    }

    // Default fallback
    paintSunlitGymSunBeams(ctx, W, floorY, 'gym_morning');
  }

  public update(dt: number): void {
    const W = CONFIG.canvas.width;
    this.animTime += dt * (this.replayAtmosphere ? 0.48 : 1);
    if (!this.replayAtmosphere) this.atmosphere.age += dt;
    if (this.cheerTimer > 0) {
      this.cheerTimer = Math.max(0, this.cheerTimer - dt);
    }
    for (let i = 0; i < this.dustMotes.length; i++) {
      const m = this.dustMotes[i];
      m.phase += dt * 1.6;
      m.rot += m.vRot * dt;
      m.x += (m.vx + Math.sin(m.phase) * 5.5) * dt;
      m.y += m.vy * dt;
      if (m.x > W + 12) m.x = -12;
      if (m.x < -12) m.x = W + 12;
      if (m.y > 545) {
        m.y = 72;
        m.x = (i * 73 + Math.floor(this.animTime * 31)) % W;
      } else if (m.y < 64) {
        m.y = 538;
        m.x = (i * 73 + Math.floor(this.animTime * 31)) % W;
      }
    }
  }

  /**
   * Low-cost Layer 2 animated details:
   * - `skin_kaze`: white flags with teal trim (#2796A8) fluttering on both sides with cheap sine wave.
   * - `skin_hoshizora`: occasional shooting star streaking across the upper night sky.
   */
  private drawThemeDynamicDetails(ctx: CanvasRenderingContext2D): void {
    const W = CONFIG.canvas.width;
    const theme = this.currentTheme;

    if (theme === 'sunny_arena') {
      // Standing mechanical flip scoreboard by court baseline showing live scores & set count
      drawStandingFlipScoreboard25d(ctx, 790, 474, this.matchBoardState);
      return;
    }

    if (theme === 'skin_hinatazaka') {
      drawHinatazakaLiveLayer(ctx, W, this.animTime, this.cheerTimer, this.matchBoardState);
      return;
    }
    if (theme === 'skin_aoba') {
      drawAobaLiveLayer(ctx, W, this.animTime, this.cheerTimer, this.matchBoardState);
      return;
    }
    if (theme === 'skin_midori') {
      drawMidoriLiveLayer(ctx, W, this.animTime, this.cheerTimer, this.matchBoardState);
      return;
    }
    if (theme === 'skin_kaze') {
      drawKazeLiveLayer(ctx, W, this.animTime, this.cheerTimer, this.matchBoardState);
      return;
    }
    if (theme === 'skin_akatsuki') {
      drawAkatsukiLiveLayer(ctx, W, this.animTime, this.cheerTimer, this.matchBoardState);
      return;
    }
    if (theme === 'skin_shirayuki') {
      drawShirayukiLiveLayer(ctx, W, this.animTime, this.cheerTimer, this.matchBoardState);
      return;
    }
    if (theme === 'skin_kurogane') {
      drawKuroganeLiveLayer(ctx, W, this.animTime, this.cheerTimer, this.matchBoardState);
      return;
    }
    if (theme === 'skin_hoshizora') {
      drawHoshizoraLiveLayer(ctx, W, this.animTime, this.cheerTimer, this.matchBoardState);
      return;
    }
  }

  private drawBalconySpectators(ctx: CanvasRenderingContext2D): void {
    const def = getCourtThemeDef(this.currentTheme);
    const theme = this.currentTheme;
    if (isCourtSkinId(theme)) {
      return;
    }
    if (!def.showBalconySpectators || this.activeSpectatorCount <= 0) {
      return;
    }

    if (
      theme === 'gym_morning' ||
      theme === 'gym_sunset' ||
      theme === 'night_court' ||
      theme === 'sunny_arena'
    ) {
      drawSunlitGymSpectatorsAndRailing(
        ctx,
        CONFIG.canvas.width,
        this.animTime,
        this.cheerTimer,
        theme,
      );
      return;
    }

    if (theme === 'regional_arena') {
      drawRegionalArenaLiveLayer(
        ctx,
        CONFIG.canvas.width,
        this.animTime,
        this.cheerTimer,
        this.matchBoardState,
      );
      return;
    }

    if (theme === 'championship_hall') {
      drawChampionshipLiveLayer(
        ctx,
        CONFIG.canvas.width,
        this.animTime,
        this.cheerTimer,
        this.matchBoardState,
      );
      return;
    }

    const cheering = this.cheerTimer > 0;
    const speed = cheering ? 11.5 : 2.6;
    const amp = cheering ? 4.4 : 1.1;
    const count = Math.min(this.activeSpectatorCount, this.spectators.length);

    ctx.save();
    for (let i = 0; i < count; i++) {
      const s = this.spectators[i];
      const bob = Math.abs(Math.sin(this.animTime * speed + s.phase)) * amp;
      const y = s.baseY - bob;

      // Soft cel-shaded student/fan silhouette on balcony
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.roundRect(s.x - 8 * s.scale, y, 16 * s.scale, 18 * s.scale, 5);
      ctx.fill();

      // Head + hair cap
      ctx.fillStyle = '#F6D6BD';
      ctx.beginPath();
      ctx.arc(s.x, y - 5 * s.scale, 6.2 * s.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = s.hairColor;
      ctx.beginPath();
      ctx.arc(s.x, y - 6.5 * s.scale, 6.5 * s.scale, Math.PI, 0);
      ctx.fill();

      // Tiny cheering team pennant waving during rallies & cheers
      if (s.hasFlag) {
        const wave =
          Math.sin(this.animTime * (cheering ? 14 : 3.5) + s.phase) * (cheering ? 0.55 : 0.18);
        ctx.save();
        ctx.translate(s.x + 8 * s.scale, y + 4 * s.scale);
        ctx.rotate(wave - 0.25);
        ctx.strokeStyle = '#5E4D47';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -18 * s.scale);
        ctx.stroke();
        ctx.fillStyle = s.flagColor;
        ctx.beginPath();
        ctx.moveTo(0, -18 * s.scale);
        ctx.lineTo(13 * s.scale, -14 * s.scale);
        ctx.lineTo(0, -10 * s.scale);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Balcony safety railing bars in front of spectators
    ctx.strokeStyle = '#6D5B54';
    ctx.lineWidth = 2.4;
    const drawRail = (x1: number, x2: number, yTop: number) => {
      ctx.beginPath();
      ctx.moveTo(x1, yTop);
      ctx.lineTo(x2, yTop);
      ctx.moveTo(x1, yTop + 8);
      ctx.lineTo(x2, yTop + 8);
      ctx.stroke();
    };
    drawRail(72, 458, 297);
    drawRail(CONFIG.canvas.width - 458, CONFIG.canvas.width - 72, 297);
    if (count > 16) {
      drawRail(72, 458, 256);
      drawRail(CONFIG.canvas.width - 458, CONFIG.canvas.width - 72, 256);
    }
    ctx.restore();
  }

  /**
   * Renders the 36 pre-allocated polymorphic ambient particles (`dust` | `confetti` | `spark` | `leaf` | `snow` | `ember` | `star`).
   * Zero-GC: uses no allocations or shadowBlur.
   */
  private drawAmbientMotes(ctx: CanvasRenderingContext2D): void {
    const def = getCourtThemeDef(this.currentTheme);
    const kind: AmbientMoteKind = def.moteKind;
    const palette = def.moteColors;

    ctx.save();
    for (let i = 0; i < this.dustMotes.length; i++) {
      const m = this.dustMotes[i];
      ctx.fillStyle = palette[m.colorIndex] ?? palette[0];
      ctx.globalAlpha = m.alpha * (0.68 + 0.32 * Math.sin(m.phase * 1.8));

      if (kind === 'confetti') {
        const tiltScale = 0.35 + 0.65 * Math.abs(Math.cos(m.phase * 2.1));
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.rot);
        ctx.scale(1, tiltScale);
        ctx.beginPath();
        ctx.moveTo(-m.r * 1.35, -m.r * 0.75);
        ctx.lineTo(m.r * 1.35, -m.r * 0.75);
        ctx.lineTo(m.r * 1.35, m.r * 0.75);
        ctx.lineTo(-m.r * 1.35, m.r * 0.75);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (kind === 'spark' || kind === 'star') {
        const rOuter = m.r * (kind === 'star' ? 1.55 : 1.35);
        const rInner = rOuter * 0.34;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y - rOuter);
        ctx.lineTo(m.x + rInner, m.y - rInner);
        ctx.lineTo(m.x + rOuter, m.y);
        ctx.lineTo(m.x + rInner, m.y + rInner);
        ctx.lineTo(m.x, m.y + rOuter);
        ctx.lineTo(m.x - rInner, m.y + rInner);
        ctx.lineTo(m.x - rOuter, m.y);
        ctx.lineTo(m.x - rInner, m.y - rInner);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'leaf') {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.rot);
        ctx.beginPath();
        ctx.moveTo(-m.r * 1.4, 0);
        ctx.quadraticCurveTo(0, -m.r * 0.95, m.r * 1.4, 0);
        ctx.quadraticCurveTo(0, m.r * 0.95, -m.r * 1.4, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (kind === 'ember') {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.rot * 0.5);
        ctx.beginPath();
        ctx.moveTo(0, -m.r * 1.4);
        ctx.lineTo(m.r * 0.85, m.r * 0.5);
        ctx.lineTo(0, m.r * 1.2);
        ctx.lineTo(-m.r * 0.85, m.r * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (kind === 'snow') {
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 1.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  public drawBackground(ctx: CanvasRenderingContext2D, cameraPanX: number = 0): void {
    this.ensureCaches();

    // Layer 0: Parallax outdoor sky / dome backdrop (shifts gently opposite to camera pan)
    if (this.layerVisibility.farSky && this.farSkyCache) {
      const parallaxX = Math.max(-55, Math.min(55, -cameraPanX * 0.45));
      ctx.drawImage(this.farSkyCache, -this.cachePadX - 80 + parallaxX, -this.cachePadTop);
    }

    // Layer 1 & 2: Cached gymnasium/arena/outdoor architecture, cutouts, banners, benches & regulation court
    if (this.layerVisibility.interior && this.gymInteriorCache) {
      ctx.drawImage(this.gymInteriorCache, -this.cachePadX, -this.cachePadTop);
      setLegacyBakedCrowdSuppressed(true);
      try {
        this.drawThemeDynamicDetails(ctx);
      } finally {
        setLegacyBakedCrowdSuppressed(false);
      }
      const liveStyle = getActiveCharacterVisualStyle();
      if (this.visualStyle !== liveStyle) {
        this.setVisualStyle(liveStyle);
      }
      const mood = this.replayAtmosphere ?? this.atmosphere;
      sidelines(
        ctx,
        this.currentTheme,
        this.animTime,
        mood,
        this.training,
        this.low,
        this.matchBoardState.leftScore,
        this.matchBoardState.rightScore,
        {
          visualStyle: this.visualStyle,
          leftTeamColor: this.leftTeamColor,
          rightTeamColor: this.rightTeamColor,
          quality: this.qualityPreset,
          ballX: this.ballTrackX,
          ballY: this.ballTrackY,
        },
      );
      if (mood.cue === 'point' || mood.cue === 'win') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - mood.age) * 0.12;
        ctx.fillStyle = venues[this.currentTheme].light;
        ctx.fillRect(0, 0, 1280, 474);
        ctx.restore();
      }
    }

    // Layer 2b: Cached diagonal sunlight shafts, floodlight cones, or championship spotlights
    if (this.layerVisibility.beams && this.sunBeamCache) {
      ctx.drawImage(this.sunBeamCache, -this.cachePadX, 0);
    }

    // Layer 2c: Polymorphic ambient motes (dust, ember, spark, confetti, star, leaf, snow)
    this.drawAmbientMotes(ctx);
  }

  /**
   * Draws the volleyball net, steel post, top white tape, and striped red/white antenna.
   * flexOffset bends the net dynamically when hit by the ball.
   */
  public drawNet(ctx: CanvasRenderingContext2D, flexOffset: number): void {
    const theme = this.currentTheme;
    if (theme === 'gym_morning') {
      drawSunlitGymNet25d(ctx, flexOffset);
      return;
    }
    if (
      theme === 'gym_sunset' ||
      theme === 'night_court' ||
      theme === 'sunny_arena' ||
      theme === 'regional_arena' ||
      theme === 'championship_hall' ||
      theme === 'skin_hinatazaka' ||
      theme === 'skin_aoba' ||
      theme === 'skin_midori' ||
      theme === 'skin_kaze' ||
      theme === 'skin_akatsuki' ||
      theme === 'skin_shirayuki' ||
      theme === 'skin_kurogane' ||
      theme === 'skin_hoshizora'
    ) {
      const styleMap: Record<
        | 'gym_sunset'
        | 'night_court'
        | 'sunny_arena'
        | 'regional_arena'
        | 'championship_hall'
        | 'skin_hinatazaka'
        | 'skin_aoba'
        | 'skin_midori'
        | 'skin_kaze'
        | 'skin_akatsuki'
        | 'skin_shirayuki'
        | 'skin_kurogane'
        | 'skin_hoshizora',
        Net25dStyleOptions
      > = {
        gym_sunset: {
          shadowTint: 'rgba(84, 34, 18, 0.24)',
          shadowShiftX: 54,
          shadowShiftY: 26,
          postPadTop: '#4A5D96',
          postPadMid: '#374878',
          postPadDark: '#1E2A4D',
        },
        night_court: {
          shadowTint: 'rgba(20, 28, 48, 0.24)',
          shadowShiftX: 34,
          shadowShiftY: 22,
          postPadTop: '#4B679E',
          postPadMid: '#364F82',
          postPadDark: '#1B2A4A',
          postReflectTint: '48, 76, 130',
        },
        sunny_arena: {
          shadowTint: 'rgba(72, 42, 18, 0.20)',
          postPadTop: '#4E6FB0',
          postPadMid: '#3A5894',
          postPadDark: '#1E3056',
        },
        regional_arena: {
          shadowTint: 'rgba(42, 30, 18, 0.22)',
          postPadTop: '#4E72B8',
          postPadMid: '#385794',
          postPadDark: '#1D3059',
        },
        championship_hall: {
          shadowTint: 'rgba(14, 24, 52, 0.28)',
          postPadTop: '#3C5B9E',
          postPadMid: '#28427A',
          postPadDark: '#152447',
          postReflectTint: '24, 48, 98',
        },
        skin_hinatazaka: {
          shadowTint: 'rgba(110, 48, 22, 0.24)',
          shadowShiftX: 54,
          shadowShiftY: 26,
          postPadTop: '#3E5285',
          postPadMid: '#2F3A56',
          postPadDark: '#1C2438',
          postReflectTint: '47, 58, 86',
        },
        skin_aoba: {
          shadowTint: 'rgba(42, 62, 54, 0.22)',
          shadowShiftX: 46,
          shadowShiftY: 22,
          postPadTop: '#3C7A68',
          postPadMid: '#2B5C4E',
          postPadDark: '#18382F',
          postReflectTint: '32, 72, 60',
        },
        skin_midori: {
          shadowTint: 'rgba(78, 56, 22, 0.22)',
          shadowShiftX: 40,
          shadowShiftY: 20,
          postPadTop: '#2E9E76',
          postPadMid: '#217858',
          postPadDark: '#134A36',
          postReflectTint: '34, 118, 86',
        },
        skin_kaze: {
          shadowTint: 'rgba(30, 68, 88, 0.22)',
          shadowShiftX: 46,
          shadowShiftY: 22,
          postPadTop: '#2591A6',
          postPadMid: '#1B6D7E',
          postPadDark: '#0F4450',
          postReflectTint: '27, 110, 126',
        },
        skin_akatsuki: {
          shadowTint: 'rgba(74, 31, 29, 0.28)',
          shadowShiftX: 60,
          shadowShiftY: 28,
          postPadTop: '#395792',
          postPadMid: '#284070',
          postPadDark: '#172542',
          postReflectTint: '42, 64, 112',
        },
        skin_shirayuki: {
          shadowTint: 'rgba(44, 68, 98, 0.24)',
          shadowShiftX: 42,
          shadowShiftY: 22,
          postPadTop: '#4D86C4',
          postPadMid: '#38699E',
          postPadDark: '#214266',
          postReflectTint: '56, 105, 158',
        },
        skin_kurogane: {
          shadowTint: 'rgba(14, 18, 34, 0.34)',
          shadowShiftX: 28,
          shadowShiftY: 18,
          postPadTop: '#A82840',
          postPadMid: '#7D1B2E',
          postPadDark: '#4E0F1B',
          postReflectTint: '168, 40, 64',
        },
        skin_hoshizora: {
          shadowTint: 'rgba(14, 20, 52, 0.28)',
          shadowShiftX: 38,
          shadowShiftY: 22,
          postPadTop: '#3157A8',
          postPadMid: '#234080',
          postPadDark: '#132652',
          postReflectTint: '35, 64, 128',
        },
      };
      drawSunlitGymNet25d(ctx, flexOffset, styleMap[theme]);
      return;
    }

    const { netX, netTopY, floorY, netThickness, netTapeHeight } = CONFIG.court;
    const netBottomY = floorY - 46;
    const midY = (netTopY + netBottomY) * 0.5;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Net floor shadow
    ctx.fillStyle = 'rgba(58, 42, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(netX, floorY + 2, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Steel net support pole with padded cover
    ctx.fillStyle = '#4B5568';
    ctx.strokeStyle = CONFIG.art.outlineColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(netX - 6, netTopY - 8, 12, floorY - netTopY + 12, 4);
    ctx.fill();
    ctx.stroke();

    // Padded lower pole sleeve
    ctx.fillStyle = '#384664';
    ctx.beginPath();
    ctx.roundRect(netX - 8, netBottomY - 12, 16, floorY - netBottomY + 14, 5);
    ctx.fill();
    ctx.stroke();

    // Tensioned mesh body
    const halfW = netThickness * 0.5 + 2;
    ctx.fillStyle = 'rgba(42, 34, 38, 0.34)';
    ctx.beginPath();
    ctx.moveTo(netX - halfW, netTopY + netTapeHeight);
    ctx.quadraticCurveTo(netX - halfW + flexOffset, midY, netX - halfW, netBottomY);
    ctx.lineTo(netX + halfW, netBottomY);
    ctx.quadraticCurveTo(netX + halfW + flexOffset, midY, netX + halfW, netTopY + netTapeHeight);
    ctx.closePath();
    ctx.fill();

    // Mesh weave cross-strands
    ctx.strokeStyle = 'rgba(255, 252, 245, 0.65)';
    ctx.lineWidth = 1.4;
    const rows = 11;
    for (let i = 1; i < rows; i++) {
      const t = i / rows;
      const y = netTopY + netTapeHeight + t * (netBottomY - netTopY - netTapeHeight);
      const localFlex = flexOffset * Math.sin(t * Math.PI);
      ctx.beginPath();
      ctx.moveTo(netX - halfW + localFlex, y);
      ctx.lineTo(netX + halfW + localFlex, y);
      ctx.stroke();
    }

    // Crisp outer mesh cable outline
    ctx.strokeStyle = CONFIG.art.outlineColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(netX - halfW, netTopY + netTapeHeight);
    ctx.quadraticCurveTo(netX - halfW + flexOffset, midY, netX - halfW, netBottomY);
    ctx.moveTo(netX + halfW, netTopY + netTapeHeight);
    ctx.quadraticCurveTo(netX + halfW + flexOffset, midY, netX + halfW, netBottomY);
    ctx.stroke();

    // White top net tape
    ctx.fillStyle = '#FFFDF8';
    ctx.strokeStyle = CONFIG.art.outlineColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(netX - halfW - 1, netTopY, (halfW + 1) * 2, netTapeHeight + 3, 3);
    ctx.fill();
    ctx.stroke();

    // Red-and-white striped volleyball antenna
    const antTop = netTopY - 46;
    const segments = 5;
    const segH = (netTopY - antTop) / segments;
    for (let i = 0; i < segments; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#E84A4A' : '#FFFFFF';
      ctx.fillRect(netX - 2.2, antTop + i * segH, 4.4, segH);
    }
    ctx.strokeStyle = CONFIG.art.outlineColor;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(netX - 2.2, antTop, 4.4, netTopY - antTop);

    ctx.restore();
  }
}

/**
 * Generates and caches a 1-shot static thumbnail DataURL for `themeId` by compositing
 * its 3 offscreen cache layers (`farSkyCache` + `gymInteriorCache` + `sunBeamCache`) via `drawImage`
 * and immediately releasing the temporary offscreen canvases.
 */
export function clearCourtThumbnailCache(): void {
  COURT_THUMBNAIL_CACHE.clear();
}

export function getCourtThemeThumbnailDataUrl(
  themeId: CourtThemeId,
  thumbWidth: number = 320,
  thumbHeight: number = 180,
  loaded?: CourtRenderer,
): string {
  const existing = COURT_THUMBNAIL_CACHE.get(themeId);
  if (existing) {
    return existing;
  }
  if (typeof document === 'undefined') {
    return '';
  }

  const tempRenderer = loaded ?? new CourtRenderer(themeId);
  tempRenderer.setMatchBoardState({
    leftScore: 12,
    rightScore: 9,
    leftSets: 1,
    rightSets: 0,
    elapsedSec: 165,
    servingTeam: 'left',
  });
  tempRenderer.update(0.6);

  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = thumbWidth;
  thumbCanvas.height = thumbHeight;
  const ctx = thumbCanvas.getContext('2d');
  if (!ctx) {
    tempRenderer.releaseCaches();
    return '';
  }

  ctx.save();
  ctx.scale(thumbWidth / CONFIG.canvas.width, thumbHeight / CONFIG.canvas.height);
  tempRenderer.drawBackground(ctx, 0);
  tempRenderer.drawNet(ctx, 0);
  ctx.restore();

  const dataUrl = thumbCanvas.toDataURL('image/png');
  // Free temporary canvases immediately
  tempRenderer.releaseCaches();
  thumbCanvas.width = 0;
  thumbCanvas.height = 0;

  COURT_THUMBNAIL_CACHE.set(themeId, dataUrl);
  return dataUrl;
}

export async function loadCourtThumbnail(id: CourtThemeId) {
  const cached = COURT_THUMBNAIL_CACHE.get(id);
  if (cached) return cached;
  const renderer = new CourtRenderer(id);
  await renderer.ready;
  return getCourtThemeThumbnailDataUrl(id, 320, 180, renderer);
}

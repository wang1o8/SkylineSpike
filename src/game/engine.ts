import { advanceSpikeWindow, groundVelocity, holdReceive } from './courtMotion';
import {neutral,event as venueEvent,type Cue} from './venue';
import { AnimeEffects, TrailTail, aura as drawNextAura, ribbon as drawNextRibbon } from './vfx/animeNext';
import { TeamAICoordinator, computeAutoInterceptMoveDir } from './ai';
import { SoundEngine, registerPrimarySoundEngine } from './audio';
import type { UiSfxKind } from './audioConfig';
import {
  ALL_CHARACTERS,
  CHARACTERS,
  LEFT_TEAM_CHARACTERS,
  RIGHT_TEAM_CHARACTERS,
  getCharacterById,
} from './characters';
import { resolveCharacterAppearance } from '../data/characters';
import { drawCharacter } from './characterRenderer';
import { preloadLinelessSvgHair } from './lineless/svgHairCache';
import { ART_QUALITY, drawMultiRingGroundShadow } from './realisticRenderer';
import { advanceAction, armAction } from './multiplayer/actions';
import { AuthoritativeVolleyballSim } from './multiplayer/authoritativeSim';
import type { MultiplayerClient } from './multiplayer/client';
import {
  LocalPlayerPredictor,
  resolveOnlineBaseCharacterId,
} from './multiplayer/prediction';
import {
  getQuickEmoteDef,
  type NetMatchEvent,
  type RoomEmoteBroadcast,
  type RoomSnapshot,
} from './multiplayer/protocol';
import {
  activatePlayerSkill,
  canActivateSkill,
  computeMaxStamina,
  consumeActionStamina,
  consumeArmedSkill,
  consumeSkillForServe,
  getCharacterGameplayModifiers,
  restoreBetweenRallyStamina,
  tickCharacterTimersAndStamina,
} from './characterSystem';
import {
  CharacteristicRuntime,
  canTriggerDoubleAirSwing,
  createInitialCharacterRuntimeState,
  ensureCharState,
  findCharacteristic,
  getCharacteristicModifiers,
  getPlayerActiveStacksHud,
  getPlayerGaugeMeta,
  getPlayerSkillMode,
  getSpecNum,
  hasCharacteristic,
  registerAirSwing,
} from './characteristics/index';
import {
  ConditionSystem,
  createInitialConditionState,
  ensureConditionState,
  getConditionLabel,
} from './conditionSystem';
import { AI_CONFIG, CONFIG, HITBOX, NISHIKAWA_CONFIG } from './config';
import {
  BALL_SKIN_PALETTES,
  SHOE_TRAIL_PALETTES,
  TRAINING_SHOP_REWARDS,
} from './gacha.config';
import {
  computeServeJumpVelocity,
  computeServeTimingProgress,
  computeServeTossParams,
  getServeTossOrigin,
  getServeZoneBounds,
  isPreContactServeState,
  stepServeMovement,
} from './serveController';
import {
  createDirectionalImpactState,
  resetDirectionalImpact,
  stepCamera,
  stepDirectionalImpact,
  triggerDirectionalImpact,
  type CameraState,
  type DirectionalImpactState,
} from './cameraController';
import {
  resolveTouchFeedbackPlan,
  selectPrimaryTouchKind,
  type ResolvedTouchFeedbackPlan,
  type TouchFeedbackKind,
  type TouchFeedbackPacket,
} from './touchFeedback';
import {
  addTeamFever,
  applyMoraleRelief,
  applyShieldBreakMoraleDip,
  createInitialTeamFeverState,
  getTeamFeverBonuses,
  tickTeamFever,
  toTeamFeverHudState,
  type FeverGainKind,
  type TeamFeverState,
} from './feverSystem';
import {
  UNIVERSAL_BOOM_ZONE_MAX,
  UNIVERSAL_BOOM_ZONE_MIN,
  beginLandingRecovery,
  computeEffectiveAirGravity,
  computeSpikeJumpVelocity,
  stepAerialMovement,
  stepApproachAndJumpState,
  stepUniversalJumpCharge,
} from './jumpController';
import { CourtRenderer, type CourtCacheLayerVisibility } from './courtRenderer';
import type { CourtThemeId } from './courtThemes';
import { getCourtRimLightColor } from './linelessProfiles';
import {
  getActiveCharacterVisualStyle,
  setActiveCharacterVisualStyle,
  setActiveCourtRimColor,
} from './realisticRenderer';
import type { MatchBoardState } from './sunlitGym25d';
import { EffectsManager, SeededRng, createDefaultVfxSettings } from './effects';
import { resolveAuthoritativeCharacterRank, resolveSkillVfxSignature } from './skillVfx';
import { clearVfxAtlasCache } from './vfx/vfxAtlas';
import { hexWithAlpha } from './vfxShapes';
import {
  VFX_COURT_DIM_IN_SEC,
  VFX_COURT_DIM_MAX_ALPHA,
  VFX_COURT_DIM_MIN_ALPHA,
  VFX_COURT_DIM_OUT_SEC,
  VFX_DEFAULT_CHAR_HEIGHT_H,
  VFX_OUTLINE_FALLBACK_COLOR,
  VFX_SPIKE_EDGE_OUTLINE_ALPHA,
  VFX_SPIKE_EDGE_OUTLINE_PX,
  VFX_SPIKE_HALO_MIN_ALPHA,
  VFX_SPIKE_WARM_WHITE,
  VFX_VIGNETTE_MAX_ALPHA,
  resolveCharHeightH,
  type VfxBboxDebugReport,
} from './vfxLimits';
import {
  getSpikeSkillRecipe,
  recordSpikeDrawCall,
  type SpikeTrailElement,
} from './vfx/vfxSpike';
import {
  getCharacterVfxSpec,
  isSignatureTrailOwner,
  resolveSpeedRibbonTier,
} from './vfx/characterVfxSpec';
import { MatchEventBus } from './matchEvents';
import {
  canSafelyUseStraightLaserFlight,
  computeAttackLaunch,
  computeDiveSaveLaunch,
  computeReceiveLaunch,
  computeServeLaunch,
  computeSetLaunch,
  computeSpikeVariantLaunch,
  getSpikeHandContactZone,
  isBallInSpikeContactZone,
  resolveBlockContact,
  resolveHumanSpikePlan,
  resolveHumanSpikeVariant,
  resolveSpikeDepthBand,
  simulateSpikeVariantPreview,
  type SpikeDepthBand,
} from './mechanics';
import { getSetterPersonality } from './setterPersonality';
import {
  advanceTutorialRep,
  buildTutorialHudState,
  createInitialTutorialSession,
  getTutorialStepDef,
  skipTutorialSession,
  type TutorialSessionState,
} from './tutorial';
import { createDefaultMobileAssist } from './mobileControls';
import { getTeamShortName, getTrainingDrillById } from './modes';
import {
  DEFAULT_PC_CONTROL_PRESET,
  getPcActionLabel,
  getPcContextualHint,
  getPcMoveLabel,
  matchesPcKeyboardAction,
  matchesPcMouseAction,
  sanitizePcControlPreset,
  type PcControlAction,
} from './pcControls';
import { evaluateTrainingSession, getDrillControlHint, type TrainingEngineKind } from './training';
import { evaluateTeamSynergies, findPairedSynergyCombo } from './synergy';
import { MATCH_CALLOUT_LABELS } from './labels.en';
import {
  PX_PER_SEC_TO_KMH,
  computeBallAeroTransform,
  computeContactHeightMeters,
  createBallEntity,
  getBlockHitbox,
  getPlayerHitboxes,
  predictBallTrajectory,
  pxSpeedToKmh,
  pxSpeedToMps,
  pxToMeters,
  stepBallPhysics,
  testServeHandOverlap,
  type ContactHitResult,
} from './physics';
import {
  ReplayBuffer,
  computeAirSpikeTimingRatio,
  computeSlowMoTimeScale,
  evaluateMatchStakes,
  type PointWipeState,
  type SpecialBannerState,
} from './presentation';
import {
  createInitialRig,
  setBackTurnOnRetreatOption,
  setRigExpression,
  triggerSquash,
  updatePlayerRig,
  updatePreviewRig,
} from './rig';
import {
  createInitialRulesState,
  evaluateServeTiming,
  evaluateSpikeTiming,
  evaluateSpikeTimingWithBias,
  registerBallTouch,
  resetRallyTouches,
  resolveFloorLanding,
  resolveNetFault,
} from './rules';
import {
  applyBlockBreakShieldDamage,
  applyReceiveToTeamShield,
  computeDiveSlidingPierce,
  consumeChanceBallBonus,
  createInitialTeamShieldState,
  recoverTeamShieldBetweenPoints,
  reduceRallyBreakCountOnNetClear,
  tickTeamShieldTimers,
  toTeamShieldHudState,
} from './teamShield';
import type {
  AttackType,
  BallEntity,
  BallPrediction,
  BallSkinId,
  BonePose,
  CharacterData,
  CharacterRig,
  ContextualAction,
  DebugHitEvent,
  Difficulty,
  FaultReason,
  GameMode,
  GameScreenState,
  HitboxKind,
  HudSnapshot,
  InputSnapshot,
  MatchConfig,
  MatchRulesState,
  MatchStats,
  MobileInputAssistSettings,
  PcControlPresetId,
  PlayerContribution,
  PlayerEntity,
  PlayerRole,
  PoseName,
  RallyPhase,
  ServeState,
  ServeType,
  SetStyle,
  ShoeCosmeticId,
  SkillId,
  SpikeVariant,
  TeamPlayStyle,
  TeamShieldHudState,
  TeamShieldState,
  TeamSide,
  TimingGrade,
  TouchControlMode,
  TrainingDrillId,
  TrainingHudState,
  CharacterVisualStyleId,
  VfxPackId,
  VfxQualityPreset,
  VfxSettings,
} from './types';

// Fixed-timestep 60Hz volleyball action engine decoupled from React UI state.
// Integrates dedicated sub-stepped ball physics, 6 attack types, 4 serve types,
// dedicated Block Hitboxes, 4-tier timing, dynamic camera tracking, micro slow-mo,
// restrained hit-stop, and F3 debug telemetry.

export type HudListener = (snapshot: HudSnapshot) => void;

const FAULT_LABELS: Record<FaultReason, string> = {
  FLOOR_HIT: MATCH_CALLOUT_LABELS.BALL_DOWN,
  FOUR_TOUCHES: MATCH_CALLOUT_LABELS.FOUR_TOUCHES,
  OUT_OF_BOUNDS: MATCH_CALLOUT_LABELS.OUT,
  NET_FAULT: MATCH_CALLOUT_LABELS.NET_FAULT,
};

export class VolleyballEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private courtRenderer = new CourtRenderer();
  private effects = new EffectsManager();
  private sound = new SoundEngine();
  private ai = new TeamAICoordinator();

  private rafId: number | null = null;
  private lastTimestamp: number = 0;
  private accumulator: number = 0;
  private fpsSmoothed: number = 60;

  private screen: GameScreenState = 'title';
  private mode: GameMode = 'quick';
  private difficulty: Difficulty = 'normal';
  private selectedCharacterId: string = 'hana';
  private leftTeamRoster: CharacterData[] = [...LEFT_TEAM_CHARACTERS];
  private leftTeamSynergy = evaluateTeamSynergies(LEFT_TEAM_CHARACTERS.map((c) => c.id));
  private rightTeamRoster: CharacterData[] = [...RIGHT_TEAM_CHARACTERS];
  private leftTeamName: string = 'CLB Hinatazaka';
  private rightTeamName: string = 'Học Viện Kurogane';
  private rightPlayStyle: TeamPlayStyle = 'balanced';
  public readonly events = new MatchEventBus();
  private characteristics: CharacteristicRuntime = new CharacteristicRuntime(
    this.events,
    () => this.players,
    () => this.ball,
    () => this.teamShield
  );
  private conditionSystem: ConditionSystem = new ConditionSystem(
    this.events,
    () => this.players,
    () => this.ball
  );
  private rallyPhase: RallyPhase = 'serve_ready';
  private rules: MatchRulesState = createInitialRulesState('left');
  private matchElapsedSec: number = 0;
  private readonly matchBoardPatch: MatchBoardState = {
    leftScore: 0,
    rightScore: 0,
    targetScore: CONFIG.rules.baseTargetScore,
    leftSets: 0,
    rightSets: 0,
    elapsedSec: 0,
    servingTeam: 'left',
  };
  private teamShield: TeamShieldState = createInitialTeamShieldState([], []);
  private onlineTeamShieldHud: TeamShieldHudState | null = null;
  private stats: MatchStats = this.createEmptyStats();
  private contributions = new Map<string, PlayerContribution>();

  // Online Multiplayer live sync state (Phases 11-12)
  private onlineClient: MultiplayerClient | null = null;
  private onlineRoom: RoomSnapshot | null = null;
  private onlineLocalClientId: string | null = null;
  private onlineLocalTeam: TeamSide = 'left';
  private onlineIsSpectator: boolean = false;
  private onlineUnsubEvents: (() => void) | null = null;
  private onlineUnsubEmote: (() => void) | null = null;
  private onlineInputHeartbeat: number = 0;
  private onlineLastInputSig: string = '';
  private onlineContact: { seq: number; age: number; ball: BallEntity; pose: PlayerEntity['lockedPose'] } | null = null;
  private onlineSkillPreview: { seq: number; age: number } | null = null;
  private onlineScoreTick = -1;
  private onlineContactTick = -1;
  private onlineControlEpoch = 0;
  private onlineLastInputSeq: number = 0;
  private onlineLocalPredictor = new LocalPlayerPredictor();
  private onlineServeMeter: number | null = null;
  private onlineLastBallVx: number = 0;
  private onlineBannerTimer: number = 0;
  private onlineEmoteBubbles: Array<{
    seatIndex: number;
    text: string;
    senderName: string;
    accentColor: string;
    timer: number;
    duration: number;
  }> = [];

  // Interactive Training Drill state (Phase 7 expanded)
  private trainingState: TrainingHudState | null = null;
  private trainingRepPhase: 'idle' | 'feed_delay' | 'active' | 'rep_done' = 'idle';
  private trainingTimer: number = 0;
  private trainingHumanTouchedRep: boolean = false;
  private trainingRepScored: boolean = false;
  private trainingBlockFeederJumped: boolean = false;
  private trainingBlockFeederSpiked: boolean = false;
  private trainingElapsedSec: number = 0;
  private trainingRepFeedAgeSec: number = 0;
  private trainingReactionSamplesMs: number[] = [];
  private trainingSpeedSamplesKmh: number[] = [];
  private trainingSkillUsedInRep: boolean = false;
  private trainingTargetZone: {
    kind: 'floor' | 'air' | 'court_band';
    x: number;
    y: number;
    width: number;
    radius: number;
    label: string;
  } | null = null;
  private tutorialSession: TutorialSessionState | null = null;

  private players: PlayerEntity[] = [];
  private ball: BallEntity = createBallEntity(CONFIG.court.serveLeftX + 26, CONFIG.court.floorY - 62);
  private prediction: BallPrediction = predictBallTrajectory(this.ball);

  // Timers, camera tracking, zoom, hit-stop, slow-motion, replay & transition state
  private simulationTick: number = 0;
  private touchSeq: number = 0;
  private reducedMotion: boolean = false;
  private lastTouchFeedback: {
    packet: TouchFeedbackPacket;
    plan: ResolvedTouchFeedbackPlan;
  } | null = null;
  private hitstopTimer: number = 0;
  private wasHitStopActive: boolean = false;
  private lastPassWasEmergencyByTeam: Record<TeamSide, boolean> = { left: false, right: false };
  private pendingSkillAftermathTimer: number = 0;
  private pendingSkillAftermathMeta: {
    characterId: string;
    skillId: string;
    rarity: PlayerEntity['data']['rarity'];
    worldX: number;
  } | null = null;
  private slowMoTimer: number = 0;
  private cinematicSlamSlowMoTimer: number = 0;
  private pendingPreFloorSlowMo: boolean = false;
  private slowMoTotalDuration: number = CONFIG.juice.specialSlowMoDuration;
  private spikeZoomTimer: number = 0;
  private shakeTrauma: number = 0;
  private directionalImpact: DirectionalImpactState = createDirectionalImpactState();
  private teamFever: TeamFeverState = createInitialTeamFeverState();
  private boomAfterimages: Array<{
    data: CharacterData;
    x: number;
    y: number;
    facing: 1 | -1;
    pose: PlayerEntity['rig']['blendPose'];
    alpha: number;
  }> = [];
  private boomAfterimageSampleTimer: number = 0;
  private boomAfterimageRig = createInitialRig(0);
  private camX: number = 0;
  private camY: number = 0;
  private camZoom: number = 1;
  private camRollDeg: number = 0;
  private camRollStartDeg: number = 0;
  private camRollTimer: number = 0;
  private camRollDuration: number = CONFIG.juice.floorSlam.rollRecoverSec;
  private camFocusX: number = CONFIG.canvas.width * 0.5;
  private camFocusY: number = CONFIG.canvas.height * 0.48;
  private cinemaBarAmount: number = 0;
  private skillDimAlpha: number = 0;
  private skillDimTarget: number = 0;
  private skillSpotlightX: number = CONFIG.canvas.width * 0.5;
  private skillSpotlightY: number = CONFIG.canvas.height * 0.5;
  private skillSpotlightRadius: number = 220;
  private skillCinemaColor: string = '#FF5C47';
  private skillCinemaTimer: number = 0;
  private skillImpactSnapTimer: number = 0;
  private skillZoomBoost: number = 0;
  private netFlex: number = 0;
  private netFlexVel: number = 0;
  private phaseTimer: number = 0;
  private aiServeTimer: number = 0;
  private activeServeType: ServeType = 'standing';
  private serveState: ServeState = 'SERVE_POSITIONING';
  private serveRecoveryTimer: number = 0;
  private serveRecoveryPlayerId: string | null = null;
  private serveTossElapsed: number = 0;
  private serveTossIdealTime: number = 1.03;
  private serveTossDuration: number = 2.06;
  private serveTossMaxTimeout: number = 2.8;
  private serveSkillEnhanced: boolean = false;
  private bannerText: string | null = null;
  private bannerSubtext: string | null = null;
  private lastAttackLabel: string | null = null;
  private lastBallSpeedKmh: number | null = null;
  private lastBallSpeedMps: number | null = null;
  private lastTimingGrade: TimingGrade | null = null;
  private lastTimingLabel: string | null = null;
  private lastTimingTimer: number = 0;
  private debugFeatureUnlocked: boolean = false;
  private debugEnabled: boolean = false;
  private debugCollapsed: boolean = false;
  private aiDebugEnabled: boolean = false;
  private hitboxScale: number = HITBOX.DEFAULT_HITBOX_SCALE;
  private hitLeniencyPx: number = HITBOX.HIT_LENIENCY_HUMAN;
  private hitstopScale: number = 1.0;
  private shakeScale: number = 1.0;
  private previewSkillId: SkillId | null = null;
  private previewSkillCharId: string | null = null;
  private previewSkillLoop: boolean = true;
  private previewSpeedScale: number = 1.0;
  private previewTimer: number = 0;
  private previewHitFired: boolean = false;
  private previewChargeTimer: number = 0;
  private previewFlightMoteTimer: number = 0;
  private previewActorRig: CharacterRig = createInitialRig(0);
  private previewActorData: CharacterData = CHARACTERS[0];
  private previewActorX: number = 505;
  private previewActorY: number = CONFIG.court.floorY;
  private previewActorFacing: 1 | -1 = 1;
  private previewBall: BallEntity = createBallEntity(545, 340);
  private readonly previewTrailPool: Array<{ x: number; y: number; speed: number; color: string }> = [];
  private previewTrailHead: number = 0;
  private previewTrailCount: number = 0;
  private skillChargeEmitTimer: number = 0;
  private skillFlightMoteTimer: number = 0;
  private readonly shakeRng = new SeededRng(0x9a4b71e3);
  private exactBallFlash: boolean = false;
  private lastDebugHit: DebugHitEvent | null = null;
  private titleTime: number = 0;
  private ballSpriteCache: HTMLCanvasElement | null = null;
  private ballSpriteCacheSkin: BallSkinId | null = null;
  private ballSkinId: BallSkinId = 'default';
  private shoeCosmeticId: ShoeCosmeticId = 'default';
  private energyDrinkActive: boolean = false;

  // Presentation: zero-GC highlight replay ring buffer, point wipe & special play player callout
  private replayBuffer = new ReplayBuffer(CONFIG.juice.replayBufferFrames, 6);
  private replayRigs = Array.from({ length: 6 }, () => createInitialRig(0));
  private rallyHighlightPending: { label: string; focusX: number; focusY: number } | null = null;
  private replayTriggerDelay: number = 0;
  private pointWipe: PointWipeState = {
    active: false,
    elapsed: 0,
    duration: CONFIG.juice.pointWipeDuration,
    midpointFired: false,
    teamColor: '#FF7A59',
  };
  private specialBanner: SpecialBannerState = {
    active: false,
    characterId: 'hana',
    playerName: 'Hana',
    role: 'WS',
    team: 'left',
    moveLabel: '',
    accentColor: '#FF5C47',
    timer: 0,
    duration: CONFIG.juice.specialBannerDuration,
  };

  // Zero-GC pre-allocated buffers for ball trail, and player draw-order sorting
  private readonly trailPool: Array<{ x: number; y: number; speed: number; color: string }> = [];
  private trailHead: number = 0;
  private trailCount: number = 0;
  private readonly sortedPlayersBuffer: PlayerEntity[] = [];
  // Idempotent loop & listener lifecycle guards
  private eventsBound: boolean = false;
  private isDestroyed: boolean = false;

  // Input tracking (keyboard + mouse + virtual touch merged, edge-queued so fast taps never drop)
  private keysDown = new Set<string>();
  private mouseButtonsDown = new Set<number>();
  private virtualDown = new Set<string>();
  private virtualAxisX = 0;
  private virtualAxisY = 0;
  private prevJumpHeld = false;
  private prevActionHeld = false;
  private prevSkillHeld = false;
  private prevSpikeHeld = false;
  private prevRcvHeld = false;
  private prevSlideHeld = false;
  private prevBlockHeld = false;
  private prevFeintHeld = false;
  private actionHoldDuration = 0;
  private jumpHoldDuration = 0;
  private spikeHoldDuration = 0;
  private rcvHoldDuration = 0;
  private blockHoldDuration = 0;
  private humanDirHoldTimer = 0;
  private humanLastAimX = 0;
  private humanLastAimY = 0;
  private queuedJumpPress = false;
  private queuedActionPress = false;
  private queuedSkillPress = false;
  private queuedSpikePress = false;
  private queuedRcvPress = false;
  private queuedSlidePress = false;
  private queuedBlockPress = false;
  private queuedFeintPress = false;
  private queuedDepthOverride: 'short' | 'deep' | null = null;
  private queuedMobileIntent: 'block' | 'set' | 'receive' | 'serve_float' | 'serve_jump' | null =
    null;
  private serveChargeMeter = 0;
  private serveChargeType: 'standing' | 'jump' | 'power' | 'float' | null = null;
  private approachModeEnabled = false;
  private beginnerModeEnabled = false;
  private backTurnOnRetreatEnabled = false;
  private separateJumpButton = false;
  private switchCharCooldown = 0;
  private pcControlPreset: PcControlPresetId = DEFAULT_PC_CONTROL_PRESET;
  private touchControlMode: TouchControlMode = 'basic';
  private approachRingX: number | null = null;

  // Configurable mobile input assistance (active only when touch controls are enabled)
  private mobileAssist: MobileInputAssistSettings = createDefaultMobileAssist();
  private mobileAssistActive = false;

  private hudListener: HudListener;
  private lastHudSignature: string = '';
  private currentDpr: number = 1;

  constructor(canvas: HTMLCanvasElement, hudListener: HudListener) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = ctx;
    this.hudListener = hudListener;

    this.syncCanvasDpr();

    for (let i = 0; i < CONFIG.juice.trailLength; i++) {
      this.trailPool.push({ x: 0, y: 0, speed: 0, color: '#FFF8E0' });
      this.previewTrailPool.push({ x: 0, y: 0, speed: 0, color: '#FFF8E0' });
    }
    registerPrimarySoundEngine(this.sound);
    this.attachMatchAudioDirector();
    this.initEntities();
    this.setupTitleShowcase();
    this.bindEvents();
    this.syncAudioAtmosphere();
    this.emitHud(true);
  }

  private lastVenuePoint='';
  private lastReplayCue=-1;
  private reactVenue(cue:Cue,team:TeamSide,reason?:FaultReason|null,left=this.rules.leftScore,right=this.rules.rightScore){
    if(cue==='point'||cue==='win'){
      const key=left+'-'+right;
      if(this.lastVenuePoint===key)return;
      this.lastVenuePoint=key
    }
    const critical=Math.max(left,right)>=this.rules.targetScore-1;
    venueEvent(this.courtRenderer.atmosphere,cue,team,critical,reason);
    this.sound.venueSignal(cue,team,critical,left,right);
  }

  private attachMatchAudioDirector(): void {
    this.events.on('onRallyStart',ev=>this.reactVenue('ready',ev.servingTeam));
    this.events.on('onServeToss',ev=>this.reactVenue('serve',ev.team));
    this.events.on('onSpikeContact',ev=>this.reactVenue('hit',ev.team));
    this.events.on('onBlockContact',ev=>this.reactVenue('block',ev.team));
    this.events.on('onReceiveContact',ev=>this.reactVenue('save',ev.team));
    this.events.on('onDiveSave',ev=>this.reactVenue('save',ev.team));
    this.events.on('onPointScored',ev=>this.reactVenue(ev.winner?'win':'point',ev.pointWinner,ev.reason,ev.leftScore,ev.rightScore));
    const findPlayer = (playerId: string) =>
      this.players.find((p) => p.data.id === playerId) ?? null;

    this.events.on('onJumpTakeoff', (ev) => {
      const p = findPlayer(ev.playerId);
      const isDoubleOrEnergize = ev.approachMomentum >= 0.85 || ev.jumpHeightMult >= 1.12;
      if (isDoubleOrEnergize) {
        this.sound.playAirStep(ev.x);
      }
      this.sound.playKiai(ev.playerId, isDoubleOrEnergize ? 'air_step' : 'jump', {
        worldX: ev.x,
        isHuman: p?.data.isHuman,
        role: p?.data.role,
        rarity: p?.data.rarity,
        intensity: isDoubleOrEnergize ? 0.96 : 0.72,
      });
    });

    this.events.on('onSpikeContact', (ev) => {
      const p = findPlayer(ev.playerId);
      if (ev.isThunderSpike) {
        this.sound.playThunderSpike(ev.ballX, 1.12);
      }
      if (p?.data.isHuman) {
        this.sound.playTimingGrade(ev.grade, ev.ballX);
      }
      const isExtreme = ev.isThunderSpike || ev.speedPx >= 1060 || ev.grade === 'PERFECT';
      this.sound.playKiai(ev.playerId, isExtreme ? 'spike_extreme' : 'spike', {
        worldX: ev.ballX,
        isHuman: p?.data.isHuman,
        role: p?.data.role,
        rarity: p?.data.rarity,
        intensity: isExtreme ? 1.12 : 0.88,
      });
    });

    this.events.on('onBlockContact', (ev) => {
      const p = findPlayer(ev.playerId);
      if (ev.isBlockBreak) {
        this.sound.playShieldBreak(3, ev.ballX);
      } else if (ev.shieldDamage >= 25) {
        this.sound.playShieldBreak(1, ev.ballX);
      }
      this.sound.playKiai(ev.playerId, 'block', {
        worldX: ev.ballX,
        isHuman: p?.data.isHuman,
        role: p?.data.role,
        rarity: p?.data.rarity,
        intensity: ev.quality === 'PERFECT' ? 1.08 : 0.84,
      });
    });

    this.events.on('onReceiveContact', (ev) => {
      const p = findPlayer(ev.playerId);
      if (ev.shieldBreakLevel && ev.shieldBreakLevel >= 1) {
        this.sound.playShieldBreak(ev.shieldBreakLevel as 1 | 2 | 3, ev.ballX);
      }
      if (p?.data.isHuman) {
        this.sound.playTimingGrade(ev.grade, ev.ballX);
      }
      if (ev.isHeavyDig || ev.shieldBroken || p?.data.isHuman) {
        this.sound.playKiai(ev.playerId, 'receive', {
          worldX: ev.ballX,
          isHuman: p?.data.isHuman,
          role: p?.data.role,
          rarity: p?.data.rarity,
          intensity: ev.isHeavyDig ? 1.0 : 0.78,
        });
      }
    });

    this.events.on('onDiveSave', (ev) => {
      const p = findPlayer(ev.playerId);
      this.sound.playDiveSave(ev.ballX, ev.incomingSpeedPx >= 900);
      this.sound.playKiai(ev.playerId, 'dive', {
        worldX: ev.ballX,
        isHuman: p?.data.isHuman,
        role: p?.data.role,
        rarity: p?.data.rarity,
        intensity: 0.98,
      });
    });

    this.events.on('onPointScored', (ev) => {
      if (ev.pointWinner === 'left') {
        const human = this.players.find((p) => p.data.isHuman);
        if (human) {
          this.sound.playKiai(human.data.id, 'cheer', {
            worldX: human.x,
            isHuman: true,
            role: human.data.role,
            rarity: human.data.rarity,
            intensity: ev.isAce ? 1.15 : 0.92,
          });
        }
      }
    });
  }

  private syncCourtMatchBoard(): void {
    this.matchBoardPatch.leftScore = this.rules.leftScore;
    this.matchBoardPatch.rightScore = this.rules.rightScore;
    this.matchBoardPatch.targetScore = this.rules.targetScore;
    this.matchBoardPatch.leftSets = this.rules.winner === 'left' ? 1 : 0;
    this.matchBoardPatch.rightSets = this.rules.winner === 'right' ? 1 : 0;
    this.matchBoardPatch.elapsedSec = this.matchElapsedSec;
    this.matchBoardPatch.servingTeam = this.rules.servingTeam;
    this.courtRenderer.setMatchBoardState(this.matchBoardPatch);
  }

  private createEmptyStats(): MatchStats {
    return {
      perfectHits: 0,
      goodHits: 0,
      spikesLanded: 0,
      blocksMade: 0,
      aces: 0,
      receivesSucceeded: 0,
      divesMade: 0,
      skillsUsed: 0,
      ralliesPlayed: 0,
      longestRally: 0,
      currentRallyTouches: 0,
      mvpId: this.selectedCharacterId,
      mvpName: 'Hana',
      mvpRole: 'WS',
      mvpScore: 0,
    };
  }

  private resetContributions(): void {
    this.contributions.clear();
    for (const p of this.players) {
      this.contributions.set(p.data.id, {
        playerId: p.data.id,
        name: p.data.name,
        role: p.data.role,
        team: p.data.team,
        points: 0,
        spikes: 0,
        blocks: 0,
        aces: 0,
        receives: 0,
        perfects: 0,
      });
    }
  }

  private recordContribution(
    player: PlayerEntity,
    kind: 'spike' | 'block' | 'ace' | 'receive' | 'perfect' | 'point',
    delta: number = 1
  ): void {
    const rec = this.contributions.get(player.data.id);
    if (!rec) return;
    if (kind === 'spike') rec.spikes += delta;
    else if (kind === 'block') rec.blocks += delta;
    else if (kind === 'ace') rec.aces += delta;
    else if (kind === 'receive') rec.receives += delta;
    else if (kind === 'perfect') rec.perfects += delta;
    else if (kind === 'point') rec.points += delta;
  }

  private finalizeMvp(): void {
    const winnerTeam = this.rules.winner ?? 'left';
    let best: PlayerContribution | null = null;
    let bestScore = -1;

    for (const rec of this.contributions.values()) {
      // Favor winning team while still crediting standout individual stats
      const winBonus = rec.team === winnerTeam ? 15 : 0;
      const score =
        winBonus +
        rec.points * 12 +
        rec.spikes * 7 +
        rec.blocks * 9 +
        rec.aces * 10 +
        rec.receives * 4 +
        rec.perfects * 5;
      if (score > bestScore) {
        bestScore = score;
        best = rec;
      }
    }

    if (best) {
      this.stats.mvpId = best.playerId;
      this.stats.mvpName = best.name;
      this.stats.mvpRole = best.role;
      this.stats.mvpScore = Math.max(10, bestScore);
    }
  }

  private initEntities(): void {
    // Ensure selectedCharacterId always resolves to a valid left-team character
    const validSelected = this.leftTeamRoster.some((c) => c.id === this.selectedCharacterId)
      ? this.selectedCharacterId
      : this.leftTeamRoster[0].id;
    this.selectedCharacterId = validSelected;

    const combinedRoster: CharacterData[] = [
      ...this.leftTeamRoster.map((c) => ({ ...c, team: 'left' as const })),
      ...this.rightTeamRoster.map((c) => ({ ...c, team: 'right' as const, isHuman: false })),
    ];

    this.players = combinedRoster.map((raw, idx) => {
      const data: CharacterData = {
        ...raw,
        isHuman: raw.team === 'left' && raw.id === validSelected,
      };
      const homeX = CONFIG.formation[data.team][data.role];
      const baseMaxStamina = computeMaxStamina(data);
      const maxStamina =
        data.isHuman && this.energyDrinkActive
          ? Math.round(baseMaxStamina * (1 + TRAINING_SHOP_REWARDS.energyDrinkStaminaBonusRatio))
          : baseMaxStamina;
      return {
        data,
        x: homeX,
        y: CONFIG.court.floorY,
        vx: 0,
        vy: 0,
        facing: data.team === 'left' ? 1 : -1,
        grounded: true,
        jumpPeakY: CONFIG.court.floorY,
        jumpTime: 0,
        coyoteTimer: 0,
        jumpBufferTimer: 0,
        actionBufferTimer: 0,
        actionCooldown: 0,
        animLockTimer: 0,
        lockedPose: null,
        spikePhase: 'none',
        spikePhaseTimer: 0,
        actionAnimKind: 'none',
        actionAnimPhase: 'none',
        actionAnimTimer: 0,
        activeAttackType: null,
        blockingActiveTimer: 0,
        stamina: maxStamina,
        maxStamina,
        skillCooldown: 0,
        skillActiveTimer: 0,
        skillArmed: false,
        teamTempoBuffTimer: 0,
        aiState: 'Idle',
        aiTargetX: homeX,
        aiReactionTimer: 0,
        aiShouldJump: false,
        aiJumpDelay: 0,
        aiAssigned: false,
        aiPlannedAttack: 'open',
        aiPlannedSet: 'open',
        netFaultCooldown: 0,
        walkCycle: idx * 1.1,
        rig: createInitialRig(idx * 0.7),
        prevX: homeX,
        prevY: CONFIG.court.floorY,
        aiDuty: 'SUPPORT',
        aiSepBias: 0,
        spikeWindowPhase: 'none',
        spikeWindowTimer: 0,
        spikeContactApplied: false,
        spikeAimX: 0,
        spikeAimY: 0,
        spikePowerScale: 1,
        spikeDesiredAttackType: null,
        spikeForcedGrade: null,
        spikeBufferTimer: 0,
        spikeDepthOverride: null,
        pendingIsFeint: false,
        lastSpikePower: 0,
        lastSpikeAngleDeg: 0,
        pendingActionIntent: null,
        pendingActionTimer: 0,
        pendingActionAimX: 0,
        pendingActionAimY: 0,
        pendingActionSetStyle: 'open',
        pendingActionGrade: 'GOOD',
        pendingServeType: null,
        approachStage: 'IDLE',
        charState: createInitialCharacterRuntimeState(data.breakthroughLevel ?? 0),
        condition: createInitialConditionState(data.id, true),
        approachStageTimer: 0,
        approachMomentum: 0,
        jumpTakeoffBoost: 0,
        landingRecoveryTimer: 0,
        jumpHeldThisJump: false,
      };
    });

    this.teamShield = createInitialTeamShieldState(
      this.players.filter((p) => p.data.team === 'left').map((p) => p.data),
      this.players.filter((p) => p.data.team === 'right').map((p) => p.data)
    );
    this.teamFever = createInitialTeamFeverState();
    this.directionalImpact = createDirectionalImpactState();
    this.cinematicSlamSlowMoTimer = 0;
    this.pendingPreFloorSlowMo = false;
    this.boomAfterimages.length = 0;
    this.onlineTeamShieldHud = null;
  }

  private setupTitleShowcase(): void {
    this.initEntities();
    this.ball = createBallEntity(345, 406);
    this.ball.active = false;
    this.ball.inPlay = false;
    this.titleTime = 0;
    this.camX = 0;
    this.camY = 0;
    this.camZoom = 1;
    this.effects.clear();
  }

  public start(): void {
    if (this.isDestroyed || this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      if (this.isDestroyed) {
        this.rafId = null;
        return;
      }
      const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      const clampedDt = Math.min(rawDt, CONFIG.canvas.maxFrameDt);

      if (rawDt > 0.001) {
        const instFps = 1 / rawDt;
        this.fpsSmoothed = this.fpsSmoothed * 0.9 + Math.min(120, instFps) * 0.1;
      }

      if (
        this.screen === 'playing' ||
        this.screen === 'gameover' ||
        this.screen === 'title' ||
        this.screen === 'select' ||
        this.screen === 'recruit' ||
        this.screen === 'collection' ||
        this.screen === 'story' ||
        this.screen === 'story_dialogue' ||
        this.screen === 'tournament' ||
        this.screen === 'training' ||
        this.screen === 'team' ||
        this.screen === 'settings'
      ) {
        this.accumulator += clampedDt;
        const fixedDt = CONFIG.canvas.fixedDt;
        let steps = 0;
        while (this.accumulator >= fixedDt && steps < 5) {
          this.updateFixed(fixedDt);
          this.accumulator -= fixedDt;
          steps++;
        }
      }

      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindEvents();
    this.characteristics.dispose();
    this.conditionSystem.dispose();
    clearVfxAtlasCache();
    this.courtRenderer.releaseCaches();
    this.sound.dispose();
  }

  private syncAudioAtmosphere(opening=false): void {
    this.courtRenderer.training=this.mode==='training';
    if(opening){
      this.lastVenuePoint='';this.courtRenderer.atmosphere=neutral();
      this.courtRenderer.replayAtmosphere=null;
    }
    if (this.screen === 'playing') {
      this.sound.setMusicMode('match');
      this.sound.setVenue(this.courtRenderer.getTheme(),this.mode==='training',opening);
      this.sound.setCrowdAmbience(this.mode !== 'training');
    } else if (this.screen === 'paused' || this.screen === 'gameover') {
      this.sound.setMusicMode('none');
      this.sound.setCrowdAmbience(false);
    } else {
      this.sound.setMusicMode('menu');
      this.sound.setCrowdAmbience(false);
    }
  }

  private triggerSpecialBanner(player: PlayerEntity, moveLabel: string, accentColor?: string): void {
    this.specialBanner.active = true;
    this.specialBanner.characterId = player.data.id;
    this.specialBanner.playerName = player.data.name;
    this.specialBanner.role = player.data.role;
    this.specialBanner.team = player.data.team;
    this.specialBanner.moveLabel = moveLabel;
    this.specialBanner.accentColor = accentColor ?? player.data.skill.auraColor;
    this.specialBanner.timer = CONFIG.juice.specialBannerDuration;
    this.specialBanner.duration = CONFIG.juice.specialBannerDuration;
  }

  private recordTimingFeedback(grade: TimingGrade, label: string): void {
    this.lastTimingGrade = grade;
    this.lastTimingLabel = label;
    this.lastTimingTimer = 1.65;
  }

  private resetBallTrail(): void {
    this.incomingTrail.clear();
    this.trailHead = 0;
    this.trailCount = 0;
    this.trailOwner = null;
    this.skillSpikeFx = null;
    this.ball.trail.length = 0;
  }

  // === PUBLIC CONTROLS FOR REACT SHELL ===

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    this.emitHud(true);
  }

  public setScreen(screen: GameScreenState): void {
    this.clearInputs();
    if (screen !== 'playing' && screen !== 'paused' && screen !== 'gameover' && this.mode === 'online') {
      this.detachOnlineClient();
      this.mode = 'quick';
    }
    this.screen = screen;
    this.replayBuffer.stopPlayback();
    this.pointWipe.active = false;
    this.specialBanner.active = false;
    if (screen === 'title' || screen === 'online_lobby') {
      this.bannerText = null;
      this.bannerSubtext = null;
      this.lastAttackLabel = null;
      this.lastTimingGrade = null;
      this.lastTimingLabel = null;
      this.trainingState = null;
      this.tutorialSession = null;
      this.trainingTargetZone = null;
      this.matchElapsedSec = 0;
      this.syncCourtMatchBoard();
      this.setupTitleShowcase();
    }
    this.syncAudioAtmosphere();
    this.emitHud(true);
  }

  public startOnlineMatch(
    client: MultiplayerClient,
    room: RoomSnapshot,
    localClientId: string,
    localCourtTheme?: CourtThemeId
  ): void {
    this.detachOnlineClient();
    this.sound.unlock();
    this.clearInputs();

    this.onlineClient = client;
    this.onlineRoom = room;
    this.onlineLocalClientId = localClientId;
    this.onlineInputHeartbeat = 0;
    this.onlineLastInputSig = '';
    this.onlineLastInputSeq = 0;
    this.onlineControlEpoch = 0;
    this.onlineContact = this.onlineSkillPreview = null;
    this.onlineScoreTick = -1;
    this.onlineContactTick = -1;
    this.onlineLocalPredictor.reset();
    this.onlineBannerTimer = 0;
    this.onlineEmoteBubbles = [];

    const matchedSeat = room.seats.find((s) => s.clientId === localClientId) ?? null;
    this.onlineIsSpectator = matchedSeat === null;
    const localSeat = matchedSeat ?? room.seats[0];
    this.onlineLocalTeam = matchedSeat?.team ?? 'left';

    const buildSeatRoster = (team: TeamSide): CharacterData[] =>
      room.seats
        .filter((s) => s.team === team)
        .map((s) => {
          const base = getCharacterById(s.characterId);
          return {
            ...base,
            id: `seat_${s.seatIndex}_${base.id}`,
            name: s.isAi ? `${base.name} (AI)` : s.playerName || base.name,
            team: s.team,
            role: s.role,
            isHuman: !this.onlineIsSpectator && s.clientId === localClientId,
          };
        });

    this.mode = 'online';
    this.difficulty = 'normal';
    this.leftTeamRoster = buildSeatRoster('left');
    this.rightTeamRoster = buildSeatRoster('right');
    this.leftTeamSynergy = evaluateTeamSynergies(
      room.seats.filter((s) => s.team === 'left').map((s) => s.characterId)
    );
    this.selectedCharacterId = localSeat?.characterId ?? 'hana';
    this.leftTeamName = 'Left Team';
    this.rightTeamName = 'Right Team';
    this.rightPlayStyle = 'balanced';
    this.energyDrinkActive = false;
    this.courtRenderer.setTheme(localCourtTheme ?? 'regional_arena');
    this.courtRenderer.setVisualStyle(getActiveCharacterVisualStyle());

    this.initEntities();
    // Preload Lineless SVG hairs for all seats so online matches render full hair on frame 1
    preloadLinelessSvgHair(room.seats.map((s) => s.characterId));
    // Ensure exact local seat ownership regardless of left/right side (or none if spectator)
    for (let i = 0; i < this.players.length; i++) {
      const seat = room.seats[i];
      if (!seat) continue;
      this.players[i].data.isHuman = !this.onlineIsSpectator && seat.clientId === localClientId;
      this.players[i].data.role = seat.role;
      this.players[i].data.team = seat.team;
    }

    this.resetContributions();
    this.screen = 'playing';
    this.rules = {
      ...createInitialRulesState('left'),
      targetScore: room.targetScore,
    };
    this.matchElapsedSec = 0;
    this.syncCourtMatchBoard();
    this.stats = this.createEmptyStats();
    this.beginEffects();
    this.effects.clear();
    this.resetCinematicState();
    this.shakeTrauma = 0;
    this.camX = 0;
    this.camY = 0;
    this.camZoom = CONFIG.camera.normalZoom;
    this.netFlex = 0;
    this.netFlexVel = 0;
    this.pointWipe.active = false;
    this.specialBanner.active = false;
    this.bannerText = null;
    this.bannerSubtext = null;
    this.lastAttackLabel = null;
    this.lastTimingGrade = null;
    this.lastTimingLabel = null;
    this.trainingState = null;

    this.resetBallTrail();
    clearVfxAtlasCache();
    this.ball = createBallEntity(CONFIG.court.leftBoundX + 26, CONFIG.court.floorY - 94);
    this.ball.active = true;
    this.ball.inPlay = false;

    this.onlineUnsubEvents = client.onEvents((events) => {
      this.handleOnlineEvents(events);
    });
    this.onlineUnsubEmote = client.onEmote((emote) => {
      this.handleOnlineEmote(emote);
    });

    this.syncAudioAtmosphere(true);
    this.sound.playWhistle();
    this.emitHud(true);
  }

  public syncOnlineRoom(room: RoomSnapshot | null): void {
    this.onlineRoom = room;
    if (this.mode !== 'online') return;
    if (!room) {
      this.stopOnlineMatch('online_lobby');
      return;
    }
    if (room.status === 'gameover' && this.screen !== 'gameover') {
      const final = this.onlineClient?.getState().latestSnapshot;
      if (final?.winner) {
        this.rules = { ...this.rules, leftScore: final.leftScore, rightScore: final.rightScore,
          servingTeam: final.servingTeam, winner: final.winner };
        this.syncCourtMatchBoard();
      }
      this.screen = 'gameover';
      this.emitHud(true);
    } else if (room.status === 'lobby' && (this.screen === 'playing' || this.screen === 'gameover' || this.screen === 'paused')) {
      this.stopOnlineMatch('online_lobby');
    } else {
      this.emitHud(false);
    }
  }

  public stopOnlineMatch(nextScreen: GameScreenState = 'online_lobby'): void {
    this.detachOnlineClient();
    this.mode = 'quick';
    this.setScreen(nextScreen);
  }

  private detachOnlineClient(): void {
    if (this.onlineUnsubEvents) {
      this.onlineUnsubEvents();
      this.onlineUnsubEvents = null;
    }
    if (this.onlineUnsubEmote) {
      this.onlineUnsubEmote();
      this.onlineUnsubEmote = null;
    }
    this.onlineClient = null;
    this.onlineRoom = null;
    this.onlineLocalClientId = null;
    this.onlineIsSpectator = false;
    this.onlineLocalPredictor.reset();
    this.onlineEmoteBubbles = [];
  }

  private handleOnlineEmote(emote: RoomEmoteBroadcast): void {
    if (this.mode !== 'online') return;
    const def = getQuickEmoteDef(emote.emoteId);
    const seatIdx = emote.seatIndex ?? -1;
    // Replace any existing bubble on the same seat so rapid emotes stay crisp
    this.onlineEmoteBubbles = this.onlineEmoteBubbles.filter((b) => b.seatIndex !== seatIdx);
    this.onlineEmoteBubbles.push({
      seatIndex: seatIdx,
      text: def.label,
      senderName: emote.playerName,
      accentColor: def.accentColor,
      timer: 2.5,
      duration: 2.5,
    });
    this.sound.playUiClick();
  }

  private handleOnlineEvents(events: NetMatchEvent[]): void {
    if (this.mode !== 'online') return;
    for (const ev of events) {
      {
        if (ev.kind === 'skill') this.onlineSkillTicks.set(ev.seatIndex, ev.tick);
        if (ev.kind === 'hit' || ev.kind === 'serve' || ev.kind === 'block') {
          this.onlineContactTick = ev.tick;
          const action = ev.kind === 'hit' ? ev.action : ev.kind;
          const actor = this.players[ev.seatIndex];
          const baseCharId = resolveOnlineBaseCharacterId(
            actor?.data.id,
            ev.characterId ?? this.onlineRoom?.seats[ev.seatIndex]?.characterId
          );
          if (actor) {
            this.reactVenue(
              action === 'serve'
                ? 'serve'
                : action === 'block'
                  ? 'block'
                  : action === 'spike'
                    ? 'hit'
                    : 'save',
              actor.data.team
            );
          }
          const active =
            ev.skillEnhanced ?? (Boolean(actor) &&
            (actor.skillActiveTimer > 0 || this.onlineSkillTicks.get(ev.seatIndex) === ev.tick));
          const owner =
            active && (actor.data.skill.trigger === action || action === 'serve')
              ? baseCharId
              : null;
          const outVx = ('outVx' in ev && typeof ev.outVx === 'number') ? ev.outVx : this.ball.vx;
          const outVy = ('outVy' in ev && typeof ev.outVy === 'number') ? ev.outVy : this.ball.vy;
          this.nextFx.emit(
            action === 'dive' ? 'receive' : action,
            { x: ev.x, y: ev.y, vx: outVx, vy: outVy },
            owner,
            action === 'block' ? this.skillSpikeFx : null
          );
          this.splitTrail();
          this.trailOwner = owner;
          this.skillSpikeFx = action === 'spike' ? owner : null;
        }
      }
      switch (ev.kind) {
        case 'serve': {
          this.sound.playContact(ev.isJumpServe ? 'serve_jump' : 'serve_standing', 0.86, ev.x);
          this.effects.spawnPowerServeVfx(ev.x, ev.y, ev.outVx ?? this.ball.vx, ev.outVy ?? this.ball.vy);
          if (ev.serveType) this.activeServeType = ev.serveType;
          if (ev.timingGrade) {
            this.lastTimingGrade = ev.timingGrade;
            this.lastTimingLabel = `${ev.timingGrade} SERVE`;
          }
          break;
        }
        case 'net': {
          this.netFlexVel += (ev.intensity || 0.6) * 28;
          this.sound.playNetHit(ev.intensity || 0.6);
          break;
        }
        case 'hit': {
          const actor = this.players[ev.seatIndex] ?? this.players[0];
          const baseCharId = resolveOnlineBaseCharacterId(
            actor?.data.id,
            ev.characterId ?? this.onlineRoom?.seats[ev.seatIndex]?.characterId
          );
          const baseChar = getCharacterById(baseCharId);
          const sig = resolveSkillVfxSignature(baseCharId, baseChar.skill.id);
          const outVx = typeof ev.outVx === 'number' ? ev.outVx : this.ball.vx;
          const outVy = typeof ev.outVy === 'number' ? ev.outVy : this.ball.vy;
          const speedKmh = Math.round(pxSpeedToKmh(ev.speedPx));
          const isSkillActive =
            ev.skillEnhanced ?? (Boolean(actor) &&
            (actor.skillActiveTimer > 0 || this.onlineSkillTicks.get(ev.seatIndex) === ev.tick));

          const candidates: TouchFeedbackKind[] = [];
          if (ev.action === 'spike') {
            if (isSkillActive) candidates.push('special_skill');
            candidates.push(ev.perfect ? 'perfect_spike' : 'normal_spike');
          } else if (ev.action === 'dive') {
            candidates.push('dive');
          } else if (ev.action === 'set') {
            candidates.push('set');
          } else {
            candidates.push('receive');
          }

          let label: string | undefined;
          if (ev.shieldBroken) {
            label = 'GUARD BREAK!';
          } else if (ev.chanceBall) {
            label = 'CHANCE BALL!';
          } else if (ev.action === 'spike' && ev.perfect) {
            label = `PERFECT · ${speedKmh} KM/H`;
          } else if (ev.perfect) {
            label = 'PERFECT!';
          }

          if (actor) {
            this.dispatchTouchFeedback({
              contact: ev,
              candidates,
              player: actor,
              prevVx: this.onlineLastBallVx,
              outVx,
              outVy,
              incomingSpeedKmh:
                typeof ev.incomingSpeedPx === 'number'
                  ? Math.round(pxSpeedToKmh(ev.incomingSpeedPx))
                  : undefined,
              grade: ev.perfect ? 'PERFECT' : 'GOOD',
              skillId: isSkillActive ? baseChar.skill.id : null,
              color: ev.shieldBroken ? '#FF4F7B' : ev.perfect ? '#FFD447' : sig.primaryColor,
              label,
            });
          }
          this.onlineLastBallVx = outVx;
          if (ev.action === 'spike') {
            this.lastTimingGrade = ev.perfect ? 'PERFECT' : 'GOOD';
            this.lastTimingLabel = ev.perfect ? `PERFECT · ${speedKmh} KM/H` : 'GOOD';
          }
          if (ev.shieldBroken) {
            if (actor) {
              actor.rig.knockbackAnimTimer = 0.32;
            }
            this.sound.playShieldBreak(3, ev.x);
            this.effects.triggerSpeedLines(ev.x, ev.y, 0.8, outVx, outVy, '#FF4F7B');
          }
          if (ev.action === 'spike') {
            this.lastBallSpeedKmh = speedKmh;
            this.lastBallSpeedMps = Math.round(pxSpeedToMps(ev.speedPx) * 10) / 10;
            this.stats.spikesLanded += 1;
          } else if (ev.action === 'receive') {
            this.stats.receivesSucceeded += 1;
          } else if (ev.action === 'dive') {
            this.stats.divesMade += 1;
          }
          if (ev.perfect) {
            this.stats.perfectHits += 1;
          } else {
            this.stats.goodHits += 1;
          }
          break;
        }
        case 'block': {
          const blocker = this.players[ev.seatIndex] ?? this.players[0];
          const outVx = typeof ev.outVx === 'number' ? ev.outVx : this.ball.vx;
          const outVy = typeof ev.outVy === 'number' ? ev.outVy : this.ball.vy;
          if (blocker) {
            this.dispatchTouchFeedback({
              contact: ev,
              candidates: ev.blockBreak ? ['block_break'] : ['block_success'],
              player: blocker,
              prevVx: this.onlineLastBallVx,
              outVx,
              outVy,
              grade: ev.blockBreak ? 'NORMAL' : 'PERFECT',
              skillId: null,
              color: ev.blockBreak ? '#FF7058' : '#6EC8FF',
              label: ev.blockBreak ? 'BLOCK BREAK!' : 'SHUT DOWN!',
            });
          }
          this.onlineLastBallVx = outVx;
          this.effects.spawnBlockEventVfx(ev.x, ev.y, outVx < 0 ? -1 : 1);
          if (ev.blockBreak) {
            if (blocker) {
              blocker.rig.blockImpactTimer = 0.26;
            }
            this.effects.triggerSpeedLines(ev.x, ev.y, 0.85, outVx, outVy, '#FF7058');
          }
          this.courtRenderer.triggerCrowdCheer(ev.blockBreak ? 1.3 : 1.1);
          this.stats.blocksMade += 1;
          break;
        }
        case 'skill': {
          const baseCharId = resolveOnlineBaseCharacterId(
            this.players[ev.seatIndex]?.data.id,
            ev.characterId ?? this.onlineRoom?.seats[ev.seatIndex]?.characterId
          );
          const char = getCharacterById(baseCharId);
          this.sound.playSkillActivate(char.skill.trigger);
          const actor = this.players[ev.seatIndex];
          if (actor) {
            this.nextFx.emit('charge', { x: ev.x ?? actor.x, y: ev.y ?? actor.y - 65, vx: 0, vy: -1 }, baseCharId);
          }
          this.specialBanner = {
            active: true,
            timer: 1.3,
            duration: 1.3,
            characterId: baseCharId,
            playerName: actor?.data.name ?? char.name,
            role: actor?.data.role ?? char.role,
            team: ev.team,
            moveLabel: ev.skillName,
            accentColor: char.skill.auraColor,
          };
          this.courtRenderer.triggerCrowdCheer(1.25);
          this.stats.skillsUsed += 1;
          break;
        }
        case 'score': {
          this.onlineScoreTick = ev.tick;
          this.onlineContact = this.onlineSkillPreview = null;
          this.rules = { ...this.rules, leftScore: ev.leftScore, rightScore: ev.rightScore,
            servingTeam: ev.servingTeam ?? ev.pointWinner, targetScore: ev.targetScore ?? this.rules.targetScore };
          this.syncCourtMatchBoard();
          this.reactVenue('point',ev.pointWinner,ev.faultReason,ev.leftScore,ev.rightScore);
          this.sound.playPointChime(ev.pointWinner === this.onlineLocalTeam);
          this.sound.playWhistle();
          this.bannerText =
            ev.pointWinner === 'left' ? 'LEFT TEAM SCORES!' : 'RIGHT TEAM SCORES!';
          this.bannerSubtext = ev.faultReason ? FAULT_LABELS[ev.faultReason] : null;
          this.onlineBannerTimer = 1.15;
          this.courtRenderer.triggerCrowdCheer(1.5);
          this.stats.ralliesPlayed += 1;
          break;
        }
        case 'match_end': {
          this.rules = {
            ...this.rules,
            leftScore: ev.leftScore,
            rightScore: ev.rightScore,
            winner: ev.winner,
          };
          this.syncCourtMatchBoard();
          this.sound.playMatchEnd(ev.winner === this.onlineLocalTeam);
          this.screen = 'gameover';
          this.syncAudioAtmosphere();
          this.sound.resultVoice(ev.winner);
          this.emitHud(true);
          break;
        }
      }
    }
  }

  private updateOnlineFixed(dt: number): void {
    const client = this.onlineClient;
    if (!client) return;

    // Tick online hitstop cleanly so it never stays stuck after a big hit/block
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      if (this.hitstopTimer <= 0 && this.wasHitStopActive) {
        this.wasHitStopActive = false;
        this.sound.onHitStopEnd();
      }
    }

    if (this.onlineBannerTimer > 0) {
      this.onlineBannerTimer = Math.max(0, this.onlineBannerTimer - dt);
      if (this.onlineBannerTimer === 0) {
        this.bannerText = null;
        this.bannerSubtext = null;
      }
    }

    if (this.onlineEmoteBubbles.length > 0) {
      for (let i = this.onlineEmoteBubbles.length - 1; i >= 0; i--) {
        this.onlineEmoteBubbles[i].timer -= dt;
        if (this.onlineEmoteBubbles[i].timer <= 0) {
          this.onlineEmoteBubbles.splice(i, 1);
        }
      }
    }

    const latest = client.getState().latestSnapshot;
    const owner = !this.onlineIsSpectator && this.onlineLocalClientId
      ? latest?.players.find(p => p.clientId === this.onlineLocalClientId) : null;
    if (owner && (this.onlineControlEpoch !== (owner.controlEpoch ?? 0) ||
        !this.players[owner.seatIndex]?.data.isHuman)) {
      this.onlineContact = this.onlineSkillPreview = null;
      this.onlineControlEpoch = owner.controlEpoch ?? 0;
      this.players.forEach((p, i) => { p.data.isHuman = i === owner.seatIndex; });
      this.selectedCharacterId = owner.characterId;
      this.onlineLocalPredictor.reset();
      this.onlineLastInputSig = '';
    }
    // 1. Capture local keyboard + virtual touch controls, transmit PlayerInputFrame,
    //    and apply 0 ms Client-Side Prediction for the local controlled player!
    const localPlayer = !this.onlineIsSpectator
      ? (this.players.find((p) => p.data.isHuman) ?? null)
      : null;

    if (!this.onlineIsSpectator) {
      const input = this.readInput(dt);
      const axisX =
        Math.abs(this.virtualAxisX) > 0.08
          ? Math.max(-1, Math.min(1, this.virtualAxisX))
          : (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const axisY =
        Math.abs(this.virtualAxisY) > 0.08
          ? Math.max(-1, Math.min(1, this.virtualAxisY))
          : (input.down ? 1 : 0) - (input.up ? 1 : 0);

      const hasEdgePress =
        input.jumpJustPressed ||
        input.actionJustPressed ||
        input.spikeJustPressed ||
        input.rcvJustPressed ||
        input.blockJustPressed ||
        input.slideJustPressed ||
        input.feintJustPressed ||
        input.skillJustPressed;
      const sig = `${input.left ? 1 : 0}${input.right ? 1 : 0}${input.jumpHeld || input.jumpJustPressed ? 1 : 0}${input.actionHeld || input.actionJustPressed ? 1 : 0}${this.separateJumpButton ? 1 : 0}${input.spikeHeld || input.spikeJustPressed ? 1 : 0}${input.rcvHeld || input.rcvJustPressed ? 1 : 0}${input.slideJustPressed ? 1 : 0}${input.blockHeld || input.blockJustPressed ? 1 : 0}${input.feintJustPressed ? 1 : 0}${input.skillJustPressed ? 1 : 0}${input.spikeDepthOverride ?? ''}${Math.round(axisX * 10)}${Math.round(axisY * 10)}`;
      this.onlineInputHeartbeat += dt;
      if (hasEdgePress || sig !== this.onlineLastInputSig || this.onlineInputHeartbeat >= 0.033) {
        this.onlineLastInputSig = sig;
        this.onlineInputHeartbeat = 0;
        this.onlineLastInputSeq = client.sendInput({
          controlEpoch: this.onlineControlEpoch,
          left: input.left,
          right: input.right,
          jump: input.jumpHeld || input.jumpJustPressed,
          action: input.actionHeld || input.actionJustPressed,
          skill: input.skillJustPressed,
          spike: Boolean(input.spikeHeld || input.spikeJustPressed),
          rcv: Boolean(input.rcvHeld || input.rcvJustPressed),
          slide: Boolean(input.slideJustPressed),
          block: Boolean(input.blockHeld || input.blockJustPressed),
          feint: Boolean(input.feintJustPressed),
          depthOverride: input.spikeDepthOverride ?? null,
          separateJump: this.separateJumpButton,
          axisX,
          axisY,
        });
      }

      if (localPlayer && owner && latest && this.onlineRoom) {
        if (input.skillJustPressed && canActivateSkill(localPlayer) &&
            (latest.rallyPhase === 'rally' ||
              (latest.rallyPhase === 'serve_ready' && latest.serverSeat === owner.seatIndex))) {
          this.onlineSkillPreview = { seq: this.onlineLastInputSeq, age: 0 };
        }
        const strike = !localPlayer.grounded && hasCharacteristic(localPlayer, 'midair_hold_charge')
          ? input.spikeJustReleased : input.spikeJustPressed;
        const intent = input.blockJustPressed ? 'block' : input.slideJustPressed ? 'slide'
          : input.rcvJustPressed ? 'rcv' : strike || input.feintJustPressed ? 'spike' : null;
        const serving = latest.rallyPhase === 'serve_tossed' && owner.seatIndex === latest.serverSeat;
        if (latest.rallyPhase === 'rally') {
          advanceAction(localPlayer, dt, getCharacterGameplayModifiers(localPlayer, this.players).animSpeedMult);
          holdReceive(localPlayer, this.ball, latest.touchTeam === owner.team ? latest.touchCount : 0,
            !!input.rcvHeld && !input.slideJustPressed, axisX, dt);
          if (intent && (!localPlayer.grounded || intent !== 'spike')) {
            const touches = latest.touchTeam === owner.team ? latest.touchCount : 0;
            armAction(localPlayer, this.ball, touches, intent, axisX, axisY,
              !!input.feintJustPressed || intent === 'rcv', input.spikeDepthOverride ?? null);
          }
        }
        const active = localPlayer.spikeWindowPhase === 'contact_window' ||
          !!localPlayer.pendingActionIntent || localPlayer.blockingActiveTimer > 0;
        const flight = { ...this.ball };
        const hit = active && latest.rallyPhase === 'rally' && !this.onlineContact
          ? stepBallPhysics(flight, dt, [localPlayer], { enableHitContacts: true }).contactHit : null;
        if (!this.onlineContact && (hit || (serving && (strike || input.rcvJustPressed)))) {
          const spike = hit?.hitboxKind === 'spikeHand';
          const action = spike || serving ? 'spike' : hit?.hitboxKind === 'block' ? 'block'
            : hit?.hitboxKind === 'diveReach' ? 'slide' : 'rcv';
          const preview = AuthoritativeVolleyballSim.previewContact(
            this.onlineRoom.seats, latest, owner.seatIndex, flight, localPlayer,
            (spike ? localPlayer.spikeAimX : localPlayer.pendingActionAimX) ?? axisX,
            (spike ? localPlayer.spikeAimY : localPlayer.pendingActionAimY) ?? axisY,
            action, !!localPlayer.pendingIsFeint, localPlayer.spikeDepthOverride ?? null,
            !!this.onlineSkillPreview, hit?.hitboxY);
          if (preview) {
            this.onlineContact = { ...preview, seq: this.onlineLastInputSeq, age: 0 };
            if (spike) localPlayer.spikeContactApplied = true;
            localPlayer.pendingActionIntent = null;
          }
        }
      }

      // Immediate 0 ms local run & jump prediction during active rally or serve toss
      let wantsPredJump = input.jumpJustPressed;
      if (localPlayer && latest?.rallyPhase === 'rally') {
        const special = hasCharacteristic(localPlayer, 'gust_approach') ||
          hasCharacteristic(localPlayer, 'energize_approach');
        wantsPredJump = special ? !!input.jumpJustReleased : stepUniversalJumpCharge(localPlayer, {
          chargeHeld: input.jumpHeld && !localPlayer.receiveStanceActive,
          chargeJustPressed: input.jumpJustPressed && !localPlayer.receiveStanceActive,
          chargeJustReleased: !!input.jumpJustReleased, dt,
        }).shouldLaunch;
        if (input.blockJustPressed && Math.abs(localPlayer.x - CONFIG.court.netX) <= 135 &&
            !hasCharacteristic(localPlayer, 'block_hold_charge')) wantsPredJump = true;
      }
      const localToss = latest?.rallyPhase === 'serve_tossed' && owner && latest.serverSeat === owner.seatIndex;
      if (localPlayer && (latest?.rallyPhase === 'rally' || localToss)) {
        localPlayer.prevX = localPlayer.x;
        localPlayer.prevY = localPlayer.y;
        this.onlineLocalPredictor.predictStep(
          localPlayer,
          this.players,
          this.ball,
          this.onlineLastInputSeq,
          axisX,
          wantsPredJump,
          dt,
          localToss ? latest.serveType ?? 'standing' : undefined
        );
      }
    } else {
      // Drain edge flags cleanly so keys do not queue up while spectating
      this.readInput(dt);
    }

    // 2. Sample smoothed interpolated snapshot from authoritative 30Hz stream (48ms delay)
    const rendered = client.interpolator.sample(Date.now());
    const ack = latest?.lastProcessedSeqByClient[this.onlineLocalClientId ?? ''] ?? -1;
    const reset = !latest || latest.rallyPhase === 'point_scored' || !!latest.winner;
    if (this.onlineSkillPreview && (reset || ack >= this.onlineSkillPreview.seq ||
        (this.onlineSkillPreview.age += dt) > 0.35)) this.onlineSkillPreview = null;
    if (this.onlineContact) {
      const pending = this.onlineContact;
      if (reset || latest?.rallyPhase === 'serve_ready' || ack >= pending.seq ||
          (pending.age += dt) > 0.35) {
        this.onlineContact = null;
        this.onlineContactTick = latest?.tick ?? -1;
      } else {
        // No player collisions or scoring during speculative flight.
        stepBallPhysics(pending.ball, dt, [], { enableHitContacts: false });
      }
    }
    const snap = latest && (!rendered || rendered.tick < this.onlineContactTick || latest.rallyPhase !== rendered.rallyPhase ||
      latest.leftScore !== rendered.leftScore || latest.rightScore !== rendered.rightScore ||
      latest.touchTeam !== rendered.touchTeam || latest.touchCount !== rendered.touchCount)
      ? latest : rendered ?? latest;
    if (snap && snap.tick >= this.onlineScoreTick) {
      // Never interpolate the last rally's positions into a new serve.
      const resetServe = snap.rallyPhase === 'serve_ready' && this.rallyPhase !== 'serve_ready';
      this.ball.prevX = resetServe ? snap.ball.x : this.ball.x;
      this.ball.prevY = resetServe ? snap.ball.y : this.ball.y;
      this.ball.x = snap.ball.x;
      this.ball.y = snap.ball.y;
      this.ball.vx = snap.ball.vx;
      this.ball.vy = snap.ball.vy;
      this.ball.spin = snap.ball.spin;
      this.ball.inPlay = snap.ball.inPlay;
      this.ball.active = true;
      this.ball.lastTouchTeam = snap.ball.lastTouchTeam;
      this.ball.isThunderSpike = Boolean(snap.ball.isThunderSpike);
      this.ball.isFloatServe = Boolean(snap.ball.isFloatServe);
      this.ball.isSkyballServe = Boolean(snap.ball.isSkyballServe);
      this.ball.straightFlightActive = Boolean(snap.ball.straightFlightActive);
      this.ball.ballTrailElement = snap.ball.ballTrailElement ?? 'none';
      this.ball.contactLockTimer = snap.ball.contactLockTimer ?? 0;
      this.ball.lastTouchPlayerId = snap.ball.lastTouchPlayerId ?? null;
      this.ball.sweetSpotActive = !!snap.ball.sweetSpotActive;
      this.ball.isServeBall = !!snap.ball.isServeBall;
      this.ball.lastAttackerAttack = snap.ball.lastAttackerAttack;
      this.ball.shieldDamageMult = snap.ball.shieldDamageMult;
      if (this.onlineContact) Object.assign(this.ball, this.onlineContact.ball);
      this.ball.rotation += (this.ball.vx * 0.012 + this.ball.spin * 0.4) * dt;
      this.onlineLastBallVx = this.ball.vx;
      if (this.ball.inPlay && snap.rallyPhase !== 'point_scored' && snap.rallyPhase !== 'serve_ready') {
        this.updateBallTrail();
        const latestBall = this.onlineContact?.ball ?? latest?.ball ?? snap.ball;
        this.prediction = predictBallTrajectory({
          ...this.ball,
          x: latestBall.x,
          y: latestBall.y,
          vx: latestBall.vx,
          vy: latestBall.vy,
          spin: latestBall.spin,
          straightFlightActive: Boolean(latestBall.straightFlightActive),
          isFloatServe: Boolean(latestBall.isFloatServe),
        });
      } else {
        this.resetBallTrail();
      }
      this.onlineServeMeter =
        snap.rallyPhase === 'serve_tossed' && typeof snap.serveMeter === 'number'
          ? snap.serveMeter
          : null;
      if (snap.serveType) {
        this.activeServeType = snap.serveType;
      }
      this.serveChargeMeter =
        snap.rallyPhase === 'serve_ready' && typeof snap.serveChargeRatio === 'number'
          ? snap.serveChargeRatio
          : 0;

      const localAckSeq = this.onlineLocalClientId
        ? ((latest ?? snap).lastProcessedSeqByClient[this.onlineLocalClientId] ?? 0)
        : 0;
      const latestServerSnap = latest ?? snap;

      for (const remote of snap.players) {
        const np = owner?.seatIndex === remote.seatIndex ? owner : remote;
        const entity = this.players[np.seatIndex];
        if (!entity) continue;
        const isLocalControlled =
          !this.onlineIsSpectator &&
          this.onlineLocalClientId !== null &&
          owner?.seatIndex === np.seatIndex;

        const wasGrounded = entity.grounded;
        if (isLocalControlled) {
          // Reconcile local player against latest un-delayed authoritative state + unacked input replay
          const authPlayer = latestServerSnap.players[np.seatIndex] ?? np;
          this.onlineLocalPredictor.reconcile(
            entity,
            authPlayer,
            localAckSeq,
            snap.rallyPhase,
            this.players,
            this.ball,
            dt
          );
          entity.facing = np.facing;
        } else {
          entity.prevX = resetServe ? np.x : entity.x;
          entity.prevY = resetServe ? np.y : entity.y;
          entity.x = np.x;
          entity.y = np.y;
          entity.vx = np.vx;
          entity.vy = np.vy;
          entity.facing = np.facing;
          entity.grounded = np.grounded;
        }

        // Trigger landing squash/recovery when transitioning airborne -> grounded
        if (!wasGrounded && entity.grounded) {
          entity.rig.landRecoverTimer = 0.16;
          this.effects.spawnFloorDust(entity.x, CONFIG.court.floorY, 5);
        }

        // Sync lightweight animation & state fields for 1:1 rig parity with offline
        entity.stamina = np.stamina;
        entity.maxStamina = np.maxStamina;
        if (np.runtime) entity.charState = { ...np.runtime, flags: { ...np.runtime.flags }, stacks: { ...np.runtime.stacks } };
        entity.takeoffVx = np.takeoffVx ?? 0;
        entity.teamTempoBuffTimer = np.teamTempoBuffTimer ?? 0;
        entity.skillCooldown = np.skillCooldown;
        entity.skillActiveTimer = np.skillActiveTimer ?? (np.skillActive ? 0.3 : 0);
        entity.skillArmed = np.skillArmed ?? false;
        entity.actionCooldown = np.actionCooldown ?? 0;
        if (!isLocalControlled || snap.rallyPhase !== 'rally') {
          entity.receiveStanceActive = false;
          entity.receiveStanceHoldSec = 0;
          entity.spikeWindowPhase = 'none';
          entity.pendingActionIntent = null;
          entity.blockingActiveTimer = 0;
        }
        if (!entity.spikeWindowPhase || entity.spikeWindowPhase === 'none') {
          entity.spikePhase = np.spikePhase ?? 'none';
          entity.activeAttackType = np.attackKind ?? null;
        }
        if (!isLocalControlled || snap.rallyPhase !== 'rally' || localAckSeq >= this.onlineLastInputSeq ||
            hasCharacteristic(entity, 'gust_approach') || hasCharacteristic(entity, 'energize_approach')) {
          entity.jumpChargeRatio = np.jumpChargeRatio ?? 0;
          entity.jumpChargeActive = np.jumpChargeActive ?? false;
          entity.jumpChargePeakBoom = np.jumpChargePeakBoom ?? false;
        }
        if (np.approachStage) {
          entity.approachStage = np.approachStage;
        } else {
          entity.approachStage = 'IDLE';
        }
        entity.lockedPose = np.pose !== 'idle' && np.pose !== 'run' && np.pose !== 'jump' ? np.pose : null;
        entity.animLockTimer = entity.lockedPose ? (np.animLockSec ?? 0.16) : 0;
        if (isLocalControlled && entity.pendingActionIntent && entity.pendingActionTimer) {
          if (entity.pendingActionIntent === 'receive' || entity.pendingActionIntent === 'set' ||
              entity.pendingActionIntent === 'dive') entity.lockedPose = entity.pendingActionIntent;
          entity.animLockTimer = entity.pendingActionTimer;
        }
        if (isLocalControlled && this.onlineSkillPreview) {
          entity.skillActiveTimer = Math.max(0, 0.35 - this.onlineSkillPreview.age);
          entity.lockedPose = entity.data.skill.poseName;
          entity.animLockTimer = entity.skillActiveTimer;
        }
        if (isLocalControlled && this.onlineContact?.pose) {
          entity.lockedPose = this.onlineContact.pose;
          entity.animLockTimer = 0.1;
        }
        if (np.conditionKind) {
          const cond = ensureConditionState(entity);
          cond.kind = np.conditionKind;
        }
        if (entity.grounded && Math.abs(entity.vx) > 20) {
          entity.walkCycle += dt * Math.abs(entity.vx) * 0.032;
        }
        updatePlayerRig(entity, dt);
      }

      if (resetServe) {
        this.beginEffects();
        this.resetBallTrail();
        this.lastTimingGrade = null;
        this.lastTimingLabel = null;
      }
      this.rallyPhase = snap.rallyPhase;
      this.onlineTeamShieldHud = snap.teamShield ?? null;
      this.rules = {
        ...this.rules,
        leftScore: snap.leftScore,
        rightScore: snap.rightScore,
        targetScore: snap.targetScore,
        servingTeam: snap.servingTeam,
        touchTeam: snap.touchTeam,
        touchCount: snap.touchCount,
        winner: snap.winner,
      };
      this.matchElapsedSec += dt;
      this.syncCourtMatchBoard();

      if (snap.winner !== null && this.screen !== 'gameover') {
        this.screen = 'gameover';
        this.emitHud(true);
        return;
      }
    } else {
      for (const p of this.players) {
        updatePlayerRig(p, dt);
      }
    }

    this.emitHud(false);
  }

  public openCharacterSelect(): void {
    this.setScreen('select');
  }

  public selectCharacter(characterId: string): void {
    if (!this.leftTeamRoster.some((c) => c.id === characterId)) return;
    this.selectedCharacterId = characterId;
    this.initEntities();
    this.emitHud(true);
  }

  public syncTeamLineup(leftRoster: CharacterData[], controlledId: string): void {
    if (leftRoster.length === 3) {
      this.leftTeamRoster = leftRoster.map((c) => ({ ...c, team: 'left' }));
      this.leftTeamSynergy = evaluateTeamSynergies(this.leftTeamRoster.map((c) => c.id));
    }
    this.selectedCharacterId = controlledId;
    if (this.screen !== 'playing' && this.screen !== 'paused') {
      this.initEntities();
      this.emitHud(true);
    }
  }

  public setCourtTheme(themeId: CourtThemeId): void {
    this.courtRenderer.setTheme(themeId);
    setActiveCourtRimColor(getCourtRimLightColor(themeId));
    if(this.screen==="playing")this.sound.setVenue(themeId,this.mode==="training");
    this.syncCourtMatchBoard();
    this.emitHud(true);
  }

  public getCourtTheme(): CourtThemeId {
    return this.courtRenderer.getTheme();
  }

  public setVfxPack(packId: VfxPackId): void {
    this.effects.setVfxPack(packId);
  }

  public setCharacterVisualStyle(styleId: CharacterVisualStyleId): void {
    setActiveCharacterVisualStyle(styleId);
    this.courtRenderer.setVisualStyle(styleId);
  }

  public setCourtLayerVisibility(patch: Partial<CourtCacheLayerVisibility>): void {
    this.courtRenderer.setLayerVisibility(patch);
    this.emitHud(true);
  }

  public getCourtLayerVisibility(): CourtCacheLayerVisibility {
    return this.courtRenderer.getLayerVisibility();
  }

  public triggerCrowdCheerTest(): void {
    this.courtRenderer.triggerCrowdCheer(2.0);
  }

  public startConfiguredMatch(config: MatchConfig, fromUserGesture: boolean = true): void {
    this.detachOnlineClient();
    this.mode = config.mode;
    this.difficulty = config.difficulty;
    this.leftTeamRoster = config.leftTeam.map((c) => ({ ...c, team: 'left' }));
    this.leftTeamSynergy = evaluateTeamSynergies(this.leftTeamRoster.map((c) => c.id));
    this.rightTeamRoster = config.rightTeam.map((c) => ({ ...c, team: 'right', isHuman: false }));
    this.selectedCharacterId = config.controlledCharacterId;
    this.leftTeamName = config.leftTeamName;
    this.rightTeamName = config.rightTeamName;
    this.rightPlayStyle = config.rightPlayStyle;
    const nextBallSkin: BallSkinId = config.ballSkinId ?? 'default';
    if (this.ballSpriteCacheSkin !== nextBallSkin) {
      this.ballSpriteCache = null;
    }
    this.ballSkinId = nextBallSkin;
    this.shoeCosmeticId = config.shoeCosmeticId ?? 'default';
    this.effects.setVfxPack(config.vfxPackId ?? 'additive_atlas');
    this.energyDrinkActive = Boolean(config.energyDrinkActive);
    this.courtRenderer.setTheme(config.courtTheme ?? 'gym_morning');
    this.courtRenderer.setVisualStyle(getActiveCharacterVisualStyle());
    setActiveCourtRimColor(getCourtRimLightColor(config.courtTheme ?? 'gym_morning'));

    if (fromUserGesture) {
      this.sound.unlock();
    }
    this.clearInputs();
    this.initEntities();
    this.conditionSystem.resetForNewSet();
    this.resetContributions();
    this.screen = 'playing';
    this.rules = createInitialRulesState('left');
    const selectedIdx = this.leftTeamRoster.findIndex((c) => c.id === this.selectedCharacterId);
    if (selectedIdx >= 0) {
      this.rules.leftServerIndex = selectedIdx;
    }
    this.matchElapsedSec = 0;
    this.syncCourtMatchBoard();
    this.stats = this.createEmptyStats();
    this.beginEffects();
    this.effects.clear();
    this.ai.reset();
    this.ai.resetMatchMemory();
    this.ai.setTeamPlayStyle('left', 'balanced');
    this.ai.setTeamPlayStyle('right', this.rightPlayStyle);
    this.resetCinematicState();
    this.shakeTrauma = 0;
    this.camX = 0;
    this.camY = 0;
    this.camZoom = CONFIG.camera.normalZoom;
    this.camRollDeg = 0;
    this.camRollStartDeg = 0;
    this.camRollTimer = 0;
    this.netFlex = 0;
    this.netFlexVel = 0;
    this.pointWipe.active = false;
    this.specialBanner.active = false;
    this.rallyHighlightPending = null;
    this.replayTriggerDelay = 0;
    this.replayBuffer.clear();
    this.lastTimingGrade = null;
    this.lastTimingLabel = null;
    this.lastTimingTimer = 0;
    this.bannerText = null;
    this.bannerSubtext = null;
    this.lastAttackLabel = null;
    this.lastTimingGrade = null;
    this.lastTimingLabel = null;
    this.lastTimingTimer = 0;
    this.rallyHighlightPending = null;
    this.replayTriggerDelay = 0;
    this.replayBuffer.clear();
    this.pointWipe.active = false;
    this.specialBanner.active = false;
    this.lastDebugHit = null;
    this.exactBallFlash = false;
    this.previewSkillId = null;
    this.previewSkillCharId = null;

    this.resetBallTrail();
    clearVfxAtlasCache();

    if (config.mode === 'training' && config.trainingDrill) {
      const drill = getTrainingDrillById(config.trainingDrill);
      this.trainingElapsedSec = 0;
      this.trainingRepFeedAgeSec = 0;
      this.trainingReactionSamplesMs = [];
      this.trainingSpeedSamplesKmh = [];
      this.trainingSkillUsedInRep = false;
      this.trainingTargetZone = null;
      this.trainingState = {
        drillId: drill.id,
        drillName: `${drill.name} (${drill.subtitle})`,
        tier: drill.tier,
        repsCompleted: 0,
        repsTotal: drill.repsTotal,
        successCount: 0,
        perfectCount: 0,
        goodCount: 0,
        currentStreak: 0,
        maxStreak: 0,
        peakSpeedKmh: 0,
        avgSpeedKmh: 0,
        avgReactionMs: 0,
        elapsedSec: 0,
        score: 0,
        accuracyPct: 0,
        feedbackText: getDrillControlHint(
          drill,
          this.pcControlPreset,
          this.touchControlMode,
          this.mobileAssistActive
        ),
        objectiveHint: drill.subtitle,
        completed: false,
      };
      this.setupTrainingRep();
    } else {
      this.trainingState = null;
      this.trainingRepPhase = 'idle';
      this.trainingTargetZone = null;
      this.tutorialSession = null;
      this.setupServePositions();
    }

    this.syncAudioAtmosphere(true);
    this.sound.playWhistle();
    this.emitHud(true);
  }

  public startTutorial(fromUserGesture: boolean = true, characterId?: string): void {
    const controlledId = characterId ?? this.selectedCharacterId;
    const activeChar =
      this.leftTeamRoster.find((c) => c.id === controlledId) ??
      getCharacterById(controlledId);
    this.startConfiguredMatch(
      {
        mode: 'quick',
        difficulty: 'easy',
        controlledCharacterId: activeChar.id,
        leftTeam: this.leftTeamRoster.some((c) => c.id === activeChar.id)
          ? this.leftTeamRoster
          : [activeChar, ...this.leftTeamRoster.slice(1, 3)],
        rightTeam: [...RIGHT_TEAM_CHARACTERS],
        leftTeamName: this.leftTeamName,
        rightTeamName: 'Học Viện Kurogane',
        rightPlayStyle: 'balanced',
      },
      fromUserGesture
    );
    this.tutorialSession = createInitialTutorialSession();
    this.setupTutorialRep();
    this.emitHud(true);
  }

  public skipTutorial(): void {
    if (this.tutorialSession) {
      this.tutorialSession = skipTutorialSession(this.tutorialSession);
      this.tutorialSession = null;
    }
    this.trainingTargetZone = null;
    this.returnToTitle();
  }

  public startNewMatch(diff?: Difficulty, fromUserGesture: boolean = true, characterId?: string): void {
    this.startConfiguredMatch(
      {
        mode: 'quick',
        difficulty: diff ?? this.difficulty,
        controlledCharacterId: characterId ?? this.selectedCharacterId,
        leftTeam: this.leftTeamRoster,
        rightTeam: [...RIGHT_TEAM_CHARACTERS],
        leftTeamName: this.leftTeamName,
        rightTeamName: 'Học Viện Kurogane',
        rightPlayStyle: 'balanced',
      },
      fromUserGesture
    );
  }

  public pauseGame(): void {
    if (this.screen !== 'playing') return;
    this.clearInputs();
    this.screen = 'paused';
    this.syncAudioAtmosphere();
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.screen !== 'paused') return;
    this.clearInputs();
    this.screen = 'playing';
    this.syncAudioAtmosphere();
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.setScreen('title');
  }

  public toggleMute(): void {
    this.sound.toggleMute();
    this.emitHud(true);
  }

  public setMuted(muted: boolean): void {
    if (this.sound.isMuted() !== muted) {
      this.sound.toggleMute();
    }
    this.emitHud(true);
  }

  public setVolume(vol: number): void {
    this.sound.setVolume(vol);
  }

  public setSfxVolume(vol: number): void {
    this.sound.setSfxVolume(vol);
  }

  public setUiVolume(vol: number): void {
    this.sound.setUiVolume(vol);
  }

  public setVoiceVolume(vol: number): void {
    this.sound.setVoiceVolume(vol);
  }

  public setBgmVolume(vol: number): void {
    this.sound.setBgmVolume(vol);
  }

  public setStereoPanEnabled(enabled: boolean): void {
    this.sound.setStereoPanEnabled(enabled);
  }

  public setCourtPaLanguage(lang: 'en' | 'ja'): void {
    this.sound.setCourtPaLanguage(lang);
  }

  public getAudioDebugSnapshot() {
    return this.sound.getDebugSnapshot();
  }

  public playSimulatedRally(): void {
    this.sound.playSimulatedRally();
  }

  public playUiSfx(kind: UiSfxKind = 'click'): void {
    this.sound.unlock();
    this.sound.playUiSfx(kind);
  }

  public playTestMatchSfx(): void {
    this.sound.unlock();
    this.sound.playThunderSpike(CONFIG.court.netX + 120, 0.95);
  }

  public playTestKiai(characterId?: string): void {
    this.sound.unlock();
    const id = characterId ?? this.selectedCharacterId ?? 'hana';
    const char = getCharacterById(id);
    this.sound.playKiai(id, 'spike_extreme', {
      force: true,
      isHuman: true,
      role: char.role,
      rarity: char.rarity,
      intensity: 1.05,
    });
  }

  public setTemporaryAudioDuck(ducked: boolean): void {
    this.sound.setTemporaryDuck(ducked);
  }

  public setDebugFeatureUnlocked(unlocked: boolean): void {
    this.debugFeatureUnlocked = unlocked;
    if (!unlocked && (this.debugEnabled || this.aiDebugEnabled)) {
      this.closeAllDebug();
    }
  }

  public toggleDebug(): void {
    if (!this.debugFeatureUnlocked) return;
    this.setDebugEnabled(!this.debugEnabled);
  }

  public setDebugEnabled(enabled: boolean): void {
    if (enabled && !this.debugFeatureUnlocked) return;
    this.debugEnabled = enabled;
    if (this.debugEnabled) {
      this.debugCollapsed = false;
    } else {
      this.previewSkillId = null;
      this.previewSkillCharId = null;
      this.resetCinematicState();
    }
    this.emitHud(true);
  }

  public toggleDebugCollapsed(): void {
    this.debugCollapsed = !this.debugCollapsed;
    this.emitHud(true);
  }

  public closeAllDebug(): void {
    this.debugEnabled = false;
    this.aiDebugEnabled = false;
    this.debugCollapsed = false;
    this.previewSkillId = null;
    this.previewSkillCharId = null;
    this.resetCinematicState();
    this.emitHud(true);
  }

  public toggleAiDebug(): void {
    this.aiDebugEnabled = !this.aiDebugEnabled;
    this.emitHud(true);
  }

  public setAiDebug(enabled: boolean): void {
    this.aiDebugEnabled = enabled;
    this.emitHud(true);
  }

  public setHitboxScale(scale: number): void {
    this.hitboxScale = Math.max(0.5, Math.min(1.5, Number.isFinite(scale) ? scale : 1));
    this.emitHud(true);
  }

  public setHitLeniency(px: number): void {
    this.hitLeniencyPx = Math.max(0, Math.min(20, Number.isFinite(px) ? px : HITBOX.HIT_LENIENCY_HUMAN));
    this.emitHud(true);
  }

  public setHitstopScale(scale: number): void {
    this.hitstopScale = Math.max(0, Math.min(2, Number.isFinite(scale) ? scale : 1));
    this.emitHud(true);
  }

  public setShakeScale(scale: number): void {
    this.shakeScale = Math.max(0, Math.min(2, Number.isFinite(scale) ? scale : 1));
    this.emitHud(true);
  }

  public setSkillPreview(skillId: SkillId | null, characterId?: string | null): void {
    const hasExplicitChar = characterId !== undefined && characterId !== null;
    const requestedCharId = characterId ?? null;
    if (
      skillId === null ||
      (this.previewSkillId === skillId && (!hasExplicitChar || this.previewSkillCharId === requestedCharId))
    ) {
      this.previewSkillId = null;
      this.previewSkillCharId = null;
  
      this.effects.clear();
      this.resetCinematicState();
      this.shakeTrauma = 0;
      this.emitHud(true);
      return;
    }

    const resolvedChar = this.getCharacterByPreviewTarget(skillId, requestedCharId);
    this.debugEnabled = true;
    this.debugCollapsed = false;
    this.previewSkillId = skillId;
    this.previewSkillCharId = resolvedChar.id;
    this.restartSkillPreviewCycle();
    this.emitHud(true);
  }

  public setSkillPreviewLoop(loop: boolean): void {
    this.previewSkillLoop = loop;
    if (loop && this.previewSkillId) {
      this.restartSkillPreviewCycle();
    }
    this.emitHud(true);
  }

  public setSkillPreviewSpeed(scale: number): void {
    const clamped = Math.max(0.25, Math.min(1.5, Number.isFinite(scale) ? scale : 1));
    this.previewSpeedScale = Math.round(clamped * 100) / 100;
    this.emitHud(true);
  }

  public setVfxQuality(preset: VfxQualityPreset): void {
    this.effects.setQualityPreset(preset);
    this.emitHud(true);
  }

  public setVfxSettings(patch: Partial<VfxSettings>): void {
    this.effects.setVfxSettings(patch);
    this.emitHud(true);
  }

  public resetVfxSettings(): void {
    this.effects.setVfxSettings(createDefaultVfxSettings());
    this.previewSpeedScale = 1.0;
    this.hitstopScale = 1.0;
    this.shakeScale = 1.0;
    this.emitHud(true);
  }

  public triggerGeneralVfxTest(kind: 'spike_perfect' | 'float_serve' | 'dive_floor' | 'spike_slam'): void {
    this.debugEnabled = true;
    const floorY = CONFIG.court.floorY;
    if (kind === 'spike_perfect') {
      this.effects.spawnImpactBurst(540, 315, 'PERFECT', true, 1.2, '#FFD447', 860, 420);
      this.effects.triggerSpeedLines(540, 315, 0.9, 860, 420, '#FFD447');
      this.effects.spawnCallout('PERFECT TEST!', 540, 266, '#FFD447', 1.05);
      this.addTrauma(0.28 * this.shakeScale);
    } else if (kind === 'float_serve') {
      this.effects.spawnImpactBurst(470, 336, 'FLOAT', false, 0.96, '#A6F4FF', 720, -140);
      this.effects.spawnCallout('FLOAT SERVE!', 470, 290, '#A6F4FF', 0.95);
      this.addTrauma(0.16 * this.shakeScale);
    } else if (kind === 'dive_floor') {
      this.effects.spawnFloorInteraction(515, floorY, 'dive', 1, 1.15);
      this.effects.spawnCallout('DIVE DUST!', 515, floorY - 70, '#F3E3D3', 0.92);
    } else {
      this.effects.spawnFloorInteraction(725, floorY, 'spike_slam', 1, 1.28, '#FF785A');
      this.effects.spawnImpactBurst(725, floorY - 12, 'PERFECT', true, 1.1, '#FF785A', 480, 620);
      this.effects.spawnCallout('FLOOR SLAM!', 725, floorY - 76, '#FF785A', 1.0);
      this.addTrauma(0.32 * this.shakeScale);
    }
    this.emitHud(true);
  }

  public triggerSkillPreviewOnce(): void {
    if (!this.previewSkillId) return;
    this.restartSkillPreviewCycle();
    this.emitHud(true);
  }

  public resetHitboxDebug(): void {
    this.hitboxScale = HITBOX.DEFAULT_HITBOX_SCALE;
    this.hitLeniencyPx = HITBOX.HIT_LENIENCY_HUMAN;
    this.hitstopScale = 1.0;
    this.shakeScale = 1.0;
    this.previewSkillId = null;
    this.previewSkillCharId = null;
    this.previewSkillLoop = true;
    this.previewSpeedScale = 1.0;
    this.effects.setVfxSettings(createDefaultVfxSettings());
    this.resetCinematicState();

    this.emitHud(true);
  }

  public setVirtualInput(
    key:
      | 'left'
      | 'right'
      | 'up'
      | 'down'
      | 'jump'
      | 'action'
      | 'skill'
      | 'spike'
      | 'rcv'
      | 'slide'
      | 'block'
      | 'feint'
      | 'short_spike'
      | 'long_spike',
    pressed: boolean
  ): void {
    this.sound.unlock();
    if (pressed) {
      if (!this.virtualDown.has(key)) {
        if (key === 'jump') {
          this.queuedJumpPress = true;
          this.queuedDepthOverride = null;
        }
        if (key === 'action') {
          this.queuedActionPress = true;
          this.queuedDepthOverride = null;
        }
        if (key === 'skill') this.queuedSkillPress = true;
        if (key === 'spike') {
          this.queuedSpikePress = true;
          this.queuedDepthOverride = null;
        }
        if (key === 'short_spike') {
          this.queuedSpikePress = true;
          this.queuedDepthOverride = 'short';
        }
        if (key === 'long_spike') {
          this.queuedSpikePress = true;
          this.queuedDepthOverride = 'deep';
        }
        if (key === 'rcv') this.queuedRcvPress = true;
        if (key === 'slide') this.queuedSlidePress = true;
        if (key === 'block') this.queuedBlockPress = true;
        if (key === 'feint') this.queuedFeintPress = true;
      }
      this.virtualDown.add(key);
    } else {
      this.virtualDown.delete(key);
    }
  }

  public setVirtualAxis(axisX: number, axisY: number): void {
    this.virtualAxisX = Number.isFinite(axisX) ? Math.max(-1, Math.min(1, axisX)) : 0;
    this.virtualAxisY = Number.isFinite(axisY) ? Math.max(-1, Math.min(1, axisY)) : 0;
  }

  public setApproachMode(enabled: boolean): void {
    this.approachModeEnabled = Boolean(enabled);
    if (!this.approachModeEnabled && !this.beginnerModeEnabled) {
      this.approachRingX = null;
    }
    this.emitHud(true);
  }

  public setBeginnerMode(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.beginnerModeEnabled === next) return;
    this.beginnerModeEnabled = next;
    if (!this.approachModeEnabled && !this.beginnerModeEnabled) {
      this.approachRingX = null;
    }
    this.emitHud(true);
  }

  public isBeginnerModeEnabled(): boolean {
    return this.beginnerModeEnabled;
  }

  public setBackTurnOnRetreat(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.backTurnOnRetreatEnabled === next) return;
    this.backTurnOnRetreatEnabled = next;
    setBackTurnOnRetreatOption(next);
    this.emitHud(true);
  }

  public isBackTurnOnRetreatEnabled(): boolean {
    return this.backTurnOnRetreatEnabled;
  }

  public canSwitchHumanCharacter(): boolean {
    if (this.screen !== 'playing') return false;
    if (this.mode === 'online') {
      return !this.onlineIsSpectator && this.onlineRoom?.allowCharacterSwitch === true &&
        this.onlineRoom.seats.some(s => s.team === this.onlineLocalTeam && s.isAi);
    }
    if (this.tutorialSession?.active) return false;
    const leftPlayers = this.players.filter((p) => p.data.team === 'left');
    return leftPlayers.length >= 2;
  }

  /**
   * Smoothly switches human control among left-team players (WS -> MB -> S cycle or direct role).
   * The outgoing player preserves full velocity/airborne state and hands off to TeamAICoordinator immediately.
   */
  public switchHumanCharacter(targetRole?: PlayerRole): boolean {
    if (!this.canSwitchHumanCharacter()) return false;
    if (this.mode === 'online') {
      return this.onlineClient?.switchPlayer(this.onlineControlEpoch, targetRole) ?? false;
    }
    if (this.switchCharCooldown > 0) return false;

    const leftPlayers = this.players.filter((p) => p.data.team === 'left');
    const curHuman = leftPlayers.find((p) => p.data.isHuman) ?? leftPlayers[0];
    if (!curHuman) return false;

    const roleOrder: readonly PlayerRole[] = ['WS', 'MB', 'S'];
    let nextPlayer: PlayerEntity | undefined;

    if (targetRole) {
      nextPlayer = leftPlayers.find((p) => p.data.role === targetRole);
    } else {
      const curIdx = roleOrder.indexOf(curHuman.data.role);
      for (let step = 1; step <= roleOrder.length; step++) {
        const candidateRole = roleOrder[(curIdx + step) % roleOrder.length];
        const found = leftPlayers.find((p) => p.data.role === candidateRole && p.data.id !== curHuman.data.id);
        if (found) {
          nextPlayer = found;
          break;
        }
      }
      if (!nextPlayer) {
        nextPlayer = leftPlayers.find((p) => p.data.id !== curHuman.data.id);
      }
    }

    if (!nextPlayer || nextPlayer.data.id === curHuman.data.id) return false;

    // Hand outgoing player cleanly to AI (preserve vx, vy, grounded, approachStage, spikeWindowPhase!)
    curHuman.data.isHuman = false;
    curHuman.receiveStanceActive = false;
    curHuman.receiveStanceHoldSec = 0;
    curHuman.jumpChargeActive = false;
    curHuman.jumpChargeHoldSec = 0;
    curHuman.aiAssigned = false;

    // Activate new human player & release any stale AI override
    nextPlayer.data.isHuman = true;
    nextPlayer.aiAssigned = false;
    nextPlayer.aiReactionTimer = 0;
    nextPlayer.switchHighlightTimer = 0.45;
    this.ai.releasePlayerOverride(nextPlayer.data.id);

    this.selectedCharacterId = nextPlayer.data.id;
    this.switchCharCooldown = 0.2;

    // Subtle confirmation pulse at feet + sound cue
    this.effects.spawnFloorInteraction(
      nextPlayer.x,
      CONFIG.court.floorY,
      'step_turn',
      0,
      0.85,
      '#FFD400'
    );
    this.sound.playUiClick?.();
    this.emitHud(true);
    return true;
  }

  public setSeparateJumpButton(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.separateJumpButton === next) return;
    this.separateJumpButton = next;
    this.clearInputs();
    this.emitHud(true);
  }

  public setPcControlPreset(preset: PcControlPresetId): void {
    const next = sanitizePcControlPreset(preset);
    if (this.pcControlPreset === next) return;
    this.pcControlPreset = next;
    this.clearInputs();
    this.emitHud(true);
  }

  public setTouchControlMode(mode: TouchControlMode): void {
    this.touchControlMode = mode;
    this.emitHud(true);
  }

  public setMobileAssist(assist: MobileInputAssistSettings, active: boolean): void {
    this.mobileAssist = {
      contactLeniencyBonusPx: Math.max(0, Math.min(8, Math.round(assist.contactLeniencyBonusPx))),
      assistedMovement: Boolean(assist.assistedMovement),
      autoPositioning: Boolean(assist.autoPositioning),
      joystickSensitivity: Math.max(0.65, Math.min(1.5, assist.joystickSensitivity)),
    };
    this.mobileAssistActive = active;
  }

  public triggerMobileAction(
    intent: 'block' | 'set' | 'receive' | 'serve_float' | 'serve_jump'
  ): void {
    this.sound.unlock();
    this.queuedMobileIntent = intent;
    if (intent === 'block') {
      this.queuedBlockPress = true;
    } else if (intent === 'serve_float') {
      this.queuedSpikePress = true;
    } else if (intent === 'serve_jump') {
      this.queuedActionPress = true;
    } else {
      this.queuedRcvPress = true;
    }
  }

  private getEffectiveHumanLeniency(): number {
    const mobileBonus = this.mobileAssistActive ? this.mobileAssist.contactLeniencyBonusPx : 0;
    const beginnerBonus = this.beginnerModeEnabled ? 7 : 0;
    return Math.min(26, this.hitLeniencyPx + Math.max(mobileBonus, beginnerBonus));
  }

  private isPcActionHeld(action: PcControlAction): boolean {
    for (const code of this.keysDown) {
      if (
        matchesPcKeyboardAction(
          this.pcControlPreset,
          action,
          code,
          undefined,
          this.separateJumpButton
        )
      ) {
        return true;
      }
    }
    for (const btn of this.mouseButtonsDown) {
      if (
        matchesPcMouseAction(
          this.pcControlPreset,
          action,
          btn,
          undefined,
          this.separateJumpButton
        )
      ) {
        return true;
      }
    }
    return false;
  }

  private clearInputs(): void {
    if (this.onlineClient && !this.onlineIsSpectator && this.screen === 'playing') {
      this.onlineLastInputSeq = this.onlineClient.sendInput({
        controlEpoch: this.onlineControlEpoch, left: false, right: false, jump: false,
        action: false, skill: false, axisX: 0, axisY: 0,
      });
      this.onlineLastInputSig = '';
    }
    this.keysDown.clear();
    this.mouseButtonsDown.clear();
    this.virtualDown.clear();
    this.virtualAxisX = 0;
    this.virtualAxisY = 0;
    this.prevJumpHeld = false;
    this.prevActionHeld = false;
    this.prevSkillHeld = false;
    this.prevSpikeHeld = false;
    this.prevRcvHeld = false;
    this.prevSlideHeld = false;
    this.prevBlockHeld = false;
    this.prevFeintHeld = false;
    this.actionHoldDuration = 0;
    this.jumpHoldDuration = 0;
    this.spikeHoldDuration = 0;
    this.rcvHoldDuration = 0;
    this.blockHoldDuration = 0;
    this.queuedJumpPress = false;
    this.queuedActionPress = false;
    this.queuedSkillPress = false;
    this.queuedSpikePress = false;
    this.queuedRcvPress = false;
    this.queuedSlidePress = false;
    this.queuedBlockPress = false;
    this.queuedFeintPress = false;
    this.queuedDepthOverride = null;
    this.queuedMobileIntent = null;
    this.serveChargeMeter = 0;
    this.serveChargeType = null;
  }

  // === KEYBOARD LISTENERS ===

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    const target = e.target as HTMLElement | null;
    const isTypingTarget =
      target !== null &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

    if (code === 'F3') {
      e.preventDefault();
      this.toggleDebug();
      return;
    }

    if (code === 'F8') {
      e.preventDefault();
      this.toggleAiDebug();
      return;
    }

    if (isTypingTarget || code === 'F4') {
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.screen === 'playing') {
        e.preventDefault();
        this.pauseGame();
      } else if (this.screen === 'paused') {
        e.preventDefault();
        this.resumeGame();
      }
      return;
    }

    if (this.screen === 'title' && (code === 'Enter' || code === 'Space')) {
      e.preventDefault();
      this.startNewMatch();
      return;
    }

    if (
      code === 'Space' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      (code === 'Tab' && this.screen === 'playing')
    ) {
      e.preventDefault();
    }

    // In-match Character Switching (Q / Tab cycles WS -> MB -> S; 1/2/3 selects directly)
    if (this.screen === 'playing' && !e.repeat) {
      if (code === 'KeyQ' || code === 'Tab') {
        if (code === 'Tab' && typeof document !== 'undefined') {
          (document.activeElement as HTMLElement | null)?.blur?.();
        }
        this.switchHumanCharacter();
        return;
      }
      if (code === 'Digit1') {
        this.switchHumanCharacter('WS');
        return;
      }
      if (code === 'Digit2') {
        this.switchHumanCharacter('MB');
        return;
      }
      if (code === 'Digit3') {
        this.switchHumanCharacter('S');
        return;
      }
    }

    this.sound.unlock();
    if (!e.repeat && !this.keysDown.has(code)) {
      const spaceActsAsJump =
        this.separateJumpButton || this.pcControlPreset !== 'wasd_mouse';
      if (
        spaceActsAsJump &&
        matchesPcKeyboardAction(this.pcControlPreset, 'jump', code, undefined, true)
      ) {
        this.queuedJumpPress = true;
      }
      if (
        matchesPcKeyboardAction(
          this.pcControlPreset,
          'spike',
          code,
          undefined,
          this.separateJumpButton
        )
      ) {
        this.queuedSpikePress = true;
        if (!this.separateJumpButton) {
          this.queuedJumpPress = true;
        }
        this.queuedActionPress = true;
        this.queuedDepthOverride = null;
      }
      if (
        matchesPcKeyboardAction(
          this.pcControlPreset,
          'rcv',
          code,
          undefined,
          this.separateJumpButton
        )
      ) {
        this.queuedRcvPress = true;
        this.queuedActionPress = true;
      }
      if (
        matchesPcKeyboardAction(
          this.pcControlPreset,
          'slide',
          code,
          undefined,
          this.separateJumpButton
        )
      ) {
        this.queuedSlidePress = true;
      }
      if (
        matchesPcKeyboardAction(
          this.pcControlPreset,
          'block',
          code,
          undefined,
          this.separateJumpButton
        )
      ) {
        this.queuedBlockPress = true;
      }
      if (
        matchesPcKeyboardAction(
          this.pcControlPreset,
          'skill',
          code,
          undefined,
          this.separateJumpButton
        )
      ) {
        this.queuedSkillPress = true;
      }
    }
    this.keysDown.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private handleCanvasMouseDown = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || this.pcControlPreset !== 'wasd_mouse') return;
    if (e.button !== 0 && e.button !== 2) return;
    if (e.button === 2) e.preventDefault();
    this.sound.unlock();
    const btn = e.button;
    if (!this.mouseButtonsDown.has(btn)) {
      if (
        matchesPcMouseAction(
          this.pcControlPreset,
          'spike',
          btn,
          undefined,
          this.separateJumpButton
        )
      ) {
        this.queuedSpikePress = true;
        if (!this.separateJumpButton) {
          this.queuedJumpPress = true;
        }
        this.queuedActionPress = true;
        this.queuedDepthOverride = null;
      }
      if (
        matchesPcMouseAction(
          this.pcControlPreset,
          'rcv',
          btn,
          undefined,
          this.separateJumpButton
        )
      ) {
        this.queuedRcvPress = true;
        this.queuedActionPress = true;
      }
    }
    this.mouseButtonsDown.add(btn);
  };

  private handleWindowMouseUp = (e: MouseEvent): void => {
    this.mouseButtonsDown.delete(e.button);
  };

  private handleCanvasContextMenu = (e: MouseEvent): void => {
    if (this.screen === 'playing' && this.pcControlPreset === 'wasd_mouse') {
      e.preventDefault();
    }
  };

  private handleBlur = (): void => {
    this.clearInputs();
  };

  private handleVisibilityChange = (): void => {
    this.sound.setTabHidden(document.hidden);
    if (document.hidden) {
      this.clearInputs();
    }
  };

  public syncCanvasDpr = (): void => {
    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const dpr = Math.min(2, Math.max(1, rawDpr));
    const targetW = Math.round(CONFIG.canvas.width * dpr);
    const targetH = Math.round(CONFIG.canvas.height * dpr);
    if (
      this.canvas.width !== targetW ||
      this.canvas.height !== targetH ||
      this.currentDpr !== dpr
    ) {
      this.currentDpr = dpr;
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  };

  private bindEvents(): void {
    if (this.eventsBound) return;
    this.eventsBound = true;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mouseup', this.handleWindowMouseUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('resize', this.syncCanvasDpr);
    window.addEventListener('orientationchange', this.syncCanvasDpr);
    window.visualViewport?.addEventListener('resize', this.syncCanvasDpr);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.addEventListener('mousedown', this.handleCanvasMouseDown);
    this.canvas.addEventListener('contextmenu', this.handleCanvasContextMenu);
  }

  private unbindEvents(): void {
    if (!this.eventsBound) return;
    this.eventsBound = false;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mouseup', this.handleWindowMouseUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('resize', this.syncCanvasDpr);
    window.removeEventListener('orientationchange', this.syncCanvasDpr);
    window.visualViewport?.removeEventListener('resize', this.syncCanvasDpr);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.removeEventListener('mousedown', this.handleCanvasMouseDown);
    this.canvas.removeEventListener('contextmenu', this.handleCanvasContextMenu);
  }

  private readInput(dt: number = CONFIG.canvas.fixedDt): InputSnapshot {
    const left =
      this.isPcActionHeld('moveLeft') ||
      this.virtualDown.has('left') ||
      this.virtualAxisX <= -0.28;
    const right =
      this.isPcActionHeld('moveRight') ||
      this.virtualDown.has('right') ||
      this.virtualAxisX >= 0.28;
    const up =
      this.virtualDown.has('up') ||
      this.virtualAxisY <= -0.42;
    const down =
      this.virtualDown.has('down') ||
      this.virtualAxisY >= 0.42;

    const spikeHeld =
      this.isPcActionHeld('spike') ||
      this.virtualDown.has('spike') ||
      this.virtualDown.has('short_spike') ||
      this.virtualDown.has('long_spike');
    const rcvHeld =
      this.isPcActionHeld('rcv') ||
      this.virtualDown.has('rcv');
    const slideHeld =
      this.isPcActionHeld('slide') ||
      this.virtualDown.has('slide');
    const blockHeld =
      this.isPcActionHeld('block') ||
      this.virtualDown.has('block');
    const feintHeld = this.virtualDown.has('feint');

    const spaceActsAsJump =
      this.separateJumpButton || this.pcControlPreset !== 'wasd_mouse';
    const dedicatedJumpHeld =
      (spaceActsAsJump && this.isPcActionHeld('jump')) || this.virtualDown.has('jump');
    const jumpHeld = this.separateJumpButton
      ? dedicatedJumpHeld
      : spikeHeld || dedicatedJumpHeld;
    const actionHeld = spikeHeld || rcvHeld || this.virtualDown.has('action');
    const skillHeld =
      this.isPcActionHeld('skill') ||
      this.virtualDown.has('skill');

    const spikeJustPressed = this.queuedSpikePress || (spikeHeld && !this.prevSpikeHeld);
    const spikeJustReleased = !spikeHeld && this.prevSpikeHeld;
    const rcvJustPressed = this.queuedRcvPress || (rcvHeld && !this.prevRcvHeld);
    const rcvJustReleased = !rcvHeld && this.prevRcvHeld;
    const slideJustPressed = this.queuedSlidePress || (slideHeld && !this.prevSlideHeld);
    const blockJustPressed = this.queuedBlockPress || (blockHeld && !this.prevBlockHeld);
    const blockJustReleased = !blockHeld && this.prevBlockHeld;
    const feintJustPressed = this.queuedFeintPress || (feintHeld && !this.prevFeintHeld);

    const jumpJustPressed = this.separateJumpButton
      ? this.queuedJumpPress || (jumpHeld && !this.prevJumpHeld)
      : this.queuedJumpPress || spikeJustPressed || (jumpHeld && !this.prevJumpHeld);
    const jumpJustReleased = !jumpHeld && this.prevJumpHeld;
    const actionJustPressed =
      this.queuedActionPress || spikeJustPressed || rcvJustPressed || (actionHeld && !this.prevActionHeld);
    const actionJustReleased = !actionHeld && this.prevActionHeld;
    const skillJustPressed = this.queuedSkillPress || (skillHeld && !this.prevSkillHeld);

    let reportedJumpHoldDuration = 0;
    if (jumpHeld) {
      this.jumpHoldDuration = this.prevJumpHeld ? this.jumpHoldDuration + dt : dt;
      reportedJumpHoldDuration = this.jumpHoldDuration;
    } else if (jumpJustReleased) {
      reportedJumpHoldDuration = this.jumpHoldDuration;
      this.jumpHoldDuration = 0;
    } else {
      this.jumpHoldDuration = 0;
    }

    let reportedSpikeHoldDuration = 0;
    if (spikeHeld) {
      this.spikeHoldDuration = this.prevSpikeHeld ? this.spikeHoldDuration + dt : dt;
      reportedSpikeHoldDuration = this.spikeHoldDuration;
    } else if (spikeJustReleased) {
      reportedSpikeHoldDuration = this.spikeHoldDuration;
      this.spikeHoldDuration = 0;
    } else {
      this.spikeHoldDuration = 0;
    }

    let reportedRcvHoldDuration = 0;
    if (rcvHeld) {
      this.rcvHoldDuration = this.prevRcvHeld ? this.rcvHoldDuration + dt : dt;
      reportedRcvHoldDuration = this.rcvHoldDuration;
    } else if (rcvJustReleased) {
      reportedRcvHoldDuration = this.rcvHoldDuration;
      this.rcvHoldDuration = 0;
    } else {
      this.rcvHoldDuration = 0;
    }

    let reportedBlockHoldDuration = 0;
    if (blockHeld) {
      this.blockHoldDuration = this.prevBlockHeld ? this.blockHoldDuration + dt : dt;
      reportedBlockHoldDuration = this.blockHoldDuration;
    } else if (blockJustReleased) {
      reportedBlockHoldDuration = this.blockHoldDuration;
      this.blockHoldDuration = 0;
    } else {
      this.blockHoldDuration = 0;
    }

    let reportedHoldDuration = 0;
    if (actionHeld) {
      this.actionHoldDuration = this.prevActionHeld ? this.actionHoldDuration + dt : dt;
      reportedHoldDuration = this.actionHoldDuration;
    } else if (actionJustReleased) {
      reportedHoldDuration = this.actionHoldDuration;
      this.actionHoldDuration = 0;
    } else {
      this.actionHoldDuration = 0;
    }

    const spikeDepthOverride = this.virtualDown.has('short_spike')
      ? 'short'
      : this.virtualDown.has('long_spike')
        ? 'deep'
        : this.queuedDepthOverride;

    this.queuedJumpPress = false;
    this.queuedActionPress = false;
    this.queuedSkillPress = false;
    this.queuedSpikePress = false;
    this.queuedRcvPress = false;
    this.queuedSlidePress = false;
    this.queuedBlockPress = false;
    this.queuedFeintPress = false;

    this.prevJumpHeld = jumpHeld;
    this.prevActionHeld = actionHeld;
    this.prevSkillHeld = skillHeld;
    this.prevSpikeHeld = spikeHeld;
    this.prevRcvHeld = rcvHeld;
    this.prevSlideHeld = slideHeld;
    this.prevBlockHeld = blockHeld;
    this.prevFeintHeld = feintHeld;

    return {
      left,
      right,
      up,
      down,
      jumpHeld,
      jumpJustPressed,
      jumpJustReleased,
      jumpHoldDuration: reportedJumpHoldDuration,
      separateJumpMode: this.separateJumpButton,
      actionHeld,
      actionJustPressed,
      actionHoldDuration: reportedHoldDuration,
      actionJustReleased,
      skillJustPressed,
      spikeHeld,
      spikeJustPressed,
      spikeJustReleased,
      spikeHoldDuration: reportedSpikeHoldDuration,
      rcvHeld,
      rcvJustPressed,
      rcvJustReleased,
      rcvHoldDuration: reportedRcvHoldDuration,
      slideJustPressed,
      blockHeld,
      blockJustPressed,
      blockJustReleased,
      blockHoldDuration: reportedBlockHoldDuration,
      feintJustPressed,
      spikeDepthOverride,
    };
  }

  // === SERVE & RALLY SETUP ===

  private getCurrentServer(): PlayerEntity {
    const seat = this.onlineClient?.getState().latestSnapshot?.serverSeat;
    if (this.mode === 'online' && seat !== undefined && this.players[seat]) return this.players[seat];
    const team = this.rules.servingTeam;
    const teamPlayers = this.players.filter((p) => p.data.team === team);
    const idx = team === 'left' ? this.rules.leftServerIndex : this.rules.rightServerIndex;
    return teamPlayers[idx % teamPlayers.length];
  }

  private nextFx = new AnimeEffects();
  private incomingTrail = new TrailTail();
  private replayPath = Array.from({length:16},()=>({x:0,y:0}));
  private splitTrail() {
    const prev=this.trailPool[(this.trailHead+this.trailPool.length-1)%this.trailPool.length];
    this.incomingTrail.capture(this.trailPool,this.trailHead,this.trailCount,this.trailOwner,prev.speed);
    this.trailHead=0;
    this.trailCount=1;
    Object.assign(this.trailPool[0],{x:this.ball.x,y:this.ball.y,speed:Math.hypot(this.ball.vx,this.ball.vy)});
    this.trailHead=1;
  }
  // Visual metadata never feeds back into the physics ball or the skill timers.
  private trailOwner: string | null = null;
  private skillSpikeFx: string | null = null;
  private readonly onlineSkillTicks = new Map<number,number>();

  private beginEffects(): void {
    this.nextFx.clear();
    this.incomingTrail.clear();
    this.trailOwner = null;
    this.skillSpikeFx = null;
    this.onlineSkillTicks.clear();
  }

  private nextContact(kind: 'spike'|'set'|'serve'|'receive'|'block'|'net', id?:string|null, opponent?:string|null, passive?:PlayerEntity) {
    // A passive signature is visual only. Only actual skill contacts can trigger a clash.
    const accent = passive && passive.data.skill.trigger === kind && getPlayerSkillMode(passive) === 'passive'
      ? passive.data.id : null;
    this.splitTrail();
    this.trailOwner = id ?? accent;
    this.skillSpikeFx = kind === 'spike' ? id ?? null : null;
    this.nextFx.emit(kind, this.ball, this.trailOwner, id ? opponent : null, !id && !!accent);
  }

  private setupServePositions(): void {
    this.beginEffects();
    this.rules = resetRallyTouches(this.rules);
    this.rallyPhase = 'serve_ready';
    this.serveState = 'SERVE_POSITIONING';
    this.serveRecoveryTimer = 0;
    this.serveRecoveryPlayerId = null;
    this.phaseTimer = CONFIG.serveZone.positioningDurationSec;
    this.aiServeTimer = CONFIG.ai.difficulties[this.difficulty].aiServeDelay;
    this.serveTossElapsed = 0;
    this.serveTossIdealTime = CONFIG.serves.standing.idealContactTime;
    this.serveTossDuration = this.serveTossIdealTime * 2;
    this.serveTossMaxTimeout = 2.8;
    this.serveSkillEnhanced = false;
    this.activeServeType = 'standing';
    this.stats.currentRallyTouches = 0;
    this.sound.resetRallyEscalation();
    this.resetCinematicState();
    this.rallyHighlightPending = null;
    this.replayTriggerDelay = 0;
    this.replayBuffer.clear();
    this.resetBallTrail();
    this.ai.reset();

    const server = this.getCurrentServer();

    for (const p of this.players) {
      const homeX = CONFIG.formation[p.data.team][p.data.role];
      p.x = homeX;
      p.y = CONFIG.court.floorY;
      p.prevX = homeX;
      p.prevY = CONFIG.court.floorY;
      p.vx = 0;
      p.vy = 0;
      p.grounded = true;
      p.facing = p.data.team === 'left' ? 1 : -1;
      p.actionCooldown = 0;
      p.aiDiveCooldown = 0;
      p.staggerTimer = 0;
      p.jumpBufferTimer = 0;
      p.actionBufferTimer = 0;
      p.coyoteTimer = 0;
      p.animLockTimer = 0;
      p.lockedPose = null;
      p.spikePhase = 'none';
      p.spikePhaseTimer = 0;
      p.spikeWindowPhase = 'none';
      p.spikeWindowTimer = 0;
      p.rig.strikeTarget = undefined;
      p.spikeContactApplied = false;
      p.spikeDesiredAttackType = null;
      p.spikeVariant = null;
      p.spikeInputLocked = false;
      p.spikeDirHoldNorm = 0;
      p.spikeForcedGrade = null;
      p.actionAnimKind = 'none';
      p.actionAnimPhase = 'none';
      p.actionAnimTimer = 0;
      p.activeAttackType = null;
      p.blockingActiveTimer = 0;
      p.aiState = 'Idle';
      p.aiDuty = 'SUPPORT';
      p.aiAssigned = false;
      p.aiSepBias = 0;
      p.pendingActionIntent = null;
      p.pendingActionTimer = 0;
      p.pendingServeType = null;
      p.approachStage = 'IDLE';
      p.approachStageTimer = 0;
      p.approachMomentum = 0;
      p.jumpTakeoffBoost = 0;
      p.landingRecoveryTimer = 0;
      p.jumpHeldThisJump = false;
      restoreBetweenRallyStamina(p);
      p.rig.expression = 'focused';
      p.rig.expressionTimer = 0.5;
    }

    // Flush any queued edge inputs from the previous point so nothing leaks into serve_ready
    this.queuedJumpPress = false;
    this.queuedActionPress = false;
    this.queuedSkillPress = false;
    this.queuedSpikePress = false;
    this.queuedRcvPress = false;
    this.queuedSlidePress = false;
    this.queuedBlockPress = false;
    this.queuedFeintPress = false;
    this.serveChargeMeter = 0;
    this.serveChargeType = null;
    this.approachRingX = null;
    this.lastBallSpeedKmh = null;
    this.lastBallSpeedMps = null;

    const bounds = getServeZoneBounds(server.data.team);
    server.x = bounds.entryX;
    server.prevX = server.x;
    server.facing = server.data.team === 'left' ? 1 : -1;

    this.ball = createBallEntity(server.x + server.facing * 24, server.y - 58);
    this.attachBallToServer(server);
    this.prediction = predictBallTrajectory(this.ball);
    this.events.emit('onRallyStart', {
      servingTeam: this.rules.servingTeam,
      serverId: server.data.id,
      leftScore: this.rules.leftScore,
      rightScore: this.rules.rightScore,
    });
  }

  private attachBallToServer(server: PlayerEntity): void {
    const hs = server.data.heightScale;
    this.ball.active = false;
    this.ball.inPlay = false;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.spin = 0;
    this.ball.isFloatServe = false;
    this.ball.isServeBall = false;
    this.ball.isSkyballServe = false;
    this.ball.isThunderSpike = false;
    this.ball.thunderPierceActive = false;
    this.ball.isTopspinFeint = false;
    this.ball.zapZapTossActive = false;
    this.ball.trailVfxId = null;
    this.ball.sweetSpotActive = false;
    this.ball.slidingPiercePower = 0;
    this.ball.shieldDamageMult = 1;
    this.ball.contactLockTimer = 0;
    this.ball.x = server.x + server.facing * 24 * hs;
    this.ball.y = server.y - 58 * hs;
    this.ball.prevX = this.ball.x;
    this.ball.prevY = this.ball.y;
    this.resetBallTrail();
  }

  // === FIXED TIMESTEP 60HZ SIMULATION ===

  private updateFixed(dt: number): void {
    const isSkillPreview = this.debugEnabled && this.previewSkillId !== null;
    const fxDt = isSkillPreview ? dt * this.previewSpeedScale : dt;
    const replay=this.replayBuffer.getCurrentFrame();
    this.courtRenderer.setQualityPreset(this.effects.getQualityPreset());
    this.courtRenderer.setBallTracking(
      replay ? replay.ballX : this.ball.x,
      replay ? replay.ballY : this.ball.y
    );
    const leftLead = this.leftTeamRoster[0];
    const rightLead = this.rightTeamRoster[0];
    if (leftLead && rightLead) {
      this.courtRenderer.setTeamColors(leftLead.jerseyBase, rightLead.jerseyBase);
    }
    this.courtRenderer.replayAtmosphere=replay?.atmosphere??null;
    if(replay){
      const stamp=replay.atmosphere;
      this.sound.replaySound(true,stamp.serial!==this.lastReplayCue&&stamp.age<.045?stamp.cue:undefined,replay.ballX);
      this.lastReplayCue=stamp.serial;
    }else{this.lastReplayCue=-1;this.sound.replaySound(false)}
    this.courtRenderer.update(fxDt);
    this.nextFx.step(fxDt);
    this.incomingTrail.step(fxDt);
    this.effects.update(fxDt);
    tickTeamShieldTimers(this.teamShield, dt);
    tickTeamFever(this.teamFever, dt);
    stepDirectionalImpact(this.directionalImpact, dt);
    // Fade & sample crisp ascending Boom Jump afterimages
    for (let i = this.boomAfterimages.length - 1; i >= 0; i--) {
      this.boomAfterimages[i].alpha -= dt * 2.8;
      if (this.boomAfterimages[i].alpha <= 0.02) {
        this.boomAfterimages.splice(i, 1);
      }
    }
    this.boomAfterimageSampleTimer = Math.max(0, this.boomAfterimageSampleTimer - dt);
    if (this.boomAfterimageSampleTimer <= 0 && this.rallyPhase === 'rally') {
      for (const p of this.players) {
        const isBoomAscent = !p.grounded && p.jumpChargePeakBoom && p.vy < -140;
        const isFastSlide = p.grounded && p.lockedPose === 'dive' && Math.abs(p.vx) > 210;
        if (isBoomAscent || isFastSlide) {
          this.boomAfterimages.push({
            data: p.data,
            x: p.x,
            y: p.y,
            facing: p.facing,
            pose: { ...p.rig.blendPose },
            alpha: isFastSlide ? 0.42 : 0.46,
          });
          if (this.boomAfterimages.length > 6) this.boomAfterimages.shift();
          this.boomAfterimageSampleTimer = isFastSlide ? 0.042 : 0.048;
          break;
        }
      }
    }
    if (this.rallyPhase === 'rally' || this.rallyPhase === 'serve_ready') {
      const leftFever = getTeamFeverBonuses(this.teamFever, 'left');
      if (leftFever.shieldRegenPerSec > 0 && this.teamShield.left > 0 && this.teamShield.left < this.teamShield.maxLeft) {
        this.teamShield.left = Math.min(this.teamShield.maxLeft, this.teamShield.left + leftFever.shieldRegenPerSec * dt);
      }
      const rightFever = getTeamFeverBonuses(this.teamFever, 'right');
      if (rightFever.shieldRegenPerSec > 0 && this.teamShield.right > 0 && this.teamShield.right < this.teamShield.maxRight) {
        this.teamShield.right = Math.min(this.teamShield.maxRight, this.teamShield.right + rightFever.shieldRegenPerSec * dt);
      }
    }
    this.characteristics.tickCharacteristics(dt, this.rallyPhase === 'rally');

    if (this.shakeTrauma > 0) {
      this.shakeTrauma = Math.max(0, this.shakeTrauma - CONFIG.juice.shakeDecay * dt);
    }

    if (this.camRollTimer > 0) {
      this.camRollTimer = Math.max(0, this.camRollTimer - dt);
      const rollFrac = this.camRollTimer / Math.max(0.01, this.camRollDuration);
      this.camRollDeg = this.camRollStartDeg * rollFrac * rollFrac;
    } else {
      this.camRollDeg = 0;
    }

    if (this.spikeZoomTimer > 0) {
      this.spikeZoomTimer = Math.max(0, this.spikeZoomTimer - dt);
      if (this.spikeZoomTimer === 0) {
        this.skillZoomBoost = 0;
      }
    }

    if (this.skillImpactSnapTimer > 0) {
      this.skillImpactSnapTimer = Math.max(0, this.skillImpactSnapTimer - dt);
    }

    if (this.skillCinemaTimer > 0) {
      this.skillCinemaTimer = Math.max(0, this.skillCinemaTimer - dt);
    }
    const targetDim = this.skillCinemaTimer > 0 ? this.skillDimTarget : 0;
    {
      // Smooth 0.05s fade-in and 0.20s fade-out of court background dim (0.12..0.22 max)
      if (targetDim > this.skillDimAlpha) {
        const step = (VFX_COURT_DIM_MAX_ALPHA / Math.max(0.01, VFX_COURT_DIM_IN_SEC)) * dt;
        this.skillDimAlpha = Math.min(targetDim, this.skillDimAlpha + step);
      } else if (targetDim < this.skillDimAlpha) {
        const step = (VFX_COURT_DIM_MAX_ALPHA / Math.max(0.01, VFX_COURT_DIM_OUT_SEC)) * dt;
        this.skillDimAlpha = Math.max(targetDim, this.skillDimAlpha - step);
      }
    }

    if (this.lastTimingTimer > 0) {
      this.lastTimingTimer = Math.max(0, this.lastTimingTimer - dt);
      if (this.lastTimingTimer === 0) {
        this.lastTimingGrade = null;
        this.lastTimingLabel = null;
      }
    }

    if (this.specialBanner.active) {
      this.specialBanner.timer -= dt;
      if (this.specialBanner.timer <= 0) {
        this.specialBanner.active = false;
      }
    }

    // Smooth cinema letterbox envelope during Perfect Spike slow-mo, skill cinematics & highlight replays
    const wantCinema =
      this.slowMoTimer > 0.03 || this.skillCinemaTimer > 0.04 || this.replayBuffer.isPlaying() ? 1 : 0;
    this.cinemaBarAmount += (wantCinema - this.cinemaBarAmount) * (1 - Math.exp(-10 * dt));

    // Advance diagonal anime point-transition curtain wipe
    if (this.pointWipe.active) {
      this.pointWipe.elapsed += dt;
      const frac = this.pointWipe.elapsed / this.pointWipe.duration;
      if (!this.pointWipe.midpointFired && frac >= 0.5) {
        this.pointWipe.midpointFired = true;
        this.bannerText = null;
        this.bannerSubtext = null;
        this.setupServePositions();
        this.emitHud(true);
      }
      if (frac >= 1) {
        this.pointWipe.active = false;
      }
    }

    // Smooth camera tracking update (always ticks in real dt for silky framing)
    this.updateCameraTracking(dt);

    // Elastic net rebound spring
    const netForce = -this.netFlex * 180 - this.netFlexVel * 14;
    this.netFlexVel += netForce * dt;
    this.netFlex += this.netFlexVel * dt;

    if (this.ball.hitFlash > 0) {
      this.ball.hitFlash = Math.max(0, this.ball.hitFlash - dt);
    }

    if (
      this.screen === 'title' ||
      this.screen === 'select' ||
      this.screen === 'recruit' ||
      this.screen === 'collection' ||
      this.screen === 'story' ||
      this.screen === 'story_dialogue' ||
      this.screen === 'tournament' ||
      this.screen === 'training' ||
      this.screen === 'team' ||
      this.screen === 'settings' ||
      this.screen === 'online_lobby'
    ) {
      this.titleTime += dt;
      this.ball.x = 345;
      this.ball.y = 406 + Math.sin(this.titleTime * 2.6) * 7;
      this.ball.rotation += dt * 0.9;
      for (const p of this.players) {
        updatePlayerRig(p, dt);
      }
      return;
    }

    if (this.screen === 'gameover') {
      this.syncCourtMatchBoard();
      for (const p of this.players) {
        const won = this.mode === 'training' ? p.data.team === 'left' : p.data.team === this.rules.winner;
        p.lockedPose = won ? 'win' : 'lose';
        p.animLockTimer = 1;
        p.rig.expression = won ? 'happy' : 'shocked';
        updatePlayerRig(p, dt);
      }
      return;
    }

    // Online authoritative match: forward inputs & interpolate server snapshots (zero local physics drift)
    if (this.mode === 'online' && this.onlineClient && this.screen === 'playing') {
      this.updateOnlineFixed(dt);
      return;
    }

    // F3 Skill VFX Repeated Preview Mode (non-destructive: leaves match rules/AI/hitboxes untouched)
    if (this.debugEnabled && this.previewSkillId) {
      this.updateSkillPreview(dt * this.previewSpeedScale);
      return;
    }

    if (this.screen === 'playing' && !this.pointWipe.active) {
      this.matchElapsedSec += dt;
    }
    this.syncCourtMatchBoard();

    // Capture previous physics coordinates for smooth sub-frame render interpolation (anti-jitter)
    for (const p of this.players) {
      p.prevX = p.x;
      p.prevY = p.y;
    }
    this.ball.prevX = this.ball.x;
    this.ball.prevY = this.ball.y;

    this.sound.setCameraFocusX(this.camFocusX);

    // Hit-stop freezes simulation physics briefly on standout hits while camera shake & flash render!
    // Continue recording/buffering human inputs during hit-stop so presses are never dropped.
    if (this.hitstopTimer > 0) {
      const humanDuringHitstop = this.players.find((p) => p.data.isHuman);
      if (humanDuringHitstop) {
        if (this.queuedJumpPress) {
          humanDuringHitstop.jumpBufferTimer = Math.max(
            humanDuringHitstop.jumpBufferTimer,
            CONFIG.physics.jumpBufferTime
          );
        }
        if (
          this.queuedActionPress ||
          this.queuedSpikePress ||
          this.queuedRcvPress ||
          this.queuedSlidePress ||
          this.queuedBlockPress ||
          this.queuedFeintPress
        ) {
          humanDuringHitstop.actionBufferTimer = Math.max(
            humanDuringHitstop.actionBufferTimer,
            CONFIG.physics.actionBufferTime
          );
        }
      }
      if (!this.wasHitStopActive) {
        this.wasHitStopActive = true;
        this.sound.onHitStopStart(this.hitstopTimer);
      }
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      if (this.hitstopTimer <= 0 && this.wasHitStopActive) {
        this.wasHitStopActive = false;
        this.sound.onHitStopEnd();
      }
      return;
    } else if (this.wasHitStopActive) {
      this.wasHitStopActive = false;
      this.sound.onHitStopEnd();
    }
    this.simulationTick += 1;

    // Fire queued skill aftermath cue cleanly right after hit-stop/impact resolves
    if (this.pendingSkillAftermathTimer > 0) {
      this.pendingSkillAftermathTimer = Math.max(0, this.pendingSkillAftermathTimer - dt);
      if (this.pendingSkillAftermathTimer <= 0 && this.pendingSkillAftermathMeta) {
        const meta = this.pendingSkillAftermathMeta;
        this.pendingSkillAftermathMeta = null;
        this.sound.playSkillStage('aftermath', {
          characterId: meta.characterId,
          skillId: meta.skillId,
          rarity: meta.rarity,
          worldX: meta.worldX,
        });
      }
    }

    // Periodic skill charge aura particles on armed/active players during live rally
    this.skillChargeEmitTimer -= dt;
    if (this.skillChargeEmitTimer <= 0) {
      this.skillChargeEmitTimer = 0.075;
      for (let i = 0; i < this.players.length; i++) {
        const p = this.players[i];
      }
    }

    // Micro slow-motion scaling with smooth ease-out recovery for Perfect Spikes / Skills / Power Serves
    if ((this.ball.floorSquashTimer ?? 0) > 0) {
      this.ball.floorSquashTimer = Math.max(0, (this.ball.floorSquashTimer ?? 0) - dt);
    }
    let simDt = dt;
    if (this.cinematicSlamSlowMoTimer > 0) {
      // Crisp pre-floor 0.3x Slow-Motion (0.25s) strictly on Match Point or >150 km/h super spikes
      simDt = dt * 0.3;
      this.cinematicSlamSlowMoTimer = Math.max(0, this.cinematicSlamSlowMoTimer - dt);
    } else if (this.slowMoTimer > 0) {
      const slowScale = computeSlowMoTimeScale(
        this.slowMoTimer,
        this.slowMoTotalDuration,
        CONFIG.juice.specialSlowMoScale
      );
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      simDt = dt * slowScale;
    }

    const input = this.readInput(dt);
    const human = this.players.find((p) => p.data.isHuman)!;
    const server = this.getCurrentServer();

    // === TRAINING MODE DEDICATED DRILL LOOP ===
    if (this.mode === 'training' && this.trainingState) {
      this.updateTrainingMode(simDt, dt, input, human);
      return;
    }

    // === 6-STEP INTERACTIVE TUTORIAL LOOP ===
    if (this.tutorialSession) {
      this.updateTutorialMode(simDt, dt, input, human);
      return;
    }

    if (this.rallyPhase === 'point_scored') {
      // Short slow-motion highlight replay for standout points (Space or J skips instantly!)
      if (this.replayBuffer.isPlaying()) {
        if (input.jumpJustPressed || input.actionJustPressed) {
          this.replayBuffer.stopPlayback();
          this.phaseTimer = Math.min(this.phaseTimer, 0.25);
          this.emitHud(true);
        } else {
          const stillPlaying = this.replayBuffer.stepPlayback(dt);
          if (!stillPlaying) {
            this.phaseTimer = Math.min(this.phaseTimer, 0.35);
            this.emitHud(true);
          }
          return;
        }
      } else if (this.rallyHighlightPending && this.replayTriggerDelay > 0) {
        this.replayTriggerDelay -= dt;
        if (this.replayTriggerDelay <= 0) {
          const hl = this.rallyHighlightPending;
          this.rallyHighlightPending = null;
          if (
            this.replayBuffer.startPlayback(
              CONFIG.juice.replayClipFrames,
              CONFIG.juice.replaySpeed,
              hl.label,
              hl.focusX,
              hl.focusY
            )
          ) {
            this.replayRigs = Array.from({ length: 6 }, () => createInitialRig(0));
            this.emitHud(true);
            return;
          }
        }
      }

      this.phaseTimer -= dt;
      if (this.ball.active) {
        const res = stepBallPhysics(this.ball, simDt);
        if (this.ball.postPointBlastBounce) {
          if (res.hitFloor) {
            const impactVy = Math.abs(this.ball.vy);
            if (impactVy > 90) {
              this.sound.playFloorBounce(Math.min(0.95, impactVy / 1050), this.ball.x, true);
              this.effects.spawnFloorInteraction(this.ball.x, CONFIG.court.floorY, 'step_turn', this.ball.vx * 0.4, 0.7);
            }
            const sign = this.ball.vx >= 0 ? 1 : -1;
            this.ball.vx = sign * Math.max(460, Math.abs(this.ball.vx) * 0.88);
            this.ball.vy = -Math.max(420, impactVy * 0.68);
          }
          if (
            this.ball.x < -160 ||
            this.ball.x > CONFIG.canvas.width + 160 ||
            this.ball.y < -200
          ) {
            this.ball.active = false;
            this.ball.postPointBlastBounce = false;
          }
        } else if (res.hitFloor) {
          const bounceVy = Math.abs(this.ball.vy);
          if (bounceVy > 75) {
            // Decaying realistic hardwood bounce sound as the ball hops across the gym floor
            this.sound.playFloorBounce(Math.max(0.18, Math.min(0.75, bounceVy / 920)), this.ball.x, true);
          }
          this.ball.vy = -bounceVy * 0.56;
          this.ball.vx *= 0.86;
          if (Math.abs(this.ball.vy) < 42) {
            this.ball.vy = 0;
            this.ball.vx *= 0.9;
          }
        }
      }
      for (const p of this.players) {
        p.vx *= 0.85;
        this.tickPlayerTimers(p, dt);
        if (!p.grounded || p.approachStage === 'LANDING_RECOVERY' || p.approachStage === 'PLANT_STEP') {
          stepApproachAndJumpState(p, {
            moveDir: 0,
            jumpJustPressed: false,
            jumpHeld: false,
            dt,
          });
        }
        this.integratePlayerVertical(p, dt);
        updatePlayerRig(p, dt);
      }
      if (this.phaseTimer <= 0 && !this.pointWipe.active) {
        if (this.rules.winner !== null) {
          this.bannerText = null;
          this.bannerSubtext = null;
          this.finalizeMvp();
          this.screen = 'gameover';
          this.rallyPhase = 'match_over';
          this.syncAudioAtmosphere();
          this.sound.playMatchEnd(this.rules.winner === 'left');
          this.sound.resultVoice(this.rules.winner);
          this.emitHud(true);
        } else {
          // Trigger crisp diagonal anime point-transition curtain wipe
          this.pointWipe.active = true;
          this.pointWipe.elapsed = 0;
          this.pointWipe.duration = CONFIG.juice.pointWipeDuration;
          this.pointWipe.midpointFired = false;
          this.pointWipe.teamColor = this.rules.lastPointWinner === 'left' ? '#FF7A59' : '#4E72C4';
        }
      }
      this.emitHud(false);
      return;
    }

    // Discard gameplay inputs while the diagonal point-transition curtain is wiping
    if (this.pointWipe.active) {
      this.queuedJumpPress = false;
      this.queuedActionPress = false;
      this.queuedSkillPress = false;
      for (const p of this.players) {
        updatePlayerRig(p, dt);
      }
      this.emitHud(false);
      return;
    }

    // === SERVE PHASES ===
    if (this.rallyPhase === 'serve_ready' || this.rallyPhase === 'serve_tossed') {
      for (const p of this.players) {
        this.tickPlayerTimers(p, simDt);
        tickCharacterTimersAndStamina(p, simDt, false);
      }
      this.updateServePhase(simDt, input, human, server);
      for (const p of this.players) {
        updatePlayerRig(p, simDt);
      }
      this.emitHud(false);
      return;
    }

    // Tick stamina & skill timers during active rally
    for (const p of this.players) {
      tickCharacterTimersAndStamina(p, simDt, true);
    }

    // === ACTIVE RALLY ===
    if (this.serveState === 'SERVE_RECOVERY') {
      this.serveRecoveryTimer = Math.max(0, this.serveRecoveryTimer - simDt);
      const recPlayer = this.players.find((p) => p.data.id === this.serveRecoveryPlayerId);
      if (this.serveRecoveryTimer <= 0 && (!recPlayer || recPlayer.grounded)) {
        this.serveState = 'NORMAL_GAMEPLAY';
        this.serveRecoveryPlayerId = null;
      }
    }

    this.prediction = predictBallTrajectory(this.ball);
    this.ai.assignTeamResponders(
      this.players,
      this.ball,
      this.prediction,
      this.rules,
      this.difficulty,
      simDt
    );

    // 1. Update player movement + jump + action intents/swings FIRST
    this.updateHumanPlayer(human, input, simDt);

    for (const p of this.players) {
      if (p.data.isHuman) continue;
      if (this.serveState === 'SERVE_RECOVERY' && p.data.id === this.serveRecoveryPlayerId) {
        this.updateServeRecoveryAI(p, simDt);
      } else {
        this.updateAIPlayer(p, simDt);
      }
    }

    // 2. Update ALL skeletal rigs BEFORE ball collision so hitboxes match exact rendered joints
    for (const p of this.players) {
      updatePlayerRig(p, simDt);
    }

    // 3. Step ball physics in substeps & test swept active hitboxes at exact current coordinates
    const prevBallX = this.ball.x;
    const ballStep = stepBallPhysics(this.ball, simDt, this.players, {
      hitboxScale: this.hitboxScale,
      humanLeniency: this.getEffectiveHumanLeniency(),
      enableHitContacts: true,
    });
    this.updateBallTrail();

    const netX = CONFIG.court.netX;
    if (this.mode !== 'training' && this.rallyPhase === 'rally' && !ballStep.hitNet) {
      // Only decay rallyBreakCount on net clear if the team still has active shield (> 0);
      // when broken at 0 shield, consecutive breaks must escalate Tier 1 -> Tier 2 -> Tier 3.
      if (
        this.ball.lastTouchTeam === 'left' &&
        prevBallX < netX &&
        this.ball.x >= netX &&
        this.teamShield.left > 0
      ) {
        reduceRallyBreakCountOnNetClear(this.teamShield, 'left');
      } else if (
        this.ball.lastTouchTeam === 'right' &&
        prevBallX > netX &&
        this.ball.x <= netX &&
        this.teamShield.right > 0
      ) {
        reduceRallyBreakCountOnNetClear(this.teamShield, 'right');
      }
    }

    // Subtle wind wisps while a Float Serve flutters in mid-air (seeded RNG)
    if (this.ball.isFloatServe && this.effects.nextRandom() < 0.35) {
      this.effects.spawnFloatWisp(this.ball.x, this.ball.y, this.ball.vx, this.ball.vy);
    }

    // 4. Resolve swept hitbox contact if registered on this tick
    if (ballStep.contactHit && this.rallyPhase === 'rally') {
      this.handleSweptContactHit(ballStep.contactHit);
    } else if (ballStep.blockedByPlayer && this.rallyPhase === 'rally') {
      this.applyBlockImpact(ballStep.blockedByPlayer);
    }

    if (ballStep.hitNet) {
      if (ballStep.netImpactY <= CONFIG.court.netTopY + 14) {
        // Grazing top tape -> realistic crisp net-cord whip & rustle
        this.sound.playNetCordBrush(CONFIG.court.netX);
      } else {
        this.sound.playNetHit(CONFIG.court.netX);
      }
      const pushDir = this.ball.vx >= 0 ? 1 : -1;
      this.ball.straightFlightActive = false;
      this.ball.straightFlightOrigTeam = null;
      this.netFlexVel += pushDir * 195;
      this.nextContact('net');
      this.effects.spawnImpactBurst(CONFIG.court.netX, ballStep.netImpactY, 'BAD', false, 0.7);
      this.effects.spawnNetHitEventVfx(CONFIG.court.netX, ballStep.netImpactY, pushDir);
    }

    // Anti-stall guard: prevent ball from balancing infinitely on top of the net tape
    if (
      this.ball.active &&
      this.ball.y < CONFIG.court.floorY - 35 &&
      Math.hypot(this.ball.vx, this.ball.vy) < 12
    ) {
      const nudgeDir = this.ball.x <= CONFIG.court.netX ? -1 : 1;
      this.ball.vx += nudgeDir * 55;
      this.ball.vy += 30;
    }

    // Record zero-GC replay ring frame during live rallies (non-training)
    if (this.mode !== 'training') {
      this.replayBuffer.record(
        this.ball.x,
        this.ball.y,
        this.ball.rotation,
        this.ball.active,
        this.ball.hitFlash,
        this.netFlex,
        this.players,
        this.courtRenderer.atmosphere
      );
    }

    // Pre-floor 0.3x micro slow-mo (0.25s) right before impact on Match Point or >150 km/h super spike
    if (
      this.pendingPreFloorSlowMo &&
      this.rallyPhase === 'rally' &&
      this.ball.active &&
      this.ball.vy > 220 &&
      this.ball.y >= CONFIG.court.floorY - 130
    ) {
      this.cinematicSlamSlowMoTimer = 0.25;
      this.pendingPreFloorSlowMo = false;
    }

    if (ballStep.hitFloor && this.rallyPhase === 'rally') {
      const preImpactVx = this.ball.vx;
      const preImpactVy = this.ball.vy;
      const hitSpeed = Math.hypot(preImpactVx, preImpactVy);
      const isShutDownSlam = Boolean(this.ball.lastActionWasShutDownBlock);
      this.pendingPreFloorSlowMo = false;
      this.cinematicSlamSlowMoTimer = 0;
      const landedInBounds =
        this.ball.x >= CONFIG.court.leftBoundX && this.ball.x <= CONFIG.court.rightBoundX;
      this.sound.playFloorBounce(Math.min(1, hitSpeed / 1200), this.ball.x, landedInBounds);
      if (!landedInBounds) {
        this.sound.playBallOut(this.ball.x);
      }

      const slamTier: 'normal' | 'heavy' | 'skill' =
        this.ball.lastSkillId !== null ||
        this.ball.isThunderSpike ||
        hitSpeed >= CONFIG.juice.floorSlam.heavyMaxSpeed
          ? 'skill'
          : isShutDownSlam || hitSpeed >= CONFIG.juice.floorSlam.normalMaxSpeed
            ? 'heavy'
            : 'normal';

      // Beat 2 (BOOM!): 2-frame Ball Floor Squash + Floor Crack + horizontal dust + vertical directional kick!
      this.ball.floorSquashTimer = slamTier === 'normal' ? 0.024 : 0.036;
      this.nextFx.emit('floor',{x:this.ball.x,y:CONFIG.court.floorY,vx:0,vy:0},this.trailOwner);
      this.effects.spawnFloorSlam(
        this.ball.x,
        CONFIG.court.floorY,
        slamTier,
        this.ball.lastSkillColor ?? (isShutDownSlam ? '#6EC6FF' : '#FFF8E0')
      );
      if (slamTier === 'heavy' || slamTier === 'skill') {
        triggerDirectionalImpact(
          this.directionalImpact,
          0,
          1,
          (slamTier === 'skill' ? 18 : 13) * this.shakeScale,
          slamTier === 'skill' ? 0.055 : 0.035,
          this.ball.x,
          CONFIG.court.floorY - 24
        );
      }
      this.hitstopTimer = Math.max(
        this.hitstopTimer,
        Math.min(0.06, CONFIG.juice.floorSlam.hitstopSec[slamTier] * 0.65 * this.hitstopScale)
      );
      this.addTrauma(
        CONFIG.juice.floorSlamShakeTrauma *
          (slamTier === 'skill' ? 1.55 : slamTier === 'heavy' ? 1.25 : 0.85) *
          this.shakeScale
      );
      const rollDeg = CONFIG.juice.floorSlam.cameraRollDeg[slamTier] * this.shakeScale;
      if (rollDeg > 0) {
        const rollDir = this.ball.x >= CONFIG.court.netX ? 1 : -1;
        this.camRollStartDeg = rollDir * rollDeg;
        this.camRollDeg = this.camRollStartDeg;
        this.camRollDuration = CONFIG.juice.floorSlam.rollRecoverSec;
        this.camRollTimer = this.camRollDuration;
      }
      const zoomPunch = CONFIG.juice.floorSlam.zoomPunch[slamTier];
      if (zoomPunch > 0) {
        this.skillZoomBoost = Math.max(this.skillZoomBoost, zoomPunch);
        this.spikeZoomTimer = Math.max(this.spikeZoomTimer, 0.28);
        this.camFocusX = this.ball.x;
        this.camFocusY = CONFIG.court.floorY - 40;
      }

      // Serve Ace check: serve landed cleanly in opponent's court without being touched!
      const isAce =
        this.ball.isServeBall &&
        this.ball.lastTouchTeam !== null &&
        ((this.ball.lastTouchTeam === 'left' &&
          this.ball.x >= CONFIG.court.netX &&
          this.ball.x <= CONFIG.court.rightBoundX) ||
          (this.ball.lastTouchTeam === 'right' &&
            this.ball.x <= CONFIG.court.netX &&
            this.ball.x >= CONFIG.court.leftBoundX));

      const outcome = resolveFloorLanding(this.rules, this.ball.x, this.ball.lastTouchTeam);
      if (
        this.ball.x >= CONFIG.court.leftBoundX &&
        this.ball.x <= CONFIG.court.rightBoundX
      ) {
        const landedSide: TeamSide = this.ball.x < CONFIG.court.netX ? 'left' : 'right';
        this.ai.recordFloorMiss(landedSide, this.ball, this.players, this.rules);
      }
      this.rules = outcome.state;
      const lastHitter = this.players.find((p) => p.data.id === this.ball.lastTouchPlayerId);
      if (lastHitter && lastHitter.data.team === outcome.pointWinner) {
        this.recordContribution(lastHitter, 'point', 1);
      }
      if (isAce) {
        if (outcome.pointWinner === 'left') this.stats.aces += 1;
        if (lastHitter) {
          this.recordContribution(lastHitter, 'ace', 1);
          this.triggerSpecialBanner(lastHitter, 'SERVE ACE!', '#FFD447');
        }
        this.rallyHighlightPending = {
          label: 'SERVE ACE REPLAY',
          focusX: this.ball.x,
          focusY: CONFIG.court.floorY - 90,
        };
        this.effects.spawnImpactBurst(this.ball.x, CONFIG.court.floorY - 12, 'ACE', true, 1.15);
        this.effects.spawnCallout('SERVE ACE!', this.ball.x, CONFIG.court.floorY - 65, '#FFD447', 1.2);
      }
      this.onPointConcluded(outcome.pointWinner, outcome.reason, isAce);
      if (slamTier === 'heavy' || slamTier === 'skill') {
        // Sharp V-Bounce (0.88–0.92 restitution): rockets up toward the ceiling / stands after 2-frame squash!
        const vRestitution = slamTier === 'skill' ? 0.92 : 0.88;
        this.ball.postPointBlastBounce = true;
        this.ball.straightFlightActive = false;
        this.ball.lastActionWasShutDownBlock = false;
        const bounceSign = preImpactVx >= 0 ? 1 : -1;
        this.ball.vx = bounceSign * Math.max(slamTier === 'skill' ? 760 : 600, Math.abs(preImpactVx) * 0.82);
        this.ball.vy = -Math.max(slamTier === 'skill' ? 980 : 820, Math.abs(preImpactVy) * vRestitution);
        this.ball.y = CONFIG.court.floorY - this.ball.radius - 2;
      } else {
        // Crisp live rebound bounce across the floor (0.86 restitution scaled cleanly)
        const bounceSign = preImpactVx >= 0 ? 1 : -1;
        this.ball.vx = bounceSign * Math.max(240, Math.abs(preImpactVx) * 0.78);
        this.ball.vy = -Math.max(400, Math.abs(preImpactVy) * CONFIG.physics.ballFloorBounceRestitution);
        this.ball.y = CONFIG.court.floorY - this.ball.radius - 1;
      }
      return;
    }

    this.emitHud(false);
  }

  private updateCameraTracking(dt: number): void {
    const W = CONFIG.canvas.width;
    const H = CONFIG.canvas.height;
    const state: CameraState = { x: this.camX, y: this.camY, zoom: this.camZoom };

    if (this.screen === 'playing' && this.replayBuffer.isPlaying()) {
      const focus = this.replayBuffer.getFocusPoint();
      const shot=this.replayBuffer.getCurrentFrame();
      const track=.48*Math.sin(Math.PI*this.replayBuffer.getProgress());
      const next = stepCamera(
        state,
        {
          mode: 'replay',
          viewportW: W,
          viewportH: H,
          ballX: this.ball.x,
          ballY: this.ball.y,
          ballVx: this.ball.vx,
          ballVy: this.ball.vy,
          ballLastActionWasSpike: this.ball.lastActionWasSpike,
          ballLastServeType: this.ball.lastServeType,
          focusX: focus.x+((shot?.ballX??focus.x)-focus.x)*track,
          focusY: focus.y+((shot?.ballY??focus.y)-focus.y)*track,
        },
        dt
      );
      this.camX = next.x;
      this.camY = next.y;
      this.camZoom = next.zoom;
      return;
    }

    if (
      this.screen === 'playing' &&
      (this.rallyPhase === 'serve_ready' ||
        this.rallyPhase === 'serve_tossed' ||
        isPreContactServeState(this.serveState))
    ) {
      const server = this.getCurrentServer();
      const next = stepCamera(
        state,
        {
          mode: 'serve',
          viewportW: W,
          viewportH: H,
          ballX: this.ball.x,
          ballY: this.ball.y,
          ballVx: this.ball.vx,
          ballVy: this.ball.vy,
          ballLastActionWasSpike: this.ball.lastActionWasSpike,
          ballLastServeType: this.ball.lastServeType,
          serverTeam: server.data.team,
          serverX: server.x,
          serveState: this.serveState,
          isServeTossed: this.rallyPhase === 'serve_tossed',
        },
        dt
      );
      this.camX = next.x;
      this.camY = next.y;
      this.camZoom = next.zoom;
      return;
    }

    if (this.screen === 'playing' && this.rallyPhase === 'rally') {
      let airborneJumperCount = 0;
      let highestJumperY: number = CONFIG.court.floorY;
      for (let i = 0; i < this.players.length; i++) {
        const p = this.players[i];
        if (!p.grounded) {
          airborneJumperCount += 1;
          if (p.y < highestJumperY) highestJumperY = p.y;
        }
      }
      const next = stepCamera(
        state,
        {
          mode: 'rally',
          viewportW: W,
          viewportH: H,
          ballX: this.ball.x,
          ballY: this.ball.y,
          ballVx: this.ball.vx,
          ballVy: this.ball.vy,
          ballLastActionWasSpike: this.ball.lastActionWasSpike,
          ballLastServeType: this.ball.lastServeType,
          spikeZoomActive: this.spikeZoomTimer > 0 || this.slowMoTimer > 0,
          skillZoomBoost: this.skillZoomBoost,
          focusX: this.camFocusX,
          focusY: this.camFocusY,
          airborneJumperCount,
          highestJumperY,
        },
        dt
      );
      this.camX = next.x;
      this.camY = next.y;
      this.camZoom = next.zoom;
      return;
    }

    if (this.debugEnabled && this.previewSkillId) {
      const next = stepCamera(
        state,
        {
          mode: 'preview',
          viewportW: W,
          viewportH: H,
          ballX: this.previewBall.x,
          ballY: this.previewBall.y,
          ballVx: this.previewBall.vx,
          ballVy: this.previewBall.vy,
          ballLastActionWasSpike: false,
          ballLastServeType: null,
          previewActive: this.spikeZoomTimer > 0 || this.skillCinemaTimer > 0,
          skillZoomBoost: this.skillZoomBoost,
          focusX: this.camFocusX,
          focusY: this.camFocusY,
        },
        dt
      );
      this.camX = next.x;
      this.camY = next.y;
      this.camZoom = next.zoom;
      return;
    }

    const next = stepCamera(
      state,
      {
        mode: 'menu',
        viewportW: W,
        viewportH: H,
        ballX: this.ball.x,
        ballY: this.ball.y,
        ballVx: 0,
        ballVy: 0,
        ballLastActionWasSpike: false,
        ballLastServeType: null,
      },
      dt
    );
    this.camX = next.x;
    this.camY = next.y;
    this.camZoom = next.zoom;
  }

  // === SERVE SYSTEM (8-State Out-of-Bounds Flow: Positioning -> Ready -> Toss -> Approach -> Jump -> Contact -> Recovery -> Normal) ===

  private updateServeRecoveryAI(player: PlayerEntity, dt: number): void {
    this.tickPlayerTimers(player, dt);
    const homeX = CONFIG.formation[player.data.team][player.data.role];
    const diff = homeX - player.x;
    const moveDir = Math.abs(diff) > 12 ? (diff > 0 ? 1 : -1) : 0;
    stepServeMovement(player, moveDir, dt, 'recovery');
    this.integratePlayerVertical(player, dt);
    player.aiState = 'Recover';
  }

  private updateServePhase(
    dt: number,
    input: InputSnapshot,
    human: PlayerEntity,
    server: PlayerEntity
  ): void {
    const bounds = getServeZoneBounds(server.data.team);

    // Allow non-serving human to adjust defensive stance inside court while AI serves
    if (!server.data.isHuman) {
      this.movePlayerHorizontal(human, (input.right ? 1 : 0) - (input.left ? 1 : 0), dt, 1);
      this.integratePlayerVertical(human, dt);
    }

    // A2.8: Pre-position non-serving AI players into compact serve-receive formation before ball leaves server
    const receivingTeam: TeamSide = server.data.team === 'left' ? 'right' : 'left';
    for (const p of this.players) {
      if (p.data.isHuman || p.data.id === server.data.id) continue;
      const desiredX =
        p.data.team === receivingTeam
          ? this.ai.getServeReceiveFormationX(p)
          : this.ai.getHomeX(p);
      p.aiTargetX = desiredX;
      const dx = desiredX - p.x;
      const moveDir = Math.abs(dx) > 6 ? (dx > 0 ? 1 : -1) : 0;
      const prof = this.ai.getDifficultyProfile(p, this.difficulty);
      this.movePlayerHorizontal(p, moveDir, dt, prof.speedMultiplier);
      this.integratePlayerVertical(p, dt);
      p.aiState = moveDir !== 0 ? 'Recover' : 'Idle';
    }

    // 1. SERVE_POSITIONING -> step neatly to ready mark behind baseline
    if (this.serveState === 'SERVE_POSITIONING') {
      if (server.data.isHuman && input.skillJustPressed) {
        this.tryActivateSkill(server);
      }
      const delta = bounds.readyX - server.x;
      const stepDir = Math.abs(delta) > 5 ? (delta > 0 ? 1 : -1) : 0;
      stepServeMovement(server, stepDir, dt, 'positioning');
      this.integratePlayerVertical(server, dt);
      this.attachBallToServer(server);
      this.phaseTimer = Math.max(0, this.phaseTimer - dt);

      if (this.phaseTimer <= 0 && Math.abs(bounds.readyX - server.x) <= 8) {
        server.vx *= 0.35;
        this.serveState = 'SERVE_READY';
        this.phaseTimer = 0.08; // Brief anti-residual-tap guard
        this.emitHud(true);
      }
      return;
    }

    // 2. SERVE_READY -> server positioned strictly outside baseline; choose style & launch toss
    if (this.serveState === 'SERVE_READY') {
      this.phaseTimer = Math.max(0, this.phaseTimer - dt);

      if (server.data.isHuman) {
        if (input.skillJustPressed && canActivateSkill(server)) {
          this.tryActivateSkill(server);
        }
        const hasServeHold = hasCharacteristic(server, 'serve_hold_charge');
        if (hasServeHold) {
          this.characteristics.handleCharacteristicInput(server, input, dt);
        }
        const prepDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        stepServeMovement(server, prepDir, dt, 'ready_prep');
        this.integratePlayerVertical(server, dt);
        this.attachBallToServer(server);

        if (this.phaseTimer <= 0 && !this.pointWipe.active) {
          const mobileServeIntent = this.queuedMobileIntent;
          if (mobileServeIntent === 'serve_float') {
            this.queuedMobileIntent = null;
            this.serveChargeMeter = 0;
            this.serveChargeType = null;
            this.launchServeToss(server, 'float');
            return;
          }
          if (mobileServeIntent === 'serve_jump') {
            this.queuedMobileIntent = null;
            ensureCharState(server).flags.serveChargeCaptured = 0.85;
            this.serveChargeMeter = 0;
            this.serveChargeType = null;
            this.launchServeToss(server, 'power');
            return;
          }

          // SPIKE key (J / Space / Z) or FLOAT button on serve -> instant Float Serve!
          if (input.spikeJustPressed || (input.blockHeld && input.rcvJustPressed)) {
            this.queuedMobileIntent = null;
            this.serveChargeMeter = 0;
            this.serveChargeType = null;
            this.launchServeToss(server, 'float');
            return;
          }

          // RCV key (K / S / X / Down): Tap (<0.18s) = Standing Serve; Hold (>=0.18s) = Power Jump Toss bar
          if (input.rcvHeld) {
            const holdDur = input.rcvHoldDuration ?? 0;
            const charge = Math.max(0, Math.min(1, holdDur / 0.65));
            this.serveChargeMeter = charge;
            this.serveChargeType =
              holdDur >= 0.18 ? (charge >= 0.65 ? 'power' : 'jump') : 'standing';
          } else if (input.rcvJustReleased) {
            const holdDur = input.rcvHoldDuration ?? 0;
            const charge = Math.max(0, Math.min(1, holdDur / 0.65));
            this.serveChargeMeter = 0;
            this.serveChargeType = null;
            if (holdDur >= 0.18) {
              ensureCharState(server).flags.serveChargeCaptured = Math.max(charge, 0.35);
              this.launchServeToss(server, charge >= 0.65 ? 'power' : 'jump');
            } else {
              this.launchServeToss(server, 'standing');
            }
          } else {
            this.serveChargeMeter = 0;
            this.serveChargeType = null;
          }
        }
      } else {
        stepServeMovement(server, 0, dt, 'ready_prep');
        this.integratePlayerVertical(server, dt);
        this.attachBallToServer(server);

        if (this.phaseTimer <= 0) {
          this.aiServeTimer -= dt;
          if (this.aiServeTimer <= 0) {
            const aiServeType = this.ai.chooseAIServeType(server, this.difficulty, Math.random, this.rules);
            const prof = this.ai.getDifficultyProfile(server, this.difficulty);
            if (
              aiServeType !== 'standing' &&
              canActivateSkill(server) &&
              Math.random() < prof.perfectTimingChance * 0.55
            ) {
              this.tryActivateSkill(server);
            }
            if (hasCharacteristic(server, 'serve_hold_charge') && (aiServeType === 'power' || aiServeType === 'jump')) {
              ensureCharState(server).flags.serveChargeCaptured = prof.perfectTimingChance > 0.35 ? 0.85 : 0.62;
            }
            this.launchServeToss(server, aiServeType);
          }
        }
      }
      return;
    }

    // 3..6. SERVE_TOSS -> SERVE_APPROACH -> SERVE_JUMP -> SERVE_CONTACT
    const prevBallX = this.ball.x;
    const prevBallY = this.ball.y;
    this.serveTossElapsed += dt;
    const step = stepBallPhysics(this.ball, dt);
    this.updateBallTrail();

    const progress = computeServeTimingProgress(this.serveTossElapsed, this.serveTossIdealTime);

    if (server.data.isHuman) {
      if (input.skillJustPressed) {
        this.tryActivateSkill(server);
      }
      if (server.skillArmed || server.skillActiveTimer > 0) {
        this.serveSkillEnhanced = true;
      }

      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

      // Grounded SPIKE jumps behind baseline during toss; hybrid_floater_serve can switch mid-air with RCV!
      if (server.grounded) {
        if (moveDir !== 0 && this.serveState === 'SERVE_TOSS') {
          this.serveState = 'SERVE_APPROACH';
        }
        const moveMode = this.serveState === 'SERVE_APPROACH' ? 'approach' : 'ready_prep';
        stepServeMovement(server, moveDir, dt, moveMode);

        const wantsServeJump = this.separateJumpButton
          ? input.jumpJustPressed
          : Boolean(input.spikeJustPressed || input.jumpJustPressed);
        if (wantsServeJump && this.serveTossElapsed > 0.08) {
          if (this.activeServeType === 'standing') {
            this.activeServeType = 'jump';
          }
          server.vy = computeServeJumpVelocity(server, this.activeServeType);
          server.grounded = false;
          server.jumpPeakY = server.y;
          server.jumpTime = 0;
          consumeActionStamina(server, 'jump');
          triggerSquash(server.rig, 0.83, 1.2);
          setRigExpression(server.rig, 'determined', 0.45);
          this.effects.spawnFloorInteraction(server.x, CONFIG.court.floorY, 'jump_takeoff', server.vx, 1.0);
          this.sound.playJump();
          this.serveState = 'SERVE_JUMP';
        }
      } else {
        stepServeMovement(server, moveDir, dt, 'air_jump');
      }

      this.integratePlayerVertical(server, dt);

      const canHybridFloatConvert =
        !server.grounded &&
        hasCharacteristic(server, 'hybrid_floater_serve') &&
        Boolean(input.rcvJustPressed || input.feintJustPressed);
      const wantsServeStrike = Boolean(
        input.spikeJustPressed ||
          input.rcvJustPressed ||
          input.feintJustPressed ||
          input.actionJustPressed
      );

      if (wantsServeStrike && this.serveTossElapsed > 0.1) {
        const mods = getCharacterGameplayModifiers(server, this.players);
        const grade = evaluateServeTiming(progress, mods.timingWindowMult);
        const aimX = moveDir;
        const aimY = (input.down ? 1 : 0) - (input.up ? 1 : 0);

        let finalType: ServeType = this.activeServeType;
        if (canHybridFloatConvert) {
          finalType = 'float';
        } else if (!server.grounded) {
          if (this.activeServeType === 'standing') {
            finalType = grade === 'PERFECT' || input.right ? 'power' : 'jump';
          }
        } else if (finalType === 'jump' || finalType === 'power') {
          // Grounded swing falls back cleanly to standing serve if player didn't jump
          finalType = 'standing';
        }

        this.serveState = 'SERVE_CONTACT';
        server.pendingActionIntent = 'serve';
        server.pendingActionTimer = 0.22;
        server.pendingServeType = finalType;
        server.pendingActionGrade = grade;
        server.pendingActionAimX = aimX;
        server.pendingActionAimY = aimY;
        server.lockedPose =
          finalType === 'float'
            ? 'serve_float'
            : finalType === 'jump' || finalType === 'power'
              ? 'serve_jump'
              : 'serve_hit';
        server.animLockTimer = 0.30;
        server.actionAnimKind = 'serve';
        server.actionAnimPhase = 'execution';
        server.actionAnimTimer = 0.16;
      }

      updatePlayerRig(server, dt);

      if (server.pendingActionIntent === 'serve' && (server.pendingActionTimer ?? 0) > 0) {
        const overlap = testServeHandOverlap(
          server,
          prevBallX,
          prevBallY,
          this.ball,
          this.hitboxScale,
          this.getEffectiveHumanLeniency()
        );
        if (overlap.hit) {
          this.recordDebugHit(
            server,
            'serveHand',
            overlap.dist,
            overlap.combinedRadius,
            overlap.ballX,
            overlap.ballY,
            overlap.handX,
            overlap.handY
          );
          const fType = server.pendingServeType ?? this.activeServeType;
          const grade = server.pendingActionGrade ?? 'GOOD';
          const aimX = server.pendingActionAimX ?? 0;
          const aimY = server.pendingActionAimY ?? 0;
          server.pendingActionIntent = null;
          server.pendingActionTimer = 0;
          server.pendingServeType = null;
          this.executeServeStrike(server, fType, grade, aimX, aimY);
          return;
        }
      }

      if (step.hitFloor || this.ball.y >= CONFIG.court.floorY - 35 || this.serveTossElapsed > this.serveTossMaxTimeout) {
        this.rallyPhase = 'serve_ready';
        this.serveState = 'SERVE_READY';
        this.serveSkillEnhanced = false;
        server.x = bounds.readyX;
        server.y = CONFIG.court.floorY;
        server.vx = 0;
        server.vy = 0;
        server.grounded = true;
        server.lockedPose = null;
        server.animLockTimer = 0;
        server.pendingActionIntent = null;
        server.pendingActionTimer = 0;
        this.attachBallToServer(server);
        this.effects.spawnCallout('RE-TOSS!', server.x + 24, server.y - 125, '#FFD447', 0.85);
        this.emitHud(true);
      }
    } else {
      // AI executes full SERVE_TOSS -> SERVE_APPROACH -> SERVE_JUMP -> SERVE_CONTACT behind baseline
      const prof = CONFIG.serves[this.activeServeType];
      const isJumpStyle = prof.requiresJump;
      const idealStandX = this.ball.x - server.facing * 24;
      const moveDir =
        Math.abs(idealStandX - server.x) > 6 ? (idealStandX > server.x ? 1 : -1) : 0;

      if (server.grounded) {
        if (this.serveTossElapsed >= 0.12 && this.serveState === 'SERVE_TOSS') {
          this.serveState = 'SERVE_APPROACH';
        }
        stepServeMovement(
          server,
          moveDir,
          dt,
          this.serveState === 'SERVE_APPROACH' ? 'approach' : 'ready_prep'
        );

        // Bug 5 Fix: Dynamically synchronize AI serve takeoff to actual jump ascent & toss apex timing
        const serveJumpVel = Math.abs(computeServeJumpVelocity(server, this.activeServeType));
        const ascentSec = serveJumpVel / Math.max(1, CONFIG.physics.playerGravity);
        const jumpTakeoffDelay = Math.max(0.12, this.serveTossIdealTime - ascentSec * 0.92);
        if (isJumpStyle && this.serveTossElapsed >= jumpTakeoffDelay) {
          server.vy = computeServeJumpVelocity(server, this.activeServeType);
          server.grounded = false;
          server.jumpPeakY = server.y;
          server.jumpTime = 0;
          consumeActionStamina(server, 'jump');
          triggerSquash(server.rig, 0.83, 1.2);
          this.effects.spawnFloorInteraction(server.x, CONFIG.court.floorY, 'jump_takeoff', server.vx, 1.0);
          this.sound.playJump();
          this.serveState = 'SERVE_JUMP';
        }
      } else {
        stepServeMovement(server, moveDir, dt, 'air_jump');
      }

      this.integratePlayerVertical(server, dt);

      const contactTriggerTime = this.serveTossIdealTime - 0.09;
      if (this.serveTossElapsed >= contactTriggerTime && server.pendingActionIntent !== 'serve') {
        this.serveState = 'SERVE_CONTACT';
        server.pendingActionIntent = 'serve';
        server.pendingActionTimer = 0.28;
        server.pendingServeType = this.activeServeType;
        const rolledGrade = this.ai.rollAIGrade(server, this.difficulty);
        server.pendingActionGrade =
          this.difficulty !== 'easy' && rolledGrade === 'BAD' ? 'NORMAL' : rolledGrade;
        server.pendingActionAimX = this.ai.chooseAIServeAimX(
          server,
          this.players,
          this.difficulty,
          this.rules
        );
        server.pendingActionAimY = 0;
        server.lockedPose =
          this.activeServeType === 'float'
            ? 'serve_float'
            : isJumpStyle
              ? 'serve_jump'
              : 'serve_hit';
        server.animLockTimer = 0.32;
        server.actionAnimKind = 'serve';
        server.actionAnimPhase = 'execution';
        server.actionAnimTimer = 0.16;
      }

      updatePlayerRig(server, dt);

      if (server.pendingActionIntent === 'serve' && (server.pendingActionTimer ?? 0) > 0) {
        const overlap = testServeHandOverlap(
          server,
          prevBallX,
          prevBallY,
          this.ball,
          this.hitboxScale,
          this.hitLeniencyPx
        );
        if (overlap.hit) {
          this.recordDebugHit(
            server,
            'serveHand',
            overlap.dist,
            overlap.combinedRadius,
            overlap.ballX,
            overlap.ballY,
            overlap.handX,
            overlap.handY
          );
          const fType = server.pendingServeType ?? this.activeServeType;
          const grade = server.pendingActionGrade ?? 'GOOD';
          const aimX = server.pendingActionAimX ?? 0;
          server.pendingActionIntent = null;
          server.pendingActionTimer = 0;
          server.pendingServeType = null;
          this.executeServeStrike(server, fType, grade, aimX, 0);
          return;
        }
      }

      // Clean fallback recovery if AI serve toss drops without overlap (never softlocks!)
      if (step.hitFloor || this.ball.y >= CONFIG.court.floorY - 35 || this.serveTossElapsed > this.serveTossMaxTimeout) {
        this.rallyPhase = 'serve_ready';
        this.serveState = 'SERVE_READY';
        this.serveSkillEnhanced = false;
        server.x = bounds.readyX;
        server.y = CONFIG.court.floorY;
        server.vx = 0;
        server.vy = 0;
        server.grounded = true;
        server.lockedPose = null;
        server.animLockTimer = 0;
        server.pendingActionIntent = null;
        server.pendingActionTimer = 0;
        this.aiServeTimer = 0.25;
        this.attachBallToServer(server);
        this.emitHud(true);
      }
    }
  }

  private launchServeToss(server: PlayerEntity, serveType: ServeType): void {
    this.activeServeType = serveType;
    this.rallyPhase = 'serve_tossed';
    this.serveState = 'SERVE_TOSS';
    this.serveTossElapsed = 0;
    this.serveSkillEnhanced = server.skillArmed || server.skillActiveTimer > 0;

    const tossParams = computeServeTossParams(server, serveType, this.serveSkillEnhanced);
    this.serveTossIdealTime = tossParams.idealContactTime;
    this.serveTossDuration = tossParams.idealContactTime * 2;
    this.serveTossMaxTimeout = tossParams.maxTossTimeout;

    // Launch cleanly from server's exact tossing hand position (zero teleport!)
    const origin = getServeTossOrigin(server);
    this.ball.x = origin.x;
    this.ball.y = origin.y;
    this.ball.prevX = origin.x;
    this.ball.prevY = origin.y;
    this.ball.active = true;
    this.ball.inPlay = false;
    this.ball.vx = tossParams.vx;
    this.ball.vy = tossParams.vy;
    this.ball.spin = 0;
    this.ball.isFloatServe = false;
    this.ball.isServeBall = false;
    this.ball.isThunderSpike = false;
    this.ball.thunderPierceActive = false;
    this.ball.isTopspinFeint = false;
    // Reset trail override flags; CharacteristicRuntime's onServeToss listener applies any trail_vfx_override
    this.ball.zapZapTossActive = false;
    this.ball.trailVfxId = null;
    this.ball.angularVelocity = server.facing * -4;

    server.lockedPose = 'serve_toss';
    server.animLockTimer = 0.28;
    triggerSquash(server.rig, 0.92, 1.1);
    this.sound.playWhistleVariant('serve');
    this.sound.playContact('set', 0.45, this.ball.x);
    this.events.emit('onServeToss', {
      team: server.data.team,
      playerId: server.data.id,
      serveType,
      ballX: this.ball.x,
      ballY: this.ball.y,
      skillEnhanced: this.serveSkillEnhanced,
    });
    this.emitHud(true);
  }

  private executeServeStrike(
    server: PlayerEntity,
    serveType: ServeType,
    grade: TimingGrade,
    aimX: number,
    aimY: number
  ): void {
    const consumedSkillId = consumeSkillForServe(server);
    const skillEnhanced = consumedSkillId !== null || this.serveSkillEnhanced;
    const launch = computeServeLaunch(
      server,
      this.ball,
      serveType,
      grade,
      aimX,
      aimY,
      Math.random,
      skillEnhanced
    );
    ensureCharState(server).flags.serveChargeCaptured = 0;
    const skillColor = skillEnhanced ? server.data.skill.auraColor : '#FFD447';

    this.ball.vx = launch.vx;
    this.ball.vy = launch.vy;
    this.ball.spin = launch.spin;
    this.ball.angularVelocity = launch.angularVelocity;
    this.ball.isFloatServe = launch.isFloatServe;
    this.ball.floatPhase = 0;
    this.ball.floatSeed = Math.random() * Math.PI * 2;
    this.ball.isServeBall = true;
    this.ball.isSkyballServe = Boolean(launch.isSkyballServe);
    if (this.ball.isSkyballServe) {
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_celeste_skyball',
        characterId: server.data.id,
        phase: 'flight',
        x: this.ball.x,
        y: this.ball.y,
        dirX: launch.vx,
        dirY: launch.vy,
      });
    } else if (server.data.id === 'cn_nghiem' && serveType === 'float') {
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_cn_nghiem_chaos_float',
        characterId: 'cn_nghiem',
        phase: 'impact',
        x: this.ball.x,
        y: this.ball.y,
        dirX: launch.vx,
        dirY: launch.vy,
        stance: ensureCharState(server).stance,
      });
    }
    this.ball.isThunderSpike = false;
    this.ball.thunderPierceActive = false;
    this.ball.isTopspinFeint = false;
    this.ball.zapZapTossActive = false;
    this.ball.sweetSpotActive = false;
    this.ball.slidingPiercePower = launch.slidingPiercePower ?? 0;
    this.ball.shieldDamageMult = launch.shieldDamageMult ?? 1;
    this.ball.lastAttackerAttack = server.data.attributes.attack;
    this.ball.active = true;
    this.ball.inPlay = true;
    this.pendingPreFloorSlowMo = false;
    this.cinematicSlamSlowMoTimer = 0;
    this.ball.straightFlightActive = false;
    this.ball.straightFlightOrigTeam = null;
    this.ball.lastActionWasShutDownBlock = false;
    this.ball.postPointBlastBounce = false;
    this.ball.ballTrailElement =
      serveType === 'power' || skillEnhanced
        ? getSpikeSkillRecipe(server.data.id).trailElement
        : 'none';
    this.ball.lastTouchTeam = server.data.team;
    this.ball.lastTouchPlayerId = server.data.id;
    this.ball.lastActionWasSpike = launch.isSpecial;
    this.ball.lastActionWasBlock = false;
    this.ball.lastServeType = serveType;
    this.ball.lastAttackType = null;
    this.ball.lastSpikeVariant = null;
    this.ball.lastSetStyle = null;
    this.ball.lastActionGrade = grade;
    this.ball.lastSkillId = skillEnhanced ? (consumedSkillId ?? server.data.skill.id) : null;
    this.ball.lastSkillCharId = skillEnhanced ? server.data.id : null;
    this.nextContact('serve', launch.isSpecial ? server.data.id : this.ball.lastSkillCharId);
    this.ball.lastSkillColor = skillEnhanced ? server.data.skill.auraColor : null;
    this.ball.hitFlash = launch.isSpecial ? 0.16 : 0.1;
    this.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
    this.ball.impulseSeq += 1;

    this.rules = resetRallyTouches(this.rules);
    this.rallyPhase = 'rally';
    this.serveState = 'SERVE_RECOVERY';
    this.serveRecoveryTimer = CONFIG.serveZone.recoveryDurationSec;
    this.serveRecoveryPlayerId = server.data.id;
    this.serveSkillEnhanced = false;
    this.stats.ralliesPlayed += 1;
    this.stats.currentRallyTouches = 1;
    this.sound.setRallyEscalation(1);
    this.lastAttackLabel = launch.label;
    const serveSpeedPx = Math.hypot(launch.vx, launch.vy);
    const serveKmh = Math.round(pxSpeedToKmh(serveSpeedPx));
    this.lastBallSpeedKmh = serveKmh;
    this.lastBallSpeedMps = Number(pxSpeedToMps(serveSpeedPx).toFixed(1));

    // Distinct serve pose per ServeType
    server.lockedPose =
      serveType === 'float'
        ? 'serve_float'
        : serveType === 'jump' || serveType === 'power'
          ? 'serve_jump'
          : 'serve_hit';
    server.animLockTimer = 0.34;
    server.actionCooldown = CONFIG.actions.cooldown;
    triggerSquash(server.rig, 1.16, 0.87);
    setRigExpression(server.rig, 'effort', 0.48);

    const force =
      skillEnhanced || serveType === 'power'
        ? 1.0
        : serveType === 'jump'
          ? 0.84
          : grade === 'PERFECT'
            ? 0.78
            : 0.55;

    this.sound.playContact(
      serveType === 'power' || skillEnhanced
        ? 'serve_power'
        : serveType === 'jump'
          ? 'serve_jump'
          : serveType === 'float'
            ? 'serve_float'
            : 'serve_standing',
      force,
      this.ball.x
    );

    if (grade === 'PERFECT') {
      this.recordContribution(server, 'perfect', 1);
      if (server.data.isHuman) this.stats.perfectHits += 1;
    } else if (grade === 'GOOD') {
      if (server.data.isHuman) this.stats.goodHits += 1;
    }

    if (
      this.mode === 'training' &&
      this.getActiveTrainingSpec()?.engineKind === 'serve_target' &&
      server.data.isHuman
    ) {
      this.trainingHumanTouchedRep = true;
      const serveKmh = Math.round(pxSpeedToKmh(Math.hypot(launch.vx, launch.vy)));
      this.recordTrainingTelemetry(serveKmh);
    }

    if (this.tutorialSession?.active && server.data.isHuman && !this.tutorialSession.repScored) {
      this.tutorialSession.humanTouchedRep = true;
      this.tutorialSession.slowMoCueActive = false;
      this.tutorialSession.feedbackText = `${serveType.toUpperCase()} served — watch it land on the opponent's court!`;
    }

    if (server.data.isHuman) {
      this.recordTimingFeedback(grade, launch.label);
    }

    if (skillEnhanced) {
      const activeSkillId = consumedSkillId ?? server.data.skill.id;
      const sig = resolveSkillVfxSignature(server.data.id, activeSkillId);
      const skillOpts = {
        characterId: server.data.id,
        skillId: activeSkillId,
        rarity: server.data.rarity,
        worldX: this.ball.x,
        dopplerDir: Math.sign(launch.vx) || server.facing,
      };
      this.sound.playSkillStage('release', skillOpts);
      this.sound.playSkillStage('flight', skillOpts);
      this.sound.playSkillStage('impact', skillOpts);
      this.pendingSkillAftermathTimer = 0.14;
      this.pendingSkillAftermathMeta = {
        characterId: server.data.id,
        skillId: activeSkillId,
        rarity: server.data.rarity,
        worldX: this.ball.x,
      };
      this.hitstopTimer = Math.min(0.24, CONFIG.juice.perfectHitstopSec * 1.15 * this.hitstopScale);
      this.triggerCinematicBeat({
        focusX: this.ball.x,
        focusY: this.ball.y,
        color: sig.primaryColor,
        dimStrength: sig.dimStrength * 0.8,
        zoomBoost: sig.zoomBoost * 0.7,
        zoomDuration: 0.52,
        cinemaDuration: 0.4,
        impactSnapSec: 0.055,
        slowMoSec: CONFIG.juice.specialSlowMoDuration * 0.9,
      });
      this.addTrauma(CONFIG.juice.perfectShakeTrauma * 1.05 * this.shakeScale);
      server.rig.hitFlashTimer = 0.14;
      this.triggerSpecialBanner(server, launch.label, sig.primaryColor);
      this.sound.playCrowdCheer(0.95);
      this.courtRenderer.triggerCrowdCheer(1.25);
      this.effects.triggerSpeedLines(this.ball.x, this.ball.y, 1.0, launch.vx, launch.vy, sig.primaryColor);
      this.effects.spawnPowerServeVfx(this.ball.x, this.ball.y, launch.vx, launch.vy, sig.primaryColor);
      this.effects.spawnCallout(launch.label, this.ball.x, this.ball.y - 44, sig.primaryColor, 1.16);
    } else if (launch.isSpecial) {
      // Standout Power / Perfect Jump Serve gets hit-stop + micro slow-mo + spotlight zoom + directional speed lines!
      this.hitstopTimer = Math.min(0.24, CONFIG.juice.perfectHitstopSec * this.hitstopScale);
      const serveSlow = CONFIG.juice.specialSlowMoDuration * 0.85;
      this.triggerCinematicBeat({
        focusX: this.ball.x,
        focusY: this.ball.y,
        color: skillColor,
        dimStrength: 0.14,
        zoomBoost: 0.018,
        zoomDuration: 0.48,
        cinemaDuration: 0.36,
        impactSnapSec: 0.045,
        slowMoSec: serveSlow,
      });
      this.addTrauma(CONFIG.juice.perfectShakeTrauma * 0.9 * this.shakeScale);
      server.rig.hitFlashTimer = 0.12;
      this.triggerSpecialBanner(server, launch.label, skillColor);
      this.sound.playCrowdCheer(0.8);
      this.courtRenderer.triggerCrowdCheer(1.1);
      this.effects.triggerSpeedLines(this.ball.x, this.ball.y, 0.92, launch.vx, launch.vy, skillColor);
      this.effects.spawnPowerServeVfx(this.ball.x, this.ball.y, launch.vx, launch.vy, skillColor);
      this.effects.spawnCallout(`${launch.label} · ${serveKmh} KM/H`, this.ball.x, this.ball.y - 40, skillColor, 1.12);
    } else if (serveType === 'float') {
      this.hitstopTimer = Math.max(this.hitstopTimer, (ART_QUALITY.hitStopFrames / 60) * this.hitstopScale);
      server.rig.hitFlashTimer = Math.max(server.rig.hitFlashTimer, 0.1);
      this.addTrauma(0.18 * this.shakeScale);
      this.effects.spawnImpactBurst(this.ball.x, this.ball.y, 'FLOAT', false, 0.85, undefined, launch.vx, launch.vy);
      this.effects.spawnCallout('JUMP FLOAT!', this.ball.x, this.ball.y - 36, '#A6F4FF', 0.95);
    } else {
      const burstGrade = grade === 'PERFECT' ? 'PERFECT' : grade;
      this.hitstopTimer = Math.max(this.hitstopTimer, (ART_QUALITY.hitStopFrames / 60) * this.hitstopScale);
      server.rig.hitFlashTimer = Math.max(server.rig.hitFlashTimer, 0.11);
      this.addTrauma((grade === 'PERFECT' ? 0.3 : 0.14) * this.shakeScale);
      this.effects.spawnImpactBurst(this.ball.x, this.ball.y, burstGrade, grade === 'PERFECT', 0.85, undefined, launch.vx, launch.vy);
      if (server.data.isHuman) {
        const txt =
          grade === 'PERFECT'
            ? 'PERFECT!'
            : grade === 'GOOD'
              ? 'GREAT!'
              : grade === 'NORMAL'
                ? 'GOOD!'
                : 'BAD!';
        const col =
          grade === 'PERFECT'
            ? '#F4C96B'
            : grade === 'GOOD'
              ? '#F07862'
              : grade === 'NORMAL'
                ? '#A9D8F0'
                : '#E69A8D';
        this.effects.spawnCallout(txt, this.ball.x, this.ball.y - 34, col, 0.94);
      }
    }

    this.emitHud(true);
  }

  // === HUMAN & AI UPDATES ===

  private tryActivateSkill(player: PlayerEntity): boolean {
    if (!activatePlayerSkill(player)) return false;

    if (player.data.id==='nc_nhan' && player.charState?.rallyActive)
      this.effects.triggerExclusiveSkillVfx({skillId:'exc_nc_nhan_red_overdrive',characterId:player.data.id,phase:'overdrive',x:player.x,y:player.y-68,overdriveActive:true});
    const sk = player.data.skill;
    const sig = resolveSkillVfxSignature(player.data.id, sk.id);
    this.stats.skillsUsed += 1;
    triggerSquash(player.rig, 0.88, 1.16);
    setRigExpression(player.rig, 'determined', 0.75);
    this.sound.triggerPreImpactDuck(0.28);
    this.sound.playSkillActivate(sk.trigger, player.x, {
      characterId: player.data.id,
      skillId: sk.id,
      rarity: player.data.rarity,
    });
    this.sound.playKiai(player.data.id, 'skill', {
      worldX: player.x,
      isHuman: player.data.isHuman,
      role: player.data.role,
      rarity: player.data.rarity,
      intensity: 1.08,
    });
    this.triggerCinematicBeat({
      focusX: player.x,
      focusY: player.y - 72 * player.data.heightScale,
      color: sig.primaryColor,
      dimStrength: sig.dimStrength * 0.72,
      zoomBoost: sig.zoomBoost * 0.55,
      zoomDuration: 0.36,
      cinemaDuration: 0.28,
      impactSnapSec: 0.04,
    });
    this.triggerSpecialBanner(player, sig.skillName.toUpperCase(), sig.primaryColor);
    this.courtRenderer.triggerCrowdCheer(0.85);
    this.nextFx.emit('charge',{x:player.x,y:player.y-68*player.data.heightScale,vx:0,vy:-1},player.data.id);
    this.effects.spawnCallout(`${sig.skillName.toUpperCase()}!`, player.x, player.y - 135, sig.primaryColor, 1.05);
    const hairTint = resolveCharacterAppearance(player.data).palette.hairBase || sig.primaryColor;
    this.addTrauma(0.24 * this.shakeScale);
    if (this.tutorialSession?.active && player.data.isHuman) {
      this.tutorialSession.skillActivatedThisStep = true;
      this.tutorialSession.slowMoCueActive = false;
    }
    this.emitHud(true);
    return true;
  }

  private updateHumanPlayer(player: PlayerEntity, input: InputSnapshot, dt: number): void {
    this.tickPlayerTimers(player, dt);

    if ((player.staggerTimer ?? 0) > 0) {
      player.jumpBufferTimer = 0;
      player.actionBufferTimer = 0;
      player.pendingActionIntent = null;
      player.pendingActionTimer = 0;
      this.movePlayerHorizontal(player, 0, dt, 0);
      this.integratePlayerVertical(player, dt, false);
      return;
    }

    if (input.skillJustPressed && canActivateSkill(player)) {
      this.tryActivateSkill(player);
    }

    if (this.switchCharCooldown > 0) {
      this.switchCharCooldown = Math.max(0, this.switchCharCooldown - dt);
    }

    const rawMoveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const aimY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    let moveDir = rawMoveDir;
    let moveSpeedMult = 1;
    this.approachRingX = null;

    // Beginner Mode / Approach Mode: gently auto-guide human toward Touch 2 set peak & show takeoff floor ring.
    // When Beginner Mode is OFF (Pro Mode), zero auto-approach steering — full manual freedom!
    const approachGuideActive = this.beginnerModeEnabled || this.approachModeEnabled;
    if (
      approachGuideActive &&
      player.grounded &&
      this.rallyPhase === 'rally' &&
      this.rules.touchTeam === 'left' &&
      this.rules.touchCount >= 1 &&
      this.ball.active &&
      !this.ball.isServeBall
    ) {
      const peakX =
        this.prediction.valid && this.prediction.landingSide === 'left'
          ? this.prediction.landX
          : this.ball.x + this.ball.vx * 0.25;
      const optimalX = Math.max(
        CONFIG.court.leftBoundX + 54,
        Math.min(CONFIG.court.netX - 72, peakX - 28)
      );
      this.approachRingX = optimalX;
      if (rawMoveDir === 0) {
        const dx = optimalX - player.x;
        if (Math.abs(dx) > 10) {
          moveDir = dx > 0 ? 1 : -1;
          moveSpeedMult = Math.min(0.92, Math.max(0.38, Math.abs(dx) / 85));
        }
      }
    }

    // Mobile 'auto' touch control mode: automatically steer human player toward ball intercept
    const isBlockPracticeDrill =
      (this.tutorialSession?.active && getTutorialStepDef(this.tutorialSession.stepIndex).id === 'net_block') ||
      this.getActiveTrainingSpec()?.engineKind === 'block_feed';
    if (
      this.touchControlMode === 'auto' &&
      player.grounded &&
      rawMoveDir === 0 &&
      (this.rallyPhase === 'rally' || this.rallyPhase === 'serve_tossed') &&
      this.ball.active
    ) {
      if (isBlockPracticeDrill) {
        const netAnchorX = CONFIG.court.netX - 58;
        const dx = netAnchorX - player.x;
        if (Math.abs(dx) > 10) {
          moveDir = dx > 0 ? 1 : -1;
          moveSpeedMult = Math.max(moveSpeedMult, 0.75);
        }
      } else {
        const autoMove = computeAutoInterceptMoveDir(
          player,
          this.players,
          this.ball,
          this.prediction,
          this.rules
        );
        if (autoMove.moveDir !== 0) {
          moveDir = autoMove.moveDir;
          moveSpeedMult = Math.max(moveSpeedMult, autoMove.speedRatio);
        }
      }
    }

    // Optional configurable mobile movement assistance (never overrides active player direction)
    if (this.mobileAssistActive && player.grounded && this.prediction.valid && moveDir === 0) {
      const incomingToLeft =
        this.prediction.landingSide === 'left' ||
        (this.ball.x < CONFIG.court.netX && this.rules.touchTeam === 'left');
      if (incomingToLeft) {
        const idealX = Math.max(
          CONFIG.court.leftBoundX + 42,
          Math.min(CONFIG.court.netX - 54, this.prediction.landX - 10)
        );
        const dx = idealX - player.x;
        if (this.mobileAssist.autoPositioning && Math.abs(dx) > 22) {
          moveDir = dx > 0 ? 1 : -1;
          moveSpeedMult = Math.min(0.62, Math.abs(dx) / 110);
        }
      }
    } else if (
      this.mobileAssistActive &&
      player.grounded &&
      this.prediction.valid &&
      rawMoveDir !== 0 &&
      this.mobileAssist.assistedMovement
    ) {
      const dx =
        Math.max(CONFIG.court.leftBoundX + 42, Math.min(CONFIG.court.netX - 54, this.prediction.landX - 10)) -
        player.x;
      if (Math.sign(dx) === rawMoveDir && Math.abs(dx) < 28) {
        moveSpeedMult = 0.72;
      }
    }

    // Instant Diving Slide Save (L / Shift / C or Mobile SLIDE button)
    if (input.slideJustPressed && player.grounded && player.actionCooldown <= 0) {
      if (player.stamina >= CONFIG.actions.diveStaminaCost * 0.6) {
        player.receiveStanceActive = false;
        player.receiveStanceHoldSec = 0;
        player.jumpChargeActive = false;
        player.jumpChargeHoldSec = 0;
        this.startDiveLunge(player, 'GOOD', rawMoveDir);
        return;
      }
    }

    // Hold-to-Receive Stance (Hold K / RCV on ground when defending / Touch 1)
    const leftTeamTouches = this.rules.touchTeam === 'left' ? this.rules.touchCount : 0;
    const wantsHoldReceiveStance = holdReceive(player, this.ball, leftTeamTouches,
      !!input.rcvHeld && this.rallyPhase === 'rally', rawMoveDir, dt);
    if (wantsHoldReceiveStance) moveSpeedMult *= 0.58;

    // Data-driven Characteristic input & approach gauge (energize_approach, gust_approach, midair_hold_charge, block_hold_charge)
    const charOutcome = this.characteristics.handleCharacteristicInput(player, input, dt);
    const hasEnergizeApproach = hasCharacteristic(player, 'energize_approach');
    const hasGustApproach = hasCharacteristic(player, 'gust_approach');
    const hasApproachGauge = hasEnergizeApproach || hasGustApproach;
    const hasBlockHoldCharge = hasCharacteristic(player, 'block_hold_charge');
    const hasMidairHoldCharge = hasCharacteristic(player, 'midair_hold_charge');
    const cState = ensureCharState(player);
    const nearNetBlock = CONFIG.court.netX - player.x <= HITBOX.block.netProximity + 24;
    const blockHoldRelease = player.grounded && (charOutcome.releasedBlockJumpMult ?? 0) > 1;
    let approachJumpRequested = Boolean(charOutcome.requestJump);

    // Universal Charge Jump ("Hold to crouch/charge -> Release to jump + Boom Jump"):
    // Works on BOTH Space (jump) and J (spike when !separateJumpButton) for all regular characters,
    // while synergizing with special-approach characters (energize_approach / gust_approach).
    const chargeBtnHeld = this.separateJumpButton
      ? Boolean(input.jumpHeld)
      : Boolean(input.jumpHeld || input.spikeHeld);
    const chargeBtnJustPressed = this.separateJumpButton
      ? Boolean(input.jumpJustPressed)
      : Boolean(input.jumpJustPressed || input.spikeJustPressed);
    const chargeBtnJustReleased = this.separateJumpButton
      ? Boolean(input.jumpJustReleased)
      : Boolean(input.jumpJustReleased || input.spikeJustReleased);

    let universalChargeTakeoff = false;
    let launchedBoomJump = false;
    if (!hasApproachGauge) {
      const chargeRes = stepUniversalJumpCharge(player, {
        chargeHeld: chargeBtnHeld && !wantsHoldReceiveStance,
        chargeJustPressed: chargeBtnJustPressed && !wantsHoldReceiveStance,
        chargeJustReleased: chargeBtnJustReleased,
        dt,
        hasSpecialApproach: false,
      });
      universalChargeTakeoff = chargeRes.shouldLaunch;
      launchedBoomJump = chargeRes.launchedBoomJump;
      if (chargeRes.charging) {
        // Slight athletic crouch & forward stride while charging approach
        moveSpeedMult *= rawMoveDir !== 0 ? 0.96 : 0.85;
      }
    } else {
      // Mirror special approach gauge into universal charge telemetry for unified HUD/Boom feedback
      player.jumpChargeActive = Boolean(cState.charging);
      player.jumpChargeRatio = cState.maxGauge > 0 ? Math.min(1, cState.gauge / cState.maxGauge) : 0;
      const inSpecialBoom =
        player.jumpChargeRatio >= UNIVERSAL_BOOM_ZONE_MIN &&
        player.jumpChargeRatio <= UNIVERSAL_BOOM_ZONE_MAX;
      if (approachJumpRequested && inSpecialBoom) {
        player.jumpChargePeakBoom = true;
        launchedBoomJump = true;
      }
    }

    const groundedDirectBlockJump =
      player.grounded &&
      nearNetBlock &&
      !hasBlockHoldCharge &&
      Boolean(input.blockJustPressed);
    const quickTapApproachJump =
      player.grounded &&
      hasApproachGauge &&
      chargeBtnJustReleased &&
      !approachJumpRequested;
    if (quickTapApproachJump) {
      approachJumpRequested = true;
    }

    const activeApproachDash =
      hasApproachGauge &&
      player.grounded &&
      (cState.charging || cState.flags.gustDashing === true) &&
      !player.pendingActionIntent;
    if (activeApproachDash) {
      if (rawMoveDir !== 0) {
        moveDir = rawMoveDir;
      } else if (hasGustApproach && this.prediction.valid && this.prediction.landingSide === 'left') {
        const interceptX = Math.max(
          CONFIG.court.leftBoundX + 45,
          Math.min(CONFIG.court.netX - 65, this.prediction.landX - player.facing * 26)
        );
        const dx = interceptX - player.x;
        moveDir = Math.abs(dx) > 14 ? (dx > 0 ? 1 : -1) : player.facing;
      } else {
        moveDir = player.facing;
      }
      const approachSpec =
        findCharacteristic(player, 'gust_approach') ??
        findCharacteristic(player, 'energize_approach');
      const approachSpeedMult = approachSpec
        ? getSpecNum(player, approachSpec, 'approachSpeedMult', hasGustApproach ? 1.28 : 1.06)
        : 1.06;
      moveSpeedMult = Math.max(moveSpeedMult, approachSpeedMult);
    }

    this.humanLastAimX = rawMoveDir;
    this.humanLastAimY = aimY;
    this.movePlayerHorizontal(player, moveDir, dt, moveSpeedMult);

    if (!player.grounded && (rawMoveDir !== 0 || aimY !== 0)) {
      this.humanDirHoldTimer = Math.min(CONFIG.dirHoldControl.maxHoldSec, this.humanDirHoldTimer + dt);
    } else {
      this.humanDirHoldTimer = 0;
    }

    const wantsJumpTrigger =
      universalChargeTakeoff ||
      groundedDirectBlockJump ||
      approachJumpRequested ||
      blockHoldRelease;
    if (wantsJumpTrigger) {
      player.jumpBufferTimer = CONFIG.physics.jumpBufferTime;
    }
    const effectiveJumpHeld = this.separateJumpButton
      ? Boolean(input.jumpHeld || input.blockHeld)
      : Boolean(input.spikeHeld || input.blockHeld || input.jumpHeld);
    const approachRes = stepApproachAndJumpState(player, {
      moveDir: rawMoveDir,
      jumpJustPressed: wantsJumpTrigger,
      jumpHeld: Boolean(effectiveJumpHeld || approachJumpRequested || universalChargeTakeoff),
      nearNetBlock: nearNetBlock || groundedDirectBlockJump || blockHoldRelease,
      dt,
    });
    if (
      approachRes.enteredStage === 'APPROACH_RUN' ||
      approachRes.enteredStage === 'PLANT_STEP'
    ) {
      this.events.emit('onApproachStart', {
        team: player.data.team,
        playerId: player.data.id,
        x: player.x,
        momentum: player.approachMomentum ?? 0,
        isEnergize: Boolean(cState.charging || player.jumpChargeActive),
      });
    }
    if (
      approachRes.enteredStage === 'PLANT_STEP' &&
      (player.approachMomentum ?? 0) >= CONFIG.jump.takeoffPlantMinMomentum
    ) {
      triggerSquash(player.rig, 1.12, 0.88);
      this.effects.spawnFloorInteraction(
        player.x,
        CONFIG.court.floorY,
        'step_turn',
        player.vx * 0.65,
        0.75
      );
    }
    if (approachRes.triggerTakeoff) {
      this.performJump(player);
      player.jumpBufferTimer = 0;
      player.coyoteTimer = 0;
      if (launchedBoomJump || player.jumpChargePeakBoom) {
        this.effects.spawnCallout('BOOM JUMP!', player.x, player.y - 108, '#FFD400', 1.12);
        this.effects.spawnFloorInteraction(
          player.x,
          CONFIG.court.floorY,
          'jump_takeoff',
          player.vx,
          1.45,
          '#FFD400'
        );
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.18);
      }
      if (groundedDirectBlockJump || blockHoldRelease) {
        this.engageBlockStance(player, rawMoveDir, 0);
      }
    }
    const usedChargedTakeoff = (player.jumpChargeRatio ?? 0) > 0.01 || Boolean(player.jumpChargePeakBoom);
    if (
      !effectiveJumpHeld &&
      !approachJumpRequested &&
      !blockHoldRelease &&
      !usedChargedTakeoff &&
      player.vy < -180 &&
      !hasApproachGauge
    ) {
      player.vy *= Math.pow(CONFIG.physics.playerJumpCutFactor, dt * 16);
      player.jumpHeldThisJump = false;
    }

    this.integratePlayerVertical(
      player,
      dt,
      Boolean(effectiveJumpHeld || hasApproachGauge || usedChargedTakeoff)
    );
    this.checkNetFault(player, rawMoveDir);

    // Midair Hold Release Feint (Akira / Tsubaki)
    if (charOutcome.releasedMidairFeint && !player.grounded && !player.spikeContactApplied) {
      this.startSpikeSwing(player, 'tip', rawMoveDir, aimY, 1.0, null, 'tip_drop', 0);
      player.spikeBufferTimer = 0;
      player.actionBufferTimer = 0;
      this.queuedMobileIntent = null;
      return;
    }

    // Airborne Block when near net and pressing BLOCK
    if (!player.grounded && input.blockJustPressed && nearNetBlock) {
      this.engageBlockStance(player, rawMoveDir, aimY);
      return;
    }

    // Airborne SPIKE / FEINT with 0.14s Input Buffer
    if (!player.grounded) {
      const midairSpikeRelease =
        hasMidairHoldCharge &&
        (charOutcome.releasedMidairChargeRatio ?? 0) > 0 &&
        !charOutcome.releasedMidairFeint;
      const airSpikePressed = hasMidairHoldCharge
        ? midairSpikeRelease
        : Boolean(input.spikeJustPressed);
      const airFeintPressed = Boolean(input.rcvJustPressed || input.feintJustPressed);

      if (airFeintPressed) {
        player.spikeBufferTimer = 0.14;
        player.pendingIsFeint = true;
        player.spikeDepthOverride = null;
        player.spikeAimX = rawMoveDir;
      } else if (airSpikePressed) {
        player.spikeBufferTimer = 0.14;
        player.pendingIsFeint = false;
        player.spikeDepthOverride = input.spikeDepthOverride ?? null;
        player.spikeAimX = rawMoveDir;
      }

      const canTriggerDoubleSpike =
        !player.spikeContactApplied &&
        cState.airSwingCount === 1 &&
        canTriggerDoubleAirSwing(player);
      if ((player.spikeBufferTimer ?? 0) > 0 && (player.actionCooldown <= 0 || canTriggerDoubleSpike)) {
        const performed = this.tryContextualHumanAction(
          player,
          player.spikeAimX ?? rawMoveDir,
          aimY,
          this.queuedMobileIntent,
          Boolean(player.pendingIsFeint),
          player.spikeDepthOverride ?? null
        );
        if (performed) {
          player.spikeBufferTimer = 0;
          this.queuedMobileIntent = null;
        }
      }
      return;
    }

    // Grounded RCV / SET action (Touch 2 Set triggers immediately on press; Touch 1 Receive uses Hold Stance or quick tap)
    if (input.rcvJustPressed && !wantsHoldReceiveStance) {
      player.actionBufferTimer = CONFIG.physics.actionBufferTime;
    }
    if (player.actionBufferTimer > 0 && player.actionCooldown <= 0 && !wantsHoldReceiveStance) {
      const mobileIntent = this.queuedMobileIntent;
      const performed = this.tryContextualHumanAction(player, rawMoveDir, aimY, mobileIntent);
      if (performed) {
        player.actionBufferTimer = 0;
        this.queuedMobileIntent = null;
      }
    }
  }

  private updateAIPlayer(player: PlayerEntity, dt: number): void {
    this.tickPlayerTimers(player, dt);

    if ((player.staggerTimer ?? 0) > 0) {
      player.jumpBufferTimer = 0;
      player.actionBufferTimer = 0;
      player.pendingActionIntent = null;
      player.pendingActionTimer = 0;
      this.movePlayerHorizontal(player, 0, dt, 0);
      this.integratePlayerVertical(player, dt, false);
      return;
    }

    const leftShieldRatio = this.teamShield.maxLeft > 0 ? this.teamShield.left / this.teamShield.maxLeft : 1;
    const rightShieldRatio = this.teamShield.maxRight > 0 ? this.teamShield.right / this.teamShield.maxRight : 1;
    this.ai.setTeamShieldRatios(leftShieldRatio, rightShieldRatio);

    const decision = this.ai.updatePlayerAI(
      player,
      this.players,
      this.ball,
      this.prediction,
      this.rules,
      this.difficulty,
      dt
    );

    if (decision.wantsSkill) {
      this.tryActivateSkill(player);
    }

    const prof = this.ai.getDifficultyProfile(player, this.difficulty);
    this.movePlayerHorizontal(player, decision.moveDir, dt, prof.speedMultiplier);

    const aiApproach = stepApproachAndJumpState(player, {
      moveDir: decision.moveDir,
      jumpJustPressed: decision.wantsJump,
      jumpHeld: !player.grounded && (player.jumpHeldThisJump ?? true),
      nearNetBlock: player.aiState === 'Block',
      dt,
    });
    if (aiApproach.triggerTakeoff) {
      this.performJump(player);
      player.jumpBufferTimer = 0;
      player.coyoteTimer = 0;
    }

    this.integratePlayerVertical(player, dt, player.jumpHeldThisJump ?? !player.grounded);

    const canAIDoubleSpike =
      decision.actionType === 'SPIKE' &&
      !player.grounded &&
      !player.spikeContactApplied &&
      ensureCharState(player).airSwingCount === 1 &&
      canTriggerDoubleAirSwing(player);

    if (decision.actionType && (player.actionCooldown <= 0 || canAIDoubleSpike)) {
      switch (decision.actionType) {
        case 'RECEIVE':
          player.pendingActionIntent = 'receive';
          player.pendingActionTimer = CONFIG.actions.intentWindowSec;
          player.pendingActionAimX = decision.aimXBias;
          player.pendingActionGrade = decision.grade;
          player.lockedPose = 'receive';
          player.animLockTimer = Math.max(player.animLockTimer, 0.16);
          break;
        case 'DIVE':
          this.startDiveLunge(player, decision.grade, decision.aimXBias);
          break;
        case 'SET':
          player.pendingActionIntent = 'set';
          player.pendingActionTimer = CONFIG.actions.intentWindowSec;
          player.pendingActionSetStyle = decision.setStyle;
          player.pendingActionGrade = decision.grade;
          player.pendingActionAimX = decision.aimXBias;
          player.pendingActionAimY = decision.aimYBias;
          player.lockedPose = 'set';
          player.animLockTimer = Math.max(player.animLockTimer, 0.18);
          break;
        case 'SPIKE':
          this.startSpikeSwing(
            player,
            decision.attackType,
            decision.aimXBias,
            decision.aimYBias,
            prof.spikePowerFactor,
            decision.grade
          );
          break;
        case 'BLOCK':
          this.engageBlockStance(player, decision.aimXBias, decision.aimYBias);
          break;
      }
    }
  }

  private startSpikeSwing(
    player: PlayerEntity,
    attackType: AttackType,
    aimX: number,
    aimY: number,
    powerScale: number,
    forcedGrade: TimingGrade | null,
    spikeVariant: SpikeVariant | null = null,
    dirHoldNorm: number = 0
  ): boolean {
    // Anti-jitter & input-lock rule: NEVER restart or change attack type once swing has started!
    // Exception: double_swing characteristic allows a 2nd mid-air swing after cooldown if 1st swing missed.
    const curPhase = player.spikeWindowPhase ?? 'none';
    const hasDoubleSwing = hasCharacteristic(player, 'double_swing');
    const cState = ensureCharState(player);
    const isDoubleSpikeRetry =
      hasDoubleSwing &&
      !player.grounded &&
      cState.airSwingCount === 1 &&
      !player.spikeContactApplied &&
      canTriggerDoubleAirSwing(player) &&
      (curPhase === 'follow_through' || curPhase === 'recovery' || curPhase === 'none');

    if (!isDoubleSpikeRetry && curPhase !== 'none' && curPhase !== 'recovery') {
      return false;
    }

    if (hasDoubleSwing && !player.grounded) {
      if (!canTriggerDoubleAirSwing(player)) {
        return false;
      }
      registerAirSwing(player);
      if (isDoubleSpikeRetry) {
        if (player.data.id === 'nishikawa') {
          this.effects.triggerExclusiveSkillVfx({
            skillId: 'exc_nishikawa_double_spike',
            characterId: 'nishikawa',
            phase: 'second_swing',
            x: player.x + player.facing * 18,
            y: player.y - 88 * player.data.heightScale,
          });
        } else if (player.data.id === 'akira') {
          this.effects.triggerExclusiveSkillVfx({
            skillId: 'exc_akira_starburst_swing',
            characterId: 'akira',
            phase: 'second_swing',
            x: player.x + player.facing * 18,
            y: player.y - 88 * player.data.heightScale,
          });
        }
      }
    }

    const vProf = spikeVariant ? CONFIG.spikeVariants[spikeVariant] : null;
    const prof = CONFIG.attacks[attackType];
    const roleWindupScale =
      attackType === 'quick' ? CONFIG.roles[player.data.role].quickWindupScale : 1;

    player.spikeDesiredAttackType = vProf ? vProf.attackTypeMap : attackType;
    player.activeAttackType = player.spikeDesiredAttackType;
    player.spikeVariant = spikeVariant;
    player.spikeDirHoldNorm = Math.max(0, Math.min(1, dirHoldNorm));
    player.spikeAimX = aimX;
    player.spikeAimY = aimY;
    player.spikePowerScale = powerScale;
    player.spikeForcedGrade = forcedGrade;
    player.spikeContactApplied = false;

    // Always progress windup -> contact_prep -> contact_window (hits strictly ONLY during contact_window!)
    player.spikeInputLocked = true;
    player.spikeWindowPhase = 'windup';
    const baseWindup = vProf ? vProf.windupSec : prof.windupSec * roleWindupScale;
    player.spikeWindowTimer = Math.max(0.018, isDoubleSpikeRetry ? baseWindup * 0.72 : baseWindup);
    player.spikePhase = 'windup';
    player.actionAnimKind = 'spike';
    player.actionAnimPhase = 'anticipation';
    player.spikePhaseTimer = player.spikeWindowTimer;
    return true;
  }

  private executeSpikeFromHitbox(player: PlayerEntity, handY: number): void {
    if (player.spikeContactApplied) return;
    const mods = getCharacterGameplayModifiers(player, this.players);
    const aimX = player.spikeAimX ?? 0;
    const aimY = player.spikeAimY ?? 0;
    const attackType = player.spikeDesiredAttackType ?? 'open';
    const lockedVariant = player.spikeVariant ?? null;
    const usedSweetSpot =
      Boolean(this.ball.sweetSpotActive) && this.ball.lastTouchTeam === player.data.team;
    const grade = usedSweetSpot
      ? 'PERFECT'
      : player.spikeForcedGrade ??
        evaluateSpikeTiming(player.vy, this.ball.y, handY, mods.timingWindowMult);

    player.spikeContactApplied = true;
    this.performSpike(
      player,
      attackType,
      grade,
      aimX,
      aimY,
      player.spikePowerScale ?? 1.0,
      lockedVariant,
      player.spikeDirHoldNorm ?? 0
    );
  }

  private tickPlayerTimers(player: PlayerEntity, dt: number): void {
    const mods = getCharacterGameplayModifiers(player, this.players);
    if (player.actionCooldown > 0) player.actionCooldown = Math.max(0, player.actionCooldown - dt);
    if ((player.aiDiveCooldown ?? 0) > 0) {
      player.aiDiveCooldown = Math.max(0, (player.aiDiveCooldown ?? 0) - dt);
    }
    if ((player.staggerTimer ?? 0) > 0) {
      player.staggerTimer = Math.max(0, (player.staggerTimer ?? 0) - dt);
    }
    if ((player.switchHighlightTimer ?? 0) > 0) {
      player.switchHighlightTimer = Math.max(0, (player.switchHighlightTimer ?? 0) - dt);
    }
    if (player.blockingActiveTimer > 0) {
      player.blockingActiveTimer = Math.max(0, player.blockingActiveTimer - dt);
    }
    if ((player.pendingActionTimer ?? 0) > 0) {
      player.pendingActionTimer = Math.max(0, (player.pendingActionTimer ?? 0) - dt);
      if (player.pendingActionTimer === 0) {
        if (player.pendingActionIntent === 'dive') {
          player.actionCooldown = Math.max(player.actionCooldown, CONFIG.actions.cooldown);
        }
        player.pendingActionIntent = null;
        player.pendingServeType = null;
      }
    }
    if (player.animLockTimer > 0) {
      player.animLockTimer = Math.max(0, player.animLockTimer - dt);
      if (player.animLockTimer === 0) {
        if (player.lockedPose === 'dive') {
          player.rig.landRecoverTimer = 0.16;
        }
        player.lockedPose = null;
      }
    }
    if (player.jumpBufferTimer > 0) player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    if (player.actionBufferTimer > 0)
      player.actionBufferTimer = Math.max(0, player.actionBufferTimer - dt);
    if ((player.spikeBufferTimer ?? 0) > 0) {
      player.spikeBufferTimer = Math.max(0, (player.spikeBufferTimer ?? 0) - dt);
    }
    if (player.coyoteTimer > 0) player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    if (player.netFaultCooldown > 0)
      player.netFaultCooldown = Math.max(0, player.netFaultCooldown - dt);
    if (!player.grounded) {
      player.jumpTime += dt;
    }

    // Advance explicit 3-stage action animation phases: anticipation -> execution -> recovery -> none
    if (player.actionAnimPhase !== 'none' && (player.spikeWindowPhase ?? 'none') === 'none') {
      player.actionAnimTimer -= dt * mods.animSpeedMult;
      if (player.actionAnimTimer <= 0) {
        if (player.actionAnimPhase === 'anticipation') {
          player.actionAnimPhase = 'execution';
          player.actionAnimTimer = 0.14;
        } else if (player.actionAnimPhase === 'execution') {
          player.actionAnimPhase = 'recovery';
          player.actionAnimTimer = 0.13;
        } else {
          player.actionAnimPhase = 'none';
          player.actionAnimKind = 'none';
        }
      }
    }

    advanceSpikeWindow(player, dt, mods.animSpeedMult, () => this.ai.recordSwingWhiff(player, this.ball));
  }

  private movePlayerHorizontal(
    player: PlayerEntity,
    dir: number,
    dt: number,
    speedFactor: number
  ): void {
    const mods = getCharacterGameplayModifiers(player, this.players);
    const feverSpeedMult = getTeamFeverBonuses(this.teamFever, player.data.team).speedMult;
    const prevVx = player.vx;

    if (!player.grounded) {
      stepAerialMovement(player, dir, dt, speedFactor * feverSpeedMult);
    } else {
      player.vx = groundVelocity(prevVx, dir, dt, mods.speedMult * feverSpeedMult, speedFactor);
      if (dir !== 0) {
        // Subtle court sneaker squeak when reversing sprint direction sharply on hardwood floor
        if (Math.abs(prevVx) > 220 && Math.sign(prevVx) !== Math.sign(dir)) {
          this.sound.playShoeSqueak(player.data.isHuman ? 0.9 : 0.45, player.x);
          this.effects.spawnFloorInteraction(player.x, CONFIG.court.floorY, 'step_turn', prevVx, 0.85);
        }
      } else {
        const friction = CONFIG.physics.playerFrictionGround * dt;
        if (Math.abs(prevVx) > 260 && Math.abs(prevVx) - friction < 235) {
          this.sound.playShoeSqueak(player.data.isHuman ? 0.72 : 0.35, player.x);
        }
      }
    }

    if (
      player.grounded &&
      player.lockedPose === 'dive' &&
      this.ball.vy > 0 &&
      Math.abs(this.ball.x - player.x) < 42 &&
      Math.sign(player.vx) === Math.sign(player.x - this.ball.x)
    ) {
      // Smart Slide anti-overshoot braking: decelerate smoothly once underneath the falling ball
      player.vx *= Math.exp(-8.5 * dt);
    }

    player.x += player.vx * dt;

    if (player.grounded && Math.abs(player.vx) > 20) {
      const prevStride = Math.floor(player.walkCycle / Math.PI);
      player.walkCycle += Math.abs(player.vx) * dt * 0.052;
      const nextStride = Math.floor(player.walkCycle / Math.PI);
      if (nextStride !== prevStride && Math.abs(player.vx) > 130) {
        this.sound.playFootstep(player.data.isHuman ? 0.52 : 0.24, player.x);
      }
    }

    const bounds = getServeZoneBounds(player.data.team);
    const minLeft = Math.max(bounds.minX, Math.min(player.x, CONFIG.court.leftBoundX - 24));
    const maxRight = Math.min(bounds.maxX, Math.max(player.x, CONFIG.court.rightBoundX + 24));
    const homeFacing: 1 | -1 = player.data.team === 'left' ? 1 : -1;
    if (player.data.team === 'left') {
      const netStop =
        !player.grounded && dir > 0
          ? CONFIG.court.netX - CONFIG.court.netFaultZoneX + 4
          : CONFIG.court.netX - CONFIG.court.playerNetBuffer;
      player.x = Math.max(minLeft, Math.min(netStop, player.x));
    } else {
      const netStop =
        !player.grounded && dir < 0
          ? CONFIG.court.netX + CONFIG.court.netFaultZoneX - 4
          : CONFIG.court.netX + CONFIG.court.playerNetBuffer;
      player.x = Math.max(netStop, Math.min(maxRight, player.x));
    }

    // Full-Body Turn (The Spike Cross default when backTurnOnRetreat is OFF):
    // Turn entire body toward sprint/slide direction when chasing deep balls; face net on idle/receive/block/spike/set.
    if (this.backTurnOnRetreatEnabled) {
      player.facing = homeFacing;
    } else {
      const isDiving = player.lockedPose === 'dive' || player.pendingActionIntent === 'dive';
      const isNetLockedAction =
        !player.grounded ||
        Boolean(player.receiveStanceActive) ||
        Boolean(player.jumpChargeActive) ||
        (player.spikeWindowPhase ?? 'none') !== 'none' ||
        player.spikePhase !== 'none' ||
        (player.rig.blockImpactTimer ?? 0) > 0 ||
        (player.rig.knockbackAnimTimer ?? 0) > 0 ||
        (player.lockedPose !== null && !isDiving);
      if (isNetLockedAction) {
        player.facing = homeFacing;
      } else if (isDiving && Math.abs(player.vx) > 40) {
        player.facing = player.vx >= 0 ? 1 : -1;
      } else if (Math.abs(player.vx) > 95) {
        player.facing = player.vx >= 0 ? 1 : -1;
      } else if (Math.abs(player.vx) <= 60) {
        player.facing = homeFacing;
      }
    }
  }

  private performJump(player: PlayerEntity): void {
    const momentum = Math.max(0, Math.min(1, player.approachMomentum ?? 0));
    const feverJumpMult = getTeamFeverBonuses(this.teamFever, player.data.team).jumpMult;
    player.vy = computeSpikeJumpVelocity(player, this.players, this.ball) * feverJumpMult;
    if (!Number.isFinite(player.takeoffVx) || player.takeoffVx === 0) {
      const mods = getCharacterGameplayModifiers(player, this.players);
      const maxCarry = CONFIG.physics.playerBaseSpeed * mods.speedMult * CONFIG.physics.playerMaxAirSpeedFactor;
      player.takeoffVx = Math.max(-maxCarry, Math.min(maxCarry, player.vx * CONFIG.jump.airMomentumCarryScale));
      player.vx = player.takeoffVx;
    }
    const isBoomJumpTakeoff =
      Boolean(player.jumpChargePeakBoom) ||
      (player.data.attributes.jump >= 94 && momentum >= 0.45);
    const cState = ensureCharState(player);
    cState.airSwingCount = 0;
    cState.airSwingCooldown = 0;
    cState.isSecondAirSwing = false;
    player.grounded = false;
    player.jumpPeakY = player.y;
    player.jumpTime = 0;
    player.approachStage = 'JUMP_ASCEND';
    player.approachStageTimer = 0;
    player.landingRecoveryTimer = 0;
    player.jumpHeldThisJump = true;
    consumeActionStamina(player, 'jump');
    triggerSquash(player.rig, 0.81 - momentum * 0.03, 1.22 + momentum * 0.04);
    setRigExpression(player.rig, 'determined', 0.45);
    const shoeAccent =
      isBoomJumpTakeoff
        ? '#FFD400'
        : player.data.isHuman && this.shoeCosmeticId !== 'default'
          ? SHOE_TRAIL_PALETTES[this.shoeCosmeticId].primaryColor
          : undefined;
    this.effects.spawnFloorInteraction(
      player.x,
      CONFIG.court.floorY,
      'jump_takeoff',
      player.vx,
      isBoomJumpTakeoff ? 1.45 : 0.95 + momentum * 0.35,
      shoeAccent
    );
    if (isBoomJumpTakeoff) {
      this.sound.playBoomJumpStomp(player.x);
      this.boomAfterimages.push({
        data: player.data,
        x: player.x,
        y: player.y,
        facing: player.facing,
        pose: { ...player.rig.blendPose },
        alpha: 0.56,
      });
      if (this.boomAfterimages.length > 6) {
        this.boomAfterimages.shift();
      }
      this.boomAfterimageSampleTimer = 0.045;
      // Snappy Dutch Tilt (2.1°) + subtle zoom punch on Boom Jump takeoff
      const tiltDir = player.data.team === 'left' ? -1 : 1;
      this.triggerCinematicDutchTilt(tiltDir, 2.1, 0.24);
      this.spikeZoomTimer = Math.max(this.spikeZoomTimer, 0.22);
      this.skillZoomBoost = Math.max(this.skillZoomBoost, 0.045);
      this.camFocusX = player.x;
      this.camFocusY = player.y - 68;
    } else {
      this.sound.playJump(player.x);
    }
    if (player.data.id === 'nc_nhan') {
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_nc_nhan_phantom_gust',
        characterId: 'nc_nhan',
        phase: 'takeoff',
        x: player.x,
        y: player.y,
        floorY: CONFIG.court.floorY,
        chargeRatio: Math.max(0.4, cState.gauge || momentum),
        overdriveActive: cState.rallyActive,
      });
    } else if (player.data.id === 'nishikawa') {
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_nishikawa_energize',
        characterId: 'nishikawa',
        phase: 'takeoff',
        x: player.x,
        y: player.y,
        floorY: CONFIG.court.floorY,
        chargeRatio: Math.max(0.4, cState.gauge || momentum),
      });
    }
    this.events.emit('onJumpTakeoff', {
      team: player.data.team,
      playerId: player.data.id,
      x: player.x,
      y: player.y,
      vy: player.vy,
      jumpHeightMult: cState.jumpHeightMult ?? 1.0,
      approachMomentum: momentum,
    });
  }

  private integratePlayerVertical(
    player: PlayerEntity,
    dt: number,
    jumpHeld: boolean = false
  ): void {
    const wasGrounded = player.grounded;
    if (!player.grounded) {
      const grav = computeEffectiveAirGravity(player, jumpHeld);
      player.vy += grav * dt;
      player.y += player.vy * dt;
      if (player.y < player.jumpPeakY) {
        player.jumpPeakY = player.y;
      }
      if (player.y >= CONFIG.court.floorY) {
        const impactVy = Math.abs(player.vy);
        const impactScale = Math.max(0.85, Math.min(1.3, impactVy / CONFIG.physics.playerBaseJumpVel));
        player.y = CONFIG.court.floorY;
        player.vy = 0;
        player.grounded = true;
        player.blockingActiveTimer = 0;
        if (player.data.isHuman) {
          player.spikeBufferTimer = 0;
          player.spikeDepthOverride = null;
          player.pendingIsFeint = false;
          this.queuedDepthOverride = null;
        }
        beginLandingRecovery(player, impactVy);
        triggerSquash(player.rig, 1.18 + (impactScale - 1) * 0.18, 0.82 - (impactScale - 1) * 0.14);
        this.effects.spawnFloorInteraction(
          player.x,
          CONFIG.court.floorY,
          'land',
          player.vx,
          impactScale
        );
      }
    } else if (wasGrounded) {
      player.coyoteTimer = CONFIG.physics.coyoteTime;
    }
  }

  private checkNetFault(player: PlayerEntity, moveDir: number): void {
    if (this.rallyPhase !== 'rally' || player.grounded || player.netFaultCooldown > 0) return;
    const distNet = Math.abs(player.x - CONFIG.court.netX);
    const bodyTopY = player.y - CONFIG.physics.playerBaseHeight * player.data.heightScale;

    if (
      distNet <= CONFIG.court.netFaultZoneX &&
      bodyTopY < CONFIG.court.netTopY + 35 &&
      ((player.data.team === 'left' && moveDir > 0) ||
        (player.data.team === 'right' && moveDir < 0))
    ) {
      player.netFaultCooldown = 1.0;
      this.netFlexVel += (player.data.team === 'left' ? 1 : -1) * 240;
      this.sound.playNetHit();
      const outcome = resolveNetFault(this.rules, player.data.team);
      this.rules = outcome.state;
      this.onPointConcluded(outcome.pointWinner, outcome.reason, false);
    }
  }

  // === CONTEXTUAL J ACTION FOR HUMAN PLAYER ===

  private tryContextualHumanAction(
    player: PlayerEntity,
    aimX: number,
    aimY: number,
    mobileIntent: 'block' | 'set' | 'receive' | 'serve_float' | 'serve_jump' | null = null,
    isFeint: boolean = false,
    depthOverride: 'short' | 'deep' | null = null
  ): boolean {
    const mods = getCharacterGameplayModifiers(player, this.players);
    const hitboxes = getPlayerHitboxes(player, this.hitboxScale);
    const nearNet =
      CONFIG.court.netX - player.x <=
      HITBOX.block.netProximity * Math.max(1, mods.blockWidthMult * 0.92);

    // 1. AIRBORNE EXPLICIT MOBILE BLOCK -> ENGAGE BLOCK
    if (!player.grounded && mobileIntent === 'block' && nearNet) {
      this.engageBlockStance(player, aimX, aimY);
      return true;
    }

    // 2. AIRBORNE -> Touch 2 Setter Dump OR Short/Mid/Deep Spike / Separated Feint
    if (!player.grounded) {
      const teamTouches = this.rules.touchTeam === 'left' ? this.rules.touchCount : 0;
      const isSetterDump = teamTouches === 1 && nearNet;
      const plan = isSetterDump
        ? { variant: 'tip_drop' as SpikeVariant }
        : resolveHumanSpikePlan(player, this.ball, aimX, {
            isFeint,
            depthOverride,
          });
      const vProf = CONFIG.spikeVariants[plan.variant];
      const holdNorm = Math.max(
        0,
        Math.min(1, this.humanDirHoldTimer / Math.max(0.01, CONFIG.dirHoldControl.maxHoldSec))
      );
      player.spikeDepthOverride = depthOverride;
      player.pendingIsFeint = isFeint || isSetterDump;
      return this.startSpikeSwing(
        player,
        vProf.attackTypeMap,
        aimX,
        aimY,
        1.0,
        null,
        plan.variant,
        holdNorm
      );
    }

    if (this.ball.contactLockTimer > 0) {
      return false;
    }

    // 3. GROUNDED RCV / SET ACTION
    const teamTouches = this.rules.touchTeam === 'left' ? this.rules.touchCount : 0;
    const ballHighOverhead = this.ball.y < player.y - 78 * player.data.heightScale;

    const useSetIntent =
      mobileIntent === 'set'
        ? true
        : mobileIntent === 'receive'
          ? false
          : teamTouches === 1 || (teamTouches === 2 && ballHighOverhead);

    if (useSetIntent) {
      const mbMate = this.players.find(
        (p) => p.data.team === 'left' && p.data.id !== player.data.id && p.data.role === 'MB'
      );
      const style: SetStyle =
        aimX > 0.25
          ? mbMate && Math.abs(mbMate.x - CONFIG.court.netX) <= 185
            ? 'quick'
            : 'fast'
          : aimX < -0.25
            ? 'pipe'
            : 'open';
      const setErrX = Math.abs(this.ball.x - hitboxes.setHands.x);
      const grade: TimingGrade =
        setErrX < 24 * mods.timingWindowMult
          ? 'PERFECT'
          : setErrX < 42 * mods.timingWindowMult
            ? 'GOOD'
            : 'NORMAL';

      player.pendingActionIntent = 'set';
      player.pendingActionTimer = CONFIG.actions.intentWindowSec;
      player.pendingActionSetStyle = style;
      player.pendingActionGrade = grade;
      player.pendingActionAimX = aimX;
      player.pendingActionAimY = aimY;
      player.lockedPose = 'set';
      player.animLockTimer = 0.2;
      player.actionAnimKind = 'set';
      player.actionAnimPhase = 'execution';
      player.actionAnimTimer = 0.14;
      return true;
    }

    const recErr = Math.hypot(
      this.ball.x - hitboxes.receivePlatform.x,
      this.ball.y - hitboxes.receivePlatform.y
    );
    const grade: TimingGrade =
      recErr < 22 * mods.timingWindowMult && this.ball.y < CONFIG.court.floorY - 40
        ? 'PERFECT'
        : recErr < 38 * mods.timingWindowMult
          ? 'GOOD'
          : recErr < 56 * mods.timingWindowMult
            ? 'NORMAL'
            : 'BAD';

    // Strict tactical separation: K / RCV performs Standing Receive ONLY (never auto-dives; L / SLIDE owns Dive Lunge!)
    player.pendingActionIntent = 'receive';
    player.pendingActionTimer = CONFIG.actions.intentWindowSec;
    player.pendingActionGrade = grade;
    player.pendingActionAimX = aimX;
    player.lockedPose = 'receive';
    player.animLockTimer = 0.2;
    player.actionAnimKind = 'receive';
    player.actionAnimPhase = 'execution';
    player.actionAnimTimer = 0.14;
    return true;
  }

  // === VOLLEYBALL CONTACT EXECUTION ===

  private registerTouchAndCheckFault(player: PlayerEntity, isBlock: boolean): boolean {
    const outcome = registerBallTouch(this.rules, player.data.team, isBlock);
    this.rules = outcome.state;
    this.stats.currentRallyTouches += 1;
    this.sound.setRallyEscalation(this.stats.currentRallyTouches);
    if (this.stats.currentRallyTouches > this.stats.longestRally) {
      this.stats.longestRally = this.stats.currentRallyTouches;
    }

    this.events.emit('onTouchRegistered', {
      team: player.data.team,
      playerId: player.data.id,
      touchCount: this.rules.touchCount,
      isBlock,
      fault: outcome.fault,
    });

    if (outcome.fault && outcome.pointWinner) {
      this.onPointConcluded(outcome.pointWinner, outcome.fault, false);
      return false;
    }
    return true;
  }

  private recordDebugHit(
    player: PlayerEntity,
    hitboxKind: HitboxKind,
    centerDistPx: number,
    combinedRadiusPx: number,
    ballX: number,
    ballY: number,
    hitboxX: number,
    hitboxY: number
  ): void {
    this.exactBallFlash = true;
    this.lastDebugHit = {
      playerId: player.data.id,
      playerName: player.data.name,
      team: player.data.team,
      hitboxKind,
      centerDistPx: Number(centerDistPx.toFixed(1)),
      combinedRadiusPx: Number(combinedRadiusPx.toFixed(1)),
      ballX,
      ballY,
      hitboxX,
      hitboxY,
      ageSec: 0,
    };
  }

  private triggerCinematicDutchTilt(dir: number, tiltDeg: number, durationSec: number): void {
    const vfx = this.effects.getVfxSettings();
    if (this.shakeScale <= 0 || vfx.quality === 'low' || this.isReducedMotionActive()) return;
    const clampedDeg = Math.max(1.5, Math.min(3.5, Math.abs(tiltDeg)));
    const sign = dir >= 0 ? 1 : -1;
    this.camRollStartDeg = sign * clampedDeg;
    this.camRollDeg = this.camRollStartDeg;
    this.camRollDuration = Math.max(0.14, durationSec);
    this.camRollTimer = this.camRollDuration;
  }

  public isReducedMotionActive(): boolean {
    return this.reducedMotion || this.effects.isReducedMotion();
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = Boolean(enabled);
    this.effects.setReducedMotion(this.reducedMotion);
    if (this.reducedMotion) {
      this.shakeTrauma = 0;
      this.camRollDeg = 0;
      this.camRollTimer = 0;
      resetDirectionalImpact(this.directionalImpact);
    }
  }

  public getLastTouchFeedback(): {
    packet: TouchFeedbackPacket;
    plan: ResolvedTouchFeedbackPlan;
  } | null {
    return this.lastTouchFeedback;
  }

  public getSimulationTick(): number {
    return this.simulationTick;
  }

  /**
   * Unified per-touch feedback dispatcher shared across VFX, Camera, and Audio.
   * Guarantees one primary response per touchId, zero hitstop/audio stacking,
   * clean trail/shake cancellation on direction reversal, and reducedMotion safety.
   */
  private dispatchTouchFeedback(params: {
    candidates: readonly TouchFeedbackKind[];
    player: PlayerEntity;
    contact?: { x: number; y: number };
    prevVx: number;
    outVx: number;
    outVy: number;
    incomingSpeedKmh?: number;
    grade: TimingGrade;
    skillId: SkillId | null;
    color: string;
    label?: string;
    skipAudio?: boolean;
  }): ResolvedTouchFeedbackPlan {
    const contact = params.contact ?? this.ball;
    const touchId = ++this.touchSeq;
    const kind = selectPrimaryTouchKind(params.candidates);
    const speedPx = Math.hypot(params.outVx, params.outVy);
    const speedKmh = Math.round(pxSpeedToKmh(speedPx));
    const directionReversed =
      Math.abs(params.prevVx) > 25 &&
      Math.abs(params.outVx) > 25 &&
      Math.sign(params.prevVx) !== Math.sign(params.outVx);

    const packet: TouchFeedbackPacket = {
      touchId,
      kind,
      x: contact.x,
      y: contact.y,
      outVx: params.outVx,
      outVy: params.outVy,
      speedPx,
      speedKmh,
      incomingSpeedKmh: params.incomingSpeedKmh,
      grade: params.grade,
      skillId: params.skillId,
      charHeightH: resolveCharHeightH(params.player.data.heightScale),
      color: params.color,
      label: params.label,
      directionReversed: directionReversed || kind === 'block_success' || kind === 'block_break',
    };

    const plan = resolveTouchFeedbackPlan(packet, {
      reducedMotion: this.isReducedMotionActive(),
      hitstopScale: this.hitstopScale,
      shakeScale: this.shakeScale,
      lowQuality: this.effects.getQualityPreset() === 'low',
      maxHitstopSteps: this.mode === 'online' ? 2 : 4,
    });

    this.lastTouchFeedback = { packet, plan };

    // 1. On direction reversal or block, sever leftover trail and cancel stale camera kick
    if (plan.severOldTrail) {
      this.incomingTrail.clear();
      this.ball.trail.length = 0;
      this.trailCount = 1;
      Object.assign(this.trailPool[0], { x: contact.x, y: contact.y, speed: speedPx });
      this.trailHead = 1;
    }
    if (plan.cancelPreviousShake) {
      resetDirectionalImpact(this.directionalImpact);
      this.shakeTrauma = 0;
      this.camRollDeg = 0;
      this.camRollTimer = 0;
    }

    // 2. Non-stacking hit-stop: always replace/set strictly to this touch's resolved duration
    this.hitstopTimer = plan.hitstopSec;

    // 3. Camera response (directional kick, bounded zoom <= 3%, rebound tracking)
    if (plan.cameraTrauma > 0) {
      this.addTrauma(plan.cameraTrauma);
    }
    if (plan.cameraKickPx > 0 || plan.cameraZoomBoost > 0) {
      triggerDirectionalImpact(
        this.directionalImpact,
        params.outVx,
        params.outVy,
        plan.cameraKickPx,
        plan.cameraZoomBoost,
        contact.x,
        contact.y,
        plan.cancelPreviousShake
      );
    }
    if (plan.cameraZoomBoost > 0 || plan.cameraTrackRebound) {
      this.spikeZoomTimer = Math.min(plan.cameraQuickReturnSec, 0.24);
      this.skillZoomBoost = Math.min(0.03, plan.cameraZoomBoost);
      this.camFocusX = plan.cameraTrackRebound ? contact.x + params.outVx * 0.08 : contact.x;
      this.camFocusY = plan.cameraTrackRebound ? contact.y + params.outVy * 0.08 : contact.y;
    }
    if (plan.cameraTiltDeg > 0) {
      this.triggerCinematicDutchTilt(params.outVx >= 0 ? 1 : -1, plan.cameraTiltDeg, plan.cameraQuickReturnSec);
    }

    // 4. H-scaled point-of-contact VFX + single offset callout
    this.effects.spawnTouchFeedbackCue(plan, packet);
    if (plan.allowFullscreenFlash) {
      this.effects.triggerBaseImpactFrame('bw', contact.x, contact.y, 2);
    }

    // 5. Deduplicated audio cue per touchId
    if (!params.skipAudio) {
      this.sound.playTouchFeedback(plan, packet);
    }

    return plan;
  }

  private startDiveLunge(player: PlayerEntity, grade: TimingGrade, aimX: number): void {
    if (
      player.actionCooldown > 0 ||
      player.pendingActionIntent === 'dive' ||
      player.lockedPose === 'dive' ||
      (!player.data.isHuman && (player.aiDiveCooldown ?? 0) > 0)
    ) {
      return;
    }
    // Smart Slide direction:
    // - If human explicitly holds A/D (|aimX| > 0.15), honor their directional intent!
    // - Otherwise predict ball landing X over next 0.38s so we lunge toward where the ball WILL drop
    //   (instead of lunging backward away from a fast spike flying overhead!).
    let lungeDir: 1 | -1;
    if (player.data.isHuman && Math.abs(aimX) > 0.15) {
      lungeDir = aimX > 0 ? 1 : -1;
    } else {
      const pred = predictBallTrajectory(this.ball);
      const targetX = Math.abs(pred.landX - player.x) >= 18 ? pred.landX : this.ball.x;
      lungeDir = targetX >= player.x ? 1 : -1;
    }
    player.vx = lungeDir * CONFIG.actions.diveLungeSpeed;
    consumeActionStamina(player, 'dive');
    const isAiDive = !player.data.isHuman;
    if (isAiDive) {
      const extraAiCost = Math.max(0, AI_CONFIG.dive.aiDiveStaminaCost - CONFIG.actions.diveStaminaCost);
      player.stamina = Math.max(0, player.stamina - extraAiCost);
      const effDiff: Difficulty = player.data.team === 'left' ? 'normal' : this.difficulty;
      player.aiDiveCooldown = AI_CONFIG.dive.cooldownSecByDifficulty[effDiff];
    }
    player.pendingActionIntent = 'dive';
    player.pendingActionTimer = CONFIG.actions.diveDuration;
    player.pendingActionGrade = grade;
    player.pendingActionAimX = aimX;
    player.lockedPose = 'dive';
    player.animLockTimer =
      CONFIG.actions.diveDuration + (isAiDive ? AI_CONFIG.dive.aiPostDiveExtraRecoverySec : 0);
    player.actionAnimKind = 'dive';
    player.actionAnimPhase = 'anticipation';
    player.actionAnimTimer = 0.08;
    triggerSquash(player.rig, 1.18, 0.84);
    setRigExpression(player.rig, 'effort', 0.45);
    this.sound.playShoeSqueak(0.95);
    this.nextFx.emit('dive',{x:player.x,y:CONFIG.court.floorY,vx:player.vx,vy:0});
    this.effects.spawnFloorInteraction(player.x, CONFIG.court.floorY, 'dive', lungeDir, 1.05);
    // Initial Slide Afterimage ghost on hard save launch
    this.boomAfterimages.push({
      data: player.data,
      x: player.x,
      y: player.y,
      facing: lungeDir,
      pose: { ...player.rig.blendPose },
      alpha: 0.46,
    });
    if (this.boomAfterimages.length > 6) this.boomAfterimages.shift();
    this.boomAfterimageSampleTimer = 0.04;
  }

  private handleSweptContactHit(hit: ContactHitResult): void {
    this.recordDebugHit(
      hit.player,
      hit.hitboxKind,
      hit.centerDistPx,
      hit.combinedRadiusPx,
      hit.ballX,
      hit.ballY,
      hit.hitboxX,
      hit.hitboxY
    );

    const intentGrade = hit.player.pendingActionGrade;
    const intentAimX = hit.player.pendingActionAimX ?? 0;
    const intentAimY = hit.player.pendingActionAimY ?? 0;
    const intentSetStyle = hit.player.pendingActionSetStyle ?? 'open';
    hit.player.pendingActionIntent = null;
    hit.player.pendingActionTimer = 0;

    switch (hit.hitboxKind) {
      case 'block':
        this.applyBlockImpact(hit.player);
        break;
      case 'spikeHand':
        this.executeSpikeFromHitbox(hit.player, hit.hitboxY);
        break;
      case 'setHands':
        this.performSet(
          hit.player,
          intentSetStyle,
          intentGrade ?? 'GOOD',
          intentAimX,
          intentAimY
        );
        break;
      case 'diveReach':
        this.performDive(hit.player, intentGrade ?? 'NORMAL', intentAimX);
        break;
      case 'receivePlatform':
      default:
        this.performReceive(hit.player, intentGrade ?? 'GOOD', intentAimX);
        break;
    }
  }

  private performReceive(player: PlayerEntity, grade: TimingGrade, aimX: number): void {
    if (!this.registerTouchAndCheckFault(player, false)) return;

    const team = player.data.team;
    const isThirdTouch = this.rules.touchCount >= 3;
    const setter = this.players.find((p) => p.data.team === team && p.data.role === 'S');
    const optimalSetX = this.ai.getOptimalSetterX(team);
    const setterX =
      setter && setter.data.id !== player.data.id
        ? optimalSetX * 0.55 + setter.x * 0.45
        : optimalSetX;

    // 3. Thunder Spike — Sliding Pierce receive degradation + Team Guard Shield check
    const incomingFromOpponent =
      this.ball.lastTouchTeam !== null && this.ball.lastTouchTeam !== team && !isThirdTouch;
    const incomingSpd = Math.hypot(this.ball.vx, this.ball.vy);
    const shieldOutcome =
      incomingFromOpponent && this.mode !== 'training'
        ? applyReceiveToTeamShield(
            this.teamShield,
            player,
            incomingSpd,
            this.ball.lastAttackerAttack ?? 75,
            grade,
            Math.random,
            this.ball.shieldDamageMult ?? 1
          )
        : {
            shieldDamage: 0,
            shieldRemaining: team === 'left' ? this.teamShield.left : this.teamShield.right,
            maxShield: team === 'left' ? this.teamShield.maxLeft : this.teamShield.maxRight,
            shieldBroken: false,
            shieldBreakLevel: 0 as 0 | 1 | 2 | 3,
            breakTriggerCounted: false,
            isChanceBall: false,
            effectiveGrade: grade,
            lowShieldDegraded: false,
            isOverpass: false,
            passQualityFactor: 1,
          };

    const wasThunderReceive =
      Boolean(this.ball.isThunderSpike) && incomingFromOpponent;
    const effectiveGrade: TimingGrade = shieldOutcome.shieldBroken
      ? 'BAD'
      : wasThunderReceive
        ? grade === 'PERFECT'
          ? 'GOOD'
          : grade === 'GOOD'
            ? 'NORMAL'
            : 'BAD'
        : grade;

    // A1.3: On Touch 3 grounded forearm rescue, clear safely over the net into opponent court!
    const launch = isThirdTouch
      ? {
          ...computeSetLaunch(player, this.ball, 'open', true, null, aimX, 0),
          isHeavyDig: false,
          isOverpass: false,
        }
      : computeReceiveLaunch(player, this.ball, setterX, effectiveGrade, aimX, Math.random, {
          isShieldBreak: shieldOutcome.shieldBroken,
          shieldBreakLevel: shieldOutcome.shieldBreakLevel,
          isChanceBall: shieldOutcome.isChanceBall,
          isOverpass: shieldOutcome.isOverpass,
          lowShieldDegraded: shieldOutcome.lowShieldDegraded,
          passQualityFactor: shieldOutcome.passQualityFactor,
        });
    this.lastPassWasEmergencyByTeam[team] = Boolean(
      shieldOutcome.lowShieldDegraded || shieldOutcome.shieldBroken
    );

    this.ball.vx = launch.vx;
    this.ball.vy = launch.vy;
    this.ball.spin = launch.spin;
    this.ball.angularVelocity = (team === 'left' ? 1 : -1) * 4;
    this.ball.isFloatServe = false;
    this.ball.isServeBall = false;
    this.ball.isThunderSpike = false;
    this.ball.thunderPierceActive = false;
    this.ball.isTopspinFeint = false;
    this.ball.zapZapTossActive = false;
    this.ball.sweetSpotActive = false;
    this.pendingPreFloorSlowMo = false;
    this.cinematicSlamSlowMoTimer = 0;
    this.ball.straightFlightActive = false;
    this.ball.straightFlightOrigTeam = null;
    this.ball.lastActionWasShutDownBlock = false;
    this.ball.postPointBlastBounce = false;
    this.ball.ballTrailElement = 'none';
    this.ball.slidingPiercePower = 0;
    this.ball.shieldDamageMult = 1;
    this.ball.lastAttackerAttack = 0;
    this.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
    this.ball.impulseSeq += 1;
    this.ball.lastTouchTeam = team;
    this.ball.lastTouchPlayerId = player.data.id;
    this.ball.lastActionWasSpike = false;
    this.ball.lastActionWasBlock = false;
    this.ball.lastAttackType = null;
    this.ball.lastSpikeVariant = null;
    this.ball.lastSetStyle = null;
    this.ball.lastActionGrade = effectiveGrade;
    this.ball.lastSkillId = null;
    this.ball.lastSkillCharId = null;
    this.nextContact('receive',player.skillActiveTimer>0 ? player.data.id : null);
    this.ball.lastSkillColor = null;
    this.ball.hitFlash = shieldOutcome.shieldBroken || wasThunderReceive ? 0.16 : 0.08;

    const breakTierCfg = shieldOutcome.shieldBroken
      ? shieldOutcome.shieldBreakLevel <= 1
        ? CONFIG.teamShield.breakTiers.tier1
        : shieldOutcome.shieldBreakLevel === 2
          ? CONFIG.teamShield.breakTiers.tier2
          : CONFIG.teamShield.breakTiers.tier3
      : null;

    const incomingKmh = pxSpeedToKmh(incomingSpd);
    this.pendingPreFloorSlowMo = false;
    this.cinematicSlamSlowMoTimer = 0;
    this.ball.lastActionWasShutDownBlock = false;
    // Heavy Receive Knockback (150–250 px/s backward skid + shoe dust + heavy dig thud, zero input lock!)
    if (!shieldOutcome.shieldBroken && incomingKmh >= 115 && player.grounded) {
      const recoilDir: 1 | -1 = player.data.team === 'left' ? -1 : 1;
      const knockRatio = Math.max(0, Math.min(1, (incomingKmh - 115) / 55));
      const knockSpeed = 150 + knockRatio * 100;
      player.vx = recoilDir * knockSpeed;
      player.rig.visualPushX = recoilDir * (7 + knockRatio * 6);
      player.rig.knockbackAnimTimer = 0.26;
      this.effects.spawnFloorInteraction(
        player.x,
        CONFIG.court.floorY,
        'dive',
        recoilDir * knockSpeed * 0.85,
        0.92 + knockRatio * 0.3
      );
      this.sound.playShoeSqueak(0.95, player.x);
      this.sound.playFloorBounce(0.55 + knockRatio * 0.25, player.x, true);
    }

    if (shieldOutcome.shieldBroken && breakTierCfg) {
      const teamPlayers = this.players.filter((p) => p.data.team === player.data.team);
      const breakCount =
        player.data.team === 'left'
          ? this.teamShield.leftRallyBreakCount
          : this.teamShield.rightRallyBreakCount;
      applyShieldBreakMoraleDip(teamPlayers, breakCount);
      const staggerDur = breakTierCfg.staggerSec;
      const recoilDir: 1 | -1 = player.data.team === 'left' ? -1 : 1;
      player.staggerTimer = staggerDur;
      player.rig.visualPushX = recoilDir * (14 + shieldOutcome.shieldBreakLevel * 4);
      player.rig.knockbackAnimTimer = Math.max(0.32, staggerDur);
      player.vx = recoilDir * breakTierCfg.knockbackVx;
      this.hitstopTimer = Math.max(this.hitstopTimer, breakTierCfg.hitstopSec * this.hitstopScale);
      this.addTrauma(breakTierCfg.trauma * this.shakeScale);
      this.effects.spawnShieldBreakShatter(
        this.ball.x,
        this.ball.y,
        recoilDir,
        Math.max(1, Math.min(3, shieldOutcome.shieldBreakLevel)) as 1 | 2 | 3,
        player.x,
        CONFIG.court.floorY - 4
      );
      this.effects.spawnCallout(
        breakTierCfg.callout,
        this.ball.x,
        this.ball.y - 48,
        '#FF5945',
        1.06 + shieldOutcome.shieldBreakLevel * 0.06
      );
    } else if (shieldOutcome.isOverpass) {
      this.effects.spawnCallout(
        'OVERPASS · CHANCE BALL!',
        this.ball.x,
        this.ball.y - 46,
        '#FFD447',
        1.08
      );
    } else if (wasThunderReceive) {
      player.rig.visualPushX = -player.facing * 12;
      this.effects.spawnCallout(
        'SLIPPED!',
        this.ball.x,
        this.ball.y - 42,
        NISHIKAWA_CONFIG.visuals.auraPrimary,
        0.96
      );
      this.effects.spawnImpactBurst(
        this.ball.x,
        this.ball.y,
        'NORMAL',
        false,
        0.95,
        NISHIKAWA_CONFIG.visuals.auraPrimary
      );
    } else if (shieldOutcome.isChanceBall) {
      this.effects.spawnCallout(
        'CHANCE BALL!',
        this.ball.x,
        this.ball.y - 44,
        '#34D399',
        1.04
      );
    } else if (grade === 'PERFECT' && !shieldOutcome.shieldBroken && !shieldOutcome.isOverpass) {
      this.grantTeamFever(player.data.team, 'perfect_receive', this.ball.x, this.ball.y - 36);
      applyMoraleRelief(
        this.players.filter((p) => p.data.team === player.data.team),
        'perfect_receive'
      );
    } else if (isThirdTouch && hasCharacteristic(player, 'high_3rd_ball')) {
      this.effects.spawnCallout(
        'HIGH 3RD BALL!',
        this.ball.x,
        this.ball.y - 38,
        NISHIKAWA_CONFIG.visuals.auraPrimary,
        0.92
      );
    }

    consumeActionStamina(player, 'receive');
    player.actionAnimKind = 'receive';
    player.actionAnimPhase = 'execution';
    player.actionAnimTimer = shieldOutcome.shieldBroken ? 0.22 : 0.14;
    player.lockedPose = shieldOutcome.shieldBroken ? 'stagger' : 'receive';
    player.animLockTimer = breakTierCfg ? breakTierCfg.staggerSec : 0.28;
    player.actionCooldown = breakTierCfg
      ? Math.max(CONFIG.actions.cooldown, breakTierCfg.staggerSec)
      : CONFIG.actions.cooldown;
    triggerSquash(player.rig, 1.18, 0.84);
    setRigExpression(player.rig, shieldOutcome.shieldBroken ? 'shocked' : 'focused', 0.55);

    this.events.emit('onReceiveContact', {
      team,
      playerId: player.data.id,
      grade: effectiveGrade,
      timingBias: 'perfect',
      incomingSpeedPx: incomingSpd,
      shieldDamage: shieldOutcome.shieldDamage,
      shieldRemaining: shieldOutcome.shieldRemaining,
      shieldBroken: shieldOutcome.shieldBroken,
      shieldBreakLevel: shieldOutcome.shieldBreakLevel,
      isChanceBall: shieldOutcome.isChanceBall,
      isHeavyDig: launch.isHeavyDig,
      ballX: this.ball.x,
      ballY: this.ball.y,
    });
    this.ball.isSkyballServe = false;

    this.recordContribution(player, 'receive', 1);
    if (effectiveGrade === 'PERFECT') {
      this.recordContribution(player, 'perfect', 1);
      player.skillCooldown = Math.max(0, player.skillCooldown - CONFIG.skills.perfectHitCooldownRefundSec * 0.6);
    }

    const rcvSig = resolveSkillVfxSignature(player.data.id, player.data.skill.id);
    const rcvLabel =
      player.data.isHuman
        ? grade === 'PERFECT'
          ? launch.isHeavyDig
            ? 'PERFECT DIG!'
            : 'PERFECT RCV!'
          : grade === 'GOOD'
            ? launch.isHeavyDig
              ? 'GREAT DIG!'
              : 'NICE RCV!'
            : grade === 'NORMAL'
              ? 'RECEIVE'
              : 'OFF TIMING'
        : undefined;
    this.dispatchTouchFeedback({
      candidates: ['receive'],
      player,
      prevVx: -launch.vx,
      outVx: launch.vx,
      outVy: launch.vy,
      incomingSpeedKmh: Math.round(pxSpeedToKmh(incomingSpd)),
      grade: effectiveGrade,
      skillId: null,
      color: grade === 'PERFECT' ? '#FFD447' : rcvSig.primaryColor,
      label: rcvLabel,
    });
    this.effects.spawnReceiveEventVfx(
      this.ball.x,
      this.ball.y,
      launch.vx,
      launch.vy,
      rcvSig.primaryColor,
      Boolean(launch.isHeavyDig),
      player.x,
      CONFIG.court.floorY - 4
    );

    if (launch.isHeavyDig) {
      player.rig.visualPushX = -player.facing * (effectiveGrade === 'PERFECT' ? 6 : 10);
      this.effects.spawnFloorInteraction(
        player.x,
        CONFIG.court.floorY,
        'step_turn',
        -player.facing * 240,
        0.92
      );
    }

    if (player.data.isHuman) {
      this.stats.receivesSucceeded += 1;
      this.recordTimingFeedback(grade, 'RECEIVE');
      if (grade === 'PERFECT') {
        this.stats.perfectHits += 1;
      } else if (grade === 'GOOD') {
        this.stats.goodHits += 1;
      }
      if (
        this.mode === 'training' &&
        this.getActiveTrainingSpec()?.engineKind === 'receive_feed' &&
        !this.trainingRepScored
      ) {
        this.trainingHumanTouchedRep = true;
        this.recordTrainingTelemetry(Math.round(pxSpeedToKmh(incomingSpd)));
        const pts = grade === 'PERFECT' ? 100 : grade === 'GOOD' ? 85 : grade === 'NORMAL' ? 65 : 35;
        this.completeTrainingRep(
          grade !== 'BAD',
          grade === 'PERFECT',
          pts,
          launch.isHeavyDig ? `Heavy Dig ${grade}! (+${pts})` : `Receive ${grade}! (+${pts})`,
          grade === 'GOOD'
        );
      }
      if (
        this.tutorialSession?.active &&
        !this.tutorialSession.repScored &&
        this.tutorialSession.stepIndex === 0
      ) {
        this.tutorialSession.humanTouchedRep = true;
        this.finishTutorialRep(true, `Clean RCV (${grade})!`);
      }
    }
    this.emitHud(true);
  }

  private performDive(player: PlayerEntity, grade: TimingGrade, aimX: number): void {
    if (!this.registerTouchAndCheckFault(player, false)) return;

    const team = player.data.team;
    if (player.lockedPose !== 'dive') {
      const lungeDir = this.ball.x >= player.x ? 1 : -1;
      // Physically bounded forward burst — never teleports!
      player.vx = lungeDir * CONFIG.actions.diveLungeSpeed;
      consumeActionStamina(player, 'dive');
    }

    const isThirdTouch = this.rules.touchCount >= 3;
    const setter = this.players.find((p) => p.data.team === team && p.data.role === 'S');
    const optimalSetX = this.ai.getOptimalSetterX(team);
    const setterX =
      setter && setter.data.id !== player.data.id
        ? optimalSetX * 0.55 + setter.x * 0.45
        : optimalSetX;

    // Dive never drains Team Guard Shield; instead it reacts to generalized slidingPiercePower
    const incomingDiveSpeed = Math.hypot(this.ball.vx, this.ball.vy);
    const incomingFromOpponent = this.ball.lastTouchTeam !== team && !isThirdTouch;
    const piercePower = incomingFromOpponent
      ? Math.max(
          this.ball.slidingPiercePower ?? 0,
          this.ball.isThunderSpike ? NISHIKAWA_CONFIG.thunderSpike.slidingPiercePower : 0
        )
      : 0;
    const pierceRes = computeDiveSlidingPierce(grade, piercePower);
    const effectiveDiveGrade: TimingGrade = pierceRes.effectiveGrade;

    const launch = isThirdTouch
      ? computeSetLaunch(player, this.ball, 'open', true, null, aimX, 0)
      : computeDiveSaveLaunch(player, this.ball, setterX, effectiveDiveGrade, aimX);
    this.lastPassWasEmergencyByTeam[team] = !isThirdTouch;
    if (!isThirdTouch && incomingDiveSpeed > 520) {
      this.effects.spawnCallout('EMERGENCY SAVE!', this.ball.x, this.ball.y - 42, '#5CE1FF', 0.96);
    }
    // Emergency dive launches slightly higher & softer to buy teammates recovery time
    this.ball.vx = launch.vx;
    this.ball.vy = launch.vy;
    this.ball.spin = launch.spin;
    this.ball.angularVelocity = (team === 'left' ? 1 : -1) * 5;
    this.ball.isFloatServe = false;
    this.ball.isServeBall = false;
    this.ball.isThunderSpike = false;
    this.ball.thunderPierceActive = false;
    this.ball.isTopspinFeint = false;
    this.ball.zapZapTossActive = false;
    this.ball.sweetSpotActive = false;
    this.pendingPreFloorSlowMo = false;
    this.cinematicSlamSlowMoTimer = 0;
    this.ball.straightFlightActive = false;
    this.ball.straightFlightOrigTeam = null;
    this.ball.lastActionWasShutDownBlock = false;
    this.ball.postPointBlastBounce = false;
    this.ball.ballTrailElement = 'none';
    this.ball.slidingPiercePower = 0;
    this.ball.shieldDamageMult = 1;
    this.ball.lastAttackerAttack = 0;
    this.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
    this.ball.impulseSeq += 1;
    this.ball.lastTouchTeam = team;
    this.ball.lastTouchPlayerId = player.data.id;
    this.ball.lastActionWasSpike = false;
    this.ball.lastActionWasBlock = false;
    this.ball.lastAttackType = null;
    this.ball.lastSpikeVariant = null;
    this.ball.lastSetStyle = null;
    this.ball.lastActionGrade = effectiveDiveGrade;
    this.ball.lastSkillId = null;
    this.ball.lastSkillCharId = null;
    this.nextContact('receive',player.skillActiveTimer>0 ? player.data.id : null);
    this.ball.lastSkillColor = null;
    this.ball.hitFlash = 0.1;

    if (pierceRes.degraded) {
      this.effects.spawnCallout(
        'SLIPPED!',
        this.ball.x,
        this.ball.y - 44,
        NISHIKAWA_CONFIG.visuals.auraPrimary,
        0.96
      );
    }

    this.events.emit('onDiveSave', {
      team,
      playerId: player.data.id,
      grade: effectiveDiveGrade,
      incomingSpeedPx: incomingDiveSpeed,
      slidingPiercePower: piercePower,
      degraded: pierceRes.degraded,
      ballX: this.ball.x,
      ballY: this.ball.y,
    });
    this.ball.isSkyballServe = false;

    player.actionAnimKind = 'dive';
    player.actionAnimPhase = 'execution';
    player.actionAnimTimer = 0.2;
    player.lockedPose = 'dive';
    player.animLockTimer = CONFIG.actions.diveDuration;
    player.actionCooldown = CONFIG.actions.cooldown + 0.18;
    triggerSquash(player.rig, 1.24, 0.78);
    setRigExpression(player.rig, 'effort', 0.55);

    this.recordContribution(player, 'receive', 1);
    if (team === 'left') {
      this.stats.divesMade += 1;
      if (player.data.isHuman) {
        this.stats.receivesSucceeded += 1;
        this.recordTimingFeedback('GOOD', 'SLIDE SAVE');
        if (
          this.mode === 'training' &&
          this.getActiveTrainingSpec()?.engineKind === 'receive_feed' &&
          !this.trainingRepScored
        ) {
          this.trainingHumanTouchedRep = true;
          this.recordTrainingTelemetry();
          this.completeTrainingRep(true, false, 92, 'Dive Save! (+92)', true);
        }
        if (
          this.tutorialSession?.active &&
          !this.tutorialSession.repScored &&
          this.tutorialSession.stepIndex === 0
        ) {
          this.tutorialSession.humanTouchedRep = true;
          this.finishTutorialRep(true, 'Great SLIDE save · 0 Shield drained!');
        }
      }
    }

    this.dispatchTouchFeedback({
      candidates: ['dive'],
      player,
      prevVx: -launch.vx,
      outVx: launch.vx,
      outVy: launch.vy,
      incomingSpeedKmh: Math.round(pxSpeedToKmh(incomingDiveSpeed)),
      grade: effectiveDiveGrade,
      skillId: null,
      color: '#7CE0F9',
      label: 'SLIDE SAVE!',
    });
    this.triggerSpecialBanner(player, 'SLIDE SAVE!', '#7CE0F9');
    const diveHairTint = resolveCharacterAppearance(player.data).palette.hairBase || '#7CE0F9';
    const diveDir = Math.abs(player.vx) > 20 ? Math.sign(player.vx) : player.facing;
    this.nextFx.emit('dive',{x:player.x,y:CONFIG.court.floorY,vx:player.vx,vy:0});
    this.effects.spawnFloorInteraction(player.x, CONFIG.court.floorY, 'dive', player.vx || player.facing, 1.15);
    this.effects.spawnImpactBurst(this.ball.x, this.ball.y, 'GOOD', false, 0.88);
    this.emitHud(true);
  }

  private performSet(
    player: PlayerEntity,
    style: SetStyle,
    grade: TimingGrade,
    aimX: number,
    aimY: number
  ): void {
    if (!this.registerTouchAndCheckFault(player, false)) return;

    const team = player.data.team;
    const isThirdTouch = this.rules.touchCount >= 3;

    // Smart Set targeting:
    // - If AI Setter on left team sets while Human is actively attacking -> set cleanly to Human!
    // - If Human is idle/out of attack position -> set cleanly to AI MB/WS so team completes Receive->Set->Spike!
    // - If Human is Setter -> aim cleanly toward the best AI attacker lane (adjusted by Human aimX)!
    let targetOverride: number | null = null;
    if (!isThirdTouch) {
      const dir = team === 'left' ? 1 : -1;
      const mates = this.players.filter((p) => p.data.team === team && p.data.id !== player.data.id);
      const human = mates.find((p) => p.data.isHuman) ?? null;
      const mb = mates.find((p) => p.data.role === 'MB') ?? null;
      const ws = mates.find((p) => p.data.role === 'WS') ?? null;

      if (team === 'left' && !player.data.isHuman) {
        const humanDistNet = human ? Math.abs(human.x - CONFIG.court.netX) : 999;
        const humanActivelyAttacking = Boolean(
          human && (!human.grounded || Math.abs(human.vx) > 35 || humanDistNet < 260)
        );
        if (style === 'quick' && mb && !mb.data.isHuman) {
          targetOverride = Math.max(CONFIG.court.netX - 115, Math.min(CONFIG.court.netX - 68, mb.x + 12));
        } else if (human && humanActivelyAttacking) {
          const wantPipe = humanDistNet > CONFIG.court.attackLineOffset - 15;
          targetOverride = wantPipe
            ? Math.max(CONFIG.court.leftBoundX + 95, Math.min(CONFIG.court.netX - 185, human.x + 40))
            : Math.max(CONFIG.court.netX - 220, Math.min(CONFIG.court.netX - 78, human.x + 42));
        } else {
          // Human is idle/passive -> set directly to an AI attacker so the team ALWAYS finishes the attack!
          const aiHitter = (style === 'quick' ? mb : ws ?? mb) ?? mates[0];
          if (aiHitter) {
            targetOverride = Math.max(
              CONFIG.court.netX - 225,
              Math.min(CONFIG.court.netX - 74, aiHitter.x + 28)
            );
          }
        }
      } else if (player.data.isHuman) {
        // Human acting as Setter: smoothly lead the best AI attacker based on chosen set style!
        const aiTarget = style === 'quick' ? (mb ?? ws) : style === 'pipe' ? (ws ?? mb) : (ws ?? mb);
        if (aiTarget) {
          targetOverride = aiTarget.x + dir * (style === 'quick' ? 16 : 34);
        }
      } else {
        // Right team AI setter targets its best ready hitter
        const aiHitter = style === 'quick' ? (mb ?? ws) : (ws ?? mb);
        if (aiHitter) {
          targetOverride = aiHitter.x + dir * (style === 'quick' ? 14 : 32);
        }
      }
    }

    const wasEmergencyPass = this.lastPassWasEmergencyByTeam[team];
    this.lastPassWasEmergencyByTeam[team] = false;
    const launch = computeSetLaunch(player, this.ball, style, isThirdTouch, targetOverride, aimX, aimY, {
      isEmergencyPass: wasEmergencyPass,
    });
    if (!isThirdTouch && player.data.role === 'S') {
      const setterProf = getSetterPersonality(player.data.id);
      this.effects.spawnCallout(
        launch.personalityCallout,
        this.ball.x,
        this.ball.y - 38,
        setterProf.calloutColor,
        0.9
      );
    }
    const consumedSetSkill = consumeArmedSkill(player, 'set');
    const setCharMods = getCharacteristicModifiers(player, {
      isQuickSet: launch.setStyle === 'quick' || launch.setStyle === 'fast',
      isThirdTouch,
    });

    this.ball.vx = launch.vx;
    this.ball.vy = launch.vy;
    this.ball.spin = launch.spin;
    this.ball.angularVelocity = (team === 'left' ? 1 : -1) * 2.6;
    this.ball.isFloatServe = false;
    this.ball.isServeBall = false;
    this.ball.isSkyballServe = false;
    this.ball.isThunderSpike = false;
    this.ball.thunderPierceActive = false;
    this.ball.isTopspinFeint = false;
    this.ball.zapZapTossActive = false;
    this.ball.sweetSpotActive = !isThirdTouch && Boolean(setCharMods.enableSweetSpot);
    this.pendingPreFloorSlowMo = false;
    this.cinematicSlamSlowMoTimer = 0;
    this.ball.straightFlightActive = false;
    this.ball.straightFlightOrigTeam = null;
    this.ball.lastActionWasShutDownBlock = false;
    this.ball.postPointBlastBounce = false;
    this.ball.ballTrailElement = consumedSetSkill
      ? getSpikeSkillRecipe(player.data.id).trailElement
      : 'none';
    this.ball.shieldDamageMult = 1;
    this.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
    this.ball.impulseSeq += 1;
    this.ball.lastTouchTeam = team;
    this.ball.lastTouchPlayerId = player.data.id;
    this.ball.lastActionWasSpike = false;
    this.ball.lastActionWasBlock = false;
    this.ball.lastAttackType = null;
    this.ball.lastSpikeVariant = null;
    this.ball.lastSetStyle = launch.setStyle;
    this.ball.lastActionGrade = grade;
    const consumedSetSig = consumedSetSkill ? resolveSkillVfxSignature(player.data.id, consumedSetSkill) : null;
    this.ball.lastSkillId = consumedSetSkill;
    this.ball.lastSkillCharId = consumedSetSkill ? player.data.id : null;
    const specialSet = this.ball.sweetSpotActive || player.data.id === 'cn_nghiem' ||
      (player.data.skill.trigger === 'set' && (player.charState?.rallyActive || player.skillActiveTimer > 0));
    this.nextContact('set',specialSet ? player.data.id : this.ball.lastSkillCharId, null, player);
    this.ball.lastSkillColor = consumedSetSig ? consumedSetSig.primaryColor : null;
    this.ball.hitFlash = consumedSetSkill || setCharMods.enableSweetSpot ? 0.16 : 0.08;

    if (this.ball.sweetSpotActive) {
      this.effects.spawnCallout('SWEET SPOT!', this.ball.x, this.ball.y - 44, '#FFD447', 1.05);
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_cn_nghiem_sweet_spot',
        characterId: player.data.id,
        phase: 'set_release',
        x: this.ball.x,
        y: this.ball.y,
        targetX: this.ball.x + launch.vx * 0.42,
        targetY: CONFIG.court.netTopY - 46,
        isSweetSpot: true,
        stance: ensureCharState(player).stance,
      });
    } else if (isThirdTouch && hasCharacteristic(player, 'high_3rd_ball')) {
      this.effects.spawnCallout(
        'HIGH 3RD BALL!',
        this.ball.x,
        this.ball.y - 38,
        NISHIKAWA_CONFIG.visuals.auraPrimary,
        0.95
      );
    }
    if (player.data.id === 'cn_nghiem') {
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_cn_nghiem_multiverse_tempo',
        characterId: 'cn_nghiem',
        phase: 'set_release',
        x: this.ball.x,
        y: this.ball.y,
        dirX: launch.vx,
        dirY: launch.vy,
        stance: ensureCharState(player).stance,
      });
    } else if (player.data.id === 'celeste') {
      const cState = ensureCharState(player);
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_celeste_celestial_orbit',characterId:player.data.id,phase:'set_release',
        x:this.ball.x,y:this.ball.y,dirX:launch.vx,dirY:launch.vy,stackCount:cState.stacks.celestial??0,
      });
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_celeste_symphony_stance',
        characterId: 'celeste',
        phase: 'set_release',
        x: this.ball.x,
        y: this.ball.y,
        dirX: launch.vx,
        dirY: launch.vy,
        stance: cState.stance,
        stackCount: cState.stacks.celestial ?? 0,
      });
    }

    consumeActionStamina(player, 'set');
    player.actionAnimKind = consumedSetSkill ? 'skill' : 'set';
    player.actionAnimPhase = 'execution';
    player.actionAnimTimer = 0.15;
    player.lockedPose = consumedSetSkill ? player.data.skill.poseName : 'set';
    player.animLockTimer = 0.3;
    player.actionCooldown = CONFIG.actions.cooldown;
    triggerSquash(player.rig, 0.9, 1.14);
    setRigExpression(player.rig, 'focused', 0.45);

    if (setCharMods.teamTempoOnSet) {
      const buffDur =
        setCharMods.teamTempoBuffDurationSec > 0
          ? setCharMods.teamTempoBuffDurationSec
          : CONFIG.skills.blueTempoBuffDuration;
      for (const mate of this.players) {
        if (mate.data.team === team && mate.data.id !== player.data.id) {
          mate.teamTempoBuffTimer = Math.max(mate.teamTempoBuffTimer, buffDur);
          ensureCharState(mate).flags.tempoStaminaMult = setCharMods.teammateSpikeStaminaMult;
        }
      }
    }


    if (consumedSetSkill && consumedSetSig) {
      const skillColor = consumedSetSig.primaryColor;
      const acting = CONFIG.skillActing[consumedSetSkill];
      if (!setCharMods.teamTempoOnSet) {
        const buffDur = CONFIG.skills.blueTempoBuffDuration;
        for (const mate of this.players) {
          if (mate.data.team === team && mate.data.id !== player.data.id) {
            mate.teamTempoBuffTimer = Math.max(mate.teamTempoBuffTimer, buffDur);
          }
        }
      }
      this.hitstopTimer = Math.min(0.24, acting.hitstop * this.hitstopScale);
      this.triggerCinematicBeat({
        focusX: this.ball.x,
        focusY: this.ball.y,
        color: skillColor,
        dimStrength: consumedSetSig.dimStrength,
        zoomBoost: consumedSetSig.zoomBoost,
        zoomDuration: 0.38,
        cinemaDuration: acting.hitstop + 0.28,
        impactSnapSec: Math.min(0.065, acting.hitstop * 0.75 * consumedSetSig.impactSnapScale),
        slowMoSec: CONFIG.juice.specialSlowMoDuration * 0.68 * consumedSetSig.slowMoDurationMult,
      });
      this.addTrauma(acting.shake * this.shakeScale);
      player.rig.visualPushX = -player.facing * acting.push;
      player.animLockTimer = Math.max(player.animLockTimer, acting.recovery);
      const setSkillOpts = {
        characterId: player.data.id,
        skillId: consumedSetSkill,
        rarity: player.data.rarity,
        worldX: this.ball.x,
        dopplerDir: Math.sign(launch.vx) || player.facing,
      };
      this.sound.playSkillStage('release', setSkillOpts);
      this.sound.playSkillStage('flight', setSkillOpts);
      this.sound.playSkillStage('impact', setSkillOpts);
      this.pendingSkillAftermathTimer = 0.14;
      this.pendingSkillAftermathMeta = {
        characterId: player.data.id,
        skillId: consumedSetSkill,
        rarity: player.data.rarity,
        worldX: this.ball.x,
      };
      this.effects.triggerSpeedLines(this.ball.x, this.ball.y, 0.82, launch.vx, launch.vy, skillColor);
      this.effects.spawnCallout(
        `${consumedSetSig.skillName.toUpperCase()}!`,
        this.ball.x,
        this.ball.y - 38,
        skillColor,
        1.04
      );
    } else {
      const setColor = resolveSkillVfxSignature(player.data.id, player.data.skill.id).primaryColor;
      const setTxt =
        player.data.isHuman || (team === 'left' && (launch.setStyle === 'quick' || launch.isHighSet))
          ? launch.setStyle === 'quick'
            ? 'QUICK SET!'
            : launch.setStyle === 'pipe'
              ? 'PIPE SET!'
              : launch.setStyle === 'fast'
                ? 'FAST SET!'
                : launch.isHighSet
                  ? 'HIGH SET!'
                  : 'SET!'
          : undefined;
      this.dispatchTouchFeedback({
        candidates: ['set'],
        player,
        prevVx: 0,
        outVx: launch.vx,
        outVy: launch.vy,
        grade,
        skillId: null,
        color: setColor,
        label: setTxt,
      });
      this.effects.spawnSetEventVfx(this.ball.x, this.ball.y, setColor);
    }
    if (
      player.data.isHuman &&
      this.mode === 'training' &&
      this.getActiveTrainingSpec()?.engineKind === 'set_feed' &&
      !this.trainingRepScored
    ) {
      this.trainingHumanTouchedRep = true;
      this.recordTrainingTelemetry();
      const spec = this.getActiveTrainingSpec()!;
      const tempoBonus =
        spec.variant === 'quick' && (launch.setStyle === 'quick' || launch.setStyle === 'fast' || launch.setStyle === 'pipe')
          ? 12
          : 0;
      const basePts = grade === 'PERFECT' ? 100 : grade === 'GOOD' ? 85 : grade === 'NORMAL' ? 65 : 35;
      const pts = Math.min(100, basePts + tempoBonus);
      this.completeTrainingRep(
        grade !== 'BAD',
        grade === 'PERFECT',
        pts,
        `Set ${launch.setStyle.toUpperCase()} (${grade})! (+${pts})`,
        grade === 'GOOD'
      );
    }
    if (
      player.data.isHuman &&
      this.tutorialSession?.active &&
      !this.tutorialSession.repScored &&
      this.tutorialSession.stepIndex === 4
    ) {
      this.tutorialSession.humanTouchedRep = true;
      this.finishTutorialRep(true, `Clean 2nd-touch Set (${launch.setStyle.toUpperCase()})!`);
    }
    this.emitHud(true);
  }

  private performSpike(
    player: PlayerEntity,
    attackType: AttackType,
    grade: TimingGrade,
    aimX: number,
    aimY: number,
    powerScale: number,
    spikeVariant: SpikeVariant | null = null,
    dirHoldNorm: number = 0
  ): void {
    if (!this.registerTouchAndCheckFault(player, false)) return;

    const prevTouchTeam = this.ball.lastTouchTeam;
    const prevTouchPlayerId = this.ball.lastTouchPlayerId;
    const hadTempoBuff = player.teamTempoBuffTimer > 0;
    const usedSweetSpot =
      Boolean(this.ball.sweetSpotActive) && prevTouchTeam === player.data.team;
    const effectiveGrade: TimingGrade = usedSweetSpot ? 'PERFECT' : grade;
    const effectivePowerScale = powerScale * (usedSweetSpot ? 1.15 : 1.0);

    const isChanceBallCounter = consumeChanceBallBonus(this.teamShield, player.data.team);
    const resolvedDepthBand: SpikeDepthBand | undefined =
      player.data.isHuman && spikeVariant !== 'tip_drop'
        ? resolveSpikeDepthBand(player, this.ball, aimX, player.spikeDepthOverride ?? null)
        : undefined;
    // Pro Mode (Beginner Mode OFF): human non-feint spikes unlock direct Contact-Point Driven angles
    // (steep 3m slam in front of forehead, deep behind head, genuine net/out risk).
    // Beginner Mode ON: gentle net-clearance & court-stay assist keeps trajectories smooth.
    const useProContactPoint =
      player.data.isHuman &&
      !this.beginnerModeEnabled &&
      spikeVariant !== 'tip_drop' &&
      !player.spikeDepthOverride;
    const launch =
      spikeVariant && !useProContactPoint
        ? computeSpikeVariantLaunch(player, this.ball, spikeVariant, effectiveGrade, {
            dirHoldNorm,
            powerScale: effectivePowerScale,
            isChanceBallCounter,
            aimX,
            depthOverride: player.data.isHuman ? (player.spikeDepthOverride ?? null) : null,
            depthBand: resolvedDepthBand,
          })
        : computeAttackLaunch(
            player,
            this.ball,
            attackType,
            effectiveGrade,
            aimX,
            aimY,
            effectivePowerScale,
            Math.random,
            isChanceBallCounter,
            player.data.isHuman && this.beginnerModeEnabled ? 'easy' : this.difficulty
          );
    player.spikeDepthOverride = null;
    player.pendingIsFeint = false;
    const vProf = spikeVariant ? CONFIG.spikeVariants[spikeVariant] : null;
    const effectiveAttackType = launch.attackType;
    const consumedSpikeSkill = consumeArmedSkill(player, 'spike');
    player.teamTempoBuffTimer = 0;

    // Check paired Setter -> Spiker Team Synergy Combo on Perfect / Skill / Tempo-buffed spikes
    const pairedSynergyCombo =
      player.data.team === 'left' &&
      prevTouchTeam === 'left' &&
      prevTouchPlayerId &&
      prevTouchPlayerId !== player.data.id &&
      (effectiveGrade === 'PERFECT' || Boolean(consumedSpikeSkill) || hadTempoBuff)
        ? findPairedSynergyCombo(this.leftTeamSynergy, prevTouchPlayerId, player.data.id)
        : null;

    const isTopspinFeint = Boolean(launch.isTopspinFeint);
    const isThunderSpike = Boolean(launch.isThunderSpike);

    const synergySpeedBoost = pairedSynergyCombo ? 1.035 : 1.0;
    this.ball.vx = launch.vx * synergySpeedBoost;
    this.ball.vy = launch.vy * synergySpeedBoost;
    this.ball.spin = launch.spin;
    this.ball.angularVelocity = launch.angularVelocity;
    this.ball.isFloatServe = false;
    this.ball.isServeBall = false;
    this.ball.isSkyballServe = false;
    this.ball.isThunderSpike = isThunderSpike;
    this.ball.thunderPierceActive = false;
    this.ball.isTopspinFeint = isTopspinFeint;
    this.ball.zapZapTossActive = false;
    this.ball.trailVfxId = null;
    this.ball.sweetSpotActive = false;
    this.ball.lastAttackerAttack = player.data.attributes.attack;
    this.ball.slidingPiercePower =
      launch.slidingPiercePower ??
      (isThunderSpike
        ? NISHIKAWA_CONFIG.thunderSpike.slidingPiercePower
        : consumedSpikeSkill
          ? 0.55
          : 0);
    this.ball.shieldDamageMult = launch.shieldDamageMult ?? 1;
    this.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
    this.ball.impulseSeq += 1;
    this.ball.lastTouchTeam = player.data.team;
    this.ball.lastTouchPlayerId = player.data.id;
    this.ball.lastActionWasSpike = effectiveAttackType !== 'tip' && spikeVariant !== 'tip_drop';
    this.ball.lastActionWasBlock = false;
    this.ball.lastAttackType = effectiveAttackType;
    this.ball.lastSpikeVariant = spikeVariant;
    this.ball.lastSetStyle = null;
    this.ball.lastActionGrade = effectiveGrade;
    const thunderSig = isThunderSpike
      ? resolveSkillVfxSignature(player.data.id, player.data.skill.id)
      : null;
    const consumedSpikeSig = consumedSpikeSkill
      ? resolveSkillVfxSignature(player.data.id, consumedSpikeSkill)
      : thunderSig;
    this.ball.lastSkillId = consumedSpikeSkill ?? (isThunderSpike ? player.data.skill.id : null);
    this.ball.lastSkillCharId =
      consumedSpikeSkill || isThunderSpike ? player.data.id : null;
    const specialStrike = isTopspinFeint || player.data.id === 'akira' || player.data.id === 'nc_nhan' ||
      (player.data.id === 'cn_nghiem' && effectiveAttackType === 'tip') ||
      (player.data.skill.trigger === 'spike' && (player.charState?.rallyActive || player.skillActiveTimer > 0));
    this.nextContact('spike',specialStrike ? player.data.id : this.ball.lastSkillCharId, null, player);
    this.ball.lastSkillColor = consumedSpikeSig
      ? consumedSpikeSig.primaryColor
      : isTopspinFeint
        ? NISHIKAWA_CONFIG.topspinFeint.vortexColor
        : pairedSynergyCombo
          ? pairedSynergyCombo.accentColor
          : null;
    this.ball.lastSpikePower = launch.speed * synergySpeedBoost;
    this.ball.lastSpikeAngleDeg = launch.angleDeg;
    this.ball.lastSpikeTargetX = launch.targetX;
    this.ball.postPointBlastBounce = false;
    const isStraightPowerSpike =
      CONFIG.powerSpikeStraight &&
      effectiveAttackType !== 'tip' &&
      spikeVariant !== 'tip_drop' &&
      !isTopspinFeint &&
      canSafelyUseStraightLaserFlight(
        this.ball.x,
        this.ball.y,
        this.ball.vx,
        this.ball.vy,
        this.ball.radius,
        player.data.team
      ) &&
      (consumedSpikeSkill !== null ||
        isThunderSpike ||
        spikeVariant === 'power_down' ||
        launch.isSpecial ||
        this.ball.lastSpikePower >= CONFIG.juice.floorSlam.normalMaxSpeed);
    this.ball.straightFlightActive = isStraightPowerSpike;
    this.ball.straightFlightOrigTeam = isStraightPowerSpike ? player.data.team : null;
    this.ball.ballTrailElement = getSpikeSkillRecipe(player.data.id).trailElement;
    this.ball.hitFlash = launch.isSpecial || pairedSynergyCombo || isThunderSpike ? 0.18 : 0.12;

    const spikeTrailTrigger =
      effectiveAttackType === 'tip' || spikeVariant === 'tip_drop' || isTopspinFeint
        ? 'feint'
        : 'spike';
    if (player.data.id === 'cn_nghiem' && spikeTrailTrigger === 'feint') {
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_cn_nghiem_kitten_dump',
        characterId: 'cn_nghiem',
        phase: 'feint',
        x: this.ball.x,
        y: this.ball.y,
        dirX: this.ball.vx,
        dirY: this.ball.vy,
        stance: ensureCharState(player).stance,
      });
    } else if (player.data.id === 'akira' && spikeTrailTrigger === 'feint') {
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_akira_eclipse_feint',
        characterId: 'akira',
        phase: 'feint',
        x: this.ball.x,
        y: this.ball.y,
        dirX: this.ball.vx,
        dirY: this.ball.vy,
        chargeRatio: 0.15,
      });
    } else if (player.data.id === 'akira' && spikeTrailTrigger === 'spike') {
      const cState = ensureCharState(player);
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_akira_supernova_break',
        characterId: 'akira',
        phase: 'impact',
        x: this.ball.x,
        y: this.ball.y,
        dirX: this.ball.vx,
        dirY: this.ball.vy,
        chargeRatio: Math.max(0.8, cState.midairChargeRatio || cState.gauge || 0.85),
      });
    } else if (isThunderSpike) {
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_nishikawa_thunder_spike',
        characterId: player.data.id,
        phase: 'impact',
        x: this.ball.x,
        y: this.ball.y,
        dirX: this.ball.vx,
        dirY: this.ball.vy,
      });
    } else if (player.data.id === 'nc_nhan' && spikeTrailTrigger === 'spike') {
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_nc_nhan_crimson_execution',
        characterId: 'nc_nhan',
        phase: 'impact',
        x: this.ball.x,
        y: this.ball.y,
        dirX: this.ball.vx,
        dirY: this.ball.vy,
        overdriveActive: ensureCharState(player).rallyActive,
      });
    }

    const spikeTimingEval = evaluateSpikeTimingWithBias(
      player.vy,
      this.ball.y,
      player.y - 98 * player.data.heightScale
    );
    player.rig.strikeTarget = { x: this.ball.x, y: this.ball.y, remaining: .115 };
    this.events.emit('onSpikeContact', {
      team: player.data.team,
      playerId: player.data.id,
      attackType: effectiveAttackType,
      spikeVariant,
      grade,
      timingBias: spikeTimingEval.timingBias,
      contactHeightMeters: computeContactHeightMeters(this.ball.y),
      speedPx: launch.speed * synergySpeedBoost,
      spin: this.ball.spin,
      slidingPiercePower: this.ball.slidingPiercePower,
      isThunderSpike,
      isChanceBallCounter,
      ballX: this.ball.x,
      ballY: this.ball.y,
    });

    // Record once per real executed attack for in-match AI adaptation (never during replay)
    const attackCategory: 'tip' | 'mid' | 'deep' =
      effectiveAttackType === 'tip' || spikeVariant === 'tip_drop'
        ? 'tip'
        : Math.abs(launch.targetX - CONFIG.court.netX) >= 355 ||
            effectiveAttackType === 'pipe' ||
            spikeVariant === 'straight_line'
          ? 'deep'
          : 'mid';
    const attackDirection: 'short' | 'cross' | 'line' =
      attackCategory === 'tip'
        ? 'short'
        : attackCategory === 'deep'
          ? 'line'
          : 'cross';
    this.ai.recordExecutedAttack(
      player.data.team,
      {
        category: attackCategory,
        direction: attackDirection,
        landX: launch.targetX,
      },
      this.replayBuffer.isPlaying()
    );

    if (usedSweetSpot) {
      this.effects.spawnCallout('SUNLIT SWEET SPOT!', this.ball.x, this.ball.y - 52, '#FFD447', 1.08);
    } else if (isChanceBallCounter && !pairedSynergyCombo) {
      this.effects.spawnCallout('COUNTER SPIKE!', this.ball.x, this.ball.y - 48, '#34D399', 1.04);
    }

    if (pairedSynergyCombo && pairedSynergyCombo.comboSkillName) {
      this.effects.spawnCallout(
        `${pairedSynergyCombo.comboSkillName.toUpperCase()}!`,
        this.ball.x,
        this.ball.y - 46,
        pairedSynergyCombo.accentColor,
        1.06
      );
      if (!consumedSpikeSkill) {
        const setterName =
          this.leftTeamRoster.find((c) => c.id === prevTouchPlayerId)?.name ?? 'Teammate';
        this.specialBanner = {
          active: true,
          characterId: player.data.id,
          playerName: `${setterName} × ${player.data.name}`,
          role: player.data.role,
          team: player.data.team,
          moveLabel: `Synergy · ${pairedSynergyCombo.comboSkillName}`,
          accentColor: pairedSynergyCombo.accentColor,
          timer: 1.05,
          duration: 1.05,
        };
      }
    }

    player.lastSpikePower = launch.speed;
    player.lastSpikeAngleDeg = launch.angleDeg;

    consumeActionStamina(player, 'spike');
    if (grade === 'PERFECT') {
      player.skillCooldown = Math.max(0, player.skillCooldown - CONFIG.skills.perfectHitCooldownRefundSec);
    }

    // Smoothly advance into follow_through (NEVER restart back to windup after contact!)
    const prof = CONFIG.attacks[effectiveAttackType];
    const followDur = vProf ? vProf.followSec : prof.followSec;
    const skillActing = consumedSpikeSkill ? CONFIG.skillActing[consumedSpikeSkill] : null;
    player.activeAttackType = effectiveAttackType;
    player.spikeVariant = spikeVariant;
    player.spikeWindowPhase = 'follow_through';
    player.spikeWindowTimer = skillActing ? Math.max(followDur, skillActing.recovery) : followDur;
    player.spikePhase = 'follow';
    player.spikePhaseTimer = player.spikeWindowTimer;
    player.actionAnimKind = consumedSpikeSkill ? 'skill' : 'spike';
    player.actionAnimPhase = 'execution';
    player.actionCooldown = CONFIG.actions.cooldown;
    if (skillActing) {
      player.rig.visualPushX = -player.facing * skillActing.push;
    }
    triggerSquash(
      player.rig,
      spikeVariant === 'power_down' || consumedSpikeSkill ? 1.24 : spikeVariant === 'tip_drop' ? 1.05 : 1.18,
      spikeVariant === 'power_down' || consumedSpikeSkill ? 0.8 : spikeVariant === 'tip_drop' ? 0.96 : 0.86
    );
    setRigExpression(player.rig, spikeVariant === 'tip_drop' ? 'focused' : 'effort', 0.55);

    this.lastAttackLabel = launch.shotLabel;
    const spikeKmh = Math.round(pxSpeedToKmh(launch.speed));
    this.lastBallSpeedKmh = spikeKmh;
    this.lastBallSpeedMps = Number(pxSpeedToMps(launch.speed).toFixed(1));
    this.recordContribution(player, 'spike', 1);
    if (grade === 'PERFECT') this.recordContribution(player, 'perfect', 1);
    if (player.data.isHuman) {
      this.stats.spikesLanded += 1;
      if (grade === 'PERFECT') this.stats.perfectHits += 1;
      else if (grade === 'GOOD') this.stats.goodHits += 1;

      if (this.mode === 'training' && this.trainingState && !this.trainingRepScored) {
        const spec = this.getActiveTrainingSpec();
        this.trainingHumanTouchedRep = true;
        if (consumedSpikeSkill) this.trainingSkillUsedInRep = true;
        this.recordTrainingTelemetry(spikeKmh);
        if (spec?.engineKind === 'spike_feed' && spec.variant === 'timing') {
          const pts = grade === 'PERFECT' ? 100 : grade === 'GOOD' ? 75 : grade === 'NORMAL' ? 50 : 20;
          this.completeTrainingRep(
            grade === 'PERFECT' || grade === 'GOOD',
            grade === 'PERFECT',
            pts,
            `Timing ${grade} · ${spikeKmh} km/h! (+${pts})`,
            grade === 'GOOD'
          );
        }
      }
      if (this.tutorialSession?.active && !this.tutorialSession.repScored) {
        this.tutorialSession.humanTouchedRep = true;
        this.tutorialSession.slowMoCueActive = false;
        if (this.tutorialSession.stepIndex === 4) {
          this.finishTutorialRep(true, 'Clean Setter Dump over the net!');
        }
      }
    }

    const forceNorm = Math.min(1.12, launch.speed / 1140);
    if (player.data.isHuman) {
      this.recordTimingFeedback(grade, launch.shotLabel);
    }

    const burstScale = vProf ? vProf.burstScale : 1.0;

    const spikeCandidates: TouchFeedbackKind[] = [];
    if (consumedSpikeSkill || isThunderSpike) {
      spikeCandidates.push('special_skill');
    }
    if (grade === 'PERFECT' || launch.isSpecial) {
      spikeCandidates.push('perfect_spike');
    }
    spikeCandidates.push('normal_spike');

    const spikeColor = consumedSpikeSig
      ? consumedSpikeSig.primaryColor
      : vProf?.debugColor ?? (grade === 'PERFECT' ? '#FFD447' : '#F07862');
    const spikeLabel =
      (effectiveAttackType === 'tip' || spikeVariant === 'tip_drop') && !consumedSpikeSkill
        ? isTopspinFeint
          ? 'TOPSPIN FEINT!'
          : 'FEINT!'
        : effectiveAttackType === 'roll' && !consumedSpikeSkill
          ? 'ROLL SHOT!'
          : consumedSpikeSig
            ? `${consumedSpikeSig.skillName.toUpperCase()} · ${spikeKmh} KM/H`
            : grade === 'PERFECT' || launch.isSpecial
              ? `${launch.shotLabel} · ${spikeKmh} KM/H`
              : player.data.isHuman
                ? grade === 'BAD'
                  ? 'BAD!'
                  : `${launch.shotLabel} · ${spikeKmh} KM/H`
                : undefined;

    this.pendingPreFloorSlowMo = false;
    this.ball.lastActionWasShutDownBlock = false;

    const isSoftOffSpeed =
      (effectiveAttackType === 'tip' ||
        spikeVariant === 'tip_drop' ||
        effectiveAttackType === 'roll') &&
      !consumedSpikeSkill;

    const spikePlan = this.dispatchTouchFeedback({
      candidates: isSoftOffSpeed ? ['receive'] : spikeCandidates,
      player,
      prevVx: -launch.vx,
      outVx: launch.vx,
      outVy: launch.vy,
      grade,
      skillId: consumedSpikeSkill,
      color: isSoftOffSpeed ? '#69F0AE' : spikeColor,
      label: spikeLabel,
      skipAudio: isThunderSpike || isSoftOffSpeed,
    });

    if (isSoftOffSpeed) {
      this.sound.playContact(effectiveAttackType === 'roll' ? 'roll' : 'tip', isTopspinFeint ? 0.48 : 0.36, this.ball.x);
    } else {
      const isSuperApex =
        (launch.contactHeightMeters ?? 0) >= 3.15 ||
        Boolean(player.jumpChargePeakBoom) ||
        spikeKmh >= 142;
      if (isSuperApex || spikeKmh >= 142) {
        this.grantTeamFever(player.data.team, 'super_spike', this.ball.x, this.ball.y - 44);
      }
      const liveStakes = evaluateMatchStakes(this.rules.leftScore, this.rules.rightScore, this.rules.targetScore);
      if (
        this.mode !== 'training' &&
        (spikeKmh > 150 || (liveStakes.isMatchPoint && spikeKmh >= 122))
      ) {
        this.pendingPreFloorSlowMo = true;
      }
      if (consumedSpikeSkill) {
        const spikeSkillOpts = {
          characterId: player.data.id,
          skillId: consumedSpikeSkill,
          rarity: player.data.rarity,
          worldX: this.ball.x,
          dopplerDir: Math.sign(launch.vx) || player.facing,
          intensity: Math.max(0.9, forceNorm),
        };
        this.sound.playSkillStage('release', spikeSkillOpts);
        this.sound.playSkillStage('flight', spikeSkillOpts);
        this.pendingSkillAftermathTimer = 0.14;
        this.pendingSkillAftermathMeta = {
          characterId: player.data.id,
          skillId: consumedSpikeSkill,
          rarity: player.data.rarity,
          worldX: this.ball.x,
        };
      }
      if (spikePlan.kind === 'special_skill' || spikePlan.kind === 'perfect_spike') {
        player.rig.hitFlashTimer = 0.14;
        this.effects.triggerSpeedLines(this.ball.x, this.ball.y, 0.95, launch.vx, launch.vy, spikeColor);
        const bannerMove = consumedSpikeSig
          ? consumedSpikeSig.skillName.toUpperCase()
          : `${launch.shotLabel} ${grade}!`;
        this.triggerSpecialBanner(player, bannerMove, spikeColor);
        this.sound.playCrowdCheer(0.85);
        this.courtRenderer.triggerCrowdCheer(1.2);
        this.rallyHighlightPending = {
          label: `${player.data.name.toUpperCase()} · ${bannerMove}`,
          focusX: this.ball.x,
          focusY: this.ball.y,
        };
      } else if (grade === 'GOOD') {
        player.rig.hitFlashTimer = Math.max(player.rig.hitFlashTimer, 0.1);
        if (launch.speed >= CONFIG.juice.speedLineMinBallSpeed || spikeVariant === 'straight_line') {
          this.effects.triggerSpeedLines(this.ball.x, this.ball.y, 0.58, launch.vx, launch.vy, spikeColor);
        }
      }
    }

    this.emitHud(true);
  }

  private engageBlockStance(player: PlayerEntity, aimX: number = 0, aimY: number = 0): void {
    consumeActionStamina(player, 'block');
    const hasBlockSkill =
      player.skillActiveTimer > 0 && player.data.skill.trigger === 'block';
    player.blockingActiveTimer = CONFIG.block.activeDuration * (hasBlockSkill ? 1.2 : 1.0);
    player.blockAimX = aimX;
    player.blockAimY = aimY;
    player.actionAnimKind = hasBlockSkill ? 'skill' : 'block';
    player.actionAnimPhase = 'anticipation';
    player.actionAnimTimer = 0.08;
    player.lockedPose = hasBlockSkill ? player.data.skill.poseName : 'block';
    player.animLockTimer = player.blockingActiveTimer;
    setRigExpression(player.rig, 'determined', 0.45);
  }

  private applyBlockImpact(blocker: PlayerEntity): void {
    // Strict single-impulse guard: never apply duplicate block impulse!
    if (this.ball.contactLockTimer > 0) return;

    // Block does NOT count toward the 3 touches!
    if (!this.registerTouchAndCheckFault(blocker, true)) return;

    const attackerFx = this.ball.lastActionWasSpike && this.ball.lastTouchTeam !== blocker.data.team
      ? this.skillSpikeFx ?? (this.ball.lastSkillId ? this.ball.lastSkillCharId : null) : null;
    const wasThunderPierce = Boolean(this.ball.isThunderSpike);
    const incomingBlockSpeedPx = Math.hypot(this.ball.vx, this.ball.vy);
    const blockAttackerAttack = this.ball.lastAttackerAttack ?? 75;
    const incomingShieldDmgMult = this.ball.shieldDamageMult ?? 1;
    const hasBlockSkill =
      blocker.skillActiveTimer > 0 && blocker.data.skill.trigger === 'block';
    const blockCharMods = getCharacteristicModifiers(blocker, { isBlocking: true });
    const unbreakableBlock = blockCharMods.unbreakableBlock;
    const resolution = resolveBlockContact(blocker, this.ball, Math.random, {
      unbreakableBlock,
    });
    const isBlockBreak = resolution.outcome === 'block_break';

    this.ball.vx = resolution.vx;
    this.ball.vy = resolution.vy;
    this.ball.spin = resolution.spin;
    this.ball.angularVelocity = resolution.angularVelocity;
    this.ball.isFloatServe = false;
    this.ball.isServeBall = false;
    this.ball.isSkyballServe = false;
    this.ball.isThunderSpike = wasThunderPierce;
    this.ball.thunderPierceActive = wasThunderPierce;
    this.ball.isTopspinFeint = false;
    this.ball.zapZapTossActive = false;
    this.ball.sweetSpotActive = false;
    this.pendingPreFloorSlowMo = false;
    this.cinematicSlamSlowMoTimer = 0;
    const isShutDownBlock = resolution.outcome === 'kill_block';
    if (isShutDownBlock || isBlockBreak) {
      blocker.rig.blockImpactKind = isShutDownBlock ? 'shutdown' : 'break';
      blocker.rig.blockImpactTimer = 0.26;
    }
    this.ball.straightFlightActive = isShutDownBlock;
    this.ball.straightFlightOrigTeam = isShutDownBlock ? blocker.data.team : null;
    this.ball.lastActionWasShutDownBlock = isShutDownBlock;
    this.ball.postPointBlastBounce = false;
    this.ball.ballTrailElement = 'none';
    this.ball.shieldDamageMult = 1;
    this.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
    this.ball.impulseSeq += 1;
    this.ball.lastTouchTeam = blocker.data.team;
    this.ball.lastTouchPlayerId = blocker.data.id;
    this.ball.lastActionWasSpike = false;
    this.ball.lastActionWasBlock = true;
    this.ball.lastAttackType = null;
    this.ball.lastActionGrade = resolution.quality === 'PERFECT' ? 'PERFECT' : isBlockBreak ? 'BAD' : 'NORMAL';
    const blockSig = hasBlockSkill ? resolveSkillVfxSignature(blocker.data.id, blocker.data.skill.id) : null;
    this.ball.lastSkillId = hasBlockSkill ? blocker.data.skill.id : null;
    this.ball.lastSkillCharId = hasBlockSkill ? blocker.data.id : null;
    const blockFx = hasBlockSkill || blocker.data.id === 'valkyrie' || (blocker.data.skill.trigger === 'block' && blocker.charState?.rallyActive);
    this.nextContact('block',blockFx ? blocker.data.id : null, attackerFx, blocker);
    this.ball.lastSkillColor = isBlockBreak
      ? '#FF5C47'
      : wasThunderPierce
        ? NISHIKAWA_CONFIG.visuals.auraPrimary
        : blockSig
          ? blockSig.primaryColor
          : null;
    this.ball.hitFlash = resolution.quality === 'PERFECT' || wasThunderPierce || isBlockBreak ? 0.18 : 0.1;


    const blockVisualMode: 'contact' | 'block' | 'kill_block' =
      resolution.outcome === 'kill_block' || resolution.quality === 'PERFECT' || hasBlockSkill
        ? 'kill_block'
        : resolution.outcome === 'soft_block' || resolution.outcome === 'block_recoil'
          ? 'contact'
          : 'block';
    this.effects.spawnBlockEventVfx(
      this.ball.x,
      this.ball.y,
      blocker.facing,
      blockSig?.primaryColor,
      resolution.quality === 'PERFECT' || hasBlockSkill,
      blockVisualMode,
      resolution.vx,
      resolution.vy
    );
    if (blocker.data.id === 'valkyrie') {
      const cState = ensureCharState(blocker);
      this.effects.triggerExclusiveSkillVfx({
        skillId: 'exc_valkyrie_aegis_polaris',
        characterId: 'valkyrie',
        phase: 'block_hold',
        x: this.ball.x,
        y: this.ball.y,
        netX: CONFIG.court.netX,
        netTopY: CONFIG.court.netTopY,
        chargeRatio: Math.max(0.8, cState.midairChargeRatio || cState.gauge || 0.82),
      });
      if (!isBlockBreak) {
        this.effects.triggerExclusiveSkillVfx({
          skillId:'exc_valkyrie_north_star',characterId:blocker.data.id,phase:'block_hold',
          x:this.ball.x,y:this.ball.y,stackCount:cState.stacks.north_star??1,
        });
        this.effects.triggerExclusiveSkillVfx({
          skillId: 'exc_valkyrie_starlight_crush',
          characterId: 'valkyrie',
          phase: 'impact',
          x: this.ball.x,
          y: this.ball.y,
          dirX: this.ball.vx,
          dirY: this.ball.vy,
          stackCount: cState.stacks.north_star ?? 1,
        });
      }
    }

    const blockActing = hasBlockSkill ? CONFIG.skillActing[blocker.data.skill.id] : null;
    blocker.actionAnimKind = hasBlockSkill ? 'skill' : 'block';
    blocker.actionAnimPhase = 'execution';
    blocker.actionAnimTimer = 0.16;
    blocker.lockedPose = hasBlockSkill ? blocker.data.skill.poseName : 'block';
    blocker.animLockTimer = isBlockBreak
      ? 0.4
      : blockActing
        ? Math.max(0.34, blockActing.recovery)
        : 0.34;
    blocker.actionCooldown = CONFIG.actions.cooldown + 0.06;
    blocker.blockingActiveTimer = 0;
    blocker.blockAimX = 0;
    blocker.blockAimY = 0;
    let blockShieldDamage = 0;
    if (isBlockBreak) {
      if (this.mode !== 'training') {
        const dmgRes = applyBlockBreakShieldDamage(
          this.teamShield,
          blocker,
          incomingBlockSpeedPx,
          blockAttackerAttack,
          incomingShieldDmgMult
        );
        blockShieldDamage = dmgRes.shieldDamage;
      }
      blocker.vx = resolution.blockerKnockbackVx ?? -blocker.facing * 240;
      blocker.rig.visualPushX = -blocker.facing * (resolution.blockerPushPx ?? 15);
    } else if (blockActing) {
      blocker.rig.visualPushX = -blocker.facing * blockActing.push;
    } else if (resolution.outcome === 'block_recoil') {
      blocker.rig.visualPushX = -blocker.facing * 9;
    }
    triggerSquash(blocker.rig, 1.16, 0.88);
    setRigExpression(blocker.rig, isBlockBreak ? 'shocked' : 'effort', 0.5);

    this.events.emit('onBlockContact', {
      team: blocker.data.team,
      playerId: blocker.data.id,
      outcome: resolution.outcome,
      quality: resolution.quality,
      timingBias: resolution.timingBias ?? 'perfect',
      incomingSpeedPx: incomingBlockSpeedPx,
      outgoingSpeedPx: Math.hypot(this.ball.vx, this.ball.vy),
      shieldDamage: blockShieldDamage,
      isBlockBreak,
      ballX: this.ball.x,
      ballY: this.ball.y,
    });

    this.recordContribution(blocker, 'block', 1);
    if (resolution.quality === 'PERFECT') this.recordContribution(blocker, 'perfect', 1);
    if (blocker.data.isHuman) {
      this.stats.blocksMade += 1;
      this.recordTimingFeedback(
        resolution.quality === 'PERFECT' ? 'PERFECT' : isBlockBreak ? 'BAD' : 'GOOD',
        'BLOCK'
      );
      if (
        this.mode === 'training' &&
        this.getActiveTrainingSpec()?.engineKind === 'block_feed' &&
        !this.trainingRepScored
      ) {
        this.trainingHumanTouchedRep = true;
        this.recordTrainingTelemetry();
        const isPerfect = resolution.quality === 'PERFECT' || resolution.outcome === 'kill_block';
        const pts = isPerfect ? 100 : isBlockBreak ? 40 : 80;
        this.completeTrainingRep(
          !isBlockBreak,
          isPerfect,
          pts,
          isPerfect ? 'PERFECT BLOCK! (+100)' : `${resolution.callout} (+${pts})`,
          !isPerfect && !isBlockBreak
        );
      }
    }

    if (isBlockBreak) {
      const breakColor = '#FF5C47';
      this.dispatchTouchFeedback({
        candidates: ['block_break'],
        player: blocker,
        prevVx: -resolution.vx,
        outVx: resolution.vx,
        outVy: resolution.vy,
        grade: 'BAD',
        skillId: null,
        color: breakColor,
        label: 'BLOCK BREAK!',
      });
    } else if (resolution.outcome === 'block_out') {
      const outColor = '#F59E0B';
      this.dispatchTouchFeedback({
        candidates: ['block_success'],
        player: blocker,
        prevVx: -resolution.vx,
        outVx: resolution.vx,
        outVy: resolution.vy,
        grade: 'NORMAL',
        skillId: null,
        color: outColor,
        label: 'BLOCK OUT!',
      });
    } else if (resolution.quality === 'PERFECT' || hasBlockSkill) {
      blocker.skillCooldown = Math.max(0, blocker.skillCooldown - CONFIG.skills.perfectHitCooldownRefundSec);
      blocker.rig.hitFlashTimer = 0.12;
      const blockColor = blockSig ? blockSig.primaryColor : '#6EC6FF';
      const blockMove = blockSig ? blockSig.skillName.toUpperCase() : 'PERFECT BLOCK!';
      this.dispatchTouchFeedback({
        candidates: hasBlockSkill ? ['special_skill', 'block_success'] : ['block_success'],
        player: blocker,
        prevVx: -resolution.vx,
        outVx: resolution.vx,
        outVy: resolution.vy,
        grade: 'PERFECT',
        skillId: hasBlockSkill ? blocker.data.skill.id : null,
        color: blockColor,
        label: blockSig
          ? `${blockSig.skillName.toUpperCase()}!`
          : resolution.outcome === 'kill_block'
            ? 'SHUT DOWN!'
            : 'PERFECT BLOCK!',
      });
      this.triggerSpecialBanner(blocker, blockMove, blockColor);
      this.sound.playCrowdCheer(0.8);
      this.courtRenderer.triggerCrowdCheer(1.1);
      this.rallyHighlightPending = {
        label: `${blocker.data.name.toUpperCase()} · ${blockMove}`,
        focusX: this.ball.x,
        focusY: this.ball.y,
      };
      if (hasBlockSkill) {
        const blockSkillOpts = {
          characterId: blocker.data.id,
          skillId: blocker.data.skill.id,
          rarity: blocker.data.rarity,
          worldX: this.ball.x,
        };
        this.sound.playSkillStage('release', blockSkillOpts);
        this.pendingSkillAftermathTimer = 0.12;
        this.pendingSkillAftermathMeta = {
          characterId: blocker.data.id,
          skillId: blocker.data.skill.id,
          rarity: blocker.data.rarity,
          worldX: this.ball.x,
        };
      }
      this.effects.triggerSpeedLines(this.ball.x, this.ball.y, 0.85, resolution.vx, resolution.vy, blockColor);
      this.grantTeamFever(blocker.data.team, 'shut_down', this.ball.x, this.ball.y - 68);
      applyMoraleRelief(
        this.players.filter((p) => p.data.team === blocker.data.team),
        'shut_down'
      );
    } else if (wasThunderPierce) {
      const pierceColor = NISHIKAWA_CONFIG.visuals.auraPrimary;
      this.dispatchTouchFeedback({
        candidates: ['block_success'],
        player: blocker,
        prevVx: -resolution.vx,
        outVx: resolution.vx,
        outVy: resolution.vy,
        grade: 'GOOD',
        skillId: null,
        color: pierceColor,
        label: 'SLIDING PIERCE!',
      });
    } else {
      const normalColor =
        resolution.outcome === 'soft_block'
          ? '#38BDF8'
          : resolution.outcome === 'block_recoil'
            ? '#FFCC80'
            : '#B8E8FF';
      this.dispatchTouchFeedback({
        candidates: ['block_success'],
        player: blocker,
        prevVx: -resolution.vx,
        outVx: resolution.vx,
        outVy: resolution.vy,
        grade: resolution.outcome === 'block_recoil' ? 'NORMAL' : 'GOOD',
        skillId: null,
        color: normalColor,
        label: resolution.callout,
      });
      if (resolution.outcome === 'soft_block') {
        this.grantTeamFever(blocker.data.team, 'one_touch', this.ball.x, this.ball.y - 58);
        applyMoraleRelief(
          this.players.filter((p) => p.data.team === blocker.data.team),
          'one_touch'
        );
      }
    }

    if (
      blocker.data.isHuman &&
      this.tutorialSession?.active &&
      !this.tutorialSession.repScored &&
      this.tutorialSession.stepIndex === 3
    ) {
      this.tutorialSession.humanTouchedRep = true;
      this.finishTutorialRep(true, 'Clean net BLOCK!');
    }

    this.emitHud(true);
  }

  private grantTeamFever(team: TeamSide, kind: FeverGainKind, fxX?: number, fxY?: number): void {
    if (this.mode === 'training') return;
    const res = addTeamFever(this.teamFever, team, kind);
    if (res.activated) {
      const cx = fxX ?? (team === 'left' ? CONFIG.court.netX - 210 : CONFIG.court.netX + 210);
      const cy = fxY ?? CONFIG.court.netTopY - 64;
      this.effects.spawnCallout('FEVER MODE!', cx, cy, '#FFD400', 1.24);
      this.sound.playCrowdCheer(1.0);
      this.courtRenderer.triggerCrowdCheer(1.6);
      this.addTrauma(0.28 * this.shakeScale);
    }
  }

  private onPointConcluded(pointWinner: TeamSide, reason: FaultReason, isAce: boolean): void {
    this.rallyPhase = 'point_scored';
    this.phaseTimer = CONFIG.rules.pointPauseDuration;
    this.ball.inPlay = false;
    this.slowMoTimer = 0;
    this.cinematicSlamSlowMoTimer = 0;
    this.skillCinemaTimer = Math.min(this.skillCinemaTimer, 0.18);

    if (this.mode !== 'training') {
      recoverTeamShieldBetweenPoints(this.teamShield, pointWinner);
      this.grantTeamFever(pointWinner, 'point_scored');
      applyMoraleRelief(
        this.players.filter((p) => p.data.team === pointWinner),
        'point_scored'
      );
    }
    this.events.emit('onPointScored', {
      pointWinner,
      reason,
      isAce,
      leftScore: this.rules.leftScore,
      rightScore: this.rules.rightScore,
      winner: this.rules.winner,
    });

    // Arm brief highlight replay if a standout strike/block/ace decided this point
    if (this.mode !== 'training' && this.rallyHighlightPending && this.replayBuffer.getRecordedCount() >= 22) {
      this.replayTriggerDelay = 0.44;
    } else {
      this.rallyHighlightPending = null;
      this.replayTriggerDelay = 0;
    }

    const playerScored = pointWinner === 'left';
    this.bannerText = isAce
      ? MATCH_CALLOUT_LABELS.SERVE_ACE
      : playerScored
        ? 'POINT SCORED!'
        : 'OPPONENT SCORES!';
    this.bannerSubtext = isAce
      ? playerScored
        ? 'DIRECT SERVICE ACE!'
        : 'OPPONENT SERVICE ACE!'
      : FAULT_LABELS[reason];

    this.sound.resetRallyEscalation();
    this.sound.playWhistleVariant('point');
    this.effects.spawnPointScoredVfx(
      this.ball.x,
      CONFIG.court.floorY,
      playerScored ? '#FF7A59' : '#4E72C4',
      isAce
    );

    const nextStakes =
      this.mode !== 'training' && !this.rules.winner
        ? evaluateMatchStakes(this.rules.leftScore, this.rules.rightScore, this.rules.targetScore)
        : null;
    const isSetPointCue =
      nextStakes !== null &&
      !nextStakes.isMatchPoint &&
      this.rules.targetScore >= 5 &&
      Math.max(this.rules.leftScore, this.rules.rightScore) === this.rules.targetScore - 2;

    if (nextStakes?.isMatchPoint) {
      this.sound.playScoreCue('match_point');
    } else if (isSetPointCue) {
      this.sound.playScoreCue('set_point');
    } else {
      this.sound.playScoreCue(playerScored ? 'point' : 'lost');
    }

    if (playerScored || isAce) {
      this.sound.playCrowdCheer(0.92);
    } else {
      this.sound.playCrowdSigh(0.82);
    }
    this.courtRenderer.triggerCrowdCheer(1.5);
    this.syncCourtMatchBoard();

    // Flush queued inputs & player buffers immediately when a point ends so no stale presses leak!
    this.queuedJumpPress = false;
    this.queuedActionPress = false;
    this.queuedSkillPress = false;

    for (const p of this.players) {
      p.jumpBufferTimer = 0;
      p.actionBufferTimer = 0;
      const won = p.data.team === pointWinner;
      p.lockedPose = won ? 'win' : 'lose';
      p.animLockTimer = CONFIG.rules.pointPauseDuration;
      setRigExpression(p.rig, won ? 'happy' : 'shocked', CONFIG.rules.pointPauseDuration);
    }

    if (nextStakes?.isMatchPoint) {
      this.effects.spawnCallout('MATCH POINT!', CONFIG.court.netX, CONFIG.court.netTopY - 76, '#F4C96B', 1.15);
    }

    this.emitHud(true);
  }

  private addTrauma(amount: number): void {
    if (this.isReducedMotionActive()) return;
    this.shakeTrauma = Math.min(1.5, this.shakeTrauma + amount);
  }

  private resetCinematicState(): void {
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.slowMoTotalDuration = CONFIG.juice.specialSlowMoDuration;
    this.spikeZoomTimer = 0;
    this.camRollDeg = 0;
    this.camRollStartDeg = 0;
    this.camRollTimer = 0;
    this.cinemaBarAmount = 0;
    this.skillDimAlpha = 0;
    this.skillDimTarget = 0;
    this.skillCinemaTimer = 0;
    this.skillImpactSnapTimer = 0;
    this.skillZoomBoost = 0;
  }

  private triggerCinematicBeat(opts: {
    focusX: number;
    focusY: number;
    color: string;
    dimStrength: number;
    zoomBoost: number;
    zoomDuration: number;
    cinemaDuration: number;
    impactSnapSec: number;
    slowMoSec?: number;
  }): void {
    this.camFocusX = opts.focusX;
    this.camFocusY = opts.focusY;
    this.skillSpotlightX = opts.focusX;
    this.skillSpotlightY = opts.focusY;
    this.skillSpotlightRadius = 235;
    this.skillCinemaColor = opts.color;
    {
      // Normal spikes/hits pass dimStrength=0 -> no court dim; skills/heavy beats clamp to 0.12..0.22
      this.skillDimTarget =
        opts.dimStrength > 0.01
          ? Math.max(VFX_COURT_DIM_MIN_ALPHA, Math.min(VFX_COURT_DIM_MAX_ALPHA, opts.dimStrength))
          : 0;

    }
    this.skillZoomBoost = Math.max(0, opts.zoomBoost);
    this.spikeZoomTimer = Math.max(this.spikeZoomTimer, opts.zoomDuration);
    this.skillCinemaTimer = Math.max(this.skillCinemaTimer, opts.cinemaDuration);
    this.skillImpactSnapTimer = Math.max(this.skillImpactSnapTimer, opts.impactSnapSec);
    if (opts.slowMoSec && opts.slowMoSec > 0) {
      this.slowMoTimer = opts.slowMoSec;
      this.slowMoTotalDuration = opts.slowMoSec;
    }
  }

  private getCharacterByPreviewTarget(skillId: SkillId, characterId?: string | null): CharacterData {
    if (characterId) {
      const byChar = ALL_CHARACTERS.find((c) => c.id === characterId);
      if (byChar) return byChar;
    }
    return ALL_CHARACTERS.find((c) => c.skill.id === skillId) ?? CHARACTERS[0];
  }

  private restartSkillPreviewCycle(): void {
    if (!this.previewSkillId) return;
    const data = this.getCharacterByPreviewTarget(this.previewSkillId, this.previewSkillCharId);
    const sig = resolveSkillVfxSignature(data.id, this.previewSkillId);
    const acting = CONFIG.skillActing[this.previewSkillId];
    const seedIdx = ALL_CHARACTERS.indexOf(data);
    this.effects.reseed(0x51a70001 + Math.max(0, seedIdx) * 97);
    this.shakeRng.setSeed(0x9a4b71e3 + Math.max(0, seedIdx) * 53);
    this.effects.clear();

    this.resetCinematicState();
    this.shakeTrauma = 0;
    this.previewTimer = 0;
    this.previewHitFired = false;
    this.previewChargeTimer = 0;
    this.previewFlightMoteTimer = 0;
    this.previewActorData = data;
    this.previewActorRig = createInitialRig(0);
    this.previewActorRig.skillAuraIntensity = 1;
    this.previewActorFacing = data.team === 'right' ? -1 : 1;
    this.previewActorX = data.team === 'right' ? 760 : 520;
    this.previewActorY =
      data.skill.trigger === 'set' ? CONFIG.court.floorY : CONFIG.court.floorY - 82;

    const handOffX = this.previewActorFacing * 28;
    const handOffY = data.skill.trigger === 'set' ? -102 : -92;
    this.previewBall = createBallEntity(
      this.previewActorX + handOffX,
      this.previewActorY + handOffY
    );
    this.previewBall.active = true;
    this.previewBall.lastSkillId = this.previewSkillId;
    this.previewBall.lastSkillCharId = data.id;
    this.previewBall.lastSkillColor = sig.primaryColor;
    this.previewTrailHead = 0;
    this.previewTrailCount = 0;
    updatePreviewRig(
      this.previewActorRig,
      acting.poses[0] ?? 'spike_windup',
      1 / 60,
      0,
      0,
      data.skill.trigger === 'set' ? 0 : -180,
      1,
      'determined'
    );
  }

  private updateSkillPreview(dt: number): void {
    const skillId = this.previewSkillId;
    if (!skillId) return;
    const acting = CONFIG.skillActing[skillId];
    const data = this.previewActorData;
    const sk = data.skill;
    const sig = resolveSkillVfxSignature(data.id, skillId);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.previewTimer += dt;
    const totalDur = acting.hitTime + acting.recovery + 0.48;
    if (this.previewTimer >= totalDur) {
      if (this.previewSkillLoop) {
        this.restartSkillPreviewCycle();
      }
      return;
    }

    if (this.previewBall.hitFlash > 0) {
      this.previewBall.hitFlash = Math.max(0, this.previewBall.hitFlash - dt);
    }

    let targetPose: PoseName = acting.poses[0] ?? 'spike_windup';
    let simVx = 0;
    let simVy = 0;

    if (this.previewTimer < acting.hitTime) {
      // Windup + charge aura build-up + gradual spotlight anticipation dim
      targetPose = acting.poses[0] ?? 'spike_windup';
      simVx = this.previewActorFacing * 110;
      simVy = sk.trigger === 'set' ? 0 : -220;
      const windupFrac = Math.min(1, this.previewTimer / Math.max(0.05, acting.hitTime));
      this.skillSpotlightX = this.previewActorX;
      this.skillSpotlightY = this.previewActorY - 68 * data.heightScale;
      this.skillSpotlightRadius = 215;
      this.skillCinemaColor = sig.primaryColor;
      this.skillDimTarget = Math.min(VFX_COURT_DIM_MAX_ALPHA, sig.dimStrength * 0.55 * windupFrac);
      this.skillCinemaTimer = Math.max(this.skillCinemaTimer, 0.06);
      this.previewChargeTimer -= dt;
      if (this.previewChargeTimer <= 0) {
        this.previewChargeTimer = 0.036;
      }
      // Ball hovers smoothly near contact zone during windup
      const handOffX = this.previewActorFacing * 28;
      const handOffY = sk.trigger === 'set' ? -102 : -96;
      this.previewBall.prevX = this.previewBall.x;
      this.previewBall.prevY = this.previewBall.y;
      this.previewBall.x = this.previewActorX + handOffX;
      this.previewBall.y = this.previewActorY + handOffY + Math.sin(this.previewTimer * 12) * 3;
    } else if (!this.previewHitFired) {
      // Exact hitTime impact event
      this.previewHitFired = true;
      targetPose = acting.poses[1] ?? sk.poseName;
      const previewHitstop = Math.min(0.28, acting.hitstop * this.hitstopScale);
      this.hitstopTimer = previewHitstop;
      this.triggerCinematicBeat({
        focusX: this.previewBall.x,
        focusY: this.previewBall.y,
        color: sig.primaryColor,
        dimStrength: sig.dimStrength,
        zoomBoost: sig.zoomBoost,
        zoomDuration: acting.recovery + 0.36,
        cinemaDuration: previewHitstop + acting.recovery + 0.24,
        impactSnapSec: Math.min(0.12, Math.max(0.055, previewHitstop * 0.92 * sig.impactSnapScale)),
      });
      this.addTrauma(acting.shake * this.shakeScale);
      this.previewActorRig.visualPushX = -this.previewActorFacing * acting.push;
      this.previewActorRig.hitFlashTimer = 0.14;
      triggerSquash(this.previewActorRig, 1.24, 0.78);

      const dir = this.previewActorFacing;
      const vx = sk.trigger === 'set' ? dir * 320 : sk.trigger === 'block' ? -dir * 460 : dir * 860;
      const vy = sk.trigger === 'set' ? -560 : sk.trigger === 'block' ? 420 : 540;
      this.previewBall.vx = vx;
      this.previewBall.vy = vy;
      this.previewBall.hitFlash = 0.2;
      this.previewBall.lastSkillId = skillId;
      this.previewBall.lastSkillCharId = data.id;
      this.previewBall.lastSkillColor = sig.primaryColor;

      this.nextFx.emit(sk.trigger, this.previewBall, data.id);
      const popLabel =
        sk.trigger === 'spike'
          ? `SPIKE! · ${sig.skillName.toUpperCase()}`
          : sk.trigger === 'set'
            ? `TEMPO! · ${sig.skillName.toUpperCase()}`
            : `WALL! · ${sig.skillName.toUpperCase()}`;
      this.effects.spawnCallout(popLabel, this.previewBall.x, this.previewBall.y - 46, sig.primaryColor, 1.2);

    } else {
      // Recovery & ball streak across court
      const recElapsed = this.previewTimer - acting.hitTime;
      targetPose = recElapsed < acting.recovery * 0.55 ? acting.poses[1] ?? sk.poseName : acting.poses[2] ?? 'idle';
      simVx = this.previewActorFacing * 240;
      simVy = sk.trigger === 'set' ? 40 : 280;

      this.previewBall.prevX = this.previewBall.x;
      this.previewBall.prevY = this.previewBall.y;
      this.previewBall.vy += CONFIG.physics.ballGravity * dt;
      this.previewBall.x += this.previewBall.vx * dt;
      this.previewBall.y += this.previewBall.vy * dt;
      this.previewBall.rotation += 14 * dt;
      if (this.previewBall.y >= CONFIG.court.floorY - this.previewBall.radius) {
        this.previewBall.y = CONFIG.court.floorY - this.previewBall.radius;
        if (this.previewBall.vy > 120) {
          this.effects.spawnFloorInteraction(
            this.previewBall.x,
            CONFIG.court.floorY,
            'spike_slam',
            this.previewBall.vx,
            1.12,
            this.previewBall.lastSkillColor ?? undefined
          );
        }
        this.previewBall.vy = -Math.abs(this.previewBall.vy) * 0.56;
        this.previewBall.vx *= 0.76;
      }

      const previewSpeed = Math.hypot(this.previewBall.vx, this.previewBall.vy);
      // Record preview trail
      const slot = this.previewTrailPool[this.previewTrailHead];
      slot.x = this.previewBall.x;
      slot.y = this.previewBall.y;
      slot.speed = previewSpeed;
      slot.color = sig.primaryColor;
      this.previewTrailHead = (this.previewTrailHead + 1) % this.previewTrailPool.length;
      if (this.previewTrailCount < this.previewTrailPool.length) {
        this.previewTrailCount += 1;
      }
    }

    // Step preview rig pose, visual pushback settle, squash & hair spring chain
    updatePreviewRig(
      this.previewActorRig,
      targetPose,
      dt,
      this.previewTimer * 6,
      simVx,
      simVy,
      1.0,
      'determined'
    );
    const sqRate = 1 - Math.exp(-14 * dt);
    this.previewActorRig.squashX += (1 - this.previewActorRig.squashX) * sqRate;
    this.previewActorRig.squashY += (1 - this.previewActorRig.squashY) * sqRate;
    this.previewActorRig.blendPose.scaleX = this.previewActorRig.squashX;
    this.previewActorRig.blendPose.scaleY = this.previewActorRig.squashY;
    this.previewActorRig.visualPushX += (0 - this.previewActorRig.visualPushX) * (1 - Math.exp(-16 * dt));
    if (this.previewActorRig.hitFlashTimer > 0) {
      this.previewActorRig.hitFlashTimer = Math.max(0, this.previewActorRig.hitFlashTimer - dt);
    }
  }

  private updateBallTrail(): void {
    const speed = Math.hypot(this.ball.vx, this.ball.vy);
    const skillSig = this.ball.lastSkillId
      ? resolveSkillVfxSignature(this.ball.lastSkillCharId, this.ball.lastSkillId)
      : null;

    const skillColor = this.ball.lastSkillColor ?? skillSig?.primaryColor ?? null;

    const variantColor = this.ball.lastSpikeVariant
      ? CONFIG.spikeVariants[this.ball.lastSpikeVariant].trailColor
      : null;

    const trailColor =
      this.ball.zapZapTossActive
        ? NISHIKAWA_CONFIG.zapZapTrail.primaryColor
        : this.ball.isThunderSpike || this.ball.thunderPierceActive
          ? NISHIKAWA_CONFIG.visuals.auraPrimary
          : this.ball.isTopspinFeint
            ? NISHIKAWA_CONFIG.topspinFeint.vortexColor
            : skillColor ??
              variantColor ??
              (this.ball.isFloatServe
                ? '#A6F4FF'
                : this.ball.lastAttackType === 'roll'
                  ? '#FFB973'
                  : this.ball.lastActionGrade === 'PERFECT' || this.ball.lastServeType === 'power'
                    ? '#FFD447'
                    : '#FFF8E0');

    // Write directly into pre-allocated ring buffer (zero GC per frame)
    const slot = this.trailPool[this.trailHead];
    slot.x = this.ball.x;
    slot.y = this.ball.y;
    slot.speed = speed;
    slot.color = trailColor;
    this.trailHead = (this.trailHead + 1) % this.trailPool.length;
    if (this.trailCount < this.trailPool.length) {
      this.trailCount += 1;
    }

  }

  // === RENDER PIPELINE (STRICTLY SEPARATED FROM UPDATE) ===

  private render(): void {
    const ctx = this.ctx;
    const W = CONFIG.canvas.width;
    const H = CONFIG.canvas.height;
    const dpr = this.currentDpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    // Live match court strictly renders in 'court' backdrop mode (source-over contrast)
    this.effects.setRenderBackdrop('court');
    this.effects.beginFrameVfxTelemetry();

    // Dynamic ball-tracking camera transform + zoom + trauma^2 deterministic seeded camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (!this.replayBuffer.isPlaying()) {
      if (this.shakeTrauma > 0) {
        const mag = this.shakeTrauma * this.shakeTrauma * CONFIG.juice.shakeMaxOffset;
        shakeX = (this.shakeRng.next() * 2 - 1) * mag;
        shakeY = (this.shakeRng.next() * 2 - 1) * mag;
      }
      // Directional Impact Shake kicks cleanly along ball flight vector!
      shakeX += this.directionalImpact.offsetX;
      shakeY += this.directionalImpact.offsetY;
    }

    const effectiveCamZoom =
      this.camZoom + (this.replayBuffer.isPlaying() ? 0 : this.directionalImpact.zoomPulse);
    ctx.translate(W * 0.5 + this.camX + shakeX, H * 0.5 + this.camY + shakeY);
    if (Math.abs(this.camRollDeg) > 0.005) {
      ctx.rotate((this.camRollDeg * Math.PI) / 180);
    }
    ctx.scale(effectiveCamZoom, effectiveCamZoom);
    ctx.translate(-W * 0.5, -H * 0.5);

    if (!this.replayBuffer.isPlaying()) this.nextFx.camera(ctx);
    // 1. Multi-layer cached sunlit gym background (with far outdoor sky parallax!)
    this.courtRenderer.drawBackground(ctx, this.camX);

    const replayFrame = this.replayBuffer.getCurrentFrame();
    if (!replayFrame && (this.skillDimAlpha > 0.008 || this.skillImpactSnapTimer > 0.004)) {
      // Subtle anime spotlight dim behind athletes, ball & skill particles
      this.effects.drawSkillSpotlightOverlay(
        ctx,
        this.skillDimAlpha,
        this.skillSpotlightX,
        this.skillSpotlightY,
        this.skillSpotlightRadius,
        this.skillCinemaColor,
        Math.min(1, this.skillImpactSnapTimer / 0.055)
      );
    }

    if (replayFrame) {
      this.renderReplayEntities(ctx, replayFrame);
    } else if (this.debugEnabled && this.previewSkillId) {
      // Dedicated non-destructive F3 Skill VFX Preview render pass
      const floorY = CONFIG.court.floorY;
      ctx.save();
      const hAbove = Math.max(0, floorY - this.previewActorY);
      const shrink = Math.max(0.45, 1 - hAbove / 320);
      ctx.fillStyle = `rgba(58, 42, 42, ${0.26 * shrink})`;
      ctx.beginPath();
      ctx.ellipse(
        this.previewActorX,
        floorY + 2,
        26 * shrink * this.previewActorData.heightScale,
        7 * shrink,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();

      this.effects.drawParticlesBack(ctx);
      drawCharacter(ctx, this.previewActorRig, this.previewActorRig.blendPose, this.previewActorData, {
        x: this.previewActorX,
        y: this.previewActorY,
        facing: this.previewActorFacing,
        vfxBackdrop: 'court',
      });

      this.courtRenderer.drawNet(ctx, this.netFlex);
      this.nextFx.draw(ctx,this.effects.getQualityPreset());
      this.drawBallWithTrail(
        ctx,
        this.previewBall,
        1,
        this.previewTrailPool,
        this.previewTrailHead,
        this.previewTrailCount
      );

      this.effects.drawParticlesFront(ctx);
      this.effects.drawCallouts(ctx);
      this.drawDebugVfxBboxWorld(ctx);
    } else {
      // 2. Subtle predicted landing ring on player's side during active rally
      if (
        CONFIG.vfx.showLandingCueRing &&
        this.screen === 'playing' &&
        this.rallyPhase === 'rally' &&
        this.prediction.valid &&
        this.prediction.landingSide === 'left'
      ) {
        this.drawLandingCue(ctx, this.prediction.landX, this.prediction.timeToLand);
      }

      // Compute sub-frame render interpolation alpha (disabled in F3 debug so rendered joints match exact hitboxes)
      const interpAlpha =
        this.debugEnabled || this.screen !== 'playing' || this.hitstopTimer > 0 || this.pointWipe.active
          ? 1
          : Math.max(0, Math.min(1, this.accumulator / CONFIG.canvas.fixedDt));

      // 3. Hardwood floor decals (skid marks & impact rings) + ground contact shadows
      this.drawFloorShadows(ctx, interpAlpha);



      // 3b. Procedural Training / Tutorial target zones & Approach Mode optimal takeoff floor ring
      if ((this.mode === 'training' || this.tutorialSession?.active) && this.trainingTargetZone) {
        this.drawTrainingTargetOverlay(ctx);
      } else if (
        (this.approachModeEnabled || this.beginnerModeEnabled) &&
        this.approachRingX !== null &&
        this.screen === 'playing'
      ) {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.012);
        ctx.save();
        ctx.strokeStyle = `rgba(244, 201, 107, ${0.55 + pulse * 0.4})`;
        ctx.fillStyle = `rgba(244, 201, 107, ${0.14 + pulse * 0.14})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(this.approachRingX, CONFIG.court.floorY + 1, 30 + pulse * 4, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '800 10px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFE499';
        ctx.strokeStyle = '#26334B';
        ctx.lineWidth = 2.6;
        ctx.strokeText('JUMP', this.approachRingX, CONFIG.court.floorY - 14);
        ctx.fillText('JUMP', this.approachRingX, CONFIG.court.floorY - 14);
        ctx.restore();
      }

      // 4. Draw anime players (reusing pre-allocated sort buffer — zero array allocation!)
      this.sortedPlayersBuffer.length = 0;
      for (let i = 0; i < this.players.length; i++) {
        this.sortedPlayersBuffer.push(this.players[i]);
      }
      this.sortedPlayersBuffer.sort((a, b) => {
        if (a.data.isHuman) return 1;
        if (b.data.isHuman) return -1;
        return a.data.role === 'MB' ? -1 : 1;
      });

      // 3c. Large VFX fill bodies render BEHIND characters so heads/faces (0.75H-1.0H) stay clear

      this.effects.drawParticlesBack(ctx);
      const vfxQuality = this.effects.getQualityPreset();
      const silhouette = this.effects.getImpactFrameState().active;
      // Ascending Boom Jump afterimage silhouettes (respects Low Graphics preset)
      if (!silhouette && vfxQuality !== 'low' && this.boomAfterimages.length > 0) {
        for (let i = 0; i < this.boomAfterimages.length; i++) {
          const ghost = this.boomAfterimages[i];
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(0.55, ghost.alpha));
          drawCharacter(ctx, this.boomAfterimageRig, ghost.pose, ghost.data, {
            x: ghost.x,
            y: ghost.y,
            facing: ghost.facing,
            grounded: false,
            drawGroundShadow: false,
            vfxQuality: 'low',
            vfxBackdrop: 'court',
          });
          ctx.restore();
        }
      }
      for (let i = 0; i < this.sortedPlayersBuffer.length; i++) {
        const p = this.sortedPlayersBuffer[i];
        const rx = (p.prevX ?? p.x) + (p.x - (p.prevX ?? p.x)) * interpAlpha;
        const ry = (p.prevY ?? p.y) + (p.y - (p.prevY ?? p.y)) * interpAlpha;
        const cState = p.charState;
        const stackCount =
          (cState?.stacks.celestial ?? 0) +
          (cState?.stacks.north_star ?? 0) +
          (cState?.stacks.paradox_echo ?? 0);
        if ((p.skillArmed || p.skillActiveTimer>0 || cState?.rallyActive || (this.rallyPhase==='serve_tossed' && p===this.getCurrentServer())))
          drawNextAura(ctx,p.data.id,rx,ry,this.nextFx.time,vfxQuality);
        // Team Fever Mode golden rim highlight ring beneath active Fever teammates
        if (getTeamFeverBonuses(this.teamFever, p.data.team).active) {
          const pulse = 0.55 + 0.45 * Math.sin(this.nextFx.time * 9 + i);
          ctx.save();
          ctx.strokeStyle = `rgba(255, 212, 0, ${0.48 + pulse * 0.35})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(rx, CONFIG.court.floorY + 2, 24 + pulse * 3, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        // Hard 60 FPS lock: never apply expensive per-character canvas brightness filter during impact frames
        drawCharacter(ctx, p.rig, p.rig.blendPose, p.data, {
          x: rx,
          y: ry,
          facing: p.facing,
          relaxed: this.rallyPhase === 'point_scored' ||
            (this.rallyPhase === 'serve_ready' && p !== this.getCurrentServer() &&
              p.data.team === this.getCurrentServer().data.team),
          vx: p.vx,
          vy: p.vy,
          grounded: p.grounded,
          gaugeProgress: Math.max(cState?.gauge ?? 0, cState?.midairChargeRatio ?? 0),
          stance: (cState?.stance as 'mirage' | 'phantom' | 'allegro' | 'adagio' | null) ?? null,
          stackCount,
          overdriveActive: Boolean(cState?.rallyActive),
          vfxQuality,
          vfxBackdrop: 'court',
          windupBoost:
            p.spikeWindowPhase === 'windup' || p.spikeWindowPhase === 'contact_prep' ? 1.5 : 1.0,
        });
      }

      // 5. Active player marker, Characteristic Gauges, Aim Reticle, serve timing bar & live airborne spike timing arc
      if (this.screen === 'playing') {
        for (let i = 0; i < this.players.length; i++) {
          const p = this.players[i];
          const gaugeMeta = getPlayerGaugeMeta(p);
          if (gaugeMeta.active) {
            this.drawEnergizeGauge(ctx, p, interpAlpha, gaugeMeta);
          }
          const cState = p.charState;
          if (!p.grounded && cState?.flags.midairHolding === true && cState.aimTargetX !== null) {
            this.drawAimTargetReticle(ctx, cState.aimTargetX, gaugeMeta.color);
          }
        }
        const human = this.players.find((p) => p.data.isHuman);
        if (human) {
          this.drawPlayerMarker(ctx, human, interpAlpha);

          if (this.rallyPhase === 'serve_tossed' && this.getCurrentServer().data.isHuman) {
            this.drawServeTimingRing(ctx, human);
          } else if (this.rallyPhase === 'rally' && !human.grounded) {
            this.drawAirTimingArc(ctx, human);
          }
        }
      }

      // 6. Volleyball net
      this.courtRenderer.drawNet(ctx, this.netFlex);

      // 7. Anime Next contact, ribbon and ball
      this.nextFx.lines(ctx, vfxQuality);
      this.effects.drawParticlesFront(ctx);
      this.nextFx.draw(ctx, vfxQuality);
      this.incomingTrail.draw(ctx, vfxQuality);
      this.drawVolleyball(ctx, interpAlpha);

      // 8. Anime speed lines + front-layer crisp spark/outline particles + floating callouts + online emote bubbles
      this.effects.drawCallouts(ctx, true);
      if (this.mode === 'online' && this.onlineEmoteBubbles.length > 0) {
        this.drawOnlineEmoteBubbles(ctx, interpAlpha);
      }
    }

    // World-space F3/F4 overlays rendered inside camera pan/zoom so hitboxes align 1:1
    if (this.debugEnabled && !this.previewSkillId) {
      this.drawDebugWorldOverlay(ctx);
    } else if (this.aiDebugEnabled) {
      this.drawAiDebugWorldOverlay(ctx);
    }

    ctx.restore();

    // 8b. Screen-space anime cinema bars (slow-mo / skill cinematics / replay), warm replay tint & point transition wipe
    if (replayFrame) {
      ctx.save();
      const beat=Math.sin(this.replayBuffer.getProgress()*Math.PI);
      const vignette=ctx.createRadialGradient(W/2,H*.46,180,W/2,H*.46,W*.62);
      vignette.addColorStop(0,'rgba(255,223,159,.045)');vignette.addColorStop(1,'rgba(10,16,45,.44)');
      ctx.fillStyle='#0b1020';ctx.fillRect(0,0,W,beat*24);ctx.fillRect(0,H-beat*24,W,beat*24);
      ctx.fillStyle=vignette;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (!replayFrame) this.effects.drawImpactFrame(ctx);
    if (this.cinemaBarAmount > 0.01) {
      this.effects.drawCinemaBars(
        ctx,
        this.cinemaBarAmount,
        this.skillCinemaColor,
        Math.min(1, this.skillCinemaTimer * 3.2)
      );
    }
    if (this.pointWipe.active) {
      this.effects.drawPointWipe(
        ctx,
        this.pointWipe.elapsed / this.pointWipe.duration,
        this.pointWipe.teamColor
      );
    }

    // 9. Screen-space F3/F4 telemetry HUD panels
    if (this.debugEnabled) {
      this.drawDebugHudOverlay(ctx);
    } else if (this.aiDebugEnabled) {
      this.drawAiDebugHudOverlay(ctx);
    }

    this.exactBallFlash = false;
  }

  private drawOnlineEmoteBubbles(ctx: CanvasRenderingContext2D, interpAlpha: number): void {
    const W = CONFIG.canvas.width;
    ctx.save();
    for (let i = 0; i < this.onlineEmoteBubbles.length; i++) {
      const bubble = this.onlineEmoteBubbles[i];
      const elapsed = bubble.duration - bubble.timer;
      const popT = Math.min(1, elapsed / 0.16);
      // Slight overshoot pop-in easing
      const scale = popT < 1 ? 0.65 + 0.43 * Math.sin(popT * Math.PI * 0.62) : 1;
      const fadeAlpha = bubble.timer < 0.35 ? Math.max(0, bubble.timer / 0.35) : 1;
      if (fadeAlpha <= 0.01) continue;

      let anchorX = W * 0.5;
      let anchorY = 148 + i * 44;
      let showTail = false;

      if (bubble.seatIndex >= 0 && bubble.seatIndex < this.players.length) {
        const p = this.players[bubble.seatIndex];
        const rx = (p.prevX ?? p.x) + (p.x - (p.prevX ?? p.x)) * interpAlpha;
        const ry = (p.prevY ?? p.y) + (p.y - (p.prevY ?? p.y)) * interpAlpha;
        anchorX = rx;
        anchorY = ry - 156 * p.data.heightScale - Math.min(10, elapsed * 6);
        showTail = true;
      }

      const displayText =
        bubble.seatIndex < 0 ? `${bubble.senderName}: ${bubble.text}` : bubble.text;

      ctx.save();
      ctx.font = '800 13px "Be Vietnam Pro", "Nunito", system-ui, sans-serif';
      const textW = ctx.measureText(displayText).width;
      const boxW = Math.max(82, Math.min(240, textW + 24));
      const boxH = 30;
      const clampedX = Math.max(boxW * 0.5 + 18, Math.min(W - boxW * 0.5 - 18, anchorX));
      const clampedY = Math.max(54, Math.min(CONFIG.court.floorY - 90, anchorY));

      ctx.globalAlpha = fadeAlpha;
      ctx.translate(clampedX, clampedY);
      ctx.scale(scale, scale);

      const x0 = -boxW * 0.5;
      const y0 = -boxH;
      const r = 10;

      // Crisp cel-shaded offset drop shadow
      ctx.fillStyle = 'rgba(58, 42, 42, 0.28)';
      ctx.beginPath();
      ctx.roundRect(x0 + 2, y0 + 3, boxW, boxH, r);
      ctx.fill();

      // Main warm anime speech bubble body
      ctx.fillStyle = '#FFF8EC';
      ctx.strokeStyle = '#3A2A2A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(x0, y0, boxW, boxH, r);
      ctx.fill();
      ctx.stroke();

      // Accent stripe on left edge inside bubble
      ctx.fillStyle = bubble.accentColor;
      ctx.beginPath();
      ctx.roundRect(x0 + 3, y0 + 4, 4.5, boxH - 8, 2.5);
      ctx.fill();

      // Small anime pointer tail below bubble for seated players
      if (showTail) {
        const tailOffset = Math.max(-boxW * 0.35, Math.min(boxW * 0.35, anchorX - clampedX));
        ctx.fillStyle = '#FFF8EC';
        ctx.beginPath();
        ctx.moveTo(tailOffset - 6, y0 + boxH - 1);
        ctx.lineTo(tailOffset, y0 + boxH + 8);
        ctx.lineTo(tailOffset + 6, y0 + boxH - 1);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#3A2A2A';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(tailOffset - 6, y0 + boxH);
        ctx.lineTo(tailOffset, y0 + boxH + 8);
        ctx.lineTo(tailOffset + 6, y0 + boxH);
        ctx.stroke();
      }

      // Label text
      ctx.fillStyle = '#3A2A2A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(displayText, 2, y0 + boxH * 0.5 + 0.5, boxW - 18);
      ctx.restore();
    }
    ctx.restore();
  }

  private renderReplayEntities(
    ctx: CanvasRenderingContext2D,
    frame: NonNullable<ReturnType<ReplayBuffer['getCurrentFrame']>>
  ): void {
    const floorY = CONFIG.court.floorY;

    // Ground shadows
    ctx.save();
    for (let i = 0; i < frame.players.length; i++) {
      const rp = frame.players[i];
      if (!rp.id) continue;
      const pEnt = this.players.find((p) => p.data.id === rp.id);
      if (!pEnt) continue;
      const hAbove = Math.max(0, floorY - rp.y);
      const shrink = Math.max(0.45, 1 - hAbove / 320);
      drawMultiRingGroundShadow(
        ctx,
        rp.x,
        floorY + 2,
        24 * shrink * pEnt.data.heightScale,
        6.5 * shrink,
        shrink
      );
    }
    if (frame.ballActive) {
      const vr = CONFIG.physics.ballVisualRadius;
      const bShrink = Math.max(0.32, 1 - Math.max(0, floorY - frame.ballY) / 520);
      drawMultiRingGroundShadow(
        ctx,
        frame.ballX,
        floorY + 2,
        vr * bShrink,
        vr * (6 / 21) * bShrink,
        bShrink
      );
    }
    ctx.restore();

    // Separate animation history for each recorded court position.
    for (let i = 0; i < frame.players.length; i++) {
      const rp = frame.players[i];
      if (!rp.id) continue;
      const pEnt = this.players.find((p) => p.data.id === rp.id);
      if (!pEnt) continue;
      const scratch = this.replayRigs[i];
      scratch.currentPose = rp.currentPose;
      scratch.poseTime = rp.poseTime;
      scratch.strikeTarget = rp.strikeTarget.remaining > 0 ? rp.strikeTarget : undefined;
      scratch.animActionId = null;
      scratch.animFrameCursor = null;
      scratch.animUsePreviewLift = false;
      scratch.expression = rp.expression;
      scratch.isBlinking = rp.isBlinking;
      scratch.hairSpring.angle = rp.hairAngle;
      for (let c = 0; c < scratch.hairChain.length; c++) {
        scratch.hairChain[c].angle = rp.hairAngle * (1 + c * 0.12);
      }
      scratch.accessorySpring.angle = rp.accessoryAngle;
      scratch.hitFlashTimer = rp.hitFlashTimer;
      scratch.skillAuraIntensity = rp.skillAuraIntensity;
      scratch.fatigueVisual = rp.fatigueVisual;
      drawCharacter(ctx, scratch, rp.pose, pEnt.data, {
        x: rp.x,
        y: rp.y,
        facing: rp.facing,
        grounded: rp.grounded,
        vx: rp.vx,
        vy: rp.vy,
        vfxBackdrop: 'court',
      });
    }

    this.courtRenderer.drawNet(ctx, frame.netFlex);

    // Ball
    if (frame.ballActive) {
      let n=0;
      for(let i=1;i<=16;i++){
        const prev=this.replayBuffer.getCurrentFrame(i);
        if(!prev?.ballActive)break;
        const pt=this.replayPath[16-i];pt.x=prev.ballX;pt.y=prev.ballY;n++;
      }
      const last=this.replayPath[15];
      if(n)drawNextRibbon(ctx,this.replayPath,0,n,frame.ballX,frame.ballY,60*Math.hypot(frame.ballX-last.x,frame.ballY-last.y));
      const sprite = this.getBallSprite();
      const half = sprite.width * 0.5;
      ctx.save();
      ctx.translate(frame.ballX, frame.ballY);
      ctx.save();
      ctx.rotate(frame.ballRot);
      ctx.drawImage(sprite, -half, -half);
      ctx.restore();
      if (frame.ballHitFlash > 0) {
        ctx.fillStyle = `rgba(255, 255, 245, ${Math.min(0.75, frame.ballHitFlash * 5)})`;
        ctx.beginPath();
        ctx.arc(0, 0, CONFIG.physics.ballVisualRadius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawAirTimingArc(ctx: CanvasRenderingContext2D, human: PlayerEntity): void {
    const idealHandY = human.y - 98 * human.data.heightScale;
    const distX = Math.abs(this.ball.x - human.x);
    if (distX > 185) return;

    const timing = computeAirSpikeTimingRatio(human.vy, this.ball.y, idealHandY);
    if (!timing.active) return;

    const cx = human.x - 42;
    const cy = human.y - 82 * human.data.heightScale;
    const r = 20;
    const startA = Math.PI * 0.72;
    const endA = Math.PI * 1.32;
    const fillEnd = startA + (endA - startA) * timing.quality;
    const color =
      timing.predictedGrade === 'PERFECT'
        ? '#FFD447'
        : timing.predictedGrade === 'GOOD'
          ? '#5BB5E6'
          : '#FFFDF8';

    ctx.save();
    ctx.lineCap = 'round';
    // Dark outline backing track
    ctx.strokeStyle = 'rgba(43, 35, 36, 0.78)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, endA);
    ctx.stroke();

    // Live apex sweet-spot progress fill
    ctx.strokeStyle = color;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, fillEnd);
    ctx.stroke();

    // Crisp gold dot when at exact Perfect apex!
    if (timing.predictedGrade === 'PERFECT') {
      ctx.fillStyle = '#FFD447';
      ctx.strokeStyle = CONFIG.art.outlineColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(endA) * r, cy + Math.sin(endA) * r, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawFloorShadows(ctx: CanvasRenderingContext2D, alpha: number = 1): void {
    ctx.save();
    const floorY = CONFIG.court.floorY;

    for (const p of this.players) {
      const rx = (p.prevX ?? p.x) + (p.x - (p.prevX ?? p.x)) * alpha;
      const ry = (p.prevY ?? p.y) + (p.y - (p.prevY ?? p.y)) * alpha;
      const heightAbove = Math.max(0, floorY - ry);
      const shrink = Math.max(0.45, 1 - heightAbove / 320);
      drawMultiRingGroundShadow(
        ctx,
        rx,
        floorY + 2,
        24 * shrink * p.data.heightScale,
        6.5 * shrink,
        shrink
      );
    }

    if (this.ball.active || this.screen === 'playing') {
      const vr = CONFIG.physics.ballVisualRadius;
      const bx = this.ball.prevX + (this.ball.x - this.ball.prevX) * alpha;
      const by = this.ball.prevY + (this.ball.y - this.ball.prevY) * alpha;
      const ballHeight = Math.max(0, floorY - by);
      const bShrink = Math.max(0.32, 1 - ballHeight / 520);
      drawMultiRingGroundShadow(
        ctx,
        bx,
        floorY + 2,
        vr * bShrink,
        vr * (6 / 21) * bShrink,
        bShrink
      );
    }
    ctx.restore();
  }

  private drawLandingCue(ctx: CanvasRenderingContext2D, landX: number, timeToLand: number): void {
    const floorY = CONFIG.court.floorY;
    const pulse = 1 - Math.min(1, timeToLand / 1.4);
    ctx.save();
    ctx.strokeStyle = this.ball.isFloatServe
      ? 'rgba(110, 210, 240, 0.78)'
      : 'rgba(232, 93, 74, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(landX, floorY + 1, 26 - pulse * 10, 8 - pulse * 3, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 212, 71, 0.22)';
    ctx.beginPath();
    ctx.ellipse(landX, floorY + 1, 14, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPlayerMarker(ctx: CanvasRenderingContext2D, human: PlayerEntity, alpha: number = 1): void {
    const bob = Math.sin(performance.now() * 0.007) * 3;
    const rx = (human.prevX ?? human.x) + (human.x - (human.prevX ?? human.x)) * alpha;
    const ry = (human.prevY ?? human.y) + (human.y - (human.prevY ?? human.y)) * alpha;
    const topY = ry - 134 * human.data.heightScale + bob;
    ctx.save();
    ctx.translate(rx, topY);
    ctx.fillStyle = '#FF7A59';
    ctx.strokeStyle = CONFIG.art.outlineColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-8, -4);
    ctx.lineTo(8, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Switch Character floor highlight pulse ring (0.45s crisp visual lock-on)
    if ((human.switchHighlightTimer ?? 0) > 0) {
      const t = Math.max(0, Math.min(1, (human.switchHighlightTimer ?? 0) / 0.45));
      const expand = 1 + (1 - t) * 0.85;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 212, 0, ${0.85 * t})`;
      ctx.fillStyle = `rgba(255, 212, 0, ${0.22 * t})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(rx, CONFIG.court.floorY + 2, 26 * expand, 8 * expand, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Hold-to-Receive defensive stance cyan floor arc
    if (human.receiveStanceActive && human.grounded) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(rx, CONFIG.court.floorY + 1, 30, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Universal Charge Jump bar beneath feet with Gold Boom Zone [72%..96%]
    if (human.jumpChargeActive && human.grounded) {
      const ratio = Math.max(0, Math.min(1, human.jumpChargeRatio ?? 0));
      const inBoom = ratio >= UNIVERSAL_BOOM_ZONE_MIN && ratio <= UNIVERSAL_BOOM_ZONE_MAX;
      const barW = 54;
      const barH = 7;
      const bx = rx - barW * 0.5;
      const by = CONFIG.court.floorY + 11;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(bx - 1.5, by - 1.5, barW + 3, barH + 3);
      // Gold Boom Jump sweet-spot window indicator
      ctx.fillStyle = 'rgba(255, 212, 0, 0.42)';
      ctx.fillRect(
        bx + barW * UNIVERSAL_BOOM_ZONE_MIN,
        by,
        barW * (UNIVERSAL_BOOM_ZONE_MAX - UNIVERSAL_BOOM_ZONE_MIN),
        barH
      );
      // Live charge fill
      ctx.fillStyle = inBoom ? '#FFD400' : '#38BDF8';
      ctx.fillRect(bx, by, barW * ratio, barH);
      ctx.strokeStyle = inBoom ? '#FFFFFF' : 'rgba(226, 232, 240, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx, by, barW, barH);
      ctx.restore();
    }
  }

  // Sleek side arc gauge for any gauge-based characteristic (Energize, Midair Hold, Ground Gauge, Serve/Block Hold)
  private drawEnergizeGauge(
    ctx: CanvasRenderingContext2D,
    player: PlayerEntity,
    alpha: number,
    gaugeMeta?: { gauge: number; color: string; threshold: number }
  ): void {
    const cState = ensureCharState(player);
    const gauge = gaugeMeta
      ? gaugeMeta.gauge
      : Math.max(0, Math.min(1, cState.gauge / Math.max(0.01, cState.maxGauge)));
    const primaryColor = gaugeMeta?.color ?? NISHIKAWA_CONFIG.visuals.auraPrimary;
    const threshold = gaugeMeta?.threshold ?? NISHIKAWA_CONFIG.energize.aiMinGaugeToJump;
    const rx = (player.prevX ?? player.x) + (player.x - (player.prevX ?? player.x)) * alpha;
    const ry = (player.prevY ?? player.y) + (player.y - (player.prevY ?? player.y)) * alpha;
    const side = player.data.team === 'left' ? -1 : 1;
    const cx = rx + side * 42 * player.data.heightScale;
    const cy = ry - 66 * player.data.heightScale;
    const radius = 26;
    const startAngle = side < 0 ? Math.PI * 0.72 : Math.PI * 0.28;
    const sweep = side < 0 ? Math.PI * 0.56 : -Math.PI * 0.56;
    const endAngle = startAngle + sweep;
    const fillAngle = startAngle + sweep * gauge;
    const isOverThreshold = gauge >= threshold;

    ctx.save();
    ctx.lineCap = 'round';
    // Dark outline backing arc
    ctx.strokeStyle = 'rgba(20, 18, 22, 0.82)';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, endAngle, side > 0);
    ctx.stroke();

    // Inner track
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, endAngle, side > 0);
    ctx.stroke();

    // Active characteristic color fill arc
    if (gauge > 0.01) {
      ctx.strokeStyle = isOverThreshold ? '#FFF380' : primaryColor;
      ctx.lineWidth = isOverThreshold ? 5.6 : 4.8;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, fillAngle, side > 0);
      ctx.stroke();

      if (isOverThreshold) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = hexWithAlpha(primaryColor, 0.42);
        ctx.lineWidth = 8.4;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, startAngle, fillAngle, side > 0);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Threshold tick mark on arc
    const tickAngle = startAngle + sweep * threshold;
    const tx0 = cx + Math.cos(tickAngle) * (radius - 5);
    const ty0 = cy + Math.sin(tickAngle) * (radius - 5);
    const tx1 = cx + Math.cos(tickAngle) * (radius + 5);
    const ty1 = cy + Math.sin(tickAngle) * (radius + 5);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx0, ty0);
    ctx.lineTo(tx1, ty1);
    ctx.stroke();

    ctx.restore();
  }

  // Landing reticle drawn on opponent court for midair hold aiming (Akira)
  private drawAimTargetReticle(ctx: CanvasRenderingContext2D, targetX: number, color: string): void {
    const floorY = CONFIG.court.floorY;
    const pulse = 1 + Math.sin(performance.now() * 0.014) * 0.12;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(targetX, floorY + 1, 22 * pulse, 7 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = hexWithAlpha(color, 0.28);
    ctx.beginPath();
    ctx.ellipse(targetX, floorY + 1, 11 * pulse, 3.5 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(targetX - 10, floorY + 1);
    ctx.lineTo(targetX + 10, floorY + 1);
    ctx.stroke();
    ctx.restore();
  }

  private drawServeTimingRing(ctx: CanvasRenderingContext2D, human: PlayerEntity): void {
    const progress = computeServeTimingProgress(this.serveTossElapsed, this.serveTossIdealTime);
    const barX = human.x - 46;
    const barY = human.y - 166;
    const barW = 92;
    const barH = 12;

    ctx.save();
    ctx.fillStyle = 'rgba(43, 35, 36, 0.88)';
    ctx.strokeStyle = CONFIG.art.outlineColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 6);
    ctx.fill();
    ctx.stroke();

    // Normal zone
    const normW = barW * CONFIG.timing.serveNormalWindow * 2;
    ctx.fillStyle = '#C9B5A0';
    ctx.fillRect(barX + (barW - normW) * 0.5, barY + 2, normW, barH - 4);

    // Good zone
    const goodW = barW * CONFIG.timing.serveGoodWindow * 2;
    ctx.fillStyle = '#5BB5E6';
    ctx.fillRect(barX + (barW - goodW) * 0.5, barY + 2, goodW, barH - 4);

    // Perfect zone
    const perfW = barW * CONFIG.timing.servePerfectWindow * 2;
    ctx.fillStyle = '#FFD447';
    ctx.fillRect(barX + (barW - perfW) * 0.5, barY + 2, perfW, barH - 4);

    const curX = barX + progress * barW;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = CONFIG.art.outlineColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(curX - 3, barY - 3, 6, barH + 6, 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '800 12px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = CONFIG.art.outlineColor;
    ctx.lineWidth = 4;
    const spkLbl = this.mobileAssistActive ? 'SPIKE/FLOAT' : getPcActionLabel(this.pcControlPreset, 'spike', true).toUpperCase();
    const rcvLbl = this.mobileAssistActive ? 'RCV' : getPcActionLabel(this.pcControlPreset, 'rcv', true).toUpperCase();
    const moveLbl = this.mobileAssistActive ? '◀/▶' : getPcMoveLabel(this.pcControlPreset).toUpperCase();
    const label = !human.grounded
      ? `TAP ${spkLbl}: HIT!`
      : this.activeServeType === 'float'
        ? `GOLD ZONE · TAP ${spkLbl}!`
        : CONFIG.serves[this.activeServeType].requiresJump
          ? `${moveLbl} APPROACH · TAP ${rcvLbl}!`
          : `GOLD ZONE · TAP ${rcvLbl}!`;
    ctx.strokeText(label, human.x, barY - 10);
    ctx.fillStyle = '#FFFDF8';
    ctx.fillText(label, human.x, barY - 10);
    ctx.restore();
  }

  private getBallSprite(): HTMLCanvasElement {
    if (this.ballSpriteCache && this.ballSpriteCacheSkin === this.ballSkinId) {
      return this.ballSpriteCache;
    }

    const palette = BALL_SKIN_PALETTES[this.ballSkinId] ?? BALL_SKIN_PALETTES.default;
    const r = CONFIG.physics.ballVisualRadius;
    const pad = 6;
    const size = Math.ceil((r + pad) * 2);
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const bctx = off.getContext('2d')!;
    const cx = size * 0.5;
    const cy = size * 0.5;

    bctx.translate(cx, cy);
    bctx.beginPath();
    bctx.arc(0, 0, r, 0, Math.PI * 2);
    bctx.fillStyle = palette.base;
    bctx.fill();

    bctx.save();
    bctx.clip();

    bctx.fillStyle = palette.panelA;
    bctx.beginPath();
    bctx.arc(-r * 0.65, -r * 0.45, r * 1.15, 0, Math.PI * 2);
    bctx.fill();

    bctx.fillStyle = palette.panelB;
    bctx.beginPath();
    bctx.arc(r * 0.72, r * 0.55, r * 1.1, 0, Math.PI * 2);
    bctx.fill();

    bctx.strokeStyle = palette.seam;
    bctx.lineWidth = 1.9;
    bctx.beginPath();
    bctx.arc(-r * 0.65, -r * 0.45, r * 1.15, 0, Math.PI * 2);
    bctx.stroke();
    bctx.beginPath();
    bctx.arc(r * 0.72, r * 0.55, r * 1.1, 0, Math.PI * 2);
    bctx.stroke();
    bctx.restore();

    bctx.strokeStyle = palette.seam;
    bctx.lineWidth = 2.8;
    bctx.beginPath();
    bctx.arc(0, 0, r, 0, Math.PI * 2);
    bctx.stroke();

    this.ballSpriteCache = off;
    this.ballSpriteCacheSkin = this.ballSkinId;
    return off;
  }

  private drawBallWithTrail(
    ctx: CanvasRenderingContext2D,
    b: BallEntity,
    alpha: number,
    pool: Array<{ x: number; y: number; speed: number; color: string }>,
    head: number,
    count: number
  ): void {
    const bx = b.prevX + (b.x - b.prevX) * alpha;
    const by = b.prevY + (b.y - b.prevY) * alpha;
    const visualRadius = CONFIG.physics.ballVisualRadius;

    const aero = computeBallAeroTransform(
      b.vx,
      b.vy,
      b.lastActionWasSpike || b.lastSkillId !== null || b.lastServeType === 'power'
    );

    // Skip the newest simulation sample when it is ahead of the interpolated ball.
    if (b.active) {
      const latest = pool[(head+pool.length-1)%pool.length];
      if(count > 1 && latest.x === b.x && latest.y === b.y) {
        head = (head+pool.length-1)%pool.length;
        count--;
      }
      if(count<2 && (b.x!==b.prevX || b.y!==b.prevY)){
        pool=[{x:b.prevX,y:b.prevY,speed:aero.speed,color:'#fff'}];head=0;count=1;
      }
      drawNextRibbon(ctx,pool,head,count,bx,by,aero.speed,b === this.ball ? this.trailOwner : b.lastSkillCharId,this.effects.getQualityPreset(),b.lastActionWasSpike ? 'attack' : 'pass');
    }

    const sprite = this.getBallSprite();
    const half = sprite.width * 0.5;
    const r = visualRadius;

    ctx.save();
    ctx.translate(bx, by);

    // 2-frame flat Ball Floor Squash right on floor impact for crisp V-Bounce punch!
    if ((b.floorSquashTimer ?? 0) > 0) {
      ctx.scale(1.38, 0.62);
    } else if (b.active && aero.stretchX > 1.001) {
      // Phase 8 & 2C: Velocity-aligned aerodynamic squash & stretch (clamped <= 1.3x) on hard spikes/serves
      const clampedStretch = Math.min(1.3, aero.stretchX);
      const clampedSquash = 1 / Math.sqrt(clampedStretch);
      ctx.rotate(aero.angleRad);
      ctx.scale(clampedStretch, clampedSquash);
      ctx.rotate(-aero.angleRad);
    }

    ctx.save();
    ctx.rotate(b.rotation);
    ctx.drawImage(sprite, -half, -half);
    ctx.restore();

    ctx.fillStyle = 'rgba(58, 42, 42, 0.16)';
    ctx.beginPath();
    ctx.arc(r * 0.16, r * 0.2, r * 0.78, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.36, r * 0.26, r * 0.16, -0.55, 0, Math.PI * 2);
    ctx.fill();

    if (this.exactBallFlash) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 245, ${Math.min(0.75, b.hitFlash * 5)})`;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawVolleyball(ctx: CanvasRenderingContext2D, alpha: number = 1): void {
    this.drawBallWithTrail(
      ctx,
      this.ball,
      alpha,
      this.trailPool,
      this.trailHead,
      this.trailCount
    );
  }

  private drawCapsuleOutline(
    ctx: CanvasRenderingContext2D,
    x: number,
    yTop: number,
    yBottom: number,
    radius: number
  ): void {
    ctx.beginPath();
    ctx.arc(x, yTop, radius, Math.PI, 0);
    ctx.lineTo(x + radius, yBottom);
    ctx.arc(x, yBottom, radius, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private drawDebugWorldOverlay(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    const leftDbg = this.ai.getTacticalDebugInfo('left');
    const rightDbg = this.ai.getTacticalDebugInfo('right');
    const leftReceiverId = leftDbg.receiverId;
    const rightReceiverId = rightDbg.receiverId;

    // 1. Ball trajectory + 2. Predicted landing pos + 3. Net crossing point
    if (this.prediction.valid && this.prediction.points.length > 1) {
      ctx.strokeStyle = '#00E5FF';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      this.prediction.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      const lx = this.prediction.landX;
      const ly = CONFIG.court.floorY;
      ctx.strokeStyle = '#FFEA00';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(lx, ly, 15, 0, Math.PI * 2);
      ctx.moveTo(lx - 20, ly);
      ctx.lineTo(lx + 20, ly);
      ctx.moveTo(lx, ly - 16);
      ctx.lineTo(lx, ly + 10);
      ctx.stroke();

      ctx.font = '800 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(18, 16, 22, 0.88)';
      ctx.fillRect(lx - 52, ly + 10, 104, 16);
      ctx.fillStyle = '#FFEA00';
      ctx.fillText(`LAND ${Math.round(lx)} (${this.prediction.timeToLand.toFixed(2)}s)`, lx, ly + 22);

      if (this.prediction.netCrossY !== null) {
        const ny = this.prediction.netCrossY;
        const clearsNet = ny + this.ball.radius <= CONFIG.court.netTopY;
        const netCol = clearsNet ? '#00FF88' : '#FF5252';
        ctx.fillStyle = netCol;
        ctx.strokeStyle = '#141216';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(CONFIG.court.netX, ny - 8);
        ctx.lineTo(CONFIG.court.netX + 8, ny);
        ctx.lineTo(CONFIG.court.netX, ny + 8);
        ctx.lineTo(CONFIG.court.netX - 8, ny);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const clearance = Math.round(CONFIG.court.netTopY - (ny + this.ball.radius));
        const netTag = clearsNet ? `NET +${clearance}px` : `NET HIT (${clearance}px)`;
        const nw = ctx.measureText(netTag).width + 10;
        ctx.fillStyle = 'rgba(18, 16, 22, 0.88)';
        ctx.fillRect(CONFIG.court.netX - nw * 0.5, ny - 26, nw, 15);
        ctx.fillStyle = netCol;
        ctx.fillText(netTag, CONFIG.court.netX, ny - 15);
      }
    }

    // Net collision box
    ctx.strokeStyle = '#FFAB40';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      CONFIG.court.netX - CONFIG.court.netThickness * 0.5,
      CONFIG.court.netTopY,
      CONFIG.court.netThickness,
      CONFIG.court.floorY - CONFIG.court.netTopY
    );

    // 4. All 6 players' rig-attached hitboxes in exact world coordinates
    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const p of this.players) {
      const h = CONFIG.physics.playerBaseHeight * p.data.heightScale;
      const hb = getPlayerHitboxes(p, this.hitboxScale);
      const isReceiver = p.data.id === leftReceiverId || p.data.id === rightReceiverId;
      const isReserved =
        p.data.id === leftDbg.reservationOwnerId || p.data.id === rightDbg.reservationOwnerId;
      const duty = p.aiDuty ?? 'SUPPORT';

      // AI target position tether, floor diamond, air-intercept crosshair & trigger badge (F3)
      if (!p.data.isHuman) {
        const tx = p.aiTargetX;
        const ty = CONFIG.court.floorY;
        const tCol = isReceiver ? '#FFD447' : p.data.team === 'left' ? '#58D68D' : '#FF7675';
        ctx.strokeStyle = tCol;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 4);
        ctx.lineTo(tx, ty - 4);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = tCol;
        ctx.beginPath();
        ctx.moveTo(tx, ty - 10);
        ctx.lineTo(tx + 6, ty - 4);
        ctx.lineTo(tx, ty + 2);
        ctx.lineTo(tx - 6, ty - 4);
        ctx.closePath();
        ctx.fill();

        // Air/receive intercept target crosshair for active assigned AI responder
        if (p.aiAssigned && typeof p.aiInterceptX === 'number' && typeof p.aiInterceptY === 'number') {
          const ix = p.aiInterceptX;
          const iy = p.aiInterceptY;
          ctx.strokeStyle = '#FF4081';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(ix, iy, 9, 0, Math.PI * 2);
          ctx.moveTo(ix - 13, iy);
          ctx.lineTo(ix + 13, iy);
          ctx.moveTo(ix, iy - 13);
          ctx.lineTo(ix, iy + 13);
          ctx.stroke();
          if (typeof p.aiTimeToIntercept === 'number') {
            ctx.fillStyle = '#FF80AB';
            ctx.fillText(`INT ${p.aiTimeToIntercept.toFixed(2)}s`, ix, iy - 14);
          }
        }

        // Jump / Swing / Receive / Dive trigger timing callout badge
        if (p.aiLastTriggerKind && (p.aiLastTriggerTimer ?? 0) > 0) {
          const badgeY = p.y - h - 32;
          const bCol =
            p.aiLastTriggerKind === 'SWING'
              ? '#FF5252'
              : p.aiLastTriggerKind === 'JUMP'
                ? '#FFD447'
                : '#40C4FF';
          ctx.fillStyle = 'rgba(18, 16, 22, 0.90)';
          ctx.fillRect(p.x - 28, badgeY - 11, 56, 15);
          ctx.strokeStyle = bCol;
          ctx.lineWidth = 1.4;
          ctx.strokeRect(p.x - 28, badgeY - 11, 56, 15);
          ctx.fillStyle = bCol;
          ctx.fillText(`${p.aiLastTriggerKind}!`, p.x, badgeY);
        }
      }

      if (isReceiver) {
        ctx.strokeStyle = '#FFD447';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(p.x, CONFIG.court.floorY + 1, 32, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // (a) Body capsule — GREEN (#00E676)
      ctx.strokeStyle = '#00E676';
      ctx.fillStyle = 'rgba(0, 230, 118, 0.12)';
      ctx.lineWidth = 1.8;
      this.drawCapsuleOutline(ctx, hb.body.x1, hb.body.y2, hb.body.y1, hb.body.radius);

      // (b) Receive / Set / Dive circles — BLUE (#2979FF / #40C4FF)
      const intent = p.pendingActionIntent;
      const receiveActive = intent === 'receive' && (p.pendingActionTimer ?? 0) > 0;
      const setActive = intent === 'set' && (p.pendingActionTimer ?? 0) > 0;
      const diveActive = p.lockedPose === 'dive' || (intent === 'dive' && (p.pendingActionTimer ?? 0) > 0);

      // receivePlatform circle
      ctx.strokeStyle = receiveActive ? '#40C4FF' : 'rgba(41, 121, 255, 0.62)';
      ctx.fillStyle = receiveActive ? 'rgba(64, 196, 255, 0.28)' : 'rgba(41, 121, 255, 0.08)';
      ctx.lineWidth = receiveActive ? 2.4 : 1.3;
      if (!receiveActive) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(hb.receivePlatform.x, hb.receivePlatform.y, hb.receivePlatform.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // setHands circle
      ctx.strokeStyle = setActive ? '#40C4FF' : 'rgba(41, 121, 255, 0.55)';
      ctx.fillStyle = setActive ? 'rgba(64, 196, 255, 0.28)' : 'rgba(41, 121, 255, 0.06)';
      ctx.lineWidth = setActive ? 2.4 : 1.2;
      if (!setActive) ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(hb.setHands.x, hb.setHands.y, hb.setHands.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // diveReach circle (follows diving forearm)
      if (diveActive) {
        ctx.strokeStyle = '#00B0FF';
        ctx.fillStyle = 'rgba(0, 176, 255, 0.28)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(hb.diveReach.x, hb.diveReach.y, hb.diveReach.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // (c) Spike / Serve hand circle — RED (#FF3B30)
      const swPhase = p.spikeWindowPhase ?? 'none';
      const spikeActive = swPhase === 'contact_window' || intent === 'serve';
      ctx.strokeStyle = spikeActive ? '#FF3B30' : 'rgba(255, 59, 48, 0.62)';
      ctx.fillStyle = spikeActive ? 'rgba(255, 59, 48, 0.30)' : 'rgba(255, 59, 48, 0.08)';
      ctx.lineWidth = spikeActive ? 2.6 : 1.3;
      if (!spikeActive) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(hb.spikeHand.x, hb.spikeHand.y, hb.spikeHand.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      if (swPhase !== 'none') {
        ctx.fillStyle = spikeActive ? '#FF5252' : '#FFAB91';
        const vLabel = p.spikeVariant ? `/${p.spikeVariant}` : '';
        ctx.fillText(
          `WIN:${swPhase}${vLabel}${p.spikeContactApplied ? '✓' : ''}`,
          hb.spikeHand.x,
          hb.spikeHand.y - hb.spikeHand.radius - 6
        );
      }

      // (d) Block AABB — ORANGE (#FF9100)
      const bBox = hb.block;
      ctx.strokeStyle = bBox.active ? '#FF9100' : 'rgba(255, 145, 0, 0.42)';
      ctx.fillStyle = bBox.active ? 'rgba(255, 145, 0, 0.28)' : 'rgba(255, 145, 0, 0.05)';
      ctx.lineWidth = bBox.active ? 2.4 : 1.1;
      if (!bBox.active) ctx.setLineDash([4, 3]);
      ctx.fillRect(bBox.x, bBox.y, bBox.width, bBox.height);
      ctx.strokeRect(bBox.x, bBox.y, bBox.width, bBox.height);
      ctx.setLineDash([]);

      // Player state tag above head
      const dutyTag = duty.slice(0, 3);
      const badge = isReceiver ? ' ★RCV' : isReserved ? ' ★OWN' : '';
      const elev = Math.round(CONFIG.court.floorY - p.y);
      const stg = p.approachStage ?? 'IDLE';
      const jmpTag = p.data.isHuman || !p.grounded || stg !== 'IDLE' ? ` | ${stg}${elev > 0 ? ` H=${elev}` : ''}` : '';
      const label = p.data.isHuman
        ? `${p.data.name}[${p.data.role}/${dutyTag}] HUMAN${badge} STA:${Math.round(p.stamina)}${jmpTag}`
        : `${p.data.name}[${p.data.role}/${dutyTag}] ${p.aiState}${badge}${jmpTag}`;
      const lyTag = p.y - h - 14;
      const tw = ctx.measureText(label).width + 12;
      ctx.fillStyle = isReceiver ? 'rgba(43, 35, 36, 0.94)' : 'rgba(18, 16, 22, 0.86)';
      ctx.fillRect(p.x - tw * 0.5, lyTag - 12, tw, 17);
      ctx.strokeStyle = p.data.isHuman ? '#00E676' : isReceiver ? '#FFD447' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(p.x - tw * 0.5, lyTag - 12, tw, 17);
      ctx.fillStyle = isReceiver ? '#FFD447' : p.data.isHuman ? '#80FFC0' : '#FFFFFF';
      ctx.fillText(label, p.x, lyTag);
    }

    // 5. Ball hitbox circle — YELLOW (#FFEA00) + inner visual radius dashed ring + velocity vector arrow
    ctx.strokeStyle = '#FFEA00';
    ctx.fillStyle = 'rgba(255, 234, 0, 0.14)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, this.ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, CONFIG.physics.ballVisualRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const vxEnd = this.ball.x + this.ball.vx * 0.14;
    const vyEnd = this.ball.y + this.ball.vy * 0.14;
    ctx.strokeStyle = '#FF5252';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(this.ball.x, this.ball.y);
    ctx.lineTo(vxEnd, vyEnd);
    ctx.stroke();

    // 6. Last registered contact distance vector & label (center-to-center distance d)
    if (this.lastDebugHit) {
      const dh = this.lastDebugHit;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dh.ballX, dh.ballY);
      ctx.lineTo(dh.hitboxX, dh.hitboxY);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(dh.hitboxX, dh.hitboxY, 3.5, 0, Math.PI * 2);
      ctx.arc(dh.ballX, dh.ballY, 3.5, 0, Math.PI * 2);
      ctx.fill();

      const hitTag = `${dh.playerName} [${dh.hitboxKind}] d=${dh.centerDistPx.toFixed(1)}px (<${dh.combinedRadiusPx.toFixed(1)})`;
      const mx = (dh.ballX + dh.hitboxX) * 0.5;
      const my = Math.min(dh.ballY, dh.hitboxY) - 18;
      const htw = ctx.measureText(hitTag).width + 10;
      ctx.fillStyle = 'rgba(18, 16, 22, 0.92)';
      ctx.fillRect(mx - htw * 0.5, my - 11, htw, 15);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - htw * 0.5, my - 11, htw, 15);
      ctx.fillStyle = '#FFEA00';
      ctx.fillText(hitTag, mx, my);
    }

    // 7. 5-VARIANT WASD + J ATTACK TRAJECTORY COMPARISON OVERLAY
    const human = this.players.find((p) => p.data.isHuman);
    if (human) {
      const activePreviewVariant =
        human.spikeVariant ?? resolveHumanSpikeVariant(this.humanLastAimX, this.humanLastAimY);
      const inLiveAirAttackZone =
        !human.grounded &&
        human.x >= CONFIG.court.netX - 240 &&
        human.y <= CONFIG.court.floorY - 115;
      const refX = inLiveAirAttackZone ? human.x : 546;
      const refY = inLiveAirAttackZone ? human.y : CONFIG.court.floorY - 172;
      const previewPlayer: PlayerEntity = {
        ...human,
        x: refX,
        y: refY,
        vx: inLiveAirAttackZone ? human.vx : 140,
        vy: inLiveAirAttackZone ? human.vy : 0,
        grounded: false,
      };
      const previewBall: BallEntity = {
        ...this.ball,
        x: refX + human.facing * 24 * human.data.heightScale,
        y: refY - 112 * human.data.heightScale,
      };
      const allVariants: SpikeVariant[] = [
        'power_down',
        'cross_court',
        'straight_line',
        'tip_drop',
        'standard',
      ];
      const previews = allVariants.map((v) =>
        simulateSpikeVariantPreview(previewPlayer, previewBall, v, 'PERFECT')
      );

      for (const pv of previews) {
        const isSelected = pv.variant === activePreviewVariant;
        ctx.save();
        ctx.strokeStyle = pv.color;
        ctx.globalAlpha = isSelected ? 0.96 : 0.72;
        ctx.lineWidth = isSelected ? 3.2 : 2.1;
        ctx.setLineDash(pv.variant === 'tip_drop' ? [5, 4] : []);
        ctx.beginPath();
        pv.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = pv.color;
        ctx.beginPath();
        ctx.arc(pv.landX, CONFIG.court.floorY - 3, isSelected ? 6 : 4.5, 0, Math.PI * 2);
        ctx.fill();

        const tagY =
          pv.variant === 'power_down' || pv.variant === 'cross_court'
            ? CONFIG.court.floorY - 30
            : CONFIG.court.floorY - 14;
        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(16, 15, 22, 0.88)';
        const shortTag = `${pv.keyHint} X=${Math.round(pv.landX)}`;
        const stw = ctx.measureText(shortTag).width + 8;
        ctx.fillRect(pv.landX - stw * 0.5, tagY - 10, stw, 13);
        ctx.fillStyle = pv.color;
        ctx.fillText(shortTag, pv.landX, tagY);
        ctx.restore();
      }
    }

    // Last spike target marker on floor
    if (this.ball.lastSpikeTargetX !== undefined && this.ball.lastActionWasSpike) {
      const stx = this.ball.lastSpikeTargetX;
      ctx.strokeStyle = '#F07862';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(stx - 9, CONFIG.court.floorY - 9);
      ctx.lineTo(stx + 9, CONFIG.court.floorY + 9);
      ctx.moveTo(stx + 9, CONFIG.court.floorY - 9);
      ctx.lineTo(stx - 9, CONFIG.court.floorY + 9);
      ctx.stroke();
    }

    this.drawDebugVfxBboxWorld(ctx);

    ctx.restore();
  }

  /**
   * Computes live VFX bounding box report relative to active/human character height `H`
   * for Phase 1 Rule 7 F3 debug readout & red over-limit alerts.
   */
  private computeDebugVfxBboxReport(): VfxBboxDebugReport {
    if (this.previewSkillId) {
      const charH = resolveCharHeightH(this.previewActorData.heightScale, 'realistic');
      const charW = charH * 0.42;
      const anchored = this.effects.getLiveVfxBboxReport(
        charH,
        charW,
        this.previewActorX,
        this.previewActorY - charH * 0.5
      );
      return anchored.valid ? anchored : this.effects.getLiveVfxBboxReport(charH, charW);
    }

    const activeActor =
      this.players.find((p) => p.rig.skillAuraIntensity > 0.15) ??
      this.players.find((p) => p.data.isHuman) ??
      this.players[0];
    const charH = resolveCharHeightH(activeActor?.data.heightScale ?? 1.0, 'realistic');
    const charW = charH * 0.42;
    if (activeActor) {
      const anchored = this.effects.getLiveVfxBboxReport(
        charH,
        charW,
        activeActor.x,
        activeActor.y - charH * 0.5
      );
      if (anchored.valid) return anchored;
    }
    return this.effects.getLiveVfxBboxReport(charH, charW);
  }

  private drawDebugVfxBboxWorld(ctx: CanvasRenderingContext2D): void {
    const report = this.computeDebugVfxBboxReport();
    if (!report.valid) return;

    const { minX, minY, widthPx, heightPx } = report.bounds;
    const isOver = report.exceeded;
    ctx.save();
    ctx.fillStyle = isOver ? 'rgba(239, 68, 68, 0.14)' : 'rgba(34, 211, 238, 0.08)';
    ctx.strokeStyle = isOver ? '#EF4444' : '#22D3EE';
    ctx.lineWidth = isOver ? 2.4 : 1.6;
    ctx.setLineDash([6, 4]);
    ctx.fillRect(minX, minY, widthPx, heightPx);
    ctx.strokeRect(minX, minY, widthPx, heightPx);
    ctx.setLineDash([]);

    const compLabel =
      report.activeComponents.length > 0 ? report.activeComponents.join(',') : 'none';
    const hasOverLimit = report.exceeded || report.largeShapesExceeded;
    const tag = hasOverLimit
      ? `⚠ W:${report.vfxWidthPct}%/${report.limitPct}%H · H:${report.vfxHeightPct}%/${report.limitHeightPct}%H · LRG:${report.largeShapeCount}/${report.maxLargeShapeCount} · SHD:${report.shardCount}/${report.maxShardCount} · DC:${report.drawCalls}/${report.drawCallLimit}`
      : `VFX W:${report.vfxWidthPct}%/${report.limitPct}%H · H:${report.vfxHeightPct}%/${report.limitHeightPct}%H · LRG:${report.largeShapeCount}/${report.maxLargeShapeCount} · SHD:${report.shardCount}/${report.maxShardCount} · [${compLabel}]`;
    ctx.font = '800 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    const tw = ctx.measureText(tag).width + 10;
    const tagX = Math.max(8, Math.min(CONFIG.canvas.width - tw - 8, minX));
    const tagY = Math.max(18, minY - 6);
    ctx.fillStyle = hasOverLimit ? 'rgba(153, 27, 27, 0.94)' : 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(tagX, tagY - 11, tw, 14);
    ctx.strokeStyle = hasOverLimit ? '#F87171' : '#22D3EE';
    ctx.lineWidth = 1;
    ctx.strokeRect(tagX, tagY - 11, tw, 14);
    ctx.fillStyle = hasOverLimit ? '#FEE2E2' : '#A5F3FC';
    ctx.fillText(tag, tagX + 5, tagY - 1);
    ctx.restore();
  }

  private drawDebugHudOverlay(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    const leftDbg = this.ai.getTacticalDebugInfo('left');
    const rightDbg = this.ai.getTacticalDebugInfo('right');
    const speed = Math.hypot(this.ball.vx, this.ball.vy);
    const activeSwinger = this.players.find((p) => (p.spikeWindowPhase ?? 'none') !== 'none');
    const netClearTxt =
      this.prediction.netCrossY !== null
        ? `${Math.round(CONFIG.court.netTopY - (this.prediction.netCrossY + this.ball.radius))}px`
        : '-';
    const lastHitTxt = this.lastDebugHit
      ? `${this.lastDebugHit.playerName} [${this.lastDebugHit.hitboxKind}] d=${this.lastDebugHit.centerDistPx.toFixed(1)}px`
      : 'none';
    const vfxReport = this.computeDebugVfxBboxReport();
    const vfxOver = vfxReport.exceeded || vfxReport.largeShapesExceeded;
    const compStr =
      vfxReport.activeComponents.length > 0 ? vfxReport.activeComponents.join('+') : '-';
    const activeStyle = 'Anime Next';
    const vfxTag = vfxReport.valid
      ? `W:${vfxReport.vfxWidthPct}%/${vfxReport.limitPct}%H H:${vfxReport.vfxHeightPct}%/${vfxReport.limitHeightPct}%H | LRG:${vfxReport.largeShapeCount}/${vfxReport.maxLargeShapeCount} SHD:${vfxReport.shardCount}/${vfxReport.maxShardCount} | DC:${vfxReport.drawCalls}/${vfxReport.drawCallLimit} | ${compStr}${vfxOver ? ' ⚠ OVER' : ''}`
      : `IDLE | LRG:0/${vfxReport.maxLargeShapeCount} SHD:0/${vfxReport.maxShardCount} | DC:${vfxReport.drawCalls}/${vfxReport.drawCallLimit} | [${activeStyle.toUpperCase()}]`;

    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';

    if (this.debugCollapsed) {
      const compactLine = `F3 DEBUG | ${Math.round(this.fpsSmoothed)} FPS | MAP=${this.courtRenderer.getTheme()} | ${vfxTag} | HIT:${lastHitTxt}`;
      const barW = Math.min(CONFIG.canvas.width - 28, ctx.measureText(compactLine).width + 20);
      const barY = CONFIG.canvas.height - 28;
      ctx.fillStyle = vfxOver ? 'rgba(153, 27, 27, 0.94)' : 'rgba(26, 36, 56, 0.90)';
      ctx.fillRect(14, barY, barW, 22);
      ctx.strokeStyle = vfxOver ? '#EF4444' : 'rgba(169, 216, 240, 0.55)';
      ctx.lineWidth = vfxOver ? 1.8 : 1.2;
      ctx.strokeRect(14, barY, barW, 22);
      ctx.fillStyle = vfxOver ? '#FEE2E2' : '#A9D8F0';
      ctx.fillText(compactLine, 24, barY + 14.5, barW - 16);
    } else {
      // Compact 5-Attack + Color Key Panel (top-right edge)
      const human = this.players.find((p) => p.data.isHuman);
      if (human) {
        const activePreviewVariant =
          human.spikeVariant ?? resolveHumanSpikeVariant(this.humanLastAimX, this.humanLastAimY);
        const legW = 455;
        const legX = CONFIG.canvas.width - legW - 14;
        const legY = 58;
        const legH = 104;
        ctx.fillStyle = 'rgba(26, 36, 56, 0.88)';
        ctx.fillRect(legX, legY, legW, legH);
        ctx.strokeStyle = 'rgba(244, 201, 107, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(legX, legY, legW, legH);
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillStyle = '#F4C96B';
        ctx.fillText('HITBOX: ■Body(G) ●Spike(R) ●Rcv/Set/Dive(B) ■Block(O) ●Ball(Y)', legX + 8, legY + 14);
        const previewVariants: SpikeVariant[] = [
          'power_down',
          'cross_court',
          'straight_line',
          'tip_drop',
          'standard',
        ];
        previewVariants.forEach((v, idx) => {
          const prof = CONFIG.spikeVariants[v];
          const mark = v === activePreviewVariant ? '▶' : ' ';
          ctx.fillStyle = prof.debugColor;
          ctx.fillText(
            `${mark} ${prof.keyHint.padEnd(5)} ${prof.name} (x=${Math.round(CONFIG.court.netX + prof.targetOffsetFromNet)} spd=${prof.baseSpeed})`,
            legX + 8,
            legY + 30 + idx * 14
          );
        });
        // Phase 2C F3 Telemetry badge: W/H bbox %, LRG/4 & SHD/8 counters, Draw Calls/40 + RED warning
        const vfxBarY = legY + legH + 6;
        const vfxBarH = 24;
        ctx.fillStyle = vfxOver ? 'rgba(153, 27, 27, 0.95)' : 'rgba(26, 36, 56, 0.90)';
        ctx.fillRect(legX, vfxBarY, legW, vfxBarH);
        ctx.strokeStyle = vfxOver ? '#EF4444' : 'rgba(34, 211, 238, 0.65)';
        ctx.lineWidth = vfxOver ? 2.0 : 1.2;
        ctx.strokeRect(legX, vfxBarY, legW, vfxBarH);
        ctx.font = '800 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = vfxOver ? '#FEE2E2' : '#67E8F9';
        const vfxHudLine = `VFX[${activeStyle}]: ${vfxTag}`;
        ctx.fillText(vfxHudLine, legX + 8, vfxBarY + 15.5, legW - 16);
      }

      // Docked 2-column bottom apron telemetry strip (below floorY = 636)
      const dockY = 648;
      const dockH = 64;
      const gap = 12;
      const colW = (CONFIG.canvas.width - 28 - gap) * 0.5;

      const humanDbg = human
        ? ` | JMP:${human.approachStage ?? 'IDLE'}(${Math.round((human.approachMomentum ?? 0) * 100)}%) H=${Math.round(CONFIG.court.floorY - human.y)}px(${pxToMeters(CONFIG.court.floorY - human.y).toFixed(2)}m)`
        : '';
      const speedKmh = Math.round(pxSpeedToKmh(speed));
      const speedMps = pxSpeedToMps(speed).toFixed(1);
      const leftLines = [
        `F3 PHYSICS | ${Math.round(this.fpsSmoothed)} FPS | MAP=${this.courtRenderer.getTheme()} | SCALE=${this.hitboxScale.toFixed(2)} | |V|=${Math.round(speed)} (${speedKmh} km/h · ${speedMps} m/s)`,
        `LAND X=${Math.round(this.prediction.landX)} (${this.prediction.landingSide}) NET=${netClearTxt} | TCH ${this.rules.touchTeam ?? '-'} ${this.rules.touchCount}/3 | WIN:${activeSwinger ? `${activeSwinger.data.name}=${activeSwinger.spikeWindowPhase}` : 'idle'}`,
        `LAST HIT: ${lastHitTxt} | IMP#${this.ball.impulseSeq}${humanDbg}`,
      ];
      ctx.fillStyle = 'rgba(26, 36, 56, 0.90)';
      ctx.fillRect(14, dockY, colW, dockH);
      ctx.strokeStyle = 'rgba(169, 216, 240, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(14, dockY, colW, dockH);
      leftLines.forEach((line, i) => {
        ctx.fillStyle = i === 0 ? '#A9D8F0' : i === 2 ? '#FFEA00' : '#FFF7E9';
        ctx.fillText(line, 24, dockY + 17 + i * 18);
      });

      const rightX = 14 + colW + gap;
      const missLog = this.ai.getMissLog();
      const latestMiss = missLog.length > 0 ? missLog[missLog.length - 1] : null;
      const missTxt = latestMiss
        ? `MISS: ${latestMiss.playerName}[${latestMiss.reason}] ${latestMiss.detail}`
        : 'MISS: none';
      const rightLines = [
        `TACTICAL AI (${this.difficulty.toUpperCase()}) | L:${leftDbg.tacticalPhase} · R:${rightDbg.tacticalPhase} | ${missTxt}`,
        `LEFT  OWN:${leftDbg.reservationOwnerId ?? '-'} (${leftDbg.reservationDuty ?? '-'}) | RCV:${leftDbg.receiverId ?? '-'} | SET:${leftDbg.plannedSet} | BLK:${leftDbg.blockerId ?? '-'}`,
        `RIGHT OWN:${rightDbg.reservationOwnerId ?? '-'} (${rightDbg.reservationDuty ?? '-'}) | RCV:${rightDbg.receiverId ?? '-'} | ATK:${rightDbg.plannedAttack} | BLK:${rightDbg.blockerId ?? '-'}`,
      ];
      ctx.fillStyle = 'rgba(26, 36, 56, 0.90)';
      ctx.fillRect(rightX, dockY, colW, dockH);
      ctx.strokeStyle = 'rgba(244, 201, 107, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(rightX, dockY, colW, dockH);
      rightLines.forEach((line, i) => {
        ctx.fillStyle = i === 0 ? '#F4C96B' : i === 1 ? '#A9D8F0' : '#FFF7E9';
        ctx.fillText(line, rightX + 10, dockY + 17 + i * 18, colW - 20);
      });
    }

    ctx.restore();
  }

  // === PHASE 7 INTERACTIVE TRAINING MODE (TUTORIAL + 15 GRADUATED DRILLS) ===

  private getActiveTrainingSpec(): { engineKind: TrainingEngineKind; variant: string } | null {
    if (!this.trainingState) return null;
    const drill = getTrainingDrillById(this.trainingState.drillId);
    if (drill.engineKind === 'gauntlet') {
      const cycle = this.trainingState.repsCompleted % 4;
      if (cycle === 0) return { engineKind: 'spike_feed', variant: 'standard' };
      if (cycle === 1) return { engineKind: 'receive_feed', variant: 'heavy_dive' };
      if (cycle === 2) return { engineKind: 'block_feed', variant: 'fast' };
      return { engineKind: 'spike_feed', variant: 'timing' };
    }
    return {
      engineKind: drill.engineKind,
      variant: drill.variant ?? 'standard',
    };
  }

  private recordTrainingTelemetry(speedKmh?: number): void {
    if (!this.trainingState) return;
    if (this.trainingRepFeedAgeSec > 0.02) {
      const ms = Math.round(Math.min(3500, this.trainingRepFeedAgeSec * 1000));
      this.trainingReactionSamplesMs.push(ms);
      const sum = this.trainingReactionSamplesMs.reduce((a, b) => a + b, 0);
      this.trainingState.avgReactionMs = Math.round(sum / this.trainingReactionSamplesMs.length);
    }
    if (typeof speedKmh === 'number' && speedKmh > 0) {
      this.trainingSpeedSamplesKmh.push(speedKmh);
      this.trainingState.peakSpeedKmh = Math.max(this.trainingState.peakSpeedKmh ?? 0, speedKmh);
      const sumSpd = this.trainingSpeedSamplesKmh.reduce((a, b) => a + b, 0);
      this.trainingState.avgSpeedKmh = Math.round(sumSpd / this.trainingSpeedSamplesKmh.length);
    }
  }

  private drawTrainingTargetOverlay(ctx: CanvasRenderingContext2D): void {
    const z = this.trainingTargetZone;
    if (!z) return;
    const pulse = 0.5 + 0.5 * Math.sin(this.trainingElapsedSec * 6.5);
    ctx.save();

    if (z.kind === 'floor') {
      const floorY = CONFIG.court.floorY;
      const rx = z.radius + pulse * 5;
      ctx.fillStyle = `rgba(244, 201, 107, ${0.18 + pulse * 0.14})`;
      ctx.beginPath();
      ctx.ellipse(z.x, floorY + 1, rx, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#F4C96B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(z.x, floorY + 1, rx, 12, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Vertical beacon arrow pointing down to zone
      const arrowY = floorY - 58 - pulse * 10;
      ctx.fillStyle = '#F4C96B';
      ctx.strokeStyle = '#3A2A2A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(z.x, arrowY + 18);
      ctx.lineTo(z.x - 12, arrowY);
      ctx.lineTo(z.x + 12, arrowY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 12px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFF7E9';
      ctx.strokeStyle = '#26334B';
      ctx.lineWidth = 3.5;
      ctx.strokeText(z.label, z.x, arrowY - 8);
      ctx.fillText(z.label, z.x, arrowY - 8);
    } else if (z.kind === 'air') {
      const r = z.radius + pulse * 4;
      // Floor alignment guide directly underneath aerial target
      ctx.strokeStyle = 'rgba(169, 216, 240, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(z.x, z.y + r);
      ctx.lineTo(z.x, CONFIG.court.floorY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = `rgba(79, 169, 220, ${0.18 + pulse * 0.14})`;
      ctx.beginPath();
      ctx.arc(z.x, z.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#A9D8F0';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '800 12px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFF7E9';
      ctx.strokeStyle = '#26334B';
      ctx.lineWidth = 3.5;
      ctx.strokeText(z.label, z.x, z.y - r - 10);
      ctx.fillText(z.label, z.x, z.y - r - 10);
    } else if (z.kind === 'court_band') {
      const floorY = CONFIG.court.floorY;
      const halfW = z.width * 0.5;
      ctx.fillStyle = `rgba(244, 201, 107, ${0.22 + pulse * 0.14})`;
      ctx.fillRect(z.x - halfW, floorY - 8, z.width, 14);
      ctx.strokeStyle = '#F4C96B';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(z.x - halfW, floorY - 8, z.width, 14);

      ctx.font = '800 11px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFF7E9';
      ctx.strokeStyle = '#26334B';
      ctx.lineWidth = 3;
      ctx.strokeText(z.label, z.x, floorY - 16);
      ctx.fillText(z.label, z.x, floorY - 16);
    }

    ctx.restore();
  }

  private setupTrainingRep(): void {
    this.beginEffects();
    if (!this.trainingState) return;
    const spec = this.getActiveTrainingSpec()!;
    const repIdx = this.trainingState.repsCompleted;
    this.rules = resetRallyTouches(this.rules);
    this.trainingRepPhase =
      spec.engineKind === 'serve_target' ||
      spec.engineKind === 'movement_zone' ||
      spec.engineKind === 'jump_target'
        ? 'active'
        : 'feed_delay';
    this.trainingTimer =
      spec.engineKind === 'movement_zone' || spec.engineKind === 'jump_target' ? 6.0 : 0.68;
    this.trainingRepFeedAgeSec = 0;
    this.trainingHumanTouchedRep = false;
    this.trainingRepScored = false;
    this.trainingBlockFeederJumped = false;
    this.trainingBlockFeederSpiked = false;
    this.trainingSkillUsedInRep = false;
    this.trainingTargetZone = null;
    this.ai.reset();

    const human = this.players.find((p) => p.data.isHuman)!;
    for (const p of this.players) {
      const homeX = CONFIG.formation[p.data.team][p.data.role];
      p.x = homeX;
      p.y = CONFIG.court.floorY;
      p.prevX = homeX;
      p.prevY = CONFIG.court.floorY;
      p.vx = 0;
      p.vy = 0;
      p.grounded = true;
      p.facing = p.data.team === 'left' ? 1 : -1;
      p.actionCooldown = 0;
      p.jumpBufferTimer = 0;
      p.actionBufferTimer = 0;
      p.animLockTimer = 0;
      p.lockedPose = null;
      p.spikePhase = 'none';
      p.spikePhaseTimer = 0;
      p.spikeWindowPhase = 'none';
      p.spikeWindowTimer = 0;
      p.rig.strikeTarget = undefined;
      p.spikeContactApplied = false;
      p.spikeDesiredAttackType = null;
      p.spikeVariant = null;
      p.spikeInputLocked = false;
      p.spikeDirHoldNorm = 0;
      p.spikeForcedGrade = null;
      p.blockingActiveTimer = 0;
      p.pendingActionIntent = null;
      p.pendingActionTimer = 0;
      p.pendingServeType = null;
      p.aiState = 'Idle';
      p.aiDuty = 'SUPPORT';
      p.aiAssigned = false;
      p.aiSepBias = 0;
      p.stamina = p.maxStamina;
      p.approachStage = 'IDLE';
      p.approachStageTimer = 0;
      p.approachMomentum = 0;
      p.jumpTakeoffBoost = 0;
      p.landingRecoveryTimer = 0;
      p.jumpHeldThisJump = false;
    }
    this.lastBallSpeedKmh = null;
    this.lastBallSpeedMps = null;

    if (spec.engineKind === 'movement_zone') {
      this.rallyPhase = 'rally';
      human.x = repIdx % 2 === 0 ? 450 : 210;
      human.prevX = human.x;
      const targets = [210, 505, 190, 485];
      const tx = targets[repIdx % targets.length];
      this.trainingTargetZone = {
        kind: 'floor',
        x: tx,
        y: CONFIG.court.floorY,
        width: 72,
        radius: 34,
        label: 'RUN HERE',
      };
      this.trainingState.objectiveHint = 'Move into the golden target ring on court!';
      this.ball = createBallEntity(360, CONFIG.court.floorY - 60);
      this.ball.active = false;
      this.ball.inPlay = false;
    } else if (spec.engineKind === 'jump_target') {
      this.rallyPhase = 'rally';
      human.x = 340;
      human.prevX = 340;
      const airTargets = [
        { x: 420, y: CONFIG.court.floorY - 210 },
        { x: 265, y: CONFIG.court.floorY - 225 },
        { x: 485, y: CONFIG.court.floorY - 235 },
        { x: 320, y: CONFIG.court.floorY - 245 },
      ];
      const t = airTargets[repIdx % airTargets.length];
      this.trainingTargetZone = {
        kind: 'air',
        x: t.x,
        y: t.y,
        width: 64,
        radius: 30,
        label: 'JUMP APEX',
      };
      this.trainingState.objectiveHint = 'Move under the glowing ring and jump to touch the aerial target!';
      this.ball = createBallEntity(360, CONFIG.court.floorY - 60);
      this.ball.active = false;
      this.ball.inPlay = false;
    } else if (spec.engineKind === 'serve_target') {
      const bounds = getServeZoneBounds('left');
      this.rallyPhase = 'serve_ready';
      this.serveState = 'SERVE_POSITIONING';
      this.phaseTimer = CONFIG.serveZone.positioningDurationSec;
      this.serveRecoveryTimer = 0;
      this.serveRecoveryPlayerId = null;
      this.serveSkillEnhanced = false;
      this.rules.servingTeam = 'left';
      const idx = this.leftTeamRoster.findIndex((c) => c.id === human.data.id);
      this.rules.leftServerIndex = Math.max(0, idx);
      human.x = bounds.entryX;
      human.prevX = bounds.entryX;
      this.ball = createBallEntity(human.x + 24, human.y - 58);
      this.attachBallToServer(human);

      const spkLbl = this.mobileAssistActive ? 'SPIKE/FLOAT' : getPcActionLabel(this.pcControlPreset, 'spike');
      const rcvLbl = this.mobileAssistActive ? 'RCV' : getPcActionLabel(this.pcControlPreset, 'rcv');
      const sklLbl = this.mobileAssistActive ? 'SKILL' : getPcActionLabel(this.pcControlPreset, 'skill');
      const mvLeftLbl = this.mobileAssistActive
        ? this.touchControlMode === 'auto'
          ? 'FAR'
          : '◀'
        : getPcActionLabel(this.pcControlPreset, 'moveLeft', true);
      const mvRightLbl = this.mobileAssistActive
        ? this.touchControlMode === 'auto'
          ? 'NEAR'
          : '▶'
        : getPcActionLabel(this.pcControlPreset, 'moveRight', true);

      if (spec.variant === 'float') {
        const tx = repIdx % 2 === 0 ? 840 : 940;
        this.trainingTargetZone = {
          kind: 'court_band',
          x: tx,
          y: CONFIG.court.floorY,
          width: 175,
          radius: 88,
          label: 'FLOAT SERVE ZONE',
        };
        this.trainingState.objectiveHint = `Press ${this.mobileAssistActive ? 'FLOAT' : spkLbl} to land a Float Serve inside the target zone!`;
      } else if (spec.variant === 'power') {
        const tx = repIdx % 2 === 0 ? 1040 : 960;
        this.trainingTargetZone = {
          kind: 'court_band',
          x: tx,
          y: CONFIG.court.floorY,
          width: 195,
          radius: 98,
          label: 'POWER SERVE ZONE',
        };
        this.trainingState.objectiveHint = `Hold ${rcvLbl} to charge, then strike a Jump/Power Serve deep into the zone!`;
      } else {
        this.trainingState.objectiveHint = `Tap/Hold ${rcvLbl} to toss and strike at the apex over the net!`;
      }
    } else if (spec.engineKind === 'spike_feed') {
      this.rallyPhase = 'rally';
      human.x = spec.variant === 'power_down' ? 355 : 390;
      const setter = this.players.find((p) => p.data.team === 'left' && !p.data.isHuman);
      if (setter) setter.x = 525;
      this.ball = createBallEntity(525, CONFIG.court.floorY - 72);
      this.ball.active = false;
      this.ball.inPlay = false;

      const spkLbl = this.mobileAssistActive
        ? this.touchControlMode === 'auto'
          ? 'FAR/NEAR'
          : 'SPIKE'
        : getPcActionLabel(this.pcControlPreset, 'spike');
      const rcvLbl = this.mobileAssistActive ? 'RCV' : getPcActionLabel(this.pcControlPreset, 'rcv');
      const sklLbl = this.mobileAssistActive ? 'SKILL' : getPcActionLabel(this.pcControlPreset, 'skill');
      const mvLeftLbl = this.mobileAssistActive
        ? this.touchControlMode === 'auto'
          ? 'FAR'
          : '◀'
        : getPcActionLabel(this.pcControlPreset, 'moveLeft', true);
      const mvRightLbl = this.mobileAssistActive
        ? this.touchControlMode === 'auto'
          ? 'NEAR'
          : '▶'
        : getPcActionLabel(this.pcControlPreset, 'moveRight', true);

      if (spec.variant === 'skill_tutorial') {
        // Ensure signature skill is ready immediately on every rep of Skill Tutorial!
        human.skillCooldown = 0;
        human.stamina = human.maxStamina;
        this.trainingState.objectiveHint = `Press ${sklLbl} (if available) to activate Skill, then jump & ${spkLbl}!`;
      } else if (spec.variant === 'cross_line') {
        const isLine = repIdx % 2 === 1;
        this.trainingTargetZone = {
          kind: 'court_band',
          x: isLine ? 1045 : 855,
          y: CONFIG.court.floorY,
          width: 175,
          radius: 88,
          label: isLine
            ? `DEEP (${this.mobileAssistActive && this.touchControlMode === 'auto' ? 'FAR' : `${mvLeftLbl}+${spkLbl}`})`
            : `SHORT (${this.mobileAssistActive && this.touchControlMode === 'auto' ? 'NEAR' : `${mvRightLbl}+${spkLbl}`})`,
        };
        this.trainingState.objectiveHint =
          this.mobileAssistActive && this.touchControlMode === 'auto'
            ? isLine
              ? 'Tap FAR (Long) to hit deep into the backcourt zone!'
              : 'Tap NEAR (Short) to slam sharp into the target zone!'
            : isLine
              ? `Hold ${mvLeftLbl} + ${spkLbl} to hit deep into the target zone!`
              : `Hold ${mvRightLbl} + ${spkLbl} to hit short into the target zone!`;
      } else if (spec.variant === 'finesse') {
        this.trainingTargetZone = {
          kind: 'court_band',
          x: 760,
          y: CONFIG.court.floorY,
          width: 175,
          radius: 88,
          label: `FEINT (${rcvLbl})`,
        };
        this.trainingState.objectiveHint = `Jump with ${spkLbl}, then tap ${rcvLbl} mid-air to drop a Feint behind the net!`;
      } else if (spec.variant === 'power_down') {
        this.trainingTargetZone = {
          kind: 'court_band',
          x: 845,
          y: CONFIG.court.floorY,
          width: 210,
          radius: 105,
          label: `POWER DOWN (>=160 km/h)`,
        };
        this.trainingState.objectiveHint =
          this.mobileAssistActive && this.touchControlMode === 'auto'
            ? 'Tap NEAR or FAR at jump apex to spike >= 160 km/h!'
            : `Approach + apex jump + hold ${mvRightLbl} + ${spkLbl} to spike >= 160 km/h!`;
      } else if (spec.variant === 'timing') {
        this.trainingState.objectiveHint = `Time the jump APEX and tap ${spkLbl} for PERFECT!`;
      } else {
        this.trainingState.objectiveHint = 'Read the set, jump, and spike the ball over the net!';
      }
    } else if (spec.engineKind === 'set_feed') {
      const rcvLbl = this.mobileAssistActive ? 'RCV' : getPcActionLabel(this.pcControlPreset, 'rcv');
      const mvLbl = this.mobileAssistActive ? '◀/▶' : getPcMoveLabel(this.pcControlPreset);
      this.rallyPhase = 'rally';
      human.x = 465;
      const passer = this.players.find((p) => p.data.team === 'left' && !p.data.isHuman);
      if (passer) passer.x = 220;
      this.ball = createBallEntity(220, CONFIG.court.floorY - 72);
      this.ball.active = false;
      this.ball.inPlay = false;
      this.trainingState.objectiveHint =
        spec.variant === 'quick'
          ? this.mobileAssistActive && this.touchControlMode === 'auto'
            ? 'Move under the ball · Tap RCV for a quick 2nd-touch set!'
            : `Move under the fast low pass · Hold ${mvLbl} + ${rcvLbl} for a Quick Set!`
          : `Stand under the ball · Tap ${rcvLbl} as it enters overhead reach!`;
    } else if (spec.engineKind === 'receive_feed') {
      const rcvLbl = this.mobileAssistActive ? 'RCV' : getPcActionLabel(this.pcControlPreset, 'rcv');
      const sldLbl = this.mobileAssistActive ? 'SLIDE' : getPcActionLabel(this.pcControlPreset, 'slide');
      this.rallyPhase = 'rally';
      human.x = 315;
      this.ball = createBallEntity(940, CONFIG.court.floorY - 120);
      this.ball.active = false;
      this.ball.inPlay = false;
      this.trainingState.objectiveHint =
        spec.variant === 'heavy_dive'
          ? `Read the heavy spike · Tap ${rcvLbl} to dig or ${sldLbl} to dive save!`
          : `Move into the landing ring and tap ${rcvLbl} to receive!`;
    } else if (spec.engineKind === 'block_feed') {
      const blkLbl =
        this.mobileAssistActive && this.touchControlMode !== 'detailed'
          ? 'RCV (BLOCK)'
          : this.mobileAssistActive
            ? 'BLOCK'
            : getPcActionLabel(this.pcControlPreset, 'block');
      this.rallyPhase = 'rally';
      human.x = CONFIG.court.netX - 58;
      const rightSpiker = this.players.find((p) => p.data.team === 'right' && p.data.role === 'WS');
      if (rightSpiker) rightSpiker.x = CONFIG.court.netX + 74;
      this.ball = createBallEntity(CONFIG.court.netX + 165, CONFIG.court.floorY - 82);
      this.ball.active = false;
      this.ball.inPlay = false;
      this.trainingState.objectiveHint =
        spec.variant === 'fast'
          ? `Read the fast attack · Tap/hold ${blkLbl} at the net to shut it down!`
          : `Close to the net · Jump with the hitter and tap ${blkLbl} to block!`;
    }

    const activeDrillDef = getTrainingDrillById(this.trainingState.drillId);
    if (repIdx === 0) {
      this.trainingState.feedbackText = getDrillControlHint(
        activeDrillDef,
        this.pcControlPreset,
        this.touchControlMode,
        this.mobileAssistActive
      );
    }

    this.prediction = predictBallTrajectory(this.ball);
    this.emitHud(true);
  }

  private launchTrainingFeed(): void {
    const spec = this.getActiveTrainingSpec();
    if (!spec) return;
    const human = this.players.find((p) => p.data.isHuman)!;
    this.trainingRepPhase = 'active';
    this.trainingRepFeedAgeSec = 0;
    this.trainingTimer = 4.2; // Safety timeout per rep

    if (spec.engineKind === 'spike_feed') {
      const setter = this.players.find((p) => p.data.team === 'left' && !p.data.isHuman);
      const startX = setter ? setter.x : 530;
      const targetX =
        spec.variant === 'timing' || spec.variant === 'tutorial' || spec.variant === 'skill_tutorial'
          ? human.x + 16
          : 430 + (Math.random() - 0.5) * 90;
      this.ball = createBallEntity(startX, CONFIG.court.floorY - 105);
      this.ball.active = true;
      this.ball.inPlay = true;
      const flightT = spec.variant === 'timing' ? 1.08 : 1.24;
      this.ball.vx = (targetX - startX) / flightT;
      this.ball.vy = spec.variant === 'timing' ? -670 : -825;
      this.ball.spin = -0.35;
      this.ball.lastTouchTeam = 'left';
      this.ball.lastSetStyle = 'open';
      this.rules.touchTeam = 'left';
      this.rules.touchCount = 2;
      if (setter) {
        setter.lockedPose = 'set';
        setter.animLockTimer = 0.35;
      }
      this.sound.playContact('set', 0.55);
      this.effects.spawnCallout('SET UP!', startX, CONFIG.court.floorY - 145, '#A8E0FF', 0.85);
    } else if (spec.engineKind === 'set_feed') {
      const passer = this.players.find((p) => p.data.team === 'left' && !p.data.isHuman);
      const startX = passer ? passer.x : 220;
      const spread = spec.variant === 'tutorial' ? 25 : spec.variant === 'quick' ? 110 : 80;
      const targetX = Math.max(365, Math.min(545, 465 + (Math.random() - 0.5) * spread));
      const flightT = spec.variant === 'quick' ? 0.92 : 1.2;
      this.ball = createBallEntity(startX, CONFIG.court.floorY - 82);
      this.ball.active = true;
      this.ball.inPlay = true;
      this.ball.vx = (targetX - startX) / flightT;
      this.ball.vy =
        (CONFIG.court.floorY - 105 - (CONFIG.court.floorY - 82) - 0.5 * CONFIG.physics.ballGravity * flightT * flightT) /
        flightT;
      this.ball.spin = -0.2;
      this.ball.lastTouchTeam = 'left';
      this.rules.touchTeam = 'left';
      this.rules.touchCount = 1; // Touch 1 completed -> human grounded J automatically triggers SET!
      if (passer) {
        passer.lockedPose = 'receive';
        passer.animLockTimer = 0.32;
      }
      this.sound.playContact('receive', 0.52);
      this.effects.spawnCallout('SET IT!', targetX, CONFIG.court.floorY - 150, '#A9D8F0', 0.85);
    } else if (spec.engineKind === 'receive_feed') {
      const isHeavy = spec.variant === 'heavy_dive';
      const isTutorial = spec.variant === 'tutorial';
      const targetX = isTutorial
        ? human.x + (Math.random() - 0.5) * 90
        : isHeavy
          ? 165 + Math.random() * 345
          : 185 + Math.random() * 290;
      const startX = 960;
      const startY = isHeavy ? 230 : 260;
      const flightT = isTutorial ? 1.32 : isHeavy ? 0.86 + Math.random() * 0.14 : 1.05 + Math.random() * 0.22;
      this.ball = createBallEntity(startX, startY);
      this.ball.active = true;
      this.ball.inPlay = true;
      this.ball.vx = (targetX - startX) / flightT;
      this.ball.vy =
        (CONFIG.court.floorY - startY - 0.5 * CONFIG.physics.ballGravity * flightT * flightT) / flightT;
      this.ball.spin = isHeavy ? 2.4 : 1.0;
      this.ball.lastTouchTeam = 'right';
      this.ball.lastActionWasSpike = true;
      this.rules.touchTeam = null;
      this.rules.touchCount = 0;
      this.sound.playContact('spike', isHeavy ? 0.85 : 0.65);
      this.effects.spawnCallout(
        isHeavy ? 'HEAVY DIG!' : 'RECEIVE!',
        targetX,
        CONFIG.court.floorY - 90,
        '#FFD447',
        0.88
      );
    } else if (spec.engineKind === 'block_feed') {
      const rightSpiker = this.players.find((p) => p.data.team === 'right' && p.data.role === 'WS');
      const spikerX = rightSpiker ? rightSpiker.x : CONFIG.court.netX + 74;
      const isFast = spec.variant === 'fast';
      this.ball = createBallEntity(CONFIG.court.netX + 185, CONFIG.court.floorY - 105);
      this.ball.active = true;
      this.ball.inPlay = true;
      this.ball.vx = (spikerX - this.ball.x) / (isFast ? 0.86 : 1.05);
      this.ball.vy = isFast ? -705 : -795;
      this.ball.lastTouchTeam = 'right';
      this.rules.touchTeam = 'right';
      this.rules.touchCount = 2;
      this.sound.playContact('set', 0.5);
    }
  }

  private completeTrainingRep(
    success: boolean,
    perfect: boolean,
    points: number,
    feedback: string,
    isGood: boolean = false
  ): void {
    if (!this.trainingState || this.trainingRepScored) return;
    this.trainingRepScored = true;
    this.trainingRepPhase = 'rep_done';
    this.trainingTimer = 0.88;

    this.trainingState.repsCompleted += 1;
    if (success) {
      this.trainingState.successCount += 1;
      const nextStreak = (this.trainingState.currentStreak ?? 0) + 1;
      this.trainingState.currentStreak = nextStreak;
      this.trainingState.maxStreak = Math.max(this.trainingState.maxStreak ?? 0, nextStreak);
    } else {
      this.trainingState.currentStreak = 0;
    }
    if (perfect) this.trainingState.perfectCount += 1;
    else if (isGood) this.trainingState.goodCount = (this.trainingState.goodCount ?? 0) + 1;

    this.trainingState.score += points;
    this.trainingState.accuracyPct = Math.round(
      (this.trainingState.successCount / Math.max(1, this.trainingState.repsCompleted)) * 100
    );
    this.trainingState.elapsedSec = Math.round(this.trainingElapsedSec * 10) / 10;
    this.trainingState.feedbackText = feedback;
    this.sound.playPointChime(success);
    this.emitHud(true);
  }

  private finalizeTrainingEvaluation(): void {
    const ts = this.trainingState;
    if (!ts) return;
    const evalRes = evaluateTrainingSession({
      drillId: ts.drillId,
      repsTotal: ts.repsTotal,
      repsCompleted: ts.repsCompleted,
      successCount: ts.successCount,
      perfectCount: ts.perfectCount,
      goodCount: ts.goodCount ?? 0,
      score: ts.score,
      maxStreak: ts.maxStreak ?? 0,
      peakSpeedKmh: ts.peakSpeedKmh ?? 0,
      avgSpeedKmh: ts.avgSpeedKmh ?? 0,
      avgReactionMs: ts.avgReactionMs ?? 0,
      elapsedSec: Math.max(1, this.trainingElapsedSec),
    });
    ts.grade = evalRes.grade;
    ts.accuracyPct = evalRes.accuracyPct;
    ts.timingPct = evalRes.timingPct;
    ts.powerScore = evalRes.powerScore;
    ts.consistencyPct = evalRes.consistencyPct;
    ts.avgReactionMs = evalRes.reactionMs;
    ts.elapsedSec = evalRes.completionTimeSec;
    ts.peakSpeedKmh = evalRes.peakSpeedKmh;
    ts.maxStreak = evalRes.maxStreak;
    ts.improvementTips = evalRes.improvementTips;
  }

  private updateTrainingMode(
    simDt: number,
    realDt: number,
    input: InputSnapshot,
    human: PlayerEntity
  ): void {
    const ts = this.trainingState!;
    const spec = this.getActiveTrainingSpec()!;

    this.trainingElapsedSec += realDt;
    ts.elapsedSec = Math.round(this.trainingElapsedSec * 10) / 10;

    for (const p of this.players) {
      tickCharacterTimersAndStamina(p, simDt, true);
    }

    if (this.trainingRepPhase === 'rep_done') {
      this.trainingTimer -= realDt;
      if (this.ball.active) {
        const res = stepBallPhysics(this.ball, simDt);
        if (res.hitFloor) {
          this.ball.vy = -Math.abs(this.ball.vy) * 0.4;
          this.ball.vx *= 0.8;
        }
      }
      for (const p of this.players) {
        p.vx *= 0.86;
        this.tickPlayerTimers(p, simDt);
        if (!p.grounded || p.approachStage === 'LANDING_RECOVERY' || p.approachStage === 'PLANT_STEP') {
          stepApproachAndJumpState(p, {
            moveDir: 0,
            jumpJustPressed: false,
            jumpHeld: false,
            dt: simDt,
          });
        }
        this.integratePlayerVertical(p, simDt);
        updatePlayerRig(p, simDt);
      }
      if (this.trainingTimer <= 0) {
        if (ts.repsCompleted >= ts.repsTotal) {
          ts.completed = true;
          this.trainingTargetZone = null;
          this.finalizeTrainingEvaluation();
          this.rules.winner = 'left';
          this.finalizeMvp();
          this.screen = 'gameover';
          this.rallyPhase = 'match_over';
          this.sound.playMatchEnd(true);
          this.emitHud(true);
        } else {
          this.setupTrainingRep();
        }
      }
      return;
    }

    // Track if human activated skill during skill tutorial rep
    if (spec.variant === 'skill_tutorial' && (human.skillArmed || human.skillActiveTimer > 0)) {
      this.trainingSkillUsedInRep = true;
    }

    if (spec.engineKind === 'movement_zone' || spec.engineKind === 'jump_target') {
      this.trainingRepFeedAgeSec += realDt;
      this.trainingTimer -= realDt;
      let zoneInput = input;
      if (
        this.touchControlMode === 'auto' &&
        this.mobileAssistActive &&
        this.trainingTargetZone &&
        !input.left &&
        !input.right &&
        human.grounded
      ) {
        const dx = this.trainingTargetZone.x - human.x;
        if (Math.abs(dx) > 8) {
          zoneInput = {
            ...input,
            left: dx < -8,
            right: dx > 8,
          };
        }
      }
      this.updateHumanPlayer(human, zoneInput, simDt);
      for (const p of this.players) {
        if (!p.data.isHuman) this.integratePlayerVertical(p, simDt);
        updatePlayerRig(p, simDt);
      }

      const z = this.trainingTargetZone;
      if (z && !this.trainingRepScored) {
        if (spec.engineKind === 'movement_zone' && Math.abs(human.x - z.x) <= z.radius + 10) {
          const ms = Math.round(this.trainingRepFeedAgeSec * 1000);
          this.recordTrainingTelemetry();
          const isPerfect = ms <= 980;
          const pts = isPerfect ? 100 : 85;
          this.effects.spawnCallout('ON POSITION!', z.x, CONFIG.court.floorY - 78, '#F4C96B', 0.95);
          this.completeTrainingRep(
            true,
            isPerfect,
            pts,
            `Great positioning (${ms}ms)! (+${pts})`,
            !isPerfect
          );
        } else if (
          spec.engineKind === 'jump_target' &&
          !human.grounded &&
          Math.hypot(human.x - z.x, human.y - 95 - z.y) <= z.radius + 36
        ) {
          this.recordTrainingTelemetry();
          const nearApex = Math.abs(human.vy) <= 210;
          const pts = nearApex ? 100 : 85;
          this.effects.spawnCallout(nearApex ? 'APEX PERFECT!' : 'TARGET HIT!', z.x, z.y - 26, '#A9D8F0', 0.95);
          this.completeTrainingRep(
            true,
            nearApex,
            pts,
            nearApex ? 'Reached target right at APEX! (+100)' : 'Touched aerial target! (+85)',
            !nearApex
          );
        } else if (this.trainingTimer <= 0) {
          this.completeTrainingRep(
            false,
            false,
            0,
            spec.engineKind === 'movement_zone'
              ? 'Time up — move faster into the glowing ring!'
              : 'Time up — position under the ring and jump!'
          );
        }
      }
      this.emitHud(false);
      return;
    }

    if (spec.engineKind === 'serve_target') {
      this.trainingRepFeedAgeSec += realDt;
      if (this.rallyPhase === 'serve_ready' || this.rallyPhase === 'serve_tossed') {
        this.updateServePhase(simDt, input, human, human);
        for (const p of this.players) {
          if (p !== human) updatePlayerRig(p, simDt);
        }
        this.emitHud(false);
        return;
      }
    } else if (this.trainingRepPhase === 'feed_delay') {
      this.updateHumanPlayer(human, input, simDt);
      for (const p of this.players) {
        if (!p.data.isHuman) this.integratePlayerVertical(p, simDt);
        updatePlayerRig(p, simDt);
      }
      this.trainingTimer -= realDt;
      if (this.trainingTimer <= 0) {
        this.launchTrainingFeed();
      }
      this.emitHud(false);
      return;
    }

    // Active training rep physics
    this.trainingRepFeedAgeSec += realDt;
    if (this.serveState === 'SERVE_RECOVERY') {
      this.serveRecoveryTimer = Math.max(0, this.serveRecoveryTimer - simDt);
      if (this.serveRecoveryTimer <= 0 && human.grounded) {
        this.serveState = 'NORMAL_GAMEPLAY';
        this.serveRecoveryPlayerId = null;
      }
    }
    this.trainingTimer -= realDt;
    this.prediction = predictBallTrajectory(this.ball);
    this.updateHumanPlayer(human, input, simDt);

    // Block drill: scripted right-side attacker jumps and spikes at the net!
    if (spec.engineKind === 'block_feed') {
      const rightSpiker = this.players.find((p) => p.data.team === 'right' && p.data.role === 'WS');
      if (rightSpiker) {
        this.tickPlayerTimers(rightSpiker, simDt);
        const jumpTrig = spec.variant === 'fast' ? 68 : 55;
        if (!this.trainingBlockFeederJumped && this.ball.x <= rightSpiker.x + jumpTrig && this.ball.vy > -180) {
          this.performJump(rightSpiker);
          this.trainingBlockFeederJumped = true;
        }
        this.integratePlayerVertical(rightSpiker, simDt);
        if (
          this.trainingBlockFeederJumped &&
          !this.trainingBlockFeederSpiked &&
          !rightSpiker.grounded &&
          Math.abs(this.ball.x - rightSpiker.x) < 75 &&
          Math.abs(this.ball.y - (rightSpiker.y - 96)) < 88
        ) {
          this.trainingBlockFeederSpiked = true;
          this.performSpike(
            rightSpiker,
            spec.variant === 'fast' ? 'fast' : 'open',
            spec.variant === 'fast' ? 'PERFECT' : 'GOOD',
            0,
            0.55,
            spec.variant === 'fast' ? 0.96 : 0.86
          );
        }
      }
    }

    for (const p of this.players) {
      if (!p.data.isHuman && !(spec.engineKind === 'block_feed' && p.data.team === 'right' && p.data.role === 'WS')) {
        this.integratePlayerVertical(p, simDt);
      }
      updatePlayerRig(p, simDt);
    }

    const ballStep = stepBallPhysics(this.ball, simDt, this.players, {
      hitboxScale: this.hitboxScale,
      humanLeniency: this.getEffectiveHumanLeniency(),
      enableHitContacts: true,
    });
    this.updateBallTrail();

    if (ballStep.contactHit) {
      this.handleSweptContactHit(ballStep.contactHit);
    } else if (ballStep.blockedByPlayer && ballStep.blockedByPlayer.data.isHuman) {
      this.applyBlockImpact(ballStep.blockedByPlayer);
    }

    if (ballStep.hitNet) {
      this.sound.playNetHit();
      this.netFlexVel += (this.ball.vx >= 0 ? 1 : -1) * 160;
    }

    if (ballStep.hitFloor || this.trainingTimer <= 0) {
      const trainSpeed = Math.hypot(this.ball.vx, this.ball.vy);
      this.sound.playFloorBounce(Math.min(1, trainSpeed / 1350));
      this.effects.spawnFloorInteraction(
        this.ball.x,
        CONFIG.court.floorY,
        'spike_slam',
        this.ball.vx,
        Math.max(0.75, Math.min(1.35, trainSpeed / 720)),
        this.ball.lastSkillColor ?? undefined
      );
      const landedInRight =
        this.ball.x >= CONFIG.court.netX && this.ball.x <= CONFIG.court.rightBoundX;
      const inTargetBand =
        this.trainingTargetZone?.kind === 'court_band' &&
        Math.abs(this.ball.x - this.trainingTargetZone.x) <= this.trainingTargetZone.width * 0.5 + 16;

      if (!this.trainingRepScored) {
        const sklLbl = this.mobileAssistActive ? 'SKILL' : getPcActionLabel(this.pcControlPreset, 'skill');
        const rcvLbl = this.mobileAssistActive ? 'RCV' : getPcActionLabel(this.pcControlPreset, 'rcv');
        if (spec.engineKind === 'spike_feed') {
          if (this.trainingHumanTouchedRep && landedInRight) {
            const g = this.ball.lastActionGrade ?? 'NORMAL';
            const speedKmh = this.lastBallSpeedKmh ?? 0;
            if (spec.variant === 'skill_tutorial') {
              if (this.trainingSkillUsedInRep) {
                this.completeTrainingRep(true, true, 100, `SKILL SPIKE ${speedKmh} km/h! (+100)`);
              } else {
                this.completeTrainingRep(
                  true,
                  false,
                  65,
                  `Nice spike! Remember to press ${sklLbl} first for Perfect (+65)`,
                  true
                );
              }
            } else if (spec.variant === 'cross_line' || spec.variant === 'finesse') {
              const pts = inTargetBand ? (g === 'PERFECT' ? 100 : 92) : g === 'PERFECT' ? 80 : 68;
              this.completeTrainingRep(
                true,
                inTargetBand && (g === 'PERFECT' || g === 'GOOD'),
                pts,
                inTargetBand ? `TARGET ZONE HIT (${g})! (+${pts})` : `Over the net (${g}) — aim closer to the target band! (+${pts})`,
                !inTargetBand && g === 'GOOD'
              );
            } else if (spec.variant === 'power_down') {
              const fastEnough = speedKmh >= 160;
              const pts = fastEnough ? 100 : g === 'PERFECT' ? 88 : 72;
              this.completeTrainingRep(
                true,
                fastEnough || g === 'PERFECT',
                pts,
                `Power Spike ${speedKmh} km/h (${g})! (+${pts})`,
                !fastEnough && g === 'GOOD'
              );
            } else {
              const pts = g === 'PERFECT' ? 100 : g === 'GOOD' ? 85 : g === 'NORMAL' ? 65 : 40;
              this.completeTrainingRep(
                true,
                g === 'PERFECT',
                pts,
                `Spike ${g} · ${speedKmh} km/h! (+${pts})`,
                g === 'GOOD'
              );
            }
          } else {
            this.completeTrainingRep(false, false, 0, 'Ball did not clear the net — try again!');
          }
        } else if (spec.engineKind === 'serve_target') {
          if (this.trainingHumanTouchedRep && landedInRight) {
            const g = this.ball.lastActionGrade ?? 'NORMAL';
            const isTargetMatch =
              (spec.variant === 'float' && this.ball.lastServeType === 'float') ||
              (spec.variant === 'power' &&
                (this.ball.lastServeType === 'power' || this.ball.lastServeType === 'jump'));
            const bonus = (inTargetBand ? 12 : 0) + (isTargetMatch ? 10 : 0);
            const basePts = g === 'PERFECT' ? 92 : g === 'GOOD' ? 78 : 65;
            const pts = Math.min(100, basePts + bonus);
            this.completeTrainingRep(
              true,
              g === 'PERFECT' || (inTargetBand && isTargetMatch),
              pts,
              inTargetBand
                ? `ACE TARGET (${g})! (+${pts})`
                : `Serve ${g}! (+${pts})`,
              g === 'GOOD'
            );
          } else {
            this.completeTrainingRep(false, false, 0, 'Serve out of bounds or hit the net!');
          }
        } else if (spec.engineKind === 'receive_feed') {
          this.completeTrainingRep(false, false, 0, 'Ball hit the floor — move earlier!');
        } else if (spec.engineKind === 'set_feed') {
          this.completeTrainingRep(false, false, 0, `Missed the set — stand under the ball and tap ${rcvLbl}!`);
        } else if (spec.engineKind === 'block_feed') {
          this.completeTrainingRep(false, false, 0, 'Missed the block — jump as the hitter swings!');
        } else {
          this.completeTrainingRep(false, false, 0, 'Off timing — hit right at jump apex!');
        }
      }
    }

    this.emitHud(false);
  }

  // === 6-STEP INTERACTIVE TUTORIAL SIMULATION ===

  private finishTutorialRep(success: boolean, feedback: string): void {
    const sess = this.tutorialSession;
    if (!sess || !sess.active || sess.repScored) return;
    const res = advanceTutorialRep(sess, success, feedback);
    this.tutorialSession = res.next;
    this.sound.playPointChime(success);
    if (res.allCompleted) {
      this.tutorialSession.active = false;
      this.trainingTargetZone = null;
      this.sound.playMatchEnd(true);
    }
    this.emitHud(true);
  }

  private setupTutorialRep(): void {
    const sess = this.tutorialSession;
    if (!sess || !sess.active) return;

    this.rules = resetRallyTouches(this.rules);
    sess.repScored = false;
    sess.humanTouchedRep = false;
    sess.blockFeederJumped = false;
    sess.blockFeederSpiked = false;
    sess.slowMoCueActive = false;
    this.trainingTargetZone = null;
    this.ai.reset();

    const human = this.players.find((p) => p.data.isHuman)!;
    for (const p of this.players) {
      const homeX = CONFIG.formation[p.data.team][p.data.role];
      p.x = homeX;
      p.y = CONFIG.court.floorY;
      p.prevX = homeX;
      p.prevY = CONFIG.court.floorY;
      p.vx = 0;
      p.vy = 0;
      p.grounded = true;
      p.facing = p.data.team === 'left' ? 1 : -1;
      p.actionCooldown = 0;
      p.jumpBufferTimer = 0;
      p.actionBufferTimer = 0;
      p.spikeBufferTimer = 0;
      p.animLockTimer = 0;
      p.lockedPose = null;
      p.spikePhase = 'none';
      p.spikePhaseTimer = 0;
      p.spikeWindowPhase = 'none';
      p.spikeWindowTimer = 0;
      p.rig.strikeTarget = undefined;
      p.spikeContactApplied = false;
      p.spikeDesiredAttackType = null;
      p.spikeVariant = null;
      p.spikeInputLocked = false;
      p.spikeDirHoldNorm = 0;
      p.spikeForcedGrade = null;
      p.blockingActiveTimer = 0;
      p.pendingActionIntent = null;
      p.pendingActionTimer = 0;
      p.pendingServeType = null;
      p.staggerTimer = 0;
      p.stamina = p.maxStamina;
      p.approachStage = 'IDLE';
      p.approachStageTimer = 0;
      p.approachMomentum = 0;
      p.jumpTakeoffBoost = 0;
      p.landingRecoveryTimer = 0;
      p.jumpHeldThisJump = false;
    }

    const stepId = getTutorialStepDef(sess.stepIndex).id;
    const setter = this.players.find((p) => p.data.team === 'left' && !p.data.isHuman);

    if (stepId === 'move_rcv_slide') {
      this.rallyPhase = 'rally';
      human.x = 320;
      human.prevX = 320;
      sess.repPhase = 'feed_delay';
      sess.repTimer = 0.5;
      this.ball = createBallEntity(940, CONFIG.court.floorY - 120);
      this.ball.active = false;
      this.ball.inPlay = false;
    } else if (stepId === 'three_serves') {
      const bounds = getServeZoneBounds('left');
      this.rallyPhase = 'serve_ready';
      this.serveState = 'SERVE_READY';
      this.phaseTimer = 0.05;
      this.serveRecoveryTimer = 0;
      this.serveRecoveryPlayerId = null;
      this.serveSkillEnhanced = false;
      this.rules.servingTeam = 'left';
      const idx = this.leftTeamRoster.findIndex((c) => c.id === human.data.id);
      this.rules.leftServerIndex = Math.max(0, idx);
      human.x = bounds.readyX;
      human.prevX = bounds.readyX;
      this.ball = createBallEntity(human.x + 24, human.y - 58);
      this.attachBallToServer(human);
      sess.repPhase = 'active';
      sess.repTimer = 10.0;
      this.trainingTargetZone = {
        kind: 'court_band',
        x: 920,
        y: CONFIG.court.floorY,
        width: 340,
        radius: 140,
        label: 'SERVE OVER NET',
      };
    } else if (stepId === 'spike_bands_feint') {
      this.rallyPhase = 'rally';
      human.x = 395;
      human.prevX = 395;
      if (setter) setter.x = 525;
      sess.repPhase = 'feed_delay';
      sess.repTimer = 0.45;
      this.ball = createBallEntity(525, CONFIG.court.floorY - 72);
      this.ball.active = false;
      this.ball.inPlay = false;
      const bandX = sess.repsCompleted === 0 ? 770 : sess.repsCompleted === 1 ? 1030 : 880;
      const rightHint = this.mobileAssistActive
        ? this.touchControlMode === 'auto'
          ? 'NEAR'
          : '▶'
        : getPcActionLabel(this.pcControlPreset, 'moveRight', true);
      const leftHint = this.mobileAssistActive
        ? this.touchControlMode === 'auto'
          ? 'FAR'
          : '◀'
        : getPcActionLabel(this.pcControlPreset, 'moveLeft', true);
      const bandLabel =
        sess.repsCompleted === 0
          ? `SHORT SPIKE (${rightHint})`
          : sess.repsCompleted === 1
            ? `DEEP SPIKE (${leftHint})`
            : 'SPIKE / FEINT';
      this.trainingTargetZone = {
        kind: 'court_band',
        x: bandX,
        y: CONFIG.court.floorY,
        width: 195,
        radius: 95,
        label: bandLabel,
      };
    } else if (stepId === 'net_block') {
      this.rallyPhase = 'rally';
      human.x = CONFIG.court.netX - 58;
      human.prevX = human.x;
      const rightSpiker = this.players.find((p) => p.data.team === 'right' && p.data.role === 'WS');
      if (rightSpiker) {
        rightSpiker.x = CONFIG.court.netX + 74;
        rightSpiker.prevX = rightSpiker.x;
      }
      sess.repPhase = 'feed_delay';
      sess.repTimer = 0.48;
      this.ball = createBallEntity(CONFIG.court.netX + 165, CONFIG.court.floorY - 82);
      this.ball.active = false;
      this.ball.inPlay = false;
    } else if (stepId === 'set_and_dump') {
      this.rallyPhase = 'rally';
      human.x = sess.repsCompleted >= 1 ? CONFIG.court.netX - 72 : 475;
      human.prevX = human.x;
      if (setter) setter.x = 225;
      sess.repPhase = 'feed_delay';
      sess.repTimer = 0.45;
      this.ball = createBallEntity(225, CONFIG.court.floorY - 76);
      this.ball.active = false;
      this.ball.inPlay = false;
    } else {
      // Step 6: character_skill
      this.rallyPhase = 'rally';
      human.x = 395;
      human.prevX = 395;
      human.skillCooldown = 0;
      human.stamina = human.maxStamina;
      if (setter) setter.x = 525;
      sess.repPhase = 'feed_delay';
      sess.repTimer = 0.45;
      this.ball = createBallEntity(525, CONFIG.court.floorY - 72);
      this.ball.active = false;
      this.ball.inPlay = false;
    }

    this.prediction = predictBallTrajectory(this.ball);
    this.emitHud(true);
  }

  private launchTutorialFeed(): void {
    const sess = this.tutorialSession;
    if (!sess || !sess.active) return;
    const stepId = getTutorialStepDef(sess.stepIndex).id;
    const human = this.players.find((p) => p.data.isHuman)!;
    const setter = this.players.find((p) => p.data.team === 'left' && !p.data.isHuman);

    sess.repPhase = 'active';
    sess.repTimer = 4.6;

    if (stepId === 'move_rcv_slide') {
      const offset = sess.repsCompleted >= 2 ? (sess.repsCompleted % 2 === 0 ? -135 : 130) : (sess.repsCompleted % 2 === 0 ? -45 : 55);
      const targetX = Math.max(165, Math.min(520, human.x + offset));
      const startX = 955;
      const startY = 245;
      const flightT = sess.repsCompleted >= 2 ? 1.18 : 1.32;
      this.ball = createBallEntity(startX, startY);
      this.ball.active = true;
      this.ball.inPlay = true;
      this.ball.vx = (targetX - startX) / flightT;
      this.ball.vy =
        (CONFIG.court.floorY - startY - 0.5 * CONFIG.physics.ballGravity * flightT * flightT) / flightT;
      this.ball.spin = 0.9;
      this.ball.lastTouchTeam = 'right';
      this.ball.lastActionWasSpike = true;
      this.rules.touchTeam = null;
      this.rules.touchCount = 0;
      this.sound.playContact('spike', 0.68);
      this.effects.spawnCallout(sess.repsCompleted >= 2 ? 'SLIDE SAVE!' : 'RECEIVE!', targetX, CONFIG.court.floorY - 90, '#FFD447', 0.88);
    } else if (stepId === 'spike_bands_feint' || stepId === 'character_skill') {
      const startX = setter ? setter.x : 525;
      const targetX = human.x + 22;
      this.ball = createBallEntity(startX, CONFIG.court.floorY - 105);
      this.ball.active = true;
      this.ball.inPlay = true;
      const flightT = 1.24;
      this.ball.vx = (targetX - startX) / flightT;
      this.ball.vy = -820;
      this.ball.spin = -0.35;
      this.ball.lastTouchTeam = 'left';
      this.ball.lastSetStyle = 'open';
      this.rules.touchTeam = 'left';
      this.rules.touchCount = 2;
      if (setter) {
        setter.lockedPose = 'set';
        setter.animLockTimer = 0.35;
      }
      this.sound.playContact('set', 0.55);
      this.effects.spawnCallout('JUMP SPIKE!', targetX, CONFIG.court.floorY - 155, '#A8E0FF', 0.88);
    } else if (stepId === 'net_block') {
      const rightSpiker = this.players.find((p) => p.data.team === 'right' && p.data.role === 'WS');
      const spikerX = rightSpiker ? rightSpiker.x : CONFIG.court.netX + 74;
      this.ball = createBallEntity(CONFIG.court.netX + 185, CONFIG.court.floorY - 105);
      this.ball.active = true;
      this.ball.inPlay = true;
      this.ball.vx = (spikerX - this.ball.x) / 1.02;
      this.ball.vy = -790;
      this.ball.lastTouchTeam = 'right';
      this.rules.touchTeam = 'right';
      this.rules.touchCount = 2;
      this.sound.playContact('set', 0.5);
    } else if (stepId === 'set_and_dump') {
      const startX = setter ? setter.x : 225;
      const targetX = sess.repsCompleted >= 1 ? CONFIG.court.netX - 66 : 480;
      const flightT = 1.18;
      this.ball = createBallEntity(startX, CONFIG.court.floorY - 82);
      this.ball.active = true;
      this.ball.inPlay = true;
      this.ball.vx = (targetX - startX) / flightT;
      this.ball.vy =
        (CONFIG.court.floorY - 108 - (CONFIG.court.floorY - 82) - 0.5 * CONFIG.physics.ballGravity * flightT * flightT) /
        flightT;
      this.ball.spin = -0.2;
      this.ball.lastTouchTeam = 'left';
      this.rules.touchTeam = 'left';
      this.rules.touchCount = 1;
      if (setter) {
        setter.lockedPose = 'receive';
        setter.animLockTimer = 0.32;
      }
      this.sound.playContact('receive', 0.52);
      this.effects.spawnCallout(
        sess.repsCompleted >= 1 ? 'JUMP DUMP!' : 'SET IT!',
        targetX,
        CONFIG.court.floorY - 150,
        '#A9D8F0',
        0.88
      );
    }
  }

  private updateTutorialMode(
    simDt: number,
    realDt: number,
    input: InputSnapshot,
    human: PlayerEntity
  ): void {
    const sess = this.tutorialSession;
    if (!sess) return;

    if (!sess.active || sess.completedAll) {
      for (const p of this.players) {
        p.vx *= 0.85;
        this.integratePlayerVertical(p, realDt);
        updatePlayerRig(p, realDt);
      }
      this.emitHud(false);
      return;
    }

    const stepDef = getTutorialStepDef(sess.stepIndex);
    const effectiveSimDt = sess.slowMoCueActive ? simDt * 0.55 : simDt;

    for (const p of this.players) {
      tickCharacterTimersAndStamina(p, effectiveSimDt, true);
    }

    if (sess.repPhase === 'rep_done') {
      sess.slowMoCueActive = false;
      sess.repTimer -= realDt;
      if (this.ball.active) {
        const res = stepBallPhysics(this.ball, effectiveSimDt);
        if (res.hitFloor) {
          this.ball.vy = -Math.abs(this.ball.vy) * 0.4;
          this.ball.vx *= 0.8;
        }
      }
      for (const p of this.players) {
        p.vx *= 0.86;
        this.tickPlayerTimers(p, effectiveSimDt);
        if (!p.grounded || p.approachStage === 'LANDING_RECOVERY' || p.approachStage === 'PLANT_STEP') {
          stepApproachAndJumpState(p, {
            moveDir: 0,
            jumpJustPressed: false,
            jumpHeld: false,
            dt: effectiveSimDt,
          });
        }
        this.integratePlayerVertical(p, effectiveSimDt);
        updatePlayerRig(p, effectiveSimDt);
      }
      if (sess.repTimer <= 0 && sess.active && !sess.completedAll) {
        this.setupTutorialRep();
      }
      this.emitHud(false);
      return;
    }

    if (stepDef.id === 'three_serves' && (this.rallyPhase === 'serve_ready' || this.rallyPhase === 'serve_tossed')) {
      if (
        !sess.slowMoCueUsedThisStep &&
        stepDef.slowMoCueOnFirstRep &&
        this.rallyPhase === 'serve_tossed' &&
        this.serveTossElapsed >= 0.42 &&
        !sess.humanTouchedRep
      ) {
        sess.slowMoCueActive = true;
        sess.slowMoCueUsedThisStep = true;
      }
      this.updateServePhase(effectiveSimDt, input, human, human);
      for (const p of this.players) {
        if (p !== human) updatePlayerRig(p, effectiveSimDt);
      }
      this.emitHud(false);
      return;
    }

    if (sess.repPhase === 'feed_delay') {
      this.updateHumanPlayer(human, input, effectiveSimDt);
      for (const p of this.players) {
        if (!p.data.isHuman) this.integratePlayerVertical(p, effectiveSimDt);
        updatePlayerRig(p, effectiveSimDt);
      }
      sess.repTimer -= realDt;
      if (sess.repTimer <= 0) {
        this.launchTutorialFeed();
      }
      this.emitHud(false);
      return;
    }

    // Active rep simulation
    if (this.serveState === 'SERVE_RECOVERY') {
      this.serveRecoveryTimer = Math.max(0, this.serveRecoveryTimer - effectiveSimDt);
      if (this.serveRecoveryTimer <= 0 && human.grounded) {
        this.serveState = 'NORMAL_GAMEPLAY';
        this.serveRecoveryPlayerId = null;
      }
    }
    sess.repTimer -= realDt;
    this.prediction = predictBallTrajectory(this.ball);
    this.updateHumanPlayer(human, input, effectiveSimDt);

    // Slow-mo cue on rep 1 of each step when contact window nears
    if (!sess.slowMoCueUsedThisStep && stepDef.slowMoCueOnFirstRep && !sess.humanTouchedRep) {
      if (stepDef.id === 'move_rcv_slide' && this.ball.x < CONFIG.court.netX + 45 && this.ball.vx < 0) {
        sess.slowMoCueActive = true;
        sess.slowMoCueUsedThisStep = true;
      } else if (
        (stepDef.id === 'spike_bands_feint' || stepDef.id === 'character_skill') &&
        this.ball.x < 515 &&
        this.ball.vy > -180
      ) {
        sess.slowMoCueActive = true;
        sess.slowMoCueUsedThisStep = true;
      } else if (stepDef.id === 'set_and_dump' && this.ball.x > 395 && this.ball.vy > -140) {
        sess.slowMoCueActive = true;
        sess.slowMoCueUsedThisStep = true;
      }
    }

    if (stepDef.id === 'net_block') {
      const rightSpiker = this.players.find((p) => p.data.team === 'right' && p.data.role === 'WS');
      if (rightSpiker) {
        this.tickPlayerTimers(rightSpiker, effectiveSimDt);
        if (!sess.blockFeederJumped && this.ball.x <= rightSpiker.x + 56 && this.ball.vy > -180) {
          this.performJump(rightSpiker);
          sess.blockFeederJumped = true;
          if (!sess.slowMoCueUsedThisStep && stepDef.slowMoCueOnFirstRep) {
            sess.slowMoCueActive = true;
            sess.slowMoCueUsedThisStep = true;
          }
        }
        this.integratePlayerVertical(rightSpiker, effectiveSimDt);
        if (
          sess.blockFeederJumped &&
          !sess.blockFeederSpiked &&
          !rightSpiker.grounded &&
          Math.abs(this.ball.x - rightSpiker.x) < 75 &&
          Math.abs(this.ball.y - (rightSpiker.y - 96)) < 88
        ) {
          sess.blockFeederSpiked = true;
          this.performSpike(rightSpiker, 'open', 'GOOD', 0, 0.55, 0.86);
        }
      }
    }

    for (const p of this.players) {
      if (!p.data.isHuman && !(stepDef.id === 'net_block' && p.data.team === 'right' && p.data.role === 'WS')) {
        this.integratePlayerVertical(p, effectiveSimDt);
      }
      updatePlayerRig(p, effectiveSimDt);
    }

    const ballStep = stepBallPhysics(this.ball, effectiveSimDt, this.players, {
      hitboxScale: this.hitboxScale,
      humanLeniency: this.getEffectiveHumanLeniency(),
      enableHitContacts: true,
    });
    this.updateBallTrail();

    if (ballStep.contactHit) {
      this.handleSweptContactHit(ballStep.contactHit);
    } else if (ballStep.blockedByPlayer && ballStep.blockedByPlayer.data.isHuman) {
      this.applyBlockImpact(ballStep.blockedByPlayer);
    }

    if (ballStep.hitNet) {
      this.sound.playNetHit();
      this.netFlexVel += (this.ball.vx >= 0 ? 1 : -1) * 160;
    }

    if ((ballStep.hitFloor || sess.repTimer <= 0) && !sess.repScored) {
      const landedInRight =
        this.ball.x >= CONFIG.court.netX && this.ball.x <= CONFIG.court.rightBoundX;
      if (stepDef.id === 'three_serves') {
        if (sess.humanTouchedRep && landedInRight) {
          this.finishTutorialRep(true, `Clean ${this.ball.lastServeType ?? 'standing'} serve over the net!`);
        } else {
          this.finishTutorialRep(false, 'Ball did not land on the opponent side — try again!');
        }
      } else if (stepDef.id === 'spike_bands_feint') {
        if (sess.humanTouchedRep && landedInRight) {
          this.finishTutorialRep(true, 'Clean spike over the net!');
        } else {
          this.finishTutorialRep(false, 'Jump spike or feint the ball onto the opponent court!');
        }
      } else if (stepDef.id === 'character_skill') {
        if (sess.humanTouchedRep && landedInRight) {
          this.finishTutorialRep(
            true,
            sess.skillActivatedThisStep ? 'Skill + powerful spike!' : 'Clean scoring spike!'
          );
        } else {
          this.finishTutorialRep(false, 'Activate SKILL (if available) and spike over the net!');
        }
      } else {
        this.finishTutorialRep(false, 'Missed timing — try this rep again!');
      }
    }

    this.emitHud(false);
  }

  // === VOLLEYBALL TACTICAL AI DEBUG OVERLAY (F4 / HUD TOGGLE) ===

  private drawAiDebugWorldOverlay(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    if (this.prediction.valid && this.prediction.points.length > 1) {
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      this.prediction.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      const lx = this.prediction.landX;
      const ly = CONFIG.court.floorY;
      ctx.strokeStyle = '#FFD447';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(lx, ly, 16, 0, Math.PI * 2);
      ctx.moveTo(lx - 22, ly);
      ctx.lineTo(lx + 22, ly);
      ctx.stroke();

      ctx.font = '800 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(20, 18, 22, 0.85)';
      ctx.fillRect(lx - 46, ly + 10, 92, 16);
      ctx.fillStyle = '#FFD447';
      ctx.fillText(`LAND ${Math.round(lx)} (${this.prediction.timeToLand.toFixed(2)}s)`, lx, ly + 22);
    }

    const leftReceiverId = this.ai.getReceiverId('left');
    const rightReceiverId = this.ai.getReceiverId('right');

    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';

    for (const p of this.players) {
      const isReceiver = p.data.id === leftReceiverId || p.data.id === rightReceiverId;
      const h = CONFIG.physics.playerBaseHeight * p.data.heightScale;

      if (!p.data.isHuman) {
        const tx = p.aiTargetX;
        const ty = CONFIG.court.floorY;
        const color = isReceiver ? '#FFD447' : p.data.team === 'left' ? '#58D68D' : '#FF7675';

        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 4);
        ctx.lineTo(tx, ty - 4);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(tx, ty - 10);
        ctx.lineTo(tx + 6, ty - 4);
        ctx.lineTo(tx, ty + 2);
        ctx.lineTo(tx - 6, ty - 4);
        ctx.closePath();
        ctx.fill();

        const tag = `${p.data.name}[${p.data.role}] ${p.aiState}${isReceiver ? ' ★RCV' : ''}`;
        const tw = ctx.measureText(tag).width + 12;
        const tyTag = p.y - h - 22;
        ctx.fillStyle = isReceiver ? 'rgba(43, 35, 36, 0.94)' : 'rgba(20, 18, 22, 0.82)';
        ctx.fillRect(p.x - tw * 0.5, tyTag - 12, tw, 17);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(p.x - tw * 0.5, tyTag - 12, tw, 17);
        ctx.fillStyle = color;
        ctx.fillText(tag, p.x, tyTag + 1);
      } else if (isReceiver) {
        const tw = 86;
        const tyTag = p.y - h - 38;
        ctx.fillStyle = 'rgba(43, 35, 36, 0.92)';
        ctx.fillRect(p.x - tw * 0.5, tyTag - 12, tw, 16);
        ctx.strokeStyle = '#FFD447';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x - tw * 0.5, tyTag - 12, tw, 16);
        ctx.fillStyle = '#FFD447';
        ctx.fillText('★ RECEIVER', p.x, tyTag);
      }
    }

    ctx.restore();
  }

  private drawAiDebugHudOverlay(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    const leftDbg = this.ai.getTacticalDebugInfo('left');
    const rightDbg = this.ai.getTacticalDebugInfo('right');
    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';

    if (this.debugCollapsed) {
      const line = `AI DEBUG (F4) | L:${leftDbg.receiverId ?? '-'} (${leftDbg.tacticalPhase}) · R:${rightDbg.receiverId ?? '-'} (${rightDbg.tacticalPhase})`;
      const w = ctx.measureText(line).width + 20;
      const y = CONFIG.canvas.height - 28;
      ctx.fillStyle = 'rgba(26, 36, 56, 0.90)';
      ctx.fillRect(14, y, w, 22);
      ctx.strokeStyle = 'rgba(244, 201, 107, 0.6)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(14, y, w, 22);
      ctx.fillStyle = '#F4C96B';
      ctx.fillText(line, 24, y + 14.5);
    } else {
      const panelW = 540;
      const panelX = CONFIG.canvas.width - panelW - 14;
      const panelY = 650;
      const lines = [
        `AI TACTICAL DEBUG (F4) · DIFF: ${this.difficulty.toUpperCase()}`,
        `LEFT  RCV:${leftDbg.receiverId ?? '-'} | BLK:${leftDbg.blockerId ?? '-'} | SET:${leftDbg.plannedSet} | ${leftDbg.tacticalPhase}`,
        `RIGHT RCV:${rightDbg.receiverId ?? '-'} | BLK:${rightDbg.blockerId ?? '-'} | ATK:${rightDbg.plannedAttack} | ${rightDbg.tacticNote.slice(0, 26)}`,
      ];

      ctx.fillStyle = 'rgba(26, 36, 56, 0.90)';
      ctx.fillRect(panelX, panelY, panelW, 60);
      ctx.strokeStyle = 'rgba(244, 201, 107, 0.6)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(panelX, panelY, panelW, 60);

      lines.forEach((line, i) => {
        ctx.fillStyle = i === 0 ? '#F4C96B' : i === 1 ? '#A9D8F0' : '#FFF7E9';
        ctx.fillText(line, panelX + 10, panelY + 17 + i * 17);
      });
    }

    ctx.restore();
  }

  // === HUD SNAPSHOT PUBLISHING ===

  private computeContextualHint(): string {
    const human = this.players.find((p) => p.data.isHuman);
    const humanSkillMode = human ? getPlayerSkillMode(human) : 'passive';
    const hasActiveSkill = human ? canActivateSkill(human) && humanSkillMode !== 'passive' : false;

    if (this.tutorialSession?.active) {
      const tutHud = buildTutorialHudState(
        this.tutorialSession,
        this.touchControlMode,
        this.mobileAssistActive,
        humanSkillMode !== 'passive',
        this.pcControlPreset
      );
      return tutHud?.controlHint ?? getTutorialStepDef(this.tutorialSession.stepIndex).instruction;
    }
    if (this.mode === 'training' && this.trainingState) {
      return this.trainingState.feedbackText;
    }

    const server = this.getCurrentServer();
    const isHumanServing =
      (this.rallyPhase === 'serve_ready' || this.rallyPhase === 'serve_tossed') &&
      server.data.isHuman;
    const humanGrounded = human ? human.grounded : true;
    const humanNearNet = human
      ? CONFIG.court.netX - human.x <= HITBOX.block.netProximity + 18
      : false;
    const ballOnOurSide =
      this.ball.x <= CONFIG.court.netX + 20 ||
      this.rules.touchTeam === 'left' ||
      (this.prediction.valid && this.prediction.landingSide === 'left');
    const touchCount = this.rules.touchTeam === 'left' ? this.rules.touchCount : 0;

    return getPcContextualHint({
      preset: this.pcControlPreset,
      mode: this.mode,
      rallyPhase: this.rallyPhase,
      isHumanServing,
      serveState: this.serveState,
      humanGrounded,
      humanNearNet,
      ballOnOurSide,
      touchCount,
      hasActiveSkill,
      touchActive: this.mobileAssistActive,
      touchMode: this.touchControlMode,
      separateJumpButton: this.separateJumpButton,
    });
  }

  private emitHud(force: boolean): void {
    const human = this.players.find((p) => p.data.isHuman) ?? this.players[0];
    const isHumanServing =
      (this.rallyPhase === 'serve_ready' || this.rallyPhase === 'serve_tossed') &&
      this.getCurrentServer().data.isHuman;

    const serveMeter =
      this.rallyPhase === 'serve_tossed' && isHumanServing
        ? this.mode === 'online'
          ? this.onlineServeMeter
          : computeServeTimingProgress(this.serveTossElapsed, this.serveTossIdealTime)
        : null;

    let timingQuality: number | null = null;
    if (serveMeter !== null) {
      timingQuality = Math.max(0, 1 - Math.abs(serveMeter - 0.5) * 2.2);
    } else if (this.rallyPhase === 'rally' && human && !human.grounded) {
      const idealHandY = human.y - 98 * human.data.heightScale;
      const t = computeAirSpikeTimingRatio(human.vy, this.ball.y, idealHandY);
      if (t.active && Math.abs(this.ball.x - human.x) < 185) {
        timingQuality = t.quality;
      }
    }

    const humanSkillMode = human ? getPlayerSkillMode(human) : 'passive';
    const humanGaugeMeta = human ? getPlayerGaugeMeta(human) : null;
    const humanActiveStacks = human ? getPlayerActiveStacksHud(human) : [];
    const humanActiveStance = human?.charState?.stance ?? null;
    const humanCondition = human?.condition?.kind ?? 'neutral';
    const humanConditionLabel = getConditionLabel(humanCondition);
    const humanSkillReady = human ? canActivateSkill(human) : false;
    const humanSkillActive = human
      ? human.skillArmed || human.skillActiveTimer > 0 || Boolean(human.charState?.rallyActive)
      : false;
    const humanSkillCooldownSec = human ? Math.max(0, human.skillCooldown) : 0;
    const humanSkillCooldownRatio = human
      ? Math.max(0, Math.min(1, 1 - human.skillCooldown / Math.max(0.1, human.data.skill.cooldownSec)))
      : 1;

    const stakes =
      this.mode === 'training'
        ? { isMatchPoint: false, matchPointTeam: null as TeamSide | 'both' | null }
        : evaluateMatchStakes(this.rules.leftScore, this.rules.rightScore, this.rules.targetScore);

    const isReplayActive = this.replayBuffer.isPlaying();
    const replayLabel = isReplayActive ? this.replayBuffer.getHighlightLabel() : null;
    const specialActive = this.specialBanner.active;

    const hint = isReplayActive
      ? `HIGHLIGHT REPLAY · Press ${this.mobileAssistActive ? 'SPIKE' : getPcActionLabel(this.pcControlPreset, 'spike')} to skip`
      : this.computeContextualHint();

    const liveBallSpeedPx =
      this.ball.inPlay && (this.rallyPhase === 'rally' || this.rallyPhase === 'serve_tossed')
        ? Math.hypot(this.ball.vx, this.ball.vy)
        : 0;
    const liveBallSpeedKmh =
      liveBallSpeedPx > 0 ? Math.round(liveBallSpeedPx * PX_PER_SEC_TO_KMH) : 0;

    const myTeam: TeamSide = this.mode === 'online' ? this.onlineLocalTeam : 'left';
    const oppTeam: TeamSide = myTeam === 'left' ? 'right' : 'left';
    const humanGrounded = human ? human.grounded : true;
    const humanNearNet = human
      ? Math.abs(CONFIG.court.netX - human.x) <= HITBOX.block.netProximity + 18
      : false;
    const opponentAttacking =
      this.rallyPhase === 'rally' &&
      (this.players.some(
        (p) =>
          p.data.team === oppTeam &&
          (!p.grounded || p.spikePhase !== 'none' || p.activeAttackType !== null) &&
          Math.abs(p.x - CONFIG.court.netX) <= 220
      ) ||
        (this.ball.lastTouchTeam === oppTeam &&
          (oppTeam === 'right' ? this.ball.vx < -180 : this.ball.vx > 180) &&
          Math.abs(this.ball.x - CONFIG.court.netX) <= 180));
    const leftTeamShortName = getTeamShortName(this.leftTeamName);
    const rightTeamShortName = getTeamShortName(this.rightTeamName);
    const ballHighNearHead =
      Boolean(human) &&
      this.rallyPhase === 'rally' &&
      (myTeam === 'left'
        ? this.ball.x <= CONFIG.court.netX + 36
        : this.ball.x >= CONFIG.court.netX - 36) &&
      this.ball.y < (human?.y ?? CONFIG.court.floorY) - 72 * (human?.data.heightScale ?? 1) &&
      Math.abs(this.ball.x - (human?.x ?? 0)) <= 220;
    const ballInSpikeZone =
      Boolean(human) &&
      !humanGrounded &&
      this.rallyPhase === 'rally' &&
      Math.hypot(
        this.ball.x - (human?.x ?? 0),
        this.ball.y - ((human?.y ?? 0) - 52)
      ) <= 210;
    let recommendedMobileAction: ContextualAction = 'RECEIVE';
    if (isHumanServing) {
      recommendedMobileAction =
        this.rallyPhase === 'serve_ready' ? 'SERVE_TOSS' : 'SERVE_HIT';
    } else if (!humanGrounded) {
      recommendedMobileAction =
        humanNearNet && (this.ball.lastTouchTeam === oppTeam || opponentAttacking)
          ? 'BLOCK'
          : 'SPIKE';
    } else if (humanNearNet && opponentAttacking) {
      recommendedMobileAction = 'BLOCK';
    } else if (
      (this.rules.touchTeam === myTeam && this.rules.touchCount === 1) ||
      ballHighNearHead
    ) {
      recommendedMobileAction = 'SET';
    }

    const vfxSettings = this.effects.getVfxSettings();
    const vfxTelemetry = this.effects.getTelemetry();
    const onlineState = this.mode === 'online' && this.onlineClient ? this.onlineClient.getState() : null;
    const onlineRoom = this.onlineRoom ?? onlineState?.room ?? null;
    const onlineMeta =
      this.mode === 'online' && onlineState && onlineRoom
        ? {
            roomCode: onlineRoom.roomCode,
            mode: onlineRoom.mode,
            localTeam: this.onlineLocalTeam,
            isSpectator: this.onlineIsSpectator,
            spectatorCount: onlineRoom.spectatorCount ?? 0,
            pingMs: onlineState.pingMs,
            quality: onlineState.quality,
            connectionState: onlineState.connectionState,
            humanCount: onlineRoom.seats.filter((s) => !s.isAi && s.clientId !== null).length,
            reconnectingCount: onlineRoom.seats.filter(
              (s) => !s.isAi && s.clientId !== null && !s.connected
            ).length,
          }
        : null;
    const teamShieldHud =
      this.mode === 'online' && this.onlineTeamShieldHud
        ? this.onlineTeamShieldHud
        : toTeamShieldHudState(this.teamShield);
    const signature = [
      this.screen,
      this.mode,
      this.difficulty,
      this.pcControlPreset,
      this.separateJumpButton ? 1 : 0,
      this.beginnerModeEnabled ? 1 : 0,
      this.canSwitchHumanCharacter() ? 1 : 0,
      this.switchCharCooldown > 0 ? 1 : 0,
      human?.data.id ?? '',
      human?.jumpChargeActive ? Math.round((human.jumpChargeRatio ?? 0) * 20) : -1,
      human?.receiveStanceActive ? 1 : 0,
      Math.round(this.teamFever.left / 4),
      Math.round(this.teamFever.right / 4),
      this.teamFever.leftActiveTimer > 0 ? 1 : 0,
      this.teamFever.rightActiveTimer > 0 ? 1 : 0,
      this.selectedCharacterId,
      this.leftTeamName,
      this.rightTeamName,
      this.rules.leftScore,
      this.rules.rightScore,
      this.rules.targetScore,
      stakes.isMatchPoint ? stakes.matchPointTeam : '0',
      this.rules.servingTeam,
      this.rules.touchTeam,
      this.rules.touchCount,
      this.rallyPhase,
      this.serveState,
      this.activeServeType,
      this.serveSkillEnhanced ? 1 : 0,
      this.bannerText,
      hint,
      humanGrounded ? 1 : 0,
      humanNearNet ? 1 : 0,
      opponentAttacking ? 1 : 0,
      recommendedMobileAction,
      this.rules.winner,
      this.sound.isMuted(),
      this.debugEnabled,
      this.debugCollapsed,
      this.aiDebugEnabled,
      this.courtRenderer.getTheme(),
      (() => {
        const lv = this.courtRenderer.getLayerVisibility();
        return `${lv.farSky ? 1 : 0}${lv.interior ? 1 : 0}${lv.beams ? 1 : 0}`;
      })(),
      this.players.find((p) => p.data.team === 'right')?.data.id ?? 'sora',
      this.trainingState
        ? `${this.trainingState.repsCompleted}:${this.trainingState.score}:${this.trainingState.currentStreak ?? 0}:${this.trainingState.grade ?? ''}`
        : '',
      human ? Math.round(human.stamina / 2) : 50,
      humanSkillReady ? 1 : 0,
      humanSkillActive ? 1 : 0,
      Math.round(humanSkillCooldownSec * 10),
      human?.data.skill.isPassive ? 1 : 0,
      humanSkillMode,
      humanSkillMode !== 'passive' ? 1 : 0,
      humanActiveStance ?? '',
      humanCondition,
      humanActiveStacks.map((s) => `${s.label}:${s.count}`).join(','),
      human &&
      (hasCharacteristic(human, 'energize_approach') || hasCharacteristic(human, 'gust_approach'))
        ? 'energize'
        : '',
      humanGaugeMeta?.active ? 1 : 0,
      Math.round((humanGaugeMeta?.gauge ?? 0) * 20),
      serveMeter !== null ? Math.round(serveMeter * 40) : -1,
      Math.round(this.serveChargeMeter * 20),
      this.serveChargeType ?? '',
      this.approachRingX !== null ? 1 : 0,
      timingQuality !== null ? Math.round(timingQuality * 20) : -1,
      this.lastTimingGrade ?? '',
      this.lastBallSpeedKmh ?? -1,
      Math.floor(liveBallSpeedKmh / 5),
      isReplayActive ? 1 : 0,
      specialActive ? `${this.specialBanner.characterId}:${this.specialBanner.moveLabel}` : '',
      Math.round(this.hitboxScale * 100),
      Math.round(this.hitLeniencyPx),
      Math.round(this.hitstopScale * 100),
      Math.round(this.shakeScale * 100),
      this.previewSkillId ?? '',
      this.previewSkillCharId ?? '',
      this.previewSkillLoop ? 1 : 0,
      Math.round(this.previewSpeedScale * 100),
      vfxSettings.quality,
      Math.round(vfxSettings.particleDensity * 100),
      Math.round(vfxSettings.glowIntensity * 100),
      Math.round(vfxSettings.trailLengthScale * 100),
      Math.round(vfxSettings.impactScale * 100),
      vfxSettings.afterimageCount,
      this.debugEnabled ? vfxTelemetry.activeParticles : 0,
      this.debugEnabled ? (vfxTelemetry.activeSpeedLines ? 1 : 0) : 0,
      this.lastDebugHit ? `${this.lastDebugHit.playerId}:${this.lastDebugHit.hitboxKind}:${this.lastDebugHit.centerDistPx}` : '',
      `${teamShieldHud.left}/${teamShieldHud.maxLeft}:${teamShieldHud.leftBroken ? 1 : 0}:${teamShieldHud.leftChanceBall ? 1 : 0}:${teamShieldHud.leftRallyBreakCount ?? 0}:${teamShieldHud.right}/${teamShieldHud.maxRight}:${teamShieldHud.rightBroken ? 1 : 0}:${teamShieldHud.rightChanceBall ? 1 : 0}:${teamShieldHud.rightRallyBreakCount ?? 0}`,
      onlineMeta
        ? `${onlineMeta.roomCode}:${onlineMeta.pingMs}:${onlineMeta.connectionState}:${onlineMeta.humanCount}:${onlineMeta.reconnectingCount}:${onlineMeta.isSpectator ? 1 : 0}:${onlineMeta.spectatorCount}`
        : '',
      this.tutorialSession
        ? `${this.tutorialSession.active ? 1 : 0}:${this.tutorialSession.stepIndex}:${this.tutorialSession.repsCompleted}:${this.tutorialSession.slowMoCueActive ? 1 : 0}:${this.tutorialSession.completedAll ? 1 : 0}:${this.touchControlMode}:${this.mobileAssistActive ? 1 : 0}:${this.pcControlPreset}:${this.tutorialSession.feedbackText ?? ''}`
        : '',
    ].join('|');

    if (!force && signature === this.lastHudSignature) return;
    this.lastHudSignature = signature;

    this.hudListener({
      screen: this.screen,
      mode: this.mode,
      difficulty: this.difficulty,
      pcControlPreset: this.pcControlPreset,
      separateJumpButton: this.separateJumpButton,
      selectedCharacterId: this.selectedCharacterId,
      leftTeamName: this.leftTeamName,
      rightTeamName: this.rightTeamName,
      leftTeamShortName,
      rightTeamShortName,
      humanName: human?.data.name ?? 'Hana',
      humanRole: human?.data.role ?? 'WS',
      humanStamina: human ? Math.round(human.stamina) : 100,
      humanMaxStamina: human ? Math.round(human.maxStamina) : 100,
      humanSkillName: human?.data.skill.name ?? 'Crimson Impact',
      humanSkillReady,
      humanSkillActive,
      humanSkillCooldownRatio,
      humanSkillCooldownSec,
      humanSkillIsPassive: humanSkillMode === 'passive',
      humanHasActiveSkill: humanSkillMode !== 'passive',
      humanSkillMode,
      humanSpikeStyle:
        human &&
        (hasCharacteristic(human, 'energize_approach') || hasCharacteristic(human, 'gust_approach'))
          ? 'energize'
          : undefined,
      humanEnergizeCharging: Boolean(humanGaugeMeta?.active),
      humanEnergizeGauge: humanGaugeMeta?.gauge ?? 0,
      humanJumpCharging: Boolean(human?.jumpChargeActive),
      humanJumpChargeRatio: human?.jumpChargeRatio ?? 0,
      humanJumpBoomZone:
        Boolean(human?.jumpChargeActive) &&
        (human?.jumpChargeRatio ?? 0) >= UNIVERSAL_BOOM_ZONE_MIN &&
        (human?.jumpChargeRatio ?? 0) <= UNIVERSAL_BOOM_ZONE_MAX,
      humanReceiveStance: Boolean(human?.receiveStanceActive),
      beginnerModeActive: this.beginnerModeEnabled,
      backTurnOnRetreat: this.backTurnOnRetreatEnabled,
      canSwitchCharacter: this.canSwitchHumanCharacter(),
      switchCooldownActive: this.switchCharCooldown > 0,
      teamLineupRoles: this.players
        .filter((p) => p.data.team === myTeam)
        .map((p) => ({
          id: p.data.id,
          name: p.data.name,
          role: p.data.role,
          active: Boolean(p.data.isHuman),
        })),
      humanGaugeColor: humanGaugeMeta?.color,
      humanGaugeLabel: humanGaugeMeta?.label,
      humanActiveStance,
      humanActiveStacks,
      humanCondition,
      humanConditionLabel,
      humanSkillColor: human?.data.skill.auraColor ?? '#FF5C47',
      humanGrounded,
      humanNearNet,
      opponentAttacking,
      ballHighNearHead,
      ballInSpikeZone,
      recommendedMobileAction,
      leftScore: this.rules.leftScore,
      rightScore: this.rules.rightScore,
      targetScore: this.rules.targetScore,
      isMatchPoint: stakes.isMatchPoint,
      matchPointTeam: stakes.matchPointTeam,
      servingTeam: this.rules.servingTeam,
      touchTeam: this.rules.touchTeam,
      touchCount: this.rules.touchCount,
      rallyPhase: this.rallyPhase,
      serveState: this.serveState,
      serveStyle: this.activeServeType,
      serveSkillEnhanced: this.serveSkillEnhanced,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      contextualHint: hint,
      isHumanServing,
      serveMeter,
      serveChargeMeter: this.serveChargeMeter > 0 ? this.serveChargeMeter : null,
      serveChargeType: this.serveChargeType,
      approachJumpReady: this.approachRingX !== null,
      timingQuality,
      lastTimingGrade: this.lastTimingGrade,
      lastTimingLabel: this.lastTimingLabel,
      lastAttackLabel: this.lastAttackLabel,
      lastBallSpeedKmh: this.lastBallSpeedKmh,
      lastBallSpeedMps: this.lastBallSpeedMps,
      liveBallSpeedKmh,
      isReplayActive,
      replayLabel,
      specialCallout: specialActive
        ? {
            characterId: this.specialBanner.characterId,
            playerName: this.specialBanner.playerName,
            role: this.specialBanner.role,
            team: this.specialBanner.team,
            moveLabel: this.specialBanner.moveLabel,
            accentColor: this.specialBanner.accentColor,
          }
        : null,
      winner: this.rules.winner,
      muted: this.sound.isMuted(),
      debugEnabled: this.debugEnabled,
      debugCollapsed: this.debugCollapsed,
      aiDebugEnabled: this.aiDebugEnabled,
      hitboxScale: this.hitboxScale,
      hitLeniency: this.hitLeniencyPx,
      hitstopScale: this.hitstopScale,
      shakeScale: this.shakeScale,
      previewSkillId: this.previewSkillId,
      previewSkillCharId: this.previewSkillCharId,
      previewSkillLoop: this.previewSkillLoop,
      previewSpeedScale: this.previewSpeedScale,
      vfxSettings,
      vfxTelemetry,
      lastDebugHit: this.lastDebugHit ? { ...this.lastDebugHit } : null,
      rightCaptainId: this.players.find((p) => p.data.team === 'right')?.data.id ?? 'sora',
      courtTheme: this.courtRenderer.getTheme(),
      courtLayerVisibility: this.courtRenderer.getLayerVisibility(),
      activeSynergy:
        this.leftTeamSynergy.synergies.length > 0 && this.leftTeamSynergy.primaryCombo
          ? {
              count: this.leftTeamSynergy.synergies.length,
              primaryName: this.leftTeamSynergy.primaryCombo.name,
              comboName: this.leftTeamSynergy.primaryCombo.comboSkillName,
              accentColor: this.leftTeamSynergy.primaryCombo.accentColor,
            }
          : null,
      teamShield: teamShieldHud,
      feverHud: toTeamFeverHudState(this.teamFever),
      onlineMeta,
      training: this.trainingState ? { ...this.trainingState } : null,
      tutorialState: buildTutorialHudState(
        this.tutorialSession,
        this.touchControlMode,
        this.mobileAssistActive,
        humanSkillMode !== 'passive',
        this.pcControlPreset
      ),
      stats: { ...this.stats },
    });
  }
}

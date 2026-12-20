import type {
  AttackType,
  Difficulty,
  PoseName,
  ServeType,
  SetStyle,
  SkillActingData,
  SkillId,
  SpikeVariant,
  TimingGrade,
} from './types';

// Centralized game balance, physics, attack/serve/block profiles, camera, and visual configuration.
// No gameplay magic numbers should be hard-coded outside this module.
export {
  NISHIKAWA_CONFIG,
  computeNishikawaContactMeters,
  isThunderContactHeight,
} from './config/nishikawa.ts';

// Separate ball visual radius (50%) and hitbox radius (62%) scaled from base radius
export const BASE_BALL_RADIUS = 21;
export const BALL_VISUAL_SCALE = 0.50;
export const BALL_HITBOX_SCALE = 13 / BASE_BALL_RADIUS;

// Single source of truth for all player hitboxes (world pixels at heightScale = 1.0)
export const HITBOX = {
  HIT_LENIENCY_HUMAN: 6, // Subtle human timing forgiveness (px)
  HIT_LENIENCY_AI: 0, // Zero extra leniency for AI — strictly identical hitboxes
  DEFAULT_HITBOX_SCALE: 1.0,
  perBallCooldownSec: 0.12, // Prevents consecutive-frame re-hits on the same ball
  body: {
    bottomOffsetY: 22,
    topOffsetY: 86,
    radius: 17,
  },
  spikeHand: {
    radius: 31,
  },
  setHands: {
    offsetX: 0,
    offsetY: -108,
    radius: 30,
  },
  receivePlatform: {
    offsetX: 20,
    offsetY: -56,
    radius: 34,
  },
  diveReach: {
    radius: 38,
    forearmBlend: 0.75, // Tracks rig forearm/hand extension during dive pose (paired with torso capsule)
  },
  block: {
    width: 44, // Expanded visible two-hand span matching 7.25-head reach
    height: 53, // Expanded visible raised arm length
    forwardOffset: 18,
    topOffset: 138,
    netProximity: 124,
  },
} as const;

// Centralized AI tuning constants (spike air-intercept, receive lead, float tracking, dive, tactics, debug)
export const AI_CONFIG = {
  spike: {
    handOffsetAboveFeetPx: 102, // Matches spike_swing rightHand elevation above feet at heightScale=1.0
    handForwardOffsetPx: 24, // Matches spike_swing rightHand X forward offset
    swingContactHeightAboveFeetPx: 104, // Extended contact_window rightHand elevation above feet
    swingContactForwardOffsetPx: 26, // Extended contact_window rightHand X forward offset
    jumpTimingToleranceSec: 0.048, // Trigger takeoff when air intercept ETA <= jump ascent time + tolerance
    maxEarlyJumpMarginSec: 0.14, // Never jump wildly before intercept window
    maxHorizontalDistToJumpPx: 88, // Tight horizontal allowance to prevent off-axis air whiffs
    maxApproachJumpDistPx: 112, // Extended allowance only when already running toward takeoff spot
    swingLeadExtraSec: 0.012, // Extra lead margin on top of windup + contact_prep (~50-85ms)
    swingTriggerRadiusMarginPx: 18, // Predicted hand-to-ball overlap tolerance when contact_window opens
    minSafeSpikeHeightAboveFloorPx: 138, // Below this Y height, ball is too low for a jump spike
    badThirdTouchMaxNetDistPx: 305, // Touch 3 beyond this distance from net prefers safe clear
    badThirdTouchMaxBallY: 428, // Touch 3 below this Y prefers safe clear over power slam
  },
  receive: {
    maxPositionNoisePx: 20, // Strictly < half of receivePlatform+ball combined radius (~51px)
    nearOutMarginPx: 42, // Treat balls predicted within 42px past baseline as potentially IN
    nearOutSpinOrFloatMarginPx: 70, // Extra margin for topspin/float serves that can curve back in
    clearOutAbortMarginPx: 60, // Only abandon ball when clearly out beyond baseline
    clearOutAbortTimeSec: 0.42, // Confirm trajectory is still clearly out late in flight before abandoning
    velocityLeadFrames: 1.9, // Scale receive activation ahead by ~1.9 frames for fast 900-1200 px/s balls
    minReceiveLeadPx: 14,
    maxReceiveLeadPx: 58,
    fastServeSpeedThreshold: 760, // Fast Jump/Power serve reaction threshold (px/s)
    fastServeReactionScale: 0.42, // Cut reaction delay on fast serves
    urgentNoPauseTimeSec: 0.78, // Never freeze in reaction delay when landing ETA <= 0.78s
    formationOffsetsFromNet: {
      // Compact serve-receive formation (WS-S gap ~140px instead of ~203px)
      WS: 345, // left: 295, right: 985
      S: 205, // left: 435, right: 845
      MB: 105, // left: 535, right: 745
    },
  },
  dive: {
    maxTimeToLandSec: 0.42, // Tighter dive window so crisp spikes can beat defenders
    minBallYFromFloorPx: 205, // Ball falling within 205px of floor
    minBallVy: 75,
    maxHorizDistPx: 122, // Tightened dive horizontal reach (was 145px)
    maxHorizDistByDifficulty: {
      easy: 108,
      normal: 118,
      hard: 124,
    },
    etaDeficitThresholdSec: 0.05, // Dive only when standing run clearly cannot arrive in time
    cooldownSecByDifficulty: {
      easy: 4.0,
      normal: 3.2,
      hard: 2.5,
    },
    aiDiveStaminaCost: 24, // Double human dive cost so AI cannot repeatedly chain slides
    aiPostDiveExtraRecoverySec: 0.12, // Extra recovery delay after an AI dive
    extraLungePaddingPx: 4, // Trimmed from +12/+14px so wide spikes punish poor positioning
  },
  set: {
    lowPassThresholdAboveFeetPx: 74, // Below this height on Touch 2 -> switch to forearm RECEIVE instead of SET
    velocityLeadFrames: 1.5,
    minSetLeadPx: 12,
    maxSetLeadPx: 44,
    badPassNetDistPx: 265, // Far Touch 1 pass -> force safe high 'open' set
    badPassLowBallY: 472, // Low Touch 1 pass -> force safe high 'open' set
  },
  tactics: {
    defenderGapDangerPx: 108, // Avoid hitting directly toward a defender standing within 108px
    serveWeakDefenseWeight: 1.35, // Bias AI serves toward weakest receiver
    serveGapTargetWeight: 1.0, // Or into the widest gap between 2 defenders
    defensiveShiftFactor: 0.34, // Dynamic defensive formation shift along ball trajectory
  },
  adaptation: {
    historyDecayFactor: 0.85, // 15% decay on prior history with each new observed attack
    minSamplesToAdapt: 3, // Begin tactical waiting adjustment after 3 actual attacks
    maxWaitShiftHalfCourtRatio: 0.08, // Cap waiting-position shift at 8% of half-court width
    difficultyAdaptScale: {
      easy: 0.2,
      normal: 0.75,
      hard: 1.0,
    },
  },
  debug: {
    maxMissLogEntries: 24,
  },
} as const;

// Separated experimental vs tuned feel profiles so A/B comparisons stay reproducible
export const PHYSICS_FEEL_PRESETS = {
  baseline: {
    playerAccelStartMult: 1.0,
    playerReverseBrakeMult: 1.0,
    jumpBufferTime: 0.14,
    coyoteTime: 0.1,
    apexGravityScale: 0.6,
    ballBaseDrag: 0.14,
    airMomentumCarryScale: 0.85,
    airReversalMomentumDamping: 0.0,
  },
  tuned: {
    playerAccelStartMult: 1.05, // +5% startup responsiveness from standstill/run
    playerReverseBrakeMult: 1.08, // +8% stopping force when reversing court direction
    jumpBufferTime: 0.12, // 120 ms reduces accidental post-land auto-jumps while preserving intent
    coyoteTime: 0.1, // 100 ms baseline edge grace (strictly single-use)
    apexGravityScale: 0.55, // Clearer apex hang window (+33 ms perfect timing clarity)
    ballBaseDrag: 0.13, // Crisper down-court spike carry with identical trajectory prediction
    airMomentumCarryScale: 0.92, // Preserves pre-takeoff horizontal approach carry in the air
    airReversalMomentumDamping: 0.28, // Dampens unnatural instant air reversal during full-speed approach
  },
} as const;

export const ACTIVE_PHYSICS_FEEL = PHYSICS_FEEL_PRESETS.tuned;

export const CONFIG = {
  // Unified hitbox configuration
  hitbox: HITBOX,

  // Fixed logical 16:9 canvas resolution
  canvas: {
    width: 1280,
    height: 720,
    fixedDt: 1 / 60,
    maxFrameDt: 0.05,
  },

  // Court geometry in logical pixels
  court: {
    floorY: 604,
    leftBoundX: 112,
    rightBoundX: 1168,
    netX: 640,
    netTopY: 368, // Height of net top tape (236px tall net)
    netThickness: 12,
    netTapeHeight: 10,
    attackLineOffset: 176, // 3m attack line distance from net (Pipe Attack zone starts beyond this!)
    serveLeftX: 44, // Behind left baseline (leftBoundX = 112)
    serveRightX: 1236, // Behind right baseline (rightBoundX = 1168)
    playerNetBuffer: 26,
    netFaultZoneX: 16,
    netFaultMinY: 345,
    ceilingY: -110, // Raised gym ceiling clearance for extreme jump/power serve tosses & high sets
    outMarginLeft: -110,
    outMarginRight: 1390,
  },

  // Physical unit calibration (18m full court / 3m attack line + arcade speedometer scale)
  units: {
    pxPerMeter: 176 / 3, // Exact court calibration: 176px attackLineOffset === 3.00 m (1056px === 18.0 m)
    pxPerVerticalMeter: 103, // Calibrated vertical height scale: 4.00m === 412px above floorY (ballY <= 192)
    arcadeSpeedScale: 1.6, // Realistic The Spike km/h display: normal 90-115, heavy 125-145, super ceiling ~190-210 km/h
  },

  // Dedicated out-of-bounds serving zone & 8-state serve tuning
  serveZone: {
    entryOffsetOutsideBaseline: 84, // Spawn just behind ready spot during SERVE_POSITIONING
    readyOffsetOutsideBaseline: 68, // Default ready X offset outside baseline (44 / 1236)
    minOffsetOutsideBaseline: 22, // Closest legal footwork position behind baseline (90 / 1190)
    maxOffsetOutsideBaseline: 126, // Furthest legal backstep behind baseline (-14 / 1294)
    jumpAirCrossBaselineMax: 28, // Airborne momentum after behind-line takeoff may drift slightly into court
    positioningDurationSec: 0.24,
    recoveryDurationSec: 0.36,
    prepMoveSpeedFactor: 0.58,
    approachMoveSpeedFactor: 0.88,
    recoveryMoveSpeedFactor: 0.94,
    cameraZoom: 0.84, // Wide framing during serve so server, high toss, net & opp court stay visible
    cameraMaxZoomOutToss: 0.78,
  },

  // Wide volleyball camera system (normal rally, serve, high set, spike jump, and backdrop bounds)
  camera: {
    normalZoom: 0.89, // Frames both courts, baselines, serving zones, net, and full trajectories
    highSetZoom: 0.83, // Widens & shifts upward on high sets / lobs so ball never exits screen
    jumpPreserveZoom: 0.88, // Preserves full athlete jump height, net, and court landing zones
    actionZoom: 0.92, // Subtle pull-in for fast rallies without hiding court boundaries
    spikeImpactZoom: 0.955, // Crisp anime impact beat that keeps teammates, blockers & landing zones visible
    maxImpactZoom: 1.01, // Hard cap even during cinematic skills so opposing court stays readable
    replayZoom: 1.0,
    followStrength: 4.8,
    zoomStrength: 5.2,
    tossFollowStrength: 6.4,
    settleFollowStrength: 3.8,
    maxPanX: 44,
    maxPanY: 42,
    backdropBounds: {
      minX: -360,
      maxX: 1640,
      minY: -220,
      maxY: 840,
    },
  },

  // Match scoring & volleyball rules
  rules: {
    baseTargetScore: 5,
    maxTouchesPerTeam: 3,
    pointPauseDuration: 1.55,
    serveAutoReadyDelay: 0.45,
  },

  // Independent ball & player physics constants
  physics: {
    ballGravity: 1040,
    ballBaseDrag: ACTIVE_PHYSICS_FEEL.ballBaseDrag, // Exponential air drag per second (tuned 0.13/s)
    ballSubsteps: 4, // Continuous sub-stepping prevents tunneling through net/floor/block
    ballMagnusCoeff: 14.5, // Vertical dip/lift acceleration per unit spin
    ballFloatFreq: 9.2, // Sinusoidal wobble frequency for Float Serve
    ballFloatAmpY: 360, // Vertical flutter accel (px/s^2)
    ballFloatAmpX: 125, // Subtle horizontal knuckleball flutter
    ballRadius: BASE_BALL_RADIUS * BALL_HITBOX_SCALE,
    ballVisualRadius: BASE_BALL_RADIUS * BALL_VISUAL_SCALE,
    ballMaxSpeed: 1920,
    straightSpikeMinSpeed: 900,
    ballNetBounceRestitution: 0.54,
    ballNetTapeRollBoost: 90,
    ballFloorBounceRestitution: 0.86,
    ballPlayerBodyRestitution: 0.45,

    playerGravity: 1880,
    playerBaseSpeed: 405,
    playerBaseJumpVel: 905,
    playerJumpCutFactor: 0.54,
    playerAccelGround: 3600,
    playerAccelStartMult: ACTIVE_PHYSICS_FEEL.playerAccelStartMult,
    playerReverseBrakeMult: ACTIVE_PHYSICS_FEEL.playerReverseBrakeMult,
    playerFrictionGround: 3200,
    playerAccelAir: 2920, // Responsive standing steering with athletic air inertia on running approaches
    playerMaxAirSpeedFactor: 0.96,
    playerWidth: 48,
    playerBaseHeight: 130,
    coyoteTime: ACTIVE_PHYSICS_FEEL.coyoteTime,
    jumpBufferTime: ACTIVE_PHYSICS_FEEL.jumpBufferTime,
    actionBufferTime: 0.16,
  },

  // Extreme jump height, aerial movement & 8-stage spike approach tuning
  jump: {
    approachMinForwardSpeed: 135,
    approachBuildTimeSec: 0.3,
    approachDecayPerSec: 2.8,
    plantWindowSec: 0.22,
    takeoffPlantDelaySec: 0.034, // Crisp 2-frame knee load on high-momentum approach jump
    takeoffPlantMinMomentum: 0.34,
    maxApproachJumpBonus: 0.11, // Up to +11% takeoff speed from sustained forward approach
    maxEffectiveJumpVel: 1150, // Keeps max-stat + skill jumps cleanly inside gym ceiling
    hangApexVyThreshold: 155,
    apexGravityScale: ACTIVE_PHYSICS_FEEL.apexGravityScale, // Smooth mid-air hang window near apex for timing clarity
    descentGravityScale: 1.08, // Punchy fall after apex
    airBrakeBoost: 1.24, // Controlled horizontal reversal mid-air (damped further on full approach carry)
    airApexSteeringBoost: 1.1, // Extra alignment precision during HANG_APEX
    airCoastDamping: 1.85,
    airMomentumCarryScale: ACTIVE_PHYSICS_FEEL.airMomentumCarryScale,
    airReversalMomentumDamping: ACTIVE_PHYSICS_FEEL.airReversalMomentumDamping,
    landingRecoveryBaseSec: 0.13,
    landingRecoveryHighImpactSec: 0.21,
  },

  // 4-tier timing thresholds (Perfect / Good / Normal / Bad)
  timing: {
    // Jump-apex |vy| thresholds (px/s) combined with hand-height alignment
    perfectVyMax: 135,
    goodVyMax: 265,
    normalVyMax: 430,
    perfectAlignMaxPx: 42,
    goodAlignMaxPx: 68,
    normalAlignMaxPx: 92,

    // Serve toss normalized progress (0..1, 0.5 = apex)
    servePerfectWindow: 0.085,
    serveGoodWindow: 0.17,
    serveNormalWindow: 0.27,

    // Multipliers per timing grade (distinct power hierarchy: PERFECT > GOOD > NORMAL > BAD)
    powerMult: {
      PERFECT: 1.24,
      GOOD: 1.03,
      NORMAL: 0.8,
      BAD: 0.56,
    } as Record<TimingGrade, number>,

    accuracyNoiseRad: {
      PERFECT: 0.008,
      GOOD: 0.036,
      NORMAL: 0.072,
      BAD: 0.21,
    } as Record<TimingGrade, number>,
  },

  // Independent Spike Contact Window state machine (strictly one impulse per swing)
  spikeWindow: {
    windupSec: 0.024,
    contactPrepSec: 0.024,
    contactWindowSec: 0.155,
    followThroughSec: 0.14,
    recoverySec: 0.1,
    handForwardOffset: 27,
    handTopOffset: 109,
    // 6-factor spike power tuning (strictly monotonic with Attack, Jump, Approach, Alignment & Skills!)
    jumpHeightRefPx: 175,
    jumpHeightMaxBonus: 0.06,
    approachSpeedRef: 340,
    approachMaxBonus: 0.06,
    alignmentRefPx: 70,
    alignmentMaxBonus: 0.05,
    netClearanceMarginPx: 6,
  },

  // Target court landing offsets (from netX into opponent court) for ballistic spike solver
  attackTargets: {
    crossOffset: 225,
    straightOffset: 445,
    deepOffset: 472,
    quickOffset: 215,
    pipeOffset: 355,
    fastOffset: 315,
    tipOffset: 118,
    rollOffset: 268,
  },

  // 5 independent WASD + J human attack variants:
  // Each defines its own velocity profile, launch angle bias, net clearance band, target zone,
  // contact offset, power multiplier, animation pose, and camera/VFX feedback!
  spikeVariants: {
    power_down: {
      keyHint: 'W + J',
      name: 'Power Down Spike',
      label: 'POWER SPIKE!',
      baseSpeed: 860,
      powerMult: 1.18,
      spin: 166, // Massive topspin slam plunging sharply into near-mid court (x ~ 895)
      preferredAngleDeg: 34,
      targetOffsetFromNet: 220,
      minClearancePx: 5,
      maxClearancePx: 22,
      preferredClearancePx: 9,
      contactOffsetX: 28,
      contactOffsetY: -108, // High reach above head
      lowContactPenaltyY: 360, // Hard to slam steeply if ball contact is at/below net top
      windupSec: 0.045,
      followSec: 0.2,
      pose: 'spike_power' as PoseName,
      windupPose: 'spike_windup' as PoseName,
      shakeTrauma: 0.62,
      burstScale: 1.32,
      trailColor: '#FF3B30',
      debugColor: '#FF453A',
      attackTypeMap: 'open' as AttackType,
    },
    cross_court: {
      keyHint: 'A + J',
      name: 'Cross Court Spike',
      label: 'CROSS SPIKE!',
      baseSpeed: 790,
      powerMult: 0.96,
      spin: 86, // Heavy topspin curves high over blockers and dives into mid-far gap (x ~ 1058)
      preferredAngleDeg: 10,
      targetOffsetFromNet: 418,
      minClearancePx: 42,
      maxClearancePx: 98,
      preferredClearancePx: 54, // High sweeping curved arc over net
      contactOffsetX: 20,
      contactOffsetY: -102,
      lowContactPenaltyY: 420,
      windupSec: 0.036,
      followSec: 0.16,
      pose: 'spike_cross' as PoseName,
      windupPose: 'spike_windup' as PoseName,
      shakeTrauma: 0.36,
      burstScale: 1.05,
      trailColor: '#FFD447',
      debugColor: '#FFD447',
      attackTypeMap: 'open' as AttackType,
    },
    straight_line: {
      keyHint: 'D + J',
      name: 'Straight Line Spike',
      label: 'LINE SPIKE!',
      baseSpeed: 885,
      powerMult: 1.08,
      spin: 12, // Flat low piercing line-drive into deep sideline corridor (x ~ 1145)
      preferredAngleDeg: 5,
      targetOffsetFromNet: 505,
      minClearancePx: 5,
      maxClearancePx: 30,
      preferredClearancePx: 13, // Fast piercing line-drive skimming over blockers
      contactOffsetX: 33,
      contactOffsetY: -96,
      lowContactPenaltyY: 410,
      windupSec: 0.032,
      followSec: 0.15,
      pose: 'spike_line' as PoseName,
      windupPose: 'spike_windup' as PoseName,
      shakeTrauma: 0.44,
      burstScale: 1.14,
      trailColor: '#00E5FF',
      debugColor: '#00E5FF',
      attackTypeMap: 'fast' as AttackType,
    },
    tip_drop: {
      keyHint: 'S + J',
      name: 'Tip / Drop Shot',
      label: 'FEINT!',
      baseSpeed: 370,
      powerMult: 0.42,
      spin: -10, // Gentle backspin floating just over net & dropping dead (x ~ 780)
      preferredAngleDeg: -42,
      targetOffsetFromNet: 124,
      minClearancePx: 28,
      maxClearancePx: 95,
      preferredClearancePx: 46,
      contactOffsetX: 24,
      contactOffsetY: -115, // High gentle fingertips push
      lowContactPenaltyY: 460,
      windupSec: 0.024,
      followSec: 0.12,
      pose: 'spike_tip' as PoseName,
      windupPose: 'spike_tip' as PoseName, // Dedicated soft touch pose, never heavy spike windup!
      shakeTrauma: 0.06,
      burstScale: 0.62,
      trailColor: '#69F0AE',
      debugColor: '#69F0AE',
      attackTypeMap: 'tip' as AttackType,
    },
    standard: {
      keyHint: 'J',
      name: 'Standard Spike',
      label: 'SPIKE!',
      baseSpeed: 805,
      powerMult: 1.0,
      spin: 32, // Balanced topspin
      preferredAngleDeg: 14,
      targetOffsetFromNet: 350, // Balanced reliable mid-court target (x ~ 990)
      minClearancePx: 18,
      maxClearancePx: 50,
      preferredClearancePx: 26,
      contactOffsetX: 24,
      contactOffsetY: -100,
      lowContactPenaltyY: 420,
      windupSec: 0.034,
      followSec: 0.15,
      pose: 'spike_swing' as PoseName,
      windupPose: 'spike_windup' as PoseName,
      shakeTrauma: 0.34,
      burstScale: 0.96,
      trailColor: '#FFAB76',
      debugColor: '#FFF3E0',
      attackTypeMap: 'open' as AttackType,
    },
  } as Record<
    SpikeVariant,
    {
      keyHint: string;
      name: string;
      label: string;
      baseSpeed: number;
      powerMult: number;
      spin: number;
      preferredAngleDeg: number;
      targetOffsetFromNet: number;
      minClearancePx: number;
      maxClearancePx: number;
      preferredClearancePx: number;
      contactOffsetX: number;
      contactOffsetY: number;
      lowContactPenaltyY: number;
      windupSec: number;
      followSec: number;
      pose: PoseName;
      windupPose: PoseName;
      shakeTrauma: number;
      burstScale: number;
      trailColor: string;
      debugColor: string;
      attackTypeMap: AttackType;
    }
  >,

  // Explicit 3-band spike landing depths (from netX, using 1m = 176/3 px) & separated feint bands
  spikeDepthBands: {
    short: {
      minMeters: 2.2,
      maxMeters: 4.2,
      defaultMeters: 3.2,
      minClearancePx: 5,
      preferredClearancePx: 11,
      maxClearancePx: 26,
      relXThresholdPx: 18,
    },
    mid: {
      minMeters: 4.5,
      maxMeters: 6.8,
      defaultMeters: 5.65,
      minClearancePx: 16,
      preferredClearancePx: 28,
      maxClearancePx: 58,
    },
    deep: {
      minMeters: 7.2,
      maxMeters: 8.85,
      defaultMeters: 8.05,
      minClearancePx: 12,
      preferredClearancePx: 36,
      maxClearancePx: 110,
      relXThresholdPx: -10,
    },
    feint: {
      minMeters: 1.5,
      maxMeters: 2.8,
      defaultMeters: 2.15,
    },
    deepFeint: {
      minMeters: 6.5,
      maxMeters: 8.0,
      defaultMeters: 7.25,
    },
  },

  // Bounded directional hold fine-tuning (NEVER increases power infinitely!)
  dirHoldControl: {
    maxHoldSec: 0.3,
    maxTargetShiftPx: 28,
    maxClearanceShiftPx: 12,
  },

  // 6 distinct attack profiles (speed, angle, spin, windup/swing/follow durations, callouts)
  attacks: {
    quick: {
      label: 'QUICK SPIKE!',
      baseSpeed: 935,
      defaultAngleDeg: 28,
      crossAngleDeg: 38,
      straightAngleDeg: 14,
      spin: 24,
      windupSec: 0.028,
      swingSec: 0.085,
      followSec: 0.12,
    },
    open: {
      label: 'OPEN SPIKE!',
      baseSpeed: 890,
      defaultAngleDeg: 24,
      crossAngleDeg: 36,
      straightAngleDeg: 11,
      spin: 22,
      windupSec: 0.055,
      swingSec: 0.11,
      followSec: 0.16,
    },
    pipe: {
      label: 'PIPE SPIKE!',
      baseSpeed: 890,
      defaultAngleDeg: 14,
      crossAngleDeg: 22,
      straightAngleDeg: 8,
      spin: 32,
      windupSec: 0.05,
      swingSec: 0.11,
      followSec: 0.18,
    },
    fast: {
      label: 'FAST SPIKE!',
      baseSpeed: 915,
      defaultAngleDeg: 22,
      crossAngleDeg: 34,
      straightAngleDeg: 11,
      spin: 24,
      windupSec: 0.036,
      swingSec: 0.095,
      followSec: 0.14,
    },
    tip: {
      label: 'FEINT!',
      baseSpeed: 390,
      defaultAngleDeg: -36,
      crossAngleDeg: -28,
      straightAngleDeg: -42,
      spin: -6, // Soft backspin drop right behind blockers
      windupSec: 0.03,
      swingSec: 0.09,
      followSec: 0.12,
    },
    roll: {
      label: 'ROLL SHOT!',
      baseSpeed: 590,
      defaultAngleDeg: -28,
      crossAngleDeg: -22,
      straightAngleDeg: -34,
      spin: 30, // Heavy topspin loops over block and dives fast
      windupSec: 0.045,
      swingSec: 0.105,
      followSec: 0.15,
    },
  } as Record<
    AttackType,
    {
      label: string;
      baseSpeed: number;
      defaultAngleDeg: number;
      crossAngleDeg: number;
      straightAngleDeg: number;
      spin: number;
      windupSec: number;
      swingSec: number;
      followSec: number;
    }
  >,

  // 4 Set profiles matching Open (High), Quick (Low), Fast (Shoot), and Pipe combinations
  sets: {
    open: {
      flightTime: 1.24,
      targetNetOffset: 112,
      apexY: 148, // High lofty arc (~7.8m arcade) tuned for Phase 4 extreme jump reach
      hitY: 224,
      minVy: -740,
    },
    quick: {
      flightTime: 0.62,
      targetNetOffset: 82,
      apexY: 256, // Crisp low quick set right above net top tape (368)
      hitY: 318,
      minVy: -650,
    },
    fast: {
      flightTime: 0.76,
      targetNetOffset: 128,
      apexY: 222, // Fast flat shoot set beating middle blockers
      hitY: 256,
      minVy: -640,
    },
    pipe: {
      flightTime: 1.06,
      targetNetOffset: 236, // Beyond 3m attack line for back-row Pipe Attack!
      apexY: 172,
      hitY: 238,
      minVy: -690,
    },
  } as Record<SetStyle, { flightTime: number; targetNetOffset: number; apexY: number; hitY: number; minVy: number }>,

  // Human / AI high-low set modulation (holding W raises arc; holding S flattens/quickens)
  setHeightControl: {
    highApexLiftPx: 32,
    highFlightBonusSec: 0.14,
    lowApexDropPx: 20,
    lowFlightCutSec: 0.10,
    minSafeApexY: 96,
  },

  // 4 Serve profiles (Standing, Jump Float, Jump, Power) — high gravity-driven tosses synced with real hand contact
  serves: {
    standing: {
      label: 'SERVE!',
      tossVy: -640,
      tossVx: 14,
      idealContactTime: 0.84,
      jumpVelMult: 1.0,
      requiresJump: false,
      baseFlight: 1.18,
      spin: 10,
      isFloat: false,
    },
    float: {
      label: 'JUMP FLOAT SERVE!',
      tossVy: -740,
      tossVx: 32,
      idealContactTime: 0.72,
      jumpVelMult: 1.08,
      requiresJump: true,
      baseFlight: 1.22,
      spin: 0, // Zero spin -> erratic knuckleball flutter!
      isFloat: true,
    },
    jump: {
      label: 'JUMP SERVE!',
      tossVy: -845,
      tossVx: 48,
      idealContactTime: 0.80,
      jumpVelMult: 1.20,
      requiresJump: true,
      baseFlight: 0.90,
      spin: 26,
      isFloat: false,
    },
    power: {
      label: 'POWER SERVE!',
      tossVy: -925,
      tossVx: 56,
      idealContactTime: 0.87,
      jumpVelMult: 1.30,
      requiresJump: true,
      baseFlight: 0.76,
      spin: 36,
      isFloat: false,
    },
  } as Record<
    ServeType,
    {
      label: string;
      tossVy: number;
      tossVx: number;
      idealContactTime: number;
      jumpVelMult: number;
      requiresJump: boolean;
      baseFlight: number;
      spin: number;
      isFloat: boolean;
    }
  >,

  // Skill-Enhanced Serve modifiers (when K skill is armed/active on serve)
  serveSkillBonus: {
    flightTimeScale: 0.84, // ~19% faster ball velocity across the net
    extraSpin: 16,
    tossHeightBoost: 1.04,
  },

  // Block rebound & timing parameters (dimensions live in HITBOX.block)
  block: {
    activeDuration: 0.38,
    perfectHeightWindow: 34, // Hand top near/above ball center
    perfectVyWindow: 230, // Jumping near apex into the strike
    perfectReboundVx: 440,
    perfectReboundVy: 270,
    pressStuffVxBoost: 1.09, // Directional forward/up press block increases stuff rebound
    pressStuffVyBoost: 1.16,
    normalSlowdownFactor: 0.44, // Soft one-touch dampens spike speed
    normalDeflectVy: -420,
    normalDeflectVx: 140,
    softBlockUpwardVy: -485, // Controlled high One-Touch pop onto defending side
    softBlockOwnSideVxBase: 112,
    softBlockSpeedTransfer: 0.12,
    heavySpikeSpeedThreshold: 1320, // 218+ km/h spikes cause heavy recoil on late falling blocks
    recoilDeflectVy: -460,
    recoilDeflectVxBase: 168,
    recoilSpeedTransfer: 0.21,
    // Phase 1: Net Block Break tuning (overwhelming spike impact pierces through block hands)
    breakBaseIntegrity: 1120,
    breakImpactSpeedRef: 1120,
    breakPierceRetentionMin: 0.75,
    breakPierceRetentionMax: 0.85,
    breakPierceMinForwardSpeed: 420,
    breakDeflectVyScale: 0.82,
    breakShieldDamageFraction: 0.35,
    breakBlockerPushPx: 26,
    breakBlockerKnockbackVx: 245,
  },

  // Phase 1+: Team Guard Shield (team-wide defensive durability separate from individual stamina)
  teamShield: {
    baseMax: 145,
    defenseStatScale: 0.9, // Scales team max shield from average roster defense stat
    receiveSpeedRef: 800,
    baseReceiveDrain: 42, // 2-3 hard spikes (or 1 high-pierce S/S+/SS spike) shatter Guard Shield
    attackWeight: 0.68,
    defenseMitigationScale: 0.72,
    minDrainPerReceive: 8,
    maxDrainPerReceive: 65,
    skillMaxDrainMult: 1.2, // Up to 78 cap when attacker brings shield-pierce skill buffs
    gradeDrainMult: {
      PERFECT: 0.50,
      GOOD: 0.80,
      NORMAL: 1.05,
      BAD: 1.25,
    } as Record<TimingGrade, number>,
    breakTriggerCooldownSec: 0.45,
    chanceBallMinShieldRatio: 0.5,
    chanceBallBaseChance: 0.28,
    chanceBallPerfectBonusChance: 0.26,
    chanceBallCounterPowerMult: 1.12,
    chanceBallExtraArcSec: 0.16,
    shieldBreakStaggerSec: 0.46,
    shieldBreakKnockbackVx: 160,
    shieldBreakDisplaySec: 1.35,
    winnerPointRestoreRatio: 0.16,
    loserPointRestoreRatio: 0.45,
    loserBrokenRestoreRatio: 0.50,
    breakTiers: {
      tier1: {
        recoilMinM: 4.0,
        recoilMaxM: 6.2,
        minBackwardPushPx: 68,
        extraArcSec: 0.26,
        knockbackVx: 70,
        staggerSec: 0.18,
        discouragedReceiver: 6,
        discouragedTeam: 0,
        hitstopSec: 0.035,
        trauma: 0.20,
        callout: 'SHIELD BREAK!',
      },
      tier2: {
        recoilMinM: 5.8,
        recoilMaxM: 7.6,
        minBackwardPushPx: 132,
        extraArcSec: 0.14,
        knockbackVx: 115,
        staggerSec: 0.30,
        discouragedReceiver: 14,
        discouragedTeam: 5,
        hitstopSec: 0.050,
        trauma: 0.32,
        callout: 'GUARD SHATTERED!',
      },
      tier3: {
        knockbackVx: 160,
        staggerSec: 0.46,
        discouragedReceiver: 26,
        discouragedTeam: 10,
        hitstopSec: 0.065,
        trauma: 0.44,
        callout: 'GUARD COLLAPSE!',
      },
    },
  },

  // Action cooldown, dive lunge & arc parameters (all hitboxes live in HITBOX)
  actions: {
    cooldown: 0.21,
    intentWindowSec: 0.15, // Grounded action active window tested in substeps
    diveLungeSpeed: 420, // Physical horizontal burst (strictly capped, no teleport)
    diveStaminaCost: 12,
    diveDuration: 0.34,
    humanDiveTriggerMaxDist: 112, // Max horizontal distance for emergency dive lunge on J
    humanDiveMinDistFromPlatform: 6,
    diveSaveArcTime: 1.32, // High emergency dive pop buying teammates recovery time
    diveSaveMinVy: -720,
    diveSaveMaxVy: -595,
    receiveArcTime: 1.16,
    receiveMinVy: -690,
    receiveMaxVy: -520,
    heavyDigSpeedThreshold: 1050, // ~174+ km/h incoming spike triggers heavy dig shock absorption
    heavyDigExtraArcSec: 0.16,
    heavyDigRecoilMaxPx: 42,
    perfectVyThreshold: 135,
    goodVyThreshold: 265,
    servePerfectWindow: 0.085,
    serveGoodWindow: 0.17,
  },

  // Team home formation X positions
  formation: {
    left: {
      WS: 245, // Hana (back-left wing spiker / pipe attacker)
      S: 448, // Mio (mid-front setter)
      MB: 552, // Rin (near-net middle blocker / quick attacker)
    },
    right: {
      WS: 1035, // Sora
      S: 832, // Yuki
      MB: 728, // Kaya
    },
  },

  // Volleyball Tactical AI presets (Fairness enforced: speedMultiplier <= 1.0, reactionDelay > 0, predictionErrorPx > 0)
  ai: {
    minTeammateSpacing: 86, // Anti-stacking separation: no two teammates converge to same X
    reservationTimeoutSec: 0.85,
    emergencyOverrideTimeSec: 0.44,
    separationRadiusPx: 74,
    separationHysteresisPx: 14,
    setterOptimalNetOffset: 126,
    setterReachMarginSec: 0.14,
    difficulties: {
      easy: {
        label: 'Dễ',
        reactionDelay: 0.24,
        speedMultiplier: 0.8,
        predictionErrorPx: 18, // Strictly <= 25px (never exceeds hitbox radius)
        spikePowerFactor: 0.8,
        blockChance: 0.36,
        blockReadAccuracy: 0.38,
        diveChance: 0.86,
        mistakeRate: 0.24, // Affects contact quality/grade only, never deliberate whiff
        gapExploitSkill: 0.22,
        perfectTimingChance: 0.16,
        goodTimingChance: 0.48,
        attackVarietyChance: 0.3,
        jumpServeChance: 0.14,
        floatServeChance: 0.2,
        aiServeDelay: 0.84,
      },
      normal: {
        label: 'Vừa',
        reactionDelay: 0.12,
        speedMultiplier: 0.93,
        predictionErrorPx: 8,
        spikePowerFactor: 0.94,
        blockChance: 0.68,
        blockReadAccuracy: 0.7,
        diveChance: 0.96,
        mistakeRate: 0.09,
        gapExploitSkill: 0.68,
        perfectTimingChance: 0.4,
        goodTimingChance: 0.78,
        attackVarietyChance: 0.7,
        jumpServeChance: 0.38,
        floatServeChance: 0.28,
        aiServeDelay: 0.62,
      },
      hard: {
        label: 'Khó',
        reactionDelay: 0.05,
        speedMultiplier: 1.0, // Strictly obeys character physical speed limit — no cheating!
        predictionErrorPx: 2,
        spikePowerFactor: 1.0,
        blockChance: 0.88,
        blockReadAccuracy: 0.92,
        diveChance: 1.0,
        mistakeRate: 0.02,
        gapExploitSkill: 0.96,
        perfectTimingChance: 0.66,
        goodTimingChance: 0.92,
        attackVarietyChance: 0.92,
        jumpServeChance: 0.56,
        floatServeChance: 0.32,
        aiServeDelay: 0.46,
      },
    } as Record<
      Difficulty,
      {
        label: string;
        reactionDelay: number;
        speedMultiplier: number;
        predictionErrorPx: number;
        spikePowerFactor: number;
        blockChance: number;
        blockReadAccuracy: number;
        diveChance: number;
        mistakeRate: number;
        gapExploitSkill: number;
        perfectTimingChance: number;
        goodTimingChance: number;
        attackVarietyChance: number;
        jumpServeChance: number;
        floatServeChance: number;
        aiServeDelay: number;
      }
    >,
    teammate: {
      reactionDelay: 0.08,
      speedMultiplier: 0.96,
      predictionErrorPx: 5,
      spikePowerFactor: 0.96,
      blockChance: 0.74,
      blockReadAccuracy: 0.78,
      diveChance: 0.96,
      mistakeRate: 0.05,
      gapExploitSkill: 0.78,
      perfectTimingChance: 0.48,
      goodTimingChance: 0.84,
      attackVarietyChance: 0.76,
      jumpServeChance: 0.35,
      floatServeChance: 0.25,
      aiServeDelay: 0.58,
      humanYieldRadius: 158,
    },
  },

  // Locked anime art style palette & proportions
  art: {
    outlineColor: '#3A2A2A',
    outlineWidth: 2.8,
    thinOutlineWidth: 1.8,
    hairSpringStiffness: 95,
    hairSpringDamping: 8.5,
    hairChainNodes: 4,
    hairChainStiffnessRatio: 0.84,
    hairChainDampingRatio: 0.88,
    blinkIntervalMin: 2.0,
    blinkIntervalMax: 4.8,
    blinkDuration: 0.13,
  },

  // Game feel: hit-stop, micro slow-motion, camera tracking, zoom, replay, shake, particles
  juice: {
    perfectHitstopSec: 0.068, // 68ms crisp anime hit-stop on Perfect hits (skills go higher up to ~0.12s)
    perfectBlockHitstopSec: 0.062,
    specialSlowMoDuration: 0.34, // Dramatic slow motion on Perfect Spike / Skill Spike / Power Serve
    specialSlowMoScale: 0.38,
    cameraFollowStrength: 5.2,
    cameraZoomStrength: 6.4,
    cameraMaxPanX: 38,
    cameraMaxPanY: 16,
    cameraActionZoom: 1.055,
    cameraSpikeZoom: 1.115, // Smooth zoom-in on important spikes / skills / match-point hits
    cameraReplayZoom: 1.09,
    shakeDecay: 4.9, // Trauma decays smoothly over ~0.20s
    shakeMaxOffset: 13,
    perfectShakeTrauma: 0.72,
    goodSpikeShakeTrauma: 0.36,
    blockShakeTrauma: 0.56,
    floorSlamShakeTrauma: 0.32,
    speedLineDuration: 0.34,
    speedLineMinBallSpeed: 740,
    particlePoolSize: 360,
    trailLength: 20,
    extremeTrailSpeedThreshold: 1120, // ~186+ km/h spikes expand trail width & core intensity
    sonicMachConeSpeedThreshold: 1280, // ~212+ km/h spikes form a leading-edge Sonic Mach Cone chevron
    ballAeroStretchThreshold: 950, // ~158+ km/h spikes apply velocity-aligned aerodynamic squash & stretch
    ballAeroMaxStretch: 0.22,
    heavyFloorSlamSpeedThreshold: 1120,
    floorSlam: {
      normalMaxSpeed: 1120,
      heavyMaxSpeed: 1380,
      hitstopSec: {
        normal: 0.045,
        heavy: 0.072,
        skill: 0.095,
      },
      cameraRollDeg: {
        normal: 0,
        heavy: 1.35,
        skill: 2.3,
      },
      rollRecoverSec: 0.35,
      zoomPunch: {
        normal: 0.012,
        heavy: 0.036,
        skill: 0.056,
      },
    },
    replayBufferFrames: 90,
    replayClipFrames: 54,
    replaySpeed: 0.56,
    pointWipeDuration: 0.34,
    specialBannerDuration: 1.45,
    shoeSqueakCooldown: 0.24,
  },

  // Phase 2C: Heavy/skill spikes travel straight before net / above speed threshold
  powerSpikeStraight: true,

  // Centralized VFX quality presets & default tuning values (used by EffectsManager & F3 Playground)
  vfx: {
    defaultPreset: 'high' as const,
    showLandingCueRing: true,
    presets: {
      low: {
        label: 'Low',
        particleCountScale: 0.5,
        glowPassEnabled: false,
        glowScale: 0.35,
        secondaryLayerEnabled: false,
        maxActiveParticles: 140,
        trailLengthScale: 0.65,
        afterimageCap: 1,
      },
      medium: {
        label: 'Medium',
        particleCountScale: 0.8,
        glowPassEnabled: true,
        glowScale: 0.8,
        secondaryLayerEnabled: true,
        maxActiveParticles: 240,
        trailLengthScale: 0.85,
        afterimageCap: 3,
      },
      high: {
        label: 'High',
        particleCountScale: 1.0,
        glowPassEnabled: true,
        glowScale: 1.0,
        secondaryLayerEnabled: true,
        maxActiveParticles: 360,
        trailLengthScale: 1.0,
        afterimageCap: 4,
      },
    },
    // Board 02: Base Speed Ribbon velocity thresholds (px/s) & geometry scales
    speedRibbons: {
      minVisibleSpeedPx: 210,
      medSpeedPx: 540,
      fastSpeedPx: 820,
      peakSpeedPx: 1080,
      straightSpikeWidthScale: 1.05,
      curvedPassWidthScale: 0.72,
      tierLengthRatio: {
        low: 0.45,
        med: 0.68,
        fast: 0.88,
        peak: 1.0,
      },
      tierWidthRatio: {
        low: 0.64,
        med: 0.82,
        fast: 0.96,
        peak: 1.12,
      },
    },
    // Boards 04-06: Bespoke 27-character impact sizing & particle burst budgets by rank
    characterImpacts: {
      radiusScaleByRank: {
        C: 0.72,
        B: 0.84,
        A: 0.96,
        S: 1.08,
        'S+': 1.2,
        SS: 1.28,
      },
      lifeSecByRank: {
        C: 0.2,
        B: 0.22,
        A: 0.25,
        S: 0.28,
        'S+': 0.32,
        SS: 0.34,
      },
      particleCountByRank: {
        C: 3,
        B: 4,
        A: 5,
        S: 6,
        'S+': 7,
        SS: 8,
      },
    },
    // Board 07: Exclusive skill world overlays & SS 3-4 frame Impact Frame timing
    exclusiveOverlays: {
      ssImpactFrameCount: 4, // 4 frames @ 60Hz (~66ms) for NC_Nhan Crimson Invert & CN_Nghiem Prism Glitch
      altitudeLineLifeSec: 0.92,
      polarisHexLifeSec: 0.75,
      sweetSpotLifeSec: 1.15,
      kittenDumpGhostLifeSec: 0.28,
      silentPressureLifeSec: 0.56,
    },
  },

  // Strict Character System balance bounds (enforced by validateCharacterBalance)
  characterBalance: {
    baseMinStat: 55,
    baseMaxStat: 95,
    ssBaseMaxStat: 98,
    runtimeMaxStat: 115,
    ssRuntimeMaxStat: 120,
    weakeningMinStat: 45,
    minStat: 55,
    maxStat: 95,
    baselineStat: 80, // Attribute value corresponding to 1.00x baseline
    maxTotalStatBudget: 640, // Sum of all 8 base attributes must never exceed 640
    minTotalStatBudget: 560,
    runtimeMaxTotalStatBudget: 920,
    runtimeMinTotalStatBudget: 360,
  },

  // Role mechanical bonuses (WS / S / MB)
  roles: {
    WS: {
      code: 'WS',
      label: 'Chủ công',
      englishName: 'Wing Spiker',
      summary: 'Tấn công biên & hàng sau uy lực, linh hoạt đa hướng.',
      attackBonus: 1.06,
      defenseBonus: 1.0,
      setPrecisionBonus: 1.0,
      setReachBonus: 1.0,
      blockHeightBonus: 1.0,
      blockWidthBonus: 1.0,
      quickWindupScale: 1.0,
    },
    S: {
      code: 'S',
      label: 'Chuyền hai',
      englishName: 'Setter',
      summary: 'Chuyền bóng chuẩn xác, điều phối Quick / Fast / Pipe mượt mà.',
      attackBonus: 0.96,
      defenseBonus: 1.05,
      setPrecisionBonus: 1.18,
      setReachBonus: 1.16,
      blockHeightBonus: 0.98,
      blockWidthBonus: 1.0,
      quickWindupScale: 0.94,
    },
    MB: {
      code: 'MB',
      label: 'Phụ công',
      englishName: 'Middle Blocker',
      summary: 'Chắn bóng tầm cao trên lưới và phản công Đập Nhanh chớp nhoáng.',
      attackBonus: 1.02,
      defenseBonus: 1.0,
      setPrecisionBonus: 0.98,
      setReachBonus: 1.0,
      blockHeightBonus: 1.14,
      blockWidthBonus: 1.12,
      quickWindupScale: 0.85,
    },
  },

  // Real-time Stamina economy during rallies
  stamina: {
    baseMax: 100,
    sprintDrainPerSec: 6.5,
    jumpCost: 8.5,
    spikeCost: 11.0,
    blockCost: 9.0,
    receiveCost: 4.5,
    setCost: 4.0,
    idleRegenPerSec: 12.5,
    moveRegenPerSec: 4.5,
    betweenRallyRestore: 38,
    fatigueThresholdRatio: 0.28, // Below 28% stamina, speed & jump dip gently
    maxFatiguePenalty: 0.14, // Max -14% speed/jump when completely exhausted
  },

  // Unique Skill gameplay effect multipliers
  skills: {
    crimsonImpactSpeedBonus: 1.26,
    crimsonImpactSpinBonus: 14,
    scarletMeteorSpeedBonus: 1.24,
    scarletMeteorSpinBonus: 16,
    scarletMeteorAngleBonusDeg: 6,
    blueTempoFlightScale: 0.78,
    blueTempoTeamSpeedBonus: 1.14,
    blueTempoTeamWindowBonus: 1.25,
    blueTempoBuffDuration: 2.2,
    frostOrchestratorFlightScale: 0.84,
    frostOrchestratorTeamSpeedBonus: 1.12,
    frostOrchestratorBuffDuration: 2.4,
    shadowWallJumpBonus: 1.12,
    shadowWallHeightBonus: 1.38,
    shadowWallWidthBonus: 1.3,
    shadowWallPerfectWindowBonus: 1.35,
    ironAegisJumpBonus: 1.1,
    ironAegisHeightBonus: 1.34,
    ironAegisWidthBonus: 1.28,
    ironAegisReboundBonus: 1.22,
    perfectHitCooldownRefundSec: 1.1,
  },

  // Plain per-skill acting timeline & hit-feel configuration
  skillActing: {
    crimson_impact: {
      windup: 0.17,
      hitTime: 0.17,
      hitstop: 0.105,
      shake: 0.78,
      push: 18,
      recovery: 0.18,
      poses: ['spike_windup', 'skill_impact', 'spike_follow'],
    },
    scarlet_meteor: {
      windup: 0.19,
      hitTime: 0.19,
      hitstop: 0.118,
      shake: 0.88,
      push: 22,
      recovery: 0.2,
      poses: ['spike_windup', 'skill_impact', 'spike_power'],
    },
    blue_tempo: {
      windup: 0.13,
      hitTime: 0.13,
      hitstop: 0.068,
      shake: 0.44,
      push: 10,
      recovery: 0.15,
      poses: ['set', 'skill_tempo', 'idle'],
    },
    frost_orchestrator: {
      windup: 0.14,
      hitTime: 0.14,
      hitstop: 0.074,
      shake: 0.48,
      push: 11,
      recovery: 0.16,
      poses: ['set', 'skill_tempo', 'idle'],
    },
    shadow_wall: {
      windup: 0.15,
      hitTime: 0.15,
      hitstop: 0.095,
      shake: 0.68,
      push: 16,
      recovery: 0.18,
      poses: ['jump', 'skill_wall', 'block'],
    },
    iron_aegis: {
      windup: 0.16,
      hitTime: 0.16,
      hitstop: 0.102,
      shake: 0.74,
      push: 19,
      recovery: 0.19,
      poses: ['jump', 'skill_wall', 'block'],
    },
  } as Record<SkillId, SkillActingData>,

  // 18-action × 6-keyframe (108 poses) animation system tuning (all timing/shading knobs centralized here)
  animation: {
    // Contact-frame snap-hold & sharp execution curve for 60Hz skeletal interpolation
    contactHoldBias: 0.42, // Fraction of contact-frame interval spent locked tightly near the peak contact silhouette
    contactApproachPower: 2.35, // Sharp ease-out snap driving into contactPoseFrame (F3 or F4)
    followThroughEasePower: 1.75, // Smooth follow-through & recovery settle after contact
    defaultTransitionSec: 0.085,
    windupToSwingTransitionSec: 0.042, // Seamless airborne Windup F6 -> Swing/Power/Skill Spike F1
    tossToHitTransitionSec: 0.05, // Seamless Serve Toss F6 -> Serve Hit F1
    // 2.5D depth separation (~20% darker far limbs so overlapping poses read crisply without heavy black outlines)
    farSkinMulR: 0.74,
    farSkinMulG: 0.65,
    farSkinMulB: 0.62,
    farGarmentDarkTier: 2 as const,
    farSockDarkenFactor: 0.72,
    farShoeDarkenFactor: 0.74,
    farKneePadDarkenFactor: 0.72,
    // Airborne vertical elevation scale for F4 Reference Sheet preview (world-space physics owns match elevation)
    previewAirLiftScalePx: 1.0,
    // Floor baseline fraction inside each 6x3 reference sheet cell (matches 85% baseline in spec)
    referenceFloorBaselineRatio: 0.85,
  },
} as const;

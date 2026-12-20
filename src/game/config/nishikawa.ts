// Dedicated tuning & balance constants for Nishikawa (WS, 188cm, S+ Energize Spiker).
// Every gameplay number is isolated here so tuning never touches other characters.
// Zero runtime imports keep the config layer strictly acyclic.

export const NISHIKAWA_CONFIG = {
  // Character physical & identity constants
  id: 'nishikawa' as const,
  heightCm: 188,
  akiraReferenceHeightCm: 174,
  akiraReferenceHeightScale: 1.04,
  // Scaled proportionally to Akira (188 / 174 * 1.04 = 1.124)
  heightScale: 1.124,
  jerseyNumber: 13,

  // 1. Energize (Primary Spike Mechanism)
  energize: {
    chargeDurationSec: 1.2, // Time to charge Gauge from 0 -> 1
    minJumpHeightMult: 1.0, // Jump height multiplier at Gauge = 0
    maxJumpHeightMult: 1.25, // Jump height multiplier at Gauge = 1 (+25% peak height)
    approachSpeedMult: 1.06, // Slight forward momentum speed during Energize approach run
    maxEffectiveJumpVel: 1240, // Dedicated ceiling override so 1.25x height isn't clipped by 1150 cap
    gaugeCancelGraceSec: 0.45, // Auto-timeout after holding full charge too long if idle
    maxHoldAtFullSec: 0.9, // Allow holding full charge briefly before gentle reset
    // AI Energize decision thresholds
    aiChargeTriggerEtaSec: 1.35, // AI begins charging Energize when air intercept ETA is within this window
    aiMinGaugeToJump: 0.62, // AI prefers jumping once Gauge is high enough for 4m Thunder Spike
    aiEmergencyJumpEtaMarginSec: 0.06, // AI jumps early if ball is arriving sooner than full charge
  },

  // Contact Point height calibration (4m threshold)
  // Game floorY = 604, netTopY = 368 (236px).
  // Normal uncharged jump peak contact height for Nishikawa (JMP 94, scale 1.124) is ~376-394px.
  // High-Gauge Energize (gauge >= ~0.65..1.0) reaches ~415-465px above floorY.
  // Calibrated vertical scale: 103 px = 1.00 m -> 4.00 m = 412 px above floor (ball.y <= 192).
  contactPoint: {
    pxPerVerticalMeter: 103,
    thunderThresholdMeters: 4.0,
    thunderThresholdHeightPx: 412,
  },

  // 2. Spark (Passive — low contact point < 4m)
  spark: {
    powerBonusMult: 1.1, // +10% spike power when Contact Point < 4m
  },

  // 3. Thunder Spike (Passive — high contact point >= 4m) + Sliding Pierce
  thunderSpike: {
    powerBonusMult: 1.25, // +25% spike power when Contact Point >= 4m
    spinBonus: 26, // Extra heavy topspin on Thunder Spike
    spinMult: 1.35, // Spin multiplier on top of base spike spin
    pierceBlockSpeedRetention: 0.6, // Retains ~60% speed piercing through block instead of rebounding back
    pierceBlockMinForwardSpeed: 320, // Minimum piercing carry speed through block
    pierceBlockDeflectVyScale: 0.72, // Slight downward deflection as ball slips past blocker fingers
    receiveDegradeTiers: 1, // Degrades opponent receive quality by 1 tier (PERFECT->GOOD->NORMAL->BAD)
    slidingPiercePower: 1.0, // Generalized Dive/Slide pierce intensity (1.0 = -1 tier)
    afterimageCount: 5, // Sliding motion-blur afterimages along Thunder Spike path
  },

  // 4. Double Spike (Mid-air 2nd swing if 1st swing missed)
  doubleSpike: {
    minIntervalSec: 0.15, // Cooldown between 1st air swing and 2nd air swing
    maxAirSwings: 2, // Max swings per jump
    secondSwingLowPowerBonusMult: 1.15, // +15% power if 2nd swing hits with Contact Point < 4m
  },

  // 5. High 3rd Ball Play (Free ball / non-spike 3rd touch)
  highThirdBall: {
    apexLiftPx: 92, // Extra vertical apex lift above standard 3rd-touch clear
    minVy: -820, // Ensures high soaring loop over the net
    flightTimeBonusSec: 0.34, // Longer hang time so ball drops steeply into deep backcourt
    deepTargetOffsetFromNet: 415, // Targets deep opponent backcourt (~110px deeper than normal 275px)
    aimShiftPx: 95,
  },

  // 6. Zap Zap Trail (Cosmetic-only serve toss trail)
  zapZapTrail: {
    primaryColor: '#FFE838', // Electric yellow
    secondaryColor: '#00F0FF', // Electric cyan
    coreColor: '#FFFFFF',
    sparkCount: 4,
  },

  // 7. Topspin Feint (Tip / feint with +260% spin)
  topspinFeint: {
    // Normal tip_drop spin is -10 (backspin); +260% topspin converts & amplifies into heavy forward dip
    baseSpinMagnitude: 10,
    spinBonusPercent: 2.6, // +260%
    effectiveTopspin: 36, // Strong positive topspin (+36) causing sharp downward curve & drop
    vortexColor: '#FFE44D',
    vortexAccent: '#00E5FF',
  },

  // Visual theme colors (Male Athletic Reference: Golden-Amber Spiky Hair, Black Sleeveless Tank + Bold Gold Side Stripe, Dark Slate/White Sneakers)
  visuals: {
    hairBase: '#EFA93A',
    hairShade: '#B9721B',
    hairLight: '#FFE28A',
    jerseyBase: '#121318',
    jerseyShadow: '#08090C',
    jerseyAccent: '#E2BD6B',
    collarTrim: '#D8DCE4',
    shortsBase: '#121318',
    shortsShadow: '#08090C',
    kneePadColor: '#191B22',
    shoeBase: '#283142',
    shoeAccent: '#EEF2F8',
    wristbandColor: '#E2BD6B',
    auraPrimary: '#FFE135',
    auraSecondary: '#FFFFFF',
    auraCyanSpark: '#4DF3FF',
  },
} as const;

/**
 * Computes Nishikawa's calibrated Contact Point height in game meters from ball Y position.
 * Uses the exact same 103 px/m vertical calibration as computeContactHeightMeters() in physics.ts.
 */
export function computeNishikawaContactMeters(ballY: number, floorY: number): number {
  return Math.max(0, (floorY - ballY) / NISHIKAWA_CONFIG.contactPoint.pxPerVerticalMeter);
}

/**
 * Checks whether a contact point at `ballY` meets Nishikawa's 4m Thunder Spike threshold.
 */
export function isThunderContactHeight(ballY: number, floorY: number): boolean {
  return (
    computeNishikawaContactMeters(ballY, floorY) >=
    NISHIKAWA_CONFIG.contactPoint.thunderThresholdMeters
  );
}

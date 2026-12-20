import {
  canTriggerCharacteristicSkill,
  executeCharacteristicSkillActivation,
  getCharacteristicModifiers,
  getTeamCharacteristicModifiers,
  shouldAIActivateCharacteristicSkill,
} from './characteristics/index.ts';
import { getConditionGameplayModifiers } from './conditionSystem.ts';
import { CONFIG } from './config.ts';
import type {
  BallEntity,
  CharacterAttributes,
  CharacterData,
  MatchRulesState,
  PlayerEntity,
  SkillId,
} from './types';

// Pure Character System logic:
// - Strict attribute balance validator (prevents overpowered characters)
// - Direct 8-attribute + Role + Stamina + Unique Skill gameplay modifier computation
// - Stamina drain/regeneration economy
// - Skill activation, cooldown ticking, and tactical AI skill triggering

export const ATTRIBUTE_META: ReadonlyArray<{
  key: Exclude<keyof CharacterAttributes, 'setting'>;
  label: string;
  shortLabel: string;
  color: string;
}> = [
  { key: 'attack', label: 'Tấn công', shortLabel: 'ATK', color: '#E85D4A' },
  { key: 'defense', label: 'Phòng thủ', shortLabel: 'DEF', color: '#45A29E' },
  { key: 'jump', label: 'Bật nhảy', shortLabel: 'JMP', color: '#F5A623' },
  { key: 'speed', label: 'Tốc độ', shortLabel: 'SPD', color: '#4D8EC9' },
  { key: 'technique', label: 'Kỹ thuật', shortLabel: 'TEC', color: '#7D67C8' },
  { key: 'serve', label: 'Giao bóng', shortLabel: 'SRV', color: '#E67E22' },
  { key: 'block', label: 'Chắn bóng', shortLabel: 'BLK', color: '#3B5998' },
  { key: 'stamina', label: 'Thể lực', shortLabel: 'STA', color: '#52B788' },
];

export const EXPANDED_ATTRIBUTE_META: ReadonlyArray<{
  key: 'power' | 'jump' | 'speed' | 'technique' | 'stamina' | 'reception' | 'block' | 'serve' | 'setting';
  label: string;
  shortLabel: string;
  color: string;
}> = [
  { key: 'power', label: 'Power (Sức đập)', shortLabel: 'PWR', color: '#E85D4A' },
  { key: 'jump', label: 'Jump (Bật nhảy)', shortLabel: 'JMP', color: '#F5A623' },
  { key: 'speed', label: 'Speed (Tốc độ)', shortLabel: 'SPD', color: '#4D8EC9' },
  { key: 'technique', label: 'Technique (Kỹ thuật)', shortLabel: 'TEC', color: '#7D67C8' },
  { key: 'stamina', label: 'Stamina (Thể lực)', shortLabel: 'STA', color: '#52B788' },
  { key: 'reception', label: 'Reception (Đỡ bước 1)', shortLabel: 'RCV', color: '#45A29E' },
  { key: 'block', label: 'Block (Chắn bóng)', shortLabel: 'BLK', color: '#3B5998' },
  { key: 'serve', label: 'Serve (Giao bóng)', shortLabel: 'SRV', color: '#E67E22' },
  { key: 'setting', label: 'Setting (Chuyền hai)', shortLabel: 'SET', color: '#2F9CE8' },
];

export function getExpandedAttributes(attr: CharacterAttributes) {
  return {
    power: attr.attack,
    jump: attr.jump,
    speed: attr.speed,
    technique: attr.technique,
    stamina: attr.stamina,
    reception: attr.defense,
    block: attr.block,
    serve: attr.serve,
    setting: attr.setting ?? attr.technique,
  };
}

export interface CharacterValidationResult {
  valid: boolean;
  totalStats: number;
  errors: string[];
}

export interface GameplayModifiers {
  attackMult: number;
  attackSpinBonus: number;
  attackAngleBonusDeg: number;
  defenseReachMult: number;
  defenseErrorMult: number;
  jumpMult: number;
  speedMult: number;
  timingWindowMult: number;
  accuracyNoiseMult: number;
  setReachMult: number;
  setPrecisionMult: number;
  setFlightScale: number;
  serveSpeedMult: number;
  serveFloatMult: number;
  blockHeightMult: number;
  blockWidthMult: number;
  blockPerfectWindowMult: number;
  blockReboundMult: number;
  staminaMax: number;
  staminaDrainMult: number;
  staminaRegenMult: number;
  fatigueRatio: number; // 0 = fresh, 1 = completely exhausted
  animSpeedMult: number; // Faster speed/technique -> snappier anticipation & recovery
}

/**
 * Sums all 8 core attributes of a character for balance budget validation.
 */
export function sumCharacterAttributes(attr: CharacterAttributes): number {
  return (
    attr.attack +
    attr.defense +
    attr.jump +
    attr.speed +
    attr.technique +
    attr.serve +
    attr.block +
    attr.stamina
  );
}

/**
 * Validates that a character strictly obeys balance caps:
 * - Base BT 0 characters must have every attribute in [baseMinStat (55), baseMaxStat (95)] and total in [560, 640].
 * - Runtime upgraded characters (breakthroughLevel > 0 or specModifiers/resolvedParamOverrides)
 *   must have every attribute in [weakeningMinStat (45), runtimeMaxStat (115)] and total in [360, 920].
 */
export function validateCharacterBalance(data: CharacterData): CharacterValidationResult {
  const errors: string[] = [];
  const {
    baseMinStat,
    baseMaxStat,
    weakeningMinStat,
    runtimeMaxStat,
    minTotalStatBudget,
    maxTotalStatBudget,
    runtimeMinTotalStatBudget,
    runtimeMaxTotalStatBudget,
  } = CONFIG.characterBalance;
  const attr = data.attributes;

  const isSS = data.rarity === 'SS';
  const ssBaseMax = (CONFIG.characterBalance as any).ssBaseMaxStat ?? 98;
  const ssRuntimeMax = (CONFIG.characterBalance as any).ssRuntimeMaxStat ?? 120;

  const isRuntimeModified =
    (data.breakthroughLevel ?? 0) > 0 ||
    Boolean(data.specModifiers) ||
    Boolean(data.resolvedParamOverrides && Object.keys(data.resolvedParamOverrides).length > 0);

  const minStat = isRuntimeModified ? weakeningMinStat : baseMinStat;
  const maxStat = isRuntimeModified
    ? (isSS ? ssRuntimeMax : runtimeMaxStat)
    : (isSS ? ssBaseMax : baseMaxStat);
  const minTotal = isRuntimeModified ? runtimeMinTotalStatBudget : minTotalStatBudget;
  const maxTotal = isRuntimeModified
    ? (isSS ? 960 : runtimeMaxTotalStatBudget)
    : (isSS ? 680 : maxTotalStatBudget);

  for (const meta of ATTRIBUTE_META) {
    const val = attr[meta.key];
    if (!Number.isFinite(val)) {
      errors.push(`${data.name}: attribute '${meta.key}' must be finite`);
    } else if (val < minStat || val > maxStat) {
      errors.push(
        `${data.name}: attribute '${meta.key}' (${val}) out of balance range [${minStat}, ${maxStat}]`
      );
    }
  }

  if (attr.setting !== undefined) {
    if (!Number.isFinite(attr.setting) || attr.setting < minStat || attr.setting > maxStat) {
      errors.push(
        `${data.name}: attribute 'setting' (${attr.setting}) out of balance range [${minStat}, ${maxStat}]`
      );
    }
  }

  const totalStats = sumCharacterAttributes(attr);
  if (totalStats > maxTotal) {
    errors.push(
      `${data.name}: total attributes (${totalStats}) exceeds balance cap (${maxTotal})`
    );
  }
  if (totalStats < minTotal) {
    errors.push(
      `${data.name}: total attributes (${totalStats}) below minimum budget (${minTotal})`
    );
  }

  if (!data.skill || (!data.skill.isPassive && (data.skill.cooldownSec < 4 || data.skill.staminaCost < 10))) {
    errors.push(`${data.name}: skill cooldown/stamina cost violates balance minimums`);
  }

  return {
    valid: errors.length === 0,
    totalStats,
    errors,
  };
}

/**
 * Computes maximum stamina pool directly from the Stamina attribute.
 */
export function computeMaxStamina(data: CharacterData): number {
  const delta = (data.attributes.stamina - CONFIG.characterBalance.baselineStat) / 100;
  return Math.round(CONFIG.stamina.baseMax * (1 + delta * 0.65));
}

/**
 * Computes live gameplay multipliers derived directly from:
 * 1. All 8 character attributes (including Breakthrough + Specialization stats in [45, 115])
 * 2. Player Role (WS / S / MB)
 * 3. Current Stamina / fatigue level
 * 4. Active Characteristic, Specialization, & Psychological Condition modifiers
 */
export function getCharacterGameplayModifiers(
  player: PlayerEntity,
  teamPlayers?: readonly PlayerEntity[]
): GameplayModifiers {
  const attr = player.data.attributes;
  const base = CONFIG.characterBalance.baselineStat;
  const role = CONFIG.roles[player.data.role];
  const spec = player.data.specModifiers;

  // Normalized delta around baseline (80 -> 0.0, 95 -> +0.15, 115 -> +0.35, 45 -> -0.35)
  const dAtk = (attr.attack - base) / 100;
  const dDef = (attr.defense - base) / 100;
  const dJmp = (attr.jump - base) / 100;
  const dSpd = (attr.speed - base) / 100;
  const dTec = (attr.technique - base) / 100;
  const dSet = ((attr.setting ?? attr.technique) - base) / 100;
  const dSrv = (attr.serve - base) / 100;
  const dBlk = (attr.block - base) / 100;
  const dSta = (attr.stamina - base) / 100;

  // Stamina fatigue penalty when stamina dips below threshold
  const staminaRatio = player.maxStamina > 0 ? Math.max(0, player.stamina / player.maxStamina) : 1;
  const thresh = CONFIG.stamina.fatigueThresholdRatio;
  const fatigueRatio = staminaRatio < thresh ? Math.min(1, (thresh - staminaRatio) / thresh) : 0;
  const fatigueMult = 1 - fatigueRatio * CONFIG.stamina.maxFatiguePenalty;

  const hasTempoBuff = player.teamTempoBuffTimer > 0;

  let attackMult = (1 + dAtk * 0.95) * role.attackBonus;
  let attackSpinBonus = dAtk * 18;
  const attackAngleBonusDeg = 0;

  const setFlightScale = 1.0;
  let timingWindowMult = 1 + dTec * 1.25;
  let accuracyNoiseMult = Math.max(0.45, 1 - dTec * 1.55);

  let jumpMult = (1 + dJmp * 0.68) * fatigueMult;
  let speedMult = (1 + dSpd * 0.85) * fatigueMult;

  let blockHeightMult = 1.0;
  let blockWidthMult = 1.0;
  const blockPerfectWindowMult = 1 + dBlk * 0.9;
  let blockReboundMult = 1 + dBlk * 0.65;

  // Apply Setter / Team Tempo teammate buff on next attack
  if (hasTempoBuff) {
    attackMult *= CONFIG.skills.blueTempoTeamSpeedBonus;
    timingWindowMult *= CONFIG.skills.blueTempoTeamWindowBonus;
    accuracyNoiseMult *= 0.65;
  }

  // Merge data-driven Characteristic baseline modifiers
  const charMods = getCharacteristicModifiers(player);
  attackMult *= charMods.attackMult;
  attackSpinBonus += charMods.spinBonus;
  jumpMult *= charMods.jumpMult;
  speedMult *= charMods.speedMult;
  timingWindowMult *= charMods.timingWindowMult;
  blockHeightMult *= charMods.blockHeightMult;
  blockWidthMult *= charMods.blockWidthMult;
  blockReboundMult *= charMods.blockReboundMult;

  let defenseErrorMult = ((1 - dDef * 1.45) / role.defenseBonus) * charMods.defenseErrorMult;

  // Merge Phase 4 Specialization gameplay modifiers
  if (spec) {
    if (spec.attackPowerBonus) {
      attackMult *= 1 + spec.attackPowerBonus;
    }
    if (spec.frontRowAttackPowerPenalty || spec.backRowAttackPowerBonus) {
      const distFromNet = Math.abs(player.x - CONFIG.court.netX);
      const isBackRow = distFromNet >= CONFIG.court.attackLineOffset - 16;
      if (isBackRow && spec.backRowAttackPowerBonus) {
        attackMult *= 1 + spec.backRowAttackPowerBonus;
      } else if (!isBackRow && spec.frontRowAttackPowerPenalty) {
        attackMult *= Math.max(0.75, 1 - spec.frontRowAttackPowerPenalty);
      }
    }
    if (spec.blockReachBonus) {
      blockHeightMult *= 1 + spec.blockReachBonus;
      blockWidthMult *= 1 + spec.blockReachBonus * 0.75;
    }
    if (spec.receiveWindowBonus) {
      timingWindowMult *= 1 + spec.receiveWindowBonus;
      defenseErrorMult *= Math.max(0.7, 1 - spec.receiveWindowBonus);
    }
  }

  if (teamPlayers && teamPlayers.length > 0) {
    const teamMods = getTeamCharacteristicModifiers(teamPlayers, player.data.team);
    attackMult *= teamMods.attackMult;
    jumpMult *= teamMods.jumpMult;
    speedMult *= teamMods.speedMult;
    defenseErrorMult *= teamMods.defenseErrorMult;
    timingWindowMult *= teamMods.timingWindowMult;
  }

  // Merge psychological Condition state modifiers across all 8 stats (neutral = 1.0 everywhere)
  const condMods = getConditionGameplayModifiers(player.condition?.kind);
  attackMult *= condMods.attackMult;
  attackSpinBonus += condMods.attackSpinBonus;
  // Phase 4 Unique Node (Aoi): ignore Worked Up jump penalty when ignoreWorkedUpJumpPenalty is active
  const effectiveCondJumpMult =
    player.condition?.kind === 'worked_up' && spec?.ignoreWorkedUpJumpPenalty
      ? Math.max(1.0, condMods.jumpMult)
      : condMods.jumpMult;
  jumpMult *= effectiveCondJumpMult;
  speedMult *= condMods.speedMult;
  timingWindowMult *= condMods.timingWindowMult;
  accuracyNoiseMult *= condMods.accuracyNoiseMult;
  defenseErrorMult *= condMods.defenseErrorMult;
  blockReboundMult *= condMods.blockReboundMult;

  const specSetPrecisionMult = 1 + (spec?.setPrecisionBonus ?? 0);
  const specServeSpeedMult = 1 + (spec?.servePowerBonus ?? 0);
  const specStaminaDrainScale = Math.max(0.7, 1 - (spec?.staminaCostSaveBonus ?? 0));

  return {
    attackMult,
    attackSpinBonus,
    attackAngleBonusDeg,
    defenseReachMult: 1.0, // Hitbox size never inflates from stats — DEF improves accuracy instead
    defenseErrorMult: Math.max(0.45, defenseErrorMult),
    jumpMult,
    speedMult,
    timingWindowMult,
    accuracyNoiseMult,
    setReachMult: 1.0, // Hitbox size never inflates from stats — TEC/SET improve timing/precision
    setPrecisionMult:
      (1 + dSet * 0.55) * role.setPrecisionBonus * condMods.setPrecisionMult * specSetPrecisionMult,
    setFlightScale,
    serveSpeedMult:
      (1 + dSrv * 0.72) * charMods.serveSpeedMult * condMods.serveSpeedMult * specServeSpeedMult,
    serveFloatMult: (1 + dSrv * 0.85) * charMods.serveFloatMult,
    blockHeightMult,
    blockWidthMult,
    blockPerfectWindowMult: blockPerfectWindowMult * condMods.blockPerfectWindowMult,
    blockReboundMult,
    staminaMax: computeMaxStamina(player.data),
    staminaDrainMult: Math.max(
      0.5,
      (1 - dSta * 0.95) * condMods.staminaDrainMult * specStaminaDrainScale
    ),
    staminaRegenMult: (1 + dSta * 1.15) * condMods.staminaRegenMult,
    fatigueRatio,
    animSpeedMult: Math.max(0.82, Math.min(1.24, 1 + (dSpd + dTec) * 0.45)),
  };
}

/**
 * Checks whether a player can currently activate their unique skill.
 */
export function canActivateSkill(player: PlayerEntity): boolean {
  return canTriggerCharacteristicSkill(player);
}

/**
 * Activates a Characteristic skill (stance switch like Celeste or rally toggle like Rin/Kaya/Kuroe).
 */
export function activatePlayerSkill(player: PlayerEntity): boolean {
  if (!canActivateSkill(player)) return false;

  const mods = getCharacterGameplayModifiers(player);
  const result = executeCharacteristicSkillActivation(player);
  if (!result.activated) return false;

  if (result.staminaCost > 0) {
    player.stamina = Math.max(0, player.stamina - result.staminaCost * mods.staminaDrainMult);
  }

  player.skillActiveTimer = result.mode === 'rally' ? 0.65 : 0.35;
  player.actionAnimKind = 'skill';
  player.actionAnimPhase = 'execution';
  player.actionAnimTimer = 0.24 / mods.animSpeedMult;
  player.lockedPose = player.data.skill.poseName;
  player.animLockTimer = Math.max(player.animLockTimer, 0.24 / mods.animSpeedMult);
  player.rig.skillAuraIntensity = 1.0;

  return true;
}

/**
 * Consumes an armed one-shot skill (Crimson Impact, Scarlet Meteor, Blue Tempo, Frost Orchestrator)
 * at the instant its matching contact occurs. Returns the consumed SkillId if active.
 */
export function consumeArmedSkill(
  player: PlayerEntity,
  expectedTrigger: 'spike' | 'set'
): SkillId | null {
  if (!player.skillArmed || player.data.skill.trigger !== expectedTrigger) {
    return null;
  }
  const id = player.data.skill.id;
  player.skillArmed = false;
  player.skillActiveTimer = Math.min(player.skillActiveTimer, 0.35); // Brief visual afterglow
  return id;
}

/**
 * Consumes an armed or active skill during a Skill-Enhanced Serve contact.
 */
export function consumeSkillForServe(player: PlayerEntity): SkillId | null {
  if (!player.skillArmed && player.skillActiveTimer <= 0.02) {
    return null;
  }
  const id = player.data.skill.id;
  player.skillArmed = false;
  player.skillActiveTimer = Math.min(Math.max(player.skillActiveTimer, 0), 0.38);
  return id;
}

/**
 * Consumes stamina for discrete physical actions (jump, spike, block, receive, set, dive).
 */
export function consumeActionStamina(
  player: PlayerEntity,
  action: 'jump' | 'spike' | 'block' | 'receive' | 'set' | 'dive'
): void {
  const mods = getCharacterGameplayModifiers(player);
  const charMods = getCharacteristicModifiers(player);
  const tempoMult =
    action === 'spike' && typeof player.charState?.flags.tempoStaminaMult === 'number'
      ? player.charState.flags.tempoStaminaMult
      : 1;
  const baseCost =
    action === 'jump'
      ? CONFIG.stamina.jumpCost
      : action === 'spike'
        ? CONFIG.stamina.spikeCost
        : action === 'block'
          ? CONFIG.stamina.blockCost
          : action === 'receive'
            ? CONFIG.stamina.receiveCost
            : action === 'dive'
              ? CONFIG.actions.diveStaminaCost
              : CONFIG.stamina.setCost;

  player.stamina = Math.max(
    0,
    player.stamina - baseCost * mods.staminaDrainMult * charMods.staminaCostMult * tempoMult
  );
}

/**
 * Updates per-frame stamina drain/regen and skill/buff timers.
 */
export function tickCharacterTimersAndStamina(
  player: PlayerEntity,
  dt: number,
  isRallyActive: boolean
): void {
  if (player.skillCooldown > 0) {
    player.skillCooldown = Math.max(0, player.skillCooldown - dt);
  }
  if (player.skillActiveTimer > 0) {
    player.skillActiveTimer = Math.max(0, player.skillActiveTimer - dt);
    if (player.skillActiveTimer <= 0) {
      player.skillArmed = false;
    }
  }
  if (player.teamTempoBuffTimer > 0) {
    player.teamTempoBuffTimer = Math.max(0, player.teamTempoBuffTimer - dt);
  }

  const mods = getCharacterGameplayModifiers(player);

  // Stamina drain while sprinting fast; regenerate when standing or jogging gently
  if (isRallyActive) {
    const absVx = Math.abs(player.vx);
    if (player.grounded && absVx > 240) {
      player.stamina = Math.max(
        0,
        player.stamina - CONFIG.stamina.sprintDrainPerSec * mods.staminaDrainMult * dt
      );
    } else if (player.grounded) {
      const rate = absVx < 40 ? CONFIG.stamina.idleRegenPerSec : CONFIG.stamina.moveRegenPerSec;
      player.stamina = Math.min(player.maxStamina, player.stamina + rate * mods.staminaRegenMult * dt);
    }
  } else {
    // Fast breath recovery during serve setup & point pauses
    player.stamina = Math.min(
      player.maxStamina,
      player.stamina + CONFIG.stamina.idleRegenPerSec * 1.4 * mods.staminaRegenMult * dt
    );
  }

  // Update visual aura and fatigue cues on rig (strictly visual)
  const charMods = getCharacteristicModifiers(player);
  let targetAura = player.skillActiveTimer > 0 || player.skillArmed ? 1 : player.teamTempoBuffTimer > 0 ? 0.55 : 0;
  if (charMods.auraIntensityFloor > 0) {
    targetAura = Math.max(targetAura, charMods.auraIntensityFloor);
  }
  player.rig.skillAuraIntensity += (targetAura - player.rig.skillAuraIntensity) * Math.min(1, dt * 9);
  player.rig.fatigueVisual = mods.fatigueRatio;
}

/**
 * Restores stamina chunk between rallies so matches stay energetic yet reward high-Stamina players.
 */
export function restoreBetweenRallyStamina(player: PlayerEntity): void {
  const mods = getCharacterGameplayModifiers(player);
  player.stamina = Math.min(
    player.maxStamina,
    player.stamina + CONFIG.stamina.betweenRallyRestore * mods.staminaRegenMult
  );
  player.teamTempoBuffTimer = 0;
}

/**
 * Decides whether an AI player should tactically trigger their unique skill right now.
 */
export function shouldAIActivateSkill(
  player: PlayerEntity,
  ball: BallEntity,
  rules: MatchRulesState,
  aiActionType: 'RECEIVE' | 'DIVE' | 'SET' | 'SPIKE' | 'BLOCK' | null
): boolean {
  if (!canActivateSkill(player)) return false;
  return shouldAIActivateCharacteristicSkill(player, ball, rules, aiActionType);
}

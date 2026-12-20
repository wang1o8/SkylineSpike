import { useEffect, useRef, useState } from 'react';
import { CONDITION_META } from '../game/conditionSystem';
import {
  MATCH_HUD_LABELS,
  normalizeInMatchText,
} from '../game/labels.en';
import type { RevealDebugLayers } from '../game/gachaRevealConfig';
import type { QuickEmoteId } from '../game/multiplayer/protocol';
import type {
  CharacterRarity,
  CourtThemeId,
  HudSnapshot,
  SkillId,
  VfxQualityPreset,
  VfxSettings,
} from '../game/types';
import { CharacterPortrait } from './CharacterPortrait';
import { MangaButton, MangaCard, MangaProgressBar, MangaTag } from './ui';

export interface DebugSafeInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface StoryHudEpisodeMeta {
  chapterNumber?: number;
  coachTip?: string;
  stageModifiers?: ReadonlyArray<{ id: string; label: string }>;
}

export interface MatchHudProps {
  hud: HudSnapshot;
  activeStoryEpisode?: StoryHudEpisodeMeta | null;
  storyStageHintVisible?: boolean;
  touchControlsActive?: boolean;
  isTouchDevice?: boolean;
  showTouchDebug?: boolean;
  viewportSize?: { width: number; height: number };
  uiScale?: number;
  safeInsets?: DebugSafeInsets;
  gachaDebugLayers?: RevealDebugLayers;
  onPause: () => void;
  onToggleMute?: () => void;
  onToggleDebugCollapse?: () => void;
  onCloseDebug?: () => void;
  onChangeHitboxScale?: (scale: number) => void;
  onChangeHitLeniency?: (px: number) => void;
  onChangeHitstopScale?: (scale: number) => void;
  onChangeShakeScale?: (scale: number) => void;
  onSelectSkillPreview?: (skillId: SkillId | null, charId?: string) => void;
  onToggleSkillPreviewLoop?: (loop: boolean) => void;
  onChangeSkillPreviewSpeed?: (scale: number) => void;
  onChangeVfxQuality?: (preset: VfxQualityPreset) => void;
  onChangeVfxSettings?: (patch: Partial<VfxSettings>) => void;
  onTriggerGeneralVfxTest?: (
    kind: 'spike_perfect' | 'spike_slam' | 'float_serve' | 'dive_floor'
  ) => void;
  onSelectCourtTheme?: (themeId: CourtThemeId) => void;
  onToggleCourtLayer?: (layer: 'farSky' | 'interior' | 'beams') => void;
  onTriggerCrowdCheer?: () => void;
  onPreviewGachaRarity?: (rarity: CharacterRarity) => void;
  onToggleGachaDebugLayer?: (layer: keyof RevealDebugLayers) => void;
  onReplaySkillPreview?: () => void;
  onResetHitboxDebug?: () => void;
  onTriggerSkill?: () => void;
  onSkipTutorial?: () => void;
  onOpenTouchOnboarding?: () => void;
  onOpenPhotoMode?: () => void;
  onSendOnlineEmote?: (emote: QuickEmoteId) => void;
  onLeaveSpectator?: () => void;
  onOnlineLeaveRoom?: () => void;
}

const BALL_SPEED_PEAK_HOLD_MS = 1000;
const BALL_SPEED_THROTTLE_MS = 100;

export function MatchHud({
  hud,
  activeStoryEpisode,
  storyStageHintVisible,
  onPause,
  onSkipTutorial,
  onOpenTouchOnboarding,
  onOpenPhotoMode,
}: MatchHudProps) {
  const isPlaying = hud.screen === 'playing' || hud.screen === 'paused';
  const showHud = isPlaying;

  // Throttled (~10Hz / 100ms) + 1.0s peak-hold Ball Speed state (read-only from physics/HUD snapshot)
  const [displayedBallSpeedKmh, setDisplayedBallSpeedKmh] = useState<number>(0);
  const peakHoldRef = useRef<{ kmh: number; expiresAt: number }>({ kmh: 0, expiresAt: 0 });
  const lastThrottleUpdateRef = useRef<number>(0);
  const prevStrikeSpeedRef = useRef<number | null>(null);

  useEffect(() => {
    if (!showHud) return;
    const now = performance.now();

    // When ball is waiting for serve toss, reset speed to 0 km/h immediately
    if (hud.rallyPhase === 'serve_ready') {
      peakHoldRef.current = { kmh: 0, expiresAt: 0 };
      prevStrikeSpeedRef.current = null;
      setDisplayedBallSpeedKmh(0);
      return;
    }

    const liveKmh = Math.max(0, Math.round(hud.liveBallSpeedKmh ?? 0));
    const strikeKmh =
      hud.lastBallSpeedKmh && hud.lastBallSpeedKmh > 0 ? Math.round(hud.lastBallSpeedKmh) : 0;

    // Arm 1.0s peak hold whenever a new spike/serve strike speed arrives or live speed sets a new peak
    if (strikeKmh > 0 && strikeKmh !== prevStrikeSpeedRef.current) {
      prevStrikeSpeedRef.current = strikeKmh;
      peakHoldRef.current = {
        kmh: Math.max(strikeKmh, liveKmh),
        expiresAt: now + BALL_SPEED_PEAK_HOLD_MS,
      };
    } else if (liveKmh > peakHoldRef.current.kmh) {
      peakHoldRef.current = {
        kmh: liveKmh,
        expiresAt: now + BALL_SPEED_PEAK_HOLD_MS,
      };
    }

    const resolveTargetSpeed = (timestamp: number): number => {
      if (hud.rallyPhase === 'serve_ready') return 0;
      const holdActive = timestamp < peakHoldRef.current.expiresAt;
      if (hud.rallyPhase === 'point_scored' || hud.rallyPhase === 'match_over') {
        return holdActive ? peakHoldRef.current.kmh : 0;
      }
      return holdActive ? Math.max(peakHoldRef.current.kmh, liveKmh) : liveKmh;
    };

    const elapsed = now - lastThrottleUpdateRef.current;
    const nextTarget = resolveTargetSpeed(now);

    if (elapsed >= BALL_SPEED_THROTTLE_MS || nextTarget > displayedBallSpeedKmh || nextTarget === 0) {
      lastThrottleUpdateRef.current = now;
      setDisplayedBallSpeedKmh(nextTarget);
    }

    const timer = window.setTimeout(() => {
      lastThrottleUpdateRef.current = performance.now();
      setDisplayedBallSpeedKmh(resolveTargetSpeed(performance.now()));
    }, BALL_SPEED_THROTTLE_MS);

    return () => window.clearTimeout(timer);
  }, [
    showHud,
    hud.rallyPhase,
    hud.liveBallSpeedKmh,
    hud.lastBallSpeedKmh,
    displayedBallSpeedKmh,
  ]);

  if (!showHud) return null;

  const isDeuce = hud.leftScore >= hud.targetScore - 1 && hud.rightScore >= hud.targetScore - 1;
  const staminaRatio = Math.max(0, Math.min(1, hud.humanStamina / Math.max(1, hud.humanMaxStamina)));
  const lowStamina = staminaRatio < 0.28;
  const skillFillRatio = hud.humanSkillIsPassive ? 1 : Math.max(0, Math.min(1, 1 - hud.humanSkillCooldownRatio));

  const leftTouches = hud.touchTeam === 'left' ? Math.max(0, Math.min(3, hud.touchCount)) : 0;
  const rightTouches = hud.touchTeam === 'right' ? Math.max(0, Math.min(3, hud.touchCount)) : 0;
  const conditionKind = hud.humanCondition ?? 'neutral';
  const conditionMeta = conditionKind !== 'neutral' ? CONDITION_META[conditionKind] : null;
  const isOnlineSpectator = Boolean(hud.onlineMeta?.isSpectator);

  const modeBadgeLabel =
    hud.mode === 'story' && activeStoryEpisode
      ? `${MATCH_HUD_LABELS.STORY_EP}.${activeStoryEpisode.chapterNumber ?? 1}`
      : hud.mode === 'tournament'
        ? MATCH_HUD_LABELS.TOURNAMENT
        : hud.mode === 'training'
          ? MATCH_HUD_LABELS.PRACTICE
          : hud.mode === 'online'
            ? isOnlineSpectator
              ? MATCH_HUD_LABELS.SPECTATOR
              : MATCH_HUD_LABELS.ONLINE_1V1
            : MATCH_HUD_LABELS.QUICK_MATCH;

  const ballSpeedBarColor =
    displayedBallSpeedKmh >= 120
      ? '#EF4444'
      : displayedBallSpeedKmh >= 95
        ? '#FB923C'
        : '#FACC15';

  const showShieldHud = Boolean(hud.teamShield) && hud.mode !== 'training';
  const leftBreakPhase: 0 | 1 | 2 | 3 =
    showShieldHud && hud.teamShield?.leftBroken
      ? (Math.max(1, Math.min(3, hud.teamShield.leftRallyBreakCount ?? 1)) as 1 | 2 | 3)
      : 0;
  const rightBreakPhase: 0 | 1 | 2 | 3 =
    showShieldHud && hud.teamShield?.rightBroken
      ? (Math.max(1, Math.min(3, hud.teamShield.rightRallyBreakCount ?? 1)) as 1 | 2 | 3)
      : 0;
  const maxBreakPhase = Math.max(leftBreakPhase, rightBreakPhase) as 0 | 1 | 2 | 3;

  const getBreakPhaseMeta = (phase: 0 | 1 | 2 | 3) => {
    if (phase === 3) {
      return {
        shortTag: 'P3!',
        statusText: 'P3 COLLAPSE!',
        badgeClass: 'sg-shield-p3-badge border-[#ffd400]',
        pipClass: 'sg-shield-stripes-p3 border-[#ffd400]',
        sideFrameClass: 'sg-shield-p3-frame bg-[#3b0714]/95',
        flagClass: 'sg-shield-p3-badge border-[#14101a]',
      };
    }
    if (phase === 2) {
      return {
        shortTag: 'P2',
        statusText: 'P2 SHATTER',
        badgeClass: 'bg-[#ff2a4b] text-white border-[#ff9ea9] animate-pulse',
        pipClass: 'sg-shield-stripes-p2 border-[#ff8fa3]',
        sideFrameClass: 'border-[#ff2a4b] bg-[#2e0b14]/95',
        flagClass: 'bg-[#ff2a4b] text-white border-[#14101a]',
      };
    }
    if (phase === 1) {
      return {
        shortTag: 'P1',
        statusText: 'P1 BREAK',
        badgeClass: 'bg-[#f97316] text-[#14101a] border-[#fde047]',
        pipClass: 'sg-shield-stripes-p1 border-[#fde047]',
        sideFrameClass: 'border-[#f97316] bg-[#291709]/95',
        flagClass: 'bg-[#f97316] text-[#14101a] border-[#14101a]',
      };
    }
    return null;
  };

  const leftBreakMeta = getBreakPhaseMeta(leftBreakPhase);
  const rightBreakMeta = getBreakPhaseMeta(rightBreakPhase);

  const normalizedBannerText = normalizeInMatchText(hud.bannerText);
  const normalizedBannerSubtext = normalizeInMatchText(hud.bannerSubtext);

  return (
    <div className="sg-safe-stage sg-game-control pointer-events-none z-10 overflow-hidden select-none">
      {/* 1. TOP-LEFT COMPACT PLAYER CARD */}
      <div className="pointer-events-auto absolute top-2 left-2 z-20 flex items-center gap-2 border-2 border-[#14101a] bg-[#14101a]/90 px-2.5 py-1.5 text-white shadow-[2px_2px_0_#14101a] backdrop-blur-xs short:top-1 short:left-1.5 short:gap-1.5 short:px-2 short:py-1">
        <div className="relative h-8 w-8 shrink-0 overflow-hidden border-2 border-[#14101a] bg-[#1e1828] short:h-6 short:w-6">
          <CharacterPortrait characterId={hud.selectedCharacterId} className="h-full w-full" />
        </div>

        <div className="min-w-[108px] sm:min-w-[128px] short:min-w-[92px]">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1">
              <span className="font-anton truncate text-xs tracking-wide text-white uppercase short:text-[11px]">
                {hud.humanName}
              </span>
              {conditionMeta && (
                <span
                  data-testid="hud-player-condition"
                  data-condition={conditionKind}
                  className="shrink-0 border border-[#14101a] px-1 py-0 text-[9px] font-black tracking-wider uppercase"
                  style={{
                    color: conditionMeta.color,
                    borderColor: conditionMeta.borderColor,
                    backgroundColor: conditionMeta.bgColor,
                  }}
                >
                  {conditionMeta.shortLabel}
                </span>
              )}
            </div>
            <span className="font-mono-num shrink-0 bg-[#ffd400] px-1 py-0 text-[9px] font-black text-[#14101a] uppercase">
              {hud.humanRole}
            </span>
          </div>

          {/* Stamina Bar */}
          <div className="mt-1 h-1.5 w-full overflow-hidden border border-[#14101a] bg-black/60">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${Math.round(staminaRatio * 100)}%`,
                backgroundColor: lowStamina ? '#ff2a4b' : '#22d3ee',
              }}
            />
          </div>

          {/* Skill Cooldown & Status Row */}
          <div className="mt-1 flex items-center gap-1.5">
            <div className="h-1 flex-1 overflow-hidden bg-white/15">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${Math.round(skillFillRatio * 100)}%`,
                  backgroundColor: hud.humanSkillColor,
                }}
              />
            </div>
            <span
              className={`font-mono-num text-[9px] leading-none font-black uppercase ${
                hud.humanSkillIsPassive
                  ? 'text-[#22d3ee]'
                  : hud.humanSkillActive
                    ? 'text-[#ffd400]'
                    : hud.humanSkillReady
                      ? 'text-[#10b981]'
                      : lowStamina
                        ? 'text-[#ff2a4b]'
                        : 'text-white/75'
              }`}
            >
              {hud.humanSkillIsPassive
                ? MATCH_HUD_LABELS.PASSIVE
                : hud.humanSkillActive
                  ? MATCH_HUD_LABELS.ACTIVE
                  : hud.humanSkillReady
                    ? MATCH_HUD_LABELS.READY
                    : lowStamina && hud.humanSkillCooldownSec <= 0.05
                      ? MATCH_HUD_LABELS.NO_STA
                      : `${Math.ceil(hud.humanSkillCooldownSec)}s`}
            </span>
          </div>
        </div>
      </div>

      {/* 2. TOP-CENTER SCOREBOARD + TEAM GUARD SHIELD + BALL SPEED METER */}
      <div className="pointer-events-auto absolute top-2 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center short:top-1">
        <div className="flex items-stretch border-2 border-[#14101a] bg-[#14101a] text-white shadow-[3px_3px_0_#14101a] short:shadow-[2px_2px_0_#14101a]">
          {/* Left Team: Serve Dot + 3 Touch Squares + Score */}
          <div className="flex items-center gap-2 bg-[#ff4d2d] px-2.5 py-1 text-white sm:px-3 short:gap-1.5 short:px-2 short:py-0.5">
            {hud.servingTeam === 'left' && (
              <span
                className="h-2 w-2 shrink-0 rounded-full border border-[#14101a] bg-[#ffd400]"
                title={MATCH_HUD_LABELS.SERVING}
              />
            )}
            <div
              data-testid="hud-touch-count-left"
              data-touches={leftTouches}
              aria-label={`Left team touches: ${leftTouches} of 3`}
              className="flex items-center gap-1 short:gap-0.5"
            >
              {[0, 1, 2].map((idx) => {
                const filled = idx < leftTouches;
                const isFinalTouch = filled && leftTouches >= 3 && idx === 2;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 border border-[#14101a] transition-colors duration-75 short:h-2 short:w-2 ${
                      isFinalTouch
                        ? 'animate-pulse bg-white ring-1 ring-[#ffd400]'
                        : filled
                          ? 'bg-[#ffd400]'
                          : 'bg-[#14101a]/45'
                    }`}
                  />
                );
              })}
            </div>
            <span className="font-mono-num tabular-nums text-xl leading-none font-black sm:text-2xl short:text-lg">
              {hud.leftScore}
            </span>
          </div>

          {/* Center Target & Mode */}
          <div className="flex flex-col items-center justify-center border-x-2 border-[#14101a] bg-[#14101a] px-2.5 py-0.5 text-center short:px-2 short:py-0">
            <span className="text-[9px] font-black tracking-widest text-[#ffd400] uppercase short:text-[8px]">
              {modeBadgeLabel}
            </span>
            <span className="font-mono-num tabular-nums text-[10px] font-bold text-white/80 short:text-[9px]">
              {isDeuce ? MATCH_HUD_LABELS.DEUCE : `/${hud.targetScore}`}
            </span>
          </div>

          {/* Right Team: Score + 3 Touch Squares + Serve Dot */}
          <div className="flex items-center gap-2 bg-[#1e6bff] px-2.5 py-1 text-white sm:px-3 short:gap-1.5 short:px-2 short:py-0.5">
            <span className="font-mono-num tabular-nums text-xl leading-none font-black sm:text-2xl short:text-lg">
              {hud.rightScore}
            </span>
            <div
              data-testid="hud-touch-count-right"
              data-touches={rightTouches}
              aria-label={`Right team touches: ${rightTouches} of 3`}
              className="flex items-center gap-1 short:gap-0.5"
            >
              {[0, 1, 2].map((idx) => {
                const filled = idx < rightTouches;
                const isFinalTouch = filled && rightTouches >= 3 && idx === 2;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 border border-[#14101a] transition-colors duration-75 short:h-2 short:w-2 ${
                      isFinalTouch
                        ? 'animate-pulse bg-white ring-1 ring-[#ffd400]'
                        : filled
                          ? 'bg-[#ffd400]'
                          : 'bg-[#14101a]/45'
                    }`}
                  />
                );
              })}
            </div>
            {hud.servingTeam === 'right' && (
              <span
                className="h-2 w-2 shrink-0 rounded-full border border-[#14101a] bg-[#ffd400]"
                title={MATCH_HUD_LABELS.SERVING}
              />
            )}
          </div>
        </div>

        {/* Team Guard Shield Dual Progress Bar with Per-Side Phase 1 / 2 / 3 Escalation */}
        {hud.teamShield && hud.mode !== 'training' && (
          <div
            data-testid="hud-team-shield"
            data-left-break-phase={leftBreakPhase}
            data-right-break-phase={rightBreakPhase}
            className="mt-0.5 flex w-full min-w-[238px] items-stretch border-2 border-[#14101a] bg-[#14101a]/95 text-[9px] font-black text-white shadow-[2px_2px_0_#14101a] short:min-w-[214px]"
          >
            {/* Left Team Shield / Break Phase */}
            <div
              key={`shield-left-p${leftBreakPhase}`}
              data-testid="hud-shield-left"
              data-break-phase={leftBreakPhase}
              className={`relative flex flex-1 items-center gap-1 overflow-hidden border-r border-[#14101a] px-1.5 py-0.5 transition-colors duration-100 short:px-1 ${
                leftBreakMeta
                  ? `sg-shield-impact border ${leftBreakMeta.sideFrameClass}`
                  : 'bg-transparent'
              }`}
            >
              {leftBreakPhase > 0 && (
                <span className="sg-shield-flash pointer-events-none absolute inset-0 bg-white/80" />
              )}
              {leftBreakMeta ? (
                <span
                  data-testid="hud-shield-left-phase"
                  className={`font-mono-num relative z-10 inline-flex min-w-[22px] items-center justify-center border px-1 py-0 text-[9px] leading-tight font-black tracking-tight uppercase ${leftBreakMeta.badgeClass}`}
                >
                  {leftBreakMeta.shortTag}
                </span>
              ) : (
                <span
                  className={`font-mono-num w-6 text-right tabular-nums ${
                    hud.teamShield.left / Math.max(1, hud.teamShield.maxLeft) < 0.3
                      ? 'text-[#ffd400]'
                      : 'text-[#22d3ee]'
                  }`}
                >
                  {hud.teamShield.left}
                </span>
              )}

              {leftBreakMeta ? (
                <div
                  aria-label={`Left shield break phase ${leftBreakPhase} of 3`}
                  className="relative z-10 flex h-2.5 flex-1 items-center gap-0.5 short:h-2"
                >
                  {[1, 2, 3].map((step) => {
                    const active = step <= leftBreakPhase;
                    return (
                      <span
                        key={step}
                        className={`h-full flex-1 border transition-all duration-100 ${
                          active
                            ? leftBreakMeta.pipClass
                            : 'border-white/20 bg-black/75'
                        }`}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="h-2 flex-1 overflow-hidden border border-[#14101a] bg-black/75 short:h-1.5">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      width: `${Math.max(0, Math.min(100, Math.round((hud.teamShield.left / Math.max(1, hud.teamShield.maxLeft)) * 100)))}%`,
                      backgroundColor:
                        hud.teamShield.left / Math.max(1, hud.teamShield.maxLeft) < 0.3
                          ? '#ffd400'
                          : '#22d3ee',
                    }}
                  />
                </div>
              )}
            </div>

            {/* Center Shield / Fracture Emblem */}
            <div
              className={`flex shrink-0 items-center justify-center px-1.5 py-0.5 text-[8px] tracking-wider uppercase short:px-1 ${
                maxBreakPhase >= 3
                  ? 'bg-[#e11d48] text-[#ffd400]'
                  : maxBreakPhase === 2
                    ? 'bg-[#ff2a4b]/90 text-white'
                    : maxBreakPhase === 1
                      ? 'bg-[#f97316] text-[#14101a]'
                      : 'bg-[#14101a] text-[#ffd400]'
              }`}
            >
              {maxBreakPhase > 0 ? (
                <span className="flex items-center gap-0.5 font-black">
                  <svg
                    viewBox="0 0 12 12"
                    className="h-2.5 w-2.5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M6 1L10.5 2.6V6.1C10.5 8.5 8.5 10.3 6 11C3.5 10.3 1.5 8.5 1.5 6.1V2.6L6 1Z" />
                    <path d="M6.4 2.8L4.9 6.1H7.1L5.6 9.3" />
                  </svg>
                  <span>BRK</span>
                </span>
              ) : (
                <span>{MATCH_HUD_LABELS.SHIELD}</span>
              )}
            </div>

            {/* Right Team Shield / Break Phase */}
            <div
              key={`shield-right-p${rightBreakPhase}`}
              data-testid="hud-shield-right"
              data-break-phase={rightBreakPhase}
              className={`relative flex flex-1 items-center gap-1 overflow-hidden border-l border-[#14101a] px-1.5 py-0.5 transition-colors duration-100 short:px-1 ${
                rightBreakMeta
                  ? `sg-shield-impact border ${rightBreakMeta.sideFrameClass}`
                  : 'bg-transparent'
              }`}
            >
              {rightBreakPhase > 0 && (
                <span className="sg-shield-flash pointer-events-none absolute inset-0 bg-white/80" />
              )}
              {rightBreakMeta ? (
                <div
                  aria-label={`Right shield break phase ${rightBreakPhase} of 3`}
                  className="relative z-10 flex h-2.5 flex-1 flex-row-reverse items-center gap-0.5 short:h-2"
                >
                  {[1, 2, 3].map((step) => {
                    const active = step <= rightBreakPhase;
                    return (
                      <span
                        key={step}
                        className={`h-full flex-1 border transition-all duration-100 ${
                          active
                            ? rightBreakMeta.pipClass
                            : 'border-white/20 bg-black/75'
                        }`}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="h-2 flex-1 overflow-hidden border border-[#14101a] bg-black/75 short:h-1.5">
                  <div
                    className="ml-auto h-full transition-all duration-100"
                    style={{
                      width: `${Math.max(0, Math.min(100, Math.round((hud.teamShield.right / Math.max(1, hud.teamShield.maxRight)) * 100)))}%`,
                      backgroundColor:
                        hud.teamShield.right / Math.max(1, hud.teamShield.maxRight) < 0.3
                          ? '#ffd400'
                          : '#38bdf8',
                    }}
                  />
                </div>
              )}

              {rightBreakMeta ? (
                <span
                  data-testid="hud-shield-right-phase"
                  className={`font-mono-num relative z-10 inline-flex min-w-[22px] items-center justify-center border px-1 py-0 text-[9px] leading-tight font-black tracking-tight uppercase ${rightBreakMeta.badgeClass}`}
                >
                  {rightBreakMeta.shortTag}
                </span>
              ) : (
                <span
                  className={`font-mono-num w-6 text-left tabular-nums ${
                    hud.teamShield.right / Math.max(1, hud.teamShield.maxRight) < 0.3
                      ? 'text-[#ffd400]'
                      : 'text-[#38bdf8]'
                  }`}
                >
                  {hud.teamShield.right}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Compact Team Fever Momentum Strip */}
        {hud.feverHud && hud.mode !== 'training' && (
          <div
            data-testid="hud-team-fever"
            className="mt-0.5 flex w-full min-w-[238px] items-center gap-1.5 border-2 border-[#14101a] bg-[#14101a]/92 px-2 py-0.5 text-[8px] font-black tracking-wider uppercase shadow-[2px_2px_0_#14101a] short:min-w-[214px]"
          >
            <div className="flex flex-1 items-center gap-1">
              <div className="h-[5px] flex-1 overflow-hidden border border-white/20 bg-white/10">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.feverHud.leftActive ? 'animate-pulse bg-[#FFD400]' : 'bg-[#F59E0B]'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, hud.feverHud.left))}%` }}
                />
              </div>
            </div>
            <span
              className={`font-anton shrink-0 text-[8px] tracking-widest ${
                hud.feverHud.leftActive || hud.feverHud.rightActive
                  ? 'animate-pulse text-[#FFD400]'
                  : 'text-white/60'
              }`}
            >
              {hud.feverHud.leftActive || hud.feverHud.rightActive ? 'FEVER!' : 'FEVER'}
            </span>
            <div className="flex flex-1 items-center gap-1">
              <div className="h-[5px] flex-1 overflow-hidden border border-white/20 bg-white/10">
                <div
                  className={`ml-auto h-full transition-all duration-150 ${
                    hud.feverHud.rightActive ? 'animate-pulse bg-[#FFD400]' : 'bg-[#F59E0B]'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, hud.feverHud.right))}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Sub-Row: Per-Side Shield Break Phase Callout Flags flanking Compact Ball Speed */}
        <div className="mt-0.5 grid w-full min-w-[238px] grid-cols-[1fr_auto_1fr] items-center gap-1 short:min-w-[214px]">
          <div className="flex justify-start">
            {leftBreakMeta && (
              <span
                key={`flag-left-p${leftBreakPhase}`}
                data-testid="hud-shield-left-flag"
                className={`sg-shield-impact font-mono-num inline-flex h-[15px] items-center border-2 px-1.5 text-[8px] leading-none font-black tracking-wider uppercase shadow-[1px_1px_0_#14101a] ${leftBreakMeta.flagClass}`}
              >
                {leftBreakMeta.statusText}
              </span>
            )}
          </div>

          {/* Compact Ball Speed Badge (Number + km/h only, directly below SHIELD strip) */}
          <div
            data-testid="hud-ball-speed"
            data-speed-kmh={displayedBallSpeedKmh}
            className="font-mono-num inline-flex h-[15px] items-center justify-center border-2 border-[#14101a] bg-[#14101a]/95 px-2 text-[9px] leading-none font-black shadow-[2px_2px_0_#14101a]"
          >
            <span
              data-testid="hud-ball-speed-value"
              className="tabular-nums whitespace-nowrap"
              style={{
                color: displayedBallSpeedKmh > 0 ? ballSpeedBarColor : 'rgba(255,255,255,0.65)',
              }}
            >
              {displayedBallSpeedKmh} km/h
            </span>
          </div>

          <div className="flex justify-end">
            {rightBreakMeta && (
              <span
                key={`flag-right-p${rightBreakPhase}`}
                data-testid="hud-shield-right-flag"
                className={`sg-shield-impact font-mono-num inline-flex h-[15px] items-center border-2 px-1.5 text-[8px] leading-none font-black tracking-wider uppercase shadow-[1px_1px_0_#14101a] ${rightBreakMeta.flagClass}`}
              >
                {rightBreakMeta.statusText}
              </span>
            )}
          </div>
        </div>

        {/* Match Point / Replay Status Strip */}
        {(hud.isMatchPoint || hud.isReplayActive) && (
          <div className="mt-0.5 flex items-center gap-1.5">
            {hud.isMatchPoint && (
              <MangaTag variant="danger" size="xs" skew className="animate-pulse">
                {MATCH_HUD_LABELS.MATCH_POINT}
              </MangaTag>
            )}
            {hud.isReplayActive && (
              <MangaTag variant="cyan" size="xs" skew>
                ● {MATCH_HUD_LABELS.REPLAY} {hud.replayLabel ? `· ${normalizeInMatchText(hud.replayLabel)}` : ''}
              </MangaTag>
            )}
          </div>
        )}

        {/* Online Room & Ping Pill */}
        {hud.mode === 'online' && hud.onlineMeta && (
          <div
            data-testid="online-match-hud"
            className="font-mono-num mt-0.5 flex items-center gap-2 border-2 border-[#14101a] bg-[#14101a]/92 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-[2px_2px_0_#14101a]"
          >
            {hud.onlineMeta.isSpectator && (
              <span className="bg-[#22d3ee] px-1.5 py-0 text-[9px] font-black text-[#14101a] uppercase">
                👁 {MATCH_HUD_LABELS.LIVE_SPECTATING}
              </span>
            )}
            <span className="font-extrabold text-[#ffd400]">
              {MATCH_HUD_LABELS.ROOM} {hud.onlineMeta.roomCode}
            </span>
            <span
              className={`font-extrabold ${
                hud.onlineMeta.quality === 'good' || hud.onlineMeta.quality === 'excellent'
                  ? 'text-[#10b981]'
                  : hud.onlineMeta.quality === 'fair'
                    ? 'text-[#ffd400]'
                    : 'text-[#ff2a4b]'
              }`}
            >
              {MATCH_HUD_LABELS.PING} {hud.onlineMeta.pingMs} ms
            </span>
            {(hud.onlineMeta.spectatorCount ?? 0) > 0 && (
              <span className="text-[9px] font-extrabold text-[#22d3ee]">
                👁 {hud.onlineMeta.spectatorCount}
              </span>
            )}
            {hud.onlineMeta.reconnectingCount > 0 && (
              <span className="animate-pulse bg-[#ff2a4b] px-1 text-[9px] font-black text-white">
                {MATCH_HUD_LABELS.RECONNECTING}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 3. TOP-RIGHT PAUSE & PHOTO SHUTTER BUTTONS */}
      <div className="pointer-events-auto absolute top-2 right-2 z-20 flex items-center gap-1.5 short:top-1 short:right-1.5">
        {onOpenPhotoMode && (
          <MangaButton
            type="button"
            data-testid="btn-photo-mode"
            variant="dark"
            size="sm"
            shadow="xs"
            onClick={onOpenPhotoMode}
            aria-label="Photo Mode"
            title="Photo Mode"
            className="h-10 w-10 !px-0 short:h-8 short:w-8"
          >
            📷
          </MangaButton>
        )}
        <MangaButton
          type="button"
          data-testid="btn-pause"
          variant="dark"
          size="sm"
          shadow="xs"
          onClick={onPause}
          aria-label={MATCH_HUD_LABELS.PAUSE}
          title={MATCH_HUD_LABELS.PAUSE}
          className="h-10 w-10 !px-0 short:h-8 short:w-8"
        >
          ❚❚
        </MangaButton>
      </div>

      {/* 4. STORY STAGE HINT BANNER (Auto-fades after 3.2s) */}
      {hud.mode === 'story' && activeStoryEpisode && storyStageHintVisible && (
        <div
          data-testid="story-stage-hint-banner"
          className="pointer-events-none absolute top-[72px] left-1/2 z-10 w-[min(92vw,420px)] -translate-x-1/2"
        >
          <MangaCard variant="dark" shadow="sm" className="px-3 py-2 text-xs text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-[#ffd400]">
                {MATCH_HUD_LABELS.COACH}: {normalizeInMatchText(activeStoryEpisode.coachTip)}
              </span>
              {(activeStoryEpisode.stageModifiers?.length ?? 0) > 0 && (
                <MangaTag variant="danger" size="xs">
                  {MATCH_HUD_LABELS.STAGE_CONDITIONS}
                </MangaTag>
              )}
            </div>
            {activeStoryEpisode.stageModifiers && activeStoryEpisode.stageModifiers.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1.5">
                {activeStoryEpisode.stageModifiers.map((mod) => (
                  <span
                    key={mod.id}
                    className="border border-white/25 bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-[#22d3ee]"
                  >
                    {normalizeInMatchText(mod.label)}
                  </span>
                ))}
              </div>
            )}
          </MangaCard>
        </div>
      )}

      {/* 5. TRAINING DRILL OBJECTIVE PANEL (Only in Training mode) */}
      {hud.mode === 'training' && hud.training && !hud.tutorialState?.active && (
        <div className="pointer-events-none absolute top-[68px] left-2 z-10 w-[235px] sm:w-[270px]">
          <MangaCard variant="white" shadow="sm" className="p-2.5 text-xs">
            <div className="flex items-center justify-between gap-1.5">
              <span className="font-anton truncate text-xs tracking-wide text-[var(--ui-ink)] uppercase">
                {normalizeInMatchText(hud.training.drillName)}
              </span>
              <MangaTag variant="yellow" size="xs" mono>
                {hud.training.repsCompleted}/{hud.training.repsTotal}
              </MangaTag>
            </div>
            {hud.training.objectiveHint && (
              <div className="mt-1 border-l-2 border-[var(--ui-primary)] pl-1.5 text-[10px] leading-snug font-bold text-[var(--ui-ink)]">
                {normalizeInMatchText(hud.training.objectiveHint)}
              </div>
            )}
            <MangaProgressBar
              value={hud.training.repsCompleted}
              max={Math.max(1, hud.training.repsTotal)}
              tone="accent"
              heightClass="h-1.5"
              className="mt-1.5"
            />
            <div className="font-mono-num mt-1.5 flex items-center justify-between text-[10px] font-bold text-[var(--ui-muted)]">
              <span>{MATCH_HUD_LABELS.SCORE}: {hud.training.score}</span>
              {(hud.training.currentStreak ?? 0) > 1 && (
                <span className="font-black text-[var(--ui-primary)]">
                  {MATCH_HUD_LABELS.STREAK} x{hud.training.currentStreak}
                </span>
              )}
              {(hud.training.peakSpeedKmh ?? 0) > 0 && (
                <span className="font-black text-[var(--ui-danger)]">
                  {hud.training.peakSpeedKmh} km/h
                </span>
              )}
            </div>
            <div className="mt-0.5 truncate text-[10px] font-extrabold text-[var(--ui-primary)]">
              {normalizeInMatchText(hud.training.feedbackText)}
            </div>
          </MangaCard>
        </div>
      )}

      {/* 6. INTERACTIVE 6-STEP TUTORIAL OVERLAY (Only when Tutorial is active) */}
      {hud.tutorialState && hud.tutorialState.active && (
        <div
          data-testid="tutorial-hud-banner"
          className="pointer-events-auto absolute top-[66px] left-1/2 z-20 w-[min(94vw,470px)] -translate-x-1/2"
        >
          <MangaCard variant="white" shadow="md" className="p-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <MangaTag variant="yellow" size="xs" skew>
                  {MATCH_HUD_LABELS.STEP} {hud.tutorialState.stepIndex + 1}/{hud.tutorialState.totalSteps}
                </MangaTag>
                <span className="font-anton text-xs tracking-wide text-[var(--ui-ink)] uppercase sm:text-sm">
                  {normalizeInMatchText(hud.tutorialState.title)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono-num border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1.5 py-0.5 text-[10px] font-black text-[var(--ui-ink)]">
                  {hud.tutorialState.repsCompleted}/{hud.tutorialState.repsRequired}
                </span>
                {onOpenTouchOnboarding && (
                  <MangaButton
                    type="button"
                    data-testid="btn-open-touch-guide"
                    variant="soft"
                    size="xs"
                    shadow="none"
                    onClick={onOpenTouchOnboarding}
                  >
                    {MATCH_HUD_LABELS.GUIDE}
                  </MangaButton>
                )}
                {onSkipTutorial && (
                  <MangaButton
                    type="button"
                    data-testid="btn-skip-tutorial"
                    variant="dark"
                    size="xs"
                    shadow="none"
                    onClick={onSkipTutorial}
                  >
                    {MATCH_HUD_LABELS.SKIP}
                  </MangaButton>
                )}
              </div>
            </div>

            <p className="mt-1 text-[11px] leading-snug font-bold text-[var(--ui-ink)]">
              {normalizeInMatchText(hud.tutorialState.instruction)}
            </p>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--ui-ink)]/15 pt-1.5">
              <span className="border border-[var(--ui-ink)] bg-[var(--ui-claim-bg)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]">
                {normalizeInMatchText(hud.tutorialState.controlHint)}
              </span>
              {hud.tutorialState.feedbackText && (
                <span className="text-[10px] font-black text-[var(--ui-primary)]">
                  {normalizeInMatchText(hud.tutorialState.feedbackText)}
                </span>
              )}
            </div>
          </MangaCard>
        </div>
      )}

      {/* 7. CENTER POINT / FAULT CALLOUT BANNER */}
      {normalizedBannerText && (
        <div className="pointer-events-none absolute top-[23%] left-1/2 z-10 -translate-x-1/2 text-center">
          <div className="-skew-x-6 border-[3px] border-[#14101a] bg-[#ffd400] px-5 py-1.5 shadow-[4px_4px_0_#14101a]">
            <div className="font-anton skew-x-6 text-xl tracking-wider text-[#14101a] uppercase sm:text-2xl">
              {normalizedBannerText}
            </div>
            {normalizedBannerSubtext && (
              <div className="skew-x-6 text-[11px] font-black tracking-wide text-[#14101a]/85 uppercase">
                {normalizedBannerSubtext}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

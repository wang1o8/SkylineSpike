import { normalizeInMatchText } from '../game/labels.en';
import type { MatchRewardSummary, RankedMatchDelta } from '../game/progression';
import { TOUCH_MODE_LABELS } from '../game/mobileControls';
import type { HudSnapshot, PlayerRole, TouchControlMode, TrainingGrade } from '../game/types';
import { CharacterPortrait } from './CharacterPortrait';
import { RankCrest } from './RankCrest';
import {
  MangaButton,
  MangaCard,
  MangaHazardStrip,
  MangaModal,
  MangaSectionLabel,
  MangaTag,
} from './ui';

export interface ModalOverlayProps {
  hud: HudSnapshot;
  rightCaptainId?: string;
  lastReward: MatchRewardSummary | null;
  lastRankDelta?: RankedMatchDelta | null;
  showTouchControls?: boolean;
  touchControlMode?: TouchControlMode;
  onChangeTouchControlMode?: (mode: TouchControlMode) => void;
  primaryContinueLabel?: string;
  onPrimaryContinue?: () => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenSelect: () => void;
  onOpenTrainingList?: () => void;
  onOpenSettings?: () => void;
  onOpenMobileLayout?: () => void;
  onOpenMobileLayoutEditor?: () => void;
  onOpenTouchOnboarding?: () => void;
  onToggleMute?: () => void;
  onReturnTitle: () => void;
  onOnlineRematch?: () => void;
  onOnlineLeaveRoom?: () => void;
  isOnlineHost?: boolean;
}

const ENGLISH_ROLE_NAMES: Record<PlayerRole, string> = {
  WS: 'Wing Spiker',
  S: 'Setter',
  MB: 'Middle Blocker',
};

const ENGLISH_GRADE_LABELS: Record<TrainingGrade, string> = {
  'S+': 'LEGENDARY (S+)',
  S: 'MASTER CLASS (S)',
  A: 'EXCELLENT (A)',
  B: 'SOLID PASS (B)',
  C: 'KEEP PRACTICING (C)',
};

const TRAINING_GRADE_BADGE_CLASS: Record<TrainingGrade, string> = {
  'S+': 'bg-[#FFD400] text-[#14101A]',
  S: 'bg-[#FF4D2D] text-white',
  A: 'bg-[#1E6BFF] text-white',
  B: 'bg-[#10B981] text-white',
  C: 'bg-[#475569] text-white',
};

export function ModalOverlay({
  hud,
  rightCaptainId,
  lastReward,
  lastRankDelta,
  touchControlMode,
  onChangeTouchControlMode,
  primaryContinueLabel,
  onPrimaryContinue,
  onResume,
  onRestart,
  onOpenSelect,
  onOpenTrainingList,
  onOpenSettings,
  onOpenMobileLayout,
  onOpenMobileLayoutEditor,
  onOpenTouchOnboarding,
  onToggleMute,
  onReturnTitle,
  onOnlineRematch,
  onOnlineLeaveRoom,
  isOnlineHost,
}: ModalOverlayProps) {
  if (hud.screen !== 'paused' && hud.screen !== 'gameover') {
    return null;
  }

  const isOnline = hud.mode === 'online';
  const isOnlineSpectator = Boolean(isOnline && hud.onlineMeta?.isSpectator);
  const resolvedRightCaptainId = rightCaptainId ?? hud.rightCaptainId ?? 'sora';
  const handleEditLayout = onOpenMobileLayout ?? onOpenMobileLayoutEditor;

  if (hud.screen === 'paused') {
    return (
      <MangaModal
        isOpen
        onClose={onResume}
        title={isOnlineSpectator ? 'SPECTATOR VIEW' : 'MATCH PAUSED'}
        kicker={
          isOnline
            ? `ONLINE · ROOM ${hud.onlineMeta?.roomCode ?? ''} · ${hud.onlineMeta?.pingMs ?? 0} MS`
            : `${hud.leftTeamName} vs ${hud.rightTeamName}`
        }
        maxWidthClass="max-w-md"
        showHazard
      >
        <div className="flex flex-col gap-2.5">
          {/* Current Score Strip */}
          <MangaCard
            variant="dark"
            shadow="xs"
            className="flex items-center justify-between px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold tracking-wider text-white/60 uppercase">
                {hud.leftTeamName}
              </div>
              <div className="font-mono-num text-2xl font-black text-[var(--ui-accent)]">
                {hud.leftScore}
              </div>
            </div>
            <div className="text-center">
              <MangaTag variant="yellow" skew>
                TARGET {hud.targetScore} PTS
              </MangaTag>
              <div className="mt-1 text-[10px] font-bold text-white/70">
                {hud.servingTeam === 'left'
                  ? isOnline
                    ? 'Left Team Serving'
                    : 'Your Team Serving'
                  : isOnline
                    ? 'Right Team Serving'
                    : 'Opponent Serving'}
              </div>
            </div>
            <div className="min-w-0 text-right">
              <div className="text-[10px] font-extrabold tracking-wider text-white/60 uppercase">
                {hud.rightTeamName}
              </div>
              <div className="font-mono-num text-2xl font-black text-white">{hud.rightScore}</div>
            </div>
          </MangaCard>

          <MangaButton
            variant="primary"
            size="lg"
            font="anton"
            shadow="sm"
            fullWidth
            data-start="true"
            onClick={onResume}
          >
            {isOnlineSpectator ? 'Resume Spectating (ESC / P)' : 'Resume Match (ESC / P)'}
          </MangaButton>

          {/* Touch Control Mode Quick Switcher inside Pause Modal */}
          {!isOnlineSpectator && touchControlMode && onChangeTouchControlMode && (
            <div className="border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] p-2">
              <div className="mb-1 text-[10px] font-extrabold tracking-wider text-[var(--ui-muted)] uppercase">
                TOUCH CONTROL MODE
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['basic', 'detailed', 'auto'] as TouchControlMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    data-testid={`pause-control-mode-${m}`}
                    onClick={() => onChangeTouchControlMode(m)}
                    className={`cursor-pointer border border-[var(--ui-ink)] py-1 font-anton text-xs tracking-wide uppercase ${
                      touchControlMode === m
                        ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                        : 'bg-white text-[var(--ui-muted)]'
                    }`}
                  >
                    {TOUCH_MODE_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isOnline ? (
            <div className="grid grid-cols-2 gap-2">
              {onToggleMute && (
                <MangaButton variant="white" size="sm" onClick={onToggleMute}>
                  {hud.muted ? 'Sound: OFF' : 'Sound: ON'}
                </MangaButton>
              )}
              {onOpenSettings && (
                <MangaButton variant="white" size="sm" onClick={onOpenSettings}>
                  Settings &amp; Controls
                </MangaButton>
              )}
              {!isOnlineSpectator && handleEditLayout && (
                <MangaButton
                  variant="cobalt"
                  size="sm"
                  data-testid="btn-pause-mobile-layout"
                  onClick={handleEditLayout}
                >
                  Edit Touch Layout
                </MangaButton>
              )}
              {!isOnlineSpectator && onOpenTouchOnboarding && (
                <MangaButton
                  variant="soft"
                  size="sm"
                  data-testid="btn-pause-touch-guide"
                  onClick={onOpenTouchOnboarding}
                >
                  Touch Guide
                </MangaButton>
              )}
              {onOnlineLeaveRoom && (
                <MangaButton
                  variant="danger"
                  size="sm"
                  className="col-span-2"
                  data-testid="btn-online-leave-match"
                  onClick={onOnlineLeaveRoom}
                >
                  {isOnlineSpectator ? 'Stop Spectating (Return to Lobby)' : 'Leave Online Room'}
                </MangaButton>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <MangaButton variant="white" size="sm" onClick={onRestart}>
                Restart (R)
              </MangaButton>
              {onToggleMute && (
                <MangaButton variant="white" size="sm" onClick={onToggleMute}>
                  {hud.muted ? 'Sound: OFF' : 'Sound: ON'}
                </MangaButton>
              )}
              {hud.mode === 'training' && onOpenTrainingList ? (
                <MangaButton variant="white" size="sm" onClick={onOpenTrainingList}>
                  Select Drill
                </MangaButton>
              ) : (
                <MangaButton variant="white" size="sm" onClick={onOpenSelect}>
                  Switch Character
                </MangaButton>
              )}
              {onOpenSettings && (
                <MangaButton variant="white" size="sm" onClick={onOpenSettings}>
                  Settings &amp; Controls
                </MangaButton>
              )}
              {handleEditLayout && (
                <MangaButton
                  variant="cobalt"
                  size="sm"
                  data-testid="btn-pause-mobile-layout"
                  onClick={handleEditLayout}
                >
                  Edit Touch Layout
                </MangaButton>
              )}
              {onOpenTouchOnboarding && (
                <MangaButton
                  variant="soft"
                  size="sm"
                  data-testid="btn-pause-touch-guide"
                  onClick={onOpenTouchOnboarding}
                >
                  Touch Guide
                </MangaButton>
              )}
            </div>
          )}

          {/* Active Control Bindings Quick Reference */}
          <MangaCard variant="soft" shadow="none" className="p-2.5 text-xs">
            <MangaSectionLabel>QUICK CONTROLS GUIDE</MangaSectionLabel>
            <div className="mt-1.5 grid grid-cols-1 gap-1.5 text-[11px] leading-snug text-[var(--ui-ink)]">
              <div>
                <span className="font-extrabold text-[var(--ui-primary)]">3 Serve Styles:</span> Tap{' '}
                <strong>SERVE</strong> = Underhand · Hold <strong>SERVE</strong> = Power Jump ·{' '}
                <strong>FLOAT</strong> = Swerving Jump Float.
              </div>
              <div>
                <span className="font-extrabold text-[var(--ui-danger)]">Jump &amp; Spike:</span>{' '}
                Tap <strong>SPIKE</strong> to jump, tap <strong>SPIKE</strong> again in mid-air to
                hit (hold LEFT/RIGHT for Short/Deep; mid-air <strong>RCV</strong> for Feint).
              </div>
              <div>
                <span className="font-extrabold text-[var(--ui-ink)]">Defense &amp; Shield:</span>{' '}
                <strong>SLIDE</strong> saves far balls without draining your Team Shield!
              </div>
            </div>
          </MangaCard>

          <MangaButton variant="dark" size="md" fullWidth onClick={onReturnTitle}>
            Return to Main Menu
          </MangaButton>
        </div>
      </MangaModal>
    );
  }

  // Game Over / Match Result Screen
  const localTeam = isOnline ? (hud.onlineMeta?.localTeam ?? 'left') : 'left';
  const playerWon = hud.winner === localTeam;
  const isTraining = hud.mode === 'training';
  const winnerTeamName = hud.winner === 'left' ? hud.leftTeamName : hud.rightTeamName;

  const headerKicker = isTraining
    ? 'TRAINING COMPLETE'
    : isOnlineSpectator
      ? `ONLINE MATCH RESULT · ROOM ${hud.onlineMeta?.roomCode ?? ''}`
      : isOnline
        ? `ONLINE 1v1 · ROOM ${hud.onlineMeta?.roomCode ?? ''}`
        : hud.mode === 'story'
          ? 'STORY CAMPAIGN'
          : hud.mode === 'tournament'
            ? 'SKYLINE CUP'
            : 'QUICK MATCH 3v3';

  const headerTitle = isTraining
    ? normalizeInMatchText(hud.training?.drillName) || 'TRAINING DRILL'
    : isOnlineSpectator
      ? `${winnerTeamName.toUpperCase()} WINS!`
      : playerWon
        ? 'VICTORY!'
        : 'MATCH FINISHED';

  const headerSubtitle = isTraining
    ? `Completed ${hud.training?.repsCompleted ?? 0}/${hud.training?.repsTotal ?? 0} reps`
    : isOnlineSpectator
      ? `Spectated match finished (${hud.leftScore} – ${hud.rightScore})`
      : playerWon
        ? 'Great teamwork and court execution!'
        : 'Close match — upgrade your squad or adjust your timing and try again!';

  const translatedPrimaryContinue = primaryContinueLabel
    ? primaryContinueLabel
        .replace(/Xem hội thoại sự kiện/gi, 'View Event Dialogue')
        .replace(/Quay về Sự kiện nhận thưởng/gi, 'Claim Event Rewards')
        .replace(/Xem hội thoại sau trận/gi, 'Post-Match Dialogue')
        .replace(/Lễ đăng quang Giải đấu/gi, 'Championship Ceremony')
        .replace(/Tổng kết Giải đấu/gi, 'Tournament Summary')
        .replace(/Quay về nhánh Giải đấu/gi, 'Return to Bracket')
        .replace(/Tập lại bài này/gi, 'Retry Drill')
        .replace(/Bài tiếp theo/gi, 'Next Drill')
        .replace(/Tập tiếp theo/gi, 'Next Episode')
        .replace(/Vòng tiếp theo/gi, 'Next Round')
        .replace(/Tiếp tục/gi, 'Continue')
    : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#14101A]/75 p-2 sm:p-4 backdrop-blur-xs"
    >
      <div className="ui-ink-border-thick ui-shadow-lg flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden bg-[var(--ui-surface)] text-[var(--ui-ink)]">
        {/* Victory / Defeat Header Banner */}
        <div
          className={`shrink-0 ${
            isOnlineSpectator || playerWon
              ? 'bg-[var(--ui-ink)] text-white'
              : 'bg-[var(--ui-ink-panel)] text-white'
          }`}
        >
          <MangaHazardStrip heightClass="h-2 short:h-1.5" />
          <div className="px-4 py-3 text-center short:px-3 short:py-1.5">
            <div className="inline-flex items-center gap-2">
              <span className="-skew-x-6 bg-[var(--ui-accent)] px-2 py-0.5 text-[10px] font-black tracking-wider text-[var(--ui-ink)] uppercase">
                {headerKicker}
              </span>
            </div>
            <h2
              className={`font-anton mt-1 text-2xl leading-none tracking-wider uppercase sm:text-4xl short:mt-0.5 short:text-2xl ${
                isOnlineSpectator || playerWon ? 'text-[var(--ui-accent)]' : 'text-[var(--ui-sky)]'
              }`}
            >
              {headerTitle}
            </h2>
            <p className="mt-1 text-xs font-semibold text-white/80 short:mt-0.5 short:text-[11px]">
              {headerSubtitle}
            </p>
          </div>
          <div className="h-[3px] w-full bg-[var(--ui-accent)]" />
        </div>

        <div className="sg-scroll min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-4 short:p-2.5">
          {isTraining && hud.training ? (
            (() => {
              const grade: TrainingGrade = hud.training.grade ?? 'C';
              const badgeClass = TRAINING_GRADE_BADGE_CLASS[grade] ?? TRAINING_GRADE_BADGE_CLASS.C;
              return (
                <div className="flex flex-col gap-2.5">
                  {/* Grade Stamp + Core Totals */}
                  <MangaCard
                    variant="claimable"
                    shadow="sm"
                    tapeColor="yellow"
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        data-testid="training-result-grade"
                        className={`ui-ink-border-thick ui-shadow-xs font-anton flex h-14 w-14 shrink-0 items-center justify-center text-3xl ${badgeClass}`}
                      >
                        {grade}
                      </div>
                      <div>
                        <div className="text-[10px] font-black tracking-wider text-[var(--ui-muted)] uppercase">
                          DRILL EVALUATION
                        </div>
                        <div className="font-anton text-lg text-[var(--ui-ink)]">
                          {ENGLISH_GRADE_LABELS[grade]}
                        </div>
                        <div className="font-mono-num text-[11px] font-bold text-[var(--ui-muted)]">
                          Cleared {hud.training.successCount}/{hud.training.repsTotal} reps ·{' '}
                          {hud.training.perfectCount} Perfect
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono-num text-2xl font-black text-[var(--ui-primary)]">
                        {hud.training.score}
                      </div>
                      <div className="text-[10px] font-extrabold text-[var(--ui-muted)]">
                        TOTAL SCORE
                      </div>
                    </div>
                  </MangaCard>

                  {/* 6-Metric Evaluation Grid */}
                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    {[
                      { label: 'ACCURACY', value: `${hud.training.accuracyPct}%` },
                      { label: 'TIMING', value: `${hud.training.timingPct ?? 0}%` },
                      {
                        label: 'POWER',
                        value:
                          hud.training.peakSpeedKmh && hud.training.peakSpeedKmh > 0
                            ? `${hud.training.peakSpeedKmh} km/h`
                            : `${hud.training.powerScore ?? 0} pts`,
                      },
                      { label: 'MAX STREAK', value: `x${hud.training.maxStreak ?? 0}` },
                      {
                        label: 'REACTION',
                        value:
                          hud.training.avgReactionMs && hud.training.avgReactionMs > 0
                            ? `${hud.training.avgReactionMs} ms`
                            : '—',
                      },
                      {
                        label: 'TIME',
                        value:
                          hud.training.elapsedSec && hud.training.elapsedSec > 0
                            ? `${hud.training.elapsedSec.toFixed(1)}s`
                            : '—',
                      },
                    ].map((m) => (
                      <div
                        key={m.label}
                        className="ui-ink-border bg-[var(--ui-soft)] px-2 py-1.5"
                      >
                        <div className="font-mono-num text-sm font-black text-[var(--ui-ink)] sm:text-base">
                          {m.value}
                        </div>
                        <div className="text-[10px] font-bold text-[var(--ui-muted)]">
                          {m.label}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Actionable Coaching Tips */}
                  {hud.training.improvementTips && hud.training.improvementTips.length > 0 && (
                    <div className="ui-ink-border bg-[var(--ui-soft)] px-3 py-2 text-left">
                      <div className="text-[10px] font-black tracking-wider text-[var(--ui-primary)] uppercase">
                        COACHING NOTES
                      </div>
                      <ul className="mt-1 space-y-0.5 text-xs font-semibold text-[var(--ui-ink)]">
                        {hud.training.improvementTips.map((tip, idx) => (
                          <li key={idx}>• {normalizeInMatchText(tip)}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <>
              {/* Final Scoreboard Comparison */}
              <MangaCard
                variant="white"
                shadow="sm"
                className="flex items-center justify-between gap-2 px-3 py-2.5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <div className="ui-ink-border h-10 w-10 shrink-0 overflow-hidden bg-[var(--ui-soft)]">
                    <CharacterPortrait
                      characterId={hud.selectedCharacterId}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black text-[var(--ui-primary)]">
                      {hud.leftTeamName}
                    </div>
                    <div className="text-[10px] font-bold text-[var(--ui-muted)]">
                      {isOnline ? (localTeam === 'left' ? 'YOUR TEAM' : 'LEFT TEAM') : 'HOME TEAM'}
                    </div>
                  </div>
                </div>

                <div className="ui-ink-border flex items-center gap-2 bg-[var(--ui-ink)] px-3 py-1 text-white">
                  <span className="font-mono-num text-2xl font-black text-[var(--ui-accent)] sm:text-3xl">
                    {hud.leftScore}
                  </span>
                  <span className="font-anton text-base text-white/50">–</span>
                  <span className="font-mono-num text-2xl font-black text-white sm:text-3xl">
                    {hud.rightScore}
                  </span>
                </div>

                <div className="flex min-w-0 flex-1 flex-row-reverse items-center gap-2 text-right">
                  <div className="ui-ink-border h-10 w-10 shrink-0 overflow-hidden bg-[var(--ui-soft)]">
                    <CharacterPortrait
                      characterId={resolvedRightCaptainId}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black text-[var(--ui-ink)]">
                      {hud.rightTeamName}
                    </div>
                    <div className="text-[10px] font-bold text-[var(--ui-muted)]">
                      {isOnline ? (localTeam === 'right' ? 'YOUR TEAM' : 'RIGHT TEAM') : 'OPPONENT'}
                    </div>
                  </div>
                </div>
              </MangaCard>

              {/* MVP Spotlight Card */}
              <MangaCard
                variant="dark"
                shadow="sm"
                className="mt-2.5 flex items-center justify-between gap-3 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="h-11 w-11 shrink-0 overflow-hidden border-2 border-[var(--ui-accent)] bg-[var(--ui-ink-panel)]">
                    <CharacterPortrait characterId={hud.stats.mvpId} className="h-full w-full" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <MangaTag variant="yellow" skew>
                        MVP
                      </MangaTag>
                      <span className="font-anton truncate text-base tracking-wide text-white">
                        {hud.stats.mvpName}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--ui-sky)]">
                      {ENGLISH_ROLE_NAMES[hud.stats.mvpRole]} · Most Valuable Player
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono-num text-lg font-black text-[var(--ui-accent)]">
                    {hud.stats.mvpScore}
                  </div>
                  <div className="text-[9px] font-bold text-white/65">MVP RATING</div>
                </div>
              </MangaCard>

              {/* 5-Stat Grid */}
              <div className="mt-2.5 grid grid-cols-5 gap-1.5 text-center">
                {[
                  { label: 'PERFECT', value: hud.stats.perfectHits },
                  { label: 'SPIKES', value: hud.stats.spikesLanded },
                  { label: 'BLOCKS', value: hud.stats.blocksMade },
                  { label: 'ACES', value: hud.stats.aces },
                  { label: 'RECEIVES', value: hud.stats.receivesSucceeded },
                ].map((st) => (
                  <div key={st.label} className="ui-ink-border bg-[var(--ui-soft)] py-1.5">
                    <div className="font-mono-num text-base font-black text-[var(--ui-ink)]">
                      {st.value}
                    </div>
                    <div className="text-[10px] font-bold text-[var(--ui-muted)]">{st.label}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Online Ranked Season RP Delta */}
          {isOnline && !isOnlineSpectator && lastRankDelta && (
            <MangaCard
              variant="dark"
              shadow="xs"
              data-testid="online-ranked-delta"
              className="mt-2.5 flex items-center justify-between gap-3 px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <RankCrest tier={lastRankDelta.nextTier} className="h-10 w-10 shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-anton truncate text-sm text-white">
                      {lastRankDelta.nextTier.name}
                    </span>
                    {lastRankDelta.promoted && <MangaTag variant="yellow">PROMOTED!</MangaTag>}
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--ui-sky)]">
                    Ranked Season 1
                    {lastRankDelta.streakBonus > 0
                      ? ` · Win Streak +${lastRankDelta.streakBonus} RP`
                      : ''}
                  </div>
                </div>
              </div>
              <div className="font-mono-num shrink-0 text-right">
                <div className="text-base font-black text-[var(--ui-accent)]">
                  {lastRankDelta.nextMmr} RP
                </div>
                <div
                  className={`text-xs font-extrabold ${
                    lastRankDelta.delta >= 0 ? 'text-[var(--ui-success)]' : 'text-[var(--ui-danger)]'
                  }`}
                >
                  {lastRankDelta.delta >= 0
                    ? `+${lastRankDelta.delta} RP`
                    : `${lastRankDelta.delta} RP`}
                </div>
              </div>
            </MangaCard>
          )}

          {/* EXP, Coin, Gem & Ticket Rewards */}
          {lastReward && !isOnlineSpectator && (
            <div className="ui-ink-border mt-2.5 flex flex-wrap items-center justify-between gap-2 bg-[var(--ui-claimable)] px-3 py-2 text-xs font-extrabold">
              <span className="text-[var(--ui-ink)]">MATCH REWARDS</span>
              <div className="font-mono-num flex flex-wrap items-center gap-2.5">
                <span className="text-[var(--ui-primary)]">+{lastReward.expGained} EXP</span>
                <span className="text-[var(--ui-ink)]">+{lastReward.coinsGained} Coins</span>
                {(lastReward.gemsGained ?? 0) > 0 && (
                  <span className="text-[var(--ui-primary)]">+{lastReward.gemsGained} Gems</span>
                )}
                {(lastReward.ticketsGained ?? 0) > 0 && (
                  <span className="text-[var(--ui-danger)]">+{lastReward.ticketsGained} Tickets</span>
                )}
                {lastReward.leveledUp && (
                  <MangaTag variant="dark" mono>
                    LEVEL UP! Lv.{lastReward.newLevel}
                  </MangaTag>
                )}
              </div>
            </div>
          )}

          {lastReward?.bondLevelUps && lastReward.bondLevelUps.length > 0 && !isOnlineSpectator && (
            <div className="ui-ink-border mt-1.5 flex flex-wrap items-center justify-between gap-2 bg-[var(--ui-soft)] px-3 py-1.5 text-[11px] font-bold">
              <span className="font-black text-[var(--ui-equipped)]">TEAM SYNERGY LEVEL UP!</span>
              <span className="font-mono-num text-[var(--ui-ink)]">
                {lastReward.bondLevelUps.map((b) => `${b.pairLabel} (Lv.${b.newLevel})`).join(' · ')}
              </span>
            </div>
          )}
        </div>

        {/* Fixed Action Footer */}
        <div className="shrink-0 border-t-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] px-3.5 py-2.5 sm:px-4 short:px-2.5 short:py-1.5">
          <div className="flex flex-col gap-2 short:gap-1.5">
            {isOnline ? (
              <>
                {!isOnlineSpectator && isOnlineHost && onOnlineRematch ? (
                  <MangaButton
                    variant="primary"
                    size="lg"
                    font="anton"
                    shadow="sm"
                    fullWidth
                    data-testid="btn-online-rematch"
                    onClick={onOnlineRematch}
                  >
                    Rematch (Return to Room Lobby)
                  </MangaButton>
                ) : (
                  <div className="ui-ink-border bg-[var(--ui-soft)] px-4 py-2 text-center text-xs font-bold text-[var(--ui-muted)]">
                    {isOnlineSpectator
                      ? 'Waiting for room host to start the next match or return to Lobby'
                      : 'Waiting for room host to open rematch...'}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {onOnlineLeaveRoom && (
                    <MangaButton
                      variant="white"
                      size="md"
                      className="flex-1"
                      data-testid="btn-online-leave-gameover"
                      onClick={onOnlineLeaveRoom}
                    >
                      {isOnlineSpectator ? 'Leave Spectator (Lobby)' : 'Leave Room (Lobby)'}
                    </MangaButton>
                  )}
                  <MangaButton
                    variant="dark"
                    size="md"
                    className="flex-1"
                    onClick={onReturnTitle}
                  >
                    Main Menu
                  </MangaButton>
                </div>
              </>
            ) : (
              <>
                {onPrimaryContinue && translatedPrimaryContinue ? (
                  <MangaButton
                    variant="primary"
                    size="lg"
                    font="anton"
                    shadow="sm"
                    fullWidth
                    data-start="true"
                    onClick={onPrimaryContinue}
                  >
                    {translatedPrimaryContinue}
                  </MangaButton>
                ) : (
                  <MangaButton
                    variant="primary"
                    size="lg"
                    font="anton"
                    shadow="sm"
                    fullWidth
                    data-start="true"
                    onClick={onRestart}
                  >
                    {isTraining ? 'Retry Drill' : 'Play Again'}
                  </MangaButton>
                )}

                <div className="flex items-center gap-2">
                  {isTraining &&
                    onPrimaryContinue &&
                    (primaryContinueLabel?.includes('Bài tiếp theo') ||
                      translatedPrimaryContinue?.includes('Next Drill')) && (
                      <MangaButton variant="white" size="sm" className="flex-1" onClick={onRestart}>
                        Retry
                      </MangaButton>
                    )}
                  <MangaButton
                    variant="soft"
                    size="sm"
                    className="flex-1"
                    onClick={isTraining && onOpenTrainingList ? onOpenTrainingList : onOpenSelect}
                  >
                    {isTraining && onOpenTrainingList ? 'Select Drill' : 'Characters & Upgrades'}
                  </MangaButton>
                  <MangaButton
                    variant="dark"
                    size="sm"
                    className="flex-1"
                    onClick={onReturnTitle}
                  >
                    Main Menu
                  </MangaButton>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

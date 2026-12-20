import { useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import {
  getSelectableCourtThemes,
  type CourtSkinId,
  type CourtThemeId,
} from '../game/courtThemes';
import { TOUCH_MODE_LABELS } from '../game/mobileControls';
import {
  TRAINING_DRILLS,
  TRAINING_TIER_META,
  getDrillControlHint,
  getTrainingUnlockStatus,
  type TrainingBestRecord,
  type TrainingDrillDef,
} from '../game/training';
import type {
  PcControlPresetId,
  TouchControlMode,
  TrainingDrillId,
  TrainingGrade,
  TrainingTier,
} from '../game/types';
import {
  MangaButton,
  MangaCard,
  MangaHazardStrip,
  MangaScreenShell,
  MangaTag,
  MangaTopHeader,
  ResourceBar,
} from './ui';

interface TrainingOverlayProps {
  bests: Record<TrainingDrillId, TrainingBestRecord>;
  coins?: number;
  gems?: number;
  recruitTickets?: number;
  specialTickets?: number;
  isTouchDevice?: boolean;
  pcControlPreset?: PcControlPresetId;
  mobileControlMode?: TouchControlMode;
  ownedCourtSkins?: readonly CourtSkinId[];
  equippedCourtSkin?: CourtSkinId | null;
  selectedCourtTheme?: CourtThemeId | null;
  onSelectCourtTheme?: (themeId: CourtThemeId | null) => void;
  onStartDrill: (drillId: TrainingDrillId) => void;
  onStartInteractiveTutorial?: () => void;
  onBack: () => void;
}

type TierFilter = 'all' | TrainingTier;

const TIER_TABS: readonly { id: TierFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'tutorial', label: 'Hướng dẫn' },
  { id: 'beginner', label: 'Cơ bản' },
  { id: 'intermediate', label: 'Trung cấp' },
  { id: 'advanced', label: 'Nâng cao' },
  { id: 'expert', label: 'Chuyên gia' },
];

const FOCUS_LABELS: Record<TrainingDrillDef['focusMetric'], string> = {
  accuracy: 'Độ chính xác',
  timing: 'Canh nhịp Perfect',
  power: 'Sức mạnh & Tốc độ',
  consistency: 'Độ ổn định (Streak)',
  reaction: 'Phản xạ nhanh',
};

const GRADE_TAG_VARIANT: Record<TrainingGrade, 'rarity' | 'primary' | 'equipped' | 'soft'> = {
  'S+': 'rarity',
  S: 'rarity',
  A: 'primary',
  B: 'equipped',
  C: 'soft',
};

export function TrainingOverlay({
  bests,
  coins = 0,
  gems = 0,
  recruitTickets = 0,
  specialTickets = 0,
  isTouchDevice = false,
  pcControlPreset = 'wasd_jkl',
  mobileControlMode = 'basic',
  ownedCourtSkins = ['skin_hinatazaka'],
  equippedCourtSkin = null,
  selectedCourtTheme = null,
  onSelectCourtTheme,
  onStartDrill,
  onStartInteractiveTutorial,
  onBack,
}: TrainingOverlayProps) {
  const unlockStatus = useMemo(() => getTrainingUnlockStatus(bests), [bests]);
  const selectableCourts = useMemo(
    () => getSelectableCourtThemes(ownedCourtSkins),
    [ownedCourtSkins]
  );

  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [selectedDrillId, setSelectedDrillId] = useState<TrainingDrillId>(
    () => unlockStatus.nextTutorialDrillId ?? 'spike'
  );

  const filteredDrills = useMemo(
    () =>
      tierFilter === 'all'
        ? TRAINING_DRILLS
        : TRAINING_DRILLS.filter((drill) => drill.tier === tierFilter),
    [tierFilter]
  );

  const activeDrill = useMemo(() => {
    const found = filteredDrills.find((d) => d.id === selectedDrillId);
    return found ?? filteredDrills[0] ?? TRAINING_DRILLS[0];
  }, [filteredDrills, selectedDrillId]);

  const activeRec = bests[activeDrill.id];
  const activeUnlocked = unlockStatus.unlockedDrillIds.has(activeDrill.id);
  const activeTierMeta = TRAINING_TIER_META[activeDrill.tier];
  const nextTutorialDrill = unlockStatus.nextTutorialDrillId
    ? TRAINING_DRILLS.find((d) => d.id === unlockStatus.nextTutorialDrillId) ?? null
    : null;

  const handleSelectTier = (nextTier: TierFilter) => {
    setTierFilter(nextTier);
    const list =
      nextTier === 'all'
        ? TRAINING_DRILLS
        : TRAINING_DRILLS.filter((drill) => drill.tier === nextTier);
    if (list.length > 0 && !list.some((d) => d.id === selectedDrillId)) {
      setSelectedDrillId(list[0].id);
    }
  };

  return (
    <MangaScreenShell zIndexClass="z-30" ariaLabel="Chế độ Luyện tập">
      {/* Top Header */}
      <MangaTopHeader
        title="Luyện tập"
        onBack={onBack}
        badge={
          <MangaTag variant="primary" mono size="sm">
            {unlockStatus.totalDrillsCleared}/{unlockStatus.totalDrills} bài · Hướng dẫn{' '}
            {unlockStatus.tutorialCompleted}/{unlockStatus.tutorialTotal}
          </MangaTag>
        }
        right={
          <ResourceBar
            gems={gems}
            recruitTickets={recruitTickets}
            specialTickets={specialTickets}
            coins={coins}
          />
        }
      />

      {/* Sub-Bar: Square Tier Filter Tabs + Court Picker + Tutorial Quick CTAs merged into 1 row on short screens */}
      <div
        className="ui-subbar-scroll flex shrink-0 flex-wrap items-center justify-between gap-2 px-2.5 pt-2 short:gap-1.5 short:pt-1 sm:px-4"
        style={{
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
        }}
      >
        <div
          className="ui-ink-border ui-shadow-xs sg-scroll-x flex shrink-0 items-center gap-1 overflow-x-auto bg-white p-1 short:gap-0.5 short:p-0.5"
          role="tablist"
          aria-label="Lọc cấp độ bài tập"
        >
          {TIER_TABS.map((tab) => {
            const active = tierFilter === tab.id;
            const locked = tab.id !== 'all' && !unlockStatus.unlockedTiers[tab.id];
            const tierCount =
              tab.id === 'all'
                ? TRAINING_DRILLS.length
                : TRAINING_DRILLS.filter((d) => d.tier === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-training-tier={tab.id}
                onClick={() => handleSelectTier(tab.id)}
                className={`ui-pressable flex min-h-[30px] shrink-0 cursor-pointer items-center gap-1 px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap transition-colors short:min-h-[26px] short:px-2 short:py-0.5 short:text-[10px] ${
                  active
                    ? 'ui-ink-border bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                    : 'border-2 border-transparent text-[var(--ui-ink)] hover:bg-[var(--ui-soft)]'
                }`}
              >
                {locked && <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
                <span>{tab.label}</span>
                <span className="font-mono-num opacity-75">({tierCount})</span>
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5 short:flex-nowrap short:gap-1">
          {onSelectCourtTheme && (
            <div className="ui-ink-border ui-shadow-xs flex shrink-0 items-center gap-1.5 bg-white px-2.5 py-1.5 short:px-1.5 short:py-1">
              <span className="text-[11px] font-extrabold text-[var(--ui-muted)] short:text-[10px]">Sân:</span>
              <select
                aria-label="Chọn sân luyện tập"
                data-testid="select-training-court-theme"
                value={selectedCourtTheme ?? ''}
                onChange={(e) =>
                  onSelectCourtTheme(
                    e.target.value ? (e.target.value as CourtThemeId) : null
                  )
                }
                className="cursor-pointer bg-transparent text-xs font-black text-[var(--ui-ink)] focus:outline-none short:text-[10.5px]"
              >
                <option value="">
                  {equippedCourtSkin
                    ? `Trang bị (${selectableCourts.find((t) => t.id === equippedCourtSkin)?.shortLabel ?? 'Skin'})`
                    : 'Mặc định (Sân Sáng)'}
                </option>
                {selectableCourts.map((theme) => (
                  <option key={theme.id} value={theme.id}>
                    {theme.category === 'club_skin' ? `★ ${theme.name}` : theme.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {onStartInteractiveTutorial && (
            <MangaButton
              variant="dark"
              size="sm"
              className="short:min-h-[28px] short:px-2 short:py-0.5 short:text-[10px]"
              data-testid="btn-start-6step-tutorial"
              onClick={onStartInteractiveTutorial}
            >
              Hướng dẫn 6 Bước (+350 Xu)
            </MangaButton>
          )}

          <MangaButton
            variant="cobalt"
            size="sm"
            className="short:min-h-[28px] short:px-2 short:py-0.5 short:text-[10px]"
            data-training-tutorial-cta="true"
            onClick={() => onStartDrill(nextTutorialDrill ? nextTutorialDrill.id : 'tutorial_movement')}
          >
            {nextTutorialDrill
              ? `Hướng dẫn Bước ${nextTutorialDrill.tutorialStep}/${unlockStatus.tutorialTotal} ▸`
              : `Ôn Hướng dẫn (${unlockStatus.tutorialCompleted}/${unlockStatus.tutorialTotal})`}
          </MangaButton>
        </div>
      </div>

      {/* Main Two-Pane Layout (55% left list / 45% right detail in mobile landscape) */}
      <div
        className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden px-2.5 py-2 short:gap-2 short:py-1.5 land:grid-cols-[55%_minmax(0,45%)] sm:px-4 lg:grid-cols-[minmax(280px,38%)_minmax(0,1fr)]"
        style={{
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
        }}
      >
        {/* Left Pane: 23-Drill Catalog */}
        <section
          className="sg-scroll ui-scroll-pad flex h-full min-h-0 flex-col gap-2 overflow-y-auto short:gap-1"
          aria-label="Danh sách bài tập"
        >
          {tierFilter !== 'all' && !unlockStatus.unlockedTiers[tierFilter] && (
            <MangaCard variant="claimable" shadow="xs" className="px-3 py-2">
              <div className="text-xs font-black text-[var(--ui-ink)]">
                🔒 Cấp {TRAINING_TIER_META[tierFilter].label} chưa mở khóa hoàn toàn
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-[var(--ui-muted)]">
                {unlockStatus.tierRequirementText[tierFilter]}
              </div>
            </MangaCard>
          )}

          {filteredDrills.map((drill) => {
            const rec = bests[drill.id];
            const unlocked = unlockStatus.unlockedDrillIds.has(drill.id);
            const selected = drill.id === activeDrill.id;
            const tierMeta = TRAINING_TIER_META[drill.tier];
            const grade = rec?.bestGrade ?? null;

            return (
              <button
                key={drill.id}
                type="button"
                data-drill-select={drill.id}
                onClick={() => setSelectedDrillId(drill.id)}
                className={`ui-pressable flex w-full cursor-pointer items-center justify-between gap-2 p-2.5 text-left transition-all ${
                  selected
                    ? 'border-[2.5px] border-[var(--ui-accent)] bg-white ring-2 ring-[var(--ui-ink)] ui-shadow-sm'
                    : unlocked
                      ? 'ui-ink-border bg-white ui-shadow-xs hover:bg-[var(--ui-claimable)]'
                      : 'ui-ink-border bg-[var(--ui-soft)] opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="h-9 w-1.5 shrink-0"
                    style={{ backgroundColor: unlocked ? drill.accentColor : '#6B7280' }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="shrink-0 border border-[var(--ui-ink)] px-1.5 py-0.5 text-[10px] font-black tracking-wide text-white"
                        style={{ backgroundColor: unlocked ? tierMeta.accent : '#6B7280' }}
                      >
                        {drill.tutorialStep ? `BƯỚC ${drill.tutorialStep}` : tierMeta.badge}
                      </span>
                      <span className="font-anton truncate text-sm tracking-wide text-[var(--ui-ink)] uppercase">
                        {drill.name}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] font-semibold text-[var(--ui-muted)]">
                      {drill.subtitle} · {drill.repsTotal} lượt
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-0.5">
                  {!unlocked ? (
                    <MangaTag variant="soft">🔒 Khóa</MangaTag>
                  ) : grade ? (
                    <MangaTag
                      variant={GRADE_TAG_VARIANT[grade]}
                      rarity={grade === 'S+' || grade === 'S' ? grade : undefined}
                      mono
                      size="sm"
                    >
                      {grade}
                    </MangaTag>
                  ) : (
                    <MangaTag variant="yellow">Mới</MangaTag>
                  )}
                  {unlocked && rec && rec.sessionsPlayed > 0 && (
                    <span className="font-mono-num text-[10px] font-bold text-[var(--ui-muted)]">
                      {rec.bestAccuracyPct}% · {rec.bestScore}đ
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </section>

        {/* Right Pane: Selected Drill Briefing & Personal Records */}
        <MangaCard
          variant="white"
          shadow="md"
          className="sg-scroll flex h-full min-h-0 flex-col justify-between gap-3 overflow-y-auto p-3.5 short:gap-2 short:p-2"
          aria-label="Chi tiết bài tập"
        >
          <div className="flex flex-col gap-3 short:gap-1.5">
            {/* Dark Hero Drill Header */}
            <div className="ui-ink-border overflow-hidden bg-[var(--ui-ink)] text-white shadow-[4px_4px_0_var(--ui-primary)]">
              <MangaHazardStrip heightClass="h-1.5" />
              <div className="flex items-start justify-between gap-3 p-3.5 short:p-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <MangaTag variant="yellow" skew>
                      {activeDrill.tutorialStep
                        ? `HƯỚNG DẪN BƯỚC ${activeDrill.tutorialStep}/8`
                        : activeTierMeta.label.toUpperCase()}
                    </MangaTag>
                    <MangaTag variant="primary">
                      {activeDrill.repsTotal} lượt · {FOCUS_LABELS[activeDrill.focusMetric]}
                    </MangaTag>
                  </div>
                  <h2 className="font-anton mt-1.5 text-2xl leading-tight tracking-wide text-white uppercase">
                    {activeDrill.name}
                  </h2>
                  <div className="text-xs font-semibold text-white/80">
                    {activeDrill.subtitle}
                  </div>
                </div>

                {/* Personal Best Grade Stamp */}
                <div className="flex shrink-0 flex-col items-center border-2 border-[var(--ui-accent)] bg-[var(--ui-ink-elevated)] px-3 py-1.5 text-center">
                  <span className="text-[9px] font-extrabold tracking-wider text-[var(--ui-cyan)] uppercase">
                    HẠNG CAO NHẤT
                  </span>
                  <span className="font-anton text-2xl leading-none text-[var(--ui-accent)]">
                    {activeRec?.bestGrade ?? '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Description & Contextual Controls Tip */}
            <div className="ui-ink-border bg-[var(--ui-soft)] p-3">
              <p className="text-xs leading-relaxed font-semibold text-[var(--ui-ink)] sm:text-sm">
                {activeDrill.description}
              </p>
              <div className="ui-ink-border mt-2.5 flex items-start gap-2 bg-white px-2.5 py-2">
                <MangaTag variant="dark" size="sm">
                  {isTouchDevice
                    ? `CẢM ỨNG · ${TOUCH_MODE_LABELS[mobileControlMode].toUpperCase()}`
                    : 'PHÍM TẮT'}
                </MangaTag>
                <span
                  data-testid="training-drill-control-hint"
                  className="text-xs font-extrabold text-[var(--ui-ink)]"
                >
                  {getDrillControlHint(activeDrill, pcControlPreset, mobileControlMode, isTouchDevice)}
                </span>
              </div>
            </div>

            {/* Personal Records (2x3 Stat Grid) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-anton text-sm tracking-wide text-[var(--ui-ink)] uppercase">
                  Kỷ lục cá nhân
                </span>
                <span className="font-mono-num text-xs font-bold text-[var(--ui-muted)]">
                  Đã tập {activeRec?.sessionsPlayed ?? 0} lần
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  {
                    label: 'Điểm cao',
                    value: `${activeRec?.bestScore ?? 0}`,
                    tone: 'text-[var(--ui-ink)]',
                  },
                  {
                    label: 'Chính xác',
                    value: `${activeRec?.bestAccuracyPct ?? 0}%`,
                    tone: 'text-[var(--ui-primary)]',
                  },
                  {
                    label: 'Canh nhịp',
                    value: `${activeRec?.bestTimingPct ?? 0}%`,
                    tone: 'text-[var(--ui-equipped)]',
                  },
                  {
                    label: 'Chuỗi dài nhất',
                    value: `×${activeRec?.bestStreak ?? 0}`,
                    tone: 'text-[var(--ui-ink)]',
                  },
                  {
                    label: 'Tốc độ tối đa',
                    value:
                      activeRec?.bestPeakSpeedKmh && activeRec.bestPeakSpeedKmh > 0
                        ? `${activeRec.bestPeakSpeedKmh} km/h`
                        : '—',
                    tone: 'text-[var(--ui-danger)]',
                  },
                  {
                    label: 'Nhanh nhất',
                    value:
                      activeRec?.fastestTimeSec && activeRec.fastestTimeSec > 0
                        ? `${activeRec.fastestTimeSec.toFixed(1)}s`
                        : '—',
                    tone: 'text-[var(--ui-primary)]',
                  },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="ui-ink-border bg-[var(--ui-soft)] px-2 py-2"
                  >
                    <div className={`font-mono-num text-sm font-black ${metric.tone}`}>
                      {metric.value}
                    </div>
                    <div className="text-[10px] font-bold text-[var(--ui-muted)]">
                      {metric.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Reward Strip */}
            <div className="ui-ink-border flex flex-wrap items-center justify-between gap-2 bg-[var(--ui-claimable)] px-3 py-2">
              <span className="text-xs font-extrabold text-[var(--ui-ink)]">
                Thưởng cơ bản (+ thưởng hạng S/S+)
              </span>
              <div className="font-mono-num flex items-center gap-2.5 text-xs font-black">
                <span className="text-[var(--ui-danger)]">+{activeDrill.rewardExpBase} EXP</span>
                <span className="text-[var(--ui-ink)]">+{activeDrill.rewardCoinsBase} Xu</span>
                <span className="text-[var(--ui-primary)]">+{activeDrill.rewardGemsBase} Ngọc</span>
              </div>
            </div>
          </div>

          {/* Primary Action Footer */}
          <div>
            {activeUnlocked ? (
              <MangaButton
                variant="primary"
                size="lg"
                font="anton"
                fullWidth
                shadow="sm"
                data-training-drill={activeDrill.id}
                onClick={() => onStartDrill(activeDrill.id)}
              >
                TẬP NGAY — {activeDrill.name}
              </MangaButton>
            ) : (
              <div className="ui-ink-border bg-[var(--ui-soft)] px-3.5 py-2.5 text-center">
                <div className="font-anton text-sm tracking-wide text-[var(--ui-muted)] uppercase">
                  🔒 Bài tập chưa mở khóa
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[var(--ui-ink)]">
                  {unlockStatus.tierRequirementText[activeDrill.tier]}
                </div>
              </div>
            )}
          </div>
        </MangaCard>
      </div>
    </MangaScreenShell>
  );
}

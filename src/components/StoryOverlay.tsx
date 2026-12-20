import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Sparkles, Users } from 'lucide-react';
import { resolveClubBackgroundSrc } from '../game/characterAssets';
import {
  ALL_STORY_MATCHES,
  CHARACTER_SIDE_STORIES,
  STORY_CHAPTERS,
  STORY_SCENE_META,
  filterDialogueLinesByFlags,
  getRivalClubById,
  getStoryProgressionSummary,
  type CharacterSideStoryDef,
  type DialogueChoice,
  type DialogueLine,
  type StoryMatchDef,
  type StorySceneBg,
} from '../game/modes';
import { getStoryScriptedLineup } from '../game/progression';
import { resolveEmotionVisuals } from '../game/storyEmotionMapper';
import { getRelationshipProgress } from '../game/synergy';
import type { CharacterData, RelationshipProgress } from '../game/types';
import { CharacterPortrait, resolveAnyCharacter } from './CharacterPortrait';
import { LobbyCharacterFigure } from './LobbyCharacterFigure';
import { StorySceneBackground } from './StorySceneBackground';
import {
  MangaButton,
  MangaCard,
  MangaModal,
  MangaProgressBar,
  MangaScreenShell,
  MangaTag,
  MangaTopHeader,
  ResourceBar,
} from './ui';

export type StoryDialoguePhase =
  | 'pre'
  | 'post_win'
  | 'post_lose'
  | 'side_story'
  | 'replay_post'
  | 'tour_intro'
  | 'tour_semi'
  | 'tour_final'
  | 'tour_champion'
  | 'tour_defeat'
  | 'event_intro'
  | 'event_win'
  | 'event_lose'
  | 'event_story';

function findSpeakerData(speakerId: string, clubId?: string): CharacterData {
  if (clubId) {
    const club = getRivalClubById(clubId);
    const rivalMatch = club.roster.find((p) => p.id === speakerId);
    if (rivalMatch) return rivalMatch;
  }
  return resolveAnyCharacter(speakerId);
}

interface StoryOverlayProps {
  completedMatchIds: string[];
  completedSideStoryIds?: string[];
  relationships?: Record<string, RelationshipProgress>;
  coins?: number;
  gems?: number;
  recruitTickets?: number;
  specialTickets?: number;
  useFreeLineup?: boolean;
  onToggleFreeLineup?: (enabled: boolean) => void;
  playerLineupIds?: readonly string[];
  unlockedCharacterIds?: readonly string[];
  onSelectMatch: (match: StoryMatchDef, replayDialogueOnly?: boolean) => void;
  onSelectSideStory?: (sideStory: CharacterSideStoryDef) => void;
  onBack: () => void;
}

export function StoryOverlay({
  completedMatchIds,
  completedSideStoryIds = [],
  relationships = {},
  coins = 0,
  gems = 0,
  recruitTickets = 0,
  specialTickets = 0,
  useFreeLineup = false,
  onToggleFreeLineup,
  playerLineupIds = ['mei', 'haru', 'toma'],
  unlockedCharacterIds = ['mei', 'haru', 'toma'],
  onSelectMatch,
  onSelectSideStory,
  onBack,
}: StoryOverlayProps) {
  const progress = useMemo(
    () => getStoryProgressionSummary(completedMatchIds, completedSideStoryIds),
    [completedMatchIds, completedSideStoryIds]
  );

  const [tab, setTab] = useState<'campaign' | 'side'>('campaign');
  const [chapterIdx, setChapterIdx] = useState<number>(() => {
    const firstIncomplete = STORY_CHAPTERS.findIndex(
      (ch) =>
        progress.unlockedChapterIds.has(ch.id) &&
        ch.matches.some((m) => !completedMatchIds.includes(m.id))
    );
    return firstIncomplete >= 0 ? firstIncomplete : 0;
  });
  const [selectedSideId, setSelectedSideId] = useState<string>(CHARACTER_SIDE_STORIES[0].id);

  const chapter = STORY_CHAPTERS[chapterIdx] ?? STORY_CHAPTERS[0];
  const chapterUnlocked = progress.unlockedChapterIds.has(chapter.id);
  const chapterScene = STORY_SCENE_META[chapter.sceneBg];

  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);

  // Determine the active/expanded match within the current chapter
  const activeMatchId = useMemo(() => {
    if (expandedMatchId && chapter.matches.some((m) => m.id === expandedMatchId)) {
      return expandedMatchId;
    }
    const firstIncomplete = chapter.matches.find((m) => !completedMatchIds.includes(m.id));
    return firstIncomplete?.id ?? chapter.matches[0]?.id ?? null;
  }, [chapter, completedMatchIds, expandedMatchId]);

  const activeSide =
    CHARACTER_SIDE_STORIES.find((s) => s.id === selectedSideId) ?? CHARACTER_SIDE_STORIES[0];
  const activeSideUnlocked = progress.unlockedSideStoryIds.has(activeSide.id);
  const activeSideDone = completedSideStoryIds.includes(activeSide.id);
  const [bondA, bondB] = activeSide.bondPair ?? [activeSide.characterId, activeSide.partnerId];
  const activeSideBond = getRelationshipProgress(relationships, bondA, bondB);
  const activeSideCharA = resolveAnyCharacter(activeSide.characterId);
  const activeSideCharB = resolveAnyCharacter(activeSide.partnerId);
  const sideBackdropSrc = resolveClubBackgroundSrc(activeSideCharA.schoolName);

  return (
    <MangaScreenShell zIndexClass="z-30" ariaLabel="Chế độ Cốt truyện">
      {/* Top Header Bar */}
      <MangaTopHeader
        title="Cốt truyện"
        onBack={onBack}
        badge={
          <MangaTag variant="primary" mono size="sm">
            {progress.completedMainMatches}/{ALL_STORY_MATCHES.length} trận ·{' '}
            {progress.completedSideStories}/{CHARACTER_SIDE_STORIES.length} ngoại truyện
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

      {/* Sub-Bar: Campaign / Side Stories Square Tabs + Story Free-Lineup Toggle */}
      <div
        className="ui-subbar-scroll flex shrink-0 flex-wrap items-center justify-between gap-2 px-2.5 pt-2 short:gap-1.5 short:pt-1 sm:px-4"
        style={{
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
        }}
      >
        <div
          className="ui-ink-border ui-shadow-xs inline-flex shrink-0 items-center gap-1 bg-white p-1 short:gap-0.5 short:p-0.5"
          role="tablist"
          aria-label="Chọn mục cốt truyện"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'campaign'}
            data-story-tab="campaign"
            onClick={() => setTab('campaign')}
            className={`ui-pressable min-h-[32px] cursor-pointer px-3 py-1 text-xs font-extrabold whitespace-nowrap transition-colors short:min-h-[28px] short:px-2 short:py-0.5 short:text-[11px] ${
              tab === 'campaign'
                ? 'ui-ink-border bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                : 'border-2 border-transparent text-[var(--ui-ink)] hover:bg-[var(--ui-soft)]'
            }`}
          >
            Chiến dịch ({STORY_CHAPTERS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'side'}
            data-story-tab="side"
            onClick={() => setTab('side')}
            className={`ui-pressable min-h-[32px] cursor-pointer px-3 py-1 text-xs font-extrabold whitespace-nowrap transition-colors short:min-h-[28px] short:px-2 short:py-0.5 short:text-[11px] ${
              tab === 'side'
                ? 'ui-ink-border bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                : 'border-2 border-transparent text-[var(--ui-ink)] hover:bg-[var(--ui-soft)]'
            }`}
          >
            Ngoại truyện ({CHARACTER_SIDE_STORIES.length})
          </button>
        </div>

        {tab === 'campaign' && onToggleFreeLineup ? (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={useFreeLineup}
              data-testid="toggle-story-free-lineup"
              onClick={() => onToggleFreeLineup(!useFreeLineup)}
              className={`ui-pressable ui-ink-border ui-shadow-xs flex min-h-[36px] cursor-pointer items-center gap-2 px-3 py-1 text-xs font-black whitespace-nowrap transition-colors short:min-h-[28px] short:gap-1 short:px-2 short:py-0.5 short:text-[10.5px] ${
                useFreeLineup
                  ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                  : 'bg-white text-[var(--ui-ink)] hover:bg-[var(--ui-soft)]'
              }`}
            >
              <Users className="h-3.5 w-3.5 shrink-0 short:h-3 short:w-3" aria-hidden="true" />
              <span>Nhân vật tự do</span>
              <span
                className={`border border-[var(--ui-ink)] px-1.5 py-0.5 text-[10px] font-black uppercase short:px-1 short:text-[9px] ${
                  useFreeLineup
                    ? 'bg-[var(--ui-ink)] text-[var(--ui-accent)]'
                    : 'bg-[var(--ui-soft)] text-[var(--ui-muted)]'
                }`}
              >
                {useFreeLineup ? 'BẬT · Đội hình bạn' : 'TẮT · Theo kịch bản'}
              </span>
            </button>
          </div>
        ) : (
          <span className="font-mono-num hidden shrink-0 text-xs font-bold text-[var(--ui-muted)] md:inline">
            {tab === 'campaign'
              ? `${chapter.code} · ${chapter.arcTheme}`
              : `${activeSideCharA.name} × ${activeSideCharB.name}`}
          </span>
        )}
      </div>

      {/* Main Content */}
      {tab === 'campaign' ? (
        <div
          className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden px-2.5 py-2 short:gap-2 short:py-1.5 land:grid-cols-[minmax(195px,40%)_minmax(0,1fr)] sm:px-4 lg:grid-cols-[minmax(270px,33%)_minmax(0,1fr)]"
          style={{
            paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
          }}
        >
          {/* Left Pane: Chapter Selector Cards */}
          <section
            className="sg-scroll ui-scroll-pad flex h-full min-h-0 flex-col gap-2 overflow-y-auto short:gap-1.5"
            aria-label="Danh sách 7 chương cốt truyện"
          >
            {STORY_CHAPTERS.map((ch, idx) => {
              const active = idx === chapterIdx;
              const unlocked = progress.unlockedChapterIds.has(ch.id);
              const doneCount = ch.matches.filter((m) => completedMatchIds.includes(m.id)).length;
              const allDone = doneCount === ch.matches.length;
              const firstMatch = ch.matches[0];
              const featuredClub = firstMatch ? getRivalClubById(firstMatch.clubId) : null;
              const featuredChar = featuredClub?.roster[0];

              return (
                <button
                  key={ch.id}
                  type="button"
                  data-story-chapter={ch.id}
                  onClick={() => {
                    setChapterIdx(idx);
                    setExpandedMatchId(null);
                  }}
                  className={`ui-pressable flex w-full cursor-pointer items-center gap-3 p-2.5 text-left transition-all ${
                    active
                      ? 'border-[2.5px] border-[var(--ui-accent)] bg-white ring-2 ring-[var(--ui-ink)] ui-shadow-sm'
                      : unlocked
                        ? 'ui-ink-border bg-white ui-shadow-xs hover:bg-[var(--ui-claimable)]'
                        : 'ui-ink-border bg-[var(--ui-soft)]/90 opacity-80 hover:opacity-100'
                  }`}
                >
                  {/* Real Character Portrait Thumbnail */}
                  <div className="ui-ink-border relative h-14 w-12 shrink-0 overflow-hidden bg-[var(--ui-soft)]">
                    {featuredChar ? (
                      <CharacterPortrait
                        data={featuredChar}
                        size={48}
                        className={`h-full w-full ${unlocked ? '' : 'grayscale opacity-70'}`}
                      />
                    ) : (
                      <div className="h-full w-full bg-[var(--ui-ink)]" />
                    )}
                    {!unlocked && (
                      <div className="absolute inset-0 flex items-center justify-center bg-[var(--ui-ink)]/55 text-white">
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <MangaTag variant={active ? 'primary' : unlocked ? 'dark' : 'soft'} mono>
                        {ch.code}
                      </MangaTag>
                      {allDone && <MangaTag variant="equipped">Hoàn thành</MangaTag>}
                    </div>
                    <div className="font-anton mt-1 truncate text-base leading-tight tracking-wide text-[var(--ui-ink)] uppercase">
                      {ch.title}
                    </div>
                    <div className="font-mono-num mt-0.5 truncate text-[11px] font-extrabold text-[var(--ui-primary)]">
                      {unlocked ? `${doneCount}/${ch.matches.length} trận` : 'Đã khóa'}
                    </div>
                  </div>
                </button>
              );
            })}
          </section>

          {/* Right Pane: Scene Banner + Chapter Matches */}
          <section
            className="sg-scroll ui-scroll-pad flex h-full min-h-0 flex-col gap-3 overflow-y-auto short:gap-1.5"
            aria-label="Chi tiết chương cốt truyện"
          >
            {/* Dark Scene Banner with Real Procedural Art + Location Sticker */}
            <div className="ui-ink-border-thick relative min-h-[112px] shrink-0 overflow-hidden bg-[var(--ui-ink)] shadow-[4px_4px_0_var(--ui-primary)] short:min-h-[68px]">
              <div className="pointer-events-none absolute inset-0 opacity-65">
                <StorySceneBackground sceneId={chapter.sceneBg} />
              </div>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--ui-ink)]/92 via-[var(--ui-ink)]/40 to-transparent" />

              <div className="relative z-10 flex h-full flex-col justify-between gap-2 p-3.5 short:gap-1 short:p-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <MangaTag variant="yellow" mono>
                      {chapter.code}
                    </MangaTag>
                    <MangaTag variant="dark">{chapter.arcTheme}</MangaTag>
                  </div>
                  <span className="font-mono-num text-[11px] font-bold text-white/85">
                    {chapter.matches.filter((m) => completedMatchIds.includes(m.id)).length}/
                    {chapter.matches.length} trận hoàn thành
                  </span>
                </div>

                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div className="ui-ink-border inline-block bg-white px-3 py-1 shadow-[3px_3px_0_var(--ui-accent)]">
                    <span className="font-anton text-base tracking-wide text-[var(--ui-ink)] uppercase sm:text-lg">
                      {chapterScene.label} · {chapterScene.timeLabel}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="font-anton text-sm tracking-wide text-[var(--ui-accent)] uppercase">
                      {chapter.title}
                    </div>
                    <div className="text-[11px] font-semibold text-white/85">{chapter.subtitle}</div>
                  </div>
                </div>
              </div>
            </div>

            {!chapterUnlocked && (
              <MangaCard variant="claimable" shadow="xs" className="px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs font-black text-[var(--ui-ink)] uppercase">
                  <Lock className="h-3.5 w-3.5 text-[var(--ui-danger)]" aria-hidden="true" />
                  <span>Chương này chưa mở khóa</span>
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[var(--ui-muted)]">
                  {progress.chapterRequirementText[chapter.id]}
                </div>
              </MangaCard>
            )}

            {/* Match Cards (Active expanded card + compact expandable next cards per 06-story-campaign.png) */}
            <div className="flex flex-col gap-2.5">
              {chapter.matches.map((match, mIdx) => {
                const club = getRivalClubById(match.clubId);
                const completed = completedMatchIds.includes(match.id);
                const isExpanded = match.id === activeMatchId;
                const diffLabel =
                  match.difficulty === 'easy'
                    ? 'Dễ'
                    : match.difficulty === 'normal'
                      ? 'Vừa'
                      : 'Khó';
                const avgAtk = Math.round(
                  club.roster.reduce((s, p) => s + p.attributes.attack, 0) / club.roster.length
                );
                const avgDef = Math.round(
                  club.roster.reduce((s, p) => s + p.attributes.defense, 0) / club.roster.length
                );
                const avgBlk = Math.round(
                  club.roster.reduce((s, p) => s + p.attributes.block, 0) / club.roster.length
                );
                const hasChoices =
                  match.preDialogue.some((l) => Boolean(l.choices?.length)) ||
                  match.postWinDialogue.some((l) => Boolean(l.choices?.length));
                const prevMatch = mIdx > 0 ? chapter.matches[mIdx - 1] : null;
                const prevDone = !prevMatch || completedMatchIds.includes(prevMatch.id);

                if (!isExpanded) {
                  return (
                    <MangaCard
                      key={match.id}
                      variant="white"
                      shadow="xs"
                      onClick={() => setExpandedMatchId(match.id)}
                      className={`flex cursor-pointer flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 transition-colors hover:bg-[var(--ui-claimable)] ${
                        chapterUnlocked ? '' : 'opacity-70'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-anton text-base tracking-wide text-[var(--ui-ink)] uppercase">
                            {match.title}
                          </span>
                          {completed && <MangaTag variant="equipped">Đã thắng</MangaTag>}
                        </div>
                        <div className="truncate text-xs font-semibold text-[var(--ui-muted)]">
                          {match.opponentDisplay ?? `${club.name} · ${club.playStyleLabel}`}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {!chapterUnlocked ? (
                          <MangaTag variant="soft">🔒 Khóa</MangaTag>
                        ) : !prevDone && !completed ? (
                          <span className="ui-ink-border bg-[var(--ui-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--ui-muted)]">
                            Hoàn thành trận trước hoặc bấm để xem
                          </span>
                        ) : (
                          <MangaButton
                            variant="primary"
                            size="sm"
                            font="anton"
                            data-story-match={match.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectMatch(match, false);
                            }}
                          >
                            {completed ? 'ĐẤU LẠI' : 'BẮT ĐẦU'}
                          </MangaButton>
                        )}
                      </div>
                    </MangaCard>
                  );
                }

                return (
                  <MangaCard
                    key={match.id}
                    variant="white"
                    shadow="md"
                    className={`flex flex-col gap-3 p-4 ${chapterUnlocked ? '' : 'opacity-80'}`}
                  >
                    {/* Top row: Difficulty / Status tag + Reward box */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <MangaTag variant={completed ? 'equipped' : 'yellow'}>
                            {completed ? 'Đã thắng' : `Độ khó: ${diffLabel}`}
                          </MangaTag>
                          {hasChoices && (
                            <MangaTag variant="cyan">
                              <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" />
                              Có lựa chọn tăng Độ ăn ý
                            </MangaTag>
                          )}
                        </div>
                        <h3 className="font-anton mt-1.5 text-xl leading-tight tracking-wide text-[var(--ui-ink)] uppercase">
                          {match.title}
                        </h3>
                        <div className="mt-0.5 text-xs font-bold text-[var(--ui-muted)]">
                          {match.opponentDisplay ?? `${club.name} · ${club.playStyleLabel}`}
                        </div>
                        {match.summary && (
                          <p className="mt-1 text-xs font-medium text-[var(--ui-muted)]">
                            {match.summary}
                          </p>
                        )}
                      </div>

                      {/* Reward Chip */}
                      <div className="ui-ink-border font-mono-num shrink-0 bg-[var(--ui-soft)] px-2.5 py-1.5 text-xs font-black text-[var(--ui-primary)]">
                        +{match.rewardExp} EXP · +{match.rewardCoins} Xu
                        {(match.rewardGems ?? 160) > 0 ? ` · +${match.rewardGems ?? 160} Ngọc` : ''}
                      </div>
                    </div>

                    {/* Middle Row: 3 Rival Portraits Left + 3 Dark Stat Tags Right (matching 06-story-campaign.png) */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[var(--ui-ink)]/10 pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {club.roster.map((p) => (
                          <div
                            key={p.id}
                            className="ui-ink-border flex items-center gap-2 bg-[var(--ui-soft)] px-2 py-1.5"
                          >
                            <CharacterPortrait
                              data={p}
                              size={36}
                              className="ui-ink-border shrink-0"
                            />
                            <div className="min-w-0 pr-1">
                              <div className="truncate text-xs leading-tight font-black text-[var(--ui-ink)]">
                                {p.name}
                              </div>
                              <div className="font-mono-num text-[10px] font-extrabold text-[var(--ui-primary)]">
                                {p.role}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-num ui-ink-border bg-[var(--ui-ink)] px-2.5 py-1 text-xs font-black text-white">
                          {avgAtk} Công TB
                        </span>
                        <span className="font-mono-num ui-ink-border bg-[var(--ui-ink)] px-2.5 py-1 text-xs font-black text-white">
                          {avgDef} Thủ TB
                        </span>
                        <span className="font-mono-num ui-ink-border bg-[var(--ui-ink)] px-2.5 py-1 text-xs font-black text-white">
                          {avgBlk} Chắn TB
                        </span>
                      </div>
                    </div>

                    {/* Active Deployment Mode Preview (Scripted Hinatazaka vs Free Player Lineup) */}
                    {(() => {
                      const scriptedInfo = getStoryScriptedLineup(match);
                      const activeIds = useFreeLineup ? playerLineupIds : scriptedInfo.lineupIds;
                      const ownedSet = new Set(unlockedCharacterIds);
                      return (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ui-ink)]/10 bg-[var(--ui-soft)]/70 px-2.5 py-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <MangaTag variant={useFreeLineup ? 'yellow' : 'primary'} size="xs">
                              {useFreeLineup ? 'Đội hình tự do' : `Kịch bản · ${scriptedInfo.teamName}`}
                            </MangaTag>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {activeIds.map((cid) => {
                                const ch = resolveAnyCharacter(cid);
                                const isBorrowed = !useFreeLineup && !ownedSet.has(cid);
                                return (
                                  <span
                                    key={cid}
                                    className="inline-flex items-center gap-1 border border-[var(--ui-ink)] bg-white px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--ui-ink)]"
                                  >
                                    <CharacterPortrait
                                      characterId={cid}
                                      size={20}
                                      className="h-5 w-5 shrink-0"
                                    />
                                    <span>{ch.name}</span>
                                    {isBorrowed && (
                                      <span className="bg-[var(--ui-ink)] px-1 text-[9px] font-black text-[var(--ui-accent)]">
                                        Trợ chiến
                                      </span>
                                    )}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                          {!useFreeLineup && (
                            <span className="text-[10px] font-bold text-[var(--ui-muted)]">
                              Nhân vật kịch bản chưa sở hữu sẽ được cấp tạm cho trận này
                            </span>
                          )}
                        </div>
                      );
                    })()}

                    {/* Bottom Action Row */}
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      {completed && (
                        <MangaButton
                          variant="white"
                          size="md"
                          onClick={() => onSelectMatch(match, true)}
                        >
                          Xem hội thoại
                        </MangaButton>
                      )}
                      <MangaButton
                        variant="primary"
                        size="lg"
                        font="anton"
                        disabled={!chapterUnlocked}
                        data-story-match={match.id}
                        onClick={() => onSelectMatch(match, false)}
                      >
                        {!chapterUnlocked ? '🔒 KHÓA' : completed ? 'ĐẤU LẠI' : 'BẮT ĐẦU'}
                      </MangaButton>
                    </div>
                  </MangaCard>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        /* ================================================================ */
        /* SIDE STORIES TWO-PANE VIEW (matching 07-story-side.png)          */
        /* ================================================================ */
        <div
          className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden px-2.5 py-2 short:gap-2 short:py-1.5 land:grid-cols-[minmax(195px,40%)_minmax(0,1fr)] sm:px-4 lg:grid-cols-[minmax(280px,38%)_minmax(0,1fr)]"
          style={{
            paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
          }}
        >
          {/* Left Pane: Side Story Pair Cards */}
          <section
            className="sg-scroll ui-scroll-pad flex h-full min-h-0 flex-col gap-2 overflow-y-auto short:gap-1.5"
            aria-label="Danh sách ngoại truyện nhân vật"
          >
            {CHARACTER_SIDE_STORIES.map((side) => {
              const unlocked = progress.unlockedSideStoryIds.has(side.id);
              const done = completedSideStoryIds.includes(side.id);
              const selected = side.id === activeSide.id;
              const charA = resolveAnyCharacter(side.characterId);
              const charB = resolveAnyCharacter(side.partnerId);

              return (
                <button
                  key={side.id}
                  type="button"
                  data-side-story-select={side.id}
                  onClick={() => setSelectedSideId(side.id)}
                  className={`ui-pressable flex w-full cursor-pointer items-center justify-between gap-2.5 p-2.5 text-left transition-all ${
                    selected
                      ? 'border-[2.5px] border-[var(--ui-accent)] bg-white ring-2 ring-[var(--ui-ink)] ui-shadow-sm'
                      : unlocked
                        ? 'ui-ink-border bg-white ui-shadow-xs hover:bg-[var(--ui-claimable)]'
                        : 'ui-ink-border bg-[var(--ui-soft)] opacity-80'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex shrink-0 items-center">
                      <CharacterPortrait
                        characterId={side.characterId}
                        size={38}
                        expression="happy"
                        className="ui-ink-border"
                      />
                      <CharacterPortrait
                        characterId={side.partnerId}
                        size={38}
                        expression="normal"
                        className="ui-ink-border -ml-0.5"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-anton truncate text-base tracking-wide text-[var(--ui-ink)]">
                        {charA.name} × {charB.name}
                      </div>
                      <div className="truncate text-[11px] font-semibold text-[var(--ui-muted)]">
                        {side.subtitle}
                      </div>
                    </div>
                  </div>
                  <MangaTag
                    variant={!unlocked ? 'soft' : done ? 'dark' : 'danger'}
                  >
                    {!unlocked ? '🔒 Khóa' : done ? 'Đã đọc' : 'Mới'}
                  </MangaTag>
                </button>
              );
            })}
          </section>

          {/* Right Pane: Real Pair Artwork Stage + Bond Bar + CTA */}
          <MangaCard
            variant="white"
            shadow="md"
            className="sg-scroll flex h-full min-h-0 flex-col justify-between gap-3 overflow-y-auto p-3.5 short:gap-1.5 short:p-2"
            aria-label="Chi tiết ngoại truyện"
          >
            {/* Hero Cutout Stage (fills the blue area from 07-story-side.png with REAL artwork) */}
            <div className="ui-ink-border relative min-h-[190px] flex-1 overflow-hidden bg-[var(--ui-ink)] short:min-h-[115px]">
              {sideBackdropSrc ? (
                <img
                  src={sideBackdropSrc}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
                />
              ) : (
                <div className="pointer-events-none absolute inset-0 opacity-75">
                  <StorySceneBackground sceneId={activeSide.sceneBg} />
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--ui-ink)]/85 via-transparent to-[var(--ui-primary)]/35" />

              {/* Top-left scene sticker */}
              <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5">
                <MangaTag variant="yellow" skew>
                  NGOẠI TRUYỆN
                </MangaTag>
                <MangaTag variant="dark">
                  {STORY_SCENE_META[activeSide.sceneBg].label}
                </MangaTag>
              </div>

              {/* Dual Real Character Cutouts */}
              <div className="relative z-10 flex h-full min-h-[190px] items-end justify-center gap-2 px-4 pt-8">
                <div className="flex h-[180px] w-[46%] max-w-[230px] items-end justify-center sm:h-[220px]">
                  <LobbyCharacterFigure
                    characterId={activeSide.characterId}
                    className="h-full w-full drop-shadow-[0_6px_14px_rgba(20,16,26,0.55)]"
                  />
                </div>
                <div className="flex h-[180px] w-[46%] max-w-[230px] items-end justify-center sm:h-[220px]">
                  <LobbyCharacterFigure
                    characterId={activeSide.partnerId}
                    className="h-full w-full -scale-x-100 drop-shadow-[0_6px_14px_rgba(20,16,26,0.55)]"
                  />
                </div>
              </div>
            </div>

            {/* Bottom Metadata & CTA */}
            <div className="flex shrink-0 flex-col gap-2.5">
              <div>
                <h2 className="font-anton text-xl leading-tight tracking-wide text-[var(--ui-ink)] uppercase">
                  {activeSide.title}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-[var(--ui-muted)]">
                  {activeSide.description}
                </p>
              </div>

              {/* Bond Progress Bar */}
              <MangaProgressBar
                value={activeSideBond.exp % 100 || (activeSideBond.level > 1 ? 100 : 12)}
                max={100}
                tone="primary"
                heightClass="h-2.5"
                labelLeft={`Độ ăn ý đồng đội (${activeSideCharA.name} × ${activeSideCharB.name})`}
                labelRight={`Lv.${activeSideBond.level} · ${activeSideBond.exp} EXP`}
              />

              {/* Reward + Action Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="ui-ink-border bg-[var(--ui-soft)] px-3 py-2 text-xs font-bold text-[var(--ui-ink)]">
                  <span>
                    {activeSideDone ? 'Đã nhận thưởng lần đầu: ' : 'Phần thưởng đọc lần đầu: '}
                  </span>
                  <span className="font-mono-num font-black text-[var(--ui-primary)]">
                    +{activeSide.rewardBondExp} Ăn ý · +{activeSide.rewardGems} Ngọc · +
                    {activeSide.rewardCoins} Xu
                  </span>
                </div>

                {activeSideUnlocked && onSelectSideStory ? (
                  <MangaButton
                    variant="primary"
                    size="lg"
                    font="anton"
                    data-side-story-start={activeSide.id}
                    onClick={() => onSelectSideStory(activeSide)}
                  >
                    {activeSideDone ? 'ĐỌC LẠI NGOẠI TRUYỆN' : 'ĐỌC NGOẠI TRUYỆN NGAY'}
                  </MangaButton>
                ) : (
                  <div className="ui-ink-border bg-[var(--ui-soft)] px-3 py-1.5 text-xs font-bold text-[var(--ui-muted)]">
                    🔒 {activeSide.unlockHint}
                  </div>
                )}
              </div>
            </div>
          </MangaCard>
        </div>
      )}
    </MangaScreenShell>
  );
}

// === FULL VISUAL NOVEL DIALOGUE ENGINE (EXPRESSIONS, SCENES, CHOICES, AUTO-PLAY & HISTORY) ===

interface StoryDialogueOverlayProps {
  match?: StoryMatchDef | null;
  sideStory?: CharacterSideStoryDef | null;
  phase: StoryDialoguePhase;
  storyChoices?: Record<string, string>;
  storyFlags?: string[];
  customLines?: DialogueLine[];
  customTitle?: string;
  customPhaseLabel?: string;
  customSceneBg?: StorySceneBg;
  customContextId?: string;
  onSelectChoice?: (choiceKey: string, choice: DialogueChoice) => string | null | void;
  onFinishDialogue: () => void;
}

interface SpokenHistoryEntry {
  speakerName: string;
  text: string;
  choiceLabel?: string;
}

export function StoryDialogueOverlay({
  match,
  sideStory,
  phase,
  storyChoices = {},
  storyFlags = [],
  customLines,
  customTitle,
  customPhaseLabel,
  customSceneBg,
  customContextId,
  onSelectChoice,
  onFinishDialogue,
}: StoryDialogueOverlayProps) {
  const rawBaseLines: DialogueLine[] = useMemo(() => {
    if (customLines && customLines.length > 0) return customLines;
    if (sideStory) return sideStory.dialogue;
    if (!match) return [];
    if (phase === 'pre') return match.preDialogue;
    if (phase === 'post_win' || phase === 'replay_post') return match.postWinDialogue;
    return match.postLoseDialogue;
  }, [customLines, match, sideStory, phase]);

  const baseLines: DialogueLine[] = useMemo(
    () => filterDialogueLinesByFlags(rawBaseLines, storyFlags),
    [rawBaseLines, storyFlags]
  );

  const contextId =
    customContextId ?? (sideStory ? `side_${sideStory.id}` : `${match?.id ?? 'story'}_${phase}`);
  const defaultSceneBg: StorySceneBg =
    customSceneBg ?? sideStory?.sceneBg ?? match?.sceneBg ?? 'gym_morning';

  const [activeLines, setActiveLines] = useState<DialogueLine[]>(baseLines);
  const [lineIdx, setLineIdx] = useState(0);
  const [answeredNodeKeys, setAnsweredNodeKeys] = useState<Record<string, string>>({});
  const [autoPlay, setAutoPlay] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [choiceToast, setChoiceToast] = useState<string | null>(null);
  const [history, setHistory] = useState<SpokenHistoryEntry[]>([]);

  const latestBaseLinesRef = useRef(baseLines);
  latestBaseLinesRef.current = baseLines;
  const lastContextIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (lastContextIdRef.current === contextId) return;
    lastContextIdRef.current = contextId;
    const initialLines = latestBaseLinesRef.current;
    setActiveLines(initialLines);
    setLineIdx(0);
    setAnsweredNodeKeys({});
    setAutoPlay(false);
    setShowHistory(false);
    setChoiceToast(null);
    if (initialLines.length > 0) {
      setHistory([{ speakerName: initialLines[0].speakerName, text: initialLines[0].text }]);
    } else {
      setHistory([]);
    }
  }, [contextId]);

  const current = activeLines[Math.min(lineIdx, Math.max(0, activeLines.length - 1))];
  const choiceKey =
    current?.choiceKey ?? `${contextId}_L${lineIdx}_${current?.choices?.[0]?.id ?? 'none'}`;
  const waitingForChoice = Boolean(
    current?.choices && current.choices.length > 0 && !answeredNodeKeys[choiceKey]
  );

  const activeSceneBg: StorySceneBg = useMemo(() => {
    let bg: StorySceneBg = defaultSceneBg;
    for (let i = 0; i <= Math.min(lineIdx, activeLines.length - 1); i++) {
      if (activeLines[i]?.sceneBg) {
        bg = activeLines[i].sceneBg as StorySceneBg;
      }
    }
    return bg;
  }, [activeLines, lineIdx, defaultSceneBg]);

  const sceneMeta = STORY_SCENE_META[activeSceneBg] ?? STORY_SCENE_META.gym_morning;

  const handleNext = useCallback(() => {
    if (waitingForChoice) return;
    if (lineIdx + 1 < activeLines.length) {
      const nextIdx = lineIdx + 1;
      const nextLine = activeLines[nextIdx];
      setLineIdx(nextIdx);
      setHistory((prev) => [
        ...prev,
        { speakerName: nextLine.speakerName, text: nextLine.text },
      ]);
    } else {
      onFinishDialogue();
    }
  }, [waitingForChoice, lineIdx, activeLines, onFinishDialogue]);

  const handleChoose = (choice: DialogueChoice) => {
    const feedback = onSelectChoice?.(choiceKey, choice);
    setAnsweredNodeKeys((prev) => ({ ...prev, [choiceKey]: choice.id }));
    if (typeof feedback === 'string' && feedback.length > 0) {
      setChoiceToast(feedback);
    } else if (!onSelectChoice && choice.effect.tagLabel) {
      setChoiceToast(choice.effect.tagLabel);
    }

    const inserted: DialogueLine[] = [
      ...activeLines.slice(0, lineIdx + 1),
      choice.replyLine,
      ...activeLines.slice(lineIdx + 1),
    ];
    setActiveLines(inserted);
    setLineIdx(lineIdx + 1);
    setHistory((prev) => [
      ...prev,
      { speakerName: 'Lựa chọn của bạn', text: choice.label },
      { speakerName: choice.replyLine.speakerName, text: choice.replyLine.text },
    ]);
  };

  useEffect(() => {
    if (!autoPlay || waitingForChoice || showHistory) return;
    const id = window.setTimeout(() => {
      handleNext();
    }, 3200);
    return () => window.clearTimeout(id);
  }, [autoPlay, waitingForChoice, showHistory, lineIdx, handleNext]);

  useEffect(() => {
    if (!choiceToast) return;
    const id = window.setTimeout(() => setChoiceToast(null), 3500);
    return () => window.clearTimeout(id);
  }, [choiceToast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showHistory || waitingForChoice) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showHistory, waitingForChoice, handleNext]);

  if (!current) return null;

  const speakerChar = findSpeakerData(current.speakerId, match?.clubId);
  const emotionVisuals = resolveEmotionVisuals(current.emotion ?? current.expression);
  const headerTitle = customTitle ?? (sideStory ? sideStory.title : match?.title ?? 'Cốt truyện');
  const isPreMatchPhase =
    phase === 'pre' || phase === 'tour_semi' || phase === 'tour_final' || phase === 'event_intro';
  const phaseLabel =
    customPhaseLabel ??
    (phase === 'side_story'
      ? 'Ngoại truyện nhân vật'
      : phase === 'pre'
        ? 'Trước trận đấu'
        : phase === 'post_win' || phase === 'replay_post'
          ? 'Sau chiến thắng'
          : phase === 'post_lose'
            ? 'Sau trận đấu'
            : phase === 'tour_intro'
              ? 'Khai mạc Giải đấu'
              : phase === 'tour_semi'
                ? 'Trước trận Bán kết'
                : phase === 'tour_final'
                  ? 'Trước trận Chung kết'
                  : phase === 'tour_champion'
                    ? 'Đăng quang Vô địch'
                    : phase === 'tour_defeat'
                      ? 'Tổng kết Giải đấu'
                      : phase === 'event_intro'
                        ? 'Khai mạc Sự kiện'
                        : phase === 'event_win'
                          ? 'Chiến thắng Sự kiện'
                          : phase === 'event_lose'
                            ? 'Sau trận Sự kiện'
                            : 'Hội thoại Sự kiện');

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex flex-col justify-between overflow-hidden bg-[var(--ui-ink)] sg-safe-screen"
      role="dialog"
      aria-modal="true"
      aria-label="Hội thoại cốt truyện"
    >
      {/* Procedural Anime SVG/CSS Scene Backdrop */}
      <StorySceneBackground sceneId={activeSceneBg} />

      {/* Top VN Manga Control Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="ui-ink-border truncate bg-[var(--ui-ink)]/92 px-3 py-1.5 text-xs font-extrabold text-[var(--ui-accent)] shadow-[3px_3px_0_var(--ui-primary)]">
            {headerTitle} · <span className="text-white">{phaseLabel}</span>
          </div>
          <span className="hidden border border-white/25 bg-[var(--ui-ink)]/85 px-2.5 py-1 text-[11px] font-bold text-white/90 md:inline">
            {sceneMeta.label} · {sceneMeta.timeLabel}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <MangaButton
            variant={autoPlay ? 'primary' : 'dark'}
            size="sm"
            data-vn-autoplay="true"
            aria-pressed={autoPlay}
            onClick={() => setAutoPlay((v) => !v)}
          >
            {autoPlay ? '● Tự động' : 'Tự động'}
          </MangaButton>
          <MangaButton
            variant="dark"
            size="sm"
            data-vn-history="true"
            onClick={() => setShowHistory(true)}
          >
            Lịch sử ({history.length})
          </MangaButton>
          <MangaButton
            variant="white"
            size="sm"
            data-vn-skip="true"
            onClick={onFinishDialogue}
          >
            {isPreMatchPhase ? 'Bỏ qua & Vào sân →' : 'Bỏ qua →'}
          </MangaButton>
        </div>
      </div>

      {/* Corner Reward Toast */}
      {choiceToast && (
        <div
          data-testid="story-choice-toast"
          role="status"
          aria-live="polite"
          className="fixed right-3 top-14 z-30 max-w-sm border-2 border-[var(--ui-accent)] bg-[var(--ui-ink)]/96 px-3.5 py-2 text-left shadow-[4px_4px_0_var(--ui-ink)] sm:right-5 sm:top-16"
        >
          <div className="text-[10px] font-black tracking-wider text-[var(--ui-cyan)] uppercase">
            ★ Phần thưởng lựa chọn
          </div>
          <div className="mt-0.5 text-xs font-extrabold text-[var(--ui-accent)]">{choiceToast}</div>
        </div>
      )}

      {/* Interactive Branching Choices Panel */}
      {waitingForChoice && current.choices && (
        <div
          data-testid="story-choices-panel"
          className="relative z-20 mx-auto flex w-full max-w-2xl flex-col gap-2 border-[2.5px] border-[var(--ui-accent)] bg-[var(--ui-ink)]/95 p-3.5 shadow-[6px_6px_0_var(--ui-ink)]"
        >
          {current.choicePrompt && (
            <div className="font-anton text-center text-base tracking-wide text-[var(--ui-accent)] uppercase">
              {current.choicePrompt}
            </div>
          )}
          <div className="flex flex-col gap-2">
            {current.choices.map((ch) => {
              const previouslyChosen = storyChoices[choiceKey] === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  data-story-choice={ch.id}
                  onClick={() => handleChoose(ch)}
                  className="ui-pressable sg-tap flex w-full cursor-pointer items-center justify-between gap-2 border-2 border-[var(--ui-ink)] bg-white px-3.5 py-2 text-left text-[var(--ui-ink)] shadow-[3px_3px_0_var(--ui-primary)] hover:bg-[var(--ui-accent)]"
                >
                  <span className="text-xs font-extrabold sm:text-sm">{ch.label}</span>
                  {previouslyChosen && <MangaTag variant="dark">Đã chọn</MangaTag>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Manga VN Dialogue Stage */}
      <div className="sg-modal-enter relative z-10 mx-auto w-full max-w-4xl">
        <div
          className={`flex items-end gap-3 ${
            current.side === 'right' ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <div
            key={`portrait-${contextId}-${lineIdx}`}
            className={`ui-ink-border-thick hidden bg-white p-1 shadow-[4px_4px_0_var(--ui-accent)] sm:block ${
              emotionVisuals.microAnim ?? ''
            }`}
          >
            <CharacterPortrait
              data={speakerChar}
              size={92}
              expression={emotionVisuals.baseEmotion}
              action={emotionVisuals.baseAction}
            />
          </div>

          <div className="flex-1 border-[2.5px] border-[var(--ui-ink)] bg-[var(--ui-ink)]/95 p-3.5 text-white shadow-[5px_5px_0_var(--ui-accent)] sm:p-4">
            <div className="flex items-center justify-between gap-2 border-b border-white/20 pb-2">
              <div className="flex items-center gap-2">
                <div
                  key={`portrait-sm-${contextId}-${lineIdx}`}
                  className={`ui-ink-border bg-white sm:hidden ${emotionVisuals.microAnim ?? ''}`}
                >
                  <CharacterPortrait
                    data={speakerChar}
                    size={28}
                    expression={emotionVisuals.baseEmotion}
                    action={emotionVisuals.baseAction}
                  />
                </div>
                <span
                  className={`-skew-x-6 border border-[var(--ui-ink)] px-2.5 py-0.5 font-anton text-base tracking-wider uppercase ${
                    current.side === 'left'
                      ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                      : 'bg-[var(--ui-cyan)] text-[var(--ui-ink)]'
                  }`}
                >
                  {current.speakerName}
                </span>
                <MangaTag variant="white">{speakerChar.role}</MangaTag>
              </div>
              <span className="font-mono-num text-xs font-bold text-white/75">
                {lineIdx + 1} / {activeLines.length}
              </span>
            </div>

            <p className="mt-2 min-h-[44px] text-sm leading-relaxed font-medium text-white">
              {current.text}
            </p>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-white/65">
                {waitingForChoice
                  ? 'Hãy chọn một phương án phía trên để tiếp tục'
                  : autoPlay
                    ? 'Đang phát tự động...'
                    : 'Bấm Tiếp theo hoặc phím Space'}
              </span>
              <MangaButton
                variant="primary"
                size="md"
                font="anton"
                disabled={waitingForChoice}
                data-dialogue-next="true"
                onClick={handleNext}
              >
                {lineIdx + 1 < activeLines.length
                  ? 'TIẾP THEO ▸'
                  : isPreMatchPhase
                    ? 'VÀO TRẬN NGAY!'
                    : 'HOÀN TẤT'}
              </MangaButton>
            </div>
          </div>
        </div>
      </div>

      {/* Dialogue History Modal */}
      <MangaModal
        isOpen={showHistory}
        onClose={() => setShowHistory(false)}
        title="Lịch sử hội thoại"
        maxWidthClass="max-w-2xl"
        backdropClose
      >
        <div className="flex flex-col gap-2">
          {history.map((entry, idx) => (
            <div
              key={idx}
              className={`ui-ink-border px-3 py-2 ${
                entry.choiceLabel ? 'bg-[var(--ui-claimable)]' : 'bg-[var(--ui-soft)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[var(--ui-ink)]">{entry.speakerName}</span>
                {entry.choiceLabel && <MangaTag variant="danger">{entry.choiceLabel}</MangaTag>}
              </div>
              <p className="mt-0.5 text-xs font-medium text-[var(--ui-ink)]/90">{entry.text}</p>
            </div>
          ))}
        </div>
      </MangaModal>
    </div>
  );
}

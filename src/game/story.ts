// Pure Story Mode Domain Module:
// - 7-Chapter Main Campaign (82 episodes loaded via storyAdapter from src/data/story/chap1..7.json)
// - 6 Long Character Side Stories loaded from src/data/story/EXchap1,2 / 3,4 / 5,6.json
// - Tournament & Event Visual Novel Narratives loaded from src/data/story/tournament-event.json
// - Zero DOM or Canvas dependencies so all progression & unlock rules are deterministically unit-testable.

import {
  buildCharacterSideStories,
  buildStoryChapters,
  filterDialogueLinesByFlags,
  getEventDialogueLines,
  getEventNarrative,
  getTournamentDialogueLines,
  getTournamentNarrative,
  getTournamentScoutDialogue,
  resolveSpeakerIdentity,
} from './storyAdapter';
import type { Difficulty, ExpressionName } from './types';

export type StorySceneBg =
  | 'gym_morning'
  | 'gym_sunset'
  | 'rooftop'
  | 'clubroom'
  | 'regional_arena'
  | 'championship_hall'
  | 'night_court';

export interface DialogueChoiceEffect {
  /** Optional playable character pair receiving Bond EXP into save.relationships */
  bondPair?: [string, string];
  bondExp?: number;
  bonusCoins?: number;
  bonusExp?: number;
  bonusGems?: number;
  setsFlag?: string;
  /** Human-readable reward summary shown only in the post-choice toast & history */
  tagLabel: string;
}

export interface DialogueChoice {
  id: string;
  label: string;
  replyLine: DialogueLine;
  setsFlag?: string;
  effect: DialogueChoiceEffect;
}

export interface DialogueLine {
  speakerId: string;
  speakerName: string;
  side: 'left' | 'right';
  text: string;
  expression?: ExpressionName;
  emotion?: string;
  sceneBg?: StorySceneBg;
  ifFlag?: string;
  choiceKey?: string;
  choicePrompt?: string;
  choices?: DialogueChoice[];
}

export interface StoryMatchDef {
  id: string;
  chapterId: number;
  matchNumber: number;
  episodeLabel?: string;
  title: string;
  clubId: string;
  opponentDisplay?: string;
  difficulty: Difficulty;
  rewardExp: number;
  rewardCoins: number;
  rewardGems?: number;
  sceneBg?: StorySceneBg;
  summary?: string;
  preDialogue: DialogueLine[];
  postWinDialogue: DialogueLine[];
  postLoseDialogue: DialogueLine[];
}

export interface StoryChapterDef {
  id: number;
  code: string;
  title: string;
  subtitle: string;
  arcTheme: string;
  sceneBg: StorySceneBg;
  /** Match ID of the previous chapter's finale required to unlock this chapter */
  requiresMatchId?: string;
  matches: StoryMatchDef[];
}

export interface CharacterSideStoryDef {
  id: string;
  characterId: string;
  partnerId: string;
  /** Playable pair credited with Bond EXP on completion (defaults to [characterId, partnerId]) */
  bondPair?: [string, string];
  title: string;
  subtitle: string;
  description: string;
  requiredChapterId: number;
  unlockHint: string;
  sceneBg: StorySceneBg;
  rewardBondExp: number;
  rewardGems: number;
  rewardCoins: number;
  dialogue: DialogueLine[];
}

export interface TournamentNarrativeDef {
  tournamentId: string;
  name: string;
  unlockCondition: string;
  sceneBg: StorySceneBg;
  introDialogue: DialogueLine[];
  semiFinalDialogue: DialogueLine[];
  preFinalDialogue: DialogueLine[];
  championDialogue: DialogueLine[];
  defeatDialogue: DialogueLine[];
  rivalScoutDialogues: Record<string, DialogueLine>;
}

export interface EventNarrativeDef {
  eventId: string;
  title: string;
  eventType: string;
  sceneBg: StorySceneBg;
  introDialogue: DialogueLine[];
  outroWinDialogue: DialogueLine[];
  outroLoseDialogue: DialogueLine[];
  progressMilestoneDialogue: DialogueLine[];
  completionDialogue: DialogueLine[];
}

export const STORY_SCENE_META: Record<
  StorySceneBg,
  { label: string; timeLabel: string; gradient: string; accent: string }
> = {
  gym_morning: {
    label: 'Nhà thi đấu Hinatazaka',
    timeLabel: 'Buổi sáng',
    gradient: 'linear-gradient(155deg, #24385B 0%, #3E6B94 52%, #E5B97C 100%)',
    accent: '#F4C96B',
  },
  gym_sunset: {
    label: 'Sân tập chiều tà',
    timeLabel: 'Hoàng hôn',
    gradient: 'linear-gradient(155deg, #2D264B 0%, #8C4759 48%, #E98B5A 100%)',
    accent: '#FFD166',
  },
  rooftop: {
    label: 'Sân thượng Học viện',
    timeLabel: 'Sau giờ học',
    gradient: 'linear-gradient(160deg, #1E4470 0%, #4E93C9 58%, #CFE8FA 100%)',
    accent: '#A9D8F0',
  },
  clubroom: {
    label: 'Phòng chiến thuật CLB',
    timeLabel: 'Họp đội',
    gradient: 'linear-gradient(155deg, #232C3F 0%, #3A4966 56%, #7C6658 100%)',
    accent: '#F4C96B',
  },
  regional_arena: {
    label: 'Nhà thi đấu Khu vực',
    timeLabel: 'Vòng loại',
    gradient: 'linear-gradient(155deg, #1B2945 0%, #2C507A 52%, #5085A8 100%)',
    accent: '#7CE0F9',
  },
  championship_hall: {
    label: 'Đấu trường Chung kết Toàn thành',
    timeLabel: 'Trận cầu tâm điểm',
    gradient: 'linear-gradient(155deg, #181E38 0%, #482852 50%, #B84256 100%)',
    accent: '#FFD447',
  },
  night_court: {
    label: 'Sân đèn đêm ngoại khóa',
    timeLabel: 'Đêm mùa hè',
    gradient: 'linear-gradient(160deg, #10182E 0%, #22355E 58%, #3B5B8A 100%)',
    accent: '#C9B3FF',
  },
};

export const STORY_CHAPTERS: readonly StoryChapterDef[] = buildStoryChapters();

export const CHARACTER_SIDE_STORIES: readonly CharacterSideStoryDef[] = buildCharacterSideStories();

export const ALL_STORY_MATCHES: readonly StoryMatchDef[] = STORY_CHAPTERS.flatMap(
  (ch) => ch.matches
);

export function getStoryMatchById(id: string): StoryMatchDef | undefined {
  return ALL_STORY_MATCHES.find((m) => m.id === id);
}

export function getSideStoryById(id: string): CharacterSideStoryDef | undefined {
  return CHARACTER_SIDE_STORIES.find((s) => s.id === id);
}

export {
  filterDialogueLinesByFlags,
  getEventDialogueLines,
  getEventNarrative,
  getTournamentDialogueLines,
  getTournamentNarrative,
  getTournamentScoutDialogue,
  resolveSpeakerIdentity,
  type EventNarrativePhase,
  type TournamentNarrativePhase,
} from './storyAdapter';

export interface StoryProgressionSummary {
  completedMainMatches: number;
  totalMainMatches: number;
  completedSideStories: number;
  totalSideStories: number;
  unlockedChapterIds: Set<number>;
  unlockedSideStoryIds: Set<string>;
  chapterRequirementText: Record<number, string>;
}

/**
 * Computes sequential chapter & side-story unlock progression based on actual finale matches:
 * - Ch1 is open from the start.
 * - Ch2..Ch7 unlock sequentially upon clearing ch1_m10, ch2_m11, ch3_m12, ch4_m12, ch5_m12, ch6_m15.
 * - Side stories unlock alongside their corresponding story milestones.
 */
export function getStoryProgressionSummary(
  completedMatchIds: readonly string[],
  completedSideStoryIds: readonly string[] = []
): StoryProgressionSummary {
  const doneSet = new Set(completedMatchIds);
  const sideDoneSet = new Set(completedSideStoryIds);
  const unlockedChapterIds = new Set<number>();
  const chapterRequirementText: Record<number, string> = {};

  for (const ch of STORY_CHAPTERS) {
    if (!ch.requiresMatchId || doneSet.has(ch.requiresMatchId)) {
      unlockedChapterIds.add(ch.id);
      chapterRequirementText[ch.id] = 'Đã mở khóa';
    } else {
      const reqMatch = getStoryMatchById(ch.requiresMatchId);
      chapterRequirementText[ch.id] = reqMatch
        ? `Hoàn thành ${reqMatch.title} để mở khóa`
        : `Hoàn thành Chương ${ch.id - 1} để mở khóa`;
    }
  }

  const hasCh1Clear = doneSet.has('ch1_m10');
  const hasCh2Clear = doneSet.has('ch2_m11');
  const hasCh3Clear = doneSet.has('ch3_m12');
  const hasCh4Clear = doneSet.has('ch4_m12');
  const hasCh5Clear = doneSet.has('ch5_m12');

  const unlockedSideStoryIds = new Set<string>();
  for (const side of CHARACTER_SIDE_STORIES) {
    const unlocked =
      side.requiredChapterId <= 1 ||
      (side.requiredChapterId === 2 && hasCh1Clear) ||
      (side.requiredChapterId === 3 && hasCh2Clear) ||
      (side.requiredChapterId === 4 && hasCh3Clear) ||
      (side.requiredChapterId === 5 && hasCh4Clear) ||
      (side.requiredChapterId >= 6 && hasCh5Clear);
    if (unlocked || sideDoneSet.has(side.id)) {
      unlockedSideStoryIds.add(side.id);
    }
  }

  return {
    completedMainMatches: ALL_STORY_MATCHES.filter((m) => doneSet.has(m.id)).length,
    totalMainMatches: ALL_STORY_MATCHES.length,
    completedSideStories: CHARACTER_SIDE_STORIES.filter((s) => sideDoneSet.has(s.id)).length,
    totalSideStories: CHARACTER_SIDE_STORIES.length,
    unlockedChapterIds,
    unlockedSideStoryIds,
    chapterRequirementText,
  };
}

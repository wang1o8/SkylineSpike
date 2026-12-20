// Adapter converting external Vietnamese VN JSON scripts (src/data/story/*.json)
// into normalized domain types consumed by story.ts, StoryOverlay.tsx, TournamentOverlay.tsx, and progression.ts.

import chap1Raw from '../data/story/chap1.json';
import chap2Raw from '../data/story/chap2.json';
import chap3Raw from '../data/story/chap3.json';
import chap4Raw from '../data/story/chap4.json';
import chap5Raw from '../data/story/chap5.json';
import chap6Raw from '../data/story/chap6.json';
import chap7Raw from '../data/story/chap7.json';
import ex12Raw from '../data/story/EXchap1,2.json';
import ex34Raw from '../data/story/EXchap3,4.json';
import ex56Raw from '../data/story/EXchap5,6.json';
import tournamentEventRaw from '../data/story/tournament-event.json';
import type {
  CharacterSideStoryDef,
  DialogueChoice,
  DialogueLine,
  EventNarrativeDef,
  StoryChapterDef,
  StoryMatchDef,
  StorySceneBg,
  TournamentNarrativeDef,
} from './story';
import type { Difficulty } from './types';

interface RawDialogueLine {
  speaker: string;
  emotion?: string;
  text: string;
  ifFlag?: string;
}

interface RawChoiceRewards {
  bondPair?: string;
  bondExp?: number;
  coins?: number;
  exp?: number;
  gems?: number;
}

interface RawChoiceOption {
  optionId: string;
  label: string;
  replyLine: RawDialogueLine;
  rewards?: RawChoiceRewards;
  setsFlag?: string;
}

interface RawEpisodeChoice {
  choiceKey: string;
  prompt: string;
  options: RawChoiceOption[];
}

interface RawChapterEpisode {
  matchId: string;
  episodeLabel: string;
  title: string;
  opponentClub: string;
  opponentDisplay?: string;
  difficulty: Difficulty;
  scene: StorySceneBg;
  preDialogue: RawDialogueLine[];
  postWinDialogue: RawDialogueLine[];
  postLoseDialogue: RawDialogueLine[];
  choice?: RawEpisodeChoice;
}

interface RawChapterJson {
  chapterId: string;
  chapterNumber: number;
  title: string;
  theme: string;
  unlockCondition: string;
  episodes: RawChapterEpisode[];
}

interface RawSideEpisode {
  episodeId: string;
  episodeLabel: string;
  title: string;
  scene: StorySceneBg;
  dialogue: RawDialogueLine[];
  choice?: RawEpisodeChoice;
}

interface RawSideStoryJson {
  sideId: string;
  chapterNumber: number;
  title: string;
  pair: [string, string];
  featuredCast: string[];
  unlockCondition: string;
  estimatedReadTime?: string;
  summary: string;
  episodes: RawSideEpisode[];
}

interface RawRivalScoutLine {
  clubId: string;
  speaker: string;
  text: string;
}

interface RawTournamentNarrative {
  tournamentId: string;
  name: string;
  unlockCondition: string;
  scene: StorySceneBg;
  introDialogue: RawDialogueLine[];
  semiFinalDialogue: RawDialogueLine[];
  preFinalDialogue: RawDialogueLine[];
  championDialogue: RawDialogueLine[];
  defeatDialogue: RawDialogueLine[];
  rivalScoutDialogues?: RawRivalScoutLine[];
}

interface RawEventNarrative {
  eventId: string;
  title: string;
  eventType: string;
  scene: StorySceneBg;
  introDialogue: RawDialogueLine[];
  outroWinDialogue?: RawDialogueLine[];
  outroLoseDialogue?: RawDialogueLine[];
  progressMilestoneDialogue?: RawDialogueLine[];
  completionDialogue?: RawDialogueLine[];
}

const LEFT_SIDE_IDS = new Set(['hana', 'mio', 'rin', 'kuroe', 'aoi', 'nana']);

export const SPEAKER_TO_ID: Readonly<Record<string, string>> = {
  Hana: 'hana',
  Mio: 'mio',
  Rin: 'rin',
  Kuroe: 'kuroe',
  Aoi: 'aoi',
  Nana: 'nana',
  Hinata_Aka: 'hinata',
  Kaede: 'kaede',
  Noa: 'aka_noa',
  Renka: 'renka',
  Fuyumi: 'fuyumi',
  Hikari: 'aoba_hikari',
  Mei: 'aoba_mei',
  Toma: 'toma',
  Rina: 'kaze_rina',
  Haru: 'kaze_haru',
  Kairi: 'kairi',
  Sayaka: 'shira_sayaka',
  Sena: 'sena',
  Reika: 'reika',
  Yumi: 'shira_yumi',
  Tsubaki: 'tsubaki',
  Shiori: 'shiori',
  Ayaka: 'sei_ayaka',
  Kurosawa: 'sei_shiori',
  Reina: 'hoshi_reina',
  Kotone: 'hoshi_kotone',
  Akira: 'akira',
  Celeste: 'celeste',
  Valkyrie: 'valkyrie',
  Sora: 'sora',
  Yuki: 'yuki',
  Kaya: 'kaya',
};

const DISPLAY_NAME_OVERRIDES: Readonly<Record<string, string>> = {
  Hinata_Aka: 'Hinata (Akatsuki)',
};

const PAIR_LABEL_NAMES: Readonly<Record<string, string>> = {
  hana: 'Hana',
  mio: 'Mio',
  rin: 'Rin',
  kuroe: 'Kuroe',
  aoi: 'Aoi',
  nana: 'Nana',
  sora: 'Sora',
  yuki: 'Yuki',
  kaya: 'Kaya',
  akira: 'Akira',
  celeste: 'Celeste',
  valkyrie: 'Valkyrie',
  kaede: 'Kaede',
  hinata: 'Hinata',
};

const CHAPTER_UNLOCK_FINALE_MAP: Readonly<Record<number, string | undefined>> = {
  1: undefined,
  2: 'ch1_m10',
  3: 'ch2_m11',
  4: 'ch3_m12',
  5: 'ch4_m12',
  6: 'ch5_m12',
  7: 'ch6_m15',
};

export function resolveSpeakerIdentity(rawSpeaker: string): {
  speakerId: string;
  speakerName: string;
  side: 'left' | 'right';
} {
  const speakerId = SPEAKER_TO_ID[rawSpeaker] ?? rawSpeaker.trim().toLowerCase();
  const speakerName =
    DISPLAY_NAME_OVERRIDES[rawSpeaker] ?? rawSpeaker.replace(/_/g, ' ').trim();
  const side: 'left' | 'right' = LEFT_SIDE_IDS.has(speakerId) ? 'left' : 'right';
  return { speakerId, speakerName, side };
}

function parseBondPair(rawPair?: string): [string, string] | undefined {
  if (!rawPair) return undefined;
  const parts = rawPair.split('_').filter(Boolean);
  if (parts.length !== 2) return undefined;
  return [parts[0], parts[1]];
}

function formatChoiceTagLabel(
  rewards: RawChoiceRewards | undefined,
  bondPair: [string, string] | undefined
): string {
  if (!rewards) return 'Đã ghi nhận lựa chọn';
  const parts: string[] = [];
  if (bondPair && (rewards.bondExp ?? 0) > 0) {
    const nameA = PAIR_LABEL_NAMES[bondPair[0]] ?? bondPair[0];
    const nameB = PAIR_LABEL_NAMES[bondPair[1]] ?? bondPair[1];
    parts.push(`+${rewards.bondExp} Độ ăn ý ${nameA} × ${nameB}`);
  }
  if ((rewards.gems ?? 0) > 0) {
    parts.push(`+${rewards.gems} Ngọc`);
  }
  if ((rewards.coins ?? 0) > 0) {
    parts.push(`+${rewards.coins} Xu`);
  }
  if ((rewards.exp ?? 0) > 0) {
    parts.push(`+${rewards.exp} EXP`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Đã ghi nhận lựa chọn';
}

function normalizeLine(raw: RawDialogueLine, sceneBg?: StorySceneBg): DialogueLine {
  const identity = resolveSpeakerIdentity(raw.speaker);
  return {
    speakerId: identity.speakerId,
    speakerName: identity.speakerName,
    side: identity.side,
    text: raw.text,
    emotion: raw.emotion,
    ...(sceneBg ? { sceneBg } : {}),
    ...(raw.ifFlag ? { ifFlag: raw.ifFlag } : {}),
  };
}

function normalizeLineList(
  rawLines: readonly RawDialogueLine[] | undefined,
  sceneBg?: StorySceneBg
): DialogueLine[] {
  if (!rawLines || rawLines.length === 0) return [];
  return rawLines.map((line, idx) => normalizeLine(line, idx === 0 ? sceneBg : undefined));
}

function attachEpisodeChoice(
  lines: DialogueLine[],
  choice: RawEpisodeChoice | undefined,
  fallbackScene?: StorySceneBg
): DialogueLine[] {
  if (!choice || choice.options.length === 0) return lines;
  const normalizedChoices: DialogueChoice[] = choice.options.map((opt) => {
    const bondPair = parseBondPair(opt.rewards?.bondPair);
    const replyIdentity = resolveSpeakerIdentity(opt.replyLine.speaker);
    return {
      id: opt.optionId,
      label: opt.label,
      setsFlag: opt.setsFlag,
      replyLine: {
        speakerId: replyIdentity.speakerId,
        speakerName: replyIdentity.speakerName,
        side: replyIdentity.side,
        text: opt.replyLine.text,
        emotion: opt.replyLine.emotion,
      },
      effect: {
        bondPair,
        bondExp: opt.rewards?.bondExp,
        bonusCoins: opt.rewards?.coins,
        bonusExp: opt.rewards?.exp,
        bonusGems: opt.rewards?.gems,
        setsFlag: opt.setsFlag,
        tagLabel: formatChoiceTagLabel(opt.rewards, bondPair),
      },
    };
  });

  if (lines.length === 0) {
    return [
      {
        speakerId: 'hana',
        speakerName: 'Hana',
        side: 'left',
        text: choice.prompt,
        sceneBg: fallbackScene,
        choiceKey: choice.choiceKey,
        choicePrompt: choice.prompt,
        choices: normalizedChoices,
      },
    ];
  }

  const out = [...lines];
  const lastIdx = out.length - 1;
  out[lastIdx] = {
    ...out[lastIdx],
    choiceKey: choice.choiceKey,
    choicePrompt: choice.prompt,
    choices: normalizedChoices,
  };
  return out;
}

function computeMatchRewards(
  chapterNumber: number,
  difficulty: Difficulty,
  isFinale: boolean
): { rewardExp: number; rewardCoins: number; rewardGems: number } {
  const diffMult = difficulty === 'hard' ? 1.4 : difficulty === 'normal' ? 1.18 : 1.0;
  const finaleMult = isFinale ? 1.35 : 1.0;
  return {
    rewardExp: Math.round((55 + chapterNumber * 20) * diffMult * finaleMult),
    rewardCoins: Math.round((70 + chapterNumber * 25) * diffMult * finaleMult),
    rewardGems: Math.round((65 + chapterNumber * 18) * (isFinale ? 1.45 : 1.0)),
  };
}

export function buildStoryChapters(): StoryChapterDef[] {
  const rawChapters = [
    chap1Raw,
    chap2Raw,
    chap3Raw,
    chap4Raw,
    chap5Raw,
    chap6Raw,
    chap7Raw,
  ] as RawChapterJson[];

  return rawChapters.map((raw) => {
    const matches: StoryMatchDef[] = raw.episodes.map((ep, idx) => {
      const isFinale = idx === raw.episodes.length - 1;
      const rewards = computeMatchRewards(raw.chapterNumber, ep.difficulty, isFinale);
      const preWithScene = normalizeLineList(ep.preDialogue, ep.scene);
      const preDialogue = attachEpisodeChoice(preWithScene, ep.choice, ep.scene);

      return {
        id: ep.matchId,
        chapterId: raw.chapterNumber,
        matchNumber: idx + 1,
        episodeLabel: ep.episodeLabel,
        title: `Trận ${ep.episodeLabel}: ${ep.title}`,
        clubId: ep.opponentClub,
        opponentDisplay: ep.opponentDisplay,
        difficulty: ep.difficulty,
        rewardExp: rewards.rewardExp,
        rewardCoins: rewards.rewardCoins,
        rewardGems: rewards.rewardGems,
        sceneBg: ep.scene,
        summary: ep.opponentDisplay,
        preDialogue,
        postWinDialogue: normalizeLineList(ep.postWinDialogue, ep.scene),
        postLoseDialogue: normalizeLineList(ep.postLoseDialogue, ep.scene),
      };
    });

    const firstScene = raw.episodes[0]?.scene ?? 'gym_morning';
    const shortCode = `CH.${String(raw.chapterNumber).padStart(2, '0')}`;

    return {
      id: raw.chapterNumber,
      code: shortCode,
      title: raw.title,
      subtitle: raw.theme,
      arcTheme: raw.unlockCondition,
      sceneBg: firstScene,
      requiresMatchId: CHAPTER_UNLOCK_FINALE_MAP[raw.chapterNumber],
      matches,
    };
  });
}

export function buildCharacterSideStories(): CharacterSideStoryDef[] {
  const rawSides = [
    ...(ex12Raw as RawSideStoryJson[]),
    ...(ex34Raw as RawSideStoryJson[]),
    ...(ex56Raw as RawSideStoryJson[]),
  ];

  return rawSides.map((st) => {
    const charA = resolveSpeakerIdentity(st.pair[0]).speakerId;
    const charB = resolveSpeakerIdentity(st.pair[1]).speakerId;
    // EX5 (Kaede x Noa): aka_noa is a rival club member, so award persistent Bond EXP to playable Kaede x Hinata
    const bondPair: [string, string] =
      st.sideId === 'ngoai_truyen_5' ? ['kaede', 'hinata'] : [charA, charB];

    const flattenedDialogue: DialogueLine[] = [];
    for (const subEp of st.episodes) {
      const subLines = normalizeLineList(subEp.dialogue, subEp.scene);
      const withChoice = attachEpisodeChoice(subLines, subEp.choice, subEp.scene);
      flattenedDialogue.push(...withChoice);
    }

    return {
      id: st.sideId,
      characterId: charA,
      partnerId: charB,
      bondPair,
      title: st.title,
      subtitle: st.estimatedReadTime
        ? `${st.pair[0]} × ${st.pair[1]} · ${st.estimatedReadTime}`
        : `${st.pair[0]} × ${st.pair[1]}`,
      description: st.summary,
      requiredChapterId: st.chapterNumber,
      unlockHint: st.unlockCondition,
      sceneBg: st.episodes[0]?.scene ?? 'gym_sunset',
      rewardBondExp: 45 + st.chapterNumber * 5,
      rewardGems: 95 + st.chapterNumber * 15,
      rewardCoins: 120 + st.chapterNumber * 25,
      dialogue: flattenedDialogue,
    };
  });
}

export function filterDialogueLinesByFlags(
  lines: readonly DialogueLine[],
  storyFlags: readonly string[] = []
): DialogueLine[] {
  const flagSet = new Set(storyFlags);
  return lines.filter((line) => !line.ifFlag || flagSet.has(line.ifFlag));
}

// === TOURNAMENT & EVENT NARRATIVE ADAPTER ===

const tournamentEventData = tournamentEventRaw as {
  tournamentNarratives: RawTournamentNarrative[];
  eventNarratives: RawEventNarrative[];
};

const TOURNAMENT_NARRATIVES_MAP: Record<string, TournamentNarrativeDef> = {};
for (const t of tournamentEventData.tournamentNarratives) {
  const scoutMap: Record<string, DialogueLine> = {};
  for (const r of t.rivalScoutDialogues ?? []) {
    const iden = resolveSpeakerIdentity(r.speaker);
    scoutMap[r.clubId] = {
      speakerId: iden.speakerId,
      speakerName: iden.speakerName,
      side: 'right',
      text: r.text,
      emotion: 'competitive',
    };
  }
  TOURNAMENT_NARRATIVES_MAP[t.tournamentId] = {
    tournamentId: t.tournamentId,
    name: t.name,
    unlockCondition: t.unlockCondition,
    sceneBg: t.scene,
    introDialogue: normalizeLineList(t.introDialogue, t.scene),
    semiFinalDialogue: normalizeLineList(t.semiFinalDialogue, t.scene),
    preFinalDialogue: normalizeLineList(t.preFinalDialogue, t.scene),
    championDialogue: normalizeLineList(t.championDialogue, t.scene),
    defeatDialogue: normalizeLineList(t.defeatDialogue, t.scene),
    rivalScoutDialogues: scoutMap,
  };
}

const EVENT_NARRATIVES_MAP: Record<string, EventNarrativeDef> = {};
for (const ev of tournamentEventData.eventNarratives) {
  EVENT_NARRATIVES_MAP[ev.eventId] = {
    eventId: ev.eventId,
    title: ev.title,
    eventType: ev.eventType,
    sceneBg: ev.scene,
    introDialogue: normalizeLineList(ev.introDialogue, ev.scene),
    outroWinDialogue: normalizeLineList(ev.outroWinDialogue, ev.scene),
    outroLoseDialogue: normalizeLineList(ev.outroLoseDialogue, ev.scene),
    progressMilestoneDialogue: normalizeLineList(ev.progressMilestoneDialogue, ev.scene),
    completionDialogue: normalizeLineList(ev.completionDialogue, ev.scene),
  };
}

export function getTournamentNarrative(tournamentId: string): TournamentNarrativeDef | undefined {
  return TOURNAMENT_NARRATIVES_MAP[tournamentId];
}

export type TournamentNarrativePhase =
  | 'intro'
  | 'semi'
  | 'final'
  | 'champion'
  | 'defeat';

export function getTournamentDialogueLines(
  tournamentId: string,
  phase: TournamentNarrativePhase,
  storyFlags: readonly string[] = [],
  rivalClubId?: string
): DialogueLine[] {
  const narrative = getTournamentNarrative(tournamentId);
  if (!narrative) return [];

  let base: DialogueLine[] = [];
  if (phase === 'intro') base = narrative.introDialogue;
  else if (phase === 'semi') base = narrative.semiFinalDialogue;
  else if (phase === 'final') base = narrative.preFinalDialogue;
  else if (phase === 'champion') base = narrative.championDialogue;
  else base = narrative.defeatDialogue;

  const filtered = filterDialogueLinesByFlags(base, storyFlags);
  if ((phase === 'semi' || phase === 'final') && rivalClubId) {
    const scout = narrative.rivalScoutDialogues[rivalClubId];
    if (scout) {
      return [...filtered, { ...scout, sceneBg: filtered.length === 0 ? narrative.sceneBg : undefined }];
    }
  }
  return filtered;
}

export function getTournamentScoutDialogue(
  tournamentId: string,
  rivalClubId: string
): DialogueLine | undefined {
  return getTournamentNarrative(tournamentId)?.rivalScoutDialogues[rivalClubId];
}

export function getEventNarrative(eventId: string): EventNarrativeDef | undefined {
  return EVENT_NARRATIVES_MAP[eventId];
}

export type EventNarrativePhase = 'intro' | 'win' | 'lose' | 'milestone' | 'completion';

export function getEventDialogueLines(
  eventId: string,
  phase: EventNarrativePhase,
  storyFlags: readonly string[] = []
): DialogueLine[] {
  const narrative = getEventNarrative(eventId);
  if (!narrative) return [];

  let base: DialogueLine[] = [];
  if (phase === 'intro') base = narrative.introDialogue;
  else if (phase === 'win') base = narrative.outroWinDialogue;
  else if (phase === 'lose') base = narrative.outroLoseDialogue;
  else if (phase === 'milestone') base = narrative.progressMilestoneDialogue;
  else base = narrative.completionDialogue;

  return filterDialogueLinesByFlags(base, storyFlags);
}

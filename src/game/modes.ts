import { RIGHT_TEAM_CHARACTERS } from './characters';
import type {
  AccessoryType,
  CharacterAttributes,
  CharacterData,
  Difficulty,
  HairStyle,
  PlayerRole,
  TeamPlayStyle,
} from './types';
export {
  ALL_TRAINING_DRILL_IDS,
  TRAINING_DRILLS,
  TUTORIAL_DRILLS,
  getTrainingDrillById,
  type TrainingDrillDef,
} from './training';
export {
  ALL_STORY_MATCHES,
  CHARACTER_SIDE_STORIES,
  STORY_CHAPTERS,
  STORY_SCENE_META,
  filterDialogueLinesByFlags,
  getEventDialogueLines,
  getEventNarrative,
  getSideStoryById,
  getStoryMatchById,
  getStoryProgressionSummary,
  getTournamentDialogueLines,
  getTournamentNarrative,
  getTournamentScoutDialogue,
  resolveSpeakerIdentity,
  type CharacterSideStoryDef,
  type DialogueChoice,
  type DialogueChoiceEffect,
  type DialogueLine,
  type EventNarrativeDef,
  type EventNarrativePhase,
  type StoryChapterDef,
  type StoryMatchDef,
  type StoryProgressionSummary,
  type StorySceneBg,
  type TournamentNarrativeDef,
  type TournamentNarrativePhase,
} from './story';
import {
  getTournamentFormatById,
  type TournamentFormatId,
} from './progressionEvents';

// Pure Game Modes data & logic:
// - 8 original school volleyball clubs (procedural anime characters, distinct playstyles)
// - Story Mode (re-exported from ./story: 7 chapters x 2 matches + 6 character side stories)
// - Tournament Mode (4-team & 8-team knockout engine)
// - Training Mode (re-exported from ./training: 8 interactive tutorials + 15 graduated drills)

export interface RivalClub {
  id: string;
  name: string;
  shortName: string;
  motto: string;
  playStyle: TeamPlayStyle;
  playStyleLabel: string;
  difficulty: Difficulty;
  rating: number;
  bannerColor: string;
  accentColor: string;
  roster: [CharacterData, CharacterData, CharacterData];
}

export interface TournamentMatchSlot {
  id: string;
  round: 'quarter' | 'semi' | 'final';
  teamAId: string | null;
  teamBId: string | null;
  winnerId: string | null;
  scoreA: number;
  scoreB: number;
}

export interface TournamentState {
  id: string;
  formatId?: TournamentFormatId;
  formatName?: string;
  startedAt: number;
  playerTeamName: string;
  currentRound: 'quarter' | 'semi' | 'final' | 'complete';
  matches: TournamentMatchSlot[];
  championId: string | null;
  playerEliminated: boolean;
  rewardClaimed: boolean;
}

function makeRivalPlayer(spec: {
  id: string;
  name: string;
  title: string;
  role: PlayerRole;
  jerseyNumber: number;
  heightCm: number;
  heightScale: number;
  hairStyle: HairStyle;
  hairBase: string;
  hairShadow: string;
  hairHighlight: string;
  eyeColor: string;
  jerseyBase: string;
  jerseyShadow: string;
  jerseyAccent: string;
  shortsBase: string;
  shortsShadow: string;
  accessory: AccessoryType;
  accessoryColor: string;
  attributes: CharacterAttributes;
}): CharacterData {
  const a = spec.attributes;
  const skillByRole =
    spec.role === 'WS'
      ? {
          id: 'scarlet_meteor' as const,
          name: 'Meteor Drive',
          trigger: 'spike' as const,
          summary: 'Cú đập chéo uy lực',
          description: 'Gia tăng uy lực và độ cắm trong các pha tấn công biên.',
          isPassive: true,
          cooldownSec: 0,
          durationSec: 0,
          staminaCost: 0,
          auraColor: spec.jerseyAccent,
          accentColor: '#FFE082',
          poseName: 'skill_impact' as const,
        }
      : spec.role === 'S'
        ? {
            id: 'frost_orchestrator' as const,
            name: 'Tactical Tempo',
            trigger: 'set' as const,
            summary: 'Điều phối đường chuyền tốc độ',
            description: 'Giữ nhịp chuyền ổn định cho hàng công.',
            isPassive: true,
            cooldownSec: 0,
            durationSec: 0,
            staminaCost: 0,
            auraColor: spec.jerseyAccent,
            accentColor: '#DCEEFF',
            poseName: 'skill_tempo' as const,
          }
        : {
            id: 'iron_aegis' as const,
            name: 'Iron Guard',
            trigger: 'block' as const,
            summary: 'Khóa chặt khu vực trên lưới',
            description: 'Tăng độ chắc chắn khi theo chắn bóng trên lưới.',
            isPassive: true,
            cooldownSec: 0,
            durationSec: 0,
            staminaCost: 0,
            auraColor: spec.jerseyAccent,
            accentColor: '#A8C5FF',
            poseName: 'skill_wall' as const,
          };

  return {
    id: spec.id,
    name: spec.name,
    title: spec.title,
    team: 'right',
    role: spec.role,
    jerseyNumber: spec.jerseyNumber,
    isHuman: false,
    heightCm: spec.heightCm,
    heightScale: spec.heightScale,
    hairStyle: spec.hairStyle,
    hairBase: spec.hairBase,
    hairShadow: spec.hairShadow,
    hairHighlight: spec.hairHighlight,
    skinBase: '#FFE7D8',
    skinShadow: '#EFC3AB',
    eyeColor: spec.eyeColor,
    eyeHighlight: '#FFF8F2',
    jerseyBase: spec.jerseyBase,
    jerseyShadow: spec.jerseyShadow,
    jerseyAccent: spec.jerseyAccent,
    shortsBase: spec.shortsBase,
    shortsShadow: spec.shortsShadow,
    shoeBase: '#F4F6FA',
    shoeAccent: spec.jerseyAccent,
    accessory: spec.accessory,
    accessoryColor: spec.accessoryColor,
    attributes: a,
    skill: skillByRole,
    stats: {
      speed: Number((0.74 + (a.speed / 100) * 0.34).toFixed(3)),
      jump: Number((0.76 + (a.jump / 100) * 0.33).toFixed(3)),
      power: Number((0.74 + (a.attack / 100) * 0.35).toFixed(3)),
      control: Number((0.76 + (a.technique / 100) * 0.36).toFixed(3)),
    },
  };
}

// === 7 ORIGINAL RIVAL CLUBS (+ Player's CLB Hinatazaka = 8 teams for Tournament!) ===

export const RIVAL_CLUBS: readonly RivalClub[] = [
  {
    id: 'aoba',
    name: 'CLB Bóng Chuyền Aoba',
    shortName: 'AOBA',
    motto: 'Vững bước từ nền tảng cơ bản!',
    playStyle: 'balanced',
    playStyleLabel: 'Cân bằng cơ bản',
    difficulty: 'easy',
    rating: 72,
    bannerColor: '#2F6F5E',
    accentColor: '#7BD3A8',
    roster: [
      makeRivalPlayer({
        id: 'aoba_hikari',
        name: 'Hikari',
        title: 'Đội trưởng Aoba',
        role: 'WS',
        jerseyNumber: 3,
        heightCm: 166,
        heightScale: 0.99,
        hairStyle: 'bob',
        hairBase: '#8C5B3E',
        hairShadow: '#613C27',
        hairHighlight: '#C99673',
        eyeColor: '#3E7A5C',
        jerseyBase: '#2F6F5E',
        jerseyShadow: '#1E4D40',
        jerseyAccent: '#7BD3A8',
        shortsBase: '#1F3630',
        shortsShadow: '#142420',
        accessory: 'headband',
        accessoryColor: '#FFFDF8',
        attributes: { attack: 78, defense: 74, jump: 76, speed: 78, technique: 74, serve: 74, block: 64, stamina: 76 },
      }),
      makeRivalPlayer({
        id: 'aoba_mei',
        name: 'Mei',
        title: 'Chuyền hai Aoba',
        role: 'S',
        jerseyNumber: 5,
        heightCm: 160,
        heightScale: 0.95,
        hairStyle: 'side_braid',
        hairBase: '#5C4B51',
        hairShadow: '#3D3035',
        hairHighlight: '#96828A',
        eyeColor: '#4A6E5D',
        jerseyBase: '#2F6F5E',
        jerseyShadow: '#1E4D40',
        jerseyAccent: '#7BD3A8',
        shortsBase: '#1F3630',
        shortsShadow: '#142420',
        accessory: 'glasses',
        accessoryColor: '#3A2A2A',
        attributes: { attack: 64, defense: 78, jump: 68, speed: 78, technique: 82, serve: 70, block: 66, stamina: 80 },
      }),
      makeRivalPlayer({
        id: 'aoba_tsubasa',
        name: 'Tsubasa',
        title: 'Phụ công Aoba',
        role: 'MB',
        jerseyNumber: 8,
        heightCm: 175,
        heightScale: 1.06,
        hairStyle: 'ponytail',
        hairBase: '#3A5A40',
        hairShadow: '#233827',
        hairHighlight: '#74A37D',
        eyeColor: '#345E41',
        jerseyBase: '#2F6F5E',
        jerseyShadow: '#1E4D40',
        jerseyAccent: '#7BD3A8',
        shortsBase: '#1F3630',
        shortsShadow: '#142420',
        accessory: 'hairpin',
        accessoryColor: '#FFD447',
        attributes: { attack: 74, defense: 72, jump: 80, speed: 70, technique: 68, serve: 66, block: 82, stamina: 76 },
      }),
    ],
  },
  {
    id: 'kaze',
    name: 'CLB Gió Xuân Kaze',
    shortName: 'KAZE',
    motto: 'Nhanh hơn một nhịp, quyết định trận đấu!',
    playStyle: 'quick_tempo',
    playStyleLabel: 'Tấn công nhanh',
    difficulty: 'easy',
    rating: 76,
    bannerColor: '#2B7A9E',
    accentColor: '#7CE0F9',
    roster: [
      makeRivalPlayer({
        id: 'kaze_rina',
        name: 'Rina',
        title: 'Cánh gió Kaze',
        role: 'WS',
        jerseyNumber: 2,
        heightCm: 165,
        heightScale: 0.98,
        hairStyle: 'ponytail',
        hairBase: '#D97B48',
        hairShadow: '#A35429',
        hairHighlight: '#FFC199',
        eyeColor: '#2B7A9E',
        jerseyBase: '#2B7A9E',
        jerseyShadow: '#1B5570',
        jerseyAccent: '#7CE0F9',
        shortsBase: '#1A3A4F',
        shortsShadow: '#102636',
        accessory: 'visor_band',
        accessoryColor: '#7CE0F9',
        attributes: { attack: 80, defense: 74, jump: 80, speed: 86, technique: 75, serve: 78, block: 62, stamina: 77 },
      }),
      makeRivalPlayer({
        id: 'kaze_haru',
        name: 'Haru',
        title: 'Nhịp gió Kaze',
        role: 'S',
        jerseyNumber: 4,
        heightCm: 162,
        heightScale: 0.96,
        hairStyle: 'bob',
        hairBase: '#3A82A8',
        hairShadow: '#235975',
        hairHighlight: '#8DD2F5',
        eyeColor: '#246687',
        jerseyBase: '#2B7A9E',
        jerseyShadow: '#1B5570',
        jerseyAccent: '#7CE0F9',
        shortsBase: '#1A3A4F',
        shortsShadow: '#102636',
        accessory: 'star_clip',
        accessoryColor: '#FFF099',
        attributes: { attack: 66, defense: 78, jump: 72, speed: 84, technique: 86, serve: 74, block: 66, stamina: 82 },
      }),
      makeRivalPlayer({
        id: 'kaze_chika',
        name: 'Chika',
        title: 'Chớp lưới Kaze',
        role: 'MB',
        jerseyNumber: 7,
        heightCm: 176,
        heightScale: 1.07,
        hairStyle: 'twintails',
        hairBase: '#4B5C82',
        hairShadow: '#2F3C59',
        hairHighlight: '#8D9EC4',
        eyeColor: '#2C5C78',
        jerseyBase: '#2B7A9E',
        jerseyShadow: '#1B5570',
        jerseyAccent: '#7CE0F9',
        shortsBase: '#1A3A4F',
        shortsShadow: '#102636',
        accessory: 'ribbon',
        accessoryColor: '#FFFFFF',
        attributes: { attack: 78, defense: 72, jump: 84, speed: 76, technique: 72, serve: 68, block: 84, stamina: 76 },
      }),
    ],
  },
  {
    id: 'shirayuki',
    name: 'Học Viện Shirayuki',
    shortName: 'SHIRA',
    motto: 'Không một cú đập nào lọt qua tường tuyết!',
    playStyle: 'iron_wall',
    playStyleLabel: 'Tường chắn thép',
    difficulty: 'normal',
    rating: 82,
    bannerColor: '#4B5B84',
    accentColor: '#D6E4FF',
    roster: [
      makeRivalPlayer({
        id: 'shira_yumi',
        name: 'Yumi',
        title: 'Chủ công Shirayuki',
        role: 'WS',
        jerseyNumber: 6,
        heightCm: 171,
        heightScale: 1.02,
        hairStyle: 'long_straight',
        hairBase: '#7D8FA8',
        hairShadow: '#55657D',
        hairHighlight: '#C6D4E8',
        eyeColor: '#455A8A',
        jerseyBase: '#4B5B84',
        jerseyShadow: '#303C5C',
        jerseyAccent: '#D6E4FF',
        shortsBase: '#26304A',
        shortsShadow: '#181F33',
        accessory: 'hairpin',
        accessoryColor: '#D6E4FF',
        attributes: { attack: 84, defense: 80, jump: 84, speed: 78, technique: 78, serve: 79, block: 74, stamina: 79 },
      }),
      makeRivalPlayer({
        id: 'shira_ren',
        name: 'Ren',
        title: 'Chuyền hai Shirayuki',
        role: 'S',
        jerseyNumber: 2,
        heightCm: 164,
        heightScale: 0.97,
        hairStyle: 'bob',
        hairBase: '#4D5C75',
        hairShadow: '#313C4F',
        hairHighlight: '#8FA0BD',
        eyeColor: '#3E557A',
        jerseyBase: '#4B5B84',
        jerseyShadow: '#303C5C',
        jerseyAccent: '#D6E4FF',
        shortsBase: '#26304A',
        shortsShadow: '#181F33',
        accessory: 'glasses',
        accessoryColor: '#3A2A2A',
        attributes: { attack: 66, defense: 84, jump: 72, speed: 82, technique: 90, serve: 78, block: 74, stamina: 84 },
      }),
      makeRivalPlayer({
        id: 'shira_sayaka',
        name: 'Sayaka',
        title: 'Pháo đài Shirayuki',
        role: 'MB',
        jerseyNumber: 1,
        heightCm: 183,
        heightScale: 1.12,
        hairStyle: 'high_bun',
        hairBase: '#3A4663',
        hairShadow: '#232B40',
        hairHighlight: '#7989B0',
        eyeColor: '#354873',
        jerseyBase: '#4B5B84',
        jerseyShadow: '#303C5C',
        jerseyAccent: '#D6E4FF',
        shortsBase: '#26304A',
        shortsShadow: '#181F33',
        accessory: 'headband',
        accessoryColor: '#D6E4FF',
        attributes: { attack: 80, defense: 76, jump: 92, speed: 69, technique: 71, serve: 70, block: 95, stamina: 80 },
      }),
    ],
  },
  {
    id: 'akatsuki',
    name: 'CLB Bình Minh Akatsuki',
    shortName: 'AKAT',
    motto: 'Tấn công liên hoàn không khoan nhượng!',
    playStyle: 'quick_tempo',
    playStyleLabel: 'Phối hợp siêu tốc',
    difficulty: 'normal',
    rating: 84,
    bannerColor: '#A84232',
    accentColor: '#FFB85C',
    roster: [
      makeRivalPlayer({
        id: 'aka_kaede',
        name: 'Kaede',
        title: 'Ngọn lửa Akatsuki',
        role: 'WS',
        jerseyNumber: 9,
        heightCm: 170,
        heightScale: 1.01,
        hairStyle: 'twintails',
        hairBase: '#C74938',
        hairShadow: '#8F2D20',
        hairHighlight: '#FF988A',
        eyeColor: '#B53826',
        jerseyBase: '#A84232',
        jerseyShadow: '#732A1F',
        jerseyAccent: '#FFB85C',
        shortsBase: '#3D211E',
        shortsShadow: '#261412',
        accessory: 'ribbon',
        accessoryColor: '#FFB85C',
        attributes: { attack: 89, defense: 73, jump: 86, speed: 84, technique: 77, serve: 84, block: 64, stamina: 78 },
      }),
      makeRivalPlayer({
        id: 'aka_noa',
        name: 'Noa',
        title: 'Chuyền nhanh Akatsuki',
        role: 'S',
        jerseyNumber: 10,
        heightCm: 163,
        heightScale: 0.96,
        hairStyle: 'ponytail',
        hairBase: '#D98E38',
        hairShadow: '#A3631D',
        hairHighlight: '#FFD08F',
        eyeColor: '#B0671E',
        jerseyBase: '#A84232',
        jerseyShadow: '#732A1F',
        jerseyAccent: '#FFB85C',
        shortsBase: '#3D211E',
        shortsShadow: '#261412',
        accessory: 'star_clip',
        accessoryColor: '#FFFDF8',
        attributes: { attack: 67, defense: 81, jump: 73, speed: 88, technique: 92, serve: 76, block: 67, stamina: 86 },
      }),
      makeRivalPlayer({
        id: 'aka_mizuki',
        name: 'Mizuki',
        title: 'Mũi tên Akatsuki',
        role: 'MB',
        jerseyNumber: 5,
        heightCm: 178,
        heightScale: 1.09,
        hairStyle: 'side_braid',
        hairBase: '#633849',
        hairShadow: '#42222F',
        hairHighlight: '#A36F83',
        eyeColor: '#8A3B56',
        jerseyBase: '#A84232',
        jerseyShadow: '#732A1F',
        jerseyAccent: '#FFB85C',
        shortsBase: '#3D211E',
        shortsShadow: '#261412',
        accessory: 'visor_band',
        accessoryColor: '#FFB85C',
        attributes: { attack: 85, defense: 74, jump: 89, speed: 76, technique: 74, serve: 72, block: 88, stamina: 78 },
      }),
    ],
  },
  {
    id: 'seiran',
    name: 'Học Viện Seiran',
    shortName: 'SEIR',
    motto: 'Khai thác mọi kẽ hở bằng trí tuệ sân đấu!',
    playStyle: 'tricky_finesse',
    playStyleLabel: 'Chiến thuật đa biến',
    difficulty: 'hard',
    rating: 88,
    bannerColor: '#4E3D7A',
    accentColor: '#C9B3FF',
    roster: [
      makeRivalPlayer({
        id: 'sei_shiori',
        name: 'Shiori',
        title: 'Ảo ảnh Seiran',
        role: 'WS',
        jerseyNumber: 7,
        heightCm: 170,
        heightScale: 1.01,
        hairStyle: 'side_braid',
        hairBase: '#6B529E',
        hairShadow: '#47346E',
        hairHighlight: '#B49CE6',
        eyeColor: '#5B3F94',
        jerseyBase: '#4E3D7A',
        jerseyShadow: '#322552',
        jerseyAccent: '#C9B3FF',
        shortsBase: '#251D3D',
        shortsShadow: '#171129',
        accessory: 'hairpin',
        accessoryColor: '#FFD447',
        attributes: { attack: 86, defense: 77, jump: 84, speed: 82, technique: 85, serve: 82, block: 64, stamina: 78 },
      }),
      makeRivalPlayer({
        id: 'sei_ayaka',
        name: 'Ayaka',
        title: 'Quân sư Seiran',
        role: 'S',
        jerseyNumber: 3,
        heightCm: 162,
        heightScale: 0.96,
        hairStyle: 'long_straight',
        hairBase: '#3D486E',
        hairShadow: '#252D47',
        hairHighlight: '#7F8EC2',
        eyeColor: '#4C5C96',
        jerseyBase: '#4E3D7A',
        jerseyShadow: '#322552',
        jerseyAccent: '#C9B3FF',
        shortsBase: '#251D3D',
        shortsShadow: '#171129',
        accessory: 'glasses',
        accessoryColor: '#2B2324',
        attributes: { attack: 66, defense: 85, jump: 72, speed: 86, technique: 95, serve: 82, block: 68, stamina: 86 },
      }),
      makeRivalPlayer({
        id: 'sei_fumiko',
        name: 'Fumiko',
        title: 'Khóa biên Seiran',
        role: 'MB',
        jerseyNumber: 11,
        heightCm: 180,
        heightScale: 1.1,
        hairStyle: 'bob',
        hairBase: '#2F3654',
        hairShadow: '#1C2136',
        hairHighlight: '#6B76A3',
        eyeColor: '#584B8A',
        jerseyBase: '#4E3D7A',
        jerseyShadow: '#322552',
        jerseyAccent: '#C9B3FF',
        shortsBase: '#251D3D',
        shortsShadow: '#171129',
        accessory: 'headband',
        accessoryColor: '#C9B3FF',
        attributes: { attack: 83, defense: 77, jump: 91, speed: 73, technique: 75, serve: 71, block: 92, stamina: 78 },
      }),
    ],
  },
  {
    id: 'hoshizora',
    name: 'CLB Tinh Tú Hoshizora',
    shortName: 'HOSHI',
    motto: 'Những cú đập từ tầng không cao nhất!',
    playStyle: 'power_ace',
    playStyleLabel: 'Sức mạnh tầm cao',
    difficulty: 'hard',
    rating: 89,
    bannerColor: '#2B4270',
    accentColor: '#FFD447',
    roster: [
      makeRivalPlayer({
        id: 'hoshi_reina',
        name: 'Reina',
        title: 'Ngôi sao Hoshizora',
        role: 'WS',
        jerseyNumber: 1,
        heightCm: 173,
        heightScale: 1.04,
        hairStyle: 'ponytail',
        hairBase: '#C99B3B',
        hairShadow: '#966E1F',
        hairHighlight: '#FFE699',
        eyeColor: '#2E5699',
        jerseyBase: '#2B4270',
        jerseyShadow: '#1A2A4A',
        jerseyAccent: '#FFD447',
        shortsBase: '#1B2845',
        shortsShadow: '#111A2E',
        accessory: 'star_clip',
        accessoryColor: '#FFD447',
        attributes: { attack: 93, defense: 72, jump: 90, speed: 81, technique: 76, serve: 88, block: 63, stamina: 77 },
      }),
      makeRivalPlayer({
        id: 'hoshi_kotone',
        name: 'Kotone',
        title: 'Nhạc công Hoshizora',
        role: 'S',
        jerseyNumber: 4,
        heightCm: 163,
        heightScale: 0.96,
        hairStyle: 'twintails',
        hairBase: '#506EA8',
        hairShadow: '#324873',
        hairHighlight: '#9AB8F0',
        eyeColor: '#3D5E9E',
        jerseyBase: '#2B4270',
        jerseyShadow: '#1A2A4A',
        jerseyAccent: '#FFD447',
        shortsBase: '#1B2845',
        shortsShadow: '#111A2E',
        accessory: 'ribbon',
        accessoryColor: '#FFD447',
        attributes: { attack: 66, defense: 83, jump: 72, speed: 85, technique: 93, serve: 80, block: 69, stamina: 87 },
      }),
      makeRivalPlayer({
        id: 'hoshi_maki',
        name: 'Maki',
        title: 'Trụ trời Hoshizora',
        role: 'MB',
        jerseyNumber: 8,
        heightCm: 181,
        heightScale: 1.11,
        hairStyle: 'high_bun',
        hairBase: '#3A3A59',
        hairShadow: '#23233B',
        hairHighlight: '#7B7BA6',
        eyeColor: '#B88928',
        jerseyBase: '#2B4270',
        jerseyShadow: '#1A2A4A',
        jerseyAccent: '#FFD447',
        shortsBase: '#1B2845',
        shortsShadow: '#111A2E',
        accessory: 'visor_band',
        accessoryColor: '#FFD447',
        attributes: { attack: 84, defense: 75, jump: 93, speed: 70, technique: 71, serve: 70, block: 94, stamina: 79 },
      }),
    ],
  },
  {
    id: 'kurogane',
    name: 'Học Viện Kurogane',
    shortName: 'KURO',
    motto: 'Đương kim vô địch toàn thành — tuyệt đối áp đảo!',
    playStyle: 'power_ace',
    playStyleLabel: 'Vô địch toàn diện',
    difficulty: 'hard',
    rating: 92,
    bannerColor: '#222E50',
    accentColor: '#B8334E',
    roster: [
      RIGHT_TEAM_CHARACTERS[0], // Sora
      RIGHT_TEAM_CHARACTERS[1], // Yuki
      RIGHT_TEAM_CHARACTERS[2], // Kaya
    ],
  },
];

// Story-only opponent clubs (kept outside RIVAL_CLUBS so 8-team Tournament bracket stays pure)
const STORY_SPECIAL_CLUBS: Readonly<Record<string, RivalClub>> = {
  hina_intrasquad: {
    id: 'hina_intrasquad',
    name: 'Đội Hình B Hinatazaka (Đấu Tập)',
    shortName: 'HINA-B',
    motto: 'Đấu tập nội bộ rèn nhịp chuyền và phối hợp đội hình!',
    playStyle: 'balanced',
    playStyleLabel: 'Nội bộ Hinatazaka',
    difficulty: 'easy',
    rating: 70,
    bannerColor: '#3B5E8C',
    accentColor: '#A9D8F0',
    roster: [
      makeRivalPlayer({
        id: 'aoi',
        name: 'Aoi',
        title: 'Đội B · Cánh trái',
        role: 'WS',
        jerseyNumber: 6,
        heightCm: 158,
        heightScale: 0.94,
        hairStyle: 'double_bun',
        hairBase: '#2F6F5E',
        hairShadow: '#1D473C',
        hairHighlight: '#6EC2A9',
        eyeColor: '#2B6E5C',
        jerseyBase: '#3B5E8C',
        jerseyShadow: '#263E60',
        jerseyAccent: '#A9D8F0',
        shortsBase: '#22334F',
        shortsShadow: '#162236',
        accessory: 'headband',
        accessoryColor: '#A9D8F0',
        attributes: { attack: 70, defense: 84, jump: 72, speed: 82, technique: 78, serve: 72, block: 62, stamina: 84 },
      }),
      makeRivalPlayer({
        id: 'nana',
        name: 'Nana',
        title: 'Đội B · Chuyền hai',
        role: 'S',
        jerseyNumber: 9,
        heightCm: 161,
        heightScale: 0.96,
        hairStyle: 'bob',
        hairBase: '#D99B26',
        hairShadow: '#A36F12',
        hairHighlight: '#FFE08A',
        eyeColor: '#C47D1A',
        jerseyBase: '#3B5E8C',
        jerseyShadow: '#263E60',
        jerseyAccent: '#A9D8F0',
        shortsBase: '#22334F',
        shortsShadow: '#162236',
        accessory: 'ribbon',
        accessoryColor: '#F4C96B',
        attributes: { attack: 64, defense: 74, jump: 70, speed: 78, technique: 80, serve: 78, block: 64, stamina: 82 },
      }),
      makeRivalPlayer({
        id: 'kuroe',
        name: 'Kuroe',
        title: 'Đội B · Phụ công',
        role: 'MB',
        jerseyNumber: 10,
        heightCm: 174,
        heightScale: 1.05,
        hairStyle: 'ponytail',
        hairBase: '#2C3147',
        hairShadow: '#1B1F30',
        hairHighlight: '#6C759E',
        eyeColor: '#485B8E',
        jerseyBase: '#3B5E8C',
        jerseyShadow: '#263E60',
        jerseyAccent: '#A9D8F0',
        shortsBase: '#22334F',
        shortsShadow: '#162236',
        accessory: 'wristband',
        accessoryColor: '#A9D8F0',
        attributes: { attack: 74, defense: 76, jump: 78, speed: 72, technique: 76, serve: 70, block: 82, stamina: 78 },
      }),
    ],
  },
  north_seed: {
    id: 'north_seed',
    name: 'Học Viện Hạt Giống Miền Bắc',
    shortName: 'NORTH',
    motto: 'Kỷ luật phòng thủ và phát bóng chiến thuật vùng Bắc!',
    playStyle: 'iron_wall',
    playStyleLabel: 'Chắn kỷ luật',
    difficulty: 'normal',
    rating: 81,
    bannerColor: '#365578',
    accentColor: '#8FD3F4',
    roster: [
      makeRivalPlayer({
        id: 'north_saya',
        name: 'Saya',
        title: 'Chủ công Miền Bắc',
        role: 'WS',
        jerseyNumber: 4,
        heightCm: 170,
        heightScale: 1.02,
        hairStyle: 'pixie_short',
        hairBase: '#455A75',
        hairShadow: '#2B3A4D',
        hairHighlight: '#8CA6C7',
        eyeColor: '#2E6BB5',
        jerseyBase: '#365578',
        jerseyShadow: '#233852',
        jerseyAccent: '#8FD3F4',
        shortsBase: '#1C2C3F',
        shortsShadow: '#121E2B',
        accessory: 'wristband',
        accessoryColor: '#8FD3F4',
        attributes: { attack: 82, defense: 78, jump: 80, speed: 78, technique: 79, serve: 76, block: 76, stamina: 82 },
      }),
      makeRivalPlayer({
        id: 'north_itsuki',
        name: 'Itsuki',
        title: 'Chuyền hai Miền Bắc',
        role: 'S',
        jerseyNumber: 2,
        heightCm: 164,
        heightScale: 0.98,
        hairStyle: 'side_braid',
        hairBase: '#5A4A42',
        hairShadow: '#3B2F2A',
        hairHighlight: '#947E73',
        eyeColor: '#4A6E8A',
        jerseyBase: '#365578',
        jerseyShadow: '#233852',
        jerseyAccent: '#8FD3F4',
        shortsBase: '#1C2C3F',
        shortsShadow: '#121E2B',
        accessory: 'glasses',
        accessoryColor: '#3A2A2A',
        attributes: { attack: 68, defense: 80, jump: 74, speed: 80, technique: 85, serve: 76, block: 72, stamina: 82 },
      }),
      makeRivalPlayer({
        id: 'north_minato',
        name: 'Minato',
        title: 'Phụ công Miền Bắc',
        role: 'MB',
        jerseyNumber: 7,
        heightCm: 178,
        heightScale: 1.08,
        hairStyle: 'long_straight',
        hairBase: '#2E3A4D',
        hairShadow: '#1B222E',
        hairHighlight: '#677C9C',
        eyeColor: '#3B5C80',
        jerseyBase: '#365578',
        jerseyShadow: '#233852',
        jerseyAccent: '#8FD3F4',
        shortsBase: '#1C2C3F',
        shortsShadow: '#121E2B',
        accessory: 'headband',
        accessoryColor: '#8FD3F4',
        attributes: { attack: 76, defense: 78, jump: 84, speed: 73, technique: 74, serve: 72, block: 86, stamina: 80 },
      }),
    ],
  },
  west_seed: {
    id: 'west_seed',
    name: 'Học Viện Hạt Giống Miền Tây',
    shortName: 'WEST',
    motto: 'Tốc độ chuyển trạng thái và phản công biên sắc bén!',
    playStyle: 'quick_tempo',
    playStyleLabel: 'Tốc độ phản công',
    difficulty: 'normal',
    rating: 83,
    bannerColor: '#7A4728',
    accentColor: '#F5B062',
    roster: [
      makeRivalPlayer({
        id: 'west_chihiro',
        name: 'Chihiro',
        title: 'Chủ công Miền Tây',
        role: 'WS',
        jerseyNumber: 1,
        heightCm: 169,
        heightScale: 1.01,
        hairStyle: 'ponytail',
        hairBase: '#9C4D2B',
        hairShadow: '#6B321A',
        hairHighlight: '#D9855E',
        eyeColor: '#B55B2E',
        jerseyBase: '#7A4728',
        jerseyShadow: '#54301A',
        jerseyAccent: '#F5B062',
        shortsBase: '#3B2316',
        shortsShadow: '#26160D',
        accessory: 'visor_band',
        accessoryColor: '#F5B062',
        attributes: { attack: 84, defense: 76, jump: 83, speed: 84, technique: 80, serve: 79, block: 74, stamina: 82 },
      }),
      makeRivalPlayer({
        id: 'west_komugi',
        name: 'Komugi',
        title: 'Chuyền hai Miền Tây',
        role: 'S',
        jerseyNumber: 6,
        heightCm: 162,
        heightScale: 0.96,
        hairStyle: 'twintails',
        hairBase: '#C48A3B',
        hairShadow: '#8A5E22',
        hairHighlight: '#F7C97E',
        eyeColor: '#8A5B22',
        jerseyBase: '#7A4728',
        jerseyShadow: '#54301A',
        jerseyAccent: '#F5B062',
        shortsBase: '#3B2316',
        shortsShadow: '#26160D',
        accessory: 'ribbon',
        accessoryColor: '#F5B062',
        attributes: { attack: 69, defense: 78, jump: 76, speed: 85, technique: 84, serve: 78, block: 70, stamina: 84 },
      }),
      makeRivalPlayer({
        id: 'west_nanami',
        name: 'Nanami',
        title: 'Phụ công Miền Tây',
        role: 'MB',
        jerseyNumber: 11,
        heightCm: 176,
        heightScale: 1.06,
        hairStyle: 'bob',
        hairBase: '#4A362B',
        hairShadow: '#2E211A',
        hairHighlight: '#876756',
        eyeColor: '#6E4730',
        jerseyBase: '#7A4728',
        jerseyShadow: '#54301A',
        jerseyAccent: '#F5B062',
        shortsBase: '#3B2316',
        shortsShadow: '#26160D',
        accessory: 'wristband',
        accessoryColor: '#F5B062',
        attributes: { attack: 79, defense: 75, jump: 82, speed: 80, technique: 77, serve: 75, block: 83, stamina: 81 },
      }),
    ],
  },
};

export function getRivalClubById(id: string): RivalClub {
  return (
    RIVAL_CLUBS.find((c) => c.id === id) ??
    STORY_SPECIAL_CLUBS[id] ??
    RIVAL_CLUBS[RIVAL_CLUBS.length - 1]
  );
}

// === TOURNAMENT MODE (8-TEAM KNOCKOUT BRACKET) ===

export const PLAYER_TEAM_ID = 'player_hinatazaka';

export const PLAYER_TEAM_SHORT_NAME = 'HINA';

export function getTeamShortName(teamName: string): string {
  const lower = teamName.toLowerCase();
  if (lower.includes('hinatazaka')) return PLAYER_TEAM_SHORT_NAME;
  const matched = RIVAL_CLUBS.find(
    (c) => lower.includes(c.id) || lower.includes(c.name.toLowerCase()) || lower.includes(c.shortName.toLowerCase())
  );
  if (matched) return matched.shortName;
  const cleaned = teamName
    .replace(/^(CLB|Học Viện|Nữ Sinh)\s+/i, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase();
  return (cleaned.slice(0, 4) || 'TEAM').trim();
}

export function getTournamentTeamDisplay(
  teamId: string | null,
  playerTeamName: string
): { name: string; shortName: string; bannerColor: string; accentColor: string; rating: number } {
  if (!teamId) {
    return {
      name: 'Chờ xác định',
      shortName: 'TBD',
      bannerColor: '#8C7A70',
      accentColor: '#DFCEBA',
      rating: 0,
    };
  }
  if (teamId === PLAYER_TEAM_ID) {
    return {
      name: playerTeamName,
      shortName: PLAYER_TEAM_SHORT_NAME,
      bannerColor: '#E85D4A',
      accentColor: '#FFD447',
      rating: 85,
    };
  }
  const club = getRivalClubById(teamId);
  return {
    name: club.name,
    shortName: club.shortName,
    bannerColor: club.bannerColor,
    accentColor: club.accentColor,
    rating: club.rating,
  };
}

export function createTournamentBracket(
  playerTeamName: string = 'CLB Hinatazaka',
  formatId: TournamentFormatId = 'cup_summer_8'
): TournamentState {
  const format = getTournamentFormatById(formatId);

  if (format.id === 'cup_sprint_4') {
    // 4-team Sprint Cup: Semi-Finals -> Final (3 matches total)
    const matches: TournamentMatchSlot[] = [
      { id: 'sf1', round: 'semi', teamAId: PLAYER_TEAM_ID, teamBId: 'aoba', winnerId: null, scoreA: 0, scoreB: 0 },
      { id: 'sf2', round: 'semi', teamAId: 'kaze', teamBId: 'shirayuki', winnerId: null, scoreA: 0, scoreB: 0 },
      { id: 'final', round: 'final', teamAId: null, teamBId: null, winnerId: null, scoreA: 0, scoreB: 0 },
    ];
    return {
      id: `tour_${Date.now()}`,
      formatId: format.id,
      formatName: format.name,
      startedAt: Date.now(),
      playerTeamName,
      currentRound: 'semi',
      matches,
      championId: null,
      playerEliminated: false,
      rewardClaimed: false,
    };
  }

  // 8-team brackets: Champions Elite Cup vs Classic Summer Cup
  const matches: TournamentMatchSlot[] =
    format.id === 'cup_champions_8'
      ? [
          { id: 'qf1', round: 'quarter', teamAId: PLAYER_TEAM_ID, teamBId: 'shirayuki', winnerId: null, scoreA: 0, scoreB: 0 },
          { id: 'qf2', round: 'quarter', teamAId: 'akatsuki', teamBId: 'seiran', winnerId: null, scoreA: 0, scoreB: 0 },
          { id: 'qf3', round: 'quarter', teamAId: 'kaze', teamBId: 'hoshizora', winnerId: null, scoreA: 0, scoreB: 0 },
          { id: 'qf4', round: 'quarter', teamAId: 'aoba', teamBId: 'kurogane', winnerId: null, scoreA: 0, scoreB: 0 },
          { id: 'sf1', round: 'semi', teamAId: null, teamBId: null, winnerId: null, scoreA: 0, scoreB: 0 },
          { id: 'sf2', round: 'semi', teamAId: null, teamBId: null, winnerId: null, scoreA: 0, scoreB: 0 },
          { id: 'final', round: 'final', teamAId: null, teamBId: null, winnerId: null, scoreA: 0, scoreB: 0 },
        ]
      : [
          { id: 'qf1', round: 'quarter', teamAId: PLAYER_TEAM_ID, teamBId: 'aoba', winnerId: null, scoreA: 0, scoreB: 0 },
          { id: 'qf2', round: 'quarter', teamAId: 'kaze', teamBId: 'shirayuki', winnerId: null, scoreA: 0, scoreB: 0 },
          { id: 'qf3', round: 'quarter', teamAId: 'akatsuki', teamBId: 'seiran', winnerId: null, scoreA: 0, scoreB: 0 },
          { id: 'qf4', round: 'quarter', teamAId: 'hoshizora', teamBId: 'kurogane', winnerId: null, scoreA: 0, scoreB: 0 },
          { id: 'sf1', round: 'semi', teamAId: null, teamBId: null, winnerId: null, scoreA: 0, scoreB: 0 },
          { id: 'sf2', round: 'semi', teamAId: null, teamBId: null, winnerId: null, scoreA: 0, scoreB: 0 },
          { id: 'final', round: 'final', teamAId: null, teamBId: null, winnerId: null, scoreA: 0, scoreB: 0 },
        ];

  return {
    id: `tour_${Date.now()}`,
    formatId: format.id,
    formatName: format.name,
    startedAt: Date.now(),
    playerTeamName,
    currentRound: 'quarter',
    matches,
    championId: null,
    playerEliminated: false,
    rewardClaimed: false,
  };
}

export function getPlayerCurrentTournamentMatch(
  state: TournamentState
): TournamentMatchSlot | null {
  if (state.currentRound === 'complete' || state.playerEliminated) return null;
  return (
    state.matches.find(
      (m) =>
        m.round === state.currentRound &&
        m.winnerId === null &&
        (m.teamAId === PLAYER_TEAM_ID || m.teamBId === PLAYER_TEAM_ID)
    ) ?? null
  );
}

function simulateAiBracketMatch(
  teamAId: string,
  teamBId: string,
  randomFn: () => number
): { winnerId: string; scoreA: number; scoreB: number } {
  const clubA = getRivalClubById(teamAId);
  const clubB = getRivalClubById(teamBId);
  const diff = (clubA.rating - clubB.rating) * 0.03;
  const probA = Math.max(0.2, Math.min(0.8, 0.5 + diff));
  const aWins = randomFn() < probA;
  const loserScore = Math.floor(randomFn() * 4); // 0..3
  return aWins
    ? { winnerId: teamAId, scoreA: 5, scoreB: loserScore }
    : { winnerId: teamBId, scoreA: loserScore, scoreB: 5 };
}

/**
 * Advances a 4-team or 8-team Tournament bracket cleanly after the player finishes their
 * current round match, simulating concurrent AI matches and propagating winners to Semi-final / Final.
 */
export function advanceTournamentAfterMatch(
  state: TournamentState,
  playerWon: boolean,
  leftScore: number,
  rightScore: number,
  randomFn: () => number = Math.random
): TournamentState {
  const matches = state.matches.map((m) => ({ ...m }));
  const round = state.currentRound;
  if (round === 'complete') return state;

  const byId = (id: string) => matches.find((m) => m.id === id);

  // 1. Resolve all matches in the current round
  for (const m of matches) {
    if (m.round !== round || m.winnerId !== null) continue;
    if (!m.teamAId || !m.teamBId) continue;

    if (m.teamAId === PLAYER_TEAM_ID) {
      m.scoreA = leftScore;
      m.scoreB = rightScore;
      m.winnerId = playerWon ? m.teamAId : m.teamBId;
    } else if (m.teamBId === PLAYER_TEAM_ID) {
      m.scoreA = rightScore;
      m.scoreB = leftScore;
      m.winnerId = playerWon ? m.teamBId : m.teamAId;
    } else {
      const sim = simulateAiBracketMatch(m.teamAId, m.teamBId, randomFn);
      m.winnerId = sim.winnerId;
      m.scoreA = sim.scoreA;
      m.scoreB = sim.scoreB;
    }
  }

  // 2. Propagate round winners into next round slots by ID (works for both 4-team and 8-team brackets)
  const qf1 = byId('qf1');
  const qf2 = byId('qf2');
  const qf3 = byId('qf3');
  const qf4 = byId('qf4');
  const sf1 = byId('sf1');
  const sf2 = byId('sf2');
  const fin = byId('final');

  if (round === 'quarter' && qf1 && qf2 && qf3 && qf4 && sf1 && sf2) {
    sf1.teamAId = qf1.winnerId;
    sf1.teamBId = qf2.winnerId;
    sf2.teamAId = qf3.winnerId;
    sf2.teamBId = qf4.winnerId;
  } else if (round === 'semi' && sf1 && sf2 && fin) {
    fin.teamAId = sf1.winnerId;
    fin.teamBId = sf2.winnerId;
  }

  // 3. If player was eliminated, auto-simulate remaining rounds to crown a real champion
  let nextRound: TournamentState['currentRound'] =
    round === 'quarter' ? 'semi' : round === 'semi' ? 'final' : 'complete';
  const playerEliminated = !playerWon;

  if (playerEliminated && nextRound !== 'complete') {
    if (nextRound === 'semi' && sf1 && sf2 && fin) {
      for (const m of [sf1, sf2]) {
        if (m.teamAId && m.teamBId) {
          const sim = simulateAiBracketMatch(m.teamAId, m.teamBId, randomFn);
          m.winnerId = sim.winnerId;
          m.scoreA = sim.scoreA;
          m.scoreB = sim.scoreB;
        }
      }
      fin.teamAId = sf1.winnerId;
      fin.teamBId = sf2.winnerId;
    }
    if (fin && fin.teamAId && fin.teamBId && !fin.winnerId) {
      const sim = simulateAiBracketMatch(fin.teamAId, fin.teamBId, randomFn);
      fin.winnerId = sim.winnerId;
      fin.scoreA = sim.scoreA;
      fin.scoreB = sim.scoreB;
    }
    nextRound = 'complete';
  }

  const championId = nextRound === 'complete' ? (fin?.winnerId ?? null) : null;

  return {
    ...state,
    matches,
    currentRound: nextRound,
    championId,
    playerEliminated,
  };
}

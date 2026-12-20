import { SCHOOL_TEAMS, getCharacterById } from './characters';
import { CONFIG } from './config';
import type {
  ActiveTeamSynergy,
  CharacterAttributes,
  CharacterData,
  PlayerRole,
  RelationshipProgress,
  TeamSynergyEvaluation,
} from './types';

// Team Building & Synergy Engine for Spike Girls:
// - Relationship pair keys & Lv.1..Lv.5 bond progression
// - Signature Duo Synergies + Dynamic Character Relationship links
// - School Squad Synergies (2-member & 3-member bonuses)
// - Classic 3-Position Formation Balance (WS + S + MB)
// - Archetype Tactical Synergies (Attack / Wall / Speed)
// - Paired Synergy Combo resolver for live Setter -> Spiker match callouts
// - Auto-Optimize lineup recommendation for unlocked characters

export const MAX_RELATIONSHIP_LEVEL = 5;
export const RELATIONSHIP_LEVEL_THRESHOLDS = [0, 30, 80, 160, 280] as const;
export const BOND_TRAINING_COST_COINS = 60;
export const BOND_TRAINING_EXP_GAIN = 25;

export function getRelationshipPairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
}

export function computeRelationshipLevel(exp: number): number {
  const safeExp = Math.max(0, Math.floor(exp));
  let lvl = 1;
  for (let i = 1; i < RELATIONSHIP_LEVEL_THRESHOLDS.length; i++) {
    if (safeExp >= RELATIONSHIP_LEVEL_THRESHOLDS[i]) {
      lvl = i + 1;
    }
  }
  return Math.min(MAX_RELATIONSHIP_LEVEL, lvl);
}

export function getRelationshipNextLevelExp(level: number): number | null {
  if (level >= MAX_RELATIONSHIP_LEVEL) return null;
  return RELATIONSHIP_LEVEL_THRESHOLDS[Math.max(1, Math.min(MAX_RELATIONSHIP_LEVEL - 1, level))];
}

export function getRelationshipProgress(
  map: Record<string, RelationshipProgress> | undefined,
  idA: string,
  idB: string
): RelationshipProgress {
  const pairKey = getRelationshipPairKey(idA, idB);
  const existing = map?.[pairKey];
  if (existing) {
    const level = computeRelationshipLevel(existing.exp);
    return { ...existing, pairKey, level };
  }
  return { pairKey, exp: 0, level: 1, matchesTogether: 0 };
}

interface SignatureDuoDef {
  id: string;
  pair: readonly [string, string];
  name: string;
  comboSkillName: string;
  description: string;
  statBonus: Partial<CharacterAttributes>;
  accentColor: string;
}

export const SIGNATURE_DUO_SYNERGIES: readonly SignatureDuoDef[] = [
  {
    id: 'duo_hana_mio',
    pair: ['hana', 'mio'],
    name: 'Tia Sáng Hinatazaka',
    comboSkillName: 'Solar Tempo Spike',
    description: 'Mio chuyền nhịp hoàn hảo cho Hana bùng nổ những cú đập cắm chéo sân.',
    statBonus: { attack: 2, technique: 2, setting: 2 },
    accentColor: '#F07862',
  },
  {
    id: 'duo_hana_rin',
    pair: ['hana', 'rin'],
    name: 'Phượng Hoàng & Lá Chắn',
    comboSkillName: 'Crimson Wall Counter',
    description: 'Rin chắn bóng mở phản công tức thì cho Hana dứt điểm tuyến sau.',
    statBonus: { attack: 2, block: 2, defense: 1 },
    accentColor: '#E57A44',
  },
  {
    id: 'duo_mio_rin',
    pair: ['mio', 'rin'],
    name: 'Đọc Nhịp Tuyệt Đối',
    comboSkillName: 'Mirror Tempo Block',
    description: 'Mio và Rin khóa chặt đường đánh trung lộ đối phương với độ ăn ý cao.',
    statBonus: { defense: 2, block: 2, technique: 1 },
    accentColor: '#4FA9DC',
  },
  {
    id: 'duo_aoi_nana',
    pair: ['aoi', 'nana'],
    name: 'Lốc Xoáy Midori',
    comboSkillName: 'Emerald Flash Quick',
    description: 'Nana chuyền nhanh siêu tốc giúp Aoi xuyên thủng hàng chắn trong chớp mắt.',
    statBonus: { speed: 2, setting: 2, attack: 2 },
    accentColor: '#2D9A6F',
  },
  {
    id: 'duo_nana_kuroe',
    pair: ['nana', 'kuroe'],
    name: 'Cạm Bẫy Tốc Độ',
    comboSkillName: 'Shadow Quick Trap',
    description: 'Chuyền nhanh biến hóa kết hợp chắn đọc bài khiến đối thủ liên tục lỡ nhịp.',
    statBonus: { block: 2, speed: 2, technique: 1 },
    accentColor: '#3B8F7C',
  },
  {
    id: 'duo_akira_celeste',
    pair: ['akira', 'celeste'],
    name: 'Song Tinh Hoshizora',
    comboSkillName: 'Starlight Supernova',
    description: 'Bộ đôi huyền thoại quốc gia kết hợp đường chuyền tinh tú và cú đập thiên thạch.',
    statBonus: { attack: 2, jump: 2, setting: 2, technique: 1 },
    accentColor: '#FF4F7B',
  },
  {
    id: 'duo_akira_valkyrie',
    pair: ['akira', 'valkyrie'],
    name: 'Đỉnh Cao Thiên Hà',
    comboSkillName: 'Meteor Aegis Drive',
    description: 'Sức công phá và bức tường thép Hoshizora áp đảo cả hai đầu lưới.',
    statBonus: { attack: 2, block: 2, stamina: 2 },
    accentColor: '#D9467A',
  },
  {
    id: 'duo_celeste_valkyrie',
    pair: ['celeste', 'valkyrie'],
    name: 'Khúc Nhạc Bất Bại',
    comboSkillName: 'Celestial Sanctuary',
    description: 'Kiểm soát nhịp độ tuyệt đối từ khâu đỡ bóng tới khóa chắn trung tâm.',
    statBonus: { defense: 2, block: 2, setting: 2 },
    accentColor: '#8A6BE8',
  },
  {
    id: 'duo_kaede_hinata',
    pair: ['kaede', 'hinata'],
    name: 'Bình Minh Akatsuki',
    comboSkillName: 'Dawnbreaker Cross',
    description: 'Phát bóng áp lực cao kết hợp những pha tấn công biên uy lực.',
    statBonus: { attack: 2, serve: 2, speed: 1 },
    accentColor: '#E59424',
  },
  {
    id: 'duo_shiori_fuyumi',
    pair: ['shiori', 'fuyumi'],
    name: 'Tuyến Băng Shirayuki',
    comboSkillName: 'Frost Curtain Sync',
    description: 'Phòng thủ tinh tế và chắn bóng lạnh lùng giữ nhịp ổn định cả trận.',
    statBonus: { defense: 2, block: 2, technique: 2 },
    accentColor: '#4A8FE7',
  },
  {
    id: 'duo_nc_nhan_cn_nghiem',
    pair: ['nc_nhan', 'cn_nghiem'],
    name: 'Mirror Paradox (#36 × #67)',
    comboSkillName: 'Multiverse Paradox Execution',
    description:
      'Bộ đôi đa vũ trụ #36 × #67: NC_Nhan tăng +6% độ cao nhảy khi đập đường chuyền của CN_Nghiem; đội hồi +10% Khiên Đội mỗi khi NC_Nhan kích hoạt Crimson Execution.',
    statBonus: { attack: 3, jump: 3, setting: 3, speed: 2 },
    accentColor: '#E11D48',
  },
];

export const MIRROR_PARADOX_JUMP_MULT = 1.06;
export const MIRROR_PARADOX_SHIELD_HEAL_FRACTION = 0.1;

/**
 * Pure helper checking whether both `nc_nhan` (#36) and `cn_nghiem` (#67) are active on the same team.
 */
export function isMirrorParadoxSynergyActive(
  players: ReadonlyArray<{ data: { id: string; team: string } }>,
  team: string
): boolean {
  let hasNhan = false;
  let hasNghiem = false;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.data.team !== team) continue;
    const cleanId = p.data.id.replace(/^seat_\d+_/, '');
    if (cleanId === 'nc_nhan') hasNhan = true;
    if (cleanId === 'cn_nghiem') hasNghiem = true;
  }
  return hasNhan && hasNghiem;
}

const STAT_KEYS: Array<keyof CharacterAttributes> = [
  'attack',
  'defense',
  'jump',
  'speed',
  'technique',
  'serve',
  'block',
  'stamina',
  'setting',
];

function addBonusInto(
  target: Partial<CharacterAttributes>,
  source: Partial<CharacterAttributes>
): void {
  for (const key of STAT_KEYS) {
    const val = source[key];
    if (typeof val === 'number' && val > 0) {
      target[key] = (target[key] ?? 0) + val;
    }
  }
}

function scaleDuoBonusByBondLevel(
  base: Partial<CharacterAttributes>,
  bondLevel: number
): Partial<CharacterAttributes> {
  const extra = bondLevel >= 5 ? 2 : bondLevel >= 3 ? 1 : 0;
  if (extra === 0) return { ...base };
  const out: Partial<CharacterAttributes> = { ...base };
  const keys = STAT_KEYS.filter((k) => (base[k] ?? 0) > 0);
  if (keys.length > 0) {
    out[keys[0]] = (out[keys[0]] ?? 0) + extra;
  }
  if (bondLevel >= 4 && keys.length > 1) {
    out[keys[1]] = (out[keys[1]] ?? 0) + 1;
  }
  return out;
}

export function formatStatBonusCompact(bonus: Partial<CharacterAttributes>): string {
  const labels: Record<keyof CharacterAttributes, string> = {
    attack: 'PWR',
    defense: 'RCV',
    jump: 'JMP',
    speed: 'SPD',
    technique: 'TEC',
    serve: 'SRV',
    block: 'BLK',
    stamina: 'STA',
    setting: 'SET',
  };
  const parts: string[] = [];
  for (const key of STAT_KEYS) {
    const v = bonus[key];
    if (typeof v === 'number' && v > 0) {
      parts.push(`+${v} ${labels[key]}`);
    }
  }
  return parts.join(' · ');
}

/**
 * Evaluates all active synergies for a 3-player lineup:
 * 1. Signature Duo & Relationship link synergies (scaled by bond level Lv.1..Lv.5)
 * 2. School squad synergies (2 or 3 players from the same school)
 * 3. Role Balance synergy (WS + S + MB)
 * 4. Archetype tactical synergies
 */
export function evaluateTeamSynergies(
  lineupIds: readonly string[],
  relationships?: Record<string, RelationshipProgress>
): TeamSynergyEvaluation {
  const chars = lineupIds.map((id) => getCharacterById(id));
  const idSet = new Set(chars.map((c) => c.id));
  const synergies: ActiveTeamSynergy[] = [];
  const handledPairs = new Set<string>();

  // 1A. Signature Duo Synergies
  for (const duo of SIGNATURE_DUO_SYNERGIES) {
    const [a, b] = duo.pair;
    if (idSet.has(a) && idSet.has(b)) {
      const pairKey = getRelationshipPairKey(a, b);
      handledPairs.add(pairKey);
      const bond = getRelationshipProgress(relationships, a, b);
      synergies.push({
        id: duo.id,
        name: duo.name,
        category: 'duo',
        memberIds: [a, b],
        description: duo.description,
        comboSkillName: duo.comboSkillName,
        statBonus: scaleDuoBonusByBondLevel(duo.statBonus, bond.level),
        accentColor: duo.accentColor,
        relationshipLevel: bond.level,
      });
    }
  }

  // 1B. Dynamic Relationship Links from Character Database (for any other linked pair)
  for (let i = 0; i < chars.length; i++) {
    const cA = chars[i];
    if (!cA.relationships) continue;
    for (const rel of cA.relationships) {
      if (!idSet.has(rel.targetId)) continue;
      const pairKey = getRelationshipPairKey(cA.id, rel.targetId);
      if (handledPairs.has(pairKey)) continue;
      handledPairs.add(pairKey);
      const cB = getCharacterById(rel.targetId);
      const bond = getRelationshipProgress(relationships, cA.id, cB.id);
      const baseBonus: Partial<CharacterAttributes> =
        rel.kind === 'rival'
          ? { attack: 1, jump: 1, stamina: 1 }
          : rel.kind === 'mentor'
            ? { technique: 2, defense: 1 }
            : { technique: 1, speed: 1, stamina: 1 };
      synergies.push({
        id: `rel_${pairKey}`,
        name: rel.label,
        category: 'duo',
        memberIds: [cA.id, cB.id],
        description: `${cA.name} × ${cB.name}: ${rel.synergyHint}`,
        comboSkillName: `${cA.name} × ${cB.name} Sync`,
        statBonus: scaleDuoBonusByBondLevel(baseBonus, bond.level),
        accentColor: '#E88A4B',
        relationshipLevel: bond.level,
      });
    }
  }

  // 2. School Squad Synergies (2 or 3 players from same school)
  const bySchool = new Map<string, CharacterData[]>();
  for (const ch of chars) {
    const sid = ch.schoolId ?? 'hinatazaka';
    const arr = bySchool.get(sid) ?? [];
    arr.push(ch);
    bySchool.set(sid, arr);
  }
  for (const [schoolId, members] of bySchool.entries()) {
    if (members.length < 2) continue;
    const schoolMeta = SCHOOL_TEAMS.find((s) => s.id === schoolId);
    const schoolName = schoolMeta?.name ?? members[0].schoolName ?? 'Học viện';
    const isFull = members.length >= 3;
    synergies.push({
      id: `school_${schoolId}_${members.length}`,
      name: isFull ? `Đội Hình ${schoolName} (3/3)` : `Đồng Môn ${schoolName} (2/3)`,
      category: 'school',
      memberIds: members.map((m) => m.id),
      description: isFull
        ? `Cả 3 cầu thủ cùng trường ${schoolName} thi đấu gắn kết tuyệt đối!`
        : `2 thành viên cùng trường ${schoolName} tăng độ ăn ý phòng thủ & thể lực.`,
      comboSkillName: isFull ? `${schoolName} Formation` : null,
      statBonus: isFull ? { stamina: 2, defense: 2, technique: 2 } : { stamina: 1, defense: 1 },
      accentColor: schoolMeta?.accentColor ?? '#3E7CC9',
    });
  }

  // 3. Classic 3-Position Role Balance (WS + S + MB)
  const rolesPresent = new Set<PlayerRole>(chars.map((c) => c.role));
  const hasFullRoleBalance =
    rolesPresent.has('WS') && rolesPresent.has('S') && rolesPresent.has('MB');
  if (hasFullRoleBalance) {
    synergies.push({
      id: 'role_classic_3v3',
      name: 'Đội Hình Chuẩn 3 Vị Trí',
      category: 'role_balance',
      memberIds: chars.map((c) => c.id),
      description: 'Đầy đủ Chủ công (WS), Chuyền hai (S) và Phụ công (MB) tối ưu luân chuyển công thủ.',
      comboSkillName: null,
      statBonus: { attack: 1, setting: 1, block: 1, defense: 1 },
      accentColor: '#2D9A6F',
    });
  }

  // 4. Archetype Tactical Synergy
  const attackers = chars.filter(
    (c) =>
      c.archetype === 'power_attacker' ||
      c.archetype === 'technical_attacker' ||
      c.archetype === 'speed_attacker' ||
      c.archetype === 'serve_specialist'
  );
  const defenders = chars.filter(
    (c) => c.archetype === 'block_specialist' || c.archetype === 'defensive_specialist'
  );
  if (attackers.length >= 2) {
    synergies.push({
      id: 'arch_blitz_offense',
      name: 'Hỏa Lực Tấn Công',
      category: 'archetype',
      memberIds: attackers.map((c) => c.id),
      description: 'Nhiều mũi tấn công gây sức ép liên tục lên hàng chắn đối phương.',
      comboSkillName: null,
      statBonus: { attack: 1, serve: 1 },
      accentColor: '#F07862',
    });
  } else if (defenders.length >= 2) {
    synergies.push({
      id: 'arch_iron_curtain',
      name: 'Bức Tường Thép',
      category: 'archetype',
      memberIds: defenders.map((c) => c.id),
      description: 'Chuyên gia chắn bóng và phòng thủ giảm tối đa áp lực sân nhà.',
      comboSkillName: null,
      statBonus: { block: 1, defense: 2 },
      accentColor: '#3E7CC9',
    });
  }

  // Aggregate total stat bonus (capped cleanly per stat to preserve gameplay fairness!)
  const totalStatBonus: Partial<CharacterAttributes> = {};
  for (const syn of synergies) {
    addBonusInto(totalStatBonus, syn.statBonus);
  }
  for (const key of STAT_KEYS) {
    if (typeof totalStatBonus[key] === 'number') {
      totalStatBonus[key] = Math.min(8, totalStatBonus[key]!);
    }
  }

  // Calculate Team Power rating (pure UI indicator combining base stats + synergy strength)
  const baseStatSum = chars.reduce((sum, ch) => {
    const a = ch.attributes;
    return (
      sum +
      a.attack +
      a.defense +
      a.jump +
      a.speed +
      a.technique +
      a.serve +
      a.block +
      a.stamina +
      (a.setting ?? a.technique)
    );
  }, 0);
  const bonusSum = STAT_KEYS.reduce((s, k) => s + (totalStatBonus[k] ?? 0), 0);
  const teamPower = Math.round(baseStatSum / 3 + bonusSum * 9 + synergies.length * 14);

  const primaryCombo =
    synergies.find((s) => s.category === 'duo' && s.comboSkillName) ??
    synergies.find((s) => s.comboSkillName) ??
    synergies[0] ??
    null;

  return {
    synergies,
    totalStatBonus,
    teamPower,
    hasFullRoleBalance,
    primaryCombo,
  };
}

/**
 * Applies aggregated Team Synergy stat bonuses to a 3-player roster,
 * clamping to [CONFIG.characterBalance.weakeningMinStat (45), CONFIG.characterBalance.runtimeMaxStat (115)].
 */
export function applyTeamSynergiesToRoster(
  roster: CharacterData[],
  evaluation: TeamSynergyEvaluation
): CharacterData[] {
  const b = evaluation.totalStatBonus;
  const minStat = CONFIG.characterBalance.weakeningMinStat;
  return roster.map((ch) => {
    const maxStat =
      ch.rarity === 'SS'
        ? CONFIG.characterBalance.ssRuntimeMaxStat
        : CONFIG.characterBalance.runtimeMaxStat;
    const clampStat = (v: number) => Math.max(minStat, Math.min(maxStat, v));
    const baseSetting = ch.attributes.setting ?? ch.attributes.technique;
    const attrs: CharacterAttributes = {
      attack: clampStat(ch.attributes.attack + (b.attack ?? 0)),
      defense: clampStat(ch.attributes.defense + (b.defense ?? 0)),
      jump: clampStat(ch.attributes.jump + (b.jump ?? 0)),
      speed: clampStat(ch.attributes.speed + (b.speed ?? 0)),
      technique: clampStat(ch.attributes.technique + (b.technique ?? 0)),
      serve: clampStat(ch.attributes.serve + (b.serve ?? 0)),
      block: clampStat(ch.attributes.block + (b.block ?? 0)),
      stamina: clampStat(ch.attributes.stamina + (b.stamina ?? 0)),
      setting: clampStat(baseSetting + (b.setting ?? 0)),
    };
    return {
      ...ch,
      attributes: attrs,
      stats: {
        speed: Number((0.74 + (attrs.speed / 100) * 0.34).toFixed(3)),
        jump: Number((0.76 + (attrs.jump / 100) * 0.33).toFixed(3)),
        power: Number((0.74 + (attrs.attack / 100) * 0.35).toFixed(3)),
        control: Number((0.76 + (attrs.technique / 100) * 0.36).toFixed(3)),
      },
    };
  });
}

/**
 * Finds the active paired synergy combo between a setter and a spiker on the same team.
 */
export function findPairedSynergyCombo(
  evaluation: TeamSynergyEvaluation | null,
  setterId: string | null,
  spikerId: string
): ActiveTeamSynergy | null {
  if (!evaluation || !setterId || setterId === spikerId) return null;
  const duoMatch = evaluation.synergies.find(
    (s) =>
      s.category === 'duo' &&
      s.comboSkillName &&
      s.memberIds.includes(setterId) &&
      s.memberIds.includes(spikerId)
  );
  if (duoMatch) return duoMatch;

  const schoolMatch = evaluation.synergies.find(
    (s) =>
      s.category === 'school' &&
      s.comboSkillName &&
      s.memberIds.includes(setterId) &&
      s.memberIds.includes(spikerId)
  );
  return schoolMatch ?? null;
}

/**
 * Computes the best 3-player balanced lineup (WS + S + MB) from unlocked characters
 * maximizing total teamPower + synergy count.
 */
export function computeAutoOptimizedLineup(
  unlockedIds: readonly string[],
  relationships?: Record<string, RelationshipProgress>
): [string, string, string] {
  const unique = Array.from(new Set(unlockedIds));
  if (unique.length < 3) {
    return ['hana', 'mio', 'rin'];
  }

  const wsPool = unique.filter((id) => getCharacterById(id).role === 'WS');
  const sPool = unique.filter((id) => getCharacterById(id).role === 'S');
  const mbPool = unique.filter((id) => getCharacterById(id).role === 'MB');

  let bestLineup: [string, string, string] = [unique[0], unique[1], unique[2]];
  let bestScore = -1;

  if (wsPool.length > 0 && sPool.length > 0 && mbPool.length > 0) {
    for (const ws of wsPool) {
      for (const s of sPool) {
        if (s === ws) continue;
        for (const mb of mbPool) {
          if (mb === ws || mb === s) continue;
          const ev = evaluateTeamSynergies([ws, s, mb], relationships);
          if (ev.teamPower > bestScore) {
            bestScore = ev.teamPower;
            bestLineup = [ws, s, mb];
          }
        }
      }
    }
    return bestLineup;
  }

  // Fallback when not all 3 roles are unlocked yet
  for (let i = 0; i < unique.length; i++) {
    for (let j = i + 1; j < unique.length; j++) {
      for (let k = j + 1; k < unique.length; k++) {
        const candidate: [string, string, string] = [unique[i], unique[j], unique[k]];
        const ev = evaluateTeamSynergies(candidate, relationships);
        if (ev.teamPower > bestScore) {
          bestScore = ev.teamPower;
          bestLineup = candidate;
        }
      }
    }
  }
  return bestLineup;
}

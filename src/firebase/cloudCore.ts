import {
  ALL_PLAYABLE_CHARACTER_IDS,
  AUTH_CONFIG,
  DUPLICATE_FRAGMENTS_BY_RARITY,
  MAX_ACCOUNT_RESOURCE,
  MIGRATION_LIMITS,
  PLAYABLE_CHARACTER_RARITY,
  ROUTINE_SYNC_CAPS,
  STARTER_PROFILE,
  SYNTHETIC_EMAIL_DOMAIN,
} from './cloudConstants';
import type {
  CloudGrantedSummary,
  CloudMailItem,
  CloudPlayerProfile,
  CloudRewardItem,
} from './cloudAdapter';
import { COURT_SKIN_IDS, isCourtSkinId } from '../game/courtThemes';

// Pure transaction-abstracted Firestore business logic for Spark plan.
// Executed directly via Firestore Client SDK runTransaction() in production and in-memory adapter in tests.

export class CloudLogicError extends Error {
  public readonly code:
    | 'invalid-argument'
    | 'unauthenticated'
    | 'permission-denied'
    | 'already-exists'
    | 'not-found'
    | 'failed-precondition'
    | 'resource-exhausted';

  constructor(
    code:
      | 'invalid-argument'
      | 'unauthenticated'
      | 'permission-denied'
      | 'already-exists'
      | 'not-found'
      | 'failed-precondition'
      | 'resource-exhausted',
    message: string
  ) {
    super(message);
    this.code = code;
    this.name = 'CloudLogicError';
  }
}

export interface UsernameIndexDoc {
  uid: string;
  username: string;
  createdAt: string;
}

export interface GiftCodeDoc {
  code: string;
  title: string;
  enabled: boolean;
  perAccountOnce: boolean;
  rewards: CloudRewardItem[];
  expiresAt?: string | null;
  maxUses?: number | null;
  createdAt?: string;
}

export interface RedemptionDoc {
  uid: string;
  code: string;
  mailId: string;
  redeemedAt: string;
}

export interface RewardTransactionDoc {
  uid: string;
  txId: string;
  source: string;
  rewards: CloudRewardItem[];
  appliedSummary: CloudGrantedSummary;
  createdAt: string;
}

export interface TxAdapter {
  get<T>(path: string): Promise<T | null>;
  set<T>(path: string, data: T): void;
  update(path: string, patch: Record<string, unknown>): void;
}

export interface DbAdapter {
  runTransaction<R>(fn: (tx: TxAdapter) => Promise<R>): Promise<R>;
  listUnclaimedMailIds(uid: string, limitCount: number): Promise<string[]>;
  generateId(prefix: string): string;
}

const VALID_CHAR_ID_SET = new Set<string>(ALL_PLAYABLE_CHARACTER_IDS);
const VALID_STAT_KEYS = new Set([
  'attack',
  'defense',
  'jump',
  'speed',
  'technique',
  'serve',
  'block',
  'stamina',
]);
const VALID_FEATURE_FLAGS = new Set(['debug']);

export function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new CloudLogicError('invalid-argument', 'Tên đăng nhập không hợp lệ');
  }
  const normalized = raw.trim().toLowerCase();
  if (!AUTH_CONFIG.USERNAME_REGEX.test(normalized)) {
    throw new CloudLogicError(
      'invalid-argument',
      'Tên đăng nhập phải dài 3-20 ký tự, chỉ gồm chữ thường a-z, số 0-9 và dấu gạch dưới (_)'
    );
  }
  return normalized;
}

export function validatePassword(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new CloudLogicError('invalid-argument', 'Mật khẩu không hợp lệ');
  }
  if (
    raw.length < AUTH_CONFIG.MIN_PASSWORD_LEN ||
    raw.length > AUTH_CONFIG.MAX_PASSWORD_LEN
  ) {
    throw new CloudLogicError(
      'invalid-argument',
      `Mật khẩu phải có từ ${AUTH_CONFIG.MIN_PASSWORD_LEN} đến ${AUTH_CONFIG.MAX_PASSWORD_LEN} ký tự`
    );
  }
  return raw;
}

export function usernameToSyntheticEmail(usernameLower: string): string {
  const clean = normalizeUsername(usernameLower);
  return `${clean}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

export function syntheticEmailToUsername(email: string | null | undefined): string | null {
  if (!email || typeof email !== 'string') return null;
  const suffix = `@${SYNTHETIC_EMAIL_DOMAIN}`;
  const lower = email.toLowerCase();
  if (!lower.endsWith(suffix)) return null;
  return lower.slice(0, -suffix.length);
}

export function normalizeGiftCode(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new CloudLogicError('invalid-argument', 'Mã quà tặng không hợp lệ');
  }
  const code = raw.trim().toLowerCase();
  if (!/^[a-z0-9_\-]{2,64}$/.test(code)) {
    throw new CloudLogicError('invalid-argument', 'Mã quà tặng không hợp lệ');
  }
  return code;
}

export function createDefaultPlayerProfile(
  uid: string,
  username: string,
  nowIso: string
): CloudPlayerProfile {
  return {
    uid,
    username,
    level: STARTER_PROFILE.level,
    exp: STARTER_PROFILE.exp,
    diamonds: STARTER_PROFILE.diamonds,
    gold: STARTER_PROFILE.gold,
    recruitTickets: STARTER_PROFILE.recruitTickets,
    specialTickets: STARTER_PROFILE.specialTickets,
    roster: {
      unlockedCharacterIds: [...STARTER_PROFILE.starterLineup],
      characterFragments: {},
      tieredFragments: { C: 0, B: 0, A: 0, S: 0, 'S+': 0, SS: 0 },
      characterTraining: {},
      characterAwakening: {},
      statUpgrades: {},
      skillUpgrades: {},
      relationships: {},
      gachaPity: {
        pullsSinceAPlus: 0,
        pullsSinceS: 0,
        pullsSinceSPlus: 0,
        pullsSinceSS: 0,
        totalPulls: 0,
        history: [],
      },
    },
    inventory: {
      equippedTitleId: null,
      energyDrinkCount: 0,
      unlockedBallSkins: ['default'],
      equippedBallSkinId: 'default',
      unlockedShoes: ['default'],
      equippedShoeId: 'default',
      ownedCourtSkins: ['skin_hinatazaka'],
      equippedCourtSkin: null,
      overrideStoryCourtWithSkin: false,
    },
    formation: {
      lineupIds: [...STARTER_PROFILE.starterLineup] as [string, string, string],
      controlledCharacterId: STARTER_PROFILE.controlledCharacterId,
      teamPresets: [
        {
          id: 'preset_1',
          name: 'Đội hình 1 · Chính',
          lineupIds: [...STARTER_PROFILE.starterLineup],
          controlledCharacterId: STARTER_PROFILE.controlledCharacterId,
        },
        {
          id: 'preset_2',
          name: 'Đội hình 2 · Tấn công',
          lineupIds: [...STARTER_PROFILE.starterLineup],
          controlledCharacterId: STARTER_PROFILE.controlledCharacterId,
        },
        {
          id: 'preset_3',
          name: 'Đội hình 3 · Phòng thủ',
          lineupIds: [...STARTER_PROFILE.starterLineup],
          controlledCharacterId: STARTER_PROFILE.controlledCharacterId,
        },
      ],
      activePresetId: 'preset_1',
    },
    progress: {
      version: 4,
      claimedMissionIds: [],
      claimedAchievementIds: [],
      claimedEventIds: [],
      eventMatchWins: {},
      careerStats: {
        matchesPlayed: 0,
        matchesWon: 0,
        currentWinStreak: 0,
        bestWinStreak: 0,
        totalAces: 0,
        totalPerfectHits: 0,
        totalSpikesLanded: 0,
        totalBlocksMade: 0,
        totalReceivesSucceeded: 0,
        characterMatchCounts: {},
      },
      matchHistory: [],
      storyCompletedMatchIds: [],
      storyCompletedSideStoryIds: [],
      storyChoices: {},
      storyFlags: [],
      storyUseFreeLineup: false,
      localMails: [],
      activeTournament: null,
      tournamentHistory: [],
      trainingBests: {},
      onlineRank: {
        mmr: 1000,
        peakMmr: 1000,
        wins: 0,
        losses: 0,
        winStreak: 0,
        bestWinStreak: 0,
        claimedTierIds: [],
      },
      settings: {},
    },
    unlockedFeatures: [],
    hasCloudProgress: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

// ============================================================================
// 1. REGISTRATION PROFILE PROVISIONING (Spark Firestore Transaction)
// ============================================================================

export async function provisionRegisteredProfileCore(
  db: DbAdapter,
  uid: string,
  rawUsername: unknown,
  nowMs: number = Date.now()
): Promise<{ uid: string; username: string; profile: CloudPlayerProfile }> {
  const usernameLower = normalizeUsername(rawUsername);
  const nowIso = new Date(nowMs).toISOString();

  const profile = await db.runTransaction(async (tx) => {
    const usernamePath = `usernames/${usernameLower}`;
    const existingUsername = await tx.get<UsernameIndexDoc>(usernamePath);
    if (existingUsername && existingUsername.uid !== uid) {
      throw new CloudLogicError('already-exists', 'Tên đăng nhập đã tồn tại');
    }

    const playerPath = `players/${uid}`;
    const existingPlayer = await tx.get<CloudPlayerProfile>(playerPath);
    if (existingPlayer) {
      if (!existingUsername) {
        tx.set<UsernameIndexDoc>(usernamePath, {
          uid,
          username: usernameLower,
          createdAt: nowIso,
        });
      }
      return existingPlayer;
    }

    const freshProfile = createDefaultPlayerProfile(uid, usernameLower, nowIso);
    tx.set<UsernameIndexDoc>(usernamePath, {
      uid,
      username: usernameLower,
      createdAt: nowIso,
    });
    tx.set(playerPath, freshProfile);
    return freshProfile;
  });

  return { uid, username: usernameLower, profile };
}

// ============================================================================
// 2. SINGLE IDEMPOTENT REWARD ENGINE: grantRewards(uid, rewards, source, txId)
// ============================================================================

export function sanitizeTxId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  if (!cleaned) {
    throw new CloudLogicError('invalid-argument', 'Transaction ID không hợp lệ');
  }
  return cleaned;
}

export async function grantRewardsInTx(
  tx: TxAdapter,
  uid: string,
  rewards: readonly CloudRewardItem[],
  source: string,
  txIdRaw: string,
  nowIso: string,
  claimedMailId?: string
): Promise<{ alreadyApplied: boolean; summary: CloudGrantedSummary; profile: CloudPlayerProfile }> {
  const txId = sanitizeTxId(txIdRaw);
  const txPath = `players/${uid}/transactions/${txId}`;
  const playerPath = `players/${uid}`;

  const existingTx = await tx.get<RewardTransactionDoc>(txPath);
  const player = await tx.get<CloudPlayerProfile>(playerPath);
  if (!player) {
    throw new CloudLogicError('not-found', 'Không tìm thấy hồ sơ người chơi');
  }

  if (existingTx) {
    return {
      alreadyApplied: true,
      summary: existingTx.appliedSummary,
      profile: player,
    };
  }

  const summary: CloudGrantedSummary = {
    diamondsAdded: 0,
    goldAdded: 0,
    recruitTicketsAdded: 0,
    unlockedCharacters: [],
    convertedFragments: {},
    unlockedFeatures: [],
    unlockedCourtSkins: [],
  };

  let diamonds = player.diamonds ?? 0;
  let gold = player.gold ?? 0;
  let recruitTickets = player.recruitTickets ?? 0;
  let specialTickets = player.specialTickets ?? 0;
  const unlockedSet = new Set<string>(player.roster?.unlockedCharacterIds ?? ['hana', 'mio', 'rin']);
  const fragments: Record<string, number> = { ...(player.roster?.characterFragments ?? {}) };
  const tieredFragments: Record<string, number> = {
    C: 0,
    B: 0,
    A: 0,
    S: 0,
    'S+': 0,
    SS: 0,
    ...(player.roster?.tieredFragments ?? {}),
  };
  const featureSet = new Set<string>(player.unlockedFeatures ?? []);
  const courtSkinSet = new Set<string>(['skin_hinatazaka']);
  if (Array.isArray(player.inventory?.ownedCourtSkins)) {
    for (const sid of player.inventory.ownedCourtSkins) {
      if (isCourtSkinId(sid)) courtSkinSet.add(sid);
    }
  }

  const grantCharacter = (charId: string, allowDuplicateConvert: boolean) => {
    if (!VALID_CHAR_ID_SET.has(charId)) return;
    if (!unlockedSet.has(charId)) {
      unlockedSet.add(charId);
      summary.unlockedCharacters.push(charId);
    } else if (allowDuplicateConvert) {
      const rarity = PLAYABLE_CHARACTER_RARITY[charId] ?? 'A';
      const fragGain = DUPLICATE_FRAGMENTS_BY_RARITY[rarity] ?? 20;
      fragments[charId] = Math.min(99_999, (fragments[charId] ?? 0) + fragGain);
      summary.convertedFragments[charId] = (summary.convertedFragments[charId] ?? 0) + fragGain;
    }
  };

  for (const item of rewards) {
    if (!item || typeof item !== 'object') continue;
    switch (item.type) {
      case 'diamonds': {
        const amt = Math.max(0, Math.floor(Number(item.amount) || 0));
        if (amt > 0) {
          const next = Math.min(MAX_ACCOUNT_RESOURCE, diamonds + amt);
          summary.diamondsAdded += next - diamonds;
          diamonds = next;
        }
        break;
      }
      case 'gold': {
        const amt = Math.max(0, Math.floor(Number(item.amount) || 0));
        if (amt > 0) {
          const next = Math.min(MAX_ACCOUNT_RESOURCE, gold + amt);
          summary.goldAdded += next - gold;
          gold = next;
        }
        break;
      }
      case 'recruitTickets': {
        const amt = Math.max(0, Math.floor(Number(item.amount) || 0));
        if (amt > 0) {
          const next = Math.min(MAX_ACCOUNT_RESOURCE, recruitTickets + amt);
          summary.recruitTicketsAdded += next - recruitTickets;
          recruitTickets = next;
        }
        break;
      }
      case 'specialTickets': {
        const amt = Math.max(0, Math.floor(Number(item.amount) || 0));
        if (amt > 0) specialTickets = Math.min(MAX_ACCOUNT_RESOURCE, specialTickets + amt);
        break;
      }
      case 'character': {
        if (item.characterId === 'ALL') {
          for (const charId of ALL_PLAYABLE_CHARACTER_IDS) {
            grantCharacter(charId, false);
          }
        } else if (typeof item.characterId === 'string') {
          grantCharacter(item.characterId, true);
        }
        break;
      }
      case 'tieredFragments': {
        if (item.fragments && typeof item.fragments === 'object') {
          for (const tier of ['C', 'B', 'A', 'S', 'S+', 'SS'] as const) {
            const amt = Math.max(0, Math.floor(Number(item.fragments[tier]) || 0));
            if (amt > 0) {
              tieredFragments[tier] = Math.min(99_999, (tieredFragments[tier] ?? 0) + amt);
            }
          }
        }
        break;
      }
      case 'courtSkin': {
        if (item.skinId === 'ALL') {
          for (const skinId of COURT_SKIN_IDS) {
            if (!courtSkinSet.has(skinId)) {
              courtSkinSet.add(skinId);
              summary.unlockedCourtSkins?.push(skinId);
            }
          }
        } else if (isCourtSkinId(item.skinId)) {
          if (!courtSkinSet.has(item.skinId)) {
            courtSkinSet.add(item.skinId);
            summary.unlockedCourtSkins?.push(item.skinId);
          }
        }
        break;
      }
      case 'feature': {
        if (typeof item.feature === 'string' && VALID_FEATURE_FLAGS.has(item.feature)) {
          if (!featureSet.has(item.feature)) {
            featureSet.add(item.feature);
            summary.unlockedFeatures.push(item.feature);
          }
        }
        break;
      }
    }
  }

  const nextProfile: CloudPlayerProfile = {
    ...player,
    diamonds,
    gold,
    recruitTickets,
    specialTickets,
    roster: {
      ...player.roster,
      unlockedCharacterIds: Array.from(unlockedSet),
      characterFragments: fragments,
      tieredFragments,
    },
    inventory: {
      ...player.inventory,
      ownedCourtSkins: Array.from(courtSkinSet),
    },
    unlockedFeatures: Array.from(featureSet),
    hasCloudProgress: true,
    ...(claimedMailId ? { lastMailClaimId: claimedMailId } : {}),
    updatedAt: nowIso,
  };

  const txDoc: RewardTransactionDoc = {
    uid,
    txId,
    source: source.slice(0, 80),
    rewards: [...rewards],
    appliedSummary: summary,
    createdAt: nowIso,
  };

  tx.set(playerPath, nextProfile);
  tx.set(txPath, txDoc);

  return { alreadyApplied: false, summary, profile: nextProfile };
}

export async function grantRewardsCore(
  db: DbAdapter,
  uid: string,
  rewards: readonly CloudRewardItem[],
  source: string,
  txId: string,
  nowIso: string = new Date().toISOString()
): Promise<{ alreadyApplied: boolean; summary: CloudGrantedSummary; profile: CloudPlayerProfile }> {
  return db.runTransaction((tx) => grantRewardsInTx(tx, uid, rewards, source, txId, nowIso));
}

// ============================================================================
// 3. GIFTCODE -> MAIL -> CLAIM (Spark Client Firestore Transactions)
// ============================================================================

export async function redeemGiftCodeCore(
  db: DbAdapter,
  uid: string,
  rawCode: unknown,
  nowMs: number = Date.now()
): Promise<{ mailId: string; title: string; code: string }> {
  const code = normalizeGiftCode(rawCode);
  const nowIso = new Date(nowMs).toISOString();

  return db.runTransaction(async (tx) => {
    const player = await tx.get<CloudPlayerProfile>(`players/${uid}`);
    if (!player) {
      throw new CloudLogicError('not-found', 'Không tìm thấy tài khoản người chơi');
    }

    const gift = await tx.get<GiftCodeDoc>(`giftcodes/${code}`);
    if (!gift || !gift.enabled) {
      throw new CloudLogicError('not-found', 'Mã quà tặng không tồn tại hoặc đã ngừng hoạt động');
    }

    if (gift.expiresAt) {
      const expMs = Date.parse(gift.expiresAt);
      if (Number.isFinite(expMs) && nowMs > expMs) {
        throw new CloudLogicError('failed-precondition', 'Mã quà tặng đã hết hạn');
      }
    }

    const perAccountOnce = gift.perAccountOnce !== false;
    const redemptionPath = `players/${uid}/redemptions/${code}`;
    const existingRedemption = await tx.get<RedemptionDoc>(redemptionPath);
    if (perAccountOnce && existingRedemption) {
      throw new CloudLogicError('already-exists', 'Bạn đã sử dụng mã quà tặng này rồi');
    }

    const mailId = db.generateId(`gift_${code}`);
    const mailDoc: CloudMailItem = {
      id: mailId,
      uid,
      title: gift.title || `Quà tặng mã ${code}`,
      source: 'giftcode',
      sourceCode: code,
      rewards: Array.isArray(gift.rewards) ? gift.rewards.slice(0, 30) : [],
      createdAt: nowIso,
      read: false,
      claimed: false,
      claimedAt: null,
    };

    const redemptionDoc: RedemptionDoc = {
      uid,
      code,
      mailId,
      redeemedAt: nowIso,
    };

    // IMPORTANT: Player resources are NEVER credited at redeem time — only Mail + Redemption are created.
    tx.set(redemptionPath, redemptionDoc);
    tx.set(`players/${uid}/mail/${mailId}`, mailDoc);

    return { mailId, title: mailDoc.title, code };
  });
}

export async function claimMailCore(
  db: DbAdapter,
  uid: string,
  rawMailId: unknown,
  nowMs: number = Date.now()
): Promise<{ claimed: boolean; summary: CloudGrantedSummary; mailId: string }> {
  if (typeof rawMailId !== 'string' || !/^[a-zA-Z0-9_\-]{1,128}$/.test(rawMailId)) {
    throw new CloudLogicError('invalid-argument', 'Mã thư không hợp lệ');
  }
  const mailId = rawMailId;
  const nowIso = new Date(nowMs).toISOString();

  return db.runTransaction(async (tx) => {
    const mailPath = `players/${uid}/mail/${mailId}`;
    const mail = await tx.get<CloudMailItem>(mailPath);
    if (!mail || mail.uid !== uid) {
      throw new CloudLogicError('not-found', 'Không tìm thấy thư');
    }
    if (mail.claimed) {
      throw new CloudLogicError('failed-precondition', 'Thư này đã được nhận quà trước đó');
    }

    const txId = `mail_${mailId}`;
    const result = await grantRewardsInTx(
      tx,
      uid,
      mail.rewards ?? [],
      `mail:${mail.sourceCode ?? mailId}`,
      txId,
      nowIso,
      mailId
    );

    tx.update(mailPath, {
      claimed: true,
      read: true,
      claimedAt: nowIso,
    });

    return { claimed: !result.alreadyApplied, summary: result.summary, mailId };
  });
}

export async function claimAllMailCore(
  db: DbAdapter,
  uid: string,
  nowMs: number = Date.now()
): Promise<{ claimedCount: number; summary: CloudGrantedSummary }> {
  const mailIds = await db.listUnclaimedMailIds(uid, 25);

  const totalSummary: CloudGrantedSummary = {
    diamondsAdded: 0,
    goldAdded: 0,
    recruitTicketsAdded: 0,
    unlockedCharacters: [],
    convertedFragments: {},
    unlockedFeatures: [],
    unlockedCourtSkins: [],
  };

  if (mailIds.length === 0) {
    return { claimedCount: 0, summary: totalSummary };
  }

  let claimedCount = 0;
  for (const mailId of mailIds) {
    try {
      const res = await claimMailCore(db, uid, mailId, nowMs);
      if (res.claimed) {
        claimedCount += 1;
        totalSummary.diamondsAdded += res.summary.diamondsAdded;
        totalSummary.goldAdded += res.summary.goldAdded;
        totalSummary.recruitTicketsAdded += res.summary.recruitTicketsAdded;
        totalSummary.unlockedCharacters.push(...res.summary.unlockedCharacters);
        for (const [cid, amt] of Object.entries(res.summary.convertedFragments)) {
          totalSummary.convertedFragments[cid] = (totalSummary.convertedFragments[cid] ?? 0) + amt;
        }
        for (const feat of res.summary.unlockedFeatures) {
          if (!totalSummary.unlockedFeatures.includes(feat)) {
            totalSummary.unlockedFeatures.push(feat);
          }
        }
        for (const skinId of res.summary.unlockedCourtSkins ?? []) {
          if (!totalSummary.unlockedCourtSkins?.includes(skinId)) {
            totalSummary.unlockedCourtSkins?.push(skinId);
          }
        }
      }
    } catch (err) {
      if (err instanceof CloudLogicError && err.code === 'failed-precondition') {
        continue;
      }
      throw err;
    }
  }

  return { claimedCount, summary: totalSummary };
}

// ============================================================================
// 4. LEGACY SAVE MIGRATION & BOUNDED PROFILE SYNC (Firestore Transaction)
// ============================================================================

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(raw)));
}

export function sanitizeLocalSaveForCloud(
  rawSave: unknown,
  existing: CloudPlayerProfile,
  nowIso: string,
  useMigrationCaps: boolean
): CloudPlayerProfile {
  if (!rawSave || typeof rawSave !== 'object' || Array.isArray(rawSave)) {
    throw new CloudLogicError('invalid-argument', 'Dữ liệu save không hợp lệ');
  }
  const s = rawSave as Record<string, unknown>;

  const maxDiamonds = useMigrationCaps ? MIGRATION_LIMITS.MAX_DIAMONDS : MAX_ACCOUNT_RESOURCE;
  const maxGold = useMigrationCaps ? MIGRATION_LIMITS.MAX_GOLD : MAX_ACCOUNT_RESOURCE;
  const maxTickets = useMigrationCaps ? MIGRATION_LIMITS.MAX_TICKETS : MAX_ACCOUNT_RESOURCE;

  const level = clampInt(s.level, 1, MIGRATION_LIMITS.MAX_LEVEL, existing.level);
  const exp = clampInt(s.exp, 0, MIGRATION_LIMITS.MAX_EXP, existing.exp);
  const diamonds = clampInt(s.gems ?? s.diamonds, 0, maxDiamonds, existing.diamonds);
  const gold = clampInt(s.coins ?? s.gold, 0, maxGold, existing.gold);
  const recruitTickets = clampInt(s.recruitTickets, 0, maxTickets, existing.recruitTickets);
  const specialTickets = clampInt(s.specialTickets, 0, maxTickets, existing.specialTickets ?? 0);

  const rawUnlocked = Array.isArray(s.unlockedCharacterIds) ? s.unlockedCharacterIds : [];
  const unlockedSet = new Set<string>(STARTER_PROFILE.starterLineup);
  for (const id of rawUnlocked) {
    if (typeof id === 'string' && VALID_CHAR_ID_SET.has(id)) {
      unlockedSet.add(id);
    }
  }
  const unlockedCharacterIds = Array.from(unlockedSet);

  let lineupIds: [string, string, string] = [...STARTER_PROFILE.starterLineup] as [string, string, string];
  if (Array.isArray(s.lineupIds) && s.lineupIds.length === 3) {
    const candidate = s.lineupIds.filter(
      (id): id is string => typeof id === 'string' && unlockedSet.has(id)
    );
    if (candidate.length === 3 && new Set(candidate).size === 3) {
      lineupIds = [candidate[0], candidate[1], candidate[2]];
    }
  }
  const controlledCharacterId =
    typeof s.controlledCharacterId === 'string' && lineupIds.includes(s.controlledCharacterId)
      ? s.controlledCharacterId
      : lineupIds[0];

  const characterFragments: Record<string, number> = {};
  if (s.characterFragments && typeof s.characterFragments === 'object' && !Array.isArray(s.characterFragments)) {
    for (const [cid, amt] of Object.entries(s.characterFragments as Record<string, unknown>)) {
      if (VALID_CHAR_ID_SET.has(cid)) {
        const clean = clampInt(amt, 0, MIGRATION_LIMITS.MAX_FRAGMENTS_PER_CHAR, 0);
        if (clean > 0) characterFragments[cid] = clean;
      }
    }
  }

  const characterAwakening: Record<string, number> = {};
  if (s.characterAwakening && typeof s.characterAwakening === 'object' && !Array.isArray(s.characterAwakening)) {
    for (const [cid, stars] of Object.entries(s.characterAwakening as Record<string, unknown>)) {
      if (unlockedSet.has(cid)) {
        const clean = clampInt(stars, 0, MIGRATION_LIMITS.MAX_AWAKENING, 0);
        if (clean > 0) characterAwakening[cid] = clean;
      }
    }
  }

  const statUpgrades: Record<string, Record<string, number>> = {};
  if (s.statUpgrades && typeof s.statUpgrades === 'object' && !Array.isArray(s.statUpgrades)) {
    for (const [cid, map] of Object.entries(s.statUpgrades as Record<string, unknown>)) {
      if (!unlockedSet.has(cid) || !map || typeof map !== 'object' || Array.isArray(map)) continue;
      let total = 0;
      const cleanMap: Record<string, number> = {};
      for (const [statKey, val] of Object.entries(map as Record<string, unknown>)) {
        if (!VALID_STAT_KEYS.has(statKey)) continue;
        const c = clampInt(val, 0, MIGRATION_LIMITS.MAX_UPGRADE_PER_STAT, 0);
        if (c > 0 && total + c <= MIGRATION_LIMITS.MAX_TOTAL_UPGRADES_PER_CHAR) {
          cleanMap[statKey] = c;
          total += c;
        }
      }
      if (Object.keys(cleanMap).length > 0) statUpgrades[cid] = cleanMap;
    }
  }

  const skillUpgrades: Record<string, number> = {};
  if (s.skillUpgrades && typeof s.skillUpgrades === 'object' && !Array.isArray(s.skillUpgrades)) {
    for (const [cid, lvl] of Object.entries(s.skillUpgrades as Record<string, unknown>)) {
      if (unlockedSet.has(cid)) {
        const clean = clampInt(lvl, 1, MIGRATION_LIMITS.MAX_SKILL_UPGRADE, 1);
        if (clean > 1) skillUpgrades[cid] = clean;
      }
    }
  }

  const cleanStrArr = (raw: unknown, maxLen: number): string[] =>
    Array.isArray(raw)
      ? Array.from(
          new Set(raw.filter((x): x is string => typeof x === 'string' && x.length <= 80))
        ).slice(0, maxLen)
      : [];

  const tieredFragments: Record<string, number> = { C: 0, B: 0, A: 0, S: 0, 'S+': 0, SS: 0 };
  if (s.tieredFragments && typeof s.tieredFragments === 'object' && !Array.isArray(s.tieredFragments)) {
    for (const tier of ['C', 'B', 'A', 'S', 'S+', 'SS'] as const) {
      tieredFragments[tier] = clampInt(
        (s.tieredFragments as Record<string, unknown>)[tier],
        0,
        MAX_ACCOUNT_RESOURCE,
        existing.roster.tieredFragments?.[tier] ?? 0
      );
    }
  }

  return {
    ...existing,
    level,
    exp,
    diamonds,
    gold,
    recruitTickets,
    specialTickets,
    roster: {
      unlockedCharacterIds,
      characterFragments,
      tieredFragments,
      characterTraining:
        s.characterTraining && typeof s.characterTraining === 'object' && !Array.isArray(s.characterTraining)
          ? (s.characterTraining as Record<string, { level: number; exp: number }>)
          : existing.roster.characterTraining,
      characterAwakening,
      statUpgrades,
      skillUpgrades,
      relationships:
        s.relationships && typeof s.relationships === 'object' && !Array.isArray(s.relationships)
          ? (s.relationships as Record<string, unknown>)
          : existing.roster.relationships,
      gachaPity:
        s.gachaPity && typeof s.gachaPity === 'object' && !Array.isArray(s.gachaPity)
          ? (s.gachaPity as Record<string, unknown>)
          : existing.roster.gachaPity,
      gachaWeekly:
        s.gachaWeekly && typeof s.gachaWeekly === 'object' && !Array.isArray(s.gachaWeekly)
          ? (s.gachaWeekly as Record<string, unknown>)
          : existing.roster.gachaWeekly,
    },
    inventory: {
      equippedTitleId:
        typeof s.equippedTitleId === 'string' && s.equippedTitleId.length <= 80
          ? s.equippedTitleId
          : null,
      shopCounters:
        s.shopCounters && typeof s.shopCounters === 'object' && !Array.isArray(s.shopCounters)
          ? (s.shopCounters as Record<string, unknown>)
          : existing.inventory.shopCounters,
      energyDrinkCount: clampInt(
        s.energyDrinkCount,
        0,
        999,
        existing.inventory.energyDrinkCount ?? 0
      ),
      unlockedBallSkins: Array.isArray(s.unlockedBallSkins)
        ? cleanStrArr(s.unlockedBallSkins, 16)
        : existing.inventory.unlockedBallSkins,
      equippedBallSkinId:
        typeof s.equippedBallSkinId === 'string'
          ? s.equippedBallSkinId.slice(0, 40)
          : existing.inventory.equippedBallSkinId,
      unlockedShoes: Array.isArray(s.unlockedShoes)
        ? cleanStrArr(s.unlockedShoes, 16)
        : existing.inventory.unlockedShoes,
      equippedShoeId:
        typeof s.equippedShoeId === 'string'
          ? s.equippedShoeId.slice(0, 40)
          : existing.inventory.equippedShoeId,
      ownedCourtSkins: (() => {
        const set = new Set<string>(['skin_hinatazaka']);
        const src = Array.isArray(s.ownedCourtSkins)
          ? s.ownedCourtSkins
          : (existing.inventory.ownedCourtSkins ?? ['skin_hinatazaka']);
        for (const id of src) {
          if (isCourtSkinId(id)) set.add(id);
        }
        return Array.from(set);
      })(),
      equippedCourtSkin: (() => {
        const set = new Set<string>(['skin_hinatazaka']);
        const src = Array.isArray(s.ownedCourtSkins)
          ? s.ownedCourtSkins
          : (existing.inventory.ownedCourtSkins ?? ['skin_hinatazaka']);
        for (const id of src) {
          if (isCourtSkinId(id)) set.add(id);
        }
        const rawEquipped =
          s.equippedCourtSkin !== undefined ? s.equippedCourtSkin : existing.inventory.equippedCourtSkin;
        return isCourtSkinId(rawEquipped) && set.has(rawEquipped) ? rawEquipped : null;
      })(),
      overrideStoryCourtWithSkin:
        typeof s.overrideStoryCourtWithSkin === 'boolean'
          ? s.overrideStoryCourtWithSkin
          : Boolean(existing.inventory.overrideStoryCourtWithSkin),
    },
    formation: {
      lineupIds,
      controlledCharacterId,
      teamPresets: Array.isArray(s.teamPresets)
        ? s.teamPresets.slice(0, 6)
        : existing.formation.teamPresets,
      activePresetId:
        typeof s.activePresetId === 'string' && s.activePresetId.length <= 40
          ? s.activePresetId
          : existing.formation.activePresetId,
    },
    progress: {
      version: 4,
      claimedMissionIds: cleanStrArr(s.claimedMissionIds, 100),
      claimedAchievementIds: cleanStrArr(s.claimedAchievementIds, 100),
      claimedEventIds: cleanStrArr(s.claimedEventIds, 100),
      eventMatchWins:
        s.eventMatchWins && typeof s.eventMatchWins === 'object' && !Array.isArray(s.eventMatchWins)
          ? (s.eventMatchWins as Record<string, number>)
          : existing.progress.eventMatchWins,
      careerStats:
        s.careerStats && typeof s.careerStats === 'object' && !Array.isArray(s.careerStats)
          ? (s.careerStats as Record<string, unknown>)
          : existing.progress.careerStats,
      matchHistory: Array.isArray(s.matchHistory)
        ? s.matchHistory.slice(0, MIGRATION_LIMITS.MAX_MATCH_HISTORY)
        : existing.progress.matchHistory,
      storyCompletedMatchIds: cleanStrArr(s.storyCompletedMatchIds, 64),
      storyCompletedSideStoryIds: cleanStrArr(s.storyCompletedSideStoryIds, 64),
      storyChoices:
        s.storyChoices && typeof s.storyChoices === 'object' && !Array.isArray(s.storyChoices)
          ? (s.storyChoices as Record<string, string>)
          : existing.progress.storyChoices,
      storyFlags: cleanStrArr(s.storyFlags, 64),
      storyUseFreeLineup:
        typeof s.storyUseFreeLineup === 'boolean'
          ? s.storyUseFreeLineup
          : Boolean(existing.progress.storyUseFreeLineup),
      localMails: Array.isArray(s.localMails)
        ? s.localMails.slice(0, 50)
        : (existing.progress.localMails ?? []),
      activeTournament: s.activeTournament ?? null,
      tournamentHistory: Array.isArray(s.tournamentHistory)
        ? s.tournamentHistory.slice(0, 20)
        : existing.progress.tournamentHistory,
      trainingBests:
        s.trainingBests && typeof s.trainingBests === 'object' && !Array.isArray(s.trainingBests)
          ? (s.trainingBests as Record<string, unknown>)
          : existing.progress.trainingBests,
      onlineRank:
        s.onlineRank && typeof s.onlineRank === 'object' && !Array.isArray(s.onlineRank)
          ? (s.onlineRank as Record<string, unknown>)
          : existing.progress.onlineRank,
      settings:
        s.settings && typeof s.settings === 'object' && !Array.isArray(s.settings)
          ? (s.settings as Record<string, unknown>)
          : existing.progress.settings,
    },
    // CRITICAL: unlockedFeatures is preserved strictly from cloud profile (unlocked only via DEBUG redemption + mail claim)
    unlockedFeatures: [...(existing.unlockedFeatures ?? [])],
    hasCloudProgress: true,
    updatedAt: nowIso,
  };
}

export async function migrateLocalSaveCore(
  db: DbAdapter,
  uid: string,
  rawLocalSave: unknown,
  overwriteCloud: boolean,
  nowMs: number = Date.now()
): Promise<
  | {
      migrated: false;
      needsConfirmation: true;
      cloudSummary: {
        level: number;
        diamonds: number;
        gold: number;
        recruitTickets: number;
        characterCount: number;
      };
    }
  | {
      migrated: true;
      needsConfirmation: false;
      profile: CloudPlayerProfile;
    }
> {
  const nowIso = new Date(nowMs).toISOString();

  return db.runTransaction(async (tx) => {
    const playerPath = `players/${uid}`;
    const existing = await tx.get<CloudPlayerProfile>(playerPath);
    if (!existing) {
      throw new CloudLogicError('not-found', 'Không tìm thấy hồ sơ cloud');
    }

    if (existing.hasCloudProgress && !overwriteCloud) {
      return {
        migrated: false as const,
        needsConfirmation: true as const,
        cloudSummary: {
          level: existing.level,
          diamonds: existing.diamonds,
          gold: existing.gold,
          recruitTickets: existing.recruitTickets,
          characterCount: existing.roster.unlockedCharacterIds.length,
        },
      };
    }

    const sanitized = sanitizeLocalSaveForCloud(rawLocalSave, existing, nowIso, true);
    if (existing.hasCloudProgress && overwriteCloud) {
      const overwriteTxId = 'local_migration_overwrite';
      const existingOverwriteTx = await tx.get<RewardTransactionDoc>(
        `players/${uid}/transactions/${overwriteTxId}`
      );
      if (existingOverwriteTx) {
        throw new CloudLogicError(
          'failed-precondition',
          'Tài khoản này đã thực hiện ghi đè save cũ trước đó'
        );
      }
      const overwriteTx: RewardTransactionDoc = {
        uid,
        txId: overwriteTxId,
        source: 'migration:overwrite',
        rewards: [],
        appliedSummary: {
          diamondsAdded: 0,
          goldAdded: 0,
          recruitTicketsAdded: 0,
          unlockedCharacters: [],
          convertedFragments: {},
          unlockedFeatures: [],
        },
        createdAt: nowIso,
      };
      tx.set(`players/${uid}/transactions/${overwriteTxId}`, overwriteTx);
    }
    tx.set(playerPath, sanitized);

    return {
      migrated: true as const,
      needsConfirmation: false as const,
      profile: sanitized,
    };
  });
}

export async function syncPlayerSaveCore(
  db: DbAdapter,
  uid: string,
  rawSave: unknown,
  nowMs: number = Date.now()
): Promise<{ profile: CloudPlayerProfile }> {
  const nowIso = new Date(nowMs).toISOString();

  return db.runTransaction(async (tx) => {
    const playerPath = `players/${uid}`;
    const existing = await tx.get<CloudPlayerProfile>(playerPath);
    if (!existing) {
      throw new CloudLogicError('not-found', 'Không tìm thấy hồ sơ cloud');
    }

    const candidate = sanitizeLocalSaveForCloud(rawSave, existing, nowIso, false);

    // Bounded delta caps matching firestore.rules routine gameplay sync branch
    candidate.diamonds = Math.min(
      candidate.diamonds,
      existing.diamonds + ROUTINE_SYNC_CAPS.MAX_DIAMOND_GAIN
    );
    candidate.gold = Math.min(candidate.gold, existing.gold + ROUTINE_SYNC_CAPS.MAX_GOLD_GAIN);
    candidate.recruitTickets = Math.min(
      candidate.recruitTickets,
      existing.recruitTickets + ROUTINE_SYNC_CAPS.MAX_TICKET_GAIN
    );
    candidate.unlockedFeatures = [...(existing.unlockedFeatures ?? [])];

    tx.set(playerPath, candidate);
    return { profile: candidate };
  });
}

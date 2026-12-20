import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cloudProfileToSaveData,
  type CloudMailItem,
  type CloudPlayerProfile,
} from './cloudAdapter';
import {
  ADMIN_FULL_RESOURCE_AMOUNT,
  ALL_PLAYABLE_CHARACTER_IDS,
  DUPLICATE_FRAGMENTS_BY_RARITY,
  MIGRATION_LIMITS,
  SYNTHETIC_EMAIL_DOMAIN,
} from './cloudConstants';
import {
  CloudLogicError,
  claimAllMailCore,
  claimMailCore,
  grantRewardsCore,
  migrateLocalSaveCore,
  normalizeUsername,
  provisionRegisteredProfileCore,
  redeemGiftCodeCore,
  syncPlayerSaveCore,
  syntheticEmailToUsername,
  usernameToSyntheticEmail,
  validatePassword,
  type DbAdapter,
  type GiftCodeDoc,
  type TxAdapter,
  type UsernameIndexDoc,
} from './cloudCore';
import { INITIAL_GIFTCODE_SEEDS } from './giftcodesCatalog';

// Deterministic in-memory Firestore transaction simulator for testing Spark client-side transaction logic
class InMemoryFirestoreAdapter implements DbAdapter {
  public readonly docs = new Map<string, unknown>();
  private idCounter = 0;

  public seedGiftcodes(): void {
    const nowIso = new Date().toISOString();
    for (const seed of INITIAL_GIFTCODE_SEEDS) {
      const doc: GiftCodeDoc = {
        code: seed.code,
        title: seed.title,
        enabled: seed.enabled,
        perAccountOnce: seed.perAccountOnce,
        rewards: [...seed.rewards],
        expiresAt: seed.expiresAt ?? null,
        maxUses: seed.maxUses ?? null,
        createdAt: nowIso,
      };
      this.docs.set(`giftcodes/${seed.code}`, doc);
    }
  }

  public async runTransaction<R>(fn: (tx: TxAdapter) => Promise<R>): Promise<R> {
    // Stage writes and commit atomically only if callback succeeds
    const stagedSets = new Map<string, unknown>();
    const tx: TxAdapter = {
      get: async <T,>(path: string): Promise<T | null> => {
        if (stagedSets.has(path)) {
          return structuredClone(stagedSets.get(path)) as T;
        }
        const raw = this.docs.get(path);
        return raw === undefined ? null : (structuredClone(raw) as T);
      },
      set: <T,>(path: string, data: T): void => {
        stagedSets.set(path, structuredClone(data));
      },
      update: (path: string, patch: Record<string, unknown>): void => {
        const cur = stagedSets.has(path) ? stagedSets.get(path) : this.docs.get(path);
        if (!cur || typeof cur !== 'object') {
          throw new Error(`Document not found for update: ${path}`);
        }
        stagedSets.set(path, { ...(cur as Record<string, unknown>), ...structuredClone(patch) });
      },
    };

    const res = await fn(tx);
    for (const [k, v] of stagedSets.entries()) {
      this.docs.set(k, v);
    }
    return res;
  }

  public async listUnclaimedMailIds(uid: string, limitCount: number): Promise<string[]> {
    const prefix = `players/${uid}/mail/`;
    const ids: string[] = [];
    for (const [key, val] of this.docs.entries()) {
      if (!key.startsWith(prefix)) continue;
      const mail = val as CloudMailItem;
      if (!mail.claimed) {
        ids.push(mail.id);
      }
      if (ids.length >= limitCount) break;
    }
    return ids;
  }

  public generateId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}_${this.idCounter}`;
  }
}

test('Spark Auth helpers: username/password validation, synthetic email mapping, and atomic username+profile provisioning', async () => {
  const db = new InMemoryFirestoreAdapter();
  const baseTime = 1_750_000_000_000;

  // Reject invalid username & short password
  assert.throws(
    () => normalizeUsername('ab'),
    (err: unknown) => err instanceof CloudLogicError && err.code === 'invalid-argument'
  );
  assert.throws(
    () => normalizeUsername('bad-name!'),
    (err: unknown) => err instanceof CloudLogicError && err.code === 'invalid-argument'
  );
  assert.throws(
    () => validatePassword('12345'),
    (err: unknown) => err instanceof CloudLogicError && err.code === 'invalid-argument'
  );

  // Synthetic email round-trip uses lowercase @spikegirls.game
  const email = usernameToSyntheticEmail('Hana_Ace01');
  assert.equal(email, `hana_ace01@${SYNTHETIC_EMAIL_DOMAIN}`);
  assert.equal(syntheticEmailToUsername(email), 'hana_ace01');
  assert.equal(syntheticEmailToUsername('other@gmail.com'), null);

  // Provision creates usernames/{usernameLower} and starter players/{uid} atomically
  const reg = await provisionRegisteredProfileCore(db, 'uid_hana_01', 'Hana_Ace01', baseTime);
  assert.equal(reg.username, 'hana_ace01');
  assert.equal(reg.uid, 'uid_hana_01');
  assert.equal(reg.profile.level, 1);
  assert.deepEqual(reg.profile.unlockedFeatures, []);

  const unameDoc = db.docs.get('usernames/hana_ace01') as UsernameIndexDoc;
  assert.ok(unameDoc);
  assert.equal(unameDoc.uid, 'uid_hana_01');
  assert.equal(unameDoc.username, 'hana_ace01');

  // Another UID trying to claim the same username is rejected
  await assert.rejects(
    () => provisionRegisteredProfileCore(db, 'uid_attacker_99', 'hana_ace01', baseTime),
    (err: unknown) => err instanceof CloudLogicError && err.code === 'already-exists'
  );

  // Same UID calling provision again is idempotent and preserves existing profile
  const replay = await provisionRegisteredProfileCore(db, 'uid_hana_01', 'HANA_ACE01', baseTime + 5000);
  assert.equal(replay.uid, 'uid_hana_01');
  assert.equal(replay.profile.username, 'hana_ace01');
});

test('Giftcode -> Mail -> Claim flow: case-insensitive, never credits on redeem, supports all 4 seeded codes', async () => {
  const db = new InMemoryFirestoreAdapter();
  db.seedGiftcodes();
  const { uid } = await provisionRegisteredProfileCore(db, 'uid_gift_01', 'player_gift', 1_750_000_000_000);

  const beforeProfile = db.docs.get(`players/${uid}`) as CloudPlayerProfile;
  const startDiamonds = beforeProfile.diamonds;
  const startGold = beforeProfile.gold;
  const startTickets = beforeProfile.recruitTickets;

  // 1. Redeem `WELCOME` (uppercase -> lowercase lookup) -> Mail created, player resources NOT changed yet!
  const welcomeRes = await redeemGiftCodeCore(db, uid, '  WELCOME  ');
  assert.equal(welcomeRes.code, 'welcome');
  const afterRedeem = db.docs.get(`players/${uid}`) as CloudPlayerProfile;
  assert.equal(afterRedeem.diamonds, startDiamonds);
  assert.equal(afterRedeem.gold, startGold);
  assert.equal(afterRedeem.recruitTickets, startTickets);

  // Duplicate redeem rejected
  await assert.rejects(
    () => redeemGiftCodeCore(db, uid, 'welcome'),
    (err: unknown) => err instanceof CloudLogicError && err.code === 'already-exists'
  );

  // 2. Claim welcome mail -> credits 10 tickets, 1600 diamonds, 5000 gold & stamps lastMailClaimId
  const claimWelcome = await claimMailCore(db, uid, welcomeRes.mailId);
  assert.equal(claimWelcome.claimed, true);
  assert.equal(claimWelcome.summary.recruitTicketsAdded, 10);
  assert.equal(claimWelcome.summary.diamondsAdded, 1600);
  assert.equal(claimWelcome.summary.goldAdded, 5000);
  const afterWelcomeClaim = db.docs.get(`players/${uid}`) as CloudPlayerProfile;
  assert.equal(afterWelcomeClaim.lastMailClaimId, welcomeRes.mailId);
  assert.ok(db.docs.has(`players/${uid}/transactions/mail_${welcomeRes.mailId}`));

  // Re-claiming same mail rejected
  await assert.rejects(
    () => claimMailCore(db, uid, welcomeRes.mailId),
    (err: unknown) => err instanceof CloudLogicError && err.code === 'failed-precondition'
  );

  // 3. Redeem `mrbeast`, `DeBuG`, and `AdminCumming`, then claim all via claimAllMail
  await redeemGiftCodeCore(db, uid, 'mrbeast');
  await redeemGiftCodeCore(db, uid, 'DeBuG');
  await redeemGiftCodeCore(db, uid, 'AdminCumming');

  const claimAllRes = await claimAllMailCore(db, uid);
  assert.equal(claimAllRes.claimedCount, 3);
  assert.ok(claimAllRes.summary.unlockedFeatures.includes('debug'));

  const finalProfile = db.docs.get(`players/${uid}`) as CloudPlayerProfile;
  assert.ok(finalProfile.unlockedFeatures.includes('debug'));
  assert.equal(finalProfile.roster.unlockedCharacterIds.length, ALL_PLAYABLE_CHARACTER_IDS.length);
  assert.equal(finalProfile.inventory.ownedCourtSkins?.length, 8);
  assert.equal(
    finalProfile.diamonds,
    startDiamonds + 1600 + 8000 + ADMIN_FULL_RESOURCE_AMOUNT
  );
  assert.equal(finalProfile.gold, startGold + 5000 + 15000 + ADMIN_FULL_RESOURCE_AMOUNT);
  assert.equal(
    finalProfile.recruitTickets,
    startTickets + 10 + 100 + ADMIN_FULL_RESOURCE_AMOUNT
  );

  // Calling claimAllMail again grants nothing
  const secondAll = await claimAllMailCore(db, uid);
  assert.equal(secondAll.claimedCount, 0);
});

test('grantRewards enforces txId idempotency and converts duplicate characters to Awakening Fragments', async () => {
  const db = new InMemoryFirestoreAdapter();
  const { uid } = await provisionRegisteredProfileCore(db, 'uid_dup_01', 'dup_tester', 1_750_000_000_000);

  // mei is already unlocked (starter C -> +5 fragments), akira is new (S+)
  const first = await grantRewardsCore(
    db,
    uid,
    [
      { type: 'character', characterId: 'mei' },
      { type: 'character', characterId: 'akira' },
      { type: 'diamonds', amount: 500 },
    ],
    'event_test',
    'tx_unique_001'
  );
  assert.equal(first.alreadyApplied, false);
  assert.deepEqual(first.summary.unlockedCharacters, ['akira']);
  assert.equal(first.summary.convertedFragments.mei, DUPLICATE_FRAGMENTS_BY_RARITY.C);
  assert.equal(first.profile.roster.characterFragments.mei, DUPLICATE_FRAGMENTS_BY_RARITY.C);
  assert.ok(first.profile.roster.unlockedCharacterIds.includes('akira'));

  // Replaying the exact same txId is idempotent (zero duplicate credit)
  const replay = await grantRewardsCore(
    db,
    uid,
    [
      { type: 'character', characterId: 'mei' },
      { type: 'diamonds', amount: 500 },
    ],
    'event_test',
    'tx_unique_001'
  );
  assert.equal(replay.alreadyApplied, true);
  assert.equal(replay.profile.diamonds, first.profile.diamonds);
  assert.equal(replay.profile.roster.characterFragments.mei, DUPLICATE_FRAGMENTS_BY_RARITY.C);
});

test('Save migration validates bounds, strips fake characters & debug flags, and requires confirmation before cloud overwrite', async () => {
  const db = new InMemoryFirestoreAdapter();
  const { uid } = await provisionRegisteredProfileCore(db, 'uid_mig_01', 'migrator01', 1_750_000_000_000);

  // First migration on fresh cloud account succeeds with clamping & sanitization
  const mig1 = await migrateLocalSaveCore(
    db,
    uid,
    {
      level: 9999,
      gems: 9_999_999,
      coins: 50_000_000,
      recruitTickets: 9999,
      unlockedCharacterIds: ['hana', 'mio', 'rin', 'akira', 'hacked_char_xyz'],
      lineupIds: ['hana', 'mio', 'akira'],
      controlledCharacterId: 'akira',
      unlockedFeatures: ['debug'], // Malicious client attempt — MUST be stripped
    },
    false
  );
  assert.equal(mig1.migrated, true);
  assert.equal(mig1.profile.level, MIGRATION_LIMITS.MAX_LEVEL);
  assert.equal(mig1.profile.diamonds, MIGRATION_LIMITS.MAX_DIAMONDS);
  assert.equal(mig1.profile.gold, MIGRATION_LIMITS.MAX_GOLD);
  assert.equal(mig1.profile.recruitTickets, MIGRATION_LIMITS.MAX_TICKETS);
  assert.equal(mig1.profile.roster.unlockedCharacterIds.includes('hacked_char_xyz'), false);
  assert.equal(mig1.profile.roster.unlockedCharacterIds.includes('akira'), true);
  assert.deepEqual(mig1.profile.unlockedFeatures, []);

  // Grant debug feature, then try migrating again without overwriteCloud -> requires confirmation!
  await grantRewardsCore(db, uid, [{ type: 'feature', feature: 'debug' }], 'gift:debug', 'tx_dbg_1');
  const migConflict = await migrateLocalSaveCore(db, uid, { level: 3, gems: 100, coins: 200 }, false);
  assert.equal(migConflict.migrated, false);
  assert.equal(migConflict.needsConfirmation, true);
  assert.equal(migConflict.cloudSummary.level, MIGRATION_LIMITS.MAX_LEVEL);

  // Confirmed overwrite succeeds once AND preserves unlockedFeatures ['debug'] + logs local_migration_overwrite
  const migOverwrite = await migrateLocalSaveCore(
    db,
    uid,
    { level: 12, gems: 2400, coins: 850, recruitTickets: 5 },
    true
  );
  assert.equal(migOverwrite.migrated, true);
  assert.equal(migOverwrite.profile.level, 12);
  assert.deepEqual(migOverwrite.profile.unlockedFeatures, ['debug']);
  assert.ok(db.docs.has(`players/${uid}/transactions/local_migration_overwrite`));

  // Second overwrite attempt is blocked by the one-time overwrite transaction record
  await assert.rejects(
    () => migrateLocalSaveCore(db, uid, { level: 50, gems: 99999, coins: 99999 }, true),
    (err: unknown) => err instanceof CloudLogicError && err.code === 'failed-precondition'
  );

  // Routine syncPlayerSave also preserves unlockedFeatures and blocks massive client currency spikes
  const synced = await syncPlayerSaveCore(db, uid, {
    level: 13,
    gems: 500_000, // Attempted spike beyond delta cap
    coins: 900,
    recruitTickets: 5,
    unlockedFeatures: [],
  });
  assert.equal(synced.profile.diamonds, 2400 + 2500);
  assert.deepEqual(synced.profile.unlockedFeatures, ['debug']);

  // Client adapter converts CloudPlayerProfile back to SaveData 1:1
  const clientSave = cloudProfileToSaveData(synced.profile);
  assert.equal(clientSave.level, 13);
  assert.equal(clientSave.gems, synced.profile.diamonds);
  assert.equal(clientSave.coins, synced.profile.gold);
  assert.equal(clientSave.recruitTickets, synced.profile.recruitTickets);
});

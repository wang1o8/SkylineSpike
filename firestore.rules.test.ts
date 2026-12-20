import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  claimAllMailCore,
  claimMailCore,
  createDefaultPlayerProfile,
  redeemGiftCodeCore,
  type DbAdapter,
  type GiftCodeDoc,
  type TxAdapter,
} from './src/firebase/cloudCore';
import type { CloudMailItem, CloudPlayerProfile } from './src/firebase/cloudAdapter';
import { INITIAL_GIFTCODE_SEEDS } from './src/firebase/giftcodesCatalog';

// Security Rules verification suite for Spike Girls (Spark Plan).
// 1. Evaluates the real `firestore.rules` file against full multi-step transaction flows
//    (`redeemGiftCode -> claimMail -> claimAllMail`) with strict Firestore null-resource,
//    BEFORE (`exists`/`get`) vs AFTER (`existsAfter`/`getAfter`) semantics.
// 2. When FIRESTORE_EMULATOR_HOST is active (e.g. `firebase emulators:exec --only firestore ...`),
//    also executes the exact same flows via `@firebase/rules-unit-testing` against the live Emulator.

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesText = fs.readFileSync(RULES_PATH, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8')) as {
  firestore: Record<string, unknown>;
};

// Extract the `allow <op>: if <expr>;` expression inside a specific `match <pattern>` block.
function extractMatchBlock(source: string, matchHeader: string): string {
  const start = source.indexOf(matchHeader);
  assert.notEqual(start, -1, `Missing match block: ${matchHeader}`);
  const braceOpen = source.indexOf('{', start + matchHeader.length);
  assert.notEqual(braceOpen, -1, `Missing opening brace for: ${matchHeader}`);
  let depth = 0;
  for (let i = braceOpen; i < source.length; i++) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Unclosed match block: ${matchHeader}`);
}

function extractDirectAllowExpr(block: string, op: 'get' | 'list' | 'create' | 'update' | 'delete'): string {
  // Strip nested `match /... { ... }` sub-blocks so we only inspect direct rules of this match.
  const lineEnd = block.indexOf('\n');
  const firstOpen = block.lastIndexOf('{', lineEnd === -1 ? block.length : lineEnd);
  const body = block.slice(firstOpen + 1, -1);
  let cleaned = '';
  let i = 0;
  while (i < body.length) {
    const subMatch = body.slice(i).match(/^match\s+\/[^\n]*\{/);
    if (subMatch) {
      let depth = 0;
      let j = i + subMatch[0].length - 1;
      for (; j < body.length; j++) {
        if (body[j] === '{') depth += 1;
        else if (body[j] === '}') {
          depth -= 1;
          if (depth === 0) {
            j += 1;
            break;
          }
        }
      }
      i = j;
    } else {
      cleaned += body[i];
      i += 1;
    }
  }

  const regex = new RegExp(`allow\\s+[^:;]*\\b${op}\\b[^:]*:\\s*if\\s+([\\s\\S]*?);`);
  const m = cleaned.match(regex);
  assert.ok(m, `Missing 'allow ${op}' rule in block:\n${block.slice(0, 120)}`);
  return m[1].trim();
}

// Mirrors Firestore Rules runtime behavior: evaluating `existing()` or `resource.data`
// on a missing document (`resource == null`) throws a runtime error -> PERMISSION_DENIED,
// UNLESS short-circuited by `resource == null || ...`.
function assertRuleSafeWhenResourceNull(expr: string, docPath: string): void {
  const touchesResourceData = /(?:\bexisting\s*\(\s*\)|\bresource\.data\b)/.test(expr);
  if (!touchesResourceData) return;

  const hasNullShortCircuit =
    /resource\s*==\s*null\s*\|\|\s*(?:existing\s*\(\s*\)|resource\.data)/.test(expr);
  if (!hasNullShortCircuit) {
    throw new Error(
      `PERMISSION_DENIED (Firestore null-resource dereference): allow get on ${docPath} evaluates resource.data/existing() when document does not exist! Rule expr: ${expr}`
    );
  }
}

const MATCH_EXPR = {
  playerGet: extractDirectAllowExpr(extractMatchBlock(rulesText, 'match /players/{uid}'), 'get'),
  playerUpdate: extractDirectAllowExpr(extractMatchBlock(rulesText, 'match /players/{uid}'), 'update'),
  giftGet: extractDirectAllowExpr(extractMatchBlock(rulesText, 'match /giftcodes/{code}'), 'get'),
  redemptionGet: extractDirectAllowExpr(extractMatchBlock(rulesText, 'match /redemptions/{code}'), 'get'),
  redemptionCreate: extractDirectAllowExpr(extractMatchBlock(rulesText, 'match /redemptions/{code}'), 'create'),
  mailGet: extractDirectAllowExpr(extractMatchBlock(rulesText, 'match /mail/{mailId}'), 'get'),
  mailCreate: extractDirectAllowExpr(extractMatchBlock(rulesText, 'match /mail/{mailId}'), 'create'),
  mailUpdate: extractDirectAllowExpr(extractMatchBlock(rulesText, 'match /mail/{mailId}'), 'update'),
  txGet: extractDirectAllowExpr(extractMatchBlock(rulesText, 'match /transactions/{txId}'), 'get'),
  txCreate: extractDirectAllowExpr(extractMatchBlock(rulesText, 'match /transactions/{txId}'), 'create'),
};

// Rules-enforcing in-memory Firestore transaction runner simulating exact Firestore BEFORE/AFTER
// state checks and real `firestore.rules` null-resource evaluation.
class RulesEnforcingFirestoreAdapter implements DbAdapter {
  public readonly docs = new Map<string, unknown>();
  public readonly trace: string[] = [];
  private idCounter = 0;

  constructor(private readonly authUid: string | null) {}

  public seedInitialState(uid: string, username: string): void {
    const nowIso = new Date().toISOString();
    this.docs.set(`players/${uid}`, createDefaultPlayerProfile(uid, username, nowIso));
    for (const seed of INITIAL_GIFTCODE_SEEDS) {
      const gift: GiftCodeDoc = {
        code: seed.code,
        title: seed.title,
        enabled: seed.enabled,
        perAccountOnce: seed.perAccountOnce,
        rewards: [...seed.rewards],
        expiresAt: seed.expiresAt ?? null,
        maxUses: seed.maxUses ?? null,
        createdAt: nowIso,
      };
      this.docs.set(`giftcodes/${seed.code}`, gift);
    }
  }

  private assertGetAllowed(docPath: string, existsBefore: boolean, docData: unknown): void {
    this.trace.push(`GET ${docPath} (exists=${existsBefore})`);
    if (!this.authUid) {
      throw new Error(`PERMISSION_DENIED: unauthenticated GET ${docPath}`);
    }

    const parts = docPath.split('/');
    if (parts[0] === 'giftcodes' && parts.length === 2) {
      if (!existsBefore) assertRuleSafeWhenResourceNull(MATCH_EXPR.giftGet, docPath);
      return;
    }
    if (parts[0] === 'players' && parts.length === 2) {
      if (parts[1] !== this.authUid) throw new Error(`PERMISSION_DENIED: cross-user GET ${docPath}`);
      if (!existsBefore) assertRuleSafeWhenResourceNull(MATCH_EXPR.playerGet, docPath);
      return;
    }
    if (parts[0] === 'players' && parts[2] === 'redemptions' && parts.length === 4) {
      if (parts[1] !== this.authUid) throw new Error(`PERMISSION_DENIED: cross-user GET ${docPath}`);
      if (!existsBefore) {
        assertRuleSafeWhenResourceNull(MATCH_EXPR.redemptionGet, docPath);
      } else {
        assert.equal((docData as { uid?: string })?.uid, this.authUid);
      }
      return;
    }
    if (parts[0] === 'players' && parts[2] === 'mail' && parts.length === 4) {
      if (parts[1] !== this.authUid) throw new Error(`PERMISSION_DENIED: cross-user GET ${docPath}`);
      if (!existsBefore) {
        assertRuleSafeWhenResourceNull(MATCH_EXPR.mailGet, docPath);
      } else {
        assert.equal((docData as { uid?: string })?.uid, this.authUid);
      }
      return;
    }
    if (parts[0] === 'players' && parts[2] === 'transactions' && parts.length === 4) {
      if (parts[1] !== this.authUid) throw new Error(`PERMISSION_DENIED: cross-user GET ${docPath}`);
      if (!existsBefore) {
        assertRuleSafeWhenResourceNull(MATCH_EXPR.txGet, docPath);
      } else {
        assert.equal((docData as { uid?: string })?.uid, this.authUid);
      }
      return;
    }
    throw new Error(`PERMISSION_DENIED: unmatched path GET ${docPath}`);
  }

  private assertCommitAllowed(stagedSets: Map<string, unknown>): void {
    if (!this.authUid) throw new Error('PERMISSION_DENIED: unauthenticated write');

    const getBefore = (p: string) => this.docs.get(p);
    const getAfter = (p: string) => (stagedSets.has(p) ? stagedSets.get(p) : this.docs.get(p));
    const existsBefore = (p: string) => this.docs.has(p);
    const existsAfter = (p: string) => stagedSets.has(p) || this.docs.has(p);

    for (const [docPath, nextVal] of stagedSets.entries()) {
      const parts = docPath.split('/');
      const isCreate = !existsBefore(docPath);
      this.trace.push(`${isCreate ? 'CREATE' : 'UPDATE'} ${docPath}`);

      if (parts[0] === 'players' && parts[2] === 'redemptions' && parts.length === 4) {
        const [, uid, , code] = parts;
        assert.equal(uid, this.authUid, 'redemptions write must be owner');
        assert.equal(isCreate, true, 'redemptions is create-only');
        const gift = getBefore(`giftcodes/${code}`) as GiftCodeDoc | undefined;
        assert.ok(gift && gift.enabled === true, 'redemption requires existing enabled giftcode');
        assert.ok(existsBefore(`players/${uid}`), 'player must exist');
        continue;
      }

      if (parts[0] === 'players' && parts[2] === 'mail' && parts.length === 4) {
        const [, uid, , mailId] = parts;
        assert.equal(uid, this.authUid, 'mail write must be owner');
        const mail = nextVal as CloudMailItem;
        if (isCreate) {
          assert.equal(mail.claimed, false);
          assert.equal(mail.read, false);
          assert.ok(mail.sourceCode, 'mail create requires sourceCode');
          const redemptionPath = `players/${uid}/redemptions/${mail.sourceCode}`;
          // Verify atomic creation in same transaction via !existsBefore && existsAfter
          assert.equal(existsBefore(redemptionPath), false, 'mail create must pair with brand-new redemption');
          assert.equal(existsAfter(redemptionPath), true, 'mail create requires existsAfter(redemption)');
          const redAfter = getAfter(redemptionPath) as { mailId?: string };
          assert.equal(redAfter.mailId, mailId, 'redemption.mailId must match created mailId');
          const gift = getBefore(`giftcodes/${mail.sourceCode}`) as GiftCodeDoc | undefined;
          assert.ok(gift && gift.enabled === true);
          assert.deepEqual(mail.rewards, gift.rewards, 'mail rewards must exactly match giftcode rewards');
        } else {
          const prev = getBefore(docPath) as CloudMailItem;
          assert.equal(prev.claimed, false, 'mail claim must transition claimed false -> true');
          assert.equal(mail.claimed, true);
          assert.equal(mail.read, true);
          assert.equal(
            existsAfter(`players/${uid}/transactions/mail_${mailId}`),
            true,
            'mail claim requires atomic existsAfter(transactions/mail_{mailId})'
          );
        }
        continue;
      }

      if (parts[0] === 'players' && parts[2] === 'transactions' && parts.length === 4) {
        const [, uid, , txId] = parts;
        assert.equal(uid, this.authUid, 'transactions write must be owner');
        assert.equal(isCreate, true, 'transactions is create-only');
        assert.equal((nextVal as { txId?: string }).txId, txId);
        continue;
      }

      if (parts[0] === 'players' && parts.length === 2) {
        const [, uid] = parts;
        assert.equal(uid, this.authUid, 'players write must be owner');
        assert.equal(isCreate, false);
        const prev = getBefore(docPath) as CloudPlayerProfile;
        const next = nextVal as CloudPlayerProfile;
        assert.equal(next.uid, prev.uid);
        assert.equal(next.username, prev.username);
        if (next.unlockedFeatures.includes('debug') && !prev.unlockedFeatures.includes('debug')) {
          assert.equal(
            existsBefore(`players/${uid}/redemptions/debug`),
            true,
            'debug feature requires redemptions/debug'
          );
        }
        if (next.lastMailClaimId) {
          const mailPath = `players/${uid}/mail/${next.lastMailClaimId}`;
          const prevMail = getBefore(mailPath) as CloudMailItem | undefined;
          const afterMail = getAfter(mailPath) as CloudMailItem | undefined;
          assert.ok(prevMail && prevMail.claimed === false, 'lastMailClaimId mail must be unclaimed BEFORE tx');
          assert.ok(afterMail && afterMail.claimed === true, 'lastMailClaimId mail must be claimed AFTER tx');
          assert.equal(existsBefore(`players/${uid}/transactions/mail_${next.lastMailClaimId}`), false);
          assert.equal(existsAfter(`players/${uid}/transactions/mail_${next.lastMailClaimId}`), true);
        }
        continue;
      }

      throw new Error(`PERMISSION_DENIED: unmatched write ${docPath}`);
    }
  }

  public async runTransaction<R>(fn: (tx: TxAdapter) => Promise<R>): Promise<R> {
    const stagedSets = new Map<string, unknown>();
    const tx: TxAdapter = {
      get: async <T,>(docPath: string): Promise<T | null> => {
        const raw = stagedSets.has(docPath) ? stagedSets.get(docPath) : this.docs.get(docPath);
        const exists = raw !== undefined;
        this.assertGetAllowed(docPath, exists, raw);
        return exists ? (structuredClone(raw) as T) : null;
      },
      set: <T,>(docPath: string, data: T): void => {
        stagedSets.set(docPath, structuredClone(data));
      },
      update: (docPath: string, patch: Record<string, unknown>): void => {
        const cur = stagedSets.has(docPath) ? stagedSets.get(docPath) : this.docs.get(docPath);
        if (!cur || typeof cur !== 'object') {
          throw new Error(`Document not found for update: ${docPath}`);
        }
        stagedSets.set(docPath, { ...(cur as Record<string, unknown>), ...structuredClone(patch) });
      },
    };

    const res = await fn(tx);
    this.assertCommitAllowed(stagedSets);
    for (const [k, v] of stagedSets.entries()) {
      this.docs.set(k, v);
    }
    return res;
  }

  public async listUnclaimedMailIds(uid: string, limitCount: number): Promise<string[]> {
    if (this.authUid !== uid) throw new Error('PERMISSION_DENIED: cross-user LIST mail');
    const prefix = `players/${uid}/mail/`;
    const ids: string[] = [];
    for (const [key, val] of this.docs.entries()) {
      if (!key.startsWith(prefix)) continue;
      const mail = val as CloudMailItem;
      if (!mail.claimed) ids.push(mail.id);
      if (ids.length >= limitCount) break;
    }
    return ids;
  }

  public generateId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}_${this.idCounter}`;
  }
}

test('End-to-end Rules Simulation: signed-in user with non-existent redemption runs redeemGiftCode -> claimMail -> claimAllMail', async () => {
  const uid = '7K92odW9YfV4IoJzcOgXYAKGdHx2';
  const db = new RulesEnforcingFirestoreAdapter(uid);
  db.seedInitialState(uid, 'player_test');

  // Verify redemption doc does NOT exist yet before redeemGiftCode
  assert.equal(db.docs.has(`players/${uid}/redemptions/welcome`), false);

  // 1. redeemGiftCode('welcome') — performs GET on non-existent players/{uid}/redemptions/welcome!
  //    MUST FAIL on old rules (which dereferenced existing().uid on null resource) and PASS on fixed rules!
  const welcomeRes = await redeemGiftCodeCore(db, uid, 'welcome');
  assert.equal(welcomeRes.code, 'welcome');
  assert.equal(db.docs.has(`players/${uid}/redemptions/welcome`), true);
  assert.equal(db.docs.has(`players/${uid}/mail/${welcomeRes.mailId}`), true);

  // 2. claimMail(welcomeRes.mailId) — performs GET on non-existent players/{uid}/transactions/mail_{mailId}!
  //    MUST FAIL on old rules and PASS on fixed rules!
  const claimRes = await claimMailCore(db, uid, welcomeRes.mailId);
  assert.equal(claimRes.claimed, true);
  assert.equal(claimRes.summary.diamondsAdded, 1600);
  assert.equal(claimRes.summary.goldAdded, 5000);
  assert.equal(claimRes.summary.recruitTicketsAdded, 10);

  // 3. Redeem DEBUG + mrbeast + AdminCumming and claimAllMail
  await redeemGiftCodeCore(db, uid, 'DEBUG');
  await redeemGiftCodeCore(db, uid, 'mrbeast');
  await redeemGiftCodeCore(db, uid, 'AdminCumming');
  const allRes = await claimAllMailCore(db, uid);
  assert.equal(allRes.claimedCount, 3);
  assert.ok(allRes.summary.unlockedFeatures.includes('debug'));

  const finalProfile = db.docs.get(`players/${uid}`) as CloudPlayerProfile;
  assert.ok(finalProfile.unlockedFeatures.includes('debug'));
  assert.equal(finalProfile.roster.unlockedCharacterIds.length, 24);
  assert.equal(finalProfile.inventory.ownedCourtSkins?.length, 8);
});

test('firestore.rules enforces default-deny catch-all and covers every Spark blueprint collection', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);

  const requiredCollections = [
    '/usernames/{name}',
    '/giftcodes/{code}',
    '/players/{uid}',
    '/players/{uid}/mail/{mailId}',
    '/players/{uid}/redemptions/{code}',
    '/players/{uid}/transactions/{txId}',
  ];
  for (const col of requiredCollections) {
    assert.ok(col in blueprint.firestore, `Blueprint must declare ${col}`);
  }
  assert.equal('/credentials/{usernameLower}' in blueprint.firestore, false);
});

test('Dirty Dozen #1-#4: usernames and giftcodes enforce exact read/write boundaries', () => {
  const userBlock = extractMatchBlock(rulesText, 'match /usernames/{name}');
  assert.match(userBlock, /allow get: if isSignedIn\(\) && isValidUsername\(name\);/);
  assert.match(userBlock, /allow list: if false;/);
  assert.match(userBlock, /!exists\(\/databases\/\$\(database\)\/documents\/usernames\/\$\(name\)\)/);
  assert.match(userBlock, /allow update, delete: if false;/);

  const giftBlock = extractMatchBlock(rulesText, 'match /giftcodes/{code}');
  assert.match(giftBlock, /allow get: if isSignedIn\(\) && isValidId\(code\);/);
  assert.match(giftBlock, /allow list: if false;/);
  assert.match(giftBlock, /allow create, update: if isAdminSeedUid\(\)/);
  assert.match(giftBlock, /allow delete: if false;/);
});

test('Dirty Dozen #5-#12: subcollection GET rules handle non-existent docs safely while enforcing atomic create/update/no-delete', () => {
  // All three subcollections MUST handle resource == null on GET (never dereference resource.data when missing)
  assertRuleSafeWhenResourceNull(MATCH_EXPR.redemptionGet, 'players/{uid}/redemptions/{code}');
  assertRuleSafeWhenResourceNull(MATCH_EXPR.txGet, 'players/{uid}/transactions/{txId}');
  assertRuleSafeWhenResourceNull(MATCH_EXPR.mailGet, 'players/{uid}/mail/{mailId}');

  // Redemptions & transactions remain strictly create-only (no update/delete)
  const redemptionsBlock = extractMatchBlock(rulesText, 'match /redemptions/{code}');
  assert.match(redemptionsBlock, /allow update, delete: if false;/);
  assert.match(
    redemptionsBlock,
    /!exists\(\/databases\/\$\(database\)\/documents\/players\/\$\(uid\)\/redemptions\/\$\(code\)\)/
  );
  assert.match(
    redemptionsBlock,
    /get\(\/databases\/\$\(database\)\/documents\/giftcodes\/\$\(code\)\)\.data\.enabled == true/
  );

  const txBlock = extractMatchBlock(rulesText, 'match /transactions/{txId}');
  assert.match(txBlock, /allow update, delete: if false;/);
  assert.match(
    txBlock,
    /!exists\(\/databases\/\$\(database\)\/documents\/players\/\$\(uid\)\/transactions\/\$\(txId\)\)/
  );

  // Mail create must pair with brand-new redemption created in the same transaction
  assert.match(
    MATCH_EXPR.mailCreate,
    /!exists\(\/databases\/\$\(database\)\/documents\/players\/\$\(uid\)\/redemptions\/\$\(incoming\(\)\.sourceCode\)\)/
  );
  assert.match(
    MATCH_EXPR.mailCreate,
    /existsAfter\(\/databases\/\$\(database\)\/documents\/players\/\$\(uid\)\/redemptions\/\$\(incoming\(\)\.sourceCode\)\)/
  );
  assert.match(
    MATCH_EXPR.mailCreate,
    /getAfter\(\/databases\/\$\(database\)\/documents\/players\/\$\(uid\)\/redemptions\/\$\(incoming\(\)\.sourceCode\)\)\.data\.mailId == mailId/
  );

  // Mail update restricts to read or one-way claimed false->true with atomic tx log
  assert.match(MATCH_EXPR.mailUpdate, /existing\(\)\.claimed == false\s*&& incoming\(\)\.claimed == true/);
  assert.match(
    MATCH_EXPR.mailUpdate,
    /existsAfter\(\/databases\/\$\(database\)\/documents\/players\/\$\(uid\)\/transactions\/\$\('mail_' \+ mailId\)\)/
  );

  // Player update requires atomic mail transition for reward grants & redemption/debug for debug feature
  assert.match(rulesText, /get\(\/databases\/\$\(database\)\/documents\/players\/\$\(uid\)\/mail\/\$\(inc\.lastMailClaimId\)\)\.data\.claimed == false/);
  assert.match(rulesText, /getAfter\(\/databases\/\$\(database\)\/documents\/players\/\$\(uid\)\/mail\/\$\(inc\.lastMailClaimId\)\)\.data\.claimed == true/);
  assert.match(rulesText, /exists\(\/databases\/\$\(database\)\/documents\/players\/\$\(uid\)\/redemptions\/debug\)/);
});

// Optional live Firebase Firestore Emulator integration test (runs automatically under
// `firebase emulators:exec --only firestore "npx tsx --test firestore.rules.test.ts"`).
const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST;
test(
  'Live Firestore Emulator: real runTransaction redeemGiftCode -> claimMail passes rules',
  { skip: !EMULATOR_HOST },
  async () => {
    const { initializeTestEnvironment } = await import('@firebase/rules-unit-testing');
    const { doc, runTransaction, setDoc, collection, getDocs, limit, query, where } = await import(
      'firebase/firestore'
    );
    const [host, portStr] = (EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
    const port = Number(portStr) || 8080;

    const testEnv = await initializeTestEnvironment({
      projectId: 'spike-girls-rules-test',
      firestore: {
        host,
        port,
        rules: rulesText,
      },
    });

    try {
      const uid = '7K92odW9YfV4IoJzcOgXYAKGdHx2';
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const adminDb = ctx.firestore();
        const nowIso = new Date().toISOString();
        await setDoc(doc(adminDb, 'players', uid), createDefaultPlayerProfile(uid, 'emu_tester', nowIso));
        for (const seed of INITIAL_GIFTCODE_SEEDS) {
          await setDoc(doc(adminDb, 'giftcodes', seed.code), {
            ...seed,
            createdAt: nowIso,
          });
        }
      });

      const authedDb = testEnv.authenticatedContext(uid).firestore();
      const adapter: DbAdapter = {
        runTransaction: (fn) =>
          runTransaction(authedDb, (fsTx) =>
            fn({
              get: async <T,>(p: string) => {
                const snap = await fsTx.get(doc(authedDb, p));
                return snap.exists() ? (snap.data() as T) : null;
              },
              set: (p, data) => {
                fsTx.set(doc(authedDb, p), data as Record<string, unknown>);
              },
              update: (p, patch) => {
                fsTx.update(doc(authedDb, p), patch);
              },
            })
          ),
        listUnclaimedMailIds: async (u, lim) => {
          const snap = await getDocs(
            query(collection(authedDb, 'players', u, 'mail'), where('uid', '==', u), where('claimed', '==', false), limit(lim))
          );
          return snap.docs.map((d) => d.id);
        },
        generateId: (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 10)}`,
      };

      const redeemed = await redeemGiftCodeCore(adapter, uid, 'welcome');
      assert.equal(redeemed.code, 'welcome');
      const claimed = await claimMailCore(adapter, uid, redeemed.mailId);
      assert.equal(claimed.claimed, true);
      assert.equal(claimed.summary.diamondsAdded, 1600);
    } finally {
      await testEnv.cleanup();
    }
  }
);

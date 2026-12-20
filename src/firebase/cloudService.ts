import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import type { SaveData } from '../game/progression';
import {
  type CloudGrantedSummary,
  type CloudMailItem,
  type CloudPlayerProfile,
  type CloudRewardItem,
} from './cloudAdapter';
import { ADMIN_UID, AUTH_CONFIG } from './cloudConstants';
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
  usernameToSyntheticEmail,
  validatePassword,
  type DbAdapter,
  type TxAdapter,
} from './cloudCore';
import { auth, db } from './config';
import { OperationType, handleFirestoreError } from './errorHandler';
import { INITIAL_GIFTCODE_SEEDS } from './giftcodesCatalog';

// Spark-plan Firebase client service:
// - Auth via Email/Password using synthetic `{usernameLower}@spikegirls.game`
// - All giftcode/mail/grantRewards/migration/sync mutations via Firestore Client SDK transactions

/** Firestore rejects `undefined` field values; drop them (legacy docs lack newer fields). */
function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => stripUndefinedDeep(v)) as unknown as T;
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefinedDeep(v);
    }
    return out as T;
  }
  return value;
}

function createClientFirestoreDbAdapter(): DbAdapter {
  return {
    async runTransaction<R>(fn: (tx: TxAdapter) => Promise<R>): Promise<R> {
      return runTransaction(db, async (fsTx) => {
        const adapter: TxAdapter = {
          async get<T>(docPath: string): Promise<T | null> {
            const snap = await fsTx.get(doc(db, docPath));
            return snap.exists() ? (snap.data() as T) : null;
          },
          set<T>(docPath: string, data: T): void {
            fsTx.set(doc(db, docPath), stripUndefinedDeep(data) as DocumentData);
          },
          update(docPath: string, patch: Record<string, unknown>): void {
            fsTx.update(doc(db, docPath), patch);
          },
        };
        return fn(adapter);
      });
    },
    async listUnclaimedMailIds(uid: string, limitCount: number): Promise<string[]> {
      const path = `players/${uid}/mail`;
      try {
        const q = query(
          collection(db, 'players', uid, 'mail'),
          where('claimed', '==', false),
          limit(limitCount)
        );
        const snap = await getDocs(q);
        return snap.docs.map((d) => d.id);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    },
    generateId(prefix: string): string {
      const autoId = doc(collection(db, '_ids')).id;
      const safePrefix = prefix.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 32);
      return `${safePrefix}_${autoId}`;
    },
  };
}

function mapFirebaseAuthError(err: unknown, mode: 'login' | 'register'): string {
  if (err instanceof CloudLogicError) {
    return err.message;
  }
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';

  if (code === 'auth/operation-not-allowed') {
    return 'Vui lòng bật Email/Password trong Firebase Console -> Authentication -> Sign-in method.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Đăng nhập sai quá nhiều lần. Tài khoản tạm bị giới hạn, vui lòng thử lại sau vài phút.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Không thể kết nối tới Firebase. Kiểm tra lại kết nối mạng.';
  }
  if (mode === 'register') {
    if (code === 'auth/email-already-in-use') {
      return 'Tên đăng nhập đã tồn tại';
    }
    if (code === 'auth/weak-password') {
      return 'Mật khẩu phải có tối thiểu 6 ký tự';
    }
    if (err instanceof Error && err.message) {
      return err.message;
    }
    return 'Đăng ký thất bại';
  }
  // Always return a single generic error for login credential mismatches
  return AUTH_CONFIG.GENERIC_AUTH_ERROR;
}

function mapFirestoreActionError(err: unknown, fallback: string): string {
  if (err instanceof CloudLogicError) {
    return err.message;
  }
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  if (code === 'permission-denied' || (err instanceof Error && err.message.includes('permission-denied'))) {
    return 'Thao tác bị từ chối bởi Firestore Security Rules.';
  }
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }
  return fallback;
}

function requireSignedInUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Vui lòng đăng nhập để thực hiện thao tác này');
  }
  return uid;
}

export function validateUsernameClient(raw: string): {
  ok: boolean;
  normalized: string;
  error?: string;
} {
  try {
    const normalized = normalizeUsername(raw);
    return { ok: true, normalized };
  } catch (err) {
    return {
      ok: false,
      normalized: raw.trim().toLowerCase(),
      error: err instanceof Error ? err.message : 'Tên đăng nhập không hợp lệ',
    };
  }
}

export function isAdminSeedUid(uid: string | null | undefined): boolean {
  return Boolean(uid && ADMIN_UID && ADMIN_UID !== 'REPLACE_WITH_YOUR_ADMIN_UID' && uid === ADMIN_UID);
}

export async function isUsernameAvailable(username: string): Promise<boolean> {
  const clean = normalizeUsername(username);
  const path = `usernames/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', clean));
    return !snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function registerCloudAccount(
  username: string,
  password: string
): Promise<{ uid: string; username: string }> {
  const usernameLower = normalizeUsername(username);
  const validPass = validatePassword(password);
  const email = usernameToSyntheticEmail(usernameLower);

  let createdUser: User | null = null;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, validPass);
    createdUser = cred.user;
    const dbAdapter = createClientFirestoreDbAdapter();
    await provisionRegisteredProfileCore(dbAdapter, cred.user.uid, usernameLower);
    return { uid: cred.user.uid, username: usernameLower };
  } catch (err) {
    // Roll back orphan Auth user if Firestore username/profile creation failed
    if (createdUser) {
      await deleteUser(createdUser).catch(() => {});
    }
    throw new Error(mapFirebaseAuthError(err, 'register'));
  }
}

export async function loginCloudAccount(
  username: string,
  password: string
): Promise<{ uid: string; username: string }> {
  const normalized = username.trim().toLowerCase();
  if (!AUTH_CONFIG.USERNAME_REGEX.test(normalized) || !password) {
    throw new Error(AUTH_CONFIG.GENERIC_AUTH_ERROR);
  }

  try {
    const email = usernameToSyntheticEmail(normalized);
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const dbAdapter = createClientFirestoreDbAdapter();
    // Ensure players/{uid} exists if Auth account was previously created without profile doc
    await provisionRegisteredProfileCore(dbAdapter, cred.user.uid, normalized);
    return { uid: cred.user.uid, username: normalized };
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err, 'login'));
  }
}

export async function logoutCloudAccount(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthUser(cb: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, cb);
}

export function subscribePlayerProfile(
  uid: string,
  onProfile: (profile: CloudPlayerProfile | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `players/${uid}`;
  const ref = doc(db, 'players', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onProfile(null);
        return;
      }
      onProfile(snap.data() as CloudPlayerProfile);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribePlayerMail(
  uid: string,
  onMails: (mails: CloudMailItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `players/${uid}/mail`;
  const q = query(
    collection(db, 'players', uid, 'mail'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: CloudMailItem[] = snap.docs.map((d) => {
        const data = d.data() as Omit<CloudMailItem, 'id'>;
        return {
          ...data,
          id: d.id,
        };
      });
      onMails(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function markMailAsRead(uid: string, mailId: string): Promise<void> {
  const path = `players/${uid}/mail/${mailId}`;
  try {
    await updateDoc(doc(db, 'players', uid, 'mail', mailId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function grantRewards(
  uid: string,
  rewards: readonly CloudRewardItem[],
  source: string,
  txId: string
): Promise<{ alreadyApplied: boolean; summary: CloudGrantedSummary; profile: CloudPlayerProfile }> {
  try {
    const dbAdapter = createClientFirestoreDbAdapter();
    return await grantRewardsCore(dbAdapter, uid, rewards, source, txId);
  } catch (err) {
    throw new Error(mapFirestoreActionError(err, 'Không thể cộng phần thưởng'));
  }
}

export async function redeemGiftCodeCallable(
  code: string
): Promise<{ mailId: string; title: string; code: string }> {
  const uid = requireSignedInUid();
  try {
    const dbAdapter = createClientFirestoreDbAdapter();
    return await redeemGiftCodeCore(dbAdapter, uid, code);
  } catch (err) {
    throw new Error(mapFirestoreActionError(err, 'Không thể sử dụng mã quà tặng'));
  }
}

export async function claimMailCallable(
  mailId: string
): Promise<{ claimed: boolean; summary: CloudGrantedSummary; mailId: string }> {
  const uid = requireSignedInUid();
  try {
    const dbAdapter = createClientFirestoreDbAdapter();
    return await claimMailCore(dbAdapter, uid, mailId);
  } catch (err) {
    throw new Error(mapFirestoreActionError(err, 'Không thể nhận quà thư này'));
  }
}

export async function claimAllMailCallable(): Promise<{
  claimedCount: number;
  summary: CloudGrantedSummary;
}> {
  const uid = requireSignedInUid();
  try {
    const dbAdapter = createClientFirestoreDbAdapter();
    return await claimAllMailCore(dbAdapter, uid);
  } catch (err) {
    throw new Error(mapFirestoreActionError(err, 'Không thể nhận toàn bộ thư'));
  }
}

export type MigrateLocalSaveResponse =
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
    };

export async function migrateLocalSaveCallable(
  localSave: SaveData,
  overwriteCloud: boolean
): Promise<MigrateLocalSaveResponse> {
  const uid = requireSignedInUid();
  try {
    const dbAdapter = createClientFirestoreDbAdapter();
    return await migrateLocalSaveCore(dbAdapter, uid, localSave, overwriteCloud);
  } catch (err) {
    throw new Error(mapFirestoreActionError(err, 'Không thể chuyển tiến trình lên tài khoản'));
  }
}

export async function syncPlayerSaveCallable(
  save: SaveData,
  expectedUid?: string
): Promise<{ profile: CloudPlayerProfile }> {
  const uid = requireSignedInUid();
  if (expectedUid && uid !== expectedUid) throw new Error('Tài khoản đã thay đổi.');
  try {
    const dbAdapter = createClientFirestoreDbAdapter();
    return await syncPlayerSaveCore(dbAdapter, uid, save);
  } catch (err) {
    throw new Error(mapFirestoreActionError(err, 'Không thể đồng bộ hồ sơ lên máy chủ'));
  }
}

// Temporary Spark-plan Admin helper: seeds the 4 giftcodes via Firestore writeBatch
// ONLY succeeds when auth.currentUser.uid matches ADMIN_UID in both client & firestore.rules.
export async function seedInitialGiftcodesAsAdmin(): Promise<{ seededCount: number }> {
  const uid = requireSignedInUid();
  if (!isAdminSeedUid(uid)) {
    throw new Error('Tài khoản hiện tại không nằm trong hằng số ADMIN_UID.');
  }
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);
  for (const seed of INITIAL_GIFTCODE_SEEDS) {
    batch.set(
      doc(db, 'giftcodes', seed.code),
      {
        code: seed.code,
        title: seed.title,
        enabled: seed.enabled,
        perAccountOnce: seed.perAccountOnce,
        rewards: seed.rewards,
        expiresAt: seed.expiresAt,
        maxUses: seed.maxUses,
        createdAt: nowIso,
      },
      { merge: true }
    );
  }
  try {
    await batch.commit();
    return { seededCount: INITIAL_GIFTCODE_SEEDS.length };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'giftcodes');
  }
}

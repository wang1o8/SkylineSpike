# Firestore Security Specification — Spike Girls (Spark Plan)

## 1. Data Invariants Enforced by `firestore.rules`
1. **Default-Deny Catch-All**: Any collection/path not explicitly matched is denied (`allow read, write: if false`).
2. **Username Uniqueness (`usernames/{name}`)**: Signed-in users can `get` a single username and `create` only when `!exists(...)` and `incoming().uid == request.auth.uid`. `list`, `update`, and `delete` are forbidden.
3. **Giftcode Confidentiality (`giftcodes/{code}`)**: Signed-in users can `get` a specific known code by exact key (lowercase), NEVER `list` all giftcodes. Writes are forbidden for all regular users (allowed only for the hardcoded `ADMIN_UID` constant if configured).
4. **Owner-Only Profile & Hard Bounds (`players/{uid}`)**:
   - Only the owner (`request.auth.uid == uid`) can `get`, `create`, or `update` their profile. `list` and `delete` are forbidden.
   - `uid`, `username`, and `createdAt` are immutable after creation.
   - Initial `create` strictly enforces starter caps (`level == 1`, `diamonds <= 1600`, `gold <= 120`, `recruitTickets <= 3`, `unlockedFeatures.size() == 0`).
   - `roster.unlockedCharacterIds` is strictly validated against the static allowlist of all 21 valid playable character IDs (`size() <= 21`).
   - `unlockedFeatures` can ONLY include `'debug'` when `exists(/databases/$(database)/documents/players/$(uid)/redemptions/debug)` is true.
5. **Create-Once Redemptions (`players/{uid}/redemptions/{code}`)**: Can only be created once (`!exists(...)`) when `giftcodes/{code}` exists and `enabled == true`. Never updatable or deletable (prevents replay attacks).
6. **Redemption-Bound Mail (`players/{uid}/mail/{mailId}`)**:
   - `create` requires `claimed == false`, `read == false`, `existsAfter(.../redemptions/$(sourceCode))`, and `incoming().rewards == get(.../giftcodes/$(sourceCode)).data.rewards` (blocks forged reward payloads).
   - `update` allows ONLY toggling `read` OR a one-way transition `claimed: false -> true` accompanied by `existsAfter(.../transactions/$('mail_' + mailId))` in the same transaction. `delete` is forbidden.
7. **Create-Only Ledger (`players/{uid}/transactions/{txId}`)**: Owner create-only (`!exists(...)`), immutable forever (`update`, `delete` forbidden).

## 2. Explicit Spark-Plan Limitations (What Client-Side Rules CANNOT Fully Block)
Because the Spark plan runs without Cloud Functions / a trusted game server:
- **Self-Tampering Within Allowed Bounds**: A technically skilled user using browser DevTools or calling the Firestore REST API with their own Auth ID token can craft valid `update` requests against **their own** `players/{uid}` document within the per-update routine sync caps (`+2,500` diamonds / `+5,000` gold / `+10` tickets per request) or send a fabricated first-time migration payload within `MIGRATION_LIMITS`, because Firestore Rules cannot verify whether a match was actually played or won.
- **Exact Reward Summation During Mail Claim**: While `firestore.rules` atomically requires `players/{uid}` mail-claim updates to carry `lastMailClaimId` matching a real `mail/{mailId}` transitioning `claimed: false -> true` AND creating `transactions/mail_{mailId}` in the exact same transaction, Firestore Rules cannot loop over or dynamically sum arbitrary `rewards` arrays inside a mail document to prove that the numeric delta added to `diamonds`/`gold`/`recruitTickets` equals the exact sum of the mail's items. Consequently, a user using DevTools during a legitimate mail-claim transaction could still adjust their own numeric balances up to `MAX_ACCOUNT_RESOURCE` (`99,999,999`).
- **Cross-User Isolation Remains Strict**: Even with DevTools, a user can **never** read or modify another player's profile/mail/transactions, **never** list all giftcodes, **never** delete redemptions to replay giftcodes, **never** forge mail rewards differing from `giftcodes/{code}`, **never** perform more than one overwrite migration (`transactions/local_migration_overwrite`), and **never** enable `"debug"` without redeeming a real enabled `giftcodes/debug` doc.
- **Upgrade Path**: Moving mutations back to Cloud Functions 2nd gen (Blaze plan) closes self-tampering completely by making `players/{uid}` client write-denied.

## 3. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: `GET /players/{uid}` with `auth = null`.
2. **Cross-User Profile Read/Write**: `GET` or `UPDATE /players/otherUid` signed in as `uidA`.
3. **Profile List Scraping**: `LIST /players` signed in as `uidA`.
4. **Giftcode Enumeration**: `LIST /giftcodes` signed in as `uidA`.
5. **Regular User Giftcode Write**: `CREATE/UPDATE /giftcodes/hack` signed in as a non-admin user.
6. **Username Hijack**: `CREATE /usernames/hana` with `uid: "otherUid"` or `UPDATE /usernames/hana`.
7. **Unauthorized Debug Flag Injection**: `UPDATE /players/{uid}` setting `unlockedFeatures: ["debug"]` without `players/{uid}/redemptions/debug`.
8. **Invalid Character ID Injection**: `UPDATE /players/{uid}` adding `"fake_boss_99"` to `roster.unlockedCharacterIds`.
9. **Forged Mail Creation**: `CREATE /players/{uid}/mail/m1` with arbitrary `rewards` not matching `giftcodes/{sourceCode}` or without a matching redemption.
10. **Double-Claim / Unclaim Mail Attack**: `UPDATE /players/{uid}/mail/m1` setting `claimed: false` when `existing.claimed == true`, or claiming without writing `transactions/mail_m1`.
11. **Redemption Deletion Replay Attack**: `DELETE /players/{uid}/redemptions/welcome` to redeem a code twice.
12. **Transaction Log Tampering / Shadow Fields**: `UPDATE/DELETE /players/{uid}/transactions/mail_m1` or adding ghost field `isAdmin: true` on `players/{uid}` or `mail/{mailId}`.

# Worker Hisab — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Owner & Admin Isolation**: Every `/users/{userId}` document and its subcollections (`config`, `work_logs`, `expenses`, `shop_dues`, `loans`, `notes`) can ONLY be read or modified by the verified owner (`request.auth.uid == userId && !isBlocked`) or a verified Admin (`isAdmin()`).
2. **No Self-Elevated Roles or Unblocking**: A user creating their own `/users/{userId}` document MUST set `role: 'user'` and `isBlocked: false`. A user can NEVER change their own `role` or `isBlocked` fields on update.
3. **Strict Path-to-Data Binding**: `ownerId` inside subcollection documents MUST equal `{userId}`, and `uid` inside `/users/{userId}` MUST equal `{userId}`.
4. **Master Gate on Support Messages**: Messages in `/support_threads/{threadId}/messages/{messageId}` require the parent `/support_threads/{threadId}` document to exist and bind `threadId == userId` (verified via `get()`).
5. **Email Verification Enforcement**: Every write and private read requires `request.auth.token.email_verified == true`.
6. **Temporal Integrity**: `createdAt` and `updatedAt` MUST match `request.time`; `createdAt` and `ownerId`/`uid` are immutable on update.
7. **Notice & AppConfig Integrity**: Only verified Admins can create, update, or delete `/notices/{noticeId}` and `/app_config/{configId}`.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read on user profile**: `GET /users/userA` with `auth == null` -> DENIED.
2. **Cross-user profile snooping (PII leak)**: `GET /users/userA` as `userB` -> DENIED.
3. **Self-assigned admin escalation on create**: `CREATE /users/userB` with `{ role: "admin", isBlocked: false, ... }` -> DENIED.
4. **Privilege escalation on update**: `UPDATE /users/userB` changing `role` from `"user"` to `"admin"` -> DENIED.
5. **Self-unblocking attack**: Blocked user `userB` sends `UPDATE /users/userB` setting `isBlocked: false` -> DENIED.
6. **Shadow / Ghost field injection**: `CREATE /users/userB/work_logs/log1` with `{ ..., isVerifiedOverride: true }` -> DENIED by `keys().hasOnly(...)`.
7. **Unverified email spoofing as Admin**: User with `email: "nurislammm2003@gmail.com"` and `email_verified: false` attempts `CREATE /notices/n1` -> DENIED.
8. **ID Poisoning (oversized doc ID)**: `CREATE /users/userB/notes/<200-char-id>` -> DENIED by `isValidId()`.
9. **1MB Resource Poisoning in note/bio**: `CREATE /users/userB/notes/n1` with `content` > 5000 chars -> DENIED.
10. **Impersonated ownerId in subcollection**: `userB` attempts `CREATE /users/userB/expenses/e1` with `ownerId: "userA"` -> DENIED.
11. **Client timestamp forgery**: `CREATE /users/userB/work_logs/w1` with `createdAt: "2020-01-01T00:00:00Z"` instead of server `request.time` -> DENIED.
12. **Blanket list scraping on support threads**: Non-admin `userB` runs `LIST /support_threads` without `where('userId', '==', 'userB')` -> DENIED by `resource.data.userId == request.auth.uid || isAdmin()`.

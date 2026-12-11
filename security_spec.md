# LIFE OS Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Owner Isolation**: Every document lives under `/users/{uid}` or a subcollection of `/users/{uid}`. No authenticated user may read, list, create, update, or delete another user's profile, tasks, notes, schedule blocks, study logs, or wellness logs.
2. **Verified Identity**: All read/write operations require an authenticated Firebase user with `request.auth.token.email_verified == true` and `request.auth.uid == uid`.
3. **Parent Existence (Master Gate)**: Subcollection writes (`tasks`, `notes`, `schedule`, `studyLogs`, `wellness`) require that `/users/{uid}` exists.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` can never be changed after creation; `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
5. **Bounded Payloads & Strict Keys**: Every create enforces exact `hasAll` + `hasOnly` key sets; every update uses named action branches with `affectedKeys().hasOnly(...)` and re-runs `isValid[Entity](incoming())`. All strings and arrays enforce explicit size bounds.
6. **Immutable Study History**: `studyLogs` cannot be mutated after creation (`allow update: if false`).
7. **Zero Directory Enumeration**: `allow list` on `/users` is strictly `false`; subcollection `allow list` verifies `resource.data.ownerId == request.auth.uid`.
8. **Admin-Only Global Monetization Config**: `/config/monetization` can be read (`get`) by verified signed-in users (non-PII boolean flag), never listed, and created/updated strictly by verified `isAdmin()` users with `updatedBy == request.auth.uid` and server timestamp integrity.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-User Profile Read**: User B attempts `get` on `/users/{userA}`.
2. **User Directory Scraping**: User A attempts `list` on `/users`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts `create` on `/users/{uid}`.
4. **Shadow Field Injection (Profile)**: User A creates `/users/{uid}` with ghost field `{ isAdmin: true }`.
5. **Identity Spoofing (Task)**: User A creates `/users/{userA}/tasks/t1` with `ownerId: userB`.
6. **ID Poisoning**: User A attempts to create `/users/{userA}/tasks/` with a 200-character or special-character document ID.
7. **Oversized String DoS (Note)**: User A creates a note whose `content` exceeds 12,000 characters.
8. **Unbounded Subjects Array**: User A updates `/users/{userA}` with 20 subjects (limit is 12) or non-string first element.
9. **Client Timestamp Forgery**: User A creates a task with a backdated client timestamp instead of `serverTimestamp()`.
10. **Immutable Field Tampering**: User A updates `/users/{userA}/tasks/t1` attempting to modify `createdAt` or `ownerId`.
11. **Value Poisoning on Allowed Update Key**: User A updates `/users/{userA}` with `theme: "hacked-theme"` or `xp: -500`.
12. **Study Log History Tampering**: User A attempts `update` on `/users/{userA}/studyLogs/log1` to inflate logged study minutes.

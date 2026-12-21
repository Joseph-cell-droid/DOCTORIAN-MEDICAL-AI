# Firestore Security Specification (Owner-Only Architecture)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every user document (`/users/{userId}`) and every user health subcollection (`/users/{userId}/records/{recordId}`, `/users/{userId}/workouts/{workoutId}`, `/users/{userId}/medications/{medicationId}`, `/users/{userId}/tasks/{taskId}`) is strictly readable and writable only by `request.auth.uid == userId`. No admin override or cross-user read/write exists.
2. **Verified Write Identity**: All client writes require `request.auth != null`, `request.auth.token.email_verified == true`, and matching `uid`/`userId` inside the payload.
3. **Parent Integrity (Master Gate)**: Subcollection writes require the parent `/users/{userId}` document to exist via `exists(...)` after static validation passes.
4. **Immutable Identity & Privilege Fields**: `uid`, `userId`, `id`, `email`, `role`, `subscriptionTier`, `subscriptionStatus`, and `createdAt` cannot be modified or self-escalated by clients after creation.
5. **Directory Read-Only Boundary**: `/doctors/{doctorId}` permits reads (`get`/`list`) only for signed-in users when `resource.data.active == true`; all client writes are denied.
6. **Bounded Strings & Strict Keys**: Every collection enforces `hasAll(...)`, `hasOnly(...)`, `affectedKeys().hasOnly(...)` on update, `isValidId()` regex (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and explicit `.size()` caps on every string field.

## 2. The "Dirty Dozen" Negative Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-user profile read (`GET /users/other_uid` as `user_a`)**: Fails `isOwner(userId)`.
2. **Unscoped `users` list query (`LIST /users` without `where('uid', '==', auth.uid)`)**: Fails `allow list` `existing().uid == request.auth.uid`.
3. **Cross-user health record read/list (`GET/LIST /users/other_uid/records` as `user_a`)**: Fails `isOwner(userId)`.
4. **Self-assigned admin role on signup (`CREATE /users/user_a` with `{ role: "admin" }`)**: Fails `incoming().role == 'user'`.
5. **Self-upgraded subscription tier (`UPDATE /users/user_a` with `{ subscriptionTier: "gold" }`)**: Fails `affectedKeys().hasOnly(...)` and `subscriptionTier == existing().subscriptionTier`.
6. **Ghost / Shadow field injection (`CREATE /users/user_a/records/rec_1` with `{ ..., isVerified: true }`)**: Fails `hasOnly(...)`.
7. **ID Spoofing in subcollection (`CREATE /users/user_a/workouts/w_1` with `{ userId: "user_b", id: "w_1" }`)**: Fails `incoming().userId == userId`.
8. **Path ID Poisoning (`CREATE /users/user_a/records/invalid$id!with..junk`)**: Fails `isValidId(recordId)`.
9. **Denial-of-Wallet Oversized String (`UPDATE /users/user_a/records/rec_1` with 50KB `notes`)**: Fails `data.notes.size() <= 1000`.
10. **Immutable Field Mutation (`UPDATE /users/user_a/records/rec_1` changing `createdAt` or `uid`)**: Fails equality and `affectedKeys().hasOnly(...)`.
11. **Unverified Email Write (`CREATE /users/user_a/tasks/t_1` with `email_verified: false`)**: Fails `isVerifiedOwner(userId)`.
12. **Client Write to Directory (`CREATE/UPDATE /doctors/doc_1` as `user_a`)**: Fails `allow create, update, delete: if false`.

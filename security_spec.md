# Security Specification & Threat Model — SavoirCI

## 1. Data Invariants
1. **Identity Integrity**: A `UserProfile` document at `/users/{userId}` can only be read or created by `request.auth.uid == userId` (or an `Admin`) and never contains self-assignable admin privilege fields.
2. **Admin Isolation**: Administrative privilege is checked strictly via verified bootstrap email (`cimentq@gmail.com` with `email_verified == true`) or membership in `/admins/{uid}`. No client can write to `/admins`.
3. **Thesis Moderation State**: Non-admin users can only create theses with `authorId == request.auth.uid` and `status == 'pending'`. Only admins can set `status` to `'approved'` or `'rejected'` or toggle `isFeatured`.
4. **Payment Integrity**: Non-admin users can only create `PaymentRecord` documents with `userId == request.auth.uid` and `status == 'pending'`. Only admins can mark payments `'verified'` or `'rejected'`, and only admins (or verified billing transitions) can activate `subscriptionStatus: 'active'` on `/users/{userId}`.
5. **Settings Protection**: `/settings/platform` is readable for public theme/pricing configuration (zero PII), and writable exclusively by admins.
6. **Temporal Integrity & Strict Keys**: Every write verifies `createdAt == request.time` on creation, `updatedAt == request.time` on update, exact `hasAll` + `hasOnly` key sets, and strict string `.size()` limits.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Shadow Role Escalation on User Profile**: `{ uid: "u1", email: "a@b.com", ..., isAdmin: true }` -> Blocked by `hasOnly(...)` in `isValidUserProfile`.
2. **Self-Activated Subscription**: User `u1` creates `/users/u1` with `subscriptionStatus: "active"` -> Blocked by `incoming().subscriptionStatus in ['free', 'pending']` for non-admins.
3. **Cross-User Profile Read (PII Leak)**: User `u2` reads `/users/u1` -> Blocked by `isOwner(userId) || isAdmin()`.
4. **Self-Approved Thesis**: User `u1` creates `/theses/t1` with `status: "approved"` -> Blocked by `incoming().status == 'pending'` for non-admins.
5. **Author Spoofing**: User `u1` creates `/theses/t1` with `authorId: "u2"` -> Blocked by `incoming().authorId == request.auth.uid`.
6. **Terminal Status Bypass**: User `u1` updates `/theses/t1` after `existing().status == 'approved'` -> Blocked by `existing().status == 'pending'` gate for non-admins.
7. **Self-Verified Payment**: User `u1` creates `/payments/p1` with `status: "verified"` -> Blocked by `incoming().status == 'pending'`.
8. **Cross-User Payment Hijack**: User `u2` updates `/payments/p1` owned by `u1` -> Blocked by `isAdmin()`.
9. **Unauthorized Platform Theme/Price Tampering**: Non-admin updates `/settings/platform` `studentMonthlyPriceXof: 0` -> Blocked by `isAdmin()`.
10. **ID Poisoning**: Creating `/theses/<200-char-invalid-id$%>` -> Blocked by `isValidId(thesisId)`.
11. **Denial-of-Wallet Oversized Abstract**: Creating `/theses/t1` with 50KB `abstract` -> Blocked by `data.abstract.size() <= 5000`.
12. **Timestamp Backdating**: Creating `/theses/t1` with `createdAt: Timestamp(2020-01-01)` -> Blocked by `incoming().createdAt == request.time`.

# MoneyTrack Security Specification

## 1. Data Invariants
1. **Strict Single-Tenant Isolation**: Every document lives under `/users/{userId}` (or one of its 8 subcollections) and contains `ownerId == userId`. Only the authenticated, email-verified user whose `request.auth.uid == userId` may read, list, create, update, or delete their data.
2. **PII Isolation**: User profile containing `email` and `displayName` is strictly readable and writable only by `isVerifiedOwner(userId)`. No public read or blanket `isSignedIn()` read exists anywhere.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` can never change after creation. `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
4. **Strict Schema Enforcement**: Every write calls its dedicated `isValid[Entity](data, userId)` validator. `create` enforces `hasAll` + `hasOnly`. `update` enforces `diff(existing()).affectedKeys().hasOnly(...)`.
5. **Relational Integrity**: Every `EmiPayment` must reference an existing loan under `/users/{userId}/loans/{loanId}` verified via `exists()`.
6. **ID & Size Hardening**: Every single-doc path variable checks `isValidId(id)` (`<= 128`, `^[a-zA-Z0-9_\-]+$`), and every string field enforces explicit `.size()` limits.
7. **Secure List Queries**: Every `allow list` verifies `resource.data.ownerId == request.auth.uid`.

## 2. Dirty Dozen Attack Payloads
1. **Cross-user read**: User B attempts `get /users/userA/transactions/tx1` -> DENIED.
2. **Cross-user list**: User B attempts `list /users/userA/assets` -> DENIED.
3. **Unverified email spoof**: Token with `email_verified: false` writes `/users/userA` -> DENIED.
4. **OwnerId spoofing**: User A creates transaction with `ownerId: "userB"` -> DENIED.
5. **Shadow field injection**: User A updates budget adding `isAdmin: true` -> DENIED.
6. **Negative amount injection**: User A creates transaction with `amount: -500` -> DENIED.
7. **Oversized string poisoning**: User A creates asset with `notes` of 5,000 characters -> DENIED.
8. **Invalid ID poisoning**: User A writes `/users/userA/loans/bad$id/extra` -> DENIED.
9. **Client timestamp tampering**: User A creates transaction with hardcoded `createdAt` != `request.time` -> DENIED.
10. **Owner mutation on update**: User A updates goal changing `ownerId` -> DENIED.
11. **Orphaned EMI payment**: User A creates `emiPayments` referencing nonexistent `loanId: "ghost"` -> DENIED.
12. **Terminal closed-loan tampering**: User A updates a loan whose existing `status == "closed"` -> DENIED (must stay locked unless explicitly reopened — here strictly locked once closed).

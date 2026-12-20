# Security Specification — Tableline Host-Stand Console

## 1. Data Invariants
1. **Strict Owner Isolation**: Every user profile (`/users/{userId}`), restaurant configuration (`/restaurants/{ownerId}`), dining table, waitlist entry, and seating log belongs exclusively to the authenticated, email-verified user whose `request.auth.uid` matches `{ownerId}` (`{userId}`).
2. **Master Gate on Subcollections**: Creating, updating, or deleting documents in `tables`, `waitlist`, or `logs` requires the parent `/restaurants/{ownerId}` document to exist and belong to `request.auth.uid`.
3. **Strict Schema & No Shadow Fields**: Every `create` verifies exact required and allowed keys (`hasAll` + `hasOnly`), strict types, string length caps, numeric ranges, and enum values.
4. **Action-Based Updates & Terminal State Locking**:
   - Dining tables only allow valid status transitions (`open -> seated`, `seated -> clearing`, `clearing -> open`, `seated -> open`) or layout/metadata edits, via named action branches using `affectedKeys().hasOnly(...)`.
   - Waitlist entries lock terminal states: once `status` is `seated`, `cancelled`, or `no_show`, no further updates are permitted.
   - Seating logs are append-only immutable records (`allow update: if false`).
5. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on create and update. `ownerId` is immutable.
6. **PII Isolation**: Guest phone numbers inside `waitlist` and host emails inside `users` are never readable by other users or anonymous clients.
7. **ID Poisoning Guard**: Every single-document operation enforces `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Table Create**: Authenticated user `alice` creates `/restaurants/alice/tables/t1` with `ownerId: "bob"`. → `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a restaurant doc. → `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Create a waitlist entry with an extra `"vipOverride": true` field. → `PERMISSION_DENIED`.
4. **Cross-Tenant List Scraping**: Authenticated user `alice` runs `list` on `/restaurants/bob/waitlist`. → `PERMISSION_DENIED`.
5. **PII Read Leak**: Authenticated user `alice` reads `/users/bob` or `/restaurants/bob/waitlist/w1`. → `PERMISSION_DENIED`.
6. **ID Poisoning**: Create a table with document ID `"x".repeat(200)` or `"bad$id"`. → `PERMISSION_DENIED`.
7. **Terminal State Resurrection**: Update a waitlist entry whose existing `status` is `"seated"` back to `"waiting"`. → `PERMISSION_DENIED`.
8. **Value Poisoning on Update**: Update a table's `label` to a 500-character string or `capacity` to `999`. → `PERMISSION_DENIED`.
9. **Immutable Field Tampering**: Update a restaurant's `ownerId` or `createdAt` timestamp. → `PERMISSION_DENIED`.
10. **Forged Client Timestamp**: Create a table with `createdAt` set to a client date instead of `request.time`. → `PERMISSION_DENIED`.
11. **Mutating Immutable Seating Log**: Attempt to `update` an existing `/restaurants/alice/logs/l1` document. → `PERMISSION_DENIED`.
12. **Orphaned Table Creation**: Attempt to create `/restaurants/alice/tables/t1` when parent `/restaurants/alice` does not exist. → `PERMISSION_DENIED`.

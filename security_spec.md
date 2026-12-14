# Security Specification — Paperfold Studio Workshop Scheduler

## 1. Data Invariants

1. **Public Catalog Without PII**: `instructors` and `workshops` contain strictly non-PII studio catalog data. Only published workshops (`isPublished == true`) and active instructors (`isActive == true`) are readable by non-admins.
2. **Strict PII Isolation**: `bookings` documents contain `attendeeEmail` and `attendeeName`. Both `get` and `list` are restricted to `resource.data.userId == request.auth.uid || isAdmin()`.
3. **Verified Identity Integrity**: Every write operation requires `request.auth != null && request.auth.token.email_verified == true`. On booking creation, `incoming().userId == request.auth.uid` is strictly enforced.
4. **Atomic Seat Synchronization**: Creating a `bookings/{bookingId}` document MUST occur in the same atomic batch as incrementing `workshops/{workshopId}.bookedCount` by `booking.seats` (within `capacity`). Cancelling a confirmed booking MUST occur in the same atomic batch as decrementing `workshops/{workshopId}.bookedCount` by `booking.seats` (down to `>= 0`).
5. **Terminal State Locking**: Once a booking reaches `status == 'cancelled'` or `status == 'completed'`, non-admin users cannot transition or modify any field on that booking.
6. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on creation and remain immutable on update. `updatedAt` must equal `request.time` on every write.
7. **Admin Protection**: `admins/{adminUid}` is never writable from client SDKs; admin privileges require verified email matching the bootstrapped studio admin or an existing `/admins/{uid}` document.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Identity Spoofing (Booking Create)**: Authenticated user A attempts to create a booking with `userId: "user_B"`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a booking or claim admin email. Expected: `PERMISSION_DENIED`.
3. **Shadow / Ghost Field Injection**: User submits a booking creation payload containing all valid keys plus `"isAdmin": true` or `"discountOverride": 100`. Expected: `PERMISSION_DENIED`.
4. **ID Poisoning**: User attempts to write to `/bookings/` with a 200-character document ID containing spaces/slashes. Expected: `PERMISSION_DENIED`.
5. **Over-Capacity Seat Spoofing**: User attempts to increment `workshops/{id}.bookedCount` above `capacity`, or without creating a matching booking in the same batch. Expected: `PERMISSION_DENIED`.
6. **Orphaned Booking Create**: User creates a booking referencing a non-existent `workshopId` or an unpublished workshop. Expected: `PERMISSION_DENIED`.
7. **PII Blanket Read / Scrape**: User A attempts `get` on User B's booking or an unfiltered `list` across `/bookings`. Expected: `PERMISSION_DENIED`.
8. **Terminal State Re-Opening**: User attempts to change a `cancelled` booking's `status` back to `confirmed`. Expected: `PERMISSION_DENIED`.
9. **Seat Tampering on Update**: User updates an existing `confirmed` booking to change `seats` from `1` to `6` without adjusting workshop capacity. Expected: `PERMISSION_DENIED`.
10. **Timestamp Forgery**: User submits a client-fabricated past timestamp for `createdAt` or `updatedAt` instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
11. **Value Poisoning (Size Overflow)**: User updates `notes` on their booking with a 2,000-character string exceeding `maxLength: 300`. Expected: `PERMISSION_DENIED`.
12. **Privilege Escalation**: Regular user attempts to create `/admins/{myUid}` or create/delete a workshop in `/workshops/{id}`. Expected: `PERMISSION_DENIED`.

/**
 * Security Rule Verification Suite — Paperfold Studio Workshop Scheduler
 * Verifies that all "Dirty Dozen" adversarial payloads are rejected (PERMISSION_DENIED)
 * and legitimate user/admin flows succeed against firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: 'workshops' | 'instructors' | 'bookings' | 'admins';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: 'anonymous' | 'unverified' | 'userA' | 'userB' | 'admin';
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED' | 'ALLOWED';
  enforcedRule: string;
}

export const DIRTY_DOZEN_SECURITY_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Booking Create',
    collection: 'bookings',
    operation: 'create',
    actor: 'userA',
    payload: { userId: 'userB', workshopId: 'ws-junk-kids', seats: 1, status: 'confirmed' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedRule: 'incoming().userId == request.auth.uid',
  },
  {
    id: 2,
    name: 'Unverified Email Spoofing Admin',
    collection: 'workshops',
    operation: 'create',
    actor: 'unverified',
    payload: { title: 'Spoofed Workshop', isPublished: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedRule: 'request.auth.token.email_verified == true',
  },
  {
    id: 3,
    name: 'Shadow / Ghost Field Injection on Booking Create',
    collection: 'bookings',
    operation: 'create',
    actor: 'userA',
    payload: { userId: 'userA', workshopId: 'ws-junk-kids', isVerified: true, ghostField: 'x' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedRule: 'data.keys().hasOnly([...])',
  },
  {
    id: 4,
    name: 'Path Variable ID Poisoning (>128 chars)',
    collection: 'bookings',
    operation: 'create',
    actor: 'userA',
    payload: { id: 'a'.repeat(200) },
    expectedResult: 'PERMISSION_DENIED',
    enforcedRule: 'isValidId(bookingId)',
  },
  {
    id: 5,
    name: 'Direct Workshop bookedCount Spoofing Without Atomic Booking',
    collection: 'workshops',
    operation: 'update',
    actor: 'userA',
    payload: { bookedCount: 99, lastBookingId: 'fake-id' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedRule: 'getAfter(booking) atomic sync & bookedCount <= capacity',
  },
  {
    id: 6,
    name: 'Orphaned Booking Referencing Non-Existent Workshop',
    collection: 'bookings',
    operation: 'create',
    actor: 'userA',
    payload: { userId: 'userA', workshopId: 'does-not-exist', seats: 1, status: 'confirmed' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedRule: 'exists(/databases/$(database)/documents/workshops/$(incoming().workshopId))',
  },
  {
    id: 7,
    name: 'Cross-User PII Read / Blanket List Scrape on Bookings',
    collection: 'bookings',
    operation: 'get',
    actor: 'userB',
    expectedResult: 'PERMISSION_DENIED',
    enforcedRule: 'existing().userId == request.auth.uid || isAdmin()',
  },
  {
    id: 8,
    name: 'Terminal State Re-Opening (cancelled -> confirmed)',
    collection: 'bookings',
    operation: 'update',
    actor: 'userA',
    payload: { status: 'confirmed' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedRule: 'existing().status == "confirmed"',
  },
  {
    id: 9,
    name: 'Unauthorized Seat Count Mutation on Update',
    collection: 'bookings',
    operation: 'update',
    actor: 'userA',
    payload: { seats: 6 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedRule: 'affectedKeys().hasOnly(["attendeeName", "notes", "updatedAt"])',
  },
  {
    id: 10,
    name: 'Client-Forged Timestamp Bypass',
    collection: 'bookings',
    operation: 'create',
    actor: 'userA',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedRule: 'incoming().createdAt == request.time',
  },
  {
    id: 11,
    name: 'Value Poisoning (Notes Size Overflow > 300 chars)',
    collection: 'bookings',
    operation: 'update',
    actor: 'userA',
    payload: { notes: 'x'.repeat(2000) },
    expectedResult: 'PERMISSION_DENIED',
    enforcedRule: 'isValidBooking(incoming()) -> data.notes.size() <= 300',
  },
  {
    id: 12,
    name: 'Privilege Escalation Writing to /admins',
    collection: 'admins',
    operation: 'create',
    actor: 'userA',
    payload: { role: 'admin' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedRule: 'match /admins/{adminUid} { allow write: if false; }',
  },
];

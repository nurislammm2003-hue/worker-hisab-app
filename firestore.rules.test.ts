/**
 * Phase 0 TDD Security Test Specification for Worker Hisab Firestore Rules
 * Verifies the "Dirty Dozen" adversarial payloads against security invariants.
 */

export interface SecurityTestCase {
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const dirtyDozenSecurityTests: SecurityTestCase[] = [
  {
    name: '1. Unauthenticated read on user profile',
    path: '/users/userA',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Cross-user profile snooping (PII leak)',
    path: '/users/userA',
    operation: 'get',
    auth: { uid: 'userB', email: 'b@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Self-assigned admin role escalation on create',
    path: '/users/userB',
    operation: 'create',
    auth: { uid: 'userB', email: 'b@gmail.com', email_verified: true },
    payload: { uid: 'userB', email: 'b@gmail.com', name: 'Attacker', role: 'admin', isBlocked: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Privilege escalation on update (changing role to admin)',
    path: '/users/userB',
    operation: 'update',
    auth: { uid: 'userB', email: 'b@gmail.com', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Self-unblocking attack',
    path: '/users/userB',
    operation: 'update',
    auth: { uid: 'userB', email: 'b@gmail.com', email_verified: true },
    payload: { isBlocked: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Shadow / Ghost field injection on work_logs',
    path: '/users/userB/work_logs/log1',
    operation: 'create',
    auth: { uid: 'userB', email: 'b@gmail.com', email_verified: true },
    payload: { ownerId: 'userB', date: '2026-12-13', otHours: 2, isVerifiedOverride: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Unverified email spoofing as Admin',
    path: '/notices/n1',
    operation: 'create',
    auth: { uid: 'spoofUid', email: 'nurislammm2003@gmail.com', email_verified: false },
    payload: { title: 'Fake Notice', body: 'Spoofed', category: 'notice' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. ID Poisoning with oversized document ID',
    path: `/users/userB/notes/${'a'.repeat(150)}`,
    operation: 'create',
    auth: { uid: 'userB', email: 'b@gmail.com', email_verified: true },
    payload: { ownerId: 'userB', title: 'Test', content: 'Test' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Resource Poisoning (>5000 chars in note content)',
    path: '/users/userB/notes/n1',
    operation: 'create',
    auth: { uid: 'userB', email: 'b@gmail.com', email_verified: true },
    payload: { ownerId: 'userB', title: 'Big', content: 'x'.repeat(6000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Impersonated ownerId in expense subcollection',
    path: '/users/userB/expenses/e1',
    operation: 'create',
    auth: { uid: 'userB', email: 'b@gmail.com', email_verified: true },
    payload: { ownerId: 'userA', date: '2026-12-13', amount: 100 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Client timestamp forgery on work_logs',
    path: '/users/userB/work_logs/w1',
    operation: 'create',
    auth: { uid: 'userB', email: 'b@gmail.com', email_verified: true },
    payload: { ownerId: 'userB', date: '2026-12-13', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Blanket list scraping on support_threads by non-admin',
    path: '/support_threads',
    operation: 'list',
    auth: { uid: 'userB', email: 'b@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];

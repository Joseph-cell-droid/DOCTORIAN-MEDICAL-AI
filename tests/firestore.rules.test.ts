/**
 * Firestore Security Rules Specification Tests (Phase 0 Negative Matrix)
 * Validates that every Dirty Dozen adversarial payload is rejected by firestore.rules.
 * Run against Firebase Emulator with @firebase/rules-unit-testing when configured.
 */

export interface SecurityRuleTestCase {
  id: number;
  name: string;
  actorUid: string | null;
  emailVerified: boolean;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_SECURITY_TESTS: SecurityRuleTestCase[] = [
  {
    id: 1,
    name: 'Cross-user profile read denied',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'get',
    path: '/users/user_b',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Blanket users collection list denied',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'list',
    path: '/users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user health record read denied',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'get',
    path: '/users/user_b/records/rec_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Self-assigned admin role on create denied',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'create',
    path: '/users/user_a',
    payload: {
      uid: 'user_a',
      email: 'a@example.com',
      role: 'admin',
      subscriptionTier: 'free',
      createdAt: '2026-12-16T00:00:00.000Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Self-upgraded subscription tier on update denied',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'update',
    path: '/users/user_a',
    payload: {
      subscriptionTier: 'gold',
      updatedAt: '2026-12-16T00:00:00.000Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow ghost field injection denied',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'create',
    path: '/users/user_a/records/rec_1',
    payload: {
      id: 'rec_1',
      uid: 'user_a',
      type: 'Blood Pressure',
      value: '120/80',
      date: '2026-12-16T00:00:00.000Z',
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Owner UID spoofing inside workout payload denied',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'create',
    path: '/users/user_a/workouts/w_1',
    payload: {
      id: 'w_1',
      userId: 'user_b',
      type: 'Running',
      duration: 30,
      date: '2026-12-16T00:00:00.000Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Invalid document ID characters denied',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'create',
    path: '/users/user_a/records/bad$id!',
    payload: {
      id: 'bad$id!',
      uid: 'user_a',
      type: 'Weight',
      value: '70',
      date: '2026-12-16T00:00:00.000Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized notes string payload denied',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'update',
    path: '/users/user_a/records/rec_1',
    payload: {
      notes: 'x'.repeat(2000),
      updatedAt: '2026-12-16T00:00:00.000Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable createdAt tampering denied',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'update',
    path: '/users/user_a',
    payload: {
      createdAt: '2020-01-01T00:00:00.000Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unverified email write denied',
    actorUid: 'user_a',
    emailVerified: false,
    operation: 'create',
    path: '/users/user_a/tasks/task_1',
    payload: {
      id: 'task_1',
      userId: 'user_a',
      title: 'Take morning check',
      deadline: '2026-12-17T08:00:00.000Z',
      completed: false,
      createdAt: '2026-12-16T00:00:00.000Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client write to doctors directory denied',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'create',
    path: '/doctors/doc_fake',
    payload: {
      id: 'doc_fake',
      name: 'Fake Doctor',
      whatsappNumber: '+256700000000',
      specialization: 'Cardiology',
      location: 'Kampala',
      active: true,
      createdAt: '2026-12-16T00:00:00.000Z',
    },
    expected: 'PERMISSION_DENIED',
  },
];

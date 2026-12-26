import fs from 'fs';
import path from 'path';
import { DIRTY_DOZEN_SECURITY_TESTS } from '../tests/firestore.rules.test';

/**
 * Verifies firestore.rules, firebase-blueprint.json, and firestore.indexes.json
 * against required security invariants and blueprint synchronization.
 */
function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`[FIRESTORE-VERIFY] FAIL: ${message}`);
  }
}

const root = process.cwd();
const rulesPath = path.join(root, 'firestore.rules');
const blueprintPath = path.join(root, 'firebase-blueprint.json');
const indexesPath = path.join(root, 'firestore.indexes.json');

const rules = fs.readFileSync(rulesPath, 'utf8');
const blueprintRaw = fs.readFileSync(blueprintPath, 'utf8');
const indexesRaw = fs.readFileSync(indexesPath, 'utf8');

const blueprint = JSON.parse(blueprintRaw) as {
  entities: Record<string, { properties: Record<string, unknown>; required?: string[] }>;
  firestore: Record<string, { schema: string }>;
};
const indexes = JSON.parse(indexesRaw) as {
  indexes: Array<{ collectionGroup: string; fields: Array<{ fieldPath: string; order: string }> }>;
};

// 1. Validate global deny-all baseline and core primitives
assert(rules.includes('allow read, write: if false;'), 'Global default-deny rule missing');
assert(rules.includes('function isVerifiedOwner(userId)'), 'isVerifiedOwner helper missing');
assert(rules.includes('function isValidId(id)'), 'isValidId helper missing');
assert(!rules.includes('function userExists('), 'Redundant userExists() lookup should be removed');

// 2. Validate every blueprint collection path has an explicit rules match block & validator
const requiredEntities = ['UserProfile', 'HealthRecord', 'Workout', 'Medication', 'Task', 'ShareGrant', 'Doctor'];
for (const entity of requiredEntities) {
  assert(Boolean(blueprint.entities[entity]), `Missing entity in firebase-blueprint.json: ${entity}`);
}

const requiredRuleMatches = [
  'match /users/{userId}',
  'match /records/{recordId}',
  'match /workouts/{workoutId}',
  'match /medications/{medicationId}',
  'match /tasks/{taskId}',
  'match /shareGrants/{grantId}',
  'match /doctors/{doctorId}',
];
for (const m of requiredRuleMatches) {
  assert(rules.includes(m), `Missing rules block: ${m}`);
}

// 3. Validate anti-elevation and ShareGrant immutability rules
assert(rules.includes("incoming().role == 'user'"), 'User role escalation guard missing on create');
assert(rules.includes("incoming().subscriptionTier == 'free'"), 'Subscription tier guard missing on create');
assert(rules.includes('incoming().tokenHash == existing().tokenHash'), 'ShareGrant tokenHash immutability missing');
assert(rules.includes('incoming().revoked == false'), 'ShareGrant must start unrevoked on create');

// 4. Validate Service Worker privacy hardening
const swPath = path.join(root, 'public', 'sw.js');
const sw = fs.readFileSync(swPath, 'utf8');
assert(sw.includes('CLEAR_PRIVATE_CACHES'), 'Service worker logout purge handler missing');
assert(!sw.includes("'/api/records'"), 'Service worker must not cache private /api/records');
assert(!sw.includes("'/api/medications'"), 'Service worker must not cache private /api/medications');
assert(!sw.includes("'/api/network/messages'"), 'Service worker must not cache private /api/network/messages');
assert(!sw.includes("'/api/patient-memory/'"), 'Service worker must not cache private /api/patient-memory/');

// 5. Validate composite indexes include shareGrants
const hasShareGrantIndex = indexes.indexes.some(
  (idx) =>
    idx.collectionGroup === 'shareGrants' &&
    idx.fields.some((f) => f.fieldPath === 'revoked') &&
    idx.fields.some((f) => f.fieldPath === 'expiresAt')
);
assert(hasShareGrantIndex, 'Missing composite index for shareGrants (revoked + expiresAt)');

// 6. Validate adversarial negative matrix is loaded & intact
assert(DIRTY_DOZEN_SECURITY_TESTS.length >= 12, 'Expected at least 12 Dirty Dozen security test cases');

console.log(
  `[FIRESTORE-VERIFY] PASS: Verified ${requiredEntities.length} blueprint entities, ${requiredRuleMatches.length} rules blocks, ${indexes.indexes.length} composite indexes, ${DIRTY_DOZEN_SECURITY_TESTS.length} adversarial matrix cases, and Service Worker privacy guards.`
);

import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

import { isGuestAllowed, serviceAccessConfig } from '../src/config/serviceAccessConfig.js';
import {
  GUEST_COOKIE_NAME,
  parseCookies,
  generateSessionToken,
  hashSessionToken,
  createGuestIdentityAndSession,
  validateGuestCookie,
  inMemoryIdentities
} from '../src/services/identityService.js';
import {
  addFamilyMember,
  resolveFamilyMemberForUser,
  findEligibleFamilyRecordsForUser,
  linkEligibleFamilyRecordsToUser,
  createFamilyInvitation,
  acceptFamilyInvitation,
  getDashboardSummary
} from '../src/controllers/familyController.js';
import { resolveIdentity } from '../src/middleware/identityMiddleware.js';
import { sanitizeInternalRedirect } from '../../client/src/config/serviceAccessConfig.js';
import {
  generateDoctorUsername,
  formatDobPassword,
  resolveInitialTemporaryPassword
} from '../src/services/accountProvisioningService.js';
import { register as registerController } from '../src/controllers/authController.js';
import { requirePermission, requirePasswordChanged } from '../src/middleware/auth.js';
import { PERMISSIONS, ROLES } from '../src/permissions/rbac.js';

const JWT_SECRET = process.env.JWT_SECRET || 'brahm_shakti_hospital_jwt_secret_key_2026_secured';

function createMockRes() {
  const cookies = {};
  let statusCode = 200;
  let jsonBody = null;
  return {
    cookies,
    get statusCode() {
      return statusCode;
    },
    get jsonBody() {
      return jsonBody;
    },
    cookie(name, val, opts) {
      cookies[name] = { val, opts };
    },
    clearCookie(name) {
      delete cookies[name];
    },
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      jsonBody = body;
      return this;
    }
  };
}

test('serviceAccessConfig enforces blood/pharmacy guest access and blocks appointment guest access', () => {
  assert.equal(serviceAccessConfig.blood.guestAllowed, true);
  assert.equal(serviceAccessConfig.pharmacy.guestAllowed, true);
  assert.equal(serviceAccessConfig.appointment.guestAllowed, false);

  assert.equal(isGuestAllowed('blood', 'blood_request'), true);
  assert.equal(isGuestAllowed('pharmacy', 'pharmacy_order'), true);
  assert.equal(isGuestAllowed('appointment', 'book'), false);
  assert.equal(isGuestAllowed('unknown_service'), false);
});

test('parseCookies, generateSessionToken, and hashSessionToken behave deterministically', () => {
  const raw = generateSessionToken();
  assert.equal(raw.length, 64);
  const hash1 = hashSessionToken(raw);
  const hash2 = hashSessionToken(raw);
  assert.equal(hash1, hash2);
  assert.notEqual(hash1, raw);

  const parsed = parseCookies(`foo=bar; ${GUEST_COOKIE_NAME}=${encodeURIComponent(raw)}; theme=light`);
  assert.equal(parsed[GUEST_COOKIE_NAME], raw);
  assert.equal(parsed.foo, 'bar');
});

test('guest session creation sets HTTP-only cookie and validateGuestCookie rejects tampered tokens', async () => {
  const res = createMockRes();
  const { identity } = await createGuestIdentityAndSession(res);

  assert.ok(identity._id);
  assert.equal(identity.type, 'GUEST');
  assert.ok(res.cookies[GUEST_COOKIE_NAME]);
  assert.equal(res.cookies[GUEST_COOKIE_NAME].opts.httpOnly, true);

  const rawToken = res.cookies[GUEST_COOKIE_NAME].val;
  const validReq = { headers: { cookie: `${GUEST_COOKIE_NAME}=${rawToken}` } };
  const validated = await validateGuestCookie(validReq);
  assert.ok(validated);
  assert.equal(validated.identity._id, identity._id);

  const tamperedReq = { headers: { cookie: `${GUEST_COOKIE_NAME}=invalid_tampered_token` } };
  const rejected = await validateGuestCookie(tamperedReq);
  assert.equal(rejected, null);
});

test('resolveIdentity never downgrades invalid Bearer token to guest', async () => {
  const middleware = resolveIdentity({ service: 'blood', operation: 'blood_request', createIfMissing: true });
  const req = {
    headers: { authorization: 'Bearer invalid.jwt.token' }
  };
  const res = createMockRes();
  let nextCalled = false;

  await middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.jsonBody.success, false);
});

test('resolveIdentity authenticates valid Bearer JWT as REGISTERED identity', async () => {
  const token = jwt.sign(
    { id: 'user_test_123', role: 'patient', email: 'patient@example.com', name: 'Test Patient' },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
  const middleware = resolveIdentity({ service: 'blood', operation: 'blood_request', createIfMissing: true });
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = createMockRes();
  let nextCalled = false;

  await middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.identityMode, 'REGISTERED');
  assert.equal(req.identity.type, 'REGISTERED');
  assert.equal(req.user.email, 'patient@example.com');
});

test('resolveIdentity blocks unauthenticated access to appointment service', async () => {
  const middleware = resolveIdentity({ service: 'appointment', operation: 'book', createIfMissing: true });
  const req = { headers: {} };
  const res = createMockRes();
  let nextCalled = false;

  await middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test('resolveIdentity creates and reuses guest session cookie for allowed service', async () => {
  const middleware = resolveIdentity({ service: 'pharmacy', operation: 'pharmacy_order', createIfMissing: true });
  const req1 = { headers: {} };
  const res1 = createMockRes();
  let next1 = false;

  await middleware(req1, res1, () => {
    next1 = true;
  });

  assert.equal(next1, true);
  assert.equal(req1.identityMode, 'GUEST');
  const cookieVal = res1.cookies[GUEST_COOKIE_NAME]?.val;
  assert.ok(cookieVal);

  const req2 = { headers: { cookie: `${GUEST_COOKIE_NAME}=${cookieVal}` } };
  const res2 = createMockRes();
  let next2 = false;

  await middleware(req2, res2, () => {
    next2 = true;
  });

  assert.equal(next2, true);
  assert.equal(req2.identityMode, 'GUEST');
  assert.equal(req2.identity._id, req1.identity._id);
});

test('sanitizeInternalRedirect blocks open redirects and allows approved internal paths', () => {
  assert.equal(sanitizeInternalRedirect('/blood-bank/request'), '/blood-bank/request');
  assert.equal(
    sanitizeInternalRedirect('/pharmacy/medicines?checkout=resume'),
    '/pharmacy/medicines?checkout=resume'
  );
  assert.equal(sanitizeInternalRedirect('/bookappointment'), '/bookappointment');

  assert.equal(sanitizeInternalRedirect('https://evil.com/phish'), '/patient/dashboard');
  assert.equal(sanitizeInternalRedirect('//evil.com'), '/patient/dashboard');
  assert.equal(sanitizeInternalRedirect('javascript:alert(1)'), '/patient/dashboard');
  assert.equal(sanitizeInternalRedirect('/\\evil.com'), '/patient/dashboard');
  assert.equal(sanitizeInternalRedirect('/admin/secret'), '/patient/dashboard');
});

test('family member creation assigns centralized guest identity and enforces ownership', async () => {
  const req = {
    user: { id: 'owner_user_1', email: 'owner@example.com', name: 'Owner User', role: 'patient' },
    body: {
      name: 'Ramesh Patel',
      relationship: 'Father',
      phone: '9876543210',
      email: 'ramesh.patel@example.com',
      bloodGroup: 'B+',
      age: 62,
      gender: 'Male'
    }
  };
  const res = createMockRes();
  await addFamilyMember(req, res);

  assert.equal(res.statusCode, 201);
  assert.equal(res.jsonBody.success, true);
  const member = res.jsonBody.data;
  assert.ok(member._id);
  assert.ok(member.memberIdentityId);

  const memberIdentity = inMemoryIdentities.get(String(member.memberIdentityId));
  assert.equal(memberIdentity.type, 'GUEST');
  assert.equal(memberIdentity.userId, null);

  // Owner can resolve member for on-behalf request
  const resolved = await resolveFamilyMemberForUser('owner_user_1', member._id);
  assert.ok(resolved);
  assert.equal(resolved.patientIdentityId, member.memberIdentityId);
  assert.equal(resolved.requestedForName, 'Ramesh Patel');

  // Unrelated user cannot resolve another user's family member (IDOR protection)
  const blocked = await resolveFamilyMemberForUser('other_user_999', member._id);
  assert.equal(blocked, null);

  // When Ramesh later registers an individual account, his guest identity links cleanly
  const newIndividualUser = {
    id: 'ramesh_user_2',
    email: 'ramesh.patel@example.com',
    phone: '9876543210',
    role: 'patient'
  };
  const eligible = await findEligibleFamilyRecordsForUser(newIndividualUser);
  assert.equal(eligible.length, 1);

  const linkRes = await linkEligibleFamilyRecordsToUser(newIndividualUser);
  assert.equal(linkRes.linkedMembers, 1);

  const updatedIdentity = inMemoryIdentities.get(String(member.memberIdentityId));
  assert.equal(updatedIdentity.type, 'LINKED');
  assert.equal(updatedIdentity.userId, 'ramesh_user_2');

  // Repeated linking attempt is idempotent and does not double-link
  const repeatLink = await linkEligibleFamilyRecordsToUser(newIndividualUser);
  assert.equal(repeatLink.linkedMembers, 0);
});

test('family invitation token is single-use and connects dependent profile to independent account', async () => {
  const addReq = {
    user: { id: 'caregiver_10', email: 'caregiver@example.com', name: 'Dev Patel', role: 'patient' },
    body: {
      name: 'Sunita Patel',
      relationship: 'Mother',
      bloodGroup: 'O+'
    }
  };
  const addRes = createMockRes();
  await addFamilyMember(addReq, addRes);
  const member = addRes.jsonBody.data;
  assert.equal(member.relationshipStatus, 'MANAGED');

  const invReq = {
    user: { id: 'caregiver_10' },
    params: { id: member._id },
    body: {}
  };
  const invRes = createMockRes();
  await createFamilyInvitation(invReq, invRes);
  assert.equal(invRes.statusCode, 201);
  const token = invRes.jsonBody.data.invitationToken;
  assert.ok(token.startsWith('BSH-FAM-'));

  const acceptReq = {
    user: { id: 'mother_user_20' },
    body: { invitationToken: token }
  };
  const acceptRes = createMockRes();
  await acceptFamilyInvitation(acceptReq, acceptRes);
  assert.equal(acceptRes.statusCode, 200);
  assert.equal(inMemoryIdentities.get(String(member.memberIdentityId)).userId, 'mother_user_20');

  // Replay attempt must be rejected
  const replayRes = createMockRes();
  await acceptFamilyInvitation(acceptReq, replayRes);
  assert.equal(replayRes.statusCode, 400);
});

test('getDashboardSummary returns structured real counts without hardcoded fake stats', async () => {
  const req = {
    user: { id: 'caregiver_10', email: 'caregiver@example.com', name: 'Dev Patel', role: 'patient' },
    query: { context: 'all' }
  };
  const res = createMockRes();
  await getDashboardSummary(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.jsonBody.success, true);
  assert.ok(res.jsonBody.data.counts.family.total >= 1);
  assert.equal(typeof res.jsonBody.data.counts.appointments.total, 'number');
});

test('generateDoctorUsername normalizes doctor names and resolves collisions deterministically', () => {
  const taken = new Set();
  assert.equal(generateDoctorUsername('Dr. Rahul Sharma', taken), 'rahulsharma@gmail.com');
  assert.equal(generateDoctorUsername('Dr. Priya Patel', taken), 'priyapatel@gmail.com');
  assert.equal(generateDoctorUsername('Dr. Amit Kumar Shah', taken), 'amitkumarshah@gmail.com');
  // Collision handling
  assert.equal(generateDoctorUsername('Dr. Rahul Sharma', taken), 'rahulsharma2@gmail.com');
  assert.equal(generateDoctorUsername('Dr. Rahul Sharma', taken), 'rahulsharma3@gmail.com');
});

test('formatDobPassword and resolveInitialTemporaryPassword enforce environment credential policy', () => {
  assert.equal(formatDobPassword('1985-08-15'), '15081985');
  assert.equal(formatDobPassword('1990-01-09'), '09011990');
  assert.equal(formatDobPassword('06/10/1988'), '06101988');
  assert.equal(formatDobPassword('invalid-dob'), null);

  const prevEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'development';
    const devSeed = resolveInitialTemporaryPassword({ mode: 'seed_existing' });
    assert.equal(devSeed.policy, 'development_seed_default');
    assert.equal(devSeed.password, '06102006');

    const devDob = resolveInitialTemporaryPassword({ mode: 'admin_create', birthdate: '1988-10-06' });
    assert.equal(devDob.policy, 'development_dob_ddmmyyyy');
    assert.equal(devDob.password, '06101988');

    process.env.NODE_ENV = 'production';
    const prodSeed = resolveInitialTemporaryPassword({ mode: 'seed_existing' });
    assert.equal(prodSeed.policy, 'csprng_temporary');
    assert.notEqual(prodSeed.password, '06102006');

    const prodDob = resolveInitialTemporaryPassword({ mode: 'admin_create', birthdate: '1988-10-06' });
    assert.equal(prodDob.policy, 'csprng_temporary');
    assert.notEqual(prodDob.password, '06101988');
  } finally {
    process.env.NODE_ENV = prevEnv;
  }
});

test('public register rejects privileged role escalation attempts', async () => {
  for (const badRole of ['admin', 'superadmin', 'doctor', 'staff']) {
    const req = {
      body: {
        name: 'Attacker',
        email: `attacker_${badRole}@example.com`,
        password: 'Password@123',
        role: badRole
      }
    };
    const res = createMockRes();
    await registerController(req, res);
    assert.equal(res.statusCode, 403);
    assert.equal(res.jsonBody.success, false);
  }
});

test('requirePasswordChanged and requirePermission enforce RBAC and first-login password change', () => {
  const tempUserReq = {
    user: { role: ROLES.DOCTOR, mustChangePassword: true, permissions: [] }
  };
  const res1 = createMockRes();
  let next1 = false;
  requirePasswordChanged(tempUserReq, res1, () => {
    next1 = true;
  });
  assert.equal(next1, false);
  assert.equal(res1.statusCode, 403);
  assert.equal(res1.jsonBody.code, 'MUST_CHANGE_PASSWORD');

  const doctorReq = {
    user: { role: ROLES.DOCTOR, mustChangePassword: false }
  };
  const res2 = createMockRes();
  let next2 = false;
  requirePermission(PERMISSIONS.ADMINS_CREATE)(doctorReq, res2, () => {
    next2 = true;
  });
  assert.equal(next2, false);
  assert.equal(res2.statusCode, 403);
});

import crypto from 'crypto';
import User from '../models/User.js';
import Doctor from '../models/Doctor.js';
import AuditLog from '../models/AuditLog.js';
import { isMongoConnected } from '../config/db.js';
import { doctorsData } from '../data/seedData.js';
import { DEFAULT_ROLE_PERMISSIONS, ROLES } from '../permissions/rbac.js';

/**
 * Generates normalized internal login username `<doctorname>@gmail.com`
 * from the doctor's actual name, resolving collisions deterministically.
 * Note: This is an internal login identifier and is NEVER marked as verified email.
 */
export const generateDoctorUsername = (doctorName = '', existingSet = new Set()) => {
  const withoutTitles = String(doctorName || '')
    .replace(/\b(dr|prof|mr|mrs|ms|miss|shri|smt)\.?\b/gi, ' ')
    .trim();

  const normalized = withoutTitles.toLowerCase().replace(/[^a-z0-9]/g, '');
  const base = normalized || 'doctor';

  let candidate = `${base}@gmail.com`;
  let suffix = 2;
  while (existingSet.has(candidate)) {
    candidate = `${base}${suffix}@gmail.com`;
    suffix += 1;
  }
  existingSet.add(candidate);
  return candidate;
};

/**
 * Formats a verified date of birth (`YYYY-MM-DD`, `DD/MM/YYYY`, or `DD-MM-YYYY`)
 * into `DDMMYYYY` with leading zeros, avoiding Date timezone shifts.
 */
export const formatDobPassword = (birthdate = '') => {
  const raw = String(birthdate || '').trim();
  if (!raw) return null;

  let year;
  let month;
  let day;

  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dmyMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (dmyMatch) {
    day = Number(dmyMatch[1]);
    month = Number(dmyMatch[2]);
    year = Number(dmyMatch[3]);
  } else {
    return null;
  }

  if (year < 1925 || year > 2015 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  return `${String(day).padStart(2, '0')}${String(month).padStart(2, '0')}${String(year)}`;
};

/**
 * Resolves initial temporary password according to deployment environment policy.
 * Development-only conventions (`06102006` for existing doctors, `DDMMYYYY` for DOB)
 * are strictly blocked in production.
 */
export const resolveInitialTemporaryPassword = ({ mode = 'admin_create', birthdate = '' } = {}) => {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction && mode === 'seed_existing') {
    return {
      password: process.env.SEED_DOCTOR_DEFAULT_PASSWORD || '06102006',
      policy: 'development_seed_default'
    };
  }

  if (!isProduction && mode === 'admin_create' && birthdate) {
    const dobPw = formatDobPassword(birthdate);
    if (dobPw) {
      return {
        password: dobPw,
        policy: 'development_dob_ddmmyyyy'
      };
    }
  }

  // Production or missing/unverified DOB: CSPRNG temporary password
  return {
    password: crypto.randomBytes(12).toString('base64url'),
    policy: 'csprng_temporary'
  };
};

/**
 * Idempotent provisioning for all existing doctors in the hospital database.
 * - Preserves all existing Doctor profiles without creating duplicates.
 * - Skips doctors that already have linked User accounts.
 * - Never resets existing account passwords.
 */
export const provisionExistingDoctorAccounts = async ({ dryRun = false } = {}) => {
  const report = {
    totalDoctors: 0,
    created: 0,
    skipped: 0,
    conflicts: 0,
    failed: 0,
    details: []
  };

  if (!isMongoConnected) {
    throw new Error('MongoDB connection is required to provision doctor accounts.');
  }

  // Ensure existing seedData doctors exist in Doctor collection without duplicating
  const existingCount = await Doctor.countDocuments();
  if (existingCount === 0 && !dryRun) {
    for (const seedDoc of doctorsData) {
      await Doctor.updateOne(
        { id: seedDoc.id },
        { $setOnInsert: seedDoc },
        { upsert: true }
      );
    }
  }

  const doctors = existingCount > 0 ? await Doctor.find({}).sort({ name: 1 }) : doctorsData;
  report.totalDoctors = doctors.length;

  const existingUsers = await User.find({}).select('email username role doctorId doctorProfileId');
  const takenIdentifiers = new Set();
  for (const u of existingUsers) {
    if (u.email) takenIdentifiers.add(u.email.toLowerCase());
    if (u.username) takenIdentifiers.add(u.username.toLowerCase());
  }

  for (const doc of doctors) {
    try {
      const existingLinked = existingUsers.find(
        (u) =>
          (doc._id && u.doctorProfileId && String(u.doctorProfileId) === String(doc._id)) ||
          (doc.id && u.doctorId && u.doctorId === doc.id) ||
          (doc.userId && String(u._id) === String(doc.userId))
      );

      if (existingLinked) {
        report.skipped += 1;
        report.details.push({
          doctorId: doc.id,
          name: doc.name,
          status: 'skipped',
          username: existingLinked.username || existingLinked.email
        });
        continue;
      }

      const username = generateDoctorUsername(doc.name, takenIdentifiers);
      const { password, policy } = resolveInitialTemporaryPassword({ mode: 'seed_existing' });

      if (dryRun) {
        report.created += 1;
        report.details.push({
          doctorId: doc.id,
          name: doc.name,
          status: 'dry_run_would_create',
          username,
          policy
        });
        continue;
      }

      const createdUser = await User.create({
        name: doc.name,
        email: username,
        username,
        emailVerified: false,
        password, // hashed automatically by User pre-save hook
        role: ROLES.DOCTOR,
        permissions: DEFAULT_ROLE_PERMISSIONS[ROLES.DOCTOR],
        departmentId: doc.departmentId || '',
        doctorId: doc.id,
        doctorProfileId: doc._id || null,
        phone: doc.phone || '',
        avatar: doc.image || '',
        status: doc.isActive === false ? 'inactive' : 'active',
        mustChangePassword: true,
        temporaryCredentialExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      });

      if (doc._id) {
        await Doctor.updateOne({ _id: doc._id, userId: null }, { $set: { userId: createdUser._id } });
      }

      await AuditLog.create({
        action: 'DOCTOR_ACCOUNT_PROVISIONED',
        actorId: 'system:seedDoctorAccounts',
        actorRole: 'system',
        targetId: String(createdUser._id),
        details: `Provisioned doctor account (${username}) linked to profile ${doc.id} using ${policy}`
      });

      report.created += 1;
      report.details.push({
        doctorId: doc.id,
        name: doc.name,
        status: 'created',
        username,
        policy
      });
    } catch (err) {
      if (err?.code === 11000) {
        report.conflicts += 1;
        report.details.push({ doctorId: doc.id, name: doc.name, status: 'conflict', error: err.message });
      } else {
        report.failed += 1;
        report.details.push({ doctorId: doc.id, name: doc.name, status: 'failed', error: err.message });
      }
    }
  }

  return report;
};

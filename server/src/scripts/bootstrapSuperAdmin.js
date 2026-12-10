import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB, isMongoConnected } from '../config/db.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { DEFAULT_ROLE_PERMISSIONS, ROLES } from '../permissions/rbac.js';

async function run() {
  const email = String(process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.SUPER_ADMIN_PASSWORD || '');
  const name = String(process.env.SUPER_ADMIN_NAME || 'Hospital Super Administrator').trim();

  if (!email || !password || password.length < 8) {
    console.error(
      'Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD (min 8 chars) in environment before running bootstrapSuperAdmin.'
    );
    process.exit(1);
  }

  await connectDB();
  if (!isMongoConnected) {
    console.error('MongoDB connection required for Super Admin bootstrap.');
    process.exit(1);
  }

  const existingSuperAdmin = await User.findOne({ role: ROLES.SUPER_ADMIN });
  if (existingSuperAdmin) {
    console.log(`Super Admin already exists (${existingSuperAdmin.email}). Skipping without changes.`);
    await mongoose.disconnect().catch(() => null);
    return;
  }

  const created = await User.create({
    name,
    email,
    username: email,
    emailVerified: true,
    password,
    role: ROLES.SUPER_ADMIN,
    permissions: DEFAULT_ROLE_PERMISSIONS[ROLES.SUPER_ADMIN],
    status: 'active',
    mustChangePassword: process.env.SUPER_ADMIN_MUST_CHANGE_PASSWORD === 'true'
  });

  await AuditLog.create({
    action: 'SUPER_ADMIN_BOOTSTRAPPED',
    actorId: 'cli:bootstrapSuperAdmin',
    actorRole: 'system',
    targetId: String(created._id),
    details: `Initialized primary Super Admin account (${created.email})`
  });

  console.log(`Super Admin initialized successfully (${created.email}).`);
  await mongoose.disconnect().catch(() => null);
}

run().catch((err) => {
  console.error('Super Admin bootstrap failed:', err.message);
  process.exit(1);
});

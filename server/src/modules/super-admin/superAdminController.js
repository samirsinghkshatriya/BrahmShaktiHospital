import crypto from 'crypto';
import User from '../../models/User.js';
import Patient from '../../models/Patient.js';
import FamilyMember from '../../models/FamilyMember.js';
import Identity from '../../models/Identity.js';
import AuditLog from '../../models/AuditLog.js';
import { isMongoConnected } from '../../config/db.js';
import {
  DEFAULT_ROLE_PERMISSIONS,
  INTERNAL_ROLES,
  PERMISSIONS,
  ROLES,
  STAFF_ROLES
} from '../../permissions/rbac.js';

export const getSuperAdminSummary = async (req, res, next) => {
  try {
    if (!isMongoConnected) {
      return res.status(200).json({
        success: true,
        data: {
          activeAdmins: 1,
          activeDoctors: 1,
          activeStaff: 3,
          registeredPatients: 1,
          canonicalPatientProfiles: 0,
          managedFamilyProfiles: 0,
          guestIdentities: 0,
          linkedGuestIdentities: 0,
          auditLogsCount: 0
        }
      });
    }

    const [
      activeAdmins,
      activeDoctors,
      activeStaff,
      registeredPatients,
      canonicalPatientProfiles,
      managedFamilyProfiles,
      guestIdentities,
      linkedGuestIdentities,
      auditLogsCount
    ] = await Promise.all([
      User.countDocuments({ role: ROLES.ADMIN, status: 'active' }),
      User.countDocuments({ role: ROLES.DOCTOR, status: 'active' }),
      User.countDocuments({ role: { $in: STAFF_ROLES }, status: 'active' }),
      User.countDocuments({ role: ROLES.PATIENT, status: 'active' }),
      Patient.countDocuments({}),
      FamilyMember.countDocuments({ relationshipStatus: { $in: ['MANAGED', 'PENDING_INVITATION'] } }),
      Identity.countDocuments({ type: 'GUEST' }),
      Identity.countDocuments({ type: 'LINKED' }),
      AuditLog.countDocuments({})
    ]);

    return res.status(200).json({
      success: true,
      data: {
        activeAdmins,
        activeDoctors,
        activeStaff,
        registeredPatients,
        canonicalPatientProfiles,
        managedFamilyProfiles,
        guestIdentities,
        linkedGuestIdentities,
        auditLogsCount
      }
    });
  } catch (err) {
    next(err);
  }
};

export const listInternalUsers = async (req, res, next) => {
  try {
    if (!isMongoConnected) {
      return res.status(200).json({ success: true, data: [] });
    }
    const { role } = req.query;
    const filter = { role: { $in: INTERNAL_ROLES } };
    if (role && INTERNAL_ROLES.includes(role)) {
      filter.role = role;
    }

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, data: users });
  } catch (err) {
    next(err);
  }
};

export const createAdminAccount = async (req, res, next) => {
  try {
    const { name, email, phone = '', permissions = [], departmentId = '' } = req.body || {};
    if (!name || !email) {
      return res.status(400).json({ success: false, message: 'Name and email are required.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ $or: [{ email: cleanEmail }, { username: cleanEmail }] });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email/username already exists.' });
    }

    const tempPassword =
      process.env.NODE_ENV !== 'production' && req.body?.initialPassword
        ? String(req.body.initialPassword)
        : crypto.randomBytes(12).toString('base64url');

    const safePerms = Array.isArray(permissions) && permissions.length > 0
      ? permissions
      : DEFAULT_ROLE_PERMISSIONS[ROLES.ADMIN];

    const created = await User.create({
      name: String(name).trim(),
      email: cleanEmail,
      username: cleanEmail,
      emailVerified: false,
      password: tempPassword,
      role: ROLES.ADMIN,
      permissions: safePerms,
      departmentId: String(departmentId || ''),
      phone: String(phone || ''),
      status: 'active',
      mustChangePassword: true,
      temporaryCredentialExpiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      createdByUserId: req.user._id || req.user.id
    });

    await AuditLog.create({
      action: 'ADMIN_ACCOUNT_CREATED',
      actorId: String(req.user._id || req.user.id),
      actorRole: req.user.role,
      targetId: String(created._id),
      details: `Provisioned Admin account (${cleanEmail})`
    });

    const userObj = created.toObject();
    delete userObj.password;

    return res.status(201).json({
      success: true,
      message: 'Admin account created with mandatory first-login password change.',
      data: userObj,
      temporaryPassword: tempPassword
    });
  } catch (err) {
    next(err);
  }
};

export const updateInternalUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    if (!['active', 'inactive', 'suspended'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    if (String(id) === String(req.user._id || req.user.id) && status !== 'active') {
      return res.status(400).json({ success: false, message: 'You cannot deactivate your own active Super Admin session.' });
    }

    const updated = await User.findByIdAndUpdate(
      id,
      {
        $set: {
          status,
          deactivatedAt: status === 'active' ? null : new Date()
        }
      },
      { new: true }
    ).select('-password');

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    await AuditLog.create({
      action: status === 'active' ? 'ACCOUNT_ACTIVATED' : 'ACCOUNT_DEACTIVATED',
      actorId: String(req.user._id || req.user.id),
      actorRole: req.user.role,
      targetId: String(updated._id),
      details: `Updated ${updated.role} account (${updated.email}) status to ${status}`
    });

    return res.status(200).json({ success: true, message: `Account marked ${status}.`, data: updated });
  } catch (err) {
    next(err);
  }
};

export const updateInternalUserPermissions = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { permissions, departmentId } = req.body || {};

    const updates = {};
    if (Array.isArray(permissions)) {
      const validSet = new Set(Object.values(PERMISSIONS));
      updates.permissions = permissions.filter((p) => validSet.has(p));
    }
    if (typeof departmentId === 'string') {
      updates.departmentId = departmentId.trim();
    }

    const updated = await User.findByIdAndUpdate(id, { $set: updates }, { new: true }).select('-password');
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    await AuditLog.create({
      action: 'PERMISSIONS_UPDATED',
      actorId: String(req.user._id || req.user.id),
      actorRole: req.user.role,
      targetId: String(updated._id),
      details: `Updated permissions/department for ${updated.email}`
    });

    return res.status(200).json({ success: true, message: 'Permissions updated.', data: updated });
  } catch (err) {
    next(err);
  }
};

export const resetInternalUserPassword = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    const tempPassword = crypto.randomBytes(12).toString('base64url');
    user.password = tempPassword;
    user.mustChangePassword = true;
    user.passwordChangedAt = new Date();
    user.temporaryCredentialExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await user.save();

    await AuditLog.create({
      action: 'PASSWORD_RESET_INITIATED',
      actorId: String(req.user._id || req.user.id),
      actorRole: req.user.role,
      targetId: String(user._id),
      details: `Issued temporary password reset for ${user.email}`
    });

    return res.status(200).json({
      success: true,
      message: 'Temporary password issued. User must change password on next login.',
      temporaryPassword: tempPassword
    });
  } catch (err) {
    next(err);
  }
};

export const getAuditLogs = async (req, res, next) => {
  try {
    if (!isMongoConnected) {
      return res.status(200).json({ success: true, data: [] });
    }
    const limit = Math.min(100, Number(req.query.limit) || 50);
    const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(limit);
    return res.status(200).json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
};

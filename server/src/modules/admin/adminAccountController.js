import crypto from 'crypto';
import User from '../../models/User.js';
import Doctor from '../../models/Doctor.js';
import Appointment from '../../models/Appointment.js';
import BloodRequest from '../../models/BloodRequest.js';
import { Enquiry } from '../../models/Enquiry.js';
import Billing from '../../models/Billing.js';
import AuditLog from '../../models/AuditLog.js';
import { isMongoConnected } from '../../config/db.js';
import { doctorsData } from '../../data/seedData.js';
import {
  DEFAULT_ROLE_PERMISSIONS,
  ROLES,
  STAFF_CATEGORY_PERMISSIONS,
  STAFF_ROLES
} from '../../permissions/rbac.js';
import {
  generateDoctorUsername,
  provisionExistingDoctorAccounts,
  resolveInitialTemporaryPassword
} from '../../services/accountProvisioningService.js';

export const getAdminOperationsSummary = async (req, res, next) => {
  try {
    if (!isMongoConnected) {
      return res.status(200).json({
        success: true,
        data: {
          totalDoctors: doctorsData.length,
          activeDoctors: doctorsData.filter((d) => d.isActive !== false).length,
          totalStaff: 0,
          todayAppointments: 0,
          upcomingAppointments: 0,
          completedAppointments: 0,
          registeredPatients: 0,
          guestTransactions: 0,
          pendingBloodRequests: 0,
          activePharmacyOrders: 0,
          totalPaidRevenue: 0
        }
      });
    }

    const todayStr = new Date().toISOString().split('T')[0];

    const [
      totalDoctors,
      activeDoctors,
      totalStaff,
      todayAppointments,
      upcomingAppointments,
      completedAppointments,
      registeredPatients,
      guestBlood,
      guestPharmacy,
      pendingBloodRequests,
      activePharmacyOrders,
      paidBills
    ] = await Promise.all([
      Doctor.countDocuments({}),
      Doctor.countDocuments({ isActive: { $ne: false } }),
      User.countDocuments({ role: { $in: STAFF_ROLES }, status: 'active' }),
      Appointment.countDocuments({ date: todayStr, status: { $in: ['Pending', 'Confirmed'] } }),
      Appointment.countDocuments({ date: { $gte: todayStr }, status: { $in: ['Pending', 'Confirmed'] } }),
      Appointment.countDocuments({ status: 'Completed' }),
      User.countDocuments({ role: ROLES.PATIENT }),
      BloodRequest.countDocuments({ isGuest: true }),
      Enquiry.countDocuments({ isGuest: true, type: { $in: ['pharmacy_order', 'pharmacy_prescription'] } }),
      BloodRequest.countDocuments({ status: { $in: ['Submitted', 'Under Review'] } }),
      Enquiry.countDocuments({
        type: { $in: ['pharmacy_order', 'pharmacy_prescription'] },
        status: { $nin: ['resolved', 'closed'] }
      }),
      Billing.find({ paymentStatus: 'Paid' }).select('totalAmount paidAmount')
    ]);

    const totalPaidRevenue = paidBills.reduce(
      (sum, b) => sum + Number(b.totalAmount || b.paidAmount || 0),
      0
    );

    return res.status(200).json({
      success: true,
      data: {
        totalDoctors,
        activeDoctors,
        totalStaff,
        todayAppointments,
        upcomingAppointments,
        completedAppointments,
        registeredPatients,
        guestTransactions: guestBlood + guestPharmacy,
        pendingBloodRequests,
        activePharmacyOrders,
        totalPaidRevenue
      }
    });
  } catch (err) {
    next(err);
  }
};

export const listDoctorsWithAccounts = async (req, res, next) => {
  try {
    if (!isMongoConnected) {
      return res.status(200).json({
        success: true,
        data: doctorsData.map((d) => ({
          ...d,
          account: null,
          suggestedUsername: generateDoctorUsername(d.name, new Set())
        }))
      });
    }

    const [doctors, doctorUsers] = await Promise.all([
      Doctor.find({}).sort({ name: 1 }),
      User.find({ role: ROLES.DOCTOR }).select('-password')
    ]);

    const sourceDoctors = doctors.length > 0 ? doctors : doctorsData;
    const taken = new Set(doctorUsers.map((u) => (u.username || u.email).toLowerCase()));

    const enriched = sourceDoctors.map((doc) => {
      const plain = doc.toObject ? doc.toObject() : { ...doc };
      const linkedAccount = doctorUsers.find(
        (u) =>
          (plain._id && u.doctorProfileId && String(u.doctorProfileId) === String(plain._id)) ||
          (plain.id && u.doctorId === plain.id) ||
          (plain.userId && String(u._id) === String(plain.userId))
      );
      return {
        ...plain,
        account: linkedAccount || null,
        suggestedUsername: linkedAccount
          ? linkedAccount.username || linkedAccount.email
          : generateDoctorUsername(plain.name, new Set(taken))
      };
    });

    return res.status(200).json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
};

export const previewDoctorUsername = async (req, res) => {
  const { name = '' } = req.query;
  const existingUsers = isMongoConnected
    ? await User.find({}).select('email username')
    : [];
  const taken = new Set();
  for (const u of existingUsers) {
    if (u.email) taken.add(u.email.toLowerCase());
    if (u.username) taken.add(u.username.toLowerCase());
  }
  const username = generateDoctorUsername(String(name), taken);
  return res.status(200).json({ success: true, username });
};

export const createDoctorAccountForProfile = async (req, res, next) => {
  try {
    const {
      existingDoctorId,
      name,
      departmentId,
      departmentName,
      qualification = 'MBBS, MD',
      designation = 'Consultant',
      experienceYears = 5,
      opdSchedule = 'Mon-Sat, 10:00 AM - 02:00 PM',
      consultationFee = 800,
      birthdate = '',
      phone = '',
      verifiedEmail = '',
      image = '',
      customUsername = ''
    } = req.body || {};

    if (!isMongoConnected) {
      return res.status(503).json({ success: false, message: 'Database connection required.' });
    }

    let doctorProfile = null;
    if (existingDoctorId) {
      doctorProfile = await Doctor.findOne({
        $or: [
          ...( /^[0-9a-fA-F]{24}$/.test(String(existingDoctorId)) ? [{ _id: existingDoctorId }] : []),
          { id: existingDoctorId }
        ]
      });
      if (!doctorProfile) {
        return res.status(404).json({ success: false, message: 'Existing Doctor profile not found.' });
      }
      if (birthdate && !doctorProfile.birthdate) {
        doctorProfile.birthdate = String(birthdate).trim();
        await doctorProfile.save();
      }
    } else {
      if (!name || !departmentId || !departmentName) {
        return res.status(400).json({
          success: false,
          message: 'Doctor name, departmentId, and departmentName are required.'
        });
      }
      const docSlug = `doc-${String(departmentId).slice(0, 4)}-${Date.now().toString().slice(-4)}`;
      doctorProfile = await Doctor.create({
        id: docSlug,
        name: String(name).trim(),
        phone: String(phone || ''),
        email: String(verifiedEmail || ''),
        qualification,
        designation,
        departmentId,
        departmentName,
        experienceYears: Number(experienceYears) || 5,
        consultationFee: Number(consultationFee) || 800,
        opdSchedule,
        birthdate: String(birthdate || '').trim(),
        image: image || ''
      });
    }

    // Prevent duplicate login accounts for the same Doctor profile
    const existingAcct = await User.findOne({
      $or: [{ doctorProfileId: doctorProfile._id }, { doctorId: doctorProfile.id }]
    });
    if (existingAcct) {
      return res.status(409).json({
        success: false,
        message: 'A login account already exists for this Doctor profile.'
      });
    }

    const allUsers = await User.find({}).select('email username');
    const taken = new Set();
    for (const u of allUsers) {
      if (u.email) taken.add(u.email.toLowerCase());
      if (u.username) taken.add(u.username.toLowerCase());
    }

    const username = customUsername
      ? String(customUsername).trim().toLowerCase()
      : generateDoctorUsername(doctorProfile.name, taken);

    if (taken.has(username)) {
      return res.status(409).json({ success: false, message: `Username ${username} is already taken.` });
    }

    const { password, policy } = resolveInitialTemporaryPassword({
      mode: 'admin_create',
      birthdate: doctorProfile.birthdate || birthdate
    });

    const user = await User.create({
      name: doctorProfile.name,
      email: username,
      username,
      emailVerified: false,
      password,
      role: ROLES.DOCTOR,
      permissions: DEFAULT_ROLE_PERMISSIONS[ROLES.DOCTOR],
      departmentId: doctorProfile.departmentId,
      doctorId: doctorProfile.id,
      doctorProfileId: doctorProfile._id,
      phone: phone || doctorProfile.phone || '',
      avatar: doctorProfile.image || '',
      status: 'active',
      mustChangePassword: true,
      temporaryCredentialExpiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      createdByUserId: req.user._id || req.user.id
    });

    await Doctor.updateOne({ _id: doctorProfile._id }, { $set: { userId: user._id } });

    await AuditLog.create({
      action: 'DOCTOR_ACCOUNT_CREATED',
      actorId: String(req.user._id || req.user.id),
      actorRole: req.user.role,
      targetId: String(user._id),
      details: `Admin created Doctor account (${username}) for ${doctorProfile.id} (${policy})`
    });

    const safeUser = user.toObject();
    delete safeUser.password;

    return res.status(201).json({
      success: true,
      message: 'Doctor account created and linked to professional profile.',
      data: { doctor: doctorProfile, account: safeUser },
      temporaryPassword: password,
      credentialPolicy: policy
    });
  } catch (err) {
    next(err);
  }
};

export const runDoctorSeedFromAdmin = async (req, res, next) => {
  try {
    const dryRun = req.body?.dryRun === true;
    const report = await provisionExistingDoctorAccounts({ dryRun });
    return res.status(200).json({ success: true, data: report });
  } catch (err) {
    next(err);
  }
};

export const listStaffAccounts = async (req, res, next) => {
  try {
    if (!isMongoConnected) {
      return res.status(200).json({ success: true, data: [] });
    }
    const staff = await User.find({ role: { $in: STAFF_ROLES } })
      .select('-password')
      .sort({ createdAt: -1 });
    return res.status(200).json({ success: true, data: staff });
  } catch (err) {
    next(err);
  }
};

export const createStaffAccount = async (req, res, next) => {
  try {
    const {
      name,
      email,
      phone = '',
      staffCategory = 'reception',
      designation = 'Hospital Staff',
      departmentId = '',
      permissions = []
    } = req.body || {};

    if (!name || !email) {
      return res.status(400).json({ success: false, message: 'Name and login email/username are required.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ $or: [{ email: cleanEmail }, { username: cleanEmail }] });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email/username already exists.' });
    }

    const roleMap = {
      reception: ROLES.RECEPTIONIST,
      pharmacy: ROLES.PHARMACIST,
      blood_bank: ROLES.BLOOD_BANK_TECH,
      laboratory: ROLES.LAB_TECH,
      billing: ROLES.STAFF,
      support: ROLES.STAFF
    };
    const resolvedRole = roleMap[staffCategory] || ROLES.STAFF;
    const defaultPerms = STAFF_CATEGORY_PERMISSIONS[staffCategory] || [];
    const safePerms = Array.isArray(permissions) && permissions.length > 0 ? permissions : defaultPerms;

    const employeeId = `BSH-EMP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const tempPassword = crypto.randomBytes(10).toString('base64url');

    const created = await User.create({
      name: String(name).trim(),
      email: cleanEmail,
      username: cleanEmail,
      emailVerified: false,
      password: tempPassword,
      role: resolvedRole,
      staffCategory,
      employeeId,
      designation: String(designation || 'Hospital Staff').trim(),
      departmentId: String(departmentId || staffCategory),
      permissions: safePerms,
      phone: String(phone || ''),
      status: 'active',
      mustChangePassword: true,
      temporaryCredentialExpiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      createdByUserId: req.user._id || req.user.id
    });

    await AuditLog.create({
      action: 'STAFF_ACCOUNT_CREATED',
      actorId: String(req.user._id || req.user.id),
      actorRole: req.user.role,
      targetId: String(created._id),
      details: `Created ${staffCategory} staff account (${cleanEmail}, ${employeeId})`
    });

    const safeUser = created.toObject();
    delete safeUser.password;

    return res.status(201).json({
      success: true,
      message: 'Staff account created with least-privilege permissions.',
      data: safeUser,
      temporaryPassword: tempPassword
    });
  } catch (err) {
    next(err);
  }
};

export const updateManagedAccountStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    if (!['active', 'inactive', 'suspended'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }
    // Admin must NEVER modify superadmin or other admin accounts
    if ([ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(target.role) && req.user.role !== ROLES.SUPER_ADMIN) {
      return res.status(403).json({ success: false, message: 'Not authorized to modify this account tier.' });
    }

    target.status = status;
    target.deactivatedAt = status === 'active' ? null : new Date();
    await target.save({ validateBeforeSave: false });

    await AuditLog.create({
      action: status === 'active' ? 'MANAGED_ACCOUNT_ACTIVATED' : 'MANAGED_ACCOUNT_DEACTIVATED',
      actorId: String(req.user._id || req.user.id),
      actorRole: req.user.role,
      targetId: String(target._id),
      details: `Admin updated ${target.role} (${target.email}) status to ${status}`
    });

    const safe = target.toObject();
    delete safe.password;
    return res.status(200).json({ success: true, message: `Account marked ${status}.`, data: safe });
  } catch (err) {
    next(err);
  }
};

export const resetManagedAccountPassword = async (req, res, next) => {
  try {
    const { id } = req.params;
    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }
    if ([ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(target.role) && req.user.role !== ROLES.SUPER_ADMIN) {
      return res.status(403).json({ success: false, message: 'Not authorized to reset password for this account tier.' });
    }

    const tempPassword = crypto.randomBytes(10).toString('base64url');
    target.password = tempPassword;
    target.mustChangePassword = true;
    target.passwordChangedAt = new Date();
    target.temporaryCredentialExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await target.save();

    await AuditLog.create({
      action: 'MANAGED_ACCOUNT_PASSWORD_RESET',
      actorId: String(req.user._id || req.user.id),
      actorRole: req.user.role,
      targetId: String(target._id),
      details: `Issued temporary password reset for ${target.role} (${target.email})`
    });

    return res.status(200).json({
      success: true,
      message: 'Temporary password issued. First-login password change is required.',
      temporaryPassword: tempPassword
    });
  } catch (err) {
    next(err);
  }
};

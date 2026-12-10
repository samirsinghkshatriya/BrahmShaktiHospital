import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { isMongoConnected } from '../config/db.js';
import { usersData } from '../data/seedData.js';
import { getEffectivePermissions } from '../permissions/rbac.js';

const JWT_SECRET = process.env.JWT_SECRET || 'brahm_shakti_hospital_jwt_secret_key_2026_secured';

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id || user.id || user.email,
      email: user.email,
      name: user.name,
      role: user.role,
      doctorId: user.doctorId || null,
      patientId: user.patientId || null
    },
    JWT_SECRET,
    { expiresIn: '14d' }
  );
};

export const register = async (req, res) => {
  try {
    // Public self-registration is exclusively for patients.
    // Doctors, admins and all staff accounts are created internally by the Admin / Super Admin.
    const { name, email, password, phone = '', role: requestedRole } = req.body;
    if (requestedRole && String(requestedRole).toLowerCase() !== 'patient') {
      return res.status(403).json({
        success: false,
        message: 'Public registration is restricted to patients only. Internal hospital accounts are provisioned by administrators.'
      });
    }
    const role = 'patient';

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.'
      });
    }

    if (isMongoConnected) {
      const existing = await User.findOne({ email: email.toLowerCase() });
      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email address already exists.'
        });
      }

      const user = await User.create({
        name,
        email: email.toLowerCase(),
        password,
        role,
        phone,
        status: 'active'
      });

      const token = generateToken(user);
      return res.status(201).json({
        success: true,
        message: 'Account registered successfully',
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          status: user.status
        }
      });
    } else {
      // In-memory fallback
      const token = jwt.sign(
        { id: `user-${Date.now()}`, email, name, role },
        JWT_SECRET,
        { expiresIn: '7d' }
      );
      return res.status(201).json({
        success: true,
        token,
        user: { id: `user-${Date.now()}`, name, email, role, phone, status: 'active' }
      });
    }
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: error.message
    });
  }
};

export const login = async (req, res) => {
  try {
    const { email, username, password, expectedPortal } = req.body;
    const identifier = String(username || email || '').trim().toLowerCase();

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username/email and password are required.'
      });
    }

    if (isMongoConnected) {
      const user = await User.findOne({
        $or: [{ email: identifier }, { username: identifier }]
      });
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'Invalid credentials.'
        });
      }

      if (user.status !== 'active') {
        return res.status(403).json({
          success: false,
          message: 'This account has been deactivated. Please contact hospital administration.'
        });
      }

      if (
        user.mustChangePassword &&
        user.temporaryCredentialExpiresAt &&
        new Date(user.temporaryCredentialExpiresAt) < new Date()
      ) {
        return res.status(403).json({
          success: false,
          message: 'Temporary credentials have expired. Please request a password reset from your administrator.'
        });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: 'Invalid credentials.'
        });
      }

      // Optional portal-level role check when logging in from dedicated portal login pages
      if (expectedPortal) {
        const roleAllowedForPortal =
          (expectedPortal === 'super-admin' && user.role === 'superadmin') ||
          (expectedPortal === 'admin' && ['admin', 'superadmin'].includes(user.role)) ||
          (expectedPortal === 'doctor' && user.role === 'doctor') ||
          (expectedPortal === 'staff' &&
            ['staff', 'receptionist', 'pharmacist', 'blood_bank_technician', 'laboratory_technician', 'supplier'].includes(
              user.role
            ));
        if (!roleAllowedForPortal) {
          await AuditLog.create({
            action: 'PORTAL_LOGIN_DENIED',
            actorId: String(user._id),
            actorRole: user.role,
            details: `Denied login attempt to ${expectedPortal} portal`
          }).catch(() => null);
          return res.status(403).json({
            success: false,
            message: 'Your account is not authorized for this portal.'
          });
        }
      }

      user.lastLoginAt = new Date();
      await user.save({ validateBeforeSave: false });

      const token = generateToken(user);
      return res.status(200).json({
        success: true,
        message: 'Login successful',
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          username: user.username || user.email,
          role: user.role,
          permissions: getEffectivePermissions(user),
          staffCategory: user.staffCategory || '',
          departmentId: user.departmentId || '',
          employeeId: user.employeeId || '',
          designation: user.designation || '',
          phone: user.phone,
          status: user.status,
          doctorId: user.doctorId,
          doctorProfileId: user.doctorProfileId || null,
          patientId: user.patientId,
          avatar: user.avatar,
          mustChangePassword: user.mustChangePassword || false
        }
      });
    } else {
      // Fallback matching against usersData
      const found = usersData.find(
        (u) => u.email.toLowerCase() === identifier && u.password === password
      );
      if (found) {
        const token = generateToken(found);
        return res.status(200).json({
          success: true,
          token,
          user: {
            id: found.email,
            name: found.name,
            email: found.email,
            username: found.email,
            role: found.role,
            permissions: getEffectivePermissions(found),
            phone: found.phone,
            status: found.status,
            doctorId: found.doctorId,
            patientId: found.patientId,
            avatar: found.avatar,
            mustChangePassword: found.mustChangePassword || false
          }
        });
      }
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials.'
      });
    }
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message
    });
  }
};

export const getMe = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      user: req.user
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve user profile',
      error: error.message
    });
  }
};

export const getDemoAccounts = (req, res) => {
  // Staff & admin credentials are issued privately by the Super Admin.
  // Only the patient demo account remains publicly available for evaluation.
  const accounts = [
    { role: 'patient', label: 'Patient', email: 'patient@brahmshaktihospital.com', password: 'Patient@123', scope: 'My Appointments & Bills' }
  ];

  res.status(200).json({
    success: true,
    accounts
  });
};

export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current password and new password are required.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters long.' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ success: false, message: 'New password must be different from the current password.' });
    }

    if (isMongoConnected) {
      const user = await User.findById(req.user._id || req.user.id);
      if (!user) {
        return res.status(404).json({ success: false, message: 'User account not found.' });
      }
      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
      }
      user.password = newPassword; // pre-save hook hashes it
      user.mustChangePassword = false;
      user.passwordChangedAt = new Date();
      user.temporaryCredentialExpiresAt = null;
      await user.save();
      const rotatedToken = generateToken(user);
      return res.status(200).json({
        success: true,
        message: 'Password updated successfully.',
        token: rotatedToken,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          username: user.username || user.email,
          role: user.role,
          permissions: getEffectivePermissions(user),
          mustChangePassword: false
        }
      });
    }

    // In-memory fallback (demo mode)
    const found = usersData.find((u) => u.email.toLowerCase() === (req.user.email || '').toLowerCase());
    if (!found) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }
    if (found.password !== currentPassword) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
    }
    found.password = newPassword;
    found.mustChangePassword = false;
    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Password change failed', error: error.message });
  }
};

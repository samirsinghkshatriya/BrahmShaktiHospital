import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { isMongoConnected } from '../config/db.js';
import { usersData } from '../data/seedData.js';
import { getEffectivePermissions, hasPermission } from '../permissions/rbac.js';

const JWT_SECRET = process.env.JWT_SECRET || 'brahm_shakti_hospital_jwt_secret_key_2026_secured';

export const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No authentication token provided.'
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    // Fetch authoritative user status, role, and permissions from DB (never trust client-submitted roles)
    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(decoded.id))) {
      const dbUser = await User.findById(decoded.id).select('-password');
      if (!dbUser) {
        return res.status(401).json({
          success: false,
          message: 'Account not found or no longer exists.'
        });
      }
      if (dbUser.status !== 'active') {
        return res.status(403).json({
          success: false,
          message: 'Account is deactivated or suspended. Please contact hospital administration.'
        });
      }
      if (
        dbUser.passwordChangedAt &&
        decoded.iat &&
        decoded.iat * 1000 < new Date(dbUser.passwordChangedAt).getTime() - 2000
      ) {
        return res.status(401).json({
          success: false,
          message: 'Session expired due to password change. Please log in again.'
        });
      }
      req.user = dbUser;
    } else {
      const demoMatch = usersData.find(
        (u) => u.email.toLowerCase() === String(decoded.email || '').toLowerCase()
      );
      if (demoMatch && demoMatch.status && demoMatch.status !== 'active') {
        return res.status(403).json({
          success: false,
          message: 'Account is deactivated or suspended.'
        });
      }
      req.user = decoded;
    }

    req.effectivePermissions = getEffectivePermissions(req.user);
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.'
    });
  }
};

/**
 * Blocks access to operational/clinical endpoints while an account has `mustChangePassword: true`.
 */
export const requirePasswordChanged = (req, res, next) => {
  if (req.user?.mustChangePassword) {
    return res.status(403).json({
      success: false,
      code: 'MUST_CHANGE_PASSWORD',
      message: 'Password change required before accessing hospital operations.'
    });
  }
  return next();
};

export const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. Requires one of: ${allowedRoles.join(', ')}`
      });
    }

    return next();
  };
};

export const requirePermission = (...requiredPerms) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (req.user.mustChangePassword) {
      return res.status(403).json({
        success: false,
        code: 'MUST_CHANGE_PASSWORD',
        message: 'Password change required before accessing this operation.'
      });
    }

    const ok = requiredPerms.some((perm) => hasPermission(req.user, perm));
    if (!ok) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You do not have permission for this operation.'
      });
    }
    return next();
  };
};

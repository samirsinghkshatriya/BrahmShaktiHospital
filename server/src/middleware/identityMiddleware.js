import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { isMongoConnected } from '../config/db.js';
import { isGuestAllowed } from '../config/serviceAccessConfig.js';
import {
  validateGuestCookie,
  createGuestIdentityAndSession,
  getOrCreateRegisteredIdentity,
  clearGuestCookie
} from '../services/identityService.js';

const JWT_SECRET = process.env.JWT_SECRET || 'brahm_shakti_hospital_jwt_secret_key_2026_secured';

/**
 * Simple zero-dependency sliding-window rate limiter for identity & tracking endpoints.
 */
const rateLimitBuckets = new Map();

export const createRateLimiter = ({ windowMs = 15 * 60 * 1000, max = 60 } = {}) => {
  return (req, res, next) => {
    const key = `${req.ip || 'unknown'}:${req.baseUrl || ''}${req.path || ''}`;
    const now = Date.now();
    const bucket = rateLimitBuckets.get(key) || [];
    const recent = bucket.filter((ts) => now - ts < windowMs);
    if (recent.length >= max) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please try again shortly.'
      });
    }
    recent.push(now);
    rateLimitBuckets.set(key, recent);
    next();
  };
};

/**
 * Centralized identity resolution middleware.
 * - If Authorization Bearer token is present: strictly verifies it (never downgrades invalid tokens to guest).
 * - If unauthenticated: checks serviceAccessConfig for guest permission, validates existing HTTP-only guest cookie,
 *   or lazily creates a fresh guest identity when createIfMissing=true.
 */
export const resolveIdentity = ({
  service = null,
  operation = null,
  createIfMissing = false
} = {}) => {
  return async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;

      // 1. Authenticated Request Path
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        let decoded;
        try {
          decoded = jwt.verify(token, JWT_SECRET);
        } catch {
          return res.status(401).json({
            success: false,
            message: 'Invalid or expired authentication token.'
          });
        }

        let user = decoded;
        if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(decoded.id))) {
          const dbUser = await User.findById(decoded.id).select('-password');
          if (dbUser) user = dbUser;
        }

        req.user = user;
        req.identity = await getOrCreateRegisteredIdentity(user);
        req.identityMode = 'REGISTERED';
        return next();
      }

      // 2. Unauthenticated Guest Request Path
      if (service && !isGuestAllowed(service, operation)) {
        return res.status(401).json({
          success: false,
          message: 'Authentication is required for this service.'
        });
      }

      const existing = await validateGuestCookie(req);
      if (existing) {
        req.identity = existing.identity;
        req.guestSession = existing.session;
        req.identityMode = 'GUEST';
        return next();
      }

      // Clear stale/invalid guest cookie if one was sent
      if (req.headers.cookie && req.headers.cookie.includes('bsh_guest_sid=')) {
        clearGuestCookie(res);
      }

      if (createIfMissing) {
        const created = await createGuestIdentityAndSession(res);
        req.identity = created.identity;
        req.guestSession = created.session;
        req.identityMode = 'GUEST';
      } else {
        req.identity = null;
        req.identityMode = 'ANONYMOUS';
      }

      return next();
    } catch (err) {
      next(err);
    }
  };
};

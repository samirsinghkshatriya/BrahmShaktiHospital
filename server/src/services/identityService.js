import crypto from 'crypto';
import Identity from '../models/Identity.js';
import GuestSession from '../models/GuestSession.js';
import AuditLog from '../models/AuditLog.js';
import { isMongoConnected } from '../config/db.js';

export const GUEST_COOKIE_NAME = 'bsh_guest_sid';

const getGuestSessionTtlMs = () => {
  const days = Number(process.env.GUEST_SESSION_TTL_DAYS) || 30;
  return days * 24 * 60 * 60 * 1000;
};

// In-memory fallback stores when MongoDB is disconnected (dev / isolated tests)
export const inMemoryIdentities = new Map();
export const inMemoryGuestSessions = new Map();

export const hashSessionToken = (rawToken) => {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
};

export const generateSessionToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

export const parseCookies = (cookieHeader = '') => {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
};

export const setGuestCookie = (res, rawToken) => {
  const isProd = process.env.NODE_ENV === 'production';
  const maxAgeMs = getGuestSessionTtlMs();
  res.cookie(GUEST_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: maxAgeMs
  });
};

export const clearGuestCookie = (res) => {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie(GUEST_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/'
  });
};

export const writeIdentityAudit = async ({ action, userId = null, identityId = null, details = '' }) => {
  try {
    if (isMongoConnected) {
      await AuditLog.create({
        action,
        actorId: userId ? String(userId) : 'guest',
        actorRole: userId ? 'patient' : 'guest',
        targetId: identityId ? String(identityId) : '',
        details
      });
    }
  } catch {
    // Non-blocking audit logging
  }
};

export const getOrCreateRegisteredIdentity = async (user) => {
  if (!user) return null;
  const userId = user._id || user.id;
  if (!userId) return null;

  if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(userId))) {
    let identity = await Identity.findOne({ userId, type: 'REGISTERED' });
    if (!identity) {
      try {
        identity = await Identity.create({
          type: 'REGISTERED',
          userId,
          email: user.email || '',
          emailVerifiedAt: user.email ? new Date() : null,
          mobile: user.phone || ''
        });
      } catch (err) {
        // Handle concurrent creation race via partial unique index
        if (err?.code === 11000) {
          identity = await Identity.findOne({ userId, type: 'REGISTERED' });
        } else {
          throw err;
        }
      }
    }
    return identity;
  }

  const memKey = `reg-${String(userId)}`;
  if (!inMemoryIdentities.has(memKey)) {
    inMemoryIdentities.set(memKey, {
      _id: memKey,
      type: 'REGISTERED',
      userId: String(userId),
      email: user.email || '',
      mobile: user.phone || '',
      createdAt: new Date()
    });
  }
  return inMemoryIdentities.get(memKey);
};

export const validateGuestCookie = async (req) => {
  const cookies = parseCookies(req.headers?.cookie || '');
  const rawToken = cookies[GUEST_COOKIE_NAME];
  if (!rawToken || typeof rawToken !== 'string' || rawToken.length < 32) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  if (isMongoConnected) {
    const session = await GuestSession.findOne({
      tokenHash,
      revokedAt: null,
      expiresAt: { $gt: now }
    });
    if (!session) return null;

    const identity = await Identity.findById(session.identityId);
    if (!identity || identity.type !== 'GUEST' || identity.userId) {
      return null;
    }
    return { session, identity, tokenHash };
  }

  const memSession = inMemoryGuestSessions.get(tokenHash);
  if (!memSession || memSession.revokedAt || new Date(memSession.expiresAt) <= now) {
    return null;
  }
  const memIdentity = inMemoryIdentities.get(String(memSession.identityId));
  if (!memIdentity || memIdentity.type !== 'GUEST' || memIdentity.userId) {
    return null;
  }
  return { session: memSession, identity: memIdentity, tokenHash };
};

export const createGuestIdentityAndSession = async (res) => {
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + getGuestSessionTtlMs());

  if (isMongoConnected) {
    const identity = await Identity.create({ type: 'GUEST', userId: null });
    const session = await GuestSession.create({
      identityId: identity._id,
      tokenHash,
      expiresAt,
      revokedAt: null
    });
    setGuestCookie(res, rawToken);
    await writeIdentityAudit({
      action: 'GUEST_IDENTITY_CREATED',
      identityId: identity._id,
      details: 'Created centralized guest identity and HTTP-only session'
    });
    return { identity, session };
  }

  const idStr = `gst_${crypto.randomBytes(8).toString('hex')}`;
  const identity = {
    _id: idStr,
    type: 'GUEST',
    userId: null,
    createdAt: new Date()
  };
  const session = {
    _id: `gsess_${crypto.randomBytes(8).toString('hex')}`,
    identityId: idStr,
    tokenHash,
    expiresAt,
    revokedAt: null
  };
  inMemoryIdentities.set(idStr, identity);
  inMemoryGuestSessions.set(tokenHash, session);
  setGuestCookie(res, rawToken);
  return { identity, session };
};

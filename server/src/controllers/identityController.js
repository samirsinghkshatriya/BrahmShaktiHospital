import Identity from '../models/Identity.js';
import GuestSession from '../models/GuestSession.js';
import TransactionClaim from '../models/TransactionClaim.js';
import BloodRequest from '../models/BloodRequest.js';
import BloodDonation from '../models/BloodDonation.js';
import { Enquiry } from '../models/Enquiry.js';
import { isMongoConnected } from '../config/db.js';
import { isGuestAllowed } from '../config/serviceAccessConfig.js';
import {
  validateGuestCookie,
  createGuestIdentityAndSession,
  getOrCreateRegisteredIdentity,
  clearGuestCookie,
  writeIdentityAudit,
  inMemoryIdentities,
  inMemoryGuestSessions
} from '../services/identityService.js';
import {
  findEligibleFamilyRecordsForUser,
  linkEligibleFamilyRecordsToUser
} from './familyController.js';

const normalizePhone10 = (val = '') => String(val).replace(/\D/g, '').slice(-10);
const normalizeEmail = (val = '') => String(val).trim().toLowerCase();

export const getGuestSessionStatus = async (req, res, next) => {
  try {
    const valid = await validateGuestCookie(req);
    return res.status(200).json({
      success: true,
      hasActiveGuestSession: Boolean(valid)
    });
  } catch (err) {
    next(err);
  }
};

export const initGuestSession = async (req, res, next) => {
  try {
    const { service = '', operation = null } = req.body || {};

    if (!service || !isGuestAllowed(service, operation)) {
      return res.status(403).json({
        success: false,
        message: 'Guest access is not permitted for this service.'
      });
    }

    const existing = await validateGuestCookie(req);
    if (existing) {
      return res.status(200).json({
        success: true,
        reused: true,
        message: 'Existing guest session is active.'
      });
    }

    await createGuestIdentityAndSession(res);
    return res.status(201).json({
      success: true,
      reused: false,
      message: 'Guest session initialized.'
    });
  } catch (err) {
    next(err);
  }
};

export const getEligibleGuestHistory = async (req, res, next) => {
  try {
    const valid = await validateGuestCookie(req);
    const eligibleFamily = await findEligibleFamilyRecordsForUser(req.user);

    let bloodRequests = 0;
    let bloodDonations = 0;
    let pharmacyOrders = 0;
    const familyMemberIdentityIds = eligibleFamily
      .map((f) => f.memberIdentityId)
      .filter(Boolean);

    if (isMongoConnected) {
      const orIdentityIds = [];
      if (valid?.identity?._id) orIdentityIds.push(valid.identity._id);
      for (const fid of familyMemberIdentityIds) orIdentityIds.push(fid);

      if (orIdentityIds.length > 0) {
        [bloodRequests, bloodDonations, pharmacyOrders] = await Promise.all([
          BloodRequest.countDocuments({
            $or: [
              { identityId: { $in: orIdentityIds } },
              { patientIdentityId: { $in: orIdentityIds } }
            ]
          }),
          BloodDonation.countDocuments({
            $or: [
              { identityId: { $in: orIdentityIds } },
              { patientIdentityId: { $in: orIdentityIds } }
            ]
          }),
          Enquiry.countDocuments({
            type: { $in: ['pharmacy_order', 'pharmacy_prescription'] },
            $or: [
              { identityId: { $in: orIdentityIds } },
              { patientIdentityId: { $in: orIdentityIds } }
            ]
          })
        ]);
      }
    }

    const familyProfiles = eligibleFamily.length;
    const total = bloodRequests + bloodDonations + pharmacyOrders + familyProfiles;

    return res.status(200).json({
      success: true,
      hasEligibleHistory: total > 0,
      counts: {
        bloodRequests,
        bloodDonations,
        pharmacyOrders,
        familyProfiles,
        total
      }
    });
  } catch (err) {
    next(err);
  }
};

export const linkGuestHistory = async (req, res, next) => {
  try {
    const { consentGiven } = req.body || {};
    if (consentGiven !== true) {
      return res.status(400).json({
        success: false,
        message: 'Explicit user consent is required to link guest history.'
      });
    }

    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const valid = await validateGuestCookie(req);
    const familyLinkResult = await linkEligibleFamilyRecordsToUser(req.user);

    if (!valid) {
      clearGuestCookie(res);
      return res.status(200).json({
        success: true,
        linked: familyLinkResult.linkedMembers > 0,
        linkedMembers: familyLinkResult.linkedMembers,
        message:
          familyLinkResult.linkedMembers > 0
            ? 'Your family-member guest records have been securely linked to your account.'
            : 'No active guest session to link.'
      });
    }

    const guestIdentityId = valid.identity._id;

    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(userId))) {
      // Atomic conditional state transition prevents race conditions & double-claiming
      const updated = await Identity.findOneAndUpdate(
        { _id: guestIdentityId, type: 'GUEST', userId: null },
        {
          $set: {
            type: 'LINKED',
            userId,
            linkedAt: new Date(),
            email: normalizeEmail(req.user.email || ''),
            mobile: normalizePhone10(req.user.phone || '')
          }
        },
        { new: true }
      );

      if (!updated) {
        const current = await Identity.findById(guestIdentityId);
        if (current && String(current.userId) === String(userId)) {
          await GuestSession.updateMany(
            { identityId: guestIdentityId, revokedAt: null },
            { $set: { revokedAt: new Date() } }
          );
          clearGuestCookie(res);
          return res.status(200).json({
            success: true,
            linked: true,
            idempotent: true,
            message: 'Guest history is already linked to your account.'
          });
        }

        await writeIdentityAudit({
          action: 'GUEST_LINK_CONFLICT',
          userId,
          identityId: guestIdentityId,
          details: 'Attempted to claim an already-linked guest identity'
        });
        return res.status(409).json({
          success: false,
          message: 'This guest session has already been claimed by another account.'
        });
      }

      // Revoke all guest sessions for this linked identity and clear cookie
      await GuestSession.updateMany(
        { identityId: guestIdentityId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
      clearGuestCookie(res);

      await getOrCreateRegisteredIdentity(req.user);

      await writeIdentityAudit({
        action: 'GUEST_IDENTITY_LINKED',
        userId,
        identityId: guestIdentityId,
        details: 'User consented and linked guest identity to registered account'
      });

      return res.status(200).json({
        success: true,
        linked: true,
        message: 'Your previous guest activity has been securely linked to your account.'
      });
    }

    // In-memory fallback for non-Mongo dev/testing
    const memIdentity = inMemoryIdentities.get(String(guestIdentityId));
    if (memIdentity && memIdentity.userId && String(memIdentity.userId) !== String(userId)) {
      return res.status(409).json({
        success: false,
        message: 'This guest session has already been claimed by another account.'
      });
    }
    if (memIdentity) {
      memIdentity.type = 'LINKED';
      memIdentity.userId = String(userId);
      memIdentity.linkedAt = new Date();
    }
    for (const [, sess] of inMemoryGuestSessions.entries()) {
      if (String(sess.identityId) === String(guestIdentityId)) {
        sess.revokedAt = new Date();
      }
    }
    clearGuestCookie(res);

    return res.status(200).json({
      success: true,
      linked: true,
      message: 'Your previous guest activity has been securely linked to your account.'
    });
  } catch (err) {
    next(err);
  }
};

export const declineGuestLinking = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const valid = await validateGuestCookie(req);
    await writeIdentityAudit({
      action: 'GUEST_LINK_DECLINED',
      userId,
      identityId: valid?.identity?._id || null,
      details: 'User chose to skip linking guest history'
    });
    return res.status(200).json({
      success: true,
      message: 'Skipped linking guest history.'
    });
  } catch (err) {
    next(err);
  }
};

export const recoverTransactionClaim = async (req, res, next) => {
  try {
    const { serviceModule, referenceId } = req.body || {};
    const userId = req.user?._id || req.user?.id;
    const userEmail = normalizeEmail(req.user?.email || '');
    const userPhone = normalizePhone10(req.user?.phone || '');

    if (!serviceModule || !referenceId) {
      return res.status(400).json({
        success: false,
        message: 'Service module and reference ID are required.'
      });
    }

    if (!isMongoConnected || !/^[0-9a-fA-F]{24}$/.test(String(userId))) {
      return res.status(503).json({
        success: false,
        message: 'Cross-device recovery requires an active database connection.'
      });
    }

    const cleanRef = String(referenceId).trim();
    let doc = null;
    let docEmail = '';
    let docPhone = '';

    if (serviceModule === 'blood_request') {
      doc = await BloodRequest.findOne({ requestId: new RegExp(`^${cleanRef}$`, 'i') });
      docEmail = normalizeEmail(doc?.email || '');
      docPhone = normalizePhone10(doc?.contactPhone || '');
    } else if (serviceModule === 'blood_donation') {
      doc = await BloodDonation.findOne({ donationId: new RegExp(`^${cleanRef}$`, 'i') });
      docEmail = normalizeEmail(doc?.email || '');
      docPhone = normalizePhone10(doc?.donorPhone || '');
    } else if (serviceModule === 'pharmacy_order' || serviceModule === 'pharmacy_prescription') {
      doc = await Enquiry.findOne({
        referenceNumber: new RegExp(`^${cleanRef}$`, 'i'),
        type: serviceModule
      });
      docEmail = normalizeEmail(doc?.email || '');
      docPhone = normalizePhone10(doc?.phone || '');
    } else {
      return res.status(400).json({ success: false, message: 'Invalid service module.' });
    }

    // Do not reveal whether sensitive records exist to unauthorized accounts
    const emailMatches = Boolean(userEmail && docEmail && userEmail === docEmail);
    const phoneMatches = Boolean(userPhone && docPhone && userPhone === docPhone);

    if (!doc || (!emailMatches && !phoneMatches)) {
      await writeIdentityAudit({
        action: 'CLAIM_VERIFICATION_FAILED',
        userId,
        details: `Failed recovery claim attempt for ${serviceModule}:${cleanRef}`
      });
      return res.status(404).json({
        success: false,
        message: 'No matching eligible transaction verified for your account.'
      });
    }

    try {
      const claim = await TransactionClaim.create({
        transactionId: cleanRef.toUpperCase(),
        serviceModule,
        claimedByUserId: userId,
        sourceIdentityId: doc.identityId || null,
        verificationMethod: 'reference_and_contact',
        status: 'claimed',
        claimedAt: new Date()
      });

      await writeIdentityAudit({
        action: 'TRANSACTION_CLAIMED',
        userId,
        identityId: doc.identityId || null,
        details: `Claimed ${serviceModule}:${cleanRef}`
      });

      return res.status(200).json({
        success: true,
        message: 'Transaction successfully linked to your account.',
        data: claim
      });
    } catch (err) {
      if (err?.code === 11000) {
        const existingClaim = await TransactionClaim.findOne({
          transactionId: cleanRef.toUpperCase(),
          serviceModule
        });
        if (existingClaim && String(existingClaim.claimedByUserId) === String(userId)) {
          return res.status(200).json({
            success: true,
            idempotent: true,
            message: 'Transaction is already linked to your account.'
          });
        }
        return res.status(409).json({
          success: false,
          message: 'This transaction has already been claimed.'
        });
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
};

export const getMyUnifiedHistory = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    if (!isMongoConnected || !/^[0-9a-fA-F]{24}$/.test(String(userId))) {
      return res.status(200).json({
        success: true,
        data: { bloodRequests: [], bloodDonations: [], pharmacyOrders: [] }
      });
    }

    const identities = await Identity.find({
      userId,
      type: { $in: ['REGISTERED', 'LINKED'] }
    }).select('_id');

    const identityIds = identities.map((i) => i._id);
    const claims = await TransactionClaim.find({
      claimedByUserId: userId,
      status: 'claimed'
    });

    const claimedReqIds = claims
      .filter((c) => c.serviceModule === 'blood_request')
      .map((c) => c.transactionId);
    const claimedDonIds = claims
      .filter((c) => c.serviceModule === 'blood_donation')
      .map((c) => c.transactionId);
    const claimedPharmIds = claims
      .filter((c) => ['pharmacy_order', 'pharmacy_prescription'].includes(c.serviceModule))
      .map((c) => c.transactionId);

    const [bloodRequests, bloodDonations, pharmacyOrders] = await Promise.all([
      BloodRequest.find({
        $or: [
          { identityId: { $in: identityIds } },
          { patientIdentityId: { $in: identityIds } },
          { userId },
          ...(claimedReqIds.length > 0 ? [{ requestId: { $in: claimedReqIds } }] : [])
        ]
      }).sort({ createdAt: -1 }),

      BloodDonation.find({
        $or: [
          { identityId: { $in: identityIds } },
          { patientIdentityId: { $in: identityIds } },
          { userId },
          ...(claimedDonIds.length > 0 ? [{ donationId: { $in: claimedDonIds } }] : [])
        ]
      }).sort({ createdAt: -1 }),

      Enquiry.find({
        type: { $in: ['pharmacy_order', 'pharmacy_prescription'] },
        $or: [
          { identityId: { $in: identityIds } },
          { patientIdentityId: { $in: identityIds } },
          { userId },
          ...(claimedPharmIds.length > 0 ? [{ referenceNumber: { $in: claimedPharmIds } }] : [])
        ]
      }).sort({ createdAt: -1 })
    ]);

    return res.status(200).json({
      success: true,
      data: {
        bloodRequests,
        bloodDonations,
        pharmacyOrders
      }
    });
  } catch (err) {
    next(err);
  }
};

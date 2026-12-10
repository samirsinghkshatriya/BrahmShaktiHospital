import crypto from 'crypto';
import User from '../models/User.js';
import FamilyMember from '../models/FamilyMember.js';
import FamilyAccountInvitation from '../models/FamilyAccountInvitation.js';
import Identity from '../models/Identity.js';
import TransactionClaim from '../models/TransactionClaim.js';
import BloodRequest from '../models/BloodRequest.js';
import BloodDonation from '../models/BloodDonation.js';
import { Enquiry } from '../models/Enquiry.js';
import Appointment from '../models/Appointment.js';
import Billing from '../models/Billing.js';
import LabReport from '../models/LabReport.js';
import { isMongoConnected } from '../config/db.js';
import {
  getOrCreateRegisteredIdentity,
  writeIdentityAudit,
  inMemoryIdentities
} from '../services/identityService.js';

export const inMemoryFamilyMembers = new Map();
export const inMemoryInvitations = new Map();

const normalizePhone = (phone = '') => {
  const digits = String(phone).replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
};

const hashToken = (token = '') =>
  crypto.createHash('sha256').update(String(token).trim()).digest('hex');

const DEFAULT_PERMISSIONS = {
  viewBasicProfile: true,
  bookAppointments: true,
  viewAppointments: true,
  managePharmacy: true,
  viewPharmacy: true,
  submitBloodRequests: true,
  viewBloodRequests: true,
  viewPayments: true,
  viewLabReports: false
};

/**
 * Resolves a FamilyMember owned by the authenticated user so Blood/Pharmacy/Appointment
 * submissions can safely record `patientIdentityId`, `familyMemberId`, and `requestedForName`.
 */
export const resolveFamilyMemberForUser = async (userId, familyMemberId) => {
  if (!userId || !familyMemberId) return null;

  if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(familyMemberId))) {
    const member = await FamilyMember.findOne({
      _id: familyMemberId,
      ownerUserId: userId,
      relationshipStatus: { $ne: 'REVOKED' }
    });
    if (!member) return null;
    return {
      familyMember: member,
      patientIdentityId: member.memberIdentityId || null,
      familyMemberId: member._id,
      requestedForName: member.name,
      requestedForRelationship: member.relationship
    };
  }

  const mem = inMemoryFamilyMembers.get(String(familyMemberId));
  if (!mem || String(mem.ownerUserId) !== String(userId) || mem.relationshipStatus === 'REVOKED') {
    return null;
  }
  return {
    familyMember: mem,
    patientIdentityId: mem.memberIdentityId || null,
    familyMemberId: mem._id,
    requestedForName: mem.name,
    requestedForRelationship: mem.relationship
  };
};

/**
 * Finds unclaimed FamilyMember records matching an authenticated user's verified email or phone
 * so a family member who later creates their own individual account can connect those records.
 */
export const findEligibleFamilyRecordsForUser = async (user) => {
  if (!user) return [];
  const userId = String(user._id || user.id || '');
  const email = String(user.email || '').trim().toLowerCase();
  const phone = normalizePhone(user.phone || '');

  const orConditions = [];
  if (email) orConditions.push({ email });
  if (phone && phone.length >= 10) orConditions.push({ phone });
  if (orConditions.length === 0) return [];

  if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(userId)) {
    const members = await FamilyMember.find({
      linkedUserId: null,
      relationshipStatus: { $ne: 'REVOKED' },
      ownerUserId: { $ne: userId },
      $or: orConditions
    }).select('_id name relationship memberIdentityId ownerUserId createdAt');
    return members;
  }

  return Array.from(inMemoryFamilyMembers.values()).filter(
    (m) =>
      !m.linkedUserId &&
      m.relationshipStatus !== 'REVOKED' &&
      String(m.ownerUserId) !== userId &&
      ((email && m.email === email) || (phone && phone.length >= 10 && m.phone === phone))
  );
};

/**
 * Atomically links matching FamilyMember guest identities to the newly registered/authenticated individual account.
 */
export const linkEligibleFamilyRecordsToUser = async (user) => {
  const candidates = await findEligibleFamilyRecordsForUser(user);
  if (!candidates.length) return { linkedMembers: 0 };

  const userId = user._id || user.id;
  const now = new Date();
  let linkedMembers = 0;

  if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(userId))) {
    for (const member of candidates) {
      const claimed = await FamilyMember.findOneAndUpdate(
        { _id: member._id, linkedUserId: null, relationshipStatus: { $ne: 'REVOKED' } },
        {
          $set: {
            linkedUserId: userId,
            linkedAt: now,
            relationshipStatus: 'ACTIVE_LINKED'
          }
        },
        { new: true }
      );
      if (!claimed) continue;

      if (claimed.memberIdentityId) {
        await Identity.findOneAndUpdate(
          { _id: claimed.memberIdentityId, type: 'GUEST', userId: null },
          { $set: { type: 'LINKED', userId, linkedAt: now } }
        );
      }

      linkedMembers += 1;
      await writeIdentityAudit({
        action: 'FAMILY_MEMBER_ACCOUNT_LINKED',
        userId,
        identityId: claimed.memberIdentityId,
        details: `Linked family member profile (${claimed.relationship}) to individual user account`
      });
    }
    return { linkedMembers };
  }

  for (const member of candidates) {
    if (member.linkedUserId || member.relationshipStatus === 'REVOKED') continue;
    member.linkedUserId = String(userId);
    member.linkedAt = now;
    member.relationshipStatus = 'ACTIVE_LINKED';
    if (member.memberIdentityId && inMemoryIdentities.has(String(member.memberIdentityId))) {
      const memId = inMemoryIdentities.get(String(member.memberIdentityId));
      if (memId.type === 'GUEST' && !memId.userId) {
        memId.type = 'LINKED';
        memId.userId = String(userId);
        memId.linkedAt = now;
      }
    }
    linkedMembers += 1;
  }
  return { linkedMembers };
};

export const getDashboardSummary = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const context = String(req.query.context || 'all').trim();

    if (!isMongoConnected || !/^[0-9a-fA-F]{24}$/.test(String(userId))) {
      const members = Array.from(inMemoryFamilyMembers.values()).filter(
        (m) => String(m.ownerUserId) === String(userId) && m.relationshipStatus !== 'REVOKED'
      );
      return res.status(200).json({
        success: true,
        data: {
          context,
          counts: {
            appointments: { total: 0, upcoming: 0, completed: 0, cancelled: 0 },
            family: {
              total: members.length,
              managed: members.filter((m) => m.relationshipStatus === 'MANAGED').length,
              linked: members.filter((m) => m.relationshipStatus === 'ACTIVE_LINKED').length,
              pendingInvites: members.filter((m) => m.relationshipStatus === 'PENDING_INVITATION').length
            },
            pharmacy: { total: 0, active: 0, completed: 0, pending: 0 },
            blood: { total: 0, pending: 0, completed: 0, donations: 0 },
            labs: { total: 0, ready: 0, pending: 0 },
            payments: { total: 0, paid: 0, pending: 0, totalPaidAmount: 0 },
            guestHistory: { linkedTotal: 0, bloodRequests: 0, bloodDonations: 0, pharmacyOrders: 0 },
            support: { total: 0, open: 0, resolved: 0 }
          },
          familyMembers: members,
          upcomingAppointments: [],
          recentActivity: []
        }
      });
    }

    const [dbUser, ownIdentities, familyMembers, linkedClaims] = await Promise.all([
      User.findById(userId).select('-password'),
      Identity.find({ userId, type: { $in: ['REGISTERED', 'LINKED'] } }).select('_id type linkedAt'),
      FamilyMember.find({ ownerUserId: userId, relationshipStatus: { $ne: 'REVOKED' } }).sort({ createdAt: -1 }),
      TransactionClaim.find({ claimedByUserId: userId, status: 'claimed' })
    ]);

    const ownIdentityIds = ownIdentities.map((i) => i._id);
    const linkedIdentityIds = ownIdentities.filter((i) => i.type === 'LINKED').map((i) => i._id);

    let selectedMember = null;
    if (context !== 'all' && context !== 'self') {
      selectedMember = familyMembers.find((m) => String(m._id) === context);
      if (!selectedMember) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to access this family member context.'
        });
      }
    }

    // Build authorized query filters based on context
    const buildFamilyMemberIdentityIds = (permsKey) =>
      familyMembers
        .filter((m) => m.memberIdentityId && (m.accessPermissions?.[permsKey] ?? true))
        .map((m) => m.memberIdentityId);

    const canViewAppointments = selectedMember ? Boolean(selectedMember.accessPermissions?.viewAppointments ?? true) : true;
    const canViewPharmacy = selectedMember ? Boolean(selectedMember.accessPermissions?.viewPharmacy ?? true) : true;
    const canViewBlood = selectedMember ? Boolean(selectedMember.accessPermissions?.viewBloodRequests ?? true) : true;
    const canViewPayments = selectedMember ? Boolean(selectedMember.accessPermissions?.viewPayments ?? true) : true;
    const canViewLabs = selectedMember ? Boolean(selectedMember.accessPermissions?.viewLabReports ?? false) : true;

    let aptQuery = { _id: null };
    if (canViewAppointments) {
      if (context === 'self') {
        aptQuery = {
          $or: [
            { patientUserId: String(userId), familyMemberId: null },
            ...(ownIdentityIds.length ? [{ patientIdentityId: { $in: ownIdentityIds } }] : [])
          ]
        };
      } else if (selectedMember) {
        aptQuery = {
          $or: [
            { familyMemberId: selectedMember._id },
            ...(selectedMember.memberIdentityId ? [{ patientIdentityId: selectedMember.memberIdentityId }] : [])
          ]
        };
      } else {
        const famIdIds = buildFamilyMemberIdentityIds('viewAppointments');
        aptQuery = {
          $or: [
            { patientUserId: String(userId) },
            ...(ownIdentityIds.length ? [{ patientIdentityId: { $in: ownIdentityIds } }] : []),
            ...(famIdIds.length ? [{ patientIdentityId: { $in: famIdIds } }] : [])
          ]
        };
      }
    }

    const claimedReqIds = linkedClaims.filter((c) => c.serviceModule === 'blood_request').map((c) => c.transactionId);
    const claimedDonIds = linkedClaims.filter((c) => c.serviceModule === 'blood_donation').map((c) => c.transactionId);
    const claimedPharmIds = linkedClaims
      .filter((c) => ['pharmacy_order', 'pharmacy_prescription'].includes(c.serviceModule))
      .map((c) => c.transactionId);

    let bloodReqQuery = { _id: null };
    let bloodDonQuery = { _id: null };
    if (canViewBlood) {
      if (context === 'self') {
        bloodReqQuery = {
          $or: [
            { userId, familyMemberId: null },
            ...(ownIdentityIds.length ? [{ identityId: { $in: ownIdentityIds }, familyMemberId: null }, { patientIdentityId: { $in: ownIdentityIds } }] : []),
            ...(claimedReqIds.length ? [{ requestId: { $in: claimedReqIds } }] : [])
          ]
        };
        bloodDonQuery = {
          $or: [
            { userId, familyMemberId: null },
            ...(ownIdentityIds.length ? [{ identityId: { $in: ownIdentityIds }, familyMemberId: null }, { patientIdentityId: { $in: ownIdentityIds } }] : []),
            ...(claimedDonIds.length ? [{ donationId: { $in: claimedDonIds } }] : [])
          ]
        };
      } else if (selectedMember) {
        bloodReqQuery = {
          $or: [
            { familyMemberId: selectedMember._id },
            ...(selectedMember.memberIdentityId ? [{ patientIdentityId: selectedMember.memberIdentityId }] : [])
          ]
        };
        bloodDonQuery = {
          $or: [
            { familyMemberId: selectedMember._id },
            ...(selectedMember.memberIdentityId ? [{ patientIdentityId: selectedMember.memberIdentityId }] : [])
          ]
        };
      } else {
        const famIdIds = buildFamilyMemberIdentityIds('viewBloodRequests');
        bloodReqQuery = {
          $or: [
            { userId },
            ...(ownIdentityIds.length ? [{ identityId: { $in: ownIdentityIds } }, { patientIdentityId: { $in: ownIdentityIds } }] : []),
            ...(famIdIds.length ? [{ patientIdentityId: { $in: famIdIds } }] : []),
            ...(claimedReqIds.length ? [{ requestId: { $in: claimedReqIds } }] : [])
          ]
        };
        bloodDonQuery = {
          $or: [
            { userId },
            ...(ownIdentityIds.length ? [{ identityId: { $in: ownIdentityIds } }, { patientIdentityId: { $in: ownIdentityIds } }] : []),
            ...(famIdIds.length ? [{ patientIdentityId: { $in: famIdIds } }] : []),
            ...(claimedDonIds.length ? [{ donationId: { $in: claimedDonIds } }] : [])
          ]
        };
      }
    }

    let pharmQuery = { _id: null };
    if (canViewPharmacy) {
      if (context === 'self') {
        pharmQuery = {
          type: { $in: ['pharmacy_order', 'pharmacy_prescription'] },
          $or: [
            { userId, familyMemberId: null },
            ...(ownIdentityIds.length ? [{ identityId: { $in: ownIdentityIds }, familyMemberId: null }, { patientIdentityId: { $in: ownIdentityIds } }] : []),
            ...(claimedPharmIds.length ? [{ referenceNumber: { $in: claimedPharmIds } }] : [])
          ]
        };
      } else if (selectedMember) {
        pharmQuery = {
          type: { $in: ['pharmacy_order', 'pharmacy_prescription'] },
          $or: [
            { familyMemberId: selectedMember._id },
            ...(selectedMember.memberIdentityId ? [{ patientIdentityId: selectedMember.memberIdentityId }] : [])
          ]
        };
      } else {
        const famIdIds = buildFamilyMemberIdentityIds('viewPharmacy');
        pharmQuery = {
          type: { $in: ['pharmacy_order', 'pharmacy_prescription'] },
          $or: [
            { userId },
            ...(ownIdentityIds.length ? [{ identityId: { $in: ownIdentityIds } }, { patientIdentityId: { $in: ownIdentityIds } }] : []),
            ...(famIdIds.length ? [{ patientIdentityId: { $in: famIdIds } }] : []),
            ...(claimedPharmIds.length ? [{ referenceNumber: { $in: claimedPharmIds } }] : [])
          ]
        };
      }
    }

    const userPatientId = dbUser?.patientId || '';
    const billingQuery =
      canViewPayments && (context === 'all' || context === 'self') && userPatientId
        ? { patientId: userPatientId }
        : { _id: null };

    const labUhid = selectedMember
      ? selectedMember.patientRegistrationNumber
      : userPatientId;
    const labQuery = canViewLabs && labUhid ? { uhid: labUhid } : { _id: null };

    const supportQuery = {
      type: { $nin: ['pharmacy_order', 'pharmacy_prescription'] },
      $or: [{ userId }, ...(dbUser?.email ? [{ email: dbUser.email.toLowerCase() }] : [])]
    };

    const [
      appointments,
      bloodRequests,
      bloodDonations,
      pharmacyOrders,
      billings,
      labReports,
      supportEnquiries
    ] = await Promise.all([
      Appointment.find(aptQuery).sort({ date: -1, createdAt: -1 }),
      BloodRequest.find(bloodReqQuery).sort({ createdAt: -1 }),
      BloodDonation.find(bloodDonQuery).sort({ createdAt: -1 }),
      Enquiry.find(pharmQuery).sort({ createdAt: -1 }),
      Billing.find(billingQuery).sort({ createdAt: -1 }),
      LabReport.find(labQuery).sort({ createdAt: -1 }),
      Enquiry.find(supportQuery).sort({ createdAt: -1 })
    ]);

    const todayStr = new Date().toISOString().split('T')[0];
    const upcomingAppointments = appointments
      .filter((a) => ['Pending', 'Confirmed', 'Rescheduled'].includes(a.status) && (!a.date || a.date >= todayStr))
      .slice(0, 5);

    const linkedIdSet = new Set(linkedIdentityIds.map((id) => String(id)));
    const guestBloodReqs = bloodRequests.filter(
      (r) => r.isGuest || (r.identityId && linkedIdSet.has(String(r.identityId))) || claimedReqIds.includes(r.requestId)
    );
    const guestBloodDons = bloodDonations.filter(
      (d) => d.isGuest || (d.identityId && linkedIdSet.has(String(d.identityId))) || claimedDonIds.includes(d.donationId)
    );
    const guestPharm = pharmacyOrders.filter(
      (p) => p.isGuest || (p.identityId && linkedIdSet.has(String(p.identityId))) || claimedPharmIds.includes(p.referenceNumber)
    );

    const paidBills = billings.filter((b) => b.paymentStatus === 'Paid');
    const pendingBills = billings.filter((b) => b.paymentStatus !== 'Paid');
    const totalPaidAmount = paidBills.reduce((acc, b) => acc + Number(b.totalAmount || b.paidAmount || 0), 0);

    // Unified recent activity (deduplicated from real records)
    const activity = [
      ...appointments.slice(0, 8).map((a) => ({
        id: `apt-${a._id}`,
        service: 'Appointment',
        title: `${a.doctorName} (${a.departmentName})`,
        patientName: a.requestedForName || a.patientName,
        relationship: a.requestedForRelationship || '',
        reference: a.appointmentId,
        status: a.status,
        date: a.date || a.createdAt,
        timestamp: new Date(a.createdAt || a.date || Date.now()).getTime(),
        origin: 'registered'
      })),
      ...pharmacyOrders.slice(0, 8).map((p) => ({
        id: `phr-${p._id}`,
        service: 'Pharmacy',
        title: p.type === 'pharmacy_prescription' ? 'Prescription Upload' : 'Medicine Order',
        patientName: p.requestedForName || p.fullName,
        relationship: p.requestedForRelationship || '',
        reference: p.referenceNumber || String(p._id).slice(-8).toUpperCase(),
        status: p.status || 'received',
        date: p.createdAt,
        timestamp: new Date(p.createdAt || Date.now()).getTime(),
        origin: p.isGuest || (p.identityId && linkedIdSet.has(String(p.identityId))) ? 'guest' : 'registered'
      })),
      ...bloodRequests.slice(0, 8).map((b) => ({
        id: `bld-${b._id}`,
        service: 'Blood Request',
        title: `${b.bloodGroup} · ${b.component || 'Blood'} (${b.unitsNeeded || 1} unit)`,
        patientName: b.requestedForName || b.patientName,
        relationship: b.requestedForRelationship || '',
        reference: b.requestId,
        status: b.status,
        date: b.createdAt,
        timestamp: new Date(b.createdAt || Date.now()).getTime(),
        origin: b.isGuest || (b.identityId && linkedIdSet.has(String(b.identityId))) ? 'guest' : 'registered'
      })),
      ...labReports.slice(0, 5).map((l) => ({
        id: `lab-${l._id}`,
        service: 'Lab Report',
        title: l.testName,
        patientName: l.patientName,
        relationship: '',
        reference: l.reportId,
        status: l.status,
        date: l.orderedDate || l.createdAt,
        timestamp: new Date(l.createdAt || l.orderedDate || Date.now()).getTime(),
        origin: 'registered'
      }))
    ]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 12);

    return res.status(200).json({
      success: true,
      data: {
        context,
        counts: {
          appointments: {
            total: appointments.length,
            upcoming: upcomingAppointments.length,
            completed: appointments.filter((a) => a.status === 'Completed').length,
            cancelled: appointments.filter((a) => a.status === 'Cancelled').length
          },
          family: {
            total: familyMembers.length,
            managed: familyMembers.filter((m) => m.relationshipStatus === 'MANAGED').length,
            linked: familyMembers.filter((m) => m.relationshipStatus === 'ACTIVE_LINKED').length,
            pendingInvites: familyMembers.filter((m) => m.relationshipStatus === 'PENDING_INVITATION').length
          },
          pharmacy: {
            total: pharmacyOrders.length,
            active: pharmacyOrders.filter((p) => !['resolved', 'closed'].includes(p.status)).length,
            completed: pharmacyOrders.filter((p) => ['resolved', 'closed'].includes(p.status)).length,
            pending: pharmacyOrders.filter((p) => p.status === 'received').length
          },
          blood: {
            total: bloodRequests.length,
            pending: bloodRequests.filter((r) => ['Submitted', 'Under Review'].includes(r.status)).length,
            completed: bloodRequests.filter((r) => ['Issued', 'Completed'].includes(r.status)).length,
            donations: bloodDonations.length
          },
          labs: {
            total: labReports.length,
            ready: labReports.filter((l) => l.status === 'Result Ready').length,
            pending: labReports.filter((l) => l.status !== 'Result Ready').length
          },
          payments: {
            total: billings.length,
            paid: paidBills.length,
            pending: pendingBills.length,
            totalPaidAmount
          },
          guestHistory: {
            linkedTotal: guestBloodReqs.length + guestBloodDons.length + guestPharm.length,
            bloodRequests: guestBloodReqs.length,
            bloodDonations: guestBloodDons.length,
            pharmacyOrders: guestPharm.length
          },
          support: {
            total: supportEnquiries.length,
            open: supportEnquiries.filter((s) => s.status !== 'resolved').length,
            resolved: supportEnquiries.filter((s) => s.status === 'resolved').length
          }
        },
        familyMembers,
        upcomingAppointments,
        recentActivity: activity,
        labReports
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to load dashboard summary',
      error: error.message
    });
  }
};

export const getProfile = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    let profile = {
      id: userId,
      name: req.user.name || '',
      email: req.user.email || '',
      phone: req.user.phone || '',
      role: req.user.role || 'patient',
      patientId: req.user.patientId || '',
      bloodGroup: req.user.bloodGroup || '',
      gender: req.user.gender || '',
      dateOfBirth: req.user.dateOfBirth || '',
      address: req.user.address || '',
      pinCode: req.user.pinCode || '',
      createdAt: req.user.createdAt || null
    };

    let familyMembers = [];
    let caregiverConnections = [];
    let summary = {
      appointments: 0,
      bloodRequests: 0,
      bloodDonations: 0,
      pharmacyOrders: 0,
      linkedIdentities: 0
    };

    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(userId))) {
      const dbUser = await User.findById(userId).select('-password');
      if (dbUser) {
        profile = {
          id: dbUser._id,
          name: dbUser.name,
          email: dbUser.email,
          phone: dbUser.phone || '',
          role: dbUser.role,
          patientId: dbUser.patientId || '',
          bloodGroup: dbUser.bloodGroup || '',
          gender: dbUser.gender || '',
          dateOfBirth: dbUser.dateOfBirth || '',
          address: dbUser.address || '',
          pinCode: dbUser.pinCode || '',
          createdAt: dbUser.createdAt
        };
      }

      const [members, caregivers, identities] = await Promise.all([
        FamilyMember.find({ ownerUserId: userId, relationshipStatus: { $ne: 'REVOKED' } }).sort({ createdAt: -1 }),
        FamilyMember.find({ linkedUserId: userId, relationshipStatus: { $ne: 'REVOKED' } }).populate('ownerUserId', 'name email'),
        Identity.find({ userId }).select('_id')
      ]);

      familyMembers = members;
      caregiverConnections = caregivers;
      const identityIds = identities.map((i) => i._id);

      const [aptCount, brCount, bdCount, phCount] = await Promise.all([
        Appointment.countDocuments({
          $or: [
            { patientUserId: String(userId) },
            ...(identityIds.length ? [{ patientIdentityId: { $in: identityIds } }] : [])
          ]
        }),
        BloodRequest.countDocuments({
          $or: [
            { userId },
            ...(identityIds.length
              ? [{ identityId: { $in: identityIds } }, { patientIdentityId: { $in: identityIds } }]
              : [])
          ]
        }),
        BloodDonation.countDocuments({
          $or: [
            { userId },
            ...(identityIds.length
              ? [{ identityId: { $in: identityIds } }, { patientIdentityId: { $in: identityIds } }]
              : [])
          ]
        }),
        Enquiry.countDocuments({
          type: { $in: ['pharmacy_order', 'pharmacy_prescription'] },
          $or: [
            { userId },
            ...(identityIds.length
              ? [{ identityId: { $in: identityIds } }, { patientIdentityId: { $in: identityIds } }]
              : [])
          ]
        })
      ]);

      summary = {
        appointments: aptCount,
        bloodRequests: brCount,
        bloodDonations: bdCount,
        pharmacyOrders: phCount,
        linkedIdentities: identityIds.length
      };
    } else {
      familyMembers = Array.from(inMemoryFamilyMembers.values()).filter(
        (m) => String(m.ownerUserId) === String(userId) && m.relationshipStatus !== 'REVOKED'
      );
    }

    return res.status(200).json({
      success: true,
      data: {
        profile,
        familyMembers,
        caregiverConnections,
        summary
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to load profile',
      error: error.message
    });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const { name, phone, bloodGroup, gender, dateOfBirth, address, pinCode } = req.body;

    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(userId))) {
      const updates = {};
      if (typeof name === 'string' && name.trim()) updates.name = name.trim();
      if (typeof phone === 'string') updates.phone = normalizePhone(phone) || phone.trim();
      if (typeof bloodGroup === 'string') updates.bloodGroup = bloodGroup.trim();
      if (typeof gender === 'string') updates.gender = gender.trim();
      if (typeof dateOfBirth === 'string') updates.dateOfBirth = dateOfBirth.trim();
      if (typeof address === 'string') updates.address = address.trim();
      if (typeof pinCode === 'string') updates.pinCode = pinCode.trim();

      const updated = await User.findByIdAndUpdate(
        userId,
        { $set: updates },
        { new: true }
      ).select('-password');

      if (!updated) {
        return res.status(404).json({ success: false, message: 'User not found.' });
      }

      return res.status(200).json({
        success: true,
        message: 'Profile updated successfully.',
        data: updated
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: {
        ...req.user,
        name: name || req.user.name,
        phone: phone ?? req.user.phone,
        bloodGroup: bloodGroup ?? '',
        gender: gender ?? '',
        dateOfBirth: dateOfBirth ?? '',
        address: address ?? '',
        pinCode: pinCode ?? ''
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update profile',
      error: error.message
    });
  }
};

export const listFamilyMembers = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(userId))) {
      const members = await FamilyMember.find({
        ownerUserId: userId,
        relationshipStatus: { $ne: 'REVOKED' }
      }).sort({ createdAt: -1 });
      return res.status(200).json({ success: true, data: members });
    }

    const members = Array.from(inMemoryFamilyMembers.values()).filter(
      (m) => String(m.ownerUserId) === String(userId) && m.relationshipStatus !== 'REVOKED'
    );
    return res.status(200).json({ success: true, data: members });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to load family members',
      error: error.message
    });
  }
};

export const addFamilyMember = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const {
      name,
      relationship = 'Other',
      phone = '',
      email = '',
      bloodGroup = '',
      dateOfBirth = '',
      patientRegistrationNumber = '',
      age = null,
      gender = '',
      accessPermissions = {}
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Family member name is required.' });
    }

    const normalizedPhone = normalizePhone(phone);
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const ownerIdentity = await getOrCreateRegisteredIdentity(req.user);
    const mergedPerms = { ...DEFAULT_PERMISSIONS, ...(accessPermissions || {}) };

    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(userId))) {
      const memberIdentity = await Identity.create({
        type: 'GUEST',
        userId: null,
        mobile: normalizedPhone,
        email: normalizedEmail
      });

      const member = await FamilyMember.create({
        ownerUserId: userId,
        ownerIdentityId: ownerIdentity?._id || null,
        memberIdentityId: memberIdentity._id,
        patientRegistrationNumber: String(patientRegistrationNumber || '').trim(),
        name: String(name).trim(),
        relationship,
        relationshipStatus: 'MANAGED',
        accessPermissions: mergedPerms,
        phone: normalizedPhone,
        email: normalizedEmail,
        bloodGroup: bloodGroup || '',
        dateOfBirth: String(dateOfBirth || '').trim(),
        age: age ? Number(age) : null,
        gender: gender || ''
      });

      await writeIdentityAudit({
        action: 'FAMILY_MEMBER_ADDED',
        userId,
        identityId: memberIdentity._id,
        details: `Added family member (${relationship}) with centralized guest identity`
      });

      return res.status(201).json({
        success: true,
        message: 'Family member added successfully.',
        data: member
      });
    }

    const memIdStr = `gst_fam_${crypto.randomBytes(8).toString('hex')}`;
    inMemoryIdentities.set(memIdStr, {
      _id: memIdStr,
      type: 'GUEST',
      userId: null,
      mobile: normalizedPhone,
      email: normalizedEmail,
      createdAt: new Date()
    });

    const memberId = `fam_${crypto.randomBytes(6).toString('hex')}`;
    const member = {
      _id: memberId,
      ownerUserId: String(userId),
      ownerIdentityId: ownerIdentity?._id || null,
      memberIdentityId: memIdStr,
      patientRegistrationNumber: String(patientRegistrationNumber || '').trim(),
      name: String(name).trim(),
      relationship,
      relationshipStatus: 'MANAGED',
      accessPermissions: mergedPerms,
      phone: normalizedPhone,
      email: normalizedEmail,
      bloodGroup: bloodGroup || '',
      dateOfBirth: String(dateOfBirth || '').trim(),
      age: age ? Number(age) : null,
      gender: gender || '',
      linkedUserId: null,
      linkedAt: null,
      createdAt: new Date()
    };
    inMemoryFamilyMembers.set(memberId, member);

    return res.status(201).json({
      success: true,
      message: 'Family member added successfully.',
      data: member
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to add family member',
      error: error.message
    });
  }
};

export const updateFamilyMember = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const { id } = req.params;
    const { name, relationship, phone, email, bloodGroup, dateOfBirth, age, gender, patientRegistrationNumber } = req.body;

    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(id))) {
      const member = await FamilyMember.findOne({ _id: id, ownerUserId: userId });
      if (!member) {
        return res.status(404).json({ success: false, message: 'Family member not found.' });
      }

      if (typeof name === 'string' && name.trim()) member.name = name.trim();
      if (typeof relationship === 'string' && relationship.trim()) member.relationship = relationship;
      if (typeof phone === 'string') member.phone = normalizePhone(phone);
      if (typeof email === 'string') member.email = email.trim().toLowerCase();
      if (typeof bloodGroup === 'string') member.bloodGroup = bloodGroup;
      if (typeof dateOfBirth === 'string') member.dateOfBirth = dateOfBirth.trim();
      if (typeof patientRegistrationNumber === 'string') {
        member.patientRegistrationNumber = patientRegistrationNumber.trim();
      }
      if (age !== undefined) member.age = age ? Number(age) : null;
      if (typeof gender === 'string') member.gender = gender;

      await member.save();

      if (member.memberIdentityId && !member.linkedUserId) {
        await Identity.findOneAndUpdate(
          { _id: member.memberIdentityId, type: 'GUEST', userId: null },
          { $set: { mobile: member.phone, email: member.email } }
        );
      }

      return res.status(200).json({
        success: true,
        message: 'Family member updated.',
        data: member
      });
    }

    const mem = inMemoryFamilyMembers.get(String(id));
    if (!mem || String(mem.ownerUserId) !== String(userId)) {
      return res.status(404).json({ success: false, message: 'Family member not found.' });
    }
    if (typeof name === 'string' && name.trim()) mem.name = name.trim();
    if (typeof relationship === 'string') mem.relationship = relationship;
    if (typeof phone === 'string') mem.phone = normalizePhone(phone);
    if (typeof email === 'string') mem.email = email.trim().toLowerCase();
    if (typeof bloodGroup === 'string') mem.bloodGroup = bloodGroup;
    if (typeof dateOfBirth === 'string') mem.dateOfBirth = dateOfBirth.trim();
    if (age !== undefined) mem.age = age ? Number(age) : null;
    if (typeof gender === 'string') mem.gender = gender;

    return res.status(200).json({
      success: true,
      message: 'Family member updated.',
      data: mem
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update family member',
      error: error.message
    });
  }
};

export const updateFamilyPermissions = async (req, res) => {
  try {
    const userId = String(req.user._id || req.user.id);
    const { id } = req.params;
    const { accessPermissions, revoke = false } = req.body || {};

    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(id))) {
      const member = await FamilyMember.findById(id);
      if (!member) {
        return res.status(404).json({ success: false, message: 'Family relationship not found.' });
      }

      const isLinkedMember = member.linkedUserId && String(member.linkedUserId) === userId;
      const isOwner = String(member.ownerUserId) === userId;

      if (!isLinkedMember && !isOwner) {
        return res.status(403).json({ success: false, message: 'Not authorized to update permissions.' });
      }
      // Once linked to an independent adult account, only the independent user may expand permissions;
      // owner can only revoke their own managed link.
      if (member.linkedUserId && !isLinkedMember && !revoke) {
        return res.status(403).json({
          success: false,
          message: 'Only the linked account holder can modify delegated permissions.'
        });
      }

      if (revoke) {
        member.relationshipStatus = 'REVOKED';
        member.revokedAt = new Date();
      } else if (accessPermissions && typeof accessPermissions === 'object') {
        member.accessPermissions = {
          ...(member.accessPermissions?.toObject?.() || member.accessPermissions || DEFAULT_PERMISSIONS),
          ...accessPermissions
        };
      }

      await member.save();

      await writeIdentityAudit({
        action: revoke ? 'FAMILY_ACCESS_REVOKED' : 'FAMILY_PERMISSIONS_UPDATED',
        userId,
        identityId: member.memberIdentityId,
        details: revoke ? `Revoked relationship (${member.relationship})` : 'Updated delegated access permissions'
      });

      return res.status(200).json({
        success: true,
        message: revoke ? 'Family access revoked.' : 'Permissions updated.',
        data: member
      });
    }

    return res.status(404).json({ success: false, message: 'Family relationship not found.' });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update permissions',
      error: error.message
    });
  }
};

export const createFamilyInvitation = async (req, res) => {
  try {
    const userId = String(req.user._id || req.user.id);
    const { id } = req.params;
    const { intendedContact = '' } = req.body || {};

    const rawToken = `BSH-FAM-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(id))) {
      const member = await FamilyMember.findOne({ _id: id, ownerUserId: userId });
      if (!member) {
        return res.status(404).json({ success: false, message: 'Family member not found.' });
      }
      if (member.linkedUserId || member.relationshipStatus === 'ACTIVE_LINKED') {
        return res.status(409).json({ success: false, message: 'This family member already has a linked account.' });
      }
      if (member.relationshipStatus === 'REVOKED') {
        return res.status(400).json({ success: false, message: 'Cannot invite a revoked family relationship.' });
      }

      // Revoke any prior pending invitations for this family member
      await FamilyAccountInvitation.updateMany(
        { familyMemberId: member._id, status: 'pending' },
        { $set: { status: 'revoked' } }
      );

      const contact = String(intendedContact || member.email || member.phone || '').trim().toLowerCase();
      await FamilyAccountInvitation.create({
        familyMemberId: member._id,
        patientIdentityId: member.memberIdentityId,
        invitedByUserId: userId,
        intendedContact: contact,
        tokenHash,
        expiresAt,
        status: 'pending'
      });

      member.relationshipStatus = 'PENDING_INVITATION';
      await member.save();

      await writeIdentityAudit({
        action: 'FAMILY_INVITATION_CREATED',
        userId,
        identityId: member.memberIdentityId,
        details: `Created single-use account invitation for family member (${member.relationship})`
      });

      return res.status(201).json({
        success: true,
        message: 'Secure invitation generated. Share this code with your family member to connect their account.',
        data: {
          invitationToken: rawToken,
          expiresAt,
          intendedContact: contact
        }
      });
    }

    const mem = inMemoryFamilyMembers.get(String(id));
    if (!mem || String(mem.ownerUserId) !== userId) {
      return res.status(404).json({ success: false, message: 'Family member not found.' });
    }
    inMemoryInvitations.set(tokenHash, {
      familyMemberId: mem._id,
      patientIdentityId: mem.memberIdentityId,
      invitedByUserId: userId,
      tokenHash,
      expiresAt,
      status: 'pending'
    });
    mem.relationshipStatus = 'PENDING_INVITATION';
    return res.status(201).json({
      success: true,
      message: 'Secure invitation generated.',
      data: { invitationToken: rawToken, expiresAt }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to create invitation',
      error: error.message
    });
  }
};

export const acceptFamilyInvitation = async (req, res) => {
  try {
    const userId = String(req.user._id || req.user.id);
    const { invitationToken } = req.body || {};

    if (!invitationToken || !String(invitationToken).trim()) {
      return res.status(400).json({ success: false, message: 'Invitation code is required.' });
    }

    const tokenHash = hashToken(invitationToken);
    const now = new Date();

    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(userId)) {
      const invite = await FamilyAccountInvitation.findOneAndUpdate(
        {
          tokenHash,
          status: 'pending',
          expiresAt: { $gt: now }
        },
        {
          $set: {
            status: 'accepted',
            acceptedByUserId: userId,
            acceptedAt: now
          }
        },
        { new: true }
      );

      if (!invite) {
        return res.status(400).json({
          success: false,
          message: 'Invitation code is invalid, expired, or already used.'
        });
      }

      if (String(invite.invitedByUserId) === userId) {
        return res.status(400).json({
          success: false,
          message: 'You cannot accept your own family invitation.'
        });
      }

      const member = await FamilyMember.findOneAndUpdate(
        { _id: invite.familyMemberId, linkedUserId: null },
        {
          $set: {
            linkedUserId: userId,
            linkedAt: now,
            relationshipStatus: 'ACTIVE_LINKED'
          }
        },
        { new: true }
      );

      if (!member) {
        return res.status(409).json({
          success: false,
          message: 'This family profile is already linked to an account.'
        });
      }

      if (member.memberIdentityId) {
        await Identity.findOneAndUpdate(
          { _id: member.memberIdentityId, type: 'GUEST', userId: null },
          { $set: { type: 'LINKED', userId, linkedAt: now } }
        );
      }

      await writeIdentityAudit({
        action: 'FAMILY_INVITATION_ACCEPTED',
        userId,
        identityId: member.memberIdentityId,
        details: `Accepted family invitation and linked patient profile (${member.relationship})`
      });

      return res.status(200).json({
        success: true,
        message: 'Family profile connected! Your previous healthcare records are now accessible in your account.',
        data: { memberId: member._id, relationship: member.relationship }
      });
    }

    const memInvite = inMemoryInvitations.get(tokenHash);
    if (!memInvite || memInvite.status !== 'pending' || new Date(memInvite.expiresAt) <= now) {
      return res.status(400).json({ success: false, message: 'Invitation code is invalid, expired, or already used.' });
    }
    memInvite.status = 'accepted';
    memInvite.acceptedByUserId = userId;
    memInvite.acceptedAt = now;

    const mem = inMemoryFamilyMembers.get(String(memInvite.familyMemberId));
    if (mem && !mem.linkedUserId) {
      mem.linkedUserId = userId;
      mem.linkedAt = now;
      mem.relationshipStatus = 'ACTIVE_LINKED';
      if (mem.memberIdentityId && inMemoryIdentities.has(String(mem.memberIdentityId))) {
        const memId = inMemoryIdentities.get(String(mem.memberIdentityId));
        memId.type = 'LINKED';
        memId.userId = userId;
        memId.linkedAt = now;
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Family profile connected!'
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to accept invitation',
      error: error.message
    });
  }
};

export const deleteFamilyMember = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const { id } = req.params;

    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(id))) {
      const deleted = await FamilyMember.findOneAndDelete({ _id: id, ownerUserId: userId });
      if (!deleted) {
        return res.status(404).json({ success: false, message: 'Family member not found.' });
      }
      await FamilyAccountInvitation.updateMany(
        { familyMemberId: deleted._id, status: 'pending' },
        { $set: { status: 'revoked' } }
      );
      return res.status(200).json({
        success: true,
        message: 'Family member removed. Existing transaction records remain preserved.'
      });
    }

    const mem = inMemoryFamilyMembers.get(String(id));
    if (!mem || String(mem.ownerUserId) !== String(userId)) {
      return res.status(404).json({ success: false, message: 'Family member not found.' });
    }
    inMemoryFamilyMembers.delete(String(id));
    return res.status(200).json({
      success: true,
      message: 'Family member removed.'
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete family member',
      error: error.message
    });
  }
};

export const linkMemberAccount = async (req, res) => {
  try {
    const result = await linkEligibleFamilyRecordsToUser(req.user);
    return res.status(200).json({
      success: true,
      message:
        result.linkedMembers > 0
          ? `Linked ${result.linkedMembers} family record(s) to your account.`
          : 'No matching unclaimed family records were found.',
      linkedMembers: result.linkedMembers
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to link family member records',
      error: error.message
    });
  }
};

import crypto from 'crypto';
import User from '../models/User.js';
import FamilyMember from '../models/FamilyMember.js';
import Identity from '../models/Identity.js';
import BloodRequest from '../models/BloodRequest.js';
import BloodDonation from '../models/BloodDonation.js';
import { Enquiry } from '../models/Enquiry.js';
import Appointment from '../models/Appointment.js';
import { isMongoConnected } from '../config/db.js';
import {
  getOrCreateRegisteredIdentity,
  writeIdentityAudit,
  inMemoryIdentities
} from '../services/identityService.js';

export const inMemoryFamilyMembers = new Map();

const normalizePhone = (phone = '') => {
  const digits = String(phone).replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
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
      ownerUserId: userId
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
  if (!mem || String(mem.ownerUserId) !== String(userId)) return null;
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
      ownerUserId: { $ne: userId },
      $or: orConditions
    }).select('_id name relationship memberIdentityId ownerUserId createdAt');
    return members;
  }

  return Array.from(inMemoryFamilyMembers.values()).filter(
    (m) =>
      !m.linkedUserId &&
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
      // Atomic conditional claim on FamilyMember
      const claimed = await FamilyMember.findOneAndUpdate(
        { _id: member._id, linkedUserId: null },
        { $set: { linkedUserId: userId, linkedAt: now } },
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
    if (member.linkedUserId) continue;
    member.linkedUserId = String(userId);
    member.linkedAt = now;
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

      familyMembers = await FamilyMember.find({ ownerUserId: userId }).sort({ createdAt: -1 });
      const identities = await Identity.find({ userId }).select('_id');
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
        (m) => String(m.ownerUserId) === String(userId)
      );
    }

    return res.status(200).json({
      success: true,
      data: {
        profile,
        familyMembers,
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
      const members = await FamilyMember.find({ ownerUserId: userId }).sort({ createdAt: -1 });
      return res.status(200).json({ success: true, data: members });
    }

    const members = Array.from(inMemoryFamilyMembers.values()).filter(
      (m) => String(m.ownerUserId) === String(userId)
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
      age = null,
      gender = ''
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Family member name is required.' });
    }

    const normalizedPhone = normalizePhone(phone);
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const ownerIdentity = await getOrCreateRegisteredIdentity(req.user);

    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(userId))) {
      // Create a centralized GUEST Identity for this family member so requests made
      // on their behalf can be linked when they register their own individual account.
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
        name: String(name).trim(),
        relationship,
        phone: normalizedPhone,
        email: normalizedEmail,
        bloodGroup: bloodGroup || '',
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
      name: String(name).trim(),
      relationship,
      phone: normalizedPhone,
      email: normalizedEmail,
      bloodGroup: bloodGroup || '',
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
    const { name, relationship, phone, email, bloodGroup, age, gender } = req.body;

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

export const deleteFamilyMember = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const { id } = req.params;

    if (isMongoConnected && /^[0-9a-fA-F]{24}$/.test(String(id))) {
      const deleted = await FamilyMember.findOneAndDelete({ _id: id, ownerUserId: userId });
      if (!deleted) {
        return res.status(404).json({ success: false, message: 'Family member not found.' });
      }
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

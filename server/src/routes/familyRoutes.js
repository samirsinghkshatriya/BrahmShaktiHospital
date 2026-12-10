import express from 'express';
import { verifyToken } from '../middleware/auth.js';
import {
  getDashboardSummary,
  getProfile,
  updateProfile,
  listFamilyMembers,
  addFamilyMember,
  updateFamilyMember,
  updateFamilyPermissions,
  createFamilyInvitation,
  acceptFamilyInvitation,
  deleteFamilyMember,
  linkMemberAccount
} from '../controllers/familyController.js';

const router = express.Router();

router.use(verifyToken);

router.get('/dashboard/summary', getDashboardSummary);
router.get('/profile', getProfile);
router.put('/profile', updateProfile);

router.get('/members', listFamilyMembers);
router.post('/members', addFamilyMember);
router.put('/members/:id', updateFamilyMember);
router.put('/members/:id/permissions', updateFamilyPermissions);
router.post('/members/:id/invite', createFamilyInvitation);
router.delete('/members/:id', deleteFamilyMember);

router.post('/invitations/accept', acceptFamilyInvitation);
router.post('/link-member-account', linkMemberAccount);

export default router;

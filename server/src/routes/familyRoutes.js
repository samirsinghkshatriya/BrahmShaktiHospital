import express from 'express';
import { verifyToken } from '../middleware/auth.js';
import {
  getProfile,
  updateProfile,
  listFamilyMembers,
  addFamilyMember,
  updateFamilyMember,
  deleteFamilyMember,
  linkMemberAccount
} from '../controllers/familyController.js';

const router = express.Router();

router.use(verifyToken);

router.get('/profile', getProfile);
router.put('/profile', updateProfile);

router.get('/members', listFamilyMembers);
router.post('/members', addFamilyMember);
router.put('/members/:id', updateFamilyMember);
router.delete('/members/:id', deleteFamilyMember);

router.post('/link-member-account', linkMemberAccount);

export default router;

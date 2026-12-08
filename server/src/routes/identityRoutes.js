import express from 'express';
import { verifyToken } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/identityMiddleware.js';
import {
  getGuestSessionStatus,
  initGuestSession,
  getEligibleGuestHistory,
  linkGuestHistory,
  declineGuestLinking,
  recoverTransactionClaim,
  getMyUnifiedHistory
} from '../controllers/identityController.js';

const router = express.Router();
const identityLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 100 });

router.use(identityLimiter);

// Public guest session lifecycle (only permitted for guestAllowed services)
router.get('/guest-status', getGuestSessionStatus);
router.post('/guest-session', initGuestSession);

// Authenticated account linking, cross-device recovery, and unified history
router.get('/eligible-history', verifyToken, getEligibleGuestHistory);
router.post('/link-history', verifyToken, linkGuestHistory);
router.post('/decline-link', verifyToken, declineGuestLinking);
router.post('/recover-claim', verifyToken, recoverTransactionClaim);
router.get('/my-history', verifyToken, getMyUnifiedHistory);

export default router;

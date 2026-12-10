import express from 'express';
import { verifyToken, requireRole, requirePasswordChanged } from '../../middleware/auth.js';
import { STAFF_ROLES } from '../../permissions/rbac.js';
import { getStaffPortalDashboard } from './staffPortalController.js';

const router = express.Router();

router.use(verifyToken, requireRole(...STAFF_ROLES), requirePasswordChanged);

router.get('/dashboard', getStaffPortalDashboard);

export default router;

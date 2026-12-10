import express from 'express';
import { verifyToken, requireRole, requirePasswordChanged } from '../../middleware/auth.js';
import { ROLES } from '../../permissions/rbac.js';
import { getDoctorPortalDashboard } from './doctorPortalController.js';

const router = express.Router();

router.use(verifyToken, requireRole(ROLES.DOCTOR), requirePasswordChanged);

router.get('/dashboard', getDoctorPortalDashboard);

export default router;

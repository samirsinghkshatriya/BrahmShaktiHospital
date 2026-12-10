import express from 'express';
import { verifyToken, requireRole, requirePermission } from '../../middleware/auth.js';
import { PERMISSIONS, ROLES } from '../../permissions/rbac.js';
import {
  getAdminOperationsSummary,
  listDoctorsWithAccounts,
  previewDoctorUsername,
  createDoctorAccountForProfile,
  runDoctorSeedFromAdmin,
  listStaffAccounts,
  createStaffAccount,
  updateManagedAccountStatus,
  resetManagedAccountPassword
} from './adminAccountController.js';

const router = express.Router();

router.use(verifyToken, requireRole(ROLES.ADMIN, ROLES.SUPER_ADMIN));

router.get('/summary', getAdminOperationsSummary);
router.get('/doctors', requirePermission(PERMISSIONS.DOCTORS_READ), listDoctorsWithAccounts);
router.get('/doctors/preview-username', requirePermission(PERMISSIONS.DOCTORS_CREATE), previewDoctorUsername);
router.post('/doctors/account', requirePermission(PERMISSIONS.DOCTORS_CREATE), createDoctorAccountForProfile);
router.post('/doctors/provision-existing', requirePermission(PERMISSIONS.DOCTORS_CREATE), runDoctorSeedFromAdmin);

router.get('/staff', requirePermission(PERMISSIONS.STAFF_READ), listStaffAccounts);
router.post('/staff', requirePermission(PERMISSIONS.STAFF_CREATE), createStaffAccount);

router.patch('/accounts/:id/status', requirePermission(PERMISSIONS.DOCTORS_DEACTIVATE, PERMISSIONS.STAFF_DEACTIVATE), updateManagedAccountStatus);
router.post('/accounts/:id/reset-password', requirePermission(PERMISSIONS.DOCTORS_RESET_PASSWORD, PERMISSIONS.STAFF_UPDATE), resetManagedAccountPassword);

export default router;

import express from 'express';
import { verifyToken, requireRole, requirePermission } from '../../middleware/auth.js';
import { PERMISSIONS, ROLES } from '../../permissions/rbac.js';
import {
  getSuperAdminSummary,
  listInternalUsers,
  createAdminAccount,
  updateInternalUserStatus,
  updateInternalUserPermissions,
  resetInternalUserPassword,
  getAuditLogs
} from './superAdminController.js';

const router = express.Router();

router.use(verifyToken, requireRole(ROLES.SUPER_ADMIN));

router.get('/summary', requirePermission(PERMISSIONS.AUDIT_READ, PERMISSIONS.ADMINS_READ), getSuperAdminSummary);
router.get('/users', requirePermission(PERMISSIONS.ADMINS_READ), listInternalUsers);
router.post('/admins', requirePermission(PERMISSIONS.ADMINS_CREATE), createAdminAccount);
router.patch('/users/:id/status', requirePermission(PERMISSIONS.ADMINS_DEACTIVATE), updateInternalUserStatus);
router.patch('/users/:id/permissions', requirePermission(PERMISSIONS.PERMISSIONS_MANAGE), updateInternalUserPermissions);
router.post('/users/:id/reset-password', requirePermission(PERMISSIONS.DOCTORS_RESET_PASSWORD), resetInternalUserPassword);
router.get('/audit-logs', requirePermission(PERMISSIONS.AUDIT_READ), getAuditLogs);

export default router;

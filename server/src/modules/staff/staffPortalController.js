import Appointment from '../../models/Appointment.js';
import BloodRequest from '../../models/BloodRequest.js';
import { Enquiry } from '../../models/Enquiry.js';
import LabReport from '../../models/LabReport.js';
import Billing from '../../models/Billing.js';
import { isMongoConnected } from '../../config/db.js';
import { PERMISSIONS, hasPermission } from '../../permissions/rbac.js';

export const getStaffPortalDashboard = async (req, res, next) => {
  try {
    const user = req.user;
    const todayStr = new Date().toISOString().split('T')[0];

    const canAppointments = hasPermission(user, PERMISSIONS.APPOINTMENTS_READ);
    const canPharmacy = hasPermission(user, PERMISSIONS.PHARMACY_ORDERS_READ);
    const canBlood = hasPermission(user, PERMISSIONS.BLOOD_REQUESTS_READ);
    const canLabs = hasPermission(user, PERMISSIONS.LAB_REPORTS_READ);
    const canPayments = hasPermission(user, PERMISSIONS.PAYMENTS_READ);

    const summary = {
      employeeId: user.employeeId || 'BSH-STAFF',
      department: user.departmentId || user.staffCategory || user.role,
      designation: user.designation || user.role,
      permissions: req.effectivePermissions || [],
      modules: {}
    };

    if (!isMongoConnected) {
      return res.status(200).json({ success: true, data: summary });
    }

    const tasks = [];

    if (canAppointments) {
      tasks.push(
        Promise.all([
          Appointment.countDocuments({ date: todayStr, status: { $in: ['Pending', 'Confirmed'] } }),
          Appointment.countDocuments({ status: 'Completed' }),
          Appointment.find({ date: { $gte: todayStr } }).sort({ date: 1 }).limit(8)
        ]).then(([todayCount, completedCount, recent]) => {
          summary.modules.appointments = { todayCount, completedCount, recent };
        })
      );
    }

    if (canPharmacy) {
      tasks.push(
        Promise.all([
          Enquiry.countDocuments({ type: { $in: ['pharmacy_order', 'pharmacy_prescription'] }, status: 'received' }),
          Enquiry.countDocuments({ type: { $in: ['pharmacy_order', 'pharmacy_prescription'] }, status: 'resolved' }),
          Enquiry.find({ type: { $in: ['pharmacy_order', 'pharmacy_prescription'] } }).sort({ createdAt: -1 }).limit(8)
        ]).then(([pendingCount, completedCount, recent]) => {
          summary.modules.pharmacy = { pendingCount, completedCount, recent };
        })
      );
    }

    if (canBlood) {
      tasks.push(
        Promise.all([
          BloodRequest.countDocuments({ status: { $in: ['Submitted', 'Under Review'] } }),
          BloodRequest.countDocuments({ status: { $in: ['Issued', 'Completed'] } }),
          BloodRequest.find({}).sort({ createdAt: -1 }).limit(8)
        ]).then(([pendingCount, completedCount, recent]) => {
          summary.modules.bloodBank = { pendingCount, completedCount, recent };
        })
      );
    }

    if (canLabs) {
      tasks.push(
        Promise.all([
          LabReport.countDocuments({ status: { $ne: 'Result Ready' } }),
          LabReport.countDocuments({ status: 'Result Ready' }),
          LabReport.find({}).sort({ createdAt: -1 }).limit(8)
        ]).then(([pendingCount, readyCount, recent]) => {
          summary.modules.laboratory = { pendingCount, readyCount, recent };
        })
      );
    }

    if (canPayments) {
      tasks.push(
        Promise.all([
          Billing.countDocuments({ paymentStatus: 'Pending' }),
          Billing.countDocuments({ paymentStatus: 'Paid' }),
          Billing.find({}).sort({ createdAt: -1 }).limit(8)
        ]).then(([pendingCount, paidCount, recent]) => {
          summary.modules.billing = { pendingCount, paidCount, recent };
        })
      );
    }

    await Promise.all(tasks);

    return res.status(200).json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
};

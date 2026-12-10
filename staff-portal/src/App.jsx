import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './shared/ProtectedRoute';
import InternalPortalLoginPage from './shared/InternalPortalLoginPage';
import ForcePasswordChangePage from './shared/ForcePasswordChangePage';
import SuperAdminDashboardPage from './portals/super-admin/pages/SuperAdminDashboardPage';
import AdminDashboardPage from './portals/admin/pages/AdminDashboardPage';
import AdminAccountsProvisioningPage from './portals/admin/pages/AdminAccountsProvisioningPage';
import AdminAppointmentsPage from './portals/admin/pages/AdminAppointmentsPage';
import AdminOperationsPage from './portals/admin/pages/AdminOperationsPage';
import DoctorPortalDashboardPage from './portals/doctor/pages/DoctorPortalDashboardPage';
import StaffPortalDashboardPage from './portals/staff/pages/StaffPortalDashboardPage';
import { STAFF_ROLES } from './shared/permissions';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-right" />
        <Routes>
          <Route path="/" element={<InternalPortalLoginPage />} />
          <Route path="/login" element={<InternalPortalLoginPage />} />

          {/* Role-Specific Internal Logins (No Public Registration) */}
          <Route path="/super-admin/login" element={<InternalPortalLoginPage portal="super-admin" />} />
          <Route path="/admin/login" element={<InternalPortalLoginPage portal="admin" />} />
          <Route path="/doctor/login" element={<InternalPortalLoginPage portal="doctor" />} />
          <Route path="/staff/login" element={<InternalPortalLoginPage portal="staff" />} />

          <Route
            path="/change-password"
            element={
              <ProtectedRoute allowMustChangePassword>
                <ForcePasswordChangePage />
              </ProtectedRoute>
            }
          />

          {/* Super Admin Portal */}
          <Route
            path="/super-admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['superadmin']}>
                <SuperAdminDashboardPage />
              </ProtectedRoute>
            }
          />

          {/* Admin Portal */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/accounts"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <AdminAccountsProvisioningPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/appointments"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <AdminAppointmentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/operations"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <AdminOperationsPage />
              </ProtectedRoute>
            }
          />

          {/* Doctor Portal */}
          <Route
            path="/doctor/dashboard"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DoctorPortalDashboardPage />
              </ProtectedRoute>
            }
          />

          {/* Staff Portal */}
          <Route
            path="/staff/dashboard"
            element={
              <ProtectedRoute allowedRoles={STAFF_ROLES}>
                <StaffPortalDashboardPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/unauthorized"
            element={
              <div className="min-h-screen flex items-center justify-center p-6 text-center">
                <div className="bg-white rounded-3xl border border-slate-200 p-8 max-w-md space-y-3">
                  <h1 className="text-xl font-black text-rose-700">Unauthorized Access</h1>
                  <p className="text-xs text-slate-600">
                    Your account does not have permission to access this portal.
                  </p>
                </div>
              </div>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

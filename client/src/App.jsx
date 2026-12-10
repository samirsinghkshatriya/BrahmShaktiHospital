import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import ScrollToTop from './components/common/ScrollToTop';

// Layouts
import PublicLayout from './layouts/PublicLayout';
import DashboardLayout from './layouts/DashboardLayout';

// Public Pages
import HomePage from './pages/public/HomePage';
import AboutPage from './pages/public/AboutPage';
import DepartmentsPage from './pages/public/DepartmentsPage';
import DepartmentDetailPage from './pages/public/DepartmentDetailPage';
import DoctorsPage from './pages/public/DoctorsPage';
import DoctorProfilePage from './pages/public/DoctorProfilePage';
import ConsultationPage from './pages/public/ConsultationPage';
import PatientTypePage from './pages/public/PatientTypePage';
import NewPatientRegisterPage from './pages/public/NewPatientRegisterPage';
import OpdServicesPage from './pages/public/OpdServicesPage';
import IpdServicesPage from './pages/public/IpdServicesPage';
import BloodBankPage from './pages/public/BloodBankPage';
import BloodAvailabilityPage from './pages/public/BloodAvailabilityPage';
import BloodDonatePage from './pages/public/BloodDonatePage';
import BloodRequestPage from './pages/public/BloodRequestPage';
import BloodTrackPage from './pages/public/BloodTrackPage';
import BloodEligibilityPage from './pages/public/BloodEligibilityPage';
import BloodFaqPage from './pages/public/BloodFaqPage';
import PharmacyPage from './pages/public/PharmacyPage';
import FacilitiesPage from './pages/public/FacilitiesPage';
import ContactPage from './pages/public/ContactPage';
import LabResultsPage from './pages/public/LabResultsPage';
import SearchPage from './pages/public/SearchPage';
import PrivacyPolicyPage from './pages/public/PrivacyPolicyPage';
import TermsOfUsePage from './pages/public/TermsOfUsePage';
import EventDetailPage from './pages/public/EventDetailPage';
import LocationGuidePage from './pages/public/LocationGuidePage';

// Auth Pages & Guards
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import UnauthorizedPage from './pages/auth/UnauthorizedPage';
import ProtectedRoute from './components/auth/ProtectedRoute';
import GuestHistoryLinkPrompt from './components/auth/GuestHistoryLinkPrompt';

// Dedicated Role Portals
import InternalPortalLoginPage from './portals/shared/InternalPortalLoginPage';
import ForcePasswordChangePage from './portals/shared/ForcePasswordChangePage';
import SuperAdminDashboardPage from './portals/super-admin/pages/SuperAdminDashboardPage';
import AdminAccountsProvisioningPage from './portals/admin/pages/AdminAccountsProvisioningPage';
import DoctorPortalDashboardPage from './portals/doctor/pages/DoctorPortalDashboardPage';
import StaffPortalDashboardPage from './portals/staff/pages/StaffPortalDashboardPage';
import { STAFF_ROLES } from './portals/shared/permissions';

// Admin Pages
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import PatientManagementPage from './pages/admin/PatientManagementPage';
import DoctorManagementPage from './pages/admin/DoctorManagementPage';
import AppointmentManagementPage from './pages/admin/AppointmentManagementPage';
import DepartmentManagementPage from './pages/admin/DepartmentManagementPage';
import BloodBankManagementPage from './pages/admin/BloodBankManagementPage';
import PharmacyManagementPage from './pages/admin/PharmacyManagementPage';
import BillingManagementPage from './pages/admin/BillingManagementPage';
import ReportsPage from './pages/admin/ReportsPage';
import DoctorLeaveCalendarPage from './pages/admin/DoctorLeaveCalendarPage';
import AdminGalleryPage from './pages/admin/AdminGalleryPage';
import AdminInquiriesPage from './pages/admin/AdminInquiriesPage';
import AdminEventsPage from './pages/admin/AdminEventsPage';
import AdminLocationPage from './pages/admin/AdminLocationPage';
import AdminNewsPage from './pages/admin/AdminNewsPage';

// Specialized Role Dashboards
import DoctorDashboardPage from './pages/doctor/DoctorDashboardPage';
import PharmacistDashboardPage from './pages/pharmacist/PharmacistDashboardPage';
import SupplierDashboardPage from './pages/supplier/SupplierDashboardPage';
import ReceptionistDashboardPage from './pages/receptionist/ReceptionistDashboardPage';
import PatientDashboardPage from './pages/patient/PatientDashboardPage';

export default function App() {
  return (
    <>
      <ScrollToTop />
      <GuestHistoryLinkPrompt />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            background: '#12304A',
            color: '#FFFFFF',
            fontSize: '13px',
            borderRadius: '12px'
          }
        }}
      />

      <Routes>
        {/* Public Website Routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage section="overview" />} />
          <Route path="/about/hospital" element={<AboutPage section="hospital" />} />
          <Route path="/about/history" element={<AboutPage section="history" />} />
          <Route path="/about/vision-mission" element={<AboutPage section="vision-mission" />} />
          <Route path="/about/leadership" element={<AboutPage section="leadership" />} />
          <Route path="/about/facilities" element={<AboutPage section="facilities" />} />
          <Route path="/about/accreditations" element={<AboutPage section="accreditations" />} />
          <Route path="/about/patient-rights" element={<AboutPage section="patient-rights" />} />
          <Route path="/about/:section" element={<AboutPage />} />
          <Route path="/departments" element={<DepartmentsPage />} />
          <Route path="/departments/:id" element={<DepartmentDetailPage />} />
          <Route path="/doctors" element={<DoctorsPage />} />
          <Route path="/find-a-doctor" element={<DoctorsPage />} />
          <Route path="/doctors/:id" element={<DoctorProfilePage />} />
          <Route path="/services/opd" element={<OpdServicesPage />} />
          <Route path="/services/ipd" element={<IpdServicesPage />} />
          <Route path="/blood-bank" element={<BloodBankPage />} />
          <Route path="/blood-bank/availability" element={<BloodAvailabilityPage />} />
          <Route path="/blood-bank/donate" element={<BloodDonatePage />} />
          <Route path="/blood-bank/request" element={<BloodRequestPage />} />
          <Route path="/blood-bank/track" element={<BloodTrackPage />} />
          <Route path="/blood-bank/track-status" element={<BloodTrackPage />} />
          <Route path="/blood-bank/eligibility" element={<BloodEligibilityPage />} />
          <Route path="/blood-bank/faq" element={<BloodFaqPage />} />
          <Route path="/pharmacy" element={<PharmacyPage mode="landing" />} />
          <Route path="/pharmacy/medicines" element={<PharmacyPage mode="search" />} />
          <Route path="/pharmacy/upload-prescription" element={<PharmacyPage mode="upload" />} />
          <Route path="/pharmacy/track" element={<PharmacyPage mode="track" />} />
          <Route path="/pharmacy/payment-success" element={<PharmacyPage mode="track" />} />
          <Route path="/facilities" element={<FacilitiesPage />} />
          <Route path="/lab-results" element={<LabResultsPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms-of-use" element={<TermsOfUsePage />} />
          <Route path="/terms" element={<TermsOfUsePage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />
          <Route path="/events" element={<EventDetailPage />} />
          <Route path="/location-and-directions" element={<LocationGuidePage />} />
          <Route path="/how-to-reach" element={<LocationGuidePage />} />
          <Route path="/location" element={<LocationGuidePage />} />
        </Route>

        {/* Authentication Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        {/* Dedicated Internal Portal Logins (No Public Registration) */}
        <Route path="/super-admin/login" element={<InternalPortalLoginPage portal="super-admin" />} />
        <Route path="/admin/login" element={<InternalPortalLoginPage portal="admin" />} />
        <Route path="/doctor/login" element={<InternalPortalLoginPage portal="doctor" />} />
        <Route path="/staff/login" element={<InternalPortalLoginPage portal="staff" />} />
        <Route
          path="/internal/change-password"
          element={
            <ProtectedRoute allowMustChangePassword>
              <ForcePasswordChangePage />
            </ProtectedRoute>
          }
        />

        {/* Dedicated Super Admin Portal */}
        <Route
          path="/super-admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={['superadmin']}>
              <SuperAdminDashboardPage />
            </ProtectedRoute>
          }
        />

        {/* Dedicated Staff Portal */}
        <Route
          path="/staff/dashboard"
          element={
            <ProtectedRoute allowedRoles={STAFF_ROLES}>
              <StaffPortalDashboardPage />
            </ProtectedRoute>
          }
        />

        {/* Dedicated Doctor Portal */}
        <Route
          path="/doctor/dashboard"
          element={
            <ProtectedRoute allowedRoles={['doctor']}>
              <DoctorPortalDashboardPage />
            </ProtectedRoute>
          }
        />

        {/* Standalone Appointment Portal (isolated OPD web app, no login required) */}
        <Route path="/bookappointment" element={<ConsultationPage />} />
        <Route path="/bookappointment/patient-type" element={<PatientTypePage />} />
        <Route path="/bookappointment/new-patient" element={<NewPatientRegisterPage />} />
        <Route path="/book-appointment" element={<ConsultationPage />} />
        <Route path="/appointments" element={<ConsultationPage />} />
        <Route path="/consultation" element={<ConsultationPage />} />
        <Route path="/opd-booking" element={<ConsultationPage />} />

        {/* Dedicated Standalone Patient Portal (Matching Reference UI) */}
        <Route
          path="/patient/dashboard"
          element={
            <ProtectedRoute allowedRoles={['patient', 'admin', 'superadmin']}>
              <PatientDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient-portal"
          element={
            <ProtectedRoute allowedRoles={['patient', 'admin', 'superadmin']}>
              <PatientDashboardPage />
            </ProtectedRoute>
          }
        />

        {/* Protected Admin & Clinical Dashboards */}
        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          {/* Admin / Super Admin Core Modules */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/patients"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin', 'receptionist', 'doctor']}>
                <PatientManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/doctors"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <DoctorManagementPage />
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
            path="/admin/leaves"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin', 'doctor', 'receptionist']}>
                <DoctorLeaveCalendarPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/appointments"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin', 'receptionist', 'doctor']}>
                <AppointmentManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/departments"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <DepartmentManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/blood-bank"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin', 'blood_bank_technician']}>
                <BloodBankManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/pharmacy"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin', 'pharmacist']}>
                <PharmacyManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/billing"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin', 'receptionist', 'pharmacist']}>
                <BillingManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/gallery"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <AdminGalleryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/inquiries"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin', 'receptionist']}>
                <AdminInquiriesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/events"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <AdminEventsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/location"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <AdminLocationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/news"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <AdminNewsPage />
              </ProtectedRoute>
            }
          />

          {/* Role-Specific Dashboards */}
          <Route
            path="/pharmacist/dashboard"
            element={
              <ProtectedRoute allowedRoles={['pharmacist', 'admin', 'superadmin']}>
                <PharmacistDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supplier/dashboard"
            element={
              <ProtectedRoute allowedRoles={['supplier', 'admin', 'superadmin']}>
                <SupplierDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/receptionist/dashboard"
            element={
              <ProtectedRoute allowedRoles={['receptionist', 'admin', 'superadmin']}>
                <ReceptionistDashboardPage />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import ScrollToTop from './components/common/ScrollToTop';

// Layouts
import PublicLayout from './layouts/PublicLayout';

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

// Specialized Patient Dashboard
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


        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

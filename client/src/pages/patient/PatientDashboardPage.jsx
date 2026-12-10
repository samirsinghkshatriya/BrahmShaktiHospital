import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  User,
  Users,
  CreditCard,
  FileText,
  Activity,
  CheckCircle2,
  Phone,
  PhoneCall,
  Printer,
  X,
  RefreshCw,
  Loader2,
  LogOut,
  LayoutDashboard,
  Headphones,
  FlaskConical,
  Receipt,
  Plus,
  AlertCircle,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  Menu,
  Droplet,
  Pill,
  Link2,
  Mail,
  History,
  ArrowUpRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import toast from 'react-hot-toast';
import ProfileAndFamilySection from '../../components/patient/ProfileAndFamilySection';

const formatCleanFullName = (rawName = '') => {
  const cleaned = String(rawName || '')
    .replace(/^(mr|mrs|ms|miss|dr|shri|smt)\.?\s+/i, '')
    .trim();
  return cleaned || String(rawName || '').trim() || 'Patient';
};

export const PatientDashboardPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // Tabs: 'dashboard' | 'profile' | 'appointments' | 'payments' | 'services' | 'guest' | 'labs' | 'support'
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Patient context selector: 'all' | 'self' | <familyMemberId>
  const [patientContext, setPatientContext] = useState('all');

  const [appointments, setAppointments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [serviceHistory, setServiceHistory] = useState({
    bloodRequests: [],
    bloodDonations: [],
    pharmacyOrders: []
  });
  const [summaryData, setSummaryData] = useState(null);
  const [summaryError, setSummaryError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);

  const [recoverForm, setRecoverForm] = useState({
    serviceModule: 'blood_request',
    referenceId: '',
    phone: ''
  });
  const [recovering, setRecovering] = useState(false);
  const [linkingGuest, setLinkingGuest] = useState(false);

  // Support form
  const [supportMessage, setSupportMessage] = useState('');
  const [supportSending, setSupportSending] = useState(false);

  const fetchSummary = useCallback(async (ctx = patientContext) => {
    setSummaryLoading(true);
    setSummaryError(false);
    try {
      const res = await api.get('/family/dashboard/summary', { params: { context: ctx } });
      if (res.data?.success && res.data?.data) {
        setSummaryData(res.data.data);
      } else {
        setSummaryError(true);
      }
    } catch {
      setSummaryError(true);
    } finally {
      setSummaryLoading(false);
    }
  }, [patientContext]);

  const fetchPatientData = useCallback(async () => {
    try {
      const [aptRes, invRes, histRes] = await Promise.all([
        api.get('/appointments').catch(() => ({ data: { success: false, data: [] } })),
        api.get('/billing/invoices').catch(() => ({ data: { success: false, data: [] } })),
        api.get('/identity/my-history').catch(() => ({ data: { success: false, data: null } }))
      ]);
      if (aptRes.data?.success) setAppointments(aptRes.data.data || []);
      if (invRes.data?.success) setInvoices(invRes.data.data || []);
      if (histRes.data?.success && histRes.data?.data) {
        setServiceHistory({
          bloodRequests: histRes.data.data.bloodRequests || [],
          bloodDonations: histRes.data.data.bloodDonations || [],
          pharmacyOrders: histRes.data.data.pharmacyOrders || []
        });
      }
    } catch (err) {
      console.error('Error fetching patient portal data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPatientData();
    const onLinked = () => {
      fetchPatientData();
      fetchSummary(patientContext);
    };
    window.addEventListener('bsh:history-linked', onLinked);
    return () => window.removeEventListener('bsh:history-linked', onLinked);
  }, [fetchPatientData, fetchSummary, patientContext]);

  useEffect(() => {
    fetchSummary(patientContext);
  }, [patientContext, fetchSummary]);

  const handleCancel = async (apt) => {
    if (!window.confirm(`Cancel appointment ${apt.appointmentId}?`)) return;
    try {
      const res = await api.put(`/appointments/${apt.appointmentId || apt._id}/cancel`, {
        cancellationReason: 'Cancelled by patient'
      });
      if (res.data?.success) {
        toast.success('Appointment cancelled successfully');
        fetchPatientData();
        fetchSummary(patientContext);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel appointment');
    }
  };

  const handleLinkBrowserGuest = async () => {
    setLinkingGuest(true);
    try {
      const res = await api.post('/identity/link-history', { consentGiven: true });
      if (res.data?.success) {
        toast.success(res.data.message || 'Checked for eligible guest history.');
        await Promise.all([fetchPatientData(), fetchSummary(patientContext)]);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not link guest history.');
    } finally {
      setLinkingGuest(false);
    }
  };

  const handleRecoverClaim = async (e) => {
    e.preventDefault();
    if (!recoverForm.referenceId.trim() || !recoverForm.phone.trim()) {
      toast.error('Please enter both Reference ID and Mobile Number.');
      return;
    }
    setRecovering(true);
    try {
      const res = await api.post('/identity/recover-claim', {
        serviceModule: recoverForm.serviceModule,
        referenceId: recoverForm.referenceId.trim(),
        phone: recoverForm.phone.trim()
      });
      if (res.data?.success) {
        toast.success(res.data?.message || 'Transaction linked to your account.');
        setRecoverForm((prev) => ({ ...prev, referenceId: '' }));
        await Promise.all([fetchPatientData(), fetchSummary(patientContext)]);
      } else {
        toast.error(res.data?.message || 'Could not recover transaction.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'No matching unclaimed transaction found.');
    } finally {
      setRecovering(false);
    }
  };

  const handleSendSupport = async (e) => {
    e.preventDefault();
    if (!supportMessage.trim()) return;
    setSupportSending(true);
    try {
      await api.post('/enquiries', {
        type: 'patient_support',
        fullName: user?.name || 'Patient',
        phone: user?.phone || '7982897603',
        email: user?.email || '',
        department: 'Patient Portal Helpdesk',
        message: supportMessage.trim()
      });
      setSupportMessage('');
      toast.success('Your inquiry has been sent to the Hospital OPD Helpdesk.');
      fetchSummary(patientContext);
    } catch {
      toast.error('Could not submit inquiry right now. Please call 7982897603.');
    } finally {
      setSupportSending(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const cleanFullName = formatCleanFullName(user?.name);
  const patientUhid = user?.uhid || user?.patientId || 'Pending UHID';
  const avatarLetter = (cleanFullName[0] || 'P').toUpperCase();

  // Compute profile completion from real fields
  const profileFields = [user?.name, user?.email, user?.phone, user?.bloodGroup, user?.gender, user?.address];
  const filledCount = profileFields.filter((v) => Boolean(v && String(v).trim())).length;
  const profileCompletion = Math.round((filledCount / profileFields.length) * 100);

  const counts = summaryData?.counts || {
    appointments: { total: appointments.length, upcoming: 0, completed: 0, cancelled: 0 },
    family: { total: 0, managed: 0, linked: 0, pendingInvites: 0 },
    pharmacy: { total: serviceHistory.pharmacyOrders.length, active: 0, completed: 0, pending: 0 },
    blood: { total: serviceHistory.bloodRequests.length, pending: 0, completed: 0, donations: serviceHistory.bloodDonations.length },
    labs: { total: 0, ready: 0, pending: 0 },
    payments: { total: invoices.length, paid: 0, pending: 0, totalPaidAmount: 0 },
    guestHistory: { linkedTotal: 0, bloodRequests: 0, bloodDonations: 0, pharmacyOrders: 0 },
    support: { total: 0, open: 0, resolved: 0 }
  };

  const familyMembers = summaryData?.familyMembers || [];
  const upcomingAppointments = summaryData?.upcomingAppointments || [];
  const recentActivity = summaryData?.recentActivity || [];
  const labReports = summaryData?.labReports || [];

  const guestBloodRequests = serviceHistory.bloodRequests.filter((r) => r.isGuest || r.identityId);
  const guestBloodDonations = serviceHistory.bloodDonations.filter((d) => d.isGuest || d.identityId);
  const guestPharmacyOrders = serviceHistory.pharmacyOrders.filter((p) => p.isGuest || p.identityId);

  const NAV_ITEMS = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile & Family', icon: Users },
    { id: 'appointments', label: 'Appointment History', icon: Calendar },
    { id: 'payments', label: 'Payment History', icon: CreditCard },
    { id: 'services', label: 'Blood & Pharmacy', icon: Droplet },
    { id: 'guest', label: 'Guest History', icon: History },
    { id: 'labs', label: 'Lab Reports', icon: FlaskConical },
    { id: 'support', label: 'Support / Helpdesk', icon: Headphones }
  ];

  const selectTab = (id) => {
    setActiveTab(id);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F3F7FA] text-[#0B2545] flex flex-col font-sans selection:bg-[#018AAE] selection:text-white w-full max-w-full overflow-x-hidden min-w-0">
      {/* ================= TOP PORTAL HEADER ================= */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-2xs">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/" className="flex items-center gap-2.5 group" title="Brahm Shakti Hospital Home">
              <img
                src="https://res.cloudinary.com/urzka7oz/image/upload/v1795869190/WhatsApp_Image_2026-11-28_at_12.03.33_PM-removebg-preview.png"
                alt="Brahm Shakti Hospital"
                className="h-9 sm:h-11 w-auto object-contain"
              />
              <div className="hidden sm:block border-l border-slate-200 pl-2.5">
                <div className="text-xs font-black tracking-wider text-[#0B2545] uppercase">
                  Patient &amp; Family Portal
                </div>
                <div className="text-[11px] font-medium text-[#018AAE] italic">
                  Trust of Generations
                </div>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => selectTab('profile')}
              title="Open My Profile & Family"
              className="bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-2xl py-1.5 px-2.5 sm:px-3 flex items-center gap-2.5 shadow-2xs transition-colors cursor-pointer"
            >
              <div className="w-8 h-8 rounded-full bg-[#018AAE] text-white flex items-center justify-center font-black text-xs shrink-0">
                {avatarLetter}
              </div>
              <div className="min-w-0 text-left hidden sm:block">
                <div className="text-xs font-bold text-[#0B2545] leading-tight truncate max-w-[150px]">
                  {cleanFullName}
                </div>
                <div className="text-[10px] font-semibold text-slate-500 truncate">
                  Reg No: <span className="font-mono text-[#018AAE]">{patientUhid}</span>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="px-3 sm:px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* ================= MOBILE SLIDE-OVER DRAWER ================= */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl p-4 flex flex-col justify-between overflow-y-auto z-10">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-black uppercase tracking-wider text-[#0B2545]">
                  Patient Navigation
                </span>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileNavOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                        active
                          ? 'bg-[#018AAE] text-white shadow-xs'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="space-y-3 pt-4 border-t border-slate-100">
              <div className="bg-[#018AAE] text-white rounded-2xl p-3.5 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-teal-100 flex items-center gap-1.5">
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Emergency Contact</span>
                </div>
                <a href="tel:7982897603" className="block text-sm font-black hover:underline">
                  7982897603 / 8423934205
                </a>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ================= MAIN BODY ================= */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Desktop Collapsible Sidebar */}
          <aside
            className={`hidden lg:flex flex-col gap-4 shrink-0 transition-all duration-200 ${
              sidebarCollapsed ? 'w-20' : 'w-64'
            }`}
          >
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-2.5 space-y-1">
              <div className="flex items-center justify-between px-2 py-1.5">
                {!sidebarCollapsed && (
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Portal Menu
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed((c) => !c)}
                  title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer ml-auto"
                >
                  {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </button>
              </div>

              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                      active
                        ? 'bg-[#018AAE] text-white shadow-xs'
                        : 'text-slate-700 hover:bg-slate-100'
                    } ${sidebarCollapsed ? 'justify-center px-2' : ''}`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>

            {!sidebarCollapsed && (
              <>
                <div className="bg-[#018AAE] text-white rounded-2xl p-4 shadow-xs space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                      <PhoneCall className="w-3.5 h-3.5 text-white" />
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-teal-100">
                      24x7 Emergency
                    </div>
                  </div>
                  <a href="tel:7982897603" className="block text-sm font-black hover:underline pt-1">
                    7982897603 / 8423934205
                  </a>
                </div>

                <Link
                  to="/bookappointment"
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-white border border-[#018AAE] text-[#018AAE] hover:bg-[#018AAE] hover:text-white font-bold text-xs transition-all shadow-2xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Book New Appointment</span>
                </Link>
              </>
            )}
          </aside>

          {/* ================= RIGHT MAIN CONTENT ================= */}
          <div className="flex-1 min-w-0 w-full space-y-6">
            {/* Personalized Welcome Banner + Patient Context Selector */}
            <div className="bg-gradient-to-r from-[#018AAE] to-[#006B87] rounded-3xl p-5 sm:p-6 text-white shadow-md flex flex-col xl:flex-row xl:items-center justify-between gap-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold tracking-wide">
                    Reg No: {patientUhid}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-100 text-[11px] font-bold border border-emerald-300/30">
                    Active Patient Account
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-teal-50 text-[11px] font-semibold">
                    Profile {profileCompletion}% Complete
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                  Welcome, {cleanFullName}
                </h1>
                <p className="text-xs sm:text-sm text-teal-50/90 max-w-2xl">
                  Manage your appointments, family healthcare profiles, blood &amp; pharmacy requests, and linked guest history in one secure place.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link
                  to="/bookappointment"
                  className="px-4 py-2.5 rounded-xl bg-white text-[#018AAE] hover:bg-teal-50 font-black text-xs inline-flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Book New Appointment</span>
                </Link>
                <button
                  type="button"
                  onClick={() => selectTab('profile')}
                  className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs inline-flex items-center gap-1.5 border border-white/25 cursor-pointer transition-colors"
                >
                  <Users className="w-4 h-4" />
                  <span>Manage Family</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('services')}
                  className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs inline-flex items-center gap-1.5 border border-white/25 cursor-pointer transition-colors"
                >
                  <Activity className="w-4 h-4" />
                  <span>Track Requests</span>
                </button>
              </div>
            </div>

            {/* Patient Context Selector Bar (visible on overview & history views) */}
            {(activeTab === 'dashboard' || activeTab === 'appointments' || activeTab === 'services') && (
              <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2 text-xs font-black text-[#0B2545]">
                  <Users className="w-4 h-4 text-[#018AAE]" />
                  <span>Viewing Healthcare Records For:</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPatientContext('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      patientContext === 'all'
                        ? 'bg-[#018AAE] text-white border-[#018AAE]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#018AAE]'
                    }`}
                  >
                    All Authorized
                  </button>
                  <button
                    type="button"
                    onClick={() => setPatientContext('self')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      patientContext === 'self'
                        ? 'bg-[#018AAE] text-white border-[#018AAE]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#018AAE]'
                    }`}
                  >
                    Myself ({cleanFullName.split(' ')[0]})
                  </button>
                  {familyMembers.map((m) => (
                    <button
                      key={m._id}
                      type="button"
                      onClick={() => setPatientContext(String(m._id))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        patientContext === String(m._id)
                          ? 'bg-[#018AAE] text-white border-[#018AAE]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#018AAE]'
                      }`}
                    >
                      {m.name} ({m.relationship})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* API Error Retry Banner */}
            {summaryError && activeTab === 'dashboard' && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-amber-900">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Live summary metrics could not be refreshed right now.</span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchSummary(patientContext)}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {/* ================= TAB 1: DASHBOARD OVERVIEW ================= */}
            {activeTab === 'dashboard' && (
              <div className="space-y-6">
                {/* 8 Real-Data Healthcare Overview Cards */}
                {summaryLoading && !summaryData ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 p-4 animate-pulse" />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {/* Appointments */}
                    <button
                      type="button"
                      onClick={() => selectTab('appointments')}
                      className="bg-white rounded-2xl border border-slate-200 hover:border-[#018AAE] p-4 text-left shadow-2xs transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-[#E6F7FA] text-[#018AAE] flex items-center justify-center">
                          <Calendar className="w-5 h-5" />
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#018AAE]" />
                      </div>
                      <div className="text-2xl font-black text-[#0B2545] mt-3">{counts.appointments.total}</div>
                      <div className="text-xs font-bold text-slate-700">Appointments</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {counts.appointments.upcoming} upcoming · {counts.appointments.completed} completed
                      </div>
                    </button>

                    {/* Family Members */}
                    <button
                      type="button"
                      onClick={() => selectTab('profile')}
                      className="bg-white rounded-2xl border border-slate-200 hover:border-purple-400 p-4 text-left shadow-2xs transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                          <Users className="w-5 h-5" />
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-purple-600" />
                      </div>
                      <div className="text-2xl font-black text-[#0B2545] mt-3">{counts.family.total}</div>
                      <div className="text-xs font-bold text-slate-700">Family Members</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {counts.family.managed} managed · {counts.family.linked} linked
                      </div>
                    </button>

                    {/* Pharmacy Orders */}
                    <button
                      type="button"
                      onClick={() => selectTab('services')}
                      className="bg-white rounded-2xl border border-slate-200 hover:border-emerald-400 p-4 text-left shadow-2xs transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                          <Pill className="w-5 h-5" />
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-600" />
                      </div>
                      <div className="text-2xl font-black text-[#0B2545] mt-3">{counts.pharmacy.total}</div>
                      <div className="text-xs font-bold text-slate-700">Pharmacy Orders</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {counts.pharmacy.active} active · {counts.pharmacy.completed} completed
                      </div>
                    </button>

                    {/* Blood Requests */}
                    <button
                      type="button"
                      onClick={() => selectTab('services')}
                      className="bg-white rounded-2xl border border-slate-200 hover:border-rose-400 p-4 text-left shadow-2xs transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                          <Droplet className="w-5 h-5" />
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-rose-600" />
                      </div>
                      <div className="text-2xl font-black text-[#0B2545] mt-3">{counts.blood.total}</div>
                      <div className="text-xs font-bold text-slate-700">Blood Requests</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {counts.blood.pending} pending · {counts.blood.donations} donations
                      </div>
                    </button>

                    {/* Lab Reports */}
                    <button
                      type="button"
                      onClick={() => selectTab('labs')}
                      className="bg-white rounded-2xl border border-slate-200 hover:border-blue-400 p-4 text-left shadow-2xs transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                          <FlaskConical className="w-5 h-5" />
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600" />
                      </div>
                      <div className="text-2xl font-black text-[#0B2545] mt-3">{counts.labs.total}</div>
                      <div className="text-xs font-bold text-slate-700">Lab Reports</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {counts.labs.ready} ready · {counts.labs.pending} pending
                      </div>
                    </button>

                    {/* Payments */}
                    <button
                      type="button"
                      onClick={() => selectTab('payments')}
                      className="bg-white rounded-2xl border border-slate-200 hover:border-indigo-400 p-4 text-left shadow-2xs transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                          <CreditCard className="w-5 h-5" />
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600" />
                      </div>
                      <div className="text-2xl font-black text-[#0B2545] mt-3">{counts.payments.total}</div>
                      <div className="text-xs font-bold text-slate-700">Payments &amp; Invoices</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        ₹{Number(counts.payments.totalPaidAmount || 0).toLocaleString('en-IN')} paid
                      </div>
                    </button>

                    {/* Linked Guest History */}
                    <button
                      type="button"
                      onClick={() => selectTab('guest')}
                      className="bg-white rounded-2xl border border-slate-200 hover:border-amber-400 p-4 text-left shadow-2xs transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                          <History className="w-5 h-5" />
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-amber-600" />
                      </div>
                      <div className="text-2xl font-black text-[#0B2545] mt-3">{counts.guestHistory.linkedTotal}</div>
                      <div className="text-xs font-bold text-slate-700">Linked Guest History</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Blood &amp; Pharmacy claims
                      </div>
                    </button>

                    {/* Support */}
                    <button
                      type="button"
                      onClick={() => selectTab('support')}
                      className="bg-white rounded-2xl border border-slate-200 hover:border-slate-400 p-4 text-left shadow-2xs transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                          <Headphones className="w-5 h-5" />
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-slate-700" />
                      </div>
                      <div className="text-2xl font-black text-[#0B2545] mt-3">{counts.support.total}</div>
                      <div className="text-xs font-bold text-slate-700">Support Inquiries</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {counts.support.open} open · {counts.support.resolved} resolved
                      </div>
                    </button>
                  </div>
                )}

                {/* Upcoming Consultations + Recent Healthcare Activity */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                  {/* Upcoming Consultations */}
                  <div className="xl:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <h3 className="font-black text-sm text-[#0B2545]">Upcoming Consultations</h3>
                      <Link to="/bookappointment" className="text-xs font-bold text-[#018AAE] hover:underline">
                        Book Slot →
                      </Link>
                    </div>
                    {upcomingAppointments.length === 0 ? (
                      <div className="py-8 text-center text-slate-500 space-y-2.5">
                        <Calendar className="w-8 h-8 mx-auto text-slate-300" />
                        <p className="text-xs font-semibold">No upcoming consultations scheduled.</p>
                        <Link
                          to="/bookappointment"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#018AAE] text-white text-xs font-bold hover:bg-[#007595]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Book an Appointment</span>
                        </Link>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {upcomingAppointments.map((apt) => (
                          <div
                            key={apt.appointmentId || apt._id}
                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <div className="font-black text-[#0B2545]">{apt.doctorName}</div>
                              <div className="text-slate-500">
                                {apt.departmentName} · <strong className="text-emerald-700">{apt.date} · {apt.timeSlot}</strong>
                              </div>
                              {(apt.requestedForName || apt.patientName) && (
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  Patient: <strong>{apt.requestedForName || apt.patientName}</strong>
                                  {apt.requestedForRelationship ? ` (${apt.requestedForRelationship})` : ''}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px] border border-emerald-200">
                                {apt.status}
                              </span>
                              <button
                                type="button"
                                onClick={() => window.print()}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:text-[#018AAE] font-bold cursor-pointer"
                              >
                                Receipt
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Unified Recent Healthcare Activity */}
                  <div className="xl:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <h3 className="font-black text-sm text-[#0B2545]">Recent Healthcare Activity</h3>
                      <button
                        type="button"
                        onClick={() => selectTab('services')}
                        className="text-xs font-bold text-[#018AAE] hover:underline cursor-pointer"
                      >
                        View All →
                      </button>
                    </div>
                    {recentActivity.length === 0 ? (
                      <div className="py-8 text-center text-slate-500 space-y-2">
                        <Activity className="w-8 h-8 mx-auto text-slate-300" />
                        <p className="text-xs font-semibold">No recent healthcare transactions recorded yet.</p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {recentActivity.slice(0, 6).map((act) => (
                          <div
                            key={act.id}
                            className="p-3 rounded-xl border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-black text-[#0B2545] truncate">{act.title}</span>
                                {act.origin === 'guest' && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                                    Originally Guest
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {act.service} · {act.patientName}
                                {act.relationship ? ` (${act.relationship})` : ''} · Ref: {act.reference}
                              </div>
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-700 shrink-0">
                              {act.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* My Family Overview Strip */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-purple-600" />
                      <h3 className="font-black text-sm text-[#0B2545]">My Family Overview</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectTab('profile')}
                      className="px-3 py-1.5 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Manage / Add Member</span>
                    </button>
                  </div>
                  {familyMembers.length === 0 ? (
                    <div className="py-4 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span>No family members added yet. Add parents, spouse, or children to request services on their behalf.</span>
                      <button
                        type="button"
                        onClick={() => selectTab('profile')}
                        className="text-xs font-bold text-[#018AAE] hover:underline self-start cursor-pointer"
                      >
                        Add Family Member →
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {familyMembers.slice(0, 6).map((m) => (
                        <div
                          key={m._id}
                          className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-black text-[#0B2545] truncate">{m.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {m.relationship} {m.bloodGroup ? `· ${m.bloodGroup}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setPatientContext(String(m._id));
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#018AAE] text-[11px] font-bold text-[#018AAE] shrink-0 cursor-pointer"
                          >
                            Filter View
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ================= TAB 2: MY PROFILE & FAMILY ================= */}
            {activeTab === 'profile' && (
              <ProfileAndFamilySection
                onProfileUpdated={() => {
                  fetchPatientData();
                  fetchSummary(patientContext);
                }}
              />
            )}

            {/* ================= TAB 3: APPOINTMENT HISTORY ================= */}
            {activeTab === 'appointments' && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-black text-[#0B2545]">Appointment History</h2>
                    <p className="text-xs text-slate-500">Record of your authorized doctor consultations.</p>
                  </div>
                  <Link
                    to="/bookappointment"
                    className="px-4 py-2 rounded-xl bg-[#018AAE] hover:bg-[#007595] text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Book Appointment</span>
                  </Link>
                </div>

                {loading ? (
                  <div className="py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#018AAE]" />
                  </div>
                ) : appointments.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 space-y-2">
                    <Calendar className="w-10 h-10 mx-auto text-slate-300" />
                    <p className="text-xs font-semibold">No appointments found in your patient record.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {appointments.map((apt) => (
                      <div
                        key={apt.appointmentId || apt._id}
                        className="p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/50"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-black text-[#018AAE]">
                              {apt.appointmentId}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                apt.status === 'Confirmed'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : apt.status === 'Completed'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {apt.status}
                            </span>
                          </div>
                          <div className="font-bold text-slate-900 text-sm">{apt.doctorName}</div>
                          <div className="text-xs text-slate-500">
                            {apt.departmentName} · <strong className="text-slate-700">{apt.date} · {apt.timeSlot}</strong>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:text-[#018AAE] text-xs font-bold bg-white cursor-pointer"
                          >
                            Print Slip
                          </button>
                          {apt.status !== 'Cancelled' && apt.status !== 'Completed' && (
                            <button
                              type="button"
                              onClick={() => handleCancel(apt)}
                              className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold bg-white cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ================= TAB 4: PAYMENT HISTORY ================= */}
            {activeTab === 'payments' && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-black text-[#0B2545]">Payment &amp; Billing History</h2>
                    <p className="text-xs text-slate-500">Official invoices and consultation payment receipts.</p>
                  </div>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                    Total Paid: ₹{Number(counts.payments.totalPaidAmount || 0).toLocaleString('en-IN')}
                  </span>
                </div>

                {invoices.length === 0 ? (
                  <div className="py-10 text-center text-slate-500 space-y-2">
                    <Receipt className="w-9 h-9 mx-auto text-slate-300" />
                    <p className="text-xs font-semibold">No billing invoices recorded for this account yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {invoices.map((inv) => (
                      <div
                        key={inv._id || inv.invoiceNumber}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                      >
                        <div className="space-y-1">
                          <div className="font-mono text-xs font-black text-[#018AAE]">
                            {inv.invoiceNumber}
                          </div>
                          <div className="font-bold text-slate-900">{inv.billType || 'Hospital Invoice'}</div>
                          <div className="text-xs text-slate-500">
                            Status: <strong>{inv.paymentStatus}</strong> ·{' '}
                            {inv.createdAt ? new Date(inv.createdAt).toLocaleDateString('en-IN') : ''}
                          </div>
                        </div>
                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
                          <span className="text-base font-black text-slate-900">
                            ₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}
                          </span>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="px-3 py-1 rounded-lg border border-slate-300 text-slate-700 hover:text-[#018AAE] text-xs font-semibold bg-white cursor-pointer"
                          >
                            Print Voucher
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ================= TAB 5: BLOOD & PHARMACY ACTIVITY ================= */}
            {activeTab === 'services' && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h2 className="text-base sm:text-lg font-black text-[#0B2545]">
                        Blood &amp; Pharmacy Activity
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Your registered, family-behalf, and linked guest requests, donations, and pharmacy orders.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to="/blood-bank/request"
                        className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold"
                      >
                        + Blood Request
                      </Link>
                      <Link
                        to="/pharmacy/medicines"
                        className="px-3 py-1.5 rounded-lg bg-[#E6F7FA] text-[#018AAE] hover:bg-[#D4F1F6] text-xs font-bold"
                      >
                        + Order Medicines
                      </Link>
                    </div>
                  </div>

                  {/* Blood Requests */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                      <Droplet className="w-3.5 h-3.5 text-rose-600" />
                      <span>Blood Requests ({serviceHistory.bloodRequests.length})</span>
                    </h3>
                    {serviceHistory.bloodRequests.length === 0 ? (
                      <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100">
                        No blood requests found on this account yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {serviceHistory.bloodRequests.map((req) => (
                          <div key={req._id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-xs font-black text-slate-900">
                                {req.requestId || 'Blood Request'}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {req.isGuest && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                    Originally Guest
                                  </span>
                                )}
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                  {req.bloodGroup} · {req.unitsNeeded || req.units || 1} unit(s)
                                </span>
                              </div>
                            </div>
                            <div className="text-xs text-slate-600">
                              Patient: <strong className="text-slate-800">{req.requestedForName || req.patientName || 'N/A'}</strong>
                              {req.requestedForRelationship ? ` (${req.requestedForRelationship})` : ''}
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                              <span>Status: <strong className="text-slate-700">{req.status || 'Pending'}</strong></span>
                              <span>{req.createdAt ? new Date(req.createdAt).toLocaleDateString('en-IN') : ''}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Blood Donations */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Blood Donations ({serviceHistory.bloodDonations.length})</span>
                    </h3>
                    {serviceHistory.bloodDonations.length === 0 ? (
                      <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100">
                        No blood donation registrations found on this account yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {serviceHistory.bloodDonations.map((don) => (
                          <div key={don._id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black text-slate-900">
                                {don.donationId || don.confirmationId || 'Donation'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {don.bloodGroup || 'Donor'}
                              </span>
                            </div>
                            <div className="text-xs text-slate-600">
                              Donor: <strong className="text-slate-800">{don.donorName || 'Self'}</strong>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                              <span>Status: <strong className="text-slate-700">{don.applicationStatus || don.status || 'Submitted'}</strong></span>
                              <span>{don.createdAt ? new Date(don.createdAt).toLocaleDateString('en-IN') : ''}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Pharmacy Orders */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                      <Pill className="w-3.5 h-3.5 text-[#018AAE]" />
                      <span>Pharmacy Orders &amp; Prescriptions ({serviceHistory.pharmacyOrders.length})</span>
                    </h3>
                    {serviceHistory.pharmacyOrders.length === 0 ? (
                      <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100">
                        No pharmacy orders or prescriptions found on this account yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {serviceHistory.pharmacyOrders.map((ord) => (
                          <div key={ord._id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-xs font-black text-slate-900">
                                {ord.type === 'pharmacy_prescription' ? 'Prescription Upload' : 'Medicine Order'}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {ord.isGuest && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                    Originally Guest
                                  </span>
                                )}
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F7FA] text-[#018AAE] border border-[#B6EEF6]">
                                  {ord.status || 'Pending'}
                                </span>
                              </div>
                            </div>
                            <div className="text-xs text-slate-600 line-clamp-2">
                              {ord.requestedForName ? `For ${ord.requestedForName} (${ord.requestedForRelationship}) · ` : ''}
                              {ord.message || 'Pharmacy service request'}
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                              <span>Ref: <strong className="text-slate-700">{ord.referenceNumber || String(ord._id).slice(-8).toUpperCase()}</strong></span>
                              <span>{ord.createdAt ? new Date(ord.createdAt).toLocaleDateString('en-IN') : ''}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 6: DEDICATED GUEST HISTORY & RECOVERY ================= */}
            {activeTab === 'guest' && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <h2 className="text-base sm:text-lg font-black text-[#0B2545]">
                        Linked Guest Activity
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Transactions originally initiated in guest mode and securely connected to your registered account.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={linkingGuest}
                      onClick={handleLinkBrowserGuest}
                      className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {linkingGuest ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}
                      <span>Link Previous Guest Activity</span>
                    </button>
                  </div>

                  {guestBloodRequests.length + guestBloodDonations.length + guestPharmacyOrders.length === 0 ? (
                    <div className="py-8 text-center text-slate-500 space-y-2 bg-slate-50 rounded-2xl border border-slate-100">
                      <History className="w-8 h-8 mx-auto text-slate-300" />
                      <div className="text-sm font-bold text-slate-700">No guest transactions linked yet</div>
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        If you submitted a Blood or Pharmacy request as a guest before registering, recover it below using your Reference ID and mobile number.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {guestBloodRequests.map((r) => (
                        <div key={r._id} className="p-3.5 rounded-xl border border-amber-200/70 bg-amber-50/40 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-[#0B2545]">{r.requestId}</span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Originally Guest
                            </span>
                          </div>
                          <div className="text-xs text-slate-700">
                            Blood Request ({r.bloodGroup}) · Patient: <strong>{r.patientName}</strong>
                          </div>
                          <div className="text-[11px] text-slate-500">Status: {r.status}</div>
                        </div>
                      ))}
                      {guestPharmacyOrders.map((p) => (
                        <div key={p._id} className="p-3.5 rounded-xl border border-amber-200/70 bg-amber-50/40 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-[#0B2545]">
                              {p.referenceNumber || String(p._id).slice(-8).toUpperCase()}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Originally Guest
                            </span>
                          </div>
                          <div className="text-xs text-slate-700 line-clamp-1">{p.message}</div>
                          <div className="text-[11px] text-slate-500">Status: {p.status}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Cross-Device / Cleared Cookie Recovery */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 sm:p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#E6F7FA] text-[#018AAE] flex items-center justify-center shrink-0">
                      <Link2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-[#0B2545]">
                        Recover a Previous Guest Transaction
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Submitted a Blood or Pharmacy request from another device or cleared browser cookies? Verify with your Reference ID and mobile number to link it securely.
                      </p>
                    </div>
                  </div>
                  <form onSubmit={handleRecoverClaim} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">Service Type</label>
                      <select
                        value={recoverForm.serviceModule}
                        onChange={(e) => setRecoverForm((p) => ({ ...p, serviceModule: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:border-[#018AAE] focus:outline-hidden"
                      >
                        <option value="blood_request">Blood Request</option>
                        <option value="blood_donation">Blood Donation</option>
                        <option value="pharmacy">Pharmacy Order / Rx</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">Reference / Request ID</label>
                      <input
                        type="text"
                        required
                        value={recoverForm.referenceId}
                        onChange={(e) => setRecoverForm((p) => ({ ...p, referenceId: e.target.value }))}
                        placeholder="e.g. BSH-BR-2026-1234"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">Mobile Number</label>
                      <input
                        type="tel"
                        required
                        value={recoverForm.phone}
                        onChange={(e) => setRecoverForm((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="10-digit mobile"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={recovering}
                      className="px-4 py-2 rounded-xl bg-[#018AAE] hover:bg-[#007595] text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {recovering ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}
                      <span>Verify &amp; Link</span>
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ================= TAB 7: LAB REPORTS ================= */}
            {activeTab === 'labs' && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-black text-[#0B2545]">Diagnostic &amp; Lab Reports</h2>
                    <p className="text-xs text-slate-500">NABL-accredited pathology &amp; laboratory test results.</p>
                  </div>
                  <Link
                    to="/lab-results"
                    className="px-3.5 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold"
                  >
                    Track by Lab ID →
                  </Link>
                </div>

                {labReports.length === 0 ? (
                  <div className="py-10 text-center text-slate-500 space-y-2">
                    <FlaskConical className="w-9 h-9 mx-auto text-slate-300" />
                    <p className="text-xs font-semibold">No authorized lab reports found for this context.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {labReports.map((rep) => (
                      <div
                        key={rep._id || rep.reportId}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-black text-[#018AAE]">{rep.reportId}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              {rep.status}
                            </span>
                          </div>
                          <div className="font-bold text-slate-900 text-sm">{rep.testName}</div>
                          <div className="text-xs text-slate-500">
                            Ordered: {rep.orderedDate} {rep.doctorName ? `· ${rep.doctorName}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:text-[#018AAE] text-xs font-bold bg-white cursor-pointer"
                        >
                          Print Report
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ================= TAB 8: SUPPORT / HELPDESK ================= */}
            {activeTab === 'support' && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 sm:p-6 space-y-5">
                <div className="pb-3 border-b border-slate-100">
                  <h2 className="text-base font-black text-[#0B2545]">Hospital Support &amp; Helpdesk</h2>
                  <p className="text-xs text-slate-500">Reach our dedicated Patient Assistance Desk anytime.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center space-y-2">
                    <div className="w-10 h-10 mx-auto rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
                      <PhoneCall className="w-5 h-5" />
                    </div>
                    <div className="font-bold text-xs text-slate-800">24x7 Casualty &amp; Emergency</div>
                    <a href="tel:7982897603" className="block font-black text-sm text-rose-600 hover:underline">
                      7982897603
                    </a>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center space-y-2">
                    <div className="w-10 h-10 mx-auto rounded-full bg-teal-50 text-[#018AAE] flex items-center justify-center">
                      <Phone className="w-5 h-5" />
                    </div>
                    <div className="font-bold text-xs text-slate-800">OPD Appointments Desk</div>
                    <a href="tel:8423934205" className="block font-black text-sm text-[#018AAE] hover:underline">
                      8423934205 / 6388554517
                    </a>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center space-y-2">
                    <div className="w-10 h-10 mx-auto rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div className="font-bold text-xs text-slate-800">Official Helpdesk Email</div>
                    <a
                      href="mailto:brahmshaktihospital@gmail.com"
                      className="block font-bold text-xs text-blue-700 hover:underline"
                    >
                      brahmshaktihospital@gmail.com
                    </a>
                  </div>
                </div>

                <form onSubmit={handleSendSupport} className="space-y-3 pt-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                    Submit Inquiry / Request Callback
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={supportMessage}
                    onChange={(e) => setSupportMessage(e.target.value)}
                    placeholder="Describe your inquiry, doctor consultation query, or report assistance needed..."
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium focus:border-[#018AAE] focus:outline-hidden resize-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={supportSending}
                      className="px-6 py-2.5 rounded-xl bg-[#018AAE] hover:bg-[#007595] text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {supportSending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      <span>Send Inquiry</span>
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* ================= PORTAL FOOTER ================= */}
      <footer className="bg-white border-t border-slate-200 mt-auto py-4">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div className="font-semibold text-center md:text-left">&copy; 2026 Brahm Shakti Hospital.</div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#73E0EF] bg-[#F0FBFC] text-[#018AAE] font-bold text-xs">
            <ShieldCheck className="w-4 h-4 text-[#018AAE]" />
            <span>NABH &amp; NABL Accredited</span>
          </div>
          <div className="flex flex-col md:flex-row items-center justify-center md:justify-end gap-2 md:gap-4 text-xs font-medium w-full md:w-auto text-center">
            <a href="mailto:brahmshaktihospital@gmail.com" className="inline-flex items-center justify-center gap-1.5 hover:text-[#018AAE] transition-colors whitespace-nowrap">
              <Mail className="w-3.5 h-3.5 text-[#018AAE] shrink-0" />
              <span>brahmshaktihospital@gmail.com</span>
            </a>
            <a href="tel:7982897603" className="inline-flex items-center justify-center gap-1.5 text-rose-600 font-bold hover:underline whitespace-nowrap">
              <Phone className="w-3.5 h-3.5 shrink-0" />
              <span>7982897603 / 8423934205</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PatientDashboardPage;

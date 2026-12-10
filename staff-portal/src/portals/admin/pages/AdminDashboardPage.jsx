import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  UserPlus,
  Calendar,
  Droplet,
  Loader2,
  ArrowUpRight
} from 'lucide-react';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import PortalShell from '../../../shared/PortalShell';

export const ADMIN_NAV = [
  { label: 'Operations Overview', path: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Doctor & Staff Accounts', path: '/admin/accounts', icon: UserPlus },
  { label: 'Appointments Desk', path: '/admin/appointments', icon: Calendar },
  { label: 'Blood Bank & Pharmacy', path: '/admin/operations', icon: Droplet }
];

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin-accounts/summary')
      .then((res) => {
        if (res.data?.success) setSummary(res.data.data);
      })
      .catch(() => toast.error('Failed to load hospital operational summary.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PortalShell
      portalTitle="Hospital Admin Portal"
      roleLabel="Hospital Operations & Provisioning"
      accentClass="bg-[#018AAE]"
      navItems={ADMIN_NAV}
    >
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-[#018AAE] to-[#0B2545] rounded-3xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black">Hospital Operations Dashboard</h1>
            <p className="text-xs text-teal-100 mt-1">
              Real-time MongoDB metrics for doctors, staff, appointments, blood bank, pharmacy, and billing.
            </p>
          </div>
          <Link
            to="/admin/accounts"
            className="px-4 py-2.5 rounded-xl bg-white text-[#018AAE] font-black text-xs inline-flex items-center gap-1.5 self-start"
          >
            <UserPlus className="w-4 h-4" />
            <span>Provision Doctors &amp; Staff</span>
          </Link>
        </div>

        {loading && !summary ? (
          <div className="bg-white rounded-2xl p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-[#018AAE]" />
            <span>Loading operations summary...</span>
          </div>
        ) : summary ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Doctors', val: summary.totalDoctors, sub: `${summary.activeDoctors} active`, to: '/admin/accounts' },
              { label: 'Active Staff', val: summary.totalStaff, sub: 'Departmental accounts', to: '/admin/accounts' },
              { label: "Today's Appointments", val: summary.todayAppointments, sub: `${summary.upcomingAppointments} upcoming`, to: '/admin/appointments' },
              { label: 'Completed Consultations', val: summary.completedAppointments, sub: 'OPD consultations', to: '/admin/appointments' },
              { label: 'Registered Patients', val: summary.registeredPatients, sub: 'Portal accounts', to: '/admin/appointments' },
              { label: 'Guest Transactions', val: summary.guestTransactions, sub: 'Blood & Pharmacy', to: '/admin/operations' },
              { label: 'Pending Blood Requests', val: summary.pendingBloodRequests, sub: 'Awaiting review', to: '/admin/operations' },
              { label: 'Active Pharmacy Orders', val: summary.activePharmacyOrders, sub: 'Orders & Rx', to: '/admin/operations' }
            ].map((c) => (
              <Link
                key={c.label}
                to={c.to}
                className="bg-white rounded-2xl border border-slate-200 hover:border-[#018AAE] p-4 shadow-xs transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">{c.label}</span>
                  <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#018AAE]" />
                </div>
                <div className="text-2xl font-black text-[#0B2545] mt-2">{c.val}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{c.sub}</div>
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    </PortalShell>
  );
}

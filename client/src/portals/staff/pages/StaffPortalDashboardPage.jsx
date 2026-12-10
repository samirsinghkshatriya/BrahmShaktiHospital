import React, { useEffect, useState } from 'react';
import { LayoutDashboard, Calendar, Pill, Droplet, FlaskConical, CreditCard, Loader2 } from 'lucide-react';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import PortalShell from '../../shared/PortalShell';

export default function StaffPortalDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/staff-portal/dashboard')
      .then((res) => {
        if (res.data?.success) setData(res.data.data);
      })
      .catch(() => toast.error('Failed to load Staff operations dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const modules = data?.modules || {};
  const navItems = [
    { label: 'Staff Overview', path: '/staff/dashboard', icon: LayoutDashboard },
    ...(modules.appointments ? [{ label: 'Appointments Desk', path: '/admin/appointments', icon: Calendar }] : []),
    ...(modules.pharmacy ? [{ label: 'Pharmacy Orders', path: '/admin/pharmacy', icon: Pill }] : []),
    ...(modules.bloodBank ? [{ label: 'Blood Bank Desk', path: '/admin/blood-bank', icon: Droplet }] : []),
    ...(modules.billing ? [{ label: 'Billing Desk', path: '/admin/billing', icon: CreditCard }] : [])
  ];

  return (
    <PortalShell
      portalTitle="Hospital Staff Portal"
      roleLabel={data?.designation || 'Department Operations'}
      accentClass="bg-amber-600"
      navItems={navItems}
    >
      {loading ? (
        <div className="bg-white rounded-2xl p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-amber-600" />
          <span>Loading department operations...</span>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-amber-600 to-[#0B2545] rounded-3xl p-6 text-white">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-100">
              Employee ID: {data?.employeeId} · Department: {data?.department}
            </div>
            <h1 className="text-2xl font-black mt-1">{data?.designation || 'Staff Workspace'}</h1>
            <p className="text-xs text-amber-50 mt-1">
              Displaying only operational modules authorized for your assigned department and permissions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {modules.appointments && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-black text-[#018AAE] uppercase">
                  <Calendar className="w-4 h-4" /> Appointments Desk
                </div>
                <div className="text-2xl font-black text-[#0B2545]">{modules.appointments.todayCount} Today</div>
                <div className="text-xs text-slate-500">{modules.appointments.completedCount} total completed</div>
              </div>
            )}
            {modules.pharmacy && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-black text-emerald-700 uppercase">
                  <Pill className="w-4 h-4" /> Pharmacy Orders
                </div>
                <div className="text-2xl font-black text-[#0B2545]">{modules.pharmacy.pendingCount} Pending</div>
                <div className="text-xs text-slate-500">{modules.pharmacy.completedCount} resolved</div>
              </div>
            )}
            {modules.bloodBank && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-black text-rose-700 uppercase">
                  <Droplet className="w-4 h-4" /> Blood Bank Desk
                </div>
                <div className="text-2xl font-black text-[#0B2545]">{modules.bloodBank.pendingCount} Pending</div>
                <div className="text-xs text-slate-500">{modules.bloodBank.completedCount} issued/completed</div>
              </div>
            )}
            {modules.laboratory && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-black text-blue-700 uppercase">
                  <FlaskConical className="w-4 h-4" /> Laboratory Desk
                </div>
                <div className="text-2xl font-black text-[#0B2545]">{modules.laboratory.pendingCount} Pending</div>
                <div className="text-xs text-slate-500">{modules.laboratory.readyCount} results ready</div>
              </div>
            )}
            {modules.billing && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-black text-indigo-700 uppercase">
                  <CreditCard className="w-4 h-4" /> Billing Desk
                </div>
                <div className="text-2xl font-black text-[#0B2545]">{modules.billing.pendingCount} Pending</div>
                <div className="text-xs text-slate-500">{modules.billing.paidCount} paid invoices</div>
              </div>
            )}
          </div>
        </div>
      )}
    </PortalShell>
  );
}

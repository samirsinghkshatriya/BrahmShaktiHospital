import React, { useEffect, useState } from 'react';
import { Calendar, Users, CheckCircle2, Clock, Loader2, Stethoscope } from 'lucide-react';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import PortalShell from '../../shared/PortalShell';
import { LayoutDashboard } from 'lucide-react';

const DOCTOR_NAV = [
  { label: 'Clinical Overview', path: '/doctor/dashboard', icon: LayoutDashboard },
  { label: 'Appointments', path: '/admin/appointments', icon: Calendar },
  { label: 'Assigned Patients', path: '/admin/patients', icon: Users }
];

export default function DoctorPortalDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/doctor-portal/dashboard')
      .then((res) => {
        if (res.data?.success) setData(res.data.data);
      })
      .catch(() => toast.error('Failed to load Doctor clinical overview.'))
      .finally(() => setLoading(false));
  }, []);

  const profile = data?.profile;
  const counts = data?.counts || { today: 0, upcoming: 0, completed: 0, pending: 0, authorizedPatients: 0 };

  return (
    <PortalShell
      portalTitle="Doctor Clinical Portal"
      roleLabel="Consultant Workspace"
      accentClass="bg-emerald-700"
      navItems={DOCTOR_NAV}
    >
      {loading ? (
        <div className="bg-white rounded-2xl p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-700" />
          <span>Loading clinical schedule...</span>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-emerald-800 to-[#018AAE] rounded-3xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {profile?.image ? (
                <img src={profile.image} alt={profile.name} className="w-16 h-16 rounded-2xl object-cover border-2 border-white/40" />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center">
                  <Stethoscope className="w-8 h-8" />
                </div>
              )}
              <div>
                <h1 className="text-xl sm:text-2xl font-black">{profile?.name || 'Consultant Doctor'}</h1>
                <p className="text-xs text-emerald-100">
                  {profile?.departmentName || 'Clinical Department'} · {profile?.qualification || ''}
                </p>
                <p className="text-[11px] text-white/80 mt-0.5">
                  OPD Schedule: {profile?.opdSchedule || 'Mon-Sat'} · Date: {data?.todayDate}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Today&apos;s Appointments</div>
              <div className="text-2xl font-black text-emerald-700 mt-1">{counts.today}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Upcoming</div>
              <div className="text-2xl font-black text-[#018AAE] mt-1">{counts.upcoming}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Completed</div>
              <div className="text-2xl font-black text-[#0B2545] mt-1">{counts.completed}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Authorized Patients</div>
              <div className="text-2xl font-black text-indigo-700 mt-1">{counts.authorizedPatients}</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-black text-[#0B2545] flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-700" />
              <span>Today&apos;s Assigned Consultations</span>
            </h2>
            {(data?.todayAppointments || []).length === 0 ? (
              <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-4 border border-slate-100">
                No consultations scheduled for today.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.todayAppointments.map((apt) => (
                  <div key={apt.appointmentId || apt._id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-black text-[#0B2545]">
                        {apt.requestedForName || apt.patientName}
                        {apt.requestedForRelationship ? ` (${apt.requestedForRelationship})` : ''}
                      </div>
                      <div className="text-slate-500">
                        {apt.timeSlot} · Ref: {apt.appointmentId}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                      {apt.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </PortalShell>
  );
}

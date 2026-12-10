import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import PortalShell from '../../../shared/PortalShell';
import { ADMIN_NAV } from './AdminDashboardPage';

export default function AdminAppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const res = await api.get('/appointments');
      if (res.data?.success) setAppointments(res.data.data || []);
    } catch {
      toast.error('Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAppointments();
  }, []);

  const updateStatus = async (aptId, status) => {
    try {
      const res = await api.put(`/appointments/${aptId}`, { status });
      if (res.data?.success) {
        toast.success(`Appointment marked ${status}`);
        await loadAppointments();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update status.');
    }
  };

  return (
    <PortalShell
      portalTitle="Hospital Admin Portal"
      roleLabel="Appointments Management"
      accentClass="bg-[#018AAE]"
      navItems={ADMIN_NAV}
    >
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h1 className="text-lg font-black text-[#0B2545] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#018AAE]" />
            <span>Hospital Appointments ({appointments.length})</span>
          </h1>
        </div>

        {loading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#018AAE]" />
          </div>
        ) : appointments.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">No appointments found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Ref ID</th>
                  <th className="py-2 pr-3">Patient</th>
                  <th className="py-2 pr-3">Doctor</th>
                  <th className="py-2 pr-3">Date &amp; Slot</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((apt) => (
                  <tr key={apt.appointmentId || apt._id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-[#018AAE]">{apt.appointmentId}</td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">
                      {apt.requestedForName || apt.patientName}
                      {apt.requestedForRelationship ? ` (${apt.requestedForRelationship})` : ''}
                    </td>
                    <td className="py-2.5 pr-3">{apt.doctorName}</td>
                    <td className="py-2.5 pr-3">{apt.date} · {apt.timeSlot}</td>
                    <td className="py-2.5 pr-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                        {apt.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right space-x-1.5">
                      {apt.status !== 'Completed' && apt.status !== 'Cancelled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateStatus(apt.appointmentId, 'Completed')}
                            className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Complete
                          </button>
                          <button
                            type="button"
                            onClick={() => updateStatus(apt.appointmentId, 'Cancelled')}
                            className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3 h-3" /> Cancel
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PortalShell>
  );
}

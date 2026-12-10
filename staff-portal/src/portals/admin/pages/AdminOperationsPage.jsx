import React, { useEffect, useState } from 'react';
import { Droplet, Pill, Loader2 } from 'lucide-react';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import PortalShell from '../../../shared/PortalShell';
import { ADMIN_NAV } from './AdminDashboardPage';

export default function AdminOperationsPage() {
  const [bloodRequests, setBloodRequests] = useState([]);
  const [pharmacyOrders, setPharmacyOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadOps = async () => {
    setLoading(true);
    try {
      const [brRes, enqRes] = await Promise.all([
        api.get('/blood-bank/requests').catch(() => ({ data: { success: false, data: [] } })),
        api.get('/enquiries').catch(() => ({ data: { success: false, data: [] } }))
      ]);
      if (brRes.data?.success) setBloodRequests(brRes.data.data || []);
      if (enqRes.data?.success) {
        setPharmacyOrders(
          (enqRes.data.data || []).filter((e) =>
            ['pharmacy_order', 'pharmacy_prescription'].includes(e.type)
          )
        );
      }
    } catch {
      toast.error('Failed to load Blood Bank and Pharmacy operations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOps();
  }, []);

  const updateBloodStatus = async (reqId, status) => {
    try {
      const res = await api.put(`/blood-bank/requests/${reqId}/status`, { status });
      if (res.data?.success) {
        toast.success(`Blood request ${status}`);
        await loadOps();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Update failed.');
    }
  };

  return (
    <PortalShell
      portalTitle="Hospital Admin Portal"
      roleLabel="Blood Bank & Pharmacy Operations"
      accentClass="bg-[#018AAE]"
      navItems={ADMIN_NAV}
    >
      {loading ? (
        <div className="bg-white rounded-2xl p-10 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#018AAE]" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-black text-[#0B2545] flex items-center gap-2">
              <Droplet className="w-4 h-4 text-rose-600" />
              <span>Blood Bank Requests ({bloodRequests.length})</span>
            </h2>
            <div className="space-y-2">
              {bloodRequests.slice(0, 15).map((r) => (
                <div key={r._id || r.requestId} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-black text-[#0B2545]">{r.requestId} · {r.bloodGroup} ({r.unitsNeeded || 1} unit)</div>
                    <div className="text-slate-600">Patient: {r.requestedForName || r.patientName} · Phone: {r.contactPhone}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 font-bold text-[10px]">{r.status}</span>
                    {r.status === 'Submitted' && (
                      <button
                        type="button"
                        onClick={() => updateBloodStatus(r.requestId, 'Approved')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Approve
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-black text-[#0B2545] flex items-center gap-2">
              <Pill className="w-4 h-4 text-[#018AAE]" />
              <span>Pharmacy Orders &amp; Prescriptions ({pharmacyOrders.length})</span>
            </h2>
            <div className="space-y-2">
              {pharmacyOrders.slice(0, 15).map((p) => (
                <div key={p._id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-black text-[#0B2545]">{p.referenceNumber || String(p._id).slice(-8)} · {p.fullName}</div>
                    <div className="text-slate-600 line-clamp-1">{p.message}</div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 font-bold text-[10px] shrink-0">
                    {p.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}

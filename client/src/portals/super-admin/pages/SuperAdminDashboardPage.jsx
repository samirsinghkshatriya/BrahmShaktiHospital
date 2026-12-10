import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Users,
  UserPlus,
  Activity,
  FileSearch,
  KeyRound,
  Power,
  Loader2,
  Copy,
  X
} from 'lucide-react';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import PortalShell from '../../shared/PortalShell';
import { LayoutDashboard } from 'lucide-react';

const SUPER_ADMIN_NAV = [
  { label: 'System Overview', path: '/super-admin/dashboard', icon: LayoutDashboard },
  { label: 'Admin Operations', path: '/admin/dashboard', icon: ShieldCheck }
];

export default function SuperAdminDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState('overview');

  const [adminForm, setAdminForm] = useState({ name: '', email: '', phone: '' });
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [issuedCredential, setIssuedCredential] = useState(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sumRes, usrRes, logRes] = await Promise.all([
        api.get('/super-admin/summary'),
        api.get('/super-admin/users'),
        api.get('/super-admin/audit-logs')
      ]);
      if (sumRes.data?.success) setSummary(sumRes.data.data);
      if (usrRes.data?.success) setUsers(usrRes.data.data || []);
      if (logRes.data?.success) setAuditLogs(logRes.data.data || []);
    } catch {
      toast.error('Failed to load Super Admin governance data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setCreatingAdmin(true);
    try {
      const res = await api.post('/super-admin/admins', adminForm);
      if (res.data?.success) {
        toast.success('Admin account created.');
        setIssuedCredential({
          username: res.data.data?.email,
          tempPassword: res.data.temporaryPassword
        });
        setAdminForm({ name: '', email: '', phone: '' });
        await loadAll();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create Admin account.');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleToggleStatus = async (u) => {
    const nextStatus = u.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await api.patch(`/super-admin/users/${u._id}/status`, { status: nextStatus });
      if (res.data?.success) {
        toast.success(`Account ${nextStatus}`);
        await loadAll();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Status update failed.');
    }
  };

  const handleResetPassword = async (u) => {
    try {
      const res = await api.post(`/super-admin/users/${u._id}/reset-password`);
      if (res.data?.success) {
        setIssuedCredential({
          username: u.username || u.email,
          tempPassword: res.data.temporaryPassword
        });
        toast.success('Temporary password generated.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Reset failed.');
    }
  };

  return (
    <PortalShell
      portalTitle="Super Admin Portal"
      roleLabel="System Governance & RBAC"
      accentClass="bg-indigo-700"
      navItems={SUPER_ADMIN_NAV}
    >
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-indigo-800 to-[#0B2545] rounded-3xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black">System Governance &amp; Access Control</h1>
            <p className="text-xs text-indigo-100 mt-1">
              Manage hospital Admin accounts, internal RBAC permissions, identity counts, and security audit logs.
            </p>
          </div>
          <div className="flex gap-2">
            {['overview', 'accounts', 'audit'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveSection(tab)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                  activeSection === tab ? 'bg-white text-indigo-900' : 'bg-white/15 text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading && !summary ? (
          <div className="bg-white rounded-2xl p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-700" />
            <span>Loading governance metrics...</span>
          </div>
        ) : (
          <>
            {activeSection === 'overview' && summary && (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Active Admins', val: summary.activeAdmins, tone: 'text-indigo-700' },
                  { label: 'Active Doctors', val: summary.activeDoctors, tone: 'text-emerald-700' },
                  { label: 'Active Staff', val: summary.activeStaff, tone: 'text-amber-700' },
                  { label: 'Registered Patients', val: summary.registeredPatients, tone: 'text-[#018AAE]' },
                  { label: 'Canonical Patient Profiles', val: summary.canonicalPatientProfiles, tone: 'text-[#0B2545]' },
                  { label: 'Managed Family Profiles', val: summary.managedFamilyProfiles, tone: 'text-purple-700' },
                  { label: 'Active Guest Identities', val: summary.guestIdentities, tone: 'text-slate-700' },
                  { label: 'Linked Guest Identities', val: summary.linkedGuestIdentities, tone: 'text-emerald-700' }
                ].map((c) => (
                  <div key={c.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
                    <div className="text-[11px] font-bold text-slate-500 uppercase">{c.label}</div>
                    <div className={`text-2xl font-black mt-1.5 ${c.tone}`}>{c.val}</div>
                  </div>
                ))}
              </div>
            )}

            {activeSection === 'accounts' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleCreateAdmin}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
                >
                  <div className="flex items-center gap-2 text-sm font-black text-[#0B2545]">
                    <UserPlus className="w-4 h-4 text-indigo-700" />
                    <span>Provision New Hospital Admin Account</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Admin Full Name"
                      value={adminForm.name}
                      onChange={(e) => setAdminForm((p) => ({ ...p, name: e.target.value }))}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                    />
                    <input
                      type="email"
                      required
                      placeholder="admin@brahmshaktihospital.com"
                      value={adminForm.email}
                      onChange={(e) => setAdminForm((p) => ({ ...p, email: e.target.value }))}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                    />
                    <input
                      type="tel"
                      placeholder="Phone (optional)"
                      value={adminForm.phone}
                      onChange={(e) => setAdminForm((p) => ({ ...p, phone: e.target.value }))}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                    />
                    <button
                      type="submit"
                      disabled={creatingAdmin}
                      className="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold cursor-pointer"
                    >
                      {creatingAdmin ? 'Creating...' : 'Create Admin Account'}
                    </button>
                  </div>
                </form>

                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <h2 className="text-sm font-black text-[#0B2545]">Internal Accounts ({users.length})</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                        <tr>
                          <th className="py-2 pr-3">Name</th>
                          <th className="py-2 pr-3">Username / Email</th>
                          <th className="py-2 pr-3">Role</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {users.map((u) => (
                          <tr key={u._id}>
                            <td className="py-2.5 pr-3 font-bold text-slate-900">{u.name}</td>
                            <td className="py-2.5 pr-3 font-mono text-slate-600">{u.username || u.email}</td>
                            <td className="py-2.5 pr-3 uppercase font-bold text-indigo-700">{u.role}</td>
                            <td className="py-2.5 pr-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  u.status === 'active'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-rose-50 text-rose-700'
                                }`}
                              >
                                {u.status}
                              </span>
                            </td>
                            <td className="py-2.5 text-right space-x-2">
                              <button
                                type="button"
                                onClick={() => handleResetPassword(u)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1"
                              >
                                <KeyRound className="w-3 h-3" /> Reset PW
                              </button>
                              {u.role !== 'superadmin' && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(u)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Power className="w-3 h-3" /> {u.status === 'active' ? 'Deactivate' : 'Activate'}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'audit' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-black text-[#0B2545]">
                  <FileSearch className="w-4 h-4 text-indigo-700" />
                  <span>Security &amp; Provisioning Audit Logs ({auditLogs.length})</span>
                </div>
                <div className="space-y-2 max-h-[500px] overflow-y-auto">
                  {auditLogs.map((log) => (
                    <div key={log._id} className="p-3 rounded-xl border border-slate-100 bg-slate-50 text-xs flex justify-between gap-3">
                      <div>
                        <span className="font-black text-indigo-800">{log.action}</span>
                        <div className="text-slate-600 mt-0.5">{log.details}</div>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {log.createdAt ? new Date(log.createdAt).toLocaleString('en-IN') : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {issuedCredential && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-[#0B2545]">Temporary Credential Issued</h3>
                <button type="button" onClick={() => setIssuedCredential(null)} className="p-1.5 rounded-lg bg-slate-100 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600">
                Share these one-time credentials securely. First-login password change is mandatory.
              </p>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 font-mono text-xs">
                <div>Username: <strong>{issuedCredential.username}</strong></div>
                <div>Temp Password: <strong>{issuedCredential.tempPassword}</strong></div>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`Username: ${issuedCredential.username}\nPassword: ${issuedCredential.tempPassword}`);
                  toast.success('Copied to clipboard');
                }}
                className="w-full py-2.5 rounded-xl bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Credentials
              </button>
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}

import React, { useEffect, useState } from 'react';
import { Users, Search, KeyRound, Power, Plus, Loader2, Copy, X, RefreshCw } from 'lucide-react';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import PortalShell from '../../../shared/PortalShell';
import { ADMIN_NAV } from './AdminDashboardPage';

const STAFF_CATEGORIES = [
  { id: 'reception', label: 'Reception & Appointment Desk' },
  { id: 'pharmacy', label: 'Pharmacy Staff' },
  { id: 'blood_bank', label: 'Blood Bank Staff' },
  { id: 'laboratory', label: 'Laboratory Staff' },
  { id: 'billing', label: 'Billing & Cashier Staff' },
  { id: 'support', label: 'Support & Helpdesk Staff' }
];

export default function AdminAccountsProvisioningPage() {
  const [activeTab, setActiveTab] = useState('doctors');
  const [doctors, setDoctors] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [provisioning, setProvisioning] = useState(false);

  const [docForm, setDocForm] = useState({
    existingDoctorId: '',
    name: '',
    departmentId: 'general-medicine',
    departmentName: 'General Medicine',
    qualification: 'MBBS, MD',
    designation: 'Consultant',
    birthdate: '',
    phone: '',
    customUsername: ''
  });
  const [showDocModal, setShowDocModal] = useState(false);
  const [savingDoc, setSavingDoc] = useState(false);

  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    phone: '',
    staffCategory: 'reception',
    designation: 'Front Desk Executive'
  });
  const [savingStaff, setSavingStaff] = useState(false);
  const [issuedCredential, setIssuedCredential] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [docRes, staffRes] = await Promise.all([
        api.get('/admin-accounts/doctors'),
        api.get('/admin-accounts/staff')
      ]);
      if (docRes.data?.success) setDoctors(docRes.data.data || []);
      if (staffRes.data?.success) setStaff(staffRes.data.data || []);
    } catch {
      toast.error('Failed to load doctors and staff accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handlePreviewUsername = async (nameVal) => {
    if (!nameVal.trim()) return;
    try {
      const res = await api.get('/admin-accounts/doctors/preview-username', { params: { name: nameVal } });
      if (res.data?.success) {
        setDocForm((p) => ({ ...p, customUsername: res.data.username }));
      }
    } catch {
      // ignore
    }
  };

  const handleProvisionExistingDoctors = async () => {
    setProvisioning(true);
    try {
      const res = await api.post('/admin-accounts/doctors/provision-existing', { dryRun: false });
      if (res.data?.success) {
        const rep = res.data.data;
        toast.success(`Provisioned ${rep.created} new doctor account(s), skipped ${rep.skipped} existing.`);
        await loadData();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Provisioning failed.');
    } finally {
      setProvisioning(false);
    }
  };

  const handleCreateDoctorAccount = async (e) => {
    e.preventDefault();
    setSavingDoc(true);
    try {
      const res = await api.post('/admin-accounts/doctors/account', docForm);
      if (res.data?.success) {
        toast.success('Doctor account created and linked.');
        setIssuedCredential({
          username: res.data.data?.account?.username,
          tempPassword: res.data.temporaryPassword,
          policy: res.data.credentialPolicy
        });
        setShowDocModal(false);
        await loadData();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create doctor account.');
    } finally {
      setSavingDoc(false);
    }
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setSavingStaff(true);
    try {
      const res = await api.post('/admin-accounts/staff', staffForm);
      if (res.data?.success) {
        toast.success('Staff account created.');
        setIssuedCredential({
          username: res.data.data?.username,
          tempPassword: res.data.temporaryPassword
        });
        setStaffForm({
          name: '',
          email: '',
          phone: '',
          staffCategory: 'reception',
          designation: 'Front Desk Executive'
        });
        await loadData();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create staff account.');
    } finally {
      setSavingStaff(false);
    }
  };

  const handleToggleAccountStatus = async (accountId, currentStatus) => {
    const status = currentStatus === 'active' ? 'inactive' : 'active';
    try {
      const res = await api.patch(`/admin-accounts/accounts/${accountId}/status`, { status });
      if (res.data?.success) {
        toast.success(`Account marked ${status}`);
        await loadData();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Status update failed.');
    }
  };

  const handleResetPassword = async (accountId, username) => {
    try {
      const res = await api.post(`/admin-accounts/accounts/${accountId}/reset-password`);
      if (res.data?.success) {
        setIssuedCredential({ username, tempPassword: res.data.temporaryPassword });
        toast.success('Temporary password issued.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Password reset failed.');
    }
  };

  const filteredDoctors = doctors.filter((d) =>
    `${d.name} ${d.departmentName} ${d.designation}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <PortalShell
      portalTitle="Hospital Admin Portal"
      roleLabel="Doctor & Staff Provisioning"
      accentClass="bg-[#018AAE]"
      navItems={ADMIN_NAV}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-[#0B2545]">Doctor &amp; Staff Account Provisioning</h1>
            <p className="text-xs text-slate-500">
              Link login accounts to existing Doctor profiles and manage department-scoped Staff permissions.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('doctors')}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                activeTab === 'doctors' ? 'bg-[#018AAE] text-white' : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              Doctors ({doctors.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('staff')}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                activeTab === 'staff' ? 'bg-[#018AAE] text-white' : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              Staff ({staff.length})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-[#018AAE]" />
            <span>Loading accounts...</span>
          </div>
        ) : activeTab === 'doctors' ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search doctors by name or department..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={provisioning}
                  onClick={handleProvisionExistingDoctors}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {provisioning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>Auto-Provision Missing Accounts</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDocForm({
                      existingDoctorId: '',
                      name: '',
                      departmentId: 'general-medicine',
                      departmentName: 'General Medicine',
                      qualification: 'MBBS, MD',
                      designation: 'Consultant',
                      birthdate: '',
                      phone: '',
                      customUsername: ''
                    });
                    setShowDocModal(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#018AAE] hover:bg-[#007595] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New Doctor &amp; Account</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Doctor</th>
                    <th className="py-2 pr-3">Department</th>
                    <th className="py-2 pr-3">Login Username</th>
                    <th className="py-2 pr-3">Account Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDoctors.map((doc) => (
                    <tr key={doc.id || doc._id}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={doc.image || '/assets/images/doctor_placeholder.png'}
                            alt={doc.name}
                            className="w-8 h-8 rounded-full object-cover bg-slate-100"
                          />
                          <div>
                            <div className="font-bold text-slate-900">{doc.name}</div>
                            <div className="text-[10px] text-slate-500">{doc.designation}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700 font-semibold">{doc.departmentName}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">
                        {doc.account ? (doc.account.username || doc.account.email) : (
                          <span className="text-slate-400 italic">Suggested: {doc.suggestedUsername}</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        {doc.account ? (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              doc.account.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {doc.account.status} {doc.account.mustChangePassword ? '· Temp PW' : ''}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800">
                            No Account
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-right space-x-1.5">
                        {!doc.account ? (
                          <button
                            type="button"
                            onClick={() => {
                              setDocForm({
                                existingDoctorId: doc._id || doc.id,
                                name: doc.name,
                                departmentId: doc.departmentId,
                                departmentName: doc.departmentName,
                                qualification: doc.qualification,
                                designation: doc.designation,
                                birthdate: doc.birthdate || '',
                                phone: doc.phone || '',
                                customUsername: doc.suggestedUsername
                              });
                              setShowDocModal(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#018AAE] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Create Account
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleResetPassword(doc.account._id, doc.account.username || doc.account.email)}
                              className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <KeyRound className="w-3 h-3" /> Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleAccountStatus(doc.account._id, doc.account.status)}
                              className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Power className="w-3 h-3" /> {doc.account.status === 'active' ? 'Deactivate' : 'Activate'}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <form onSubmit={handleCreateStaff} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-sm font-black text-[#0B2545] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#018AAE]" />
                <span>Create Department Staff Account (Least-Privilege)</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Staff Full Name"
                  value={staffForm.name}
                  onChange={(e) => setStaffForm((p) => ({ ...p, name: e.target.value }))}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
                <input
                  type="email"
                  required
                  placeholder="staff.name@brahmshaktihospital.com"
                  value={staffForm.email}
                  onChange={(e) => setStaffForm((p) => ({ ...p, email: e.target.value }))}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
                <select
                  value={staffForm.staffCategory}
                  onChange={(e) => setStaffForm((p) => ({ ...p, staffCategory: e.target.value }))}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  {STAFF_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Designation"
                  value={staffForm.designation}
                  onChange={(e) => setStaffForm((p) => ({ ...p, designation: e.target.value }))}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
                <input
                  type="tel"
                  placeholder="Phone"
                  value={staffForm.phone}
                  onChange={(e) => setStaffForm((p) => ({ ...p, phone: e.target.value }))}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
                <button
                  type="submit"
                  disabled={savingStaff}
                  className="px-4 py-2 rounded-xl bg-[#018AAE] text-white text-xs font-bold cursor-pointer"
                >
                  {savingStaff ? 'Creating...' : 'Create Staff Account'}
                </button>
              </div>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="text-sm font-black text-[#0B2545] mb-3">Staff Directory ({staff.length})</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Employee ID</th>
                      <th className="py-2 pr-3">Department / Role</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {staff.map((s) => (
                      <tr key={s._id}>
                        <td className="py-2.5 pr-3 font-bold text-slate-900">{s.name}</td>
                        <td className="py-2.5 pr-3 font-mono text-[#018AAE]">{s.employeeId || '—'}</td>
                        <td className="py-2.5 pr-3 capitalize">{s.staffCategory || s.role}</td>
                        <td className="py-2.5 pr-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${s.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                            {s.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right space-x-1.5">
                          <button
                            type="button"
                            onClick={() => handleResetPassword(s._id, s.username || s.email)}
                            className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-bold cursor-pointer"
                          >
                            Reset PW
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleAccountStatus(s._id, s.status)}
                            className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-bold cursor-pointer"
                          >
                            {s.status === 'active' ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {showDocModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-[#0B2545]">
                  {docForm.existingDoctorId ? `Link Login Account: ${docForm.name}` : 'Create New Doctor & Account'}
                </h3>
                <button type="button" onClick={() => setShowDocModal(false)} className="p-1.5 rounded-lg bg-slate-100 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreateDoctorAccount} className="space-y-3">
                {!docForm.existingDoctorId && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Dr. Full Name"
                      value={docForm.name}
                      onChange={(e) => setDocForm((p) => ({ ...p, name: e.target.value }))}
                      onBlur={() => handlePreviewUsername(docForm.name)}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Department Name"
                      value={docForm.departmentName}
                      onChange={(e) => setDocForm((p) => ({ ...p, departmentName: e.target.value }))}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                    />
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">Generated Login Username</label>
                    <input
                      type="text"
                      required
                      value={docForm.customUsername}
                      onChange={(e) => setDocForm((p) => ({ ...p, customUsername: e.target.value }))}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-mono font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">Date of Birth (for Dev DDMMYYYY)</label>
                    <input
                      type="date"
                      value={docForm.birthdate}
                      onChange={(e) => setDocForm((p) => ({ ...p, birthdate: e.target.value }))}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingDoc}
                  className="w-full py-2.5 rounded-xl bg-[#018AAE] hover:bg-[#007595] text-white text-xs font-black cursor-pointer"
                >
                  {savingDoc ? 'Provisioning...' : 'Provision Doctor Login Account'}
                </button>
              </form>
            </div>
          </div>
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
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1 font-mono text-xs">
                <div>Username: <strong>{issuedCredential.username}</strong></div>
                <div>Temp Password: <strong>{issuedCredential.tempPassword}</strong></div>
                {issuedCredential.policy && <div className="text-[10px] text-slate-500">Policy: {issuedCredential.policy}</div>}
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`Username: ${issuedCredential.username}\nPassword: ${issuedCredential.tempPassword}`);
                  toast.success('Copied credentials');
                }}
                className="w-full py-2.5 rounded-xl bg-[#018AAE] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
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

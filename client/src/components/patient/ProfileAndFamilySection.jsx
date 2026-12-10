import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Users,
  Plus,
  Trash2,
  Save,
  Loader2,
  Droplet,
  Pill,
  FileText,
  ShieldCheck,
  Phone,
  Mail,
  CheckCircle2,
  X,
  Send,
  Copy,
  KeyRound,
  Settings2,
  ShieldAlert
} from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

const RELATIONSHIPS = [
  'Spouse',
  'Father',
  'Mother',
  'Son',
  'Daughter',
  'Brother',
  'Sister',
  'Child',
  'Sibling',
  'Parent',
  'Grandparent',
  'Dependent',
  'Relative',
  'Other'
];
const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS = ['', 'Male', 'Female', 'Other'];

const PERMISSION_LABELS = [
  { key: 'viewBasicProfile', label: 'View Basic Profile' },
  { key: 'bookAppointments', label: 'Book Appointments' },
  { key: 'viewAppointments', label: 'View Appointment History' },
  { key: 'managePharmacy', label: 'Order Medicines / Upload Rx' },
  { key: 'viewPharmacy', label: 'View Pharmacy History' },
  { key: 'submitBloodRequests', label: 'Submit Blood Requests' },
  { key: 'viewBloodRequests', label: 'View Blood Request History' },
  { key: 'viewPayments', label: 'View Payment Receipts' },
  { key: 'viewLabReports', label: 'View Lab Reports' }
];

const STATUS_BADGE = {
  MANAGED: {
    label: 'Managed Profile',
    classes: 'bg-[#E6F7FA] text-[#018AAE] border-[#B6EEF6]'
  },
  PENDING_INVITATION: {
    label: 'Pending Invitation',
    classes: 'bg-amber-50 text-amber-700 border-amber-200'
  },
  ACTIVE_LINKED: {
    label: 'Account Linked',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  REVOKED: {
    label: 'Revoked',
    classes: 'bg-rose-50 text-rose-700 border-rose-200'
  }
};

export default function ProfileAndFamilySection({ onProfileUpdated }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    patientId: '',
    bloodGroup: '',
    gender: '',
    dateOfBirth: '',
    address: '',
    pinCode: ''
  });
  const [summary, setSummary] = useState({
    appointments: 0,
    bloodRequests: 0,
    bloodDonations: 0,
    pharmacyOrders: 0,
    linkedIdentities: 0
  });
  const [familyMembers, setFamilyMembers] = useState([]);
  const [caregiverConnections, setCaregiverConnections] = useState([]);

  const [memberForm, setMemberForm] = useState({
    name: '',
    relationship: 'Mother',
    phone: '',
    email: '',
    bloodGroup: '',
    dateOfBirth: '',
    patientRegistrationNumber: '',
    age: '',
    gender: ''
  });

  // Invitation & Permission modals
  const [inviteModal, setInviteModal] = useState(null); // { member, token, expiresAt }
  const [invitingId, setInvitingId] = useState('');
  const [acceptToken, setAcceptToken] = useState('');
  const [acceptingInvite, setAcceptingInvite] = useState(false);

  const [permModalMember, setPermModalMember] = useState(null);
  const [permDraft, setPermDraft] = useState({});
  const [savingPerms, setSavingPerms] = useState(false);

  const loadProfileData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/family/profile');
      if (res.data?.success && res.data?.data) {
        setProfile((prev) => ({ ...prev, ...(res.data.data.profile || {}) }));
        setFamilyMembers(res.data.data.familyMembers || []);
        setCaregiverConnections(res.data.data.caregiverConnections || []);
        setSummary(res.data.data.summary || summary);
      }
    } catch {
      toast.error('Failed to load profile & family details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfileData();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put('/family/profile', {
        name: profile.name,
        phone: profile.phone,
        bloodGroup: profile.bloodGroup,
        gender: profile.gender,
        dateOfBirth: profile.dateOfBirth,
        address: profile.address,
        pinCode: profile.pinCode
      });
      if (res.data?.success) {
        toast.success('Profile updated successfully.');
        onProfileUpdated?.(res.data.data);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!memberForm.name.trim()) {
      toast.error('Please enter family member name.');
      return;
    }
    setAddingMember(true);
    try {
      const res = await api.post('/family/members', {
        ...memberForm,
        age: memberForm.age ? Number(memberForm.age) : null
      });
      if (res.data?.success) {
        toast.success(`${memberForm.name} added to your family profiles.`);
        setMemberForm({
          name: '',
          relationship: 'Mother',
          phone: '',
          email: '',
          bloodGroup: '',
          dateOfBirth: '',
          patientRegistrationNumber: '',
          age: '',
          gender: ''
        });
        setShowAddForm(false);
        await loadProfileData();
        onProfileUpdated?.();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not add family member.');
    } finally {
      setAddingMember(false);
    }
  };

  const handleInviteMember = async (member) => {
    setInvitingId(member._id);
    try {
      const res = await api.post(`/family/members/${member._id}/invite`, {
        intendedContact: member.email || member.phone || ''
      });
      if (res.data?.success && res.data?.data) {
        setInviteModal({
          member,
          token: res.data.data.invitationToken,
          expiresAt: res.data.data.expiresAt
        });
        await loadProfileData();
        onProfileUpdated?.();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not generate invitation code.');
    } finally {
      setInvitingId('');
    }
  };

  const handleAcceptInvitation = async (e) => {
    e.preventDefault();
    if (!acceptToken.trim()) {
      toast.error('Please enter the family invitation code.');
      return;
    }
    setAcceptingInvite(true);
    try {
      const res = await api.post('/family/invitations/accept', {
        invitationToken: acceptToken.trim()
      });
      if (res.data?.success) {
        toast.success(res.data.message || 'Family profile connected!');
        setAcceptToken('');
        await loadProfileData();
        onProfileUpdated?.();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Invalid or expired invitation code.');
    } finally {
      setAcceptingInvite(false);
    }
  };

  const openPermModal = (member) => {
    setPermModalMember(member);
    setPermDraft({ ...(member.accessPermissions || {}) });
  };

  const handleSavePermissions = async () => {
    if (!permModalMember) return;
    setSavingPerms(true);
    try {
      const res = await api.put(`/family/members/${permModalMember._id}/permissions`, {
        accessPermissions: permDraft
      });
      if (res.data?.success) {
        toast.success('Delegated permissions updated.');
        setPermModalMember(null);
        await loadProfileData();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update permissions.');
    } finally {
      setSavingPerms(false);
    }
  };

  const handleRevokeRelationship = async (member) => {
    if (!window.confirm(`Revoke delegated family access for ${member.ownerUserId?.name || member.name}? Existing medical records remain preserved.`)) {
      return;
    }
    try {
      const res = await api.put(`/family/members/${member._id}/permissions`, { revoke: true });
      if (res.data?.success) {
        toast.success('Delegated access revoked.');
        setPermModalMember(null);
        await loadProfileData();
        onProfileUpdated?.();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not revoke access.');
    }
  };

  const handleDeleteMember = async (member) => {
    if (!window.confirm(`Remove ${member.name} (${member.relationship}) from your family list? Existing medical records will stay preserved.`)) {
      return;
    }
    try {
      const res = await api.delete(`/family/members/${member._id}`);
      if (res.data?.success) {
        toast.success(res.data.message || 'Family member removed.');
        setFamilyMembers((prev) => prev.filter((m) => m._id !== member._id));
        onProfileUpdated?.();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not remove family member.');
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-slate-500 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[#018AAE]" />
        <span>Loading profile &amp; family records...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Account Overview Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Appointments</div>
          <div className="text-2xl font-black text-[#0B2545] mt-1">{summary.appointments}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Blood Requests</div>
          <div className="text-2xl font-black text-rose-600 mt-1">{summary.bloodRequests}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Blood Donations</div>
          <div className="text-2xl font-black text-emerald-600 mt-1">{summary.bloodDonations}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Pharmacy Orders</div>
          <div className="text-2xl font-black text-[#018AAE] mt-1">{summary.pharmacyOrders}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs col-span-2 sm:col-span-1">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Family Members</div>
          <div className="text-2xl font-black text-purple-600 mt-1">{familyMembers.length}</div>
        </div>
      </div>

      {/* 2. Personal Profile Form */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#E6F7FA] text-[#018AAE] flex items-center justify-center shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900">My Profile Details</h2>
              <p className="text-xs text-slate-500">
                Manage your personal health &amp; contact details used across hospital services.
              </p>
            </div>
          </div>
          {profile.patientId && (
            <span className="px-3 py-1 rounded-full bg-[#F0FBFC] border border-[#B6EEF6] text-[#018AAE] text-xs font-black self-start sm:self-center">
              Patient ID: {profile.patientId}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={profile.name}
              onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Email Address</label>
            <input
              type="email"
              readOnly
              value={profile.email}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold text-slate-500 cursor-not-allowed"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Mobile Number</label>
            <input
              type="tel"
              value={profile.phone}
              onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
              placeholder="10-digit mobile"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Blood Group</label>
            <select
              value={profile.bloodGroup}
              onChange={(e) => setProfile((p) => ({ ...p, bloodGroup: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-800 bg-white focus:border-[#018AAE] focus:outline-hidden"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg || 'none'} value={bg}>
                  {bg || 'Select Blood Group'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Gender</label>
            <select
              value={profile.gender}
              onChange={(e) => setProfile((p) => ({ ...p, gender: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-800 bg-white focus:border-[#018AAE] focus:outline-hidden"
            >
              {GENDERS.map((g) => (
                <option key={g || 'none'} value={g}>
                  {g || 'Select Gender'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Date of Birth</label>
            <input
              type="date"
              value={profile.dateOfBirth}
              onChange={(e) => setProfile((p) => ({ ...p, dateOfBirth: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Residential Address</label>
            <input
              type="text"
              value={profile.address}
              onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
              placeholder="House / Street / Locality / City"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">PIN Code</label>
            <input
              type="text"
              value={profile.pinCode}
              onChange={(e) => setProfile((p) => ({ ...p, pinCode: e.target.value }))}
              placeholder="e.g. 110086"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-2.5 rounded-xl bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-bold shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Profile</span>
            </button>
          </div>
        </form>
      </div>

      {/* 3. Family Members & On-Behalf Requests */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                Family Members &amp; Dependents
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Add family members (even children without contact details) to request services on their behalf, and invite them to connect an independent account anytime.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="px-4 py-2 rounded-xl bg-[#018AAE] hover:bg-[#007595] text-white text-xs font-bold shadow-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-center"
          >
            {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showAddForm ? 'Cancel' : 'Add Family Member'}</span>
          </button>
        </div>

        {/* Add Family Member Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddMember}
            className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
          >
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Member Name *</label>
              <input
                type="text"
                required
                value={memberForm.name}
                onChange={(e) => setMemberForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Full name"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Relationship *</label>
              <select
                value={memberForm.relationship}
                onChange={(e) => setMemberForm((p) => ({ ...p, relationship: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
              >
                {RELATIONSHIPS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Date of Birth</label>
              <input
                type="date"
                value={memberForm.dateOfBirth}
                onChange={(e) => setMemberForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Gender</label>
              <select
                value={memberForm.gender}
                onChange={(e) => setMemberForm((p) => ({ ...p, gender: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
              >
                {GENDERS.map((g) => (
                  <option key={g || 'none'} value={g}>
                    {g || 'Select Gender'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Mobile Number (Optional)</label>
              <input
                type="tel"
                value={memberForm.phone}
                onChange={(e) => setMemberForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="10-digit mobile"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Email (Optional)</label>
              <input
                type="email"
                value={memberForm.email}
                onChange={(e) => setMemberForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="For invitation / linking"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Blood Group</label>
              <select
                value={memberForm.bloodGroup}
                onChange={(e) => setMemberForm((p) => ({ ...p, bloodGroup: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg || 'none'} value={bg}>
                    {bg || 'Select Blood Group'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Existing UHID / Reg No</label>
              <input
                type="text"
                value={memberForm.patientRegistrationNumber}
                onChange={(e) =>
                  setMemberForm((p) => ({ ...p, patientRegistrationNumber: e.target.value }))
                }
                placeholder="Optional UHID"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
              <button
                type="submit"
                disabled={addingMember}
                className="py-2.5 px-6 rounded-xl bg-[#0B2545] hover:bg-[#133561] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {addingMember ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>Save Family Member</span>
              </button>
            </div>
          </form>
        )}

        {/* Family Members List */}
        {familyMembers.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-100 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="text-sm font-bold text-slate-700">No family members added yet</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Add your parents, spouse, or children to request blood or order medicines on their behalf while keeping their future account history ready to connect.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {familyMembers.map((member) => {
              const statusCfg = STATUS_BADGE[member.relationshipStatus] || STATUS_BADGE.MANAGED;
              return (
                <div
                  key={member._id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:border-[#018AAE]/40 transition-colors space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-black text-[#0B2545]">{member.name}</h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                          {member.relationship}
                        </span>
                        {member.bloodGroup && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            {member.bloodGroup}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                        {member.patientRegistrationNumber && (
                          <span className="font-mono text-[#018AAE]">UHID: {member.patientRegistrationNumber}</span>
                        )}
                        {member.dateOfBirth && <span>DOB: {member.dateOfBirth}</span>}
                        {member.age ? <span>Age: {member.age}</span> : null}
                        {member.gender ? <span>Gender: {member.gender}</span> : null}
                        {member.phone ? (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {member.phone}
                          </span>
                        ) : null}
                        {member.email ? (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3 h-3" /> {member.email}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteMember(member)}
                      title="Remove family member"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Account Linking Status & Invite / Permissions */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 flex-wrap">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${statusCfg.classes}`}>
                      {member.relationshipStatus === 'ACTIVE_LINKED' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <ShieldCheck className="w-3 h-3" />
                      )}
                      {statusCfg.label}
                    </span>

                    <div className="flex items-center gap-2">
                      {!member.linkedUserId && (
                        <button
                          type="button"
                          disabled={invitingId === member._id}
                          onClick={() => handleInviteMember(member)}
                          className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {invitingId === member._id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Send className="w-3 h-3" />
                          )}
                          <span>Invite / Link Code</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openPermModal(member)}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Settings2 className="w-3 h-3" />
                        <span>Permissions</span>
                      </button>
                    </div>
                  </div>

                  {/* Quick On-Behalf Request Actions */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => navigate(`/blood-bank/request?memberId=${member._id}`)}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Droplet className="w-3 h-3" />
                      <span>Request Blood</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/pharmacy/medicines?memberId=${member._id}`)}
                      className="px-3 py-1.5 rounded-lg bg-[#E6F7FA] hover:bg-[#D4F1F6] text-[#018AAE] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Pill className="w-3 h-3" />
                      <span>Order Medicines</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/pharmacy/prescription?memberId=${member._id}`)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <FileText className="w-3 h-3" />
                      <span>Upload Rx</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Accept Family Invitation & Caregiver Permissions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">Have a Family Invitation Code?</h3>
              <p className="text-xs text-slate-500">
                Connect a managed family profile created for you to access your prior history.
              </p>
            </div>
          </div>
          <form onSubmit={handleAcceptInvitation} className="flex gap-2 pt-1">
            <input
              type="text"
              value={acceptToken}
              onChange={(e) => setAcceptToken(e.target.value)}
              placeholder="e.g. BSH-FAM-A1B2C3..."
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-mono font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
            />
            <button
              type="submit"
              disabled={acceptingInvite}
              className="px-4 py-2 rounded-xl bg-[#018AAE] hover:bg-[#007595] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {acceptingInvite ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>Connect</span>
            </button>
          </form>
        </div>

        {/* Caregivers managing my profile */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">Caregivers Connected to My Profile</h3>
              <p className="text-xs text-slate-500">
                Review or revoke family members authorized to act on your behalf.
              </p>
            </div>
          </div>
          {caregiverConnections.length === 0 ? (
            <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100">
              No external caregiver accounts are connected to your profile.
            </p>
          ) : (
            <div className="space-y-2">
              {caregiverConnections.map((conn) => (
                <div
                  key={conn._id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-800 truncate">
                      {conn.ownerUserId?.name || 'Family Account'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Listed you as: <span className="font-semibold">{conn.relationship}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openPermModal(conn)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Manage
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRevokeRelationship(conn)}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      Revoke
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Invitation Code Modal */}
      {inviteModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#0B2545]">
                Family Invitation Code Ready
              </h3>
              <button
                type="button"
                onClick={() => setInviteModal(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Share this single-use code with <strong>{inviteModal.member.name}</strong>. Once they register or log in, they can enter it in <strong>My Profile &amp; Family</strong> to connect their existing medical history.
            </p>
            <div className="p-4 rounded-2xl bg-[#F0FBFC] border border-[#B6EEF6] flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-black text-[#0B2545] tracking-wider">
                {inviteModal.token}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(inviteModal.token);
                  toast.success('Invitation code copied!');
                }}
                className="px-3 py-1.5 rounded-xl bg-[#018AAE] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            </div>
            <div className="text-[11px] text-slate-400">
              Expires: {new Date(inviteModal.expiresAt).toLocaleDateString('en-IN')} · Single-use &amp; revocable
            </div>
          </div>
        </div>
      )}

      {/* Granular Permissions Modal */}
      {permModalMember && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#0B2545]">
                Access Permissions ({permModalMember.name})
              </h3>
              <button
                type="button"
                onClick={() => setPermModalMember(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {PERMISSION_LABELS.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer"
                >
                  <span className="text-xs font-bold text-slate-700">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(permDraft[item.key])}
                    onChange={(e) =>
                      setPermDraft((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#018AAE]"
                  />
                </label>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleRevokeRelationship(permModalMember)}
                className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold cursor-pointer"
              >
                Revoke Access
              </button>
              <button
                type="button"
                disabled={savingPerms}
                onClick={handleSavePermissions}
                className="px-5 py-2 rounded-xl bg-[#018AAE] hover:bg-[#007595] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {savingPerms ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save Permissions</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

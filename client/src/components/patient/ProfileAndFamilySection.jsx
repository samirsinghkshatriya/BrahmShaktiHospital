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
  Link2,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  X
} from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

const RELATIONSHIPS = ['Spouse', 'Father', 'Mother', 'Child', 'Sibling', 'Parent', 'Relative', 'Other'];
const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS = ['', 'Male', 'Female', 'Other'];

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

  const [memberForm, setMemberForm] = useState({
    name: '',
    relationship: 'Spouse',
    phone: '',
    email: '',
    bloodGroup: '',
    age: '',
    gender: ''
  });

  const loadProfileData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/family/profile');
      if (res.data?.success && res.data?.data) {
        setProfile((prev) => ({ ...prev, ...(res.data.data.profile || {}) }));
        setFamilyMembers(res.data.data.familyMembers || []);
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
          relationship: 'Spouse',
          phone: '',
          email: '',
          bloodGroup: '',
          age: '',
          gender: ''
        });
        setShowAddForm(false);
        await loadProfileData();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not add family member.');
    } finally {
      setAddingMember(false);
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
          <div className="text-2xl font-black text-indigo-600 mt-1">{familyMembers.length}</div>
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
            <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                Family Members &amp; Dependents
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Add family members to make Blood or Pharmacy requests on their behalf. When they create their own account later using their mobile or email, their records connect automatically.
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
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Mobile Number</label>
              <input
                type="tel"
                value={memberForm.phone}
                onChange={(e) => setMemberForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="For auto-linking later"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Email Address</label>
              <input
                type="email"
                value={memberForm.email}
                onChange={(e) => setMemberForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="Optional (for auto-link)"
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
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Age (Years)</label>
              <input
                type="number"
                min="0"
                max="120"
                value={memberForm.age}
                onChange={(e) => setMemberForm((p) => ({ ...p, age: e.target.value }))}
                placeholder="e.g. 42"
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
            <div className="flex items-end">
              <button
                type="submit"
                disabled={addingMember}
                className="w-full py-2 px-4 rounded-xl bg-[#0B2545] hover:bg-[#133561] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {addingMember ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>Save Member</span>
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
            {familyMembers.map((member) => (
              <div
                key={member._id}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:border-[#018AAE]/40 transition-colors space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-black text-[#0B2545]">{member.name}</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {member.relationship}
                      </span>
                      {member.bloodGroup && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          {member.bloodGroup}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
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

                {/* Account Linking Status */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
                  {member.linkedUserId ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Individual Account Linked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#018AAE]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Guest Record Active (Links on Signup)
                    </span>
                  )}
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

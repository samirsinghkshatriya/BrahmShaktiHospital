import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, User, ShieldCheck, ArrowRight, Loader2 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { getPortalHomeForRole } from './permissions';

const PORTAL_META = {
  'super-admin': {
    title: 'Super Admin Portal',
    subtitle: 'System Governance, RBAC & Audit Administration',
    accent: 'from-indigo-700 to-[#0B2545]',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    placeholder: 'superadmin@brahmshaktihospital.com'
  },
  admin: {
    title: 'Hospital Admin Portal',
    subtitle: 'Doctor & Staff Provisioning, Operations & Billing',
    accent: 'from-[#018AAE] to-[#0B2545]',
    badge: 'bg-[#E6F7FA] text-[#018AAE] border-[#B6EEF6]',
    placeholder: 'admin@brahmshaktihospital.com'
  },
  doctor: {
    title: 'Doctor Clinical Portal',
    subtitle: 'Assigned Consultations, Schedule & Patient Care',
    accent: 'from-emerald-700 to-[#018AAE]',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    placeholder: 'doctorname@gmail.com'
  },
  staff: {
    title: 'Hospital Staff Portal',
    subtitle: 'Departmental Operations (Reception, Pharmacy, Blood Bank, Lab)',
    accent: 'from-amber-600 to-[#0B2545]',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    placeholder: 'staff.username@brahmshaktihospital.com'
  }
};

export default function InternalPortalLoginPage({ portal = 'doctor' }) {
  const meta = PORTAL_META[portal] || PORTAL_META.doctor;
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.mustChangePassword) {
        navigate('/internal/change-password', { replace: true });
      } else {
        navigate(getPortalHomeForRole(user.role), { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      toast.error('Please enter your username and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/login', {
        username: identifier.trim(),
        password,
        expectedPortal: portal
      });

      if (res.data?.success && res.data?.token && res.data?.user) {
        const expiry = Date.now() + 14 * 24 * 60 * 60 * 1000;
        localStorage.setItem('bsh_token', res.data.token);
        localStorage.setItem('bsh_user', JSON.stringify(res.data.user));
        localStorage.setItem('bsh_auth_expiry', String(expiry));
        api.defaults.headers.common.Authorization = `Bearer ${res.data.token}`;

        toast.success(`Welcome, ${res.data.user.name}`);
        if (res.data.user.mustChangePassword) {
          window.location.href = '/internal/change-password';
        } else {
          window.location.href = getPortalHomeForRole(res.data.user.role);
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Invalid credentials or unauthorized portal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F7FA] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
        <div className={`bg-gradient-to-r ${meta.accent} p-6 text-white space-y-2`}>
          <div className="flex items-center justify-between">
            <Link to="/" className="bg-white/95 px-3 py-1.5 rounded-xl inline-flex items-center">
              <img
                src="https://res.cloudinary.com/urzka7oz/image/upload/v1795869190/WhatsApp_Image_2026-11-28_at_12.03.33_PM-removebg-preview.png"
                alt="Brahm Shakti Hospital"
                className="h-8 w-auto object-contain"
              />
            </Link>
            <span className="px-2.5 py-1 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider">
              Authorized Access Only
            </span>
          </div>
          <h1 className="text-xl font-black tracking-tight pt-1">{meta.title}</h1>
          <p className="text-xs text-white/85">{meta.subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className={`px-3 py-2 rounded-xl border text-[11px] font-semibold flex items-center gap-2 ${meta.badge}`}>
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Accounts are provisioned by hospital administration. Public signup is disabled.</span>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1.5">
              Login Username / Email
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={meta.placeholder}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:border-[#018AAE] focus:outline-hidden"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#018AAE] hover:bg-[#007595] text-white text-sm font-black shadow-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>Sign In to {meta.title}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <Link to="/" className="hover:text-[#018AAE] font-semibold">
              ← Back to Hospital Website
            </Link>
            <span>Need help? Contact IT Admin</span>
          </div>
        </form>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, User, ShieldCheck, KeyRound, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { getPortalHomeForRole, INTERNAL_ROLES } from './permissions';

const BG_IMAGE =
  'https://res.cloudinary.com/urzka7oz/image/upload/v1796883548/WhatsApp_Image_2026-12-07_at_6.43.51_PM.jpg';

export default function InternalPortalLoginPage({ portal = null }) {
  const navigate = useNavigate();
  const { isAuthenticated, user, setSession } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.mustChangePassword) {
        navigate('/change-password', { replace: true });
      } else {
        navigate(getPortalHomeForRole(user.role), { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      toast.error('Please enter your email/username and password.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        username: identifier.trim(),
        password
      };
      if (portal) {
        payload.expectedPortal = portal;
      }

      const res = await api.post('/auth/login', payload);

      if (res.data?.success && res.data?.token && res.data?.user) {
        if (!INTERNAL_ROLES.includes(res.data.user.role)) {
          toast.error('This portal is exclusively for authorized hospital staff, doctors, and administrators.');
          return;
        }
        setSession(res.data.token, res.data.user);
        toast.success(`Welcome, ${res.data.user.name}`);
        if (res.data.user.mustChangePassword) {
          navigate('/change-password', { replace: true });
        } else {
          navigate(getPortalHomeForRole(res.data.user.role), { replace: true });
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Invalid credentials or unauthorized account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full relative flex items-center justify-center lg:justify-end p-4 sm:p-8 lg:pr-20 xl:pr-28 bg-cover bg-center bg-no-repeat overflow-hidden"
      style={{ backgroundImage: `url('${BG_IMAGE}')` }}
    >
      {/* Soft clinical cyan-white gradient overlay matching reference */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#E6F8FC]/20 via-[#E8F9FC]/60 to-[#EBF9FC]/95 pointer-events-none" />

      {/* Right Sign-In Card */}
      <div className="relative z-10 w-full max-w-[440px] bg-white rounded-[28px] border border-slate-200/80 shadow-[0_20px_60px_-15px_rgba(11,37,69,0.18)] p-6 sm:p-8 space-y-5">
        {/* Top Pill Badge */}
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Official Hospital Management Portal</span>
          </div>

          <h1 className="text-2xl sm:text-[26px] font-black text-[#0B2545] tracking-tight leading-tight">
            Sign In to Your Account
          </h1>

          <p className="text-xs sm:text-[13px] text-slate-500 leading-relaxed">
            Sign in with your authorized hospital account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Email / Username */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px]">
              <label
                htmlFor="staff-login-identifier"
                className="font-black uppercase tracking-wider text-slate-700"
              >
                EMAIL / USERNAME
              </label>
              <span className="font-bold text-emerald-600">Staff or Doctor linked</span>
            </div>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="staff-login-identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@brahmshaktihospital.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-xs sm:text-sm font-semibold text-[#0B2545] placeholder:text-slate-400 focus:bg-white focus:border-[#00A3B4] focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Password */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px]">
              <label
                htmlFor="staff-login-password"
                className="font-black uppercase tracking-wider text-slate-700"
              >
                PASSWORD
              </label>
              <span className="font-bold text-emerald-600">Protected with bcrypt</span>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="staff-login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-xs sm:text-sm font-semibold text-[#0B2545] placeholder:text-slate-400 focus:bg-white focus:border-[#00A3B4] focus:outline-none transition-colors"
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

          {/* Remember Me & Help Desk */}
          <div className="flex items-center justify-between pt-0.5 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none text-slate-700 font-semibold">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 accent-[#00A3B4] cursor-pointer"
              />
              <span>Remember me</span>
            </label>
            <a
              href="tel:7982897603"
              onClick={(e) => {
                e.preventDefault();
                toast('IT & Hospital Help Desk: 7982897603 / 8423934205');
              }}
              className="font-bold text-[#00A3B4] hover:text-[#008C9E] hover:underline"
            >
              Help Desk?
            </a>
          </div>

          {/* Primary Sign In Button */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#00A3B4] hover:bg-[#008C9E] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#00A3B4]/20 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <KeyRound className="w-4 h-4" />
            )}
            <span>Sign In to Hospital Portal</span>
          </button>
        </form>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, LogIn, UserCheck, X, ShieldCheck, Loader2 } from 'lucide-react';
import { isGuestAllowedForService, sanitizeInternalRedirect } from '../../config/serviceAccessConfig';
import api from '../../services/api';
import toast from 'react-hot-toast';

/**
 * Centralized, reusable service access selection modal.
 * Displayed before unauthenticated users start an eligible service form.
 */
export const ServiceAccessModal = ({
  isOpen,
  serviceType = 'blood',
  operation = null,
  requestedDestination = '/',
  guestAllowed: guestAllowedProp = undefined,
  onContinueAsGuest,
  onLogin,
  onRegister,
  onCancel
}) => {
  const navigate = useNavigate();
  const [guestLoading, setGuestLoading] = useState(false);

  const allowGuest =
    guestAllowedProp !== undefined
      ? Boolean(guestAllowedProp) && isGuestAllowedForService(serviceType, operation)
      : isGuestAllowedForService(serviceType, operation);

  const safeDest = sanitizeInternalRedirect(requestedDestination, '/');

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !guestLoading) {
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, guestLoading, onCancel]);

  if (!isOpen) return null;

  const handleRegisterClick = () => {
    if (onRegister) {
      onRegister(safeDest);
      return;
    }
    navigate(`/register?redirect=${encodeURIComponent(safeDest)}`, {
      state: { from: safeDest }
    });
  };

  const handleLoginClick = () => {
    if (onLogin) {
      onLogin(safeDest);
      return;
    }
    navigate(`/login?redirect=${encodeURIComponent(safeDest)}`, {
      state: { from: safeDest }
    });
  };

  const handleGuestClick = async () => {
    if (!allowGuest) return;
    setGuestLoading(true);
    try {
      await api.post('/identity/guest-session', {
        service: serviceType,
        operation
      });
      onContinueAsGuest?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to continue as guest.');
    } finally {
      setGuestLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-access-modal-title"
      className="fixed inset-0 z-[130] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0DAFD5] to-[#018AAE] px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <h2 id="service-access-modal-title" className="text-base sm:text-lg font-black">
              How would you like to continue?
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            disabled={guestLoading}
            onClick={() => onCancel?.()}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Create an account or log in to manage your requests, orders, and service history in one place.
            {allowGuest && ' You can also continue as a guest without creating an account.'}
          </p>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleRegisterClick}
              className="w-full py-3 px-5 rounded-2xl bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-black shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create an Account</span>
            </button>

            <button
              type="button"
              onClick={handleLoginClick}
              className="w-full py-3 px-5 rounded-2xl border-2 border-[#018AAE] text-[#0B2545] hover:bg-[#F0FBFC] text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-[#018AAE]" />
              <span>Login</span>
            </button>

            {allowGuest && (
              <button
                type="button"
                disabled={guestLoading}
                onClick={handleGuestClick}
                className="w-full py-3 px-5 rounded-2xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                {guestLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#018AAE]" />
                ) : (
                  <UserCheck className="w-4 h-4 text-[#018AAE]" />
                )}
                <span>Continue as Guest</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ServiceAccessModal;

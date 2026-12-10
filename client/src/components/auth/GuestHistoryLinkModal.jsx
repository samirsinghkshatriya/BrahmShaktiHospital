import React, { useState } from 'react';
import { Link2, ShieldCheck, X, Loader2, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

/**
 * Minimal confirmation dialog shown after login/registration
 * when eligible guest history is detected.
 */
export const GuestHistoryLinkModal = ({
  isOpen,
  counts = { bloodRequests: 0, bloodDonations: 0, pharmacyOrders: 0, total: 0 },
  onLinked,
  onSkip
}) => {
  const [linking, setLinking] = useState(false);

  if (!isOpen) return null;

  const handleConfirmLink = async () => {
    setLinking(true);
    try {
      const res = await api.post('/identity/link-history', { consentGiven: true });
      if (res.data?.success) {
        toast.success(
          res.data.message || 'Your previous guest activity has been linked to your account.'
        );
        onLinked?.();
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Could not link guest history right now. You can retry later.'
      );
      onSkip?.();
    } finally {
      setLinking(false);
    }
  };

  const handleSkip = async () => {
    try {
      await api.post('/identity/decline-link');
    } catch {
      // Non-blocking
    }
    sessionStorage.setItem('bsh_link_declined_session', '1');
    onSkip?.();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-link-modal-title"
      className="fixed inset-0 z-[140] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="bg-[#018AAE] px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Link2 className="w-5 h-5 shrink-0" />
            <h2 id="guest-link-modal-title" className="text-base sm:text-lg font-black">
              Link Your Previous Guest Activity
            </h2>
          </div>
          <button
            type="button"
            aria-label="Skip for now"
            disabled={linking}
            onClick={handleSkip}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            You may have previous requests or orders created while using guest mode. Securely link eligible transactions to your account to manage them in one place.
          </p>

          {counts?.total > 0 && (
            <div className="p-3.5 rounded-2xl bg-[#F0FBFC] border border-[#CBEFF8] text-xs text-[#0B2545] flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#018AAE] shrink-0" />
              <span className="font-bold">
                {counts.total} eligible {counts.total === 1 ? 'record' : 'records'} detected
                {counts.familyProfiles > 0 ? ' (including family-member guest records).' : ' for this browser session.'}
              </span>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={linking}
              onClick={handleConfirmLink}
              className="w-full py-3 px-5 rounded-2xl bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-black shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {linking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>Verify and Link History</span>
            </button>

            <button
              type="button"
              disabled={linking}
              onClick={handleSkip}
              className="w-full py-2.5 px-5 rounded-2xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold cursor-pointer"
            >
              Skip for Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GuestHistoryLinkModal;

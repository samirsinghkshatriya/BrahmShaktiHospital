import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import GuestHistoryLinkModal from './GuestHistoryLinkModal';

const DECLINED_KEY = 'bsh_link_declined_session';

export default function GuestHistoryLinkPrompt() {
  const { isAuthenticated, user, loading } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [counts, setCounts] = useState({ total: 0, bloodRequests: 0, bloodDonations: 0, pharmacyOrders: 0 });
  const checkedUserIdRef = useRef(null);

  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated || !user || user.role !== 'patient') {
      checkedUserIdRef.current = null;
      setIsOpen(false);
      return;
    }

    try {
      if (sessionStorage.getItem(DECLINED_KEY) === 'true') return;
    } catch {
      // ignore storage errors
    }

    const userId = user.id || user._id;
    if (checkedUserIdRef.current === userId) return;
    checkedUserIdRef.current = userId;

    let cancelled = false;
    api
      .get('/identity/eligible-history')
      .then((res) => {
        if (cancelled) return;
        if (res.data?.success && res.data?.hasEligibleHistory) {
          setCounts(res.data.counts || { total: 0 });
          setIsOpen(true);
        }
      })
      .catch(() => {
        // Non-blocking: never interrupt authenticated user flow
      });

    return () => {
      cancelled = true;
    };
  }, [loading, isAuthenticated, user]);

  const handleLinked = (data) => {
    setIsOpen(false);
    window.dispatchEvent(new CustomEvent('bsh:history-linked', { detail: data }));
  };

  const handleSkip = () => {
    setIsOpen(false);
  };

  return (
    <GuestHistoryLinkModal
      isOpen={isOpen}
      counts={counts}
      onLinked={handleLinked}
      onSkip={handleSkip}
    />
  );
}

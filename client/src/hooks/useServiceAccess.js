import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isGuestAllowedForService, sanitizeInternalRedirect } from '../config/serviceAccessConfig';

const WORKFLOW_STORAGE_PREFIX = 'bsh_service_access_';

export function useServiceAccess({
  serviceType,
  operation = 'default',
  requestedDestination,
  autoOpen = false,
  cancelFallbackPath = null,
  onBeforeAuthRedirect = null
}) {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const workflowKey = `${WORKFLOW_STORAGE_PREFIX}${serviceType}_${operation}`;
  const guestAllowed = isGuestAllowedForService(serviceType, operation);

  const hasSessionGuestGrant = () => {
    try {
      return guestAllowed && sessionStorage.getItem(workflowKey) === 'guest';
    } catch {
      return false;
    }
  };

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [guestGranted, setGuestGranted] = useState(hasSessionGuestGrant);
  const pendingActionRef = useRef(null);
  const pendingDestRef = useRef(null);

  const defaultDestination = sanitizeInternalRedirect(
    requestedDestination || `${location.pathname}${location.search}`,
    '/'
  );

  useEffect(() => {
    if (authLoading) return;
    if (isAuthenticated) {
      setIsModalOpen(false);
      return;
    }
    if (autoOpen && !hasSessionGuestGrant()) {
      setIsModalOpen(true);
    }
  }, [authLoading, isAuthenticated, autoOpen, workflowKey]);

  const requireAccess = useCallback(
    (onProceed, destinationOverride) => {
      if (isAuthenticated || hasSessionGuestGrant()) {
        if (typeof onProceed === 'function') onProceed();
        return true;
      }
      pendingActionRef.current = typeof onProceed === 'function' ? onProceed : null;
      pendingDestRef.current = destinationOverride
        ? sanitizeInternalRedirect(destinationOverride, defaultDestination)
        : defaultDestination;
      setIsModalOpen(true);
      return false;
    },
    [isAuthenticated, workflowKey, guestAllowed, defaultDestination]
  );

  const handleContinueAsGuest = useCallback(() => {
    try {
      sessionStorage.setItem(workflowKey, 'guest');
    } catch {
      // ignore storage errors
    }
    setGuestGranted(true);
    setIsModalOpen(false);
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    pendingDestRef.current = null;
    if (typeof action === 'function') {
      action();
    }
  }, [workflowKey]);

  const handleLogin = useCallback(() => {
    const dest = sanitizeInternalRedirect(pendingDestRef.current || defaultDestination, '/');
    if (typeof onBeforeAuthRedirect === 'function') {
      onBeforeAuthRedirect('login', dest);
    }
    setIsModalOpen(false);
    navigate(`/login?redirect=${encodeURIComponent(dest)}`, {
      state: { from: dest }
    });
  }, [defaultDestination, navigate, onBeforeAuthRedirect]);

  const handleRegister = useCallback(() => {
    const dest = sanitizeInternalRedirect(pendingDestRef.current || defaultDestination, '/');
    if (typeof onBeforeAuthRedirect === 'function') {
      onBeforeAuthRedirect('register', dest);
    }
    setIsModalOpen(false);
    navigate(`/register?redirect=${encodeURIComponent(dest)}`, {
      state: { from: dest }
    });
  }, [defaultDestination, navigate, onBeforeAuthRedirect]);

  const handleCancel = useCallback(() => {
    setIsModalOpen(false);
    pendingActionRef.current = null;
    pendingDestRef.current = null;
    if (cancelFallbackPath && !isAuthenticated && !hasSessionGuestGrant()) {
      navigate(cancelFallbackPath, { replace: true });
    }
  }, [cancelFallbackPath, isAuthenticated, navigate, workflowKey]);

  const hasAccess = isAuthenticated || guestGranted;

  return {
    isModalOpen,
    hasAccess,
    guestAllowed,
    requestedDestination: pendingDestRef.current || defaultDestination,
    requireAccess,
    modalProps: {
      isOpen: isModalOpen,
      serviceType,
      operation,
      requestedDestination: pendingDestRef.current || defaultDestination,
      guestAllowed,
      onContinueAsGuest: handleContinueAsGuest,
      onLogin: handleLogin,
      onRegister: handleRegister,
      onCancel: handleCancel
    }
  };
}

export default useServiceAccess;

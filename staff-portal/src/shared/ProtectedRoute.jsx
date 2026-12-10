import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getLoginPathForRoute } from './permissions';

export default function ProtectedRoute({
  children,
  allowedRoles = [],
  allowMustChangePassword = false
}) {
  const { isAuthenticated, user, role, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F7FA]">
        <div className="w-10 h-10 border-4 border-[#018AAE] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={getLoginPathForRoute(location.pathname)} state={{ from: location }} replace />;
  }

  if (
    !allowMustChangePassword &&
    user?.mustChangePassword &&
    location.pathname !== '/change-password'
  ) {
    return <Navigate to="/change-password" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}

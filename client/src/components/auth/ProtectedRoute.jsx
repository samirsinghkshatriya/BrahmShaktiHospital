import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getLoginPathForRoute } from '../../portals/shared/permissions';

export const ProtectedRoute = ({ children, allowedRoles, allowMustChangePassword = false }) => {
  const { isAuthenticated, user, role, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-medical-coolgray">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-secondary font-medium">Verifying Hospital Authorization...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const loginPath = getLoginPathForRoute(location.pathname);
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }

  if (
    !allowMustChangePassword &&
    user?.mustChangePassword &&
    location.pathname !== '/internal/change-password'
  ) {
    return <Navigate to="/internal/change-password" replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const hasRole = allowedRoles.includes(role);
    if (!hasRole) {
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return children;
};

export default ProtectedRoute;

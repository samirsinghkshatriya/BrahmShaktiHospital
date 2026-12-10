import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { INTERNAL_ROLES } from '../shared/permissions';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('bsh_staff_token');
    const saved = localStorage.getItem('bsh_staff_user');
    if (token && saved) {
      try {
        const parsed = JSON.parse(saved);
        if (INTERNAL_ROLES.includes(parsed?.role)) {
          setUser(parsed);
          api.defaults.headers.common.Authorization = `Bearer ${token}`;
        } else {
          localStorage.removeItem('bsh_staff_token');
          localStorage.removeItem('bsh_staff_user');
        }
      } catch {
        localStorage.removeItem('bsh_staff_token');
        localStorage.removeItem('bsh_staff_user');
      }
    }
    setIsLoading(false);
  }, []);

  const setSession = (token, userData) => {
    localStorage.setItem('bsh_staff_token', token);
    localStorage.setItem('bsh_staff_user', JSON.stringify(userData));
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('bsh_staff_token');
    localStorage.removeItem('bsh_staff_user');
    delete api.defaults.headers.common.Authorization;
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        isAuthenticated: Boolean(user),
        isLoading,
        setSession,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};

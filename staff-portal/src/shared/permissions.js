export const STAFF_ROLES = [
  'staff',
  'receptionist',
  'pharmacist',
  'blood_bank_technician',
  'laboratory_technician',
  'supplier'
];

export const INTERNAL_ROLES = ['superadmin', 'admin', 'doctor', ...STAFF_ROLES];

export const hasPermission = (user, permission) => {
  if (!user) return false;
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  return perms.includes(permission);
};

export const getPortalHomeForRole = (role) => {
  if (role === 'superadmin') return '/super-admin/dashboard';
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'doctor') return '/doctor/dashboard';
  if (STAFF_ROLES.includes(role)) return '/staff/dashboard';
  return '/unauthorized';
};

export const getLoginPathForRoute = (pathname = '') => {
  if (pathname.startsWith('/super-admin')) return '/super-admin/login';
  if (pathname.startsWith('/admin')) return '/admin/login';
  if (pathname.startsWith('/doctor')) return '/doctor/login';
  if (pathname.startsWith('/staff')) return '/staff/login';
  return '/login';
};

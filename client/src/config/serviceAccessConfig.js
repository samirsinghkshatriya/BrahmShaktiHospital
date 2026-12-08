export const serviceAccessConfig = {
  blood: {
    guestAllowed: true,
    operations: {
      request: { guestAllowed: true },
      donate: { guestAllowed: true }
    }
  },
  pharmacy: {
    guestAllowed: true,
    operations: {
      checkout: { guestAllowed: true },
      prescriptionUpload: { guestAllowed: true }
    }
  },
  appointment: {
    guestAllowed: false,
    operations: {
      book: { guestAllowed: false }
    }
  }
};

export const isGuestAllowedForService = (service, operation = null) => {
  const svc = serviceAccessConfig[service];
  if (!svc) return false;
  if (operation && svc.operations && svc.operations[operation]) {
    return Boolean(svc.operations[operation].guestAllowed);
  }
  return Boolean(svc.guestAllowed);
};

const APPROVED_INTERNAL_PREFIXES = [
  '/blood-bank',
  '/pharmacy',
  '/bookappointment',
  '/patient',
  '/doctors',
  '/departments',
  '/contact',
  '/facilities'
];

/**
 * Validates redirect targets against approved internal application routes
 * to prevent open-redirect vulnerabilities.
 */
export const sanitizeInternalRedirect = (rawDest, fallback = '/patient/dashboard') => {
  if (!rawDest || typeof rawDest !== 'string') return fallback;
  const trimmed = rawDest.trim();

  // Reject protocol-relative, absolute URLs, backslashes, or non-slash starts
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
  ) {
    return fallback;
  }

  const pathOnly = trimmed.split('?')[0].split('#')[0];
  if (pathOnly === '/') return trimmed;

  const isApproved = APPROVED_INTERNAL_PREFIXES.some(
    (prefix) => pathOnly === prefix || pathOnly.startsWith(`${prefix}/`)
  );
  return isApproved ? trimmed : fallback;
};

export default serviceAccessConfig;

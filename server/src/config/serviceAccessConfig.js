export const serviceAccessConfig = {
  blood: {
    guestAllowed: true,
    operations: {
      request: { guestAllowed: true },
      donate: { guestAllowed: true },
      availabilityEnquiry: { guestAllowed: true },
      track: { guestAllowed: true }
    }
  },
  pharmacy: {
    guestAllowed: true,
    operations: {
      checkout: { guestAllowed: true },
      prescriptionUpload: { guestAllowed: true },
      track: { guestAllowed: true }
    }
  },
  appointment: {
    guestAllowed: false,
    operations: {
      book: { guestAllowed: false }
    }
  }
};

export const isGuestAllowed = (service, operation = null) => {
  const svc = serviceAccessConfig[service];
  if (!svc) return false;
  if (operation && svc.operations && svc.operations[operation]) {
    return Boolean(svc.operations[operation].guestAllowed);
  }
  return Boolean(svc.guestAllowed);
};

export default serviceAccessConfig;

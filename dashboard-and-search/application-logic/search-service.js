// FR-06–07: Read-only Resident ID search and Payment Timeline composition.
export class DashboardSearchError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'DashboardSearchError';
    this.status = status;
  }
}

function validateResidentId(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new DashboardSearchError('Enter a valid Resident ID.', 400);
  }
  return value.trim();
}

// FR-06–07: Dashboard and Search asks the owning components through their public interfaces.
export function createDashboardSearchService({ residentManagement, paymentManagement } = {}) {
  if (!residentManagement || typeof residentManagement.getResidentById !== 'function') {
    throw new TypeError('Dashboard and Search requires Resident Management’s public Resident lookup interface.');
  }
  if (!paymentManagement || typeof paymentManagement.getResidentTimelineData !== 'function') {
    throw new TypeError('Dashboard and Search requires Payment Management’s public timeline interface.');
  }

  return {
    searchResidentTimeline(residentIdInput) {
      const residentId = validateResidentId(residentIdInput);
      const resident = residentManagement.getResidentById(residentId);
      if (!resident) {
        throw new DashboardSearchError('No Resident matches that Resident ID.', 404);
      }
      if (resident.residentId !== residentId) {
        throw new Error('Resident Management returned a different Resident ID than requested.');
      }

      const timeline = paymentManagement.getResidentTimelineData(residentId, {
        residentId: resident.residentId,
        status: resident.status,
        joinDate: resident.joinDate,
      });
      if (
        !timeline
        || timeline.residentId !== residentId
        || !Array.isArray(timeline.months)
        || timeline.months.some((month) => !month || month.residentId !== residentId)
      ) {
        throw new Error('Payment Management returned a timeline for a different Resident or an invalid timeline.');
      }

      return {
        resident: {
          residentId: resident.residentId,
          fullName: resident.fullName,
          status: resident.status,
        },
        timeline,
      };
    },
  };
}

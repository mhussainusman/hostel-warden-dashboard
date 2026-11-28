// FR-01–03: Dashboard and Search composes read-only summaries from their owning components.
export class DashboardAndSearchError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'DashboardAndSearchError';
    this.status = status;
  }
}

function validateMonth(value) {
  if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    throw new DashboardAndSearchError('Choose a valid dashboard month in YYYY-MM format.', 400);
  }
  return value;
}

function assertCount(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} returned an invalid dashboard count.`);
  }
}

function assertAmount(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} returned an invalid dashboard total.`);
  }
}

function toResidentListItem(resident) {
  if (
    !resident
    || typeof resident.residentId !== 'string'
    || typeof resident.fullName !== 'string'
    || (resident.status !== 'Active' && resident.status !== 'Departed')
  ) {
    throw new Error('Resident Management returned invalid dashboard Resident information.');
  }
  return {
    residentId: resident.residentId,
    fullName: resident.fullName,
    residentStatus: resident.status,
  };
}

// FR-01–03: Dashboard and Search only validates and composes owner-provided read models.
export function createDashboardService({ residentManagement, paymentManagement, roomManagement } = {}) {
  if (
    !residentManagement
    || typeof residentManagement.listResidents !== 'function'
    || typeof residentManagement.getDashboardSummary !== 'function'
    || !paymentManagement
    || typeof paymentManagement.getDashboardSummary !== 'function'
    || !roomManagement
    || typeof roomManagement.getDashboardRoomSummary !== 'function'
  ) {
    throw new TypeError('Dashboard and Search requires the approved Resident, Payment, and Room read interfaces.');
  }

  return {
    getDashboard(monthInput) {
      const month = validateMonth(monthInput);
      const residents = residentManagement.listResidents();
      const residentSummary = residentManagement.getDashboardSummary();
      const paymentSummary = paymentManagement.getDashboardSummary(month);
      const roomSummary = roomManagement.getDashboardRoomSummary();

      if (
        !Array.isArray(residents)
        || !residentSummary
        || !Array.isArray(residentSummary.activeResidents)
      ) {
        throw new Error('Resident Management returned invalid dashboard data.');
      }
      assertCount(residentSummary.activeResidentCount, 'Resident Management');
      if (residentSummary.activeResidentCount !== residentSummary.activeResidents.length) {
        throw new Error('Resident Management returned an inconsistent Active Resident count.');
      }
      if (!paymentSummary || paymentSummary.month !== month || !Array.isArray(paymentSummary.records)) {
        throw new Error('Payment Management returned invalid dashboard data.');
      }
      assertAmount(paymentSummary.collectedRent, 'Payment Management');
      assertAmount(paymentSummary.outstandingDues, 'Payment Management');
      if (!roomSummary) {
        throw new Error('Room Management returned invalid dashboard data.');
      }
      assertCount(roomSummary.occupiedRoomCount, 'Room Management');
      assertCount(roomSummary.vacantRoomCount, 'Room Management');

      const residentsById = new Map(residents.map((resident) => {
        const item = toResidentListItem(resident);
        return [item.residentId, item];
      }));
      const paymentResidents = paymentSummary.records.map((record) => {
        if (!record || typeof record.residentId !== 'string') {
          throw new Error('Payment Management returned an invalid dashboard Payment Record.');
        }
        const resident = residentsById.get(record.residentId);
        if (!resident || (record.status !== 'Paid' && record.status !== 'Unpaid')) {
          throw new Error('Payment Management returned a record that cannot be matched to Resident Management.');
        }
        assertAmount(record.rentAmount, 'Payment Management');
        assertAmount(record.lateFee, 'Payment Management');
        return {
          ...resident,
          paymentStatus: record.status,
          rentAmount: record.rentAmount,
          lateFee: record.lateFee,
        };
      });

      const activeResidents = residentSummary.activeResidents.map(toResidentListItem);
      if (activeResidents.some((resident) => resident.residentStatus !== 'Active')) {
        throw new Error('Resident Management returned a non-Active Resident in its Active Resident summary.');
      }

      return {
        month,
        metrics: {
          collectedRent: paymentSummary.collectedRent,
          outstandingDues: paymentSummary.outstandingDues,
          activeResidentCount: residentSummary.activeResidentCount,
          occupiedRoomCount: roomSummary.occupiedRoomCount,
          vacantRoomCount: roomSummary.vacantRoomCount,
        },
        residentLists: {
          collectedRent: paymentResidents.filter((resident) => resident.paymentStatus === 'Paid'),
          outstandingDues: paymentResidents.filter((resident) => resident.paymentStatus === 'Unpaid'),
          activeResidents,
        },
      };
    },
  };
}

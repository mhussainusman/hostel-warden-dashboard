// FR-11, AC-11.1–11.3: Room master-data validation and fixed capacity.
export const ROOM_CAPACITY = 4;

export function normalizeRoomField(value, label) {
  if (typeof value !== 'string') {
    throw new Error(`${label} must be text.`);
  }
  const normalized = value.trim();
  if (!normalized) {
    throw new Error(`${label} is required.`);
  }
  return normalized;
}

export function validateRoomFields(data) {
  return {
    roomId: normalizeRoomField(data.roomId, 'Room ID'),
    floor: normalizeRoomField(data.floor, 'Floor'),
    capacity: ROOM_CAPACITY,
  };
}

export function validateRoomUpdate(data) {
  const providedFields = Object.keys(data);
  if (providedFields.length === 0 || providedFields.some((field) => field !== 'floor')) {
    throw new Error('Only Floor can be updated. Room ID and the fixed capacity cannot be changed.');
  }
  return { floor: normalizeRoomField(data.floor, 'Floor') };
}

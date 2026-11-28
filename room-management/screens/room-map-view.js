// FR-04, AC-04.1: Room map floor grouping and remaining-bed presentation.
export function groupRoomsByFloor(rooms) {
  const floors = new Map();
  for (const room of rooms) {
    if (!floors.has(room.floor)) {
      floors.set(room.floor, []);
    }
    floors.get(room.floor).push(room);
  }
  return floors;
}

export function countAvailableBeds(room) {
  const activeResidentCount = room.residents
    .filter((resident) => resident.status === 'Active')
    .length;
  return room.capacity - activeResidentCount;
}

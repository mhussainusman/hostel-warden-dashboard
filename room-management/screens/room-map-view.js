// FR-04, AC-04.1: Groups the Room map for floor-based presentation.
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

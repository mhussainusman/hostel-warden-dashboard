import { openDatabase } from '../../shared/database-connection.js';

// FR-11, ADR-002: Room Management persists only Room-owned tables and Room activity.
export function createRoomRepository({ databasePath } = {}) {
  const database = openDatabase(databasePath);

  database.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      room_id TEXT PRIMARY KEY,
      floor TEXT NOT NULL,
      capacity INTEGER NOT NULL CHECK (capacity = 4)
    );

    CREATE TABLE IF NOT EXISTS room_activity (
      activity_id INTEGER PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(room_id),
      action TEXT NOT NULL,
      recorded_at INTEGER NOT NULL
    );
  `);

  const getRoom = database.prepare(`
    SELECT room_id, floor, capacity
    FROM rooms
    WHERE room_id = ?
  `);
  const getAllRooms = database.prepare(`
    SELECT room_id, floor, capacity
    FROM rooms
    ORDER BY floor, room_id
  `);
  const insertRoom = database.prepare(`
    INSERT INTO rooms (room_id, floor, capacity)
    VALUES (?, ?, ?)
  `);
  const updateRoomFloor = database.prepare(`
    UPDATE rooms
    SET floor = ?
    WHERE room_id = ?
  `);
  const insertActivity = database.prepare(`
    INSERT INTO room_activity (room_id, action, recorded_at)
    VALUES (?, ?, ?)
  `);

  const saveNewRoom = database.transaction(({ roomId, floor, capacity, recordedAt }) => {
    insertRoom.run(roomId, floor, capacity);
    insertActivity.run(roomId, 'Created', recordedAt);
    return getRoom.get(roomId);
  });
  const saveRoomUpdate = database.transaction(({ roomId, floor, recordedAt }) => {
    const result = updateRoomFloor.run(floor, roomId);
    if (result.changes === 0) {
      return null;
    }

    insertActivity.run(roomId, 'Updated', recordedAt);
    return getRoom.get(roomId);
  });

  return {
    close() {
      database.close();
    },
    createRoom: saveNewRoom,
    saveRoomUpdate,
    getRoom(roomId) {
      return getRoom.get(roomId);
    },
    listRooms() {
      return getAllRooms.all();
    },
    listActivity() {
      return database.prepare(`
        SELECT activity_id, room_id, action, recorded_at
        FROM room_activity
        ORDER BY activity_id
      `).all();
    },
  };
}

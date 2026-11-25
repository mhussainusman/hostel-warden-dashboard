import { openDatabase } from '../../shared/database-connection.js';

// FR-10, AC-10.1–10.2: Resident Management tables and persistence operations.
export function createResidentRepository({ databasePath } = {}) {
  const database = openDatabase(databasePath);

  database.exec(`
    CREATE TABLE IF NOT EXISTS residents (
      resident_id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      room_id TEXT NULL,
      join_date TEXT NOT NULL,
      security_deposit INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Active', 'Departed'))
    );

    CREATE TABLE IF NOT EXISTS resident_activity (
      activity_id INTEGER PRIMARY KEY,
      resident_id TEXT NOT NULL REFERENCES residents(resident_id),
      action TEXT NOT NULL,
      recorded_at INTEGER NOT NULL
    );
  `);

  const getResident = database.prepare(`
    SELECT resident_id, full_name, room_id, join_date, security_deposit, status
    FROM residents
    WHERE resident_id = ?
  `);
  const getAllResidents = database.prepare(`
    SELECT resident_id, full_name, room_id, join_date, security_deposit, status
    FROM residents
    ORDER BY resident_id
  `);
  const getActiveResidents = database.prepare(`
    SELECT resident_id, full_name, room_id, join_date, security_deposit, status
    FROM residents
    WHERE status = 'Active'
    ORDER BY resident_id
  `);
  const getResidentsByRoomId = database.prepare(`
    SELECT resident_id, full_name, room_id, join_date, security_deposit, status
    FROM residents
    WHERE room_id = ?
    ORDER BY resident_id
  `);
  const insertResident = database.prepare(`
    INSERT INTO residents (resident_id, full_name, room_id, join_date, security_deposit, status)
    VALUES (?, ?, ?, ?, ?, 'Active')
  `);
  const updateResident = database.prepare(`
    UPDATE residents
    SET full_name = ?, join_date = ?, security_deposit = ?
    WHERE resident_id = ?
  `);
  const markDeparted = database.prepare(`
    UPDATE residents
    SET status = 'Departed'
    WHERE resident_id = ? AND status = 'Active'
  `);
  const updateRoomAssignment = database.prepare(`
    UPDATE residents
    SET room_id = ?
    WHERE resident_id = ? AND status = 'Active'
  `);
  const insertActivity = database.prepare(`
    INSERT INTO resident_activity (resident_id, action, recorded_at)
    VALUES (?, ?, ?)
  `);

  const createResident = database.transaction(({
    residentId,
    fullName,
    roomId,
    joinDate,
    securityDeposit,
    recordedAt,
  }) => {
    insertResident.run(residentId, fullName, roomId, joinDate, securityDeposit);
    insertActivity.run(residentId, 'Created', recordedAt);
    if (roomId !== null) {
      insertActivity.run(residentId, `Assigned to Room ${roomId}`, recordedAt);
    }
    return getResident.get(residentId);
  });
  const saveResidentUpdate = database.transaction(({ residentId, fullName, joinDate, securityDeposit, recordedAt }) => {
    const result = updateResident.run(fullName, joinDate, securityDeposit, residentId);
    if (result.changes === 0) {
      return null;
    }

    insertActivity.run(residentId, 'Updated', recordedAt);
    return getResident.get(residentId);
  });
  const saveDeparture = database.transaction(({ residentId, recordedAt }) => {
    const result = markDeparted.run(residentId);
    if (result.changes === 0) {
      return getResident.get(residentId) || null;
    }

    insertActivity.run(residentId, 'Marked Departed', recordedAt);
    return getResident.get(residentId);
  });
  const saveRoomChange = database.transaction(({ residentId, roomId, action, recordedAt }) => {
    const result = updateRoomAssignment.run(roomId, residentId);
    if (result.changes === 0) {
      return null;
    }

    insertActivity.run(residentId, action, recordedAt);
    return getResident.get(residentId);
  });

  return {
    close() {
      database.close();
    },
    createResident,
    saveResidentUpdate,
    saveDeparture,
    saveRoomChange,
    getResident(residentId) {
      return getResident.get(residentId);
    },
    listResidents() {
      return getAllResidents.all();
    },
    listActiveResidents() {
      return getActiveResidents.all();
    },
    listResidentsByRoomId(roomId) {
      return getResidentsByRoomId.all(roomId);
    },
    listActivity() {
      return database.prepare(`
        SELECT activity_id, resident_id, action, recorded_at
        FROM resident_activity
        ORDER BY activity_id
      `).all();
    },
  };
}

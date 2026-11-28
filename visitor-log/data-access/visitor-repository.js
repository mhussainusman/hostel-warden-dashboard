import { openDatabase } from '../../shared/database-connection.js';

// FR-14, BR-06, ADR-002: Visitor Log persists only Visitor Records and Visitor activity.
export function createVisitorRepository({ databasePath } = {}) {
  const database = openDatabase(databasePath);

  database.exec(`
    CREATE TABLE IF NOT EXISTS visitor_records (
      visitor_record_id INTEGER PRIMARY KEY,
      visitor_name TEXT NOT NULL,
      resident_id TEXT NOT NULL,
      purpose TEXT NOT NULL,
      check_in_time TEXT NOT NULL,
      check_out_time TEXT NULL
    );

    CREATE TABLE IF NOT EXISTS visitor_activity (
      activity_id INTEGER PRIMARY KEY,
      visitor_record_id INTEGER NOT NULL REFERENCES visitor_records(visitor_record_id),
      action TEXT NOT NULL,
      recorded_at INTEGER NOT NULL
    );
  `);

  const getVisitorRecord = database.prepare(`
    SELECT visitor_record_id, visitor_name, resident_id, purpose, check_in_time, check_out_time
    FROM visitor_records
    WHERE visitor_record_id = ?
  `);
  const findActiveVisit = database.prepare(`
    SELECT visitor_record_id
    FROM visitor_records
    WHERE visitor_name = ? AND resident_id = ? AND check_out_time IS NULL
    LIMIT 1
  `);
  const listActiveVisitorRecords = database.prepare(`
    SELECT visitor_record_id, visitor_name, resident_id, purpose, check_in_time, check_out_time
    FROM visitor_records
    WHERE check_out_time IS NULL
    ORDER BY check_in_time, visitor_record_id
  `);
  const searchVisitorHistoryByDate = database.prepare(`
    SELECT visitor_record_id, visitor_name, resident_id, purpose, check_in_time, check_out_time
    FROM visitor_records
    WHERE check_in_time >= ? AND check_in_time < ?
    ORDER BY check_in_time DESC, visitor_record_id DESC
  `);
  const searchVisitorHistoryByResidentId = database.prepare(`
    SELECT visitor_record_id, visitor_name, resident_id, purpose, check_in_time, check_out_time
    FROM visitor_records
    WHERE resident_id = ?
    ORDER BY check_in_time DESC, visitor_record_id DESC
  `);
  const insertVisitorRecord = database.prepare(`
    INSERT INTO visitor_records (visitor_name, resident_id, purpose, check_in_time, check_out_time)
    VALUES (?, ?, ?, ?, NULL)
  `);
  const updateCheckOutTime = database.prepare(`
    UPDATE visitor_records
    SET check_out_time = ?
    WHERE visitor_record_id = ? AND check_out_time IS NULL
  `);
  const insertActivity = database.prepare(`
    INSERT INTO visitor_activity (visitor_record_id, action, recorded_at)
    VALUES (?, ?, ?)
  `);

  const saveCheckIn = database.transaction(({
    visitorName,
    residentId,
    purpose,
    checkInTime,
    recordedAt,
  }) => {
    const result = insertVisitorRecord.run(visitorName, residentId, purpose, checkInTime);
    const visitorRecordId = Number(result.lastInsertRowid);
    insertActivity.run(visitorRecordId, 'Checked In', recordedAt);
    return getVisitorRecord.get(visitorRecordId);
  });

  const saveCheckOut = database.transaction(({ visitorRecordId, checkOutTime, recordedAt }) => {
    const result = updateCheckOutTime.run(checkOutTime, visitorRecordId);
    if (result.changes === 0) {
      return null;
    }

    insertActivity.run(visitorRecordId, 'Checked Out', recordedAt);
    return getVisitorRecord.get(visitorRecordId);
  });

  return {
    close() {
      database.close();
    },
    getVisitorRecord(visitorRecordId) {
      return getVisitorRecord.get(visitorRecordId) || null;
    },
    hasActiveVisit(visitorName, residentId) {
      return Boolean(findActiveVisit.get(visitorName, residentId));
    },
    listActiveVisitors() {
      return listActiveVisitorRecords.all();
    },
    searchVisitorHistoryByDate(date) {
      const start = `${date}T00:00:00.000Z`;
      const nextDate = new Date(`${date}T00:00:00.000Z`);
      nextDate.setUTCDate(nextDate.getUTCDate() + 1);
      return searchVisitorHistoryByDate.all(start, nextDate.toISOString());
    },
    searchVisitorHistoryByResidentId(residentId) {
      return searchVisitorHistoryByResidentId.all(residentId);
    },
    saveCheckIn,
    saveCheckOut,
    listActivity() {
      return database.prepare(`
        SELECT activity_id, visitor_record_id, action, recorded_at
        FROM visitor_activity
        ORDER BY activity_id
      `).all();
    },
  };
}

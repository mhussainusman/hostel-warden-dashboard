import { openDatabase } from '../../shared/database-connection.js';

// FR-15, BR-07, ADR-002: Maintenance Tracking persists only its own tables.
export function createMaintenanceRepository({ databasePath } = {}) {
  const database = openDatabase(databasePath);

  database.exec(`
    CREATE TABLE IF NOT EXISTS maintenance_records (
      maintenance_record_id INTEGER PRIMARY KEY,
      room_id TEXT NOT NULL,
      reported_issue TEXT NOT NULL,
      reporting_date TEXT NOT NULL,
      maintenance_status TEXT NOT NULL
        CHECK (maintenance_status IN ('Pending', 'In Progress', 'Resolved')),
      resolution_date TEXT
    );

    CREATE TABLE IF NOT EXISTS maintenance_activity (
      activity_id INTEGER PRIMARY KEY,
      maintenance_record_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      recorded_at INTEGER NOT NULL
    );
  `);

  const getRecord = database.prepare(`
    SELECT maintenance_record_id, room_id, reported_issue, reporting_date,
           maintenance_status, resolution_date
    FROM maintenance_records
    WHERE maintenance_record_id = ?
  `);
  const insertRecord = database.prepare(`
    INSERT INTO maintenance_records (
      room_id, reported_issue, reporting_date, maintenance_status, resolution_date
    )
    VALUES (?, ?, ?, ?, ?)
  `);
  const updateStatus = database.prepare(`
    UPDATE maintenance_records
    SET maintenance_status = ?, resolution_date = ?
    WHERE maintenance_record_id = ?
  `);
  const insertActivity = database.prepare(`
    INSERT INTO maintenance_activity (
      maintenance_record_id, action, recorded_at
    )
    VALUES (?, ?, ?)
  `);

  const saveNewRecord = database.transaction((fields) => {
    const result = insertRecord.run(
      fields.roomId,
      fields.reportedIssue,
      fields.reportingDate,
      fields.maintenanceStatus,
      fields.resolutionDate,
    );
    const maintenanceRecordId = Number(result.lastInsertRowid);
    insertActivity.run(
      maintenanceRecordId,
      fields.maintenanceStatus === 'Resolved'
        ? `Created and Resolved (${fields.resolutionDate})`
        : `Created with status ${fields.maintenanceStatus}`,
      fields.recordedAt,
    );
    return getRecord.get(maintenanceRecordId);
  });

  const saveStatusUpdate = database.transaction((fields) => {
    const current = getRecord.get(fields.maintenanceRecordId);
    if (!current) {
      return null;
    }
    updateStatus.run(
      fields.maintenanceStatus,
      fields.resolutionDate,
      fields.maintenanceRecordId,
    );
    insertActivity.run(
      fields.maintenanceRecordId,
      fields.maintenanceStatus === 'Resolved'
        ? `Resolved (${fields.resolutionDate})`
        : fields.maintenanceStatus === 'In Progress'
          ? 'Reopened to In Progress'
          : `Status changed to ${fields.maintenanceStatus}`,
      fields.recordedAt,
    );
    return getRecord.get(fields.maintenanceRecordId);
  });

  return {
    close() {
      database.close();
    },
    createRecord: saveNewRecord,
    updateStatus: saveStatusUpdate,
    getRecord(maintenanceRecordId) {
      return getRecord.get(maintenanceRecordId);
    },
    listRecords() {
      return database.prepare(`
        SELECT maintenance_record_id, room_id, reported_issue, reporting_date,
               maintenance_status, resolution_date
        FROM maintenance_records
        ORDER BY maintenance_record_id
      `).all();
    },
    listRecordsByRoomId(roomId) {
      return database.prepare(`
        SELECT maintenance_record_id, room_id, reported_issue, reporting_date,
               maintenance_status, resolution_date
        FROM maintenance_records
        WHERE room_id = ?
        ORDER BY maintenance_record_id
      `).all(roomId);
    },
    listActivity() {
      return database.prepare(`
        SELECT activity_id, maintenance_record_id, action, recorded_at
        FROM maintenance_activity
        ORDER BY activity_id
      `).all();
    },
  };
}

import { openDatabase } from '../../shared/database-connection.js';

// FR-07–09, FR-12, ADR-002: Payment Management persists and reads only Payment Records and its activity.
export function createPaymentRepository({ databasePath } = {}) {
  const database = openDatabase(databasePath);

  database.exec(`
    CREATE TABLE IF NOT EXISTS payment_records (
      resident_id TEXT NOT NULL,
      billing_month TEXT NOT NULL,
      rent_amount INTEGER NOT NULL CHECK (rent_amount > 0),
      due_date TEXT NOT NULL,
      payment_date TEXT NULL,
      status TEXT NOT NULL CHECK (status IN ('Paid', 'Unpaid')),
      PRIMARY KEY (resident_id, billing_month),
      CHECK (
        (status = 'Unpaid' AND payment_date IS NULL)
        OR (status = 'Paid' AND payment_date IS NOT NULL)
      )
    );

    CREATE TABLE IF NOT EXISTS payment_activity (
      activity_id INTEGER PRIMARY KEY,
      resident_id TEXT NOT NULL,
      billing_month TEXT NOT NULL,
      action TEXT NOT NULL,
      recorded_at INTEGER NOT NULL,
      FOREIGN KEY (resident_id, billing_month)
        REFERENCES payment_records (resident_id, billing_month)
    );
  `);

  const getPaymentRecord = database.prepare(`
    SELECT resident_id, billing_month, rent_amount, due_date, payment_date, status
    FROM payment_records
    WHERE resident_id = ? AND billing_month = ?
  `);
  const getLatestRentAmount = database.prepare(`
    SELECT rent_amount
    FROM payment_records
    WHERE resident_id = ? AND billing_month < ?
    ORDER BY billing_month DESC
    LIMIT 1
  `);
  const listRecordsForResident = database.prepare(`
    SELECT resident_id, billing_month, rent_amount, due_date, payment_date, status
    FROM payment_records
    WHERE resident_id = ?
    ORDER BY billing_month ASC
  `);
  const listRecordsForMonth = database.prepare(`
    SELECT resident_id, billing_month, rent_amount, due_date, payment_date, status
    FROM payment_records
    WHERE billing_month = ?
    ORDER BY resident_id ASC
  `);
  const insertPaymentRecord = database.prepare(`
    INSERT INTO payment_records (resident_id, billing_month, rent_amount, due_date, payment_date, status)
    VALUES (?, ?, ?, ?, NULL, 'Unpaid')
    ON CONFLICT (resident_id, billing_month) DO NOTHING
  `);
  const updatePaymentAsPaid = database.prepare(`
    UPDATE payment_records
    SET status = 'Paid', payment_date = ?
    WHERE resident_id = ? AND billing_month = ? AND status = 'Unpaid'
  `);
  const insertActivity = database.prepare(`
    INSERT INTO payment_activity (resident_id, billing_month, action, recorded_at)
    VALUES (?, ?, ?, ?)
  `);

  const initializeMonth = database.transaction(({ records, recordedAt }) => {
    for (const record of records) {
      const result = insertPaymentRecord.run(
        record.residentId,
        record.billingMonth,
        record.rentAmount,
        record.dueDate,
      );
      if (result.changes > 0) {
        insertActivity.run(record.residentId, record.billingMonth, 'Initialized Unpaid', recordedAt);
      }
    }

    return records.map(({ residentId, billingMonth }) => getPaymentRecord.get(residentId, billingMonth));
  });
  const markPaid = database.transaction(({ residentId, billingMonth, paymentDate, recordedAt }) => {
    const currentRecord = getPaymentRecord.get(residentId, billingMonth);
    if (!currentRecord) {
      return null;
    }
    if (currentRecord.status === 'Paid') {
      return { duplicate: true };
    }

    const result = updatePaymentAsPaid.run(paymentDate, residentId, billingMonth);
    if (result.changes === 0) {
      return { duplicate: true };
    }
    insertActivity.run(residentId, billingMonth, 'Marked Paid', recordedAt);
    return { paymentRecord: getPaymentRecord.get(residentId, billingMonth) };
  });

  return {
    close() {
      database.close();
    },
    getPaymentRecord(residentId, billingMonth) {
      return getPaymentRecord.get(residentId, billingMonth) || null;
    },
    getLatestRentAmount(residentId, billingMonth) {
      return getLatestRentAmount.get(residentId, billingMonth)?.rent_amount ?? null;
    },
    listRecordsForResident(residentId) {
      return listRecordsForResident.all(residentId);
    },
    listRecordsForMonth(billingMonth) {
      return listRecordsForMonth.all(billingMonth);
    },
    initializeMonth,
    markPaid,
    listActivity() {
      return database.prepare(`
        SELECT activity_id, resident_id, billing_month, action, recorded_at
        FROM payment_activity
        ORDER BY activity_id
      `).all();
    },
  };
}

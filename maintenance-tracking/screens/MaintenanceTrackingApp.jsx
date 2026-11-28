import { useEffect, useState } from 'react';

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  const result = response.status === 204 ? {} : await response.json();
  if (!response.ok) {
    throw new Error(result.error || 'The request could not be completed.');
  }
  return result;
}

function createEmptyForm() {
  return {
    roomId: '',
    reportedIssue: '',
    reportingDate: '',
    maintenanceStatus: 'Pending',
    resolutionDate: '',
  };
}

// FR-15, AC-15.1–15.7: Warden maintenance record and Room history screens.
export default function MaintenanceTrackingApp() {
  const [createForm, setCreateForm] = useState(createEmptyForm);
  const [records, setRecords] = useState([]);
  const [historyRoomId, setHistoryRoomId] = useState('');
  const [selectedHistoryRoomId, setSelectedHistoryRoomId] = useState('');
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyError, setHistoryError] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadRecords() {
    const loaded = await requestJson('/api/maintenance-records');
    setRecords(loaded);
  }

  useEffect(() => {
    loadRecords().catch((error) => setErrorMessage(error.message));
  }, []);

  async function submit(action) {
    setBusy(true);
    setMessage('');
    setErrorMessage('');
    try {
      await action();
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function createRecord(event) {
    event.preventDefault();
    await submit(async () => {
      await requestJson('/api/maintenance-records', {
        method: 'POST',
        body: JSON.stringify({
          ...createForm,
          resolutionDate: createForm.maintenanceStatus === 'Resolved'
            ? createForm.resolutionDate
            : null,
        }),
      });
      setCreateForm(createEmptyForm());
      await loadRecords();
      setMessage('Maintenance Record created.');
    });
  }

  async function updateStatus(record, maintenanceStatus) {
    await submit(async () => {
      await requestJson(
        `/api/maintenance-records/${record.maintenanceRecordId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            maintenanceStatus,
            resolutionDate: maintenanceStatus === 'Resolved'
              ? window.prompt('Enter Resolution Date (YYYY-MM-DD):')
              : null,
          }),
        },
      );
      await loadRecords();
      setMessage(
        maintenanceStatus === 'Resolved'
          ? 'Maintenance Record resolved.'
          : maintenanceStatus === 'In Progress'
            ? 'Maintenance Record reopened to In Progress.'
            : 'Maintenance Status updated.',
      );
    });
  }

  async function loadRoomHistory(event) {
    event.preventDefault();
    const roomId = historyRoomId.trim();
    setSelectedHistoryRoomId(roomId);
    setHistoryRecords([]);
    setHistoryError('');
    setHistoryLoading(true);
    try {
      const loaded = await requestJson(
        `/api/maintenance-records/room/${encodeURIComponent(roomId)}`,
      );
      setHistoryRecords(loaded);
    } catch (error) {
      setHistoryError(error.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  return (
    <section className="maintenance-tracking" aria-labelledby="maintenance-tracking-title">
      <header className="maintenance-heading">
        <p className="eyebrow">Maintenance Tracking</p>
        <h2 id="maintenance-tracking-title">Room maintenance records</h2>
      </header>

      {message && <p className="notice" role="status">{message}</p>}
      {errorMessage && <p className="notice error" role="alert">{errorMessage}</p>}

      <section className="maintenance-panel" aria-labelledby="maintenance-history-title">
        <h3 id="maintenance-history-title">Maintenance History by Room</h3>
        <form className="maintenance-history-form" onSubmit={loadRoomHistory}>
          <label htmlFor="maintenance-history-room-id">Selected Room ID</label>
          <input
            id="maintenance-history-room-id"
            value={historyRoomId}
            onChange={(event) => setHistoryRoomId(event.target.value)}
            required
          />
          <button type="submit" disabled={historyLoading}>
            {historyLoading ? 'Loading…' : 'View Maintenance History'}
          </button>
        </form>

        {historyError && <p className="notice error" role="alert">{historyError}</p>}
        {selectedHistoryRoomId && !historyError && !historyLoading && (
          <div aria-live="polite">
            <h4>Room {selectedHistoryRoomId}</h4>
            {historyRecords.length === 0 ? (
              <p>No Maintenance Records for this Room.</p>
            ) : (
              <div className="maintenance-table-wrap">
                <table className="maintenance-table">
                  <thead>
                    <tr>
                      <th>Record</th>
                      <th>Reported Issue</th>
                      <th>Reporting Date</th>
                      <th>Maintenance Status</th>
                      <th>Resolution Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyRecords.map((record) => (
                      <tr key={record.maintenanceRecordId}>
                        <td>{record.maintenanceRecordId}</td>
                        <td>{record.reportedIssue}</td>
                        <td>{record.reportingDate}</td>
                        <td>{record.maintenanceStatus}</td>
                        <td>{record.resolutionDate || 'Not resolved'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="maintenance-panel" aria-labelledby="create-maintenance-title">
        <h3 id="create-maintenance-title">Create Maintenance Record</h3>
        <form className="maintenance-form" onSubmit={createRecord}>
          <label htmlFor="maintenance-room-id">Room ID</label>
          <input
            id="maintenance-room-id"
            value={createForm.roomId}
            onChange={(event) => setCreateForm({ ...createForm, roomId: event.target.value })}
            required
          />
          <label htmlFor="maintenance-issue">Reported Issue</label>
          <input
            id="maintenance-issue"
            value={createForm.reportedIssue}
            onChange={(event) => setCreateForm({ ...createForm, reportedIssue: event.target.value })}
            required
          />
          <label htmlFor="maintenance-reporting-date">Reporting Date</label>
          <input
            id="maintenance-reporting-date"
            type="date"
            value={createForm.reportingDate}
            onChange={(event) => setCreateForm({ ...createForm, reportingDate: event.target.value })}
            required
          />
          <label htmlFor="maintenance-status">Maintenance Status</label>
          <select
            id="maintenance-status"
            value={createForm.maintenanceStatus}
            onChange={(event) => setCreateForm({ ...createForm, maintenanceStatus: event.target.value })}
          >
            <option>Pending</option>
            <option>In Progress</option>
            <option>Resolved</option>
          </select>
          {createForm.maintenanceStatus === 'Resolved' && (
            <>
              <label htmlFor="maintenance-resolution-date">Resolution Date</label>
              <input
                id="maintenance-resolution-date"
                type="date"
                value={createForm.resolutionDate}
                onChange={(event) => setCreateForm({ ...createForm, resolutionDate: event.target.value })}
                required
              />
            </>
          )}
          <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Create Maintenance Record'}</button>
        </form>
      </section>

      <section className="maintenance-panel" aria-labelledby="maintenance-records-title">
        <h3 id="maintenance-records-title">Maintenance Records</h3>
        {records.length === 0 ? (
          <p>No Maintenance Records.</p>
        ) : (
          <div className="maintenance-table-wrap">
            <table className="maintenance-table">
              <thead>
                <tr>
                  <th>Record</th>
                  <th>Room</th>
                  <th>Issue</th>
                  <th>Reported</th>
                  <th>Status</th>
                  <th>Resolution Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.maintenanceRecordId}>
                    <td>{record.maintenanceRecordId}</td>
                    <td>{record.roomId}</td>
                    <td>{record.reportedIssue}</td>
                    <td>{record.reportingDate}</td>
                    <td>{record.maintenanceStatus}</td>
                    <td>{record.resolutionDate || 'Not resolved'}</td>
                    <td>
                      {record.maintenanceStatus !== 'Resolved' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(record, 'Resolved')}
                          disabled={busy}
                        >
                          Resolve
                        </button>
                      )}
                      {record.maintenanceStatus === 'Resolved' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(record, 'In Progress')}
                          disabled={busy}
                        >
                          Reopen
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}

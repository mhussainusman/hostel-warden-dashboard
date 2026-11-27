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

function formatLocalTime(timestamp) {
  return new Date(timestamp).toLocaleString();
}

// FR-14, AC-14.1–14.6, AC-14.7–14.8, BR-06: Warden Visitor Log check-in, active, and history screen.
export default function VisitorLogApp() {
  const [visitorName, setVisitorName] = useState('');
  const [residentId, setResidentId] = useState('');
  const [purpose, setPurpose] = useState('');
  const [activeVisitors, setActiveVisitors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const [historyResidentId, setHistoryResidentId] = useState('');
  const [historyVisitors, setHistoryVisitors] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  async function loadActiveVisitors() {
    setLoading(true);
    setErrorMessage('');
    try {
      setActiveVisitors(await requestJson('/api/visitors/active'));
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadActiveVisitors();
  }, []);

  async function searchHistory(event) {
    event.preventDefault();
    setHistoryLoading(true);
    setMessage('');
    setErrorMessage('');
    try {
      const parameters = new URLSearchParams();
      if (historyDate) {
        parameters.set('date', historyDate);
      } else if (historyResidentId) {
        parameters.set('residentId', historyResidentId);
      }
      setHistoryVisitors(await requestJson(`/api/visitors/history?${parameters.toString()}`));
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function checkIn(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setErrorMessage('');
    try {
      await requestJson('/api/visitors', {
        method: 'POST',
        body: JSON.stringify({ visitorName, residentId, purpose }),
      });
      setVisitorName('');
      setResidentId('');
      setPurpose('');
      setMessage('Visitor checked in.');
      await loadActiveVisitors();
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function checkOut(visitorRecordId) {
    setBusy(true);
    setMessage('');
    setErrorMessage('');
    try {
      await requestJson(`/api/visitors/${encodeURIComponent(visitorRecordId)}/checkout`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setMessage('Visitor checked out.');
      await loadActiveVisitors();
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="visitor-log" aria-labelledby="visitor-log-title">
      <header className="visitor-log-heading">
        <p className="eyebrow">Visitor Log</p>
        <h2 id="visitor-log-title">Visitor check-in and check-out</h2>
        <p className="muted">Check-in and check-out times are recorded automatically and shown in local time.</p>
      </header>

      {message && <p className="notice" role="status">{message}</p>}
      {errorMessage && <p className="notice error" role="alert">{errorMessage}</p>}

      <div className="visitor-log-panels">
        <section className="visitor-log-panel" aria-labelledby="visitor-check-in-title">
          <h3 id="visitor-check-in-title">Check in a visitor</h3>
          <form onSubmit={checkIn}>
            <label htmlFor="visitor-name">Visitor name</label>
            <input
              id="visitor-name"
              value={visitorName}
              onChange={(event) => setVisitorName(event.target.value)}
              required
              disabled={busy}
            />
            <label htmlFor="visitor-resident-id">Resident ID</label>
            <input
              id="visitor-resident-id"
              value={residentId}
              onChange={(event) => setResidentId(event.target.value)}
              required
              disabled={busy}
            />
            <label htmlFor="visitor-purpose">Purpose</label>
            <input
              id="visitor-purpose"
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
              required
              disabled={busy}
            />
            <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Check in'}</button>
          </form>
        </section>

        <section className="visitor-log-panel" aria-labelledby="active-visitors-title">
          <h3 id="active-visitors-title">Currently checked in</h3>
          {loading && <p role="status">Loading visitors…</p>}
          {!loading && activeVisitors.length === 0 && <p>No visitors are currently checked in.</p>}
          {activeVisitors.length > 0 && (
            <div className="visitor-log-table-wrap">
              <table className="visitor-log-table">
                <thead>
                  <tr>
                    <th scope="col">Visitor</th>
                    <th scope="col">Resident ID</th>
                    <th scope="col">Purpose</th>
                    <th scope="col">Checked in</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {activeVisitors.map((visitor) => (
                    <tr key={visitor.visitorRecordId}>
                      <th scope="row">{visitor.visitorName}</th>
                      <td>{visitor.residentId}</td>
                      <td>{visitor.purpose}</td>
                      <td>{formatLocalTime(visitor.checkInTime)}</td>
                      <td>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => checkOut(visitor.visitorRecordId)}
                        >
                          Check out
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="visitor-history-panel" aria-labelledby="visitor-history-title">
        <h3 id="visitor-history-title">Visitor Log history</h3>
        <form className="visitor-history-form" onSubmit={searchHistory}>
          <div>
            <label htmlFor="history-date">Date</label>
            <input
              id="history-date"
              type="date"
              value={historyDate}
              onChange={(event) => {
                setHistoryDate(event.target.value);
                if (event.target.value) setHistoryResidentId('');
              }}
              disabled={historyLoading}
            />
          </div>
          <div>
            <label htmlFor="history-resident-id">Resident ID</label>
            <input
              id="history-resident-id"
              value={historyResidentId}
              onChange={(event) => {
                setHistoryResidentId(event.target.value);
                if (event.target.value) setHistoryDate('');
              }}
              disabled={historyLoading}
            />
          </div>
          <button type="submit" disabled={historyLoading || (!historyDate && !historyResidentId)}>
            {historyLoading ? 'Searching…' : 'Search history'}
          </button>
        </form>

        {historyLoading && <p role="status">Searching visitor history…</p>}
        {!historyLoading && historyVisitors.length === 0 && <p>No Visitor Records match this search.</p>}
        {historyVisitors.length > 0 && (
          <div className="visitor-log-table-wrap">
            <table className="visitor-log-table">
              <thead>
                <tr>
                  <th scope="col">Visitor</th>
                  <th scope="col">Resident ID</th>
                  <th scope="col">Purpose</th>
                  <th scope="col">Checked in</th>
                  <th scope="col">Checked out</th>
                </tr>
              </thead>
              <tbody>
                {historyVisitors.map((visitor) => (
                  <tr key={visitor.visitorRecordId}>
                    <th scope="row">{visitor.visitorName}</th>
                    <td>{visitor.residentId}</td>
                    <td>{visitor.purpose}</td>
                    <td>{formatLocalTime(visitor.checkInTime)}</td>
                    <td>{visitor.checkOutTime ? formatLocalTime(visitor.checkOutTime) : 'Currently checked in'}</td>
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

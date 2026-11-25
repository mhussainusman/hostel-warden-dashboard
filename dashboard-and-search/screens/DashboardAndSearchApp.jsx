import { useState } from 'react';

async function requestJson(url) {
  const response = await fetch(url);
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || 'The request could not be completed.');
  }
  return result;
}

// FR-06–08: Dashboard and Search reads Resident details and displays the Payment Management-owned timeline.
export default function DashboardAndSearchApp() {
  const [residentIdInput, setResidentIdInput] = useState('');
  const [resident, setResident] = useState(null);
  const [timeline, setTimeline] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function viewTimeline(event) {
    event.preventDefault();
    const residentId = residentIdInput.trim();
    if (!residentId) {
      setErrorMessage('Enter a Resident ID.');
      setResident(null);
      setTimeline(null);
      return;
    }

    setBusy(true);
    setErrorMessage('');
    setResident(null);
    setTimeline(null);
    try {
      const residentResult = await requestJson(`/api/residents/${encodeURIComponent(residentId)}`);
      const timelineResult = await requestJson(
        `/api/payments/${encodeURIComponent(residentId)}/timeline`,
      );
      setResident(residentResult);
      setTimeline(timelineResult);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="dashboard-search" aria-labelledby="dashboard-search-title">
      <header className="dashboard-search-heading">
        <p className="eyebrow">Dashboard and Search</p>
        <h2 id="dashboard-search-title">Resident Payment Timeline</h2>
      </header>

      <form className="timeline-search" onSubmit={viewTimeline}>
        <label htmlFor="timeline-resident-id">Resident ID</label>
        <input
          id="timeline-resident-id"
          value={residentIdInput}
          onChange={(event) => setResidentIdInput(event.target.value)}
          disabled={busy}
          required
        />
        <button type="submit" disabled={busy}>
          {busy ? 'Loading…' : 'View timeline'}
        </button>
      </form>

      {errorMessage && <p className="notice error" role="alert">{errorMessage}</p>}
      {resident && timeline && (
        <section className="timeline-panel" aria-labelledby="timeline-title">
          <div className="timeline-resident-heading">
            <h3 id="timeline-title">{resident.fullName}</h3>
            <p>Resident ID: {resident.residentId} · Resident Status: {resident.status}</p>
          </div>

          {timeline.departureCutoffUnresolved && (
            <p className="notice" role="status">
              {timeline.endMonth
                ? `Departure cutoff could not be determined. Showing the timeline through ${timeline.endMonth}, using the last saved Payment Record month as fallback; this cutoff remains unresolved.`
                : 'Departure cutoff could not be determined, and no saved Payment Record month is available to set an end month.'}
            </p>
          )}

          {timeline.months.length > 0 ? (
            <ol className="payment-timeline">
              {timeline.months.map((month) => (
                <li className={`timeline-month timeline-month--${month.status.toLowerCase()}`} key={month.billingMonth}>
                  <article>
                    <h4>{month.billingMonth}</h4>
                    <p className="timeline-status">Payment Status: {month.status}</p>
                    {!month.hasPaymentRecord && <p>No Payment Record is saved for this month.</p>}
                    <dl>
                      <dt>Monthly rent</dt>
                      <dd>{month.rentAmount === null ? '—' : `PKR ${month.rentAmount}`}</dd>
                      <dt>Due date</dt>
                      <dd>{month.dueDate}</dd>
                      <dt>Grace period</dt>
                      <dd>{month.gracePeriodDays}-day grace period through {month.gracePeriodEndDate}</dd>
                      <dt>Payment date</dt>
                      <dd>{month.paymentDate || '—'}</dd>
                      <dt>Late fee</dt>
                      <dd>PKR {month.lateFee}</dd>
                    </dl>
                  </article>
                </li>
              ))}
            </ol>
          ) : (
            <p className="timeline-empty">No billing months are available for this Resident.</p>
          )}
        </section>
      )}
    </section>
  );
}

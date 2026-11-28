import { useEffect, useState } from 'react';

async function requestJson(url) {
  const response = await fetch(url, { credentials: 'same-origin' });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || 'The request could not be completed.');
  }
  return result;
}

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatAmount(amount) {
  return `PKR ${new Intl.NumberFormat('en-PK').format(amount)}`;
}

// FR-01–03, FR-06–08: Dashboard and Search displays owner-provided summaries and the Payment Management timeline.
export default function DashboardAndSearchApp({ view = 'all' }) {
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [dashboard, setDashboard] = useState(null);
  const [selectedSummary, setSelectedSummary] = useState('');
  const [dashboardBusy, setDashboardBusy] = useState(false);
  const [dashboardError, setDashboardError] = useState('');
  const [residentIdInput, setResidentIdInput] = useState('');
  const [resident, setResident] = useState(null);
  const [timeline, setTimeline] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (view === 'timeline') {
      return undefined;
    }

    let isCurrentRequest = true;
    setDashboardBusy(true);
    setDashboardError('');
    setDashboard(null);
    setSelectedSummary('');

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth)) {
      setDashboardBusy(false);
      setDashboardError('Choose a valid dashboard month in YYYY-MM format.');
      return () => {
        isCurrentRequest = false;
      };
    }

    requestJson(`/api/dashboard/${encodeURIComponent(selectedMonth)}`)
      .then((result) => {
        if (isCurrentRequest) {
          setDashboard(result);
        }
      })
      .catch((error) => {
        if (isCurrentRequest) {
          setDashboard(null);
          setDashboardError(error.message);
        }
      })
      .finally(() => {
        if (isCurrentRequest) {
          setDashboardBusy(false);
        }
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [selectedMonth, view]);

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
      const result = await requestJson(
        `/api/search/residents/${encodeURIComponent(residentId)}/timeline`,
      );
      setResident(result.resident);
      setTimeline(result.timeline);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  const metrics = dashboard?.metrics;
  const selectedResidents = selectedSummary
    ? dashboard?.residentLists[selectedSummary] || []
    : [];

  return (
    <section
      className={`dashboard-search${view === 'timeline' ? ' dashboard-search--timeline-page' : ''}`}
      aria-labelledby={view === 'timeline' ? 'timeline-search-title' : 'dashboard-search-title'}
    >
      {view !== 'timeline' && (
        <>
          <header className="dashboard-search-heading">
            <p className="eyebrow">Dashboard and Search</p>
            <h2 id="dashboard-search-title">Hostel Dashboard</h2>
          </header>

          <section className="dashboard-overview" aria-labelledby="dashboard-overview-title">
            <div className="dashboard-overview-heading">
              <div>
                <h3 id="dashboard-overview-title">Monthly overview</h3>
                <p>Selected month: <strong>{selectedMonth}</strong></p>
              </div>
              <label htmlFor="dashboard-month">Dashboard month</label>
              <input
                id="dashboard-month"
                type="month"
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(event.target.value)}
                disabled={dashboardBusy}
              />
            </div>

            {dashboardBusy && <p role="status">Loading dashboard…</p>}
            {dashboardError && <p className="notice error" role="alert">{dashboardError}</p>}

            {metrics && (
              <>
                <div className="dashboard-metrics" aria-label="Dashboard summaries">
                  <button
                    className="dashboard-metric dashboard-metric--payment"
                    type="button"
                    aria-pressed={selectedSummary === 'collectedRent'}
                    onClick={() => setSelectedSummary(
                      selectedSummary === 'collectedRent' ? '' : 'collectedRent',
                    )}
                  >
                    <span>Rent collected</span>
                    <strong>{formatAmount(metrics.collectedRent)}</strong>
                    <small>Recorded Paid rent for {selectedMonth}</small>
                  </button>
                  <button
                    className="dashboard-metric dashboard-metric--payment"
                    type="button"
                    aria-pressed={selectedSummary === 'outstandingDues'}
                    onClick={() => setSelectedSummary(
                      selectedSummary === 'outstandingDues' ? '' : 'outstandingDues',
                    )}
                  >
                    <span>Outstanding dues</span>
                    <strong>{formatAmount(metrics.outstandingDues)}</strong>
                    <small>Unpaid rent and applicable fees</small>
                  </button>
                  <button
                    className="dashboard-metric dashboard-metric--resident"
                    type="button"
                    aria-pressed={selectedSummary === 'activeResidents'}
                    onClick={() => setSelectedSummary(
                      selectedSummary === 'activeResidents' ? '' : 'activeResidents',
                    )}
                  >
                    <span>Active Residents</span>
                    <strong>{metrics.activeResidentCount}</strong>
                    <small>Open the Active Resident list</small>
                  </button>
                  <div className="dashboard-metric dashboard-metric--room">
                    <span>Occupied Rooms</span>
                    <strong>{metrics.occupiedRoomCount}</strong>
                    <small>Room Status: Occupied</small>
                  </div>
                  <div className="dashboard-metric dashboard-metric--room">
                    <span>Vacant Rooms</span>
                    <strong>{metrics.vacantRoomCount}</strong>
                    <small>Room Status: Vacant</small>
                  </div>
                </div>

                {selectedSummary && (
                  <section className="dashboard-resident-list" aria-live="polite">
                    <h4>
                      {selectedSummary === 'collectedRent' && 'Residents with Paid rent'}
                      {selectedSummary === 'outstandingDues' && 'Residents with Unpaid rent'}
                      {selectedSummary === 'activeResidents' && 'Active Residents'}
                    </h4>
                    {selectedResidents.length > 0 ? (
                      <ul>
                        {selectedResidents.map((item) => (
                          <li key={item.residentId}>
                            <strong>{item.fullName}</strong>
                            <span>Resident ID: {item.residentId}</span>
                            <span>Resident Status: {item.residentStatus}</span>
                            {item.paymentStatus && (
                              <>
                                <span>Payment Status: {item.paymentStatus}</span>
                                <span>Monthly rent: {formatAmount(item.rentAmount)}</span>
                                <span>Late fee: {formatAmount(item.lateFee)}</span>
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>No residents match this summary for {selectedMonth}.</p>
                    )}
                  </section>
                )}
              </>
            )}
          </section>
        </>
      )}

      {view !== 'dashboard' && (
        <section className="timeline-search-section" aria-labelledby="timeline-search-title">
          <h3 id="timeline-search-title">Resident Payment Timeline</h3>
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
      )}
    </section>
  );
}

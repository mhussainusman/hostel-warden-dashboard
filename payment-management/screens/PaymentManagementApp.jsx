import { useEffect, useRef, useState } from 'react';

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || 'The request could not be completed.');
  }
  return result;
}

function currentBillingMonth() {
  return new Date().toISOString().slice(0, 7);
}

// FR-09, FR-12: Warden screen for explicit monthly initialization and the amount-free Mark as Paid action.
export default function PaymentManagementApp() {
  const [month, setMonth] = useState(currentBillingMonth);
  const [monthData, setMonthData] = useState(null);
  const [rentAmounts, setRentAmounts] = useState({});
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const monthRequest = useRef(0);

  async function loadMonth(selectedMonth) {
    const requestId = monthRequest.current + 1;
    monthRequest.current = requestId;
    setLoading(true);
    setErrorMessage('');
    try {
      const result = await requestJson(`/api/payments/${encodeURIComponent(selectedMonth)}/open`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (requestId === monthRequest.current) {
        setMonthData(result);
      }
    } catch (error) {
      if (requestId === monthRequest.current) {
        setMonthData(null);
        setErrorMessage(error.message);
      }
    } finally {
      if (requestId === monthRequest.current) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    loadMonth(month);
    return () => {
      monthRequest.current += 1;
    };
  }, [month]);

  async function initializeMonth(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setErrorMessage('');
    const inputs = (monthData?.residents || [])
      .filter((resident) => !resident.paymentRecord && resident.suggestedRentAmount === null)
      .map((resident) => ({
        residentId: resident.residentId,
        rentAmount: rentAmounts[resident.residentId] || '',
      }));

    try {
      await requestJson(`/api/payments/${encodeURIComponent(month)}/initialize`, {
        method: 'POST',
        body: JSON.stringify({ rentAmounts: inputs }),
      });
      setMessage(`Unpaid records initialized for ${month}.`);
      await loadMonth(month);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function markAsPaid(resident) {
    const confirmed = window.confirm(
      `Confirm full rent of PKR ${resident.paymentRecord.rentAmount} for Resident ${resident.residentId} in ${month} is paid?`,
    );
    if (!confirmed) {
      return;
    }

    setBusy(true);
    setMessage('');
    setErrorMessage('');
    try {
      await requestJson(
        `/api/payments/${encodeURIComponent(month)}/${encodeURIComponent(resident.residentId)}/mark-paid`,
        {
          method: 'POST',
          body: JSON.stringify({ confirmed: true }),
        },
      );
      setMessage(`Resident ${resident.residentId} is marked Paid for ${month}.`);
      await loadMonth(month);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  const residents = monthData?.residents || [];
  const hasMissingRecords = residents.some((resident) => !resident.paymentRecord);

  return (
    <section className="payment-management" aria-labelledby="payment-management-title">
      <header className="payment-heading">
        <div>
          <p className="eyebrow">Payment Management</p>
          <h2 id="payment-management-title">Monthly Payment Records</h2>
        </div>
        <label htmlFor="payment-month">Billing month</label>
        <input
          id="payment-month"
          type="month"
          value={month}
          disabled={busy}
          onChange={(event) => {
            setMonth(event.target.value);
            setMonthData(null);
            setRentAmounts({});
            setMessage('');
          }}
          required
        />
      </header>

      {message && <p className="notice" role="status">{message}</p>}
      {errorMessage && <p className="notice error" role="alert">{errorMessage}</p>}
      {loading && <p role="status">Loading Payment Records…</p>}

      {monthData && (
        <>
          <p className="payment-guidance">
            Records are created when you open a month. For a Resident's first record, enter the monthly rent and
            initialize it. New records are Unpaid and due on the 7th. Mark as Paid does not accept an amount.
          </p>
          <form className="payment-initialization" onSubmit={initializeMonth}>
            <div className="payment-table-wrap">
              <table className="payment-table">
                <thead>
                  <tr>
                    <th scope="col">Resident ID</th>
                    <th scope="col">Monthly rent</th>
                    <th scope="col">Payment Status</th>
                    <th scope="col">Due date</th>
                    <th scope="col">Payment date</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {residents.map((resident) => {
                    const record = resident.paymentRecord;
                    const needsRentInput = !record && resident.suggestedRentAmount === null;
                    return (
                      <tr key={resident.residentId}>
                        <th scope="row">{resident.residentId}</th>
                        <td>
                          {record ? (
                            `PKR ${record.rentAmount}`
                          ) : needsRentInput ? (
                            <>
                              <label className="visually-hidden" htmlFor={`rent-${resident.residentId}`}>
                                Initial monthly rent for {resident.residentId}
                              </label>
                              <input
                                id={`rent-${resident.residentId}`}
                                type="number"
                                min="1"
                                step="1"
                                value={rentAmounts[resident.residentId] || ''}
                                onChange={(event) => setRentAmounts((current) => ({
                                  ...current,
                                  [resident.residentId]: event.target.value,
                                }))}
                                required={hasMissingRecords}
                              />
                            </>
                          ) : (
                            `PKR ${resident.suggestedRentAmount} (carried forward)`
                          )}
                        </td>
                        <td>{record?.status || 'Not initialized'}</td>
                        <td>{record?.dueDate || `${month}-07`}</td>
                        <td>{record?.paymentDate || '—'}</td>
                        <td>
                          {record?.status === 'Unpaid' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => markAsPaid(resident)}
                            >
                              Mark as Paid
                            </button>
                          )}
                          {record?.status === 'Paid' && <span>Paid</span>}
                        </td>
                      </tr>
                    );
                  })}
                  {residents.length === 0 && (
                    <tr>
                      <td colSpan="6">No Active Residents are available for this month.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <button type="submit" disabled={busy || loading || !hasMissingRecords}>
              {busy ? 'Saving…' : 'Initialize Unpaid records'}
            </button>
          </form>
        </>
      )}
    </section>
  );
}

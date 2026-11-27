import { useState } from 'react';

function currentMonth() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return String(now.getFullYear()) + '-' + month;
}

// FR-16, AC-16.1–16.8: Warden screen requests and downloads the read-only monthly report.
export default function ReportExportApp() {
  const [month, setMonth] = useState(currentMonth);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  async function downloadReport(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setErrorMessage('');
    try {
      const response = await fetch(`/api/reports/rent-collection/${encodeURIComponent(month)}`, {
        headers: { Accept: 'text/csv' },
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || 'The report could not be downloaded.');
      }
      const reportFile = await response.blob();
      const downloadUrl = URL.createObjectURL(reportFile);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `hostel-rent-collection-${month}.csv`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
      setMessage(`The ${month} rent collection report was downloaded.`);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="report-export" aria-labelledby="report-export-title">
      <header className="report-export-heading">
        <div>
          <p className="eyebrow">Report Export</p>
          <h2 id="report-export-title">Monthly Rent Collection Report</h2>
        </div>
      </header>
      <p className="report-export-description">
        Download a read-only CSV of saved Payment Records for the selected month.
      </p>
      {message && <p className="notice" role="status">{message}</p>}
      {errorMessage && <p className="notice error" role="alert">{errorMessage}</p>}
      <form className="report-export-form" onSubmit={downloadReport}>
        <label htmlFor="report-month">Report month</label>
        <input
          id="report-month"
          type="month"
          value={month}
          required
          disabled={busy}
          onChange={(event) => {
            setMonth(event.target.value);
            setMessage('');
            setErrorMessage('');
          }}
        />
        <button type="submit" disabled={busy || !month}>
          {busy ? 'Preparing report…' : 'Download CSV'}
        </button>
      </form>
    </section>
  );
}

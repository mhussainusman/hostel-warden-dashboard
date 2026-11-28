import { useState } from 'react';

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
    residentId: '',
    fullName: '',
    roomId: '',
    joinDate: '',
    securityDeposit: '',
  };
}

// FR-10, AC-10.1–10.2: Warden screens for creating, finding, updating, and departing Residents.
export default function ResidentManagementApp() {
  const [createForm, setCreateForm] = useState(createEmptyForm);
  const [searchResidentId, setSearchResidentId] = useState('');
  const [selectedResident, setSelectedResident] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [transferRoomId, setTransferRoomId] = useState('');
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [busy, setBusy] = useState(false);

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

  async function createResident(event) {
    event.preventDefault();
    await submit(async () => {
      const resident = await requestJson('/api/residents', {
        method: 'POST',
        body: JSON.stringify({
          ...createForm,
          roomId: createForm.roomId.trim() || null,
          securityDeposit: Number(createForm.securityDeposit),
        }),
      });
      setCreateForm(createEmptyForm());
      setSelectedResident(resident);
      setSearchResidentId(resident.residentId);
      setEditForm({
        fullName: resident.fullName,
        joinDate: resident.joinDate,
        securityDeposit: String(resident.securityDeposit),
      });
      setTransferRoomId(resident.roomId || '');
      setMessage('Resident created.');
    });
  }

  async function findResident(event) {
    event.preventDefault();
    await submit(async () => {
      setSelectedResident(null);
      setEditForm(null);
      const resident = await requestJson(`/api/residents/${encodeURIComponent(searchResidentId)}`);
      setSelectedResident(resident);
      setEditForm({
        fullName: resident.fullName,
        joinDate: resident.joinDate,
        securityDeposit: String(resident.securityDeposit),
      });
      setTransferRoomId(resident.roomId || '');
      setMessage('');
    });
  }

  async function updateResident(event) {
    event.preventDefault();
    await submit(async () => {
      const resident = await requestJson(
        `/api/residents/${encodeURIComponent(selectedResident.residentId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            ...editForm,
            securityDeposit: Number(editForm.securityDeposit),
          }),
        },
      );
      setSelectedResident(resident);
      setMessage('Resident updated.');
    });
  }

  async function markDeparted() {
    await submit(async () => {
      const resident = await requestJson(
        `/api/residents/${encodeURIComponent(selectedResident.residentId)}/depart`,
        { method: 'POST' },
      );
      setSelectedResident(resident);
      setMessage('Resident marked Departed. The Resident record is retained.');
    });
  }

  async function assignOrTransferResident(event) {
    event.preventDefault();
    await submit(async () => {
      const resident = await requestJson(
        `/api/residents/${encodeURIComponent(selectedResident.residentId)}/transfer`,
        {
          method: 'POST',
          body: JSON.stringify({ roomId: transferRoomId }),
        },
      );
      setSelectedResident(resident);
      setTransferRoomId(resident.roomId);
      setMessage(resident.roomId ? `Resident assigned to Room ${resident.roomId}.` : 'Room assignment updated.');
    });
  }

  return (
    <section className="resident-management" aria-labelledby="resident-management-title">
      <header className="resident-heading">
        <div>
          <p className="eyebrow">Resident Management</p>
          <h2 id="resident-management-title">Resident records</h2>
        </div>
      </header>

      {message && <p className="notice" role="status">{message}</p>}
      {errorMessage && <p className="notice error" role="alert">{errorMessage}</p>}

      <div className="resident-panels">
        <section className="resident-panel resident-search" aria-labelledby="find-resident-title">
          <h3 id="find-resident-title">Find by Resident ID</h3>
          <form onSubmit={findResident}>
            <label htmlFor="find-resident-id">Resident ID</label>
            <input
              id="find-resident-id"
              value={searchResidentId}
              onChange={(event) => setSearchResidentId(event.target.value)}
              required
            />
            <button type="submit" disabled={busy}>{busy ? 'Searching…' : 'Find Resident'}</button>
          </form>

          {selectedResident && editForm && (
            <div className="resident-record">
              <h3>Resident {selectedResident.residentId}</h3>
              <p><strong>Status:</strong> {selectedResident.status}</p>
              <p><strong>Room ID:</strong> {selectedResident.roomId || 'Not assigned'}</p>
              {selectedResident.status === 'Active' && (
                <form onSubmit={assignOrTransferResident}>
                  <label htmlFor="resident-destination-room">Assign or transfer to Room ID</label>
                  <input
                    id="resident-destination-room"
                    value={transferRoomId}
                    onChange={(event) => setTransferRoomId(event.target.value)}
                    required
                  />
                  <button type="submit" disabled={busy}>
                    {busy ? 'Saving…' : 'Assign / Transfer Room'}
                  </button>
                </form>
              )}
              <form onSubmit={updateResident}>
                <label htmlFor="edit-resident-name">Full Name</label>
                <input
                  id="edit-resident-name"
                  value={editForm.fullName}
                  onChange={(event) => setEditForm({ ...editForm, fullName: event.target.value })}
                  required
                />
                <label htmlFor="edit-resident-join-date">Join Date</label>
                <input
                  id="edit-resident-join-date"
                  type="date"
                  value={editForm.joinDate}
                  onChange={(event) => setEditForm({ ...editForm, joinDate: event.target.value })}
                  required
                />
                <label htmlFor="edit-resident-deposit">Security Deposit</label>
                <input
                  id="edit-resident-deposit"
                  type="number"
                  min="0"
                  step="1"
                  value={editForm.securityDeposit}
                  onChange={(event) => setEditForm({ ...editForm, securityDeposit: event.target.value })}
                  required
                />
                <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Update Resident'}</button>
              </form>
              {selectedResident.status === 'Active' && (
                <button type="button" disabled={busy} onClick={markDeparted}>
                  Mark Departed
                </button>
              )}
            </div>
          )}
        </section>

        <section className="resident-panel" aria-labelledby="create-resident-title">
          <h3 id="create-resident-title">Create Resident</h3>
          <form onSubmit={createResident}>
            <label htmlFor="new-resident-id">Resident ID</label>
            <input
              id="new-resident-id"
              value={createForm.residentId}
              onChange={(event) => setCreateForm({ ...createForm, residentId: event.target.value })}
              required
            />
            <label htmlFor="new-resident-name">Full Name</label>
            <input
              id="new-resident-name"
              value={createForm.fullName}
              onChange={(event) => setCreateForm({ ...createForm, fullName: event.target.value })}
              required
            />
            <label htmlFor="new-resident-room-id">Room ID (optional)</label>
            <input
              id="new-resident-room-id"
              value={createForm.roomId}
              onChange={(event) => setCreateForm({ ...createForm, roomId: event.target.value })}
            />
            <label htmlFor="new-resident-join-date">Join Date</label>
            <input
              id="new-resident-join-date"
              type="date"
              value={createForm.joinDate}
              onChange={(event) => setCreateForm({ ...createForm, joinDate: event.target.value })}
              required
            />
            <label htmlFor="new-resident-deposit">Security Deposit</label>
            <input
              id="new-resident-deposit"
              type="number"
              min="0"
              step="1"
              value={createForm.securityDeposit}
              onChange={(event) => setCreateForm({ ...createForm, securityDeposit: event.target.value })}
              required
            />
            <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Create Resident'}</button>
          </form>
        </section>
      </div>
    </section>
  );
}

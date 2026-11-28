import { useEffect, useState } from 'react';
import { countAvailableBeds, groupRoomsByFloor } from './room-map-view.js';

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

// FR-04, FR-05, FR-11: Warden screens for the Room map, details, and master data.
export default function RoomManagementApp() {
  const [rooms, setRooms] = useState([]);
  const [availableBedsByRoom, setAvailableBedsByRoom] = useState({});
  const [bedAvailabilityErrors, setBedAvailabilityErrors] = useState({});
  const [bedAvailabilityLoading, setBedAvailabilityLoading] = useState(true);
  const [floorEdits, setFloorEdits] = useState(() => new Map());
  const [createForm, setCreateForm] = useState({ roomId: '', floor: '' });
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [detailsRequest, setDetailsRequest] = useState(0);
  const [selectedRoomDetails, setSelectedRoomDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadRooms() {
      try {
        const loadedRooms = await requestJson('/api/rooms');
        if (!active) {
          return;
        }

        setRooms(loadedRooms);
        const occupiedRoomResults = await Promise.all(
          loadedRooms
            .filter((room) => room.roomStatus === 'Occupied')
            .map(async (room) => {
              try {
                const details = await requestJson(`/api/rooms/${encodeURIComponent(room.roomId)}`);
                return { roomId: room.roomId, availableBeds: countAvailableBeds(details) };
              } catch (error) {
                return { roomId: room.roomId, error: error.message };
              }
            }),
        );
        if (!active) {
          return;
        }

        const vacantRooms = loadedRooms
          .filter((room) => room.roomStatus === 'Vacant')
          .map((room) => [room.roomId, room.capacity]);
        const occupiedRooms = occupiedRoomResults
          .filter((result) => result.availableBeds !== undefined)
          .map((result) => [result.roomId, result.availableBeds]);
        setAvailableBedsByRoom(Object.fromEntries([...vacantRooms, ...occupiedRooms]));
        setBedAvailabilityErrors(Object.fromEntries(
          occupiedRoomResults
            .filter((result) => result.error)
            .map((result) => [result.roomId, result.error]),
        ));
      } catch (error) {
        if (active) {
          setErrorMessage(error.message);
        }
      } finally {
        if (active) {
          setBedAvailabilityLoading(false);
        }
      }
    }

    loadRooms();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedRoomId) {
      return undefined;
    }

    let active = true;
    setDetailsLoading(true);
    setDetailsError('');
    setSelectedRoomDetails(null);
    requestJson(`/api/rooms/${encodeURIComponent(selectedRoomId)}`)
      .then((room) => {
        if (active) {
          setSelectedRoomDetails(room);
          setAvailableBedsByRoom((currentBeds) => ({
            ...currentBeds,
            [room.roomId]: countAvailableBeds(room),
          }));
          setBedAvailabilityErrors((currentErrors) => {
            const nextErrors = { ...currentErrors };
            delete nextErrors[room.roomId];
            return nextErrors;
          });
        }
      })
      .catch((error) => {
        if (active) {
          setSelectedRoomDetails(null);
          setDetailsError(error.message);
        }
      })
      .finally(() => {
        if (active) {
          setDetailsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedRoomId, detailsRequest]);

  useEffect(() => {
    if (selectedRoomId) {
      document.getElementById('room-details-panel')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }, [selectedRoomId]);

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

  async function createRoom(event) {
    event.preventDefault();
    await submit(async () => {
      const room = await requestJson('/api/rooms', {
        method: 'POST',
        body: JSON.stringify(createForm),
      });
      setRooms((currentRooms) => [...currentRooms, room]
        .sort((left, right) => left.floor.localeCompare(right.floor) || left.roomId.localeCompare(right.roomId)));
      if (room.roomStatus === 'Vacant') {
        setAvailableBedsByRoom((currentBeds) => ({
          ...currentBeds,
          [room.roomId]: room.capacity,
        }));
      }
      setCreateForm({ roomId: '', floor: '' });
      setMessage('Room created.');
    });
  }

  async function updateRoom(roomId) {
    await submit(async () => {
      const room = await requestJson(`/api/rooms/${encodeURIComponent(roomId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ floor: floorEdits.get(roomId) }),
      });
      setSelectedRoomDetails((currentDetails) => (
        currentDetails?.roomId === room.roomId ? { ...currentDetails, ...room } : currentDetails
      ));
      setRooms((currentRooms) => currentRooms
        .map((currentRoom) => currentRoom.roomId === roomId ? room : currentRoom)
        .sort((left, right) => left.floor.localeCompare(right.floor) || left.roomId.localeCompare(right.roomId)));
      setFloorEdits((currentEdits) => {
        const nextEdits = new Map(currentEdits);
        nextEdits.delete(roomId);
        return nextEdits;
      });
      setMessage('Room updated.');
    });
  }

  function viewRoomDetails(roomId) {
    setSelectedRoomId(roomId);
    setDetailsRequest((currentRequest) => currentRequest + 1);
  }

  const roomsByFloor = groupRoomsByFloor(rooms);
  const occupiedRoomCount = rooms.filter((room) => room.roomStatus === 'Occupied').length;
  const vacantRoomCount = rooms.filter((room) => room.roomStatus === 'Vacant').length;

  return (
    <section className="room-management" aria-labelledby="room-management-title">
      <header className="room-heading">
        <div>
          <p className="eyebrow">Room Management</p>
          <h2 id="room-management-title">Room Map</h2>
        </div>
      </header>

      {message && <p className="notice" role="status">{message}</p>}
      {errorMessage && <p className="notice error" role="alert">{errorMessage}</p>}

      <section
        className="room-panel room-map-panel"
        aria-labelledby="room-map-title"
        aria-busy={bedAvailabilityLoading}
      >
        <header className="room-map-heading">
          <div>
            <h3 id="room-map-title">Room map</h3>
            <p className="room-map-summary">
              <strong>{occupiedRoomCount}</strong> occupied rooms
              <span aria-hidden="true"> / </span>
              <strong>{vacantRoomCount}</strong> vacant rooms
            </p>
          </div>
          <ul className="room-map-legend" aria-label="Bed indicator key">
            <li><span className="room-map-bed room-map-bed--available" aria-hidden="true" />Free bed</li>
            <li><span className="room-map-bed room-map-bed--taken" aria-hidden="true" />Taken bed</li>
          </ul>
        </header>
        {Object.keys(bedAvailabilityErrors).length > 0 && (
          <p className="notice error" role="alert">
            Could not load remaining beds for Rooms {Object.keys(bedAvailabilityErrors).join(', ')}:{' '}
            {Object.values(bedAvailabilityErrors)[0]}
          </p>
        )}
        {rooms.length > 0 ? (
          <div className="room-floor-map-list">
            {Array.from(roomsByFloor, ([floor, floorRooms]) => (
              <section className="room-floor-map" key={floor} aria-labelledby={`map-floor-${floor}`}>
                <h4 id={`map-floor-${floor}`}>
                  <span>Floor {floor}</span>
                  <small>{floorRooms.length === 1 ? '1 room' : `${floorRooms.length} rooms`}</small>
                </h4>
                <div className="room-map-tiles">
                  {floorRooms.map((room) => {
                    const availableBeds = availableBedsByRoom[room.roomId];
                    const bedAvailabilityLabel = availableBeds === undefined
                      ? bedAvailabilityLoading
                        ? 'Loading remaining beds'
                        : 'Remaining bed count unavailable'
                      : `${availableBeds} of ${room.capacity} beds available`;
                    return (
                      <button
                        type="button"
                        className={`room-map-tile room-map-tile--${room.roomStatus.toLowerCase()}`}
                        aria-pressed={selectedRoomId === room.roomId}
                        onClick={() => viewRoomDetails(room.roomId)}
                        key={room.roomId}
                      >
                        <span className="room-map-tile-top">
                          <span className="room-map-room-id">
                            <small>Room</small>
                            {room.roomId}
                          </span>
                          <span className={`room-status room-status--${room.roomStatus.toLowerCase()}`}>
                            {room.roomStatus}
                          </span>
                        </span>
                        <span className="room-map-beds" role="img" aria-label={bedAvailabilityLabel}>
                          {Array.from({ length: room.capacity }, (_, index) => {
                            const bedState = availableBeds === undefined
                              ? 'loading'
                              : index < room.capacity - availableBeds ? 'taken' : 'available';
                            return <span className={`room-map-bed room-map-bed--${bedState}`} key={index} />;
                          })}
                        </span>
                        <span className="room-map-capacity">
                          {availableBeds === undefined
                            ? `${room.capacity} beds`
                            : `${availableBeds} of ${room.capacity} beds free`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <p className="room-empty">
            {bedAvailabilityLoading ? 'Loading Rooms…' : 'No Rooms have been created yet.'}
          </p>
        )}
      </section>

      {selectedRoomId && (
        <section
          id="room-details-panel"
          className="room-panel room-details"
          aria-labelledby="room-details-title"
        >
          <h3 id="room-details-title">Room Details</h3>
          {detailsLoading && <p role="status">Loading Room details…</p>}
          {detailsError && <p className="notice error" role="alert">{detailsError}</p>}
          {selectedRoomDetails && (
            <>
              <dl className="room-detail-fields">
                <dt>Room ID</dt>
                <dd>{selectedRoomDetails.roomId}</dd>
                <dt>Floor</dt>
                <dd>{selectedRoomDetails.floor}</dd>
                <dt>Capacity</dt>
                <dd>{selectedRoomDetails.capacity} beds</dd>
                <dt>Room Status</dt>
                <dd>
                  <span className={`room-status room-status--${selectedRoomDetails.roomStatus.toLowerCase()}`}>
                    {selectedRoomDetails.roomStatus}
                  </span>
                </dd>
              </dl>
              <h4>Residents</h4>
              {selectedRoomDetails.residents.length === 0 ? (
                <p className="room-empty">No Resident records are assigned to this Room.</p>
              ) : (
                <div className="room-table-wrap">
                  <table className="room-table">
                    <thead>
                      <tr>
                        <th scope="col">Resident ID</th>
                        <th scope="col">Full Name</th>
                        <th scope="col">Resident Status</th>
                        <th scope="col">Join Date</th>
                        <th scope="col">Security Deposit</th>
                        <th scope="col">Payment Status ({selectedRoomDetails.paymentMonth})</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedRoomDetails.residents.map((resident) => (
                        <tr className={`resident-row resident-row--${resident.status.toLowerCase()}`} key={resident.residentId}>
                          <th scope="row">{resident.residentId}</th>
                          <td>{resident.fullName}</td>
                          <td>
                            <span className={`resident-status resident-status--${resident.status.toLowerCase()}`}>
                              {resident.status}
                            </span>
                          </td>
                          <td>{resident.joinDate}</td>
                          <td>PKR {resident.securityDeposit}</td>
                          <td>{resident.paymentStatus || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </section>
      )}

      <section className="room-panel" aria-labelledby="create-room-title">
        <h3 id="create-room-title">Create Room</h3>
        <form className="room-form" onSubmit={createRoom}>
          <label htmlFor="new-room-id">Room ID / number</label>
          <input
            id="new-room-id"
            value={createForm.roomId}
            onChange={(event) => setCreateForm({ ...createForm, roomId: event.target.value })}
            required
          />
          <label htmlFor="new-room-floor">Floor</label>
          <input
            id="new-room-floor"
            value={createForm.floor}
            onChange={(event) => setCreateForm({ ...createForm, floor: event.target.value })}
            required
          />
          <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Create Room'}</button>
        </form>
      </section>

      <div className="room-floor-list">
        {Array.from(roomsByFloor, ([floor, floorRooms]) => (
          <section className="room-panel" key={floor} aria-labelledby={`floor-${floor}`}>
            <h3 id={`floor-${floor}`}>Floor {floor}</h3>
            <div className="room-table-wrap">
              <table className="room-table">
                <thead>
                  <tr>
                    <th scope="col">Room ID / number</th>
                    <th scope="col">Floor</th>
                    <th scope="col">Capacity</th>
                    <th scope="col">Room Status</th>
                    <th scope="col">Details</th>
                    <th scope="col">Update</th>
                  </tr>
                </thead>
                <tbody>
                  {floorRooms.map((room) => (
                    <tr className={`room-row room-row--${room.roomStatus.toLowerCase()}`} key={room.roomId}>
                      <th scope="row">{room.roomId}</th>
                      <td>
                        <label className="visually-hidden" htmlFor={`floor-edit-${room.roomId}`}>
                          Floor for Room {room.roomId}
                        </label>
                        <input
                          id={`floor-edit-${room.roomId}`}
                          value={floorEdits.has(room.roomId) ? floorEdits.get(room.roomId) : room.floor}
                          onChange={(event) => setFloorEdits((currentEdits) => (
                            new Map(currentEdits).set(room.roomId, event.target.value)
                          ))}
                          required
                        />
                      </td>
                      <td>{room.capacity} beds</td>
                      <td>
                        <span className={`room-status room-status--${room.roomStatus.toLowerCase()}`}>
                          {room.roomStatus}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          aria-pressed={selectedRoomId === room.roomId}
                          onClick={() => viewRoomDetails(room.roomId)}
                        >
                          View details
                        </button>
                      </td>
                      <td>
                        <button
                          type="button"
                          disabled={busy || !floorEdits.has(room.roomId)}
                          onClick={() => updateRoom(room.roomId)}
                        >
                          Save Floor
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
        {rooms.length === 0 && <p className="room-empty">No Rooms have been created yet.</p>}
      </div>

    </section>
  );
}

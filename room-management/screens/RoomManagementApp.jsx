import { useEffect, useState } from 'react';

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

function byFloor(rooms) {
  const floors = new Map();
  for (const room of rooms) {
    if (!floors.has(room.floor)) {
      floors.set(room.floor, []);
    }
    floors.get(room.floor).push(room);
  }
  return floors;
}

// FR-11, AC-11.1–11.3: Warden screens for Room master data and calculated Room Status.
export default function RoomManagementApp() {
  const [rooms, setRooms] = useState([]);
  const [floorEdits, setFloorEdits] = useState(() => new Map());
  const [createForm, setCreateForm] = useState({ roomId: '', floor: '' });
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    requestJson('/api/rooms')
      .then((loadedRooms) => {
        if (active) {
          setRooms(loadedRooms);
        }
      })
      .catch((error) => {
        if (active) {
          setErrorMessage(error.message);
        }
      });
    return () => {
      active = false;
    };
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

  async function createRoom(event) {
    event.preventDefault();
    await submit(async () => {
      const room = await requestJson('/api/rooms', {
        method: 'POST',
        body: JSON.stringify(createForm),
      });
      setRooms((currentRooms) => [...currentRooms, room]
        .sort((left, right) => left.floor.localeCompare(right.floor) || left.roomId.localeCompare(right.roomId)));
      setCreateForm({ roomId: '', floor: '' });
      setMessage('Room created.');
    });
  }

  async function updateRoom(roomId) {
    await submit(async () => {
      const room = await requestJson(`/api/rooms/${encodeURIComponent(roomId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ floor: floorEdits[roomId] }),
      });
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

  const roomsByFloor = byFloor(rooms);

  return (
    <section className="room-management" aria-labelledby="room-management-title">
      <header className="room-heading">
        <div>
          <p className="eyebrow">Room Management</p>
          <h2 id="room-management-title">Room records</h2>
        </div>
      </header>

      {message && <p className="notice" role="status">{message}</p>}
      {errorMessage && <p className="notice error" role="alert">{errorMessage}</p>}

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
                    <th scope="col">Update</th>
                  </tr>
                </thead>
                <tbody>
                  {floorRooms.map((room) => (
                    <tr key={room.roomId}>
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
                      <td>{room.roomStatus}</td>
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

import { useState } from 'react';
import { X, CalendarClock, UserCheck, Users, Plus } from 'lucide-react';
import { api } from '../api.js';

export function ReservationsModal({ tables, reservations, onClose, onRefresh, onSeatAtTable }) {
  const dineInTables = tables.filter((t) => t.seats > 0);
  const [guestName, setGuestName] = useState('');
  const [phone, setPhone] = useState('');
  const [guestsCount, setGuestsCount] = useState(2);
  const [timeSlot, setTimeSlot] = useState('7:30 PM');
  const [mode, setMode] = useState('Confirmed'); // 'Confirmed' | 'Waitlist'
  const [tableId, setTableId] = useState(() => dineInTables[0]?.id ?? 1);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const confirmed = reservations.filter((r) => r.status === 'Confirmed');
  const waitlist = reservations.filter((r) => r.status === 'Waitlist');

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      await api.createReservation({
        tableId: mode === 'Confirmed' ? Number(tableId) : null,
        guestName,
        phone,
        guestsCount: Number(guestsCount),
        timeSlot: mode === 'Waitlist' ? 'Walk-in' : timeSlot,
        status: mode,
      });
      setGuestName('');
      setPhone('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSeat(res) {
    const targetTable = res.table_id || dineInTables[0]?.id;
    await api.updateReservation(res.id, { status: 'Seated', tableId: targetTable });
    await onRefresh();
    if (targetTable && onSeatAtTable) {
      onSeatAtTable(targetTable);
    }
    onClose();
  }

  async function handleCancel(res) {
    await api.updateReservation(res.id, { status: 'Cancelled' });
    await onRefresh();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: '640px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <CalendarClock size={18} /> Table Reservations &amp; Waitlist
            </h3>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Reserve tables for upcoming slots or queue walk-in guests
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* New Booking / Waitlist Form */}
        <form
          onSubmit={handleCreate}
          style={{
            background: 'var(--surface-alt)',
            border: '1px solid var(--border)',
            borderRadius: '10px',
            padding: '0.85rem',
            marginBottom: '1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
          }}
        >
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'Confirmed' ? 'btn-primary' : ''}`}
              onClick={() => setMode('Confirmed')}
            >
              Reserve Table
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'Waitlist' ? 'btn-primary' : ''}`}
              onClick={() => setMode('Waitlist')}
            >
              Add to Waitlist
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '0.5rem' }}>
            <input
              required
              className="input"
              placeholder="Guest Name *"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
            />
            <input
              className="input"
              placeholder="Phone (optional)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <input
              type="number"
              min="1"
              max="12"
              className="input"
              placeholder="Guests"
              value={guestsCount}
              onChange={(e) => setGuestsCount(e.target.value)}
            />
            {mode === 'Confirmed' && (
              <>
                <select
                  className="input"
                  value={tableId}
                  onChange={(e) => setTableId(Number(e.target.value))}
                >
                  {dineInTables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.seats}p)
                    </option>
                  ))}
                </select>
                <input
                  className="input"
                  placeholder="Time e.g. 7:30 PM"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                />
              </>
            )}
          </div>

          {errorMsg && (
            <div style={{ color: 'var(--danger)', fontSize: '0.78rem' }}>{errorMsg}</div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-sm btn-accent" disabled={saving}>
              <Plus size={14} /> {mode === 'Confirmed' ? 'Confirm Reservation' : 'Join Waitlist'}
            </button>
          </div>
        </form>

        {/* Confirmed Reservations */}
        <div style={{ marginBottom: '1rem' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--ink-muted)', marginBottom: '0.45rem' }}>
            Confirmed Reservations ({confirmed.length})
          </div>
          {confirmed.length === 0 ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>No upcoming table reservations.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {confirmed.map((r) => (
                <div
                  key={r.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: '9px',
                    padding: '0.6rem 0.8rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.6rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                      {r.table_name} · {r.time_slot} — {r.guest_name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                      {r.guests_count} guests {r.phone ? `· ${r.phone}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" className="btn btn-sm btn-sage" onClick={() => handleSeat(r)}>
                      <UserCheck size={13} /> Seat
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => handleCancel(r)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Walk-In Waitlist */}
        <div>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--ink-muted)', marginBottom: '0.45rem' }}>
            Walk-In Waitlist ({waitlist.length})
          </div>
          {waitlist.length === 0 ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>Waitlist is empty.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {waitlist.map((r) => (
                <div
                  key={r.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: '9px',
                    padding: '0.6rem 0.8rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.6rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Users size={14} color="#8c4a27" /> {r.guest_name} ({r.guests_count} guests)
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                      Waiting {r.phone ? `· ${r.phone}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" className="btn btn-sm btn-sage" onClick={() => handleSeat(r)}>
                      <UserCheck size={13} /> Seat Now
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => handleCancel(r)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

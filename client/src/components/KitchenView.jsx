import { useState, useEffect, useRef } from 'react';
import {
  ChefHat,
  Clock,
  CheckCircle2,
  Flame,
  RefreshCw,
  Volume2,
  VolumeX,
  AlertCircle,
} from 'lucide-react';

function getElapsedMinutes(createdAt) {
  if (!createdAt) return 0;
  const normalized = createdAt.replace(' ', 'T');
  const diffMs = Date.now() - new Date(normalized).getTime();
  return Math.max(0, Math.floor(diffMs / 60000));
}

function playKitchenChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.12, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.26);
    });
  } catch {
    // ignore audio autoplay restrictions
  }
}

export function KitchenView({ orders, onUpdateStatus, onRefresh }) {
  const [filter, setFilter] = useState('active');
  const [soundOn, setSoundOn] = useState(true);
  const [, setTick] = useState(0);
  const seenIdsRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(id);
  }, []);

  const activeTickets = orders
    .filter((o) => o.status === 'Pending' || o.status === 'Preparing')
    .sort((a, b) => a.id - b.id);

  // Play chime when a brand new Pending order arrives
  useEffect(() => {
    const pendingIds = new Set(
      orders.filter((o) => o.status === 'Pending').map((o) => o.id)
    );
    if (seenIdsRef.current === null) {
      seenIdsRef.current = pendingIds;
      return;
    }
    let hasNew = false;
    for (const id of pendingIds) {
      if (!seenIdsRef.current.has(id)) hasNew = true;
    }
    seenIdsRef.current = pendingIds;
    if (hasNew && soundOn) {
      playKitchenChime();
    }
  }, [orders, soundOn]);

  const servedTickets = orders
    .filter((o) => o.status === 'Served')
    .sort((a, b) => b.id - a.id);

  const visible = filter === 'active' ? activeTickets : servedTickets;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.8rem',
          marginBottom: '1.1rem',
        }}
      >
        <div>
          <div className="eyebrow">On the Pass</div>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ChefHat size={21} /> Kitchen Pass
          </h2>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
            Live incoming floor &amp; QR tickets with chime alerts and 10-minute SLA tracking.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`cat-pill ${filter === 'active' ? 'active' : ''}`}
            onClick={() => setFilter('active')}
          >
            Incoming &amp; Preparing ({activeTickets.length})
          </button>
          <button
            type="button"
            className={`cat-pill ${filter === 'served' ? 'active' : ''}`}
            onClick={() => setFilter('served')}
          >
            Ready / Served ({servedTickets.length})
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setSoundOn((s) => !s)}
            title="Toggle new-order chime"
          >
            {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {soundOn ? 'Chime On' : 'Muted'}
          </button>
          <button type="button" className="btn btn-sm" onClick={onRefresh}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div
          className="card"
          style={{
            padding: '3rem 1rem',
            textAlign: 'center',
            color: 'var(--ink-muted)',
          }}
        >
          <CheckCircle2 size={36} style={{ color: 'var(--sage)', marginBottom: '0.5rem' }} />
          <h3 style={{ margin: '0.25rem 0' }}>
            {filter === 'active' ? 'Kitchen Queue Clear!' : 'No Served Orders Waiting'}
          </h3>
          <p style={{ margin: 0, fontSize: '0.88rem' }}>
            {filter === 'active'
              ? 'New POS or QR orders will chime and appear here automatically.'
              : 'Orders marked Ready will show up here until settled.'}
          </p>
        </div>
      ) : (
        <div className="kds-grid">
          {visible.map((order) => {
            const mins = getElapsedMinutes(order.created_at);
            const isUrgent = order.status !== 'Served' && mins >= 10;
            const isPreparing = order.status === 'Preparing';

            return (
              <div
                key={order.id}
                className={`kds-ticket ${isUrgent ? 'urgent' : isPreparing ? 'preparing' : ''}`}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingBottom: '0.65rem',
                      borderBottom: '1px solid #3a2e28',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '1.15rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span>{order.table_name}</span>
                        {order.source === 'QR' && (
                          <span style={{ fontSize: '0.68rem', background: '#4c1d95', color: '#ede9fe', padding: '0.12rem 0.45rem', borderRadius: '999px' }}>
                            QR
                          </span>
                        )}
                      </div>
                      <div className="font-mono" style={{ fontSize: '0.78rem', color: '#cbbcb0' }}>
                        {order.order_number}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span className={`status-pill status-${order.status}`}>{order.status}</span>
                      <div
                        className="font-mono"
                        style={{
                          fontSize: '0.76rem',
                          marginTop: '0.28rem',
                          color: isUrgent ? '#ff7d7d' : '#cbbcb0',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: '0.25rem',
                        }}
                      >
                        {isUrgent ? <AlertCircle size={12} /> : <Clock size={12} />}
                        {mins}m ago {isUrgent ? '· SLA!' : ''}
                      </div>
                    </div>
                  </div>

                  {order.notes && (
                    <div
                      style={{
                        marginTop: '0.6rem',
                        background: '#322620',
                        borderLeft: '3px solid #e59c2a',
                        padding: '0.4rem 0.6rem',
                        borderRadius: '6px',
                        fontSize: '0.8rem',
                        color: '#ffd699',
                      }}
                    >
                      Order Note: {order.notes}
                    </div>
                  )}

                  <ul
                    style={{
                      listStyle: 'none',
                      padding: 0,
                      margin: '0.75rem 0 0',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.55rem',
                    }}
                  >
                    {order.items.map((item) => (
                      <li
                        key={item.id}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.6rem',
                          fontSize: '0.96rem',
                        }}
                      >
                        <span
                          className="font-mono"
                          style={{
                            background: '#c2592b',
                            color: '#fff',
                            borderRadius: '7px',
                            padding: '0.12rem 0.48rem',
                            fontWeight: 700,
                            fontSize: '0.86rem',
                            minWidth: '30px',
                            textAlign: 'center',
                          }}
                        >
                          {item.quantity}x
                        </span>
                        <div>
                          <div style={{ fontWeight: 600 }}>{item.item_name}</div>
                          {item.notes && (
                            <div style={{ fontSize: '0.78rem', color: '#f3b778', marginTop: '0.1rem' }}>
                              ↳ {item.notes}
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                {order.status !== 'Served' && (
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                    {order.status === 'Pending' && (
                      <button
                        type="button"
                        className="btn"
                        style={{
                          flex: 1,
                          background: '#e59c2a',
                          borderColor: '#e59c2a',
                          color: '#1f1916',
                          fontWeight: 700,
                        }}
                        onClick={() => onUpdateStatus(order.id, 'Preparing')}
                      >
                        <Flame size={16} /> Start Preparing
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sage"
                      style={{ flex: 1, fontWeight: 700 }}
                      onClick={() => onUpdateStatus(order.id, 'Served')}
                    >
                      <CheckCircle2 size={16} /> Ready
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

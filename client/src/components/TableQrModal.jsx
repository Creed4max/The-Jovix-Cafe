import { useState, useEffect } from 'react';
import { X, QrCode, ExternalLink, Wifi } from 'lucide-react';
import { api } from '../api.js';
import { QrCodeSvg } from './QrCodeSvg.jsx';

export function TableQrModal({ tables, onClose }) {
  const browserOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001';
  const isLocalhost =
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);

  const [baseUrl, setBaseUrl] = useState(browserOrigin);
  const [interfaces, setInterfaces] = useState([]);

  useEffect(() => {
    let cancelled = false;
    api
      .getNetworkInfo()
      .then((info) => {
        if (cancelled) return;
        setInterfaces(info.interfaces || []);
        if (isLocalhost && info.lanOrigin) {
          setBaseUrl(info.lanOrigin);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isLocalhost]);

  const cleanBase = baseUrl.trim().replace(/\/+$/, '');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: '740px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.75rem',
          }}
        >
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <QrCode size={18} /> The Jovix Cafe · Table QR Codes
            </h3>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Scan from a phone on the same Wi-Fi to open `/customer?table=ID`
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* LAN / Host Selector */}
        <div
          style={{
            background: 'var(--surface-alt)',
            border: '1px solid var(--border)',
            borderRadius: '10px',
            padding: '0.7rem 0.85rem',
            marginBottom: '0.9rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Wifi size={14} color="#8c4a27" /> QR Base URL:
            </span>
            <input
              type="text"
              className="input"
              style={{ flex: 1, minWidth: '210px', padding: '0.32rem 0.55rem', fontSize: '0.8rem' }}
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
            />
            {interfaces.map((iface) => {
              const port = typeof window !== 'undefined' && window.location.port ? `:${window.location.port}` : ':3001';
              const candidate = `http://${iface.address}${port}`;
              return (
                <button
                  key={iface.address}
                  type="button"
                  className={`btn btn-sm ${cleanBase === candidate ? 'btn-primary' : ''}`}
                  style={{ fontSize: '0.72rem' }}
                  onClick={() => setBaseUrl(candidate)}
                >
                  {iface.name}: {iface.address}
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
            Phones cannot reach <code>localhost</code>. Keep this set to your Wi-Fi IP above (and ensure Windows Firewall allows incoming connections on port 3001 if scanning from a separate device).
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))',
            gap: '0.85rem',
          }}
        >
          {tables.map((t) => {
            const qrUrl = `${cleanBase}/customer?table=${t.id}`;
            const localPreviewUrl = `${browserOrigin}/customer?table=${t.id}`;
            return (
              <div
                key={t.id}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                  padding: '0.75rem',
                  textAlign: 'center',
                  background: '#fdfcf9',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.45rem',
                }}
              >
                <strong style={{ fontSize: '0.95rem' }}>{t.name}</strong>
                <QrCodeSvg value={qrUrl} size={118} />
                <div className="font-mono" style={{ fontSize: '0.64rem', color: 'var(--ink-muted)', wordBreak: 'break-all' }}>
                  {qrUrl}
                </div>
                <a
                  href={localPreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm btn-primary"
                  style={{ width: '100%', textDecoration: 'none' }}
                >
                  <ExternalLink size={13} /> Open Customer Page
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

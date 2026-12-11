import { useState } from 'react';
import { Lock, LogIn, User, AlertCircle } from 'lucide-react';
import { api } from '../api.js';

export function StaffLogin({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Enter both staff username and password.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.login(username.trim(), password);
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err.message || 'Sign in failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        background: 'var(--bg, #f7f6f3)',
        color: 'var(--ink, #241913)',
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: '2rem 1.75rem',
          background: 'var(--surface, #fff)',
          border: '1px solid var(--border, #e7dfd5)',
          borderRadius: '18px',
          boxShadow: '0 18px 45px rgba(36, 25, 19, 0.08)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div
            style={{
              width: '64px',
              height: '64px',
              margin: '0 auto 0.85rem',
              borderRadius: '14px',
              padding: '4px',
              background: '#fff',
              border: '1px solid var(--border, #e7dfd5)',
              boxShadow: '0 6px 16px rgba(36, 25, 19, 0.08)',
            }}
          >
            <img
              src="/logo.jpg"
              alt="The Jovix Cafe"
              style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '10px' }}
            />
          </div>
          <h1
            style={{
              fontFamily: "'Fraunces', Georgia, serif",
              fontSize: '1.55rem',
              fontWeight: 700,
              margin: '0 0 0.25rem',
              color: 'var(--ink, #241913)',
            }}
          >
            The Jovix Cafe
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: '0.85rem',
              color: 'var(--muted, #6f5b4e)',
            }}
          >
            Staff &amp; Proprietor Portal · Sign in to continue
          </p>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.7rem 0.85rem',
              marginBottom: '1rem',
              borderRadius: '10px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              fontSize: '0.84rem',
              fontWeight: 500,
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '1rem' }}>
          <div>
            <label
              htmlFor="staff-username"
              style={{
                display: 'block',
                fontSize: '0.78rem',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--muted, #6f5b4e)',
                marginBottom: '0.4rem',
              }}
            >
              Staff Username
            </label>
            <div style={{ position: 'relative' }}>
              <User
                size={16}
                style={{
                  position: 'absolute',
                  left: '0.8rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--muted, #6f5b4e)',
                  pointerEvents: 'none',
                }}
              />
              <input
                id="staff-username"
                type="text"
                autoComplete="username"
                placeholder="admin / cashier / chef"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '0.68rem 0.85rem 0.68rem 2.35rem',
                  borderRadius: '10px',
                  border: '1px solid var(--border, #e7dfd5)',
                  background: 'var(--bg, #f7f6f3)',
                  color: 'var(--ink, #241913)',
                  fontSize: '0.92rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="staff-password"
              style={{
                display: 'block',
                fontSize: '0.78rem',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--muted, #6f5b4e)',
                marginBottom: '0.4rem',
              }}
            >
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <Lock
                size={16}
                style={{
                  position: 'absolute',
                  left: '0.8rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--muted, #6f5b4e)',
                  pointerEvents: 'none',
                }}
              />
              <input
                id="staff-password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter staff password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '0.68rem 0.85rem 0.68rem 2.35rem',
                  borderRadius: '10px',
                  border: '1px solid var(--border, #e7dfd5)',
                  background: 'var(--bg, #f7f6f3)',
                  color: 'var(--ink, #241913)',
                  fontSize: '0.92rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-accent"
            style={{
              width: '100%',
              justifyContent: 'center',
              padding: '0.75rem 1rem',
              fontSize: '0.92rem',
              fontWeight: 600,
              marginTop: '0.25rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
            }}
          >
            <LogIn size={16} />
            <span>{loading ? 'Signing in...' : 'Sign In to Dashboard'}</span>
          </button>
        </form>

        <div
          style={{
            marginTop: '1.25rem',
            paddingTop: '1rem',
            borderTop: '1px dashed var(--border, #e7dfd5)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.78rem',
            color: 'var(--muted, #6f5b4e)',
            gap: '0.5rem',
            flexWrap: 'wrap',
          }}
        >
          <span>Roles: Proprietor · Steward · Chef</span>
          <a
            href="/customer?table=1"
            style={{
              color: 'var(--accent, #9a4a24)',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            Guest QR Menu →
          </a>
        </div>
      </div>
    </div>
  );
}

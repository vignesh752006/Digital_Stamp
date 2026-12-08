import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const API_BASE = import.meta.env.VITE_API_BASE_URL;

export default function JoinPage() {
  const { qrCodeValue } = useParams();
  const { firebaseUser, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [business, setBusiness] = useState(null);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [error, setError] = useState('');

  // Public endpoint — no auth needed to preview the business
  useEffect(() => {
    api.get(`/api/businesses/qr/${qrCodeValue}`)
      .then(({ data }) => setBusiness(data.business))
      .catch(() => setError('This QR code is invalid or the business is no longer active.'))
      .finally(() => setFetchLoading(false));
  }, [qrCodeValue]);

  const handleJoin = () => {
    // Store QR code so CardPage can call /join after auth resolves
    sessionStorage.setItem('pendingQrCode', qrCodeValue);

    if (firebaseUser) {
      // Already signed in — go straight to card, it will handle joining
      navigate('/');
    } else {
      navigate('/auth');
    }
  };

  if (authLoading || fetchLoading) {
    return (
      <div className="loading-screen">
        <div className="spinner spinner-lg" />
      </div>
    );
  }

  return (
    <div className="join-page">
      {/* Brand bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <div style={{
          width: 32, height: 32, background: 'var(--accent-gradient)',
          borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16,
        }}>🏷️</div>
        <span style={{
          fontSize: 15, fontWeight: 800, letterSpacing: '-0.3px',
          background: 'var(--accent-gradient)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
        }}>StampCard</span>
      </div>

      {error ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div className="empty-state">
            <div className="empty-state-icon">❌</div>
            <p className="empty-state-title">Invalid QR Code</p>
            <p className="empty-state-desc">{error}</p>
          </div>
        </div>
      ) : business ? (
        <>
          {/* Business card */}
          <div className="join-card">
            {business.logoUrl ? (
              <img
                src={`${API_BASE}${business.logoUrl}`}
                alt={`${business.name} logo`}
                className="join-biz-logo"
              />
            ) : (
              <div className="join-biz-initial">{business.name.charAt(0)}</div>
            )}

            <h1 className="join-biz-name">{business.name}</h1>
            <p className="join-biz-reward">
              Collect <strong style={{ color: 'var(--accent-light)' }}>{business.maxStamps} stamps</strong> and unlock
              <br />
              <strong style={{ color: 'var(--accent-light)' }}>{business.rewardName}</strong>
            </p>

            {/* Stamp preview dots — filled half, rest empty */}
            <div className="join-stamp-preview">
              {Array.from({ length: Math.min(business.maxStamps, 10) }).map((_, i) => {
                const halfFilled = Math.ceil(Math.min(business.maxStamps, 10) / 2);
                return (
                  <div
                    key={i}
                    className={i < halfFilled ? 'join-stamp-dot-filled' : 'join-stamp-dot-empty'}
                  />
                );
              })}
              {business.maxStamps > 10 && (
                <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 2 }}>
                  +{business.maxStamps - 10}
                </span>
              )}
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
              {business.stampRuleType === 'per_visit'
                ? '1 stamp per visit'
                : `1 stamp per ₹${business.amountPerStamp} spent`}
              {' · '}Reward valid for {business.rewardExpiryDays} days
            </div>
          </div>

          {/* CTA */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center' }}>
              {firebaseUser
                ? 'Tap below to add this card to your account'
                : 'Sign in to start collecting stamps'}
            </p>

            <button
              id="btn-join"
              className="btn btn-primary btn-pulse"
              onClick={handleJoin}
              style={{ fontSize: 16 }}
            >
              {firebaseUser ? '➕ Add Loyalty Card' : '🚀 Join & Sign In'}
            </button>

            {!firebaseUser && (
              <p style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.5 }}>
                Free to join — no spam, ever.
              </p>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

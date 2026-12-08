import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleAuthProvider, signInWithPopup, sendSignInLinkToEmail } from 'firebase/auth';
import { auth } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const API_BASE = import.meta.env.VITE_API_BASE_URL;

/** Google 'G' logo SVG */
function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4285F4" d="M46.145 24.505c0-1.616-.145-3.169-.415-4.664H24v9.115h12.427c-.536 2.886-2.162 5.332-4.605 6.97v5.79h7.457c4.362-4.017 6.866-9.928 6.866-17.211z"/>
      <path fill="#34A853" d="M24 47.5c6.267 0 11.525-2.076 15.366-5.627l-7.457-5.79c-2.075 1.39-4.73 2.21-7.909 2.21-6.08 0-11.228-4.104-13.072-9.625H3.264v5.973C7.088 41.992 15.005 47.5 24 47.5z"/>
      <path fill="#FBBC04" d="M10.928 28.668A14.36 14.36 0 0 1 10.18 24c0-1.619.28-3.193.748-4.668v-5.973H3.264A23.48 23.48 0 0 0 .5 24c0 3.787.91 7.368 2.764 10.641l7.664-5.973z"/>
      <path fill="#E94235" d="M24 9.707c3.423 0 6.494 1.178 8.91 3.491l6.68-6.679C35.519 2.744 30.261.5 24 .5 15.005.5 7.088 6.008 3.264 13.359l7.664 5.973C12.772 13.811 17.92 9.707 24 9.707z"/>
    </svg>
  );
}

export default function AuthPage() {
  const { firebaseUser, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [pendingBusiness, setPendingBusiness] = useState(null);
  const [email,           setEmail]           = useState('');
  const [emailSent,       setEmailSent]       = useState(false);
  const [emailLoading,    setEmailLoading]    = useState(false);
  const [googleLoading,   setGoogleLoading]   = useState(false);
  const [error,           setError]           = useState('');

  // Already signed in — go home
  useEffect(() => {
    if (!authLoading && firebaseUser) navigate('/');
  }, [firebaseUser, authLoading, navigate]);

  // Load business context from sessionStorage for the banner
  useEffect(() => {
    const qrCode = sessionStorage.getItem('pendingQrCode');
    if (!qrCode) return;
    api.get(`/api/businesses/qr/${qrCode}`)
      .then(({ data }) => setPendingBusiness(data.business))
      .catch(() => {});
  }, []);

  const handleGoogle = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      navigate('/');
    } catch (err) {
      // User simply closed the popup — not an error worth showing
      if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') {
        setError(err.message || 'Google sign-in failed. Please try again.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailLink = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setError('');
    setEmailLoading(true);

    const actionCodeSettings = {
      url:            `${import.meta.env.VITE_APP_URL}/auth/complete`,
      handleCodeInApp: true,
    };

    try {
      await sendSignInLinkToEmail(auth, email.trim(), actionCodeSettings);
      // Persist email so AuthCompletePage can retrieve it without prompting
      localStorage.setItem('emailForSignIn', email.trim());
      setEmailSent(true);
    } catch (err) {
      setError(err.message || 'Failed to send sign-in link. Please try again.');
    } finally {
      setEmailLoading(false);
    }
  };

  if (authLoading) {
    return <div className="loading-screen"><div className="spinner spinner-lg" /></div>;
  }

  return (
    <div className="auth-page">
      {/* Brand icon */}
      <div className="auth-logo">🏷️</div>

      <h1 className="auth-title">
        {emailSent ? 'Check your inbox' : 'Sign in to StampCard'}
      </h1>
      <p className="auth-subtitle">
        {emailSent
          ? `We sent a magic sign-in link to ${email}. Click it to continue.`
          : 'Sign in to collect stamps and track your rewards.'}
      </p>

      {/* Business context banner */}
      {pendingBusiness && !emailSent && (
        <div className="auth-business-banner" aria-label={`Joining ${pendingBusiness.name}`}>
          {pendingBusiness.logoUrl ? (
            <img
              src={`${API_BASE}${pendingBusiness.logoUrl}`}
              alt=""
              className="auth-business-logo"
            />
          ) : (
            <div className="auth-business-initial">
              {pendingBusiness.name.charAt(0)}
            </div>
          )}
          <div>
            <div className="auth-business-label">Joining</div>
            <div className="auth-business-name">{pendingBusiness.name}</div>
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">⚠️ {error}</div>
      )}

      {emailSent ? (
        /* ── Email sent confirmation ── */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="alert alert-success">
            📧 Link sent! Check your inbox and spam folder.
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            The link expires in 1 hour. If you don't see the email, check your spam folder or try again.
          </p>
          <button
            className="btn btn-secondary"
            onClick={() => { setEmailSent(false); setEmail(''); setError(''); }}
          >
            ← Try a different address
          </button>
        </div>
      ) : (
        <>
          {/* ── Google sign-in ── */}
          <button
            id="btn-google-signin"
            className="btn-google"
            onClick={handleGoogle}
            disabled={googleLoading}
          >
            {googleLoading
              ? <span className="spinner" style={{ borderTopColor: '#555' }} />
              : <GoogleLogo />}
            {googleLoading ? 'Signing in…' : 'Continue with Google'}
          </button>

          <div className="auth-divider">
            <span className="auth-divider-text">or use email</span>
          </div>

          {/* ── Email link form ── */}
          <form
            onSubmit={handleEmailLink}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="auth-email" className="form-label">Email address</label>
              <input
                id="auth-email"
                type="email"
                className="form-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                autoFocus
              />
            </div>

            <button
              id="btn-send-email-link"
              type="submit"
              className="btn btn-primary"
              disabled={emailLoading || !email.trim()}
            >
              {emailLoading && <span className="spinner" />}
              {emailLoading ? 'Sending link…' : '📧 Send Magic Sign-In Link'}
            </button>
          </form>

          <p style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', marginTop: 20, lineHeight: 1.6 }}>
            We'll email you a one-click sign-in link — no password needed on your first sign-in.
          </p>
        </>
      )}
    </div>
  );
}

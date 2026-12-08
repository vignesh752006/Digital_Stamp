import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { isSignInWithEmailLink, signInWithEmailLink, updatePassword } from 'firebase/auth';
import { auth } from '../firebase/config';

// This page is the landing target for Firebase email link sign-in.
// Firebase appends ?apiKey=...&oobCode=...&mode=signIn to the URL.
export default function AuthCompletePage() {
  const navigate = useNavigate();

  // step: 'checking' | 'need-email' | 'verifying' | 'set-password' | 'done' | 'error'
  const [step,         setStep]        = useState('checking');
  const [error,        setError]       = useState('');
  const [emailInput,   setEmailInput]  = useState('');
  const [password,     setPassword]    = useState('');
  const [confirmPwd,   setConfirmPwd]  = useState('');
  const [showPwd,      setShowPwd]     = useState(false);
  const [pwdLoading,   setPwdLoading]  = useState(false);

  useEffect(() => {
    if (!isSignInWithEmailLink(auth, window.location.href)) {
      setStep('error');
      setError('This link is invalid or has already been used. Please request a new sign-in link.');
      return;
    }

    const savedEmail = localStorage.getItem('emailForSignIn');
    if (!savedEmail) {
      // User opened the link on a different device — need to prompt for email
      setStep('need-email');
    } else {
      completeLinkSignIn(savedEmail);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const completeLinkSignIn = async (email) => {
    setStep('verifying');
    try {
      await signInWithEmailLink(auth, email, window.location.href);
      localStorage.removeItem('emailForSignIn');
      // User is now signed in via email link — prompt them to set a permanent password
      setStep('set-password');
    } catch (err) {
      setStep('error');
      setError(err.message || 'Sign-in failed. The link may have expired — please request a new one.');
    }
  };

  const handleEmailSubmit = (e) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    completeLinkSignIn(emailInput.trim());
  };

  const handleSetPassword = async (e) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPwd) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setPwdLoading(true);
    try {
      // Upgrade the email-link session with a permanent password
      await updatePassword(auth.currentUser, password);
      setStep('done');
      setTimeout(() => navigate('/'), 1600);
    } catch (err) {
      if (err.code === 'auth/requires-recent-login') {
        setError('Session expired. Please go back and sign in again.');
      } else {
        setError(err.message || 'Failed to set password. Please try again.');
      }
    } finally {
      setPwdLoading(false);
    }
  };

  const wrapStyle = { minHeight: '100%', display: 'flex', flexDirection: 'column', padding: '32px 20px', overflow: 'hidden' };
  const centeredStyle = { ...wrapStyle, alignItems: 'center', justifyContent: 'center', gap: 14 };

  /* ── Checking / Verifying ── */
  if (step === 'checking' || step === 'verifying') {
    return (
      <div style={centeredStyle}>
        <div className="spinner spinner-lg" />
        <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
          {step === 'checking' ? 'Validating link…' : 'Signing you in…'}
        </p>
      </div>
    );
  }

  /* ── Error ── */
  if (step === 'error') {
    return (
      <div style={wrapStyle} className="auth-complete-page">
        <div className="auth-logo" style={{ fontSize: 24 }}>⚠️</div>
        <h1 className="auth-title">Link Expired</h1>
        <p className="auth-subtitle">The sign-in link is invalid or has already been used.</p>
        <div className="alert alert-error">{error}</div>
        <button className="btn btn-primary" onClick={() => navigate('/auth')}>
          ← Back to Sign In
        </button>
      </div>
    );
  }

  /* ── Need email (different device) ── */
  if (step === 'need-email') {
    return (
      <div style={wrapStyle} className="auth-complete-page">
        <div className="auth-logo">🏷️</div>
        <h1 className="auth-title">Confirm your email</h1>
        <p className="auth-subtitle">
          It looks like you opened this link on a different device. Please enter the email address you used to request the sign-in link.
        </p>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleEmailSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="confirm-email" className="form-label">Email address</label>
            <input
              id="confirm-email"
              type="email"
              className="form-input"
              placeholder="you@example.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              required
              autoFocus
            />
          </div>
          <button type="submit" className="btn btn-primary">Continue</button>
        </form>
      </div>
    );
  }

  /* ── Set Password ── */
  if (step === 'set-password') {
    return (
      <div style={wrapStyle} className="auth-complete-page">
        <div className="auth-logo">🔐</div>
        <h1 className="auth-title">Set your password</h1>
        <p className="auth-subtitle">
          Your email is verified! Create a password so you can sign in with email and password next time.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form
          onSubmit={handleSetPassword}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="new-password" className="form-label">
              Password <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(min. 8 characters)</span>
            </label>
            <div className="password-field">
              <input
                id="new-password"
                type={showPwd ? 'text' : 'password'}
                className="form-input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                autoFocus
                autoComplete="new-password"
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? 'Hide password' : 'Show password'}
              >
                {showPwd ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="confirm-password" className="form-label">Confirm Password</label>
            <div className="password-field">
              <input
                id="confirm-password"
                type={showPwd ? 'text' : 'password'}
                className={`form-input ${confirmPwd && confirmPwd !== password ? 'error' : ''}`}
                placeholder="••••••••"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                required
                autoComplete="new-password"
              />
            </div>
            {confirmPwd && confirmPwd !== password && (
              <span className="form-error">Passwords do not match</span>
            )}
          </div>

          <button
            id="btn-set-password"
            type="submit"
            className="btn btn-primary"
            disabled={pwdLoading || !password || password.length < 8 || password !== confirmPwd}
          >
            {pwdLoading && <span className="spinner" />}
            {pwdLoading ? 'Setting password…' : '🔐 Set Password & Continue'}
          </button>
        </form>
      </div>
    );
  }

  /* ── Done ── */
  if (step === 'done') {
    return (
      <div style={centeredStyle}>
        <div className="success-icon">✅</div>
        <h2 className="auth-title" style={{ textAlign: 'center' }}>You're all set!</h2>
        <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>Taking you to your cards…</p>
      </div>
    );
  }

  return null;
}

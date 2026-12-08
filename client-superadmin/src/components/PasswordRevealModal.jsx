import { useState } from 'react';

export default function PasswordRevealModal({ businessName, password, onClose }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(password).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="reveal-modal-title">
      <div className="modal">
        <div className="modal-header">
          <div>
            <h2 id="reveal-modal-title" className="modal-title" style={{ color: 'var(--success)' }}>
              🎉 Business Created!
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              Save this password — it won't be shown again.
            </p>
          </div>
        </div>

        <div className="modal-body">
          {/* Warning banner */}
          <div className="alert alert-error" style={{ marginBottom: 20 }}>
            <span>⚠️</span>
            <span>
              This is the only time this password is displayed. Copy it now and share it with the business owner securely.
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <p className="form-label" style={{ marginBottom: 6 }}>Business</p>
              <p style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{businessName}</p>
            </div>

            <div>
              <p className="form-label" style={{ marginBottom: 6 }}>Login Password</p>
              <div className="password-display" style={{ background: 'rgba(16,185,129,0.06)', borderColor: 'rgba(16,185,129,0.3)' }}>
                <code style={{ fontSize: 15, letterSpacing: '0.05em', userSelect: 'all' }}>
                  {password}
                </code>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button
            id="modal-copy-password"
            className={`btn ${copied ? 'btn-success' : 'btn-secondary'}`}
            onClick={handleCopy}
          >
            {copied ? '✅ Copied!' : '📋 Copy Password'}
          </button>
          <button
            id="modal-close"
            className="btn btn-primary"
            onClick={onClose}
          >
            Done — Go to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}

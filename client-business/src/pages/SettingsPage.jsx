import { useState, useEffect, useRef } from 'react';
import { QRCodeSVG, QRCodeCanvas } from 'qrcode.react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/DashboardLayout';
import api from '../api';

const CUSTOMER_APP_URL = import.meta.env.VITE_CUSTOMER_APP_URL;

export default function SettingsPage() {
  const { business, refreshBusiness } = useAuth();
  const toast = useToast();
  const qrRef = useRef();

  const [form, setForm] = useState({
    stampRuleType:   '',
    amountPerStamp:  '',
    maxStamps:       '',
    rewardName:      '',
    rewardExpiryDays: '',
  });
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  // Pre-fill from current business data
  useEffect(() => {
    if (!business) return;
    setForm({
      stampRuleType:    business.stampRuleType   || 'per_visit',
      amountPerStamp:   business.amountPerStamp  ?? '',
      maxStamps:        business.maxStamps        ?? '',
      rewardName:       business.rewardName       || '',
      rewardExpiryDays: business.rewardExpiryDays ?? '',
    });
  }, [business]);

  const handleChange = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.put('/api/business/settings', {
        ...form,
        maxStamps:        Number(form.maxStamps),
        rewardExpiryDays: Number(form.rewardExpiryDays),
        amountPerStamp:   form.stampRuleType === 'per_amount' ? Number(form.amountPerStamp) : undefined,
      });
      await refreshBusiness();
      toast('Settings updated successfully!');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update settings.');
    } finally {
      setLoading(false);
    }
  };

  const [showPoster, setShowPoster] = useState(false);
  const hiddenQrRef = useRef();         // canvas for PNG data-URL generation
  const [qrDataUrl, setQrDataUrl] = useState(''); // reliable PNG for print

  // qrUrl must be defined BEFORE the useEffect that depends on it
  const qrUrl = business?.qrCodeValue
    ? `${CUSTOMER_APP_URL}/join/${business.qrCodeValue}`
    : null;

  // Re-generate the PNG data URL whenever the QR URL changes
  useEffect(() => {
    if (!qrUrl) return;
    const timer = setTimeout(() => {
      const canvas = hiddenQrRef.current;
      if (canvas) setQrDataUrl(canvas.toDataURL('image/png'));
    }, 150);
    return () => clearTimeout(timer);
  }, [qrUrl]);

  const downloadQR = () => {
    const svg  = qrRef.current?.querySelector('svg');
    if (!svg) return;
    const xml  = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([xml], { type: 'image/svg+xml' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `${business?.name || 'qr'}-stamp-card.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPoster = () => {
    setShowPoster(true);
    // Refresh PNG data URL then print
    setTimeout(() => {
      const canvas = hiddenQrRef.current;
      if (canvas) setQrDataUrl(canvas.toDataURL('image/png'));
      window.print();
    }, 500);
  };

  // (qrUrl computed above, before the useEffect that depends on it)

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 20, alignItems: 'start' }}>

      {/* Hidden off-screen canvas — used to generate PNG data URL for print */}
      {qrUrl && (
        <div style={{ position: 'absolute', left: '-9999px', top: '-9999px', pointerEvents: 'none' }}>
          <QRCodeCanvas
            ref={hiddenQrRef}
            value={qrUrl}
            size={240}
            level="M"
            bgColor="#ffffff"
            fgColor="#000000"
          />
        </div>
      )}

      {/* ── Settings Form ── */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">⚙️ Loyalty Program Settings</span>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {error && <div className="alert alert-error">{error}</div>}

            {/* Stamp rule */}
            <div>
              <div className="form-label" style={{ marginBottom: 10 }}>Stamp Rule Type</div>
              <div className="radio-group">
                {['per_visit', 'per_amount'].map((opt) => (
                  <label
                    key={opt}
                    className={`radio-option ${form.stampRuleType === opt ? 'selected' : ''}`}
                    style={{ cursor: 'pointer' }}
                  >
                    <input
                      type="radio"
                      name="stampRuleType"
                      value={opt}
                      checked={form.stampRuleType === opt}
                      onChange={() => handleChange('stampRuleType', opt)}
                    />
                    {opt === 'per_visit' ? '👣 Per Visit (1 stamp)' : '💰 Per Amount (₹)'}
                  </label>
                ))}
              </div>
            </div>

            {form.stampRuleType === 'per_amount' && (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="amount-per-stamp">
                  Amount per stamp (₹)
                </label>
                <input
                  id="amount-per-stamp"
                  type="number"
                  className="form-input"
                  placeholder="e.g. 100"
                  value={form.amountPerStamp}
                  onChange={(e) => handleChange('amountPerStamp', e.target.value)}
                  min="1" required
                />
                <span className="form-hint">Customer earns 1 stamp for every ₹{form.amountPerStamp || '?'} spent</span>
              </div>
            )}

            <div className="form-row">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="max-stamps">Stamps required for reward</label>
                <input
                  id="max-stamps"
                  type="number"
                  className="form-input"
                  placeholder="e.g. 10"
                  value={form.maxStamps}
                  onChange={(e) => handleChange('maxStamps', e.target.value)}
                  min="1" max="50" required
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="expiry-days">Reward valid for (days)</label>
                <input
                  id="expiry-days"
                  type="number"
                  className="form-input"
                  placeholder="e.g. 30"
                  value={form.rewardExpiryDays}
                  onChange={(e) => handleChange('rewardExpiryDays', e.target.value)}
                  min="1" required
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="reward-name">Reward name</label>
              <input
                id="reward-name"
                type="text"
                className="form-input"
                placeholder="e.g. Free Coffee, 20% Discount…"
                value={form.rewardName}
                onChange={(e) => handleChange('rewardName', e.target.value)}
                required
              />
            </div>

            <div className="alert alert-warning" style={{ marginBottom: 0 }}>
              ⚠️ Changing <strong>maxStamps</strong> affects all customers in progress. Customers who already have {form.maxStamps} stamps will have their reward unlocked on the next stamp action.
            </div>
          </div>
          <div className="card-footer" style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? <><span className="spinner" /> Saving…</> : '💾 Save Settings'}
            </button>
          </div>
        </form>
      </div>

      {/* ── QR Code Card ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="card">
          <div className="card-header">
            <span className="card-title">📱 QR Code</span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
            {qrUrl ? (
              <>
                <div ref={qrRef} className="qr-wrap">
                  <QRCodeSVG
                    value={qrUrl}
                    size={220}
                    level="M"
                    includeMargin={false}
                    fgColor="#1a1a2e"
                  />
                  <p className="qr-label">{business?.name}</p>
                </div>

                <p style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.6 }}>
                  Display this QR code at your counter. Customers scan it to join your loyalty program.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
                  <button
                    id="btn-download-qr"
                    className="btn btn-secondary btn-full"
                    onClick={downloadQR}
                  >
                    ⬇️ Download SVG
                  </button>
                  <button
                    className="btn btn-secondary btn-full"
                    onClick={() => { navigator.clipboard.writeText(qrUrl); toast('QR link copied!'); }}
                  >
                    🔗 Copy Link
                  </button>
                  <button
                    className="btn btn-primary btn-full"
                    onClick={handlePrintPoster}
                    id="btn-print-poster"
                  >
                    🖨️ Print Counter Poster
                  </button>
                </div>

                <div style={{
                  background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: '8px 12px',
                  fontSize: 11, color: 'var(--text-muted)', wordBreak: 'break-all', textAlign: 'center',
                }}>
                  {qrUrl}
                </div>
              </>
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>QR code unavailable.</p>
            )}
          </div>
        </div>

        {/* Business info card */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">ℹ️ Business Info</span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {[
              { label: 'Name',  value: business?.name },
              { label: 'Email', value: business?.email },
              { label: 'Status', value: business?.isActive ? 'Active ✅' : 'Inactive ❌' },
            ].map((row) => (
              <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>{row.label}</span>
                <span style={{ color: 'var(--text-secondary)' }}>{row.value ?? '—'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Printable Poster Overlay ── */}
      {showPoster && (
        <div className="print-poster-overlay">
          <div className="print-poster-card">
            <h2>{business?.name}</h2>
            <p>Scan the QR code below to join our loyalty program!</p>

            <div className="print-stamp-circles">
              {Array.from({ length: business?.maxStamps || 6 }).map((_, i) => (
                <div key={i} className="print-stamp-circle">⭐</div>
              ))}
            </div>

            <div className="print-reward-label">
              Collect {business?.maxStamps} stamps → {business?.rewardName}
            </div>

            {qrDataUrl ? (
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
                <img
                  src={qrDataUrl}
                  width="160"
                  height="160"
                  alt="QR Code"
                  style={{ display: 'block', borderRadius: 8, border: '1px solid #e2e8f0' }}
                />
              </div>
            ) : qrUrl ? (
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
                <QRCodeSVG value={qrUrl} size={160} level="M" fgColor="#000000" />
              </div>
            ) : null}

            <p style={{ fontSize: 12, color: '#888', marginBottom: 0 }}>
              Powered by DigiStamp · {qrUrl}
            </p>

            <div style={{ marginTop: 20, display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button
                className="btn btn-primary"
                onClick={() => {
                  window.print();
                  setTimeout(() => setShowPoster(false), 1000);
                }}
              >
                🖨️ Print Now
              </button>
              <button className="btn btn-secondary" onClick={() => setShowPoster(false)}>
                ✕ Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

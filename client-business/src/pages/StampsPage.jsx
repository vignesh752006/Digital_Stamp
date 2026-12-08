import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/DashboardLayout';
import api from '../api';

// ── PIN Input ─────────────────────────────────────────────────────────────────
function PinInput({ value, onChange, disabled }) {
  const refs = [useRef(), useRef(), useRef(), useRef()];

  const handleKey = (idx, e) => {
    const digit = e.target.value.replace(/\D/g, '');
    const chars = value.split('');
    chars[idx]  = digit ? digit[digit.length - 1] : '';
    const next  = chars.join('');
    onChange(next);
    if (digit && idx < 3) refs[idx + 1].current?.focus();
    if (e.nativeEvent?.inputType === 'deleteContentBackward' && !chars[idx] && idx > 0) {
      refs[idx - 1].current?.focus();
    }
  };

  return (
    <div className="pin-input-row">
      {[0, 1, 2, 3].map((idx) => (
        <input
          key={idx}
          ref={refs[idx]}
          type="number"
          inputMode="numeric"
          maxLength={1}
          className={`pin-cell ${value[idx] ? 'filled' : ''}`}
          value={value[idx] || ''}
          onChange={(e) => handleKey(idx, e)}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !value[idx] && idx > 0) refs[idx - 1].current?.focus();
          }}
          onFocus={(e) => e.target.select()}
          disabled={disabled}
          aria-label={`PIN digit ${idx + 1}`}
        />
      ))}
    </div>
  );
}

// ── Customer Combobox ─────────────────────────────────────────────────────────
function CustomerCombobox({ customers, value, onChange, filterFn, placeholder }) {
  const [open,  setOpen]  = useState(false);
  const [query, setQuery] = useState('');
  const selected = customers.find((c) => c.customerId?._id === value);

  const displayed = query.trim()
    ? customers.filter((c) => {
        const cu = c.customerId;
        const q  = query.toLowerCase();
        return cu?.name?.toLowerCase().includes(q) || cu?.email?.toLowerCase().includes(q) || cu?.phone?.toLowerCase().includes(q);
      }).filter(filterFn || (() => true))
    : customers.filter(filterFn || (() => true));

  return (
    <div style={{ position: 'relative' }}>
      <input
        className="form-input"
        placeholder={placeholder || 'Search customer…'}
        value={selected ? selected.customerId?.name : query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); if (!e.target.value) onChange(null); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 160)}
        readOnly={!!selected}
        onClick={() => { if (selected) { onChange(null); setQuery(''); } }}
      />
      {open && displayed.length > 0 && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0,
          background: '#1a2035', border: '1px solid var(--border-strong)',
          borderRadius: 'var(--radius-md)', marginTop: 4,
          maxHeight: 220, overflowY: 'auto', zIndex: 100,
          boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
        }}>
          {displayed.map((link) => {
            const cu = link.customerId;
            return (
              <div
                key={link._id}
                style={{
                  padding: '11px 14px', cursor: 'pointer',
                  borderBottom: '1px solid rgba(255,255,255,0.04)',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                onMouseLeave={(e) => e.currentTarget.style.background = ''}
                onMouseDown={() => { onChange(cu?._id); setOpen(false); setQuery(''); }}
              >
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{cu?.name || 'Unknown'}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {cu?.email || cu?.phone || ''} · {link.stamps} stamps
                  {link.rewardStatus === 'unlocked' && ' · 🎁 Reward ready'}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function StampsPage() {
  const { business }   = useAuth();
  const toast          = useToast();
  const location       = useLocation();
  const locationState  = location.state;

  const [customers,    setCustomers]    = useState([]);
  const [mode,         setMode]         = useState(locationState?.mode === 'redeem' ? 'redeem' : 'stamp');
  const [selectedCust, setSelectedCust] = useState(locationState?.customerId || null);
  const [amount,       setAmount]       = useState('');
  const [pin,          setPin]          = useState('');
  const [loading,      setLoading]      = useState(false);
  const [result,       setResult]       = useState(null); // success result
  const [error,        setError]        = useState('');
  const [phoneQuery,   setPhoneQuery]   = useState('');

  const fetchCustomers = useCallback(async () => {
    try {
      const { data } = await api.get('/api/business/customers');
      setCustomers(data.customers);
    } catch { /* silently ignore */ }
  }, []);

  useEffect(() => { fetchCustomers(); }, [fetchCustomers]);

  const reset = () => {
    setSelectedCust(null); setAmount(''); setPin(''); setResult(null); setError('');
  };

  // ── Submit Add Stamp ──
  const handleAddStamp = async (e) => {
    e.preventDefault();
    if (!selectedCust || pin.length !== 4) return;
    setError(''); setLoading(true); setResult(null);
    try {
      const payload = { customerId: selectedCust, pin };
      if (business?.stampRuleType === 'per_amount') payload.amount = parseFloat(amount);
      const { data } = await api.post('/api/business/stamps/add', payload);
      setResult(data);
      toast(`${data.stampsAdded} stamp${data.stampsAdded > 1 ? 's' : ''} added to ${data.customerName}!`);
      if (data.rewardUnlocked) toast(`🎁 Reward unlocked for ${data.customerName}!`);
      fetchCustomers();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add stamp. Please try again.');
    } finally {
      setLoading(false); setPin('');
    }
  };

  // ── Submit Redeem ──
  const handleRedeem = async (e) => {
    e.preventDefault();
    if (!selectedCust || pin.length !== 4) return;
    setError(''); setLoading(true); setResult(null);
    try {
      const { data } = await api.post('/api/business/rewards/redeem', { customerId: selectedCust, pin });
      setResult(data);
      toast(`🎁 Reward redeemed for ${data.customerName}!`);
      fetchCustomers();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to redeem. Please try again.');
    } finally {
      setLoading(false); setPin('');
    }
  };

  const isPerAmount    = business?.stampRuleType === 'per_amount';
  const redeemCustomers = customers.filter((c) => c.rewardStatus === 'unlocked');

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>
      {/* ── Add Stamp Panel ── */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">🏷️ Add Stamp</span>
          <div className="badge badge-collecting">{business?.stampRuleType === 'per_amount' ? 'Per Amount' : 'Per Visit'}</div>
        </div>
        <div className="card-body">
          {mode === 'stamp' && result ? (
            // Success state
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>{result.rewardUnlocked ? '🎉' : '✅'}</div>
              <p style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>
                {result.rewardUnlocked ? 'Reward Unlocked!' : 'Stamp Added!'}
              </p>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 4 }}>
                <strong style={{ color: 'var(--accent-light)' }}>{result.stampsAdded}</strong> stamp{result.stampsAdded > 1 ? 's' : ''} added to <strong>{result.customerName}</strong>
              </p>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>
                Now at {result.totalStamps} / {result.maxStamps} stamps · by {result.staffName}
              </p>
              {result.rewardUnlocked && result.redemptionCode && (
                <div style={{ padding: '12px 16px', background: 'var(--success-bg)', border: '1px solid var(--success-border)', borderRadius: 'var(--radius-md)', marginBottom: 16 }}>
                  <div style={{ fontSize: 12, color: 'var(--success)', fontWeight: 700, marginBottom: 4 }}>Redemption Code</div>
                  <div style={{ fontFamily: 'monospace', fontSize: 22, fontWeight: 800, color: 'var(--success)', letterSpacing: 4 }}>{result.redemptionCode}</div>
                </div>
              )}
              <button className="btn btn-primary" onClick={reset} style={{ marginTop: 4 }}>Add Another Stamp</button>
            </div>
          ) : (
            <form onSubmit={handleAddStamp} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {error && <div className="alert alert-error">{error}</div>}

              {/* Quick stamp by phone */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">📱 Quick Search by Phone</label>
                <div className="phone-quick-input">
                  <input
                    type="tel"
                    className="form-input"
                    placeholder="Type phone digits (e.g. last 4)…"
                    value={phoneQuery}
                    onChange={(e) => { setPhoneQuery(e.target.value); setSelectedCust(null); }}
                    style={{ marginBottom: 0 }}
                  />
                  {phoneQuery && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPhoneQuery('')}>✕</button>
                  )}
                </div>
                {phoneQuery.length >= 3 && (() => {
                  const matches = customers.filter((c) =>
                    c.rewardStatus !== 'unlocked' &&
                    c.customerId?.phone?.includes(phoneQuery)
                  );
                  if (matches.length === 0) return <span className="form-hint">No match found for "{phoneQuery}"</span>;
                  return (
                    <div style={{ background: '#1a2035', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                      {matches.slice(0, 5).map((link) => {
                        const cu = link.customerId;
                        return (
                          <div
                            key={link._id}
                            style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s' }}
                            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                            onMouseLeave={(e) => e.currentTarget.style.background = ''}
                            onClick={() => { setSelectedCust(cu?._id); setPhoneQuery(''); }}
                          >
                            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{cu?.name || 'Unknown'}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{cu?.phone} · {link.stamps} stamps</div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Or Search by Name / Email</label>
                <CustomerCombobox
                  customers={customers}
                  value={selectedCust}
                  onChange={setSelectedCust}
                  filterFn={(c) => c.rewardStatus !== 'unlocked'}
                  placeholder="Search by name, email…"
                />
                <span className="form-hint">Customers with unlocked rewards are hidden (redeem first)</span>
              </div>

              {isPerAmount && (
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">
                    Purchase Amount (₹{business?.amountPerStamp} = 1 stamp)
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder={`e.g. ${business?.amountPerStamp}`}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    min="1"
                    step="1"
                    required
                  />
                  {amount && business?.amountPerStamp > 0 && (
                    <span className="form-hint">
                      = {Math.floor(parseFloat(amount || 0) / business.amountPerStamp)} stamp{Math.floor(parseFloat(amount || 0) / business.amountPerStamp) !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              )}

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ textAlign: 'center', display: 'block' }}>
                  Staff PIN
                </label>
                <PinInput value={pin} onChange={setPin} disabled={loading} />
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={loading || !selectedCust || pin.length !== 4 || (isPerAmount && !amount)}
              >
                {loading ? <><span className="spinner" /> Adding…</> : '🏷️ Add Stamp'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* ── Redeem Reward Panel ── */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">🎁 Redeem Reward</span>
          <div className="badge badge-ready">{redeemCustomers.length} Ready</div>
        </div>
        <div className="card-body">
          {mode === 'redeem' && result ? (
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
              <p style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>Reward Redeemed!</p>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 20 }}>
                {result.customerName}'s stamp counter has been reset for a new cycle.
              </p>
              <button className="btn btn-primary" onClick={reset}>Redeem Another</button>
            </div>
          ) : (
            <form onSubmit={handleRedeem} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {mode === 'redeem' && error && <div className="alert alert-error">{error}</div>}

              {redeemCustomers.length === 0 ? (
                <div className="empty-state" style={{ padding: '24px 0' }}>
                  <div className="empty-state-icon">🔒</div>
                  <p className="empty-state-title">No rewards ready</p>
                  <p className="empty-state-desc">Customers with unlocked rewards will appear here.</p>
                </div>
              ) : (
                <>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Select Customer with Unlocked Reward</label>
                    <CustomerCombobox
                      customers={customers}
                      value={mode === 'redeem' ? selectedCust : null}
                      onChange={(id) => { setMode('redeem'); setSelectedCust(id); setError(''); }}
                      filterFn={(c) => c.rewardStatus === 'unlocked'}
                      placeholder="Search customer with reward…"
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ textAlign: 'center', display: 'block' }}>Staff PIN</label>
                    <PinInput
                      value={mode === 'redeem' ? pin : ''}
                      onChange={(v) => { setMode('redeem'); setPin(v); }}
                      disabled={loading}
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-success btn-full"
                    disabled={loading || !selectedCust || pin.length !== 4 || mode !== 'redeem'}
                  >
                    {loading ? <><span className="spinner" /> Processing…</> : '✅ Confirm Redemption'}
                  </button>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

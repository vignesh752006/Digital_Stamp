import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import api from '../api';

const API_BASE = import.meta.env.VITE_API_BASE_URL;

function SectionHeader({ icon, title, desc }) {
  return (
    <div className="form-section-header">
      <div className="form-section-icon">{icon}</div>
      <div>
        <div className="form-section-title">{title}</div>
        {desc && <div className="form-section-desc">{desc}</div>}
      </div>
    </div>
  );
}

export default function EditBusinessPage() {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const fileRef    = useRef(null);

  const [initialLoad, setInitialLoad] = useState(true);
  const [fetchError,  setFetchError]  = useState('');
  const [qrValue,     setQrValue]     = useState('');
  const [existingLogo, setExistingLogo] = useState(null);

  const [form, setForm] = useState({
    name: '', email: '',
    stampRuleType: 'per_visit', amountPerStamp: '',
    maxStamps: '', rewardName: '', rewardExpiryDays: '',
  });

  const [logoFile,      setLogoFile]      = useState(null);
  const [logoPreview,   setLogoPreview]   = useState(null);
  const [newPwd,        setNewPwd]        = useState('');
  const [showNewPwd,    setShowNewPwd]    = useState(false);
  const [errors,        setErrors]        = useState({});
  const [apiError,      setApiError]      = useState('');
  const [successMsg,    setSuccessMsg]    = useState('');
  const [loading,       setLoading]       = useState(false);

  // ── Fetch existing business data ─────────────────────────────────────────
  useEffect(() => {
    api.get(`/api/businesses/${id}`)
      .then(({ data }) => {
        const b = data.business;
        setForm({
          name:            b.name,
          email:           b.email,
          stampRuleType:   b.stampRuleType,
          amountPerStamp:  b.amountPerStamp ?? '',
          maxStamps:       b.maxStamps,
          rewardName:      b.rewardName,
          rewardExpiryDays: b.rewardExpiryDays,
        });
        setQrValue(b.qrCodeValue);
        setExistingLogo(b.logoUrl);
      })
      .catch((err) => {
        setFetchError(err.response?.data?.message || 'Failed to load business details.');
      })
      .finally(() => setInitialLoad(false));
  }, [id]);

  const clearErr = (field) => setErrors((prev) => ({ ...prev, [field]: '' }));

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    clearErr(name);
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  // ── Validation ──────────────────────────────────────────────────────────
  const validate = () => {
    const errs = {};
    if (!form.name.trim())  errs.name  = 'Business name is required.';
    if (!form.email.trim()) errs.email = 'Email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      errs.email = 'Enter a valid email address.';
    if (form.stampRuleType === 'per_amount') {
      if (!form.amountPerStamp || Number(form.amountPerStamp) < 1)
        errs.amountPerStamp = 'Enter a valid amount (minimum ₹1).';
    }
    if (!form.maxStamps || Number(form.maxStamps) < 1)
      errs.maxStamps = 'Max stamps must be at least 1.';
    if (!form.rewardName.trim())
      errs.rewardName = 'Reward name is required.';
    if (!form.rewardExpiryDays || Number(form.rewardExpiryDays) < 1)
      errs.rewardExpiryDays = 'Expiry must be at least 1 day.';
    return errs;
  };

  // ── Submit ──────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    setSuccessMsg('');

    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    const formData = new FormData();
    formData.append('name',            form.name.trim());
    formData.append('email',           form.email.trim());
    formData.append('stampRuleType',   form.stampRuleType);
    if (form.stampRuleType === 'per_amount')
      formData.append('amountPerStamp', form.amountPerStamp);
    formData.append('maxStamps',       form.maxStamps);
    formData.append('rewardName',      form.rewardName.trim());
    formData.append('rewardExpiryDays', form.rewardExpiryDays);
    if (newPwd.trim()) formData.append('password', newPwd.trim());
    if (logoFile)      formData.append('logo', logoFile);

    setLoading(true);
    try {
      await api.put(`/api/businesses/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSuccessMsg('Business updated successfully!');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => navigate('/dashboard'), 1500);
    } catch (err) {
      setApiError(err.response?.data?.message || 'Failed to update business.');
    } finally {
      setLoading(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────
  if (initialLoad) {
    return (
      <div style={{ padding: 80, textAlign: 'center' }}>
        <div className="spinner" style={{ width: 36, height: 36, margin: '0 auto', borderWidth: 3 }} />
        <p style={{ color: 'var(--text-muted)', marginTop: 16, fontSize: 14 }}>Loading business…</p>
      </div>
    );
  }

  if (fetchError) {
    return (
      <div>
        <div className="breadcrumb">
          <Link to="/dashboard">Dashboard</Link>
          <span className="breadcrumb-sep">›</span>
          <span className="breadcrumb-current">Edit Business</span>
        </div>
        <div className="alert alert-error">{fetchError}</div>
        <Link to="/dashboard" className="btn btn-secondary">← Back to Dashboard</Link>
      </div>
    );
  }

  const currentLogoSrc = logoPreview
    ? logoPreview
    : existingLogo
    ? `${API_BASE}${existingLogo}`
    : null;

  return (
    <div>
      <div className="breadcrumb">
        <Link to="/dashboard">Dashboard</Link>
        <span className="breadcrumb-sep">›</span>
        <span className="breadcrumb-current">Edit Business</span>
      </div>

      <div className="page-header">
        <div>
          <h1 className="page-title">Edit Business</h1>
          <p className="page-subtitle" style={{ fontWeight: 600 }}>{form.name}</p>
        </div>
      </div>

      {successMsg && (
        <div className="alert alert-success" role="status">
          ✅ {successMsg}
        </div>
      )}
      {apiError && (
        <div className="alert alert-error" role="alert">
          ⚠️ {apiError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>

        {/* ── Section 1: Business Info ──────────────────────────────── */}
        <div className="form-section">
          <SectionHeader icon="🏢" title="Business Information" />

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="edit-name" className="form-label form-label-required">Business Name</label>
              <input
                id="edit-name" name="name" type="text"
                className={`form-input ${errors.name ? 'error' : ''}`}
                value={form.name} onChange={handleChange}
              />
              {errors.name && <span className="form-error">⚠ {errors.name}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="edit-email" className="form-label form-label-required">Business Email</label>
              <input
                id="edit-email" name="email" type="email"
                className={`form-input ${errors.email ? 'error' : ''}`}
                value={form.email} onChange={handleChange}
              />
              {errors.email && <span className="form-error">⚠ {errors.email}</span>}
            </div>

            {/* Logo */}
            <div className="form-group form-grid-full">
              <label className="form-label">Business Logo</label>
              <div className="logo-upload" onClick={() => fileRef.current?.click()}>
                <input
                  ref={fileRef} type="file" accept="image/*"
                  id="edit-logo" style={{ display: 'none' }}
                  onChange={handleLogoChange}
                />
                {currentLogoSrc ? (
                  <>
                    <img src={currentLogoSrc} alt="Business logo" className="logo-preview" />
                    <p className="logo-upload-text" style={{ color: 'var(--text-secondary)' }}>
                      {logoPreview ? '✅ New logo selected — click to change' : 'Click to replace current logo'}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="logo-upload-icon">🖼️</div>
                    <p className="logo-upload-text">Click to upload logo</p>
                    <p className="logo-upload-hint">PNG, JPG, GIF, WebP or SVG · up to 5 MB</p>
                  </>
                )}
              </div>
            </div>

            {/* QR Code (readonly) */}
            <div className="form-group form-grid-full">
              <label className="form-label">QR Code Value (read-only)</label>
              <input
                type="text" className="form-input"
                value={qrValue} readOnly
                style={{ cursor: 'default', color: 'var(--text-muted)', fontSize: 12, fontFamily: 'monospace' }}
              />
              <span className="form-hint">Generated on creation — cannot be changed to preserve QR code integrity.</span>
            </div>
          </div>
        </div>

        {/* ── Section 2: Change Password (optional) ─────────────────── */}
        <div className="form-section">
          <SectionHeader icon="🔐" title="Change Password" desc="Leave blank to keep the current password unchanged" />

          <div className="form-group" style={{ maxWidth: 420 }}>
            <label htmlFor="edit-new-pwd" className="form-label">New Password</label>
            <div className="password-field">
              <input
                id="edit-new-pwd" type={showNewPwd ? 'text' : 'password'}
                className="form-input"
                placeholder="Enter new password (leave blank to keep current)"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                autoComplete="new-password"
              />
              <button type="button" className="password-toggle"
                onClick={() => setShowNewPwd((v) => !v)}
                aria-label={showNewPwd ? 'Hide password' : 'Show password'}>
                {showNewPwd ? '🙈' : '👁️'}
              </button>
            </div>
            <span className="form-hint">
              ⚠️ If you change this, make sure to share the new password with the business owner.
            </span>
          </div>
        </div>

        {/* ── Section 3: Stamp Rules ────────────────────────────────── */}
        <div className="form-section">
          <SectionHeader icon="🏷️" title="Stamp Rules" />

          <div className="form-grid">
            <div className="form-group form-grid-full">
              <label className="form-label form-label-required">Stamp Rule Type</label>
              <div className="radio-group">
                {[
                  { value: 'per_visit',  title: '1 stamp per visit',          desc: 'Customer earns one stamp each time they visit.' },
                  { value: 'per_amount', title: '1 stamp per ₹ amount spent', desc: 'Customer earns one stamp per specified rupee threshold.' },
                ].map(({ value, title, desc }) => (
                  <label key={value}
                    className={`radio-option ${form.stampRuleType === value ? 'selected' : ''}`}>
                    <input
                      type="radio" name="stampRuleType"
                      id={`edit-stamp-${value}`}
                      value={value}
                      checked={form.stampRuleType === value}
                      onChange={handleChange}
                    />
                    <div className="radio-option-content">
                      <div className="radio-option-title">{title}</div>
                      <div className="radio-option-desc">{desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {form.stampRuleType === 'per_amount' && (
              <div className="form-group">
                <label htmlFor="edit-amount-per-stamp" className="form-label form-label-required">
                  Amount per Stamp (₹)
                </label>
                <input
                  id="edit-amount-per-stamp" name="amountPerStamp" type="number"
                  className={`form-input ${errors.amountPerStamp ? 'error' : ''}`}
                  placeholder="e.g. 100" min="1"
                  value={form.amountPerStamp} onChange={handleChange}
                />
                {errors.amountPerStamp && <span className="form-error">⚠ {errors.amountPerStamp}</span>}
              </div>
            )}
          </div>
        </div>

        {/* ── Section 4: Reward Details ─────────────────────────────── */}
        <div className="form-section">
          <SectionHeader icon="🎁" title="Reward Details" />

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="edit-max-stamps" className="form-label form-label-required">
                Max Stamps for Reward
              </label>
              <input
                id="edit-max-stamps" name="maxStamps" type="number"
                className={`form-input ${errors.maxStamps ? 'error' : ''}`}
                placeholder="e.g. 10" min="1"
                value={form.maxStamps} onChange={handleChange}
              />
              {errors.maxStamps && <span className="form-error">⚠ {errors.maxStamps}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="edit-expiry" className="form-label form-label-required">
                Reward Expiry (Days)
              </label>
              <input
                id="edit-expiry" name="rewardExpiryDays" type="number"
                className={`form-input ${errors.rewardExpiryDays ? 'error' : ''}`}
                placeholder="e.g. 30" min="1"
                value={form.rewardExpiryDays} onChange={handleChange}
              />
              {errors.rewardExpiryDays && <span className="form-error">⚠ {errors.rewardExpiryDays}</span>}
            </div>

            <div className="form-group form-grid-full">
              <label htmlFor="edit-reward-name" className="form-label form-label-required">
                Reward Name / Description
              </label>
              <input
                id="edit-reward-name" name="rewardName" type="text"
                className={`form-input ${errors.rewardName ? 'error' : ''}`}
                placeholder="e.g. Free coffee, 20% off next visit…"
                value={form.rewardName} onChange={handleChange}
              />
              {errors.rewardName && <span className="form-error">⚠ {errors.rewardName}</span>}
            </div>
          </div>
        </div>

        {/* ── Submit bar ────────────────────────────────────────────── */}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', paddingTop: 4 }}>
          <Link to="/dashboard" className="btn btn-secondary">Cancel</Link>
          <button id="btn-save-business" type="submit" className="btn btn-primary btn-lg" disabled={loading}>
            {loading && <span className="spinner" />}
            {loading ? 'Saving…' : '💾 Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

import { useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api';
import PasswordRevealModal from '../components/PasswordRevealModal';

// ── Secure password generator ────────────────────────────────────────────────
function generatePassword(length = 16) {
  const upper   = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  const lower   = 'abcdefghjkmnpqrstuvwxyz';
  const digits  = '23456789';
  const special = '!@#$%';
  const all     = upper + lower + digits + special;

  // Guarantee at least one of each character class
  const guaranteed = [
    upper  [Math.floor(Math.random() * upper.length)],
    lower  [Math.floor(Math.random() * lower.length)],
    digits [Math.floor(Math.random() * digits.length)],
    special[Math.floor(Math.random() * special.length)],
  ];
  const rest = Array.from({ length: length - 4 }, () => all[Math.floor(Math.random() * all.length)]);
  const combined = [...guaranteed, ...rest];

  // Fisher-Yates shuffle
  for (let i = combined.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [combined[i], combined[j]] = [combined[j], combined[i]];
  }
  return combined.join('');
}

// ── Reusable field sub-components ────────────────────────────────────────────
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

export default function AddBusinessPage() {
  const navigate    = useNavigate();
  const fileRef     = useRef(null);

  // ── Form state ──────────────────────────────────────────────────────────────
  const [form, setForm] = useState({
    name: '', email: '',
    stampRuleType: 'per_visit', amountPerStamp: '',
    maxStamps: '', rewardName: '', rewardExpiryDays: '',
  });

  const [logoFile,          setLogoFile]          = useState(null);
  const [logoPreview,       setLogoPreview]        = useState(null);
  const [generatedPwd,      setGeneratedPwd]       = useState(() => generatePassword());
  const [useCustomPwd,      setUseCustomPwd]       = useState(false);
  const [customPwd,         setCustomPwd]          = useState('');
  const [showCustomPwd,     setShowCustomPwd]      = useState(false);
  const [pwdCopied,         setPwdCopied]          = useState(false);
  const [errors,            setErrors]             = useState({});
  const [apiError,          setApiError]           = useState('');
  const [loading,           setLoading]            = useState(false);
  const [revealModal,       setRevealModal]        = useState(null);

  // ── Helpers ─────────────────────────────────────────────────────────────────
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

  const handleCopyPwd = () => {
    const pwd = useCustomPwd ? customPwd : generatedPwd;
    navigator.clipboard.writeText(pwd).then(() => {
      setPwdCopied(true);
      setTimeout(() => setPwdCopied(false), 2500);
    });
  };

  // ── Validation ──────────────────────────────────────────────────────────────
  const validate = () => {
    const errs = {};
    if (!form.name.trim())  errs.name  = 'Business name is required.';
    if (!form.email.trim()) errs.email = 'Email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      errs.email = 'Enter a valid email address.';
    if (useCustomPwd && !customPwd.trim())
      errs.customPwd = 'Custom password cannot be empty.';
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

  // ── Submit ──────────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');

    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    const password   = useCustomPwd ? customPwd.trim() : generatedPwd;
    const formData   = new FormData();
    formData.append('name',            form.name.trim());
    formData.append('email',           form.email.trim());
    formData.append('password',        password);
    formData.append('stampRuleType',   form.stampRuleType);
    if (form.stampRuleType === 'per_amount')
      formData.append('amountPerStamp', form.amountPerStamp);
    formData.append('maxStamps',       form.maxStamps);
    formData.append('rewardName',      form.rewardName.trim());
    formData.append('rewardExpiryDays', form.rewardExpiryDays);
    if (logoFile) formData.append('logo', logoFile);

    setLoading(true);
    try {
      await api.post('/api/businesses', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setRevealModal({ businessName: form.name.trim(), password });
    } catch (err) {
      setApiError(err.response?.data?.message || 'Failed to create business. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <>
      <div>
        <div className="breadcrumb">
          <Link to="/dashboard">Dashboard</Link>
          <span className="breadcrumb-sep">›</span>
          <span className="breadcrumb-current">Add Business</span>
        </div>

        <div className="page-header">
          <div>
            <h1 className="page-title">Add New Business</h1>
            <p className="page-subtitle">Register a new business on the loyalty stamp platform</p>
          </div>
        </div>

        {apiError && (
          <div className="alert alert-error" role="alert">
            <span aria-hidden="true">⚠️</span> {apiError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>

          {/* ── Section 1: Business Info ──────────────────────────────── */}
          <div className="form-section">
            <SectionHeader icon="🏢" title="Business Information" desc="Basic details about the business" />

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="biz-name" className="form-label form-label-required">Business Name</label>
                <input
                  id="biz-name" name="name" type="text"
                  className={`form-input ${errors.name ? 'error' : ''}`}
                  placeholder="e.g. The Coffee House"
                  value={form.name} onChange={handleChange} autoFocus
                />
                {errors.name && <span className="form-error">⚠ {errors.name}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="biz-email" className="form-label form-label-required">Business Email</label>
                <input
                  id="biz-email" name="email" type="email"
                  className={`form-input ${errors.email ? 'error' : ''}`}
                  placeholder="owner@business.com"
                  value={form.email} onChange={handleChange}
                />
                {errors.email && <span className="form-error">⚠ {errors.email}</span>}
              </div>

              {/* Logo upload — full width */}
              <div className="form-group form-grid-full">
                <label className="form-label">Business Logo <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(Optional)</span></label>
                <div className="logo-upload" onClick={() => fileRef.current?.click()}>
                  <input
                    ref={fileRef} type="file" accept="image/*"
                    id="biz-logo" style={{ display: 'none' }}
                    onChange={handleLogoChange}
                  />
                  {logoPreview ? (
                    <>
                      <img src={logoPreview} alt="Logo preview" className="logo-preview" />
                      <p className="logo-upload-text" style={{ color: 'var(--success)' }}>
                        ✅ Logo selected — click to change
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
            </div>
          </div>

          {/* ── Section 2: Login Credentials ─────────────────────────── */}
          <div className="form-section">
            <SectionHeader icon="🔐" title="Login Credentials" desc="Password the business owner will use to access their dashboard" />

            {!useCustomPwd ? (
              <div className="password-generator">
                <p className="form-hint" style={{ marginBottom: 2 }}>Auto-generated secure password:</p>
                <div className="password-display">
                  <code>{generatedPwd}</code>
                </div>
                <div className="password-actions">
                  <button type="button" className="btn btn-secondary btn-sm" id="btn-copy-pwd" onClick={handleCopyPwd}>
                    {pwdCopied ? '✅ Copied!' : '📋 Copy'}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" id="btn-regen-pwd"
                    onClick={() => setGeneratedPwd(generatePassword())}>
                    🔄 Regenerate
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" id="btn-use-custom"
                    onClick={() => setUseCustomPwd(true)}>
                    ✏️ Use Custom Password
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="form-group">
                  <label htmlFor="biz-custom-pwd" className="form-label form-label-required">Custom Password</label>
                  <div className="password-field">
                    <input
                      id="biz-custom-pwd" type={showCustomPwd ? 'text' : 'password'}
                      className={`form-input ${errors.customPwd ? 'error' : ''}`}
                      placeholder="Enter a strong password"
                      value={customPwd}
                      onChange={(e) => { setCustomPwd(e.target.value); clearErr('customPwd'); }}
                      autoComplete="new-password"
                    />
                    <button type="button" className="password-toggle"
                      onClick={() => setShowCustomPwd((v) => !v)}
                      aria-label={showCustomPwd ? 'Hide' : 'Show'}>
                      {showCustomPwd ? '🙈' : '👁️'}
                    </button>
                  </div>
                  {errors.customPwd && <span className="form-error">⚠ {errors.customPwd}</span>}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" id="btn-copy-custom" onClick={handleCopyPwd}>
                    {pwdCopied ? '✅ Copied!' : '📋 Copy'}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" id="btn-back-to-gen"
                    onClick={() => { setUseCustomPwd(false); setCustomPwd(''); }}>
                    ↩ Back to auto-generated
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ── Section 3: Stamp Rules ────────────────────────────────── */}
          <div className="form-section">
            <SectionHeader icon="🏷️" title="Stamp Rules" desc="How customers earn stamps at this business" />

            <div className="form-grid">
              <div className="form-group form-grid-full">
                <label className="form-label form-label-required">Stamp Rule Type</label>
                <div className="radio-group">
                  {[
                    { value: 'per_visit',  title: '1 stamp per visit',          desc: 'Customer earns one stamp each time they visit, regardless of spend.' },
                    { value: 'per_amount', title: '1 stamp per ₹ amount spent', desc: 'Customer earns one stamp per specified rupee threshold.' },
                  ].map(({ value, title, desc }) => (
                    <label key={value}
                      className={`radio-option ${form.stampRuleType === value ? 'selected' : ''}`}>
                      <input
                        type="radio" name="stampRuleType"
                        id={`stamp-rule-${value}`}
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
                  <label htmlFor="biz-amount-per-stamp" className="form-label form-label-required">
                    Amount per Stamp (₹)
                  </label>
                  <input
                    id="biz-amount-per-stamp" name="amountPerStamp" type="number"
                    className={`form-input ${errors.amountPerStamp ? 'error' : ''}`}
                    placeholder="e.g. 100" min="1"
                    value={form.amountPerStamp} onChange={handleChange}
                  />
                  {errors.amountPerStamp
                    ? <span className="form-error">⚠ {errors.amountPerStamp}</span>
                    : <span className="form-hint">Customer spends ₹{form.amountPerStamp || 'X'} → earns 1 stamp</span>
                  }
                </div>
              )}
            </div>
          </div>

          {/* ── Section 4: Reward Details ─────────────────────────────── */}
          <div className="form-section">
            <SectionHeader icon="🎁" title="Reward Details" desc="What customers unlock after completing their stamp card" />

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="biz-max-stamps" className="form-label form-label-required">
                  Max Stamps for Reward
                </label>
                <input
                  id="biz-max-stamps" name="maxStamps" type="number"
                  className={`form-input ${errors.maxStamps ? 'error' : ''}`}
                  placeholder="e.g. 10" min="1"
                  value={form.maxStamps} onChange={handleChange}
                />
                {errors.maxStamps
                  ? <span className="form-error">⚠ {errors.maxStamps}</span>
                  : <span className="form-hint">Stamps needed to unlock the reward</span>
                }
              </div>

              <div className="form-group">
                <label htmlFor="biz-expiry" className="form-label form-label-required">
                  Reward Expiry (Days)
                </label>
                <input
                  id="biz-expiry" name="rewardExpiryDays" type="number"
                  className={`form-input ${errors.rewardExpiryDays ? 'error' : ''}`}
                  placeholder="e.g. 30" min="1"
                  value={form.rewardExpiryDays} onChange={handleChange}
                />
                {errors.rewardExpiryDays
                  ? <span className="form-error">⚠ {errors.rewardExpiryDays}</span>
                  : <span className="form-hint">Days until an unlocked reward expires</span>
                }
              </div>

              <div className="form-group form-grid-full">
                <label htmlFor="biz-reward-name" className="form-label form-label-required">
                  Reward Name / Description
                </label>
                <input
                  id="biz-reward-name" name="rewardName" type="text"
                  className={`form-input ${errors.rewardName ? 'error' : ''}`}
                  placeholder="e.g. Free coffee, 20% off next visit, Free dessert…"
                  value={form.rewardName} onChange={handleChange}
                />
                {errors.rewardName && <span className="form-error">⚠ {errors.rewardName}</span>}
              </div>
            </div>
          </div>

          {/* ── Submit bar ────────────────────────────────────────────── */}
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', paddingTop: 4 }}>
            <Link to="/dashboard" className="btn btn-secondary">Cancel</Link>
            <button id="btn-create-business" type="submit" className="btn btn-primary btn-lg" disabled={loading}>
              {loading && <span className="spinner" />}
              {loading ? 'Creating…' : '🚀 Create Business'}
            </button>
          </div>
        </form>
      </div>

      {revealModal && (
        <PasswordRevealModal
          businessName={revealModal.businessName}
          password={revealModal.password}
          onClose={() => { setRevealModal(null); navigate('/dashboard'); }}
        />
      )}
    </>
  );
}

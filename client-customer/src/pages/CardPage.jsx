import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../api';

const API_BASE = import.meta.env.VITE_API_BASE_URL;
const POLL_INTERVAL_MS = 10_000;

// ── Confetti ─────────────────────────────────────────────────────────────────
const CONFETTI_COLORS = ['#7c3aed','#a78bfa','#10b981','#fbbf24','#f87171','#60a5fa'];
function Confetti() {
  const pieces = Array.from({ length: 30 }, (_, i) => {
    const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    const left  = `${Math.random() * 100}%`;
    const dur   = `${1.2 + Math.random() * 1.8}s`;
    const delay = `${Math.random() * 0.6}s`;
    const size  = `${6 + Math.random() * 6}px`;
    return { color, left, dur, delay, size, key: i };
  });
  return (
    <div className="confetti-container">
      {pieces.map((p) => (
        <div
          key={p.key}
          className="confetti-piece"
          style={{
            background: p.color,
            left: p.left,
            top: '-20px',
            width: p.size,
            height: p.size,
            animationDuration: p.dur,
            animationDelay: p.delay,
          }}
        />
      ))}
    </div>
  );
}

// ── Celebration Overlay ───────────────────────────────────────────────────────
function CelebrationOverlay({ rewardName, code, expiryDays, onClose }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code || '').then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  // Auto-close after 8 s
  useEffect(() => {
    const t = setTimeout(onClose, 8000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div className="celebration-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Reward unlocked">
      <Confetti />
      <div className="celebration-card" onClick={(e) => e.stopPropagation()}>
        <span className="celebration-emoji">🎉</span>
        <div className="celebration-title">Reward Unlocked!</div>
        <div className="celebration-reward">{rewardName}</div>
        <p className="celebration-sub">
          Show this code to the staff to redeem.
          {expiryDays && ` Valid for ${expiryDays} days.`}
        </p>
        {code && (
          <div className="celebration-code-row">
            <span className="celebration-code">{code}</span>
            <button
              className="btn btn-sm"
              style={{ width: 'auto', background: 'var(--success-bg)', color: 'var(--success)', border: '1px solid var(--success-border)' }}
              onClick={handleCopy}
              aria-label="Copy code"
            >
              {copied ? '✅' : '📋'}
            </button>
          </div>
        )}
        <button
          className="btn btn-primary"
          style={{ marginBottom: 10 }}
          onClick={onClose}
        >
          🎊 Awesome!
        </button>
        <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Tap anywhere to dismiss</p>
      </div>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function getStampColumns(maxStamps) {
  if (maxStamps <= 3)  return maxStamps;
  if (maxStamps <= 6)  return 3;
  if (maxStamps <= 10) return 5;
  if (maxStamps <= 12) return 4;
  return 5;
}

function BusinessLogo({ business, size = 50 }) {
  const radius = Math.round(size * 0.26);
  if (business.logoUrl) {
    return (
      <img
        src={`${API_BASE}${business.logoUrl}`}
        alt={`${business.name} logo`}
        className="card-business-logo"
        style={{ width: size, height: size, borderRadius: radius }}
        onError={(e) => { e.target.style.display = 'none'; }}
      />
    );
  }
  return (
    <div
      className="card-business-logo-placeholder"
      style={{ width: size, height: size, borderRadius: radius, fontSize: size * 0.38 }}
    >
      {business.name.charAt(0).toUpperCase()}
    </div>
  );
}

function StampGrid({ stamps, maxStamps, prevStamps }) {
  const cols   = getStampColumns(maxStamps);
  const filled = Math.min(stamps, maxStamps);
  const prev   = Math.min(prevStamps ?? stamps, maxStamps);

  return (
    <div className="stamp-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {Array.from({ length: maxStamps }, (_, i) => {
        const isFilled   = i < filled;
        const isNewStamp = isFilled && i >= prev;
        return (
          <div
            key={i}
            className={`stamp-cell ${isFilled ? 'filled' : 'empty'} ${isNewStamp ? 'new-stamp' : ''}`}
          />
        );
      })}
    </div>
  );
}

// ── Countdown hook ────────────────────────────────────────────────────────────
function useCountdown(expiresAt) {
  const [remaining, setRemaining] = useState(null);
  useEffect(() => {
    if (!expiresAt) { setRemaining(null); return; }
    const tick = () => {
      const ms = new Date(expiresAt).getTime() - Date.now();
      setRemaining(Math.max(0, ms));
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [expiresAt]);
  return remaining;
}

function CountdownBadge({ expiresAt }) {
  const remaining = useCountdown(expiresAt);
  if (remaining === null) return null;

  const days  = Math.floor(remaining / 86_400_000);
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000);
  const urgent = days <= 2;

  const label = days > 0
    ? `⏳ ${days}d ${hours}h left`
    : remaining > 0
      ? `⚠️ Expires today!`
      : '❌ Expired';

  return <div className={`reward-countdown ${urgent ? 'urgent' : ''}`}>{label}</div>;
}

function RewardBox({ link, business }) {
  const [copied, setCopied] = useState(false);
  const remaining = Math.max(0, business.maxStamps - link.stamps);
  const needed    = business.maxStamps - link.stamps;

  let expiresAt = null;
  if (link.rewardStatus === 'unlocked' && link.rewardUnlockedAt) {
    expiresAt = new Date(
      new Date(link.rewardUnlockedAt).getTime() +
      business.rewardExpiryDays * 86_400_000
    );
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(link.redemptionCode || '').then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  if (link.rewardStatus === 'redeemed') {
    return (
      <div className="reward-box redeemed">
        <span className="reward-locked-icon" style={{ opacity: 1 }}>✅</span>
        <div>
          <div className="reward-locked-title" style={{ color: 'var(--warning)' }}>Reward Redeemed</div>
          <div className="reward-locked-desc">Enjoy your reward — keep collecting for the next one!</div>
        </div>
      </div>
    );
  }

  if (link.rewardStatus === 'unlocked') {
    return (
      <div className="reward-box unlocked">
        <div className="reward-unlocked-header">
          <span className="reward-unlocked-badge">🎉 Reward Unlocked!</span>
        </div>
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--success)', marginBottom: 12 }}>
          {business.rewardName}
        </div>
        <div className="reward-code-display">
          <span className="reward-code">{link.redemptionCode || '------'}</span>
          <button
            className="btn btn-sm"
            style={{ width: 'auto', background: 'var(--success-bg)', color: 'var(--success)', border: '1px solid var(--success-border)' }}
            onClick={handleCopy}
            aria-label="Copy redemption code"
          >
            {copied ? '✅' : '📋'}
          </button>
        </div>
        <CountdownBadge expiresAt={expiresAt} />
      </div>
    );
  }

  // Locked — show milestone text
  return (
    <div className="reward-box locked">
      <span className="reward-locked-icon">🎁</span>
      <div>
        <div className="reward-locked-title">{business.rewardName}</div>
        <div className="reward-locked-desc">
          {needed > 0 ? (
            <>
              <span style={{ color: 'var(--accent-light)', fontWeight: 700 }}>
                {needed} more stamp{needed > 1 ? 's' : ''}
              </span>
              {' '}to unlock!
            </>
          ) : (
            'All stamps collected — reward unlocking soon!'
          )}
        </div>
      </div>
    </div>
  );
}

function SwitcherRow({ links, selectedId, onSelect }) {
  return (
    <div className="switcher-row">
      {links.map((link) => {
        const biz      = link.businessId;
        const isActive = biz._id === selectedId;
        return (
          <button
            key={link._id}
            className={`switcher-chip ${isActive ? 'active' : ''}`}
            onClick={() => onSelect(biz._id)}
          >
            {biz.logoUrl
              ? <img src={`${API_BASE}${biz.logoUrl}`} alt="" className="switcher-chip-logo" />
              : <div className="switcher-chip-initial">{biz.name.charAt(0)}</div>}
            {biz.name}
          </button>
        );
      })}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function CardPage() {
  const [links,          setLinks]          = useState([]);
  const [selectedId,     setSelectedId]     = useState(null);
  const [cardData,       setCardData]       = useState(null);
  const [prevStamps,     setPrevStamps]     = useState(null);
  const [loading,        setLoading]        = useState(true);
  const [cardLoading,    setCardLoading]    = useState(false);
  const [error,          setError]          = useState('');
  const [joinMsg,        setJoinMsg]        = useState('');
  const [showCelebrate,  setShowCelebrate]  = useState(false);
  const [ptrState,       setPtrState]       = useState('idle'); // idle | pulling | refreshing
  const ptrStartY  = useRef(null);
  const pollRef    = useRef(null);
  const pageRef    = useRef(null);

  // ── Process pending QR join ──────────────────────────────────────────────
  const processPendingQr = useCallback(async () => {
    const qrCode = sessionStorage.getItem('pendingQrCode');
    if (!qrCode) return null;
    try {
      const { data } = await api.post('/api/customer/join', { qrCodeValue: qrCode });
      sessionStorage.removeItem('pendingQrCode');
      if (data.isNew) setJoinMsg(`🎉 You've joined ${data.business.name}!`);
      return data.business._id;
    } catch {
      sessionStorage.removeItem('pendingQrCode');
      return null;
    }
  }, []);

  // ── Fetch all linked businesses ──────────────────────────────────────────
  const fetchLinks = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const joinedBizId = silent ? null : await processPendingQr();
      const { data }    = await api.get('/api/customer/me/businesses');
      setLinks(data.links);
      if (data.links.length > 0 && !selectedId) {
        setSelectedId(joinedBizId || data.links[0].businessId._id);
      }
    } catch {
      setError('Failed to load your loyalty cards.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [processPendingQr, selectedId]);

  // ── Fetch card data for selected business ────────────────────────────────
  const fetchCard = useCallback(async (bizId, silent = false) => {
    if (!bizId) return;
    if (!silent) setCardLoading(true);
    try {
      const { data } = await api.get(`/api/customer/me/card/${bizId}`);

      setCardData((prev) => {
        const prevS = prev?.link?.stamps ?? null;
        const newS  = data.link?.stamps  ?? 0;

        // Detect new stamp & celebrate reward unlock
        if (prev !== null && prevS !== null && newS > prevS) {
          setPrevStamps(prevS);
          if (data.link?.rewardStatus === 'unlocked' &&
              prev?.link?.rewardStatus !== 'unlocked') {
            setShowCelebrate(true);
          }
        }
        return data;
      });

      setLinks((prev) =>
        prev.map((l) => (l.businessId._id === bizId ? { ...l, ...data.link } : l))
      );
    } catch {
      /* silently ignore poll errors */
    } finally {
      if (!silent) setCardLoading(false);
    }
  }, []);

  // ── Initial load ─────────────────────────────────────────────────────────
  useEffect(() => {
    fetchLinks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Fetch card whenever selected business changes ─────────────────────────
  useEffect(() => {
    if (!selectedId) return;
    setCardData(null);
    setPrevStamps(null);
    fetchCard(selectedId);
  }, [selectedId, fetchCard]);

  // ── Live polling ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!selectedId) return;
    pollRef.current = setInterval(() => fetchCard(selectedId, true), POLL_INTERVAL_MS);
    return () => clearInterval(pollRef.current);
  }, [selectedId, fetchCard]);

  // ── Dismiss join banner after 4 s ────────────────────────────────────────
  useEffect(() => {
    if (!joinMsg) return;
    const t = setTimeout(() => setJoinMsg(''), 4000);
    return () => clearTimeout(t);
  }, [joinMsg]);

  // ── Pull-to-refresh ──────────────────────────────────────────────────────
  const handleTouchStart = (e) => {
    if (pageRef.current?.scrollTop === 0) {
      ptrStartY.current = e.touches[0].clientY;
    }
  };
  const handleTouchMove = (e) => {
    if (ptrStartY.current === null) return;
    const delta = e.touches[0].clientY - ptrStartY.current;
    if (delta > 40) setPtrState('pulling');
  };
  const handleTouchEnd = async () => {
    if (ptrState === 'pulling') {
      setPtrState('refreshing');
      setError('');
      await fetchLinks();
      if (selectedId) await fetchCard(selectedId);
      setPtrState('idle');
    }
    ptrStartY.current = null;
    if (ptrState !== 'refreshing') setPtrState('idle');
  };

  const handleRefresh = () => {
    setError('');
    fetchLinks();
    if (selectedId) fetchCard(selectedId);
  };

  // ── Share ────────────────────────────────────────────────────────────────
  const handleShare = () => {
    if (!cardData || !cardData.link) return;
    const biz    = cardData.business;
    const stamps = cardData.link.stamps;
    const max    = biz.maxStamps;
    const needed = max - stamps;
    const text   = needed > 0
      ? `I'm ${needed} stamp${needed > 1 ? 's' : ''} away from earning ${biz.rewardName} at ${biz.name}! 🏷️`
      : `I just unlocked ${biz.rewardName} at ${biz.name}! 🎉`;

    if (navigator.share) {
      navigator.share({ text, title: `${biz.name} Loyalty Card` }).catch(() => {});
    } else {
      navigator.clipboard.writeText(text);
    }
  };

  // ── Render states ─────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner spinner-lg" />
        <p>Loading your cards…</p>
      </div>
    );
  }

  if (links.length === 0) {
    return (
      <div style={{ padding: '40px 20px' }}>
        <div className="empty-state">
          <div className="empty-state-icon" style={{ animation: 'navPop 0.6s cubic-bezier(0.34,1.56,0.64,1)' }}>🏷️</div>
          <p className="empty-state-title">No loyalty cards yet</p>
          <p className="empty-state-desc">
            Scan a business's QR code to get your first stamp card.
          </p>
          <div style={{ marginTop: 24, padding: '16px', background: 'rgba(124,58,237,0.08)', borderRadius: 'var(--radius-lg)', border: '1px dashed rgba(124,58,237,0.3)' }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>📷</div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Point your camera at a QR code at any participating business</p>
          </div>
        </div>
      </div>
    );
  }

  const selectedLink = links.find((l) => l.businessId._id === selectedId);
  const business     = selectedLink?.businessId;
  const stampPct     = business
    ? Math.min(Math.round((selectedLink.stamps / business.maxStamps) * 100), 100)
    : 0;
  const needed = business ? business.maxStamps - (selectedLink?.stamps ?? 0) : 0;

  return (
    <>
      {/* Celebration Overlay */}
      {showCelebrate && cardData?.business && (
        <CelebrationOverlay
          rewardName={cardData.business.rewardName}
          code={cardData.link?.redemptionCode}
          expiryDays={cardData.business.rewardExpiryDays}
          onClose={() => setShowCelebrate(false)}
        />
      )}

      <div
        className="animate-in"
        ref={pageRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ overflowY: 'auto', height: '100%' }}
      >
        {/* Pull-to-refresh indicator */}
        <div className={`ptr-indicator ${ptrState !== 'idle' ? ptrState : ''}`}>
          {ptrState === 'refreshing'
            ? <><div className="spinner" />Refreshing…</>
            : '↓ Pull to refresh'}
        </div>

        {/* Join success banner */}
        {joinMsg && (
          <div className="alert alert-success" style={{ margin: '10px 14px 0' }}>
            {joinMsg}
          </div>
        )}

        {/* Business switcher */}
        {links.length > 1 && (
          <SwitcherRow
            links={links}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        )}

        {error && (
          <div className="alert alert-error" style={{ margin: '10px 14px' }}>
            {error}
          </div>
        )}

        {cardLoading ? (
          <div style={{ padding: '60px 0', textAlign: 'center' }}>
            <div className="spinner" style={{ margin: '0 auto' }} />
          </div>
        ) : cardData && business ? (
          <>
            {/* ── Loyalty Card ── */}
            <div className="loyalty-card">
              <div className="card-business-header">
                <BusinessLogo business={business} />
                <div>
                  <div className="card-business-name">{business.name}</div>
                  <div className="card-business-tagline">
                    {business.stampRuleType === 'per_visit'
                      ? '1 stamp per visit'
                      : `1 stamp per ₹${business.amountPerStamp} spent`}
                  </div>
                </div>
              </div>

              <div className="stamp-grid-wrapper">
                <StampGrid
                  stamps={selectedLink.stamps}
                  maxStamps={business.maxStamps}
                  prevStamps={prevStamps}
                />
              </div>

              {/* Milestone text */}
              <div className="milestone-text" style={{ padding: '0 16px 4px' }}>
                {selectedLink.stamps >= business.maxStamps
                  ? <span className="milestone-text complete">🎉 All stamps collected!</span>
                  : needed === 1
                    ? `⭐ Just 1 more stamp for ${business.rewardName}!`
                    : `${needed} more stamp${needed > 1 ? 's' : ''} to unlock ${business.rewardName}`}
              </div>

              <div className="card-progress">
                <div className="progress-bar-track">
                  <div className="progress-bar-fill" style={{ width: `${stampPct}%` }} />
                </div>
                <div className="progress-label">
                  <span>
                    <strong>{selectedLink.stamps}</strong> / {business.maxStamps} stamps
                  </span>
                  <span>{stampPct}%</span>
                </div>
              </div>
            </div>

            {/* ── Reward Box ── */}
            <RewardBox link={selectedLink} business={business} />

            {/* Actions row */}
            <div style={{ padding: '0 14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <button className="share-btn" onClick={handleShare} aria-label="Share stamp progress">
                🔗 Share progress
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Auto-refreshes every 10 s</span>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={handleRefresh}
                  style={{ width: 'auto' }}
                >
                  🔄
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

const STAT_CARDS = [
  { key: 'totalCustomers',  label: 'Total Customers',      icon: '👥', sub: 'linked to your business'     },
  { key: 'stampsToday',     label: 'Stamps Issued Today',  icon: '🏷️', sub: 'across all customers'        },
  { key: 'rewardsUnlocked', label: 'Rewards Ready',        icon: '🎁', sub: 'awaiting redemption'          },
  { key: 'rewardsRedeemed', label: 'Rewards Redeemed',     icon: '✅', sub: 'total all-time'               },
];

const ACTIVITY_ICONS = {
  stamp:               '🏷️',
  reward_unlocked:     '🎁',
  redeemed:            '✅',
  customer_registered: '👋',
};

function relTime(dateStr) {
  const diff  = Date.now() - new Date(dateStr).getTime();
  const mins  = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  if (mins  <  1)  return 'Just now';
  if (mins  < 60)  return `${mins}m ago`;
  if (hours < 24)  return `${hours}h ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [stats,      setStats]      = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/api/business/stats'),
      api.get('/api/business/activity').catch(() => ({ data: { activities: [] } })),
    ])
      .then(([statsRes, actRes]) => {
        setStats(statsRes.data);
        setActivities((actRes.data.activities || []).slice(0, 8));
      })
      .catch(() => setError('Failed to load stats.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="loading-screen"><div className="spinner spinner-lg" /></div>;
  }

  return (
    <div>
      {error && <div className="alert alert-error">{error}</div>}

      {/* ── Rewards Ready Alert ── */}
      {stats?.rewardsUnlocked > 0 && (
        <div
          className="rewards-alert"
          onClick={() => navigate('/stamps', { state: { mode: 'redeem' } })}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && navigate('/stamps', { state: { mode: 'redeem' } })}
        >
          <div className="rewards-alert-icon">🎁</div>
          <div className="rewards-alert-text">
            <div className="rewards-alert-title">
              {stats.rewardsUnlocked} customer{stats.rewardsUnlocked > 1 ? 's have' : ' has'} a reward ready!
            </div>
            <div className="rewards-alert-sub">Tap to redeem — customers are waiting for their reward.</div>
          </div>
          <div className="rewards-alert-arrow">→</div>
        </div>
      )}

      {/* Stat cards */}
      <div className="stats-grid">
        {STAT_CARDS.map((card) => (
          <div key={card.key} className="stat-card">
            <div className="stat-card-icon">{card.icon}</div>
            <div className="stat-card-value">{stats?.[card.key] ?? '—'}</div>
            <div className="stat-card-label">{card.label}</div>
            <div className="stat-card-sub">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Bottom row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        {/* Quick links */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Quick Actions</span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <a href="/stamps" style={{ textDecoration: 'none' }}>
              <button className="btn btn-primary btn-full">🏷️ Add Stamp</button>
            </a>
            <a href="/stamps" style={{ textDecoration: 'none' }}>
              <button className="btn btn-success btn-full">🎁 Redeem Reward</button>
            </a>
            <a href="/customers" style={{ textDecoration: 'none' }}>
              <button className="btn btn-secondary btn-full">👥 View Customers</button>
            </a>
          </div>
        </div>

        {/* Today's Activity */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Today's Activity</span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Live</span>
          </div>
          {activities.length === 0 ? (
            <div className="empty-state" style={{ padding: '28px 16px' }}>
              <div className="empty-state-icon" style={{ fontSize: 28 }}>📭</div>
              <p className="empty-state-title" style={{ fontSize: 14 }}>No activity yet today</p>
              <p className="empty-state-desc" style={{ fontSize: 12 }}>Stamps will appear here in real time.</p>
            </div>
          ) : (
            <div style={{ maxHeight: 260, overflowY: 'auto' }}>
              {activities.map((a) => (
                <div key={a._id} style={{
                  display: 'flex', alignItems: 'flex-start', gap: 10,
                  padding: '10px 16px',
                  borderBottom: '1px solid rgba(255,255,255,0.04)',
                }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: 7,
                    background: 'rgba(124,58,237,0.1)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 13, flexShrink: 0,
                  }}>
                    {ACTIVITY_ICONS[a.type] || '📌'}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.4, wordBreak: 'break-word' }}>
                      {a.message || a.type?.replace(/_/g, ' ')}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {relTime(a.createdAt || a.timestamp)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

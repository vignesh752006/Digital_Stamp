import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';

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
  const days  = Math.floor(diff / 86_400_000);
  if (mins  <  1)  return 'Just now';
  if (mins  < 60)  return `${mins}m ago`;
  if (hours < 24)  return `${hours}h ago`;
  if (days  <  7)  return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function StatusBadge({ link }) {
  const { rewardStatus, stamps, businessId } = link;
  const max = businessId?.maxStamps ?? 999;

  if (rewardStatus === 'redeemed') return <span className="badge badge-redeemed">✅ Redeemed</span>;
  if (rewardStatus === 'unlocked') return <span className="badge badge-ready">🎁 Reward Ready</span>;
  if (stamps >= max)               return <span className="badge badge-ready">🎁 Reward Ready</span>;
  return <span className="badge badge-collecting">🟡 Collecting</span>;
}

// ── Customer Detail Drawer ────────────────────────────────────────────────────
function CustomerDrawer({ link, business, onClose, onStamp, onRedeem }) {
  const [activities, setActivities] = useState([]);
  const [actLoading, setActLoading] = useState(true);
  const cust = link.customerId;
  const max  = business?.maxStamps ?? 10;
  const pct  = Math.min(Math.round((link.stamps / max) * 100), 100);

  useEffect(() => {
    if (!cust?._id) return;
    // Fetch activity for this customer (business-scoped endpoint)
    api.get(`/api/business/customers/${cust._id}/activity`)
      .then(({ data }) => setActivities((data.activities || []).slice(0, 10)))
      .catch(() => setActivities([]))
      .finally(() => setActLoading(false));
  }, [cust?._id]);

  return (
    <>
      <div className="customer-drawer-overlay" onClick={onClose} />
      <div className="customer-drawer" role="dialog" aria-modal="true" aria-label={`Customer: ${cust?.name}`}>
        <div className="customer-drawer-header">
          <div className="customer-drawer-title">👤 {cust?.name || 'Customer'}</div>
          <button className="modal-close" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="customer-drawer-body">
          {/* Contact info */}
          <div className="card" style={{ border: 'none', background: 'rgba(255,255,255,0.03)' }}>
            <div className="card-body" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {cust?.email && (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  📧 {cust.email}
                </div>
              )}
              {cust?.phone && (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  📱 {cust.phone}
                </div>
              )}
              <div style={{ marginTop: 4 }}>
                <StatusBadge link={{ ...link, businessId: { maxStamps: max } }} />
              </div>
            </div>
          </div>

          {/* Stamp stats */}
          <div className="drawer-stat-row">
            <div className="drawer-stat">
              <div className="drawer-stat-value">{link.stamps}</div>
              <div className="drawer-stat-label">Stamps earned</div>
            </div>
            <div className="drawer-stat">
              <div className="drawer-stat-value">{max - link.stamps > 0 ? max - link.stamps : '—'}</div>
              <div className="drawer-stat-label">
                {max - link.stamps > 0 ? 'Stamps to reward' : '🎁 Reward ready!'}
              </div>
            </div>
          </div>

          {/* Progress bar */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
              <span>Progress to reward</span>
              <span><strong style={{ color: 'var(--accent-light)' }}>{link.stamps}</strong> / {max} stamps · {pct}%</span>
            </div>
            <div className="mini-progress" style={{ height: 8 }}>
              <div className="mini-progress-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={onStamp}>
              🏷️ Add Stamp
            </button>
            {link.rewardStatus === 'unlocked' && (
              <button className="btn btn-success" style={{ flex: 1 }} onClick={onRedeem}>
                🎁 Redeem
              </button>
            )}
          </div>

          {/* Activity timeline */}
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 10 }}>
              Recent Activity
            </div>
            {actLoading ? (
              <div style={{ textAlign: 'center', padding: '16px 0' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
            ) : activities.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: '12px 0' }}>No activity yet</p>
            ) : (
              activities.map((a) => (
                <div key={a._id} className="drawer-history-item">
                  <div className="drawer-history-icon">
                    {ACTIVITY_ICONS[a.type] || '📌'}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, lineHeight: 1.4, color: 'var(--text-secondary)' }}>
                      {a.message || a.type?.replace(/_/g, ' ')}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {relTime(a.createdAt || a.timestamp)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function CustomersPage() {
  const { business } = useAuth();
  const navigate     = useNavigate();
  const [customers,     setCustomers]     = useState([]);
  const [filtered,      setFiltered]      = useState([]);
  const [search,        setSearch]        = useState('');
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState('');
  const [selectedLink,  setSelectedLink]  = useState(null);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/api/business/customers');
      setCustomers(data.customers);
      setFiltered(data.customers);
    } catch {
      setError('Failed to load customers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCustomers(); }, [fetchCustomers]);

  // Client-side search filter
  useEffect(() => {
    if (!search.trim()) { setFiltered(customers); return; }
    const q = search.toLowerCase();
    setFiltered(customers.filter((c) => {
      const cust = c.customerId;
      return (
        cust?.name?.toLowerCase().includes(q) ||
        cust?.email?.toLowerCase().includes(q) ||
        cust?.phone?.toLowerCase().includes(q)
      );
    }));
  }, [search, customers]);

  const handleOpenDrawer = (link) => setSelectedLink(link);
  const handleCloseDrawer = () => setSelectedLink(null);

  const handleStamp = () => {
    navigate('/stamps', { state: { customerId: selectedLink?.customerId?._id } });
    handleCloseDrawer();
  };
  const handleRedeem = () => {
    navigate('/stamps', { state: { customerId: selectedLink?.customerId?._id, mode: 'redeem' } });
    handleCloseDrawer();
  };

  return (
    <div>
      {/* Customer detail drawer */}
      {selectedLink && (
        <CustomerDrawer
          link={selectedLink}
          business={business}
          onClose={handleCloseDrawer}
          onStamp={handleStamp}
          onRedeem={handleRedeem}
        />
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="card-header">
          <span className="card-title">
            {customers.length} Customer{customers.length !== 1 ? 's' : ''}
          </span>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <div className="search-bar">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                placeholder="Search by name, email, phone…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                id="customer-search"
              />
            </div>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => navigate('/stamps')}
            >
              + Add Stamp
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 48, textAlign: 'center' }}>
            <div className="spinner" style={{ margin: '0 auto' }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">👥</div>
            <p className="empty-state-title">{search ? 'No results found' : 'No customers yet'}</p>
            <p className="empty-state-desc">
              {search ? 'Try a different search term.' : 'Customers will appear here once they join via your QR code.'}
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Contact</th>
                  <th>Stamps</th>
                  <th>Progress</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((link) => {
                  const cust = link.customerId;
                  const max  = business?.maxStamps ?? link.businessId?.maxStamps ?? 10;
                  const pct  = Math.min(Math.round((link.stamps / max) * 100), 100);
                  return (
                    <tr
                      key={link._id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => handleOpenDrawer(link)}
                      title={`View ${cust?.name || 'customer'} details`}
                    >
                      <td>{cust?.name || '—'}</td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>
                        {cust?.email || cust?.phone || '—'}
                      </td>
                      <td>
                        <strong style={{ color: 'var(--accent-light)' }}>{link.stamps}</strong>
                        <span style={{ color: 'var(--text-muted)' }}> / {max}</span>
                      </td>
                      <td style={{ width: 120 }}>
                        <div className="mini-progress">
                          <div className="mini-progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td><StatusBadge link={{ ...link, businessId: { maxStamps: max } }} /></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => navigate('/stamps', { state: { customerId: cust?._id, customerName: cust?.name } })}
                          >
                            🏷️ Stamp
                          </button>
                          {link.rewardStatus === 'unlocked' && (
                            <button
                              className="btn btn-success btn-sm"
                              onClick={() => navigate('/stamps', { state: { customerId: cust?._id, customerName: cust?.name, mode: 'redeem' } })}
                            >
                              🎁 Redeem
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

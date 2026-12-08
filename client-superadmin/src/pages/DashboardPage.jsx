import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

const API_BASE = import.meta.env.VITE_API_BASE_URL;

function BusinessLogo({ business }) {
  if (business.logoUrl) {
    return (
      <img
        src={`${API_BASE}${business.logoUrl}`}
        alt={`${business.name} logo`}
        className="business-logo"
        onError={(e) => { e.target.style.display = 'none'; }}
      />
    );
  }
  return (
    <div className="business-logo-placeholder" aria-hidden="true">
      {business.name.charAt(0).toUpperCase()}
    </div>
  );
}

function StampRuleCell({ business }) {
  if (business.stampRuleType === 'per_visit') {
    return (
      <span style={{ color: 'var(--accent-light)', fontSize: 13, fontWeight: 600 }}>
        1 per visit
      </span>
    );
  }
  return (
    <span style={{ color: '#818cf8', fontSize: 13, fontWeight: 600 }}>
      ₹{business.amountPerStamp?.toLocaleString('en-IN')} / stamp
    </span>
  );
}

const EditIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

const PlusIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

export default function DashboardPage() {
  const [businesses, setBusinesses] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [togglingId, setTogglingId] = useState(null);

  const fetchBusinesses = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/api/businesses');
      setBusinesses(data.businesses);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load businesses.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchBusinesses(); }, []);

  const handleToggle = async (id, currentlyActive) => {
    setTogglingId(id);
    try {
      const { data } = await api.patch(`/api/businesses/${id}/deactivate`);
      setBusinesses((prev) =>
        prev.map((b) => (b._id === id ? { ...b, isActive: data.isActive } : b))
      );
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update business status.');
    } finally {
      setTogglingId(null);
    }
  };

  const activeCount   = businesses.filter((b) => b.isActive).length;
  const inactiveCount = businesses.filter((b) => !b.isActive).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Businesses</h1>
          <p className="page-subtitle">Manage all businesses registered on the loyalty platform</p>
        </div>
        <Link to="/businesses/new" className="btn btn-primary" id="add-business-btn">
          <PlusIcon /> Add Business
        </Link>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total</span>
          <span className="stat-value">{loading ? '—' : businesses.length}</span>
          <span className="stat-sub">All registered businesses</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Active</span>
          <span className={`stat-value ${loading ? '' : 'green'}`}>{loading ? '—' : activeCount}</span>
          <span className="stat-sub">Currently operational</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Inactive</span>
          <span className={`stat-value ${loading ? '' : 'red'}`}>{loading ? '—' : inactiveCount}</span>
          <span className="stat-sub">Deactivated accounts</span>
        </div>
      </div>

      {/* Table card */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">All Businesses</span>
          {!loading && (
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {businesses.length} {businesses.length === 1 ? 'entry' : 'entries'}
            </span>
          )}
        </div>

        {loading ? (
          <div style={{ padding: 72, textAlign: 'center' }}>
            <div className="spinner" style={{ width: 32, height: 32, margin: '0 auto', borderWidth: 3 }} />
            <p style={{ color: 'var(--text-muted)', marginTop: 14, fontSize: 13 }}>Loading businesses…</p>
          </div>
        ) : error ? (
          <div className="card-body">
            <div className="alert alert-error">{error}</div>
            <button className="btn btn-secondary btn-sm" onClick={fetchBusinesses}>Retry</button>
          </div>
        ) : businesses.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🏢</div>
            <p className="empty-state-title">No businesses yet</p>
            <p className="empty-state-desc">Add your first business to get started with the loyalty platform</p>
            <Link to="/businesses/new" className="btn btn-primary" id="add-business-empty-btn">
              <PlusIcon /> Add First Business
            </Link>
          </div>
        ) : (
          <div className="table-wrapper">
            <table aria-label="Businesses table">
              <thead>
                <tr>
                  <th>Business</th>
                  <th>Stamp Rule</th>
                  <th>Max Stamps</th>
                  <th>Reward</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {businesses.map((business) => (
                  <tr
                    key={business._id}
                    style={{ opacity: business.isActive ? 1 : 0.55, transition: 'opacity 0.2s' }}
                  >
                    <td>
                      <div className="business-name-cell">
                        <BusinessLogo business={business} />
                        <div>
                          <div className="business-name">{business.name}</div>
                          <div className="business-email">{business.email}</div>
                        </div>
                      </div>
                    </td>
                    <td><StampRuleCell business={business} /></td>
                    <td>
                      <span style={{ color: 'var(--text-primary)', fontWeight: 700, fontSize: 14 }}>
                        {business.maxStamps}
                      </span>
                    </td>
                    <td style={{ maxWidth: 160 }}>
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {business.rewardName}
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        Expires in {business.rewardExpiryDays}d
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${business.isActive ? 'badge-active' : 'badge-inactive'}`}>
                        <span className="badge-dot" />
                        {business.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {new Date(business.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric', month: 'short', year: 'numeric',
                      })}
                    </td>
                    <td>
                      <div className="actions-row">
                        <Link
                          to={`/businesses/${business._id}/edit`}
                          className="btn btn-secondary btn-sm"
                          id={`edit-btn-${business._id}`}
                        >
                          <EditIcon /> Edit
                        </Link>
                        <button
                          className={`btn btn-sm ${business.isActive ? 'btn-danger' : 'btn-success'}`}
                          onClick={() => handleToggle(business._id, business.isActive)}
                          disabled={togglingId === business._id}
                          id={`toggle-btn-${business._id}`}
                          aria-label={business.isActive ? `Deactivate ${business.name}` : `Activate ${business.name}`}
                        >
                          {togglingId === business._id
                            ? <span className="spinner" style={{ borderTopColor: 'currentColor' }} />
                            : business.isActive ? '⏸ Deactivate' : '▶ Activate'
                          }
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

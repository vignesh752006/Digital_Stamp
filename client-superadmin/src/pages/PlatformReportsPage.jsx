import { useState, useEffect } from 'react';
import api from '../api';

function StatCard({ label, value, icon }) {
  return (
    <div style={{
      background: 'rgba(255,255,255,0.04)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 14,
      padding: 22,
      display: 'flex', flexDirection: 'column', gap: 6,
    }}>
      <div style={{ fontSize: 24, marginBottom: 4 }}>{icon}</div>
      <div style={{
        fontSize: 34, fontWeight: 900, letterSpacing: -1,
        background: 'linear-gradient(135deg,#7c3aed,#4f46e5)',
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        backgroundClip: 'text', lineHeight: 1,
      }}>
        {value ?? '—'}
      </div>
      <div style={{ fontSize: 13, color: '#94a3b8', fontWeight: 600 }}>{label}</div>
    </div>
  );
}

export default function PlatformReportsPage() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [search,  setSearch]  = useState('');

  useEffect(() => {
    api.get('/api/superadmin/platform-stats')
      .then(({ data }) => setData(data))
      .catch(() => setError('Failed to load platform stats.'))
      .finally(() => setLoading(false));
  }, []);

  const businesses = data?.businesses ?? [];
  const filtered = search.trim()
    ? businesses.filter((b) =>
        b.name.toLowerCase().includes(search.toLowerCase()) ||
        b.email.toLowerCase().includes(search.toLowerCase())
      )
    : businesses;

  const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 900, letterSpacing: -0.5, marginBottom: 4 }}>Platform Overview</h1>
        <p style={{ fontSize: 13, color: '#94a3b8' }}>All businesses and their loyalty program metrics.</p>
      </div>

      {error && (
        <div style={{
          background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.25)',
          color: '#f87171', padding: '11px 14px', borderRadius: 6, fontSize: 13,
        }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 40, color: '#94a3b8' }}>
          <div style={{
            width: 24, height: 24, border: '2px solid rgba(255,255,255,0.15)',
            borderTopColor: '#7c3aed', borderRadius: '50%',
            animation: 'spin 0.6s linear infinite',
          }} />
          Loading platform stats…
        </div>
      ) : data ? (
        <>
          {/* Platform totals */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
            <StatCard label="Total Businesses" value={data.totalBusinesses} icon="🏢" />
            <StatCard label="Total Customers"  value={data.totalCustomers}  icon="👥" />
            <StatCard label="Total Stamps Issued" value={data.totalStamps}  icon="🏷️" />
          </div>

          {/* Business table */}
          <div style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 14, overflow: 'hidden',
          }}>
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)',
            }}>
              <span style={{ fontSize: 15, fontWeight: 800 }}>
                {filtered.length} Business{filtered.length !== 1 ? 'es' : ''}
              </span>
              <input
                type="text"
                placeholder="Search businesses…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 8, padding: '8px 14px',
                  color: '#f1f5f9', fontSize: 13, outline: 'none',
                  width: 230, fontFamily: 'inherit',
                }}
              />
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
                <thead>
                  <tr>
                    {['Business', 'Email', 'Customers', 'Stamps Issued', 'Status', 'Joined'].map((h) => (
                      <th key={h} style={{
                        padding: '11px 16px', textAlign: 'left',
                        fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                        letterSpacing: '0.7px', color: '#475569',
                        borderBottom: '1px solid rgba(255,255,255,0.06)',
                      }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((biz) => (
                    <tr key={biz._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ padding: '13px 16px', fontWeight: 700, color: '#f1f5f9' }}>{biz.name}</td>
                      <td style={{ padding: '13px 16px', color: '#94a3b8' }}>{biz.email}</td>
                      <td style={{ padding: '13px 16px', color: '#a78bfa', fontWeight: 800 }}>{biz.customerCount}</td>
                      <td style={{ padding: '13px 16px', color: '#60a5fa', fontWeight: 800 }}>{biz.totalStamps}</td>
                      <td style={{ padding: '13px 16px' }}>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                          padding: '3px 10px', borderRadius: 100,
                          fontSize: 11.5, fontWeight: 700,
                          background: biz.isActive ? 'rgba(16,185,129,0.1)' : 'rgba(248,113,113,0.1)',
                          color: biz.isActive ? '#10b981' : '#f87171',
                        }}>
                          {biz.isActive ? '✅ Active' : '❌ Inactive'}
                        </span>
                      </td>
                      <td style={{ padding: '13px 16px', color: '#94a3b8' }}>{fmtDate(biz.createdAt)}</td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ padding: 40, textAlign: 'center', color: '#475569' }}>
                        No businesses match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

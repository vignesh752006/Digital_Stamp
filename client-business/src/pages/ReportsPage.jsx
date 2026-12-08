import { useState, useEffect, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell,
} from 'recharts';
import { getToken } from '../api';
import api from '../api';

const API_BASE = import.meta.env.VITE_API_BASE_URL;

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

function defaultRange() {
  const to   = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 29);
  return { from: isoDate(from), to: isoDate(to) };
}

// ── Stat chip ─────────────────────────────────────────────────────────────────
function StatChip({ label, value, icon, color }) {
  return (
    <div className="stat-card" style={{ '--stat-accent': color }}>
      <div className="stat-card-icon">{icon}</div>
      <div className="stat-card-value" style={{ fontSize: 28 }}>{value ?? '—'}</div>
      <div className="stat-card-label">{label}</div>
    </div>
  );
}

// ── Custom tooltip ────────────────────────────────────────────────────────────
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: '#1a2035', border: '1px solid rgba(255,255,255,0.12)',
      borderRadius: 8, padding: '10px 14px', fontSize: 13,
    }}>
      <p style={{ color: 'var(--text-muted)', margin: '0 0 4px' }}>{label}</p>
      <p style={{ color: 'var(--accent-light)', fontWeight: 800, margin: 0 }}>
        {payload[0].value} stamp{payload[0].value !== 1 ? 's' : ''}
      </p>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function ReportsPage() {
  const [range,    setRange]    = useState(defaultRange());
  const [summary,  setSummary]  = useState(null);
  const [daily,    setDaily]    = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');
  const [exporting, setExporting] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = `from=${range.from}&to=${range.to}`;
      const [summaryRes, dailyRes] = await Promise.all([
        api.get(`/api/business/reports/summary?${params}`),
        api.get(`/api/business/reports/daily?${params}`),
      ]);
      setSummary(summaryRes.data);
      setDaily(dailyRes.data.daily);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load report data.');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── CSV download (server-side, streaming) ─────────────────────────────────
  const handleExport = async () => {
    setExporting(true);
    try {
      const params = `from=${range.from}&to=${range.to}`;
      const res = await fetch(
        `${API_BASE}/api/business/reports/export?${params}`,
        { headers: { Authorization: `Bearer ${getToken()}` } }
      );
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `stamp-card-customers-${range.from}-to-${range.to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('CSV export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  // Determine max value for bar chart Y axis
  const maxStamps = Math.max(...daily.map((d) => d.stamps), 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* ── Date range filter ── */}
      <div className="card">
        <div className="card-body" style={{ display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="report-from">From</label>
            <input
              id="report-from"
              type="date"
              className="form-input"
              value={range.from}
              max={range.to}
              onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
              style={{ width: 170 }}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="report-to">To</label>
            <input
              id="report-to"
              type="date"
              className="form-input"
              value={range.to}
              min={range.from}
              max={isoDate(new Date())}
              onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
              style={{ width: 170 }}
            />
          </div>

          {/* Presets */}
          {[
            { label: 'Last 7 days',  days: 6  },
            { label: 'Last 30 days', days: 29 },
            { label: 'Last 90 days', days: 89 },
          ].map(({ label, days }) => (
            <button
              key={days}
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const to = new Date();
                const from = new Date();
                from.setDate(from.getDate() - days);
                setRange({ from: isoDate(from), to: isoDate(to) });
              }}
            >
              {label}
            </button>
          ))}

          <button className="btn btn-primary btn-sm" onClick={fetchData} disabled={loading}>
            {loading ? <span className="spinner" /> : '🔄'} Apply
          </button>

          <div style={{ marginLeft: 'auto' }}>
            <button
              id="btn-export-csv"
              className="btn btn-secondary"
              onClick={handleExport}
              disabled={exporting}
            >
              {exporting ? <span className="spinner" /> : '⬇️'} Download CSV
            </button>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-screen" style={{ height: 200 }}>
          <div className="spinner spinner-lg" />
        </div>
      ) : summary ? (
        <>
          {/* ── Summary stat chips ── */}
          <div className="stats-grid">
            <StatChip
              label="Customers Stamped (ever)"
              value={summary.customersStamped}
              icon="👥"
              color="rgba(124,58,237,0.15)"
            />
            <StatChip
              label="Stamps in Range"
              value={summary.stampsInRange}
              icon="🏷️"
              color="rgba(96,165,250,0.15)"
            />
            <StatChip
              label="Rewards Unlocked"
              value={summary.rewardsUnlockedInRange}
              icon="🎁"
              color="rgba(16,185,129,0.15)"
            />
            <StatChip
              label="Rewards Redeemed"
              value={summary.rewardsRedeemedInRange}
              icon="✅"
              color="rgba(251,191,36,0.15)"
            />
          </div>

          {/* ── Chart ── */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">
                📊 Stamps per Day
                <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 400, marginLeft: 8 }}>
                  {fmtDate(range.from)} – {fmtDate(range.to)}
                </span>
              </span>
            </div>
            <div className="card-body" style={{ paddingTop: 8 }}>
              {daily.every((d) => d.stamps === 0) ? (
                <div className="empty-state" style={{ padding: '36px 0' }}>
                  <div className="empty-state-icon">📊</div>
                  <p className="empty-state-title">No stamp data in this range</p>
                  <p className="empty-state-desc">Try a wider date range.</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart
                    data={daily}
                    margin={{ top: 4, right: 12, left: -8, bottom: 0 }}
                    barCategoryGap="30%"
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255,255,255,0.06)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(v) => {
                        // Only label every Nth tick to avoid crowding
                        const d = new Date(v + 'T00:00:00');
                        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
                      }}
                      tick={{ fill: '#475569', fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                      interval={Math.max(0, Math.floor(daily.length / 8) - 1)}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#475569', fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                    <Bar dataKey="stamps" radius={[4, 4, 0, 0]}>
                      {daily.map((entry, i) => (
                        <Cell
                          key={i}
                          fill={entry.stamps > 0 ? 'url(#stampGradient)' : 'rgba(255,255,255,0.06)'}
                        />
                      ))}
                    </Bar>
                    <defs>
                      <linearGradient id="stampGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%"   stopColor="#a78bfa" />
                        <stop offset="100%" stopColor="#7c3aed" />
                      </linearGradient>
                    </defs>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* ── Context note ── */}
          <div className="alert alert-info" style={{ marginBottom: 0 }}>
            📌 <strong>Customers Stamped</strong> counts <em>distinct</em> customers who have received at least 1 stamp (all time). Other metrics are filtered by the selected date range.
          </div>
        </>
      ) : null}
    </div>
  );
}

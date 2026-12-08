import { useState, useEffect, useCallback } from 'react';
import { useToast } from '../components/DashboardLayout';
import api from '../api';

// ── Add/Edit Staff Modal ──────────────────────────────────────────────────────
function StaffModal({ member, onClose, onSaved }) {
  const toast     = useToast();
  const isEdit    = !!member;
  const [name,    setName]    = useState(member?.name || '');
  const [pin,     setPin]     = useState('');
  const [confirm, setConfirm] = useState('');
  const [role,    setRole]    = useState(member?.role || 'staff');
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isEdit && !pin) { setError('PIN is required for new staff.'); return; }
    if (pin && !/^\d{4}$/.test(pin)) { setError('PIN must be exactly 4 digits.'); return; }
    if (pin && pin !== confirm)       { setError('PINs do not match.'); return; }

    setLoading(true);
    try {
      const payload = { name: name.trim(), role };
      if (pin) payload.pin = pin;

      if (isEdit) {
        await api.put(`/api/business/staff/${member._id}`, payload);
        toast('Staff member updated.');
      } else {
        await api.post('/api/business/staff', payload);
        toast('Staff member added.');
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save staff member.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="staff-modal-title">
        <div className="modal-header">
          <span className="modal-title" id="staff-modal-title">
            {isEdit ? '✏️ Edit Staff Member' : '➕ Add Staff Member'}
          </span>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {error && <div className="alert alert-error">{error}</div>}

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="staff-name">Full Name</label>
              <input
                id="staff-name"
                type="text"
                className="form-input"
                placeholder="Staff member name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="staff-role">Role</label>
              <select
                id="staff-role"
                className="form-input"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="staff">Staff</option>
                <option value="manager">Manager</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="staff-pin">
                4-digit PIN {isEdit && <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(leave blank to keep current)</span>}
              </label>
              <input
                id="staff-pin"
                type="password"
                inputMode="numeric"
                className="form-input"
                placeholder="e.g. 1234"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                maxLength={4}
                required={!isEdit}
                autoComplete="new-password"
              />
              <span className="form-hint">PIN is hashed — it cannot be viewed after saving.</span>
            </div>

            {pin && (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="staff-pin-confirm">Confirm PIN</label>
                <input
                  id="staff-pin-confirm"
                  type="password"
                  inputMode="numeric"
                  className={`form-input ${pin && confirm && pin !== confirm ? 'error' : ''}`}
                  placeholder="Repeat the PIN"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  maxLength={4}
                />
                {pin && confirm && pin !== confirm && <span className="form-error">PINs do not match</span>}
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || !name.trim() || (pin && pin !== confirm)}
            >
              {loading ? <><span className="spinner" /> Saving…</> : (isEdit ? 'Save Changes' : 'Add Staff')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Staff Audit Modal ─────────────────────────────────────────────────────────
function AuditModal({ member, onClose }) {
  const [logs,    setLogs]    = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [page,    setPage]    = useState(1);
  const [total,   setTotal]   = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchLogs = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const { data } = await api.get(`/api/business/staff/${member._id}/logs?page=${p}&limit=25`);
      setLogs(data.logs);
      setSummary(data.staff);
      setTotal(data.total);
      setTotalPages(data.totalPages);
      setPage(data.page);
    } catch {
      setError('Failed to load audit log.');
    } finally {
      setLoading(false);
    }
  }, [member._id]);

  useEffect(() => { fetchLogs(1); }, [fetchLogs]);

  const fmt = (d) => new Date(d).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  const totalStamps = logs.reduce((s, l) => s + l.stampsAdded, 0);

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" style={{ maxWidth: 680 }}>
        <div className="modal-header">
          <div>
            <div className="modal-title">📊 Audit — {member.name}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              {member.role} · {total} transaction{total !== 1 ? 's' : ''} total
            </div>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="modal-body" style={{ padding: 0 }}>
          {/* Summary bar */}
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 1, background: 'var(--border)', borderBottom: '1px solid var(--border)',
          }}>
            {[
              { label: 'Total Stamps Given', value: total > 0 ? logs.reduce((s, l) => s + l.stampsAdded, 0) + (page > 1 ? '…' : '') : 0, icon: '🏷️' },
              { label: 'Transactions',       value: total,                                                                                  icon: '🔢' },
              { label: 'Showing Page',       value: `${page} / ${totalPages}`,                                                             icon: '📄' },
            ].map((s) => (
              <div key={s.label} style={{ background: '#f8fafc', padding: '14px 18px', textAlign: 'center' }}>
                <div style={{ fontSize: 20, marginBottom: 4 }}>{s.icon}</div>
                <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--accent)' }}>{s.value}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{s.label}</div>
              </div>
            ))}
          </div>

          {loading ? (
            <div style={{ padding: 48, textAlign: 'center' }}>
              <div className="spinner" style={{ margin: '0 auto', borderColor: '#bfdbfe', borderTopColor: 'var(--accent)', width: 28, height: 28, borderWidth: 3 }} />
            </div>
          ) : error ? (
            <div className="alert alert-error" style={{ margin: 16 }}>{error}</div>
          ) : logs.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📭</div>
              <p className="empty-state-title">No stamps given yet</p>
              <p className="empty-state-desc">{member.name} hasn't issued any stamps.</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto', maxHeight: 380, overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Date &amp; Time</th>
                    <th>Customer</th>
                    <th>Email</th>
                    <th style={{ textAlign: 'center' }}>Stamps Given</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log, i) => (
                    <tr key={log._id}>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                        {(page - 1) * 25 + i + 1}
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{fmt(log.timestamp)}</td>
                      <td style={{ fontWeight: 700 }}>
                        {log.customerId?.name || <span style={{ color: 'var(--text-muted)' }}>—</span>}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {log.customerId?.email || '—'}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          background: '#dbeafe', color: 'var(--accent)',
                          borderRadius: 100, padding: '3px 10px',
                          fontSize: 13, fontWeight: 800,
                        }}>
                          +{log.stampsAdded} 🏷️
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {total > 0 && `${total} transaction${total !== 1 ? 's' : ''} found`}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => fetchLogs(page - 1)}
              disabled={page <= 1 || loading}
            >
              ← Prev
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => fetchLogs(page + 1)}
              disabled={page >= totalPages || loading}
            >
              Next →
            </button>
            <button className="btn btn-primary btn-sm" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function StaffPage() {
  const toast = useToast();
  const [staff,   setStaff]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [modal,   setModal]   = useState(null);   // null | 'add' | staff-object-for-edit
  const [auditMember, setAuditMember] = useState(null); // staff object to audit

  const fetchStaff = useCallback(async () => {
    try {
      const { data } = await api.get('/api/business/staff');
      setStaff(data.staff);
    } catch {
      setError('Failed to load staff.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchStaff(); }, [fetchStaff]);

  const handleToggle = async (member) => {
    try {
      await api.patch(`/api/business/staff/${member._id}/toggle`);
      toast(`${member.name} ${member.isActive ? 'deactivated' : 'activated'}.`);
      fetchStaff();
    } catch {
      toast('Failed to update staff status.', 'error');
    }
  };

  const formatDate = (d) => new Date(d).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });

  return (
    <div>
      {error && <div className="alert alert-error">{error}</div>}

      {/* Add/Edit Modal */}
      {modal !== null && (
        <StaffModal
          member={modal === 'add' ? null : modal}
          onClose={() => setModal(null)}
          onSaved={fetchStaff}
        />
      )}

      {/* Audit Modal */}
      {auditMember && (
        <AuditModal
          member={auditMember}
          onClose={() => setAuditMember(null)}
        />
      )}

      <div className="card">
        <div className="card-header">
          <span className="card-title">{staff.length} Staff Member{staff.length !== 1 ? 's' : ''}</span>
          <button
            id="btn-add-staff"
            className="btn btn-primary btn-sm"
            onClick={() => setModal('add')}
          >
            + Add Staff
          </button>
        </div>

        {loading ? (
          <div style={{ padding: 48, textAlign: 'center' }}>
            <div className="spinner" style={{ margin: '0 auto' }} />
          </div>
        ) : staff.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">👤</div>
            <p className="empty-state-title">No staff members yet</p>
            <p className="empty-state-desc">Add staff members so they can add stamps using their personal PIN.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>PIN</th>
                  <th>Added</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((member) => (
                  <tr key={member._id}>
                    <td>{member.name}</td>
                    <td style={{ textTransform: 'capitalize' }}>{member.role}</td>
                    <td style={{ fontFamily: 'monospace', color: 'var(--text-muted)', letterSpacing: 3 }}>••••</td>
                    <td>{formatDate(member.createdAt)}</td>
                    <td>
                      {member.isActive
                        ? <span className="badge badge-ready">Active</span>
                        : <span className="badge badge-inactive">Inactive</span>}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => setAuditMember(member)}
                          title="View stamp audit log for this staff member"
                        >
                          📊 Audit
                        </button>
                        <button className="btn btn-secondary btn-sm" onClick={() => setModal(member)}>
                          ✏️ Edit
                        </button>
                        <button
                          className={`btn btn-sm ${member.isActive ? 'btn-danger' : 'btn-success'}`}
                          onClick={() => handleToggle(member)}
                        >
                          {member.isActive ? 'Deactivate' : 'Activate'}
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

      {/* Security note */}
      <div className="alert alert-info" style={{ marginTop: 16, marginBottom: 0 }}>
        🔐 PINs are individually hashed with bcrypt and cannot be retrieved after saving. Click <strong>📊 Audit</strong> on any staff member to see a full stamp-by-stamp audit trail — who they stamped, how many stamps, and exactly when.
      </div>
    </div>
  );
}

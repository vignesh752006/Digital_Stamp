import { useState, useEffect, useCallback } from 'react';
import { useToast } from '../components/DashboardLayout';
import api from '../api';

function timeAgo(dateStr) {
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

const TYPE_META = {
  reward_unlocked: { icon: '🎁', color: 'var(--success)', bg: 'var(--success-bg)' },
  new_customer:    { icon: '👋', color: 'var(--info)',    bg: 'var(--info-bg)'    },
  general:         { icon: '📌', color: 'var(--text-muted)', bg: 'var(--bg-card)' },
};

export default function NotificationsPage() {
  const toast = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount,   setUnreadCount]   = useState(0);
  const [loading,       setLoading]       = useState(true);
  const [marking,       setMarking]       = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/api/business/notifications');
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      /* silently ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  const markAllRead = async () => {
    if (!unreadCount) return;
    setMarking(true);
    try {
      await api.patch('/api/business/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast('All notifications marked as read.');
    } catch {
      toast('Failed to mark as read.', 'error');
    } finally {
      setMarking(false);
    }
  };

  const markOneRead = async (id) => {
    try {
      await api.patch(`/api/business/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => n._id === id ? { ...n, isRead: true } : n)
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch { /* ignore */ }
  };

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="card-title">🔔 Notifications</span>
            {unreadCount > 0 && (
              <span style={{
                background: 'var(--accent-gradient)', color: 'white',
                fontSize: 11, fontWeight: 800,
                padding: '2px 8px', borderRadius: 100,
              }}>
                {unreadCount} new
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={markAllRead}
              disabled={marking}
            >
              {marking ? <span className="spinner" /> : '✓'} Mark all read
            </button>
          )}
        </div>

        {loading ? (
          <div style={{ padding: 48, textAlign: 'center' }}>
            <div className="spinner" style={{ margin: '0 auto' }} />
          </div>
        ) : notifications.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🔔</div>
            <p className="empty-state-title">No notifications yet</p>
            <p className="empty-state-desc">
              You'll be notified here (and by email) whenever a customer unlocks a reward.
            </p>
          </div>
        ) : (
          <div>
            {notifications.map((notif) => {
              const meta = TYPE_META[notif.type] || TYPE_META.general;
              return (
                <div
                  key={notif._id}
                  style={{
                    display: 'flex', gap: 14, padding: '16px 20px',
                    borderBottom: '1px solid rgba(255,255,255,0.04)',
                    background: notif.isRead ? 'transparent' : 'rgba(124,58,237,0.04)',
                    transition: 'background 0.2s',
                    cursor: notif.isRead ? 'default' : 'pointer',
                  }}
                  onClick={() => !notif.isRead && markOneRead(notif._id)}
                >
                  {/* Icon */}
                  <div style={{
                    width: 40, height: 40, borderRadius: 10, flexShrink: 0,
                    background: meta.bg,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 18,
                  }}>
                    {meta.icon}
                  </div>

                  {/* Content */}
                  <div style={{ flex: 1 }}>
                    <div style={{
                      display: 'flex', justifyContent: 'space-between',
                      alignItems: 'flex-start', gap: 8, marginBottom: 4,
                    }}>
                      <p style={{
                        fontSize: 14, fontWeight: 700,
                        color: notif.isRead ? 'var(--text-secondary)' : 'var(--text-primary)',
                        margin: 0,
                      }}>
                        {notif.title}
                      </p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {timeAgo(notif.createdAt)}
                        </span>
                        {!notif.isRead && (
                          <div style={{
                            width: 8, height: 8, borderRadius: '50%',
                            background: 'var(--accent)', flexShrink: 0,
                          }} />
                        )}
                      </div>
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '0 0 8px', lineHeight: 1.5 }}>
                      {notif.message}
                    </p>

                    {/* Reward unlock metadata */}
                    {notif.type === 'reward_unlocked' && notif.metadata && (
                      <div style={{
                        display: 'flex', gap: 16, flexWrap: 'wrap',
                        padding: '8px 12px',
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid var(--border)',
                        borderRadius: 8, fontSize: 12,
                      }}>
                        {notif.metadata.customerContact && (
                          <span style={{ color: 'var(--text-secondary)' }}>
                            📧 {notif.metadata.customerContact}
                          </span>
                        )}
                        {notif.metadata.redemptionCode && (
                          <span style={{ fontFamily: 'monospace', color: 'var(--success)', fontWeight: 800, letterSpacing: 2 }}>
                            Code: {notif.metadata.redemptionCode}
                          </span>
                        )}
                        {notif.metadata.staffName && (
                          <span style={{ color: 'var(--text-muted)' }}>
                            by {notif.metadata.staffName}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Email config hint */}
      <div className="alert alert-info" style={{ marginTop: 16, marginBottom: 0 }}>
        📧 Email notifications are sent to <strong>{' '}</strong> when a reward is unlocked.
        Configure <code>EMAIL_HOST</code>, <code>EMAIL_USER</code>, and <code>EMAIL_PASS</code> in your server <code>.env</code> to enable email delivery.
      </div>
    </div>
  );
}

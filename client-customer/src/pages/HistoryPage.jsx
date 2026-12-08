import { useState, useEffect } from 'react';
import api from '../api';

const ICON_MAP = {
  stamp:               { icon: '🏷️', cls: 'stamp'   },
  reward_unlocked:     { icon: '🎁', cls: 'reward'  },
  redeemed:            { icon: '✅', cls: 'redeem'  },
  customer_registered: { icon: '👋', cls: 'join'    },
};

function relativeTime(dateStr) {
  const diff  = Date.now() - new Date(dateStr).getTime();
  const mins  = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  if (mins  <  1)  return 'Just now';
  if (mins  < 60)  return `${mins}m ago`;
  if (hours < 24)  return `${hours}h ago`;
  return new Date(dateStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function getDateLabel(dateStr) {
  const d    = new Date(dateStr);
  const now  = new Date();
  const diff = Math.floor((now.setHours(0,0,0,0) - d.setHours(0,0,0,0)) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7)   return `${diff} days ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function groupByDate(activities) {
  const groups = [];
  let lastLabel = null;
  for (const a of activities) {
    const label = getDateLabel(a.timestamp || a.createdAt);
    if (label !== lastLabel) {
      groups.push({ label, items: [] });
      lastLabel = label;
    }
    groups[groups.length - 1].items.push(a);
  }
  return groups;
}

function TimelineItem({ activity }) {
  const { icon, cls } = ICON_MAP[activity.type] || { icon: '📌', cls: 'default' };
  return (
    <div className="timeline-item">
      <div className={`timeline-icon ${cls}`} aria-hidden="true">{icon}</div>
      <div className="timeline-content">
        <p className="timeline-message">
          {activity.message || activity.type.replace(/_/g, ' ')}
        </p>
        <p className="timeline-time">{relativeTime(activity.timestamp || activity.createdAt)}</p>
      </div>
    </div>
  );
}

export default function HistoryPage() {
  const [links,         setLinks]        = useState([]);
  const [selectedBizId, setSelectedBizId] = useState(null);
  const [activities,    setActivities]   = useState([]);
  const [loading,       setLoading]      = useState(true);
  const [actLoading,    setActLoading]   = useState(false);
  const [error,         setError]        = useState('');

  // Fetch linked businesses
  useEffect(() => {
    api.get('/api/customer/me/businesses')
      .then(({ data }) => {
        setLinks(data.links);
        if (data.links.length > 0) {
          setSelectedBizId(data.links[0].businessId._id);
        }
      })
      .catch(() => setError('Failed to load businesses.'))
      .finally(() => setLoading(false));
  }, []);

  // Fetch activity when selected business changes
  useEffect(() => {
    if (!selectedBizId) return;
    setActLoading(true);
    setActivities([]);
    api.get(`/api/customer/me/activity/${selectedBizId}`)
      .then(({ data }) => setActivities(data.activities))
      .catch(() => setError('Failed to load activity history.'))
      .finally(() => setActLoading(false));
  }, [selectedBizId]);

  const dateGroups = groupByDate(activities);

  return (
    <div className="animate-in">
      <div className="page-header">
        <h1 className="page-title">History</h1>
        <p className="page-subtitle">Your stamp & reward activity</p>
      </div>

      {/* Business selector — only shown if linked to multiple */}
      {!loading && links.length > 1 && (
        <div className="switcher-row" style={{ paddingTop: 12 }}>
          {links.map((link) => (
            <button
              key={link._id}
              className={`switcher-chip ${link.businessId._id === selectedBizId ? 'active' : ''}`}
              onClick={() => setSelectedBizId(link.businessId._id)}
            >
              {link.businessId.name}
            </button>
          ))}
        </div>
      )}

      {loading || actLoading ? (
        <div style={{ padding: '52px 0', textAlign: 'center' }}>
          <div className="spinner" style={{ margin: '0 auto' }} />
        </div>
      ) : error ? (
        <div className="alert alert-error" style={{ margin: '16px 16px' }}>{error}</div>
      ) : activities.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📋</div>
          <p className="empty-state-title">No activity yet</p>
          <p className="empty-state-desc">
            Visit the business to start collecting stamps — your activity will appear here.
          </p>
        </div>
      ) : (
        <div style={{ paddingTop: 8, paddingBottom: 16 }}>
          {dateGroups.map((group) => (
            <div key={group.label}>
              <div className="timeline-date-group">
                <div className="timeline-date-label">{group.label}</div>
              </div>
              <div className="timeline">
                {group.items.map((a) => (
                  <TimelineItem key={a._id} activity={a} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

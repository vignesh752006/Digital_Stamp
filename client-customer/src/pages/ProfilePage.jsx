import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';

export default function ProfilePage() {
  const { firebaseUser, customer, logout } = useAuth();
  const navigate = useNavigate();

  const [links,      setLinks]      = useState([]);
  const [logoutBusy, setLogoutBusy] = useState(false);

  useEffect(() => {
    api.get('/api/customer/me/businesses')
      .then(({ data }) => setLinks(data.links))
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    setLogoutBusy(true);
    try {
      await logout();
      navigate('/auth');
    } catch {
      setLogoutBusy(false);
    }
  };

  const displayName = customer?.name || firebaseUser?.displayName || 'Customer';
  const email       = customer?.email || firebaseUser?.email || '';
  const initial     = displayName.charAt(0).toUpperCase();

  const totalStamps     = links.reduce((s, l) => s + (l.stamps || 0), 0);
  const unlockedRewards = links.filter((l) => l.rewardStatus === 'unlocked').length;

  return (
    <div className="animate-in">
      {/* Avatar + name */}
      <div style={{ padding: '28px 16px 16px', textAlign: 'center' }}>
        <div className="profile-avatar">{initial}</div>
        <p className="profile-name">{displayName}</p>
        <p className="profile-email">{email}</p>
      </div>

      {/* Stats */}
      <div className="stats-row">
        <div className="stat-chip">
          <div className="stat-chip-value">{links.length}</div>
          <div className="stat-chip-label">Cards</div>
        </div>
        <div className="stat-chip">
          <div className="stat-chip-value">{totalStamps}</div>
          <div className="stat-chip-label">Stamps</div>
        </div>
        <div className="stat-chip">
          <div className="stat-chip-value">{unlockedRewards}</div>
          <div className="stat-chip-label">Rewards</div>
        </div>
      </div>

      {/* Linked businesses */}
      {links.length > 0 && (
        <div style={{ padding: '4px 16px 16px' }}>
          <div className="section-card">
            <p className="section-title">My Loyalty Cards</p>
            {links.map((link) => {
              const biz = link.businessId;
              const statusIcon =
                link.rewardStatus === 'unlocked' ? '🎁' :
                link.rewardStatus === 'redeemed' ? '✅' : null;
              return (
                <div key={link._id} className="list-item">
                  <div className="list-item-icon">🏢</div>
                  <div className="list-item-content">
                    <div className="list-item-title">{biz.name}</div>
                    <div className="list-item-subtitle">
                      {link.stamps} / {biz.maxStamps} stamps
                      {link.rewardStatus === 'unlocked' && ' · Reward ready!'}
                    </div>
                  </div>
                  <div className="list-item-right">
                    {statusIcon || `${link.stamps}/${biz.maxStamps}`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sign out */}
      <div style={{ padding: '0 16px 40px' }}>
        <button
          id="btn-signout"
          className="btn btn-secondary"
          onClick={handleLogout}
          disabled={logoutBusy}
        >
          {logoutBusy ? <span className="spinner" /> : '🚪'}
          {logoutBusy ? 'Signing out…' : 'Sign Out'}
        </button>
      </div>
    </div>
  );
}

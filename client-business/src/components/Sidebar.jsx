import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState, useEffect } from 'react';
import api from '../api';

const NAV_ITEMS = [
  { to: '/',               end: true,  icon: '📊', label: 'Dashboard'     },
  { to: '/customers',      end: false, icon: '👥', label: 'Customers'     },
  { to: '/stamps',         end: false, icon: '🏷️', label: 'Stamps'        },
  { to: '/staff',          end: false, icon: '👤', label: 'Staff'         },
  { to: '/reports',        end: false, icon: '📈', label: 'Reports'       },
  { to: '/notifications',  end: false, icon: '🔔', label: 'Notifications' },
  { to: '/settings',       end: false, icon: '⚙️', label: 'Settings'      },
];

export default function Sidebar({ isOpen = false, onClose, onUnreadChange }) {
  const { business, logout } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);

  // Poll unread notification count every 30 s
  useEffect(() => {
    const fetchUnread = () => {
      api.get('/api/business/notifications')
        .then(({ data }) => {
          const count = data.unreadCount || 0;
          setUnread(count);
          onUnreadChange?.(count);
        })
        .catch(() => {});
    };
    fetchUnread();
    const id = setInterval(fetchUnread, 30_000);
    return () => clearInterval(id);
  }, [onUnreadChange]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleNavClick = () => {
    // Close sidebar on mobile after navigation
    onClose?.();
  };

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
      {/* Mobile close button */}
      <button
        className="modal-close"
        onClick={onClose}
        aria-label="Close menu"
        style={{
          position: 'absolute', top: 14, right: 14,
          display: 'none', // shown via CSS on mobile if needed
        }}
      />

      <div className="sidebar-brand">
        <div className="sidebar-brand-icon">🏷️</div>
        <span className="sidebar-brand-name">StampCard</span>
      </div>

      {business && (
        <>
          <div className="sidebar-biz-name">Business</div>
          <div className="sidebar-biz-value" title={business.name}>{business.name}</div>
        </>
      )}

      <nav className="sidebar-nav">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            id={`nav-${item.label.toLowerCase().replace(/ /g, '-')}`}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={handleNavClick}
          >
            <span className="nav-link-icon">{item.icon}</span>
            {item.label}
            {/* Unread badge on notifications link */}
            {item.to === '/notifications' && unread > 0 && (
              <span style={{
                marginLeft: 'auto',
                background: 'var(--accent-gradient)',
                color: 'white',
                fontSize: 10, fontWeight: 900,
                padding: '1px 6px', borderRadius: 100,
                minWidth: 18, textAlign: 'center',
              }}>
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button className="sidebar-logout" onClick={handleLogout} id="btn-logout">
          <span className="nav-link-icon">🚪</span>
          Logout
        </button>
      </div>
    </aside>
  );
}

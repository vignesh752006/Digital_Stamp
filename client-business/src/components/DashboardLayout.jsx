import { useState, useCallback, useRef } from 'react';
import { Outlet, useLocation, NavLink, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const PAGE_META = {
  '/':               { title: 'Dashboard',      sub: 'Overview of your loyalty program'         },
  '/customers':      { title: 'Customers',       sub: 'All customers linked to your business'    },
  '/stamps':         { title: 'Stamps',          sub: 'Add stamps and redeem rewards'             },
  '/staff':          { title: 'Staff',           sub: 'Manage staff members and PINs'             },
  '/reports':        { title: 'Reports',         sub: 'Metrics and CSV export for your program'  },
  '/notifications':  { title: 'Notifications',   sub: 'Recent reward unlock alerts'              },
  '/settings':       { title: 'Settings',        sub: 'Configure your loyalty program'           },
};

const MOBILE_NAV = [
  { to: '/',              end: true,  icon: '📊', label: 'Home'    },
  { to: '/customers',     end: false, icon: '👥', label: 'Customers' },
  { to: '/stamps',        end: false, icon: '🏷️', label: 'Stamps'  },
  { to: '/reports',       end: false, icon: '📈', label: 'Reports'  },
  { to: '/settings',      end: false, icon: '⚙️', label: 'Settings' },
];

// Simple toast provider — passed via context prop drilling for simplicity
import { createContext, useContext } from 'react';
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

export default function DashboardLayout() {
  const { pathname } = useLocation();
  const meta = PAGE_META[pathname] || { title: 'Dashboard', sub: '' };
  const [toasts,       setToasts]       = useState([]);
  const [sidebarOpen,  setSidebarOpen]  = useState(false);
  const [unread,       setUnread]       = useState(0);
  const timerMap = useRef({});

  const addToast = useCallback((message, type = 'success') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    timerMap.current[id] = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  return (
    <ToastCtx.Provider value={addToast}>
      <div className="dashboard-layout">
        {/* Mobile sidebar overlay */}
        {sidebarOpen && (
          <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />
        )}

        {/* Sidebar — passes open state for mobile */}
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onUnreadChange={setUnread}
        />

        <div className="main-content">
          {/* Top bar */}
          <div className="page-topbar">
            {/* Hamburger — shown only on mobile via CSS */}
            <button
              className="topbar-hamburger"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              ☰
            </button>
            <div>
              <div className="page-topbar-title">{meta.title}</div>
              {meta.sub && <div className="page-topbar-sub">{meta.sub}</div>}
            </div>
          </div>

          {/* Page content */}
          <div className="page-body">
            <Outlet />
          </div>
        </div>

        {/* Mobile bottom nav */}
        <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
          {MOBILE_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `mobile-nav-tab ${isActive ? 'active' : ''}`}
            >
              <span className="mobile-nav-tab-icon">{item.icon}</span>
              {item.label}
              {item.to === '/notifications' && unread > 0 && (
                <span className="unread-dot" aria-label={`${unread} unread`} />
              )}
            </NavLink>
          ))}
        </nav>

        {/* Toast container */}
        <div className="toast-container" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.type}`}>
              <span>{t.type === 'success' ? '✅' : '❌'}</span>
              {t.message}
            </div>
          ))}
        </div>
      </div>
    </ToastCtx.Provider>
  );
}

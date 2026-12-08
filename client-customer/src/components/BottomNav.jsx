import { NavLink } from 'react-router-dom';

const TABS = [
  { to: '/',        end: true,  icon: '🎴', label: 'Card'    },
  { to: '/history', end: false, icon: '📋', label: 'History' },
  { to: '/profile', end: false, icon: '👤', label: 'Profile' },
];

export default function BottomNav() {
  return (
    <nav className="bottom-nav" role="navigation" aria-label="Main navigation">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          id={`nav-${tab.label.toLowerCase()}`}
          className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}
        >
          <span className="nav-tab-icon" aria-hidden="true">{tab.icon}</span>
          <span className="nav-tab-label">{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  PlusCircle,
  Calendar,
  BarChart3,
  Settings,
  LogOut,
  Zap,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/tasks', label: 'My Tasks', icon: CheckSquare, end: true },
  { to: '/add-task', label: 'Add Task', icon: PlusCircle },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/profile', label: 'Profile & Settings', icon: Settings },
];

const getInitials = (name = 'TaskFlow') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'TF';

function Sidebar({ isOpen, onClose }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    onClose?.();
    navigate('/login', { replace: true });
  };

  return (
    <>
      <div
        className={`sidebar-overlay ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`sidebar ${isOpen ? 'open' : ''}`}
        aria-label="Main navigation"
      >
        <div className="sidebar-brand">
          <NavLink to="/dashboard" className="brand-logo" onClick={onClose}>
            <span className="brand-icon">
              <Zap size={17} />
            </span>
            <span className="brand-text">TaskFlow</span>
          </NavLink>
          <button
            type="button"
            className="btn btn-ghost btn-sm sidebar-close-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? 'active' : ''}`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <NavLink
            to="/profile"
            onClick={onClose}
            className="sidebar-user"
            style={{ textDecoration: 'none' }}
          >
            <div className="user-avatar" style={{ overflow: 'hidden' }}>
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name || 'User avatar'}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                getInitials(user?.name)
              )}
            </div>
            <div className="user-meta">
              <div className="user-name">{user?.name || 'Workspace User'}</div>
              <div className="user-email">
                {user?.email || 'Obsidian Workspace'}
              </div>
            </div>
          </NavLink>

          <button
            type="button"
            className="btn btn-ghost btn-sm btn-full"
            onClick={handleLogout}
          >
            <LogOut size={16} />
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;

import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  Users,
  CheckSquare,
  PlusCircle,
  Calendar,
  BarChart3,
  Clock,
  Sparkles,
  Settings,
  LogOut,
  Zap,
  X,
  Sun,
  Moon,
  Keyboard,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/projects', label: 'Projects', icon: FolderKanban },
      { to: '/team', label: 'Team & Roles', icon: Users },
      { to: '/tasks', label: 'My Tasks', icon: CheckSquare, end: true },
      { to: '/add-task', label: 'Add Task', icon: PlusCircle },
    ],
  },
  {
    label: 'Planning & Insights',
    items: [
      { to: '/calendar', label: 'Calendar', icon: Calendar },
      { to: '/timesheets', label: 'Timesheets', icon: Clock },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/ai-assistant', label: 'AI Assistant', icon: Sparkles },
    ],
  },
  {
    label: 'Account',
    items: [{ to: '/profile', label: 'Profile & Settings', icon: Settings }],
  },
];

const getInitials = (name = 'TaskFlow') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'TF';

function Sidebar({ isOpen, onClose, onOpenShortcuts }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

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
            <span className="brand-version">2.0</span>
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
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="sidebar-group">
              <div className="sidebar-section-label">{group.label}</div>
              {group.items.map(({ to, label, icon: Icon, end }) => (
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
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-utility-row">
            <button
              type="button"
              className="sidebar-theme-btn"
              onClick={toggleTheme}
              aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            >
              {isDark ? <Sun size={15} /> : <Moon size={15} />}
              <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
            <button
              type="button"
              className="sidebar-theme-btn"
              onClick={() => {
                onClose?.();
                onOpenShortcuts?.();
              }}
              title="Keyboard shortcuts (?)"
              aria-label="Open keyboard shortcuts"
            >
              <Keyboard size={15} />
            </button>
          </div>

          <NavLink
            to="/profile"
            onClick={onClose}
            className="sidebar-user"
            style={{ textDecoration: 'none' }}
          >
            <div className="user-avatar">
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

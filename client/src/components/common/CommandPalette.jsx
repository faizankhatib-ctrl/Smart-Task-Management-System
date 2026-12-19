import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LayoutDashboard,
  CheckSquare,
  PlusCircle,
  Calendar,
  BarChart3,
  Settings,
  LogOut,
  CornerDownLeft,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

function CommandPalette({ isOpen, onClose }) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { logout } = useAuth();

  const commands = useMemo(
    () => [
      {
        id: 'dashboard',
        label: 'Go to Dashboard',
        hint: '/dashboard',
        icon: LayoutDashboard,
        action: () => navigate('/dashboard'),
      },
      {
        id: 'tasks',
        label: 'Go to My Tasks',
        hint: '/tasks',
        icon: CheckSquare,
        action: () => navigate('/tasks'),
      },
      {
        id: 'add-task',
        label: 'Create New Task',
        hint: '/add-task',
        icon: PlusCircle,
        action: () => navigate('/add-task'),
      },
      {
        id: 'calendar',
        label: 'Open Calendar',
        hint: '/calendar',
        icon: Calendar,
        action: () => navigate('/calendar'),
      },
      {
        id: 'analytics',
        label: 'View Analytics',
        hint: '/analytics',
        icon: BarChart3,
        action: () => navigate('/analytics'),
      },
      {
        id: 'profile',
        label: 'Profile & Settings',
        hint: '/profile',
        icon: Settings,
        action: () => navigate('/profile'),
      },
      {
        id: 'logout',
        label: 'Log Out',
        hint: 'End session',
        icon: LogOut,
        action: () => {
          logout();
          navigate('/login');
        },
      },
    ],
    [navigate, logout]
  );

  const filteredCommands = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return commands;
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(trimmed) ||
        cmd.hint.toLowerCase().includes(trimmed)
    );
  }, [commands, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const runCommand = (cmd) => {
    if (!cmd) return;
    onClose();
    cmd.action();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }

    if (filteredCommands.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredCommands.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      runCommand(filteredCommands[activeIndex]);
    }
  };

  return (
    <div
      className="modal-backdrop cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
    >
      <div
        className="cmd-panel"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="cmd-input-row">
          <Search size={18} color="var(--text-secondary)" />
          <input
            ref={inputRef}
            type="text"
            className="cmd-input"
            placeholder="Jump to a page or run a command..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className="kbd-badge">ESC</span>
        </div>

        <div className="cmd-list" role="listbox">
          {filteredCommands.length === 0 ? (
            <div className="cmd-empty">No matching commands found.</div>
          ) : (
            filteredCommands.map((cmd, idx) => {
              const Icon = cmd.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`cmd-item ${isSelected ? 'selected' : ''}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runCommand(cmd)}
                >
                  <span className="cmd-item-left">
                    <Icon size={17} />
                    <span>{cmd.label}</span>
                  </span>
                  <span className="kbd-badge">{cmd.hint}</span>
                </button>
              );
            })
          )}
        </div>

        <div className="cmd-footer">
          <span>Use &uarr; &darr; to navigate</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <CornerDownLeft size={12} /> Enter to open
          </span>
        </div>
      </div>
    </div>
  );
}

export default CommandPalette;

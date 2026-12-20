import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LayoutDashboard,
  FolderKanban,
  Users,
  CheckSquare,
  PlusCircle,
  Calendar,
  Clock,
  BarChart3,
  Sparkles,
  Settings,
  LogOut,
  CornerDownLeft,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { fetchTasks } from '../../services/taskService';
import { fetchProjects } from '../../services/projectService';
import { fetchCurrentWorkspace } from '../../services/workspaceService';

function CommandPalette({ isOpen, onClose }) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);

  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    setTimeout(() => inputRef.current?.focus(), 0);

    let cancelled = false;
    Promise.all([
      fetchTasks({ limit: 50 }).catch(() => ({ tasks: [] })),
      fetchProjects().catch(() => ({ projects: [] })),
      fetchCurrentWorkspace().catch(() => ({ workspace: null })),
    ]).then(([tRes, pRes, wRes]) => {
      if (cancelled) return;
      setTasks(tRes.tasks || []);
      setProjects(pRes.projects || []);
      setMembers(
        (wRes.workspace?.members || []).map((m) => ({
          ...(m.user || {}),
          role: m.role,
        }))
      );
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const baseCommands = useMemo(
    () => [
      {
        id: 'dashboard',
        label: 'Go to Dashboard',
        hint: '/dashboard',
        icon: LayoutDashboard,
        action: () => navigate('/dashboard'),
      },
      {
        id: 'projects',
        label: 'Go to Projects',
        hint: '/projects',
        icon: FolderKanban,
        action: () => navigate('/projects'),
      },
      {
        id: 'team',
        label: 'Go to Team & Roles',
        hint: '/team',
        icon: Users,
        action: () => navigate('/team'),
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
        label: 'Open Calendar & Timeline',
        hint: '/calendar',
        icon: Calendar,
        action: () => navigate('/calendar'),
      },
      {
        id: 'timesheets',
        label: 'Open Time Tracking & Timesheets',
        hint: '/timesheets',
        icon: Clock,
        action: () => navigate('/timesheets'),
      },
      {
        id: 'analytics',
        label: 'View Analytics',
        hint: '/analytics',
        icon: BarChart3,
        action: () => navigate('/analytics'),
      },
      {
        id: 'ai-assistant',
        label: 'Open AI Productivity Assistant',
        hint: '/ai-assistant',
        icon: Sparkles,
        action: () => navigate('/ai-assistant'),
      },
      {
        id: 'profile',
        label: 'Profile & Settings',
        hint: '/profile',
        icon: Settings,
        action: () => navigate('/profile'),
      },
      {
        id: 'theme',
        label: `Switch to ${isDark ? 'Light' : 'Dark'} Mode`,
        hint: 'Theme',
        icon: isDark ? Sun : Moon,
        action: () => toggleTheme(),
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
    [navigate, logout, isDark, toggleTheme]
  );

  const filteredCommands = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return baseCommands;

    const navMatches = baseCommands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(trimmed) ||
        cmd.hint.toLowerCase().includes(trimmed)
    );

    const taskMatches = tasks
      .filter(
        (t) =>
          t.title?.toLowerCase().includes(trimmed) ||
          t.category?.toLowerCase().includes(trimmed) ||
          (t.tags || []).some((tag) => tag.toLowerCase().includes(trimmed))
      )
      .slice(0, 6)
      .map((t) => ({
        id: `task-${t._id}`,
        label: t.title,
        hint: `Task • ${t.status}`,
        icon: CheckSquare,
        action: () =>
          navigate(`/tasks?search=${encodeURIComponent(t.title)}`),
      }));

    const projectMatches = projects
      .filter(
        (p) =>
          p.name?.toLowerCase().includes(trimmed) ||
          p.description?.toLowerCase().includes(trimmed)
      )
      .slice(0, 4)
      .map((p) => ({
        id: `proj-${p._id}`,
        label: p.name,
        hint: `Project • ${p.status}`,
        icon: FolderKanban,
        action: () => navigate(`/projects/${p._id}`),
      }));

    const memberMatches = members
      .filter(
        (m) =>
          m.name?.toLowerCase().includes(trimmed) ||
          m.email?.toLowerCase().includes(trimmed)
      )
      .slice(0, 4)
      .map((m) => ({
        id: `member-${m._id}`,
        label: m.name || m.email,
        hint: `Member • ${m.role}`,
        icon: Users,
        action: () => navigate('/team'),
      }));

    return [
      ...taskMatches,
      ...projectMatches,
      ...memberMatches,
      ...navMatches,
    ];
  }, [baseCommands, tasks, projects, members, query, navigate]);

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
      aria-label="Global search and command palette"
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
            placeholder="Search tasks, projects, team members, or jump to a page..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className="kbd-badge">ESC</span>
        </div>

        <div className="cmd-list" role="listbox">
          {filteredCommands.length === 0 ? (
            <div className="cmd-empty">No matching results found.</div>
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
          <span>Use &uarr; &darr; to navigate &bull; Global Search</span>
          <span
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <CornerDownLeft size={12} /> Enter to open
          </span>
        </div>
      </div>
    </div>
  );
}

export default CommandPalette;

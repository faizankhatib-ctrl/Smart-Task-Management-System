import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Menu,
  Plus,
  Search,
  Timer,
} from 'lucide-react';
import { Badge, Button } from '../common';
import { fetchTasks } from '../../services/taskService';
import { formatDueDate, toDateInputValue } from '../../utils/taskHelpers';

const addDaysKey = (days) => {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

function Topbar({
  title,
  onOpenMenu,
  onOpenCommand,
  onToggleFocus,
  focusActive,
}) {
  const navigate = useNavigate();
  const [bellOpen, setBellOpen] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const bellRef = useRef(null);

  const loadAlerts = useCallback(async () => {
    setLoadingAlerts(true);
    try {
      const data = await fetchTasks({ limit: 100, sortBy: 'dueDate' });
      setTasks(data.tasks || []);
    } catch {
      // Fail silently inside header badge so navigation stays unobtrusive
    } finally {
      setLoadingAlerts(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
    const handleRefresh = () => loadAlerts();
    window.addEventListener('taskflow:task-updated', handleRefresh);
    window.addEventListener('taskflow:alerts-refresh', handleRefresh);
    return () => {
      window.removeEventListener('taskflow:task-updated', handleRefresh);
      window.removeEventListener('taskflow:alerts-refresh', handleRefresh);
    };
  }, [loadAlerts]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setBellOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setBellOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const alertItems = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const soonLimitKey = addDaysKey(2);

    return tasks
      .filter((t) => t.status !== 'Completed' && t.dueDate)
      .map((t) => {
        const key = toDateInputValue(t.dueDate);
        if (!key) return null;
        if (key < todayKey) {
          return { ...t, urgency: 'overdue', urgencyLabel: 'Overdue' };
        }
        if (key <= soonLimitKey) {
          return {
            ...t,
            urgency: 'soon',
            urgencyLabel: key === todayKey ? 'Due Today' : 'Due Soon',
          };
        }
        return null;
      })
      .filter(Boolean);
  }, [tasks]);

  const overdueCount = alertItems.filter((t) => t.urgency === 'overdue').length;

  const handleToggleBell = () => {
    const next = !bellOpen;
    setBellOpen(next);
    if (next) loadAlerts();
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="btn btn-ghost btn-sm topbar-menu-btn"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div className="topbar-breadcrumb">
          <span className="topbar-crumb-root">TaskFlow</span>
          <span className="topbar-crumb-sep">/</span>
          <h1 className="topbar-title">{title}</h1>
        </div>
      </div>

      <div className="topbar-actions">
        <button
          type="button"
          className="cmd-trigger-pill"
          onClick={onOpenCommand}
          aria-label="Open command palette"
        >
          <span className="cmd-trigger-left">
            <Search size={14} />
            <span>Search or run command...</span>
          </span>
          <span className="kbd-badge">Ctrl K</span>
        </button>

        {/* Notification Bell Dropdown */}
        <div className="notif-wrap" ref={bellRef}>
          <button
            type="button"
            className={`ws-icon-btn ${bellOpen ? 'active' : ''}`}
            onClick={handleToggleBell}
            title="Deadline notifications"
            aria-label="Deadline notifications"
            aria-expanded={bellOpen}
          >
            <Bell size={17} />
            {alertItems.length > 0 && (
              <span
                className={`notif-badge ${
                  overdueCount > 0 ? 'notif-badge-coral' : 'notif-badge-amber'
                }`}
              >
                {alertItems.length > 9 ? '9+' : alertItems.length}
              </span>
            )}
          </button>

          {bellOpen && (
            <div className="notif-dropdown" role="menu">
              <div className="notif-header">
                <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                  Deadline Alerts
                </span>
                <span className="kbd-badge font-mono">
                  {alertItems.length} active
                </span>
              </div>

              <div className="notif-list">
                {loadingAlerts && alertItems.length === 0 ? (
                  <div className="notif-empty">Checking deadlines...</div>
                ) : alertItems.length === 0 ? (
                  <div className="notif-empty">
                    <CheckCircle2 size={20} color="#00E5A3" />
                    <span>All caught up — no overdue or 48h due tasks.</span>
                  </div>
                ) : (
                  alertItems.map((task) => {
                    const isOverdue = task.urgency === 'overdue';
                    return (
                      <button
                        key={task._id}
                        type="button"
                        className="notif-item"
                        onClick={() => {
                          setBellOpen(false);
                          navigate('/tasks');
                        }}
                      >
                        <span
                          className="notif-item-icon"
                          style={{
                            color: isOverdue ? '#FB7185' : '#F59E0B',
                            background: isOverdue
                              ? 'rgba(251, 113, 133, 0.14)'
                              : 'rgba(245, 158, 11, 0.14)',
                          }}
                        >
                          {isOverdue ? (
                            <AlertCircle size={14} />
                          ) : (
                            <Clock size={14} />
                          )}
                        </span>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="notif-item-title">{task.title}</div>
                          <div
                            className="notif-item-meta font-mono"
                            style={{
                              color: isOverdue ? '#FDA4AF' : '#FCD34D',
                            }}
                          >
                            <Calendar size={11} />
                            <span>
                              {task.urgencyLabel} &bull;{' '}
                              {formatDueDate(task.dueDate)}
                            </span>
                          </div>
                        </div>
                        <Badge label={task.priority} />
                      </button>
                    );
                  })
                )}
              </div>

              <div className="notif-footer">
                <Link
                  to="/calendar"
                  className="auth-link"
                  style={{ fontSize: '0.8rem' }}
                  onClick={() => setBellOpen(false)}
                >
                  Open Calendar &rarr;
                </Link>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          className={`ws-icon-btn ${focusActive ? 'active' : ''}`}
          onClick={onToggleFocus}
          title="Toggle Focus Timer"
          aria-label="Toggle Focus Timer"
        >
          <Timer size={17} />
        </button>

        <Link to="/add-task">
          <Button variant="primary" size="sm">
            <Plus size={16} />
            <span>New Task</span>
          </Button>
        </Link>
      </div>
    </header>
  );
}

export default Topbar;

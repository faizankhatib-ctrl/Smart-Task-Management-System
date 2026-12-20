import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AtSign,
  Bell,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Sun,
  Timer,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { Badge, Button } from '../common';
import { useTheme } from '../../context/ThemeContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { fetchTasks } from '../../services/taskService';
import {
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService';
import {
  formatDueDate,
  formatRelativeTime,
  toDateInputValue,
} from '../../utils/taskHelpers';

const addDaysKey = (days) => {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const TYPE_ICON = {
  assignment: UserPlus,
  mention: AtSign,
  comment: MessageSquare,
  deadline: Clock,
  project: Calendar,
};

function Topbar({
  title,
  onOpenMenu,
  onOpenCommand,
  onToggleFocus,
  focusActive,
}) {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const { socket } = useSocket();
  const toast = useToast();

  const [bellOpen, setBellOpen] = useState(false);
  const [notifTab, setNotifTab] = useState('alerts'); // 'alerts' | 'deadlines'
  const [unreadOnly, setUnreadOnly] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [tasks, setTasks] = useState([]);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const bellRef = useRef(null);

  const loadCenterData = useCallback(async () => {
    setLoadingAlerts(true);
    try {
      const [notifRes, taskRes] = await Promise.all([
        fetchNotifications({ limit: 25 }).catch(() => ({
          notifications: [],
          unreadCount: 0,
        })),
        fetchTasks({ limit: 100, sortBy: 'dueDate' }).catch(() => ({
          tasks: [],
        })),
      ]);
      setNotifications(notifRes.notifications || []);
      setUnreadCount(notifRes.unreadCount || 0);
      setTasks(taskRes.tasks || []);
    } finally {
      setLoadingAlerts(false);
    }
  }, []);

  useEffect(() => {
    loadCenterData();
    const handleRefresh = () => loadCenterData();
    window.addEventListener('taskflow:task-updated', handleRefresh);
    window.addEventListener('taskflow:alerts-refresh', handleRefresh);
    return () => {
      window.removeEventListener('taskflow:task-updated', handleRefresh);
      window.removeEventListener('taskflow:alerts-refresh', handleRefresh);
    };
  }, [loadCenterData]);

  // Real-time Socket.io notifications
  useEffect(() => {
    if (!socket) return undefined;

    const handleNewNotification = ({ notification }) => {
      if (!notification) return;
      setNotifications((prev) => {
        if (prev.some((n) => n._id === notification._id)) return prev;
        return [notification, ...prev];
      });
      setUnreadCount((c) => c + 1);
      toast.success(notification.title);
    };

    socket.on('notification:new', handleNewNotification);
    return () => {
      socket.off('notification:new', handleNewNotification);
    };
  }, [socket, toast]);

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
  const totalBadgeCount = unreadCount + alertItems.length;

  const displayedNotifications = useMemo(() => {
    if (!unreadOnly) return notifications;
    return notifications.filter((n) => !n.isRead);
  }, [notifications, unreadOnly]);

  const handleToggleBell = () => {
    const next = !bellOpen;
    setBellOpen(next);
    if (next) loadCenterData();
  };

  const handleOpenNotification = async (notif) => {
    if (!notif.isRead) {
      try {
        const res = await markNotificationRead(notif._id);
        setNotifications((prev) =>
          prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount(res.unreadCount ?? Math.max(0, unreadCount - 1));
      } catch {
        // Ignore error on navigation
      }
    }
    setBellOpen(false);
    navigate(notif.link || '/tasks');
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      toast.error('Unable to mark notifications as read');
    }
  };

  const handleDeleteNotification = async (e, id) => {
    e.stopPropagation();
    try {
      const res = await deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      if (res.unreadCount !== undefined) setUnreadCount(res.unreadCount);
    } catch {
      toast.error('Unable to delete notification');
    }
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
          <span className="topbar-crumb-root">TaskFlow 2.0</span>
          <span className="topbar-crumb-sep">/</span>
          <h1 className="topbar-title">{title}</h1>
        </div>
      </div>

      <div className="topbar-actions">
        <button
          type="button"
          className="cmd-trigger-pill"
          onClick={onOpenCommand}
          aria-label="Open global search and command palette"
        >
          <span className="cmd-trigger-left">
            <Search size={14} />
            <span>Search or run command...</span>
          </span>
          <span className="kbd-badge">Ctrl K</span>
        </button>

        {/* Notification Center Dropdown */}
        <div className="notif-wrap" ref={bellRef}>
          <button
            type="button"
            className={`ws-icon-btn ${bellOpen ? 'active' : ''}`}
            onClick={handleToggleBell}
            title="Notification center"
            aria-label="Notification center"
            aria-expanded={bellOpen}
          >
            <Bell size={17} />
            {totalBadgeCount > 0 && (
              <span
                className={`notif-badge ${
                  overdueCount > 0 || unreadCount > 0
                    ? 'notif-badge-coral'
                    : 'notif-badge-amber'
                }`}
              >
                {totalBadgeCount > 9 ? '9+' : totalBadgeCount}
              </span>
            )}
          </button>

          {bellOpen && (
            <div className="notif-dropdown" role="menu">
              <div className="notif-header">
                <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                  Notification Center
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  {unreadCount > 0 && notifTab === 'alerts' && (
                    <button
                      type="button"
                      className="kbd-badge"
                      onClick={handleMarkAllRead}
                      title="Mark all as read"
                    >
                      <CheckCheck size={11} />
                      <span>Read all</span>
                    </button>
                  )}
                  <span className="kbd-badge font-mono">
                    {unreadCount} new
                  </span>
                </div>
              </div>

              <div className="notif-tabs-bar">
                <button
                  type="button"
                  className={`notif-tab-btn ${
                    notifTab === 'alerts' ? 'active' : ''
                  }`}
                  onClick={() => setNotifTab('alerts')}
                >
                  Updates ({notifications.length})
                </button>
                <button
                  type="button"
                  className={`notif-tab-btn ${
                    notifTab === 'deadlines' ? 'active' : ''
                  }`}
                  onClick={() => setNotifTab('deadlines')}
                >
                  Deadlines ({alertItems.length})
                </button>
                {notifTab === 'alerts' && (
                  <button
                    type="button"
                    className={`notif-tab-btn ${unreadOnly ? 'active' : ''}`}
                    style={{ marginLeft: 'auto' }}
                    onClick={() => setUnreadOnly((v) => !v)}
                  >
                    Unread
                  </button>
                )}
              </div>

              <div className="notif-list">
                {loadingAlerts &&
                notifications.length === 0 &&
                alertItems.length === 0 ? (
                  <div className="notif-empty">Loading alerts...</div>
                ) : notifTab === 'alerts' ? (
                  displayedNotifications.length === 0 ? (
                    <div className="notif-empty">
                      <CheckCircle2 size={20} color="var(--accent-mint)" />
                      <span>
                        {unreadOnly
                          ? 'No unread notifications.'
                          : 'No workspace notifications yet.'}
                      </span>
                    </div>
                  ) : (
                    displayedNotifications.map((notif) => {
                      const Icon = TYPE_ICON[notif.type] || Bell;
                      return (
                        <div
                          key={notif._id}
                          className={`notif-item ${
                            notif.isRead ? '' : 'notif-item-unread'
                          }`}
                          onClick={() => handleOpenNotification(notif)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleOpenNotification(notif);
                          }}
                        >
                          <span
                            className="notif-item-icon"
                            style={{
                              color: 'var(--accent-mint)',
                              background: 'var(--accent-mint-soft)',
                            }}
                          >
                            <Icon size={14} />
                          </span>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div className="notif-item-title">{notif.title}</div>
                            {notif.message && (
                              <div
                                style={{
                                  fontSize: '0.75rem',
                                  color: 'var(--text-secondary)',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {notif.message}
                              </div>
                            )}
                            <div className="notif-item-meta font-mono" style={{ color: 'var(--text-muted)' }}>
                              {formatRelativeTime(notif.createdAt)}
                              {!notif.isRead && ' • Unread'}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={(e) => handleDeleteNotification(e, notif._id)}
                            aria-label="Dismiss notification"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      );
                    })
                  )
                ) : alertItems.length === 0 ? (
                  <div className="notif-empty">
                    <CheckCircle2 size={20} color="var(--accent-mint)" />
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
                            color: isOverdue
                              ? 'var(--accent-coral)'
                              : 'var(--accent-amber)',
                            background: isOverdue
                              ? 'var(--accent-coral-soft)'
                              : 'var(--accent-amber-soft)',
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
                              color: isOverdue
                                ? 'var(--accent-coral-text)'
                                : 'var(--accent-amber-text)',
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
          className="ws-icon-btn"
          onClick={toggleTheme}
          title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
          aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
        >
          {isDark ? <Sun size={17} /> : <Moon size={17} />}
        </button>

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
          <Button variant="primary" size="sm" className="topbar-new-btn">
            <Plus size={16} />
            <span className="topbar-new-label">New Task</span>
          </Button>
        </Link>
      </div>
    </header>
  );
}

export default Topbar;

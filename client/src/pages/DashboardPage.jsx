import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Layers,
  Play,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Spinner,
} from '../components/common';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fetchDashboardStats } from '../services/analyticsService';
import { updateTask } from '../services/taskService';
import {
  TASK_STATUSES,
  formatDueDate,
  isTaskOverdue,
} from '../utils/taskHelpers';

function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const { startFocus } = useOutletContext() || {};

  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
    overdue: 0,
    completionRate: 0,
  });
  const [upcomingTasks, setUpcomingTasks] = useState([]);
  const [recentTasks, setRecentTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchDashboardStats();
      setStats(
        data.stats || {
          total: 0,
          pending: 0,
          inProgress: 0,
          completed: 0,
          overdue: 0,
          completionRate: 0,
        }
      );
      setUpcomingTasks(data.upcomingTasks || []);
      setRecentTasks(data.recentTasks || []);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to load dashboard overview.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickStatus = async (taskId, nextStatus) => {
    try {
      await updateTask(taskId, { status: nextStatus });
      toast.success(`Task moved to ${nextStatus}`);
      loadDashboard();
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Unable to update task status.'
      );
    }
  };

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';

  if (loading) {
    return <Spinner label="Loading workspace overview..." />;
  }

  if (error) {
    return (
      <div className="alert-banner alert-error" role="alert">
        <AlertCircle size={18} style={{ flexShrink: 0 }} />
        <span style={{ flex: 1 }}>{error}</span>
        <Button variant="secondary" size="sm" onClick={loadDashboard}>
          Retry
        </Button>
      </div>
    );
  }

  const kpis = [
    {
      label: 'Total Tasks',
      value: stats.total,
      meta: `${stats.overdue} overdue`,
      icon: Layers,
      iconBg: 'rgba(255, 255, 255, 0.06)',
      iconColor: 'var(--text-primary)',
    },
    {
      label: 'Pending',
      value: stats.pending,
      meta: 'Queued to start',
      icon: Clock,
      iconBg: 'var(--accent-slate-soft)',
      iconColor: 'var(--text-secondary)',
    },
    {
      label: 'In Progress',
      value: stats.inProgress,
      meta: 'Active focus',
      icon: Sparkles,
      iconBg: 'var(--accent-amber-soft)',
      iconColor: 'var(--accent-amber)',
    },
    {
      label: 'Completed',
      value: stats.completed,
      meta: `${stats.completionRate}% completion rate`,
      icon: CheckCircle2,
      iconBg: 'var(--accent-mint-soft)',
      iconColor: 'var(--accent-mint)',
    },
  ];

  return (
    <div>
      <div className="tasks-header">
        <div>
          <h2 className="tasks-heading">Welcome back, {firstName}</h2>
          <p className="tasks-subheading">
            Here is your live task pulse, upcoming deadlines, and recent activity.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <Link to="/tasks">
            <Button variant="secondary" size="sm">
              <span>View All Tasks</span>
              <ArrowRight size={15} />
            </Button>
          </Link>
          <Link to="/add-task">
            <Button variant="primary" size="sm">
              <Plus size={15} />
              <span>New Task</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* 4 KPI Stat Cards */}
      <section className="kpi-grid" aria-label="Task summary statistics">
        {kpis.map(({ label, value, meta, icon: Icon, iconBg, iconColor }) => (
          <Card key={label} className="kpi-card" interactive>
            <div className="kpi-top">
              <span>{label}</span>
              <span
                className="kpi-icon"
                style={{ background: iconBg, color: iconColor }}
              >
                <Icon size={17} />
              </span>
            </div>
            <div className="kpi-value">{value}</div>
            <div
              className="kpi-meta font-mono"
              style={
                label === 'Total Tasks' && stats.overdue > 0
                  ? { color: 'var(--accent-coral)' }
                  : undefined
              }
            >
              {meta}
            </div>
          </Card>
        ))}
      </section>

      {stats.total === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No tasks in your workspace yet"
          description="Create your first task to populate your dashboard metrics, deadlines, and completion progress."
          action={
            <Link to="/add-task">
              <Button variant="primary">
                <Plus size={16} />
                <span>Create First Task</span>
              </Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="dashboard-bento-grid">
            {/* Completion Progress Card */}
            <Card
              title="Completion Progress"
              subtitle="Overall shipped ratio across your workspace"
              action={<span className="kbd-badge">{stats.completionRate}%</span>}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                }}
              >
                <div>
                  <div
                    className="font-mono"
                    style={{
                      fontSize: '2.15rem',
                      fontWeight: 700,
                      color: 'var(--accent-mint)',
                    }}
                  >
                    {stats.completionRate}%
                  </div>
                  <p
                    style={{
                      fontSize: '0.86rem',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {stats.completed} of {stats.total} tasks completed
                  </p>
                </div>

                <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true">
                  <circle
                    cx="36"
                    cy="36"
                    r="29"
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="36"
                    cy="36"
                    r="29"
                    fill="none"
                    stroke="#00E5A3"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={182.21}
                    strokeDashoffset={
                      182.21 - (182.21 * stats.completionRate) / 100
                    }
                    transform="rotate(-90 36 36)"
                  />
                </svg>
              </div>

              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${stats.completionRate}%` }}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.82rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <span>Active: {stats.pending + stats.inProgress}</span>
                <span
                  style={
                    stats.overdue > 0
                      ? { color: 'var(--accent-coral)' }
                      : undefined
                  }
                >
                  Overdue: {stats.overdue}
                </span>
              </div>
            </Card>

            {/* Upcoming Deadlines Card */}
            <Card
              title="Upcoming Deadlines"
              subtitle="Next due tasks requiring attention"
              action={
                <Link
                  to="/calendar"
                  className="auth-link"
                  style={{ fontSize: '0.84rem' }}
                >
                  Calendar &rarr;
                </Link>
              }
            >
              {upcomingTasks.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                  No pending tasks with due dates right now.
                </p>
              ) : (
                <div className="task-mini-list">
                  {upcomingTasks.map((task) => {
                    const overdue = isTaskOverdue(task);
                    return (
                      <div key={task._id} className="task-mini-row">
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              fontSize: '0.9rem',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {task.title}
                          </div>
                          <div
                            className={`task-due ${
                              overdue ? 'task-due-overdue' : ''
                            }`}
                          >
                            <Calendar size={12} />
                            <span>
                              {formatDueDate(task.dueDate)}
                              {overdue ? ' • Overdue' : ''}
                            </span>
                          </div>
                        </div>
                        <Badge label={task.priority} />
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {/* Recent Tasks with Quick Status Toggle */}
          <Card
            title="Recent Activity"
            subtitle="Quickly update task status right from your dashboard"
            action={
              <Link
                to="/tasks"
                className="auth-link"
                style={{ fontSize: '0.84rem' }}
              >
                Manage All &rarr;
              </Link>
            }
          >
            <div className="task-mini-list">
              {recentTasks.map((task) => (
                <div key={task._id} className="task-mini-row">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                      {task.title}
                    </div>
                    <div
                      className="font-mono"
                      style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}
                    >
                      {formatDueDate(task.dueDate)}
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.65rem',
                    }}
                  >
                    <Badge label={task.priority} />
                    <select
                      className="status-mini-select"
                      value={task.status}
                      onChange={(e) =>
                        handleQuickStatus(task._id, e.target.value)
                      }
                      aria-label={`Change status for ${task.title}`}
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Start Focus Timer"
                      onClick={() => startFocus?.(task)}
                      aria-label={`Focus on ${task.title}`}
                    >
                      <Play size={14} color="var(--accent-mint)" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

export default DashboardPage;

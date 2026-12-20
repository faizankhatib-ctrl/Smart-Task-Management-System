import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  FolderKanban,
  Layers,
  Play,
  Plus,
  Sparkles,
  Timer,
  Users,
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
  formatRelativeTime,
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
    totalProjects: 0,
    completionRate: 0,
    totalEstimatedHours: 0,
    totalActualHours: 0,
  });
  const [upcomingTasks, setUpcomingTasks] = useState([]);
  const [recentTasks, setRecentTasks] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [categoryBreakdown, setCategoryBreakdown] = useState([]);
  const [weeklyTrend, setWeeklyTrend] = useState([]);
  const [teamPerformance, setTeamPerformance] = useState([]);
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
          totalProjects: 0,
          completionRate: 0,
          totalEstimatedHours: 0,
          totalActualHours: 0,
        }
      );
      setUpcomingTasks(data.upcomingTasks || []);
      setRecentTasks(data.recentTasks || []);
      setRecentActivity(data.recentActivity || []);
      setCategoryBreakdown(data.categoryBreakdown || []);
      setWeeklyTrend(data.weeklyTrend || []);
      setTeamPerformance(data.teamPerformance || []);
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
      label: 'Total Projects',
      value: stats.totalProjects ?? 0,
      meta: 'Active workspaces',
      icon: FolderKanban,
      iconBg: 'var(--accent-cyan-soft)',
      iconColor: 'var(--accent-cyan)',
      to: '/projects',
    },
    {
      label: 'Total Tasks',
      value: stats.total,
      meta: `${stats.overdue} overdue`,
      icon: Layers,
      iconBg: 'var(--surface-muted)',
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
      meta: `${stats.totalActualHours || 0}h / ${stats.totalEstimatedHours || 0}h logged`,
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

  const maxWeeklyVal = Math.max(
    1,
    ...weeklyTrend.map((d) => Math.max(d.created, d.completed))
  );

  return (
    <div>
      <div className="tasks-header">
        <div>
          <h2 className="tasks-heading">Welcome back, {firstName}</h2>
          <p className="tasks-subheading">
            Here is your live task pulse, productivity trend, and upcoming deadlines.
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

      {/* KPI Stat Cards */}
      <section className="kpi-grid" aria-label="Task summary statistics">
        {kpis.map(({ label, value, meta, icon: Icon, iconBg, iconColor, to }) => {
          const cardNode = (
            <Card className="kpi-card" interactive>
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
          );
          return to ? (
            <Link key={label} to={to} style={{ display: 'block' }}>
              {cardNode}
            </Link>
          ) : (
            <div key={label}>{cardNode}</div>
          );
        })}
      </section>

      {stats.total === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No tasks in your workspace yet"
          description="Create your first task to populate your dashboard metrics, productivity chart, and deadlines."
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
          {/* Row 1: Completion Progress + Quick Actions & Category Pulse */}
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
                    stroke="var(--svg-track)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="36"
                    cy="36"
                    r="29"
                    fill="none"
                    stroke="var(--accent-mint)"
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
                  marginBottom: '1rem',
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

              {/* Quick Actions Strip */}
              <div className="quick-actions-grid">
                <Link to="/add-task" className="quick-action-tile">
                  <Plus size={15} color="var(--accent-mint)" />
                  <span>New Task</span>
                </Link>
                <Link to="/tasks" className="quick-action-tile">
                  <FolderKanban size={15} color="var(--accent-cyan)" />
                  <span>Kanban</span>
                </Link>
                <Link to="/calendar" className="quick-action-tile">
                  <Calendar size={15} color="var(--accent-amber)" />
                  <span>Calendar</span>
                </Link>
                <button
                  type="button"
                  className="quick-action-tile"
                  onClick={() =>
                    startFocus?.({
                      title: 'Deep Work Focus Session',
                      priority: 'Medium',
                    })
                  }
                >
                  <Timer size={15} color="var(--accent-mint)" />
                  <span>Focus Mode</span>
                </button>
              </div>
            </Card>

            {/* Live 7-Day Productivity Trend Chart */}
            <Card
              title="7-Day Productivity Trend"
              subtitle="Created vs completed velocity this week"
              action={
                <div style={{ display: 'flex', gap: '0.85rem', fontSize: '0.78rem' }}>
                  <span className="legend-left">
                    <span
                      className="legend-dot"
                      style={{ background: 'var(--accent-amber)' }}
                    />
                    Created
                  </span>
                  <span className="legend-left">
                    <span
                      className="legend-dot"
                      style={{ background: 'var(--accent-mint)' }}
                    />
                    Completed
                  </span>
                </div>
              }
            >
              <div style={{ overflowX: 'auto' }}>
                <svg
                  viewBox="0 0 560 185"
                  style={{ width: '100%', minWidth: '380px', height: '185px' }}
                  aria-label="7-day dashboard productivity trend"
                >
                  {[0, 0.5, 1].map((step) => {
                    const y = 142 - step * 112;
                    return (
                      <line
                        key={step}
                        x1="16"
                        y1={y}
                        x2="544"
                        y2={y}
                        stroke="var(--svg-track)"
                        strokeDasharray="4 4"
                      />
                    );
                  })}

                  {weeklyTrend.map((day, idx) => {
                    const groupX = 32 + idx * 74;
                    const createdH = Math.round(
                      (day.created / maxWeeklyVal) * 108
                    );
                    const completedH = Math.round(
                      (day.completed / maxWeeklyVal) * 108
                    );

                    return (
                      <g key={day.date}>
                        <rect
                          x={groupX}
                          y={142 - createdH}
                          width="16"
                          height={Math.max(createdH, day.created > 0 ? 4 : 0)}
                          rx="4"
                          fill="var(--accent-amber)"
                        />
                        <rect
                          x={groupX + 20}
                          y={142 - completedH}
                          width="16"
                          height={Math.max(
                            completedH,
                            day.completed > 0 ? 4 : 0
                          )}
                          rx="4"
                          fill="var(--accent-mint)"
                        />
                        <text
                          x={groupX + 18}
                          y="164"
                          textAnchor="middle"
                          fill="var(--text-secondary)"
                          fontSize="11"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {day.label}
                        </text>
                        <text
                          x={groupX + 18}
                          y="179"
                          textAnchor="middle"
                          fill="var(--text-muted)"
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {day.created}/{day.completed}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </Card>
          </div>

          {/* Row 2: Upcoming Deadlines + Category Breakdown */}
          <div className="dashboard-bento-grid" style={{ gridTemplateColumns: '1.15fr 1fr' }}>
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

            {/* Category Breakdown */}
            <Card
              title="Workspace Categories"
              subtitle="Completion ratio across categories"
              action={
                <Link
                  to="/analytics"
                  className="auth-link"
                  style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  <BarChart3 size={14} />
                  <span>Full Report</span>
                </Link>
              }
            >
              {categoryBreakdown.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                  Categorize tasks to see distribution here.
                </p>
              ) : (
                <div className="bar-chart-list">
                  {categoryBreakdown.slice(0, 5).map((item) => {
                    const pct =
                      item.count > 0
                        ? Math.round((item.completed / item.count) * 100)
                        : 0;
                    return (
                      <div key={item.category}>
                        <div className="bar-row-head">
                          <span style={{ fontWeight: 600 }}>{item.category}</span>
                          <span
                            className="font-mono"
                            style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}
                          >
                            {item.completed}/{item.count} done ({pct}%)
                          </span>
                        </div>
                        <div className="bar-track" style={{ height: '9px' }}>
                          <div
                            className="bar-fill"
                            style={{
                              width: `${pct}%`,
                              background: 'var(--accent-mint)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {/* Row 3: Team Performance + Recent Activity Feed */}
          <div className="dashboard-bento-grid" style={{ gridTemplateColumns: '1fr 1.6fr' }}>
            <Card
              title="Team Performance"
              subtitle="Workspace member completion pulse"
              action={
                <Link
                  to="/team"
                  className="auth-link"
                  style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  <Users size={14} />
                  <span>Manage Team</span>
                </Link>
              }
            >
              {teamPerformance.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                  Invite teammates from the Team page to track shared workload.
                </p>
              ) : (
                <div className="bar-chart-list">
                  {teamPerformance.slice(0, 5).map((member) => (
                    <div key={member.user._id}>
                      <div className="bar-row-head">
                        <span style={{ fontWeight: 600 }}>
                          {member.user.name}{' '}
                          <span className="kbd-badge" style={{ marginLeft: '0.35rem' }}>
                            {member.role}
                          </span>
                        </span>
                        <span
                          className="font-mono"
                          style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}
                        >
                          {member.completed}/{member.total} ({member.completionRate}%)
                        </span>
                      </div>
                      <div className="bar-track" style={{ height: '9px' }}>
                        <div
                          className="bar-fill"
                          style={{
                            width: `${member.completionRate}%`,
                            background: 'var(--accent-cyan)',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card
              title="Recent Activity"
              subtitle="Live task updates, category tags, and quick status controls"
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
                {recentTasks.map((task, index) => {
                  const activityItem = recentActivity[index];
                  return (
                    <div key={task._id} className="task-mini-row">
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            flexWrap: 'wrap',
                          }}
                        >
                          <Activity size={13} color="var(--accent-mint)" />
                          <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                            {task.title}
                          </span>
                          <span className="category-chip">
                            {task.category || 'General'}
                          </span>
                        </div>
                        <div
                          className="font-mono"
                          style={{
                            fontSize: '0.74rem',
                            color: 'var(--text-muted)',
                            marginTop: '0.2rem',
                          }}
                        >
                          {activityItem?.action || 'Updated task'} &bull;{' '}
                          {formatRelativeTime(task.updatedAt)} &bull; Due{' '}
                          {formatDueDate(task.dueDate)}
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.65rem',
                          flexWrap: 'wrap',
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
                  );
                })}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

export default DashboardPage;

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  FolderKanban,
  GanttChartSquare,
  Plus,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, Spinner } from '../components/common';
import TaskFormModal from '../components/tasks/TaskFormModal';
import { useToast } from '../context/ToastContext';
import { fetchTasks, updateTask } from '../services/taskService';
import {
  fetchProjects,
  toggleProjectMilestone,
} from '../services/projectService';
import {
  TASK_STATUSES,
  formatDueDate,
  isTaskOverdue,
  toDateInputValue,
} from '../utils/taskHelpers';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const PRIORITY_PILL_CLASS = {
  High: 'calendar-pill-high',
  Medium: 'calendar-pill-medium',
  Low: 'calendar-pill-low',
};

const pad2 = (n) => String(n).padStart(2, '0');

const toDateKey = (date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const parseDateKeyLocal = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

function CalendarPage() {
  const toast = useToast();
  const now = new Date();
  const todayKey = toDateKey(now);

  const [calView, setCalView] = useState('month'); // 'month' | 'week' | 'day' | 'timeline'
  const [viewDate, setViewDate] = useState(
    () => new Date(now.getFullYear(), now.getMonth(), 1)
  );
  const [selectedKey, setSelectedKey] = useState(todayKey);

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingTask, setEditingTask] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const loadCalendarData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // Pad range +/- 7 days around month so Week view across month boundaries stays populated
      const start = new Date(Date.UTC(year, month, -6, 0, 0, 0));
      const end = new Date(Date.UTC(year, month + 1, 7, 23, 59, 59, 999));

      const [taskRes, projRes] = await Promise.all([
        fetchTasks({
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          sortBy: 'dueDate',
          limit: 200,
        }),
        fetchProjects(),
      ]);

      setTasks(taskRes.tasks || []);
      setProjects(projRes.projects || []);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load calendar deadlines.'
      );
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    loadCalendarData();
  }, [loadCalendarData]);

  const tasksByDate = useMemo(() => {
    const map = new Map();
    for (const task of tasks) {
      const key = toDateInputValue(task.dueDate);
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(task);
    }
    return map;
  }, [tasks]);

  const milestonesByDate = useMemo(() => {
    const map = new Map();
    for (const project of projects) {
      for (const milestone of project.milestones || []) {
        const key = toDateInputValue(milestone.dueDate);
        if (!key) continue;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push({
          ...milestone,
          projectId: project._id,
          projectName: project.name,
          projectColor: project.color || '#00E5A3',
        });
      }
    }
    return map;
  }, [projects]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    const cells = [];

    for (let i = firstWeekday - 1; i >= 0; i -= 1) {
      const dayNum = daysInPrevMonth - i;
      const d = new Date(year, month - 1, dayNum);
      cells.push({
        key: toDateKey(d),
        day: dayNum,
        inCurrentMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateObj = new Date(year, month, d);
      cells.push({
        key: toDateKey(dateObj),
        day: d,
        inCurrentMonth: true,
      });
    }

    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const trailing = 7 - remainder;
      for (let d = 1; d <= trailing; d += 1) {
        const dateObj = new Date(year, month + 1, d);
        cells.push({
          key: toDateKey(dateObj),
          day: d,
          inCurrentMonth: false,
        });
      }
    }

    return cells;
  }, [year, month]);

  const weekDays = useMemo(() => {
    const anchor = parseDateKeyLocal(selectedKey);
    const startOfWeek = new Date(anchor);
    startOfWeek.setDate(anchor.getDate() - anchor.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      return {
        key: toDateKey(d),
        weekday: WEEKDAYS[d.getDay()],
        dayNum: d.getDate(),
        monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
      };
    });
  }, [selectedKey]);

  const selectedDayTasks = tasksByDate.get(selectedKey) || [];
  const selectedDayMilestones = milestonesByDate.get(selectedKey) || [];

  const monthLabel = viewDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handleStatusChange = async (taskId, nextStatus) => {
    try {
      await updateTask(taskId, { status: nextStatus });
      toast.success(`Updated status to ${nextStatus}`);
      loadCalendarData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleToggleMilestone = async (milestone) => {
    try {
      await toggleProjectMilestone(milestone.projectId, milestone._id, {
        completed: !milestone.completed,
      });
      toast.success(
        milestone.completed ? 'Milestone reopened' : 'Milestone completed'
      );
      loadCalendarData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update milestone');
    }
  };

  const handlePrev = () => {
    if (calView === 'week') {
      const d = parseDateKeyLocal(selectedKey);
      d.setDate(d.getDate() - 7);
      setSelectedKey(toDateKey(d));
      setViewDate(new Date(d.getFullYear(), d.getMonth(), 1));
    } else if (calView === 'day') {
      const d = parseDateKeyLocal(selectedKey);
      d.setDate(d.getDate() - 1);
      setSelectedKey(toDateKey(d));
      setViewDate(new Date(d.getFullYear(), d.getMonth(), 1));
    } else {
      setViewDate(new Date(year, month - 1, 1));
    }
  };

  const handleNext = () => {
    if (calView === 'week') {
      const d = parseDateKeyLocal(selectedKey);
      d.setDate(d.getDate() + 7);
      setSelectedKey(toDateKey(d));
      setViewDate(new Date(d.getFullYear(), d.getMonth(), 1));
    } else if (calView === 'day') {
      const d = parseDateKeyLocal(selectedKey);
      d.setDate(d.getDate() + 1);
      setSelectedKey(toDateKey(d));
      setViewDate(new Date(d.getFullYear(), d.getMonth(), 1));
    } else {
      setViewDate(new Date(year, month + 1, 1));
    }
  };

  const handleJumpToday = () => {
    setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedKey(todayKey);
  };

  const renderSelectedDayContent = () => (
    <>
      {selectedDayMilestones.length > 0 && (
        <div style={{ marginBottom: '1rem' }}>
          <div className="drawer-section-label" style={{ marginBottom: '0.45rem' }}>
            Project Milestones
          </div>
          <div className="task-mini-list">
            {selectedDayMilestones.map((m) => (
              <div key={m._id} className="task-mini-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                  <button
                    type="button"
                    className={`dash-check-btn ${m.completed ? 'checked' : ''}`}
                    onClick={() => handleToggleMilestone(m)}
                    aria-label={`Toggle milestone ${m.title}`}
                  >
                    {m.completed && <Check size={12} strokeWidth={3} />}
                  </button>
                  <div style={{ minWidth: 0 }}>
                    <div
                      className={`dash-task-title ${m.completed ? 'is-done' : ''}`}
                    >
                      {m.title}
                    </div>
                    <Link
                      to={`/projects/${m.projectId}`}
                      className="font-mono"
                      style={{
                        fontSize: '0.72rem',
                        color: m.projectColor,
                      }}
                    >
                      {m.projectName}
                    </Link>
                  </div>
                </div>
                <Flag size={13} color={m.projectColor} />
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedDayTasks.length === 0 && selectedDayMilestones.length === 0 ? (
        <div style={{ padding: '1rem 0', color: 'var(--text-secondary)' }}>
          <p style={{ fontSize: '0.9rem', marginBottom: '1rem' }}>
            No tasks or milestones scheduled for{' '}
            <span className="font-mono">{selectedKey}</span>.
          </p>
          <Link to={`/add-task?dueDate=${selectedKey}`}>
            <Button variant="secondary" size="sm">
              <Plus size={15} />
              <span>Schedule Task</span>
            </Button>
          </Link>
        </div>
      ) : selectedDayTasks.length > 0 ? (
        <div>
          <div className="drawer-section-label" style={{ marginBottom: '0.45rem' }}>
            Task Deadlines ({selectedDayTasks.length})
          </div>
          <div className="task-mini-list">
            {selectedDayTasks.map((task) => {
              const overdue = isTaskOverdue(task);
              return (
                <div
                  key={task._id}
                  className="task-mini-row"
                  style={{ flexDirection: 'column', alignItems: 'stretch' }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: '0.92rem',
                        color: overdue ? 'var(--accent-coral)' : undefined,
                      }}
                    >
                      {task.title}
                    </span>
                    <Badge label={task.priority} />
                  </div>
                  {task.description && (
                    <p
                      style={{
                        fontSize: '0.82rem',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {task.description}
                    </p>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.5rem',
                    }}
                  >
                    <select
                      className="status-mini-select"
                      value={task.status}
                      onChange={(e) =>
                        handleStatusChange(task._id, e.target.value)
                      }
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingTask(task);
                        setModalOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </>
  );

  return (
    <div>
      <div className="tasks-header">
        <div>
          <h2 className="tasks-heading">Calendar &amp; Timeline</h2>
          <p className="tasks-subheading">
            Switch across Monthly, Weekly, Daily agendas, and Project Timelines.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div className="view-switcher" role="tablist" aria-label="Calendar views">
            {[
              { id: 'month', label: 'Month' },
              { id: 'week', label: 'Week' },
              { id: 'day', label: 'Day' },
              { id: 'timeline', label: 'Timeline' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={calView === tab.id}
                className={`view-switch-btn ${
                  calView === tab.id ? 'active' : ''
                }`}
                onClick={() => setCalView(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <Link to={`/add-task?dueDate=${selectedKey}`}>
            <Button variant="primary" size="sm">
              <Plus size={15} />
              <span>Add Task for {selectedKey}</span>
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert-banner alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{error}</span>
          <Button variant="secondary" size="sm" onClick={loadCalendarData}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <Spinner label="Loading calendar & project timelines..." />
      ) : calView === 'timeline' ? (
        /* Project Timeline View */
        <Card
          title="Project Timelines & Milestones"
          subtitle="Visual schedule, milestone completion, and target delivery windows"
          action={
            <Link to="/projects">
              <Button variant="secondary" size="sm">
                <FolderKanban size={15} />
                <span>Manage Projects</span>
              </Button>
            </Link>
          }
        >
          {projects.length === 0 ? (
            <EmptyState
              icon={GanttChartSquare}
              title="No project timelines yet"
              description="Create a project with start/end dates and milestones to visualize delivery timelines here."
              action={
                <Link to="/projects">
                  <Button variant="primary" size="sm">
                    Create Project
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="timeline-list">
              {projects.map((p) => {
                const stats = p.stats || { totalTasks: 0, completedTasks: 0, progress: 0 };
                const milestones = p.milestones || [];
                const color = p.color || '#00E5A3';
                return (
                  <div key={p._id} className="timeline-row">
                    <div className="timeline-row-head">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                        <span
                          className="project-color-dot"
                          style={{ background: color }}
                        />
                        <Link
                          to={`/projects/${p._id}`}
                          className="project-card-title"
                        >
                          {p.name}
                        </Link>
                        <span className="kbd-badge">{p.status}</span>
                        <Badge label={p.priority} />
                      </div>
                      <span className="font-mono" style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                        {formatDueDate(p.startDate)} &rarr; {formatDueDate(p.endDate)}
                      </span>
                    </div>

                    <div className="timeline-bar-track">
                      <div
                        className="timeline-bar-fill"
                        style={{
                          width: `${Math.max(stats.progress, 6)}%`,
                          background: color,
                        }}
                      />
                    </div>

                    <div className="timeline-row-foot">
                      <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {stats.completedTasks}/{stats.totalTasks} tasks ({stats.progress}%)
                      </span>
                      {milestones.length > 0 && (
                        <div className="timeline-milestones-strip">
                          {milestones.map((m) => (
                            <span
                              key={m._id}
                              className={`timeline-milestone-chip font-mono ${
                                m.completed ? 'done' : ''
                              }`}
                            >
                              <Flag size={10} />
                              <span>{m.title}</span>
                              {m.dueDate && (
                                <span style={{ opacity: 0.7 }}>
                                  ({toDateInputValue(m.dueDate)})
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ) : calView === 'day' ? (
        /* Focused Day Agenda */
        <Card
          title={`Daily Agenda — ${selectedKey}`}
          subtitle="Tasks due and project milestones scheduled on this day"
          action={
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              <Button variant="secondary" size="sm" onClick={handlePrev}>
                <ChevronLeft size={16} />
              </Button>
              <Button variant="secondary" size="sm" onClick={handleJumpToday}>
                Today
              </Button>
              <Button variant="secondary" size="sm" onClick={handleNext}>
                <ChevronRight size={16} />
              </Button>
            </div>
          }
        >
          {renderSelectedDayContent()}
        </Card>
      ) : calView === 'week' ? (
        /* 7-Column Weekly View */
        <div className="calendar-layout">
          <Card>
            <div className="calendar-toolbar">
              <h3 className="calendar-month-label">
                Week of {weekDays[0]?.monthShort} {weekDays[0]?.dayNum}
              </h3>
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <Button variant="secondary" size="sm" onClick={handlePrev}>
                  <ChevronLeft size={16} />
                </Button>
                <Button variant="secondary" size="sm" onClick={handleJumpToday}>
                  Today
                </Button>
                <Button variant="secondary" size="sm" onClick={handleNext}>
                  <ChevronRight size={16} />
                </Button>
              </div>
            </div>

            <div className="calendar-week-grid">
              {weekDays.map((day) => {
                const dayTasks = tasksByDate.get(day.key) || [];
                const dayMilestones = milestonesByDate.get(day.key) || [];
                const isToday = day.key === todayKey;
                const isSelected = day.key === selectedKey;

                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => setSelectedKey(day.key)}
                    className={[
                      'calendar-week-col',
                      isToday ? 'today' : '',
                      isSelected ? 'selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div className="calendar-week-head">
                      <span className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {day.weekday}
                      </span>
                      <span className="font-mono" style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                        {day.monthShort} {day.dayNum}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', width: '100%' }}>
                      {dayMilestones.map((m) => (
                        <div
                          key={m._id}
                          className="calendar-pill calendar-pill-milestone"
                          style={{ borderLeft: `3px solid ${m.projectColor}` }}
                        >
                          <Flag size={10} style={{ marginRight: '3px' }} />
                          {m.title}
                        </div>
                      ))}
                      {dayTasks.map((t) => (
                        <div
                          key={t._id}
                          className={`calendar-pill ${
                            PRIORITY_PILL_CLASS[t.priority] || 'calendar-pill-low'
                          }`}
                        >
                          {t.title}
                        </div>
                      ))}
                      {dayTasks.length === 0 && dayMilestones.length === 0 && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          Free
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card
            title="Selected Day"
            subtitle={selectedKey}
            action={<CalendarIcon size={18} color="var(--accent-mint)" />}
          >
            {renderSelectedDayContent()}
          </Card>
        </div>
      ) : (
        /* Monthly Grid View */
        <div className="calendar-layout">
          <Card>
            <div className="calendar-toolbar">
              <h3 className="calendar-month-label">{monthLabel}</h3>
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handlePrev}
                  aria-label="Previous month"
                >
                  <ChevronLeft size={16} />
                </Button>
                <Button variant="secondary" size="sm" onClick={handleJumpToday}>
                  Today
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleNext}
                  aria-label="Next month"
                >
                  <ChevronRight size={16} />
                </Button>
              </div>
            </div>

            <div className="calendar-weekdays">
              {WEEKDAYS.map((day) => (
                <div key={day} className="calendar-weekday">
                  {day}
                </div>
              ))}
            </div>

            <div className="calendar-grid">
              {calendarCells.map((cell) => {
                const dayTasks = tasksByDate.get(cell.key) || [];
                const dayMilestones = milestonesByDate.get(cell.key) || [];
                const totalItems = dayTasks.length + dayMilestones.length;
                const isToday = cell.key === todayKey;
                const isSelected = cell.key === selectedKey;

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => setSelectedKey(cell.key)}
                    className={[
                      'calendar-cell',
                      !cell.inCurrentMonth ? 'muted' : '',
                      isToday ? 'today' : '',
                      isSelected ? 'selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div className="calendar-day-num">
                      <span>{cell.day}</span>
                      {totalItems > 0 && (
                        <span
                          style={{
                            color: 'var(--accent-mint)',
                            fontSize: '0.7rem',
                          }}
                        >
                          {totalItems}
                        </span>
                      )}
                    </div>

                    {dayMilestones.slice(0, 1).map((m) => (
                      <div
                        key={m._id}
                        className="calendar-pill calendar-pill-milestone"
                        style={{ borderLeft: `2px solid ${m.projectColor}` }}
                      >
                        &#9873; {m.title}
                      </div>
                    ))}
                    {dayTasks.slice(0, 2).map((t) => (
                      <div
                        key={t._id}
                        className={`calendar-pill ${
                          PRIORITY_PILL_CLASS[t.priority] || 'calendar-pill-low'
                        }`}
                      >
                        {t.title}
                      </div>
                    ))}
                    {totalItems > 2 && (
                      <span
                        className="font-mono"
                        style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}
                      >
                        +{totalItems - 2} more
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </Card>

          <Card
            title="Selected Day"
            subtitle={selectedKey}
            action={<CalendarIcon size={18} color="var(--accent-mint)" />}
          >
            {renderSelectedDayContent()}
          </Card>
        </div>
      )}

      <TaskFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTask={editingTask}
        availableTasks={tasks}
        onSaved={() => loadCalendarData()}
      />
    </div>
  );
}

export default CalendarPage;

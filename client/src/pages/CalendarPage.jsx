import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { Badge, Button, Card, Spinner } from '../components/common';
import TaskFormModal from '../components/tasks/TaskFormModal';
import { useToast } from '../context/ToastContext';
import { fetchTasks, updateTask } from '../services/taskService';
import { TASK_STATUSES, toDateInputValue } from '../utils/taskHelpers';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const PRIORITY_PILL_CLASS = {
  High: 'calendar-pill-high',
  Medium: 'calendar-pill-medium',
  Low: 'calendar-pill-low',
};

const pad2 = (n) => String(n).padStart(2, '0');

const toMonthKey = (year, monthIndex, day) =>
  `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;

function CalendarPage() {
  const toast = useToast();
  const now = new Date();
  const todayKey = toMonthKey(now.getFullYear(), now.getMonth(), now.getDate());

  const [viewDate, setViewDate] = useState(
    () => new Date(now.getFullYear(), now.getMonth(), 1)
  );
  const [selectedKey, setSelectedKey] = useState(todayKey);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingTask, setEditingTask] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const loadCalendarTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const start = new Date(Date.UTC(year, month, 1, 0, 0, 0));
      const end = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59, 999));
      const data = await fetchTasks({
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        sortBy: 'dueDate',
        limit: 200,
      });
      setTasks(data.tasks || []);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load calendar deadlines.'
      );
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    loadCalendarTasks();
  }, [loadCalendarTasks]);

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

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells = [];

    for (let i = firstWeekday - 1; i >= 0; i -= 1) {
      const dayNum = daysInPrevMonth - i;
      const prevMonth = month === 0 ? 11 : month - 1;
      const prevYear = month === 0 ? year - 1 : year;
      cells.push({
        key: toMonthKey(prevYear, prevMonth, dayNum),
        day: dayNum,
        inCurrentMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        key: toMonthKey(year, month, d),
        day: d,
        inCurrentMonth: true,
      });
    }

    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const trailing = 7 - remainder;
      const nextMonth = month === 11 ? 0 : month + 1;
      const nextYear = month === 11 ? year + 1 : year;
      for (let d = 1; d <= trailing; d += 1) {
        cells.push({
          key: toMonthKey(nextYear, nextMonth, d),
          day: d,
          inCurrentMonth: false,
        });
      }
    }

    return cells;
  }, [year, month]);

  const selectedDayTasks = tasksByDate.get(selectedKey) || [];
  const monthLabel = viewDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handleStatusChange = async (taskId, nextStatus) => {
    try {
      await updateTask(taskId, { status: nextStatus });
      toast.success(`Updated status to ${nextStatus}`);
      loadCalendarTasks();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handlePrevMonth = () => {
    setViewDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate(new Date(year, month + 1, 1));
  };

  const handleJumpToday = () => {
    setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedKey(todayKey);
  };

  return (
    <div>
      <div className="tasks-header">
        <div>
          <h2 className="tasks-heading">Deadline Calendar</h2>
          <p className="tasks-subheading">
            Inspect monthly deadlines and jump straight into any date&apos;s deliverables.
          </p>
        </div>

        <Link to={`/add-task?dueDate=${selectedKey}`}>
          <Button variant="primary" size="sm">
            <Plus size={15} />
            <span>Add Task for {selectedKey}</span>
          </Button>
        </Link>
      </div>

      {error && (
        <div className="alert-banner alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{error}</span>
          <Button variant="secondary" size="sm" onClick={loadCalendarTasks}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <Spinner label="Loading calendar deadlines..." />
      ) : (
        <div className="calendar-layout">
          <Card>
            <div className="calendar-toolbar">
              <h3 className="calendar-month-label">{monthLabel}</h3>
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handlePrevMonth}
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
                  onClick={handleNextMonth}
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
                      {dayTasks.length > 0 && (
                        <span
                          style={{
                            color: 'var(--accent-mint)',
                            fontSize: '0.7rem',
                          }}
                        >
                          {dayTasks.length}
                        </span>
                      )}
                    </div>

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
                    {dayTasks.length > 2 && (
                      <span
                        className="font-mono"
                        style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}
                      >
                        +{dayTasks.length - 2} more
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
            {selectedDayTasks.length === 0 ? (
              <div style={{ padding: '1rem 0', color: 'var(--text-secondary)' }}>
                <p style={{ fontSize: '0.9rem', marginBottom: '1rem' }}>
                  No tasks scheduled for <span className="font-mono">{selectedKey}</span>.
                </p>
                <Link to={`/add-task?dueDate=${selectedKey}`}>
                  <Button variant="secondary" size="sm">
                    <Plus size={15} />
                    <span>Schedule Task</span>
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="task-mini-list">
                {selectedDayTasks.map((task) => (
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
                      <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>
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
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <TaskFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTask={editingTask}
        onSaved={() => loadCalendarTasks()}
      />
    </div>
  );
}

export default CalendarPage;

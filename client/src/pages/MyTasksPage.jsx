import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Search,
  Plus,
  LayoutGrid,
  List,
  Calendar,
  Pencil,
  Trash2,
  AlertCircle,
  CheckSquare,
  Download,
  Play,
} from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  Modal,
  Spinner,
} from '../components/common';
import TaskFormModal from '../components/tasks/TaskFormModal';
import useDebounce from '../hooks/useDebounce';
import {
  deleteTask,
  fetchTasks,
  updateTask,
} from '../services/taskService';
import { useToast } from '../context/ToastContext';
import { exportTasksToCSV } from '../utils/exportCsv';
import {
  TASK_STATUSES,
  formatDueDate,
  isTaskOverdue,
} from '../utils/taskHelpers';

const COLUMN_META = [
  { status: 'Pending', dotClass: 'kanban-dot-pending' },
  { status: 'In Progress', dotClass: 'kanban-dot-progress' },
  { status: 'Completed', dotClass: 'kanban-dot-completed' },
];

const PRIORITY_BORDER_CLASS = {
  High: 'task-card-priority-high',
  Medium: 'task-card-priority-medium',
  Low: 'task-card-priority-low',
};

function MyTasksPage() {
  const toast = useToast();
  const { startFocus } = useOutletContext() || {};

  const [tasks, setTasks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  // Filters & View State
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('-createdAt');
  const [viewMode, setViewMode] = useState('board');

  // Drag-and-Drop State
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverStatus, setDragOverStatus] = useState(null);

  // Modal States
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setFetchError('');
    try {
      const data = await fetchTasks({
        search: debouncedSearch,
        priority: priorityFilter,
        status: statusFilter,
        sortBy,
        limit: 100,
      });
      setTasks(data.tasks || []);
      setTotal(data.total ?? (data.tasks?.length || 0));
    } catch (error) {
      setFetchError(
        error.response?.data?.message || 'Unable to load your tasks.'
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, priorityFilter, statusFilter, sortBy]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    const handleTaskUpdated = () => {
      loadTasks();
    };
    window.addEventListener('taskflow:task-updated', handleTaskUpdated);
    return () =>
      window.removeEventListener('taskflow:task-updated', handleTaskUpdated);
  }, [loadTasks]);

  const handleExportCsv = () => {
    if (tasks.length === 0) return;
    exportTasksToCSV(tasks, 'taskflow-my-tasks.csv');
    toast.success(`Exported ${tasks.length} task(s) to CSV`);
  };

  const handleOpenCreate = () => {
    setEditingTask(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (task) => {
    setEditingTask(task);
    setFormModalOpen(true);
  };

  const handleStatusChange = async (taskId, nextStatus) => {
    const previousTasks = tasks;
    setTasks((prev) =>
      prev.map((item) =>
        item._id === taskId ? { ...item, status: nextStatus } : item
      )
    );

    try {
      const data = await updateTask(taskId, { status: nextStatus });
      setTasks((prev) =>
        prev.map((item) => (item._id === taskId ? data.task : item))
      );
      toast.success(`Moved to ${nextStatus}`);
    } catch (error) {
      setTasks(previousTasks);
      toast.error(
        error.response?.data?.message || 'Failed to update task status'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTask) return;
    setDeletingBusy(true);
    try {
      await deleteTask(deletingTask._id);
      toast.success('Task deleted successfully');
      setDeletingTask(null);
      loadTasks();
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Failed to delete task'
      );
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setPriorityFilter('');
    setStatusFilter('');
    setSortBy('-createdAt');
  };

  const hasActiveFilters = Boolean(
    searchInput || priorityFilter || statusFilter
  );

  const visibleColumns = statusFilter
    ? COLUMN_META.filter((c) => c.status === statusFilter)
    : COLUMN_META;

  return (
    <div>
      <div className="tasks-header">
        <div>
          <h2 className="tasks-heading">My Tasks</h2>
          <p className="tasks-subheading">
            Manage priorities, track status transitions, and hit every deadline.
          </p>
        </div>
        <span className="kbd-badge">{total} total</span>
      </div>

      {/* Top Filter Bar */}
      <div className="filter-bar">
        <div className="filter-controls">
          <div className="search-box">
            <Search size={16} className="search-box-icon" />
            <input
              type="search"
              className="form-control"
              placeholder="Search tasks by title or description..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search tasks"
            />
          </div>

          <select
            className="form-control filter-select"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            className="form-control filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            className="form-control filter-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort tasks"
          >
            <option value="-createdAt">Newest First</option>
            <option value="createdAt">Oldest First</option>
            <option value="dueDate">Due Date (Soonest)</option>
            <option value="-dueDate">Due Date (Latest)</option>
            <option value="-priority">Priority (High &rarr; Low)</option>
          </select>
        </div>

        <div className="filter-actions">
          <div className="view-switcher" role="group" aria-label="View mode">
            <button
              type="button"
              className={`view-switch-btn ${
                viewMode === 'board' ? 'active' : ''
              }`}
              onClick={() => setViewMode('board')}
            >
              <LayoutGrid size={15} />
              <span>Board</span>
            </button>
            <button
              type="button"
              className={`view-switch-btn ${
                viewMode === 'list' ? 'active' : ''
              }`}
              onClick={() => setViewMode('list')}
            >
              <List size={15} />
              <span>List</span>
            </button>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportCsv}
            disabled={tasks.length === 0}
          >
            <Download size={15} />
            <span>Export CSV</span>
          </Button>

          <Button variant="primary" size="sm" onClick={handleOpenCreate}>
            <Plus size={16} />
            <span>New Task</span>
          </Button>
        </div>
      </div>

      {/* Content Area */}
      {loading ? (
        <Spinner label="Loading your tasks..." />
      ) : fetchError ? (
        <div className="alert-banner alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{fetchError}</span>
          <Button variant="secondary" size="sm" onClick={loadTasks}>
            Retry
          </Button>
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={
            hasActiveFilters
              ? 'No tasks match your filters'
              : 'Your task workspace is empty'
          }
          description={
            hasActiveFilters
              ? 'Try adjusting your search query or clearing active filters.'
              : 'Create your first task to start organizing priorities and deadlines.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" onClick={handleClearFilters}>
                Clear Filters
              </Button>
            ) : (
              <Button variant="primary" onClick={handleOpenCreate}>
                <Plus size={16} />
                <span>Create First Task</span>
              </Button>
            )
          }
        />
      ) : viewMode === 'board' ? (
        /* Kanban Board View */
        <div
          className="kanban-board"
          style={
            visibleColumns.length === 1
              ? { gridTemplateColumns: '1fr' }
              : undefined
          }
        >
          {visibleColumns.map(({ status, dotClass }) => {
            const columnTasks = tasks.filter((t) => t.status === status);
            const isDropActive = dragOverStatus === status;
            return (
              <section
                key={status}
                className={`kanban-column ${
                  isDropActive ? 'kanban-column-drop-active' : ''
                }`}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverStatus !== status) setDragOverStatus(status);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) {
                    setDragOverStatus(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const droppedId =
                    e.dataTransfer.getData('text/plain') || draggedTaskId;
                  setDragOverStatus(null);
                  setDraggedTaskId(null);
                  if (!droppedId) return;
                  const droppedTask = tasks.find((t) => t._id === droppedId);
                  if (droppedTask && droppedTask.status !== status) {
                    handleStatusChange(droppedId, status);
                  }
                }}
              >
                <div className="kanban-col-header">
                  <div className="kanban-col-title">
                    <span className={`kanban-dot ${dotClass}`} />
                    <span>{status}</span>
                  </div>
                  <span className="kbd-badge">{columnTasks.length}</span>
                </div>

                {columnTasks.length === 0 ? (
                  <div className="kanban-col-empty">No {status.toLowerCase()} tasks</div>
                ) : (
                  columnTasks.map((task) => {
                    const overdue = isTaskOverdue(task);
                    const isDragging = draggedTaskId === task._id;
                    const subtasks = Array.isArray(task.subtasks)
                      ? task.subtasks
                      : [];
                    const doneSubtasks = subtasks.filter(
                      (s) => s.completed
                    ).length;
                    const subtaskPct =
                      subtasks.length > 0
                        ? Math.round((doneSubtasks / subtasks.length) * 100)
                        : 0;
                    return (
                      <article
                        key={task._id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedTaskId(task._id);
                          e.dataTransfer.setData('text/plain', task._id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDragOverStatus(null);
                        }}
                        className={`task-card ${
                          PRIORITY_BORDER_CLASS[task.priority] || ''
                        } ${isDragging ? 'task-card-dragging' : ''}`}
                      >
                        <div className="task-card-top">
                          <h3 className="task-card-title">{task.title}</h3>
                          <Badge label={task.priority} />
                        </div>

                        {task.description && (
                          <p className="task-card-desc">{task.description}</p>
                        )}

                        {subtasks.length > 0 && (
                          <div className="task-subtask-bar">
                            <div className="task-subtask-head font-mono">
                              <span>
                                &#10003; {doneSubtasks}/{subtasks.length}
                              </span>
                              <span>{subtaskPct}%</span>
                            </div>
                            <div className="subtask-progress-track">
                              <div
                                className="subtask-progress-fill"
                                style={{ width: `${subtaskPct}%` }}
                              />
                            </div>
                          </div>
                        )}

                        <div className="task-card-meta">
                          <span
                            className={`task-due ${
                              overdue ? 'task-due-overdue' : ''
                            }`}
                          >
                            <Calendar size={13} />
                            <span>
                              {formatDueDate(task.dueDate)}
                              {overdue ? ' • Overdue' : ''}
                            </span>
                          </span>
                        </div>

                        <div className="task-card-footer">
                          <select
                            className="status-mini-select"
                            value={task.status}
                            onChange={(e) =>
                              handleStatusChange(task._id, e.target.value)
                            }
                            aria-label={`Change status for ${task.title}`}
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>

                          <div className="task-icon-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              title="Start Focus Timer"
                              onClick={() => startFocus?.(task)}
                              aria-label={`Focus on ${task.title}`}
                            >
                              <Play size={14} color="var(--accent-mint)" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => handleOpenEdit(task)}
                              aria-label={`Edit ${task.title}`}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn-danger"
                              onClick={() => setDeletingTask(task)}
                              aria-label={`Delete ${task.title}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </section>
            );
          })}
        </div>
      ) : (
        /* Compact List View */
        <div className="table-wrap">
          <table className="tasks-table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Due Date</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => {
                const overdue = isTaskOverdue(task);
                return (
                  <tr key={task._id}>
                    <td>
                      <div className="table-task-title">{task.title}</div>
                      {task.description && (
                        <div className="table-task-desc">{task.description}</div>
                      )}
                      {Array.isArray(task.subtasks) &&
                        task.subtasks.length > 0 && (
                          <div
                            className="font-mono"
                            style={{
                              fontSize: '0.72rem',
                              color: 'var(--accent-mint)',
                              marginTop: '0.2rem',
                            }}
                          >
                            &#10003;{' '}
                            {task.subtasks.filter((s) => s.completed).length}/
                            {task.subtasks.length} subtasks
                          </div>
                        )}
                    </td>
                    <td>
                      <Badge label={task.priority} />
                    </td>
                    <td>
                      <select
                        className="status-mini-select"
                        value={task.status}
                        onChange={(e) =>
                          handleStatusChange(task._id, e.target.value)
                        }
                        aria-label={`Change status for ${task.title}`}
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <span
                        className={`task-due ${
                          overdue ? 'task-due-overdue' : ''
                        }`}
                      >
                        <Calendar size={13} />
                        <span>
                          {formatDueDate(task.dueDate)}
                          {overdue ? ' • Overdue' : ''}
                        </span>
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="task-icon-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Start Focus Timer"
                          onClick={() => startFocus?.(task)}
                          aria-label={`Focus on ${task.title}`}
                        >
                          <Play size={14} color="var(--accent-mint)" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => handleOpenEdit(task)}
                          aria-label={`Edit ${task.title}`}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-danger"
                          onClick={() => setDeletingTask(task)}
                          aria-label={`Delete ${task.title}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      <TaskFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        initialTask={editingTask}
        onSaved={() => loadTasks()}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingTask)}
        onClose={() => !deletingBusy && setDeletingTask(null)}
        title="Delete Task"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          Are you sure you want to permanently delete{' '}
          <strong style={{ color: 'var(--text-primary)' }}>
            {deletingTask?.title}
          </strong>
          ? This action cannot be undone.
        </p>
        <div
          style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}
        >
          <Button
            variant="secondary"
            onClick={() => setDeletingTask(null)}
            disabled={deletingBusy}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={deletingBusy}
            onClick={handleConfirmDelete}
          >
            {deletingBusy ? 'Deleting...' : 'Delete Task'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export default MyTasksPage;

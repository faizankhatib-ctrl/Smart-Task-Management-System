import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  FolderKanban,
  GitBranch,
  Hash,
  Link as LinkIcon,
  Paperclip,
  Pencil,
  Play,
  Plus,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Badge, Button } from '../common';
import TaskComments from './TaskComments';
import { toggleTaskSubtask, updateTask } from '../../services/taskService';
import { useToast } from '../../context/ToastContext';
import {
  TASK_STATUSES,
  formatDueDate,
  formatRelativeTime,
  getBlockingDependencies,
  isTaskOverdue,
} from '../../utils/taskHelpers';

function TaskDetailDrawer({
  task,
  isOpen,
  onClose,
  onTaskUpdated,
  onEdit,
  onDelete,
  onStartFocus,
}) {
  const toast = useToast();
  const attachFileRef = useRef(null);
  const [busySubtaskId, setBusySubtaskId] = useState(null);
  const [loggingHours, setLoggingHours] = useState(false);
  const [attachLinkOpen, setAttachLinkOpen] = useState(false);
  const [attachTitle, setAttachTitle] = useState('');
  const [attachUrl, setAttachUrl] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !task) return null;

  const overdue = isTaskOverdue(task);
  const blockingDeps = getBlockingDependencies(task);
  const dependencies = Array.isArray(task.dependencies) ? task.dependencies : [];
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const tags = Array.isArray(task.tags) ? task.tags : [];
  const doneCount = subtasks.filter((s) => s.completed).length;
  const subtaskPct =
    subtasks.length > 0 ? Math.round((doneCount / subtasks.length) * 100) : 0;

  const handleStatusChange = async (nextStatus) => {
    try {
      const data = await updateTask(task._id, { status: nextStatus });
      onTaskUpdated?.(data.task);
      toast.success(`Moved to ${nextStatus}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleToggleSubtask = async (subtask) => {
    if (!subtask?._id) return;
    setBusySubtaskId(subtask._id);
    const nextCompleted = !subtask.completed;

    // Optimistic preview
    const optimisticTask = {
      ...task,
      subtasks: subtasks.map((s) =>
        s._id === subtask._id ? { ...s, completed: nextCompleted } : s
      ),
    };
    onTaskUpdated?.(optimisticTask);

    try {
      const data = await toggleTaskSubtask(task._id, subtask._id, nextCompleted);
      onTaskUpdated?.(data.task);
    } catch (err) {
      onTaskUpdated?.(task);
      toast.error(err.response?.data?.message || 'Failed to toggle subtask');
    } finally {
      setBusySubtaskId(null);
    }
  };

  const handleQuickLogHour = async (delta) => {
    setLoggingHours(true);
    const nextHours = Math.max(
      0,
      Math.round(((Number(task.actualHours) || 0) + delta) * 10) / 10
    );
    try {
      const data = await updateTask(task._id, { actualHours: nextHours });
      onTaskUpdated?.(data.task);
      toast.success(`Logged ${nextHours}h actual time`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to log time');
    } finally {
      setLoggingHours(false);
    }
  };

  const attachments = Array.isArray(task.attachments) ? task.attachments : [];

  const handleSaveAttachments = async (nextAttachments, successMsg) => {
    try {
      const data = await updateTask(task._id, { attachments: nextAttachments });
      onTaskUpdated?.(data.task);
      if (successMsg) toast.success(successMsg);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update attachments');
    }
  };

  const handleTaskFileSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 120 * 1024) {
      toast.error('Please keep uploaded files under 120 KB, or attach an external link.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      handleSaveAttachments(
        [
          ...attachments,
          {
            name: file.name,
            url: String(reader.result),
            size: file.size,
            type: file.type || 'file',
          },
        ],
        'File attached to task'
      );
    };
    reader.readAsDataURL(file);
  };

  const handleAddTaskLink = () => {
    const url = attachUrl.trim();
    const name = attachTitle.trim() || url;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      toast.error('Link URL must start with http:// or https://');
      return;
    }
    handleSaveAttachments(
      [...attachments, { name, url, size: 0, type: 'link' }],
      'Link attached to task'
    );
    setAttachTitle('');
    setAttachUrl('');
    setAttachLinkOpen(false);
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Task details"
      onClick={onClose}
    >
      <aside className="task-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="task-drawer-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span className="category-chip">
              <FolderKanban size={12} />
              <span>{task.category || 'General'}</span>
            </span>
            <Badge label={task.priority} />
            {blockingDeps.length > 0 && (
              <span className="blocked-pill">
                <AlertTriangle size={12} />
                <span>Blocked ({blockingDeps.length})</span>
              </span>
            )}
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close task details"
          >
            <X size={18} />
          </button>
        </div>

        <div className="task-drawer-body">
          <h2 className="task-drawer-title">{task.title}</h2>

          <div className="task-drawer-toolbar">
            <select
              className="status-mini-select"
              value={task.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              aria-label="Change task status"
            >
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onStartFocus?.(task);
              }}
            >
              <Play size={14} color="var(--accent-mint)" />
              <span>Focus</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose();
                onEdit?.(task);
              }}
            >
              <Pencil size={14} />
              <span>Edit</span>
            </Button>

            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                onClose();
                onDelete?.(task);
              }}
            >
              <Trash2 size={14} />
              <span>Delete</span>
            </Button>
          </div>

          {/* Description */}
          <div className="drawer-section">
            <div className="drawer-section-label">Description</div>
            <p className="drawer-description">
              {task.description || 'No description provided for this task.'}
            </p>
          </div>

          {/* Metrics Grid */}
          <div className="drawer-metrics-grid">
            <div className="drawer-metric-box">
              <span className="drawer-metric-label">Assignee</span>
              <span className="drawer-metric-val">
                <UserIcon size={14} color="var(--accent-mint)" />
                <span>
                  {task.assignee?.name
                    ? `${task.assignee.name} (${task.assignee.role || 'Member'})`
                    : 'Unassigned'}
                </span>
              </span>
            </div>

            <div className="drawer-metric-box">
              <span className="drawer-metric-label">Due Date</span>
              <span
                className={`drawer-metric-val font-mono ${
                  overdue ? 'task-due-overdue' : ''
                }`}
              >
                <Calendar size={14} />
                <span>
                  {formatDueDate(task.dueDate)}
                  {overdue ? ' • Overdue' : ''}
                </span>
              </span>
            </div>

            <div className="drawer-metric-box">
              <span className="drawer-metric-label">Estimated vs Actual</span>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                }}
              >
                <span className="drawer-metric-val font-mono">
                  <Clock size={14} />
                  <span>
                    {task.actualHours || 0}h / {task.estimatedHours || 0}h
                  </span>
                </span>
                <button
                  type="button"
                  className="kbd-badge"
                  disabled={loggingHours}
                  onClick={() => handleQuickLogHour(0.5)}
                  title="Log +0.5 actual hours"
                >
                  +0.5h
                </button>
              </div>
            </div>
          </div>

          {/* Tags */}
          <div className="drawer-section">
            <div className="drawer-section-label">Tags</div>
            {tags.length === 0 ? (
              <p className="form-helper-text">No tags assigned.</p>
            ) : (
              <div className="tag-list">
                {tags.map((tag) => (
                  <span key={tag} className="tag-chip font-mono">
                    <Hash size={11} />
                    <span>{tag}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Dependencies */}
          <div className="drawer-section">
            <div className="drawer-section-label">
              Dependencies ({dependencies.length})
            </div>
            {dependencies.length === 0 ? (
              <p className="form-helper-text">
                No blocking tasks linked. Ready to execute.
              </p>
            ) : (
              <div className="drawer-dep-list">
                {dependencies.map((dep) => {
                  const isDone = dep.status === 'Completed';
                  return (
                    <div key={dep._id || dep} className="drawer-dep-row">
                      <span
                        className="drawer-dep-status"
                        style={{
                          color: isDone
                            ? 'var(--accent-mint)'
                            : 'var(--accent-amber)',
                        }}
                      >
                        <GitBranch size={14} />
                      </span>
                      <span
                        style={{
                          flex: 1,
                          minWidth: 0,
                          fontSize: '0.86rem',
                          textDecoration: isDone ? 'line-through' : 'none',
                          color: isDone
                            ? 'var(--text-muted)'
                            : 'var(--text-primary)',
                        }}
                      >
                        {dep.title || 'Linked Task'}
                      </span>
                      <Badge label={dep.status || 'Pending'} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Inline Subtask Toggling */}
          <div className="drawer-section">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '0.5rem',
              }}
            >
              <span className="drawer-section-label" style={{ marginBottom: 0 }}>
                Subtasks ({doneCount}/{subtasks.length})
              </span>
              {subtasks.length > 0 && (
                <span className="kbd-badge font-mono">{subtaskPct}%</span>
              )}
            </div>

            {subtasks.length > 0 && (
              <div className="subtask-progress-track" style={{ marginBottom: '0.75rem' }}>
                <div
                  className="subtask-progress-fill"
                  style={{ width: `${subtaskPct}%` }}
                />
              </div>
            )}

            {subtasks.length === 0 ? (
              <p className="form-helper-text">
                No subtasks yet. Click Edit to add checklist steps.
              </p>
            ) : (
              <div className="subtask-form-list" style={{ maxHeight: 'none' }}>
                {subtasks.map((item) => (
                  <div key={item._id || item.title} className="subtask-form-item">
                    <button
                      type="button"
                      className={`dash-check-btn ${
                        item.completed ? 'checked' : ''
                      }`}
                      disabled={busySubtaskId === item._id}
                      onClick={() => handleToggleSubtask(item)}
                      aria-label={
                        item.completed
                          ? `Mark ${item.title} incomplete`
                          : `Mark ${item.title} complete`
                      }
                    >
                      {item.completed && <Check size={12} strokeWidth={3} />}
                    </button>
                    <span
                      className={`subtask-form-text ${
                        item.completed ? 'is-done' : ''
                      }`}
                    >
                      {item.title}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Attachments & File Sharing */}
          <div className="drawer-section">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <span className="drawer-section-label" style={{ marginBottom: 0 }}>
                Attachments ({attachments.length})
              </span>
              <div style={{ display: 'flex', gap: '0.35rem' }}>
                <input
                  ref={attachFileRef}
                  type="file"
                  onChange={handleTaskFileSelect}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  className="kbd-badge"
                  onClick={() => attachFileRef.current?.click()}
                >
                  <Paperclip size={11} /> File
                </button>
                <button
                  type="button"
                  className="kbd-badge"
                  onClick={() => setAttachLinkOpen((v) => !v)}
                >
                  <LinkIcon size={11} /> Link
                </button>
              </div>
            </div>

            {attachLinkOpen && (
              <div className="project-inline-form" style={{ marginTop: '0.35rem' }}>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Title"
                  value={attachTitle}
                  onChange={(e) => setAttachTitle(e.target.value)}
                />
                <input
                  type="url"
                  className="form-control"
                  placeholder="https://..."
                  value={attachUrl}
                  onChange={(e) => setAttachUrl(e.target.value)}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleAddTaskLink}
                >
                  <Plus size={13} />
                </Button>
              </div>
            )}

            {attachments.length === 0 ? (
              <p className="form-helper-text">No files or links attached.</p>
            ) : (
              <div className="tag-list">
                {attachments.map((att, idx) => (
                  <span key={att._id || idx} className="tag-chip font-mono">
                    <a
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={att.url.startsWith('data:') ? att.name : undefined}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                    >
                      <Paperclip size={10} />
                      <span>{att.name}</span>
                      <ExternalLink size={10} />
                    </a>
                    <button
                      type="button"
                      className="tag-chip-remove"
                      onClick={() =>
                        handleSaveAttachments(
                          attachments.filter((_, i) => i !== idx),
                          'Attachment removed'
                        )
                      }
                      aria-label={`Remove ${att.name}`}
                    >
                      <X size={10} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Inline Comments & @Mentions */}
          <TaskComments entityType="task" entityId={task._id} />

          <div
            className="font-mono"
            style={{
              fontSize: '0.74rem',
              color: 'var(--text-muted)',
              paddingTop: '0.75rem',
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            Updated {formatRelativeTime(task.updatedAt) || 'recently'}
          </div>
        </div>
      </aside>
    </div>
  );
}

export default TaskDetailDrawer;

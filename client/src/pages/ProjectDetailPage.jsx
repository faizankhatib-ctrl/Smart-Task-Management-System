import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  Columns3,
  ExternalLink,
  FileText,
  Flag,
  MessageSquare,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Spinner,
} from '../components/common';
import TaskFormModal from '../components/tasks/TaskFormModal';
import TaskDetailDrawer from '../components/tasks/TaskDetailDrawer';
import TaskComments from '../components/tasks/TaskComments';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { fetchEntityActivity } from '../services/commentService';
import {
  addProjectColumn,
  addProjectDocument,
  addProjectMilestone,
  deleteProjectColumn,
  deleteProjectDocument,
  deleteProjectMilestone,
  fetchProjectById,
  toggleProjectMilestone,
  updateProjectColumn,
} from '../services/projectService';
import { deleteTask, updateTask } from '../services/taskService';
import {
  formatDueDate,
  formatRelativeTime,
  getBlockingDependencies,
  isTaskOverdue,
} from '../utils/taskHelpers';

const PRIORITY_BORDER_CLASS = {
  High: 'task-card-priority-high',
  Medium: 'task-card-priority-medium',
  Low: 'task-card-priority-low',
};

function ProjectDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const { socket, joinProjectRoom, leaveProjectRoom } = useSocket();
  const { startFocus } = useOutletContext() || {};

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('board');

  // Drag & Drop State
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  // Column Management State
  const [newColumnTitle, setNewColumnTitle] = useState('');
  const [addingColumn, setAddingColumn] = useState(false);
  const [editingColId, setEditingColId] = useState(null);
  const [editingColTitle, setEditingColTitle] = useState('');

  // Milestone Form State
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDue, setMilestoneDue] = useState('');
  const [addingMilestone, setAddingMilestone] = useState(false);

  // Document Form State
  const [docTitle, setDocTitle] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [addingDoc, setAddingDoc] = useState(false);

  // Task Modal / Drawer / Delete / Activity
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [detailTask, setDetailTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [activities, setActivities] = useState([]);
  const [loadingActivity, setLoadingActivity] = useState(false);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchProjectById(id);
      setProject(data.project);
      setTasks(data.tasks || []);
      setDetailTask((prev) =>
        prev ? (data.tasks || []).find((t) => t._id === prev._id) || prev : null
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load project.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  useEffect(() => {
    if (activeTab === 'activity' && id) {
      setLoadingActivity(true);
      fetchEntityActivity('project', id)
        .then((res) => setActivities(res.activities || []))
        .catch(() => {})
        .finally(() => setLoadingActivity(false));
    }
  }, [activeTab, id]);

  // Live Socket.io room sync for project Kanban & updates
  useEffect(() => {
    if (!id || !socket) return undefined;
    joinProjectRoom(id);

    const handleTaskSync = ({ task: updated }) => {
      if (!updated || String(updated.project?._id || updated.project) !== String(id)) {
        return;
      }
      setTasks((prev) => {
        const exists = prev.some((t) => t._id === updated._id);
        return exists
          ? prev.map((t) => (t._id === updated._id ? updated : t))
          : [updated, ...prev];
      });
    };

    const handleProjectSync = ({ project: updatedProject }) => {
      if (updatedProject && String(updatedProject._id) === String(id)) {
        setProject(updatedProject);
      }
    };

    socket.on('task:updated', handleTaskSync);
    socket.on('project:updated', handleProjectSync);

    return () => {
      socket.off('task:updated', handleTaskSync);
      socket.off('project:updated', handleProjectSync);
      leaveProjectRoom(id);
    };
  }, [id, socket, joinProjectRoom, leaveProjectRoom]);

  const handleMoveTaskColumn = async (task, targetColKey) => {
    const previousTasks = tasks;
    const syncedStatus =
      targetColKey === 'Pending' ||
      targetColKey === 'In Progress' ||
      targetColKey === 'Completed'
        ? targetColKey
        : task.status;

    setTasks((prev) =>
      prev.map((t) =>
        t._id === task._id
          ? { ...t, columnId: targetColKey, status: syncedStatus }
          : t
      )
    );

    try {
      const data = await updateTask(task._id, {
        columnId: targetColKey,
        status: syncedStatus,
      });
      setTasks((prev) =>
        prev.map((t) => (t._id === task._id ? data.task : t))
      );
      toast.success(`Moved to ${targetColKey}`);
    } catch (err) {
      setTasks(previousTasks);
      toast.error(err.response?.data?.message || 'Failed to move task');
    }
  };

  const handleAddColumn = async (e) => {
    e.preventDefault();
    const trimmed = newColumnTitle.trim();
    if (!trimmed) return;
    setAddingColumn(true);
    try {
      const data = await addProjectColumn(id, trimmed);
      setProject(data.project);
      setNewColumnTitle('');
      toast.success(`Added column "${trimmed}"`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add column');
    } finally {
      setAddingColumn(false);
    }
  };

  const handleRenameColumn = async (columnId) => {
    const trimmed = editingColTitle.trim();
    if (!trimmed) return;
    try {
      const data = await updateProjectColumn(id, columnId, trimmed);
      setProject(data.project);
      setEditingColId(null);
      toast.success('Column renamed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to rename column');
    }
  };

  const handleDeleteColumn = async (columnId) => {
    try {
      const data = await deleteProjectColumn(id, columnId);
      setProject(data.project);
      toast.success('Column removed and tasks reassigned');
      loadProject();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove column');
    }
  };

  const handleAddMilestone = async (e) => {
    e.preventDefault();
    if (!milestoneTitle.trim()) return;
    setAddingMilestone(true);
    try {
      const data = await addProjectMilestone(id, {
        title: milestoneTitle.trim(),
        dueDate: milestoneDue || null,
      });
      setProject(data.project);
      setMilestoneTitle('');
      setMilestoneDue('');
      toast.success('Milestone added');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add milestone');
    } finally {
      setAddingMilestone(false);
    }
  };

  const handleToggleMilestone = async (milestoneId, currentCompleted) => {
    try {
      const data = await toggleProjectMilestone(id, milestoneId, {
        completed: !currentCompleted,
      });
      setProject(data.project);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update milestone');
    }
  };

  const handleDeleteMilestone = async (milestoneId) => {
    try {
      const data = await deleteProjectMilestone(id, milestoneId);
      setProject(data.project);
      toast.success('Milestone removed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove milestone');
    }
  };

  const handleAddDocument = async (e) => {
    e.preventDefault();
    if (!docTitle.trim() || !docUrl.trim()) return;
    setAddingDoc(true);
    try {
      const data = await addProjectDocument(id, {
        title: docTitle.trim(),
        url: docUrl.trim(),
      });
      setProject(data.project);
      setDocTitle('');
      setDocUrl('');
      toast.success('Document link added');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add document link');
    } finally {
      setAddingDoc(false);
    }
  };

  const handleDeleteDocument = async (docId) => {
    try {
      const data = await deleteProjectDocument(id, docId);
      setProject(data.project);
      toast.success('Document removed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete document');
    }
  };

  const handleConfirmDeleteTask = async () => {
    if (!deletingTask) return;
    setDeletingBusy(true);
    try {
      await deleteTask(deletingTask._id);
      toast.success('Task deleted');
      setDeletingTask(null);
      setDetailTask(null);
      loadProject();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete task');
    } finally {
      setDeletingBusy(false);
    }
  };

  if (loading) {
    return <Spinner label="Loading project workspace..." />;
  }

  if (error || !project) {
    return (
      <div className="alert-banner alert-error" role="alert">
        <AlertCircle size={18} />
        <span style={{ flex: 1 }}>{error || 'Project not found.'}</span>
        <Link to="/projects">
          <Button variant="secondary" size="sm">
            Back to Projects
          </Button>
        </Link>
      </div>
    );
  }

  const columns =
    Array.isArray(project.columns) && project.columns.length > 0
      ? [...project.columns].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      : [
          { _id: 'Pending', key: 'Pending', title: 'Pending' },
          { _id: 'In Progress', key: 'In Progress', title: 'In Progress' },
          { _id: 'Completed', key: 'Completed', title: 'Completed' },
        ];

  const milestones = Array.isArray(project.milestones)
    ? project.milestones
    : [];
  const documents = Array.isArray(project.documents) ? project.documents : [];
  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  const progress =
    tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <div>
      <div style={{ marginBottom: '0.85rem' }}>
        <Link
          to="/projects"
          className="auth-link"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontSize: '0.86rem',
          }}
        >
          <ArrowLeft size={15} />
          <span>Back to Projects</span>
        </Link>
      </div>

      {/* Project Hero Banner */}
      <Card
        className="project-detail-banner"
        style={{ borderTop: `3px solid ${project.color || '#00E5A3'}` }}
      >
        <div className="tasks-header" style={{ marginBottom: '0.85rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
              <span
                className="project-color-dot"
                style={{ background: project.color || '#00E5A3' }}
              />
              <h2 className="tasks-heading" style={{ marginBottom: 0 }}>
                {project.name}
              </h2>
              <span className="kbd-badge">{project.status}</span>
              <Badge label={project.priority} />
            </div>
            <p className="tasks-subheading">
              {project.description || 'Project workspace with custom Kanban columns and milestones.'}
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEditingTask({ project: project._id, columnId: columns[0]?.key });
              setTaskModalOpen(true);
            }}
          >
            <Plus size={16} />
            <span>Add Project Task</span>
          </Button>
        </div>

        <div className="project-banner-stats">
          <div style={{ flex: 1, minWidth: '200px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.78rem',
                marginBottom: '0.35rem',
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>
                Overall Progress
              </span>
              <span className="font-mono" style={{ color: 'var(--accent-mint)' }}>
                {completedCount}/{tasks.length} tasks ({progress}%)
              </span>
            </div>
            <div className="subtask-progress-track">
              <div
                className="subtask-progress-fill"
                style={{
                  width: `${progress}%`,
                  background: project.color || 'var(--accent-mint)',
                }}
              />
            </div>
          </div>

          <div className="project-banner-dates font-mono">
            <span>
              <Calendar size={13} /> {formatDueDate(project.startDate)} &rarr;{' '}
              {formatDueDate(project.endDate)}
            </span>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="project-tabs">
        <button
          type="button"
          className={`project-tab-btn ${activeTab === 'board' ? 'active' : ''}`}
          onClick={() => setActiveTab('board')}
        >
          <Columns3 size={15} />
          <span>Kanban Board ({tasks.length})</span>
        </button>
        <button
          type="button"
          className={`project-tab-btn ${
            activeTab === 'milestones' ? 'active' : ''
          }`}
          onClick={() => setActiveTab('milestones')}
        >
          <Flag size={15} />
          <span>Milestones ({milestones.length})</span>
        </button>
        <button
          type="button"
          className={`project-tab-btn ${
            activeTab === 'documents' ? 'active' : ''
          }`}
          onClick={() => setActiveTab('documents')}
        >
          <FileText size={15} />
          <span>Documents ({documents.length})</span>
        </button>
        <button
          type="button"
          className={`project-tab-btn ${
            activeTab === 'discussions' ? 'active' : ''
          }`}
          onClick={() => setActiveTab('discussions')}
        >
          <MessageSquare size={15} />
          <span>Discussions</span>
        </button>
        <button
          type="button"
          className={`project-tab-btn ${
            activeTab === 'activity' ? 'active' : ''
          }`}
          onClick={() => setActiveTab('activity')}
        >
          <Activity size={15} />
          <span>Activity</span>
        </button>
      </div>

      {/* Tab 1: Custom Kanban Board */}
      {activeTab === 'board' && (
        <div>
          <form onSubmit={handleAddColumn} className="project-col-toolbar">
            <input
              type="text"
              className="form-control"
              style={{ maxWidth: '280px' }}
              placeholder="Add workflow column (e.g., QA Review)..."
              value={newColumnTitle}
              maxLength={40}
              onChange={(e) => setNewColumnTitle(e.target.value)}
            />
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              loading={addingColumn}
            >
              <Plus size={15} />
              <span>Add Column</span>
            </Button>
          </form>

          <div
            className="project-kanban-scroll"
            style={{
              gridTemplateColumns: `repeat(${columns.length}, minmax(290px, 1fr))`,
            }}
          >
            {columns.map((col, idx) => {
              const colTasks = tasks.filter((t) => {
                const targetKey = t.columnId || t.status || columns[0].key;
                if (columns.some((c) => c.key === targetKey)) {
                  return targetKey === col.key;
                }
                return idx === 0;
              });
              const isDropActive = dragOverCol === col.key;

              return (
                <section
                  key={col._id || col.key}
                  className={`kanban-column ${
                    isDropActive ? 'kanban-column-drop-active' : ''
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverCol !== col.key) setDragOverCol(col.key);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setDragOverCol(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const droppedId =
                      e.dataTransfer.getData('text/plain') || draggedTaskId;
                    setDragOverCol(null);
                    setDraggedTaskId(null);
                    if (!droppedId) return;
                    const droppedTask = tasks.find((t) => t._id === droppedId);
                    if (droppedTask && droppedTask.columnId !== col.key) {
                      handleMoveTaskColumn(droppedTask, col.key);
                    }
                  }}
                >
                  <div className="kanban-col-header">
                    {editingColId === col._id ? (
                      <div style={{ display: 'flex', gap: '0.35rem', flex: 1 }}>
                        <input
                          type="text"
                          className="form-control"
                          style={{ padding: '0.3rem 0.5rem', fontSize: '0.84rem' }}
                          value={editingColTitle}
                          onChange={(e) => setEditingColTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRenameColumn(col._id);
                            if (e.key === 'Escape') setEditingColId(null);
                          }}
                          autoFocus
                        />
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => handleRenameColumn(col._id)}
                          aria-label="Save column title"
                        >
                          <Check size={14} color="var(--accent-mint)" />
                        </button>
                      </div>
                    ) : (
                      <div className="kanban-col-title">
                        <span
                          className="kanban-dot"
                          style={{
                            background:
                              col.key === 'Completed'
                                ? 'var(--accent-mint)'
                                : col.key === 'In Progress'
                                ? 'var(--accent-amber)'
                                : 'var(--accent-cyan)',
                          }}
                        />
                        <span>{col.title}</span>
                        <span className="kbd-badge">{colTasks.length}</span>
                      </div>
                    )}

                    <div className="task-icon-actions">
                      {col._id && editingColId !== col._id && (
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => {
                            setEditingColId(col._id);
                            setEditingColTitle(col.title);
                          }}
                          aria-label={`Rename ${col.title}`}
                        >
                          <Pencil size={13} />
                        </button>
                      )}
                      {col._id && columns.length > 1 && (
                        <button
                          type="button"
                          className="icon-btn icon-btn-danger"
                          onClick={() => handleDeleteColumn(col._id)}
                          aria-label={`Delete ${col.title}`}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {colTasks.length === 0 ? (
                    <div className="kanban-col-empty">
                      Drop tasks into {col.title}
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const overdue = isTaskOverdue(task);
                      const blocking = getBlockingDependencies(task);
                      return (
                        <article
                          key={task._id}
                          draggable
                          onClick={() => setDetailTask(task)}
                          onDragStart={(e) => {
                            setDraggedTaskId(task._id);
                            e.dataTransfer.setData('text/plain', task._id);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverCol(null);
                          }}
                          className={`task-card task-card-clickable ${
                            PRIORITY_BORDER_CLASS[task.priority] || ''
                          } ${
                            draggedTaskId === task._id
                              ? 'task-card-dragging'
                              : ''
                          }`}
                        >
                          <div className="task-card-top">
                            <h3 className="task-card-title">{task.title}</h3>
                            <Badge label={task.priority} />
                          </div>

                          {blocking.length > 0 && (
                            <span
                              className="blocked-pill"
                              style={{ width: 'fit-content' }}
                            >
                              <AlertTriangle size={11} /> Blocked
                            </span>
                          )}

                          <div className="task-card-meta">
                            <span
                              className={`task-due ${
                                overdue ? 'task-due-overdue' : ''
                              }`}
                            >
                              <Calendar size={12} />
                              <span>{formatDueDate(task.dueDate)}</span>
                            </span>

                            {task.assignee?.name && (
                              <span
                                className="assignee-chip"
                                title={`Assigned to ${task.assignee.name}`}
                              >
                                <span className="assignee-dot">
                                  {task.assignee.name
                                    .trim()
                                    .split(/\s+/)
                                    .slice(0, 2)
                                    .map((p) => p[0]?.toUpperCase())
                                    .join('')}
                                </span>
                                <span>{task.assignee.name.split(/\s+/)[0]}</span>
                              </span>
                            )}
                          </div>

                          <div
                            className="task-card-footer"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <select
                              className="status-mini-select"
                              value={task.columnId || col.key}
                              onChange={(e) =>
                                handleMoveTaskColumn(task, e.target.value)
                              }
                            >
                              {columns.map((c) => (
                                <option key={c.key} value={c.key}>
                                  {c.title}
                                </option>
                              ))}
                            </select>
                            <div className="task-icon-actions">
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => startFocus?.(task)}
                                aria-label="Start Focus Timer"
                              >
                                <Play size={14} color="var(--accent-mint)" />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => {
                                  setEditingTask(task);
                                  setTaskModalOpen(true);
                                }}
                                aria-label="Edit Task"
                              >
                                <Pencil size={14} />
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
        </div>
      )}

      {/* Tab 2: Milestones & Timeline */}
      {activeTab === 'milestones' && (
        <Card
          title="Project Milestones"
          subtitle="Track major checkpoints and deliverable deadlines"
        >
          <form onSubmit={handleAddMilestone} className="project-inline-form">
            <input
              type="text"
              className="form-control"
              placeholder="Milestone title (e.g., Beta API Freeze)..."
              value={milestoneTitle}
              maxLength={120}
              onChange={(e) => setMilestoneTitle(e.target.value)}
              required
            />
            <input
              type="date"
              className="form-control"
              style={{ maxWidth: '180px' }}
              value={milestoneDue}
              onChange={(e) => setMilestoneDue(e.target.value)}
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={addingMilestone}
            >
              <Plus size={15} />
              <span>Add Milestone</span>
            </Button>
          </form>

          {milestones.length === 0 ? (
            <EmptyState
              icon={Flag}
              title="No milestones yet"
              description="Add key checkpoints with target dates to monitor project delivery."
            />
          ) : (
            <div className="task-mini-list" style={{ marginTop: '1rem' }}>
              {milestones.map((m) => (
                <div key={m._id} className="task-mini-row">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
                    <button
                      type="button"
                      className={`dash-check-btn ${m.completed ? 'checked' : ''}`}
                      onClick={() => handleToggleMilestone(m._id, m.completed)}
                      aria-label={`Toggle milestone ${m.title}`}
                    >
                      {m.completed && <Check size={12} strokeWidth={3} />}
                    </button>
                    <div style={{ minWidth: 0 }}>
                      <div
                        className={`dash-task-title ${
                          m.completed ? 'is-done' : ''
                        }`}
                      >
                        {m.title}
                      </div>
                      <div className="task-due font-mono">
                        <Calendar size={11} />{' '}
                        {m.dueDate ? formatDueDate(m.dueDate) : 'No due date'}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Badge label={m.completed ? 'Completed' : 'Pending'} />
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      onClick={() => handleDeleteMilestone(m._id)}
                      aria-label={`Delete ${m.title}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Tab 3: Documents */}
      {activeTab === 'documents' && (
        <Card
          title="Project Documents"
          subtitle="Link specs, Figma prototypes, API docs, or PRs"
        >
          <form onSubmit={handleAddDocument} className="project-inline-form">
            <input
              type="text"
              className="form-control"
              placeholder="Document title (e.g., System Architecture Doc)..."
              value={docTitle}
              maxLength={120}
              onChange={(e) => setDocTitle(e.target.value)}
              required
            />
            <input
              type="url"
              className="form-control"
              placeholder="https://..."
              value={docUrl}
              maxLength={500}
              onChange={(e) => setDocUrl(e.target.value)}
              required
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={addingDoc}
            >
              <Plus size={15} />
              <span>Attach Link</span>
            </Button>
          </form>

          {documents.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No documents attached"
              description="Keep specs, design files, and reference links organized with this project."
            />
          ) : (
            <div className="task-mini-list" style={{ marginTop: '1rem' }}>
              {documents.map((doc) => (
                <div key={doc._id} className="task-mini-row">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                      {doc.title}
                    </div>
                    <div
                      className="font-mono"
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {doc.url}
                    </div>
                  </div>
                  <div className="task-icon-actions">
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      <ExternalLink size={13} />
                      <span>Open</span>
                    </a>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      onClick={() => handleDeleteDocument(doc._id)}
                      aria-label={`Remove ${doc.title}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Tab 4: Discussions */}
      {activeTab === 'discussions' && (
        <Card
          title="Project Discussions"
          subtitle="Collaborate with teammates using @mentions and attachments"
        >
          <TaskComments entityType="project" entityId={id} />
        </Card>
      )}

      {/* Tab 5: Activity History */}
      {activeTab === 'activity' && (
        <Card
          title="Project Activity History"
          subtitle="Audit log of project changes, tasks, and comments"
        >
          {loadingActivity ? (
            <Spinner label="Loading activity history..." />
          ) : activities.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No activity recorded yet"
              description="Changes to tasks, milestones, and discussions will appear here."
            />
          ) : (
            <div className="task-mini-list">
              {activities.map((entry) => (
                <div key={entry._id} className="task-mini-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                    <Activity size={15} color="var(--accent-mint)" />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.88rem' }}>
                        <strong>{entry.actor?.name || 'Member'}</strong>{' '}
                        <span style={{ color: 'var(--text-secondary)' }}>
                          {entry.action}
                        </span>{' '}
                        <span className="kbd-badge font-mono">
                          {entry.entityType}
                        </span>{' '}
                        <strong>{entry.entityTitle}</strong>
                      </div>
                      <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {formatRelativeTime(entry.createdAt)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Detail Drawer */}
      <TaskDetailDrawer
        task={detailTask}
        isOpen={Boolean(detailTask)}
        onClose={() => setDetailTask(null)}
        onTaskUpdated={(updated) => {
          setTasks((prev) =>
            prev.map((t) => (t._id === updated._id ? updated : t))
          );
          setDetailTask(updated);
        }}
        onEdit={(task) => {
          setEditingTask(task);
          setTaskModalOpen(true);
        }}
        onDelete={setDeletingTask}
        onStartFocus={(task) => startFocus?.(task)}
      />

      {/* Task Modal */}
      <TaskFormModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        initialTask={editingTask}
        availableTasks={tasks}
        onSaved={() => loadProject()}
      />

      {/* Delete Task Modal */}
      <Modal
        isOpen={Boolean(deletingTask)}
        onClose={() => !deletingBusy && setDeletingTask(null)}
        title="Delete Task"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          Delete{' '}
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
            onClick={handleConfirmDeleteTask}
          >
            {deletingBusy ? 'Deleting...' : 'Delete Task'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export default ProjectDetailPage;

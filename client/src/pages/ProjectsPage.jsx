import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Flag,
  FolderKanban,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  Spinner,
} from '../components/common';
import useDebounce from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import {
  createProject,
  deleteProject,
  fetchProjects,
  updateProject,
} from '../services/projectService';
import { formatDueDate, toDateInputValue } from '../utils/taskHelpers';

const PROJECT_STATUSES = ['Planning', 'Active', 'On Hold', 'Completed'];
const PROJECT_PRIORITIES = ['Low', 'Medium', 'High'];
const PROJECT_COLORS = ['#00E5A3', '#38BDF8', '#F59E0B', '#FB7185', '#A78BFA'];

const buildInitialProjectForm = (project = null) => ({
  name: project?.name || '',
  description: project?.description || '',
  status: project?.status || 'Active',
  priority: project?.priority || 'Medium',
  startDate: toDateInputValue(project?.startDate),
  endDate: toDateInputValue(project?.endDate),
  color: project?.color || '#00E5A3',
});

function ProjectsPage() {
  const toast = useToast();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [formData, setFormData] = useState(() => buildInitialProjectForm());
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deletingProject, setDeletingProject] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchProjects({
        search: debouncedSearch,
        status: statusFilter,
        priority: priorityFilter,
      });
      setProjects(data.projects || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load projects.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, priorityFilter]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleOpenCreate = () => {
    setEditingProject(null);
    setFormData(buildInitialProjectForm());
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleOpenEdit = (project) => {
    setEditingProject(project);
    setFormData(buildInitialProjectForm(project));
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    const errs = {};
    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      errs.name = 'Project name is required';
    } else if (trimmedName.length < 2) {
      errs.name = 'Project name must be at least 2 characters';
    }

    if (
      formData.startDate &&
      formData.endDate &&
      formData.endDate < formData.startDate
    ) {
      errs.endDate = 'End date cannot be earlier than start date';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: trimmedName,
        description: formData.description.trim(),
        status: formData.status,
        priority: formData.priority,
        startDate: formData.startDate || null,
        endDate: formData.endDate || null,
        color: formData.color,
      };

      if (editingProject?._id) {
        await updateProject(editingProject._id, payload);
        toast.success('Project updated successfully');
      } else {
        await createProject(payload);
        toast.success('Project created successfully');
      }

      setModalOpen(false);
      loadProjects();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save project');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProject) return;
    setDeletingBusy(true);
    try {
      await deleteProject(deletingProject._id);
      toast.success('Project deleted (linked tasks moved to standalone)');
      setDeletingProject(null);
      loadProjects();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete project');
    } finally {
      setDeletingBusy(false);
    }
  };

  const hasFilters = Boolean(searchInput || statusFilter || priorityFilter);

  return (
    <div>
      <div className="tasks-header">
        <div>
          <h2 className="tasks-heading">Projects</h2>
          <p className="tasks-subheading">
            Organize multi-step initiatives with custom Kanban boards, milestones, and timelines.
          </p>
        </div>
        <span className="kbd-badge">{projects.length} projects</span>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <div className="filter-controls">
          <div className="search-box">
            <Search size={16} className="search-box-icon" />
            <input
              type="search"
              className="form-control"
              placeholder="Search projects by name or description..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search projects"
            />
          </div>

          <select
            className="form-control filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by project status"
          >
            <option value="">All Statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            className="form-control filter-select"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by project priority"
          >
            <option value="">All Priorities</option>
            {PROJECT_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-actions">
          <Button variant="primary" size="sm" onClick={handleOpenCreate}>
            <Plus size={16} />
            <span>New Project</span>
          </Button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <Spinner label="Loading workspace projects..." />
      ) : error ? (
        <div className="alert-banner alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{error}</span>
          <Button variant="secondary" size="sm" onClick={loadProjects}>
            Retry
          </Button>
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={
            hasFilters
              ? 'No projects match your filters'
              : 'Create your first project'
          }
          description={
            hasFilters
              ? 'Clear active filters or adjust your search query.'
              : 'Group related tasks under a project with custom Kanban columns, milestones, and shared documents.'
          }
          action={
            hasFilters ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchInput('');
                  setStatusFilter('');
                  setPriorityFilter('');
                }}
              >
                Clear Filters
              </Button>
            ) : (
              <Button variant="primary" onClick={handleOpenCreate}>
                <Plus size={16} />
                <span>Create Project</span>
              </Button>
            )
          }
        />
      ) : (
        <div className="projects-grid">
          {projects.map((project) => {
            const stats = project.stats || {
              totalTasks: 0,
              completedTasks: 0,
              progress: 0,
            };
            const milestones = Array.isArray(project.milestones)
              ? project.milestones
              : [];
            const doneMilestones = milestones.filter((m) => m.completed).length;

            return (
              <Card
                key={project._id}
                className="project-card"
                interactive
                style={{ borderTop: `3px solid ${project.color || '#00E5A3'}` }}
              >
                <div className="project-card-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                    <span
                      className="project-color-dot"
                      style={{ background: project.color || '#00E5A3' }}
                    />
                    <Link
                      to={`/projects/${project._id}`}
                      className="project-card-title"
                    >
                      {project.name}
                    </Link>
                  </div>

                  <div className="task-icon-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => handleOpenEdit(project)}
                      aria-label={`Edit ${project.name}`}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      onClick={() => setDeletingProject(project)}
                      aria-label={`Delete ${project.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <span className="kbd-badge">{project.status}</span>
                  <Badge label={project.priority} />
                </div>

                <p className="project-card-desc">
                  {project.description || 'No project brief provided yet.'}
                </p>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.76rem',
                      marginBottom: '0.35rem',
                    }}
                  >
                    <span style={{ color: 'var(--text-secondary)' }}>
                      Task Progress
                    </span>
                    <span className="font-mono" style={{ color: 'var(--accent-mint)' }}>
                      {stats.completedTasks}/{stats.totalTasks} ({stats.progress}%)
                    </span>
                  </div>
                  <div className="subtask-progress-track">
                    <div
                      className="subtask-progress-fill"
                      style={{
                        width: `${stats.progress}%`,
                        background: project.color || 'var(--accent-mint)',
                      }}
                    />
                  </div>
                </div>

                <div className="project-card-meta font-mono">
                  <span>
                    <Flag size={12} /> {doneMilestones}/{milestones.length} milestones
                  </span>
                  <span>
                    <Calendar size={12} />{' '}
                    {project.endDate ? formatDueDate(project.endDate) : 'No deadline'}
                  </span>
                </div>

                <div className="project-card-footer">
                  <Link to={`/projects/${project._id}`} style={{ width: '100%' }}>
                    <Button variant="secondary" size="sm" fullWidth>
                      <span>Open Project Workspace</span>
                      <ArrowRight size={14} />
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Project Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingProject ? 'Edit Project' : 'Create New Project'}
      >
        <form onSubmit={handleSaveProject} noValidate>
          <Input
            label="Project Name"
            name="name"
            placeholder="e.g., Q1 Mobile Release"
            value={formData.name}
            onChange={(e) => {
              setFormData((p) => ({ ...p, name: e.target.value }));
              if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: '' }));
            }}
            error={fieldErrors.name}
            required
          />

          <Input
            as="textarea"
            label="Description"
            name="description"
            rows={3}
            placeholder="Project goals, scope, and deliverables..."
            value={formData.description}
            onChange={(e) =>
              setFormData((p) => ({ ...p, description: e.target.value }))
            }
          />

          <div className="form-grid-2">
            <Select
              label="Status"
              name="status"
              value={formData.status}
              options={PROJECT_STATUSES}
              onChange={(e) =>
                setFormData((p) => ({ ...p, status: e.target.value }))
              }
            />
            <Select
              label="Priority"
              name="priority"
              value={formData.priority}
              options={PROJECT_PRIORITIES}
              onChange={(e) =>
                setFormData((p) => ({ ...p, priority: e.target.value }))
              }
            />
          </div>

          <div className="form-grid-2">
            <Input
              label="Start Date"
              name="startDate"
              type="date"
              value={formData.startDate}
              onChange={(e) =>
                setFormData((p) => ({ ...p, startDate: e.target.value }))
              }
            />
            <Input
              label="Target End Date"
              name="endDate"
              type="date"
              value={formData.endDate}
              onChange={(e) => {
                setFormData((p) => ({ ...p, endDate: e.target.value }));
                if (fieldErrors.endDate)
                  setFieldErrors((p) => ({ ...p, endDate: '' }));
              }}
              error={fieldErrors.endDate}
            />
          </div>

          <div className="form-group">
            <span className="form-label">Accent Color</span>
            <div className="color-swatch-row">
              {PROJECT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  className={`color-swatch-btn ${
                    formData.color === hex ? 'active' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                  onClick={() => setFormData((p) => ({ ...p, color: hex }))}
                  aria-label={`Select color ${hex}`}
                />
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              marginTop: '1rem',
            }}
          >
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {saving
                ? 'Saving...'
                : editingProject
                ? 'Save Changes'
                : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Project Modal */}
      <Modal
        isOpen={Boolean(deletingProject)}
        onClose={() => !deletingBusy && setDeletingProject(null)}
        title="Delete Project"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          Delete{' '}
          <strong style={{ color: 'var(--text-primary)' }}>
            {deletingProject?.name}
          </strong>
          ? Linked tasks will remain in your workspace as standalone tasks.
        </p>
        <div
          style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}
        >
          <Button
            variant="secondary"
            onClick={() => setDeletingProject(null)}
            disabled={deletingBusy}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={deletingBusy}
            onClick={handleConfirmDelete}
          >
            {deletingBusy ? 'Deleting...' : 'Delete Project'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export default ProjectsPage;

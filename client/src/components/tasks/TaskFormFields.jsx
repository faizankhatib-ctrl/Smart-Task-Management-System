import { useEffect, useState } from 'react';
import { AlertCircle, Check, Hash, Plus, X } from 'lucide-react';
import { Button, Input, Select } from '../common';
import { fetchProjects } from '../../services/projectService';
import { fetchCurrentWorkspace } from '../../services/workspaceService';
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  toDateInputValue,
} from '../../utils/taskHelpers';

const PRIORITY_CLASS = {
  Low: 'priority-pill-low',
  Medium: 'priority-pill-medium',
  High: 'priority-pill-high',
};

export const buildInitialTaskForm = (task = null) => ({
  title: task?.title || '',
  description: task?.description || '',
  priority: task?.priority || 'Medium',
  status: task?.status || 'Pending',
  dueDate: toDateInputValue(task?.dueDate),
  category: task?.category || 'General',
  tags: Array.isArray(task?.tags) ? [...task.tags] : [],
  estimatedHours:
    task?.estimatedHours !== undefined && task?.estimatedHours !== null
      ? String(task.estimatedHours)
      : '',
  actualHours:
    task?.actualHours !== undefined && task?.actualHours !== null
      ? String(task.actualHours)
      : '',
  dependencies: Array.isArray(task?.dependencies)
    ? task.dependencies
        .map((d) => (typeof d === 'string' ? d : d?._id))
        .filter(Boolean)
    : [],
  project:
    typeof task?.project === 'string'
      ? task.project
      : task?.project?._id || '',
  assignee:
    typeof task?.assignee === 'string'
      ? task.assignee
      : task?.assignee?._id || '',
  columnId: task?.columnId || '',
  subtasks: Array.isArray(task?.subtasks)
    ? task.subtasks.map((s) => ({
        title: s.title || '',
        completed: Boolean(s.completed),
      }))
    : [],
});

export const validateTaskForm = (formData) => {
  const errors = {};
  const trimmedTitle = formData.title.trim();

  if (!trimmedTitle) {
    errors.title = 'Task title is required';
  } else if (trimmedTitle.length < 2) {
    errors.title = 'Title must be at least 2 characters';
  } else if (trimmedTitle.length > 120) {
    errors.title = 'Title must be at most 120 characters';
  }

  if (formData.description.trim().length > 1000) {
    errors.description = 'Description must be at most 1000 characters';
  }

  if (!TASK_PRIORITIES.includes(formData.priority)) {
    errors.priority = 'Select a valid priority';
  }

  if (!TASK_STATUSES.includes(formData.status)) {
    errors.status = 'Select a valid status';
  }

  if (formData.estimatedHours !== '' && formData.estimatedHours !== undefined) {
    const est = Number(formData.estimatedHours);
    if (Number.isNaN(est) || est < 0 || est > 1000) {
      errors.estimatedHours = 'Estimated hours must be between 0 and 1000';
    }
  }

  if (formData.actualHours !== '' && formData.actualHours !== undefined) {
    const act = Number(formData.actualHours);
    if (Number.isNaN(act) || act < 0 || act > 1000) {
      errors.actualHours = 'Actual hours must be between 0 and 1000';
    }
  }

  return errors;
};

export const buildTaskPayload = (formData) => ({
  title: formData.title.trim(),
  description: formData.description.trim(),
  priority: formData.priority,
  status: formData.status,
  dueDate: formData.dueDate || null,
  category: (formData.category || 'General').trim() || 'General',
  tags: (formData.tags || []).map((t) => t.trim()).filter(Boolean),
  estimatedHours:
    formData.estimatedHours === '' ? 0 : Number(formData.estimatedHours),
  actualHours: formData.actualHours === '' ? 0 : Number(formData.actualHours),
  dependencies: Array.isArray(formData.dependencies)
    ? formData.dependencies
    : [],
  project: formData.project || null,
  assignee: formData.assignee || null,
  ...(formData.columnId ? { columnId: formData.columnId } : {}),
  subtasks: (formData.subtasks || [])
    .map((s) => ({ title: s.title.trim(), completed: Boolean(s.completed) }))
    .filter((s) => s.title.length > 0),
});

function TaskFormFields({
  formData,
  fieldErrors,
  serverError,
  submitting,
  submitLabel,
  onChangeField,
  onSubmit,
  onCancel,
  availableTasks = [],
  currentTaskId = null,
}) {
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newTagInput, setNewTagInput] = useState('');
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);

  useEffect(() => {
    fetchProjects()
      .then((res) => setProjects(res.projects || []))
      .catch(() => {});
    fetchCurrentWorkspace()
      .then((res) => setMembers(res.workspace?.members || []))
      .catch(() => {});
  }, []);

  const subtasks = formData.subtasks || [];
  const tags = formData.tags || [];
  const dependencies = formData.dependencies || [];

  const categoryOptions = TASK_CATEGORIES.includes(formData.category)
    ? TASK_CATEGORIES
    : [formData.category, ...TASK_CATEGORIES].filter(Boolean);

  const dependencyCandidates = availableTasks.filter(
    (t) => t._id !== currentTaskId
  );

  const handleAddSubtask = () => {
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    onChangeField('subtasks', [
      ...subtasks,
      { title: trimmed.slice(0, 120), completed: false },
    ]);
    setNewSubtaskTitle('');
  };

  const handleToggleSubtask = (idx) => {
    onChangeField(
      'subtasks',
      subtasks.map((item, i) =>
        i === idx ? { ...item, completed: !item.completed } : item
      )
    );
  };

  const handleRemoveSubtask = (idx) => {
    onChangeField(
      'subtasks',
      subtasks.filter((_, i) => i !== idx)
    );
  };

  const handleAddTag = () => {
    const cleaned = newTagInput.trim().replace(/^#/, '').slice(0, 30);
    if (!cleaned || tags.length >= 10) return;
    const exists = tags.some((t) => t.toLowerCase() === cleaned.toLowerCase());
    if (!exists) {
      onChangeField('tags', [...tags, cleaned]);
    }
    setNewTagInput('');
  };

  const handleRemoveTag = (tagToRemove) => {
    onChangeField(
      'tags',
      tags.filter((t) => t !== tagToRemove)
    );
  };

  const handleToggleDependency = (taskId) => {
    if (dependencies.includes(taskId)) {
      onChangeField(
        'dependencies',
        dependencies.filter((id) => id !== taskId)
      );
    } else {
      onChangeField('dependencies', [...dependencies, taskId]);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      {serverError && (
        <div className="alert-banner alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{serverError}</span>
        </div>
      )}

      <Input
        label="Task Title"
        name="title"
        placeholder="e.g., Finalize Sprint Architecture"
        value={formData.title}
        onChange={(e) => onChangeField('title', e.target.value)}
        error={fieldErrors.title}
        required
      />

      <Input
        as="textarea"
        label="Description"
        name="description"
        rows={3}
        placeholder="Add context, acceptance criteria, or notes..."
        value={formData.description}
        onChange={(e) => onChangeField('description', e.target.value)}
        error={fieldErrors.description}
        helperText={`${formData.description.length}/1000 characters`}
      />

      <div className="form-group">
        <span className="form-label">Priority</span>
        <div className="priority-pills" role="group" aria-label="Task priority">
          {TASK_PRIORITIES.map((level) => {
            const isActive = formData.priority === level;
            return (
              <button
                key={level}
                type="button"
                className={`priority-pill ${PRIORITY_CLASS[level]} ${
                  isActive ? 'active' : ''
                }`}
                onClick={() => onChangeField('priority', level)}
              >
                {level}
              </button>
            );
          })}
        </div>
        {fieldErrors.priority && (
          <span className="form-error-text">{fieldErrors.priority}</span>
        )}
      </div>

      <div className="form-grid-2">
        <Select
          label="Status"
          name="status"
          value={formData.status}
          options={TASK_STATUSES}
          onChange={(e) => onChangeField('status', e.target.value)}
          error={fieldErrors.status}
        />

        <Input
          label="Due Date"
          name="dueDate"
          type="date"
          value={formData.dueDate}
          onChange={(e) => onChangeField('dueDate', e.target.value)}
          error={fieldErrors.dueDate}
        />
      </div>

      <div className="form-grid-2">
        <Select
          label="Category"
          name="category"
          value={formData.category}
          options={categoryOptions}
          onChange={(e) => onChangeField('category', e.target.value)}
          error={fieldErrors.category}
        />

        <div className="form-group">
          <label className="form-label" htmlFor="task-project-select">
            Project (Optional)
          </label>
          <select
            id="task-project-select"
            className="form-control"
            value={formData.project || ''}
            onChange={(e) => onChangeField('project', e.target.value)}
          >
            <option value="">Standalone Task</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="task-assignee-select">
          Assignee
        </label>
        <select
          id="task-assignee-select"
          className="form-control"
          value={formData.assignee || ''}
          onChange={(e) => onChangeField('assignee', e.target.value)}
        >
          <option value="">Assign to Me / Default</option>
          {members
            .filter((m) => m.user)
            .map((m) => (
              <option key={m.user._id} value={m.user._id}>
                {m.user.name} ({m.role})
              </option>
            ))}
        </select>
      </div>

      <div className="form-grid-2">
        <Input
          label="Est. Hours"
          name="estimatedHours"
          type="number"
          min="0"
          max="1000"
          step="0.5"
          placeholder="0"
          value={formData.estimatedHours}
          onChange={(e) => onChangeField('estimatedHours', e.target.value)}
          error={fieldErrors.estimatedHours}
        />
        <Input
          label="Actual Hours"
          name="actualHours"
          type="number"
          min="0"
          max="1000"
          step="0.5"
          placeholder="0"
          value={formData.actualHours}
          onChange={(e) => onChangeField('actualHours', e.target.value)}
          error={fieldErrors.actualHours}
        />
      </div>

      {/* Tags Input */}
      <div className="form-group">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span className="form-label">Tags</span>
          {tags.length > 0 && (
            <span className="kbd-badge font-mono">{tags.length}/10</span>
          )}
        </div>
        <div className="subtask-add-row">
          <input
            type="text"
            className="form-control"
            placeholder="e.g., backend, sprint-2, urgent..."
            value={newTagInput}
            maxLength={30}
            onChange={(e) => setNewTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                handleAddTag();
              }
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={handleAddTag}
          >
            <Plus size={15} />
            <span>Tag</span>
          </Button>
        </div>

        {tags.length > 0 && (
          <div className="tag-list" style={{ marginTop: '0.55rem' }}>
            {tags.map((tag) => (
              <span key={tag} className="tag-chip font-mono">
                <Hash size={11} />
                <span>{tag}</span>
                <button
                  type="button"
                  className="tag-chip-remove"
                  onClick={() => handleRemoveTag(tag)}
                  aria-label={`Remove tag ${tag}`}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Task Dependencies Selector */}
      {dependencyCandidates.length > 0 && (
        <div className="form-group">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span className="form-label">Blocked By (Dependencies)</span>
            {dependencies.length > 0 && (
              <span className="kbd-badge font-mono">
                {dependencies.length} linked
              </span>
            )}
          </div>
          <div className="dep-picker-list">
            {dependencyCandidates.slice(0, 20).map((candidate) => {
              const selected = dependencies.includes(candidate._id);
              return (
                <button
                  key={candidate._id}
                  type="button"
                  className={`dep-picker-chip ${selected ? 'selected' : ''}`}
                  onClick={() => handleToggleDependency(candidate._id)}
                >
                  <span
                    className={`dash-check-btn ${selected ? 'checked' : ''}`}
                    style={{ width: '16px', height: '16px' }}
                  >
                    {selected && <Check size={10} strokeWidth={3} />}
                  </span>
                  <span className="dep-picker-title">{candidate.title}</span>
                  <span className="kbd-badge font-mono" style={{ fontSize: '0.66rem' }}>
                    {candidate.status}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Subtasks / Checklist Builder */}
      <div className="form-group">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span className="form-label">Subtasks / Checklist</span>
          {subtasks.length > 0 && (
            <span className="kbd-badge font-mono">
              {subtasks.filter((s) => s.completed).length}/{subtasks.length}
            </span>
          )}
        </div>

        <div className="subtask-add-row">
          <input
            type="text"
            className="form-control"
            placeholder="Add a checklist step and press Add..."
            value={newSubtaskTitle}
            maxLength={120}
            onChange={(e) => setNewSubtaskTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddSubtask();
              }
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={handleAddSubtask}
          >
            <Plus size={15} />
            <span>Add</span>
          </Button>
        </div>

        {subtasks.length > 0 && (
          <div className="subtask-form-list">
            {subtasks.map((item, idx) => (
              <div key={`${idx}-${item.title}`} className="subtask-form-item">
                <button
                  type="button"
                  className={`dash-check-btn ${
                    item.completed ? 'checked' : ''
                  }`}
                  onClick={() => handleToggleSubtask(idx)}
                  aria-label={
                    item.completed
                      ? `Uncheck ${item.title}`
                      : `Check ${item.title}`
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
                <button
                  type="button"
                  className="icon-btn icon-btn-danger"
                  onClick={() => handleRemoveSubtask(idx)}
                  aria-label={`Remove ${item.title}`}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.75rem',
          marginTop: '0.75rem',
        }}
      >
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="primary" loading={submitting}>
          {submitting ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

export default TaskFormFields;

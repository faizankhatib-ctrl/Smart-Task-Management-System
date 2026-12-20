import { useState } from 'react';
import { AlertCircle, Check, Plus, X } from 'lucide-react';
import { Button, Input, Select } from '../common';
import {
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

  return errors;
};

export const buildTaskPayload = (formData) => ({
  title: formData.title.trim(),
  description: formData.description.trim(),
  priority: formData.priority,
  status: formData.status,
  dueDate: formData.dueDate || null,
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
}) {
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const subtasks = formData.subtasks || [];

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

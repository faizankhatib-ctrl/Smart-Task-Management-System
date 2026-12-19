import { AlertCircle } from 'lucide-react';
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
        rows={4}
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

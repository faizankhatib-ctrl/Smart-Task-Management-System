import { useEffect, useState } from 'react';
import { Modal } from '../common';
import TaskFormFields, {
  buildInitialTaskForm,
  buildTaskPayload,
  validateTaskForm,
} from './TaskFormFields';
import { createTask, updateTask } from '../../services/taskService';
import { useToast } from '../../context/ToastContext';

function TaskFormModal({
  isOpen,
  onClose,
  initialTask = null,
  availableTasks = [],
  onSaved,
}) {
  const isEditing = Boolean(initialTask?._id);
  const toast = useToast();

  const [formData, setFormData] = useState(() =>
    buildInitialTaskForm(initialTask)
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFormData(buildInitialTaskForm(initialTask));
      setFieldErrors({});
      setServerError('');
    }
  }, [isOpen, initialTask]);

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (serverError) setServerError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateTaskForm(formData);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setServerError('');

    try {
      const payload = buildTaskPayload(formData);
      const data = isEditing
        ? await updateTask(initialTask._id, payload)
        : await createTask(payload);

      toast.success(
        isEditing ? 'Task updated successfully' : 'Task created successfully'
      );
      onSaved?.(data.task, isEditing);
      onClose();
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        `Failed to ${isEditing ? 'update' : 'create'} task.`;
      setServerError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Task' : 'Create New Task'}
    >
      <TaskFormFields
        formData={formData}
        fieldErrors={fieldErrors}
        serverError={serverError}
        submitting={submitting}
        submitLabel={isEditing ? 'Save Changes' : 'Create Task'}
        onChangeField={handleFieldChange}
        onSubmit={handleSubmit}
        onCancel={onClose}
        availableTasks={availableTasks}
        currentTaskId={initialTask?._id || null}
      />
    </Modal>
  );
}

export default TaskFormModal;

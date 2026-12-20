import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card } from '../components/common';
import TaskFormFields, {
  buildInitialTaskForm,
  buildTaskPayload,
  validateTaskForm,
} from '../components/tasks/TaskFormFields';
import { createTask, fetchTasks } from '../services/taskService';
import { useToast } from '../context/ToastContext';

function AddTaskPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();
  const prefilledDueDate = searchParams.get('dueDate') || '';

  const [formData, setFormData] = useState(() => ({
    ...buildInitialTaskForm(),
    dueDate: prefilledDueDate,
  }));
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [availableTasks, setAvailableTasks] = useState([]);

  useEffect(() => {
    fetchTasks({ limit: 50 })
      .then((res) => setAvailableTasks(res.tasks || []))
      .catch(() => {});
  }, []);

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
      await createTask(buildTaskPayload(formData));
      toast.success('Task created successfully');
      navigate('/tasks');
    } catch (error) {
      setServerError(
        error.response?.data?.message || 'Failed to create task. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto' }}>
      <div className="tasks-header">
        <div>
          <h2 className="tasks-heading">Create a New Task</h2>
          <p className="tasks-subheading">
            Capture deliverables with priority levels and target due dates.
          </p>
        </div>
      </div>

      <Card>
        <TaskFormFields
          formData={formData}
          fieldErrors={fieldErrors}
          serverError={serverError}
          submitting={submitting}
          submitLabel="Create Task"
          onChangeField={handleFieldChange}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/tasks')}
          availableTasks={availableTasks}
        />
      </Card>
    </div>
  );
}

export default AddTaskPage;

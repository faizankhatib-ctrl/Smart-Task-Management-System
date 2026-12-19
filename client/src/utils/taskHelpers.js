export const TASK_PRIORITIES = ['Low', 'Medium', 'High'];
export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];

/**
 * Formats an ISO/Date string as YYYY-MM-DD for HTML date inputs.
 */
export const toDateInputValue = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

/**
 * Formats a due date concisely for cards and tables (e.g., "Dec 20, 2026").
 */
export const formatDueDate = (value) => {
  if (!value) return 'No due date';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No due date';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

/**
 * Returns true if the task has a due date before today (UTC date) and is not Completed.
 */
export const isTaskOverdue = (task) => {
  if (!task?.dueDate || task.status === 'Completed') return false;
  const dueKey = new Date(task.dueDate).toISOString().slice(0, 10);
  const todayKey = new Date().toISOString().slice(0, 10);
  return dueKey < todayKey;
};

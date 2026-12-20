export const TASK_PRIORITIES = ['Low', 'Medium', 'High'];
export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];
export const TASK_CATEGORIES = [
  'General',
  'Engineering',
  'Design',
  'Product',
  'Marketing',
  'Operations',
  'Personal',
];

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

/**
 * Returns incomplete dependency tasks blocking this task.
 */
export const getBlockingDependencies = (task) => {
  if (!Array.isArray(task?.dependencies)) return [];
  return task.dependencies.filter(
    (dep) => dep && typeof dep === 'object' && dep.status !== 'Completed'
  );
};

/**
 * Formats a relative timestamp (e.g., "Just now", "12m ago", "3h ago").
 */
export const formatRelativeTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

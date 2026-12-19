const escapeCsvCell = (value) => {
  const str = value === null || value === undefined ? '' : String(value);
  const safe = str.replace(/"/g, '""');
  return `"${safe}"`;
};

const formatCsvDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

/**
 * Exports an array of TaskFlow tasks to a downloadable CSV file.
 */
export const exportTasksToCSV = (
  tasks = [],
  filename = 'taskflow-tasks.csv'
) => {
  const headers = [
    'Title',
    'Description',
    'Priority',
    'Status',
    'Due Date',
    'Created At',
  ];

  const rows = tasks.map((task) => [
    escapeCsvCell(task.title),
    escapeCsvCell(task.description || ''),
    escapeCsvCell(task.priority || 'Medium'),
    escapeCsvCell(task.status || 'Pending'),
    escapeCsvCell(formatCsvDate(task.dueDate)),
    escapeCsvCell(formatCsvDate(task.createdAt)),
  ]);

  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.join(',')),
  ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

import api from './api';

export const fetchTasks = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ''
    )
  );
  const { data } = await api.get('/tasks', { params: cleanParams });
  return data;
};

export const fetchTaskById = async (id) => {
  const { data } = await api.get(`/tasks/${id}`);
  return data;
};

const notifyTaskMutation = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('taskflow:alerts-refresh'));
  }
};

export const createTask = async (taskData) => {
  const { data } = await api.post('/tasks', taskData);
  notifyTaskMutation();
  return data;
};

export const updateTask = async (id, taskData) => {
  const { data } = await api.put(`/tasks/${id}`, taskData);
  notifyTaskMutation();
  return data;
};

export const toggleTaskSubtask = async (taskId, subtaskId, completed) => {
  const body = typeof completed === 'boolean' ? { completed } : {};
  const { data } = await api.patch(
    `/tasks/${taskId}/subtasks/${subtaskId}`,
    body
  );
  notifyTaskMutation();
  return data;
};

export const deleteTask = async (id) => {
  const { data } = await api.delete(`/tasks/${id}`);
  notifyTaskMutation();
  return data;
};

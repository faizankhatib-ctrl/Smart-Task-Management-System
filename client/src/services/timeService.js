import api from './api';

export const startTimeEntry = async (payload = {}) => {
  const { data } = await api.post('/time/start', payload);
  return data;
};

export const stopTimeEntry = async () => {
  const { data } = await api.post('/time/stop');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('taskflow:task-updated'));
  }
  return data;
};

export const logManualTime = async (payload) => {
  const { data } = await api.post('/time/manual', payload);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('taskflow:task-updated'));
  }
  return data;
};

export const fetchActiveTimer = async () => {
  const { data } = await api.get('/time/active');
  return data;
};

export const fetchTimeEntries = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(
      ([, v]) => v !== undefined && v !== null && v !== ''
    )
  );
  const { data } = await api.get('/time', { params: cleanParams });
  return data;
};

export const deleteTimeEntry = async (id) => {
  const { data } = await api.delete(`/time/${id}`);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('taskflow:task-updated'));
  }
  return data;
};

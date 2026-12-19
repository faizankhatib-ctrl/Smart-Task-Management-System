import api from './api';

export const fetchDashboardStats = async () => {
  const { data } = await api.get('/analytics/dashboard');
  return data;
};

export const fetchAnalyticsOverview = async () => {
  const { data } = await api.get('/analytics/overview');
  return data;
};

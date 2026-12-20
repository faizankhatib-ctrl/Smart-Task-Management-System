import api from './api';

export const fetchAIStatus = async () => {
  const { data } = await api.get('/ai/status');
  return data;
};

export const generateTaskFromNL = async (text) => {
  const { data } = await api.post('/ai/nl-to-task', { text });
  return data;
};

export const generateAIProjectPlan = async ({ goal, timeframeWeeks }) => {
  const { data } = await api.post('/ai/plan-project', {
    goal,
    timeframeWeeks,
  });
  return data;
};

export const analyzeWorkspaceAI = async (projectId = '') => {
  const { data } = await api.post('/ai/analyze-workspace', {
    ...(projectId ? { projectId } : {}),
  });
  return data;
};

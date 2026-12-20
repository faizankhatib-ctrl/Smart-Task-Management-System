import api from './api';

export const fetchProjects = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ''
    )
  );
  const { data } = await api.get('/projects', { params: cleanParams });
  return data;
};

export const fetchProjectById = async (id) => {
  const { data } = await api.get(`/projects/${id}`);
  return data;
};

export const createProject = async (projectData) => {
  const { data } = await api.post('/projects', projectData);
  return data;
};

export const updateProject = async (id, projectData) => {
  const { data } = await api.put(`/projects/${id}`, projectData);
  return data;
};

export const deleteProject = async (id) => {
  const { data } = await api.delete(`/projects/${id}`);
  return data;
};

export const addProjectColumn = async (projectId, title) => {
  const { data } = await api.post(`/projects/${projectId}/columns`, { title });
  return data;
};

export const updateProjectColumn = async (projectId, columnId, title) => {
  const { data } = await api.put(`/projects/${projectId}/columns/${columnId}`, {
    title,
  });
  return data;
};

export const deleteProjectColumn = async (projectId, columnId) => {
  const { data } = await api.delete(
    `/projects/${projectId}/columns/${columnId}`
  );
  return data;
};

export const addProjectMilestone = async (projectId, milestoneData) => {
  const { data } = await api.post(
    `/projects/${projectId}/milestones`,
    milestoneData
  );
  return data;
};

export const toggleProjectMilestone = async (
  projectId,
  milestoneId,
  payload = {}
) => {
  const { data } = await api.patch(
    `/projects/${projectId}/milestones/${milestoneId}`,
    payload
  );
  return data;
};

export const deleteProjectMilestone = async (projectId, milestoneId) => {
  const { data } = await api.delete(
    `/projects/${projectId}/milestones/${milestoneId}`
  );
  return data;
};

export const addProjectDocument = async (projectId, docData) => {
  const { data } = await api.post(`/projects/${projectId}/documents`, docData);
  return data;
};

export const deleteProjectDocument = async (projectId, docId) => {
  const { data } = await api.delete(
    `/projects/${projectId}/documents/${docId}`
  );
  return data;
};

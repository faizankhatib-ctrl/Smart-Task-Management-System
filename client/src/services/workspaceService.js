import api from './api';

export const fetchCurrentWorkspace = async () => {
  const { data } = await api.get('/workspaces/current');
  return data;
};

export const updateWorkspaceSettings = async (payload) => {
  const { data } = await api.put('/workspaces/current', payload);
  return data;
};

export const inviteMember = async (payload) => {
  const { data } = await api.post('/workspaces/current/invites', payload);
  return data;
};

export const acceptWorkspaceInvite = async (token) => {
  const { data } = await api.post('/workspaces/invites/accept', { token });
  return data;
};

export const revokeWorkspaceInvite = async (inviteId) => {
  const { data } = await api.delete(`/workspaces/current/invites/${inviteId}`);
  return data;
};

export const updateMemberRole = async (memberId, role) => {
  const { data } = await api.patch(
    `/workspaces/current/members/${memberId}/role`,
    { role }
  );
  return data;
};

export const removeWorkspaceMember = async (memberId) => {
  const { data } = await api.delete(`/workspaces/current/members/${memberId}`);
  return data;
};

export const fetchMemberWorkload = async () => {
  const { data } = await api.get('/workspaces/current/workload');
  return data;
};

import api from './api';

export const fetchComments = async (entityType, entityId) => {
  const { data } = await api.get('/comments', {
    params: { entityType, entityId },
  });
  return data;
};

export const createComment = async ({
  entityType,
  entityId,
  content,
  attachments = [],
}) => {
  const { data } = await api.post('/comments', {
    entityType,
    entityId,
    content,
    attachments,
  });
  return data;
};

export const deleteComment = async (id) => {
  const { data } = await api.delete(`/comments/${id}`);
  return data;
};

export const fetchEntityActivity = async (entityType, entityId) => {
  const { data } = await api.get('/comments/activity', {
    params: { entityType, entityId },
  });
  return data;
};

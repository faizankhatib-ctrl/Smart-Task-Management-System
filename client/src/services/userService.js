import api from './api';

export const getUserProfile = async () => {
  const { data } = await api.get('/users/profile');
  return data;
};

export const updateUserProfile = async (profileData) => {
  const { data } = await api.put('/users/profile', profileData);
  return data;
};

export const changeUserPassword = async (passwordData) => {
  const { data } = await api.put('/users/password', passwordData);
  return data;
};

import api from './api';

export const forgotPassword = async (email) => {
  const { data } = await api.post('/auth/forgot-password', { email });
  return data;
};

export const resetPassword = async ({ email, code, newPassword }) => {
  const { data } = await api.post('/auth/reset-password', {
    email,
    code,
    newPassword,
  });
  return data;
};

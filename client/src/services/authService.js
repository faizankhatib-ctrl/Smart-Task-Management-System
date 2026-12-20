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

export const sendEmailVerification = async () => {
  const { data } = await api.post('/auth/send-verification');
  return data;
};

export const verifyEmailCode = async (code) => {
  const { data } = await api.post('/auth/verify-email', { code });
  return data;
};

export const demoLoginRequest = async () => {
  const { data } = await api.post('/auth/demo-login');
  return data;
};

import axios from 'axios';

export const TOKEN_KEY = 'taskflow_token';
export const USER_KEY = 'taskflow_user';
export const PRODUCTION_API_URL =
  'https://smart-task-management-system-la45.onrender.com/api';

const isLocalhostUrl = (url) =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);

export const resolveApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL?.trim();
  if (envUrl && (import.meta.env.DEV || !isLocalhostUrl(envUrl))) {
    return envUrl.replace(/\/+$/, '');
  }
  return import.meta.env.DEV ? '/api' : PRODUCTION_API_URL;
};

const COLD_START_PATHS = [
  '/health',
  '/auth/me',
  '/auth/login',
  '/auth/register',
  '/auth/demo-login',
  '/auth/forgot-password',
];

const MAX_COLD_START_ATTEMPTS = 3;
const RETRY_DELAY_MS = 3500;
const MAX_TOTAL_WAIT_MS = 45000;

const notifyServerWaking = (active) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('taskflow:server-waking', { detail: { active } })
    );
  }
};

const isRetryableColdStart = (config, error) => {
  if (!config?.url) return false;
  const matchesPath = COLD_START_PATHS.some((path) =>
    config.url.includes(path)
  );
  if (!matchesPath) return false;

  const status = error?.response?.status;
  return !error?.response || [502, 503, 504].includes(status);
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach Bearer JWT token to outgoing requests when present
api.interceptors.request.use(
  (config) => {
    if (!config._firstAttemptAt) {
      config._firstAttemptAt = Date.now();
    }
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Retry cold-start network/502/503/504 errors on auth/health routes & clear 401 sessions
api.interceptors.response.use(
  (response) => {
    if (response.config?._retryCount > 0) {
      notifyServerWaking(false);
    }
    return response;
  },
  async (error) => {
    const config = error.config;

    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      return Promise.reject(error);
    }

    if (config && isRetryableColdStart(config, error)) {
      const currentAttempt = (config._retryCount || 0) + 1;
      const elapsed = Date.now() - (config._firstAttemptAt || Date.now());

      if (
        currentAttempt < MAX_COLD_START_ATTEMPTS &&
        elapsed + RETRY_DELAY_MS < MAX_TOTAL_WAIT_MS
      ) {
        config._retryCount = currentAttempt;
        notifyServerWaking(true);
        await sleep(RETRY_DELAY_MS);
        return api(config);
      }

      if (config._retryCount > 0) {
        notifyServerWaking(false);
      }
    }

    return Promise.reject(error);
  }
);

let warmupPromise = null;

export const wakeUpServer = () => {
  if (!warmupPromise) {
    warmupPromise = api.get('/health').catch(() => {});
  }
  return warmupPromise;
};

export const getApiErrorMessage = (error, fallbackMessage) => {
  const status = error?.response?.status;
  if (!error?.response || [502, 503, 504].includes(status)) {
    return import.meta.env.DEV
      ? 'Cannot reach the TaskFlow API server. Please ensure the backend is running on port 5000.'
      : 'The server is waking up (free tier cold start). Please wait 20–30 seconds and try again.';
  }
  return error.response?.data?.message || fallbackMessage;
};

export default api;

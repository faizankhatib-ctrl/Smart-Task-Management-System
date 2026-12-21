import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Zap } from 'lucide-react';
import { Button, Input, Spinner } from '../components/common';
import AuthBrandPane from '../components/layout/AuthBrandPane';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/api';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function LoginPage() {
  const { login, demoLogin, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/dashboard';

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [wakingServer, setWakingServer] = useState(false);

  useEffect(() => {
    const handleWaking = (event) => {
      setWakingServer(Boolean(event.detail?.active));
    };
    window.addEventListener('taskflow:server-waking', handleWaking);
    return () => {
      window.removeEventListener('taskflow:server-waking', handleWaking);
    };
  }, []);

  useEffect(() => {
    if (!submitting && !demoLoading) {
      setWakingServer(false);
      return undefined;
    }
    const timer = setTimeout(() => setWakingServer(true), 2500);
    return () => clearTimeout(timer);
  }, [submitting, demoLoading]);

  if (authLoading) {
    return (
      <div className="spinner-fullscreen">
        <Spinner label="Checking session..." />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const validate = () => {
    const errors = {};
    if (!formData.email.trim()) {
      errors.email = 'Email is required';
    } else if (!EMAIL_REGEX.test(formData.email.trim())) {
      errors.email = 'Enter a valid email address';
    }

    if (!formData.password) {
      errors.password = 'Password is required';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (serverError) setServerError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setServerError('');

    try {
      await login({
        email: formData.email.trim(),
        password: formData.password,
      });
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setServerError(
        getApiErrorMessage(
          error,
          'Unable to sign in. Please check your credentials.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setDemoLoading(true);
    setServerError('');
    try {
      await demoLogin();
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setServerError(
        getApiErrorMessage(error, 'Unable to launch demo workspace.')
      );
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <main className="auth-split">
      <AuthBrandPane
        headline="Welcome back to focused execution."
        subtitle="Sign in to access your tasks, calendar deadlines, and live productivity analytics."
      />

      <section className="auth-form-pane">
        <div className="auth-card">
          <div style={{ marginBottom: '1.25rem' }}>
            <Link to="/" className="auth-back-link">
              <ArrowLeft size={15} />
              <span>Back to Home</span>
            </Link>
            <Link to="/" className="brand-logo" style={{ marginBottom: '1.25rem' }}>
              <span className="brand-icon">
                <Zap size={16} />
              </span>
              <span className="brand-text">TaskFlow</span>
            </Link>
            <h2 className="auth-card-title">Sign in</h2>
            <p className="auth-card-sub">
              Enter your account credentials to continue.
            </p>
          </div>

          {serverError && (
            <div className="alert-banner alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{serverError}</span>
            </div>
          )}

          {(submitting || demoLoading) && wakingServer && (
            <div className="alert-banner alert-success" role="status">
              <span>Waking up server, please wait... (first load can take 20–30s)</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <Input
              label="Email Address"
              name="email"
              type="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={handleChange}
              error={fieldErrors.email}
              autoComplete="email"
              required
            />

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '0.45rem',
              }}
            >
              <label htmlFor="password" className="form-label" style={{ marginBottom: 0 }}>
                Password<span className="form-required">*</span>
              </label>
              <Link
                to="/forgot-password"
                className="auth-link"
                style={{ fontSize: '0.82rem' }}
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              name="password"
              type="password"
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleChange}
              error={fieldErrors.password}
              autoComplete="current-password"
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              disabled={demoLoading}
              style={{ marginTop: '0.5rem' }}
            >
              <span>
                {submitting
                  ? wakingServer
                    ? 'Waking up server, please wait...'
                    : 'Connecting to server...'
                  : 'Sign In'}
              </span>
              {!submitting && <ArrowRight size={17} />}
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="lg"
              fullWidth
              loading={demoLoading}
              disabled={submitting}
              onClick={handleDemoLogin}
              style={{ marginTop: '0.65rem' }}
            >
              <span>
                {demoLoading
                  ? wakingServer
                    ? 'Waking up server, please wait...'
                    : 'Connecting to server...'
                  : '⚡ Instant Demo Workspace (No Sign-Up)'}
              </span>
            </Button>
          </form>

          <p className="auth-switch">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="auth-link">
              Create one free
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default LoginPage;

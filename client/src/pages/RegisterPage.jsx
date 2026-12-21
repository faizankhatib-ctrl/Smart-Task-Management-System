import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Zap } from 'lucide-react';
import { Button, Input, Spinner } from '../components/common';
import AuthBrandPane from '../components/layout/AuthBrandPane';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/api';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function RegisterPage() {
  const { register, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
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
    if (!submitting) {
      setWakingServer(false);
      return undefined;
    }
    const timer = setTimeout(() => setWakingServer(true), 2500);
    return () => clearTimeout(timer);
  }, [submitting]);

  if (authLoading) {
    return (
      <div className="spinner-fullscreen">
        <Spinner label="Checking session..." />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const validate = () => {
    const errors = {};
    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();

    if (!trimmedName) {
      errors.name = 'Full name is required';
    } else if (trimmedName.length < 2) {
      errors.name = 'Name must be at least 2 characters';
    } else if (trimmedName.length > 60) {
      errors.name = 'Name must be at most 60 characters';
    }

    if (!trimmedEmail) {
      errors.email = 'Email is required';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address';
    }

    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters';
    }

    if (!formData.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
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
      await register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
      });
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setServerError(
        getApiErrorMessage(
          error,
          'Registration failed. Please verify your details and try again.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-split">
      <AuthBrandPane
        headline="Build your private productivity workspace."
        subtitle="Create a TaskFlow account in seconds and organize every milestone with Obsidian clarity."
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
            <h2 className="auth-card-title">Create your account</h2>
            <p className="auth-card-sub">
              Start managing tasks securely with JWT authentication.
            </p>
          </div>

          {serverError && (
            <div className="alert-banner alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{serverError}</span>
            </div>
          )}

          {submitting && wakingServer && (
            <div className="alert-banner alert-success" role="status">
              <span>Waking up server, please wait... (first load can take 20–30s)</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <Input
              label="Full Name"
              name="name"
              type="text"
              placeholder="Alex Rivera"
              value={formData.name}
              onChange={handleChange}
              error={fieldErrors.name}
              autoComplete="name"
              required
            />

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

            <Input
              label="Password"
              name="password"
              type="password"
              placeholder="Minimum 6 characters"
              value={formData.password}
              onChange={handleChange}
              error={fieldErrors.password}
              autoComplete="new-password"
              required
            />

            <Input
              label="Confirm Password"
              name="confirmPassword"
              type="password"
              placeholder="Re-enter your password"
              value={formData.confirmPassword}
              onChange={handleChange}
              error={fieldErrors.confirmPassword}
              autoComplete="new-password"
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              style={{ marginTop: '0.5rem' }}
            >
              <span>
                {submitting
                  ? wakingServer
                    ? 'Waking up server, please wait...'
                    : 'Connecting to server...'
                  : 'Create Account'}
              </span>
              {!submitting && <ArrowRight size={17} />}
            </Button>
          </form>

          <p className="auth-switch">
            Already have an account?{' '}
            <Link to="/login" className="auth-link">
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default RegisterPage;

import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  KeyRound,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Button, Input, Spinner } from '../components/common';
import AuthBrandPane from '../components/layout/AuthBrandPane';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { forgotPassword, resetPassword } from '../services/authService';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ForgotPasswordPage() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [devResetCode, setDevResetCode] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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

  const handleRequestCode = async (e) => {
    e.preventDefault();
    const errors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Email is required';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setServerError('');

    try {
      const data = await forgotPassword(trimmedEmail);
      setDevResetCode(data.devResetCode || '');
      setStep(2);
      toast.success('Reset code generated. Check below to continue.');
    } catch (error) {
      if (!error.response) {
        setServerError(
          'Cannot reach the TaskFlow API server. Please ensure the backend is running on port 5000.'
        );
      } else {
        setServerError(
          error.response?.data?.message || 'Unable to generate reset code.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    const errors = {};
    const trimmedCode = code.trim();

    if (!/^\d{6}$/.test(trimmedCode)) {
      errors.code = 'Enter the 6-digit numeric reset code';
    }

    if (!newPassword) {
      errors.newPassword = 'New password is required';
    } else if (newPassword.length < 6) {
      errors.newPassword = 'Password must be at least 6 characters';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Confirm your new password';
    } else if (confirmPassword !== newPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setServerError('');

    try {
      const data = await resetPassword({
        email: email.trim(),
        code: trimmedCode,
        newPassword,
      });
      toast.success(data.message || 'Password reset successfully');
      navigate('/login', { replace: true });
    } catch (error) {
      if (!error.response) {
        setServerError(
          'Cannot reach the TaskFlow API server. Please ensure the backend is running on port 5000.'
        );
      } else {
        setServerError(
          error.response?.data?.message || 'Failed to reset password.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-split">
      <AuthBrandPane
        headline="Recover access without losing momentum."
        subtitle="Verify your 6-digit SHA-256 hashed reset code and get right back into your Obsidian workspace."
      />

      <section className="auth-form-pane">
        <div className="auth-card">
          <div style={{ marginBottom: '1.25rem' }}>
            <Link to="/" className="brand-logo" style={{ marginBottom: '1.25rem' }}>
              <span className="brand-icon">
                <Zap size={16} />
              </span>
              <span className="brand-text">TaskFlow</span>
            </Link>
            <h2 className="auth-card-title">
              {step === 1 ? 'Forgot password?' : 'Set a new password'}
            </h2>
            <p className="auth-card-sub">
              {step === 1
                ? 'Enter your account email to receive a 6-digit verification code.'
                : `Enter the 6-digit code generated for ${email.trim()}.`}
            </p>
          </div>

          {serverError && (
            <div className="alert-banner alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{serverError}</span>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleRequestCode} noValidate>
              <Input
                label="Registered Email Address"
                name="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors({});
                  if (serverError) setServerError('');
                }}
                error={fieldErrors.email}
                autoComplete="email"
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
                <span>{submitting ? 'Generating code...' : 'Send Reset Code'}</span>
                {!submitting && <ArrowRight size={17} />}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} noValidate>
              {devResetCode && (
                <button
                  type="button"
                  className="dev-code-callout"
                  onClick={() => {
                    setCode(devResetCode);
                    if (fieldErrors.code) {
                      setFieldErrors((prev) => ({ ...prev, code: '' }));
                    }
                  }}
                >
                  <Sparkles size={16} style={{ flexShrink: 0 }} />
                  <span>
                    Demo Mode Reset Code:{' '}
                    <strong className="font-mono">{devResetCode}</strong>{' '}
                    &mdash; click to autofill
                  </span>
                </button>
              )}

              <Input
                label="6-Digit Reset Code"
                name="code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (fieldErrors.code) {
                    setFieldErrors((prev) => ({ ...prev, code: '' }));
                  }
                  if (serverError) setServerError('');
                }}
                error={fieldErrors.code}
                className="font-mono"
                required
              />

              <Input
                label="New Password"
                name="newPassword"
                type="password"
                placeholder="Minimum 6 characters"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (fieldErrors.newPassword) {
                    setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                  }
                  if (serverError) setServerError('');
                }}
                error={fieldErrors.newPassword}
                autoComplete="new-password"
                required
              />

              <Input
                label="Confirm New Password"
                name="confirmPassword"
                type="password"
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      confirmPassword: '',
                    }));
                  }
                  if (serverError) setServerError('');
                }}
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
                {!submitting && <KeyRound size={17} />}
                <span>
                  {submitting ? 'Resetting password...' : 'Reset Password'}
                </span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                fullWidth
                onClick={() => {
                  setStep(1);
                  setCode('');
                  setDevResetCode('');
                  setServerError('');
                  setFieldErrors({});
                }}
                style={{ marginTop: '0.6rem' }}
              >
                <ArrowLeft size={15} />
                <span>Use a different email</span>
              </Button>
            </form>
          )}

          <p className="auth-switch">
            Remembered your password?{' '}
            <Link to="/login" className="auth-link">
              Back to Sign In
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default ForgotPasswordPage;

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  MailCheck,
  Send,
  Sparkles,
} from 'lucide-react';
import { Button, Card, Input } from '../components/common';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  sendEmailVerification,
  verifyEmailCode,
} from '../services/authService';

function VerifyEmailPage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [sentMessage, setSentMessage] = useState('');
  const [error, setError] = useState('');

  const handleSendCode = async () => {
    setSending(true);
    setError('');
    setSentMessage('');
    try {
      const data = await sendEmailVerification();
      if (data.alreadyVerified) {
        toast.success('Your email is already verified');
        return;
      }
      if (data.devVerificationCode) {
        setDevCode(data.devVerificationCode);
      }
      setSentMessage(data.message || 'Verification code generated.');
      toast.success(data.message || 'Verification code sent');
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to send verification code.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    const cleaned = code.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setVerifying(true);
    setError('');
    try {
      const data = await verifyEmailCode(cleaned);
      if (data.user) {
        setUser(data.user);
      }
      toast.success('Email verified successfully');
      navigate('/profile');
    } catch (err) {
      setError(
        err.response?.data?.message || 'Invalid or expired verification code.'
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div style={{ maxWidth: '560px', margin: '0 auto' }}>
      <div style={{ marginBottom: '0.85rem' }}>
        <Link
          to="/profile"
          className="auth-link"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontSize: '0.86rem',
          }}
        >
          <ArrowLeft size={15} />
          <span>Back to Settings</span>
        </Link>
      </div>

      <Card
        title="Email Verification"
        subtitle={`Verify ownership of ${user?.email || 'your account email'}`}
        action={<MailCheck size={19} color="var(--accent-mint)" />}
      >
        {user?.isEmailVerified ? (
          <div className="alert-banner alert-success" role="status">
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <div>
              <strong>Your email address is verified.</strong>
              <div style={{ fontSize: '0.82rem', marginTop: '0.2rem' }}>
                Security alerts and workspace invitations are enabled for{' '}
                {user.email}.
              </div>
            </div>
          </div>
        ) : (
          <>
            {error && (
              <div className="alert-banner alert-error" role="alert">
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            {sentMessage && (
              <div className="alert-banner alert-success" role="status">
                <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                <span>{sentMessage}</span>
              </div>
            )}

            {devCode && (
              <button
                type="button"
                className="dev-code-callout"
                onClick={() => setCode(devCode)}
              >
                <Sparkles size={16} />
                <span>
                  Verification Code (Dev/Fallback):{' '}
                  <strong className="font-mono">{devCode}</strong> — click to
                  autofill
                </span>
              </button>
            )}

            <div style={{ marginBottom: '1.25rem' }}>
              <Button
                type="button"
                variant="secondary"
                loading={sending}
                onClick={handleSendCode}
              >
                {!sending && <Send size={15} />}
                <span>
                  {sending
                    ? 'Sending code...'
                    : devCode || sentMessage
                    ? 'Resend 6-Digit Code'
                    : 'Send Verification Code'}
                </span>
              </Button>
            </div>

            <form onSubmit={handleVerify} noValidate>
              <Input
                label="6-Digit Verification Code"
                name="code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="Enter 6-digit code"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (error) setError('');
                }}
                required
              />

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button type="submit" variant="primary" loading={verifying}>
                  {verifying ? 'Verifying...' : 'Verify Email'}
                </Button>
              </div>
            </form>
          </>
        )}
      </Card>
    </div>
  );
}

export default VerifyEmailPage;

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  Check,
  KeyRound,
  LogOut,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { Button, Card, Input } from '../components/common';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  changeUserPassword,
  updateUserProfile,
} from '../services/userService';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getInitials = (name = 'TaskFlow') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'TF';

const formatMemberSince = (dateValue) => {
  if (!dateValue) return null;
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

/**
 * Resizes and compresses an image File client-side using HTML5 Canvas (max 256x256, JPEG 0.8).
 */
const resizeImageToDataUrl = (file, maxSize = 256, quality = 0.8) =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not load selected image'));
    };

    img.src = objectUrl;
  });

function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // Card 1: Account Information + Avatar state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
  });
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileErrors, setProfileErrors] = useState({});
  const [profileServerError, setProfileServerError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Card 2: Password state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordServerError, setPasswordServerError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    setProfileForm({
      name: user?.name || '',
      email: user?.email || '',
    });
    setAvatarPreview(user?.avatar || '');
  }, [user]);

  const validateProfile = () => {
    const errors = {};
    const trimmedName = profileForm.name.trim();
    const trimmedEmail = profileForm.email.trim();

    if (!trimmedName) {
      errors.name = 'Full name is required';
    } else if (trimmedName.length < 2) {
      errors.name = 'Name must be at least 2 characters';
    } else if (trimmedName.length > 60) {
      errors.name = 'Name must be at most 60 characters';
    }

    if (!trimmedEmail) {
      errors.email = 'Email address is required';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address';
    }

    setProfileErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleAvatarSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }

    setUploadingAvatar(true);
    setProfileServerError('');

    try {
      const compressedDataUrl = await resizeImageToDataUrl(file, 256, 0.8);
      setAvatarPreview(compressedDataUrl);

      const data = await updateUserProfile({
        name: profileForm.name.trim() || user?.name,
        email: profileForm.email.trim() || user?.email,
        avatar: compressedDataUrl,
      });

      if (data?.user) {
        setUser(data.user);
      }
      toast.success('Profile photo updated');
    } catch (error) {
      setAvatarPreview(user?.avatar || '');
      const msg =
        error.response?.data?.message || 'Unable to upload profile photo.';
      setProfileServerError(msg);
      toast.error(msg);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!avatarPreview) return;
    setUploadingAvatar(true);
    setProfileServerError('');

    try {
      const data = await updateUserProfile({
        name: profileForm.name.trim() || user?.name,
        email: profileForm.email.trim() || user?.email,
        avatar: '',
      });
      setAvatarPreview('');
      if (data?.user) {
        setUser(data.user);
      }
      toast.success('Profile photo removed');
    } catch (error) {
      const msg =
        error.response?.data?.message || 'Unable to remove profile photo.';
      setProfileServerError(msg);
      toast.error(msg);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileForm((prev) => ({ ...prev, [name]: value }));
    if (profileErrors[name]) {
      setProfileErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (profileServerError) setProfileServerError('');
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!validateProfile()) return;

    setSavingProfile(true);
    setProfileServerError('');

    try {
      const data = await updateUserProfile({
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
        avatar: avatarPreview,
      });
      if (data?.user) {
        setUser(data.user);
      }
      toast.success(data?.message || 'Profile updated successfully');
    } catch (error) {
      const message =
        error.response?.data?.message || 'Failed to update profile.';
      setProfileServerError(message);
    } finally {
      setSavingProfile(false);
    }
  };

  const validatePassword = () => {
    const errors = {};

    if (!passwordForm.currentPassword) {
      errors.currentPassword = 'Current password is required';
    }

    if (!passwordForm.newPassword) {
      errors.newPassword = 'New password is required';
    } else if (passwordForm.newPassword.length < 6) {
      errors.newPassword = 'New password must be at least 6 characters';
    } else if (passwordForm.newPassword === passwordForm.currentPassword) {
      errors.newPassword =
        'New password must be different from your current password';
    }

    if (!passwordForm.confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password';
    } else if (passwordForm.confirmPassword !== passwordForm.newPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    setPasswordErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
    if (passwordErrors[name]) {
      setPasswordErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (passwordServerError) setPasswordServerError('');
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!validatePassword()) return;

    setSavingPassword(true);
    setPasswordServerError('');

    try {
      const data = await changeUserPassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      setPasswordErrors({});
      toast.success(data?.message || 'Password updated successfully');
    } catch (error) {
      const message =
        error.response?.data?.message || 'Failed to update password.';
      setPasswordServerError(message);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = () => {
    logout();
    toast.success('Signed out successfully');
    navigate('/login', { replace: true });
  };

  const memberSince = formatMemberSince(user?.createdAt);

  return (
    <div className="profile-stack">
      <div className="tasks-header" style={{ marginBottom: '0.25rem' }}>
        <div>
          <h2 className="tasks-heading">Profile &amp; Settings</h2>
          <p className="tasks-subheading">
            Customize your profile avatar, account details, and password security.
          </p>
        </div>
      </div>

      {/* Card 1: Account Information & Photo Uploader */}
      <Card
        title="Account Information"
        subtitle="Upload a profile photo or update your display name and email."
        action={<UserIcon size={18} color="var(--accent-mint)" />}
      >
        <div className="profile-photo-panel">
          <div className="profile-avatar-xl">
            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt={user?.name || 'Profile avatar'}
                className="profile-avatar-img"
              />
            ) : (
              <span>{getInitials(user?.name)}</span>
            )}
          </div>

          <div className="profile-photo-meta">
            <div className="profile-identity-name">
              {user?.name || 'Workspace User'}
            </div>
            <div className="profile-identity-email">{user?.email}</div>
            {memberSince && (
              <div className="profile-identity-joined">
                Member since {memberSince}
              </div>
            )}

            <div className="profile-photo-actions">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarSelected}
                style={{ display: 'none' }}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
              >
                {!uploadingAvatar && <Camera size={14} />}
                <span>{avatarPreview ? 'Change Photo' : 'Upload Photo'}</span>
              </Button>

              {avatarPreview && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={uploadingAvatar}
                  onClick={handleRemoveAvatar}
                >
                  <Trash2 size={14} />
                  <span>Remove Photo</span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {profileServerError && (
          <div className="alert-banner alert-error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{profileServerError}</span>
          </div>
        )}

        <form onSubmit={handleProfileSubmit} noValidate>
          <div className="form-grid-2">
            <Input
              label="Full Name"
              name="name"
              type="text"
              placeholder="Alex Rivera"
              value={profileForm.name}
              onChange={handleProfileChange}
              error={profileErrors.name}
              required
            />

            <Input
              label="Email Address"
              name="email"
              type="email"
              placeholder="you@example.com"
              value={profileForm.email}
              onChange={handleProfileChange}
              error={profileErrors.email}
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button type="submit" variant="primary" loading={savingProfile}>
              {!savingProfile && <Check size={16} />}
              <span>{savingProfile ? 'Saving...' : 'Save Changes'}</span>
            </Button>
          </div>
        </form>
      </Card>

      {/* Card 2: Security & Session */}
      <Card
        title="Security & Session"
        subtitle="Use a strong password with at least 6 characters."
        action={<ShieldCheck size={18} color="var(--accent-mint)" />}
      >
        {passwordServerError && (
          <div className="alert-banner alert-error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{passwordServerError}</span>
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} noValidate>
          <Input
            label="Current Password"
            name="currentPassword"
            type="password"
            placeholder="Enter your current password"
            value={passwordForm.currentPassword}
            onChange={handlePasswordChange}
            error={passwordErrors.currentPassword}
            autoComplete="current-password"
            required
          />

          <div className="form-grid-2">
            <Input
              label="New Password"
              name="newPassword"
              type="password"
              placeholder="Minimum 6 characters"
              value={passwordForm.newPassword}
              onChange={handlePasswordChange}
              error={passwordErrors.newPassword}
              autoComplete="new-password"
              required
            />

            <Input
              label="Confirm New Password"
              name="confirmPassword"
              type="password"
              placeholder="Re-enter new password"
              value={passwordForm.confirmPassword}
              onChange={handlePasswordChange}
              error={passwordErrors.confirmPassword}
              autoComplete="new-password"
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button type="submit" variant="secondary" loading={savingPassword}>
              {!savingPassword && <KeyRound size={16} />}
              <span>
                {savingPassword ? 'Updating...' : 'Update Password'}
              </span>
            </Button>
          </div>
        </form>

        <div className="danger-zone">
          <div>
            <div className="danger-zone-title">Sign out of this device</div>
            <div className="danger-zone-desc">
              Clears your local JWT token and ends your current session.
            </div>
          </div>

          <Button variant="danger" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Logout</span>
          </Button>
        </div>
      </Card>
    </div>
  );
}

export default ProfilePage;

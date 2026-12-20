import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  KeyRound,
  LogOut,
  MailWarning,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { Button, Card, Input, Select } from '../components/common';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import {
  changeUserPassword,
  updateUserProfile,
} from '../services/userService';
import {
  fetchCurrentWorkspace,
  updateWorkspaceSettings,
} from '../services/workspaceService';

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

const SETTINGS_TABS = [
  { id: 'profile', label: 'Profile', icon: UserIcon },
  { id: 'security', label: 'Account & Security', icon: ShieldCheck },
  { id: 'workspace', label: 'Workspace', icon: Building2 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'appearance', label: 'Appearance', icon: Palette },
];

function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState('profile');

  // Profile & Avatar state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
  });
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileErrors, setProfileErrors] = useState({});
  const [profileServerError, setProfileServerError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordServerError, setPasswordServerError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Workspace Settings state
  const [wsForm, setWsForm] = useState({
    name: '',
    description: '',
    defaultPriority: 'Medium',
    allowMemberInvites: false,
    workingDaysPerWeek: 5,
  });
  const [savingWorkspace, setSavingWorkspace] = useState(false);

  // Notification Preferences state
  const [prefs, setPrefs] = useState({
    emailNotifications: user?.preferences?.emailNotifications ?? true,
    deadlineReminders: user?.preferences?.deadlineReminders ?? true,
    assignmentAlerts: user?.preferences?.assignmentAlerts ?? true,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    setProfileForm({
      name: user?.name || '',
      email: user?.email || '',
    });
    setAvatarPreview(user?.avatar || '');
    setPrefs({
      emailNotifications: user?.preferences?.emailNotifications ?? true,
      deadlineReminders: user?.preferences?.deadlineReminders ?? true,
      assignmentAlerts: user?.preferences?.assignmentAlerts ?? true,
    });
  }, [user]);

  useEffect(() => {
    fetchCurrentWorkspace()
      .then((res) => {
        const ws = res.workspace;
        if (ws) {
          setWsForm({
            name: ws.name || '',
            description: ws.description || '',
            defaultPriority: ws.settings?.defaultPriority || 'Medium',
            allowMemberInvites: Boolean(ws.settings?.allowMemberInvites),
            workingDaysPerWeek: ws.settings?.workingDaysPerWeek || 5,
          });
        }
      })
      .catch(() => {});
  }, []);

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

  const handleSaveWorkspace = async (e) => {
    e.preventDefault();
    if (!wsForm.name.trim()) {
      toast.error('Workspace name is required');
      return;
    }

    setSavingWorkspace(true);
    try {
      await updateWorkspaceSettings({
        name: wsForm.name.trim(),
        description: wsForm.description.trim(),
        settings: {
          defaultPriority: wsForm.defaultPriority,
          allowMemberInvites: wsForm.allowMemberInvites,
          workingDaysPerWeek: Number(wsForm.workingDaysPerWeek) || 5,
        },
      });
      toast.success('Workspace settings saved');
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Unable to update workspace settings'
      );
    } finally {
      setSavingWorkspace(false);
    }
  };

  const handleSavePrefs = async (nextPrefs) => {
    setPrefs(nextPrefs);
    setSavingPrefs(true);
    try {
      const data = await updateUserProfile({ preferences: nextPrefs });
      if (data?.user) setUser(data.user);
      toast.success('Notification preferences updated');
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Failed to update preferences'
      );
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleLogout = () => {
    logout();
    toast.success('Signed out successfully');
    navigate('/login', { replace: true });
  };

  const memberSince = formatMemberSince(user?.createdAt);
  const canEditWorkspace = user?.role === 'Admin' || user?.role === 'Manager';

  return (
    <div className="profile-stack">
      <div className="tasks-header" style={{ marginBottom: '0.25rem' }}>
        <div>
          <h2 className="tasks-heading">Profile &amp; Settings</h2>
          <p className="tasks-subheading">
            Manage your profile, security, workspace configuration, notifications, and theme.
          </p>
        </div>
        <span className="kbd-badge">Role: {user?.role || 'Admin'}</span>
      </div>

      {/* Subtle Verification Banner */}
      {!user?.isEmailVerified && (
        <div
          className="alert-banner"
          style={{
            background: 'var(--accent-amber-soft)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            color: 'var(--accent-amber-text)',
            marginBottom: 0,
            alignItems: 'center',
          }}
          role="status"
        >
          <MailWarning size={18} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>
            Your email address is not verified yet. Verify your email to enable full team security alerts.
          </span>
          <Link to="/verify-email">
            <Button variant="secondary" size="sm">
              Verify Email
            </Button>
          </Link>
        </div>
      )}

      {/* Settings Navigation Tabs */}
      <div className="project-tabs" role="tablist" aria-label="Settings sections">
        {SETTINGS_TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={`project-tab-btn ${activeTab === id ? 'active' : ''}`}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Profile */}
      {activeTab === 'profile' && (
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
      )}

      {/* TAB 2: Account & Security */}
      {activeTab === 'security' && (
        <Card
          title="Security & Session"
          subtitle="Manage email verification, password protection, and active session."
          action={<ShieldCheck size={18} color="var(--accent-mint)" />}
        >
          <div className="profile-identity" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              {user?.isEmailVerified ? (
                <CheckCircle2 size={20} color="var(--accent-mint)" />
              ) : (
                <MailWarning size={20} color="var(--accent-amber)" />
              )}
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>
                  Email Verification:{' '}
                  {user?.isEmailVerified ? 'Verified' : 'Unverified'}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  {user?.email}
                </div>
              </div>
            </div>
            {!user?.isEmailVerified && (
              <Link to="/verify-email">
                <Button variant="primary" size="sm">
                  Verify Now
                </Button>
              </Link>
            )}
          </div>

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
      )}

      {/* TAB 3: Workspace Settings */}
      {activeTab === 'workspace' && (
        <Card
          title="Workspace Settings"
          subtitle="Configure team defaults, permissions, and working schedule."
          action={<Building2 size={18} color="var(--accent-mint)" />}
        >
          {!canEditWorkspace && (
            <div className="alert-banner alert-error" role="status">
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>
                Only Workspace Admins or Managers can edit workspace settings.
              </span>
            </div>
          )}

          <form onSubmit={handleSaveWorkspace} noValidate>
            <Input
              label="Workspace Name"
              name="wsName"
              value={wsForm.name}
              disabled={!canEditWorkspace}
              onChange={(e) =>
                setWsForm((p) => ({ ...p, name: e.target.value }))
              }
              required
            />

            <Input
              as="textarea"
              label="Description"
              name="wsDesc"
              rows={2}
              value={wsForm.description}
              disabled={!canEditWorkspace}
              onChange={(e) =>
                setWsForm((p) => ({ ...p, description: e.target.value }))
              }
            />

            <div className="form-grid-2">
              <Select
                label="Default Task Priority"
                name="defaultPriority"
                value={wsForm.defaultPriority}
                options={['Low', 'Medium', 'High']}
                disabled={!canEditWorkspace}
                onChange={(e) =>
                  setWsForm((p) => ({ ...p, defaultPriority: e.target.value }))
                }
              />

              <Input
                label="Working Days / Week"
                name="workingDays"
                type="number"
                min="1"
                max="7"
                value={wsForm.workingDaysPerWeek}
                disabled={!canEditWorkspace}
                onChange={(e) =>
                  setWsForm((p) => ({
                    ...p,
                    workingDaysPerWeek: e.target.value,
                  }))
                }
              />
            </div>

            <label className="settings-toggle-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  Allow Members to Invite Teammates
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  When disabled, only Admins and Managers can send workspace invites.
                </div>
              </div>
              <input
                type="checkbox"
                checked={wsForm.allowMemberInvites}
                disabled={!canEditWorkspace}
                onChange={(e) =>
                  setWsForm((p) => ({
                    ...p,
                    allowMemberInvites: e.target.checked,
                  }))
                }
              />
            </label>

            {canEditWorkspace && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <Button type="submit" variant="primary" loading={savingWorkspace}>
                  <Check size={16} />
                  <span>{savingWorkspace ? 'Saving...' : 'Save Workspace'}</span>
                </Button>
              </div>
            )}
          </form>
        </Card>
      )}

      {/* TAB 4: Notification Preferences */}
      {activeTab === 'notifications' && (
        <Card
          title="Notification Preferences"
          subtitle="Control how TaskFlow alerts you about assignments and deadlines."
          action={<Bell size={18} color="var(--accent-mint)" />}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {[
              {
                key: 'emailNotifications',
                title: 'Email Notifications',
                desc: 'Receive transactional emails for workspace invitations and security events.',
              },
              {
                key: 'deadlineReminders',
                title: 'Deadline & Overdue Reminders',
                desc: 'Highlight tasks due within 48 hours or past due in the Topbar Notification Bell.',
              },
              {
                key: 'assignmentAlerts',
                title: 'Task Assignment Alerts',
                desc: 'Get notified whenever a task is assigned or reassigned to you.',
              },
            ].map((item) => (
              <label key={item.key} className="settings-toggle-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {item.desc}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key])}
                  disabled={savingPrefs}
                  onChange={(e) =>
                    handleSavePrefs({
                      ...prefs,
                      [item.key]: e.target.checked,
                    })
                  }
                />
              </label>
            ))}
          </div>
        </Card>
      )}

      {/* TAB 5: Appearance */}
      {activeTab === 'appearance' && (
        <Card
          title="Appearance & Theme"
          subtitle="Switch instantly between Obsidian Bento Dark and Crisp Light SaaS mode."
          action={<Palette size={18} color="var(--accent-mint)" />}
        >
          <div className="form-grid-2">
            <button
              type="button"
              className={`theme-preview-card ${theme === 'dark' ? 'active' : ''}`}
              onClick={() => setTheme('dark')}
            >
              <div className="theme-preview-swatch theme-swatch-dark" />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                  <Moon size={16} color="var(--accent-mint)" />
                  Obsidian Dark
                </span>
                {theme === 'dark' && <span className="kbd-badge">Active</span>}
              </div>
            </button>

            <button
              type="button"
              className={`theme-preview-card ${theme === 'light' ? 'active' : ''}`}
              onClick={() => setTheme('light')}
            >
              <div className="theme-preview-swatch theme-swatch-light" />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                  <Sun size={16} color="var(--accent-amber)" />
                  Commercial Light
                </span>
                {theme === 'light' && <span className="kbd-badge">Active</span>}
              </div>
            </button>
          </div>
        </Card>
      )}
    </div>
  );
}

export default ProfilePage;

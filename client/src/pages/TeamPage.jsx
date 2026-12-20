import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Crown,
  Mail,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Spinner,
} from '../components/common';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  acceptWorkspaceInvite,
  fetchCurrentWorkspace,
  fetchMemberWorkload,
  inviteMember,
  removeWorkspaceMember,
  revokeWorkspaceInvite,
  updateMemberRole,
} from '../services/workspaceService';

const ROLE_OPTIONS = ['Admin', 'Manager', 'Member'];

const getInitials = (name = 'U') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'U';

function TeamPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [workspace, setWorkspace] = useState(null);
  const [incomingInvites, setIncomingInvites] = useState([]);
  const [workload, setWorkload] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Invite Modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Member');
  const [inviting, setInviting] = useState(false);
  const [latestToken, setLatestToken] = useState('');

  // Join with Token Modal
  const [joinTokenInput, setJoinTokenInput] = useState('');
  const [joining, setJoining] = useState(false);

  const loadTeamData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [wsRes, wlRes] = await Promise.all([
        fetchCurrentWorkspace(),
        fetchMemberWorkload(),
      ]);
      setWorkspace(wsRes.workspace || null);
      setIncomingInvites(wsRes.incomingInvites || []);
      setWorkload(wlRes.workload || []);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load workspace team data.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeamData();
  }, [loadTeamData]);

  const currentRole = user?.role || 'Member';
  const isAdmin = currentRole === 'Admin';
  const isManagerOrAdmin = currentRole === 'Admin' || currentRole === 'Manager';
  const canInvite =
    isManagerOrAdmin || Boolean(workspace?.settings?.allowMemberInvites);

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    setLatestToken('');
    try {
      const res = await inviteMember({
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setWorkspace(res.workspace);
      if (res.inviteToken) {
        setLatestToken(res.inviteToken);
      }
      setInviteEmail('');
      toast.success(res.message || 'Invitation created');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send invitation');
    } finally {
      setInviting(false);
    }
  };

  const handleAcceptInvite = async (token) => {
    setJoining(true);
    try {
      const res = await acceptWorkspaceInvite(token);
      toast.success(res.message || 'Joined workspace');
      setJoinTokenInput('');
      loadTeamData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not accept invite');
    } finally {
      setJoining(false);
    }
  };

  const handleRevokeInvite = async (inviteId) => {
    try {
      const res = await revokeWorkspaceInvite(inviteId);
      setWorkspace(res.workspace);
      toast.success('Invitation revoked');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to revoke invite');
    }
  };

  const handleRoleChange = async (memberId, nextRole) => {
    try {
      const res = await updateMemberRole(memberId, nextRole);
      setWorkspace(res.workspace);
      toast.success(`Role updated to ${nextRole}`);
      loadTeamData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update role');
    }
  };

  const handleRemoveMember = async (memberId, name) => {
    try {
      const res = await removeWorkspaceMember(memberId);
      setWorkspace(res.workspace);
      toast.success(`${name || 'Member'} removed from workspace`);
      loadTeamData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove member');
    }
  };

  const handleCopyToken = (token) => {
    navigator.clipboard?.writeText(token);
    toast.success('Invite token copied');
  };

  if (loading) {
    return <Spinner label="Loading workspace & team workload..." />;
  }

  if (error) {
    return (
      <div className="alert-banner alert-error" role="alert">
        <AlertCircle size={18} style={{ flexShrink: 0 }} />
        <span style={{ flex: 1 }}>{error}</span>
        <Button variant="secondary" size="sm" onClick={loadTeamData}>
          Retry
        </Button>
      </div>
    );
  }

  const members = workspace?.members || [];
  const pendingInvites = workspace?.invites || [];
  const ownerId = String(workspace?.owner?._id || workspace?.owner || '');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="tasks-header" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <h2 className="tasks-heading" style={{ marginBottom: 0 }}>
              {workspace?.name || 'Team Workspace'}
            </h2>
            <span className="kbd-badge">
              <Shield size={11} /> Your Role: {currentRole}
            </span>
          </div>
          <p className="tasks-subheading">
            Manage team members, role-based access control (RBAC), invitations, and live workload.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          {canInvite && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setLatestToken('');
                setInviteOpen(true);
              }}
            >
              <UserPlus size={15} />
              <span>Invite Member</span>
            </Button>
          )}
        </div>
      </div>

      {/* Incoming Invites Banner */}
      {incomingInvites.length > 0 && (
        <Card
          title="Incoming Workspace Invitations"
          subtitle="You have been invited to collaborate in another workspace"
          action={<Mail size={18} color="var(--accent-mint)" />}
        >
          <div className="task-mini-list">
            {incomingInvites.map((inv) => (
              <div key={inv.token} className="task-mini-row">
                <div>
                  <div style={{ fontWeight: 600 }}>{inv.workspaceName}</div>
                  <div className="font-mono" style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Invited by {inv.ownerName} &bull; Role: {inv.role}
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  loading={joining}
                  onClick={() => handleAcceptInvite(inv.token)}
                >
                  <CheckCircle2 size={14} />
                  <span>Accept &amp; Join</span>
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Member Workload & Productivity */}
      <Card
        title="Member Workload & Productivity"
        subtitle="Assigned deliverables, completion rates, and logged hours across the team"
        action={<Users size={18} color="var(--accent-mint)" />}
      >
        <div className="team-workload-grid">
          {workload.map((entry) => {
            const member = entry.user;
            if (!member) return null;
            return (
              <div key={member._id} className="workload-card">
                <div className="workload-card-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                    <div className="user-avatar">
                      {member.avatar ? (
                        <img
                          src={member.avatar}
                          alt={member.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        getInitials(member.name)
                      )}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="user-name">{member.name}</div>
                      <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {entry.role}
                      </div>
                    </div>
                  </div>
                  <span className="kbd-badge font-mono">
                    {entry.completionRate}%
                  </span>
                </div>

                <div className="subtask-progress-track">
                  <div
                    className="subtask-progress-fill"
                    style={{ width: `${entry.completionRate}%` }}
                  />
                </div>

                <div className="workload-stats-row font-mono">
                  <span>Total: {entry.total}</span>
                  <span style={{ color: 'var(--accent-mint)' }}>
                    Done: {entry.completed}
                  </span>
                  <span style={{ color: 'var(--accent-amber)' }}>
                    Active: {entry.inProgress}
                  </span>
                  {entry.overdue > 0 && (
                    <span style={{ color: 'var(--accent-coral)' }}>
                      Overdue: {entry.overdue}
                    </span>
                  )}
                </div>

                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  Time logged: {entry.actualHours}h / {entry.estimatedHours}h est
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Members Directory & RBAC */}
      <Card
        title={`Workspace Members (${members.length})`}
        subtitle={
          isAdmin
            ? 'As Admin, you can manage member roles and access.'
            : 'Admins control workspace roles and member permissions.'
        }
      >
        <div className="table-wrap" style={{ boxShadow: 'none' }}>
          <table className="tasks-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Email</th>
                <th>Role</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const memberUser = m.user;
                if (!memberUser) return null;
                const isOwner = String(memberUser._id) === ownerId;

                return (
                  <tr key={memberUser._id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <div className="user-avatar">
                          {memberUser.avatar ? (
                            <img
                              src={memberUser.avatar}
                              alt={memberUser.name}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          ) : (
                            getInitials(memberUser.name)
                          )}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span>{memberUser.name}</span>
                            {isOwner && (
                              <Crown
                                size={13}
                                color="var(--accent-amber)"
                                title="Workspace Owner"
                              />
                            )}
                          </div>
                          {memberUser.isEmailVerified && (
                            <span className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--accent-mint)' }}>
                              Verified
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>
                      {memberUser.email}
                    </td>
                    <td>
                      {isAdmin && !isOwner ? (
                        <select
                          className="status-mini-select"
                          value={m.role}
                          onChange={(e) =>
                            handleRoleChange(memberUser._id, e.target.value)
                          }
                          aria-label={`Role for ${memberUser.name}`}
                        >
                          {ROLE_OPTIONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Badge label={m.role} />
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {isAdmin && !isOwner ? (
                        <button
                          type="button"
                          className="icon-btn icon-btn-danger"
                          onClick={() =>
                            handleRemoveMember(memberUser._id, memberUser.name)
                          }
                          aria-label={`Remove ${memberUser.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      ) : (
                        <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {isOwner ? 'Owner' : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Pending Invitations & Token Accept */}
      <div className="dashboard-bento-grid">
        <Card
          title={`Pending Invitations (${pendingInvites.length})`}
          subtitle="Track outgoing team invitations"
        >
          {pendingInvites.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              No pending invitations right now.
            </p>
          ) : (
            <div className="task-mini-list">
              {pendingInvites.map((inv) => (
                <div key={inv._id} className="task-mini-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      {inv.email}
                    </div>
                    <div className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      Role: {inv.role}
                    </div>
                  </div>
                  <div className="task-icon-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Copy invite token"
                      onClick={() => handleCopyToken(inv.token)}
                      aria-label={`Copy token for ${inv.email}`}
                    >
                      <Copy size={14} />
                    </button>
                    {isManagerOrAdmin && (
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        onClick={() => handleRevokeInvite(inv._id)}
                        aria-label={`Revoke invite for ${inv.email}`}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Join Workspace with Invite Token"
          subtitle="Have a workspace invitation token? Paste it below to join"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (joinTokenInput.trim()) {
                handleAcceptInvite(joinTokenInput.trim());
              }
            }}
            className="project-inline-form"
          >
            <input
              type="text"
              className="form-control font-mono"
              placeholder="Paste invite token..."
              value={joinTokenInput}
              onChange={(e) => setJoinTokenInput(e.target.value)}
            />
            <Button type="submit" variant="secondary" loading={joining}>
              Accept Token
            </Button>
          </form>
        </Card>
      </div>

      {/* Invite Member Modal */}
      <Modal
        isOpen={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Team Member"
      >
        <form onSubmit={handleSendInvite} noValidate>
          <Input
            label="Teammate Email"
            name="email"
            type="email"
            placeholder="teammate@company.com"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            required
          />

          <Select
            label="Workspace Role"
            name="role"
            value={inviteRole}
            options={isAdmin ? ROLE_OPTIONS : ['Manager', 'Member']}
            onChange={(e) => setInviteRole(e.target.value)}
          />

          {latestToken && (
            <div className="alert-banner alert-success" style={{ flexDirection: 'column', gap: '0.4rem' }}>
              <div style={{ fontWeight: 600 }}>
                Invite Token Generated (share with teammate or use when SMTP is off):
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%' }}>
                <code className="font-mono" style={{ fontSize: '0.78rem', wordBreak: 'break-all', flex: 1 }}>
                  {latestToken}
                </code>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => handleCopyToken(latestToken)}
                >
                  <Copy size={13} />
                </Button>
              </div>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              marginTop: '1rem',
            }}
          >
            <Button variant="secondary" onClick={() => setInviteOpen(false)}>
              Close
            </Button>
            <Button type="submit" variant="primary" loading={inviting}>
              <UserPlus size={15} />
              <span>{inviting ? 'Sending...' : 'Send Invitation'}</span>
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default TeamPage;

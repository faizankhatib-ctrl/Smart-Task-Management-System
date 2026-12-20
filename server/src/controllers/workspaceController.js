import crypto from 'node:crypto';
import Workspace from '../models/Workspace.js';
import User, { USER_ROLES } from '../models/User.js';
import Task from '../models/Task.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import sendEmail from '../utils/sendEmail.js';

const USER_FIELDS = 'name email avatar role isEmailVerified';

const populateWorkspace = (query) =>
  query
    .populate('owner', USER_FIELDS)
    .populate('members.user', USER_FIELDS)
    .populate('invites.invitedBy', 'name email');

const startOfTodayUTC = () => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
};

/**
 * @desc    Get current user's workspace, members, pending invites, and incoming invites addressed to user
 * @route   GET /api/workspaces/current
 * @access  Private
 */
const getCurrentWorkspace = asyncHandler(async (req, res) => {
  const ensured = await Workspace.ensureForUser(req.user);

  // Prune expired invites
  const now = new Date();
  const validInvites = (ensured.invites || []).filter(
    (inv) => new Date(inv.expiresAt) > now
  );
  if (validInvites.length !== (ensured.invites || []).length) {
    ensured.invites = validInvites;
    await ensured.save();
  }

  const [workspace, incomingDocs] = await Promise.all([
    populateWorkspace(Workspace.findById(ensured._id)),
    Workspace.find({
      'invites.email': req.user.email.toLowerCase(),
      'invites.expiresAt': { $gt: now },
    })
      .select('name owner invites')
      .populate('owner', 'name email'),
  ]);

  const incomingInvites = [];
  for (const ws of incomingDocs) {
    for (const inv of ws.invites) {
      if (
        inv.email.toLowerCase() === req.user.email.toLowerCase() &&
        new Date(inv.expiresAt) > now
      ) {
        incomingInvites.push({
          workspaceId: ws._id,
          workspaceName: ws.name,
          ownerName: ws.owner?.name || 'Workspace Owner',
          role: inv.role,
          token: inv.token,
          expiresAt: inv.expiresAt,
        });
      }
    }
  }

  res.status(200).json({
    success: true,
    workspace,
    incomingInvites,
  });
});

/**
 * @desc    Update workspace name, description, and settings (Admin or Manager)
 * @route   PUT /api/workspaces/current
 * @access  Private (Admin, Manager)
 */
const updateWorkspaceSettings = asyncHandler(async (req, res) => {
  const ensured = await Workspace.ensureForUser(req.user);

  if (req.body.name !== undefined) {
    ensured.name = String(req.body.name).trim();
  }
  if (req.body.description !== undefined) {
    ensured.description = String(req.body.description).trim();
  }
  if (req.body.settings && typeof req.body.settings === 'object') {
    const s = req.body.settings;
    if (['Low', 'Medium', 'High'].includes(s.defaultPriority)) {
      ensured.settings.defaultPriority = s.defaultPriority;
    }
    if (s.allowMemberInvites !== undefined) {
      ensured.settings.allowMemberInvites = Boolean(s.allowMemberInvites);
    }
    if (s.workingDaysPerWeek !== undefined) {
      const days = Number(s.workingDaysPerWeek);
      if (Number.isFinite(days) && days >= 1 && days <= 7) {
        ensured.settings.workingDaysPerWeek = Math.round(days);
      }
    }
  }

  await ensured.save();
  const workspace = await populateWorkspace(Workspace.findById(ensured._id));

  res.status(200).json({
    success: true,
    message: 'Workspace settings updated',
    workspace,
  });
});

/**
 * @desc    Invite a team member by email (Admin/Manager, or Member if workspace allows)
 * @route   POST /api/workspaces/current/invites
 * @access  Private
 */
const inviteMember = asyncHandler(async (req, res) => {
  const workspace = await Workspace.ensureForUser(req.user);
  const currentRole = req.user.role || 'Member';
  const canInvite =
    currentRole === 'Admin' ||
    currentRole === 'Manager' ||
    Boolean(workspace.settings?.allowMemberInvites);

  if (!canInvite) {
    throw new ApiError(
      403,
      'Only Admins or Managers can invite new members in this workspace'
    );
  }

  const email = req.body.email.trim().toLowerCase();
  const requestedRole = req.body.role || 'Member';

  if (!USER_ROLES.includes(requestedRole)) {
    throw new ApiError(400, 'Role must be Admin, Manager, or Member');
  }
  if (requestedRole === 'Admin' && currentRole !== 'Admin') {
    throw new ApiError(403, 'Only Admins can invite another Admin');
  }

  const populated = await Workspace.findById(workspace._id).populate(
    'members.user',
    'email'
  );

  const alreadyMember = populated.members.some(
    (m) => m.user?.email?.toLowerCase() === email
  );
  if (alreadyMember) {
    throw new ApiError(409, 'This user is already a member of the workspace');
  }

  const now = new Date();
  const alreadyInvited = workspace.invites.some(
    (inv) => inv.email.toLowerCase() === email && new Date(inv.expiresAt) > now
  );
  if (alreadyInvited) {
    throw new ApiError(409, 'An active invitation already exists for this email');
  }

  const token = crypto.randomBytes(16).toString('hex');
  workspace.invites.push({
    email,
    role: requestedRole,
    token,
    invitedBy: req.user._id,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  await workspace.save();

  const emailResult = await sendEmail({
    to: email,
    subject: `You're invited to ${workspace.name} on TaskFlow`,
    text: `${req.user.name} invited you to join "${workspace.name}" as ${requestedRole}. Sign in at TaskFlow and accept with invite token: ${token}`,
  });

  const updatedWorkspace = await populateWorkspace(
    Workspace.findById(workspace._id)
  );

  res.status(201).json({
    success: true,
    message: emailResult.delivered
      ? `Invitation email sent to ${email}`
      : `Invitation created for ${email}`,
    emailDelivered: emailResult.delivered,
    ...(!emailResult.delivered || process.env.NODE_ENV !== 'production'
      ? { inviteToken: token }
      : {}),
    workspace: updatedWorkspace,
  });
});

/**
 * @desc    Accept a workspace invitation using token
 * @route   POST /api/workspaces/invites/accept
 * @access  Private
 */
const acceptInvite = asyncHandler(async (req, res) => {
  const token = String(req.body.token || '').trim();
  if (!token) {
    throw new ApiError(400, 'Invitation token is required');
  }

  const workspace = await Workspace.findOne({ 'invites.token': token });
  if (!workspace) {
    throw new ApiError(404, 'Invitation not found or already used');
  }

  const invite = workspace.invites.find((inv) => inv.token === token);
  if (!invite || new Date(invite.expiresAt) <= new Date()) {
    throw new ApiError(400, 'Invitation has expired');
  }

  if (invite.email.toLowerCase() !== req.user.email.toLowerCase()) {
    throw new ApiError(
      403,
      `This invitation was sent to ${invite.email}. Sign in with that email to accept.`
    );
  }

  const existingMember = workspace.members.some(
    (m) => String(m.user) === String(req.user._id)
  );
  if (!existingMember) {
    workspace.members.push({
      user: req.user._id,
      role: invite.role,
      joinedAt: new Date(),
    });
  }

  workspace.invites = workspace.invites.filter((inv) => inv.token !== token);
  await workspace.save();

  await User.findByIdAndUpdate(req.user._id, { role: invite.role });

  const updatedWorkspace = await populateWorkspace(
    Workspace.findById(workspace._id)
  );

  res.status(200).json({
    success: true,
    message: `Joined ${workspace.name} as ${invite.role}`,
    workspace: updatedWorkspace,
  });
});

/**
 * @desc    Revoke a pending workspace invitation (Admin or Manager)
 * @route   DELETE /api/workspaces/current/invites/:inviteId
 * @access  Private (Admin, Manager)
 */
const revokeInvite = asyncHandler(async (req, res) => {
  const workspace = await Workspace.ensureForUser(req.user);
  const invite = workspace.invites.id(req.params.inviteId);
  if (!invite) {
    throw new ApiError(404, 'Invitation not found');
  }

  invite.deleteOne();
  await workspace.save();

  const updatedWorkspace = await populateWorkspace(
    Workspace.findById(workspace._id)
  );

  res.status(200).json({
    success: true,
    message: 'Invitation revoked',
    workspace: updatedWorkspace,
  });
});

/**
 * @desc    Update a workspace member's role (Admin only)
 * @route   PATCH /api/workspaces/current/members/:memberId/role
 * @access  Private (Admin)
 */
const updateMemberRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!USER_ROLES.includes(role)) {
    throw new ApiError(400, 'Role must be Admin, Manager, or Member');
  }

  const workspace = await Workspace.ensureForUser(req.user);
  const member = workspace.members.find(
    (m) => String(m.user) === String(req.params.memberId)
  );

  if (!member) {
    throw new ApiError(404, 'Team member not found in this workspace');
  }

  if (
    String(workspace.owner) === String(req.params.memberId) &&
    role !== 'Admin'
  ) {
    throw new ApiError(400, 'Workspace owner must remain an Admin');
  }

  member.role = role;
  await workspace.save();
  await User.findByIdAndUpdate(req.params.memberId, { role });

  const updatedWorkspace = await populateWorkspace(
    Workspace.findById(workspace._id)
  );

  res.status(200).json({
    success: true,
    message: `Updated member role to ${role}`,
    workspace: updatedWorkspace,
  });
});

/**
 * @desc    Remove a member from the workspace (Admin only)
 * @route   DELETE /api/workspaces/current/members/:memberId
 * @access  Private (Admin)
 */
const removeMember = asyncHandler(async (req, res) => {
  const workspace = await Workspace.ensureForUser(req.user);

  if (String(workspace.owner) === String(req.params.memberId)) {
    throw new ApiError(400, 'Workspace owner cannot be removed');
  }

  const exists = workspace.members.some(
    (m) => String(m.user) === String(req.params.memberId)
  );
  if (!exists) {
    throw new ApiError(404, 'Team member not found');
  }

  workspace.members = workspace.members.filter(
    (m) => String(m.user) !== String(req.params.memberId)
  );
  await workspace.save();

  await Task.updateMany(
    { user: req.user._id, assignee: req.params.memberId },
    { $set: { assignee: null } }
  );

  const updatedWorkspace = await populateWorkspace(
    Workspace.findById(workspace._id)
  );

  res.status(200).json({
    success: true,
    message: 'Member removed from workspace',
    workspace: updatedWorkspace,
  });
});

/**
 * @desc    Get per-member task workload and productivity stats
 * @route   GET /api/workspaces/current/workload
 * @access  Private
 */
const getMemberWorkload = asyncHandler(async (req, res) => {
  const ensured = await Workspace.ensureForUser(req.user);
  const workspace = await populateWorkspace(Workspace.findById(ensured._id));

  const memberIds = workspace.members.map((m) => m.user?._id).filter(Boolean);
  const todayStart = startOfTodayUTC();

  const tasks = await Task.find({
    $or: [
      { assignee: { $in: memberIds } },
      { user: { $in: memberIds }, assignee: null },
    ],
  }).select('user assignee status dueDate estimatedHours actualHours');

  const workload = workspace.members
    .filter((m) => m.user)
    .map((m) => {
      const uid = String(m.user._id);
      const memberTasks = tasks.filter((t) => {
        if (t.assignee) return String(t.assignee) === uid;
        return String(t.user) === uid;
      });

      const total = memberTasks.length;
      const completed = memberTasks.filter(
        (t) => t.status === 'Completed'
      ).length;
      const inProgress = memberTasks.filter(
        (t) => t.status === 'In Progress'
      ).length;
      const pending = memberTasks.filter((t) => t.status === 'Pending').length;
      const overdue = memberTasks.filter(
        (t) =>
          t.status !== 'Completed' &&
          t.dueDate &&
          new Date(t.dueDate) < todayStart
      ).length;

      const estimatedHours =
        Math.round(
          memberTasks.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0) *
            10
        ) / 10;
      const actualHours =
        Math.round(
          memberTasks.reduce((sum, t) => sum + (Number(t.actualHours) || 0), 0) *
            10
        ) / 10;
      const completionRate =
        total > 0 ? Math.round((completed / total) * 100) : 0;

      return {
        user: m.user,
        role: m.role,
        joinedAt: m.joinedAt,
        total,
        completed,
        inProgress,
        pending,
        overdue,
        completionRate,
        estimatedHours,
        actualHours,
      };
    });

  res.status(200).json({
    success: true,
    workload,
  });
});

export {
  getCurrentWorkspace,
  updateWorkspaceSettings,
  inviteMember,
  acceptInvite,
  revokeInvite,
  updateMemberRole,
  removeMember,
  getMemberWorkload,
};

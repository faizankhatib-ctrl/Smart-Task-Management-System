import express from 'express';
import {
  getCurrentWorkspace,
  updateWorkspaceSettings,
  inviteMember,
  acceptInvite,
  revokeInvite,
  updateMemberRole,
  removeMember,
  getMemberWorkload,
} from '../controllers/workspaceController.js';
import { USER_ROLES } from '../models/User.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import {
  validateBody,
  validateObjectId,
} from '../middleware/validateMiddleware.js';

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const updateWorkspaceValidation = validateBody({
  name: {
    label: 'Workspace name',
    required: false,
    type: 'string',
    minLength: 2,
    maxLength: 80,
  },
  description: {
    label: 'Description',
    required: false,
    type: 'string',
    maxLength: 300,
  },
});

const inviteValidation = validateBody({
  email: {
    label: 'Email',
    required: true,
    type: 'string',
    pattern: EMAIL_REGEX,
    message: 'Please provide a valid email address',
  },
  role: {
    label: 'Role',
    required: false,
    enum: USER_ROLES,
  },
});

const acceptInviteValidation = validateBody({
  token: {
    label: 'Invitation token',
    required: true,
    type: 'string',
  },
});

const roleValidation = validateBody({
  role: {
    label: 'Role',
    required: true,
    enum: USER_ROLES,
  },
});

router.use(protect);

router
  .route('/current')
  .get(getCurrentWorkspace)
  .put(
    authorizeRoles('Admin', 'Manager'),
    updateWorkspaceValidation,
    updateWorkspaceSettings
  );

router.get('/current/workload', getMemberWorkload);
router.post('/current/invites', inviteValidation, inviteMember);
router.post('/invites/accept', acceptInviteValidation, acceptInvite);

router.delete(
  '/current/invites/:inviteId',
  authorizeRoles('Admin', 'Manager'),
  validateObjectId('inviteId'),
  revokeInvite
);

router.patch(
  '/current/members/:memberId/role',
  authorizeRoles('Admin'),
  validateObjectId('memberId'),
  roleValidation,
  updateMemberRole
);

router.delete(
  '/current/members/:memberId',
  authorizeRoles('Admin'),
  validateObjectId('memberId'),
  removeMember
);

export default router;

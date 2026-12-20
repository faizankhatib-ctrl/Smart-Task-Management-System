import Notification from '../models/Notification.js';
import ActivityLog from '../models/ActivityLog.js';
import Workspace from '../models/Workspace.js';
import { emitToUser } from '../config/socket.js';

/**
 * Persists a notification and emits it in real time via Socket.io to recipient's room.
 */
const createNotification = async ({
  recipient,
  actor = null,
  type = 'comment',
  title,
  message = '',
  link = '/tasks',
}) => {
  if (!recipient) return null;

  const notification = await Notification.create({
    recipient,
    actor,
    type,
    title: String(title || 'Notification').slice(0, 120),
    message: String(message || '').slice(0, 400),
    link,
  });

  const populated = await Notification.findById(notification._id).populate(
    'actor',
    'name email avatar'
  );

  emitToUser(recipient, 'notification:new', { notification: populated });
  return populated;
};

/**
 * Persists an entry in ActivityLog scoped to the actor's workspace.
 */
const logActivity = async ({
  actor,
  action,
  entityType,
  entityId,
  entityTitle = '',
  metadata = {},
  workspaceId = null,
}) => {
  if (!actor || !entityId) return null;

  let resolvedWorkspaceId = workspaceId;
  if (!resolvedWorkspaceId) {
    const ws = await Workspace.findOne({
      $or: [{ owner: actor }, { 'members.user': actor }],
    }).select('_id');
    resolvedWorkspaceId = ws?._id || null;
  }

  return ActivityLog.create({
    workspace: resolvedWorkspaceId,
    actor,
    action,
    entityType,
    entityId,
    entityTitle: String(entityTitle || '').slice(0, 140),
    metadata,
  });
};

export { createNotification, logActivity };

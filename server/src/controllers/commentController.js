import mongoose from 'mongoose';
import Comment, { COMMENT_ENTITY_TYPES } from '../models/Comment.js';
import Task from '../models/Task.js';
import Project from '../models/Project.js';
import Workspace from '../models/Workspace.js';
import ActivityLog from '../models/ActivityLog.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { createNotification, logActivity } from '../utils/collaboration.js';
import { emitToProject, emitToUser } from '../config/socket.js';

const AUTHOR_FIELDS = 'name email avatar role';

const isSafeAttachmentUrl = (url) => {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return true;
  }
  // Allow safe Base64 data URLs up to 200KB for small shared files/images
  if (trimmed.startsWith('data:') && trimmed.length <= 240000) {
    return true;
  }
  return false;
};

const sanitizeCommentAttachments = (raw) => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item.name === 'string' && isSafeAttachmentUrl(item.url))
    .slice(0, 5)
    .map((item) => ({
      name: item.name.trim().slice(0, 120),
      url: item.url.trim(),
      type: typeof item.type === 'string' ? item.type.trim().slice(0, 40) : 'link',
    }));
};

const verifyEntityAccess = async (entityType, entityId, userId) => {
  if (!COMMENT_ENTITY_TYPES.includes(entityType)) {
    throw new ApiError(400, 'entityType must be task or project');
  }
  if (!mongoose.Types.ObjectId.isValid(entityId)) {
    throw new ApiError(400, 'Invalid entityId parameter');
  }

  if (entityType === 'task') {
    const task = await Task.findOne({
      _id: entityId,
      $or: [{ user: userId }, { assignee: userId }],
    });
    if (!task) throw new ApiError(404, 'Task not found');
    return task;
  }

  const project = await Project.findOne({
    _id: entityId,
    $or: [{ owner: userId }, { members: userId }],
  });
  if (!project) throw new ApiError(404, 'Project not found');
  return project;
};

const extractMentionedUsers = async (content, actorId) => {
  const workspace = await Workspace.findOne({
    $or: [{ owner: actorId }, { 'members.user': actorId }],
  }).populate('members.user', 'name email');

  if (!workspace) return [];

  const lowered = content.toLowerCase();
  const mentioned = [];
  const seen = new Set();

  for (const m of workspace.members) {
    const u = m.user;
    if (!u || seen.has(String(u._id))) continue;
    const firstName = u.name?.trim().split(/\s+/)[0]?.toLowerCase() || '';
    const fullName = u.name?.trim().toLowerCase() || '';
    const handle = fullName.replace(/\s+/g, '');
    const emailPrefix = u.email?.split('@')[0]?.toLowerCase() || '';

    const candidates = [fullName, firstName, handle, emailPrefix].filter(Boolean);
    const hit = candidates.some((token) => lowered.includes(`@${token}`));
    if (hit) {
      seen.add(String(u._id));
      mentioned.push(u);
    }
  }

  return mentioned;
};

/**
 * @desc    List comments for a task or project
 * @route   GET /api/comments?entityType=task|project&entityId=...
 * @access  Private
 */
const getComments = asyncHandler(async (req, res) => {
  const { entityType, entityId } = req.query;
  await verifyEntityAccess(entityType, entityId, req.user._id);

  const comments = await Comment.find({ entityType, entityId })
    .sort({ createdAt: 1 })
    .populate('author', AUTHOR_FIELDS)
    .populate('mentions', 'name email avatar');

  res.status(200).json({
    success: true,
    count: comments.length,
    comments,
  });
});

/**
 * @desc    Create a comment with @mention parsing, persistent notification, ActivityLog & Socket.io emit
 * @route   POST /api/comments
 * @access  Private
 */
const createComment = asyncHandler(async (req, res) => {
  const { entityType, entityId, content, attachments } = req.body;
  const entity = await verifyEntityAccess(entityType, entityId, req.user._id);

  const mentionedUsers = await extractMentionedUsers(content, req.user._id);

  const comment = await Comment.create({
    entityType,
    entityId,
    author: req.user._id,
    content: content.trim(),
    mentions: mentionedUsers.map((u) => u._id),
    attachments: sanitizeCommentAttachments(attachments),
  });

  await comment.populate([
    { path: 'author', select: AUTHOR_FIELDS },
    { path: 'mentions', select: 'name email avatar' },
  ]);

  const entityTitle =
    entityType === 'task' ? entity.title : entity.name;
  const targetLink =
    entityType === 'task' ? `/tasks` : `/projects/${entity._id}`;

  // Notify mentioned teammates
  for (const mentioned of mentionedUsers) {
    if (String(mentioned._id) !== String(req.user._id)) {
      await createNotification({
        recipient: mentioned._id,
        actor: req.user._id,
        type: 'mention',
        title: `${req.user.name} mentioned you`,
        message: `In ${entityType} "${entityTitle}": ${comment.content.slice(0, 140)}`,
        link: targetLink,
      });
    }
  }

  // Notify task owner / assignee when someone else comments
  if (entityType === 'task') {
    const notifyTargets = new Set([
      String(entity.user),
      entity.assignee ? String(entity.assignee) : null,
    ]);
    for (const u of mentionedUsers) notifyTargets.delete(String(u._id));
    notifyTargets.delete(String(req.user._id));

    for (const recipientId of notifyTargets) {
      if (recipientId) {
        await createNotification({
          recipient: recipientId,
          actor: req.user._id,
          type: 'comment',
          title: `New comment on "${entityTitle}"`,
          message: comment.content.slice(0, 140),
          link: '/tasks',
        });
      }
    }
  }

  await logActivity({
    actor: req.user._id,
    action: 'commented',
    entityType,
    entityId: entity._id,
    entityTitle,
    metadata: { commentId: comment._id },
  });

  // Real-time Socket.io comment broadcast
  if (entityType === 'project') {
    emitToProject(entity._id, 'comment:new', { entityType, entityId, comment });
  } else {
    emitToUser(entity.user, 'comment:new', { entityType, entityId, comment });
    if (entity.assignee) {
      emitToUser(entity.assignee, 'comment:new', { entityType, entityId, comment });
    }
    if (entity.project) {
      emitToProject(entity.project, 'comment:new', { entityType, entityId, comment });
    }
  }

  res.status(201).json({
    success: true,
    comment,
  });
});

/**
 * @desc    Delete a comment (author only)
 * @route   DELETE /api/comments/:id
 * @access  Private
 */
const deleteComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findOneAndDelete({
    _id: req.params.id,
    author: req.user._id,
  });

  if (!comment) {
    throw new ApiError(404, 'Comment not found or not owned by you');
  }

  res.status(200).json({
    success: true,
    message: 'Comment deleted',
  });
});

/**
 * @desc    Get activity history for a task or project
 * @route   GET /api/comments/activity?entityType=task|project&entityId=...
 * @access  Private
 */
const getEntityActivity = asyncHandler(async (req, res) => {
  const { entityType, entityId } = req.query;
  await verifyEntityAccess(entityType, entityId, req.user._id);

  let filter = { entityType, entityId };
  if (entityType === 'project') {
    const projectTasks = await Task.find({ project: entityId }).select('_id');
    const taskIds = projectTasks.map((t) => t._id);
    filter = {
      $or: [
        { entityType: 'project', entityId },
        ...(taskIds.length > 0
          ? [{ entityType: 'task', entityId: { $in: taskIds } }]
          : []),
      ],
    };
  }

  const activities = await ActivityLog.find(filter)
    .sort({ createdAt: -1 })
    .limit(40)
    .populate('actor', AUTHOR_FIELDS);

  res.status(200).json({
    success: true,
    activities,
  });
});

export { getComments, createComment, deleteComment, getEntityActivity };

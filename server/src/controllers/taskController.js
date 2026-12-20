import mongoose from 'mongoose';
import Task, { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import Project from '../models/Project.js';
import Workspace from '../models/Workspace.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { createNotification, logActivity } from '../utils/collaboration.js';
import { emitToProject, emitToUser } from '../config/socket.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const DEPENDENCY_SELECT = 'title status priority dueDate category';
const PROJECT_SELECT = 'name color status columns';
const ASSIGNEE_SELECT = 'name email avatar role';

const TASK_POPULATE = [
  { path: 'dependencies', select: DEPENDENCY_SELECT },
  { path: 'project', select: PROJECT_SELECT },
  { path: 'assignee', select: ASSIGNEE_SELECT },
];

const sanitizeTaskAttachments = (rawAttachments) => {
  if (rawAttachments === undefined) return undefined;
  if (!Array.isArray(rawAttachments)) {
    throw new ApiError(400, 'Attachments must be an array');
  }
  return rawAttachments
    .filter((item) => {
      if (!item || typeof item.name !== 'string' || typeof item.url !== 'string') {
        return false;
      }
      const trimmedUrl = item.url.trim();
      return (
        trimmedUrl.startsWith('http://') ||
        trimmedUrl.startsWith('https://') ||
        (trimmedUrl.startsWith('data:') && trimmedUrl.length <= 240000)
      );
    })
    .slice(0, 8)
    .map((item) => ({
      name: item.name.trim().slice(0, 120),
      url: item.url.trim(),
      size: Number.isFinite(Number(item.size)) ? Number(item.size) : 0,
      type: typeof item.type === 'string' ? item.type.trim().slice(0, 40) : 'link',
      addedAt: item.addedAt ? new Date(item.addedAt) : new Date(),
    }));
};

const resolveAssignee = async (rawAssignee, user) => {
  if (rawAssignee === undefined) return undefined;
  if (rawAssignee === null || rawAssignee === '') return null;
  const idStr = String(rawAssignee?._id || rawAssignee).trim();
  if (!mongoose.Types.ObjectId.isValid(idStr)) {
    throw new ApiError(400, 'Invalid assignee user ID');
  }
  if (idStr === String(user._id)) return user._id;

  const workspace = await Workspace.findOne({
    $or: [{ owner: user._id }, { 'members.user': user._id }],
  }).select('owner members.user');

  const isMember =
    workspace &&
    (String(workspace.owner) === idStr ||
      workspace.members.some((m) => String(m.user) === idStr));

  if (!isMember) {
    throw new ApiError(400, 'Assignee must belong to your workspace');
  }
  return idStr;
};

const resolveProjectBinding = async (rawProjectId, userId) => {
  if (rawProjectId === undefined) return undefined;
  if (rawProjectId === null || rawProjectId === '') return null;
  const idStr = String(rawProjectId).trim();
  if (!mongoose.Types.ObjectId.isValid(idStr)) {
    throw new ApiError(400, 'Invalid project ID');
  }
  const projectDoc = await Project.findOne({
    _id: idStr,
    $or: [{ owner: userId }, { members: userId }],
  }).select('_id columns');
  if (!projectDoc) {
    throw new ApiError(404, 'Project not found or access denied');
  }
  return projectDoc;
};

const sanitizeSubtasks = (rawSubtasks) => {
  if (rawSubtasks === undefined) return undefined;
  if (!Array.isArray(rawSubtasks)) {
    throw new ApiError(400, 'Subtasks must be an array');
  }
  return rawSubtasks
    .map((item) => ({
      title: typeof item?.title === 'string' ? item.title.trim() : '',
      completed: Boolean(item?.completed),
    }))
    .filter((item) => item.title.length > 0)
    .map((item) => ({
      title: item.title.slice(0, 120),
      completed: item.completed,
    }));
};

const sanitizeTags = (rawTags) => {
  if (rawTags === undefined) return undefined;
  const list = Array.isArray(rawTags)
    ? rawTags
    : typeof rawTags === 'string'
    ? rawTags.split(',')
    : null;

  if (!list) {
    throw new ApiError(400, 'Tags must be an array or comma-separated string');
  }

  const seen = new Set();
  const cleaned = [];
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const tag = raw.trim().replace(/^#/, '').slice(0, 30);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(tag);
    }
    if (cleaned.length >= 10) break;
  }
  return cleaned;
};

const sanitizeCategory = (rawCategory) => {
  if (rawCategory === undefined) return undefined;
  if (typeof rawCategory !== 'string') {
    throw new ApiError(400, 'Category must be a string');
  }
  const trimmed = rawCategory.trim().slice(0, 40);
  return trimmed || 'General';
};

const sanitizeHours = (rawHours, fieldLabel) => {
  if (rawHours === undefined || rawHours === '') return undefined;
  const num = Number(rawHours);
  if (typeof rawHours === 'boolean' || Number.isNaN(num) || !Number.isFinite(num)) {
    throw new ApiError(400, `${fieldLabel} must be a valid number`);
  }
  if (num < 0 || num > 1000) {
    throw new ApiError(400, `${fieldLabel} must be between 0 and 1000`);
  }
  return Math.round(num * 100) / 100;
};

const sanitizeDependencies = async (rawDeps, userId, excludeTaskId = null) => {
  if (rawDeps === undefined) return undefined;
  if (!Array.isArray(rawDeps)) {
    throw new ApiError(400, 'Dependencies must be an array of task IDs');
  }

  const uniqueIds = [];
  const seen = new Set();
  for (const item of rawDeps) {
    const idStr = typeof item === 'string' ? item.trim() : String(item?._id || item || '');
    if (!idStr) continue;
    if (!mongoose.Types.ObjectId.isValid(idStr)) {
      throw new ApiError(400, `Invalid dependency task ID: ${idStr}`);
    }
    if (excludeTaskId && idStr === String(excludeTaskId)) {
      continue;
    }
    if (!seen.has(idStr)) {
      seen.add(idStr);
      uniqueIds.push(idStr);
    }
  }

  if (uniqueIds.length === 0) return [];

  // Ensure users can only depend on their own tasks
  const ownedTasks = await Task.find({
    _id: { $in: uniqueIds },
    user: userId,
  }).select('_id');

  if (ownedTasks.length !== uniqueIds.length) {
    throw new ApiError(
      400,
      'One or more dependency tasks were not found in your workspace'
    );
  }

  return uniqueIds;
};

const SORT_MAP = {
  '-createdAt': { createdAt: -1 },
  createdAt: { createdAt: 1 },
  dueDate: { dueDate: 1, createdAt: -1 },
  '-dueDate': { dueDate: -1, createdAt: -1 },
  estimatedHours: { estimatedHours: 1, createdAt: -1 },
  '-estimatedHours': { estimatedHours: -1, createdAt: -1 },
  priority: null,
  '-priority': null,
};

/**
 * @desc    Get all tasks for the authenticated user with search, filters, sorting, and pagination
 * @route   GET /api/tasks
 * @access  Private
 */
const getTasks = asyncHandler(async (req, res) => {
  const {
    search = '',
    status,
    priority,
    category,
    tag,
    project,
    assignee,
    startDate,
    endDate,
    sortBy = '-createdAt',
    page = '1',
    limit = '50',
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const accessScope = {
    $or: [{ user: req.user._id }, { assignee: req.user._id }],
  };
  const andConditions = [accessScope];
  const filter = {};

  if (status && TASK_STATUSES.includes(status)) {
    filter.status = status;
  }

  if (priority && TASK_PRIORITIES.includes(priority)) {
    filter.priority = priority;
  }

  if (typeof project === 'string' && project.trim()) {
    const trimmedProj = project.trim();
    if (trimmedProj === 'standalone') {
      filter.project = null;
    } else if (mongoose.Types.ObjectId.isValid(trimmedProj)) {
      filter.project = new mongoose.Types.ObjectId(trimmedProj);
    }
  }

  if (typeof assignee === 'string' && assignee.trim()) {
    const trimmedAssignee = assignee.trim();
    if (trimmedAssignee === 'unassigned') {
      filter.assignee = null;
    } else if (mongoose.Types.ObjectId.isValid(trimmedAssignee)) {
      filter.assignee = new mongoose.Types.ObjectId(trimmedAssignee);
    }
  }

  if (typeof category === 'string' && category.trim()) {
    filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
  }

  if (typeof tag === 'string' && tag.trim()) {
    filter.tags = new RegExp(`^${escapeRegex(tag.trim())}$`, 'i');
  }

  if (startDate || endDate) {
    const dueRange = {};
    if (startDate) {
      const parsedStart = new Date(startDate);
      if (!Number.isNaN(parsedStart.getTime())) dueRange.$gte = parsedStart;
    }
    if (endDate) {
      const parsedEnd = new Date(endDate);
      if (!Number.isNaN(parsedEnd.getTime())) dueRange.$lte = parsedEnd;
    }
    if (Object.keys(dueRange).length > 0) {
      filter.dueDate = dueRange;
    }
  }

  const trimmedSearch = typeof search === 'string' ? search.trim() : '';
  if (trimmedSearch) {
    const regex = new RegExp(escapeRegex(trimmedSearch), 'i');
    andConditions.push({
      $or: [
        { title: regex },
        { description: regex },
        { category: regex },
        { tags: regex },
      ],
    });
  }

  filter.$and = andConditions;

  const [total, distinctCategories, distinctTags] = await Promise.all([
    Task.countDocuments(filter),
    Task.distinct('category', { user: req.user._id }),
    Task.distinct('tags', { user: req.user._id }),
  ]);
  const pages = Math.ceil(total / limitNum) || 1;

  let tasks;

  if (sortBy === 'priority' || sortBy === '-priority') {
    const direction = sortBy === 'priority' ? 1 : -1;
    tasks = await Task.aggregate([
      { $match: filter },
      {
        $addFields: {
          priorityRank: {
            $switch: {
              branches: [
                { case: { $eq: ['$priority', 'High'] }, then: 3 },
                { case: { $eq: ['$priority', 'Medium'] }, then: 2 },
                { case: { $eq: ['$priority', 'Low'] }, then: 1 },
              ],
              default: 0,
            },
          },
        },
      },
      { $sort: { priorityRank: direction, createdAt: -1 } },
      { $skip: skip },
      { $limit: limitNum },
      { $project: { priorityRank: 0 } },
    ]);
    await Task.populate(tasks, TASK_POPULATE);
  } else if (sortBy === 'dueDate') {
    tasks = await Task.aggregate([
      { $match: filter },
      {
        $addFields: {
          hasDueDate: { $cond: [{ $ifNull: ['$dueDate', false] }, 0, 1] },
        },
      },
      { $sort: { hasDueDate: 1, dueDate: 1, createdAt: -1 } },
      { $skip: skip },
      { $limit: limitNum },
      { $project: { hasDueDate: 0 } },
    ]);
    await Task.populate(tasks, TASK_POPULATE);
  } else {
    const sortSpec = SORT_MAP[sortBy] || SORT_MAP['-createdAt'];
    tasks = await Task.find(filter)
      .sort(sortSpec)
      .skip(skip)
      .limit(limitNum)
      .populate(TASK_POPULATE);
  }

  res.status(200).json({
    success: true,
    count: tasks.length,
    total,
    page: pageNum,
    pages,
    filters: {
      categories: distinctCategories.filter(Boolean).sort(),
      tags: distinctTags.filter(Boolean).sort(),
    },
    tasks,
  });
});

/**
 * @desc    Get a single task by ID (owned by authenticated user)
 * @route   GET /api/tasks/:id
 * @access  Private
 */
const getTaskById = asyncHandler(async (req, res) => {
  const task = await Task.findOne({
    _id: req.params.id,
    $or: [{ user: req.user._id }, { assignee: req.user._id }],
  }).populate(TASK_POPULATE);

  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  res.status(200).json({
    success: true,
    task,
  });
});

/**
 * @desc    Create a new task for the authenticated user
 * @route   POST /api/tasks
 * @access  Private
 */
const createTask = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    priority,
    status,
    dueDate,
    category,
    tags,
    estimatedHours,
    actualHours,
    dependencies,
    assignee,
    project,
    columnId,
    order,
    attachments,
    subtasks,
  } = req.body;

  const [cleanDeps, projectDoc, resolvedAssignee] = await Promise.all([
    sanitizeDependencies(dependencies, req.user._id),
    resolveProjectBinding(project, req.user._id),
    resolveAssignee(assignee, req.user),
  ]);

  const resolvedStatus = status || 'Pending';
  const resolvedColumnId =
    typeof columnId === 'string' && columnId.trim()
      ? columnId.trim().slice(0, 40)
      : projectDoc
      ? projectDoc.columns?.[0]?.key || resolvedStatus
      : '';

  const task = await Task.create({
    user: req.user._id,
    title: title.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    priority: priority || 'Medium',
    status: resolvedStatus,
    dueDate: dueDate ? new Date(dueDate) : null,
    category: sanitizeCategory(category) || 'General',
    tags: sanitizeTags(tags) || [],
    estimatedHours: sanitizeHours(estimatedHours, 'Estimated hours') ?? 0,
    actualHours: sanitizeHours(actualHours, 'Actual hours') ?? 0,
    dependencies: cleanDeps || [],
    assignee: resolvedAssignee === undefined ? req.user._id : resolvedAssignee,
    project: projectDoc ? projectDoc._id : null,
    columnId: resolvedColumnId,
    order: Number.isFinite(Number(order)) ? Number(order) : 0,
    attachments: sanitizeTaskAttachments(attachments) || [],
    subtasks: sanitizeSubtasks(subtasks) || [],
  });

  await task.populate(TASK_POPULATE);

  await logActivity({
    actor: req.user._id,
    action: 'created',
    entityType: 'task',
    entityId: task._id,
    entityTitle: task.title,
  });

  if (task.assignee && String(task.assignee._id) !== String(req.user._id)) {
    await createNotification({
      recipient: task.assignee._id,
      actor: req.user._id,
      type: 'assignment',
      title: `${req.user.name} assigned you a task`,
      message: `Task "${task.title}" (${task.priority} priority)`,
      link: '/tasks',
    });
  }

  if (task.project?._id) {
    emitToProject(task.project._id, 'task:updated', { task });
  }
  if (task.assignee?._id) {
    emitToUser(task.assignee._id, 'task:updated', { task });
  }

  res.status(201).json({
    success: true,
    task,
  });
});

/**
 * @desc    Update a task owned by the authenticated user
 * @route   PUT /api/tasks/:id
 * @access  Private
 */
const updateTask = asyncHandler(async (req, res) => {
  const existingTask = await Task.findOne({
    _id: req.params.id,
    $or: [{ user: req.user._id }, { assignee: req.user._id }],
  }).select('assignee status project title');

  if (!existingTask) {
    throw new ApiError(404, 'Task not found');
  }

  const updates = {};
  const allowedFields = [
    'title',
    'description',
    'priority',
    'status',
    'dueDate',
    'category',
    'tags',
    'estimatedHours',
    'actualHours',
    'dependencies',
    'assignee',
    'project',
    'columnId',
    'order',
    'attachments',
    'subtasks',
  ];

  for (const field of allowedFields) {
    if (req.body[field] === undefined) continue;

    if (field === 'title' || field === 'description') {
      updates[field] = String(req.body[field]).trim();
    } else if (field === 'dueDate') {
      updates.dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
    } else if (field === 'category') {
      updates.category = sanitizeCategory(req.body.category);
    } else if (field === 'tags') {
      updates.tags = sanitizeTags(req.body.tags);
    } else if (field === 'estimatedHours') {
      updates.estimatedHours = sanitizeHours(
        req.body.estimatedHours,
        'Estimated hours'
      );
    } else if (field === 'actualHours') {
      updates.actualHours = sanitizeHours(
        req.body.actualHours,
        'Actual hours'
      );
    } else if (field === 'dependencies') {
      updates.dependencies = await sanitizeDependencies(
        req.body.dependencies,
        req.user._id,
        req.params.id
      );
    } else if (field === 'assignee') {
      updates.assignee = await resolveAssignee(req.body.assignee, req.user);
    } else if (field === 'project') {
      const projectDoc = await resolveProjectBinding(
        req.body.project,
        req.user._id
      );
      updates.project = projectDoc ? projectDoc._id : null;
      if (!projectDoc) {
        updates.columnId = '';
      }
    } else if (field === 'columnId') {
      const col = String(req.body.columnId || '').trim().slice(0, 40);
      updates.columnId = col;
      if (
        req.body.status === undefined &&
        TASK_STATUSES.includes(col)
      ) {
        updates.status = col;
      }
    } else if (field === 'order') {
      const ord = Number(req.body.order);
      if (Number.isFinite(ord)) updates.order = ord;
    } else if (field === 'attachments') {
      updates.attachments = sanitizeTaskAttachments(req.body.attachments);
    } else if (field === 'subtasks') {
      updates.subtasks = sanitizeSubtasks(req.body.subtasks);
    } else {
      updates[field] = req.body[field];
    }
  }

  const task = await Task.findOneAndUpdate(
    {
      _id: req.params.id,
      $or: [{ user: req.user._id }, { assignee: req.user._id }],
    },
    updates,
    { new: true, runValidators: true }
  ).populate(TASK_POPULATE);

  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  const prevAssigneeId = existingTask.assignee ? String(existingTask.assignee) : null;
  const nextAssigneeId = task.assignee ? String(task.assignee._id) : null;

  if (nextAssigneeId && nextAssigneeId !== prevAssigneeId && nextAssigneeId !== String(req.user._id)) {
    await createNotification({
      recipient: nextAssigneeId,
      actor: req.user._id,
      type: 'assignment',
      title: `${req.user.name} assigned you a task`,
      message: `Task "${task.title}" (${task.priority} priority)`,
      link: '/tasks',
    });
  }

  await logActivity({
    actor: req.user._id,
    action: updates.status === 'Completed' && existingTask.status !== 'Completed'
      ? 'completed'
      : 'updated',
    entityType: 'task',
    entityId: task._id,
    entityTitle: task.title,
    metadata: updates.status ? { status: updates.status } : {},
  });

  if (task.project?._id) {
    emitToProject(task.project._id, 'task:updated', { task });
  }
  emitToUser(task.user, 'task:updated', { task });
  if (task.assignee?._id) {
    emitToUser(task.assignee._id, 'task:updated', { task });
  }

  res.status(200).json({
    success: true,
    task,
  });
});

/**
 * @desc    Toggle a subtask's completed state inline
 * @route   PATCH /api/tasks/:id/subtasks/:subtaskId
 * @access  Private
 */
const toggleSubtask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({
    _id: req.params.id,
    $or: [{ user: req.user._id }, { assignee: req.user._id }],
  });

  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  const subtask = task.subtasks.id(req.params.subtaskId);
  if (!subtask) {
    throw new ApiError(404, 'Subtask not found');
  }

  subtask.completed =
    typeof req.body?.completed === 'boolean'
      ? req.body.completed
      : !subtask.completed;

  await task.save();
  await task.populate(TASK_POPULATE);

  res.status(200).json({
    success: true,
    subtask,
    task,
  });
});

/**
 * @desc    Delete a task owned by the authenticated user
 * @route   DELETE /api/tasks/:id
 * @access  Private
 */
const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  // Clean up dangling references from other tasks owned by this user
  await Task.updateMany(
    { user: req.user._id, dependencies: task._id },
    { $pull: { dependencies: task._id } }
  );

  res.status(200).json({
    success: true,
    message: 'Task deleted successfully',
  });
});

export {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  toggleSubtask,
  deleteTask,
};

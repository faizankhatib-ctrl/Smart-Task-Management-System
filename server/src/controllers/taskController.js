import Task, { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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

const SORT_MAP = {
  '-createdAt': { createdAt: -1 },
  createdAt: { createdAt: 1 },
  dueDate: { dueDate: 1, createdAt: -1 },
  '-dueDate': { dueDate: -1, createdAt: -1 },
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
    startDate,
    endDate,
    sortBy = '-createdAt',
    page = '1',
    limit = '50',
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const filter = { user: req.user._id };

  if (status && TASK_STATUSES.includes(status)) {
    filter.status = status;
  }

  if (priority && TASK_PRIORITIES.includes(priority)) {
    filter.priority = priority;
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
    filter.$or = [{ title: regex }, { description: regex }];
  }

  const total = await Task.countDocuments(filter);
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
  } else if (sortBy === 'dueDate') {
    // Push tasks without a dueDate after dated tasks when sorting soonest-first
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
  } else {
    const sortSpec = SORT_MAP[sortBy] || SORT_MAP['-createdAt'];
    tasks = await Task.find(filter).sort(sortSpec).skip(skip).limit(limitNum);
  }

  res.status(200).json({
    success: true,
    count: tasks.length,
    total,
    page: pageNum,
    pages,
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
    user: req.user._id,
  });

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
  const { title, description, priority, status, dueDate, subtasks } = req.body;

  const task = await Task.create({
    user: req.user._id,
    title: title.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    priority: priority || 'Medium',
    status: status || 'Pending',
    dueDate: dueDate ? new Date(dueDate) : null,
    subtasks: sanitizeSubtasks(subtasks) || [],
  });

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
  const updates = {};
  const allowedFields = [
    'title',
    'description',
    'priority',
    'status',
    'dueDate',
    'subtasks',
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      if (field === 'title' || field === 'description') {
        updates[field] = String(req.body[field]).trim();
      } else if (field === 'dueDate') {
        updates.dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
      } else if (field === 'subtasks') {
        updates.subtasks = sanitizeSubtasks(req.body.subtasks);
      } else {
        updates[field] = req.body[field];
      }
    }
  }

  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    updates,
    { new: true, runValidators: true }
  );

  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  res.status(200).json({
    success: true,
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

  res.status(200).json({
    success: true,
    message: 'Task deleted successfully',
  });
});

export { getTasks, getTaskById, createTask, updateTask, deleteTask };

import mongoose from 'mongoose';
import Project, {
  DEFAULT_PROJECT_COLUMNS,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
} from '../models/Project.js';
import Task from '../models/Task.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { logActivity } from '../utils/collaboration.js';
import { emitToProject } from '../config/socket.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const projectAccessFilter = (userId, projectId = null) => {
  const filter = { $or: [{ owner: userId }, { members: userId }] };
  if (projectId) {
    filter._id = projectId;
  }
  return filter;
};

const USER_PUBLIC_FIELDS = 'name email avatar';

const enrichProjectsWithStats = async (projects) => {
  if (!projects.length) return [];
  const projectIds = projects.map((p) => p._id);

  const taskAgg = await Task.aggregate([
    { $match: { project: { $in: projectIds } } },
    {
      $group: {
        _id: '$project',
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
        },
        inProgressTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
        },
        pendingTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] },
        },
      },
    },
  ]);

  const statsMap = new Map();
  for (const row of taskAgg) {
    statsMap.set(String(row._id), row);
  }

  return projects.map((doc) => {
    const obj = doc.toObject ? doc.toObject() : doc;
    const raw = statsMap.get(String(obj._id)) || {
      totalTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
      pendingTasks: 0,
    };
    const progress =
      raw.totalTasks > 0
        ? Math.round((raw.completedTasks / raw.totalTasks) * 100)
        : 0;
    return {
      ...obj,
      stats: {
        totalTasks: raw.totalTasks,
        completedTasks: raw.completedTasks,
        inProgressTasks: raw.inProgressTasks,
        pendingTasks: raw.pendingTasks,
        progress,
      },
    };
  });
};

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * @desc    List all accessible projects (owned or member) with task stats
 * @route   GET /api/projects
 * @access  Private
 */
const getProjects = asyncHandler(async (req, res) => {
  const { search = '', status, priority } = req.query;
  const filter = projectAccessFilter(req.user._id);

  if (status && PROJECT_STATUSES.includes(status)) {
    filter.status = status;
  }

  if (priority && PROJECT_PRIORITIES.includes(priority)) {
    filter.priority = priority;
  }

  const trimmed = typeof search === 'string' ? search.trim() : '';
  if (trimmed) {
    const regex = new RegExp(escapeRegex(trimmed), 'i');
    filter.$and = [{ $or: [{ name: regex }, { description: regex }] }];
  }

  const projects = await Project.find(filter)
    .sort({ updatedAt: -1 })
    .populate('owner', USER_PUBLIC_FIELDS)
    .populate('members', USER_PUBLIC_FIELDS);

  const enriched = await enrichProjectsWithStats(projects);

  res.status(200).json({
    success: true,
    count: enriched.length,
    projects: enriched,
  });
});

/**
 * @desc    Create a new project
 * @route   POST /api/projects
 * @access  Private
 */
const createProject = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    status,
    priority,
    startDate,
    endDate,
    color,
    columns,
  } = req.body;

  const cleanColumns =
    Array.isArray(columns) && columns.length > 0
      ? columns
          .map((c, idx) => ({
            key: String(c?.key || c?.title || '').trim().slice(0, 40),
            title: String(c?.title || '').trim().slice(0, 40),
            order: Number.isFinite(Number(c?.order)) ? Number(c.order) : idx,
          }))
          .filter((c) => c.title.length > 0)
      : DEFAULT_PROJECT_COLUMNS.map((c) => ({ ...c }));

  const project = await Project.create({
    name: name.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    owner: req.user._id,
    members: [req.user._id],
    status: status || 'Active',
    priority: priority || 'Medium',
    startDate: startDate ? new Date(startDate) : null,
    endDate: endDate ? new Date(endDate) : null,
    color: typeof color === 'string' && color.trim() ? color.trim() : '#00E5A3',
    columns: cleanColumns,
  });

  await project.populate('owner', USER_PUBLIC_FIELDS);
  await project.populate('members', USER_PUBLIC_FIELDS);

  const [enriched] = await enrichProjectsWithStats([project]);

  await logActivity({
    actor: req.user._id,
    action: 'created',
    entityType: 'project',
    entityId: project._id,
    entityTitle: project.name,
  });

  res.status(201).json({
    success: true,
    project: enriched,
  });
});

/**
 * @desc    Get single project with its tasks and progress stats
 * @route   GET /api/projects/:id
 * @access  Private
 */
const getProjectById = asyncHandler(async (req, res) => {
  const project = await Project.findOne(
    projectAccessFilter(req.user._id, req.params.id)
  )
    .populate('owner', USER_PUBLIC_FIELDS)
    .populate('members', USER_PUBLIC_FIELDS);

  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const tasks = await Task.find({ project: project._id })
    .sort({ order: 1, createdAt: -1 })
    .populate('dependencies', 'title status priority dueDate category')
    .populate('project', 'name color status columns')
    .populate('assignee', 'name email avatar role');

  const [enriched] = await enrichProjectsWithStats([project]);

  res.status(200).json({
    success: true,
    project: enriched,
    tasks,
  });
});

/**
 * @desc    Update a project's metadata or columns
 * @route   PUT /api/projects/:id
 * @access  Private
 */
const updateProject = asyncHandler(async (req, res) => {
  const existing = await Project.findOne(
    projectAccessFilter(req.user._id, req.params.id)
  );
  if (!existing) {
    throw new ApiError(404, 'Project not found');
  }

  const allowed = [
    'name',
    'description',
    'status',
    'priority',
    'startDate',
    'endDate',
    'color',
  ];

  for (const field of allowed) {
    if (req.body[field] === undefined) continue;
    if (field === 'name' || field === 'description' || field === 'color') {
      existing[field] = String(req.body[field]).trim();
    } else if (field === 'startDate' || field === 'endDate') {
      existing[field] = req.body[field] ? new Date(req.body[field]) : null;
    } else {
      existing[field] = req.body[field];
    }
  }

  if (Array.isArray(req.body.columns) && req.body.columns.length > 0) {
    existing.columns = req.body.columns
      .map((c, idx) => ({
        _id: mongoose.Types.ObjectId.isValid(c?._id) ? c._id : undefined,
        key: String(c?.key || c?.title || '').trim().slice(0, 40),
        title: String(c?.title || '').trim().slice(0, 40),
        order: Number.isFinite(Number(c?.order)) ? Number(c.order) : idx,
      }))
      .filter((c) => c.title.length > 0);
  }

  await existing.save();
  await existing.populate('owner', USER_PUBLIC_FIELDS);
  await existing.populate('members', USER_PUBLIC_FIELDS);

  const [enriched] = await enrichProjectsWithStats([existing]);

  await logActivity({
    actor: req.user._id,
    action: 'updated',
    entityType: 'project',
    entityId: existing._id,
    entityTitle: existing.name,
  });
  emitToProject(existing._id, 'project:updated', { project: enriched });

  res.status(200).json({
    success: true,
    project: enriched,
  });
});

/**
 * @desc    Delete a project (owner only) and unlink its tasks cleanly
 * @route   DELETE /api/projects/:id
 * @access  Private
 */
const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findOneAndDelete({
    _id: req.params.id,
    owner: req.user._id,
  });

  if (!project) {
    throw new ApiError(404, 'Project not found or you are not the owner');
  }

  await Task.updateMany(
    { project: project._id },
    { $set: { project: null, columnId: '' } }
  );

  res.status(200).json({
    success: true,
    message: 'Project deleted successfully',
  });
});

/**
 * @desc    Add a custom Kanban workflow column to a project
 * @route   POST /api/projects/:id/columns
 * @access  Private
 */
const addProjectColumn = asyncHandler(async (req, res) => {
  const project = await Project.findOne(
    projectAccessFilter(req.user._id, req.params.id)
  );
  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const title = String(req.body.title || '').trim().slice(0, 40);
  if (!title) {
    throw new ApiError(400, 'Column title is required');
  }

  let key = title;
  if (project.columns.some((c) => c.key.toLowerCase() === key.toLowerCase())) {
    key = `${title}-${Date.now().toString(36).slice(-4)}`;
  }

  project.columns.push({
    key,
    title,
    order: project.columns.length,
  });

  await project.save();
  const [enriched] = await enrichProjectsWithStats([project]);

  await logActivity({
    actor: req.user._id,
    action: 'created',
    entityType: 'project',
    entityId: project._id,
    entityTitle: project.name,
  });

  res.status(201).json({
    success: true,
    project: enriched,
  });
});

/**
 * @desc    Rename a project Kanban column
 * @route   PUT /api/projects/:id/columns/:columnId
 * @access  Private
 */
const updateProjectColumn = asyncHandler(async (req, res) => {
  const project = await Project.findOne(
    projectAccessFilter(req.user._id, req.params.id)
  );
  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const col = project.columns.id(req.params.columnId);
  if (!col) {
    throw new ApiError(404, 'Column not found');
  }

  const title = String(req.body.title || '').trim().slice(0, 40);
  if (!title) {
    throw new ApiError(400, 'Column title is required');
  }

  col.title = title;
  await project.save();
  const [enriched] = await enrichProjectsWithStats([project]);

  res.status(200).json({
    success: true,
    project: enriched,
  });
});

/**
 * @desc    Delete a project Kanban column and move its tasks to the first column
 * @route   DELETE /api/projects/:id/columns/:columnId
 * @access  Private
 */
const deleteProjectColumn = asyncHandler(async (req, res) => {
  const project = await Project.findOne(
    projectAccessFilter(req.user._id, req.params.id)
  );
  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  if (project.columns.length <= 1) {
    throw new ApiError(400, 'Project must retain at least one workflow column');
  }

  const col = project.columns.id(req.params.columnId);
  if (!col) {
    throw new ApiError(404, 'Column not found');
  }

  const removedKey = col.key;
  col.deleteOne();
  const fallbackCol = project.columns[0];

  await Task.updateMany(
    { project: project._id, columnId: removedKey },
    {
      $set: {
        columnId: fallbackCol.key,
        ...(fallbackCol.key === 'Pending' ||
        fallbackCol.key === 'In Progress' ||
        fallbackCol.key === 'Completed'
          ? { status: fallbackCol.key }
          : {}),
      },
    }
  );

  await project.save();
  const [enriched] = await enrichProjectsWithStats([project]);

  res.status(200).json({
    success: true,
    project: enriched,
  });
});

/**
 * @desc    Add a milestone to a project
 * @route   POST /api/projects/:id/milestones
 * @access  Private
 */
const addMilestone = asyncHandler(async (req, res) => {
  const project = await Project.findOne(
    projectAccessFilter(req.user._id, req.params.id)
  );
  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const title = String(req.body.title || '').trim().slice(0, 120);
  if (!title) {
    throw new ApiError(400, 'Milestone title is required');
  }

  project.milestones.push({
    title,
    dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
    completed: Boolean(req.body.completed),
  });

  await project.save();
  const [enriched] = await enrichProjectsWithStats([project]);

  await logActivity({
    actor: req.user._id,
    action: 'created',
    entityType: 'project',
    entityId: project._id,
    entityTitle: project.name,
  });

  res.status(201).json({
    success: true,
    project: enriched,
  });
});

/**
 * @desc    Toggle or update a milestone inside a project
 * @route   PATCH /api/projects/:id/milestones/:milestoneId
 * @access  Private
 */
const toggleMilestone = asyncHandler(async (req, res) => {
  const project = await Project.findOne(
    projectAccessFilter(req.user._id, req.params.id)
  );
  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const milestone = project.milestones.id(req.params.milestoneId);
  if (!milestone) {
    throw new ApiError(404, 'Milestone not found');
  }

  milestone.completed =
    typeof req.body?.completed === 'boolean'
      ? req.body.completed
      : !milestone.completed;

  if (typeof req.body?.title === 'string' && req.body.title.trim()) {
    milestone.title = req.body.title.trim().slice(0, 120);
  }
  if (req.body?.dueDate !== undefined) {
    milestone.dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
  }

  await project.save();
  const [enriched] = await enrichProjectsWithStats([project]);

  res.status(200).json({
    success: true,
    project: enriched,
  });
});

/**
 * @desc    Delete a milestone from a project
 * @route   DELETE /api/projects/:id/milestones/:milestoneId
 * @access  Private
 */
const deleteMilestone = asyncHandler(async (req, res) => {
  const project = await Project.findOne(
    projectAccessFilter(req.user._id, req.params.id)
  );
  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const milestone = project.milestones.id(req.params.milestoneId);
  if (!milestone) {
    throw new ApiError(404, 'Milestone not found');
  }

  milestone.deleteOne();
  await project.save();
  const [enriched] = await enrichProjectsWithStats([project]);

  res.status(200).json({
    success: true,
    project: enriched,
  });
});

/**
 * @desc    Add a document link to a project
 * @route   POST /api/projects/:id/documents
 * @access  Private
 */
const addDocument = asyncHandler(async (req, res) => {
  const project = await Project.findOne(
    projectAccessFilter(req.user._id, req.params.id)
  );
  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const title = String(req.body.title || '').trim().slice(0, 120);
  const url = String(req.body.url || '').trim().slice(0, 500);

  if (!title) {
    throw new ApiError(400, 'Document title is required');
  }
  if (!url || !isValidHttpUrl(url)) {
    throw new ApiError(400, 'Document URL must start with http:// or https://');
  }

  project.documents.push({ title, url, addedAt: new Date() });
  await project.save();
  const [enriched] = await enrichProjectsWithStats([project]);

  await logActivity({
    actor: req.user._id,
    action: 'created',
    entityType: 'project',
    entityId: project._id,
    entityTitle: project.name,
  });

  res.status(201).json({
    success: true,
    project: enriched,
  });
});

/**
 * @desc    Remove a document link from a project
 * @route   DELETE /api/projects/:id/documents/:docId
 * @access  Private
 */
const deleteDocument = asyncHandler(async (req, res) => {
  const project = await Project.findOne(
    projectAccessFilter(req.user._id, req.params.id)
  );
  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const doc = project.documents.id(req.params.docId);
  if (!doc) {
    throw new ApiError(404, 'Document not found');
  }

  doc.deleteOne();
  await project.save();
  const [enriched] = await enrichProjectsWithStats([project]);

  res.status(200).json({
    success: true,
    project: enriched,
  });
});

export {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  addProjectColumn,
  updateProjectColumn,
  deleteProjectColumn,
  addMilestone,
  toggleMilestone,
  deleteMilestone,
  addDocument,
  deleteDocument,
};

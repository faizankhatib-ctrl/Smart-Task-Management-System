import mongoose from 'mongoose';
import TimeEntry from '../models/TimeEntry.js';
import Task from '../models/Task.js';
import Project from '../models/Project.js';
import Workspace from '../models/Workspace.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { logActivity } from '../utils/collaboration.js';

const ENTRY_POPULATE = [
  { path: 'user', select: 'name email avatar' },
  { path: 'task', select: 'title priority status category actualHours estimatedHours' },
  { path: 'project', select: 'name color status' },
];

const roundHours = (minutes) => Math.round((minutes / 60) * 100) / 100;

const incrementTaskActualHours = async (taskId, deltaHours) => {
  if (!taskId || !deltaHours) return;
  const task = await Task.findById(taskId);
  if (!task) return;
  const next = Math.max(
    0,
    Math.round(((Number(task.actualHours) || 0) + deltaHours) * 100) / 100
  );
  task.actualHours = next;
  await task.save();
};

const stopRunningEntryForUser = async (userId, stopTime = new Date()) => {
  const running = await TimeEntry.findOne({ user: userId, isRunning: true });
  if (!running) return null;

  const elapsedMinutes = Math.max(
    0.1,
    Math.round(((stopTime.getTime() - running.startTime.getTime()) / 60000) * 100) /
      100
  );

  running.endTime = stopTime;
  running.durationMinutes = elapsedMinutes;
  running.isRunning = false;
  await running.save();

  if (running.task) {
    await incrementTaskActualHours(running.task, roundHours(elapsedMinutes));
  }

  await running.populate(ENTRY_POPULATE);
  return running;
};

const resolveTaskAndProject = async (taskId, projectId, userId) => {
  let resolvedTask = null;
  let resolvedProjectId = null;

  if (taskId) {
    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      throw new ApiError(400, 'Invalid taskId');
    }
    resolvedTask = await Task.findOne({
      _id: taskId,
      $or: [{ user: userId }, { assignee: userId }],
    }).select('_id title project');
    if (!resolvedTask) {
      throw new ApiError(404, 'Task not found');
    }
    resolvedProjectId = resolvedTask.project || null;
  }

  if (projectId) {
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      throw new ApiError(400, 'Invalid projectId');
    }
    const project = await Project.findOne({
      _id: projectId,
      $or: [{ owner: userId }, { members: userId }],
    }).select('_id');
    if (!project) {
      throw new ApiError(404, 'Project not found');
    }
    resolvedProjectId = project._id;
  }

  return { resolvedTask, resolvedProjectId };
};

/**
 * @desc    Start a live timer for a task/project (auto-stops any previously running timer)
 * @route   POST /api/time/start
 * @access  Private
 */
const startTimer = asyncHandler(async (req, res) => {
  const { taskId, projectId, description = '', billable = false } = req.body || {};

  const { resolvedTask, resolvedProjectId } = await resolveTaskAndProject(
    taskId,
    projectId,
    req.user._id
  );

  await stopRunningEntryForUser(req.user._id);

  const entry = await TimeEntry.create({
    user: req.user._id,
    task: resolvedTask?._id || null,
    project: resolvedProjectId,
    description:
      String(description || '').trim().slice(0, 300) ||
      resolvedTask?.title ||
      'Focused work session',
    startTime: new Date(),
    isRunning: true,
    billable: Boolean(billable),
  });

  await entry.populate(ENTRY_POPULATE);

  res.status(201).json({
    success: true,
    entry,
  });
});

/**
 * @desc    Stop active running timer, calculate duration, and increment task.actualHours
 * @route   POST /api/time/stop
 * @access  Private
 */
const stopTimer = asyncHandler(async (req, res) => {
  const stopped = await stopRunningEntryForUser(req.user._id, new Date());
  if (!stopped) {
    throw new ApiError(404, 'No active timer running');
  }

  if (stopped.task) {
    await logActivity({
      actor: req.user._id,
      action: 'logged_time',
      entityType: 'task',
      entityId: stopped.task._id,
      entityTitle: stopped.task.title,
      metadata: { durationMinutes: stopped.durationMinutes },
    });
  }

  res.status(200).json({
    success: true,
    entry: stopped,
  });
});

/**
 * @desc    Log manual time entry and sync task.actualHours
 * @route   POST /api/time/manual
 * @access  Private
 */
const logManualTime = asyncHandler(async (req, res) => {
  const {
    taskId,
    projectId,
    description = '',
    durationMinutes,
    startTime,
    billable = false,
  } = req.body;

  const mins = Number(durationMinutes);
  if (Number.isNaN(mins) || mins <= 0 || mins > 1440) {
    throw new ApiError(400, 'Duration must be between 1 and 1440 minutes');
  }

  const { resolvedTask, resolvedProjectId } = await resolveTaskAndProject(
    taskId,
    projectId,
    req.user._id
  );

  const end = startTime ? new Date(startTime) : new Date();
  const safeEnd = Number.isNaN(end.getTime()) ? new Date() : end;
  const start = new Date(safeEnd.getTime() - mins * 60000);

  const entry = await TimeEntry.create({
    user: req.user._id,
    task: resolvedTask?._id || null,
    project: resolvedProjectId,
    description:
      String(description || '').trim().slice(0, 300) ||
      resolvedTask?.title ||
      'Manual time log',
    startTime: start,
    endTime: safeEnd,
    durationMinutes: Math.round(mins * 100) / 100,
    isRunning: false,
    billable: Boolean(billable),
  });

  if (resolvedTask?._id) {
    await incrementTaskActualHours(resolvedTask._id, roundHours(mins));
    await logActivity({
      actor: req.user._id,
      action: 'logged_time',
      entityType: 'task',
      entityId: resolvedTask._id,
      entityTitle: resolvedTask.title,
      metadata: { durationMinutes: entry.durationMinutes },
    });
  }

  await entry.populate(ENTRY_POPULATE);

  res.status(201).json({
    success: true,
    entry,
  });
});

/**
 * @desc    Get active running timer for authenticated user
 * @route   GET /api/time/active
 * @access  Private
 */
const getActiveTimer = asyncHandler(async (req, res) => {
  const entry = await TimeEntry.findOne({
    user: req.user._id,
    isRunning: true,
  }).populate(ENTRY_POPULATE);

  res.status(200).json({
    success: true,
    entry: entry || null,
  });
});

/**
 * @desc    List time entries with date range, task, project, and user filters + totals
 * @route   GET /api/time
 * @access  Private
 */
const getTimeEntries = asyncHandler(async (req, res) => {
  const { startDate, endDate, taskId, projectId, userId, scope } = req.query;

  const filter = { isRunning: false };

  if (scope === 'workspace') {
    const ws = await Workspace.findOne({
      $or: [{ owner: req.user._id }, { 'members.user': req.user._id }],
    }).select('members.user');
    const memberIds = (ws?.members || []).map((m) => m.user);
    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      const allowed = memberIds.some((id) => String(id) === String(userId));
      filter.user = allowed ? userId : req.user._id;
    } else {
      filter.user = { $in: memberIds.length > 0 ? memberIds : [req.user._id] };
    }
  } else {
    filter.user = req.user._id;
  }

  if (taskId && mongoose.Types.ObjectId.isValid(taskId)) {
    filter.task = taskId;
  }
  if (projectId && mongoose.Types.ObjectId.isValid(projectId)) {
    filter.project = projectId;
  }

  if (startDate || endDate) {
    const range = {};
    if (startDate) {
      const s = new Date(startDate);
      if (!Number.isNaN(s.getTime())) range.$gte = s;
    }
    if (endDate) {
      const e = new Date(endDate);
      if (!Number.isNaN(e.getTime())) {
        e.setUTCHours(23, 59, 59, 999);
        range.$lte = e;
      }
    }
    if (Object.keys(range).length > 0) {
      filter.startTime = range;
    }
  }

  const entries = await TimeEntry.find(filter)
    .sort({ startTime: -1 })
    .limit(200)
    .populate(ENTRY_POPULATE);

  const totalMinutes = entries.reduce(
    (sum, item) => sum + (Number(item.durationMinutes) || 0),
    0
  );
  const billableMinutes = entries
    .filter((item) => item.billable)
    .reduce((sum, item) => sum + (Number(item.durationMinutes) || 0), 0);

  res.status(200).json({
    success: true,
    count: entries.length,
    totalMinutes: Math.round(totalMinutes * 100) / 100,
    totalHours: roundHours(totalMinutes),
    billableHours: roundHours(billableMinutes),
    entries,
  });
});

/**
 * @desc    Delete a time entry owned by the user and revert task.actualHours
 * @route   DELETE /api/time/:id
 * @access  Private
 */
const deleteTimeEntry = asyncHandler(async (req, res) => {
  const entry = await TimeEntry.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!entry) {
    throw new ApiError(404, 'Time entry not found');
  }

  if (entry.task && entry.durationMinutes > 0 && !entry.isRunning) {
    await incrementTaskActualHours(entry.task, -roundHours(entry.durationMinutes));
  }

  res.status(200).json({
    success: true,
    message: 'Time entry deleted',
  });
});

export {
  startTimer,
  stopTimer,
  logManualTime,
  getActiveTimer,
  getTimeEntries,
  deleteTimeEntry,
};

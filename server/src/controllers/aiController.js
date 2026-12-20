import mongoose from 'mongoose';
import Task from '../models/Task.js';
import Project from '../models/Project.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  analyzeWorkspaceWithAI,
  generateProjectPlan,
  getAIStatus,
  parseNaturalLanguageToTask,
} from '../services/aiService.js';

/**
 * @desc    Check whether a server-side AI provider key is configured
 * @route   GET /api/ai/status
 * @access  Private
 */
const getStatus = asyncHandler(async (_req, res) => {
  const status = getAIStatus();
  res.status(200).json({
    success: true,
    ...status,
  });
});

/**
 * @desc    Convert natural language description into structured TaskFlow task fields
 * @route   POST /api/ai/nl-to-task
 * @access  Private
 */
const nlToTask = asyncHandler(async (req, res) => {
  const text = String(req.body.text || '').trim();
  const todayIso = new Date().toISOString().slice(0, 10);

  const result = await parseNaturalLanguageToTask(text, todayIso);

  res.status(200).json({
    success: true,
    ...result,
  });
});

/**
 * @desc    Generate structured project plan with milestones and tasks
 * @route   POST /api/ai/plan-project
 * @access  Private
 */
const planProject = asyncHandler(async (req, res) => {
  const goal = String(req.body.goal || '').trim();
  const timeframeWeeks = Math.min(
    52,
    Math.max(1, Number(req.body.timeframeWeeks) || 4)
  );
  const todayIso = new Date().toISOString().slice(0, 10);

  const result = await generateProjectPlan({ goal, timeframeWeeks, todayIso });

  res.status(200).json({
    success: true,
    ...result,
  });
});

/**
 * @desc    Analyze user's real tasks/projects for summary, progress, risk detection & recommendations
 * @route   POST /api/ai/analyze-workspace
 * @access  Private
 */
const analyzeWorkspace = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { projectId } = req.body || {};

  let scopeLabel = 'Full Workspace';
  const taskFilter = { $or: [{ user: userId }, { assignee: userId }] };
  const projectFilter = { $or: [{ owner: userId }, { members: userId }] };

  if (projectId) {
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      throw new ApiError(400, 'Invalid projectId');
    }
    const proj = await Project.findOne({
      _id: projectId,
      ...projectFilter,
    }).select('name');
    if (!proj) {
      throw new ApiError(404, 'Project not found');
    }
    scopeLabel = `Project: ${proj.name}`;
    taskFilter.project = proj._id;
    projectFilter._id = proj._id;
  }

  const [tasks, projects] = await Promise.all([
    Task.find(taskFilter).sort({ updatedAt: -1 }).limit(80),
    Project.find(projectFilter).limit(25),
  ]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const result = await analyzeWorkspaceWithAI({
    tasks,
    projects,
    scopeLabel,
    todayIso,
  });

  const completed = tasks.filter((t) => t.status === 'Completed').length;
  const overdue = tasks.filter(
    (t) =>
      t.status !== 'Completed' &&
      t.dueDate &&
      new Date(t.dueDate).toISOString().slice(0, 10) < todayIso
  ).length;

  res.status(200).json({
    success: true,
    ...result,
    metrics: {
      scopeLabel,
      totalTasks: tasks.length,
      completedTasks: completed,
      overdueTasks: overdue,
      projectCount: projects.length,
    },
  });
});

export { getStatus, nlToTask, planProject, analyzeWorkspace };

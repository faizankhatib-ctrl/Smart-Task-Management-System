import Task from '../models/Task.js';
import Project from '../models/Project.js';
import Workspace from '../models/Workspace.js';
import TimeEntry from '../models/TimeEntry.js';
import asyncHandler from '../utils/asyncHandler.js';

const startOfTodayUTC = () => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
};

const RANGE_DAYS = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

const buildTrendBuckets = (todayStart, tasks, daysCount = 7) => {
  // For 7d: 7 daily buckets. For 30d: 6 x 5-day buckets. For 90d: 6 x 15-day buckets.
  const bucketSize = daysCount === 7 ? 1 : daysCount === 30 ? 5 : 15;
  const bucketCount = Math.ceil(daysCount / bucketSize);
  const buckets = [];

  for (let i = bucketCount - 1; i >= 0; i -= 1) {
    const endDay = new Date(todayStart);
    endDay.setUTCDate(endDay.getUTCDate() - i * bucketSize);
    const startDay = new Date(endDay);
    startDay.setUTCDate(startDay.getUTCDate() - (bucketSize - 1));

    const endLimit = new Date(endDay);
    endLimit.setUTCHours(23, 59, 59, 999);

    const label =
      bucketSize === 1
        ? endDay.toLocaleDateString('en-US', {
            weekday: 'short',
            timeZone: 'UTC',
          })
        : endDay.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            timeZone: 'UTC',
          });

    buckets.push({
      date: endDay.toISOString().slice(0, 10),
      label,
      startMs: startDay.getTime(),
      endMs: endLimit.getTime(),
      created: 0,
      completed: 0,
    });
  }

  for (const task of tasks) {
    const createdMs = task.createdAt ? task.createdAt.getTime() : 0;
    const updatedMs = task.updatedAt ? task.updatedAt.getTime() : 0;

    for (const bucket of buckets) {
      if (createdMs >= bucket.startMs && createdMs <= bucket.endMs) {
        bucket.created += 1;
      }
      if (
        task.status === 'Completed' &&
        updatedMs >= bucket.startMs &&
        updatedMs <= bucket.endMs
      ) {
        bucket.completed += 1;
      }
    }
  }

  return buckets.map(({ date, label, created, completed }) => ({
    date,
    label,
    created,
    completed,
  }));
};

/**
 * @desc    Get dashboard KPIs, upcoming deadlines, recent tasks, category/tag breakdown & 7-day trend
 * @route   GET /api/analytics/dashboard
 * @access  Private
 */
const getDashboardStats = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const todayStart = startOfTodayUTC();
  const weekStart = new Date(todayStart);
  weekStart.setUTCDate(weekStart.getUTCDate() - 6);

  const taskScope = { $or: [{ user: userId }, { assignee: userId }] };

  const [
    total,
    pending,
    inProgress,
    completed,
    overdue,
    totalProjects,
    upcomingTasks,
    recentTasks,
    recentWeekTasks,
    categoryAgg,
    tagAgg,
    hoursAgg,
    workspaceDoc,
  ] = await Promise.all([
    Task.countDocuments(taskScope),
    Task.countDocuments({ ...taskScope, status: 'Pending' }),
    Task.countDocuments({ ...taskScope, status: 'In Progress' }),
    Task.countDocuments({ ...taskScope, status: 'Completed' }),
    Task.countDocuments({
      ...taskScope,
      status: { $ne: 'Completed' },
      dueDate: { $ne: null, $lt: todayStart },
    }),
    Project.countDocuments({ $or: [{ owner: userId }, { members: userId }] }),
    Task.find({
      ...taskScope,
      status: { $ne: 'Completed' },
      dueDate: { $ne: null },
    })
      .sort({ dueDate: 1 })
      .limit(5)
      .populate('dependencies', 'title status priority')
      .populate('project', 'name color'),
    Task.find(taskScope)
      .sort({ updatedAt: -1 })
      .limit(6)
      .populate('dependencies', 'title status priority')
      .populate('project', 'name color'),
    Task.find({
      ...taskScope,
      $or: [
        { createdAt: { $gte: weekStart } },
        { status: 'Completed', updatedAt: { $gte: weekStart } },
      ],
    }).select('status createdAt updatedAt'),
    Task.aggregate([
      { $match: taskScope },
      {
        $group: {
          _id: { $ifNull: ['$category', 'General'] },
          count: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
          },
        },
      },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 8 },
    ]),
    Task.aggregate([
      { $match: { ...taskScope, tags: { $exists: true, $ne: [] } } },
      { $unwind: '$tags' },
      { $group: { _id: '$tags', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 10 },
    ]),
    Task.aggregate([
      { $match: taskScope },
      {
        $group: {
          _id: null,
          totalEstimatedHours: { $sum: { $ifNull: ['$estimatedHours', 0] } },
          totalActualHours: { $sum: { $ifNull: ['$actualHours', 0] } },
        },
      },
    ]),
    Workspace.ensureForUser(req.user).then((ws) =>
      Workspace.findById(ws._id).populate(
        'members.user',
        'name email avatar role'
      )
    ),
  ]);

  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
  const hoursSummary = hoursAgg[0] || {
    totalEstimatedHours: 0,
    totalActualHours: 0,
  };

  const categoryBreakdown = categoryAgg.map((row) => ({
    category: row._id || 'General',
    count: row.count,
    completed: row.completed,
  }));

  const tagBreakdown = tagAgg.map((row) => ({
    tag: row._id,
    count: row.count,
  }));

  const weeklyTrend = buildTrendBuckets(todayStart, recentWeekTasks, 7);

  const recentActivity = recentTasks.map((task) => {
    const isCreate =
      Math.abs(task.updatedAt.getTime() - task.createdAt.getTime()) < 2000;
    const action =
      task.status === 'Completed'
        ? 'Completed task'
        : isCreate
        ? 'Created task'
        : 'Updated task';
    return {
      _id: task._id,
      title: task.title,
      action,
      status: task.status,
      priority: task.priority,
      category: task.category || 'General',
      timestamp: task.updatedAt,
    };
  });

  const teamMembers = (workspaceDoc?.members || []).filter((m) => m.user);
  const memberIds = teamMembers.map((m) => m.user._id);
  const teamTasks =
    memberIds.length > 0
      ? await Task.find({
          $or: [
            { assignee: { $in: memberIds } },
            { user: { $in: memberIds }, assignee: null },
          ],
        }).select('user assignee status')
      : [];

  const teamPerformance = teamMembers.map((m) => {
    const uid = String(m.user._id);
    const assigned = teamTasks.filter((t) =>
      t.assignee ? String(t.assignee) === uid : String(t.user) === uid
    );
    const done = assigned.filter((t) => t.status === 'Completed').length;
    return {
      user: m.user,
      role: m.role,
      total: assigned.length,
      completed: done,
      completionRate:
        assigned.length > 0 ? Math.round((done / assigned.length) * 100) : 0,
    };
  });

  res.status(200).json({
    success: true,
    stats: {
      total,
      pending,
      inProgress,
      completed,
      overdue,
      totalProjects,
      teamCount: teamPerformance.length,
      completionRate,
      totalEstimatedHours: Math.round(hoursSummary.totalEstimatedHours * 10) / 10,
      totalActualHours: Math.round(hoursSummary.totalActualHours * 10) / 10,
    },
    upcomingTasks,
    recentTasks,
    recentActivity,
    categoryBreakdown,
    tagBreakdown,
    weeklyTrend,
    teamPerformance,
  });
});

/**
 * @desc    Get full productivity analytics overview, project performance, team productivity & Est vs Actual hours
 * @route   GET /api/analytics/overview?range=7d|30d|90d
 * @access  Private
 */
const getAnalyticsOverview = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const rangeParam = RANGE_DAYS[req.query.range] ? req.query.range : '7d';
  const daysCount = RANGE_DAYS[rangeParam];

  const todayStart = startOfTodayUTC();
  const soonEnd = new Date(todayStart);
  soonEnd.setUTCDate(soonEnd.getUTCDate() + 2);
  const rangeStart = new Date(todayStart);
  rangeStart.setUTCDate(rangeStart.getUTCDate() - (daysCount - 1));

  const taskScope = { $or: [{ user: userId }, { assignee: userId }] };

  const [
    allTasks,
    projects,
    workspaceDoc,
    timeEntries,
  ] = await Promise.all([
    Task.find(taskScope)
      .select(
        'title status priority dueDate estimatedHours actualHours project user assignee createdAt updatedAt'
      )
      .sort({ updatedAt: -1 }),
    Project.find({ $or: [{ owner: userId }, { members: userId }] }).select(
      'name color status priority'
    ),
    Workspace.ensureForUser(req.user).then((ws) =>
      Workspace.findById(ws._id).populate(
        'members.user',
        'name email avatar role'
      )
    ),
    TimeEntry.find({
      user: userId,
      isRunning: false,
      startTime: { $gte: rangeStart },
    }).select('task project durationMinutes billable startTime'),
  ]);

  const statusCounts = {
    Pending: 0,
    'In Progress': 0,
    Completed: 0,
  };
  const priorityCounts = {
    Low: 0,
    Medium: 0,
    High: 0,
  };

  let overdue = 0;
  let dueSoon = 0;
  let highPriorityOpen = 0;
  let totalEstimatedHours = 0;
  let totalActualHours = 0;

  for (const t of allTasks) {
    if (t.status in statusCounts) statusCounts[t.status] += 1;
    if (t.priority in priorityCounts) priorityCounts[t.priority] += 1;

    totalEstimatedHours += Number(t.estimatedHours) || 0;
    totalActualHours += Number(t.actualHours) || 0;

    if (t.status !== 'Completed') {
      if (t.priority === 'High') highPriorityOpen += 1;
      if (t.dueDate) {
        if (t.dueDate < todayStart) overdue += 1;
        else if (t.dueDate <= soonEnd) dueSoon += 1;
      }
    }
  }

  const total = allTasks.length;
  const openCount = statusCounts.Pending + statusCounts['In Progress'];
  const onTrack = Math.max(0, openCount - overdue - dueSoon);
  const completionRate =
    total > 0 ? Math.round((statusCounts.Completed / total) * 100) : 0;

  const totalTrackedMinutes = timeEntries.reduce(
    (s, e) => s + (Number(e.durationMinutes) || 0),
    0
  );
  const billableMinutes = timeEntries
    .filter((e) => e.billable)
    .reduce((s, e) => s + (Number(e.durationMinutes) || 0), 0);

  const weeklyTrend = buildTrendBuckets(todayStart, allTasks, daysCount);

  // Project Performance breakdown
  const projectPerformance = projects.map((proj) => {
    const pTasks = allTasks.filter(
      (t) => t.project && String(t.project) === String(proj._id)
    );
    const pDone = pTasks.filter((t) => t.status === 'Completed').length;
    const pEst =
      Math.round(
        pTasks.reduce((s, t) => s + (Number(t.estimatedHours) || 0), 0) * 10
      ) / 10;
    const pAct =
      Math.round(
        pTasks.reduce((s, t) => s + (Number(t.actualHours) || 0), 0) * 10
      ) / 10;
    const pTracked =
      Math.round(
        (timeEntries
          .filter((e) => e.project && String(e.project) === String(proj._id))
          .reduce((s, e) => s + (Number(e.durationMinutes) || 0), 0) /
          60) *
          10
      ) / 10;

    return {
      _id: proj._id,
      name: proj.name,
      color: proj.color || '#00E5A3',
      status: proj.status,
      totalTasks: pTasks.length,
      completedTasks: pDone,
      completionRate:
        pTasks.length > 0 ? Math.round((pDone / pTasks.length) * 100) : 0,
      estimatedHours: pEst,
      actualHours: pAct,
      trackedHours: pTracked,
    };
  });

  // Team vs Individual Productivity breakdown
  const members = (workspaceDoc?.members || []).filter((m) => m.user);
  const memberIds = members.map((m) => m.user._id);
  const workspaceTasks =
    memberIds.length > 0
      ? await Task.find({
          $or: [
            { assignee: { $in: memberIds } },
            { user: { $in: memberIds }, assignee: null },
          ],
        }).select('user assignee status dueDate estimatedHours actualHours updatedAt')
      : [];

  const workspaceEntries =
    memberIds.length > 0
      ? await TimeEntry.find({
          user: { $in: memberIds },
          isRunning: false,
          startTime: { $gte: rangeStart },
        }).select('user durationMinutes')
      : [];

  const teamProductivity = members.map((m) => {
    const uid = String(m.user._id);
    const assigned = workspaceTasks.filter((t) =>
      t.assignee ? String(t.assignee) === uid : String(t.user) === uid
    );
    const completedList = assigned.filter((t) => t.status === 'Completed');
    const onTimeCompleted = completedList.filter(
      (t) => !t.dueDate || t.updatedAt <= t.dueDate
    ).length;

    const trackedHrs =
      Math.round(
        (workspaceEntries
          .filter((e) => String(e.user) === uid)
          .reduce((s, e) => s + (Number(e.durationMinutes) || 0), 0) /
          60) *
          10
      ) / 10;

    return {
      user: m.user,
      role: m.role,
      totalTasks: assigned.length,
      completedTasks: completedList.length,
      onTimeCompleted,
      onTimeRate:
        completedList.length > 0
          ? Math.round((onTimeCompleted / completedList.length) * 100)
          : 0,
      completionRate:
        assigned.length > 0
          ? Math.round((completedList.length / assigned.length) * 100)
          : 0,
      estimatedHours:
        Math.round(
          assigned.reduce((s, t) => s + (Number(t.estimatedHours) || 0), 0) * 10
        ) / 10,
      actualHours:
        Math.round(
          assigned.reduce((s, t) => s + (Number(t.actualHours) || 0), 0) * 10
        ) / 10,
      trackedHours: trackedHrs,
    };
  });

  // Top tasks for Estimated vs Actual Hours comparison
  const hoursComparison = allTasks
    .filter((t) => (t.estimatedHours || 0) > 0 || (t.actualHours || 0) > 0)
    .slice(0, 8)
    .map((t) => ({
      _id: t._id,
      label: t.title,
      estimatedHours: Number(t.estimatedHours) || 0,
      actualHours: Number(t.actualHours) || 0,
    }));

  res.status(200).json({
    success: true,
    range: rangeParam,
    overview: {
      total,
      pending: statusCounts.Pending,
      inProgress: statusCounts['In Progress'],
      completed: statusCounts.Completed,
      overdue,
      dueSoon,
      onTrack,
      highPriorityOpen,
      completionRate,
      totalEstimatedHours: Math.round(totalEstimatedHours * 10) / 10,
      totalActualHours: Math.round(totalActualHours * 10) / 10,
      totalTrackedHours: Math.round((totalTrackedMinutes / 60) * 10) / 10,
      billableHours: Math.round((billableMinutes / 60) * 10) / 10,
    },
    byStatus: [
      { label: 'Pending', count: statusCounts.Pending },
      { label: 'In Progress', count: statusCounts['In Progress'] },
      { label: 'Completed', count: statusCounts.Completed },
    ],
    byPriority: [
      { label: 'High', count: priorityCounts.High },
      { label: 'Medium', count: priorityCounts.Medium },
      { label: 'Low', count: priorityCounts.Low },
    ],
    weeklyTrend,
    projectPerformance,
    teamProductivity,
    hoursComparison,
  });
});

export { getDashboardStats, getAnalyticsOverview };

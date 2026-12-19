import Task from '../models/Task.js';
import asyncHandler from '../utils/asyncHandler.js';

const startOfTodayUTC = () => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
};

/**
 * @desc    Get dashboard KPIs, upcoming deadlines, and recent tasks
 * @route   GET /api/analytics/dashboard
 * @access  Private
 */
const getDashboardStats = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const todayStart = startOfTodayUTC();

  const [
    total,
    pending,
    inProgress,
    completed,
    overdue,
    upcomingTasks,
    recentTasks,
  ] = await Promise.all([
    Task.countDocuments({ user: userId }),
    Task.countDocuments({ user: userId, status: 'Pending' }),
    Task.countDocuments({ user: userId, status: 'In Progress' }),
    Task.countDocuments({ user: userId, status: 'Completed' }),
    Task.countDocuments({
      user: userId,
      status: { $ne: 'Completed' },
      dueDate: { $ne: null, $lt: todayStart },
    }),
    Task.find({
      user: userId,
      status: { $ne: 'Completed' },
      dueDate: { $ne: null },
    })
      .sort({ dueDate: 1 })
      .limit(5),
    Task.find({ user: userId }).sort({ updatedAt: -1 }).limit(5),
  ]);

  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  res.status(200).json({
    success: true,
    stats: {
      total,
      pending,
      inProgress,
      completed,
      overdue,
      completionRate,
    },
    upcomingTasks,
    recentTasks,
  });
});

/**
 * @desc    Get full productivity analytics overview and 7-day trend
 * @route   GET /api/analytics/overview
 * @access  Private
 */
const getAnalyticsOverview = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const todayStart = startOfTodayUTC();
  const soonEnd = new Date(todayStart);
  soonEnd.setUTCDate(soonEnd.getUTCDate() + 2);
  const weekStart = new Date(todayStart);
  weekStart.setUTCDate(weekStart.getUTCDate() - 6);

  const [
    statusAgg,
    priorityAgg,
    overdue,
    dueSoon,
    highPriorityOpen,
    recentWeekTasks,
  ] = await Promise.all([
      Task.aggregate([
        { $match: { user: userId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: { user: userId } },
        { $group: { _id: '$priority', count: { $sum: 1 } } },
      ]),
      Task.countDocuments({
        user: userId,
        status: { $ne: 'Completed' },
        dueDate: { $ne: null, $lt: todayStart },
      }),
      Task.countDocuments({
        user: userId,
        status: { $ne: 'Completed' },
        dueDate: { $gte: todayStart, $lte: soonEnd },
      }),
      Task.countDocuments({
        user: userId,
        priority: 'High',
        status: { $ne: 'Completed' },
      }),
      Task.find({
        user: userId,
        $or: [
          { createdAt: { $gte: weekStart } },
          { status: 'Completed', updatedAt: { $gte: weekStart } },
        ],
      }).select('status createdAt updatedAt'),
    ]);

  const statusCounts = {
    Pending: 0,
    'In Progress': 0,
    Completed: 0,
  };
  for (const row of statusAgg) {
    if (row._id in statusCounts) statusCounts[row._id] = row.count;
  }

  const priorityCounts = {
    Low: 0,
    Medium: 0,
    High: 0,
  };
  for (const row of priorityAgg) {
    if (row._id in priorityCounts) priorityCounts[row._id] = row.count;
  }

  const total =
    statusCounts.Pending + statusCounts['In Progress'] + statusCounts.Completed;
  const openCount = statusCounts.Pending + statusCounts['In Progress'];
  const onTrack = Math.max(0, openCount - overdue - dueSoon);
  const completionRate =
    total > 0 ? Math.round((statusCounts.Completed / total) * 100) : 0;

  // Build 7-day trend buckets (oldest -> today)
  const dayBuckets = [];
  const bucketMap = new Map();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(todayStart);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', {
      weekday: 'short',
      timeZone: 'UTC',
    });
    const entry = { date: key, label, created: 0, completed: 0 };
    dayBuckets.push(entry);
    bucketMap.set(key, entry);
  }

  for (const task of recentWeekTasks) {
    const createdKey = task.createdAt?.toISOString().slice(0, 10);
    if (createdKey && bucketMap.has(createdKey)) {
      bucketMap.get(createdKey).created += 1;
    }
    if (task.status === 'Completed') {
      const updatedKey = task.updatedAt?.toISOString().slice(0, 10);
      if (updatedKey && bucketMap.has(updatedKey)) {
        bucketMap.get(updatedKey).completed += 1;
      }
    }
  }

  res.status(200).json({
    success: true,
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
    weeklyTrend: dayBuckets,
  });
});

export { getDashboardStats, getAnalyticsOverview };

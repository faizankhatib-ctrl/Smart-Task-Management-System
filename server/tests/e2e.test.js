import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Task from '../src/models/Task.js';
import Project from '../src/models/Project.js';
import Workspace from '../src/models/Workspace.js';
import Notification from '../src/models/Notification.js';
import Comment from '../src/models/Comment.js';
import ActivityLog from '../src/models/ActivityLog.js';
import TimeEntry from '../src/models/TimeEntry.js';

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:5000/api';

const results = [];

const record = async (name, fn) => {
  const start = Date.now();
  try {
    await fn();
    const ms = Date.now() - start;
    results.push({ name, status: 'PASS', ms });
    console.log(`PASS | ${name} (${ms}ms)`);
  } catch (error) {
    const ms = Date.now() - start;
    results.push({ name, status: 'FAIL', ms, error: error.message });
    console.error(`FAIL | ${name} (${ms}ms): ${error.message}`);
    throw error;
  }
};

const requestJson = async (path, { method = 'GET', token, body } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  return { status: res.status, data };
};

const run = async () => {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const emailA = `e2e.usera.${stamp}@example.com`;
  const emailB = `e2e.userb.${stamp}@example.com`;
  const passwordInitial = 'PassInitial123';
  const passwordReset = 'PassReset456';
  const passwordFinal = 'PassFinal789';

  let userAId = null;
  let userBId = null;
  let tokenA = null;
  let tokenB = null;
  let taskId = null;
  let depTaskId = null;
  let projectId = null;
  let devResetCode = null;

  try {
    // 1. Health Check
    await record('GET /api/health returns 200 and database connected', async () => {
      const { status, data } = await requestJson('/health');
      assert.equal(status, 200);
      assert.equal(data.success, true);
      assert.equal(data.database, 'connected');
    });

    // 2. Register User A
    await record('POST /api/auth/register creates User A with JWT and hides password', async () => {
      const { status, data } = await requestJson('/auth/register', {
        method: 'POST',
        body: { name: 'E2E User A', email: emailA, password: passwordInitial },
      });
      assert.equal(status, 201);
      assert.equal(data.success, true);
      assert.ok(data.token);
      assert.equal(data.user.password, undefined);
      tokenA = data.token;
      userAId = data.user._id;
    });

    // 3. Duplicate email rejected
    await record('POST /api/auth/register rejects duplicate email with 409', async () => {
      const { status } = await requestJson('/auth/register', {
        method: 'POST',
        body: { name: 'Dup', email: emailA, password: passwordInitial },
      });
      assert.equal(status, 409);
    });

    // 4. Login & /me & 401 guard
    await record('POST /api/auth/login + GET /api/auth/me + 401 unauthorized check', async () => {
      const badLogin = await requestJson('/auth/login', {
        method: 'POST',
        body: { email: emailA, password: 'WrongPassword!' },
      });
      assert.equal(badLogin.status, 401);

      const login = await requestJson('/auth/login', {
        method: 'POST',
        body: { email: emailA, password: passwordInitial },
      });
      assert.equal(login.status, 200);
      assert.ok(login.data.token);
      tokenA = login.data.token;

      const me = await requestJson('/auth/me', { token: tokenA });
      assert.equal(me.status, 200);
      assert.equal(me.data.user.email, emailA);

      const unauth = await requestJson('/auth/me');
      assert.equal(unauth.status, 401);
    });

    // 5. Forgot & Reset Password Flow
    await record('POST /api/auth/forgot-password generates 6-digit devResetCode', async () => {
      const { status, data } = await requestJson('/auth/forgot-password', {
        method: 'POST',
        body: { email: emailA },
      });
      assert.equal(status, 200);
      assert.match(String(data.devResetCode), /^\d{6}$/);
      devResetCode = data.devResetCode;
    });

    await record('POST /api/auth/reset-password rejects wrong code (400) & resets with valid code', async () => {
      const badReset = await requestJson('/auth/reset-password', {
        method: 'POST',
        body: { email: emailA, code: '000000', newPassword: passwordReset },
      });
      assert.equal(badReset.status, 400);

      const goodReset = await requestJson('/auth/reset-password', {
        method: 'POST',
        body: { email: emailA, code: devResetCode, newPassword: passwordReset },
      });
      assert.equal(goodReset.status, 200);

      const oldLogin = await requestJson('/auth/login', {
        method: 'POST',
        body: { email: emailA, password: passwordInitial },
      });
      assert.equal(oldLogin.status, 401);

      const newLogin = await requestJson('/auth/login', {
        method: 'POST',
        body: { email: emailA, password: passwordReset },
      });
      assert.equal(newLogin.status, 200);
      tokenA = newLogin.data.token;
    });

    // 6. Task CRUD + Validation + Invalid ObjectId
    await record('Task CRUD: POST, validation 400, GET search/filter, PUT, invalid ID 400', async () => {
      const invalidTask = await requestJson('/tasks', {
        method: 'POST',
        token: tokenA,
        body: { title: 'A', priority: 'Urgent' },
      });
      assert.equal(invalidTask.status, 400);

      const depCreated = await requestJson('/tasks', {
        method: 'POST',
        token: tokenA,
        body: {
          title: 'Dependency Prerequisite',
          category: 'Engineering',
          priority: 'Low',
          status: 'Pending',
          estimatedHours: 2,
        },
      });
      assert.equal(depCreated.status, 201);
      depTaskId = depCreated.data.task._id;

      const created = await requestJson('/tasks', {
        method: 'POST',
        token: tokenA,
        body: {
          title: 'E2E Integration Task',
          description: 'Testing full MERN pipeline',
          priority: 'High',
          status: 'Pending',
          category: 'Engineering',
          tags: ['backend', 'phase-2'],
          estimatedHours: 5,
          actualHours: 1.5,
          dependencies: [depTaskId],
          dueDate: '2026-12-25',
          subtasks: [
            { title: 'Step 1', completed: false },
            { title: 'Step 2', completed: true },
          ],
        },
      });
      assert.equal(created.status, 201);
      assert.equal(created.data.task.subtasks.length, 2);
      assert.equal(created.data.task.category, 'Engineering');
      assert.deepEqual(created.data.task.tags, ['backend', 'phase-2']);
      assert.equal(created.data.task.estimatedHours, 5);
      assert.equal(created.data.task.actualHours, 1.5);
      assert.equal(created.data.task.dependencies.length, 1);
      taskId = created.data.task._id;
      const firstSubtaskId = created.data.task.subtasks[0]._id;

      const toggled = await requestJson(
        `/tasks/${taskId}/subtasks/${firstSubtaskId}`,
        { method: 'PATCH', token: tokenA }
      );
      assert.equal(toggled.status, 200);
      assert.equal(toggled.data.subtask.completed, true);

      const list = await requestJson(
        '/tasks?search=Integration&priority=High&status=Pending&category=Engineering&tag=backend',
        { token: tokenA }
      );
      assert.equal(list.status, 200);
      assert.equal(list.data.tasks.length, 1);

      const updated = await requestJson(`/tasks/${taskId}`, {
        method: 'PUT',
        token: tokenA,
        body: {
          status: 'Completed',
          priority: 'Medium',
          actualHours: 4,
          subtasks: [
            { title: 'Step 1', completed: true },
            { title: 'Step 2', completed: true },
          ],
        },
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.data.task.status, 'Completed');
      assert.equal(updated.data.task.priority, 'Medium');
      assert.equal(updated.data.task.actualHours, 4);
      assert.equal(updated.data.task.subtasks.every((s) => s.completed), true);

      const badId = await requestJson('/tasks/not-a-valid-objectid', {
        token: tokenA,
      });
      assert.equal(badId.status, 400);
    });

    // 7. Cross-user Isolation (User B cannot access User A's task)
    await record('Cross-user privacy: User B gets 404 on User A task GET/PUT/DELETE', async () => {
      const regB = await requestJson('/auth/register', {
        method: 'POST',
        body: { name: 'E2E User B', email: emailB, password: passwordInitial },
      });
      assert.equal(regB.status, 201);
      tokenB = regB.data.token;
      userBId = regB.data.user._id;

      const getB = await requestJson(`/tasks/${taskId}`, { token: tokenB });
      assert.equal(getB.status, 404);

      const putB = await requestJson(`/tasks/${taskId}`, {
        method: 'PUT',
        token: tokenB,
        body: { title: 'Hacked' },
      });
      assert.equal(putB.status, 404);

      const delB = await requestJson(`/tasks/${taskId}`, {
        method: 'DELETE',
        token: tokenB,
      });
      assert.equal(delB.status, 404);
    });

    // 8. Analytics & Profile Update + Password Change
    await record('Analytics dashboard/overview (200) and Profile/Avatar/Password update', async () => {
      const dash = await requestJson('/analytics/dashboard', { token: tokenA });
      assert.equal(dash.status, 200);
      assert.equal(dash.data.stats.total, 2);
      assert.equal(dash.data.stats.completed, 1);
      assert.ok(Array.isArray(dash.data.weeklyTrend));
      assert.equal(dash.data.weeklyTrend.length, 7);
      assert.ok(Array.isArray(dash.data.recentActivity));
      assert.ok(Array.isArray(dash.data.categoryBreakdown));

      const over = await requestJson('/analytics/overview', { token: tokenA });
      assert.equal(over.status, 200);
      assert.equal(over.data.overview.completionRate, 50);
      assert.ok(Array.isArray(over.data.weeklyTrend));

      const profGet = await requestJson('/users/profile', { token: tokenA });
      assert.equal(profGet.status, 200);

      const sampleAvatar = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
      const profUpd = await requestJson('/users/profile', {
        method: 'PUT',
        token: tokenA,
        body: { name: 'E2E User A Updated', email: emailA, avatar: sampleAvatar },
      });
      assert.equal(profUpd.status, 200);
      assert.equal(profUpd.data.user.name, 'E2E User A Updated');
      assert.equal(profUpd.data.user.avatar, sampleAvatar);

      const pwUpd = await requestJson('/users/password', {
        method: 'PUT',
        token: tokenA,
        body: { currentPassword: passwordReset, newPassword: passwordFinal },
      });
      assert.equal(pwUpd.status, 200);

      const finalLogin = await requestJson('/auth/login', {
        method: 'POST',
        body: { email: emailA, password: passwordFinal },
      });
      assert.equal(finalLogin.status, 200);
    });

    // 9. Project CRUD + Milestones + Columns + Documents + Project-Linked Tasks
    await record('Projects API: CRUD, custom columns, milestones, documents, and linked task checks', async () => {
      const projCreate = await requestJson('/projects', {
        method: 'POST',
        token: tokenA,
        body: {
          name: 'E2E Launch Project',
          description: 'Phase 3 project verification',
          status: 'Active',
          priority: 'High',
          startDate: '2026-12-01',
          endDate: '2026-12-31',
        },
      });
      assert.equal(projCreate.status, 201);
      projectId = projCreate.data.project._id;
      assert.equal(projCreate.data.project.columns.length, 3);

      const colRes = await requestJson(`/projects/${projectId}/columns`, {
        method: 'POST',
        token: tokenA,
        body: { title: 'QA Review' },
      });
      assert.equal(colRes.status, 201);
      assert.equal(colRes.data.project.columns.length, 4);

      const msRes = await requestJson(`/projects/${projectId}/milestones`, {
        method: 'POST',
        token: tokenA,
        body: { title: 'Beta Release', dueDate: '2026-12-28' },
      });
      assert.equal(msRes.status, 201);
      const msId = msRes.data.project.milestones[0]._id;

      const msToggle = await requestJson(
        `/projects/${projectId}/milestones/${msId}`,
        { method: 'PATCH', token: tokenA, body: { completed: true } }
      );
      assert.equal(msToggle.status, 200);
      assert.equal(msToggle.data.project.milestones[0].completed, true);

      const docRes = await requestJson(`/projects/${projectId}/documents`, {
        method: 'POST',
        token: tokenA,
        body: { title: 'Architecture Spec', url: 'https://example.com/spec' },
      });
      assert.equal(docRes.status, 201);
      assert.equal(docRes.data.project.documents.length, 1);

      const linkedTask = await requestJson('/tasks', {
        method: 'POST',
        token: tokenA,
        body: {
          title: 'Project Linked Task',
          project: projectId,
          columnId: 'QA Review',
        },
      });
      assert.equal(linkedTask.status, 201);
      assert.equal(linkedTask.data.task.project._id, projectId);
      assert.equal(linkedTask.data.task.columnId, 'QA Review');

      const projDetail = await requestJson(`/projects/${projectId}`, {
        token: tokenA,
      });
      assert.equal(projDetail.status, 200);
      assert.equal(projDetail.data.tasks.length, 1);

      // User B must not access User A's project
      const projB = await requestJson(`/projects/${projectId}`, {
        token: tokenB,
      });
      assert.equal(projB.status, 404);

      const delProj = await requestJson(`/projects/${projectId}`, {
        method: 'DELETE',
        token: tokenA,
      });
      assert.equal(delProj.status, 200);
    });

    // 10. Email Verification, Workspace Invite, RBAC & Task Assignment
    await record('Phase 4: Email verification, workspace invite/accept, RBAC 403/200, and assignee filter', async () => {
      const sendVerif = await requestJson('/auth/send-verification', {
        method: 'POST',
        token: tokenA,
      });
      assert.equal(sendVerif.status, 200);
      assert.match(String(sendVerif.data.devVerificationCode), /^\d{6}$/);

      const verifRes = await requestJson('/auth/verify-email', {
        method: 'POST',
        token: tokenA,
        body: { code: sendVerif.data.devVerificationCode },
      });
      assert.equal(verifRes.status, 200);
      assert.equal(verifRes.data.user.isEmailVerified, true);

      const inviteRes = await requestJson('/workspaces/current/invites', {
        method: 'POST',
        token: tokenA,
        body: { email: emailB, role: 'Member' },
      });
      assert.equal(inviteRes.status, 201);
      assert.ok(inviteRes.data.inviteToken);

      const acceptRes = await requestJson('/workspaces/invites/accept', {
        method: 'POST',
        token: tokenB,
        body: { token: inviteRes.data.inviteToken },
      });
      assert.equal(acceptRes.status, 200);

      // Member (User B) cannot update workspace settings or member roles (403 RBAC)
      const forbiddenRole = await requestJson(
        `/workspaces/current/members/${userAId}/role`,
        {
          method: 'PATCH',
          token: tokenB,
          body: { role: 'Member' },
        }
      );
      assert.equal(forbiddenRole.status, 403);

      // Admin (User A) promotes User B to Manager
      const promoteRes = await requestJson(
        `/workspaces/current/members/${userBId}/role`,
        {
          method: 'PATCH',
          token: tokenA,
          body: { role: 'Manager' },
        }
      );
      assert.equal(promoteRes.status, 200);

      // Assign task to User B & filter by assignee
      const assignedTask = await requestJson('/tasks', {
        method: 'POST',
        token: tokenA,
        body: {
          title: 'Assigned Collaborator Task',
          assignee: userBId,
        },
      });
      assert.equal(assignedTask.status, 201);
      assert.equal(assignedTask.data.task.assignee._id, userBId);

      const byAssignee = await requestJson(`/tasks?assignee=${userBId}`, {
        token: tokenA,
      });
      assert.equal(byAssignee.status, 200);
      assert.equal(byAssignee.data.tasks.length, 1);

      const workloadRes = await requestJson('/workspaces/current/workload', {
        token: tokenA,
      });
      assert.equal(workloadRes.status, 200);
      assert.ok(workloadRes.data.workload.length >= 2);

      // Phase 5: Persistent Notifications, Comments + @mentions, Attachments, ActivityLog
      const assignedTaskId = assignedTask.data.task._id;

      const notifB = await requestJson('/notifications', { token: tokenB });
      assert.equal(notifB.status, 200);
      assert.ok(notifB.data.unreadCount >= 1);

      const commentRes = await requestJson('/comments', {
        method: 'POST',
        token: tokenA,
        body: {
          entityType: 'task',
          entityId: assignedTaskId,
          content: 'Please review @E2E specs soon',
          attachments: [{ name: 'Design Doc', url: 'https://example.com/doc', type: 'link' }],
        },
      });
      assert.equal(commentRes.status, 201);
      assert.ok(commentRes.data.comment.mentions.length >= 1);
      assert.equal(commentRes.data.comment.attachments.length, 1);

      const attachTask = await requestJson(`/tasks/${assignedTaskId}`, {
        method: 'PUT',
        token: tokenA,
        body: {
          attachments: [{ name: 'Task Spec', url: 'https://example.com/task-spec', type: 'link' }],
        },
      });
      assert.equal(attachTask.status, 200);
      assert.equal(attachTask.data.task.attachments.length, 1);

      const actRes = await requestJson(
        `/comments/activity?entityType=task&entityId=${assignedTaskId}`,
        { token: tokenA }
      );
      assert.equal(actRes.status, 200);
      assert.ok(actRes.data.activities.length >= 2);

      const readAll = await requestJson('/notifications/read-all', {
        method: 'PATCH',
        token: tokenB,
      });
      assert.equal(readAll.status, 200);
      assert.equal(readAll.data.unreadCount, 0);

      // Phase 6: Time Tracking + actualHours Sync + Analytics Range Reports
      const startTimerRes = await requestJson('/time/start', {
        method: 'POST',
        token: tokenA,
        body: { taskId: assignedTaskId, description: 'Live sprint timer' },
      });
      assert.equal(startTimerRes.status, 201);
      assert.equal(startTimerRes.data.entry.isRunning, true);

      const activeTimerRes = await requestJson('/time/active', { token: tokenA });
      assert.equal(activeTimerRes.status, 200);
      assert.ok(activeTimerRes.data.entry);

      const stopTimerRes = await requestJson('/time/stop', {
        method: 'POST',
        token: tokenA,
      });
      assert.equal(stopTimerRes.status, 200);
      assert.equal(stopTimerRes.data.entry.isRunning, false);

      const manualRes = await requestJson('/time/manual', {
        method: 'POST',
        token: tokenA,
        body: {
          taskId: assignedTaskId,
          description: 'Manual review block',
          durationMinutes: 60,
          billable: true,
        },
      });
      assert.equal(manualRes.status, 201);
      const manualEntryId = manualRes.data.entry._id;

      const syncedTask = await requestJson(`/tasks/${assignedTaskId}`, {
        token: tokenA,
      });
      assert.equal(syncedTask.status, 200);
      assert.ok(syncedTask.data.task.actualHours >= 1);

      const entriesRes = await requestJson('/time', { token: tokenA });
      assert.equal(entriesRes.status, 200);
      assert.ok(entriesRes.data.totalHours >= 1);
      assert.equal(entriesRes.data.billableHours, 1);

      const delEntryRes = await requestJson(`/time/${manualEntryId}`, {
        method: 'DELETE',
        token: tokenA,
      });
      assert.equal(delEntryRes.status, 200);

      const analytics30 = await requestJson('/analytics/overview?range=30d', {
        token: tokenA,
      });
      assert.equal(analytics30.status, 200);
      assert.equal(analytics30.data.range, '30d');
      assert.ok(Array.isArray(analytics30.data.projectPerformance));
      assert.ok(Array.isArray(analytics30.data.teamProductivity));
      assert.ok(Array.isArray(analytics30.data.hoursComparison));

      // Phase 7: AI Assistant Status & Graceful Unconfigured Handling
      const aiStatusRes = await requestJson('/ai/status', { token: tokenA });
      assert.equal(aiStatusRes.status, 200);
      assert.equal(typeof aiStatusRes.data.configured, 'boolean');

      if (!aiStatusRes.data.configured) {
        const nlUnconf = await requestJson('/ai/nl-to-task', {
          method: 'POST',
          token: tokenA,
          body: { text: 'Write API docs by Friday' },
        });
        assert.equal(nlUnconf.status, 503);

        const analyzeUnconf = await requestJson('/ai/analyze-workspace', {
          method: 'POST',
          token: tokenA,
          body: {},
        });
        assert.equal(analyzeUnconf.status, 503);
      }
    });

    // 11. Delete Task as Owner
    await record('DELETE /api/tasks/:id deletes task and returns 404 afterwards', async () => {
      const del = await requestJson(`/tasks/${taskId}`, {
        method: 'DELETE',
        token: tokenA,
      });
      assert.equal(del.status, 200);

      const afterDel = await requestJson(`/tasks/${taskId}`, { token: tokenA });
      assert.equal(afterDel.status, 404);
    });

    // 10. Instant Demo Login (Recruiter Demo with seeded tasks)
    await record('POST /api/auth/demo-login issues JWT and seeds realistic tasks', async () => {
      const demoRes = await requestJson('/auth/demo-login', { method: 'POST' });
      assert.equal(demoRes.status, 200);
      assert.ok(demoRes.data.token);
      assert.equal(demoRes.data.user.email, 'demo@taskflow.app');

      const demoTasks = await requestJson('/tasks', {
        token: demoRes.data.token,
      });
      assert.equal(demoTasks.status, 200);
      assert.ok(demoTasks.data.tasks.length >= 6);
    });

    console.log('\nALL_E2E_BACKEND_TESTS_PASSED');
  } finally {
    // Cleanup temporary test users and tasks from MongoDB Atlas
    if (process.env.MONGO_URI && !process.env.MONGO_URI.includes('<username>')) {
      try {
        await mongoose.connect(process.env.MONGO_URI);
        const userIds = [userAId, userBId].filter(Boolean);
        if (userIds.length > 0) {
          await Task.deleteMany({ user: { $in: userIds } });
          await Project.deleteMany({ owner: { $in: userIds } });
          await Workspace.deleteMany({ owner: { $in: userIds } });
          await Notification.deleteMany({
            $or: [{ recipient: { $in: userIds } }, { actor: { $in: userIds } }],
          });
          await Comment.deleteMany({ author: { $in: userIds } });
          await ActivityLog.deleteMany({ actor: { $in: userIds } });
          await TimeEntry.deleteMany({ user: { $in: userIds } });
          await User.deleteMany({ _id: { $in: userIds } });
        }
        await User.deleteMany({ email: { $in: [emailA, emailB] } });
        console.log('CLEANUP_COMPLETE: Removed temporary E2E users and tasks.');
      } catch (cleanupErr) {
        console.error('CLEANUP_WARNING:', cleanupErr.message);
      } finally {
        await mongoose.disconnect();
      }
    }
  }
};

run().catch(() => process.exit(1));

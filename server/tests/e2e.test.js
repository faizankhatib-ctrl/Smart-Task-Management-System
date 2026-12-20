import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Task from '../src/models/Task.js';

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

      const created = await requestJson('/tasks', {
        method: 'POST',
        token: tokenA,
        body: {
          title: 'E2E Integration Task',
          description: 'Testing full MERN pipeline',
          priority: 'High',
          status: 'Pending',
          dueDate: '2026-12-25',
          subtasks: [
            { title: 'Step 1', completed: false },
            { title: 'Step 2', completed: true },
          ],
        },
      });
      assert.equal(created.status, 201);
      assert.equal(created.data.task.subtasks.length, 2);
      taskId = created.data.task._id;

      const list = await requestJson(
        '/tasks?search=Integration&priority=High&status=Pending',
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
          subtasks: [
            { title: 'Step 1', completed: true },
            { title: 'Step 2', completed: true },
          ],
        },
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.data.task.status, 'Completed');
      assert.equal(updated.data.task.priority, 'Medium');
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
      assert.equal(dash.data.stats.total, 1);
      assert.equal(dash.data.stats.completed, 1);

      const over = await requestJson('/analytics/overview', { token: tokenA });
      assert.equal(over.status, 200);
      assert.equal(over.data.overview.completionRate, 100);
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

    // 9. Delete Task as Owner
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

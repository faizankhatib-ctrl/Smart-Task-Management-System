import crypto from 'node:crypto';
import User from '../models/User.js';
import Task from '../models/Task.js';
import Workspace from '../models/Workspace.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import generateToken from '../utils/generateToken.js';
import sendEmail from '../utils/sendEmail.js';

const offsetUTCDate = (daysOffset) => {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + daysOffset);
  return d;
};

const serializeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  avatar: user.avatar || '',
  role: user.role || 'Admin',
  isEmailVerified: Boolean(user.isEmailVerified),
  preferences: user.preferences || {
    emailNotifications: true,
    deadlineReminders: true,
    assignmentAlerts: true,
  },
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

/**
 * @desc    Register a new user account (and initialize default workspace)
 * @route   POST /api/auth/register
 * @access  Public
 */
const registerUser = asyncHandler(async (req, res) => {
  const name = req.body.name.trim();
  const email = req.body.email.trim().toLowerCase();
  const { password } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const user = await User.create({
    name,
    email,
    password,
    role: 'Admin',
  });

  await Workspace.ensureForUser(user);

  const token = generateToken(user._id);

  res.status(201).json({
    success: true,
    token,
    user: serializeUser(user),
  });
});

/**
 * @desc    Authenticate user and return JWT
 * @route   POST /api/auth/login
 * @access  Public
 */
const loginUser = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const { password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }

  await Workspace.ensureForUser(user);
  const token = generateToken(user._id);

  res.status(200).json({
    success: true,
    token,
    user: serializeUser(user),
  });
});

/**
 * @desc    Get current authenticated user profile
 * @route   GET /api/auth/me
 * @access  Private
 */
const getMe = asyncHandler(async (req, res) => {
  await Workspace.ensureForUser(req.user);
  res.status(200).json({
    success: true,
    user: serializeUser(req.user),
  });
});

/**
 * @desc    Generate a 6-digit password reset code (valid for 15 minutes)
 * @route   POST /api/auth/forgot-password
 * @access  Public
 */
const forgotPassword = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();

  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(404, 'No account found with that email address');
  }

  const plainCode = String(crypto.randomInt(100000, 1000000));
  const hashedCode = crypto
    .createHash('sha256')
    .update(plainCode)
    .digest('hex');

  user.resetCode = hashedCode;
  user.resetCodeExpire = new Date(Date.now() + 15 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const emailResult = await sendEmail({
    to: user.email,
    subject: 'TaskFlow Password Reset Code',
    text: `Your TaskFlow password reset code is: ${plainCode}. It expires in 15 minutes.`,
  });

  const payload = {
    success: true,
    message: emailResult.delivered
      ? 'Reset code sent to your email'
      : 'Reset code generated',
    emailDelivered: emailResult.delivered,
  };

  if (!emailResult.delivered || process.env.NODE_ENV !== 'production') {
    payload.devResetCode = plainCode;
  }

  res.status(200).json(payload);
});

/**
 * @desc    Verify 6-digit reset code and update password
 * @route   POST /api/auth/reset-password
 * @access  Public
 */
const resetPassword = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const code = String(req.body.code).trim();
  const { newPassword } = req.body;

  const hashedCode = crypto.createHash('sha256').update(code).digest('hex');

  const user = await User.findOne({
    email,
    resetCode: hashedCode,
    resetCodeExpire: { $gt: new Date() },
  }).select('+password +resetCode +resetCodeExpire');

  if (!user) {
    throw new ApiError(400, 'Invalid or expired reset code');
  }

  user.password = newPassword;
  user.resetCode = null;
  user.resetCodeExpire = null;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Password reset successful. You can now sign in.',
  });
});

/**
 * @desc    Send 6-digit email verification code to authenticated user
 * @route   POST /api/auth/send-verification
 * @access  Private
 */
const sendVerification = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (user.isEmailVerified) {
    return res.status(200).json({
      success: true,
      message: 'Email is already verified',
      alreadyVerified: true,
    });
  }

  const plainCode = String(crypto.randomInt(100000, 1000000));
  const hashedCode = crypto
    .createHash('sha256')
    .update(plainCode)
    .digest('hex');

  user.verificationCode = hashedCode;
  user.verificationCodeExpire = new Date(Date.now() + 15 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const emailResult = await sendEmail({
    to: user.email,
    subject: 'Verify Your TaskFlow Email',
    text: `Your TaskFlow email verification code is: ${plainCode}. It expires in 15 minutes.`,
  });

  const payload = {
    success: true,
    message: emailResult.delivered
      ? 'Verification code sent to your email'
      : 'Verification code generated',
    emailDelivered: emailResult.delivered,
  };

  if (!emailResult.delivered || process.env.NODE_ENV !== 'production') {
    payload.devVerificationCode = plainCode;
  }

  return res.status(200).json(payload);
});

/**
 * @desc    Verify authenticated user's email with 6-digit code
 * @route   POST /api/auth/verify-email
 * @access  Private
 */
const verifyEmail = asyncHandler(async (req, res) => {
  const code = String(req.body.code || '').trim();
  const hashedCode = crypto.createHash('sha256').update(code).digest('hex');

  const user = await User.findOne({
    _id: req.user._id,
    verificationCode: hashedCode,
    verificationCodeExpire: { $gt: new Date() },
  }).select('+verificationCode +verificationCodeExpire');

  if (!user) {
    throw new ApiError(400, 'Invalid or expired verification code');
  }

  user.isEmailVerified = true;
  user.verificationCode = null;
  user.verificationCodeExpire = null;
  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    success: true,
    message: 'Email verified successfully',
    user: serializeUser(user),
  });
});

/**
 * @desc    1-Click Instant Recruiter Demo Login (seeds 6 realistic tasks if empty)
 * @route   POST /api/auth/demo-login
 * @access  Public
 */
const demoLogin = asyncHandler(async (_req, res) => {
  const demoEmail = 'demo@taskflow.app';
  let user = await User.findOne({ email: demoEmail });

  if (!user) {
    user = await User.create({
      name: 'Alex Rivera (Demo)',
      email: demoEmail,
      password: crypto.randomBytes(16).toString('hex'),
      role: 'Admin',
      isEmailVerified: true,
    });
  }

  await Workspace.ensureForUser(user);

  const existingTaskCount = await Task.countDocuments({ user: user._id });
  if (existingTaskCount === 0) {
    await Task.insertMany([
      {
        user: user._id,
        assignee: user._id,
        category: 'Product',
        tags: ['roadmap', 'q4'],
        estimatedHours: 6,
        actualHours: 4,
        title: 'Finalize Q4 Product Roadmap',
        description:
          'Align engineering milestones, API rate limits, and release checklist for stakeholders.',
        priority: 'High',
        status: 'In Progress',
        dueDate: offsetUTCDate(1),
        subtasks: [
          { title: 'Audit MongoDB compound indexes', completed: true },
          { title: 'Verify JWT auth & rate limiter', completed: true },
          { title: 'Sign off QA regression checklist', completed: false },
        ],
      },
      {
        user: user._id,
        assignee: user._id,
        category: 'Engineering',
        tags: ['architecture', 'slides'],
        estimatedHours: 4,
        actualHours: 1.5,
        title: 'Prepare Client Architecture Deck',
        description:
          'Highlight MVC backend structure, bcrypt security, and real-time analytics pipeline.',
        priority: 'High',
        status: 'Pending',
        dueDate: offsetUTCDate(-1),
        subtasks: [
          { title: 'Export CSV sprint summary', completed: true },
          { title: 'Capture desktop & mobile screenshots', completed: false },
        ],
      },
      {
        user: user._id,
        assignee: user._id,
        category: 'Engineering',
        tags: ['validation', 'api'],
        estimatedHours: 3,
        actualHours: 2,
        title: 'Review API Error Handling & Validation',
        description:
          'Ensure CastError, ValidationError, and 409 duplicate key responses stay uniform.',
        priority: 'Medium',
        status: 'In Progress',
        dueDate: offsetUTCDate(2),
        subtasks: [
          { title: 'Test invalid ObjectId handling', completed: true },
          { title: 'Verify 429 rate-limit JSON payload', completed: false },
        ],
      },
      {
        user: user._id,
        assignee: user._id,
        category: 'Design',
        tags: ['ui', 'tokens'],
        estimatedHours: 5,
        actualHours: 5,
        title: 'Ship Obsidian Bento Design System',
        description:
          'Standardize Electric Mint, Amber, and Coral tokens across Kanban, Calendar, and Charts.',
        priority: 'Medium',
        status: 'Completed',
        dueDate: offsetUTCDate(-2),
        subtasks: [
          { title: 'Configure dark scrollbars & modals', completed: true },
          { title: 'Verify mobile drawer breakpoints', completed: true },
        ],
      },
      {
        user: user._id,
        assignee: user._id,
        category: 'Operations',
        tags: ['sprint'],
        estimatedHours: 1.5,
        actualHours: 0,
        title: 'Schedule Weekly Sprint Retrospective',
        description:
          'Review completed tasks and plan upcoming deliverables for next week.',
        priority: 'Low',
        status: 'Pending',
        dueDate: offsetUTCDate(4),
      },
      {
        user: user._id,
        assignee: user._id,
        category: 'Engineering',
        tags: ['postman', 'docs'],
        estimatedHours: 2,
        actualHours: 2,
        title: 'Publish Postman v2.1 Test Collection',
        description:
          'Document Health, Auth, Tasks CRUD, Analytics, Profile, and Negative test assertions.',
        priority: 'Low',
        status: 'Completed',
        dueDate: offsetUTCDate(-3),
      },
    ]);
  }

  const token = generateToken(user._id);

  res.status(200).json({
    success: true,
    token,
    user: serializeUser(user),
  });
});

export {
  registerUser,
  loginUser,
  getMe,
  forgotPassword,
  resetPassword,
  sendVerification,
  verifyEmail,
  demoLogin,
  serializeUser,
};

import crypto from 'node:crypto';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import generateToken from '../utils/generateToken.js';

/**
 * @desc    Register a new user account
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
  });

  const token = generateToken(user._id);

  res.status(201).json({
    success: true,
    token,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar || '',
      createdAt: user.createdAt,
    },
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

  const token = generateToken(user._id);

  res.status(200).json({
    success: true,
    token,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar || '',
      createdAt: user.createdAt,
    },
  });
});

/**
 * @desc    Get current authenticated user profile
 * @route   GET /api/auth/me
 * @access  Private
 */
const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user,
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

  const payload = {
    success: true,
    message: 'Reset code generated',
  };

  if (process.env.NODE_ENV !== 'production') {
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

export { registerUser, loginUser, getMe, forgotPassword, resetPassword };

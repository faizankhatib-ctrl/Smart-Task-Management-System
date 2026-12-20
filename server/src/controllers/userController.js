import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { serializeUser } from './authController.js';

/**
 * @desc    Get authenticated user's profile
 * @route   GET /api/users/profile
 * @access  Private
 */
const getProfile = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: serializeUser(req.user),
  });
});

/**
 * @desc    Update authenticated user's profile, avatar, and notification preferences
 * @route   PUT /api/users/profile
 * @access  Private
 */
const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const nextName =
    req.body.name !== undefined ? req.body.name.trim() : user.name;
  const nextEmail =
    req.body.email !== undefined
      ? req.body.email.trim().toLowerCase()
      : user.email;

  if (nextEmail !== user.email) {
    const emailInUse = await User.findOne({
      email: nextEmail,
      _id: { $ne: req.user._id },
    });
    if (emailInUse) {
      throw new ApiError(409, 'Email is already in use');
    }
    user.email = nextEmail;
    user.isEmailVerified = false;
  }

  user.name = nextName;

  if (req.body.avatar !== undefined) {
    const avatarVal = String(req.body.avatar || '');
    if (avatarVal !== '' && !avatarVal.startsWith('data:image/')) {
      throw new ApiError(400, 'Avatar must be a valid image data URL');
    }
    user.avatar = avatarVal;
  }

  if (req.body.preferences && typeof req.body.preferences === 'object') {
    const currentPrefs = user.preferences || {};
    user.preferences = {
      emailNotifications:
        req.body.preferences.emailNotifications !== undefined
          ? Boolean(req.body.preferences.emailNotifications)
          : currentPrefs.emailNotifications ?? true,
      deadlineReminders:
        req.body.preferences.deadlineReminders !== undefined
          ? Boolean(req.body.preferences.deadlineReminders)
          : currentPrefs.deadlineReminders ?? true,
      assignmentAlerts:
        req.body.preferences.assignmentAlerts !== undefined
          ? Boolean(req.body.preferences.assignmentAlerts)
          : currentPrefs.assignmentAlerts ?? true,
    };
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    user: serializeUser(user),
  });
});

/**
 * @desc    Change authenticated user's password
 * @route   PUT /api/users/password
 * @access  Private
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const isCurrentValid = await user.matchPassword(currentPassword);
  if (!isCurrentValid) {
    throw new ApiError(401, 'Current password is incorrect');
  }

  const isSamePassword = await user.matchPassword(newPassword);
  if (isSamePassword) {
    throw new ApiError(
      400,
      'New password must be different from your current password'
    );
  }

  user.password = newPassword;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Password updated successfully',
  });
});

export { getProfile, updateProfile, changePassword };

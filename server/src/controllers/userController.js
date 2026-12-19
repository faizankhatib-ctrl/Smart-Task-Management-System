import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * @desc    Get authenticated user's profile
 * @route   GET /api/users/profile
 * @access  Private
 */
const getProfile = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user,
  });
});

/**
 * @desc    Update authenticated user's name and email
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
  }

  user.name = nextName;

  if (req.body.avatar !== undefined) {
    const avatarVal = String(req.body.avatar || '');
    if (avatarVal !== '' && !avatarVal.startsWith('data:image/')) {
      throw new ApiError(400, 'Avatar must be a valid image data URL');
    }
    user.avatar = avatarVal;
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar || '',
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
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

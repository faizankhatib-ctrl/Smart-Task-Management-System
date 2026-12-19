import express from 'express';
import {
  getProfile,
  updateProfile,
  changePassword,
} from '../controllers/userController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const updateProfileValidation = validateBody({
  name: {
    label: 'Name',
    required: false,
    type: 'string',
    minLength: 2,
    maxLength: 60,
  },
  email: {
    label: 'Email',
    required: false,
    type: 'string',
    pattern: EMAIL_REGEX,
    message: 'Please provide a valid email address',
  },
  avatar: {
    label: 'Avatar',
    required: false,
    type: 'string',
  },
});

const changePasswordValidation = validateBody({
  currentPassword: {
    label: 'Current password',
    required: true,
    type: 'string',
  },
  newPassword: {
    label: 'New password',
    required: true,
    type: 'string',
    minLength: 6,
  },
});

router.use(protect);

router
  .route('/profile')
  .get(getProfile)
  .put(updateProfileValidation, updateProfile);

router.put('/password', changePasswordValidation, changePassword);

export default router;

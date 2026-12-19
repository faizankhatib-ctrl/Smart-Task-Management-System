import express from 'express';
import {
  registerUser,
  loginUser,
  getMe,
  forgotPassword,
  resetPassword,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const registerValidation = validateBody({
  name: {
    label: 'Name',
    required: true,
    type: 'string',
    minLength: 2,
    maxLength: 60,
  },
  email: {
    label: 'Email',
    required: true,
    type: 'string',
    pattern: EMAIL_REGEX,
    message: 'Please provide a valid email address',
  },
  password: {
    label: 'Password',
    required: true,
    type: 'string',
    minLength: 6,
  },
});

const loginValidation = validateBody({
  email: {
    label: 'Email',
    required: true,
    type: 'string',
    pattern: EMAIL_REGEX,
    message: 'Please provide a valid email address',
  },
  password: {
    label: 'Password',
    required: true,
    type: 'string',
  },
});

const forgotPasswordValidation = validateBody({
  email: {
    label: 'Email',
    required: true,
    type: 'string',
    pattern: EMAIL_REGEX,
    message: 'Please provide a valid email address',
  },
});

const resetPasswordValidation = validateBody({
  email: {
    label: 'Email',
    required: true,
    type: 'string',
    pattern: EMAIL_REGEX,
    message: 'Please provide a valid email address',
  },
  code: {
    label: 'Reset code',
    required: true,
    type: 'string',
    pattern: /^\d{6}$/,
    message: 'Reset code must be a 6-digit number',
  },
  newPassword: {
    label: 'New password',
    required: true,
    type: 'string',
    minLength: 6,
  },
});

router.post('/register', registerValidation, registerUser);
router.post('/login', loginValidation, loginUser);
router.get('/me', protect, getMe);
router.post('/forgot-password', forgotPasswordValidation, forgotPassword);
router.post('/reset-password', resetPasswordValidation, resetPassword);

export default router;

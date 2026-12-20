import express from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  registerUser,
  loginUser,
  getMe,
  forgotPassword,
  resetPassword,
  sendVerification,
  verifyEmail,
  demoLogin,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message:
        'Too many authentication attempts from this IP. Please try again in 15 minutes.',
    });
  },
});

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

const verifyEmailValidation = validateBody({
  code: {
    label: 'Verification code',
    required: true,
    type: 'string',
    pattern: /^\d{6}$/,
    message: 'Verification code must be a 6-digit number',
  },
});

router.post('/register', registerValidation, registerUser);
router.post('/login', authLimiter, loginValidation, loginUser);
router.post('/demo-login', demoLogin);
router.get('/me', protect, getMe);
router.post(
  '/forgot-password',
  authLimiter,
  forgotPasswordValidation,
  forgotPassword
);
router.post('/reset-password', resetPasswordValidation, resetPassword);
router.post('/send-verification', protect, sendVerification);
router.post('/verify-email', protect, verifyEmailValidation, verifyEmail);

export default router;

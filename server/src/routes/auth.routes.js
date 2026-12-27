import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  forgotPassword,
  getMe,
  login,
  resetPassword,
  signup,
  updateMe,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { isNonEmptyString, isValidEmail, validate } from '../middleware/validate.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Try again later.' } },
});

const validateSignup = validate((req) => {
  const errors = [];
  if (!isNonEmptyString(req.body?.name) || req.body.name.trim().length < 2) {
    errors.push('Name must be at least 2 characters');
  }
  if (!isValidEmail(req.body?.email)) {
    errors.push('A valid email is required');
  }
  if (typeof req.body?.password !== 'string' || req.body.password.length < 6) {
    errors.push('Password must be at least 6 characters');
  }
  return errors;
});

const validateLogin = validate((req) => {
  const errors = [];
  if (!isValidEmail(req.body?.email)) {
    errors.push('A valid email is required');
  }
  if (!isNonEmptyString(req.body?.password)) {
    errors.push('Password is required');
  }
  return errors;
});

const validateForgotPassword = validate((req) => {
  if (!isValidEmail(req.body?.email)) {
    return ['A valid email is required'];
  }
  return [];
});

const validateResetPassword = validate((req) => {
  const errors = [];
  if (!isNonEmptyString(req.body?.token)) {
    errors.push('Reset token is required');
  }
  if (typeof req.body?.password !== 'string' || req.body.password.length < 6) {
    errors.push('New password must be at least 6 characters');
  }
  return errors;
});

const validateProfileUpdate = validate((req) => {
  const errors = [];
  if (req.body?.name !== undefined && (!isNonEmptyString(req.body.name) || req.body.name.trim().length < 2)) {
    errors.push('Name must be at least 2 characters');
  }
  if (req.body?.avatar !== undefined && typeof req.body.avatar !== 'string') {
    errors.push('Avatar must be a string URL');
  }
  return errors;
});

router.post('/signup', authLimiter, validateSignup, signup);
router.post('/login', authLimiter, validateLogin, login);
router.post('/forgot-password', authLimiter, validateForgotPassword, forgotPassword);
router.post('/reset-password', authLimiter, validateResetPassword, resetPassword);
router.get('/me', authenticate, getMe);
router.patch('/me', authenticate, validateProfileUpdate, updateMe);

export default router;

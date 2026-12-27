import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { ApiError } from '../utils/ApiError.js';
import { sendPasswordResetEmail } from './email.service.js';

const SALT_ROUNDS = 10;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

const signAccessToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

const formatAuthUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  avatar: user.avatar || '',
});

const hashResetToken = (rawToken) =>
  crypto.createHash('sha256').update(rawToken).digest('hex');

export const signupUser = async ({ name, email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists', 'EMAIL_IN_USE');
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  // Never trust client-supplied roles: self-registration always creates a 'fan'.
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role: 'fan',
  });

  await ActivityLog.create({
    userId: user._id,
    action: 'USER_SIGNUP',
    metadata: { email: user.email },
  });

  const token = signAccessToken(user);
  return {
    token,
    user: formatAuthUser(user),
  };
};

export const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (user.isBanned) {
    throw new ApiError(403, 'Your account has been suspended', 'USER_BANNED');
  }

  await ActivityLog.create({
    userId: user._id,
    action: 'USER_LOGIN',
    metadata: { role: user.role },
  });

  const token = signAccessToken(user);
  return {
    token,
    user: formatAuthUser(user),
  };
};

export const updateUserProfile = async (userId, { name, avatar }) => {
  const updates = {};
  if (typeof name === 'string' && name.trim().length >= 2) {
    updates.name = name.trim();
  }
  if (typeof avatar === 'string') {
    const trimmed = avatar.trim();
    if (trimmed !== '' && !/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
      throw new ApiError(400, 'Avatar must be an http(s) URL or relative preset path', 'INVALID_AVATAR');
    }
    updates.avatar = trimmed;
  }

  const user = await User.findByIdAndUpdate(userId, { $set: updates }, { new: true, runValidators: true });
  if (!user) {
    throw new ApiError(404, 'User not found', 'NOT_FOUND');
  }

  return formatAuthUser(user);
};

export const requestPasswordReset = async (email) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  // Return uniform response regardless of account existence to prevent user enumeration
  const genericResponse = {
    message: 'If an account exists for that email, a password reset link has been sent.',
  };

  if (!user) {
    return genericResponse;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(rawToken);

  user.resetPasswordTokenHash = tokenHash;
  user.resetPasswordExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  await user.save();

  const baseUrl = env.clientUrl.replace(/\/$/, '');
  const resetUrl = `${baseUrl}/reset-password?token=${rawToken}`;

  await sendPasswordResetEmail({
    to: user.email,
    name: user.name,
    resetUrl,
  });

  await ActivityLog.create({
    userId: user._id,
    action: 'PASSWORD_RESET_REQUESTED',
  });

  return genericResponse;
};

export const resetPasswordWithToken = async ({ token, password }) => {
  const tokenHash = hashResetToken(token.trim());

  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

  if (!user) {
    throw new ApiError(400, 'Invalid or expired password reset token', 'INVALID_RESET_TOKEN');
  }

  user.password = await bcrypt.hash(password, SALT_ROUNDS);
  user.resetPasswordTokenHash = null;
  user.resetPasswordExpiresAt = null;
  await user.save();

  await ActivityLog.create({
    userId: user._id,
    action: 'PASSWORD_RESET_COMPLETED',
  });

  return { message: 'Password has been reset successfully. You may now log in.' };
};

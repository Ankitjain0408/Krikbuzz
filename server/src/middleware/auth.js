import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

const extractBearerToken = (req) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
};

/**
 * Requires a valid JWT Bearer token and loads the active user from MongoDB.
 */
export const authenticate = async (req, _res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new ApiError(401, 'Authentication token required', 'UNAUTHORIZED');
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch {
      throw new ApiError(401, 'Invalid or expired authentication token', 'INVALID_TOKEN');
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      throw new ApiError(401, 'User account no longer exists', 'UNAUTHORIZED');
    }
    if (user.isBanned) {
      throw new ApiError(403, 'Account is suspended by an administrator', 'USER_BANNED');
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
};

/**
 * Enforces role-based access control using backend-verified user roles.
 */
export const requireRole = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required', 'UNAUTHORIZED'));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(new ApiError(403, 'Insufficient permissions for this action', 'FORBIDDEN'));
  }
  return next();
};

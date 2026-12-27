import { ApiError } from '../utils/ApiError.js';

/**
 * Wraps a validator function `(req) => string[]` into Express middleware.
 */
export const validate = (validatorFn) => (req, _res, next) => {
  const errors = validatorFn(req);
  if (errors && errors.length > 0) {
    return next(new ApiError(400, errors[0], 'VALIDATION_ERROR', errors));
  }
  return next();
};

export const isNonEmptyString = (val) => typeof val === 'string' && val.trim().length > 0;
export const isValidEmail = (val) =>
  typeof val === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

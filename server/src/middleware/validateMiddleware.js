import mongoose from 'mongoose';
import ApiError from '../utils/ApiError.js';

/**
 * Validates req.body against a lightweight declarative rule object.
 * Rule keys support: required, type, minLength, maxLength, pattern, enum, label, message, custom.
 */
const validateBody = (schema) => (req, _res, next) => {
  const body = req.body || {};
  const errors = [];

  for (const [field, rules] of Object.entries(schema)) {
    const label = rules.label || field;
    const rawValue = body[field];
    const isEmpty =
      rawValue === undefined ||
      rawValue === null ||
      (typeof rawValue === 'string' && rawValue.trim() === '');

    if (rules.required && isEmpty) {
      errors.push({
        field,
        message: rules.requiredMessage || `${label} is required`,
      });
      continue;
    }

    if (isEmpty) {
      continue;
    }

    if (rules.type === 'string' && typeof rawValue !== 'string') {
      errors.push({ field, message: `${label} must be a string` });
      continue;
    }

    if (rules.type === 'date') {
      const parsed = new Date(rawValue);
      if (Number.isNaN(parsed.getTime())) {
        errors.push({ field, message: `${label} must be a valid date` });
        continue;
      }
    }

    if (rules.type === 'number') {
      const num = Number(rawValue);
      if (typeof rawValue === 'boolean' || Number.isNaN(num) || !Number.isFinite(num)) {
        errors.push({ field, message: `${label} must be a valid number` });
        continue;
      }
      if (rules.min !== undefined && num < rules.min) {
        errors.push({ field, message: `${label} must be at least ${rules.min}` });
      }
      if (rules.max !== undefined && num > rules.max) {
        errors.push({ field, message: `${label} must be at most ${rules.max}` });
      }
    }

    if (typeof rawValue === 'string') {
      const trimmed = rawValue.trim();

      if (rules.minLength && trimmed.length < rules.minLength) {
        errors.push({
          field,
          message: `${label} must be at least ${rules.minLength} characters`,
        });
      }

      if (rules.maxLength && trimmed.length > rules.maxLength) {
        errors.push({
          field,
          message: `${label} must be at most ${rules.maxLength} characters`,
        });
      }

      if (rules.pattern && !rules.pattern.test(trimmed)) {
        errors.push({
          field,
          message: rules.message || `${label} has an invalid format`,
        });
      }
    }

    if (rules.enum && !rules.enum.includes(rawValue)) {
      errors.push({
        field,
        message: `${label} must be one of: ${rules.enum.join(', ')}`,
      });
    }

    if (typeof rules.custom === 'function') {
      const customError = rules.custom(rawValue, body);
      if (customError) {
        errors.push({ field, message: customError });
      }
    }
  }

  if (errors.length > 0) {
    return next(new ApiError(400, errors[0].message, errors));
  }

  return next();
};

/**
 * Validates that a URL parameter is a valid MongoDB ObjectId.
 */
const validateObjectId =
  (paramName = 'id') =>
  (req, _res, next) => {
    const value = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(value)) {
      return next(new ApiError(400, `Invalid ${paramName} parameter`));
    }
    return next();
  };

export { validateBody, validateObjectId };

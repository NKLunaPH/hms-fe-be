const { AppError } = require('./error.middleware');
const { isValidIsoDate } = require('../utils/dateRange');

/**
 * Validates req[source] against a declarative field rule map.
 * Rule keys: required, type ('string'|'number'|'boolean'|'array'|'date'|'email'), min, max, enum, items
 */
function validate(rules, source = 'body') {
  return (req, _res, next) => {
    const target = req[source] || {};
    const errors = [];

    for (const [field, rule] of Object.entries(rules)) {
      const value = target[field];
      const isMissing = value === undefined || value === null || value === '';

      if (rule.required && isMissing) {
        errors.push({ field, message: `${field} is required.` });
        continue;
      }

      if (isMissing) {
        continue;
      }

      if (rule.type === 'string' && typeof value !== 'string') {
        errors.push({ field, message: `${field} must be a string.` });
        continue;
      }

      if (rule.type === 'number') {
        const num = Number(value);
        if (!Number.isFinite(num)) {
          errors.push({ field, message: `${field} must be a valid number.` });
          continue;
        }
        if (rule.min !== undefined && num < rule.min) {
          errors.push({ field, message: `${field} must be at least ${rule.min}.` });
        }
        if (rule.max !== undefined && num > rule.max) {
          errors.push({ field, message: `${field} must be at most ${rule.max}.` });
        }
      }

      if (rule.type === 'boolean' && typeof value !== 'boolean') {
        errors.push({ field, message: `${field} must be a boolean.` });
        continue;
      }

      if (rule.type === 'array') {
        if (!Array.isArray(value)) {
          errors.push({ field, message: `${field} must be an array.` });
          continue;
        }
        if (rule.min !== undefined && value.length < rule.min) {
          errors.push({ field, message: `${field} must contain at least ${rule.min} item(s).` });
        }
      }

      if (rule.type === 'date' && !isValidIsoDate(value)) {
        errors.push({ field, message: `${field} must be a valid YYYY-MM-DD date.` });
        continue;
      }

      if (rule.type === 'email' && (typeof value !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
        errors.push({ field, message: `${field} must be a valid email address.` });
        continue;
      }

      if (rule.enum && !rule.enum.includes(value)) {
        errors.push({
          field,
          message: `${field} must be one of: ${rule.enum.join(', ')}.`,
        });
      }
    }

    if (errors.length > 0) {
      return next(new AppError(400, 'VALIDATION_ERROR', errors[0].message, errors));
    }

    return next();
  };
}

module.exports = { validate };

const express = require('express');
const { ALL_ROLES, ROLES } = require('../../config/constants');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireRoles } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const { createRateLimiter } = require('../../middleware/rateLimit.middleware');
const env = require('../../config/env');
const controller = require('./auth.controller');

const router = express.Router();

const authLimiter = createRateLimiter({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.authMax,
  keyPrefix: 'auth',
});

router.post(
  '/login',
  authLimiter,
  validate({
    username: { required: true, type: 'string' },
    password: { required: true, type: 'string' },
  }),
  controller.login,
);

router.get('/me', authenticate, controller.me);

router.post(
  '/register',
  authenticate,
  requireRoles(ROLES.ADMIN),
  validate({
    username: { required: true, type: 'string' },
    password: { required: true, type: 'string' },
    fullName: { required: true, type: 'string' },
    email: { required: true, type: 'email' },
    role: { required: true, enum: ALL_ROLES },
    department: { required: true, type: 'string' },
  }),
  controller.register,
);

module.exports = router;

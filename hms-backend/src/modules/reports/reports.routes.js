const express = require('express');
const { ROLES } = require('../../config/constants');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireRoles } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const controller = require('./reports.controller');

const router = express.Router();
router.use(authenticate);

router.get(
  '/dashboard',
  requireRoles(ROLES.ADMIN, ROLES.FRONT_DESK, ROLES.ACCOUNTANT),
  controller.dashboard,
);

router.get(
  '/occupancy',
  requireRoles(ROLES.ADMIN, ROLES.ACCOUNTANT),
  validate(
    {
      startDate: { type: 'date' },
      endDate: { type: 'date' },
    },
    'query',
  ),
  controller.occupancy,
);

router.get(
  '/revenue',
  requireRoles(ROLES.ADMIN, ROLES.ACCOUNTANT),
  validate(
    {
      startDate: { type: 'date' },
      endDate: { type: 'date' },
    },
    'query',
  ),
  controller.revenue,
);

module.exports = router;

const express = require('express');
const {
  HOUSEKEEPING_STATUS,
  MAINTENANCE_STATUS,
  PRIORITY,
  ROLES,
} = require('../../config/constants');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireRoles } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const controller = require('./housekeeping.controller');

const router = express.Router();
router.use(authenticate);
router.use(requireRoles(ROLES.ADMIN, ROLES.FRONT_DESK, ROLES.HOUSEKEEPING));

router.get('/tasks', controller.listTasks);
router.post(
  '/tasks',
  validate({
    roomId: { required: true, type: 'string' },
    taskType: {
      required: true,
      enum: ['CheckoutClean', 'StayoverClean', 'DeepClean', 'Turndown'],
    },
    priority: { enum: Object.values(PRIORITY) },
  }),
  controller.createTask,
);
router.patch(
  '/tasks/:id',
  validate({
    status: { enum: Object.values(HOUSEKEEPING_STATUS) },
  }),
  controller.updateTask,
);

router.get('/maintenance', requireRoles(ROLES.ADMIN, ROLES.HOUSEKEEPING), controller.listMaintenance);
router.post(
  '/maintenance',
  requireRoles(ROLES.ADMIN, ROLES.HOUSEKEEPING),
  validate({
    roomId: { required: true, type: 'string' },
    title: { required: true, type: 'string' },
    category: {
      required: true,
      enum: ['Plumbing', 'Electrical', 'HVAC', 'Furniture', 'Appliance', 'Other'],
    },
    description: { required: true, type: 'string' },
  }),
  controller.createMaintenance,
);
router.patch(
  '/maintenance/:id',
  requireRoles(ROLES.ADMIN, ROLES.HOUSEKEEPING),
  validate({
    status: { enum: Object.values(MAINTENANCE_STATUS) },
  }),
  controller.updateMaintenance,
);

module.exports = router;

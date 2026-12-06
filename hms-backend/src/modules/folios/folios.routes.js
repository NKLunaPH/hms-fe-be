const express = require('express');
const { CHARGE_CATEGORIES, PAYMENT_METHODS, ROLES } = require('../../config/constants');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireRoles } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const controller = require('./folios.controller');

const router = express.Router();
router.use(authenticate);
router.use(requireRoles(ROLES.ADMIN, ROLES.FRONT_DESK, ROLES.ACCOUNTANT));

router.get('/', controller.list);
router.get('/:id', controller.getById);

router.post(
  '/:id/charges',
  validate({
    category: { required: true, enum: CHARGE_CATEGORIES },
    description: { required: true, type: 'string' },
    quantity: { required: true, type: 'number', min: 1 },
    unitPrice: { required: true, type: 'number', min: 0.01 },
  }),
  controller.addCharge,
);

router.post('/:id/charges/:chargeId/void', controller.voidCharge);

router.post(
  '/:id/payments',
  validate({
    method: { required: true, enum: Object.values(PAYMENT_METHODS) },
    amount: { required: true, type: 'number', min: 0.01 },
  }),
  controller.recordPayment,
);

module.exports = router;

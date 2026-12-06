const express = require('express');
const { ROLES } = require('../../config/constants');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireRoles } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const controller = require('./pos.controller');

const router = express.Router();
router.use(authenticate);
router.use(requireRoles(ROLES.ADMIN, ROLES.POS_CASHIER, ROLES.FRONT_DESK));

const menuRules = {
  sku: { required: true, type: 'string' },
  name: { required: true, type: 'string' },
  category: {
    required: true,
    enum: ['Breakfast', 'Mains', 'Beverages', 'Coffee & Pastry', 'Desserts', 'Minibar'],
  },
  price: { required: true, type: 'number', min: 0 },
};

router.get('/menu', controller.listMenu);
router.post('/menu', requireRoles(ROLES.ADMIN, ROLES.POS_CASHIER), validate(menuRules), controller.createMenu);
router.put('/menu/:id', requireRoles(ROLES.ADMIN, ROLES.POS_CASHIER), validate(menuRules), controller.updateMenu);
router.delete('/menu/:id', requireRoles(ROLES.ADMIN, ROLES.POS_CASHIER), controller.deleteMenu);

router.get('/orders', controller.listOrders);
router.post(
  '/orders',
  validate({
    outlet: { required: true, enum: ['Aurelia Café', 'Skyline Lounge', 'Room Service'] },
    items: { required: true, type: 'array', min: 1 },
    settlementType: { required: true, enum: ['DirectPay', 'ChargeToRoom'] },
  }),
  controller.createOrder,
);

module.exports = router;

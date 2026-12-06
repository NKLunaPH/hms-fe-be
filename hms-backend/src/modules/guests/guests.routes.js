const express = require('express');
const { ID_TYPES, ROLES, VIP_TIERS } = require('../../config/constants');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireRoles } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const controller = require('./guests.controller');

const router = express.Router();
router.use(authenticate);
router.use(requireRoles(ROLES.ADMIN, ROLES.FRONT_DESK));

const guestRules = {
  firstName: { required: true, type: 'string' },
  lastName: { required: true, type: 'string' },
  email: { required: true, type: 'email' },
  phone: { required: true, type: 'string' },
  idType: { enum: ID_TYPES },
  idNumber: { required: true, type: 'string' },
  vipTier: { enum: VIP_TIERS },
};

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', validate(guestRules), controller.create);
router.put('/:id', validate(guestRules), controller.update);

module.exports = router;

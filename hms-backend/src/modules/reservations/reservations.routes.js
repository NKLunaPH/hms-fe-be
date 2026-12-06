const express = require('express');
const { BOOKING_SOURCES, ROLES } = require('../../config/constants');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireRoles } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const controller = require('./reservations.controller');

const router = express.Router();
router.use(authenticate);
router.use(requireRoles(ROLES.ADMIN, ROLES.FRONT_DESK, ROLES.ACCOUNTANT));

router.get('/', controller.list);
router.get('/:id', controller.getById);

router.post(
  '/',
  requireRoles(ROLES.ADMIN, ROLES.FRONT_DESK),
  validate({
    guestId: { required: true, type: 'string' },
    roomId: { required: true, type: 'string' },
    checkInDate: { required: true, type: 'date' },
    checkOutDate: { required: true, type: 'date' },
    adults: { required: true, type: 'number', min: 1 },
    source: { enum: BOOKING_SOURCES },
  }),
  controller.create,
);

router.post('/:id/check-in', requireRoles(ROLES.ADMIN, ROLES.FRONT_DESK), controller.checkIn);
router.post('/:id/check-out', requireRoles(ROLES.ADMIN, ROLES.FRONT_DESK), controller.checkOut);
router.post('/:id/cancel', requireRoles(ROLES.ADMIN, ROLES.FRONT_DESK), controller.cancel);
router.post(
  '/:id/room-move',
  requireRoles(ROLES.ADMIN, ROLES.FRONT_DESK),
  validate({
    newRoomId: { required: true, type: 'string' },
    reason: { required: true, type: 'string' },
  }),
  controller.moveRoom,
);

module.exports = router;

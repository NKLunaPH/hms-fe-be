const express = require('express');
const { ROLES, ROOM_STATUS } = require('../../config/constants');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireRoles } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const controller = require('./rooms.controller');

const roomTypesRouter = express.Router();
roomTypesRouter.use(authenticate);

roomTypesRouter.get('/', controller.listRoomTypes);
roomTypesRouter.post(
  '/',
  requireRoles(ROLES.ADMIN),
  validate({
    code: { required: true, type: 'string' },
    name: { required: true, type: 'string' },
    baseRate: { required: true, type: 'number', min: 0 },
    maxOccupancy: { required: true, type: 'number', min: 1 },
    bedConfiguration: { required: true, type: 'string' },
    areaSqm: { required: true, type: 'number', min: 1 },
  }),
  controller.createRoomType,
);
roomTypesRouter.put(
  '/:id',
  requireRoles(ROLES.ADMIN),
  validate({
    code: { required: true, type: 'string' },
    name: { required: true, type: 'string' },
    baseRate: { required: true, type: 'number', min: 0 },
    maxOccupancy: { required: true, type: 'number', min: 1 },
    bedConfiguration: { required: true, type: 'string' },
    areaSqm: { required: true, type: 'number', min: 1 },
  }),
  controller.updateRoomType,
);
roomTypesRouter.delete('/:id', requireRoles(ROLES.ADMIN), controller.deleteRoomType);

const roomsRouter = express.Router();
roomsRouter.use(authenticate);

roomsRouter.get('/', controller.listRooms);
roomsRouter.get(
  '/available',
  validate(
    {
      checkInDate: { required: true, type: 'date' },
      checkOutDate: { required: true, type: 'date' },
    },
    'query',
  ),
  controller.getAvailableRooms,
);
roomsRouter.post(
  '/',
  requireRoles(ROLES.ADMIN),
  validate({
    roomNumber: { required: true, type: 'string' },
    floor: { required: true, type: 'number', min: 1 },
    roomTypeId: { required: true, type: 'string' },
  }),
  controller.createRoom,
);
roomsRouter.put('/:id', requireRoles(ROLES.ADMIN), controller.updateRoom);
roomsRouter.patch(
  '/:id/status',
  requireRoles(ROLES.ADMIN, ROLES.FRONT_DESK, ROLES.HOUSEKEEPING),
  validate({
    status: { required: true, enum: Object.values(ROOM_STATUS) },
  }),
  controller.updateRoomStatus,
);
roomsRouter.delete('/:id', requireRoles(ROLES.ADMIN), controller.deleteRoom);

module.exports = {
  roomTypesRouter,
  roomsRouter,
};

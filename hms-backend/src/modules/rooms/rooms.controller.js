const roomsService = require('./rooms.service');

async function listRoomTypes(_req, res) {
  const list = await roomsService.listRoomTypes();
  res.json(list);
}

async function createRoomType(req, res) {
  const created = await roomsService.createRoomType(req.body);
  res.status(201).json(created);
}

async function updateRoomType(req, res) {
  const updated = await roomsService.updateRoomType(req.params.id, req.body);
  res.json(updated);
}

async function deleteRoomType(req, res) {
  const result = await roomsService.deleteRoomType(req.params.id);
  res.json(result);
}

async function listRooms(req, res) {
  const list = await roomsService.listRooms(req.query);
  res.json(list);
}

async function getAvailableRooms(req, res) {
  const list = await roomsService.findAvailableRooms(req.query);
  res.json(list);
}

async function createRoom(req, res) {
  const created = await roomsService.createRoom(req.body);
  res.status(201).json(created);
}

async function updateRoom(req, res) {
  const updated = await roomsService.updateRoom(req.params.id, req.body);
  res.json(updated);
}

async function updateRoomStatus(req, res) {
  const updated = await roomsService.updateRoomStatus(req.params.id, req.body);
  res.json(updated);
}

async function deleteRoom(req, res) {
  const result = await roomsService.deleteRoom(req.params.id);
  res.json(result);
}

module.exports = {
  listRoomTypes,
  createRoomType,
  updateRoomType,
  deleteRoomType,
  listRooms,
  getAvailableRooms,
  createRoom,
  updateRoom,
  updateRoomStatus,
  deleteRoom,
};

const reservationsService = require('./reservations.service');

async function list(req, res) {
  const list = await reservationsService.listReservations(req.query);
  res.json(list);
}

async function getById(req, res) {
  const reservation = await reservationsService.getReservationById(req.params.id);
  res.json(reservation);
}

async function create(req, res) {
  const created = await reservationsService.createReservation(req.body, req.user.fullName);
  res.status(201).json(created);
}

async function checkIn(req, res) {
  const updated = await reservationsService.checkIn(req.params.id);
  res.json(updated);
}

async function checkOut(req, res) {
  const updated = await reservationsService.checkOut(req.params.id);
  res.json(updated);
}

async function cancel(req, res) {
  const updated = await reservationsService.cancelReservation(req.params.id);
  res.json(updated);
}

async function moveRoom(req, res) {
  const updated = await reservationsService.moveRoom(req.params.id, req.body);
  res.json(updated);
}

module.exports = {
  list,
  getById,
  create,
  checkIn,
  checkOut,
  cancel,
  moveRoom,
};

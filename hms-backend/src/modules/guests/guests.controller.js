const guestsService = require('./guests.service');

async function list(req, res) {
  const guests = await guestsService.listGuests(req.query.search);
  res.json(guests);
}

async function getById(req, res) {
  const guest = await guestsService.getGuestById(req.params.id);
  res.json(guest);
}

async function create(req, res) {
  const created = await guestsService.createGuest(req.body);
  res.status(201).json(created);
}

async function update(req, res) {
  const updated = await guestsService.updateGuest(req.params.id, req.body);
  res.json(updated);
}

module.exports = {
  list,
  getById,
  create,
  update,
};

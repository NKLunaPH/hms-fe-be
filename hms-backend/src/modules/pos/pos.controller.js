const posService = require('./pos.service');

async function listMenu(_req, res) {
  const items = await posService.listMenuItems();
  res.json(items);
}

async function createMenu(req, res) {
  const created = await posService.createMenuItem(req.body);
  res.status(201).json(created);
}

async function updateMenu(req, res) {
  const updated = await posService.updateMenuItem(req.params.id, req.body);
  res.json(updated);
}

async function deleteMenu(req, res) {
  const result = await posService.deleteMenuItem(req.params.id);
  res.json(result);
}

async function listOrders(_req, res) {
  const orders = await posService.listOrders();
  res.json(orders);
}

async function createOrder(req, res) {
  const created = await posService.createOrder(req.body, req.user.fullName);
  res.status(201).json(created);
}

module.exports = {
  listMenu,
  createMenu,
  updateMenu,
  deleteMenu,
  listOrders,
  createOrder,
};

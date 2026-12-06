const housekeepingService = require('./housekeeping.service');

async function listTasks(_req, res) {
  const tasks = await housekeepingService.listTasks();
  res.json(tasks);
}

async function createTask(req, res) {
  const created = await housekeepingService.createTask(req.body);
  res.status(201).json(created);
}

async function updateTask(req, res) {
  const updated = await housekeepingService.updateTask(req.params.id, req.body);
  res.json(updated);
}

async function listMaintenance(_req, res) {
  const tickets = await housekeepingService.listMaintenanceTickets();
  res.json(tickets);
}

async function createMaintenance(req, res) {
  const created = await housekeepingService.createMaintenanceTicket(req.body, req.user.fullName);
  res.status(201).json(created);
}

async function updateMaintenance(req, res) {
  const updated = await housekeepingService.updateMaintenanceTicket(req.params.id, req.body);
  res.json(updated);
}

module.exports = {
  listTasks,
  createTask,
  updateTask,
  listMaintenance,
  createMaintenance,
  updateMaintenance,
};

const reportsService = require('./reports.service');

async function dashboard(_req, res) {
  const summary = await reportsService.getDashboardSummary();
  res.json(summary);
}

async function occupancy(req, res) {
  const report = await reportsService.getOccupancyReport(req.query);
  res.json(report);
}

async function revenue(req, res) {
  const report = await reportsService.getRevenueReport(req.query);
  res.json(report);
}

module.exports = {
  dashboard,
  occupancy,
  revenue,
};

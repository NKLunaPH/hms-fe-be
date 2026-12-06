const foliosService = require('./folios.service');

async function list(req, res) {
  const folios = await foliosService.listFolios(req.query.status);
  res.json(folios);
}

async function getById(req, res) {
  const folio = await foliosService.getFolioById(req.params.id);
  res.json(folio);
}

async function addCharge(req, res) {
  const updated = await foliosService.addCharge(req.params.id, req.body, req.user.fullName);
  res.status(201).json(updated);
}

async function voidCharge(req, res) {
  const updated = await foliosService.voidCharge(
    req.params.id,
    req.params.chargeId,
    req.body?.reason,
  );
  res.json(updated);
}

async function recordPayment(req, res) {
  const updated = await foliosService.recordPayment(req.params.id, req.body, req.user.fullName);
  res.status(201).json(updated);
}

module.exports = {
  list,
  getById,
  addCharge,
  voidCharge,
  recordPayment,
};

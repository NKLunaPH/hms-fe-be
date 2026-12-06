const db = require('../../config/db');
const env = require('../../config/env');
const { FOLIO_STATUS } = require('../../config/constants');
const { AppError } = require('../../middleware/error.middleware');
const { withTransaction } = require('../../utils/transaction');

function roundMoney(value) {
  return Math.round(Number(value) * 100) / 100;
}

function mapChargeRow(row) {
  return {
    id: row.id,
    folioId: row.folio_id,
    date: row.charge_date ? new Date(row.charge_date).toISOString() : undefined,
    category: row.category,
    description: row.description,
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
    taxAmount: Number(row.tax_amount),
    serviceChargeAmount: Number(row.service_charge_amount),
    totalAmount: Number(row.total_amount),
    referenceId: row.reference_id || undefined,
    postedBy: row.posted_by,
    isVoided: Boolean(row.is_voided),
    voidReason: row.void_reason || undefined,
  };
}

function mapPaymentRow(row) {
  return {
    id: row.id,
    folioId: row.folio_id,
    date: row.payment_date ? new Date(row.payment_date).toISOString() : undefined,
    method: row.method,
    amount: Number(row.amount),
    referenceNumber: row.reference_number || undefined,
    receivedBy: row.received_by,
    notes: row.notes || undefined,
  };
}

function mapFolioRow(row, charges = [], payments = []) {
  return {
    id: row.id,
    folioNumber: row.folio_number,
    reservationId: row.reservation_id,
    confirmationCode: row.confirmation_code,
    guestId: row.guest_id,
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    guestPhone: row.guest_phone,
    roomId: row.room_id,
    roomNumber: row.room_number,
    checkInDate: row.check_in_date ? String(row.check_in_date).slice(0, 10) : undefined,
    checkOutDate: row.check_out_date ? String(row.check_out_date).slice(0, 10) : undefined,
    status: row.status,
    charges,
    payments,
    subtotalCharges: Number(row.subtotal_charges),
    totalTaxes: Number(row.total_taxes),
    totalServiceCharges: Number(row.total_service_charges),
    totalCharges: Number(row.total_charges),
    totalPayments: Number(row.total_payments),
    balanceDue: Number(row.balance_due),
    createdAt: row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : undefined,
    settledAt: row.settled_at ? new Date(row.settled_at).toISOString() : undefined,
  };
}

const FOLIO_BASE_SELECT = `
  SELECT
    f.*,
    res.confirmation_code, res.check_in_date, res.check_out_date,
    (g.first_name || ' ' || g.last_name) AS guest_name, g.email AS guest_email, g.phone AS guest_phone,
    r.room_number
  FROM folios f
  JOIN reservations res ON res.id = f.reservation_id
  JOIN guests g ON g.id = f.guest_id
  JOIN rooms r ON r.id = f.room_id
`;

async function hydrateFolio(client, folioRow) {
  const [chargesRes, paymentsRes] = await Promise.all([
    client.query(
      'SELECT * FROM folio_charges WHERE folio_id = $1 ORDER BY charge_date ASC, created_at ASC',
      [folioRow.id],
    ),
    client.query(
      'SELECT * FROM folio_payments WHERE folio_id = $1 ORDER BY payment_date ASC, created_at ASC',
      [folioRow.id],
    ),
  ]);

  return mapFolioRow(
    folioRow,
    chargesRes.rows.map(mapChargeRow),
    paymentsRes.rows.map(mapPaymentRow),
  );
}

async function recalculateFolioInTx(client, folioId) {
  const folioRes = await client.query('SELECT status, settled_at FROM folios WHERE id = $1 FOR UPDATE', [folioId]);
  if (folioRes.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Folio not found.');

  const chgAgg = await client.query(
    `SELECT
       COALESCE(SUM(quantity * unit_price), 0) AS subtotal,
       COALESCE(SUM(tax_amount), 0) AS taxes,
       COALESCE(SUM(service_charge_amount), 0) AS svc,
       COALESCE(SUM(total_amount), 0) AS total
     FROM folio_charges
     WHERE folio_id = $1 AND is_voided = FALSE`,
    [folioId],
  );

  const payAgg = await client.query(
    'SELECT COALESCE(SUM(amount), 0) AS paid FROM folio_payments WHERE folio_id = $1',
    [folioId],
  );

  const subtotal = roundMoney(chgAgg.rows[0].subtotal);
  const taxes = roundMoney(chgAgg.rows[0].taxes);
  const svc = roundMoney(chgAgg.rows[0].svc);
  const totalCharges = roundMoney(chgAgg.rows[0].total);
  const totalPayments = roundMoney(payAgg.rows[0].paid);
  const balanceDue = roundMoney(Math.max(0, totalCharges - totalPayments));

  const curStatus = folioRes.rows[0].status;
  const nextStatus =
    curStatus === FOLIO_STATUS.VOIDED
      ? FOLIO_STATUS.VOIDED
      : balanceDue <= 0.01 && totalCharges > 0
        ? FOLIO_STATUS.SETTLED
        : FOLIO_STATUS.OPEN;

  await client.query(
    `UPDATE folios
     SET subtotal_charges = $2, total_taxes = $3, total_service_charges = $4,
         total_charges = $5, total_payments = $6, balance_due = $7,
         status = $8,
         settled_at = CASE WHEN $8 = 'Settled' THEN COALESCE(settled_at, NOW()) ELSE NULL END,
         updated_at = NOW()
     WHERE id = $1`,
    [folioId, subtotal, taxes, svc, totalCharges, totalPayments, balanceDue, nextStatus],
  );
}

async function insertChargeInTx(client, folioId, payload, postedBy, referenceId = null) {
  const qty = Number(payload.quantity || 1);
  const unitPrice = Number(payload.unitPrice);
  const base = roundMoney(qty * unitPrice);
  const applyTaxes = payload.applyTaxes !== false;
  const svc = applyTaxes ? roundMoney(base * env.hotel.serviceChargeRate) : 0;
  const tax = applyTaxes ? roundMoney(base * env.hotel.taxRate) : 0;
  const total = roundMoney(base + svc + tax);

  await client.query(
    `INSERT INTO folio_charges
      (folio_id, category, description, quantity, unit_price, tax_amount, service_charge_amount, total_amount, reference_id, posted_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [folioId, payload.category, payload.description, qty, unitPrice, tax, svc, total, referenceId, postedBy],
  );

  await recalculateFolioInTx(client, folioId);
}

async function listFolios(status = '') {
  const params = [];
  let where = '';
  if (status) {
    params.push(status);
    where = 'WHERE f.status = $1';
  }
  const result = await db.query(`${FOLIO_BASE_SELECT} ${where} ORDER BY f.created_at DESC`, params);
  return Promise.all(result.rows.map((row) => hydrateFolio(db, row)));
}

async function getFolioById(id) {
  const result = await db.query(`${FOLIO_BASE_SELECT} WHERE f.id = $1 LIMIT 1`, [id]);
  if (result.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Folio not found.');
  return hydrateFolio(db, result.rows[0]);
}

async function addCharge(folioId, payload, actorName) {
  await withTransaction(async (client) => {
    const check = await client.query('SELECT status FROM folios WHERE id = $1 FOR UPDATE', [folioId]);
    if (check.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Folio not found.');
    if (check.rows[0].status === FOLIO_STATUS.VOIDED) {
      throw new AppError(400, 'FOLIO_VOIDED', 'Cannot post charges to a voided folio.');
    }
    await insertChargeInTx(client, folioId, payload, actorName);
  });
  return getFolioById(folioId);
}

async function voidCharge(folioId, chargeId, reason) {
  await withTransaction(async (client) => {
    const res = await client.query(
      `UPDATE folio_charges
       SET is_voided = TRUE, void_reason = $3
       WHERE id = $1 AND folio_id = $2 AND is_voided = FALSE`,
      [chargeId, folioId, reason || 'Voided by staff'],
    );
    if (res.rowCount === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Active folio charge not found.');
    }
    await recalculateFolioInTx(client, folioId);
  });
  return getFolioById(folioId);
}

async function recordPayment(folioId, payload, actorName) {
  await withTransaction(async (client) => {
    const check = await client.query('SELECT status FROM folios WHERE id = $1 FOR UPDATE', [folioId]);
    if (check.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Folio not found.');
    if (check.rows[0].status === FOLIO_STATUS.VOIDED) {
      throw new AppError(400, 'FOLIO_VOIDED', 'Cannot record payment on a voided folio.');
    }

    await client.query(
      `INSERT INTO folio_payments (folio_id, method, amount, reference_number, received_by, notes)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        folioId,
        payload.method,
        roundMoney(payload.amount),
        payload.referenceNumber || null,
        actorName,
        payload.notes || null,
      ],
    );
    await recalculateFolioInTx(client, folioId);
  });
  return getFolioById(folioId);
}

module.exports = {
  listFolios,
  getFolioById,
  addCharge,
  voidCharge,
  recordPayment,
  insertChargeInTx,
  recalculateFolioInTx,
};

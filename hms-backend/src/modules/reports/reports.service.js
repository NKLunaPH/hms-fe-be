const db = require('../../config/db');
const {
  FOLIO_STATUS,
  POS_ORDER_STATUS,
  RESERVATION_STATUS,
  ROOM_STATUS,
} = require('../../config/constants');
const { enumerateDates, isoDateOffset } = require('../../utils/dateRange');

function roundMoney(value) {
  return Math.round(Number(value) * 100) / 100;
}

async function getDashboardSummary() {
  const today = isoDateOffset(0);

  const [roomsRes, arrivalsRes, departuresRes, inHouseRes, stayRevRes, posRevRes] = await Promise.all([
    db.query('SELECT status FROM rooms'),
    db.query(
      `SELECT COUNT(*)::int AS cnt FROM reservations
       WHERE check_in_date = $1::date AND status = ANY($2)`,
      [today, [RESERVATION_STATUS.CONFIRMED, RESERVATION_STATUS.PENDING]],
    ),
    db.query(
      `SELECT COUNT(*)::int AS cnt FROM reservations
       WHERE check_out_date = $1::date AND status = $2`,
      [today, RESERVATION_STATUS.CHECKED_IN],
    ),
    db.query(
      `SELECT COALESCE(SUM(adults + children), 0)::int AS guests_cnt
       FROM reservations WHERE status = $1`,
      [RESERVATION_STATUS.CHECKED_IN],
    ),
    db.query(
      `SELECT COALESCE(SUM(nightly_rate), 0)::numeric AS room_rev
       FROM reservations WHERE status = $1`,
      [RESERVATION_STATUS.CHECKED_IN],
    ),
    db.query(
      `SELECT COALESCE(SUM(total_amount), 0)::numeric AS pos_rev
       FROM pos_orders WHERE status <> $1 AND created_at::date = $2::date`,
      [POS_ORDER_STATUS.VOIDED, today],
    ),
  ]);

  const rooms = roomsRes.rows;
  const outOfServiceRooms = rooms.filter((r) => r.status === ROOM_STATUS.OUT_OF_SERVICE).length;
  const totalSellableRooms = Math.max(1, rooms.length - outOfServiceRooms);
  const occupiedRooms = rooms.filter((r) => r.status === ROOM_STATUS.OCCUPIED).length;
  const availableRooms = rooms.filter(
    (r) => r.status === ROOM_STATUS.AVAILABLE || r.status === ROOM_STATUS.INSPECTED,
  ).length;
  const dirtyRooms = rooms.filter(
    (r) => r.status === ROOM_STATUS.DIRTY || r.status === ROOM_STATUS.CLEANING,
  ).length;

  const activeStayRevenue = Number(stayRevRes.rows[0].room_rev || 0);
  const todayPosRevenue = Number(posRevRes.rows[0].pos_rev || 0);
  const occupancyRate = roundMoney((occupiedRooms / totalSellableRooms) * 100);
  const adr = occupiedRooms > 0 ? roundMoney(activeStayRevenue / occupiedRooms) : 0;
  const revPar = roundMoney(activeStayRevenue / totalSellableRooms);

  return {
    occupancyRate,
    occupiedRooms,
    totalSellableRooms,
    availableRooms,
    dirtyRooms,
    outOfServiceRooms,
    arrivalsTodayCount: arrivalsRes.rows[0].cnt,
    departuresTodayCount: departuresRes.rows[0].cnt,
    inHouseGuestsCount: inHouseRes.rows[0].guests_cnt,
    todayRevenue: roundMoney(activeStayRevenue + todayPosRevenue),
    adr,
    revPar,
  };
}

async function getOccupancyReport({ startDate = isoDateOffset(-6), endDate = isoDateOffset(0) } = {}) {
  const dates = enumerateDates(startDate, endDate, 60);

  const [roomsRes, resRows] = await Promise.all([
    db.query('SELECT status FROM rooms'),
    db.query(
      `SELECT check_in_date, check_out_date, nightly_rate
       FROM reservations
       WHERE status <> ALL($1)
         AND check_in_date <= $3::date
         AND check_out_date > $2::date`,
      [
        [RESERVATION_STATUS.CANCELLED, RESERVATION_STATUS.NO_SHOW],
        startDate,
        endDate,
      ],
    ),
  ]);

  const totalRooms = roomsRes.rowCount;
  const oos = roomsRes.rows.filter((r) => r.status === ROOM_STATUS.OUT_OF_SERVICE).length;
  const sellable = Math.max(1, totalRooms - oos);

  const dailyBreakdown = dates.map((dateStr) => {
    const active = resRows.rows.filter((r) => {
      const ci = String(r.check_in_date).slice(0, 10);
      const co = String(r.check_out_date).slice(0, 10);
      return ci <= dateStr && co > dateStr;
    });

    const occupiedRooms = active.length;
    const roomRevenue = roundMoney(active.reduce((s, r) => s + Number(r.nightly_rate), 0));
    const occupancyRate = roundMoney((occupiedRooms / sellable) * 100);
    const adr = occupiedRooms > 0 ? roundMoney(roomRevenue / occupiedRooms) : 0;
    const revPar = roundMoney(roomRevenue / sellable);

    return {
      date: dateStr,
      totalRooms,
      occupiedRooms,
      outOfServiceRooms: oos,
      occupancyRate,
      roomRevenue,
      adr,
      revPar,
    };
  });

  const totalRoomNightsSold = dailyBreakdown.reduce((s, d) => s + d.occupiedRooms, 0);
  const totalRoomRevenue = roundMoney(dailyBreakdown.reduce((s, d) => s + d.roomRevenue, 0));
  const averageOccupancyRate = dailyBreakdown.length
    ? roundMoney(dailyBreakdown.reduce((s, d) => s + d.occupancyRate, 0) / dailyBreakdown.length)
    : 0;
  const averageAdr = totalRoomNightsSold > 0 ? roundMoney(totalRoomRevenue / totalRoomNightsSold) : 0;
  const averageRevPar = dailyBreakdown.length
    ? roundMoney(dailyBreakdown.reduce((s, d) => s + d.revPar, 0) / dailyBreakdown.length)
    : 0;

  return {
    startDate,
    endDate,
    averageOccupancyRate,
    averageAdr,
    averageRevPar,
    totalRoomNightsSold,
    totalRoomRevenue,
    dailyBreakdown,
  };
}

async function getRevenueReport({ startDate = isoDateOffset(-6), endDate = isoDateOffset(0) } = {}) {
  const [chargesRes, directPosRes, folioPaymentsRes, arRes] = await Promise.all([
    db.query(
      `SELECT fc.category,
              SUM(fc.quantity * fc.unit_price)::numeric AS base_amount,
              SUM(fc.tax_amount)::numeric AS taxes,
              SUM(fc.service_charge_amount)::numeric AS svc,
              COUNT(*)::int AS tx_count
       FROM folio_charges fc
       JOIN folios f ON f.id = fc.folio_id
       WHERE fc.is_voided = FALSE
         AND f.status <> $1
         AND fc.charge_date::date BETWEEN $2::date AND $3::date
       GROUP BY fc.category`,
      [FOLIO_STATUS.VOIDED, startDate, endDate],
    ),
    db.query(
      `SELECT payment_method,
              COALESCE(SUM(subtotal), 0)::numeric AS subtotal,
              COALESCE(SUM(tax), 0)::numeric AS taxes,
              COALESCE(SUM(service_charge), 0)::numeric AS svc,
              COALESCE(SUM(total_amount), 0)::numeric AS total,
              COUNT(*)::int AS cnt
       FROM pos_orders
       WHERE status = $1
         AND charged_folio_id IS NULL
         AND created_at::date BETWEEN $2::date AND $3::date
       GROUP BY payment_method`,
      [POS_ORDER_STATUS.PAID, startDate, endDate],
    ),
    db.query(
      `SELECT method, COALESCE(SUM(amount), 0)::numeric AS total, COUNT(*)::int AS cnt
       FROM folio_payments
       WHERE payment_date::date BETWEEN $1::date AND $2::date
       GROUP BY method`,
      [startDate, endDate],
    ),
    db.query(
      `SELECT COALESCE(SUM(balance_due), 0)::numeric AS ar FROM folios WHERE status = $1`,
      [FOLIO_STATUS.OPEN],
    ),
  ]);

  const catMap = new Map();
  let taxesCollected = 0;
  let serviceChargesCollected = 0;

  for (const row of chargesRes.rows) {
    catMap.set(row.category, {
      amount: roundMoney(row.base_amount),
      count: row.tx_count,
    });
    taxesCollected += Number(row.taxes);
    serviceChargesCollected += Number(row.svc);
  }

  const payMap = new Map();
  let collectedPayments = 0;

  for (const row of folioPaymentsRes.rows) {
    const amt = roundMoney(row.total);
    payMap.set(row.method, { amount: amt, count: row.cnt });
    collectedPayments += amt;
  }

  for (const row of directPosRes.rows) {
    const prevPos = catMap.get('POS') || { amount: 0, count: 0 };
    catMap.set('POS', {
      amount: roundMoney(prevPos.amount + Number(row.subtotal)),
      count: prevPos.count + row.cnt,
    });
    taxesCollected += Number(row.taxes);
    serviceChargesCollected += Number(row.svc);

    const method = row.payment_method || 'Cash';
    const prevPay = payMap.get(method) || { amount: 0, count: 0 };
    const totalAmt = roundMoney(row.total);
    payMap.set(method, { amount: roundMoney(prevPay.amount + totalAmt), count: prevPay.count + row.cnt });
    collectedPayments += totalAmt;
  }

  const roomRevenue = catMap.get('Room')?.amount || 0;
  const posRevenue = catMap.get('POS')?.amount || 0;
  let ancillaryRevenue = 0;
  for (const [cat, val] of catMap.entries()) {
    if (cat !== 'Room' && cat !== 'POS') ancillaryRevenue += val.amount;
  }
  ancillaryRevenue = roundMoney(ancillaryRevenue);
  taxesCollected = roundMoney(taxesCollected);
  serviceChargesCollected = roundMoney(serviceChargesCollected);
  collectedPayments = roundMoney(collectedPayments);

  const grossRevenue = roundMoney(
    roomRevenue + posRevenue + ancillaryRevenue + taxesCollected + serviceChargesCollected,
  );
  const outstandingReceivables = roundMoney(arRes.rows[0].ar || 0);

  const baseSum = Math.max(1, roomRevenue + posRevenue + ancillaryRevenue);
  const byCategory = Array.from(catMap.entries())
    .map(([category, v]) => ({
      category,
      amount: v.amount,
      percentage: roundMoney((v.amount / baseSum) * 100),
      transactionCount: v.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  const payBase = Math.max(1, collectedPayments);
  const byPaymentMethod = Array.from(payMap.entries())
    .map(([method, v]) => ({
      method,
      amount: v.amount,
      percentage: roundMoney((v.amount / payBase) * 100),
      count: v.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    startDate,
    endDate,
    roomRevenue,
    posRevenue,
    ancillaryRevenue,
    taxesCollected,
    serviceChargesCollected,
    grossRevenue,
    collectedPayments,
    outstandingReceivables,
    byCategory,
    byPaymentMethod,
  };
}

module.exports = {
  getDashboardSummary,
  getOccupancyReport,
  getRevenueReport,
};

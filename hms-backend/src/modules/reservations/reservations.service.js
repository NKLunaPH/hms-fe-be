const db = require('../../config/db');
const {
  FOLIO_STATUS,
  HOUSEKEEPING_STATUS,
  PRIORITY,
  RESERVATION_STATUS,
  ROOM_STATUS,
} = require('../../config/constants');
const { AppError } = require('../../middleware/error.middleware');
const { generateCode, generateFolioNumber } = require('../../utils/bookingCode');
const { calculateNights } = require('../../utils/dateRange');
const { withTransaction } = require('../../utils/transaction');
const { insertChargeInTx } = require('../folios/folios.service');

function mapReservationRow(row) {
  return {
    id: row.id,
    confirmationCode: row.confirmation_code,
    guestId: row.guest_id,
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    guestPhone: row.guest_phone,
    roomId: row.room_id,
    roomNumber: row.room_number,
    roomTypeId: row.room_type_id,
    roomTypeName: row.room_type_name,
    checkInDate: String(row.check_in_date).slice(0, 10),
    checkOutDate: String(row.check_out_date).slice(0, 10),
    nights: Number(row.nights),
    adults: Number(row.adults),
    children: Number(row.children),
    nightlyRate: Number(row.nightly_rate),
    totalRoomCharge: Number(row.total_room_charge),
    status: row.status,
    source: row.source,
    specialRequests: row.special_requests || undefined,
    folioId: row.folio_id || undefined,
    checkedInAt: row.checked_in_at ? new Date(row.checked_in_at).toISOString() : undefined,
    checkedOutAt: row.checked_out_at ? new Date(row.checked_out_at).toISOString() : undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : undefined,
  };
}

const RES_SELECT = `
  SELECT
    res.*,
    (g.first_name || ' ' || g.last_name) AS guest_name,
    g.email AS guest_email,
    g.phone AS guest_phone,
    r.room_number,
    r.room_type_id,
    rt.name AS room_type_name,
    f.id AS folio_id
  FROM reservations res
  JOIN guests g ON g.id = res.guest_id
  JOIN rooms r ON r.id = res.room_id
  JOIN room_types rt ON rt.id = r.room_type_id
  LEFT JOIN folios f ON f.reservation_id = res.id
`;

async function listReservations({ status, search } = {}) {
  const params = [];
  const conditions = [];

  if (status) {
    params.push(status);
    conditions.push(`res.status = $${params.length}`);
  }
  if (search && String(search).trim()) {
    params.push(`%${String(search).trim()}%`);
    const p = `$${params.length}`;
    conditions.push(
      `(res.confirmation_code ILIKE ${p} OR (g.first_name || ' ' || g.last_name) ILIKE ${p} OR r.room_number ILIKE ${p})`,
    );
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await db.query(`${RES_SELECT} ${where} ORDER BY res.created_at DESC`, params);
  return result.rows.map(mapReservationRow);
}

async function getReservationById(id) {
  const result = await db.query(`${RES_SELECT} WHERE res.id = $1 LIMIT 1`, [id]);
  if (result.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Reservation not found.');
  return mapReservationRow(result.rows[0]);
}

async function createReservation(payload, actorName) {
  const nights = calculateNights(payload.checkInDate, payload.checkOutDate);

  const createdId = await withTransaction(async (client) => {
    const guestRes = await client.query('SELECT id FROM guests WHERE id = $1', [payload.guestId]);
    if (guestRes.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Guest not found.');

    const roomRes = await client.query(
      `SELECT r.id, r.room_number, r.status, rt.name AS room_type_name, rt.base_rate
       FROM rooms r
       JOIN room_types rt ON rt.id = r.room_type_id
       WHERE r.id = $1
       FOR UPDATE`,
      [payload.roomId],
    );
    if (roomRes.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Room not found.');
    const room = roomRes.rows[0];
    if (room.status === ROOM_STATUS.OUT_OF_SERVICE) {
      throw new AppError(400, 'ROOM_UNAVAILABLE', `Room ${room.room_number} is Out of Service.`);
    }

    const overlapRes = await client.query(
      `SELECT id FROM reservations
       WHERE room_id = $1
         AND status <> ALL($4)
         AND check_in_date < $3::date
         AND check_out_date > $2::date
       LIMIT 1`,
      [
        payload.roomId,
        payload.checkInDate,
        payload.checkOutDate,
        [RESERVATION_STATUS.CANCELLED, RESERVATION_STATUS.CHECKED_OUT, RESERVATION_STATUS.NO_SHOW],
      ],
    );
    if (overlapRes.rowCount > 0) {
      throw new AppError(
        409,
        'ROOM_DATE_CONFLICT',
        `Room ${room.room_number} is already booked during those dates.`,
      );
    }

    const nightlyRate = payload.nightlyRate !== undefined ? Number(payload.nightlyRate) : Number(room.base_rate);
    const totalRoomCharge = Math.round(nights * nightlyRate * 100) / 100;
    const confirmationCode = generateCode('AUR', 6);

    const resInsert = await client.query(
      `INSERT INTO reservations
        (confirmation_code, guest_id, room_id, check_in_date, check_out_date, nights, adults, children, nightly_rate, total_room_charge, status, source, special_requests)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING id`,
      [
        confirmationCode,
        payload.guestId,
        payload.roomId,
        payload.checkInDate,
        payload.checkOutDate,
        nights,
        Number(payload.adults || 1),
        Number(payload.children || 0),
        nightlyRate,
        totalRoomCharge,
        RESERVATION_STATUS.CONFIRMED,
        payload.source || 'DirectPhone',
        payload.specialRequests || null,
      ],
    );

    const reservationId = resInsert.rows[0].id;
    const folioInsert = await client.query(
      `INSERT INTO folios (folio_number, reservation_id, guest_id, room_id, status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [generateFolioNumber(), reservationId, payload.guestId, payload.roomId, FOLIO_STATUS.OPEN],
    );

    await insertChargeInTx(
      client,
      folioInsert.rows[0].id,
      {
        category: 'Room',
        description: `${room.room_type_name} (Room ${room.room_number}) - ${nights} Night${nights > 1 ? 's' : ''}`,
        quantity: nights,
        unitPrice: nightlyRate,
        applyTaxes: true,
      },
      actorName,
    );

    return reservationId;
  });

  return getReservationById(createdId);
}

async function checkIn(id) {
  await withTransaction(async (client) => {
    const res = await client.query('SELECT * FROM reservations WHERE id = $1 FOR UPDATE', [id]);
    if (res.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Reservation not found.');
    const stay = res.rows[0];

    if (
      stay.status !== RESERVATION_STATUS.CONFIRMED &&
      stay.status !== RESERVATION_STATUS.PENDING
    ) {
      throw new AppError(400, 'INVALID_TRANSITION', `Cannot check in a ${stay.status} reservation.`);
    }

    const roomRes = await client.query('SELECT id, room_number, status FROM rooms WHERE id = $1 FOR UPDATE', [
      stay.room_id,
    ]);
    const room = roomRes.rows[0];
    if (room.status === ROOM_STATUS.DIRTY || room.status === ROOM_STATUS.OUT_OF_SERVICE) {
      throw new AppError(
        400,
        'ROOM_NOT_READY',
        `Room ${room.room_number} is currently ${room.status} and cannot be checked in.`,
      );
    }

    await client.query(
      `UPDATE reservations SET status = $2, checked_in_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [id, RESERVATION_STATUS.CHECKED_IN],
    );
    await client.query('UPDATE rooms SET status = $2, updated_at = NOW() WHERE id = $1', [
      stay.room_id,
      ROOM_STATUS.OCCUPIED,
    ]);
    await client.query('UPDATE guests SET total_stays = total_stays + 1, updated_at = NOW() WHERE id = $1', [
      stay.guest_id,
    ]);
  });

  return getReservationById(id);
}

async function checkOut(id) {
  await withTransaction(async (client) => {
    const res = await client.query(
      `SELECT res.*, (g.first_name || ' ' || g.last_name) AS guest_name
       FROM reservations res
       JOIN guests g ON g.id = res.guest_id
       WHERE res.id = $1 FOR UPDATE`,
      [id],
    );
    if (res.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Reservation not found.');
    const stay = res.rows[0];

    if (stay.status !== RESERVATION_STATUS.CHECKED_IN) {
      throw new AppError(400, 'INVALID_TRANSITION', 'Only CheckedIn stays can be checked out.');
    }

    await client.query(
      `UPDATE reservations SET status = $2, checked_out_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [id, RESERVATION_STATUS.CHECKED_OUT],
    );
    await client.query('UPDATE rooms SET status = $2, updated_at = NOW() WHERE id = $1', [
      stay.room_id,
      ROOM_STATUS.DIRTY,
    ]);

    const openTask = await client.query(
      'SELECT id FROM housekeeping_tasks WHERE room_id = $1 AND status <> $2 LIMIT 1',
      [stay.room_id, HOUSEKEEPING_STATUS.INSPECTED],
    );
    if (openTask.rowCount === 0) {
      await client.query(
        `INSERT INTO housekeeping_tasks (room_id, task_type, status, priority, assigned_staff_name, notes)
         VALUES ($1, 'CheckoutClean', $2, $3, 'Unassigned', $4)`,
        [
          stay.room_id,
          HOUSEKEEPING_STATUS.PENDING,
          PRIORITY.HIGH,
          `Turnover after ${stay.guest_name} check-out`,
        ],
      );
    }
  });

  return getReservationById(id);
}

async function cancelReservation(id) {
  await withTransaction(async (client) => {
    const res = await client.query('SELECT status FROM reservations WHERE id = $1 FOR UPDATE', [id]);
    if (res.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Reservation not found.');
    if (
      res.rows[0].status === RESERVATION_STATUS.CHECKED_IN ||
      res.rows[0].status === RESERVATION_STATUS.CHECKED_OUT
    ) {
      throw new AppError(400, 'INVALID_TRANSITION', 'Cannot cancel an active or completed stay.');
    }

    await client.query(
      'UPDATE reservations SET status = $2, updated_at = NOW() WHERE id = $1',
      [id, RESERVATION_STATUS.CANCELLED],
    );
    await client.query(
      'UPDATE folios SET status = $2, updated_at = NOW() WHERE reservation_id = $1',
      [id, FOLIO_STATUS.VOIDED],
    );
  });

  return getReservationById(id);
}

async function moveRoom(id, { newRoomId, reason }) {
  await withTransaction(async (client) => {
    const res = await client.query('SELECT * FROM reservations WHERE id = $1 FOR UPDATE', [id]);
    if (res.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Reservation not found.');
    const stay = res.rows[0];

    const targetRes = await client.query('SELECT id, room_number, status FROM rooms WHERE id = $1 FOR UPDATE', [
      newRoomId,
    ]);
    if (targetRes.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Target room not found.');
    const target = targetRes.rows[0];
    if (target.status === ROOM_STATUS.OCCUPIED || target.status === ROOM_STATUS.OUT_OF_SERVICE) {
      throw new AppError(400, 'ROOM_UNAVAILABLE', `Room ${target.room_number} is not available.`);
    }

    if (stay.status === RESERVATION_STATUS.CHECKED_IN) {
      await client.query('UPDATE rooms SET status = $2, updated_at = NOW() WHERE id = $1', [
        stay.room_id,
        ROOM_STATUS.DIRTY,
      ]);
      await client.query('UPDATE rooms SET status = $2, updated_at = NOW() WHERE id = $1', [
        newRoomId,
        ROOM_STATUS.OCCUPIED,
      ]);
    }

    const updatedNote = stay.special_requests
      ? `${stay.special_requests} | Moved to ${target.room_number}: ${reason}`
      : `Moved to ${target.room_number}: ${reason}`;

    await client.query(
      'UPDATE reservations SET room_id = $2, special_requests = $3, updated_at = NOW() WHERE id = $1',
      [id, newRoomId, updatedNote],
    );
    await client.query('UPDATE folios SET room_id = $2, updated_at = NOW() WHERE reservation_id = $1', [
      id,
      newRoomId,
    ]);
  });

  return getReservationById(id);
}

module.exports = {
  listReservations,
  getReservationById,
  createReservation,
  checkIn,
  checkOut,
  cancelReservation,
  moveRoom,
};

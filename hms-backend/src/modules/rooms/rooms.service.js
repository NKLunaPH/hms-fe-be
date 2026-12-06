const db = require('../../config/db');
const { RESERVATION_STATUS, ROOM_STATUS } = require('../../config/constants');
const { AppError } = require('../../middleware/error.middleware');
const { calculateNights } = require('../../utils/dateRange');

function mapRoomTypeRow(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    baseRate: Number(row.base_rate),
    maxOccupancy: Number(row.max_occupancy),
    bedConfiguration: row.bed_configuration,
    areaSqm: Number(row.area_sqm),
    amenities: row.amenities || [],
  };
}

function mapRoomRow(row) {
  return {
    id: row.id,
    roomNumber: row.room_number,
    floor: Number(row.floor),
    roomTypeId: row.room_type_id,
    roomTypeName: row.room_type_name,
    roomTypeCode: row.room_type_code,
    baseRate: row.base_rate !== undefined ? Number(row.base_rate) : undefined,
    maxOccupancy: row.max_occupancy !== undefined ? Number(row.max_occupancy) : undefined,
    status: row.status,
    isSmoking: Boolean(row.is_smoking),
    notes: row.notes || undefined,
    currentReservationId: row.current_reservation_id || undefined,
    currentGuestName: row.current_guest_name || undefined,
  };
}

const ROOM_SELECT = `
  SELECT
    r.id, r.room_number, r.floor, r.room_type_id, r.status, r.is_smoking, r.notes,
    rt.name AS room_type_name, rt.code AS room_type_code, rt.base_rate, rt.max_occupancy,
    res.id AS current_reservation_id,
    CASE WHEN g.id IS NOT NULL THEN g.first_name || ' ' || g.last_name ELSE NULL END AS current_guest_name
  FROM rooms r
  JOIN room_types rt ON rt.id = r.room_type_id
  LEFT JOIN reservations res ON res.room_id = r.id AND res.status = $1
  LEFT JOIN guests g ON g.id = res.guest_id
`;

async function listRoomTypes() {
  const result = await db.query(
    `SELECT id, code, name, description, base_rate, max_occupancy, bed_configuration, area_sqm, amenities
     FROM room_types ORDER BY base_rate ASC`,
  );
  return result.rows.map(mapRoomTypeRow);
}

async function createRoomType(payload) {
  const result = await db.query(
    `INSERT INTO room_types (code, name, description, base_rate, max_occupancy, bed_configuration, area_sqm, amenities)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      payload.code.toUpperCase().trim(),
      payload.name.trim(),
      payload.description || '',
      payload.baseRate,
      payload.maxOccupancy,
      payload.bedConfiguration,
      payload.areaSqm,
      payload.amenities || [],
    ],
  );
  return mapRoomTypeRow(result.rows[0]);
}

async function updateRoomType(id, payload) {
  const result = await db.query(
    `UPDATE room_types
     SET code = $2, name = $3, description = $4, base_rate = $5, max_occupancy = $6,
         bed_configuration = $7, area_sqm = $8, amenities = $9, updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [
      id,
      payload.code.toUpperCase().trim(),
      payload.name.trim(),
      payload.description || '',
      payload.baseRate,
      payload.maxOccupancy,
      payload.bedConfiguration,
      payload.areaSqm,
      payload.amenities || [],
    ],
  );
  if (result.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Room type not found.');
  return mapRoomTypeRow(result.rows[0]);
}

async function deleteRoomType(id) {
  const result = await db.query('DELETE FROM room_types WHERE id = $1', [id]);
  if (result.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Room type not found.');
  return { deleted: true };
}

async function listRooms({ status, floor } = {}) {
  const params = [RESERVATION_STATUS.CHECKED_IN];
  const conditions = [];

  if (status) {
    params.push(status);
    conditions.push(`r.status = $${params.length}`);
  }
  if (floor !== undefined && floor !== '') {
    params.push(Number(floor));
    conditions.push(`r.floor = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await db.query(`${ROOM_SELECT} ${where} ORDER BY r.room_number ASC`, params);
  return result.rows.map(mapRoomRow);
}

async function findAvailableRooms({ checkInDate, checkOutDate, guestsCount = 1, roomTypeId }) {
  calculateNights(checkInDate, checkOutDate);

  const params = [
    RESERVATION_STATUS.CHECKED_IN,
    ROOM_STATUS.OUT_OF_SERVICE,
    Number(guestsCount),
    checkInDate,
    checkOutDate,
    [RESERVATION_STATUS.CANCELLED, RESERVATION_STATUS.CHECKED_OUT, RESERVATION_STATUS.NO_SHOW],
  ];

  let typeClause = '';
  if (roomTypeId) {
    params.push(roomTypeId);
    typeClause = `AND r.room_type_id = $${params.length}`;
  }

  const result = await db.query(
    `${ROOM_SELECT}
     WHERE r.status <> $2
       AND rt.max_occupancy >= $3
       ${typeClause}
       AND NOT EXISTS (
         SELECT 1 FROM reservations overlap
         WHERE overlap.room_id = r.id
           AND overlap.status <> ALL($6)
           AND overlap.check_in_date < $5::date
           AND overlap.check_out_date > $4::date
       )
     ORDER BY r.room_number ASC`,
    params,
  );
  return result.rows.map(mapRoomRow);
}

async function getRoomById(id) {
  const result = await db.query(`${ROOM_SELECT} WHERE r.id = $2`, [
    RESERVATION_STATUS.CHECKED_IN,
    id,
  ]);
  return result.rows[0] ? mapRoomRow(result.rows[0]) : null;
}

async function createRoom(payload) {
  const inserted = await db.query(
    `INSERT INTO rooms (room_number, floor, room_type_id, status, is_smoking, notes)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [
      payload.roomNumber.trim(),
      Number(payload.floor),
      payload.roomTypeId,
      payload.status || ROOM_STATUS.AVAILABLE,
      Boolean(payload.isSmoking),
      payload.notes || null,
    ],
  );
  const full = await db.query(`${ROOM_SELECT} WHERE r.id = $2`, [
    RESERVATION_STATUS.CHECKED_IN,
    inserted.rows[0].id,
  ]);
  return mapRoomRow(full.rows[0]);
}

async function updateRoom(id, payload) {
  const existing = await db.query('SELECT * FROM rooms WHERE id = $1', [id]);
  if (existing.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Room not found.');
  const cur = existing.rows[0];

  await db.query(
    `UPDATE rooms
     SET room_number = $2, floor = $3, room_type_id = $4, status = $5, is_smoking = $6, notes = $7, updated_at = NOW()
     WHERE id = $1`,
    [
      id,
      payload.roomNumber !== undefined ? payload.roomNumber.trim() : cur.room_number,
      payload.floor !== undefined ? Number(payload.floor) : cur.floor,
      payload.roomTypeId !== undefined ? payload.roomTypeId : cur.room_type_id,
      payload.status !== undefined ? payload.status : cur.status,
      payload.isSmoking !== undefined ? Boolean(payload.isSmoking) : cur.is_smoking,
      payload.notes !== undefined ? payload.notes : cur.notes,
    ],
  );

  const full = await db.query(`${ROOM_SELECT} WHERE r.id = $2`, [RESERVATION_STATUS.CHECKED_IN, id]);
  return mapRoomRow(full.rows[0]);
}

async function updateRoomStatus(id, { status, notes }) {
  const existing = await db.query('SELECT status FROM rooms WHERE id = $1', [id]);
  if (existing.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Room not found.');

  if (existing.rows[0].status === ROOM_STATUS.OCCUPIED && status !== ROOM_STATUS.OCCUPIED) {
    throw new AppError(
      400,
      'ROOM_OCCUPIED',
      'Occupied rooms must be vacated via reservation check-out or room move.',
    );
  }

  await db.query(
    `UPDATE rooms
     SET status = $2, notes = COALESCE($3, notes), updated_at = NOW()
     WHERE id = $1`,
    [id, status, notes !== undefined ? notes : null],
  );

  const full = await db.query(`${ROOM_SELECT} WHERE r.id = $2`, [RESERVATION_STATUS.CHECKED_IN, id]);
  return mapRoomRow(full.rows[0]);
}

async function deleteRoom(id) {
  const result = await db.query('DELETE FROM rooms WHERE id = $1', [id]);
  if (result.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Room not found.');
  return { deleted: true };
}

module.exports = {
  listRoomTypes,
  createRoomType,
  updateRoomType,
  deleteRoomType,
  listRooms,
  findAvailableRooms,
  getRoomById,
  createRoom,
  updateRoom,
  updateRoomStatus,
  deleteRoom,
  ROOM_SELECT,
  mapRoomRow,
};

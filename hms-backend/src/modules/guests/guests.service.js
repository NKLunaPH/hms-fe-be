const db = require('../../config/db');
const { AppError } = require('../../middleware/error.middleware');

function mapGuestRow(row) {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    nationality: row.nationality,
    idType: row.id_type,
    idNumber: row.id_number,
    address: row.address || undefined,
    dateOfBirth: row.date_of_birth ? String(row.date_of_birth).slice(0, 10) : undefined,
    vipTier: row.vip_tier,
    preferences: row.preferences || undefined,
    notes: row.notes || undefined,
    totalStays: Number(row.total_stays || 0),
    createdAt: row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : undefined,
  };
}

async function listGuests(search = '') {
  const q = String(search || '').trim();
  if (!q) {
    const result = await db.query('SELECT * FROM guests ORDER BY created_at DESC');
    return result.rows.map(mapGuestRow);
  }

  const pattern = `%${q}%`;
  const result = await db.query(
    `SELECT * FROM guests
     WHERE (first_name || ' ' || last_name) ILIKE $1
        OR email ILIKE $1
        OR phone ILIKE $1
        OR id_number ILIKE $1
     ORDER BY created_at DESC`,
    [pattern],
  );
  return result.rows.map(mapGuestRow);
}

async function getGuestById(id) {
  const result = await db.query('SELECT * FROM guests WHERE id = $1 LIMIT 1', [id]);
  if (result.rowCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Guest not found.');
  }
  return mapGuestRow(result.rows[0]);
}

async function createGuest(payload) {
  const result = await db.query(
    `INSERT INTO guests (first_name, last_name, email, phone, nationality, id_type, id_number, address, date_of_birth, vip_tier, preferences, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING *`,
    [
      payload.firstName.trim(),
      payload.lastName.trim(),
      payload.email.trim(),
      payload.phone.trim(),
      payload.nationality || 'Filipino',
      payload.idType || 'Passport',
      payload.idNumber.trim(),
      payload.address || null,
      payload.dateOfBirth || null,
      payload.vipTier || 'Standard',
      payload.preferences || null,
      payload.notes || null,
    ],
  );
  return mapGuestRow(result.rows[0]);
}

async function updateGuest(id, payload) {
  const result = await db.query(
    `UPDATE guests
     SET first_name = $2, last_name = $3, email = $4, phone = $5, nationality = $6,
         id_type = $7, id_number = $8, address = $9, date_of_birth = $10,
         vip_tier = $11, preferences = $12, notes = $13, updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [
      id,
      payload.firstName.trim(),
      payload.lastName.trim(),
      payload.email.trim(),
      payload.phone.trim(),
      payload.nationality || 'Filipino',
      payload.idType || 'Passport',
      payload.idNumber.trim(),
      payload.address || null,
      payload.dateOfBirth || null,
      payload.vipTier || 'Standard',
      payload.preferences || null,
      payload.notes || null,
    ],
  );
  if (result.rowCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Guest not found.');
  }
  return mapGuestRow(result.rows[0]);
}

module.exports = {
  listGuests,
  getGuestById,
  createGuest,
  updateGuest,
};

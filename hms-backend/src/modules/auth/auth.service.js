const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../../config/db');
const env = require('../../config/env');
const { AppError } = require('../../middleware/error.middleware');

function mapUserRow(row) {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    department: row.department,
    shift: row.shift,
    avatarInitials: row.avatar_initials,
    isActive: row.is_active,
  };
}

async function login({ username, password }) {
  const result = await db.query(
    `SELECT id, username, password_hash, full_name, email, role, department, shift, avatar_initials, is_active
     FROM users
     WHERE LOWER(username) = LOWER($1)
     LIMIT 1`,
    [username.trim()],
  );

  if (result.rowCount === 0) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username or password.');
  }

  const userRow = result.rows[0];
  if (!userRow.is_active) {
    throw new AppError(403, 'ACCOUNT_DISABLED', 'Staff account is disabled.');
  }

  const matches = await bcrypt.compare(password, userRow.password_hash);
  if (!matches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username or password.');
  }

  const user = mapUserRow(userRow);
  const accessToken = jwt.sign(
    {
      sub: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      department: user.department,
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn },
  );

  return {
    accessToken,
    expiresIn: env.jwt.expiresInSeconds,
    user,
  };
}

async function getProfile(userId) {
  const result = await db.query(
    `SELECT id, username, full_name, email, role, department, shift, avatar_initials, is_active
     FROM users WHERE id = $1 LIMIT 1`,
    [userId],
  );
  if (result.rowCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'User not found.');
  }
  return mapUserRow(result.rows[0]);
}

async function registerStaff(payload) {
  const passwordHash = await bcrypt.hash(payload.password, 10);
  const initials =
    payload.avatarInitials ||
    payload.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');

  const result = await db.query(
    `INSERT INTO users (username, password_hash, full_name, email, role, department, shift, avatar_initials)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, username, full_name, email, role, department, shift, avatar_initials, is_active`,
    [
      payload.username.trim(),
      passwordHash,
      payload.fullName.trim(),
      payload.email.trim(),
      payload.role,
      payload.department,
      payload.shift || null,
      initials || 'ST',
    ],
  );

  return mapUserRow(result.rows[0]);
}

module.exports = {
  login,
  getProfile,
  registerStaff,
};

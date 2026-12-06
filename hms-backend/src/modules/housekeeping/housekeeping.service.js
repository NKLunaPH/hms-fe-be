const db = require('../../config/db');
const {
  HOUSEKEEPING_STATUS,
  MAINTENANCE_STATUS,
  PRIORITY,
  ROOM_STATUS,
} = require('../../config/constants');
const { AppError } = require('../../middleware/error.middleware');
const { generateTicketNumber } = require('../../utils/bookingCode');
const { withTransaction } = require('../../utils/transaction');

function mapTaskRow(row) {
  return {
    id: row.id,
    roomId: row.room_id,
    roomNumber: row.room_number,
    floor: Number(row.floor),
    roomTypeName: row.room_type_name,
    taskType: row.task_type,
    status: row.status,
    priority: row.priority,
    assignedStaffName: row.assigned_staff_name,
    notes: row.notes || undefined,
    scheduledDate: row.scheduled_date ? String(row.scheduled_date).slice(0, 10) : undefined,
    startedAt: row.started_at ? new Date(row.started_at).toISOString() : undefined,
    completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : undefined,
    inspectedAt: row.inspected_at ? new Date(row.inspected_at).toISOString() : undefined,
  };
}

function mapMaintenanceRow(row) {
  return {
    id: row.id,
    ticketNumber: row.ticket_number,
    roomId: row.room_id,
    roomNumber: row.room_number,
    title: row.title,
    category: row.category,
    priority: row.priority,
    status: row.status,
    reportedBy: row.reported_by,
    assignedTechnician: row.assigned_technician,
    markOutOfService: Boolean(row.mark_out_of_service),
    description: row.description,
    resolutionNotes: row.resolution_notes || undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : undefined,
    resolvedAt: row.resolved_at ? new Date(row.resolved_at).toISOString() : undefined,
  };
}

const TASK_SELECT = `
  SELECT t.*, r.room_number, r.floor, rt.name AS room_type_name
  FROM housekeeping_tasks t
  JOIN rooms r ON r.id = t.room_id
  JOIN room_types rt ON rt.id = r.room_type_id
`;

const MAINT_SELECT = `
  SELECT m.*, r.room_number
  FROM maintenance_tickets m
  JOIN rooms r ON r.id = m.room_id
`;

async function listTasks() {
  const result = await db.query(`${TASK_SELECT} ORDER BY t.created_at DESC`);
  return result.rows.map(mapTaskRow);
}

async function createTask(payload) {
  const roomCheck = await db.query('SELECT id FROM rooms WHERE id = $1', [payload.roomId]);
  if (roomCheck.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Room not found.');

  const inserted = await db.query(
    `INSERT INTO housekeeping_tasks (room_id, task_type, status, priority, assigned_staff_name, notes)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [
      payload.roomId,
      payload.taskType,
      HOUSEKEEPING_STATUS.PENDING,
      payload.priority || PRIORITY.NORMAL,
      payload.assignedStaffName || 'Unassigned',
      payload.notes || null,
    ],
  );

  const full = await db.query(`${TASK_SELECT} WHERE t.id = $1`, [inserted.rows[0].id]);
  return mapTaskRow(full.rows[0]);
}

async function updateTask(id, patch) {
  await withTransaction(async (client) => {
    const existing = await client.query('SELECT * FROM housekeeping_tasks WHERE id = $1 FOR UPDATE', [id]);
    if (existing.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Housekeeping task not found.');
    const cur = existing.rows[0];

    const nextStatus = patch.status || cur.status;
    await client.query(
      `UPDATE housekeeping_tasks
       SET status = $2,
           assigned_staff_name = COALESCE($3, assigned_staff_name),
           notes = COALESCE($4, notes),
           started_at = CASE WHEN $2 = 'InProgress' THEN COALESCE(started_at, NOW()) ELSE started_at END,
           completed_at = CASE WHEN $2 = 'Completed' THEN COALESCE(completed_at, NOW()) ELSE completed_at END,
           inspected_at = CASE WHEN $2 = 'Inspected' THEN COALESCE(inspected_at, NOW()) ELSE inspected_at END,
           updated_at = NOW()
       WHERE id = $1`,
      [id, nextStatus, patch.assignedStaffName || null, patch.notes !== undefined ? patch.notes : null],
    );

    let nextRoomStatus = null;
    if (nextStatus === HOUSEKEEPING_STATUS.IN_PROGRESS) nextRoomStatus = ROOM_STATUS.CLEANING;
    else if (nextStatus === HOUSEKEEPING_STATUS.COMPLETED) nextRoomStatus = ROOM_STATUS.INSPECTED;
    else if (nextStatus === HOUSEKEEPING_STATUS.INSPECTED) nextRoomStatus = ROOM_STATUS.AVAILABLE;

    if (nextRoomStatus) {
      await client.query(
        `UPDATE rooms SET status = $2, updated_at = NOW()
         WHERE id = $1 AND status <> $3`,
        [cur.room_id, nextRoomStatus, ROOM_STATUS.OCCUPIED],
      );
    }
  });

  const full = await db.query(`${TASK_SELECT} WHERE t.id = $1`, [id]);
  return mapTaskRow(full.rows[0]);
}

async function listMaintenanceTickets() {
  const result = await db.query(`${MAINT_SELECT} ORDER BY m.created_at DESC`);
  return result.rows.map(mapMaintenanceRow);
}

async function createMaintenanceTicket(payload, actorName) {
  const createdId = await withTransaction(async (client) => {
    const roomRes = await client.query('SELECT id, status FROM rooms WHERE id = $1 FOR UPDATE', [
      payload.roomId,
    ]);
    if (roomRes.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Room not found.');

    const inserted = await client.query(
      `INSERT INTO maintenance_tickets
        (ticket_number, room_id, title, category, priority, status, reported_by, assigned_technician, mark_out_of_service, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        generateTicketNumber(),
        payload.roomId,
        payload.title.trim(),
        payload.category,
        payload.priority || PRIORITY.NORMAL,
        MAINTENANCE_STATUS.OPEN,
        actorName,
        payload.assignedTechnician || 'Unassigned',
        Boolean(payload.markOutOfService),
        payload.description.trim(),
      ],
    );

    if (payload.markOutOfService && roomRes.rows[0].status !== ROOM_STATUS.OCCUPIED) {
      await client.query(
        'UPDATE rooms SET status = $2, notes = $3, updated_at = NOW() WHERE id = $1',
        [payload.roomId, ROOM_STATUS.OUT_OF_SERVICE, payload.title.trim()],
      );
    }

    return inserted.rows[0].id;
  });

  const full = await db.query(`${MAINT_SELECT} WHERE m.id = $1`, [createdId]);
  return mapMaintenanceRow(full.rows[0]);
}

async function updateMaintenanceTicket(id, patch) {
  await withTransaction(async (client) => {
    const existing = await client.query('SELECT * FROM maintenance_tickets WHERE id = $1 FOR UPDATE', [id]);
    if (existing.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Maintenance ticket not found.');
    const cur = existing.rows[0];
    const nextStatus = patch.status || cur.status;

    await client.query(
      `UPDATE maintenance_tickets
       SET status = $2,
           assigned_technician = COALESCE($3, assigned_technician),
           resolution_notes = COALESCE($4, resolution_notes),
           resolved_at = CASE WHEN $2 = 'Resolved' THEN COALESCE(resolved_at, NOW()) ELSE resolved_at END,
           updated_at = NOW()
       WHERE id = $1`,
      [
        id,
        nextStatus,
        patch.assignedTechnician || null,
        patch.resolutionNotes !== undefined ? patch.resolutionNotes : null,
      ],
    );

    if (nextStatus === MAINTENANCE_STATUS.RESOLVED) {
      await client.query(
        `UPDATE rooms SET status = $2, notes = 'Maintenance resolved - awaiting cleaning', updated_at = NOW()
         WHERE id = $1 AND status = $3`,
        [cur.room_id, ROOM_STATUS.DIRTY, ROOM_STATUS.OUT_OF_SERVICE],
      );
    }
  });

  const full = await db.query(`${MAINT_SELECT} WHERE m.id = $1`, [id]);
  return mapMaintenanceRow(full.rows[0]);
}

module.exports = {
  listTasks,
  createTask,
  updateTask,
  listMaintenanceTickets,
  createMaintenanceTicket,
  updateMaintenanceTicket,
};

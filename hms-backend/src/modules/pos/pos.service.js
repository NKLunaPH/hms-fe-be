const db = require('../../config/db');
const env = require('../../config/env');
const { FOLIO_STATUS, POS_ORDER_STATUS } = require('../../config/constants');
const { AppError } = require('../../middleware/error.middleware');
const { generateOrderNumber } = require('../../utils/bookingCode');
const { withTransaction } = require('../../utils/transaction');
const { insertChargeInTx } = require('../folios/folios.service');

function roundMoney(value) {
  return Math.round(Number(value) * 100) / 100;
}

function mapMenuRow(row) {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.category,
    price: Number(row.price),
    description: row.description || undefined,
    isAvailable: Boolean(row.is_available),
    prepTimeMinutes: Number(row.prep_time_minutes),
  };
}

function mapOrderRow(row, items = []) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    outlet: row.outlet,
    tableNumber: row.table_number || undefined,
    items,
    subtotal: Number(row.subtotal),
    serviceCharge: Number(row.service_charge),
    tax: Number(row.tax),
    totalAmount: Number(row.total_amount),
    status: row.status,
    paymentMethod: row.payment_method || undefined,
    chargedFolioId: row.charged_folio_id || undefined,
    chargedRoomNumber: row.charged_room_number || undefined,
    chargedGuestName: row.charged_guest_name || undefined,
    cashierName: row.cashier_name,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
  };
}

async function listMenuItems() {
  const result = await db.query('SELECT * FROM menu_items ORDER BY category ASC, name ASC');
  return result.rows.map(mapMenuRow);
}

async function createMenuItem(payload) {
  const result = await db.query(
    `INSERT INTO menu_items (sku, name, category, price, description, is_available, prep_time_minutes)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      payload.sku.trim().toUpperCase(),
      payload.name.trim(),
      payload.category,
      Number(payload.price),
      payload.description || null,
      payload.isAvailable !== false,
      Number(payload.prepTimeMinutes || 10),
    ],
  );
  return mapMenuRow(result.rows[0]);
}

async function updateMenuItem(id, payload) {
  const result = await db.query(
    `UPDATE menu_items
     SET sku = $2, name = $3, category = $4, price = $5, description = $6,
         is_available = $7, prep_time_minutes = $8, updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [
      id,
      payload.sku.trim().toUpperCase(),
      payload.name.trim(),
      payload.category,
      Number(payload.price),
      payload.description || null,
      payload.isAvailable !== false,
      Number(payload.prepTimeMinutes || 10),
    ],
  );
  if (result.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Menu item not found.');
  return mapMenuRow(result.rows[0]);
}

async function deleteMenuItem(id) {
  const result = await db.query('DELETE FROM menu_items WHERE id = $1', [id]);
  if (result.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Menu item not found.');
  return { deleted: true };
}

async function listOrders() {
  const ordersRes = await db.query(
    `SELECT o.*, r.room_number AS charged_room_number,
            CASE WHEN g.id IS NOT NULL THEN g.first_name || ' ' || g.last_name ELSE NULL END AS charged_guest_name
     FROM pos_orders o
     LEFT JOIN folios f ON f.id = o.charged_folio_id
     LEFT JOIN rooms r ON r.id = f.room_id
     LEFT JOIN guests g ON g.id = f.guest_id
     ORDER BY o.created_at DESC`,
  );

  const itemsRes = await db.query('SELECT * FROM pos_order_items');
  const itemsByOrder = new Map();
  for (const item of itemsRes.rows) {
    const list = itemsByOrder.get(item.order_id) || [];
    list.push({
      menuItemId: item.menu_item_id,
      name: item.item_name,
      unitPrice: Number(item.unit_price),
      quantity: Number(item.quantity),
      lineTotal: Number(item.line_total),
      notes: item.notes || undefined,
    });
    itemsByOrder.set(item.order_id, list);
  }

  return ordersRes.rows.map((row) => mapOrderRow(row, itemsByOrder.get(row.id) || []));
}

async function createOrder(payload, actorName) {
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new AppError(400, 'EMPTY_ORDER', 'POS order must contain at least one item.');
  }

  const orderId = await withTransaction(async (client) => {
    const menuIds = payload.items.map((i) => i.menuItemId);
    const menuRes = await client.query(
      'SELECT id, name, price, is_available FROM menu_items WHERE id = ANY($1)',
      [menuIds],
    );
    const menuById = new Map(menuRes.rows.map((m) => [m.id, m]));

    const resolvedItems = payload.items.map((reqItem) => {
      const menu = menuById.get(reqItem.menuItemId);
      if (!menu) throw new AppError(404, 'NOT_FOUND', `Menu item ${reqItem.menuItemId} not found.`);
      if (!menu.is_available) {
        throw new AppError(400, 'ITEM_UNAVAILABLE', `${menu.name} is currently unavailable.`);
      }
      const qty = Number(reqItem.quantity);
      const unitPrice = Number(menu.price);
      return {
        menuItemId: menu.id,
        name: menu.name,
        unitPrice,
        quantity: qty,
        lineTotal: roundMoney(unitPrice * qty),
        notes: reqItem.notes || null,
      };
    });

    const subtotal = roundMoney(resolvedItems.reduce((s, i) => s + i.lineTotal, 0));
    const serviceCharge = roundMoney(subtotal * env.hotel.serviceChargeRate);
    const tax = roundMoney(subtotal * env.hotel.taxRate);
    const totalAmount = roundMoney(subtotal + serviceCharge + tax);
    const orderNumber = generateOrderNumber();
    const isRoomCharge = payload.settlementType === 'ChargeToRoom';

    if (isRoomCharge) {
      if (!payload.folioId) {
        throw new AppError(400, 'FOLIO_REQUIRED', 'folioId is required when charging to room.');
      }
      const folioCheck = await client.query('SELECT status FROM folios WHERE id = $1 FOR UPDATE', [
        payload.folioId,
      ]);
      if (folioCheck.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Target folio not found.');
      if (folioCheck.rows[0].status !== FOLIO_STATUS.OPEN) {
        throw new AppError(400, 'FOLIO_CLOSED', 'Target guest folio is not open for new charges.');
      }
    } else if (!payload.paymentMethod) {
      throw new AppError(400, 'PAYMENT_METHOD_REQUIRED', 'paymentMethod is required for direct settlement.');
    }

    const insertedOrder = await client.query(
      `INSERT INTO pos_orders
        (order_number, outlet, table_number, subtotal, service_charge, tax, total_amount, status, payment_method, charged_folio_id, cashier_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id`,
      [
        orderNumber,
        payload.outlet,
        payload.tableNumber || null,
        subtotal,
        serviceCharge,
        tax,
        totalAmount,
        isRoomCharge ? POS_ORDER_STATUS.CHARGED_TO_ROOM : POS_ORDER_STATUS.PAID,
        isRoomCharge ? null : payload.paymentMethod,
        isRoomCharge ? payload.folioId : null,
        actorName,
      ],
    );

    const newOrderId = insertedOrder.rows[0].id;
    for (const item of resolvedItems) {
      await client.query(
        `INSERT INTO pos_order_items (order_id, menu_item_id, item_name, unit_price, quantity, line_total, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [newOrderId, item.menuItemId, item.name, item.unitPrice, item.quantity, item.lineTotal, item.notes],
      );
    }

    if (isRoomCharge) {
      await insertChargeInTx(
        client,
        payload.folioId,
        {
          category: 'POS',
          description: `${payload.outlet} - Order #${orderNumber}`,
          quantity: 1,
          unitPrice: subtotal,
          applyTaxes: true,
        },
        actorName,
        newOrderId,
      );
    }

    return newOrderId;
  });

  const orders = await listOrders();
  return orders.find((o) => o.id === orderId);
}

module.exports = {
  listMenuItems,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  listOrders,
  createOrder,
};

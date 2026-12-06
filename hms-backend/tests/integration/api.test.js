process.env.NODE_ENV = 'test';

const { after, before, describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = require('../../src/app');
const db = require('../../src/config/db');
const env = require('../../src/config/env');
const { ROLES } = require('../../src/config/constants');

let server;
let baseUrl;
let queryMock;
let clientMock;
let adminHash;

function signToken(role, username = 'tester', fullName = 'Test Staff') {
  return jwt.sign(
    { sub: `usr-${role}`, username, fullName, role, department: 'Operations' },
    env.jwt.secret,
    { expiresIn: '1h' },
  );
}

before(async () => {
  adminHash = await bcrypt.hash('password123', 6);

  const mockQueryImpl = async (sql, params = []) => {
    const normalized = String(sql).replace(/\s+/g, ' ').trim();

    if (normalized.startsWith('SELECT NOW()')) {
      return { rowCount: 1, rows: [{ now: '2026-12-06T14:00:00.000Z' }] };
    }

    if (normalized.includes('FROM users WHERE LOWER(username)')) {
      if (String(params[0]).toLowerCase() === 'admin') {
        return {
          rowCount: 1,
          rows: [
            {
              id: 'usr-admin',
              username: 'admin',
              password_hash: adminHash,
              full_name: 'Elena Vance',
              email: 'elena.vance@aureliagrand.ph',
              role: ROLES.ADMIN,
              department: 'Executive Management',
              shift: 'Day Shift',
              avatar_initials: 'EV',
              is_active: true,
            },
          ],
        };
      }
      return { rowCount: 0, rows: [] };
    }

    if (normalized.includes('FROM users WHERE id = $1')) {
      return {
        rowCount: 1,
        rows: [
          {
            id: params[0],
            username: 'admin',
            full_name: 'Elena Vance',
            email: 'elena.vance@aureliagrand.ph',
            role: ROLES.ADMIN,
            department: 'Executive Management',
            shift: 'Day Shift',
            avatar_initials: 'EV',
            is_active: true,
          },
        ],
      };
    }

    if (normalized.startsWith('INSERT INTO room_types')) {
      return {
        rowCount: 1,
        rows: [
          {
            id: 'rt-new',
            code: params[0],
            name: params[1],
            description: params[2],
            base_rate: params[3],
            max_occupancy: params[4],
            bed_configuration: params[5],
            area_sqm: params[6],
            amenities: params[7],
          },
        ],
      };
    }

    if (normalized.includes('FROM rooms r JOIN room_types rt') && normalized.includes('NOT EXISTS')) {
      return {
        rowCount: 1,
        rows: [
          {
            id: 'rm-202',
            room_number: '202',
            floor: 2,
            room_type_id: 'rt-std',
            room_type_name: 'Standard Deluxe',
            room_type_code: 'STD',
            base_rate: 4500,
            max_occupancy: 2,
            status: 'Available',
            is_smoking: false,
            notes: null,
            current_reservation_id: null,
            current_guest_name: null,
          },
        ],
      };
    }

    if (normalized.startsWith('SELECT id FROM guests WHERE id = $1')) {
      return { rowCount: 1, rows: [{ id: params[0] }] };
    }

    if (normalized.includes('FROM rooms r JOIN room_types rt ON rt.id = r.room_type_id WHERE r.id = $1 FOR UPDATE')) {
      return {
        rowCount: 1,
        rows: [{ id: params[0], room_number: '202', status: 'Available', room_type_name: 'Standard Deluxe', base_rate: 4500 }],
      };
    }

    if (normalized.includes('FROM reservations WHERE room_id = $1')) {
      return { rowCount: 0, rows: [] };
    }

    if (normalized.startsWith('INSERT INTO reservations')) {
      return { rowCount: 1, rows: [{ id: 'res-created-1' }] };
    }

    if (normalized.startsWith('INSERT INTO folios')) {
      return { rowCount: 1, rows: [{ id: 'fol-created-1' }] };
    }

    if (normalized.startsWith('SELECT status, settled_at FROM folios WHERE id = $1 FOR UPDATE')) {
      return { rowCount: 1, rows: [{ status: 'Open', settled_at: null }] };
    }

    if (normalized.includes('FROM folio_charges WHERE folio_id = $1 AND is_voided = FALSE')) {
      return { rowCount: 1, rows: [{ subtotal: 9000, taxes: 1080, svc: 900, total: 10980 }] };
    }

    if (normalized.includes('FROM folio_payments WHERE folio_id = $1')) {
      return { rowCount: 1, rows: [{ paid: 0 }] };
    }

    if (normalized.includes('FROM reservations res JOIN guests g')) {
      return {
        rowCount: 1,
        rows: [
          {
            id: 'res-created-1',
            confirmation_code: 'AUR-999111',
            guest_id: 'gst-1',
            guest_name: 'Isabella Reyes',
            guest_email: 'isabella.reyes@gmail.com',
            guest_phone: '+63 917 555 0101',
            room_id: 'rm-202',
            room_number: '202',
            room_type_id: 'rt-std',
            room_type_name: 'Standard Deluxe',
            check_in_date: '2026-12-06',
            check_out_date: '2026-12-08',
            nights: 2,
            adults: 2,
            children: 0,
            nightly_rate: 4500,
            total_room_charge: 9000,
            status: 'Confirmed',
            source: 'DirectPhone',
            special_requests: null,
            folio_id: 'fol-created-1',
            created_at: new Date('2026-12-06T00:00:00.000Z'),
          },
        ],
      };
    }

    if (normalized.startsWith('SELECT status FROM rooms')) {
      return { rowCount: 2, rows: [{ status: 'Occupied' }, { status: 'Available' }] };
    }

    if (normalized.includes('FROM reservations WHERE status <> ALL')) {
      return { rowCount: 1, rows: [{ check_in_date: '2026-12-05', check_out_date: '2026-12-07', nightly_rate: 4500 }] };
    }

    return { rowCount: 0, rows: [] };
  };

  queryMock = mock.method(db, 'query', mockQueryImpl);
  clientMock = mock.method(db, 'getClient', async () => ({
    query: mockQueryImpl,
    release: () => {},
  }));

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  queryMock?.mock.restore();
  clientMock?.mock.restore();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe('HMS Backend API Integration', () => {
  it('GET /api/health returns 200 ok', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'connected');
  });

  it('POST /api/auth/login authenticates valid credentials and rejects invalid ones', async () => {
    const okRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'password123' }),
    });
    const okBody = await okRes.json();
    assert.equal(okRes.status, 200);
    assert.ok(okBody.accessToken);
    assert.equal(okBody.user.role, ROLES.ADMIN);

    const badRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'wrong' }),
    });
    assert.equal(badRes.status, 401);
  });

  it('enforces auth (401) and RBAC (403) on protected routes', async () => {
    const unauth = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(unauth.status, 401);

    const frontDeskToken = signToken(ROLES.FRONT_DESK);
    const forbidden = await fetch(`${baseUrl}/api/room-types`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${frontDeskToken}`,
      },
      body: JSON.stringify({
        code: 'DLX',
        name: 'Deluxe',
        baseRate: 5000,
        maxOccupancy: 2,
        bedConfiguration: '1 King',
        areaSqm: 32,
      }),
    });
    assert.equal(forbidden.status, 403);

    const adminToken = signToken(ROLES.ADMIN);
    const allowed = await fetch(`${baseUrl}/api/room-types`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        code: 'DLX',
        name: 'Deluxe',
        baseRate: 5000,
        maxOccupancy: 2,
        bedConfiguration: '1 King',
        areaSqm: 32,
      }),
    });
    assert.equal(allowed.status, 201);
  });

  it('validates availability query params and returns available rooms', async () => {
    const token = signToken(ROLES.FRONT_DESK);
    const invalid = await fetch(`${baseUrl}/api/rooms/available`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(invalid.status, 400);

    const valid = await fetch(
      `${baseUrl}/api/rooms/available?checkInDate=2026-12-06&checkOutDate=2026-12-08`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const rooms = await valid.json();
    assert.equal(valid.status, 200);
    assert.equal(rooms.length, 1);
    assert.equal(rooms[0].roomNumber, '202');
  });

  it('creates a reservation transactionally with linked folio', async () => {
    const token = signToken(ROLES.FRONT_DESK);
    const res = await fetch(`${baseUrl}/api/reservations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        guestId: 'gst-1',
        roomId: 'rm-202',
        checkInDate: '2026-12-06',
        checkOutDate: '2026-12-08',
        adults: 2,
        children: 0,
        source: 'DirectPhone',
      }),
    });
    const created = await res.json();
    assert.equal(res.status, 201);
    assert.equal(created.folioId, 'fol-created-1');
    assert.equal(created.nights, 2);
  });

  it('restricts financial occupancy report to Admin & Accountant', async () => {
    const cashierToken = signToken(ROLES.POS_CASHIER);
    const denied = await fetch(
      `${baseUrl}/api/reports/occupancy?startDate=2026-12-05&endDate=2026-12-06`,
      { headers: { Authorization: `Bearer ${cashierToken}` } },
    );
    assert.equal(denied.status, 403);

    const accountantToken = signToken(ROLES.ACCOUNTANT);
    const ok = await fetch(
      `${baseUrl}/api/reports/occupancy?startDate=2026-12-05&endDate=2026-12-06`,
      { headers: { Authorization: `Bearer ${accountantToken}` } },
    );
    const report = await ok.json();
    assert.equal(ok.status, 200);
    assert.equal(report.dailyBreakdown.length, 2);
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await fetch(`${baseUrl}/api/unknown-endpoint`);
    const body = await res.json();
    assert.equal(res.status, 404);
    assert.equal(body.code, 'NOT_FOUND');
  });
});

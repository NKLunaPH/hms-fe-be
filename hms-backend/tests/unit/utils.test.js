const { describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../../src/config/db');
const {
  generateCode,
  generateFolioNumber,
  generateOrderNumber,
  generateTicketNumber,
} = require('../../src/utils/bookingCode');
const {
  isValidIsoDate,
  calculateNights,
  enumerateDates,
} = require('../../src/utils/dateRange');
const { withTransaction } = require('../../src/utils/transaction');

describe('bookingCode utils', () => {
  it('generates prefixed confirmation and document codes', () => {
    assert.match(generateCode('AUR', 6), /^AUR-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    assert.match(generateFolioNumber(), /^INV-\d{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{5}$/);
    assert.match(generateOrderNumber(), /^POS-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{5}$/);
    assert.match(generateTicketNumber(), /^MNT-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{5}$/);
  });
});

describe('dateRange utils', () => {
  it('validates ISO dates strictly', () => {
    assert.equal(isValidIsoDate('2026-12-06'), true);
    assert.equal(isValidIsoDate('2026-02-30'), false);
    assert.equal(isValidIsoDate('12/06/2026'), false);
  });

  it('calculates nights and rejects reversed dates', () => {
    assert.equal(calculateNights('2026-12-06', '2026-12-09'), 3);
    assert.throws(() => calculateNights('2026-12-09', '2026-12-09'), /after checkInDate/);
    assert.throws(() => calculateNights('2026-12-10', '2026-12-09'), /after checkInDate/);
  });

  it('enumerates inclusive date ranges', () => {
    const days = enumerateDates('2026-12-01', '2026-12-03');
    assert.deepEqual(days, ['2026-12-01', '2026-12-02', '2026-12-03']);
  });
});

describe('withTransaction helper', () => {
  it('commits on success and releases client', async () => {
    const queries = [];
    let released = false;
    const fakeClient = {
      query: async (sql) => {
        queries.push(sql);
        return { rows: [] };
      },
      release: () => {
        released = true;
      },
    };

    const spy = mock.method(db, 'getClient', async () => fakeClient);
    try {
      const value = await withTransaction(async (client) => {
        await client.query('INSERT INTO test VALUES (1)');
        return 'ok';
      });
      assert.equal(value, 'ok');
      assert.deepEqual(queries, ['BEGIN', 'INSERT INTO test VALUES (1)', 'COMMIT']);
      assert.equal(released, true);
    } finally {
      spy.mock.restore();
    }
  });

  it('rolls back on error and still releases client', async () => {
    const queries = [];
    let released = false;
    const fakeClient = {
      query: async (sql) => {
        queries.push(sql);
        return { rows: [] };
      },
      release: () => {
        released = true;
      },
    };

    const spy = mock.method(db, 'getClient', async () => fakeClient);
    try {
      await assert.rejects(
        () =>
          withTransaction(async () => {
            throw new Error('boom');
          }),
        /boom/,
      );
      assert.deepEqual(queries, ['BEGIN', 'ROLLBACK']);
      assert.equal(released, true);
    } finally {
      spy.mock.restore();
    }
  });
});

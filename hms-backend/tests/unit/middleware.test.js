const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const env = require('../../src/config/env');
const { ROLES } = require('../../src/config/constants');
const { authenticate } = require('../../src/middleware/auth.middleware');
const { requireRoles } = require('../../src/middleware/rbac.middleware');
const { validate } = require('../../src/middleware/validate.middleware');
const { AppError, errorHandler } = require('../../src/middleware/error.middleware');

describe('auth & rbac middleware', () => {
  it('rejects missing bearer token with 401 AppError', () => {
    let capturedErr = null;
    authenticate({ headers: {} }, {}, (err) => {
      capturedErr = err;
    });
    assert.equal(capturedErr.status, 401);
    assert.equal(capturedErr.code, 'UNAUTHORIZED');
  });

  it('populates req.user for valid JWT', () => {
    const token = jwt.sign(
      { sub: 'usr-1', username: 'admin', fullName: 'Elena Vance', role: ROLES.ADMIN, department: 'Exec' },
      env.jwt.secret,
    );
    const req = { headers: { authorization: `Bearer ${token}` } };
    let capturedErr = null;
    authenticate(req, {}, (err) => {
      capturedErr = err || null;
    });
    assert.equal(capturedErr, null);
    assert.equal(req.user.role, ROLES.ADMIN);
    assert.equal(req.user.username, 'admin');
  });

  it('enforces RBAC roles with 403', () => {
    const guard = requireRoles(ROLES.ADMIN, ROLES.ACCOUNTANT);
    let err = null;
    guard({ user: { role: ROLES.HOUSEKEEPING } }, {}, (e) => {
      err = e;
    });
    assert.equal(err.status, 403);
    assert.equal(err.code, 'FORBIDDEN');

    let okErr = null;
    guard({ user: { role: ROLES.ACCOUNTANT } }, {}, (e) => {
      okErr = e || null;
    });
    assert.equal(okErr, null);
  });
});

describe('validate & error middleware', () => {
  it('returns 400 VALIDATION_ERROR for invalid body fields', () => {
    const mw = validate({
      email: { required: true, type: 'email' },
      nights: { required: true, type: 'number', min: 1 },
    });

    let err = null;
    mw({ body: { email: 'bad-email', nights: 0 } }, {}, (e) => {
      err = e;
    });
    assert.equal(err.status, 400);
    assert.equal(err.code, 'VALIDATION_ERROR');
    assert.equal(err.details.length, 2);
  });

  it('normalizes PostgreSQL unique violations (23505) to 409', () => {
    let statusCode = 0;
    let jsonBody = null;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        jsonBody = body;
      },
    };

    errorHandler({ code: '23505', detail: 'Key (room_number)=(201) already exists.' }, {}, res, () => {});
    assert.equal(statusCode, 409);
    assert.equal(jsonBody.code, 'DUPLICATE_RECORD');
  });

  it('serializes AppError cleanly', () => {
    let statusCode = 0;
    let jsonBody = null;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        jsonBody = body;
      },
    };

    errorHandler(new AppError(404, 'NOT_FOUND', 'Folio not found.'), {}, res, () => {});
    assert.equal(statusCode, 404);
    assert.deepEqual(jsonBody, { code: 'NOT_FOUND', message: 'Folio not found.' });
  });
});

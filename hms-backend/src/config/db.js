const { Pool } = require('pg');
const env = require('./env');

function createPoolConfig() {
  if (env.databaseUrl) {
    return {
      connectionString: env.databaseUrl,
      ssl: env.pg.ssl ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    };
  }

  return {
    host: env.pg.host,
    port: env.pg.port,
    database: env.pg.database,
    user: env.pg.user,
    password: env.pg.password,
    ssl: env.pg.ssl ? { rejectUnauthorized: false } : false,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  };
}

const pool = new Pool(createPoolConfig());

pool.on('error', (err) => {
  if (env.nodeEnv !== 'test') {
    console.error('Unexpected PostgreSQL pool error:', err.message);
  }
});

const db = {
  pool,
  async query(text, params = []) {
    return pool.query(text, params);
  },
  async getClient() {
    return pool.connect();
  },
  async healthCheck() {
    const result = await db.query('SELECT NOW() AS now');
    return result.rows[0];
  },
  async closePool() {
    await pool.end();
  },
};

module.exports = db;

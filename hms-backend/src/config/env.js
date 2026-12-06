require('dotenv').config();

function toNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: toNumber(process.env.PORT, 3000),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:4200',
  databaseUrl: process.env.DATABASE_URL || '',
  pg: {
    host: process.env.PGHOST || 'localhost',
    port: toNumber(process.env.PGPORT, 5432),
    database: process.env.PGDATABASE || 'hms_pms',
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || 'postgres',
    ssl: process.env.PGSSL === 'true',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-aurelia-pms-jwt-secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    expiresInSeconds: 28800,
  },
  hotel: {
    name: process.env.HOTEL_NAME || 'Aurelia Grand Hotel & Suites',
    taxRate: toNumber(process.env.TAX_RATE, 0.12),
    serviceChargeRate: toNumber(process.env.SERVICE_CHARGE_RATE, 0.10),
  },
  rateLimit: {
    windowMs: toNumber(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    max: toNumber(process.env.RATE_LIMIT_MAX, 300),
    authMax: toNumber(process.env.AUTH_RATE_LIMIT_MAX, 25),
  },
};

module.exports = env;

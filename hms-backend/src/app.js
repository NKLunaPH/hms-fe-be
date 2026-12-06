const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const env = require('./config/env');
const db = require('./config/db');
const { createRateLimiter } = require('./middleware/rateLimit.middleware');
const { errorHandler, notFoundHandler } = require('./middleware/error.middleware');

const authRoutes = require('./modules/auth/auth.routes');
const { roomTypesRouter, roomsRouter } = require('./modules/rooms/rooms.routes');
const guestsRoutes = require('./modules/guests/guests.routes');
const reservationsRoutes = require('./modules/reservations/reservations.routes');
const foliosRoutes = require('./modules/folios/folios.routes');
const housekeepingRoutes = require('./modules/housekeeping/housekeeping.routes');
const posRoutes = require('./modules/pos/pos.routes');
const reportsRoutes = require('./modules/reports/reports.routes');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  }),
);
app.use(express.json({ limit: '1mb' }));

if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

app.use('/api', createRateLimiter());

app.get('/api/health', async (_req, res) => {
  try {
    const dbInfo = await db.healthCheck();
    res.json({
      status: 'ok',
      service: 'hms-backend',
      database: 'connected',
      timestamp: dbInfo?.now || new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      status: 'degraded',
      service: 'hms-backend',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/room-types', roomTypesRouter);
app.use('/api/rooms', roomsRouter);
app.use('/api/guests', guestsRoutes);
app.use('/api/reservations', reservationsRoutes);
app.use('/api/folios', foliosRoutes);
app.use('/api/housekeeping', housekeepingRoutes);
app.use('/api/pos', posRoutes);
app.use('/api/reports', reportsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;

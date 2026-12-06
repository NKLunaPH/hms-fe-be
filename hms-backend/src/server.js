const app = require('./app');
const env = require('./config/env');
const db = require('./config/db');

const server = app.listen(env.port, () => {
  console.log(`HMS Backend API listening on http://localhost:${env.port} (${env.nodeEnv})`);
});

async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Gracefully shutting down HMS Backend...`);
  server.close(async () => {
    try {
      await db.closePool();
    } finally {
      process.exit(0);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

const fs = require('node:fs');
const path = require('node:path');
const db = require('../../src/config/db');

async function runMigrations() {
  const migrationsDir = __dirname;
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const existing = await db.query(
      'SELECT filename FROM schema_migrations WHERE filename = $1',
      [file],
    );
    if (existing.rowCount > 0) {
      console.log(`Skipping already applied migration: ${file}`);
      continue;
    }

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await db.query('BEGIN');
    try {
      await db.query(sql);
      await db.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
      await db.query('COMMIT');
      console.log(`Applied migration: ${file}`);
    } catch (err) {
      await db.query('ROLLBACK');
      throw err;
    }
  }
}

if (require.main === module) {
  runMigrations()
    .then(async () => {
      console.log('All migrations completed.');
      await db.closePool();
    })
    .catch(async (err) => {
      console.error('Migration failed:', err);
      await db.closePool();
      process.exit(1);
    });
}

module.exports = { runMigrations };

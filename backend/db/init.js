const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const fs = require('fs');
const { pool } = require('./index');
const { initLocalStore, DATA_FILE } = require('./localStore');

async function initDatabase() {
  if (String(process.env.USE_LOCAL_DB || '').toLowerCase() === 'true') {
    initLocalStore();
    console.log(`Local JSON database initialized at ${DATA_FILE}`);
    return;
  }

  const schemaPath = path.join(__dirname, 'schema.sql');
  const seedPath = path.join(__dirname, 'seed.sql');

  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  const seedSql = fs.readFileSync(seedPath, 'utf8');

  console.log('Applying database schema...');
  await pool.query(schemaSql);

  console.log('Inserting seed vehicles and drivers...');
  await pool.query(seedSql);

  console.log('Database initialization complete.');
}

initDatabase()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Database initialization failed:', err);
    process.exit(1);
  });

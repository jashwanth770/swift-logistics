const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL || '';
const isSupabase =
  connectionString.includes('supabase.co') ||
  connectionString.includes('supabase.com');
const useSsl =
  String(process.env.DB_SSL || '').toLowerCase() === 'true' || isSupabase;

const pool = new Pool({
  connectionString,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  getClient: () => pool.connect(),
  pool,
};

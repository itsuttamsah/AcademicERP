const mysql = require('mysql2');
require('dotenv').config({ path: require('path').join(__dirname, '.env') });

if (process.env.JEST_WORKER_ID) {
  module.exports = {
    query: async () => [[]],
    getConnection: async () => ({
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
      query: async () => ({})
    })
  };
  return;
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'medhavan_academic_erp',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Create a promise-based wrapper for queries
const promisePool = pool.promise();

// Test connection on startup
promisePool.query('SELECT 1')
  .then(() => console.log('✅ MySQL connected to database:', process.env.DB_NAME || 'medhavan_academic_erp'))
  .catch(err => console.error('❌ MySQL connection FAILED:', err.message, '\n   → Make sure XAMPP MySQL is running and the database exists.'));

module.exports = promisePool;

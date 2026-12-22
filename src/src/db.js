// Kết nối PostgreSQL và chạy transaction
const { Pool, types } = require('pg');
const config = require('./config');

// Giữ cột DATE ở dạng chuỗi 'YYYY-MM-DD' (tránh lệch ngày do múi giờ)
types.setTypeParser(types.builtins.DATE, (value) => value);

function createPool() {
  if (!config.databaseUrl) throw new Error('Missing DATABASE_URL in .env');
  return new Pool({ connectionString: config.databaseUrl });
}

function createTransactionRunner(pool, makeRepositories) {
  return {
    async run(work) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // Các repository dùng chung một kết nối trong transaction
        const result = await work(makeRepositories(client));
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

module.exports = { createPool, createTransactionRunner };

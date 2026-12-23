// Đọc cấu hình từ file src/.env
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

module.exports = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL,
  sessionIdleMinutes: Number(process.env.SESSION_IDLE_MINUTES) || 30, // NFR-02
  bcryptCost: Number(process.env.BCRYPT_COST) || 10,
};

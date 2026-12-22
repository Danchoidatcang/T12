// Đổi lỗi thành JSON cho giao diện
const { AppError } = require('../errors');

module.exports = function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof AppError) {
    return res.status(err.status).json({ code: err.code, message: err.message, errors: err.errors });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 'INVALID_INPUT', message: 'Invalid JSON.' });
  }
  console.error(err); // lỗi ngoài dự kiến: chỉ ghi log, không lộ chi tiết
  return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Something went wrong.' });
};

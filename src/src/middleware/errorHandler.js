const { BusinessException } = require('../errors');

module.exports = function errorHandler(err, req, res, _next) {
  if (err instanceof BusinessException) {
    return res.status(err.status).json({ code: err.code, message: err.message, details: err.details });
  }
  // 22P02: id không phải số (NaN); 22003: số vượt giới hạn cột.
  if (err.code === '22P02' || err.code === '22003') {
    return res.status(400).json({ code: 'INVALID_INPUT', message: 'Some fields are invalid.' });
  }
  if (err.code === '23505') {
    return res.status(409).json({ code: 'DUPLICATE', message: 'This value already exists.' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 'BAD_JSON', message: 'Invalid request body.' });
  }
  console.error(err);
  res.status(500).json({ code: 'INTERNAL', message: 'Something went wrong.' });
};

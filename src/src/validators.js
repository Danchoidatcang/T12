// Kiểm tra dữ liệu nhập trước khi lưu xuống database
const { InvalidInputException } = require('./errors');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (v) => (typeof v === 'string' ? v.trim() : '');

function throwIfAny(errors) {
  if (Object.keys(errors).length) throw new InvalidInputException(errors);
}

// UC-01: đăng ký tài khoản (FR-02)
function validateRegister({ fullName, email, password, confirm }) {
  const errors = {};
  if (!text(fullName) || text(fullName).length > 100) errors.fullName = 'Full name is required (max 100 characters).';
  if (!EMAIL.test(text(email)) || text(email).length > 255) errors.email = 'Enter a valid email address.';
  // bcrypt chỉ dùng 72 byte đầu của mật khẩu
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    errors.password = 'Password must have at least 8 characters.';
  } else if (password !== confirm) {
    errors.confirm = 'Passwords do not match.';
  }
  throwIfAny(errors);
}

// UC-03: đơn xin vào câu lạc bộ
function validateApplication({ studentId, universityEmail }) {
  const errors = {};
  if (!text(studentId) || text(studentId).length > 20) errors.studentId = 'Student ID is required (max 20 characters).';
  if (!EMAIL.test(text(universityEmail)) || text(universityEmail).length > 255) errors.universityEmail = 'Enter a valid university email.';
  throwIfAny(errors);
}

// UC-06, UC-07: sự kiện. Trả về dữ liệu đã làm sạch.
function validateEvent(data = {}, now = new Date()) {
  const errors = {};
  const name = text(data.name);
  const place = text(data.place);
  const startTime = new Date(data.startTime);
  const capacity = Number(data.capacity);
  if (!name || name.length > 100) errors.eventName = 'Event name is required (max 100 characters).';
  if (!data.startTime || Number.isNaN(startTime.getTime())) errors.date = 'Date and time are required.';
  else if (startTime <= now) errors.date = 'The start time must be in the future.';
  if (!place || place.length > 100) errors.place = 'Place is required (max 100 characters).';
  if (!Number.isInteger(capacity) || capacity < 1) errors.capacity = 'Capacity must be a whole number, at least 1.';
  throwIfAny(errors);
  return { name, place, startTime, capacity, description: text(data.description) || null };
}

module.exports = { validateRegister, validateApplication, validateEvent };

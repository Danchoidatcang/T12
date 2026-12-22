// Các lỗi nghiệp vụ. Mỗi lỗi có mã HTTP (status) và mã lỗi (code) để giao diện xử lý.
class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
  }
}

// Hàm tạo nhanh một lớp lỗi có thông báo mặc định
function define(name, status, code, defaultMessage) {
  const cls = {
    [name]: class extends AppError {
      constructor(message = defaultMessage) { super(status, code, message); }
    },
  }[name];
  return cls;
}

// Lỗi dữ liệu nhập: kèm errors = { tênTrường: thông báo }
class InvalidInputException extends AppError {
  constructor(errors = {}) {
    super(400, 'INVALID_INPUT', Object.values(errors)[0] || 'Invalid input.');
    this.errors = errors;
  }
}

module.exports = {
  AppError,
  InvalidInputException,
  InvalidCredentialsException: define('InvalidCredentialsException', 401, 'INVALID_CREDENTIALS', 'Wrong email or password.'),
  NotAuthenticatedException: define('NotAuthenticatedException', 401, 'NOT_AUTHENTICATED', 'Please log in.'),
  SessionExpiredException: define('SessionExpiredException', 401, 'SESSION_EXPIRED', 'Your session has expired.'),
  ForbiddenException: define('ForbiddenException', 403, 'FORBIDDEN', 'You are not allowed to do this.'),
  NotFoundException: define('NotFoundException', 404, 'NOT_FOUND', 'Not found.'),
  EmailInUseException: define('EmailInUseException', 409, 'EMAIL_IN_USE', 'This email is already in use.'),
  PendingApplicationExistsException: define('PendingApplicationExistsException', 409, 'PENDING_APPLICATION_EXISTS', 'You already have a pending application.'),
  AlreadyHandledException: define('AlreadyHandledException', 409, 'ALREADY_HANDLED', 'This application has already been handled.'),
  EventNotEditableException: define('EventNotEditableException', 409, 'EVENT_NOT_EDITABLE', 'This event can no longer be edited.'),
  EventNotCancellableException: define('EventNotCancellableException', 409, 'EVENT_NOT_CANCELLABLE', 'This event can no longer be cancelled.'),
  CapacityTooLowException: define('CapacityTooLowException', 409, 'CAPACITY_TOO_LOW', 'Capacity is too low.'),
  EventNotOpenException: define('EventNotOpenException', 409, 'EVENT_NOT_OPEN', 'This event is not open for registration.'),
  AlreadyRegisteredException: define('AlreadyRegisteredException', 409, 'ALREADY_REGISTERED', 'You have already registered for this event.'),
  EventFullException: define('EventFullException', 409, 'EVENT_FULL', 'This event is full.'),
  RegistrationNotCancellableException: define('RegistrationNotCancellableException', 409, 'REGISTRATION_NOT_CANCELLABLE', 'This registration can no longer be cancelled.'),
  AttendanceNotOpenException: define('AttendanceNotOpenException', 409, 'ATTENDANCE_NOT_OPEN', 'Attendance is not open for this event.'),
  SaveFailedException: define('SaveFailedException', 500, 'SAVE_FAILED', 'Could not save. Please try again.'),
};

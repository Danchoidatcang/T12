const config = require('./config');
const { createPool, createTransactionRunner } = require('./db');
const UserRepository = require('./repositories/UserRepository');
const ApplicationRepository = require('./repositories/ApplicationRepository');
const EventRepository = require('./repositories/EventRepository');
const RegistrationRepository = require('./repositories/RegistrationRepository');
const AttendanceRepository = require('./repositories/AttendanceRepository');
const SessionRepository = require('./repositories/SessionRepository');
const AuthService = require('./services/AuthService');
const ApplicationService = require('./services/ApplicationService');
const MemberService = require('./services/MemberService');
const EventService = require('./services/EventService');
const RegistrationService = require('./services/RegistrationService');
const ReportService = require('./services/ReportService');
const AttendanceService = require('./services/AttendanceService');

function makeRepositories(db) {
  return {
    userRepository: new UserRepository(db),
    applicationRepository: new ApplicationRepository(db),
    eventRepository: new EventRepository(db),
    registrationRepository: new RegistrationRepository(db),
    attendanceRepository: new AttendanceRepository(db),
  };
}

function createContainer({ pool = createPool(), clock = () => new Date() } = {}) {
  const repos = makeRepositories(pool);
  const sessionRepository = new SessionRepository();
  const transactionRunner = createTransactionRunner(pool, makeRepositories);
  const shared = { ...repos, transactionRunner, clock };
  return {
    pool,
    authService: new AuthService({
      userRepository: repos.userRepository, sessionRepository, clock,
      idleMinutes: config.sessionIdleMinutes, bcryptCost: config.bcryptCost,
    }),
    applicationService: new ApplicationService(shared),
    memberService: new MemberService(shared),
    eventService: new EventService(shared),
    registrationService: new RegistrationService(shared),
    reportService: new ReportService(shared),
    attendanceService: new AttendanceService(shared),
  };
}
module.exports = { createContainer, makeRepositories };

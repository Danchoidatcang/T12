const config = require('./config');
const { createPool, createTransactionRunner } = require('./db');
const UserRepository = require('./repositories/UserRepository');
const SessionRepository = require('./repositories/SessionRepository');
const AuthService = require('./services/AuthService');

function makeRepositories(db) {
  return {
    userRepository: new UserRepository(db),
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
  };
}
module.exports = { createContainer, makeRepositories };

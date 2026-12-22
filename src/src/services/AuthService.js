const crypto = require('crypto');
const bcrypt = require('bcrypt');
const User = require('../entities/User');
const Session = require('../entities/Session');
const { validateRegister } = require('../validators');
const {
  EmailInUseException, InvalidCredentialsException, NotAuthenticatedException,
  SessionExpiredException, ForbiddenException,
} = require('../errors');

class AuthService {
  constructor({ userRepository, sessionRepository, clock = () => new Date(), idleMinutes = 30, bcryptCost = 10 }) {
    this.userRepository = userRepository;
    this.sessionRepository = sessionRepository;
    this.clock = clock;
    this.idleMinutes = idleMinutes;
    this.bcryptCost = bcryptCost;
  }

  async register({ fullName, email, password, confirm }) {
    validateRegister({ fullName, email, password, confirm });
    if (await this.userRepository.existsByEmail(email)) throw new EmailInUseException();
    const user = new User({
      fullName: fullName.trim(), email: email.trim(),
      passwordHash: await bcrypt.hash(password, this.bcryptCost), status: 'GUEST',
    });
    try {
      await this.userRepository.save(user);
    } catch (err) {
      if (err.code === '23505') throw new EmailInUseException();
      throw err;
    }
    return user;
  }

  async login(email, password) {
    const user = typeof email === 'string' && typeof password === 'string' ? await this.userRepository.findByEmail(email) : null;
    if (!user || !(await user.checkPassword(password))) throw new InvalidCredentialsException();
    const session = new Session(crypto.randomBytes(32).toString('hex'), user.id, this.clock());
    await this.sessionRepository.save(session);
    return { session, user };
  }

  async logout(token) {
    if (token) await this.sessionRepository.delete(token);
  }

  async authorize(token, roles) {
    const now = this.clock();
    const session = token ? await this.sessionRepository.findByToken(token) : null;
    if (!session) throw new NotAuthenticatedException();
    if (session.isExpired(now, this.idleMinutes)) {
      await this.sessionRepository.delete(token);
      throw new SessionExpiredException();
    }
    session.touch(now);
    await this.sessionRepository.save(session);
    const user = await this.userRepository.findById(session.userId);
    if (!user) throw new NotAuthenticatedException();
    const allowed = roles === undefined || roles === null ? null : [].concat(roles);
    if (allowed && !allowed.includes(user.status)) throw new ForbiddenException();
    return user;
  }
}
module.exports = AuthService;

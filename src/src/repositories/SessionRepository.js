class SessionRepository {
  constructor() { this.sessions = new Map(); }
  async findByToken(token) { return this.sessions.get(token) || null; }
  async save(session) { this.sessions.set(session.token, session); }
  async delete(token) { this.sessions.delete(token); }
}
module.exports = SessionRepository;

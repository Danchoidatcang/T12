class Session {
  constructor(token, userId, now) {
    this.token = token;
    this.userId = userId;
    this.createdAt = now;
    this.lastActivityAt = now;
  }
  isExpired(now, idleMinutes = 30) {
    return now.getTime() - this.lastActivityAt.getTime() >= idleMinutes * 60 * 1000;
  }
  touch(now) { this.lastActivityAt = now; }
}
module.exports = Session;

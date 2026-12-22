class Attendance {
  constructor({ registrationId, status = 'ABSENT', markedAt = null }) {
    this.registrationId = registrationId;
    this.status = status;
    this.markedAt = markedAt;
  }
  checkIn(now) { this.status = 'PRESENT'; this.markedAt = now; }
  undo(now) { this.status = 'ABSENT'; this.markedAt = now; }
}
module.exports = Attendance;

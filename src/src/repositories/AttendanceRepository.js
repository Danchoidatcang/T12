class AttendanceRepository {
  constructor(db) { this.db = db; }

  async upsert(attendance) {
    await this.db.query(
      `INSERT INTO attendances (registration_id, status, marked_at) VALUES ($1,$2,$3)
       ON CONFLICT (registration_id) DO UPDATE SET status = EXCLUDED.status, marked_at = EXCLUDED.marked_at`,
      [attendance.registrationId, attendance.status, attendance.markedAt]);
  }
  async countPresent(eventId) {
    const { rows } = await this.db.query(
      `SELECT count(*)::int AS n FROM attendances a JOIN registrations r ON r.id = a.registration_id
        WHERE r.event_id = $1 AND a.status = 'PRESENT'`, [eventId]);
    return rows[0].n;
  }
}
module.exports = AttendanceRepository;

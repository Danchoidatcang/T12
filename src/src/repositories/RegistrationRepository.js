const Registration = require('../entities/Registration');
const Event = require('../entities/Event');

function toEventFromJoin(row) {
  return new Event({
    id: row.event_id, createdById: row.event_created_by, name: row.event_name, description: row.event_description,
    startTime: row.event_start_time, place: row.event_place, capacity: row.event_capacity, status: row.event_status,
  });
}
const EVENT_COLUMNS = `e.created_by AS event_created_by, e.name AS event_name, e.description AS event_description,
  e.start_time AS event_start_time, e.place AS event_place, e.capacity AS event_capacity, e.status AS event_status`;

class RegistrationRepository {
  constructor(db) { this.db = db; }

  async findById(id) {
    const { rows } = await this.db.query(
      `SELECT r.*, ${EVENT_COLUMNS} FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.id = $1`, [id]);
    if (!rows[0]) return null;
    const row = rows[0];
    return new Registration({ id: row.id, memberId: row.member_id, eventId: row.event_id, registeredAt: row.registered_at, event: toEventFromJoin(row) });
  }
  async findByMemberAndEvent(memberId, eventId) {
    const { rows } = await this.db.query('SELECT * FROM registrations WHERE member_id = $1 AND event_id = $2', [memberId, eventId]);
    const row = rows[0];
    return row ? new Registration({ id: row.id, memberId: row.member_id, eventId: row.event_id, registeredAt: row.registered_at }) : null;
  }
  async countByEvent(eventId) {
    const { rows } = await this.db.query('SELECT count(*)::int AS n FROM registrations WHERE event_id = $1', [eventId]);
    return rows[0].n;
  }
  async save(registration) {
    const { rows } = await this.db.query(
      'INSERT INTO registrations (member_id, event_id, registered_at) VALUES ($1,$2,$3) RETURNING id',
      [registration.memberId, registration.eventId, registration.registeredAt]);
    registration.id = rows[0].id;
    return registration;
  }
  async delete(id) { await this.db.query('DELETE FROM registrations WHERE id = $1', [id]); }

  async findByMember(memberId) {
    const { rows } = await this.db.query(
      `SELECT r.*, ${EVENT_COLUMNS}, a.status AS attendance_status
         FROM registrations r JOIN events e ON e.id = r.event_id
         LEFT JOIN attendances a ON a.registration_id = r.id
        WHERE r.member_id = $1 ORDER BY e.start_time, r.id`, [memberId]);
    return rows.map((row) => ({
      registration: new Registration({ id: row.id, memberId: row.member_id, eventId: row.event_id, registeredAt: row.registered_at, event: toEventFromJoin(row) }),
      attendanceStatus: row.attendance_status || 'ABSENT',
    }));
  }
  async findByEvent(eventId) {
    const { rows } = await this.db.query(
      `SELECT r.id AS registration_id, u.full_name, u.student_id, COALESCE(a.status, 'ABSENT') AS status
         FROM registrations r JOIN users u ON u.id = r.member_id
         LEFT JOIN attendances a ON a.registration_id = r.id
        WHERE r.event_id = $1 ORDER BY u.full_name, r.id`, [eventId]);
    return rows.map((row) => ({ registrationId: row.registration_id, memberName: row.full_name, studentId: row.student_id, status: row.status }));
  }
}
module.exports = RegistrationRepository;

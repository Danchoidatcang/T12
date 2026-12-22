const Event = require('../entities/Event');

const SELECT_EVENT = `SELECT e.*, (SELECT count(*)::int FROM registrations r WHERE r.event_id = e.id) AS registered_count FROM events e`;

function toEvent(row) {
  return new Event({
    id: row.id, createdById: row.created_by, name: row.name, description: row.description,
    startTime: row.start_time, place: row.place, capacity: row.capacity, status: row.status,
    registeredCount: row.registered_count || 0,
  });
}

class EventRepository {
  constructor(db) { this.db = db; }

  async findById(id) {
    const { rows } = await this.db.query(`${SELECT_EVENT} WHERE e.id = $1`, [id]);
    return rows[0] ? toEvent(rows[0]) : null;
  }
  async findByIdForUpdate(id) {
    const { rows } = await this.db.query('SELECT * FROM events WHERE id = $1 FOR UPDATE', [id]);
    return rows[0] ? toEvent(rows[0]) : null;
  }
  async findUpcoming(now) {
    const { rows } = await this.db.query(
      `${SELECT_EVENT} WHERE e.status = 'UPCOMING' AND e.start_time > $1 ORDER BY e.start_time, e.id`, [now]);
    return rows.map(toEvent);
  }
  async findAll() {
    const { rows } = await this.db.query(`${SELECT_EVENT} ORDER BY e.start_time DESC, e.id DESC`);
    return rows.map(toEvent);
  }
  async save(event) {
    if (event.id) {
      await this.db.query(
        'UPDATE events SET name=$1, description=$2, start_time=$3, place=$4, capacity=$5, status=$6 WHERE id=$7',
        [event.name, event.description, event.startTime, event.place, event.capacity, event.status, event.id]);
    } else {
      const { rows } = await this.db.query(
        'INSERT INTO events (created_by, name, description, start_time, place, capacity) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
        [event.createdById, event.name, event.description, event.startTime, event.place, event.capacity]);
      event.id = rows[0].id;
    }
    return event;
  }
}
module.exports = EventRepository;

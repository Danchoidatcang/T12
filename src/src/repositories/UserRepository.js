const User = require('../entities/User');

function toUser(row) {
  return new User({
    id: row.id, fullName: row.full_name, email: row.email, passwordHash: row.password_hash,
    status: row.status, studentId: row.student_id, joinedAt: row.joined_at, createdAt: row.created_at,
  });
}

class UserRepository {
  constructor(db) { this.db = db; }

  async findById(id) {
    const { rows } = await this.db.query('SELECT * FROM users WHERE id = $1', [id]);
    return rows[0] ? toUser(rows[0]) : null;
  }
  async findByEmail(email) {
    const { rows } = await this.db.query('SELECT * FROM users WHERE lower(email) = lower($1)', [email.trim()]);
    return rows[0] ? toUser(rows[0]) : null;
  }
  async existsByEmail(email) { return (await this.findByEmail(email)) !== null; }

  async save(user) {
    if (user.id) {
      await this.db.query(
        'UPDATE users SET full_name=$1, email=$2, password_hash=$3, status=$4, student_id=$5, joined_at=$6 WHERE id=$7',
        [user.fullName, user.email, user.passwordHash, user.status, user.studentId, user.joinedAt, user.id]);
    } else {
      const { rows } = await this.db.query(
        'INSERT INTO users (full_name, email, password_hash, status, student_id, joined_at) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, created_at',
        [user.fullName, user.email.trim(), user.passwordHash, user.status, user.studentId, user.joinedAt]);
      user.id = rows[0].id;
      user.createdAt = rows[0].created_at;
    }
    return user;
  }
  async countMembers() {
    const { rows } = await this.db.query("SELECT count(*)::int AS n FROM users WHERE status = 'MEMBER'");
    return rows[0].n;
  }
  async searchMembers(keyword = '') {
    const { rows } = await this.db.query(
      `SELECT u.*, (SELECT count(*)::int FROM attendances a JOIN registrations r ON r.id = a.registration_id
                     WHERE r.member_id = u.id AND a.status = 'PRESENT') AS events_attended
         FROM users u
        WHERE u.status = 'MEMBER'
          AND ($1 = '' OR position(lower($1) in lower(u.full_name)) > 0
                       OR left(u.student_id, length($1)) = $1)
        ORDER BY u.full_name`, [keyword.trim()]);
    return rows.map((row) => ({ user: toUser(row), eventsAttended: row.events_attended }));
  }
}
module.exports = UserRepository;

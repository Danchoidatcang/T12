const MembershipApplication = require('../entities/MembershipApplication');

function toApplication(row) {
  return new MembershipApplication({
    id: row.id, applicantId: row.applicant_id, studentId: row.student_id, universityEmail: row.university_email,
    message: row.message, status: row.status, submittedAt: row.submitted_at,
    decidedById: row.decided_by, decidedAt: row.decided_at, applicantName: row.applicant_name || null,
  });
}

class ApplicationRepository {
  constructor(db) { this.db = db; }

  async findById(id) {
    const { rows } = await this.db.query('SELECT * FROM membership_applications WHERE id = $1', [id]);
    return rows[0] ? toApplication(rows[0]) : null;
  }
  async findByIdForUpdate(id) {
    const { rows } = await this.db.query('SELECT * FROM membership_applications WHERE id = $1 FOR UPDATE', [id]);
    return rows[0] ? toApplication(rows[0]) : null;
  }
  async findPendingByApplicant(userId) {
    const { rows } = await this.db.query("SELECT * FROM membership_applications WHERE applicant_id = $1 AND status = 'PENDING'", [userId]);
    return rows[0] ? toApplication(rows[0]) : null;
  }
  async findLatestByApplicant(userId) {
    const { rows } = await this.db.query(
      'SELECT * FROM membership_applications WHERE applicant_id = $1 ORDER BY submitted_at DESC, id DESC LIMIT 1', [userId]);
    return rows[0] ? toApplication(rows[0]) : null;
  }
  async findPending() {
    const { rows } = await this.db.query(
      `SELECT a.*, u.full_name AS applicant_name FROM membership_applications a
         JOIN users u ON u.id = a.applicant_id
        WHERE a.status = 'PENDING' ORDER BY a.submitted_at, a.id`);
    return rows.map(toApplication);
  }
  async save(app) {
    if (app.id) {
      await this.db.query('UPDATE membership_applications SET status=$1, decided_by=$2, decided_at=$3 WHERE id=$4',
        [app.status, app.decidedById, app.decidedAt, app.id]);
    } else {
      const { rows } = await this.db.query(
        `INSERT INTO membership_applications (applicant_id, student_id, university_email, message, submitted_at)
         VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [app.applicantId, app.studentId, app.universityEmail, app.message, app.submittedAt]);
      app.id = rows[0].id;
    }
    return app;
  }
}
module.exports = ApplicationRepository;

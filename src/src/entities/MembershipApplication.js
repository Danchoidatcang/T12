class MembershipApplication {
  constructor({ id = null, applicantId, studentId, universityEmail, message = null, status = 'PENDING', submittedAt, decidedById = null, decidedAt = null, applicantName = null }) {
    this.id = id;
    this.applicantId = applicantId;
    this.studentId = studentId;
    this.universityEmail = universityEmail;
    this.message = message;
    this.status = status;
    this.submittedAt = submittedAt;
    this.decidedById = decidedById;
    this.decidedAt = decidedAt;
    this.applicantName = applicantName;
  }
  isPending() { return this.status === 'PENDING'; }
  approve(admin, now) { this.status = 'APPROVED'; this.decidedById = admin.id; this.decidedAt = now; }
  reject(admin, now) { this.status = 'REJECTED'; this.decidedById = admin.id; this.decidedAt = now; }
}
module.exports = MembershipApplication;

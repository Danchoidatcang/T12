const MembershipApplication = require('../entities/MembershipApplication');
const { validateApplication } = require('../validators');
const { PendingApplicationExistsException, AlreadyHandledException, NotFoundException } = require('../errors');
const { formatDate } = require('../utils');

class ApplicationService {
  constructor({ applicationRepository, transactionRunner, clock = () => new Date() }) {
    this.applicationRepository = applicationRepository;
    this.transactionRunner = transactionRunner;
    this.clock = clock;
  }

  async apply(userId, { studentId, universityEmail, message }) {
    validateApplication({ studentId, universityEmail });
    if (await this.applicationRepository.findPendingByApplicant(userId)) throw new PendingApplicationExistsException();
    const app = new MembershipApplication({
      applicantId: userId, studentId: studentId.trim(), universityEmail: universityEmail.trim(),
      message: String(message || '').trim() || null, submittedAt: this.clock(),
    });
    try {
      await this.applicationRepository.save(app);
    } catch (err) {
      if (err.code === '23505') throw new PendingApplicationExistsException();
      throw err;
    }
    return app;
  }

  async getMyApplication(userId) {
    const app = await this.applicationRepository.findLatestByApplicant(userId);
    if (!app) return null;
    return {
      studentId: app.studentId, universityEmail: app.universityEmail, message: app.message,
      status: app.status, submittedAt: app.submittedAt, decidedAt: app.decidedAt,
    };
  }

  async listPending() {
    const items = await this.applicationRepository.findPending();
    return {
      count: items.length,
      items: items.map((a) => ({
        id: a.id, applicantName: a.applicantName, studentId: a.studentId,
        universityEmail: a.universityEmail, submittedAt: a.submittedAt,
      })),
    };
  }

  approve(applicationId, adminId) { return this.decide(applicationId, adminId, true); }
  reject(applicationId, adminId) { return this.decide(applicationId, adminId, false); }

  decide(applicationId, adminId, approve) {
    return this.transactionRunner.run(async ({ applicationRepository, userRepository }) => {
      const app = await applicationRepository.findByIdForUpdate(applicationId);
      if (!app) throw new NotFoundException('Application not found.');
      if (!app.isPending()) throw new AlreadyHandledException();
      const now = this.clock();
      const admin = await userRepository.findById(adminId);
      if (approve) {
        const applicant = await userRepository.findById(app.applicantId);
        app.approve(admin, now);
        applicant.becomeMember(app.studentId, formatDate(now));
        await userRepository.save(applicant);
      } else {
        app.reject(admin, now);
      }
      await applicationRepository.save(app);
      return { id: app.id, status: app.status };
    });
  }
}
module.exports = ApplicationService;

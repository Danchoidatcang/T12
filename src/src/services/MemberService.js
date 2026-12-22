const { daysSince } = require('../utils');

class MemberService {
  constructor({ userRepository, clock = () => new Date() }) {
    this.userRepository = userRepository;
    this.clock = clock;
  }
  async listMembers(keyword = '') {
    const now = this.clock();
    const found = await this.userRepository.searchMembers(keyword);
    const items = found.map(({ user, eventsAttended }) => ({
      id: user.id, fullName: user.fullName, studentId: user.studentId, email: user.email,
      joinedAt: user.joinedAt, eventsAttended,
      status: daysSince(user.joinedAt, now) < 30 ? 'NEW' : 'ACTIVE',
    }));
    return { total: items.length, items };
  }
}
module.exports = MemberService;

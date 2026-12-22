const Session = require('../../src/entities/Session');
const User = require('../../src/entities/User');
const { NOW, minutes } = require('../fakes/builders');

describe('Session (NFR-02: 30 phút không hoạt động)', () => {
  const session = new Session('t', 1, NOW);
  test.each([[29, false], [30, true], [31, true]])('sau %i phút hết hạn = %s', (m, expired) => {
    expect(session.isExpired(minutes(m))).toBe(expired);
  });
  test('29:59 chưa hết hạn', () => {
    expect(session.isExpired(new Date(NOW.getTime() + 29 * 60000 + 59000))).toBe(false);
  });
  test('touch làm mới bộ đếm', () => {
    const s = new Session('t', 1, NOW);
    s.touch(minutes(20));
    expect(s.isExpired(minutes(49))).toBe(false);
    expect(s.isExpired(minutes(50))).toBe(true);
  });
});

describe('User', () => {
  test('User: becomeMember và các hàm kiểm tra status', () => {
    const u = new User({ fullName: 'A', email: 'a@b.c', passwordHash: 'x' });
    expect([u.status, u.isMember(), u.isClubAdmin()]).toEqual(['GUEST', false, false]);
    u.becomeMember('S1', '2026-12-20');
    expect([u.status, u.studentId, u.joinedAt, u.isMember()]).toEqual(['MEMBER', 'S1', '2026-12-20', true]);
    expect(new User({ fullName: 'B', email: 'b@b.c', passwordHash: 'x', status: 'CLUB_ADMIN' }).isClubAdmin()).toBe(true);
  });
});

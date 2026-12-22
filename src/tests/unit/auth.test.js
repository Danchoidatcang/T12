const AuthService = require('../../src/services/AuthService');
const { createWorld } = require('../fakes/world');
const { NOW, minutes, addUser } = require('../fakes/builders');
const errors = require('../../src/errors');

function setup() {
  const world = createWorld();
  const state = { now: NOW };
  const sessions = new Map();
  const sessionRepository = { findByToken: async (t) => sessions.get(t) || null, save: async (s) => sessions.set(s.token, s), delete: async (t) => sessions.delete(t) };
  const auth = new AuthService({ userRepository: world.userRepository, sessionRepository, clock: () => state.now, idleMinutes: 30, bcryptCost: 4 });
  return { world, state, auth, sessions };
}
const form = { fullName: 'Nguyen Van A', email: 'A@Example.com', password: 'Abcd1234', confirm: 'Abcd1234' };

describe('AuthService.register (UC-01)', () => {
  test('tạo tài khoản GUEST, mật khẩu được băm bcrypt cost >= 4 (NFR-02)', async () => {
    const { auth } = setup();
    const user = await auth.register(form);
    expect(user.status).toBe('GUEST');
    expect(user.passwordHash).toMatch(/^\$2[aby]\$04\$/);
    expect(user.passwordHash).not.toContain('Abcd1234');
  });
  test('email trùng, không phân biệt hoa thường, bị từ chối (BR-01)', async () => {
    const { auth } = setup();
    await auth.register(form);
    await expect(auth.register({ ...form, email: 'a@example.COM' })).rejects.toThrow(errors.EmailInUseException);
  });
  test('dữ liệu sai bị từ chối trước khi chạm vào database', async () => {
    const { auth, world } = setup();
    await expect(auth.register({ ...form, password: 'short', confirm: 'short' })).rejects.toThrow(errors.InvalidInputException);
    expect(world.db.users).toHaveLength(0);
  });
});

describe('AuthService.login và logout (UC-02)', () => {
  test('đăng nhập đúng trả về phiên và người dùng', async () => {
    const { auth } = setup();
    await auth.register(form);
    const { session, user } = await auth.login('a@example.com', 'Abcd1234');
    expect(session.token).toHaveLength(64);
    expect(user.fullName).toBe('Nguyen Van A');
  });
  test('sai mật khẩu và sai email cùng một lỗi chung', async () => {
    const { auth } = setup();
    await auth.register(form);
    await expect(auth.login('a@example.com', 'wrong')).rejects.toThrow(errors.InvalidCredentialsException);
    await expect(auth.login('nobody@example.com', 'Abcd1234')).rejects.toThrow(errors.InvalidCredentialsException);
    await expect(auth.login(undefined, undefined)).rejects.toThrow(errors.InvalidCredentialsException);
  });
  test('logout xóa phiên', async () => {
    const { auth, sessions } = setup();
    await auth.register(form);
    const { session } = await auth.login('a@example.com', 'Abcd1234');
    await auth.logout(session.token);
    expect(sessions.size).toBe(0);
    await auth.logout(undefined);
  });
});

describe('AuthService.authorize (FR-05, NFR-03, NFR-02)', () => {
  async function loggedIn(status) {
    const ctx = setup();
    await addUser(ctx.world, { email: 'u@x.com', status, passwordHash: await require('bcrypt').hash('Abcd1234', 4) });
    ctx.token = (await ctx.auth.login('u@x.com', 'Abcd1234')).session.token;
    return ctx;
  }
  test('không có phiên: NotAuthenticated', async () => {
    const { auth } = setup();
    await expect(auth.authorize(undefined, 'MEMBER')).rejects.toThrow(errors.NotAuthenticatedException);
    await expect(auth.authorize('khong-co', 'MEMBER')).rejects.toThrow(errors.NotAuthenticatedException);
  });
  test('đúng vai trò: trả về người dùng; nhiều vai trò hoặc không yêu cầu vai trò', async () => {
    const { auth, token } = await loggedIn('MEMBER');
    expect((await auth.authorize(token, 'MEMBER')).status).toBe('MEMBER');
    expect((await auth.authorize(token, ['GUEST', 'MEMBER'])).status).toBe('MEMBER');
    expect((await auth.authorize(token)).status).toBe('MEMBER');
  });
  test('sai vai trò: Forbidden (HTTP 403)', async () => {
    const { auth, token } = await loggedIn('GUEST');
    await expect(auth.authorize(token, 'CLUB_ADMIN')).rejects.toThrow(errors.ForbiddenException);
    await expect(auth.authorize(token, 'MEMBER')).rejects.toThrow(errors.ForbiddenException);
  });
  test('Club admin vào chức năng của Member cũng bị từ chối', async () => {
    const { auth, token } = await loggedIn('CLUB_ADMIN');
    await expect(auth.authorize(token, 'MEMBER')).rejects.toThrow(errors.ForbiddenException);
  });
  test('29 phút im lặng: còn phiên; 30 phút: hết hạn và phiên bị xóa; sau đó là NotAuthenticated', async () => {
    const { auth, state, token, sessions } = await loggedIn('MEMBER');
    state.now = minutes(29);
    await expect(auth.authorize(token, 'MEMBER')).resolves.toBeDefined();
    state.now = minutes(29 + 30);
    await expect(auth.authorize(token, 'MEMBER')).rejects.toThrow(errors.SessionExpiredException);
    expect(sessions.size).toBe(0);
    await expect(auth.authorize(token, 'MEMBER')).rejects.toThrow(errors.NotAuthenticatedException);
  });
  test('hoạt động liên tục giữ phiên sống (touch)', async () => {
    const { auth, state, token } = await loggedIn('MEMBER');
    for (const m of [20, 40, 60, 80]) { state.now = minutes(m); await auth.authorize(token, 'MEMBER'); }
    state.now = minutes(100);
    await expect(auth.authorize(token, 'MEMBER')).resolves.toBeDefined();
  });
});

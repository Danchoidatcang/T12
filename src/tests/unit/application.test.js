const ApplicationService = require('../../src/services/ApplicationService');
const MemberService = require('../../src/services/MemberService');
const { createWorld } = require('../fakes/world');
const { NOW, addUser } = require('../fakes/builders');
const errors = require('../../src/errors');
const MembershipApplication = require('../../src/entities/MembershipApplication');

function setup() {
  const world = createWorld();
  const service = new ApplicationService({ applicationRepository: world.applicationRepository, transactionRunner: world.transactionRunner, clock: () => NOW });
  return { world, service };
}
const form = { studentId: '24127000', universityEmail: 'a@student.hcmus.edu.vn', message: ' hello ' };

describe('ApplicationService (UC-03, UC-03b, UC-04)', () => {
  test('Guest nộp đơn: trạng thái PENDING, message được cắt khoảng trắng', async () => {
    const { world, service } = setup();
    const guest = await addUser(world, { status: 'GUEST', studentId: null, joinedAt: null });
    const app = await service.apply(guest.id, form);
    expect([app.status, app.message]).toEqual(['PENDING', 'hello']);
  });
  test('đơn thứ hai khi còn đơn chờ bị từ chối (BR-08)', async () => {
    const { world, service } = setup();
    const guest = await addUser(world, { status: 'GUEST' });
    await service.apply(guest.id, form);
    await expect(service.apply(guest.id, form)).rejects.toThrow(errors.PendingApplicationExistsException);
  });
  test('thiếu mã sinh viên bị từ chối', async () => {
    const { world, service } = setup();
    const guest = await addUser(world, { status: 'GUEST' });
    await expect(service.apply(guest.id, { ...form, studentId: '' })).rejects.toThrow(errors.InvalidInputException);
  });
  test('getMyApplication trả về đơn mới nhất hoặc null', async () => {
    const { world, service } = setup();
    const guest = await addUser(world, { status: 'GUEST' });
    expect(await service.getMyApplication(guest.id)).toBeNull();
    await service.apply(guest.id, form);
    expect((await service.getMyApplication(guest.id)).status).toBe('PENDING');
  });
  test('listPending: số lượng và tên người nộp', async () => {
    const { world, service } = setup();
    const g = await addUser(world, { status: 'GUEST', fullName: 'Tran Thi B' });
    await service.apply(g.id, form);
    const list = await service.listPending();
    expect(list.count).toBe(1);
    expect(list.items[0].applicantName).toBe('Tran Thi B');
  });
  test('duyệt: đơn APPROVED, người nộp thành MEMBER có mã sinh viên và ngày tham gia', async () => {
    const { world, service } = setup();
    const admin = await addUser(world, { status: 'CLUB_ADMIN' });
    const guest = await addUser(world, { status: 'GUEST', studentId: null, joinedAt: null });
    const app = await service.apply(guest.id, form);
    await service.approve(app.id, admin.id);
    expect(app.status).toBe('APPROVED');
    expect(app.decidedById).toBe(admin.id);
    expect([guest.status, guest.studentId, guest.joinedAt]).toEqual(['MEMBER', '24127000', '2026-12-20']);
  });
  test('từ chối: người nộp vẫn là Guest và nộp lại được', async () => {
    const { world, service } = setup();
    const admin = await addUser(world, { status: 'CLUB_ADMIN' });
    const guest = await addUser(world, { status: 'GUEST', studentId: null, joinedAt: null });
    const app = await service.apply(guest.id, form);
    await service.reject(app.id, admin.id);
    expect([app.status, guest.status]).toEqual(['REJECTED', 'GUEST']);
    await expect(service.apply(guest.id, form)).resolves.toBeDefined();
  });
  test('xử lý đơn đã được xử lý: AlreadyHandled; đơn không tồn tại: NotFound', async () => {
    const { world, service } = setup();
    const admin = await addUser(world, { status: 'CLUB_ADMIN' });
    const guest = await addUser(world, { status: 'GUEST', studentId: null, joinedAt: null });
    const app = await service.apply(guest.id, form);
    await service.approve(app.id, admin.id);
    await expect(service.reject(app.id, admin.id)).rejects.toThrow(errors.AlreadyHandledException);
    await expect(service.approve(999, admin.id)).rejects.toThrow(errors.NotFoundException);
  });
});

describe('MemberService (UC-05, BR-11)', () => {
  const service = (world) => new MemberService({ userRepository: world.userRepository, clock: () => NOW });
  test.each([['2026-11-21', 'NEW'], ['2026-11-20', 'ACTIVE'], ['2026-01-01', 'ACTIVE'], ['2026-12-20', 'NEW']])('tham gia ngày %s thì nhãn là %s', async (joined, label) => {
    const world = createWorld();
    await addUser(world, { joinedAt: joined });
    expect((await service(world).listMembers()).items[0].status).toBe(label);
  });
  test('tìm theo tên (không phân biệt hoa thường) hoặc đầu mã sinh viên; chỉ liệt kê Member', async () => {
    const world = createWorld();
    await addUser(world, { fullName: 'Nguyen Van A', studentId: '24127001' });
    await addUser(world, { fullName: 'Le Thi B', studentId: '23127002' });
    await addUser(world, { fullName: 'Guest C', status: 'GUEST' });
    const svc = service(world);
    expect((await svc.listMembers()).total).toBe(2);
    expect((await svc.listMembers('nguyen')).items.map((m) => m.fullName)).toEqual(['Nguyen Van A']);
    expect((await svc.listMembers('2312')).items.map((m) => m.fullName)).toEqual(['Le Thi B']);
    expect((await svc.listMembers('zzz')).total).toBe(0);
  });
});

describe('MembershipApplication (entity)', () => {
  test('MembershipApplication: duyệt và từ chối ghi người quyết định và giờ', () => {
    const a = new MembershipApplication({ applicantId: 2, studentId: 'S', universityEmail: 'a@b.c', submittedAt: NOW });
    expect(a.isPending()).toBe(true);
    a.reject({ id: 9 }, NOW);
    expect([a.status, a.decidedById, a.isPending()]).toEqual(['REJECTED', 9, false]);
    const b = new MembershipApplication({ applicantId: 2, studentId: 'S', universityEmail: 'a@b.c', submittedAt: NOW });
    b.approve({ id: 9 }, NOW);
    expect(b.status).toBe('APPROVED');
  });
});

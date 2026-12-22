const AttendanceService = require('../../src/services/AttendanceService');
const { createWorld } = require('../fakes/world');
const { NOW, minutes, addUser, addEvent, addRegistration } = require('../fakes/builders');
const errors = require('../../src/errors');
const Attendance = require('../../src/entities/Attendance');

function setup() {
  const world = createWorld();
  const service = new AttendanceService({ eventRepository: world.eventRepository, registrationRepository: world.registrationRepository, attendanceRepository: world.attendanceRepository, clock: () => NOW });
  return { world, service };
}
async function startedEvent(world, registered = 5) {
  const event = await addEvent(world, { startTime: NOW });
  const regs = [];
  for (let i = 0; i < registered; i++) regs.push(await addRegistration(world, (await addUser(world, { fullName: `M${i}` })).id, event.id));
  return { event, regs };
}

describe('AttendanceService.getSheet (UC-12, BR-06, BR-07)', () => {
  test('sự kiện đã bắt đầu: mọi người đăng ký đều Absent lúc đầu', async () => {
    const { world, service } = setup();
    const { event } = await startedEvent(world);
    const sheet = await service.getSheet(event.id);
    expect(sheet.rows).toHaveLength(5);
    expect(sheet.rows.every((r) => r.status === 'ABSENT')).toBe(true);
    expect(sheet.summary).toEqual({ present: 0, registered: 5 });
  });
  test('sự kiện chưa bắt đầu (kể cả trước 1 phút) hoặc đã hủy: AttendanceNotOpen', async () => {
    const { world, service } = setup();
    await expect(service.getSheet((await addEvent(world, { startTime: minutes(1) })).id)).rejects.toThrow(errors.AttendanceNotOpenException);
    await expect(service.getSheet((await addEvent(world, { startTime: minutes(-5), status: 'CANCELLED' })).id)).rejects.toThrow(errors.AttendanceNotOpenException);
    await expect(service.getSheet(999)).rejects.toThrow(errors.NotFoundException);
  });
  test('không có ai đăng ký: bảng rỗng', async () => {
    const { world, service } = setup();
    const { event } = await startedEvent(world, 0);
    expect((await service.getSheet(event.id)).rows).toEqual([]);
  });
});

describe('AttendanceService.checkIn và undo (FR-22, FR-23, BR-09)', () => {
  test('check-in 4 trong 5 người: tổng số present/registered cập nhật sau từng lần bấm', async () => {
    const { world, service } = setup();
    const { regs } = await startedEvent(world);
    let last;
    for (const r of regs.slice(0, 4)) last = await service.checkIn(r.id);
    expect(last).toMatchObject({ status: 'PRESENT', present: 4, registered: 5 });
  });
  test('undo đổi về ABSENT và giảm số present; bấm check-in hai lần không tạo dòng thứ hai', async () => {
    const { world, service } = setup();
    const { regs } = await startedEvent(world);
    await service.checkIn(regs[0].id);
    await service.checkIn(regs[0].id);
    expect(world.db.attendances.size).toBe(1);
    expect(await service.undo(regs[0].id)).toMatchObject({ status: 'ABSENT', present: 0 });
  });
  test('lưu lỗi: SaveFailed và dòng giữ trạng thái cũ (UC-12 E3)', async () => {
    const { world, service } = setup();
    const { regs } = await startedEvent(world);
    world.attendanceRepository.failNext = true;
    await expect(service.checkIn(regs[0].id)).rejects.toThrow(errors.SaveFailedException);
    expect(world.db.attendances.size).toBe(0);
    await expect(service.checkIn(regs[0].id)).resolves.toMatchObject({ status: 'PRESENT' });
  });
  test('sự kiện chưa bắt đầu hoặc đã hủy: không check-in được; đăng ký không tồn tại: NotFound', async () => {
    const { world, service } = setup();
    const upcoming = await addEvent(world);
    const reg = await addRegistration(world, (await addUser(world)).id, upcoming.id);
    await expect(service.checkIn(reg.id)).rejects.toThrow(errors.AttendanceNotOpenException);
    const cancelled = await addEvent(world, { startTime: minutes(-10), status: 'CANCELLED' });
    const reg2 = await addRegistration(world, (await addUser(world)).id, cancelled.id);
    await expect(service.undo(reg2.id)).rejects.toThrow(errors.AttendanceNotOpenException);
    await expect(service.checkIn(999)).rejects.toThrow(errors.NotFoundException);
  });
});

describe('Attendance (entity)', () => {
  test('Attendance: checkIn và undo', () => {
    const a = new Attendance({ registrationId: 1 });
    expect(a.status).toBe('ABSENT');
    a.checkIn(NOW);
    expect([a.status, a.markedAt]).toEqual(['PRESENT', NOW]);
    a.undo(minutes(1));
    expect(a.status).toBe('ABSENT');
  });
});

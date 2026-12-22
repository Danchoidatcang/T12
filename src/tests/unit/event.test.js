const Event = require('../../src/entities/Event');

const EventService = require('../../src/services/EventService');
const { createWorld } = require('../fakes/world');
const { NOW, minutes, addUser, addEvent, addRegistration } = require('../fakes/builders');
const errors = require('../../src/errors');
const { EventNotEditableException, EventNotCancellableException } = errors;

const makeEvent = (props) => new Event({ createdById: 1, name: 'E', place: 'P', capacity: 50, startTime: minutes(60), ...props });

describe('Event: thời gian và trạng thái (BR-05, BR-06, BR-07)', () => {
  test('trước giờ bắt đầu 1 phút: chưa Started, đăng ký/sửa/hủy được, chưa điểm danh được', () => {
    const e = makeEvent({ startTime: minutes(1) });
    expect(e.hasStarted(NOW)).toBe(false);
    expect(e.canRegister(NOW) && e.canEdit(NOW) && e.canCancel(NOW)).toBe(true);
    expect(e.canMarkAttendance(NOW)).toBe(false);
  });
  test('đúng giờ bắt đầu: đã Started, không đăng ký/sửa/hủy, được điểm danh', () => {
    const e = makeEvent({ startTime: NOW });
    expect(e.hasStarted(NOW)).toBe(true);
    expect(e.canRegister(NOW) || e.canEdit(NOW) || e.canCancel(NOW)).toBe(false);
    expect(e.canMarkAttendance(NOW)).toBe(true);
  });
  test('sau giờ bắt đầu 1 phút vẫn là Started', () => {
    expect(makeEvent({ startTime: minutes(-1) }).hasStarted(NOW)).toBe(true);
  });
  test('sự kiện đã hủy: không làm được gì, kể cả điểm danh', () => {
    const e = makeEvent({ status: 'CANCELLED', startTime: minutes(-30) });
    expect(e.canRegister(NOW) || e.canEdit(NOW) || e.canCancel(NOW) || e.canMarkAttendance(NOW)).toBe(false);
  });
  test('displayStatus: UPCOMING, STARTED, CANCELLED', () => {
    expect(makeEvent().displayStatus(NOW)).toBe('UPCOMING');
    expect(makeEvent({ startTime: NOW }).displayStatus(NOW)).toBe('STARTED');
    expect(makeEvent({ status: 'CANCELLED' }).displayStatus(NOW)).toBe('CANCELLED');
  });
  test.each([[48, false], [49, false], [50, true], [51, true]])('isFull với %i/50 là %s (BR-02)', (count, full) => {
    expect(makeEvent({ registeredCount: count }).isFull()).toBe(full);
  });
  test('freeSlots = capacity - registeredCount', () => {
    expect(makeEvent({ registeredCount: 45 }).freeSlots()).toBe(5);
  });
  test('update đổi giá trị của sự kiện Upcoming', () => {
    const e = makeEvent();
    e.update({ name: 'New', description: 'd', startTime: minutes(120), place: 'Q', capacity: 20 }, NOW);
    expect([e.name, e.place, e.capacity]).toEqual(['New', 'Q', 20]);
  });
  test('update sự kiện đã bắt đầu bị từ chối', () => {
    expect(() => makeEvent({ startTime: NOW }).update({ name: 'x', startTime: minutes(5), place: 'p', capacity: 1 }, NOW)).toThrow(EventNotEditableException);
  });
  test('cancel đặt CANCELLED; hủy lần hai hoặc sau giờ bắt đầu bị từ chối', () => {
    const e = makeEvent();
    e.cancel(NOW);
    expect(e.status).toBe('CANCELLED');
    expect(() => e.cancel(NOW)).toThrow(EventNotCancellableException);
    expect(() => makeEvent({ startTime: NOW }).cancel(NOW)).toThrow(EventNotCancellableException);
  });
});

function setup() {
  const world = createWorld();
  const service = new EventService({ eventRepository: world.eventRepository, registrationRepository: world.registrationRepository, transactionRunner: world.transactionRunner, clock: () => NOW });
  return { world, service };
}
const data = (over = {}) => ({ name: 'Workshop', description: 'About design', startTime: minutes(120), place: 'Hall', capacity: 40, ...over });

describe('EventService.createEvent (UC-06)', () => {
  test('tạo sự kiện hợp lệ: UPCOMING, ghi người tạo', async () => {
    const { service } = setup();
    const e = await service.createEvent(7, data());
    expect([e.status, e.createdById, e.capacity]).toEqual(['UPCOMING', 7, 40]);
  });
  test('giờ trong quá khứ và capacity 0 bị từ chối', async () => {
    const { service, world } = setup();
    await expect(service.createEvent(1, data({ startTime: minutes(-1) }))).rejects.toThrow(errors.InvalidInputException);
    await expect(service.createEvent(1, data({ capacity: 0 }))).rejects.toThrow(errors.InvalidInputException);
    expect(world.db.events).toHaveLength(0);
  });
});

describe('EventService.updateEvent (UC-07): capacity quanh số đăng ký (BR-02)', () => {
  async function eventWithRegistrations(n) {
    const ctx = setup();
    const event = await addEvent(ctx.world, { capacity: 50 });
    for (let i = 0; i < n; i++) { const m = await addUser(ctx.world); await addRegistration(ctx.world, m.id, event.id); }
    return { ...ctx, event };
  }
  test.each([[9, true], [10, false], [11, false]])('10 đăng ký, sửa capacity thành %i: bị từ chối = %s', async (cap, rejected) => {
    const { service, event } = await eventWithRegistrations(10);
    const call = service.updateEvent(event.id, data({ capacity: cap, startTime: event.startTime }));
    if (rejected) await expect(call).rejects.toThrow(errors.CapacityTooLowException);
    else await expect(call).resolves.toMatchObject({ capacity: cap });
  });
  test('thông báo nêu số đăng ký hiện có', async () => {
    const { service, event } = await eventWithRegistrations(45);
    await expect(service.updateEvent(event.id, data({ capacity: 44 }))).rejects.toThrow('(45)');
  });
  test('giữ nguyên giờ bắt đầu cũ thì không cần kiểm tra "trong quá khứ"', async () => {
    const { service, event } = await eventWithRegistrations(0);
    await expect(service.updateEvent(event.id, data({ startTime: event.startTime }))).resolves.toBeDefined();
  });
  test('sự kiện đã bắt đầu hoặc đã hủy không sửa được; không tồn tại: NotFound', async () => {
    const { service, world } = setup();
    const started = await addEvent(world, { startTime: NOW });
    const cancelled = await addEvent(world, { status: 'CANCELLED' });
    await expect(service.updateEvent(started.id, data())).rejects.toThrow(errors.EventNotEditableException);
    await expect(service.updateEvent(cancelled.id, data())).rejects.toThrow(errors.EventNotEditableException);
    await expect(service.updateEvent(999, data())).rejects.toThrow(errors.NotFoundException);
  });
  test('dữ liệu sai thì không đổi gì', async () => {
    const { service, event } = await eventWithRegistrations(0);
    await expect(service.updateEvent(event.id, data({ name: '' }))).rejects.toThrow(errors.InvalidInputException);
    expect(event.name).toBe('Workshop');
  });
});

describe('EventService.cancelEvent (UC-08)', () => {
  test('hủy sự kiện Upcoming, trả về số đăng ký bị ảnh hưởng, sự kiện vẫn còn trong hệ thống', async () => {
    const { service, world } = setup();
    const event = await addEvent(world);
    for (let i = 0; i < 3; i++) { const m = await addUser(world); await addRegistration(world, m.id, event.id); }
    expect(await service.cancelEvent(event.id)).toEqual({ eventId: event.id, affectedRegistrations: 3 });
    expect(event.status).toBe('CANCELLED');
    expect(world.db.events).toHaveLength(1);
  });
  test('sự kiện đã bắt đầu hoặc đã hủy không hủy được', async () => {
    const { service, world } = setup();
    await expect(service.cancelEvent((await addEvent(world, { startTime: NOW })).id)).rejects.toThrow(errors.EventNotCancellableException);
    await expect(service.cancelEvent((await addEvent(world, { status: 'CANCELLED' })).id)).rejects.toThrow(errors.EventNotCancellableException);
    await expect(service.cancelEvent(999)).rejects.toThrow(errors.NotFoundException);
  });
});

describe('Danh sách sự kiện (UC-09, FR-11, S11)', () => {
  test('listUpcoming: bỏ sự kiện đã bắt đầu và đã hủy, sắp theo giờ, đánh dấu isNext và registeredByMe', async () => {
    const { service, world } = setup();
    const me = await addUser(world);
    const later = await addEvent(world, { name: 'Later', startTime: minutes(300) });
    const soon = await addEvent(world, { name: 'Soon', startTime: minutes(60) });
    await addEvent(world, { name: 'Started', startTime: minutes(-5) });
    await addEvent(world, { name: 'Cancelled', status: 'CANCELLED' });
    await addRegistration(world, me.id, soon.id);
    const list = await service.listUpcoming(me.id);
    expect(list.map((e) => e.name)).toEqual(['Soon', 'Later']);
    expect(list[0]).toMatchObject({ isNext: true, registeredByMe: true, registeredCount: 1 });
    expect(list[1]).toMatchObject({ isNext: false, registeredByMe: false });
    expect(later.id).toBeDefined();
  });
  test('listUpcoming: sự kiện đầy có isFull = true; danh sách trống trả về mảng rỗng', async () => {
    const { service, world } = setup();
    expect(await service.listUpcoming(1)).toEqual([]);
    const full = await addEvent(world, { capacity: 1 });
    const m = await addUser(world);
    await addRegistration(world, m.id, full.id);
    expect((await service.listUpcoming(99))[0].isFull).toBe(true);
  });
  test('listPublicUpcoming không có thông tin riêng của người dùng', async () => {
    const { service, world } = setup();
    await addEvent(world);
    const [e] = await service.listPublicUpcoming();
    expect(e).not.toHaveProperty('registeredByMe');
  });
  test('listAllForAdmin: trạng thái và các cờ canEdit, canCancel, canViewAttendance', async () => {
    const { service, world } = setup();
    await addEvent(world, { name: 'U' });
    await addEvent(world, { name: 'S', startTime: minutes(-10) });
    await addEvent(world, { name: 'C', status: 'CANCELLED' });
    const rows = Object.fromEntries((await service.listAllForAdmin()).map((r) => [r.name, r]));
    expect(rows.U).toMatchObject({ status: 'UPCOMING', canEdit: true, canCancel: true, canViewAttendance: false });
    expect(rows.S).toMatchObject({ status: 'STARTED', canEdit: false, canCancel: false, canViewAttendance: true });
    expect(rows.C).toMatchObject({ status: 'CANCELLED', canEdit: false, canViewAttendance: false });
  });
  test('getEvent: không tồn tại là NotFound', async () => {
    const { service, world } = setup();
    const e = await addEvent(world);
    expect((await service.getEvent(e.id)).eventId).toBe(e.id);
    await expect(service.getEvent(999)).rejects.toThrow(errors.NotFoundException);
  });
});
